import fs from 'fs';
import path from 'path';
import { jsPDF } from 'jspdf';
import {
  AppSettings,
  Customer,
  DEFAULT_APP_SETTINGS,
  PdfLogoMode,
  PriceBookItem,
  EstimateDraft,
} from '../types/models';
import { loadSeedPriceBook } from './codec';
import { EstimatorEngine } from './estimatorEngine';
import {
  PROPOSAL_LOGO_HERO_PATH,
  ProposalDocumentModel,
  ResolvedPdfLineDetail,
  buildBlueStippleDots,
  buildDocumentNumber,
  buildEstimateHtmlWithReport,
  buildProposalDocumentModel,
} from './printHelper';
import {
  isEstimateIssued,
  snapshotEstimateDescriptions,
} from './serviceDescriptionRegistry';

export interface StoredEstimateRecord {
  estimateId: string;
  draft: EstimateDraft;
  customer: Customer | null;
  settings: AppSettings;
  priceBook: PriceBookItem[];
  storedAt: string;
}

export interface StoredPdfMetadata {
  pdfId: string;
  estimateId: string;
  documentNumber: string;
  filename: string;
  pdfRef: string;
  pdfUrl: string;
  htmlUrl: string;
  generatedAt: string;
  lineItemCount: number;
  descriptionsIncludedCount: number;
  warnings: string[];
  pdfByteLength: number;
}

export interface PdfDocumentStorageAdapter {
  savePdfDocument(params: {
    pdfId: string;
    estimateId: string;
    pdfBytes: Uint8Array;
    html: string;
    metadata: StoredPdfMetadata;
  }): Promise<{ pdfRef: string; pdfUrl: string; htmlUrl: string }>;
  getPdfMetadata(pdfId: string): Promise<StoredPdfMetadata | null>;
  getPdfBinary(pdfId: string): Promise<Buffer | null>;
  getPdfHtml(pdfId: string): Promise<string | null>;
  listPdfsForEstimate(estimateId: string): Promise<StoredPdfMetadata[]>;
  deletePdf(pdfId: string): Promise<boolean>;
}

export interface GenerateEstimatePdfInput {
  draft?: EstimateDraft;
  customer?: Customer | null;
  settings?: AppSettings;
  priceBook?: PriceBookItem[];
  showOwnerWarningsInHtml?: boolean;
  storageAdapter?: PdfDocumentStorageAdapter;
}

export interface GeneratedEstimatePdfResult extends StoredPdfMetadata {
  ok: true;
  html: string;
  pdfBytes: Uint8Array;
  resolvedLines: ResolvedPdfLineDetail[];
  snapshottedDraft: EstimateDraft;
}

const SAFE_ID_REGEX = /^[A-Za-z0-9_-]{1,90}$/;

export function assertSafeIdentifier(raw: string | number, label: string): string {
  const clean = String(raw ?? '').trim();
  if (!clean || !SAFE_ID_REGEX.test(clean)) {
    throw new Error(
      `Invalid ${label}: "${clean}". Must be 1-90 alphanumeric, underscore, or hyphen characters.`
    );
  }
  return clean;
}

// ── In-memory + disk-backed estimate registry for backend generateEstimatePDF(estimateId) ──
const serverEstimateStore = new Map<string, StoredEstimateRecord>();

export function registerEstimateInServerStore(
  estimateId: string | number,
  record: {
    draft: EstimateDraft;
    customer?: Customer | null;
    settings?: AppSettings;
    priceBook?: PriceBookItem[];
  }
): StoredEstimateRecord {
  const safeId = assertSafeIdentifier(estimateId, 'estimateId');
  const stored: StoredEstimateRecord = {
    estimateId: safeId,
    draft: record.draft,
    customer: record.customer ?? null,
    settings: record.settings ?? DEFAULT_APP_SETTINGS,
    priceBook:
      Array.isArray(record.priceBook) && record.priceBook.length > 0
        ? record.priceBook
        : loadSeedPriceBook().items,
    storedAt: new Date().toISOString(),
  };
  serverEstimateStore.set(safeId, stored);
  return stored;
}

export function getEstimateFromServerStore(
  estimateId: string | number
): StoredEstimateRecord | null {
  const safeId = assertSafeIdentifier(estimateId, 'estimateId');
  return serverEstimateStore.get(safeId) ?? null;
}

export function deleteEstimateFromServerStore(estimateId: string | number): boolean {
  const safeId = assertSafeIdentifier(estimateId, 'estimateId');
  return serverEstimateStore.delete(safeId);
}

// ── Default Node Filesystem Document Storage Adapter (path-confined) ──
export function createFilesystemPdfStorageAdapter(
  rootDir: string = path.resolve(process.cwd(), 'data', 'generated_pdfs')
): PdfDocumentStorageAdapter {
  const resolvedRoot = path.resolve(rootDir);

  function ensureDir() {
    if (!fs.existsSync(resolvedRoot)) {
      fs.mkdirSync(resolvedRoot, { recursive: true });
    }
  }

  function safeChildPath(pdfId: string, ext: '.pdf' | '.html' | '.json'): string {
    const cleanId = assertSafeIdentifier(pdfId, 'pdfId');
    const target = path.resolve(resolvedRoot, `${cleanId}${ext}`);
    if (!target.startsWith(resolvedRoot + path.sep)) {
      throw new Error('Blocked path traversal attempt in PDF document storage.');
    }
    return target;
  }

  return {
    async savePdfDocument({ pdfId, pdfBytes, html, metadata }) {
      ensureDir();
      const pdfPath = safeChildPath(pdfId, '.pdf');
      const htmlPath = safeChildPath(pdfId, '.html');
      const metaPath = safeChildPath(pdfId, '.json');

      await fs.promises.writeFile(pdfPath, Buffer.from(pdfBytes));
      await fs.promises.writeFile(htmlPath, html, 'utf8');
      await fs.promises.writeFile(metaPath, JSON.stringify(metadata, null, 2), 'utf8');

      return {
        pdfRef: metadata.pdfRef,
        pdfUrl: metadata.pdfUrl,
        htmlUrl: metadata.htmlUrl,
      };
    },

    async getPdfMetadata(pdfId) {
      const metaPath = safeChildPath(pdfId, '.json');
      if (!fs.existsSync(metaPath)) return null;
      const raw = await fs.promises.readFile(metaPath, 'utf8');
      return JSON.parse(raw) as StoredPdfMetadata;
    },

    async getPdfBinary(pdfId) {
      const pdfPath = safeChildPath(pdfId, '.pdf');
      if (!fs.existsSync(pdfPath)) return null;
      return fs.promises.readFile(pdfPath);
    },

    async getPdfHtml(pdfId) {
      const htmlPath = safeChildPath(pdfId, '.html');
      if (!fs.existsSync(htmlPath)) return null;
      return fs.promises.readFile(htmlPath, 'utf8');
    },

    async listPdfsForEstimate(estimateId) {
      const cleanEstimateId = assertSafeIdentifier(estimateId, 'estimateId');
      ensureDir();
      const files = await fs.promises.readdir(resolvedRoot);
      const metas: StoredPdfMetadata[] = [];
      for (const file of files) {
        if (!file.endsWith('.json')) continue;
        try {
          const raw = await fs.promises.readFile(path.join(resolvedRoot, file), 'utf8');
          const parsed = JSON.parse(raw) as StoredPdfMetadata;
          if (parsed.estimateId === cleanEstimateId) {
            metas.push(parsed);
          }
        } catch {
          // Skip unreadable index entries
        }
      }
      return metas.sort((a, b) => b.generatedAt.localeCompare(a.generatedAt));
    },

    async deletePdf(pdfId) {
      let deletedAny = false;
      for (const ext of ['.pdf', '.html', '.json'] as const) {
        const target = safeChildPath(pdfId, ext);
        if (fs.existsSync(target)) {
          await fs.promises.unlink(target);
          deletedAny = true;
        }
      }
      return deletedAny;
    },
  };
}

export const defaultPdfStorageAdapter = createFilesystemPdfStorageAdapter();

type RgbTuple = [number, number, number];

function hexToRgb(hex: string, fallback: RgbTuple = [0, 120, 255]): RgbTuple {
  const clean = (hex || '').trim().replace(/^#/, '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) return fallback;
  return [
    parseInt(full.slice(0, 2), 16),
    parseInt(full.slice(2, 4), 16),
    parseInt(full.slice(4, 6), 16),
  ];
}

let cachedProposalHeroAsset: { dataUri: string; format: 'JPEG' | 'PNG' } | null = null;

function resolveAssetImageDataUri(
  settings: AppSettings
): { dataUri: string; format: 'JPEG' | 'PNG' } | null {
  if (settings.pdfLogoMode === PdfLogoMode.CUSTOM_PDF_IMAGE && settings.customPdfLogoPath) {
    const custom = settings.customPdfLogoPath.trim();
    const match = custom.match(/^data:image\/(png|jpeg|jpg);base64,/i);
    if (match) {
      return {
        dataUri: custom,
        format: match[1].toLowerCase() === 'png' ? 'PNG' : 'JPEG',
      };
    }
    if (/^\/?assets\//i.test(custom)) {
      const rel = custom.replace(/^\/+/, '');
      const candidates = [
        path.resolve(process.cwd(), 'public', rel),
        path.resolve(process.cwd(), 'dist', rel),
      ];
      for (const candidate of candidates) {
        if (fs.existsSync(candidate)) {
          try {
            const buf = fs.readFileSync(candidate);
            const isPng = candidate.toLowerCase().endsWith('.png');
            const mime = isPng ? 'image/png' : 'image/jpeg';
            return {
              dataUri: `data:${mime};base64,${buf.toString('base64')}`,
              format: isPng ? 'PNG' : 'JPEG',
            };
          } catch {
            // Fall through to proposal hero logo
          }
        }
      }
    }
  }

  if (cachedProposalHeroAsset) {
    return cachedProposalHeroAsset;
  }

  const relHero = PROPOSAL_LOGO_HERO_PATH.replace(/^\/+/, '');
  const defaultCandidates = [
    path.resolve(process.cwd(), 'public', relHero),
    path.resolve(process.cwd(), 'dist', relHero),
    path.resolve(process.cwd(), 'public/assets/branding/thdr_pdf_blueprint_header.jpg'),
  ];
  for (const filePath of defaultCandidates) {
    if (fs.existsSync(filePath)) {
      try {
        const buf = fs.readFileSync(filePath);
        const isPng = filePath.toLowerCase().endsWith('.png');
        const mime = isPng ? 'image/png' : 'image/jpeg';
        cachedProposalHeroAsset = {
          dataUri: `data:${mime};base64,${buf.toString('base64')}`,
          format: isPng ? 'PNG' : 'JPEG',
        };
        return cachedProposalHeroAsset;
      } catch {
        // Ignore read failure and continue
      }
    }
  }
  return null;
}

/**
 * Draws the subtle monochrome construction-tool line-art watermark across the PDF page.
 */
function drawToolWatermarkGrid(doc: jsPDF, pageWidth: number, pageHeight: number) {
  const stepX = 165;
  const stepY = 165;
  doc.setDrawColor(231, 235, 240);
  doc.setLineWidth(0.75);

  for (let gy = 20; gy < pageHeight; gy += stepY) {
    for (let gx = 16; gx < pageWidth; gx += stepX) {
      // Paint roller motif
      doc.roundedRect(gx + 6, gy + 6, 28, 10, 2, 2, 'D');
      doc.line(gx + 34, gy + 11, gx + 40, gy + 11);
      doc.line(gx + 40, gy + 11, gx + 40, gy + 24);
      doc.line(gx + 40, gy + 24, gx + 20, gy + 24);
      doc.line(gx + 20, gy + 24, gx + 20, gy + 36);
      doc.roundedRect(gx + 17, gy + 36, 6, 13, 1.5, 1.5, 'D');

      // Brick wall motif
      doc.rect(gx + 68, gy + 8, 34, 21, 'D');
      doc.line(gx + 68, gy + 15, gx + 102, gy + 15);
      doc.line(gx + 68, gy + 22, gx + 102, gy + 22);
      doc.line(gx + 80, gy + 8, gx + 80, gy + 15);
      doc.line(gx + 91, gy + 15, gx + 91, gy + 22);
      doc.line(gx + 80, gy + 22, gx + 80, gy + 29);

      // Gear circle motif
      doc.circle(gx + 134, gy + 22, 11, 'D');
      doc.circle(gx + 134, gy + 22, 4.5, 'D');

      // Hard hat motif
      doc.line(gx + 8, gy + 92, gx + 46, gy + 92);
      doc.roundedRect(gx + 12, gy + 74, 30, 18, 8, 8, 'D');
      doc.line(gx + 27, gy + 74, gx + 27, gy + 87);

      // Saw / Ruler motif
      doc.rect(gx + 68, gy + 70, 38, 11, 'D');
      doc.roundedRect(gx + 58, gy + 68, 10, 15, 2, 2, 'D');

      // Lightbulb motif
      doc.circle(gx + 132, gy + 80, 9, 'D');
      doc.line(gx + 128, gy + 91, gx + 136, gy + 91);
      doc.line(gx + 129, gy + 94, gx + 135, gy + 94);

      // Hammer & wrench handles
      doc.rect(gx + 20, gy + 114, 5, 32, 'D');
      doc.rect(gx + 12, gy + 110, 22, 6, 'D');
      doc.rect(gx + 76, gy + 116, 5, 30, 'D');
      doc.circle(gx + 78.5, gy + 113, 6.5, 'D');
    }
  }
}

/**
 * Renders a real, standards-compliant binary PDF (%PDF-1.x) using jsPDF
 * with 1:1 visual and structural parity with `buildEstimateHtmlWithReport()` (`printHelper.ts`).
 */
function renderBinaryEstimatePdf(params: {
  draft: EstimateDraft;
  customer: Customer | null;
  settings: AppSettings;
  model: ProposalDocumentModel;
}): Uint8Array {
  const { draft, settings, model } = params;

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'pt',
    format: 'letter',
  });

  const pageWidth = doc.internal.pageSize.getWidth(); // 612pt
  const pageHeight = doc.internal.pageSize.getHeight(); // 792pt
  const marginX = 32;
  const contentWidth = pageWidth - marginX * 2; // 548pt

  const INK: RgbTuple = [17, 24, 39]; // #111827
  const BORDER_DARK: RgbTuple = [31, 41, 55]; // #1F2937
  const HEADER_GRAY: RgbTuple = [196, 196, 196]; // #C4C4C4
  const TITLE_NAVY: RgbTuple = [30, 58, 95]; // #1E3A5F
  const MUTED_GRAY: RgbTuple = [75, 85, 99]; // #4B5563
  const BLUE_BADGE: RgbTuple = [0, 82, 204]; // #0052CC
  const WHITE: RgbTuple = [255, 255, 255];

  const decoratePage = () => {
    doc.setFillColor(...WHITE);
    doc.rect(0, 0, pageWidth, pageHeight, 'F');
    drawToolWatermarkGrid(doc, pageWidth, pageHeight);
  };

  decoratePage();
  let y = 28;

  const ensureSpace = (neededPt: number, onNewPage?: () => void) => {
    if (y + neededPt > pageHeight - 32) {
      doc.addPage();
      decoratePage();
      y = 30;
      onNewPage?.();
    }
  };

  // ============================================================================
  // PAGE 1 TOP HEADER GRID: Hero Logo PNG (Left) + Proposal Title & Client Box (Right)
  // ============================================================================
  const headerGap = 16;
  const leftColW = (contentWidth - headerGap) / 2; // 266pt
  const rightColW = leftColW; // 266pt — exact same width as left hero column
  const rightColX = marginX + leftColW + headerGap;

  // Script-style Document Title above Client Box
  doc.setFont('times', 'bolditalic');
  doc.setFontSize(26);
  doc.setTextColor(...TITLE_NAVY);
  const titleCenterX = rightColX + rightColW / 2;
  const titleY = y + 20;
  doc.text(model.docTitleDisplay, titleCenterX, titleY, { align: 'center' });
  const titleTw = doc.getTextWidth(model.docTitleDisplay);
  doc.setDrawColor(...TITLE_NAVY);
  doc.setLineWidth(1.4);
  doc.line(titleCenterX - titleTw / 2 - 4, titleY + 4, titleCenterX + titleTw / 2 + 4, titleY + 4);

  // Measure Left Hero PNG dimensions first so the Customer Info box matches its size 1:1
  const showHeaderBanner =
    settings.pdfShowBrandBadge && settings.pdfLogoMode !== PdfLogoMode.HIDDEN;
  const heroAsset =
    showHeaderBanner && settings.pdfLogoMode !== PdfLogoMode.TEXT_BADGE
      ? resolveAssetImageDataUri(settings)
      : null;

  let heroDrawW = leftColW;
  let heroDrawH = Math.round((leftColW / 1.75) * 10) / 10; // 152pt at 266pt width (1.75:1)
  if (heroAsset) {
    try {
      const props = doc.getImageProperties(heroAsset.dataUri);
      const ratio = props.width > 0 && props.height > 0 ? props.width / props.height : 1.75;
      heroDrawW = leftColW;
      heroDrawH = heroDrawW / ratio;
      if (heroDrawH > 185) {
        heroDrawH = 185;
        heroDrawW = heroDrawH * ratio;
      }
    } catch {
      heroDrawW = leftColW;
      heroDrawH = leftColW / 1.75;
    }
  }

  // Client Info Box (inside blue stippled rounded frame, sized to match Hero height & width)
  const clientBoxY = titleY + 11;
  const clientBoxPad = 4.5;
  const innerClientX = rightColX + clientBoxPad;
  const innerClientW = rightColW - clientBoxPad * 2;
  const labelW = 90;
  const valW = innerClientW - labelW;

  const baseClientRows = model.clientRows.map((row) => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.8);
    const wrapped = doc.splitTextToSize(row.value || '', valW - 10);
    const lineCnt = Math.max(1, row.value ? wrapped.length : 1);
    const rowH = Math.max(20, lineCnt * 10.5 + 8);
    return { row, wrapped, rowH };
  });

  const naturalOuterClientH =
    baseClientRows.reduce((s, r) => s + r.rowH, 0) + clientBoxPad * 2;
  const matchedOuterClientH = Math.max(naturalOuterClientH, heroDrawH);
  const extraClientH = matchedOuterClientH - naturalOuterClientH;
  const extraPerRow = baseClientRows.length > 0 ? extraClientH / baseClientRows.length : 0;
  const computedClientRows = baseClientRows.map((r) => ({
    ...r,
    rowH: r.rowH + extraPerRow,
  }));
  const outerClientH = matchedOuterClientH;

  let cyClient = clientBoxY + clientBoxPad;
  for (const item of computedClientRows) {
    doc.setFillColor(...HEADER_GRAY);
    doc.setDrawColor(...BORDER_DARK);
    doc.setLineWidth(0.7);
    doc.rect(innerClientX, cyClient, labelW, item.rowH, 'FD');

    // Transparent value cell over watermark
    doc.rect(innerClientX + labelW, cyClient, valW, item.rowH, 'D');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(...INK);
    doc.text(item.row.label, innerClientX + labelW / 2, cyClient + item.rowH / 2 + 3, {
      align: 'center',
    });

    if (item.row.value) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.8);
      doc.setTextColor(...INK);
      const textBlockH = item.wrapped.length * 10.5;
      const valY = cyClient + (item.rowH - textBlockH) / 2 + 8;
      doc.text(item.wrapped, innerClientX + labelW + 6, valY);
    }
    cyClient += item.rowH;
  }

  // Stippled blue border around Client Info box
  const dots = buildBlueStippleDots(rightColW, outerClientH, 12, 2.5);
  for (const d of dots) {
    doc.setFillColor(...hexToRgb(d.color, BLUE_BADGE));
    doc.circle(rightColX + d.cx, clientBoxY + d.cy, d.r * 0.65, 'F');
  }

  // Reference caption below Client box
  const metaLineY = clientBoxY + outerClientH + 10;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(...MUTED_GRAY);
  const metaStr = `Ref: ${model.docNumber}${
    draft.date?.trim() ? ` · Date: ${draft.date.trim()}` : ''
  }${model.isProposal && draft.validUntil?.trim() ? ` · Valid Until: ${draft.validUntil.trim()}` : ''}`;
  doc.text(metaStr, rightColX + rightColW - 4, metaLineY, { align: 'right' });

  // Left Column: Proposal Hero PNG (aligned 1:1 with Client Info box)
  const heroCenterY = clientBoxY + outerClientH / 2;

  if (showHeaderBanner && settings.pdfLogoMode !== PdfLogoMode.TEXT_BADGE) {
    if (heroAsset) {
      try {
        const drawX = marginX + (leftColW - heroDrawW) / 2;
        const drawY = clientBoxY + (outerClientH - heroDrawH) / 2;
        doc.addImage(
          heroAsset.dataUri,
          heroAsset.format,
          drawX,
          drawY,
          heroDrawW,
          heroDrawH,
          undefined,
          'FAST'
        );
      } catch {
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(13);
        doc.setTextColor(...BLUE_BADGE);
        doc.text(model.companyHeading, marginX + leftColW / 2, heroCenterY, { align: 'center' });
      }
    }
  } else {
    const boxH = outerClientH;
    const boxY = clientBoxY;
    doc.setDrawColor(...BLUE_BADGE);
    doc.setLineWidth(2.2);
    doc.roundedRect(marginX, boxY, leftColW, boxH, 10, 10, 'D');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(...BLUE_BADGE);
    doc.text(model.companyHeading, marginX + leftColW / 2, boxY + boxH / 2 + 4, { align: 'center' });
  }

  y = Math.max(metaLineY + 14, clientBoxY + outerClientH + 22);

  // ============================================================================
  // PAGE 1 MIDDLE: PROJECT SUMMARY TABLE
  // ============================================================================
  const summaryTitle =
    settings.pdfProjectSectionTitle.trim() &&
    settings.pdfProjectSectionTitle.trim() !== 'Project Description'
      ? settings.pdfProjectSectionTitle.trim()
      : 'Project Summary';

  const sumPriceW = 122;
  const sumDescW = contentWidth - sumPriceW;

  const drawSummaryHeader = () => {
    doc.setFillColor(...HEADER_GRAY);
    doc.setDrawColor(...BORDER_DARK);
    doc.setLineWidth(0.8);
    doc.rect(marginX, y, contentWidth, 21, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(...INK);
    doc.text(summaryTitle, marginX + contentWidth / 2, y + 14, { align: 'center' });
    y += 21;
  };

  drawSummaryHeader();

  if (model.resolvedLines.length === 0) {
    doc.setDrawColor(...BORDER_DARK);
    doc.setLineWidth(0.7);
    doc.rect(marginX, y, contentWidth, 24, 'D');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(...MUTED_GRAY);
    doc.text('No billable services added to rooms yet.', marginX + contentWidth / 2, y + 15, {
      align: 'center',
    });
    y += 24;
  } else {
    for (const line of model.resolvedLines) {
      const pbSuffix =
        line.itemName && line.itemName !== line.serviceName ? ` (${line.itemName})` : '';
      const sidSuffix = line.serviceId ? ` [${line.serviceId}]` : '';
      const headingStr = `${line.roomName} — ${line.serviceName}${pbSuffix}${sidSuffix}`;

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      const headingLines = doc.splitTextToSize(headingStr, sumDescW - 14);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.2);
      const descLines = line.description.trim()
        ? doc.splitTextToSize(line.description.trim(), sumDescW - 14)
        : [];
      const subcatText =
        line.subcategories && line.subcategories.length > 0
          ? `Scope: ${line.subcategories.join(', ')}`
          : '';
      const subcatLines = subcatText ? doc.splitTextToSize(subcatText, sumDescW - 14) : [];
      const notesLines = line.scopeNotes?.trim()
        ? doc.splitTextToSize(line.scopeNotes.trim(), sumDescW - 14)
        : [];

      let rowH = 6 + headingLines.length * 10.5;
      if (descLines.length > 0) rowH += 2 + descLines.length * 10;
      if (subcatLines.length > 0) rowH += 2 + subcatLines.length * 9.5;
      if (notesLines.length > 0) rowH += 2 + notesLines.length * 9.5;
      rowH = Math.max(24, rowH + 6);

      ensureSpace(rowH + 4, drawSummaryHeader);

      doc.setDrawColor(...BORDER_DARK);
      doc.setLineWidth(0.7);
      doc.rect(marginX, y, contentWidth, rowH, 'D');

      let cy = y + 12.5;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.setTextColor(...INK);
      doc.text(headingLines, marginX + 8, cy);
      cy += headingLines.length * 10.5;

      if (descLines.length > 0) {
        cy += 2;
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8.2);
        doc.setTextColor(31, 41, 55);
        doc.text(descLines, marginX + 8, cy);
        cy += descLines.length * 10;
      }
      if (subcatLines.length > 0) {
        cy += 2;
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8);
        doc.setTextColor(...MUTED_GRAY);
        doc.text(subcatLines, marginX + 8, cy);
        cy += subcatLines.length * 9.5;
      }
      if (notesLines.length > 0) {
        cy += 2;
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8);
        doc.setTextColor(...MUTED_GRAY);
        doc.text(notesLines, marginX + 8, cy);
      }

      // Price column
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.6);
      doc.setTextColor(...MUTED_GRAY);
      doc.text(
        `${EstimatorEngine.formatQty(line.quantity)} ${line.unit} × ${EstimatorEngine.formatMoney(line.rate, model.currency)}`,
        marginX + contentWidth - 8,
        y + 11.5,
        { align: 'right' }
      );
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.2);
      doc.setTextColor(...INK);
      doc.text(
        EstimatorEngine.formatMoney(line.lineTotal, model.currency),
        marginX + contentWidth - 8,
        y + 21.5,
        { align: 'right' }
      );

      y += rowH;
    }
  }

  // Subtle clean ruled filler rows for short estimates (up to 5 lines total)
  const padNeeded = Math.max(0, 5 - Math.max(1, model.resolvedLines.length));
  for (let i = 0; i < padNeeded; i++) {
    ensureSpace(19, drawSummaryHeader);
    doc.setDrawColor(...BORDER_DARK);
    doc.setLineWidth(0.7);
    doc.rect(marginX, y, contentWidth, 18, 'D');
    y += 18;
  }

  // Project Summary Footer Rows
  const summaryFooterRows: { label: string; value: string; bold?: boolean }[] = [
    { label: 'Final Cleanup & Punch List', value: 'Included' },
  ];
  if (model.discount > 0 || model.taxPct > 0) {
    summaryFooterRows.push({
      label: 'Services Subtotal',
      value: EstimatorEngine.formatMoney(model.subtotal, model.currency),
    });
  }
  if (model.discount > 0) {
    summaryFooterRows.push({
      label: 'Discount',
      value: `-${EstimatorEngine.formatMoney(model.discount, model.currency)}`,
    });
  }
  if (model.taxPct > 0) {
    summaryFooterRows.push({
      label: `Tax (${EstimatorEngine.formatQty(model.taxPct)}%)`,
      value: EstimatorEngine.formatMoney(model.taxAmount, model.currency),
    });
  }
  summaryFooterRows.push({
    label: model.isProposal ? 'Total Contract Price' : 'Total Estimate Price',
    value: EstimatorEngine.formatMoney(model.grandTotal, model.currency),
    bold: true,
  });

  for (const fr of summaryFooterRows) {
    ensureSpace(20, drawSummaryHeader);
    doc.setDrawColor(...BORDER_DARK);
    doc.setLineWidth(0.7);
    doc.rect(marginX, y, contentWidth, 20, 'D');
    doc.setFont('helvetica', fr.bold ? 'bold' : 'normal');
    doc.setFontSize(fr.bold ? 9.5 : 9);
    doc.setTextColor(...INK);
    doc.text(fr.label, marginX + 8, y + 13.5);
    doc.setFont('helvetica', 'bold');
    doc.text(fr.value, marginX + contentWidth - 8, y + 13.5, { align: 'right' });
    y += 20;
  }

  y += 14;

  // ============================================================================
  // PAGE 1 BOTTOM SPLIT: MATERIALS (LEFT) + CATEGORY/COST (RIGHT)
  // ============================================================================
  const showMatTable = model.includeMaterials && model.matEntries.length > 0;
  const matW = 304;
  const matC1 = 144;
  const matC2 = 82;
  const matC3 = matW - matC1 - matC2;

  const matComputedRows = showMatTable
    ? model.matEntries.map(([name, qty]) => {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8.2);
        const lines = doc.splitTextToSize(name, matC1 - 10);
        const h = Math.max(18, lines.length * 10 + 7);
        return { name, qty, lines, h };
      })
    : [];

  const matTotalH = showMatTable
    ? 20 + matComputedRows.reduce((s, r) => s + r.h, 0) + 22
    : 0;

  const catW = showMatTable ? 224 : 254;
  const catX = pageWidth - marginX - catW;
  const catC1 = Math.round(catW * 0.46);
  const catC2 = catW - catC1;
  const catComputedRows = model.categoryCostRows.map((r) => {
    doc.setFont('helvetica', r.isTotal ? 'bold' : 'normal');
    doc.setFontSize(8.5);
    const valLines = doc.splitTextToSize(r.value, catC2 - 10);
    const labelLines = doc.splitTextToSize(r.label, catC1 - 10);
    const h = Math.max(22, Math.max(valLines.length, labelLines.length) * 10.5 + 9);
    return { ...r, labelLines, valLines, h };
  });
  const catTotalH = 20 + catComputedRows.reduce((s, r) => s + r.h, 0);

  ensureSpace(Math.max(matTotalH, catTotalH) + 8);
  const splitStartY = y;

  // Draw Left Materials Table (when included & present)
  if (showMatTable) {
    let my = splitStartY;
    doc.setFillColor(...HEADER_GRAY);
    doc.setDrawColor(...BORDER_DARK);
    doc.setLineWidth(0.75);
    doc.rect(marginX, my, matC1, 20, 'FD');
    doc.rect(marginX + matC1, my, matC2, 20, 'FD');
    doc.rect(marginX + matC1 + matC2, my, matC3, 20, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(...INK);
    doc.text('Materials', marginX + matC1 / 2, my + 13, { align: 'center' });
    doc.text('Quantity', marginX + matC1 + matC2 / 2, my + 13, { align: 'center' });
    doc.text('Estimated Cost', marginX + matC1 + matC2 + matC3 / 2, my + 13, { align: 'center' });
    my += 20;

    for (const mr of matComputedRows) {
      doc.setFillColor(...HEADER_GRAY);
      doc.setDrawColor(...BORDER_DARK);
      doc.setLineWidth(0.7);
      doc.rect(marginX, my, matC1, mr.h, 'FD');
      doc.rect(marginX + matC1, my, matC2, mr.h, 'D');
      doc.rect(marginX + matC1 + matC2, my, matC3, mr.h, 'D');

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.2);
      doc.setTextColor(...INK);
      doc.text(mr.lines, marginX + 5, my + 12);
      doc.text(
        EstimatorEngine.formatQty(mr.qty),
        marginX + matC1 + matC2 / 2,
        my + mr.h / 2 + 3,
        { align: 'center' }
      );
      doc.text('—', marginX + matC1 + matC2 + matC3 / 2, my + mr.h / 2 + 3, { align: 'center' });
      my += mr.h;
    }

    // Bottom Summary Row
    doc.setFillColor(...HEADER_GRAY);
    doc.setDrawColor(...BORDER_DARK);
    doc.setLineWidth(0.7);
    doc.rect(marginX, my, matC1, 22, 'FD');
    doc.rect(marginX + matC1, my, matC2, 22, 'D');
    doc.rect(marginX + matC1 + matC2, my, matC3, 22, 'D');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(...INK);
    doc.text('Total Est Materials Approx.', marginX + 5, my + 14);
    doc.setFont('helvetica', 'normal');
    doc.text(`${model.matEntries.length} items`, marginX + matC1 + matC2 / 2, my + 14, {
      align: 'center',
    });
    doc.text('Included', marginX + matC1 + matC2 + matC3 / 2, my + 14, { align: 'center' });
  }

  // Draw Right Category | Cost Table
  let ky = splitStartY;
  doc.setFillColor(...HEADER_GRAY);
  doc.setDrawColor(...BORDER_DARK);
  doc.setLineWidth(0.75);
  doc.rect(catX, ky, catC1, 20, 'FD');
  doc.rect(catX + catC1, ky, catC2, 20, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(...INK);
  doc.text('Category', catX + 6, ky + 13.5);
  doc.text('Cost', catX + catC1 + 6, ky + 13.5);
  ky += 20;

  for (const cr of catComputedRows) {
    doc.setFillColor(...HEADER_GRAY);
    doc.setDrawColor(...BORDER_DARK);
    doc.setLineWidth(0.7);
    doc.rect(catX, ky, catC1, cr.h, 'FD');
    doc.rect(catX + catC1, ky, catC2, cr.h, 'D');

    doc.setFont('helvetica', cr.isTotal ? 'bold' : 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(...INK);
    doc.text(cr.labelLines, catX + 6, ky + 13);

    doc.setFont('helvetica', 'bold');
    doc.text(cr.valLines, catX + catC1 + 6, ky + 13);
    ky += cr.h;
  }

  // ============================================================================
  // PAGE 2: TERMS & CONDITIONS + ACCEPTANCE OF CONTRACT + CENTERED NOTES BOX
  // ============================================================================
  doc.addPage();
  decoratePage();
  y = 32;

  // Section 1: Terms & Conditions Box
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.6);
  const termsLineHeight = 11;
  const termsRenderedBlocks: {
    lines: string[];
    isSubline?: boolean;
    extraLinesAfter?: string[];
  }[] = [];

  for (const c of model.termsClauses) {
    const fullStr =
      c.initialsBeforeText !== undefined
        ? `${c.initialsBeforeText}(INITIALS)______________${c.initialsAfterText ?? ''}`
        : `${c.text}${c.boldSuffix ?? ''}`;
    const indent = c.isSubline ? 10 : 0;
    const wrapped = doc.splitTextToSize(fullStr, contentWidth - 20 - indent);
    const extraLinesAfter = c.hasInitialsLine && c.initialsBeforeText === undefined
      ? ['(INITIALS)______________']
      : undefined;
    termsRenderedBlocks.push({ lines: wrapped, isSubline: c.isSubline, extraLinesAfter });
  }

  const termsBodyH =
    14 +
    termsRenderedBlocks.reduce((sum, b) => {
      const mainH = b.lines.length * termsLineHeight;
      const extraH = b.extraLinesAfter ? b.extraLinesAfter.length * termsLineHeight + 2 : 0;
      return sum + mainH + extraH + 4;
    }, 0);

  doc.setFillColor(...HEADER_GRAY);
  doc.setDrawColor(...BORDER_DARK);
  doc.setLineWidth(0.8);
  doc.rect(marginX, y, contentWidth, 21, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(...INK);
  doc.text('Terms & Conditions', marginX + contentWidth / 2, y + 14, { align: 'center' });
  y += 21;

  doc.setDrawColor(...BORDER_DARK);
  doc.setLineWidth(0.75);
  doc.rect(marginX, y, contentWidth, termsBodyH, 'D');

  let ty = y + 13;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.6);
  doc.setTextColor(...INK);
  for (const b of termsRenderedBlocks) {
    const tx = marginX + 10 + (b.isSubline ? 10 : 0);
    doc.text(b.lines, tx, ty);
    ty += b.lines.length * termsLineHeight;
    if (b.extraLinesAfter) {
      ty += 2;
      doc.setFont('helvetica', 'bold');
      doc.text(b.extraLinesAfter, tx, ty);
      doc.setFont('helvetica', 'normal');
      ty += b.extraLinesAfter.length * termsLineHeight;
    }
    ty += 4;
  }

  y += termsBodyH + 18;

  // Section 2: Acceptance of Contract (2x4 Signature Grid)
  if (model.showSignatures) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.8);
    const acceptLines = doc.splitTextToSize(model.acceptanceParagraph, contentWidth - 18);
    const acceptBodyH = 14 + acceptLines.length * 11.2 + 4;
    const totalAcceptH = 21 + acceptBodyH + 46;
    ensureSpace(totalAcceptH);

    doc.setFillColor(...HEADER_GRAY);
    doc.setDrawColor(...BORDER_DARK);
    doc.setLineWidth(0.8);
    doc.rect(marginX, y, contentWidth, 21, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(...INK);
    doc.text('Acceptance of Contract', marginX + contentWidth / 2, y + 14, { align: 'center' });
    y += 21;

    doc.setDrawColor(...BORDER_DARK);
    doc.setLineWidth(0.75);
    doc.rect(marginX, y, contentWidth, acceptBodyH, 'D');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.8);
    doc.setTextColor(...INK);
    doc.text(acceptLines, marginX + 9, y + 14);
    y += acceptBodyH;

    const c1 = 84;
    const c2 = 168;
    const c3 = 168;
    const c4 = contentWidth - c1 - c2 - c3;
    const roles = [model.clientRole, model.contractorRole];
    for (const roleLabel of roles) {
      const rowH = 23;
      doc.setDrawColor(...BORDER_DARK);
      doc.setLineWidth(0.75);
      doc.rect(marginX, y, c1, rowH, 'D');
      doc.rect(marginX + c1, y, c2, rowH, 'D');
      doc.rect(marginX + c1 + c2, y, c3, rowH, 'D');
      doc.rect(marginX + c1 + c2 + c3, y, c4, rowH, 'D');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.setTextColor(...INK);
      doc.text(roleLabel, marginX + 7, y + 15);
      doc.text('Print:', marginX + c1 + 7, y + 15);
      doc.text('Sign:', marginX + c1 + c2 + 7, y + 15);
      doc.text('Date:', marginX + c1 + c2 + c3 + 7, y + 15);
      y += rowH;
    }

    y += 20;
  }

  // Section 3: Centered Notes Box
  if (settings.pdfShowNotesSection && model.notesParagraphs.length > 0) {
    const notesW = 368;
    const notesX = (pageWidth - notesW) / 2;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.8);
    const wrappedNotes = model.notesParagraphs.map((p) => doc.splitTextToSize(p, notesW - 22));
    const notesBodyH =
      14 + wrappedNotes.reduce((s, lines) => s + lines.length * 11.2 + 5, 0) + 4;
    ensureSpace(24 + notesBodyH);

    doc.setFillColor(...HEADER_GRAY);
    doc.setDrawColor(...BORDER_DARK);
    doc.setLineWidth(0.8);
    doc.rect(notesX, y, notesW, 24, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11.5);
    doc.setTextColor(...INK);
    doc.text('Notes', notesX + notesW / 2, y + 16, { align: 'center' });
    y += 24;

    doc.setDrawColor(...BORDER_DARK);
    doc.setLineWidth(0.75);
    doc.rect(notesX, y, notesW, notesBodyH, 'D');

    let ny = y + 14;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.8);
    doc.setTextColor(...INK);
    for (const lines of wrappedNotes) {
      doc.text(lines, notesX + 11, ny);
      ny += lines.length * 11.2 + 5;
    }
  }

  const arrayBuffer = doc.output('arraybuffer');
  return new Uint8Array(arrayBuffer);
}

/**
 * Reusable backend PDF generation function: `generateEstimatePDF(estimateId)`
 */
export async function generateEstimatePDF(
  estimateId: string | number,
  input: GenerateEstimatePdfInput = {}
): Promise<GeneratedEstimatePdfResult> {
  const safeEstimateId = assertSafeIdentifier(estimateId, 'estimateId');
  const storedRecord = getEstimateFromServerStore(safeEstimateId);

  const draft = input.draft ?? storedRecord?.draft;
  if (!draft) {
    throw new Error(
      `Estimate "${safeEstimateId}" was not found. Save or pass the estimate draft before calling generateEstimatePDF.`
    );
  }

  const priceBook =
    Array.isArray(input.priceBook) && input.priceBook.length > 0
      ? input.priceBook
      : storedRecord?.priceBook && storedRecord.priceBook.length > 0
        ? storedRecord.priceBook
        : loadSeedPriceBook().items;
  const settings = input.settings ?? storedRecord?.settings ?? DEFAULT_APP_SETTINGS;
  const customer = input.customer !== undefined ? input.customer : storedRecord?.customer ?? null;
  const storage = input.storageAdapter ?? defaultPdfStorageAdapter;

  // Capture/preserve description snapshots on the estimate (locked if issued, unlocked if draft)
  const { draft: snapshottedDraft } = snapshotEstimateDescriptions(draft, priceBook, {
    lockSnapshot: isEstimateIssued(draft),
  });

  const discount = Math.max(0, parseFloat(snapshottedDraft.discountText) || 0);
  const taxPct = Math.max(0, parseFloat(snapshottedDraft.taxText) || 0);

  // Compute authoritative takeoff using existing unchanged estimator engine calculations
  const takeoff = EstimatorEngine.computeTakeoff(
    snapshottedDraft.rooms,
    priceBook,
    snapshottedDraft.manualMaterials ?? {},
    discount,
    taxPct,
    settings
  );

  // Build THDR HTML + shared document model resolving every selected line item strictly via service_id
  const htmlReport = buildEstimateHtmlWithReport(
    snapshottedDraft,
    takeoff,
    priceBook,
    settings,
    customer,
    { showOwnerWarnings: Boolean(input.showOwnerWarningsInHtml) }
  );

  const model = buildProposalDocumentModel(
    snapshottedDraft,
    takeoff,
    priceBook,
    settings,
    customer,
    { showOwnerWarnings: Boolean(input.showOwnerWarningsInHtml) }
  );

  const documentNumber = model.docNumber;

  // Generate final binary PDF (%PDF-1.x) matching Print Preview 1:1
  const pdfBytes = renderBinaryEstimatePdf({
    draft: snapshottedDraft,
    customer,
    settings,
    model,
  });

  const generatedAt = new Date().toISOString();
  const stamp = Date.now().toString(36);
  const rand = Math.random().toString(36).slice(2, 7);
  const pdfId = assertSafeIdentifier(`pdf_${safeEstimateId}_${stamp}_${rand}`, 'pdfId');
  const filename = `${documentNumber.replace(/[^A-Za-z0-9_-]/g, '_')}.pdf`;
  const pdfRef = `thdr-pdf://${safeEstimateId}/${pdfId}`;
  const pdfUrl = `/api/pdfs/${encodeURIComponent(pdfId)}`;
  const htmlUrl = `/api/pdfs/${encodeURIComponent(pdfId)}/html`;

  const metadata: StoredPdfMetadata = {
    pdfId,
    estimateId: safeEstimateId,
    documentNumber,
    filename,
    pdfRef,
    pdfUrl,
    htmlUrl,
    generatedAt,
    lineItemCount: htmlReport.lineItemCount,
    descriptionsIncludedCount: htmlReport.descriptionsIncludedCount,
    warnings: htmlReport.warnings,
    pdfByteLength: pdfBytes.byteLength,
  };

  // Store generated PDF using the document storage system
  const saved = await storage.savePdfDocument({
    pdfId,
    estimateId: safeEstimateId,
    pdfBytes,
    html: htmlReport.html,
    metadata,
  });

  // Also keep the latest snapshotted estimate synced in server store
  registerEstimateInServerStore(safeEstimateId, {
    draft: {
      ...snapshottedDraft,
      generatedPdfId: pdfId,
      generatedPdfUrl: saved.pdfUrl,
      generatedPdfRef: saved.pdfRef,
      generatedPdfAt: generatedAt,
    },
    customer,
    settings,
    priceBook,
  });

  return {
    ok: true,
    ...metadata,
    pdfRef: saved.pdfRef,
    pdfUrl: saved.pdfUrl,
    htmlUrl: saved.htmlUrl,
    html: htmlReport.html,
    pdfBytes,
    resolvedLines: htmlReport.resolvedLines,
    snapshottedDraft: {
      ...snapshottedDraft,
      generatedPdfId: pdfId,
      generatedPdfUrl: saved.pdfUrl,
      generatedPdfRef: saved.pdfRef,
      generatedPdfAt: generatedAt,
    },
  };
}
