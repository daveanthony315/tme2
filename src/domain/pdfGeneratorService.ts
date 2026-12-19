import fs from 'fs';
import path from 'path';
import { jsPDF } from 'jspdf';
import {
  AppSettings,
  Customer,
  DEFAULT_APP_SETTINGS,
  DocumentType,
  EstimateDraft,
  PriceBookItem,
  PROPOSAL_STATUS_LABELS,
  estimateSideLabel,
} from '../types/models';
import { loadSeedPriceBook } from './codec';
import { EstimatorEngine } from './estimatorEngine';
import {
  ResolvedPdfLineDetail,
  buildDocumentNumber,
  buildEstimateHtmlWithReport,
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

/**
 * Renders a real, standards-compliant binary PDF (%PDF-1.x) using jsPDF,
 * following the locked THDR 4-color architectural palette:
 * - Midnight Navy #0B1F3B (11, 31, 59)
 * - Electric Blue #0078FF (0, 120, 255)
 * - Light Steel Gray #E6E6E6 (230, 230, 230)
 * - White #FFFFFF (255, 255, 255)
 *
 * Prints each selected service's description directly beneath its matching service name,
 * followed by Quantity, Unit Price, and Line Total, preserving all subtotals, discounts,
 * taxes, and totals.
 */
function renderBinaryEstimatePdf(params: {
  draft: EstimateDraft;
  customer: Customer | null;
  settings: AppSettings;
  documentNumber: string;
  resolvedLines: ResolvedPdfLineDetail[];
  subtotal: number;
  discount: number;
  taxPct: number;
  taxAmount: number;
  grandTotal: number;
}): Uint8Array {
  const {
    draft,
    customer,
    settings,
    documentNumber,
    resolvedLines,
    subtotal,
    discount,
    taxPct,
    taxAmount,
    grandTotal,
  } = params;

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'pt',
    format: 'letter',
  });

  const pageWidth = doc.internal.pageSize.getWidth(); // 612pt
  const pageHeight = doc.internal.pageSize.getHeight(); // 792pt
  const marginX = 36;
  const contentWidth = pageWidth - marginX * 2; // 540pt
  const currency = settings.currencySymbol || '$';
  const isProposal = draft.docType === DocumentType.PROPOSAL;
  const docWord = isProposal
    ? settings.pdfProposalTitle.trim() || 'PROPOSAL'
    : settings.pdfEstimateTitle.trim() || 'ESTIMATE';
  const companyHeading = (
    settings.pdfCompanyTitleOverride.trim() ||
    settings.companyName.trim() ||
    'THE HOUSE DR HOME IMPROVEMENT'
  ).toUpperCase();

  const customerName = draft.customer.trim() || customer?.name || 'Valued Client';
  const customerCompany = customer?.company?.trim() || 'Residential Property';
  const customerEmail = customer?.email?.trim() || '—';
  const customerPhone = customer?.phone?.trim() || '—';
  const customerAddress = customer?.address?.trim() || '—';

  const NAVY: [number, number, number] = [11, 31, 59]; // #0B1F3B
  const BLUE: [number, number, number] = [0, 120, 255]; // #0078FF
  const STEEL: [number, number, number] = [230, 230, 230]; // #E6E6E6
  const WHITE: [number, number, number] = [255, 255, 255]; // #FFFFFF
  const DARK_SLATE: [number, number, number] = [34, 62, 99]; // Navy tonal variant

  let y = 34;

  const ensureSpace = (neededPt: number) => {
    if (y + neededPt > pageHeight - 44) {
      doc.addPage();
      y = 38;
      // Continuation header strip
      doc.setFillColor(...NAVY);
      doc.rect(marginX, y, contentWidth, 22, 'F');
      doc.setFillColor(...BLUE);
      doc.rect(marginX, y + 20, contentWidth, 2, 'F');
      doc.setTextColor(...WHITE);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.text(`${companyHeading} — ${docWord} (${documentNumber})`, marginX + 10, y + 14);
      y += 32;
    }
  };

  // ── Header Banner ──
  doc.setFillColor(...NAVY);
  doc.rect(marginX, y, contentWidth, 58, 'F');
  doc.setFillColor(...BLUE);
  doc.rect(marginX, y + 54, contentWidth, 4, 'F');

  doc.setTextColor(...WHITE);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text(companyHeading, marginX + 14, y + 23);

  doc.setFontSize(10);
  doc.setTextColor(...BLUE);
  doc.text(docWord, marginX + 14, y + 40);

  doc.setTextColor(...WHITE);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text(`Number: ${documentNumber}`, pageWidth - marginX - 14, y + 22, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.text(`Date: ${draft.date || '—'}`, pageWidth - marginX - 14, y + 36, { align: 'right' });
  if (isProposal && draft.validUntil?.trim()) {
    doc.text(`Valid Until: ${draft.validUntil.trim()}`, pageWidth - marginX - 14, y + 48, {
      align: 'right',
    });
  }

  y += 70;

  // ── Customer & Project Strip ──
  doc.setFillColor(...NAVY);
  doc.rect(marginX, y, contentWidth, 20, 'F');
  doc.setFillColor(...BLUE);
  doc.rect(marginX, y, 4, 20, 'F');
  doc.setTextColor(...WHITE);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text('CUSTOMER & PROJECT INFORMATION', marginX + 12, y + 13);
  y += 22;

  doc.setFillColor(...STEEL);
  doc.setDrawColor(...NAVY);
  doc.setLineWidth(0.6);
  doc.rect(marginX, y, contentWidth, 56, 'FD');

  doc.setTextColor(...NAVY);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text(`Client: ${customerName}`, marginX + 10, y + 15);
  doc.text(
    `Project: ${draft.project?.trim() || `${estimateSideLabel(draft.estimateSide)} Remodeling`}`,
    marginX + 10,
    y + 30
  );
  doc.setFont('helvetica', 'normal');
  doc.text(`Address: ${customerAddress}`, marginX + 10, y + 45);

  const rightColX = marginX + contentWidth * 0.54;
  doc.text(`Company: ${customerCompany}`, rightColX, y + 15);
  doc.text(`Email: ${customerEmail}`, rightColX, y + 30);
  doc.text(`Phone: ${customerPhone}`, rightColX, y + 45);

  y += 68;

  // ── Selected Services Section Header ──
  doc.setFillColor(...NAVY);
  doc.rect(marginX, y, contentWidth, 22, 'F');
  doc.setFillColor(...BLUE);
  doc.rect(marginX, y, 4, 22, 'F');
  doc.setTextColor(...WHITE);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text('SELECTED SERVICES & SCOPE DESCRIPTIONS', marginX + 12, y + 14);
  y += 28;

  if (resolvedLines.length === 0) {
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(10);
    doc.setTextColor(...DARK_SLATE);
    doc.text('No billable services selected on this estimate.', marginX + 10, y + 12);
    y += 28;
  } else {
    for (const line of resolvedLines) {
      const headingText =
        line.itemName && line.itemName !== line.serviceName
          ? `${line.roomName} — ${line.serviceName} (${line.itemName})`
          : `${line.roomName} — ${line.serviceName}`;
      const idSuffix = line.serviceId ? ` [${line.serviceId}]` : '';

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10.5);
      const headingLines = doc.splitTextToSize(`${headingText}${idSuffix}`, contentWidth - 20);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.2);
      const descLines =
        line.pdfDescriptionEnabled && line.description.trim().length > 0
          ? doc.splitTextToSize(line.description.trim(), contentWidth - 24)
          : [];

      const blockHeight =
        12 +
        headingLines.length * 13 +
        (descLines.length > 0 ? descLines.length * 12 + 6 : 2) +
        20;

      ensureSpace(blockHeight + 8);

      // Card container with crisp geometric border & Electric Blue left accent
      doc.setFillColor(...WHITE);
      doc.setDrawColor(...NAVY);
      doc.setLineWidth(0.6);
      doc.rect(marginX, y, contentWidth, blockHeight, 'FD');
      doc.setFillColor(...BLUE);
      doc.rect(marginX, y, 3.5, blockHeight, 'F');

      let innerY = y + 14;
      // 1. Service Name
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10.5);
      doc.setTextColor(...NAVY);
      doc.text(headingLines, marginX + 11, innerY);
      innerY += headingLines.length * 13;

      // 2. Service Description directly below matching service name
      if (descLines.length > 0) {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9.2);
        doc.setTextColor(...DARK_SLATE);
        doc.text(descLines, marginX + 11, innerY + 1);
        innerY += descLines.length * 12 + 5;
      } else {
        innerY += 2;
      }

      // 3. Pricing metrics strip (Quantity | Unit Price | Line Total)
      doc.setFillColor(...STEEL);
      doc.rect(marginX + 4, y + blockHeight - 20, contentWidth - 4.5, 19.5, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.setTextColor(...NAVY);
      const qtyText = `Quantity: ${EstimatorEngine.formatQty(line.quantity)} ${line.unit}`;
      const unitPriceText = `Unit Price: ${EstimatorEngine.formatMoney(line.rate, currency)}`;
      const lineTotalText = `Line Total: ${EstimatorEngine.formatMoney(line.lineTotal, currency)}`;

      doc.text(qtyText, marginX + 12, y + blockHeight - 7);
      doc.text(unitPriceText, marginX + contentWidth * 0.44, y + blockHeight - 7);
      doc.text(lineTotalText, pageWidth - marginX - 10, y + blockHeight - 7, { align: 'right' });

      y += blockHeight + 8;
    }
  }

  // ── Totals & Notes Summary ──
  ensureSpace(120);
  y += 6;

  const totalsBoxW = 220;
  const totalsBoxX = pageWidth - marginX - totalsBoxW;
  const notesBoxW = contentWidth - totalsBoxW - 16;

  // Left: Notes / Proposal Terms
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(...NAVY);
  doc.text(isProposal ? 'PROPOSAL TERMS & NOTES' : 'ESTIMATE NOTES', marginX, y + 10);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(...DARK_SLATE);
  const notesBody = isProposal
    ? `${draft.termsText?.trim() || settings.defaultProposalTerms} | Status: ${PROPOSAL_STATUS_LABELS[draft.proposalStatus]}`
    : settings.pdfCustomEstimateNotes?.trim() ||
      `This estimate is valid for ${settings.defaultProposalValidDays} days from date issued. Site conditions and measurements are confirmed prior to final work.`;
  const wrappedNotes = doc.splitTextToSize(notesBody, notesBoxW);
  doc.text(wrappedNotes, marginX, y + 23);

  // Right: Totals Box
  let ty = y;
  const drawTotalRow = (label: string, val: string, isGrand = false) => {
    doc.setFillColor(...(isGrand ? NAVY : STEEL));
    doc.setDrawColor(...NAVY);
    doc.setLineWidth(0.6);
    doc.rect(totalsBoxX, ty, totalsBoxW * 0.56, 20, 'FD');
    doc.setFillColor(...(isGrand ? NAVY : WHITE));
    doc.rect(totalsBoxX + totalsBoxW * 0.56, ty, totalsBoxW * 0.44, 20, 'FD');
    if (isGrand) {
      doc.setFillColor(...BLUE);
      doc.rect(totalsBoxX, ty, totalsBoxW, 2.5, 'F');
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(isGrand ? 10 : 9);
    doc.setTextColor(...(isGrand ? WHITE : NAVY));
    doc.text(label, totalsBoxX + 8, ty + 13.5);
    doc.text(val, totalsBoxX + totalsBoxW - 8, ty + 13.5, { align: 'right' });
    ty += 20;
  };

  drawTotalRow('Subtotal', EstimatorEngine.formatMoney(subtotal, currency));
  if (discount > 0) {
    drawTotalRow('Discount', `-${EstimatorEngine.formatMoney(discount, currency)}`);
  }
  drawTotalRow(
    `Tax (${EstimatorEngine.formatQty(taxPct)}%)`,
    EstimatorEngine.formatMoney(taxAmount, currency)
  );
  drawTotalRow(
    isProposal ? 'Total Proposal' : 'Total Estimate',
    EstimatorEngine.formatMoney(grandTotal, currency),
    true
  );

  // Footer contact line
  const footerY = pageHeight - 24;
  doc.setDrawColor(...BLUE);
  doc.setLineWidth(0.8);
  doc.line(marginX, footerY - 10, pageWidth - marginX, footerY - 10);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(...DARK_SLATE);
  const contactText = [
    companyHeading,
    settings.companyPhone?.trim() || '',
    settings.companyEmail?.trim() || 'estimates@thehousedrcny.com',
  ]
    .filter(Boolean)
    .join('  ·  ');
  doc.text(contactText, marginX, footerY);
  doc.text(`Ref: ${documentNumber}`, pageWidth - marginX, footerY, { align: 'right' });

  const arrayBuffer = doc.output('arraybuffer');
  return new Uint8Array(arrayBuffer);
}

/**
 * Reusable backend PDF generation function: `generateEstimatePDF(estimateId)`
 *
 * Steps executed:
 * 1. Validate & retrieve the requested estimate (from inline input or server store).
 * 2. Retrieve all selected estimate line items across rooms.
 * 3. Resolve each line item's matching service strictly using `service_id`
 *    (honoring locked snapshots on issued estimates).
 * 4. Retrieve the corresponding customer-facing service description.
 * 5. Check whether `pdf_description_enabled` is true.
 * 6. Print each description directly beneath its matching service name.
 * 7. Preserve quantities, units, pricing, subtotals, discounts, taxes, totals, and THDR formatting.
 * 8. Generate the final binary PDF and HTML document.
 * 9. Store the generated PDF using the document-storage adapter.
 * 10. Return the PDF reference, URL, metadata, and any owner-visible warnings.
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

  // Build THDR HTML + resolve every selected line item's description strictly via service_id
  const htmlReport = buildEstimateHtmlWithReport(
    snapshottedDraft,
    takeoff,
    priceBook,
    settings,
    customer,
    { showOwnerWarnings: Boolean(input.showOwnerWarningsInHtml) }
  );

  const subtotal = takeoff.serviceTotal;
  const taxableBase = Math.max(0, subtotal - discount);
  const taxAmount = taxableBase * (taxPct / 100.0);
  const documentNumber = buildDocumentNumber(snapshottedDraft, settings);

  // Generate final binary PDF (%PDF-1.x)
  const pdfBytes = renderBinaryEstimatePdf({
    draft: snapshottedDraft,
    customer,
    settings,
    documentNumber,
    resolvedLines: htmlReport.resolvedLines,
    subtotal,
    discount,
    taxPct,
    taxAmount,
    grandTotal: takeoff.grandTotal,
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
