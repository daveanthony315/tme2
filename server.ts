import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';
import { GoogleGenAI, Type } from '@google/genai';
import type * as PdfBackendBridgeModule from './src/server/pdfBackendBridge.ts';
import type {
  AppSettings,
  Customer,
  EstimateDraft,
  PriceBookItem,
} from './src/types/models.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const IS_DEV = process.argv.includes('--dev');
const MASTER_PRICEBOOK_DRAFT_CANDIDATES = [
  path.resolve(__dirname, 'public', 'assets', 'aistudio', 'THDR_Master_Pricebook_Review_Draft_94ae5a38.json'),
  path.resolve(__dirname, 'dist', 'assets', 'aistudio', 'THDR_Master_Pricebook_Review_Draft_94ae5a38.json'),
];

async function loadPdfBackendBridge(): Promise<typeof PdfBackendBridgeModule> {
  const distBridgePath = path.resolve(__dirname, 'dist', 'server-pdf-bridge.mjs');
  if (!IS_DEV && fs.existsSync(distBridgePath)) {
    return (await import(pathToFileURL(distBridgePath).href)) as typeof PdfBackendBridgeModule;
  }
  const devBridgePath = path.resolve(__dirname, 'src', 'server', 'pdfBackendBridge.ts');
  return (await import(pathToFileURL(devBridgePath).href)) as typeof PdfBackendBridgeModule;
}

interface AiQuestionAnswer {
  questionId: string;
  question: string;
  answer: string;
}

interface CatalogCategorySummary {
  id: string;
  side: 'interior' | 'exterior';
  label: string;
  isFullRenovation?: boolean;
  subcategories: Array<{
    id: string;
    label: string;
    measurementMode: string;
    primaryUnit: string;
  }>;
}

interface ExtendedScopeRequest {
  mode?: 'analyze' | 'finalize';
  description?: string;
  answers?: AiQuestionAnswer[];
  companyName?: string;
  catalogSummary?: CatalogCategorySummary[];
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

const DEFAULT_CATALOG_GUIDE = `
CORE CATEGORIES & SUBCATEGORIES:
- interior / drywall:
  - drywall_hang_only (room_lwh: lengthFt, widthFt, heightFt, includeCeiling)
  - drywall_hang_finish (room_lwh: lengthFt, widthFt, heightFt, includeCeiling)
  - drywall_patch_repair (patch_lw: lengthFt, widthFt)
- interior / painting:
  - paint_walls_only (room_lwh: lengthFt, widthFt, heightFt)
  - paint_walls_ceiling (room_lwh: lengthFt, widthFt, heightFt, includeCeiling=true)
  - paint_walls_ceiling_trim (room_lwh: lengthFt, widthFt, heightFt, includeCeiling=true, trimLinearFt)
  - paint_ceiling_only (patch_lw: lengthFt, widthFt)
  - paint_trim_doors (linear_runs: linearRunsFt, doorCount)
- interior / flooring:
  - flooring_standard (multi_room_lw: areas[{label,lengthFt,widthFt}], transitionLinearFt)
  - flooring_multi_room (multi_room_lw: areas[{label,lengthFt,widthFt}], transitionLinearFt)
  - flooring_transitions (linear_runs: linearRunsFt)
- interior / tile:
  - tile_floor (multi_room_lw: areas[{label,lengthFt,widthFt}])
  - tile_shower_walls (shower_walls: walls[{label,lengthFt,heightFt}])
  - tile_tub_surround (shower_walls: walls[{label,lengthFt,heightFt}])
  - tile_backsplash (backsplash_lh: lengthFt, heightFt)
  - tile_repair (patch_lw: lengthFt, widthFt)
- interior / windows_doors:
  - wd_windows (openings: openings[{label,widthFt,heightFt}], trimLinearFt)
  - wd_interior_doors (openings: openings[{label,widthFt,heightFt}], trimLinearFt)
  - wd_exterior_doors (openings: openings[{label,widthFt,heightFt}], trimLinearFt)
  - wd_trim_casing (linear_runs: linearRunsFt)
- interior / full_renovation (isFullRenovation=true, NO subcategoryId needed; uses areas[{label,lengthFt,widthFt}], renovationProjectType, projectCondition):
  - Valid renovationProjectType values:
    "Kitchen Renovation", "Bathroom Remodel", "Basement Finishing / Remodel",
    "Primary Suite Remodel", "Complete Interior Renovation", "Whole-Home Remodel", "Other Renovation Project"
  - Valid projectCondition values:
    "Existing space in good shape — updating finishes & layout",
    "Dated interior — standard demolition & full refresh",
    "Older / worn condition — repair & restoration expected",
    "Unfinished / open framing — build-out from bare structure",
    "Unsure — needs contractor on-site walkthrough"
- exterior / decks:
  - deck_new (deck_lw: lengthFt, widthFt)
  - deck_resurface (deck_lw: lengthFt, widthFt)
  - deck_railing (linear_runs: linearRunsFt)
  - deck_repair (deck_lw: lengthFt, widthFt)
- exterior / fencing:
  - fence_install (linear_runs: linearRunsFt)
  - fence_repair (linear_runs: linearRunsFt)
  - fence_gate (openings: openings[{label,widthFt,heightFt}])
- exterior / siding:
  - siding_full (siding_walls_gables: walls[{label,lengthFt,heightFt}], gables[{label,baseFt,heightFt}], openingDeductionSqFt)
  - siding_partial (siding_walls_gables: walls, gables, openingDeductionSqFt)
  - siding_repair (siding_walls_gables: walls, gables, openingDeductionSqFt)
- exterior / roofing:
  - roof_replacement (roof_sections: roofSections[{label,lengthFt,widthFt,rise,run}])
  - roof_repair (roof_sections: roofSections[{label,lengthFt,widthFt,rise,run}])
`;

const RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    status: {
      type: Type.STRING,
      description: 'Either "needs_questions" (when mode is analyze and 2-4 quick clarifying questions improve accuracy) or "ready" (when mode is finalize, or the homeowner already provided complete scope & dimensions).',
    },
    friendlySummary: {
      type: Type.STRING,
      description: 'Warm 1-2 sentence homeowner-friendly translation of what they described into real remodeling scope.',
    },
    detectedTradeLabel: {
      type: Type.STRING,
      description: 'Short label of the primary matched trade/service (e.g., "Bathroom Remodel", "Interior Painting", "Deck Replacement").',
    },
    confidenceNote: {
      type: Type.STRING,
      description: 'Short note explaining assumptions made when measurements or trade details were unspecified.',
    },
    whatIsNeededChecklist: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: '3 to 5 concise practical trade items typically required for this job that homeowners often overlook (demo, waterproofing, prep, trim, site verification).',
    },
    questions: {
      type: Type.ARRAY,
      description: 'In analyze mode, 2 to 4 simple plain-English multiple-choice questions for homeowners who may not know construction terminology. In finalize mode, return an empty array.',
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          question: { type: Type.STRING },
          helper: { type: Type.STRING },
          options: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          allowCustomText: { type: Type.BOOLEAN },
        },
        required: ['id', 'question', 'options'],
      },
    },
    estimatePatch: {
      type: Type.OBJECT,
      description: 'Complete editable estimator fields ready to pre-fill the manual self-service estimator form.',
      properties: {
        side: { type: Type.STRING, description: '"interior" or "exterior"' },
        categoryId: { type: Type.STRING },
        subcategoryId: { type: Type.STRING },
        lengthFt: { type: Type.NUMBER },
        widthFt: { type: Type.NUMBER },
        heightFt: { type: Type.NUMBER },
        includeCeiling: { type: Type.BOOLEAN },
        trimLinearFt: { type: Type.NUMBER },
        transitionLinearFt: { type: Type.NUMBER },
        doorCount: { type: Type.NUMBER },
        areas: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              label: { type: Type.STRING },
              lengthFt: { type: Type.NUMBER },
              widthFt: { type: Type.NUMBER },
            },
            required: ['label', 'lengthFt', 'widthFt'],
          },
        },
        walls: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              label: { type: Type.STRING },
              lengthFt: { type: Type.NUMBER },
              heightFt: { type: Type.NUMBER },
            },
            required: ['label', 'lengthFt', 'heightFt'],
          },
        },
        gables: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              label: { type: Type.STRING },
              baseFt: { type: Type.NUMBER },
              heightFt: { type: Type.NUMBER },
            },
            required: ['label', 'baseFt', 'heightFt'],
          },
        },
        openingDeductionSqFt: { type: Type.NUMBER },
        openings: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              label: { type: Type.STRING },
              widthFt: { type: Type.NUMBER },
              heightFt: { type: Type.NUMBER },
            },
            required: ['label', 'widthFt', 'heightFt'],
          },
        },
        linearRunsFt: {
          type: Type.ARRAY,
          items: { type: Type.NUMBER },
        },
        roofSections: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              label: { type: Type.STRING },
              lengthFt: { type: Type.NUMBER },
              widthFt: { type: Type.NUMBER },
              rise: { type: Type.NUMBER },
              run: { type: Type.NUMBER },
            },
            required: ['label', 'lengthFt', 'widthFt', 'rise', 'run'],
          },
        },
        renovationProjectType: { type: Type.STRING },
        projectCondition: { type: Type.STRING },
        unitCount: { type: Type.NUMBER },
        projectDescription: { type: Type.STRING },
        additionalNotes: { type: Type.STRING },
      },
      required: ['side', 'categoryId', 'subcategoryId', 'projectDescription', 'additionalNotes'],
    },
  },
  required: [
    'status',
    'friendlySummary',
    'detectedTradeLabel',
    'confidenceNote',
    'whatIsNeededChecklist',
    'questions',
    'estimatePatch',
  ],
};

function buildCatalogPrompt(catalogSummary?: CatalogCategorySummary[]): string {
  if (!Array.isArray(catalogSummary) || catalogSummary.length === 0) {
    return DEFAULT_CATALOG_GUIDE;
  }
  const lines = catalogSummary.map((cat) => {
    if (cat.isFullRenovation) {
      return `- ${cat.side} / ${cat.id} (${cat.label} — Full Renovation planner: uses areas[], renovationProjectType, projectCondition; set subcategoryId to "")`;
    }
    const subs = cat.subcategories
      .slice(0, 12)
      .map((s) => `${s.id} ["${s.label}", mode=${s.measurementMode}, unit=${s.primaryUnit}]`)
      .join('; ');
    return `- ${cat.side} / ${cat.id} (${cat.label}): ${subs}`;
  });
  return `AVAILABLE CONTRACTOR PRICE BOOK & ESTIMATOR CATALOG:\n${lines.join('\n')}\n\nFULL RENOVATION VALID VALUES:\n- renovationProjectType: "Kitchen Renovation", "Bathroom Remodel", "Basement Finishing / Remodel", "Primary Suite Remodel", "Complete Interior Renovation", "Whole-Home Remodel", "Other Renovation Project"\n- projectCondition: "Existing space in good shape — updating finishes & layout", "Dated interior — standard demolition & full refresh", "Older / worn condition — repair & restoration expected", "Unfinished / open framing — build-out from bare structure", "Unsure — needs contractor on-site walkthrough"`;
}

async function createApp() {
  const {
    validateMasterPriceBookJson,
    getDefaultMasterDescriptionsValidation,
    assertSafeIdentifier,
    defaultPdfStorageAdapter,
    generateEstimatePDF,
    registerEstimateInServerStore,
  } = await loadPdfBackendBridge();

  const app = express();
  app.use(express.json({ limit: '4mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  // ── Master Price Book Service Descriptions Validation Endpoint (read-only, never replaces approved pricing) ──
  app.get('/api/pricebook/master-descriptions', (_req, res) => {
    try {
      const foundDraftPath = MASTER_PRICEBOOK_DRAFT_CANDIDATES.find((candidate) =>
        fs.existsSync(candidate)
      );
      const validation = foundDraftPath
        ? validateMasterPriceBookJson(fs.readFileSync(foundDraftPath, 'utf8'))
        : getDefaultMasterDescriptionsValidation();
      res.json({
        ok: true,
        valid: validation.valid,
        schemaVersion: validation.schemaVersion,
        sourceVersion: validation.sourceVersion,
        status: validation.status,
        totalItems: validation.totalItems,
        validCount: validation.validServiceRecords.length,
        missingServiceIdIndices: validation.missingServiceIdIndices,
        duplicateServiceIds: validation.duplicateServiceIds,
        missingDescriptionServiceIds: validation.missingDescriptionServiceIds,
        duplicateDescriptionGroups: validation.duplicateDescriptionGroups,
        inactiveServiceIds: validation.inactiveServiceIds,
        errors: validation.errors,
        records: validation.validServiceRecords,
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      console.error('[Master Descriptions API Error]', message);
      res.status(500).json({ ok: false, error: 'Failed to read Master Price Book descriptions.' });
    }
  });

  // ── Store / sync estimate draft for server-side generateEstimatePDF(estimateId) ──
  app.post('/api/estimates/:estimateId/snapshot', (req, res) => {
    try {
      const estimateId = assertSafeIdentifier(req.params.estimateId, 'estimateId');
      const body = (req.body ?? {}) as {
        draft?: EstimateDraft;
        customer?: Customer | null;
        settings?: AppSettings;
        priceBook?: PriceBookItem[];
      };
      if (!body.draft || typeof body.draft !== 'object') {
        res.status(400).json({ ok: false, error: 'Estimate draft payload is required.' });
        return;
      }
      const stored = registerEstimateInServerStore(estimateId, {
        draft: body.draft,
        customer: body.customer ?? null,
        settings: body.settings,
        priceBook: body.priceBook,
      });
      res.json({ ok: true, estimateId: stored.estimateId, storedAt: stored.storedAt });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      res.status(400).json({ ok: false, error: message });
    }
  });

  // ── Reusable Backend PDF Generation Endpoint: generateEstimatePDF(estimateId) ──
  app.post('/api/estimates/:estimateId/pdf', async (req, res) => {
    try {
      const estimateId = assertSafeIdentifier(req.params.estimateId, 'estimateId');
      const body = (req.body ?? {}) as {
        draft?: EstimateDraft;
        customer?: Customer | null;
        settings?: AppSettings;
        priceBook?: PriceBookItem[];
        showOwnerWarningsInHtml?: boolean;
      };

      const result = await generateEstimatePDF(estimateId, {
        draft: body.draft,
        customer: body.customer,
        settings: body.settings,
        priceBook: body.priceBook,
        showOwnerWarningsInHtml: body.showOwnerWarningsInHtml,
      });

      res.json({
        ok: true,
        pdfId: result.pdfId,
        estimateId: result.estimateId,
        documentNumber: result.documentNumber,
        filename: result.filename,
        pdfRef: result.pdfRef,
        pdfUrl: result.pdfUrl,
        htmlUrl: result.htmlUrl,
        generatedAt: result.generatedAt,
        lineItemCount: result.lineItemCount,
        descriptionsIncludedCount: result.descriptionsIncludedCount,
        warnings: result.warnings,
        pdfByteLength: result.pdfByteLength,
        resolvedLines: result.resolvedLines,
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      const status = message.includes('was not found')
        ? 404
        : message.includes('Invalid ')
          ? 400
          : 500;
      console.error('[generateEstimatePDF API Error]', message);
      res.status(status).json({ ok: false, error: message });
    }
  });

  app.get('/api/estimates/:estimateId/pdfs', async (req, res) => {
    try {
      const estimateId = assertSafeIdentifier(req.params.estimateId, 'estimateId');
      const items = await defaultPdfStorageAdapter.listPdfsForEstimate(estimateId);
      res.json({ ok: true, estimateId, pdfs: items });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      res.status(400).json({ ok: false, error: message });
    }
  });

  app.get('/api/pdfs/:pdfId', async (req, res) => {
    try {
      const pdfId = assertSafeIdentifier(req.params.pdfId, 'pdfId');
      const [meta, binary] = await Promise.all([
        defaultPdfStorageAdapter.getPdfMetadata(pdfId),
        defaultPdfStorageAdapter.getPdfBinary(pdfId),
      ]);
      if (!meta || !binary) {
        res.status(404).json({ ok: false, error: 'Generated PDF document not found.' });
        return;
      }
      const safeFilename = meta.filename.replace(/[^A-Za-z0-9._-]/g, '_');
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `inline; filename="${safeFilename}"`);
      res.setHeader('Cache-Control', 'private, max-age=300');
      res.send(binary);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      res.status(400).json({ ok: false, error: message });
    }
  });

  app.get('/api/pdfs/:pdfId/html', async (req, res) => {
    try {
      const pdfId = assertSafeIdentifier(req.params.pdfId, 'pdfId');
      const html = await defaultPdfStorageAdapter.getPdfHtml(pdfId);
      if (!html) {
        res.status(404).json({ ok: false, error: 'Generated PDF HTML view not found.' });
        return;
      }
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.send(html);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      res.status(400).json({ ok: false, error: message });
    }
  });

  app.post('/api/ai/scope-estimator', async (req, res) => {
    try {
      const body = (req.body ?? {}) as ExtendedScopeRequest;
      const mode = body.mode === 'finalize' ? 'finalize' : 'analyze';
      const description = typeof body.description === 'string' ? body.description.trim() : '';

      if (description.length < 4) {
        res.status(400).json({
          error: 'Please describe your project in a few words so the AI guide can scope it.',
        });
        return;
      }

      if (description.length > 2500) {
        res.status(400).json({
          error: 'Project description is too long. Please keep it under 2,500 characters.',
        });
        return;
      }

      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          error:
            'AI Project Guide requires a GEMINI_API_KEY configured in Settings > Secrets. You can still use the Manual Self-Service tab right next to it.',
        });
        return;
      }

      const answers: AiQuestionAnswer[] = Array.isArray(body.answers)
        ? body.answers.slice(0, 10).map((a) => ({
            questionId: String(a.questionId ?? ''),
            question: String(a.question ?? '').slice(0, 300),
            answer: String(a.answer ?? '').slice(0, 400),
          }))
        : [];

      const companyName =
        typeof body.companyName === 'string' && body.companyName.trim()
          ? body.companyName.trim().slice(0, 120)
          : 'The House DR Home Improvement';

      const catalogPrompt = buildCatalogPrompt(body.catalogSummary);

      const systemInstruction = `You are a veteran residential remodeling estimator for ${companyName}.
Homeowners often don't know trade terminology, building codes, or exact square footage — they describe problems or wishes in plain everyday language (e.g., "my shower is gross and leaking", "rotting deck boards out back", "want to redo my kitchen and open a wall", "big hole in bedroom drywall").

Your job:
1. Interpret what the homeowner ACTUALLY needs in accurate residential construction scope using ONLY valid categoryId and subcategoryId values from the catalog below.
2. Fill EVERY relevant measurement field in estimatePatch with accurate numbers (using the homeowner's stated dimensions, or sensible residential averages when they didn't mention sizes — e.g. standard hall bath 8×6 ft, kitchen 12×14 ft, bedroom 12×12×8 ft, standard deck 12×16 ft, standard 3-wall shower 5×8 + 3×8 + 3×8 ft, standard ranch roof section 36×18 at 6/12 pitch). Always populate positive non-zero values for the measurementMode of the chosen subcategory!
3. Notice multi-room / full-remodel vs single-trade:
   - If the homeowner describes a multi-trade remodel of a kitchen, bathroom, basement, primary suite, or whole floor/home, map to side="interior", categoryId="full_renovation", subcategoryId="", and populate areas[] + renovationProjectType + projectCondition.
   - If they describe a focused trade (painting, drywall, flooring, shower tile, backsplash, deck, fence, siding, roof, windows/doors, or a specific Price Book trade), map directly to that exact categoryId and subcategoryId and populate the exact fields for its measurementMode!
4. Include 3–5 concise items in whatIsNeededChecklist covering real contractor prerequisites homeowners forget (demolition/haul-away, waterproofing, subfloor/framing inspection, primer/prep, trim/transitions, on-site verification).
5. In mode="analyze":
   - Ask 2 to 4 fast, friendly, plain-English clarifying questions (with 3–4 tap-friendly options each!) that eliminate ambiguity on size, condition, and scope (like whether ceiling/trim is included, rough room size, or whether framing/plumbing is moving). Set status="needs_questions" (unless every detail + exact dimensions are already crystal clear, in which case still provide 2 quick confirmation questions or set status="ready").
   - Still populate a complete, immediately usable best-guess estimatePatch so the homeowner can skip questions anytime!
6. In mode="finalize":
   - Combine the original description AND all questionnaire answers into the final, highest-accuracy estimatePatch.
   - Set status="ready" and questions=[].
   - Write a crisp contractor-ready projectDescription (1–2 sentences) and put key homeowner answers + "What's Typically Needed" trade checklist items cleanly into additionalNotes.

${catalogPrompt}`;

      const userPrompt =
        mode === 'finalize'
          ? `MODE: finalize
HOMEOWNER INITIAL DESCRIPTION:
${description}

QUESTIONNAIRE ANSWERS:
${answers.length > 0 ? answers.map((a, i) => `${i + 1}. Q: ${a.question}\n   A: ${a.answer}`).join('\n') : 'No additional answers provided.'}

Produce the finalized structured JSON estimatePatch ready to pre-fill the editable estimator form.`
          : `MODE: analyze
HOMEOWNER INITIAL DESCRIPTION:
${description}

Analyze what the homeowner wants, list what's typically needed for this job, generate 2–4 easy plain-English clarifying questions with tap-friendly options, and provide a complete best-guess estimatePatch.`;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: userPrompt,
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: RESPONSE_SCHEMA,
        },
      });

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        res.status(502).json({
          error: 'The AI guide returned an empty response. Please try again.',
        });
        return;
      }

      const parsed = JSON.parse(rawText) as Record<string, unknown>;
      res.json(parsed);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      const status =
        message.includes('429') || message.includes('RESOURCE_EXHAUSTED')
          ? 429
          : message.includes('403') || message.includes('PERMISSION_DENIED')
            ? 403
            : message.includes('API_KEY_INVALID') || message.includes('400')
              ? 400
              : 500;

      const userMessage =
        status === 429
          ? 'The AI Project Guide is temporarily busy (rate limit reached). Please wait a moment and retry, or switch to Manual Self-Service.'
          : status === 403 || status === 400
            ? 'AI Project Guide API key configuration error. Please check GEMINI_API_KEY in Settings > Secrets.'
            : 'Unable to analyze your project right now. Please try again or use the Manual Self-Service tab.';

      console.error('[AI Scope Estimator Error]', message);
      res.status(status).json({ error: userMessage });
    }
  });

  app.all('/api/*', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  const httpServer = http.createServer(app);

  if (IS_DEV) {
    const { createServer: createViteServer } = await import('vite');
    const hmrDisabled = process.env.DISABLE_HMR === 'true';
    const vite = await createViteServer({
      server: {
        allowedHosts: true,
        middlewareMode: true,
        ws: { server: httpServer },
        hmr: hmrDisabled ? false : { server: httpServer },
      },
      plugins: [
        {
          name: 'thdr-bind-middleware-ws',
          config(userConfig) {
            userConfig.server = {
              ...userConfig.server,
              allowedHosts: true,
              ws: { server: httpServer },
              hmr: hmrDisabled ? false : { server: httpServer },
            };
          },
        },
      ],
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      const indexHtml = path.join(distPath, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(
      `THDR Estimator server listening on http://0.0.0.0:${PORT} (${IS_DEV ? 'dev' : 'production'})`
    );
  });
}

void createApp();
