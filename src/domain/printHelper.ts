import {
  APP_ACCENT_COLOR_META,
  AppAccentColor,
  AppSettings,
  ColorHexCodec,
  Customer,
  DEFAULT_APP_SETTINGS,
  DocumentType,
  EstimateDraft,
  PDF_COLOR_THEME_META,
  PdfColorTheme,
  PdfLogoMode,
  PriceBookItem,
  TakeoffResult,
  createStarterSchemeFromSettings,
  estimateSideLabel,
  getActiveCustomScheme,
  getEffectiveUnit,
  shouldIncludeMaterialsInDocument,
} from '../types/models';
import { EstimatorEngine } from './estimatorEngine';
import {
  isEstimateIssued,
  resolveLineItemDescription,
  resolveServiceRecordById,
} from './serviceDescriptionRegistry';

const DEFAULT_BRAND_PDF_HEADER = '/assets/branding/thdr_pdf_blueprint_header.jpg';

export const PROPOSAL_LOGO_HERO_PATH =
  '/assets/aistudio/Untitled_-_December_23__2026_at_18.16.15-5__1__38bb68e6.png';

export interface ResolvedPdfLineDetail {
  roomName: string;
  serviceName: string;
  itemName: string;
  serviceId: string;
  description: string;
  pdfDescriptionEnabled: boolean;
  subcategories?: string[];
  scopeNotes?: string;
  quantity: number;
  unit: string;
  rate: number;
  lineTotal: number;
  source: 'snapshot' | 'live_service_id' | 'missing';
  snapshotLocked: boolean;
  warning?: string;
}

export interface EstimateHtmlReport {
  html: string;
  lineItemCount: number;
  descriptionsIncludedCount: number;
  warnings: string[];
  resolvedLines: ResolvedPdfLineDetail[];
}

export interface ResolvedPdfPalette {
  primaryHex: string;
  deepHex: string;
  steelHex: string;
  skyHex: string;
  softGrayHex: string;
  accentHex: string;
}

export interface StippleDot {
  cx: number;
  cy: number;
  r: number;
  color: string;
}

export interface ProposalTermClause {
  text: string;
  boldSuffix?: string;
  hasInitialsLine?: boolean;
  initialsBeforeText?: string;
  initialsAfterText?: string;
  isSubline?: boolean;
}

export interface ProposalDocumentModel {
  currency: string;
  isProposal: boolean;
  docTitleDisplay: string;
  docNumber: string;
  companyHeading: string;
  authCompanyName: string;
  customerName: string;
  billingAddress: string;
  projectAddress: string;
  customerPhone: string;
  customerEmail: string;
  clientRows: { label: string; value: string }[];
  projTitle: string;
  roomSummaries: string[];
  resolvedLines: ResolvedPdfLineDetail[];
  subtotal: number;
  discount: number;
  taxPct: number;
  taxAmount: number;
  grandTotal: number;
  depositPct: number;
  depositAmt: number;
  includeMaterials: boolean;
  matEntries: [string, number][];
  categoryCostRows: { label: string; value: string; isTotal?: boolean }[];
  showSignatures: boolean;
  clientRole: string;
  contractorRole: string;
  termsClauses: ProposalTermClause[];
  acceptanceParagraph: string;
  notesParagraphs: string[];
  warnings: string[];
  descriptionsIncludedCount: number;
}

export function resolvePdfPalette(settings: AppSettings): ResolvedPdfPalette {
  const base = settings.pdfColorTheme;
  const customScheme = getActiveCustomScheme(settings);

  if (
    customScheme &&
    (base === PdfColorTheme.MATCH_ACTIVE_THEME || base === PdfColorTheme.MATCH_APP_ACCENT)
  ) {
    const primaryHex = ColorHexCodec.normalizeHex(customScheme.primaryHex, '#0078FF');
    const deepHex = ColorHexCodec.darkenHex(primaryHex, 0.35);
    const steelHex = ColorHexCodec.normalizeHex(customScheme.secondaryHex, '#4DA3FF');
    const skyHex = '#E6E6E6';
    const softGrayHex = customScheme.isDark
      ? '#E6E6E6'
      : ColorHexCodec.normalizeHex(customScheme.backgroundHex, '#E6E6E6');
    const accentHex = ColorHexCodec.normalizeHex(customScheme.accentHex, '#0078FF');
    return { primaryHex, deepHex, steelHex, skyHex, softGrayHex, accentHex };
  }

  const accentHexFromApp =
    (APP_ACCENT_COLOR_META[settings.accentColor] ??
      APP_ACCENT_COLOR_META[AppAccentColor.ELECTRIC_CYAN]).primaryHex;

  if (base === PdfColorTheme.MATCH_ACTIVE_THEME) {
    const starter = createStarterSchemeFromSettings(settings, 'pdf_preview', 'PDF');
    const primaryHex = ColorHexCodec.normalizeHex(starter.primaryHex, '#0078FF');
    const deepHex = '#0B1F3B';
    const steelHex = ColorHexCodec.normalizeHex(starter.secondaryHex, '#4DA3FF');
    return {
      primaryHex,
      deepHex,
      steelHex,
      skyHex: '#E6E6E6',
      softGrayHex: '#E6E6E6',
      accentHex: accentHexFromApp,
    };
  }

  const meta =
    PDF_COLOR_THEME_META[base] ?? PDF_COLOR_THEME_META[PdfColorTheme.HOUSE_DR_SLATE];
  const accentHex =
    base === PdfColorTheme.MATCH_APP_ACCENT ? accentHexFromApp : meta.accentHex;

  return {
    primaryHex: meta.primaryHex,
    deepHex: meta.deepHex,
    steelHex: meta.steelHex,
    skyHex: meta.skyHex,
    softGrayHex: meta.softGrayHex,
    accentHex,
  };
}

function esc(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeImgSrc(raw: string | undefined | null, fallback: string): string {
  const candidate = (raw || '').trim();
  if (!candidate) return esc(fallback);
  const allowed =
    /^https?:\/\//i.test(candidate) ||
    /^(\.?\/)?assets\//i.test(candidate) ||
    /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(candidate);
  return esc(allowed ? candidate : fallback);
}

export function buildDocumentNumber(
  draft: EstimateDraft,
  settings: AppSettings = DEFAULT_APP_SETTINGS
): string {
  const rootPrefix = (settings.pdfDocNumberPrefix.trim() || 'THDR').toUpperCase();
  const prefix = draft.docType === DocumentType.PROPOSAL ? 'PROP' : 'EST';
  const rawYear = draft.date.slice(0, 4);
  const yearPart = /^\d{4}$/.test(rawYear) ? rawYear : '2026';
  const idPart = draft.id != null ? String(draft.id).padStart(3, '0') : 'DRAFT';
  return `${rootPrefix}-${prefix}-${yearPart}-${idPart}`;
}

/**
 * Generates deterministic blue confetti/stipple dots along the rounded perimeter
 * of a box to match the THDR Proposal Hero logo frame.
 */
export function buildBlueStippleDots(
  width: number,
  height: number,
  cornerRadius: number,
  inset = 3.5
): StippleDot[] {
  const colors = ['#003BB5', '#0052CC', '#0068E6', '#0078FF', '#2896FF'];
  const dots: StippleDot[] = [];
  let seed = 7419283;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  const x0 = inset;
  const y0 = inset;
  const w = Math.max(20, width - inset * 2);
  const h = Math.max(20, height - inset * 2);
  const r = Math.min(cornerRadius, w / 2 - 2, h / 2 - 2);

  const straightTop = Math.max(0, w - 2 * r);
  const straightSide = Math.max(0, h - 2 * r);
  const arcLen = (Math.PI * r) / 2;
  const totalLen = 2 * straightTop + 2 * straightSide + 4 * arcLen;

  const samplePerimeter = (tDist: number): [number, number] => {
    let d = ((tDist % totalLen) + totalLen) % totalLen;
    if (d < straightTop) return [x0 + r + d, y0];
    d -= straightTop;
    if (d < arcLen) {
      const a = -Math.PI / 2 + (d / arcLen) * (Math.PI / 2);
      return [x0 + w - r + Math.cos(a) * r, y0 + r + Math.sin(a) * r];
    }
    d -= arcLen;
    if (d < straightSide) return [x0 + w, y0 + r + d];
    d -= straightSide;
    if (d < arcLen) {
      const a = (d / arcLen) * (Math.PI / 2);
      return [x0 + w - r + Math.cos(a) * r, y0 + h - r + Math.sin(a) * r];
    }
    d -= arcLen;
    if (d < straightTop) return [x0 + w - r - d, y0 + h];
    d -= straightTop;
    if (d < arcLen) {
      const a = Math.PI / 2 + (d / arcLen) * (Math.PI / 2);
      return [x0 + r + Math.cos(a) * r, y0 + h - r + Math.sin(a) * r];
    }
    d -= arcLen;
    if (d < straightSide) return [x0, y0 + h - r - d];
    d -= straightSide;
    const a = Math.PI + (d / arcLen) * (Math.PI / 2);
    return [x0 + r + Math.cos(a) * r, y0 + r + Math.sin(a) * r];
  };

  const count = Math.round(totalLen / 2.25);
  for (let i = 0; i < count; i++) {
    const baseDist = (i / count) * totalLen;
    const [bx, by] = samplePerimeter(baseDist);
    // Cluster 2-3 dots per perimeter anchor for authentic stippled frame thickness
    const cluster = i % 2 === 0 ? 3 : 2;
    for (let k = 0; k < cluster; k++) {
      const jx = (rand() - 0.5) * 5.2;
      const jy = (rand() - 0.5) * 5.2;
      const rad = 1.15 + rand() * 1.95;
      dots.push({
        cx: bx + jx,
        cy: by + jy,
        r: rad,
        color: colors[Math.floor(rand() * colors.length)],
      });
    }
  }
  return dots;
}

export function buildBlueStippleBorderSvg(
  width: number,
  height: number,
  cornerRadius = 18
): string {
  const dots = buildBlueStippleDots(width, height, cornerRadius, 4.5);
  const circles = dots
    .map(
      (d) =>
        `<circle cx="${d.cx.toFixed(1)}" cy="${d.cy.toFixed(1)}" r="${d.r.toFixed(2)}" fill="${d.color}" />`
    )
    .join('');
  return `<svg viewBox="0 0 ${width} ${height}" width="100%" height="100%" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">${circles}</svg>`;
}

/**
 * Crisp tiled construction-tools line-art watermark SVG matching the 2-page template backdrop.
 */
export function buildToolWatermarkSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240" viewBox="0 0 240 240" fill="none" stroke="#CBD5E1" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round" opacity="0.45">
    <!-- Paint roller top-left -->
    <g transform="translate(18,16) rotate(-12)">
      <rect x="0" y="0" width="38" height="14" rx="3" />
      <path d="M38,7 H46 V24 H20 V40" />
      <rect x="16" y="40" width="8" height="18" rx="2" />
    </g>
    <!-- Brick wall top-center -->
    <g transform="translate(96,14)">
      <rect x="0" y="0" width="46" height="28" rx="1" />
      <line x1="0" y1="9" x2="46" y2="9" />
      <line x1="0" y1="18" x2="46" y2="18" />
      <line x1="15" y1="0" x2="15" y2="9" />
      <line x1="31" y1="0" x2="31" y2="9" />
      <line x1="23" y1="9" x2="23" y2="18" />
      <line x1="14" y1="18" x2="14" y2="28" />
      <line x1="33" y1="18" x2="33" y2="28" />
    </g>
    <!-- Gear top-right -->
    <g transform="translate(188,28)">
      <circle cx="0" cy="0" r="14" />
      <circle cx="0" cy="0" r="6" />
      <path d="M-3,-18 H3 L4,-14 M13,-13 L17,-9 L14,-5 M18,-3 V3 L14,4 M13,13 L9,17 L5,14 M3,18 H-3 L-4,14 M-13,13 L-17,9 L-14,5 M-18,3 V-3 L-14,-4 M-13,-13 L-9,-17 L-5,-14" />
    </g>
    <!-- Hard hat middle-left -->
    <g transform="translate(22,102)">
      <path d="M4,24 C4,10 14,4 24,4 C34,4 44,10 44,24 Z" />
      <path d="M0,24 H48" />
      <line x1="24" y1="4" x2="24" y2="18" />
    </g>
    <!-- Hand saw center -->
    <g transform="translate(94,86) rotate(22)">
      <path d="M0,8 L52,0 V16 L0,16 Z" />
      <rect x="-14" y="4" width="14" height="14" rx="2" />
      <rect x="-10" y="8" width="6" height="6" rx="1" />
    </g>
    <!-- Light bulb middle-right -->
    <g transform="translate(184,88)">
      <path d="M12,30 C6,26 4,20 4,14 A12,12 0 1 1 28,14 C28,20 26,26 20,30 Z" />
      <line x1="12" y1="34" x2="20" y2="34" />
      <line x1="13" y1="38" x2="19" y2="38" />
      <line x1="16" y1="22" x2="16" y2="14" />
    </g>
    <!-- Wrench + Hammer crossed bottom-left -->
    <g transform="translate(36,164) rotate(-25)">
      <rect x="-4" y="0" width="8" height="44" rx="2" />
      <path d="M-12,0 H14 L18,6 H-12 Z" />
    </g>
    <g transform="translate(70,166) rotate(28)">
      <rect x="-3" y="8" width="6" height="40" rx="2" />
      <circle cx="0" cy="4" r="9" />
      <circle cx="0" cy="4" r="4" />
    </g>
    <!-- Trowel & Shears bottom-right -->
    <g transform="translate(148,162)">
      <path d="M0,26 L18,4 L36,26 Z" />
      <path d="M18,26 V38 H28" />
      <rect x="28" y="34" width="14" height="8" rx="3" />
    </g>
  </svg>`;
}

export function buildToolWatermarkDataUri(): string {
  return `data:image/svg+xml;utf8,${encodeURIComponent(buildToolWatermarkSvg())}`;
}

export function buildProposalDocumentModel(
  draft: EstimateDraft,
  takeoff: TakeoffResult,
  priceBook: PriceBookItem[],
  settings: AppSettings = DEFAULT_APP_SETTINGS,
  customer: Customer | null = null,
  options: { showOwnerWarnings?: boolean } = {}
): ProposalDocumentModel {
  const currency = settings.currencySymbol || '$';
  const isProposal = draft.docType === DocumentType.PROPOSAL;
  const issued = isEstimateIssued(draft);

  const rawTitle = isProposal
    ? settings.pdfProposalTitle.trim() || 'Proposal'
    : settings.pdfEstimateTitle.trim() || 'Estimate';
  const docTitleDisplay =
    rawTitle === rawTitle.toUpperCase()
      ? rawTitle.charAt(0).toUpperCase() + rawTitle.slice(1).toLowerCase()
      : rawTitle;

  const docNumber = buildDocumentNumber(draft, settings);
  const authCompanyName = settings.companyName.trim() || 'The House DR Home Improvement';
  const companyHeading = (
    settings.pdfCompanyTitleOverride.trim() ||
    settings.companyName.trim() ||
    'THE HOUSE DR HOME IMPROVEMENT'
  ).toUpperCase();

  const customerName = draft.customer.trim() || customer?.name || 'Valued Client';
  const rawCompany = customer?.company?.trim() || '';
  const billingAddress =
    rawCompany && rawCompany.toLowerCase() !== 'residential property' ? rawCompany : '';
  const projectAddress = customer?.address?.trim() || '';
  const customerPhone = customer?.phone?.trim() || '';
  const customerEmail = customer?.email?.trim() || '';

  const clientRows = [
    { label: 'Client', value: customerName },
    { label: 'Billing Address', value: billingAddress },
    { label: 'Project Address', value: projectAddress },
    { label: 'Phone', value: customerPhone },
    { label: 'Email', value: customerEmail },
  ];

  const projTitle =
    draft.project.trim() || `${estimateSideLabel(draft.estimateSide)} Remodeling & Home Improvement`;

  const roomSummaries = draft.rooms.map((room) => {
    const d = EstimatorEngine.computeDimensions(room);
    const roomLabel = room.name.trim() || `${estimateSideLabel(room.side)} Area`;
    const condText = room.condition.trim() ? ` · Condition: ${room.condition.trim()}` : '';
    const notesText = room.roomNotes.trim() ? ` — ${room.roomNotes.trim()}` : '';
    return `${roomLabel} (${estimateSideLabel(room.side)}): ${EstimatorEngine.formatQty(room.lengthFt)} × ${EstimatorEngine.formatQty(room.widthFt)} × ${EstimatorEngine.formatQty(room.heightFt)} FT · Floor ${d.floor.toFixed(1)} SF · Walls ${d.wall.toFixed(1)} SF${condText}${notesText}`;
  });

  const resolvedLines: ResolvedPdfLineDetail[] = [];
  const warnings: string[] = [];
  let descriptionsIncludedCount = 0;

  for (const room of draft.rooms) {
    const roomLabel = room.name.trim() || `${estimateSideLabel(room.side)} Area`;
    for (const svc of room.services) {
      const sel = room.serviceSelections[svc];
      const items = EstimatorEngine.pbItemsForService(svc, priceBook);
      const chosenById = resolveServiceRecordById(sel?.selectedServiceId, priceBook);
      const chosen =
        chosenById ??
        items.find((it) => it.item === sel?.selectedPbItemName) ??
        items[0] ??
        null;
      const unit = sel ? getEffectiveUnit(sel, chosen?.unit ?? 'EA') : chosen?.unit ?? 'EA';
      const qty = sel?.quantity ?? 0;
      const rate = sel?.rate ?? 0;
      const total = qty * rate;

      const resolved = resolveLineItemDescription(sel, priceBook, {
        isIssued: issued,
        fallbackPbItem: chosen,
        serviceLabel: svc,
      });

      if (resolved.warning) {
        warnings.push(`${roomLabel} — ${svc}: ${resolved.warning}`);
      }

      const showDescription =
        resolved.pdfDescriptionEnabled && resolved.description.trim().length > 0;
      if (showDescription) {
        descriptionsIncludedCount++;
      }

      resolvedLines.push({
        roomName: roomLabel,
        serviceName: svc,
        itemName: resolved.itemName || chosen?.item || svc,
        serviceId: resolved.serviceId,
        description: showDescription
          ? resolved.description
          : options.showOwnerWarnings && resolved.warning
            ? `Owner Review: ${resolved.warning}`
            : '',
        pdfDescriptionEnabled: resolved.pdfDescriptionEnabled,
        subcategories: sel?.selectedSubcategories?.length
          ? [...sel.selectedSubcategories]
          : [],
        scopeNotes: sel?.scopeNotes ?? '',
        quantity: qty,
        unit,
        rate,
        lineTotal: total,
        source: resolved.source,
        snapshotLocked: resolved.snapshotLocked,
        warning: resolved.warning,
      });
    }
  }

  const matEntries = Object.entries(takeoff.materials);
  const includeMaterials = shouldIncludeMaterialsInDocument(draft, settings);

  const discount = Math.max(0, parseFloat(draft.discountText) || 0);
  const taxPct = Math.max(0, parseFloat(draft.taxText) || 0);
  const subtotal = takeoff.serviceTotal;
  const taxableBase = Math.max(0, subtotal - discount);
  const taxAmount = taxableBase * (taxPct / 100.0);
  const depositPct =
    parseFloat(draft.depositPercentText) || settings.defaultProposalDepositPct;
  const depositAmt = takeoff.grandTotal * (Math.max(0, Math.min(100, depositPct)) / 100.0);

  const categoryCostRows: { label: string; value: string; isTotal?: boolean }[] = [
    {
      label: 'Labor & Services',
      value: EstimatorEngine.formatMoney(subtotal, currency),
    },
    {
      label: 'Materials',
      value: includeMaterials
        ? matEntries.length > 0
          ? `Included (${matEntries.length} takeoff items)`
          : 'Included in scope'
        : 'Excluded (By Owner)',
    },
  ];
  if (discount > 0) {
    categoryCostRows.push({
      label: 'Discount',
      value: `-${EstimatorEngine.formatMoney(discount, currency)}`,
    });
  }
  if (taxPct > 0) {
    categoryCostRows.push({
      label: `Tax (${EstimatorEngine.formatQty(taxPct)}%)`,
      value: EstimatorEngine.formatMoney(taxAmount, currency),
    });
  }
  categoryCostRows.push({
    label: 'Estimated Project Total',
    value: EstimatorEngine.formatMoney(takeoff.grandTotal, currency),
    isTotal: true,
  });

  const showSignatures = isProposal
    ? settings.includeSignatureBlockOnProposal
    : settings.includeSignatureBlockOnEstimate;
  const contractorRole = settings.pdfContractorSignatureLabel.trim() || 'Contractor';
  const clientRole = settings.pdfClientSignatureLabel.trim() || 'Client';

  const docNoun = isProposal ? 'proposal' : 'estimate';
  const validText = draft.validUntil.trim()
    ? `through ${draft.validUntil.trim()}`
    : `for ${settings.defaultProposalValidDays} days from the date issued`;

  const customTerms = draft.termsText.trim();
  const isCustomTermsDifferent =
    customTerms.length > 0 && customTerms !== DEFAULT_APP_SETTINGS.defaultProposalTerms;

  const termsClauses: ProposalTermClause[] = [
    {
      text: `This ${docNoun} is valid ${validText}.`,
    },
    {
      text: `Any work requested beyond the scope of this ${docNoun} will require a written change order and may result in additional charges.`,
    },
    {
      text: includeMaterials
        ? `Unless otherwise stated, all materials are provided as outlined in this ${docNoun}. Plumbing, electrical, permits, and unforeseen structural repairs are excluded unless specifically listed.`
        : `Materials are excluded from this ${docNoun} unless specifically listed in the project scope. Plumbing, electrical, permits, and unforeseen structural repairs are excluded unless specifically listed.`,
    },
    {
      text: 'The homeowner is responsible for providing reasonable access to the work area and ensuring utilities are available during construction.',
    },
    {
      text: 'Unforeseen conditions concealed within walls, ceilings, floors, or other existing construction may require additional labor and materials. Any additional work will be discussed and approved before proceeding.',
    },
    {
      text: 'Payment Schedule:',
    },
    {
      text: '',
      initialsBeforeText: `Deposit due upon acceptance. ${EstimatorEngine.formatMoney(depositAmt, currency)} (${EstimatorEngine.formatQty(depositPct)}%). `,
      hasInitialsLine: true,
      initialsAfterText: ' progress payments may be required based on project milestones.',
      isSubline: true,
    },
    {
      text: 'Final payment is due upon substantial completion of the contracted work.',
      isSubline: true,
    },
    {
      text: 'The contractor will maintain a clean and safe work area; however, dust and noise are an expected part of the remodeling process.',
    },
    {
      text: 'Contractor is not responsible for delays caused by weather, material shortages, inspections, permit delays, or circumstances beyond reasonable control.',
    },
    {
      text: 'Any warranty applies only to workmanship performed by the contractor and does not cover manufacturer defects, normal wear and tear, misuse, or work performed by others.',
      boldSuffix: ' Warranty Period: 1 year.',
      hasInitialsLine: true,
    },
    ...(isCustomTermsDifferent ? [{ text: `Additional Project Terms: ${customTerms}` }] : []),
    {
      text: `Acceptance of this ${docTitleDisplay} constitutes authorization to perform the work described and agreement to these Terms & Conditions.`,
    },
  ];

  const acceptanceParagraph = `By signing below, the Owner acknowledges that they have reviewed and accepted the scope of work, pricing, payment schedule, and Terms & Conditions outlined in this ${docNoun}. The Owner authorizes ${authCompanyName} to perform the work described herein and agrees to make payments according to the agreed-upon schedule. This ${docNoun} becomes a binding contract upon acceptance and signature by both parties.`;

  const notesParagraphs: string[] = [];
  if (projectAddress || projTitle) {
    notesParagraphs.push(
      `Project: ${projTitle}${projectAddress ? ` · Location: ${projectAddress}` : ''}.`
    );
  }
  if (roomSummaries.length > 0) {
    notesParagraphs.push(...roomSummaries);
  }
  if (settings.pdfCustomEstimateNotes.trim()) {
    notesParagraphs.push(settings.pdfCustomEstimateNotes.trim());
  }
  if (draft.revisionNotes?.trim()) {
    notesParagraphs.push(`Revision Notes: ${draft.revisionNotes.trim()}`);
  }
  notesParagraphs.push(
    includeMaterials
      ? 'Contractor will provide all listed project materials unless otherwise noted.'
      : 'Materials are excluded from this document unless separately arranged.'
  );

  return {
    currency,
    isProposal,
    docTitleDisplay,
    docNumber,
    companyHeading,
    authCompanyName,
    customerName,
    billingAddress,
    projectAddress,
    customerPhone,
    customerEmail,
    clientRows,
    projTitle,
    roomSummaries,
    resolvedLines,
    subtotal,
    discount,
    taxPct,
    taxAmount,
    grandTotal: takeoff.grandTotal,
    depositPct,
    depositAmt,
    includeMaterials,
    matEntries,
    categoryCostRows,
    showSignatures,
    clientRole,
    contractorRole,
    termsClauses,
    acceptanceParagraph,
    notesParagraphs,
    warnings,
    descriptionsIncludedCount,
  };
}

export function buildEstimateHtmlWithReport(
  draft: EstimateDraft,
  takeoff: TakeoffResult,
  priceBook: PriceBookItem[],
  settings: AppSettings = DEFAULT_APP_SETTINGS,
  customer: Customer | null = null,
  options: { showOwnerWarnings?: boolean } = {}
): EstimateHtmlReport {
  const model = buildProposalDocumentModel(
    draft,
    takeoff,
    priceBook,
    settings,
    customer,
    options
  );
  const watermarkUri = buildToolWatermarkDataUri();

  const logoSrc =
    settings.pdfLogoMode === PdfLogoMode.CUSTOM_PDF_IMAGE && settings.customPdfLogoPath
      ? safeImgSrc(settings.customPdfLogoPath, PROPOSAL_LOGO_HERO_PATH)
      : safeImgSrc(PROPOSAL_LOGO_HERO_PATH, PROPOSAL_LOGO_HERO_PATH);

  const showHeaderBanner =
    settings.pdfShowBrandBadge && settings.pdfLogoMode !== PdfLogoMode.HIDDEN;

  const leftHeroHtml = showHeaderBanner
    ? settings.pdfLogoMode === PdfLogoMode.TEXT_BADGE
      ? `<div class="hero-text-badge">
           <div class="hero-text-title">${esc(model.companyHeading)}</div>
           <div class="hero-text-sub">${esc(settings.companyTagline || 'The Right Prescription for Your Home.')}</div>
         </div>`
      : `<div class="hero-logo-wrap">
           <img src="${logoSrc}" alt="${esc(model.companyHeading)}" referrerpolicy="no-referrer" />
         </div>`
    : `<div class="hero-text-badge">
         <div class="hero-text-title">${esc(model.companyHeading)}</div>
       </div>`;

  const clientBorderSvg = buildBlueStippleBorderSvg(354, 202, 16);

  const clientRowsHtml = model.clientRows
    .map(
      (r) => `
      <tr>
        <td class="client-label">${esc(r.label)}</td>
        <td class="client-val">${esc(r.value)}</td>
      </tr>`
    )
    .join('');

  const minSummaryRows = 5;
  let summaryRowsHtml = model.resolvedLines
    .map((line) => {
      const pbSuffix =
        line.itemName && line.itemName !== line.serviceName ? ` (${line.itemName})` : '';
      const sidTag = line.serviceId
        ? ` <span class="sum-sid">[${esc(line.serviceId)}]</span>`
        : '';
      const descHtml = line.description.trim()
        ? `<div class="sum-desc">${esc(line.description.trim())}</div>`
        : '';
      const subcatHtml =
        line.subcategories && line.subcategories.length > 0
          ? `<div class="sum-meta">Scope: ${esc(line.subcategories.join(', '))}</div>`
          : '';
      const notesHtml = line.scopeNotes?.trim()
        ? `<div class="sum-meta">${esc(line.scopeNotes.trim())}</div>`
        : '';

      return `
        <tr>
          <td class="sum-item-cell">
            <div class="sum-item-title"><strong>${esc(line.roomName)} — ${esc(line.serviceName)}</strong>${pbSuffix ? `<span class="sum-pb">${esc(pbSuffix)}</span>` : ''}${sidTag}</div>
            ${descHtml}
            ${subcatHtml}
            ${notesHtml}
          </td>
          <td class="sum-price-cell">
            <div class="sum-qty">${EstimatorEngine.formatQty(line.quantity)} ${esc(line.unit)} × ${EstimatorEngine.formatMoney(line.rate, model.currency)}</div>
            <div class="sum-total">${EstimatorEngine.formatMoney(line.lineTotal, model.currency)}</div>
          </td>
        </tr>`;
    })
    .join('');

  if (model.resolvedLines.length === 0) {
    summaryRowsHtml = `<tr><td colspan="2" class="sum-empty">No billable services added to rooms yet.</td></tr>`;
  }
  const padNeeded = Math.max(0, minSummaryRows - Math.max(1, model.resolvedLines.length));
  for (let i = 0; i < padNeeded; i++) {
    summaryRowsHtml += `<tr><td class="sum-pad">&nbsp;</td><td class="sum-pad">&nbsp;</td></tr>`;
  }

  const summaryFooterRows: string[] = [
    `<tr><td class="sum-foot-label">Final Cleanup &amp; Punch List</td><td class="sum-foot-val">Included</td></tr>`,
  ];
  if (model.discount > 0 || model.taxPct > 0) {
    summaryFooterRows.push(
      `<tr><td class="sum-foot-label">Services Subtotal</td><td class="sum-foot-val">${EstimatorEngine.formatMoney(model.subtotal, model.currency)}</td></tr>`
    );
  }
  if (model.discount > 0) {
    summaryFooterRows.push(
      `<tr><td class="sum-foot-label">Discount</td><td class="sum-foot-val">-${EstimatorEngine.formatMoney(model.discount, model.currency)}</td></tr>`
    );
  }
  if (model.taxPct > 0) {
    summaryFooterRows.push(
      `<tr><td class="sum-foot-label">Tax (${EstimatorEngine.formatQty(model.taxPct)}%)</td><td class="sum-foot-val">${EstimatorEngine.formatMoney(model.taxAmount, model.currency)}</td></tr>`
    );
  }
  summaryFooterRows.push(
    `<tr class="sum-grand-row"><td class="sum-foot-label">${model.isProposal ? 'Total Contract Price' : 'Total Estimate Price'}</td><td class="sum-foot-val">${EstimatorEngine.formatMoney(model.grandTotal, model.currency)}</td></tr>`
  );

  const summaryHeaderTitle =
    settings.pdfProjectSectionTitle.trim() &&
    settings.pdfProjectSectionTitle.trim() !== 'Project Description'
      ? settings.pdfProjectSectionTitle.trim()
      : 'Project Summary';

  const materialsTableHtml =
    model.includeMaterials && model.matEntries.length > 0
      ? `<table class="mat-table">
           <thead>
             <tr>
               <th style="width:48%;">Materials</th>
               <th style="width:27%;">Quantity</th>
               <th style="width:25%;">Estimated Cost</th>
             </tr>
           </thead>
           <tbody>
             ${model.matEntries
               .map(
                 ([name, qty]) => `
                 <tr>
                   <td class="gray-col">${esc(name)}</td>
                   <td class="center-cell">${EstimatorEngine.formatQty(qty)}</td>
                   <td class="center-cell">—</td>
                 </tr>`
               )
               .join('')}
             <tr>
               <td class="gray-col">Total Est Materials Approx.</td>
               <td class="center-cell">${model.matEntries.length} items</td>
               <td class="center-cell">Included</td>
             </tr>
           </tbody>
         </table>`
      : '';

  const categoryTableHtml = `
    <table class="cat-table ${model.includeMaterials && model.matEntries.length > 0 ? '' : 'cat-table-solo'}">
      <thead>
        <tr>
          <th style="width:48%;">Category</th>
          <th style="width:52%;">Cost</th>
        </tr>
      </thead>
      <tbody>
        ${model.categoryCostRows
          .map(
            (r) => `
            <tr class="${r.isTotal ? 'cat-total-row' : ''}">
              <td class="gray-col">${esc(r.label)}</td>
              <td class="cat-val-col">${esc(r.value)}</td>
            </tr>`
          )
          .join('')}
      </tbody>
    </table>`;

  const termsHtml = model.termsClauses
    .map((c) => {
      if (c.initialsBeforeText !== undefined) {
        return `<p class="term-p term-sub">${esc(c.initialsBeforeText)}<span class="init-blank">(INITIALS)______________</span>${esc(c.initialsAfterText ?? '')}</p>`;
      }
      const suffixHtml = c.boldSuffix ? `<strong>${esc(c.boldSuffix)}</strong>` : '';
      const initHtml = c.hasInitialsLine
        ? `<div class="term-init-line"><span class="init-blank">(INITIALS)______________</span></div>`
        : '';
      return `<p class="term-p ${c.isSubline ? 'term-sub' : ''}">${esc(c.text)}${suffixHtml}</p>${initHtml}`;
    })
    .join('');

  const acceptanceHtml = model.showSignatures
    ? `<table class="accept-table">
         <thead>
           <tr><th colspan="4">Acceptance of Contract</th></tr>
         </thead>
         <tbody>
           <tr>
             <td colspan="4" class="accept-copy">${esc(model.acceptanceParagraph)}</td>
           </tr>
           <tr class="sig-row">
             <td class="sig-role-cell">${esc(model.clientRole)}</td>
             <td class="sig-field-cell">Print:</td>
             <td class="sig-field-cell">Sign:</td>
             <td class="sig-field-cell sig-date-cell">Date:</td>
           </tr>
           <tr class="sig-row">
             <td class="sig-role-cell">${esc(model.contractorRole)}</td>
             <td class="sig-field-cell">Print:</td>
             <td class="sig-field-cell">Sign:</td>
             <td class="sig-field-cell sig-date-cell">Date:</td>
           </tr>
         </tbody>
       </table>`
    : '';

  const notesBoxHtml = settings.pdfShowNotesSection
    ? `<table class="notes-box-table">
         <thead>
           <tr><th>Notes</th></tr>
         </thead>
         <tbody>
           <tr>
             <td>
               ${model.notesParagraphs.map((p) => `<p>${esc(p)}</p>`).join('')}
             </td>
           </tr>
         </tbody>
       </table>`
    : '';

  const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8" />
  <title>${esc(model.companyHeading)} - ${esc(model.docTitleDisplay)} - ${esc(model.docNumber)}</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Caveat:wght@600;700&family=Inter:wght@400;500;600;700;800&display=swap" rel="stylesheet" />
  <style>
    @page { size: letter portrait; margin: 0; }
    * { -webkit-print-color-adjust: exact; print-color-adjust: exact; box-sizing: border-box; }
    html, body {
      width: 816px;
      min-width: 816px;
      max-width: 816px;
      margin: 0;
      padding: 0;
      font-family: 'Inter', 'Helvetica Neue', Arial, sans-serif;
      color: #111827;
      background: #FFFFFF;
      overflow-x: hidden;
      -webkit-text-size-adjust: 100%;
      text-size-adjust: 100%;
    }
    .page-sheet {
      position: relative;
      width: 816px;
      min-width: 816px;
      max-width: 816px;
      min-height: 1056px;
      padding: 34px 44px 36px 44px;
      background-color: #FFFFFF;
      background-image: url("${watermarkUri}");
      background-repeat: repeat;
      background-size: 225px 225px;
    }
    .page-break {
      page-break-before: always;
      break-before: page;
    }
    /* Page 1 Top Header */
    .top-header-block {
      margin-bottom: 20px;
    }
    .top-title-row {
      display: flex;
      justify-content: flex-end;
      margin-bottom: 8px;
    }
    .top-title-slot {
      width: calc(50% - 10px);
      display: flex;
      justify-content: center;
    }
    .top-header-grid {
      display: flex;
      justify-content: space-between;
      align-items: stretch;
      gap: 20px;
    }
    .top-left-col {
      width: calc(50% - 10px);
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .hero-logo-wrap {
      width: 100%;
      height: 202px;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .hero-logo-wrap img {
      display: block;
      width: 100%;
      height: 100%;
      object-fit: contain;
    }
    .hero-text-badge {
      width: 100%;
      min-height: 202px;
      border: 3px solid #0052CC;
      border-radius: 14px;
      padding: 22px 16px;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      text-align: center;
      background: rgba(255,255,255,0.92);
    }
    .hero-text-title {
      font-size: 18px;
      font-weight: 800;
      color: #0052CC;
      letter-spacing: 0.4px;
    }
    .hero-text-sub {
      font-size: 11px;
      color: #1E3A5F;
      margin-top: 4px;
      font-weight: 600;
    }
    .top-right-col {
      width: calc(50% - 10px);
      display: flex;
      flex-direction: column;
      align-items: stretch;
    }
    .doc-script-title {
      font-family: 'Caveat', 'Segoe Script', Georgia, serif;
      font-size: 40px;
      font-weight: 700;
      line-height: 1;
      color: #1E3A5F;
      padding: 0 10px 3px 10px;
      border-bottom: 2px solid #1E3A5F;
      text-align: center;
    }
    .client-stipple-frame {
      position: relative;
      width: 100%;
      min-height: 202px;
      height: 100%;
      padding: 6px;
      display: flex;
      flex-direction: column;
    }
    .client-stipple-svg {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      pointer-events: none;
      z-index: 3;
    }
    .client-inner-clip {
      position: relative;
      z-index: 2;
      flex: 1;
      display: flex;
      flex-direction: column;
      border-radius: 12px;
      overflow: hidden;
      border: 1px solid #262626;
      background: rgba(255, 255, 255, 0.58);
    }
    .client-table {
      width: 100%;
      height: 100%;
      border-collapse: collapse;
      table-layout: fixed;
      font-size: 11.5px;
    }
    .client-table td {
      border-bottom: 1px solid #374151;
      padding: 7px 9px;
      height: 37px;
      vertical-align: middle;
      word-wrap: break-word;
    }
    .client-table tr:last-child td {
      border-bottom: none;
    }
    .client-label {
      width: 34%;
      background: #C4C4C4;
      text-align: center;
      font-weight: 600;
      color: #111827;
      border-right: 1px solid #374151;
    }
    .client-val {
      width: 66%;
      color: #111827;
      font-weight: 500;
      background: transparent;
    }
    .doc-meta-line {
      width: 100%;
      text-align: right;
      font-size: 9.5px;
      font-weight: 600;
      color: #374151;
      margin-top: 4px;
      padding-right: 6px;
    }

    /* Project Summary Table */
    .summary-table {
      width: 100%;
      border-collapse: collapse;
      border: 1px solid #1F2937;
      margin-bottom: 16px;
      background: rgba(255, 255, 255, 0.42);
    }
    .summary-table th {
      background: #C4C4C4;
      border-bottom: 1px solid #1F2937;
      padding: 6px 10px;
      text-align: center;
      font-size: 13.5px;
      font-weight: 600;
      color: #111827;
    }
    .summary-table td {
      border-bottom: 1px solid #374151;
      padding: 6px 10px;
      font-size: 11.5px;
      color: #111827;
      vertical-align: top;
    }
    .summary-table tr {
      break-inside: avoid;
    }
    .sum-item-cell {
      width: 78%;
    }
    .sum-price-cell {
      width: 22%;
      text-align: right;
      white-space: nowrap;
    }
    .sum-item-title {
      font-size: 11.5px;
      line-height: 1.3;
    }
    .sum-pb {
      color: #1E3A5F;
      font-weight: 600;
    }
    .sum-sid {
      font-size: 9.5px;
      font-weight: 700;
      color: #4B5563;
    }
    .sum-desc {
      font-size: 10.5px;
      color: #1F2937;
      margin-top: 2px;
      line-height: 1.35;
    }
    .sum-meta {
      font-size: 10px;
      color: #374151;
      margin-top: 2px;
    }
    .sum-qty {
      font-size: 9.5px;
      color: #4B5563;
    }
    .sum-total {
      font-size: 11.5px;
      font-weight: 700;
      color: #111827;
      font-variant-numeric: tabular-nums;
    }
    .sum-pad {
      height: 22px;
    }
    .sum-empty {
      text-align: center;
      color: #4B5563;
      padding: 12px;
    }
    .sum-foot-label {
      font-size: 12px;
      font-weight: 500;
      color: #111827;
    }
    .sum-foot-val {
      text-align: right;
      font-size: 12px;
      font-weight: 600;
      color: #111827;
      font-variant-numeric: tabular-nums;
    }
    .sum-grand-row td {
      font-weight: 700;
      font-size: 12.5px;
      border-bottom: none;
    }

    /* Bottom Two-Column Split: Materials + Category/Cost */
    .bottom-tables-split {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 24px;
      break-inside: avoid;
    }
    .bottom-tables-split.solo-right {
      justify-content: flex-end;
    }
    .mat-table {
      width: 56%;
      border-collapse: collapse;
      border: 1px solid #1F2937;
      font-size: 11px;
      background: rgba(255, 255, 255, 0.45);
    }
    .mat-table th {
      background: #C4C4C4;
      border: 1px solid #1F2937;
      padding: 5px 7px;
      text-align: center;
      font-weight: 600;
      color: #111827;
      font-size: 11.5px;
    }
    .mat-table td {
      border: 1px solid #1F2937;
      padding: 5px 7px;
      vertical-align: middle;
      color: #111827;
    }
    .gray-col {
      background: #C4C4C4;
      font-weight: 500;
      color: #111827;
    }
    .center-cell {
      text-align: center;
      font-variant-numeric: tabular-nums;
    }
    .cat-table {
      width: 40%;
      border-collapse: collapse;
      border: 1px solid #1F2937;
      font-size: 11.5px;
      background: rgba(255, 255, 255, 0.45);
    }
    .cat-table-solo {
      width: 46%;
    }
    .cat-table th {
      background: #C4C4C4;
      border: 1px solid #1F2937;
      padding: 6px 8px;
      text-align: left;
      font-weight: 600;
      color: #111827;
      font-size: 12px;
    }
    .cat-table td {
      border: 1px solid #1F2937;
      padding: 7px 8px;
      vertical-align: top;
      color: #111827;
    }
    .cat-val-col {
      font-weight: 600;
      font-variant-numeric: tabular-nums;
    }
    .cat-total-row td {
      font-weight: 700;
      font-size: 12px;
    }

    /* Page 2: Terms & Conditions, Acceptance of Contract, Notes */
    .terms-box {
      width: 100%;
      border: 1px solid #1F2937;
      margin-bottom: 24px;
      background: rgba(255, 255, 255, 0.52);
    }
    .terms-header {
      background: #C4C4C4;
      border-bottom: 1px solid #1F2937;
      padding: 6px 12px;
      text-align: center;
      font-size: 13.5px;
      font-weight: 700;
      color: #111827;
    }
    .terms-body {
      padding: 10px 12px 12px 12px;
      font-size: 11.2px;
      line-height: 1.4;
      color: #111827;
    }
    .term-p {
      margin: 0 0 6px 0;
    }
    .term-p:last-child {
      margin-bottom: 0;
    }
    .term-sub {
      padding-left: 10px;
    }
    .term-init-line {
      margin: 2px 0 6px 0;
    }
    .init-blank {
      font-weight: 600;
      letter-spacing: 0.2px;
    }

    .accept-table {
      width: 100%;
      border-collapse: collapse;
      border: 1px solid #1F2937;
      margin-bottom: 28px;
      background: rgba(255, 255, 255, 0.52);
    }
    .accept-table th {
      background: #C4C4C4;
      border-bottom: 1px solid #1F2937;
      padding: 6px 12px;
      text-align: center;
      font-size: 14px;
      font-weight: 700;
      color: #111827;
    }
    .accept-copy {
      border-bottom: 1px solid #1F2937;
      padding: 9px 11px;
      font-size: 11.2px;
      line-height: 1.42;
      color: #111827;
    }
    .sig-row td {
      border-top: 1px solid #1F2937;
      border-right: 1px solid #1F2937;
      padding: 7px 8px;
      height: 30px;
      font-size: 11.5px;
      vertical-align: middle;
      color: #111827;
    }
    .sig-row td:last-child {
      border-right: none;
    }
    .sig-role-cell {
      width: 15%;
      font-weight: 700;
    }
    .sig-field-cell {
      width: 31%;
      font-weight: 700;
    }
    .sig-date-cell {
      width: 23%;
    }

    .notes-box-table {
      width: 66%;
      margin: 0 auto;
      border-collapse: collapse;
      border: 1px solid #1F2937;
      background: rgba(255, 255, 255, 0.55);
    }
    .notes-box-table th {
      background: #C4C4C4;
      border-bottom: 1px solid #1F2937;
      padding: 6px 12px;
      text-align: center;
      font-size: 16px;
      font-weight: 700;
      color: #111827;
    }
    .notes-box-table td {
      padding: 12px 14px;
      font-size: 11.5px;
      line-height: 1.48;
      color: #111827;
    }
    .notes-box-table p {
      margin: 0 0 6px 0;
    }
    .notes-box-table p:last-child {
      margin-bottom: 0;
    }

    @media print {
      html, body, .page-sheet {
        width: 8.5in !important;
        min-width: 8.5in !important;
        max-width: 8.5in !important;
      }
      .page-sheet {
        min-height: 11in !important;
      }
    }
  </style>
</head>
<body>
  <!-- PAGE 1 -->
  <div class="page-sheet">
    <div class="top-header-block">
      <div class="top-title-row">
        <div class="top-title-slot">
          <div class="doc-script-title">${esc(model.docTitleDisplay)}</div>
        </div>
      </div>
      <div class="top-header-grid">
        <div class="top-left-col">
          ${leftHeroHtml}
        </div>
        <div class="top-right-col">
          <div class="client-stipple-frame">
            <div class="client-stipple-svg">${clientBorderSvg}</div>
            <div class="client-inner-clip">
              <table class="client-table">
                <tbody>${clientRowsHtml}</tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
      <div class="doc-meta-line">
        Ref: ${esc(model.docNumber)}${draft.date.trim() ? ` · Date: ${esc(draft.date.trim())}` : ''}${model.isProposal && draft.validUntil.trim() ? ` · Valid Until: ${esc(draft.validUntil.trim())}` : ''}
      </div>
    </div>

    <table class="summary-table">
      <thead>
        <tr>
          <th colspan="2">${esc(summaryHeaderTitle)}</th>
        </tr>
      </thead>
      <tbody>
        ${summaryRowsHtml}
        ${summaryFooterRows.join('\n')}
      </tbody>
    </table>

    <div class="bottom-tables-split ${model.includeMaterials && model.matEntries.length > 0 ? '' : 'solo-right'}">
      ${materialsTableHtml}
      ${categoryTableHtml}
    </div>
  </div>

  <!-- PAGE 2 -->
  <div class="page-sheet page-break">
    <div class="terms-box">
      <div class="terms-header">Terms &amp; Conditions</div>
      <div class="terms-body">
        ${termsHtml}
      </div>
    </div>

    ${acceptanceHtml}
    ${notesBoxHtml}
  </div>
</body>
</html>`;

  return {
    html,
    lineItemCount: model.resolvedLines.length,
    descriptionsIncludedCount: model.descriptionsIncludedCount,
    warnings: model.warnings,
    resolvedLines: model.resolvedLines,
  };
}

export function buildEstimateHtml(
  draft: EstimateDraft,
  takeoff: TakeoffResult,
  priceBook: PriceBookItem[],
  settings: AppSettings = DEFAULT_APP_SETTINGS,
  customer: Customer | null = null
): string {
  return buildEstimateHtmlWithReport(draft, takeoff, priceBook, settings, customer).html;
}

export interface CustomerPreliminaryPdfPayload {
  companyName: string;
  tagline: string;
  serviceArea: string;
  phoneDisplay: string;
  emailDisplay: string;
  logoUrl?: string;
  emblemUrl?: string;
  sideLabel: string;
  categoryLabel: string;
  subcategoryLabel: string;
  matchedServiceId?: string;
  serviceDescription?: string;
  pdfDescriptionEnabled?: boolean;
  isFullRenovation: boolean;
  projectCondition?: string;
  projectDescription?: string;
  additionalNotes?: string;
  measurementsSummary: string;
  unitLines: { label: string; formatted: string }[];
  lowEstimate: number;
  highEstimate: number;
  currencySymbol?: string;
  generatedDate?: string;
}

export function buildCustomerPreliminaryEstimateHtml(
  payload: CustomerPreliminaryPdfPayload
): string {
  const cur = payload.currencySymbol || '$';
  const dateLabel =
    payload.generatedDate ||
    new Date().toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  const companyHeading = (payload.companyName || 'THE HOUSE DR HOME IMPROVEMENT').toUpperCase();
  const pdfHeaderSrc = safeImgSrc(DEFAULT_BRAND_PDF_HEADER, DEFAULT_BRAND_PDF_HEADER);

  const rangeText = `${EstimatorEngine.formatMoney(payload.lowEstimate, cur)} – ${EstimatorEngine.formatMoney(payload.highEstimate, cur)}`;

  const unitRowsHtml =
    payload.unitLines.length > 0
      ? payload.unitLines
          .map(
            (u) => `
            <tr>
              <td>${esc(u.label)}</td>
              <td class="right"><strong>${esc(u.formatted)}</strong></td>
            </tr>`
          )
          .join('')
      : `<tr><td colspan="2" class="muted">No measurements entered yet.</td></tr>`;

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8" />
  <title>${esc(companyHeading)} - Preliminary Estimate Summary</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Exo+2:wght@500;600;700&family=Orbitron:wght@600;700;800&family=Rajdhani:wght@500;600;700&display=swap" rel="stylesheet" />
  <style>
    @page { size: letter portrait; margin: 0; }
    * { -webkit-print-color-adjust: exact; print-color-adjust: exact; box-sizing: border-box; }
    html, body {
      width: 816px;
      min-width: 816px;
      max-width: 816px;
      margin: 0;
      padding: 0;
      font-family: 'Rajdhani', 'Helvetica Neue', Arial, sans-serif;
      color: #0B1F3B;
      background: #FFFFFF;
      overflow-x: hidden;
      -webkit-text-size-adjust: 100%;
      text-size-adjust: 100%;
    }
    .sheet {
      width: 816px;
      min-width: 816px;
      max-width: 816px;
      min-height: 1056px;
      margin: 0;
      padding: 28px 34px 34px 34px;
      background: #FFFFFF;
    }
    .pdf-header-banner { width: 100%; border-radius: 10px; overflow: hidden; border: 2px solid #2A4E7D; border-bottom: 4px solid #0078FF; background: #08172E; margin-bottom: 14px; }
    .pdf-header-banner img { display: block; width: 100%; height: 220px; object-fit: contain; object-position: center; background: #08172E; }
    .header { display: flex; flex-wrap: nowrap; justify-content: space-between; align-items: center; gap: 16px; border-bottom: 2px solid #0078FF; padding-bottom: 12px; margin-bottom: 16px; }
    .company-name { font-family: 'Orbitron', sans-serif; font-size: 16px; font-weight: 700; letter-spacing: 0.5px; color: #0B1F3B; }
    .company-sub { font-size: 11.5px; color: #2A4E7D; margin-top: 2px; font-weight: 600; }
    .doc-meta { text-align: right; font-size: 11.5px; color: #0B1F3B; flex-shrink: 0; }
    .doc-badge { display: inline-block; background: #0078FF; color: #FFFFFF; font-family: 'Exo 2', sans-serif; font-size: 10.5px; font-weight: 700; letter-spacing: 0.8px; text-transform: uppercase; padding: 5px 10px; border-radius: 6px; margin-bottom: 6px; }
    .range-banner { background: #E6E6E6; border: 1.5px solid #2A4E7D; border-left: 6px solid #0078FF; border-radius: 10px; padding: 16px 20px; margin-bottom: 18px; display: flex; flex-wrap: nowrap; justify-content: space-between; align-items: center; gap: 16px; }
    .range-label { font-family: 'Exo 2', sans-serif; font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.8px; color: #0052B8; }
    .range-value { font-family: 'Orbitron', sans-serif; font-size: 24px; font-weight: 700; color: #0B1F3B; margin-top: 4px; font-variant-numeric: tabular-nums; white-space: nowrap; }
    .range-note { font-size: 11px; color: #0B1F3B; width: 280px; flex-shrink: 0; line-height: 1.4; font-weight: 600; }
    .section { margin-bottom: 16px; break-inside: avoid; }
    .section-title { font-family: 'Exo 2', sans-serif; font-size: 11.5px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.7px; color: #0078FF; margin-bottom: 8px; border-bottom: 1.5px solid #2A4E7D; padding-bottom: 4px; }
    .info-grid { width: 100%; border-collapse: collapse; font-size: 12px; }
    .info-grid td { border: 1px solid #2A4E7D; padding: 7px 10px; vertical-align: top; color: #0B1F3B; }
    .info-grid td.key { width: 175px; background: #E6E6E6; font-family: 'Exo 2', sans-serif; font-weight: 700; color: #0B1F3B; font-size: 11px; }
    .calc-table { width: 100%; border-collapse: collapse; font-size: 12px; }
    .calc-table th { background: #0B1F3B; color: #FFFFFF; font-family: 'Exo 2', sans-serif; font-size: 11px; font-weight: 700; text-transform: uppercase; text-align: left; border: 1px solid #2A4E7D; padding: 7px 10px; }
    .calc-table td { border: 1px solid #2A4E7D; padding: 7px 10px; color: #0B1F3B; }
    .right { text-align: right; font-variant-numeric: tabular-nums; }
    .muted { color: #2A4E7D; text-align: center; }
    .notes-box { border: 1px solid #2A4E7D; border-radius: 8px; padding: 10px 12px; font-size: 12px; color: #0B1F3B; line-height: 1.5; background: #F5F7FA; }
    .disclaimer { margin-top: 20px; border: 1.5px solid #0078FF; background: #E6E6E6; border-radius: 8px; padding: 12px 14px; font-size: 11px; color: #0B1F3B; line-height: 1.5; break-inside: avoid; }
    .disclaimer strong { display: block; font-family: 'Exo 2', sans-serif; font-size: 11px; text-transform: uppercase; letter-spacing: 0.5px; margin-bottom: 4px; color: #0052B8; }
    .footer { margin-top: 20px; padding-top: 12px; border-top: 1px solid #2A4E7D; display: flex; flex-wrap: nowrap; justify-content: space-between; font-size: 11px; color: #2A4E7D; gap: 12px; }
    @media print {
      html, body, .sheet { width: 8.5in !important; min-width: 8.5in !important; max-width: 8.5in !important; }
    }
  </style>
</head>
<body>
  <div class="sheet">
    <div class="pdf-header-banner">
      <img src="${pdfHeaderSrc}" alt="${esc(companyHeading)}" referrerpolicy="no-referrer" />
    </div>
    <div class="header">
      <div>
        <div class="company-name">${esc(companyHeading)}</div>
        <div class="company-sub">${esc(payload.tagline || 'The Right Prescription for Your Home.')}${payload.serviceArea ? ` · ${esc(payload.serviceArea)}` : ''}</div>
      </div>
      <div class="doc-meta">
        <div class="doc-badge">Preliminary Estimate</div>
        <div><strong>Date:</strong> ${esc(dateLabel)}</div>
        ${payload.phoneDisplay ? `<div><strong>Phone:</strong> ${esc(payload.phoneDisplay)}</div>` : ''}
        ${payload.emailDisplay ? `<div><strong>Email:</strong> ${esc(payload.emailDisplay)}</div>` : ''}
      </div>
    </div>

    <div class="range-banner">
      <div>
        <div class="range-label">Preliminary Estimated Price Range</div>
        <div class="range-value">${esc(rangeText)}</div>
      </div>
      <div class="range-note">
        High-to-low planning range based strictly on your entered measurements.
        Final pricing is confirmed after an on-site contractor review.
      </div>
    </div>

    <div class="section">
      <div class="section-title">Project Information</div>
      <table class="info-grid">
        <tr>
          <td class="key">Project Area</td>
          <td>${esc(payload.sideLabel)}</td>
        </tr>
        <tr>
          <td class="key">Selected Category</td>
          <td><strong>${esc(payload.categoryLabel)}</strong></td>
        </tr>
        <tr>
          <td class="key">${payload.isFullRenovation ? 'Project Type' : 'Selected Scope'}</td>
          <td>
            <strong>${esc(payload.subcategoryLabel)}</strong>${payload.matchedServiceId ? ` <span style="color:#2A4E7D;font-size:10px;font-weight:700;">[${esc(payload.matchedServiceId)}]</span>` : ''}
            ${
              payload.serviceDescription?.trim() && payload.pdfDescriptionEnabled !== false
                ? `<div style="margin-top:5px;padding-left:8px;border-left:2.5px solid #0078FF;color:#1A3354;font-size:11.5px;line-height:1.45;">${esc(payload.serviceDescription.trim())}</div>`
                : ''
            }
          </td>
        </tr>
        ${
          payload.projectCondition
            ? `<tr><td class="key">General Conditions</td><td>${esc(payload.projectCondition)}</td></tr>`
            : ''
        }
        <tr>
          <td class="key">Entered Measurements</td>
          <td>${esc(payload.measurementsSummary)}</td>
        </tr>
      </table>
    </div>

    <div class="section">
      <div class="section-title">Calculated Quantities (Actual Measured Dimensions)</div>
      <table class="calc-table">
        <thead>
          <tr>
            <th>Measured Quantity</th>
            <th class="right" style="width:160px;">Calculated Value</th>
          </tr>
        </thead>
        <tbody>
          ${unitRowsHtml}
        </tbody>
      </table>
    </div>

    ${
      payload.projectDescription?.trim() || payload.additionalNotes?.trim()
        ? `<div class="section">
            <div class="section-title">Project Description &amp; Customer Notes</div>
            <div class="notes-box">
              ${payload.projectDescription?.trim() ? `<div><strong>Description:</strong> ${esc(payload.projectDescription.trim())}</div>` : ''}
              ${payload.additionalNotes?.trim() ? `<div style="margin-top:6px;"><strong>Additional Notes:</strong> ${esc(payload.additionalNotes.trim())}</div>` : ''}
            </div>
          </div>`
        : ''
    }

    <div class="disclaimer">
      <strong>Important Preliminary Estimate Notice</strong>
      This document is a preliminary high-to-low planning range generated from customer-supplied
      measurements and is <strong>not a formal quote, proposal, or binding contract</strong>.
      Material selections, finish grades, concealed structural or mechanical conditions, permits,
      and site-specific labor requirements are verified during an on-site contractor walkthrough
      before a formal itemized proposal is issued.
    </div>

    <div class="footer">
      <span>${esc(companyHeading)} · ${esc(payload.serviceArea || '')}</span>
      <span>Contact: ${esc(payload.phoneDisplay || '')} ${payload.emailDisplay ? `· ${esc(payload.emailDisplay)}` : ''}</span>
    </div>
  </div>
</body>
</html>`;
}

export function downloadHtmlAsFile(filename: string, html: string) {
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export function printHtmlViaHiddenIframe(html: string) {
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.left = '-9999px';
  iframe.style.top = '0';
  iframe.style.width = '816px';
  iframe.style.height = '1056px';
  iframe.style.border = '0';
  iframe.style.visibility = 'hidden';
  document.body.appendChild(iframe);

  const doc = iframe.contentDocument || iframe.contentWindow?.document;
  if (!doc) {
    document.body.removeChild(iframe);
    return;
  }

  doc.open();
  doc.write(html);
  doc.close();

  let printed = false;
  const triggerPrint = () => {
    if (printed) return;
    printed = true;
    try {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    } finally {
      setTimeout(() => {
        if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
      }, 1500);
    }
  };

  const imgs = Array.from(doc.querySelectorAll('img'));
  if (imgs.length === 0) {
    setTimeout(triggerPrint, 300);
  } else {
    let remaining = imgs.length;
    const onDone = () => {
      remaining -= 1;
      if (remaining <= 0) setTimeout(triggerPrint, 120);
    };
    imgs.forEach((img) => {
      if (img.complete) {
        onDone();
      } else {
        img.addEventListener('load', onDone, { once: true });
        img.addEventListener('error', onDone, { once: true });
      }
    });
    setTimeout(triggerPrint, 1200);
  }
}
