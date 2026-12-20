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

interface PriceBookAiSummaryItem {
  serviceId: string;
  category: string;
  item: string;
  unit: string;
  lowUnitPrice: number;
  benchmarkUnitPrice: number;
  highUnitPrice: number;
  description?: string;
}

interface ServiceDefinitionAiSummary {
  category: string;
  subcategories: string[];
  questions: Array<{
    label: string;
    options: string[];
  }>;
}

interface ExtendedScopeRequest {
  mode?: 'analyze' | 'finalize';
  description?: string;
  answers?: AiQuestionAnswer[];
  companyName?: string;
  catalogSummary?: CatalogCategorySummary[];
  priceBookSummary?: PriceBookAiSummaryItem[];
  renovationRates?: {
    lowPerSqFt: number;
    highPerSqFt: number;
  };
  serviceDefinitions?: ServiceDefinitionAiSummary[];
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
    suggestedSubcategories: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: 'Top 2 to 6 relevant trade subcategory labels from the contractor catalog/service definitions that match this project.',
    },
    matchedPriceBookItems: {
      type: Type.ARRAY,
      description: 'Up to 6 directly matching Internal Price Book line items with their exact serviceId, category, item, unit, lowUnitPrice, and highUnitPrice.',
      items: {
        type: Type.OBJECT,
        properties: {
          serviceId: { type: Type.STRING },
          category: { type: Type.STRING },
          item: { type: Type.STRING },
          unit: { type: Type.STRING },
          lowUnitPrice: { type: Type.NUMBER },
          highUnitPrice: { type: Type.NUMBER },
        },
        required: ['serviceId', 'category', 'item', 'unit', 'lowUnitPrice', 'highUnitPrice'],
      },
    },
    questions: {
      type: Type.ARRAY,
      description: 'In analyze mode, 2 to 5 simple plain-English multiple-choice questions incorporating the contractor trade service questions. In finalize mode, return an empty array.',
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
      description: 'Complete editable estimator fields ready to pre-fill the editable estimate form. Keep numeric measurements at 0 unless explicitly given by the homeowner.',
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

function buildCatalogPrompt(
  catalogSummary?: CatalogCategorySummary[],
  priceBookSummary?: PriceBookAiSummaryItem[],
  renovationRates?: { lowPerSqFt: number; highPerSqFt: number },
  serviceDefinitions?: ServiceDefinitionAiSummary[]
): string {
  const sections: string[] = [];

  if (!Array.isArray(catalogSummary) || catalogSummary.length === 0) {
    sections.push(DEFAULT_CATALOG_GUIDE);
  } else {
    const lines = catalogSummary.map((cat) => {
      if (cat.isFullRenovation) {
        return `- ${cat.side} / ${cat.id} (${cat.label} — Full Renovation planner: uses areas[], renovationProjectType, projectCondition; set subcategoryId to "")`;
      }
      const subs = cat.subcategories
        .slice(0, 14)
        .map((s) => `${s.id} ["${s.label}", mode=${s.measurementMode}, unit=${s.primaryUnit}]`)
        .join('; ');
      return `- ${cat.side} / ${cat.id} (${cat.label}): ${subs}`;
    });
    sections.push(
      `ESTIMATOR CATEGORIES & SUBCATEGORIES:\n${lines.join('\n')}\n\nFULL RENOVATION VALID VALUES:\n- renovationProjectType: "Kitchen Renovation", "Bathroom Remodel", "Basement Finishing / Remodel", "Primary Suite Remodel", "Complete Interior Renovation", "Whole-Home Remodel", "Other Renovation Project"\n- projectCondition: "Existing space in good shape — updating finishes & layout", "Dated interior — standard demolition & full refresh", "Older / worn condition — repair & restoration expected", "Unfinished / open framing — build-out from bare structure", "Unsure — needs contractor on-site walkthrough"`
    );
  }

  if (renovationRates && (renovationRates.lowPerSqFt > 0 || renovationRates.highPerSqFt > 0)) {
    sections.push(
      `CONTRACTOR FULL RENOVATION RATE BASIS: $${renovationRates.lowPerSqFt} – $${renovationRates.highPerSqFt} per SF`
    );
  }

  if (Array.isArray(priceBookSummary) && priceBookSummary.length > 0) {
    const pbLines = priceBookSummary.slice(0, 180).map((it) => {
      const low = Number(it.lowUnitPrice || 0).toFixed(2);
      const bench = Number(it.benchmarkUnitPrice || 0).toFixed(2);
      const high = Number(it.highUnitPrice || 0).toFixed(2);
      const sid = it.serviceId ? `[${it.serviceId}] ` : '';
      return `- ${sid}${it.category} | ${it.item} (${it.unit}): $${low}–$${high} (bench $${bench})`;
    });
    sections.push(`INTERNAL CONTRACTOR PRICE BOOK (USE THESE LIVE RATES & SERVICE IDS):\n${pbLines.join('\n')}`);
  }

  if (Array.isArray(serviceDefinitions) && serviceDefinitions.length > 0) {
    const defLines = serviceDefinitions.slice(0, 24).map((d) => {
      const qs = (d.questions || [])
        .slice(0, 6)
        .map((q) => `${q.label}: [${(q.options || []).slice(0, 6).join(', ')}]`)
        .join(' | ');
      return `- ${d.category}: subcategories=[${(d.subcategories || []).join(', ')}]${qs ? ` · questions: ${qs}` : ''}`;
    });
    sections.push(`TRADE SUBCATEGORIES & CONTRACTOR INTAKE QUESTIONS:\n${defLines.join('\n')}`);
  }

  return sections.join('\n\n');
}

function extractRequestHost(req: express.Request): string {
  const rawForwarded = req.headers['x-forwarded-host'];
  const forwarded = Array.isArray(rawForwarded) ? rawForwarded[0] : rawForwarded;
  const rawHost = forwarded || req.headers.host || '';
  return String(rawHost)
    .split(',')[0]
    .trim()
    .toLowerCase()
    .replace(/:\d+$/, '')
    .replace(/\.+$/, '');
}

function isPreviewOrLocalHostServer(host: string): boolean {
  return (
    !host ||
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '0.0.0.0' ||
    host.endsWith('.run.app') ||
    host.endsWith('.web.app') ||
    host.endsWith('.firebaseapp.com') ||
    host.endsWith('.googleusercontent.com') ||
    /^\d{1,3}(\.\d{1,3}){3}$/.test(host)
  );
}

function isDedicatedFieldHostServer(host: string): boolean {
  return (
    host.startsWith('tme.') ||
    host.startsWith('field.') ||
    host.startsWith('app.') ||
    host.startsWith('crew.')
  );
}

function isBareApexHostServer(host: string): boolean {
  if (
    !host ||
    isPreviewOrLocalHostServer(host) ||
    isDedicatedFieldHostServer(host) ||
    host.startsWith('www.')
  ) {
    return false;
  }
  const parts = host.split('.').filter(Boolean);
  return parts.length === 2;
}

function isPublicStorefrontHostServer(host: string): boolean {
  return Boolean(host) && !isPreviewOrLocalHostServer(host) && !isDedicatedFieldHostServer(host);
}

function isFieldPwaAllowedServer(req: express.Request, host: string): boolean {
  if (isDedicatedFieldHostServer(host)) return true;
  if (!isPreviewOrLocalHostServer(host)) return false;
  const url = req.originalUrl || '';
  return /(?:[?&](?:mode=field|standalone=1|launch=field)\b|^\/(?:field|app)(?:$|[/?#]))/i.test(
    url
  );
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
  app.set('trust proxy', true);
  app.use(express.json({ limit: '4mb' }));

  // Edge host routing:
  // 1) Bare apex domains (thehousedrcny.com) -> permanent 301 to www.thehousedrcny.com
  // 2) Public website hosts never serve Field App PWA manifests or service workers
  app.use((req, res, next) => {
    if (req.path.startsWith('/api/')) {
      next();
      return;
    }
    const host = extractRequestHost(req);
    if ((req.method === 'GET' || req.method === 'HEAD') && isBareApexHostServer(host)) {
      res.redirect(301, `https://www.${host}${req.originalUrl || '/'}`);
      return;
    }
    if (
      isPublicStorefrontHostServer(host) &&
      (/^\/manifest\.webmanifest$/i.test(req.path) ||
        /^\/sw\.js$/i.test(req.path) ||
        /^\/workbox-.*\.js$/i.test(req.path) ||
        /^\/registerSW\.js$/i.test(req.path))
    ) {
      res.status(404).set('Cache-Control', 'no-store').send('Not found');
      return;
    }
    next();
  });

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
            'AI Project Guide requires a GEMINI_API_KEY configured in Settings > Secrets. You can still use the Quick Calculator tab right next to it.',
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
          : 'The House DR CNY';

      const catalogPrompt = buildCatalogPrompt(
        body.catalogSummary,
        body.priceBookSummary,
        body.renovationRates,
        body.serviceDefinitions
      );

      const systemInstruction = `You are a veteran residential remodeling estimator for ${companyName}.
Homeowners often don't know trade terminology, building codes, or exact square footage — they describe problems or wishes in plain everyday language (e.g., "my shower is gross and leaking", "rotting deck boards out back", "want to redo my kitchen and open a wall", "big hole in bedroom drywall").

Your job:
1. Interpret what the homeowner ACTUALLY needs in accurate residential construction scope using ONLY valid categoryId and subcategoryId values from the catalog below, AND match real Internal Price Book items (populate matchedPriceBookItems with their exact serviceId, category, item, unit, lowUnitPrice, and highUnitPrice from the Price Book below) and relevant suggestedSubcategories.
2. STRICT ZERO-START MEASUREMENT RULE:
   - ONLY populate non-zero measurements in estimatePatch (lengthFt, widthFt, heightFt, trimLinearFt, transitionLinearFt, doorCount, unitCount, areas[], walls[], gables[], openings[], linearRunsFt[], roofSections[]) if the homeowner EXPLICITLY stated those dimensions or quantities in their description or answers!
   - If the homeowner did NOT give dimensions, keep ALL numeric dimensions strictly at 0 (lengthFt: 0, widthFt: 0, heightFt: 0, trimLinearFt: 0, transitionLinearFt: 0, doorCount: 0, openingDeductionSqFt: 0, unitCount: 0, and leave arrays empty or 0-sized) so the estimate starts cleanly at $0 until measurements are entered.
3. Notice multi-room / full-remodel vs single-trade:
   - If the homeowner describes a multi-trade remodel of a kitchen, bathroom, basement, primary suite, or whole floor/home, map to side="interior", categoryId="full_renovation", subcategoryId="", and set renovationProjectType + projectCondition.
   - If they describe a focused trade (painting, drywall, flooring, shower tile, backsplash, deck, fence, siding, roof, windows/doors, trim carpentry/molding, or a specific Price Book trade), map directly to that exact categoryId and subcategoryId.
4. Include 3–5 concise items in whatIsNeededChecklist covering real contractor prerequisites homeowners forget (demolition/haul-away, waterproofing, subfloor/framing inspection, primer/prep, trim/transitions, on-site verification), grounded in the contractor's Price Book descriptions and pricing basis.
5. In mode="analyze":
   - Walk the customer through the matched trade's subcategories and contractor intake questions (see TRADE SUBCATEGORIES & CONTRACTOR INTAKE QUESTIONS below) translated into 3 to 5 fast, friendly, plain-English multiple-choice questions with tap-friendly options (plus allowCustomText=true where helpful).
   - Reference the Price Book scope/rate basis in friendlySummary or confidenceNote without inventing unrequested square footage.
6. In mode="finalize":
   - Combine the original description AND all questionnaire answers into the finalized estimatePatch ready to load into the editable estimator for saving, editing, or printing.
   - Set status="ready" and questions=[].
   - Respect any explicit measurements from answers or the original text, otherwise keep unmeasured dimensions at 0.
   - Write a crisp contractor-ready projectDescription (1–2 sentences) and put key homeowner answers + Price Book service notes cleanly into additionalNotes.

${catalogPrompt}`;

      const userPrompt =
        mode === 'finalize'
          ? `MODE: finalize
HOMEOWNER INITIAL DESCRIPTION:
${description}

QUESTIONNAIRE ANSWERS:
${answers.length > 0 ? answers.map((a, i) => `${i + 1}. Q: ${a.question}\n   A: ${a.answer}`).join('\n') : 'No additional answers provided.'}

Produce the finalized structured JSON estimatePatch ready to load into the editable estimate (keep any unspecified measurements at 0).`
          : `MODE: analyze
HOMEOWNER INITIAL DESCRIPTION:
${description}

Analyze what the homeowner wants against the Internal Contractor Price Book, identify matched Price Book items and subcategories, list what's typically needed, generate 3–5 plain-English follow-up questions matching the trade intake questions, and return estimatePatch (keep any unspecified measurements at 0).`;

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
          ? 'The AI Project Guide is temporarily busy (rate limit reached). Please wait a moment and retry, or try the Quick Calculator.'
          : status === 403 || status === 400
            ? 'AI Project Guide API key configuration error. Please check GEMINI_API_KEY in Settings > Secrets.'
            : 'Unable to analyze your project right now. Please try again or use the Quick Calculator tab.';

      console.error('[AI Scope Estimator Error]', message);
      res.status(status).json({ error: userMessage });
    }
  });

  // ── Registration & Onboarding Email Dispatch Endpoints ─────────────────────
  const emailOutboxLog: Array<{
    id: string;
    to: string;
    subject: string;
    category: string;
    deliveryStatus: 'sent' | 'logged_fallback';
    provider: string;
    sentAt: string;
  }> = [];

  const escapeEmailHtml = (val: string): string =>
    val
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');

  const safeHttpUrl = (raw?: string): string => {
    if (!raw || typeof raw !== 'string') return '';
    try {
      const parsed = new URL(raw.trim());
      return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? parsed.toString() : '';
    } catch {
      return '';
    }
  };

  app.get('/api/emails/status', (_req, res) => {
    const hasResend = Boolean(process.env.RESEND_API_KEY?.trim());
    const hasWebhook = Boolean(process.env.REGISTRATION_EMAIL_WEBHOOK_URL?.trim());
    res.json({
      ok: true,
      providerConfigured: hasResend || hasWebhook,
      provider: hasResend ? 'resend' : hasWebhook ? 'webhook' : 'in_app_logged',
      recentCount: emailOutboxLog.length,
      recent: emailOutboxLog.slice(0, 20),
    });
  });

  app.post('/api/emails/registration', async (req, res) => {
    try {
      const payload = (req.body ?? {}) as {
        to?: unknown;
        recipientName?: unknown;
        subject?: unknown;
        body?: unknown;
        category?: unknown;
        companyName?: unknown;
        actionUrl?: unknown;
        actionLabel?: unknown;
        replyTo?: unknown;
      };

      const to = typeof payload.to === 'string' ? payload.to.replace(/[\r\n]/g, '').trim().toLowerCase() : '';
      const subject =
        typeof payload.subject === 'string'
          ? payload.subject.replace(/[\r\n]/g, ' ').trim().slice(0, 180)
          : '';
      const bodyText =
        typeof payload.body === 'string' ? payload.body.trim().slice(0, 4000) : '';
      const recipientName =
        typeof payload.recipientName === 'string'
          ? payload.recipientName.replace(/[\r\n]/g, ' ').trim().slice(0, 120)
          : '';
      const category =
        typeof payload.category === 'string'
          ? payload.category.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64) || 'registration'
          : 'registration';
      const companyName =
        typeof payload.companyName === 'string'
          ? payload.companyName.trim().slice(0, 140) || 'THDR Platform'
          : 'THDR Platform';
      const actionUrl = safeHttpUrl(typeof payload.actionUrl === 'string' ? payload.actionUrl : '');
      const actionLabel =
        typeof payload.actionLabel === 'string'
          ? payload.actionLabel.trim().slice(0, 80) || 'Open Workspace'
          : 'Open Workspace';
      const replyTo =
        typeof payload.replyTo === 'string' &&
        /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payload.replyTo.trim())
          ? payload.replyTo.trim().toLowerCase()
          : '';

      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) {
        res.status(400).json({ ok: false, error: 'A valid recipient email address is required.' });
        return;
      }
      if (!subject || !bodyText) {
        res.status(400).json({ ok: false, error: 'Email subject and body are required.' });
        return;
      }

      const greetingLine = recipientName ? `Hello ${recipientName},` : 'Hello,';
      const fullPlainText = [
        greetingLine,
        '',
        bodyText,
        ...(actionUrl ? ['', `${actionLabel}: ${actionUrl}`] : []),
        '',
        `— ${companyName}`,
      ].join('\n');

      const htmlBody = `
        <div style="font-family:Inter,Arial,sans-serif;background:#08172E;color:#E6E6E6;padding:28px;">
          <div style="max-width:600px;margin:0 auto;background:#0B1F3B;border:1px solid #2A4E7D;border-radius:10px;padding:26px;">
            <div style="font-size:11px;font-weight:700;letter-spacing:0.14em;text-transform:uppercase;color:#4DA3FF;margin-bottom:8px;">
              ${escapeEmailHtml(companyName)} · Registration &amp; Onboarding
            </div>
            <h2 style="margin:0 0 14px 0;font-size:19px;color:#FFFFFF;">${escapeEmailHtml(subject)}</h2>
            <p style="margin:0 0 12px 0;font-size:14px;color:#E6E6E6;">${escapeEmailHtml(greetingLine)}</p>
            <div style="font-size:14px;line-height:1.65;color:#E6E6E6;white-space:pre-wrap;">${escapeEmailHtml(bodyText)}</div>
            ${
              actionUrl
                ? `<div style="margin-top:20px;">
                    <a href="${escapeEmailHtml(actionUrl)}" style="display:inline-block;padding:11px 18px;background:#0078FF;color:#FFFFFF;text-decoration:none;border-radius:6px;font-weight:700;font-size:13px;">
                      ${escapeEmailHtml(actionLabel)}
                    </a>
                  </div>`
                : ''
            }
            <hr style="border:0;border-top:1px solid #2A4E7D;margin:22px 0 14px 0;" />
            <div style="font-size:12px;color:#9BB4D4;">
              Sent via ${escapeEmailHtml(companyName)} Notification &amp; Registration Hub
            </div>
          </div>
        </div>
      `;

      const mailtoUrl = `mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(fullPlainText)}`;
      const dispatchId = `mail_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;

      const resendApiKey = process.env.RESEND_API_KEY?.trim();
      const fromEmail =
        process.env.RESEND_FROM_EMAIL?.trim() || 'THDR Platform <onboarding@resend.dev>';
      const webhookUrl = safeHttpUrl(process.env.REGISTRATION_EMAIL_WEBHOOK_URL);

      let delivered = false;
      let provider = 'in_app_logged';
      let providerMessageId = dispatchId;

      if (resendApiKey) {
        const resendRes = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${resendApiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            from: fromEmail,
            to: [to],
            ...(replyTo ? { reply_to: replyTo } : {}),
            subject,
            text: fullPlainText,
            html: htmlBody,
          }),
        });
        if (resendRes.ok) {
          const data = (await resendRes.json().catch(() => ({}))) as { id?: string };
          delivered = true;
          provider = 'resend';
          if (data.id) providerMessageId = data.id;
        } else {
          const errText = await resendRes.text().catch(() => '');
          console.warn('[Registration Email Resend Fallback]', resendRes.status, errText.slice(0, 200));
        }
      } else if (webhookUrl) {
        const whRes = await fetch(webhookUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: dispatchId,
            to,
            recipientName,
            replyTo,
            subject,
            text: fullPlainText,
            html: htmlBody,
            category,
            companyName,
            actionUrl,
            sentAt: new Date().toISOString(),
          }),
        });
        if (whRes.ok) {
          delivered = true;
          provider = 'webhook';
        } else {
          console.warn('[Registration Email Webhook Fallback]', whRes.status);
        }
      }

      const deliveryStatus: 'sent' | 'logged_fallback' = delivered ? 'sent' : 'logged_fallback';
      emailOutboxLog.unshift({
        id: providerMessageId,
        to,
        subject,
        category,
        deliveryStatus,
        provider,
        sentAt: new Date().toISOString(),
      });
      if (emailOutboxLog.length > 100) emailOutboxLog.length = 100;

      res.json({
        ok: true,
        delivered,
        deliveryStatus,
        provider,
        messageId: providerMessageId,
        mailtoUrl,
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      console.error('[Registration Email API Error]', message);
      res.status(500).json({ ok: false, error: 'Failed to process registration email.' });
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
    app.use(express.static(distPath, { index: false }));
    app.get('*', (req, res) => {
      const indexHtml = path.join(distPath, 'index.html');
      if (!fs.existsSync(indexHtml)) {
        res.status(404).send('Build output not found. Run npm run build first.');
        return;
      }
      const host = extractRequestHost(req);
      let html = fs.readFileSync(indexHtml, 'utf8');
      const canonicalOrigin =
        host && !isPreviewOrLocalHostServer(host)
          ? `https://${host}`
          : 'https://www.thehousedrcny.com';
      html = html
        .replace(
          /<meta\s+property="og:url"\s+content="[^"]*"\s*\/?>/i,
          `<meta property="og:url" content="${canonicalOrigin}/" />`
        )
        .replace(
          /<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/i,
          `<link rel="canonical" href="${canonicalOrigin}/" />`
        );

      if (!isFieldPwaAllowedServer(req, host)) {
        html = html
          .replace(/<link[^>]*rel=["']manifest["'][^>]*>\s*/gi, '')
          .replace(
            /<meta[^>]*name=["'](?:mobile-web-app-capable|apple-mobile-web-app-capable)["'][^>]*>\s*/gi,
            ''
          );
      }

      if (isPublicStorefrontHostServer(host)) {
        html = html.replace(
          /<title>[^<]*<\/title>/i,
          '<title>The House DR Home Improvement — Home Remodeling &amp; Estimates</title>'
        );
      } else if (isDedicatedFieldHostServer(host)) {
        html = html.replace(
          /<title>[^<]*<\/title>/i,
          '<title>The Mindless Estimator — Field App</title>'
        );
      }

      res.set('Cache-Control', 'no-cache');
      res.type('html').send(html);
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(
      `THDR Estimator server listening on http://0.0.0.0:${PORT} (${IS_DEV ? 'dev' : 'production'})`
    );
  });
}

void createApp();
