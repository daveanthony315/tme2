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
  PROPOSAL_STATUS_LABELS,
  TakeoffResult,
  createStarterSchemeFromSettings,
  estimateSideLabel,
  getActiveCustomScheme,
  getEffectiveUnit,
} from '../types/models';
import { EstimatorEngine } from './estimatorEngine';
const DEFAULT_BRAND_PDF_HEADER = '/assets/branding/thdr_pdf_blueprint_header.jpg';
import {
  isEstimateIssued,
  resolveLineItemDescription,
  resolveServiceRecordById,
} from './serviceDescriptionRegistry';

export interface ResolvedPdfLineDetail {
  roomName: string;
  serviceName: string;
  itemName: string;
  serviceId: string;
  description: string;
  pdfDescriptionEnabled: boolean;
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

function buildCornerPatternSvg(color: string, topRight: boolean): string {
  const cols = 5;
  const rows = 4;
  const spacing = 22;
  let shapes = '';
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const weight = topRight
        ? (c + (rows - 1 - r)) / 7.0
        : (cols - 1 - c + r) / 7.0;
      const half = 2.6 + weight * 4.4;
      const stroke = 1.6 + weight * 2.1;
      const cx = 14 + c * spacing;
      const cy = 14 + r * spacing;
      shapes += `<path d='M${(cx - half).toFixed(1)},${(cy - half).toFixed(1)} L${(cx + half).toFixed(1)},${(cy + half).toFixed(1)} M${(cx + half).toFixed(1)},${(cy - half).toFixed(1)} L${(cx - half).toFixed(1)},${(cy + half).toFixed(1)}' stroke='${color}' stroke-width='${stroke.toFixed(1)}' stroke-linecap='round' />`;
    }
  }
  return `<svg width='116' height='94' viewBox='0 0 116 94' fill='none' xmlns='http://www.w3.org/2000/svg'>${shapes}</svg>`;
}

export function buildEstimateHtmlWithReport(
  draft: EstimateDraft,
  takeoff: TakeoffResult,
  priceBook: PriceBookItem[],
  settings: AppSettings = DEFAULT_APP_SETTINGS,
  customer: Customer | null = null,
  options: { showOwnerWarnings?: boolean } = {}
): EstimateHtmlReport {
  const pdfPalette = resolvePdfPalette(settings);
  const currency = settings.currencySymbol || '$';
  const isProposal = draft.docType === DocumentType.PROPOSAL;
  const issued = isEstimateIssued(draft);
  const docWord = isProposal
    ? settings.pdfProposalTitle.trim() || 'PROPOSAL'
    : settings.pdfEstimateTitle.trim() || 'ESTIMATE';
  const docNumber = buildDocumentNumber(draft, settings);
  const companyHeading = (
    settings.pdfCompanyTitleOverride.trim() ||
    settings.companyName.trim() ||
    'THE HOME IMPROVEMENT'
  ).toUpperCase();

  const customerName = draft.customer.trim() || customer?.name || 'Valued Client';
  const customerCompany = customer?.company?.trim() || 'Residential Property';
  const customerEmail = customer?.email?.trim() || '—';
  const customerPhone = customer?.phone?.trim() || '';
  const customerAddress = customer?.address?.trim() || '—';

  const projTitle =
    draft.project.trim() || `${estimateSideLabel(draft.estimateSide)} Remodeling & Home Improvement`;

  let projectSummaryHtml = `<div class='proj-title'>${esc(projTitle)}</div>`;
  if (draft.rooms.length === 0) {
    projectSummaryHtml += `<div class='proj-sub'>No rooms or work areas added yet.</div>`;
  } else {
    const lines = draft.rooms
      .map((room) => {
        const d = EstimatorEngine.computeDimensions(room);
        const roomLabel = room.name.trim() || `${estimateSideLabel(room.side)} Area`;
        const condText = room.condition.trim() ? ` · Condition: ${esc(room.condition)}` : '';
        const notesText = room.roomNotes.trim() ? ` — <em>${esc(room.roomNotes)}</em>` : '';
        return `<div class='proj-room-line'><strong>${esc(roomLabel)}</strong> (${esc(estimateSideLabel(room.side))}): ${EstimatorEngine.formatQty(room.lengthFt)} × ${EstimatorEngine.formatQty(room.widthFt)} × ${EstimatorEngine.formatQty(room.heightFt)} FT · Floor ${d.floor.toFixed(1)} SF · Walls ${d.wall.toFixed(1)} SF${condText}${notesText}</div>`;
      })
      .join('');
    projectSummaryHtml += `<div class='proj-rooms'>${lines}</div>`;
  }

  let serviceRowsHtml = '';
  let rowCount = 0;
  let descriptionsIncludedCount = 0;
  const warnings: string[] = [];
  const resolvedLines: ResolvedPdfLineDetail[] = [];

  for (const room of draft.rooms) {
    const roomLabel = room.name.trim() || `${estimateSideLabel(room.side)} Area`;
    for (const svc of room.services) {
      rowCount++;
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
        description: showDescription ? resolved.description : '',
        pdfDescriptionEnabled: resolved.pdfDescriptionEnabled,
        quantity: qty,
        unit,
        rate,
        lineTotal: total,
        source: resolved.source,
        snapshotLocked: resolved.snapshotLocked,
        warning: resolved.warning,
      });

      const subcatLine = sel?.selectedSubcategories?.length
        ? sel.selectedSubcategories.join(', ')
        : '';
      const scopeNotes = sel?.scopeNotes ?? '';
      const displayItemName = resolved.itemName || chosen?.item || '';
      const serviceIdTag = resolved.serviceId
        ? ` <span class='item-sid'>[${esc(resolved.serviceId)}]</span>`
        : '';

      let itemDetail = `<div class='item-heading'><strong>${esc(roomLabel)} — ${esc(svc)}</strong>${displayItemName && displayItemName !== svc ? ` <span class='item-pb'>(${esc(displayItemName)})</span>` : ''}${serviceIdTag}</div>`;
      if (showDescription) {
        itemDetail += `<div class='item-service-desc'>${esc(resolved.description)}</div>`;
      } else if (options.showOwnerWarnings && resolved.warning) {
        itemDetail += `<div class='item-warning'>Owner Review: ${esc(resolved.warning)}</div>`;
      }
      if (subcatLine) itemDetail += `<div class='item-note'>Scope: ${esc(subcatLine)}</div>`;
      if (scopeNotes) itemDetail += `<div class='item-note'>${esc(scopeNotes)}</div>`;

      serviceRowsHtml += `
        <tr>
          <td>${itemDetail}</td>
          <td class='center'>${EstimatorEngine.formatQty(qty)} ${esc(unit)}</td>
          <td class='right'>${EstimatorEngine.formatMoney(rate, currency)}</td>
          <td class='right'><strong>${EstimatorEngine.formatMoney(total, currency)}</strong></td>
        </tr>`;
    }
  }
  if (rowCount === 0) {
    serviceRowsHtml = `<tr><td colspan='4' class='center muted-cell'>No billable services added to rooms yet.</td></tr>`;
  }

  const matEntries = Object.entries(takeoff.materials);
  let materialsSectionHtml = '';
  if (settings.pdfShowMaterialsTable && matEntries.length > 0) {
    const matTitle = settings.pdfMaterialsSectionTitle.trim() || 'Materials Takeoff Reference';
    const matRows = matEntries
      .map(
        ([name, qty]) =>
          `<tr><td>${esc(name)}</td><td class='right'><strong>${EstimatorEngine.formatQty(qty)}</strong></td></tr>`
      )
      .join('\n');
    materialsSectionHtml = `
      <table class='grid-table box-section' style='margin-top:12px;'>
        <thead>
          <tr>
            <th>${esc(matTitle)}</th>
            <th style='width:120px;text-align:right;'>Estimated Qty</th>
          </tr>
        </thead>
        <tbody>${matRows}</tbody>
      </table>`;
  }

  const discount = Math.max(0, parseFloat(draft.discountText) || 0);
  const taxPct = Math.max(0, parseFloat(draft.taxText) || 0);
  const subtotal = takeoff.serviceTotal;
  const taxableBase = Math.max(0, subtotal - discount);
  const taxAmount = taxableBase * (taxPct / 100.0);
  const depositPct =
    parseFloat(draft.depositPercentText) || settings.defaultProposalDepositPct;
  const depositAmt = takeoff.grandTotal * (Math.max(0, Math.min(100, depositPct)) / 100.0);

  let notesHtml = '';
  if (settings.pdfShowNotesSection) {
    if (isProposal) {
      const terms = draft.termsText.trim() || settings.defaultProposalTerms;
      notesHtml = `<strong>Notes &amp; Proposal Terms</strong><p>${esc(terms)}</p><p><strong>Status:</strong> ${esc(PROPOSAL_STATUS_LABELS[draft.proposalStatus])}${draft.validUntil.trim() ? ` · <strong>Valid Until:</strong> ${esc(draft.validUntil)}` : ''} · <strong>Deposit (${EstimatorEngine.formatQty(depositPct)}%):</strong> ${EstimatorEngine.formatMoney(depositAmt, currency)}</p>`;
    } else if (settings.pdfCustomEstimateNotes.trim()) {
      notesHtml = `<strong>Notes</strong><p>${esc(settings.pdfCustomEstimateNotes)}</p>`;
    } else {
      notesHtml = `<strong>Notes</strong><p>This estimate is valid for ${settings.defaultProposalValidDays} days from the date issued. A ${EstimatorEngine.formatQty(depositPct)}% deposit is required to schedule work.</p><p>Accuracy check: unknown conditions, unverified dimensions, structural work, and concealed damage should be verified on site before final pricing.</p>`;
    }
  }

  const emailLine = settings.companyEmail.trim() || 'estimates@thehousedrcny.com';
  const phoneLine = settings.companyPhone.trim() || 'Call office for scheduling';
  const addressLine =
    settings.companyAddress.trim() ||
    settings.companyTagline.trim() ||
    'Interior & Exterior Remodeling';
  const licenseLine = settings.companyLicense.trim();

  const showSignatures = isProposal
    ? settings.includeSignatureBlockOnProposal
    : settings.includeSignatureBlockOnEstimate;
  const contractorRole = settings.pdfContractorSignatureLabel.trim() || 'Contractor';
  const clientRole = settings.pdfClientSignatureLabel.trim() || 'Client';

  const signatureHtml = showSignatures
    ? `
      <div class='signatures'>
        <div class='sig-col'>
          <div class='sig-role'>${esc(contractorRole)}</div>
          <div class='sig-line'></div>
          <div class='sig-name'>${esc(settings.companyName.trim() || 'House DR')}</div>
          <div class='sig-org'>${esc(settings.companyTagline.trim() || 'Authorized Representative')}</div>
        </div>
        <div class='sig-col'>
          <div class='sig-role'>${esc(clientRole)}</div>
          <div class='sig-line'></div>
          <div class='sig-name'>${esc(customerName)}</div>
          <div class='sig-org'>${esc(customerCompany)}</div>
        </div>
      </div>`
    : '';

  const pdfHeaderSrc =
    settings.pdfLogoMode === PdfLogoMode.CUSTOM_PDF_IMAGE && settings.customPdfLogoPath
      ? safeImgSrc(settings.customPdfLogoPath, DEFAULT_BRAND_PDF_HEADER)
      : safeImgSrc(DEFAULT_BRAND_PDF_HEADER, DEFAULT_BRAND_PDF_HEADER);
  const showHeaderBanner =
    settings.pdfShowBrandBadge && settings.pdfLogoMode !== PdfLogoMode.HIDDEN;

  const headerBannerHtml = showHeaderBanner
    ? settings.pdfLogoMode === PdfLogoMode.TEXT_BADGE
      ? `<div class='pdf-banner-text'><span>${esc(companyHeading)}</span><span class='pdf-banner-tag'>${esc(docWord)}</span></div>`
      : `<div class='pdf-header-banner'>
           <img src='${pdfHeaderSrc}' alt='${esc(companyHeading)}' referrerpolicy='no-referrer' />
         </div>`
    : '';

  const customerSectionHtml = settings.pdfShowCustomerSection
    ? `
      <div class="section-pill">${esc(settings.pdfCustomerSectionTitle.trim() || 'Customer Information')}</div>
      <div class="cust-grid">
        <table class="kv-table">
          <tr><td class="kv-label">Name</td><td class="kv-val">${esc(customerName)}</td></tr>
          <tr><td class="kv-label">Company</td><td class="kv-val">${esc(customerCompany)}</td></tr>
          ${customerPhone ? `<tr><td class='kv-label'>Phone</td><td class='kv-val'>${esc(customerPhone)}</td></tr>` : ''}
        </table>
        <table class="kv-table">
          <tr><td class="kv-label">Email</td><td class="kv-val">${esc(customerEmail)}</td></tr>
          <tr><td class="kv-label">Address</td><td class="kv-val">${esc(customerAddress)}</td></tr>
        </table>
      </div>`
    : '';

  const projectSectionHtml = settings.pdfShowProjectDescription
    ? `
      <table class="grid-table box-section" style="margin-bottom:14px;">
        <thead><tr><th>${esc(settings.pdfProjectSectionTitle.trim() || 'Project Description')}</th></tr></thead>
        <tbody><tr><td>${projectSummaryHtml}</td></tr></tbody>
      </table>`
    : '';

  const contactColHtml = settings.pdfShowContactSection
    ? `
      <div class="contact-col">
        <div class="contact-heading">${esc(settings.pdfContactSectionTitle.trim() || 'Contact Us')}</div>
        <div class="contact-item"><span>${esc(emailLine)}</span></div>
        <div class="contact-item"><span>${esc(phoneLine)}</span></div>
        <div class="contact-item"><span>${esc(addressLine)}</span></div>
        ${licenseLine ? `<div class='contact-item'><span>Lic: ${esc(licenseLine)}</span></div>` : ''}
      </div>`
    : '';

  const topRightPattern = settings.pdfShowCornerPattern
    ? buildCornerPatternSvg(pdfPalette.steelHex, true)
    : '';
  const bottomLeftPattern = settings.pdfShowCornerPattern
    ? buildCornerPatternSvg('#FFFFFF', false)
    : '';
  const pageBgCss = settings.pdfShowSplitBackdrop
    ? `linear-gradient(to bottom, #F8FBFF 0%, #F8FBFF 62%, ${pdfPalette.softGrayHex} 62%, ${pdfPalette.softGrayHex} 100%)`
    : '#FFFFFF';

  const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8" />
  <title>${esc(companyHeading)} - ${esc(docWord)} - ${esc(docNumber)}</title>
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
    .page-shell {
      position: relative;
      width: 816px;
      min-width: 816px;
      max-width: 816px;
      min-height: 1056px;
      padding: 24px 30px 34px 30px;
      background: ${pageBgCss};
      overflow: hidden;
    }
    .corner-tr { position: absolute; top: 10px; right: 10px; z-index: 1; opacity: 0.22; }
    .corner-bl { position: absolute; bottom: 10px; left: 10px; z-index: 1; opacity: 0.22; }
    .content-layer { position: relative; z-index: 2; width: 100%; }
    .pdf-header-banner { width: 100%; border-radius: 10px; overflow: hidden; border: 2px solid #2A4E7D; border-bottom: 4px solid ${pdfPalette.accentHex}; background: #08172E; margin-bottom: 14px; box-shadow: 0 4px 14px rgba(11, 31, 59, 0.18); }
    .pdf-header-banner img { display: block; width: 100%; height: 220px; object-fit: contain; object-position: center; background: #08172E; }
    .pdf-banner-text { display: flex; flex-wrap: nowrap; justify-content: space-between; align-items: center; background: #0B1F3B; color: #FFFFFF; padding: 14px 18px; border-radius: 10px; border-bottom: 4px solid ${pdfPalette.accentHex}; margin-bottom: 14px; font-family: 'Orbitron', sans-serif; font-size: 15px; font-weight: 700; letter-spacing: 0.6px; text-transform: uppercase; }
    .pdf-banner-tag { background: ${pdfPalette.accentHex}; color: #FFFFFF; font-family: 'Exo 2', sans-serif; font-size: 11px; font-weight: 700; padding: 4px 10px; border-radius: 6px; letter-spacing: 0.8px; white-space: nowrap; }
    .top-row { display: flex; flex-wrap: nowrap; justify-content: space-between; align-items: center; gap: 16px; padding: 10px 14px; margin-bottom: 14px; background: #FFFFFF; border: 1px solid #2A4E7D; border-left: 5px solid ${pdfPalette.primaryHex}; border-radius: 8px; }
    .title-stack { line-height: 1.15; }
    .title-company { font-family: 'Orbitron', sans-serif; font-size: 15px; font-weight: 700; color: #0B1F3B; letter-spacing: 0.5px; }
    .title-doc { font-family: 'Exo 2', sans-serif; font-size: 16px; font-weight: 700; color: ${pdfPalette.primaryHex}; letter-spacing: 0.8px; margin-top: 2px; text-transform: uppercase; }
    .meta-col { display: flex; flex-wrap: nowrap; align-items: center; gap: 18px; text-align: right; flex-shrink: 0; }
    .meta-item { line-height: 1.25; white-space: nowrap; }
    .meta-label { font-family: 'Exo 2', sans-serif; font-size: 9.5px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.6px; color: #2A4E7D; }
    .meta-val { font-size: 12px; font-weight: 700; color: #0B1F3B; margin-top: 1px; font-variant-numeric: tabular-nums; }
    .section-pill { background: #0B1F3B; color: #FFFFFF; font-family: 'Exo 2', sans-serif; font-size: 12.5px; font-weight: 700; text-transform: uppercase; padding: 7px 14px; border-radius: 6px; border-left: 5px solid ${pdfPalette.accentHex}; margin-bottom: 12px; letter-spacing: 0.5px; }
    .cust-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 16px; }
    .kv-table { width: 100%; border-collapse: collapse; font-size: 12px; background: #FFFFFF; table-layout: fixed; }
    .kv-table td { border: 1px solid #2A4E7D; padding: 5px 8px; vertical-align: middle; word-wrap: break-word; }
    .kv-label { width: 84px; background: #E6E6E6; font-family: 'Exo 2', sans-serif; font-weight: 700; color: #0B1F3B; font-size: 11px; }
    .kv-val { color: #0B1F3B; background: #FFFFFF; font-weight: 600; }
    .main-card { background: #FFFFFF; border: 1.5px solid #2A4E7D; border-radius: 10px; padding: 18px 20px; }
    .grid-table { width: 100%; border-collapse: collapse; font-size: 12px; }
    .grid-table th { background: #0B1F3B; color: #FFFFFF; font-family: 'Exo 2', sans-serif; font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.4px; text-align: left; border: 1px solid #2A4E7D; padding: 6px 9px; }
    .grid-table td { border: 1px solid #2A4E7D; padding: 6px 9px; vertical-align: top; color: #0B1F3B; font-variant-numeric: tabular-nums; }
    .grid-table tr { break-inside: avoid; }
    .box-section { break-inside: avoid; }
    .proj-title { font-family: 'Exo 2', sans-serif; font-weight: 700; color: #0B1F3B; margin-bottom: 4px; font-size: 12.5px; }
    .proj-sub { color: #2A4E7D; font-size: 11.5px; }
    .proj-rooms { display: flex; flex-direction: column; gap: 3px; }
    .proj-room-line { font-size: 11.5px; color: #0B1F3B; line-height: 1.35; }
    .item-heading { font-size: 12px; color: #0B1F3B; line-height: 1.3; }
    .item-pb { color: #0052B8; font-size: 11px; font-weight: 600; }
    .item-sid { color: #2A4E7D; font-family: 'Exo 2', sans-serif; font-size: 9.5px; font-weight: 700; letter-spacing: 0.4px; }
    .item-service-desc { color: #1A3354; font-size: 11px; line-height: 1.42; margin-top: 3px; padding-left: 7px; border-left: 2.5px solid #0078FF; }
    .item-warning { color: #0B1F3B; background: #E6E6E6; border-left: 3px solid #0078FF; padding: 3px 7px; margin-top: 4px; font-size: 10px; font-weight: 700; }
    .item-note { color: #2A4E7D; font-size: 11px; margin-top: 3px; }
    .muted-cell { color: #2A4E7D; padding: 12px; }
    .center { text-align: center; }
    .right { text-align: right; }
    .bottom-split { display: flex; flex-wrap: nowrap; justify-content: space-between; align-items: flex-start; gap: 18px; margin-top: 14px; break-inside: avoid; }
    .notes-col { flex: 1.15; font-size: 11.5px; color: #0B1F3B; line-height: 1.45; }
    .notes-col strong { font-family: 'Exo 2', sans-serif; font-size: 12px; color: #0B1F3B; }
    .notes-col p { margin: 5px 0; }
    .totals-col { flex: 0.85; width: 250px; min-width: 250px; flex-shrink: 0; }
    .totals-table { width: 100%; border-collapse: collapse; font-size: 12px; }
    .totals-table td { border: 1px solid #2A4E7D; padding: 6px 9px; font-variant-numeric: tabular-nums; }
    .totals-label { background: #E6E6E6; font-family: 'Exo 2', sans-serif; font-weight: 700; color: #0B1F3B; width: 52%; font-size: 11px; }
    .totals-val { text-align: right; color: #0B1F3B; font-weight: 700; background: #FFFFFF; }
    .totals-grand td { font-weight: 800; font-size: 13px; border-top: 2.5px solid ${pdfPalette.accentHex}; }
    .totals-grand .totals-label { background: #0B1F3B; color: #FFFFFF; }
    .contact-sign-row { display: flex; flex-wrap: nowrap; justify-content: space-between; align-items: flex-end; gap: 18px; margin-top: 22px; padding-top: 10px; border-top: 1px solid #E6E6E6; break-inside: avoid; }
    .contact-col { flex: 1; }
    .contact-heading { font-family: 'Exo 2', sans-serif; font-size: 12.5px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.4px; color: ${pdfPalette.primaryHex}; margin-bottom: 8px; }
    .contact-item { display: flex; align-items: center; gap: 8px; font-size: 11.5px; color: #0B1F3B; margin-bottom: 5px; }
    .signatures { display: flex; flex-wrap: nowrap; gap: 26px; flex: 1; justify-content: flex-end; }
    .sig-col { width: 145px; text-align: center; flex-shrink: 0; }
    .sig-role { font-family: 'Exo 2', sans-serif; font-size: 11.5px; font-weight: 700; text-transform: uppercase; color: ${pdfPalette.primaryHex}; margin-bottom: 24px; }
    .sig-line { border-bottom: 1.5px solid #2A4E7D; margin-bottom: 5px; }
    .sig-name { font-size: 11.5px; font-weight: 700; color: #0B1F3B; }
    .sig-org { font-size: 10.5px; color: #2A4E7D; }
    @media print {
      html, body, .page-shell { width: 8.5in !important; min-width: 8.5in !important; max-width: 8.5in !important; }
    }
  </style>
</head>
<body>
  <div class="page-shell">
    <div class="corner-tr">${topRightPattern}</div>
    <div class="corner-bl">${bottomLeftPattern}</div>
    <div class="content-layer">
      ${headerBannerHtml}
      <div class="top-row">
        <div class="title-stack">
          <div class="title-company">${esc(companyHeading)}</div>
          <div class="title-doc">${esc(docWord)}</div>
        </div>
        <div class="meta-col">
          <div class="meta-item">
            <div class="meta-label">Date</div>
            <div class="meta-val">${esc(draft.date.trim() || '—')}</div>
          </div>
          <div class="meta-item">
            <div class="meta-label">Number</div>
            <div class="meta-val">${esc(docNumber)}</div>
          </div>
          ${isProposal && draft.validUntil.trim() ? `<div class='meta-item'><div class='meta-label'>Valid Until</div><div class='meta-val'>${esc(draft.validUntil)}</div></div>` : ''}
        </div>
      </div>
      ${customerSectionHtml}
      <div class="main-card">
        ${projectSectionHtml}
        <table class="grid-table">
          <thead>
            <tr>
              <th>Item/Service Description</th>
              <th style="width:92px;text-align:center;">Quantity</th>
              <th style="width:94px;text-align:right;">Unit Price</th>
              <th style="width:102px;text-align:right;">Total Price</th>
            </tr>
          </thead>
          <tbody>
            ${serviceRowsHtml}
          </tbody>
        </table>
        ${materialsSectionHtml}
        <div class="bottom-split">
          <div class="notes-col">${notesHtml}</div>
          <div class="totals-col">
            <table class="totals-table">
              <tr><td class="totals-label">Subtotal</td><td class="totals-val">${EstimatorEngine.formatMoney(subtotal, currency)}</td></tr>
              ${discount > 0 ? `<tr><td class='totals-label'>Discount</td><td class='totals-val'>-${EstimatorEngine.formatMoney(discount, currency)}</td></tr>` : ''}
              <tr><td class="totals-label">Tax (${EstimatorEngine.formatQty(taxPct)}%)</td><td class="totals-val">${EstimatorEngine.formatMoney(taxAmount, currency)}</td></tr>
              <tr class="totals-grand"><td class="totals-label">Total ${isProposal ? 'Proposal' : 'Estimate'}</td><td class="totals-val">${EstimatorEngine.formatMoney(takeoff.grandTotal, currency)}</td></tr>
            </table>
          </div>
        </div>
        ${settings.pdfShowContactSection || showSignatures ? `<div class='contact-sign-row'>${contactColHtml}${signatureHtml}</div>` : ''}
      </div>
    </div>
  </div>
</body>
</html>`;

  return {
    html,
    lineItemCount: rowCount,
    descriptionsIncludedCount,
    warnings,
    resolvedLines,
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
