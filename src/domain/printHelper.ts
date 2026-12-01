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
import { DEFAULT_BRAND_PDF_HEADER } from './brandDefaults';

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
    const primaryHex = ColorHexCodec.normalizeHex(customScheme.primaryHex, '#2F5D8A');
    const deepHex = ColorHexCodec.darkenHex(primaryHex, 0.25);
    const steelHex = ColorHexCodec.normalizeHex(customScheme.secondaryHex, '#5E8FB9');
    const skyHex = ColorHexCodec.lightenHex(steelHex, 0.72);
    const softGrayHex = customScheme.isDark
      ? '#E6E7EA'
      : ColorHexCodec.normalizeHex(customScheme.backgroundHex, '#E6E7EA');
    const accentHex = ColorHexCodec.normalizeHex(customScheme.accentHex, '#F5832B');
    return { primaryHex, deepHex, steelHex, skyHex, softGrayHex, accentHex };
  }

  const accentHexFromApp =
    (APP_ACCENT_COLOR_META[settings.accentColor] ??
      APP_ACCENT_COLOR_META[AppAccentColor.COPPER_ORANGE]).primaryHex;

  if (base === PdfColorTheme.MATCH_ACTIVE_THEME) {
    const starter = createStarterSchemeFromSettings(settings, 'pdf_preview', 'PDF');
    const primaryHex = ColorHexCodec.normalizeHex(starter.primaryHex, '#2F5D8A');
    const deepHex = ColorHexCodec.darkenHex(primaryHex, 0.25);
    const steelHex = ColorHexCodec.normalizeHex(starter.secondaryHex, '#5E8FB9');
    return {
      primaryHex,
      deepHex,
      steelHex,
      skyHex: ColorHexCodec.lightenHex(steelHex, 0.72),
      softGrayHex: '#E6E7EA',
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

export function buildEstimateHtml(
  draft: EstimateDraft,
  takeoff: TakeoffResult,
  priceBook: PriceBookItem[],
  settings: AppSettings = DEFAULT_APP_SETTINGS,
  customer: Customer | null = null
): string {
  const pdfPalette = resolvePdfPalette(settings);
  const currency = settings.currencySymbol || '$';
  const isProposal = draft.docType === DocumentType.PROPOSAL;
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
  for (const room of draft.rooms) {
    for (const svc of room.services) {
      rowCount++;
      const sel = room.serviceSelections[svc];
      const items = EstimatorEngine.pbItemsForService(svc, priceBook);
      const chosen =
        items.find((it) => it.item === sel?.selectedPbItemName) ?? items[0] ?? null;
      const unit = sel ? getEffectiveUnit(sel, chosen?.unit ?? 'EA') : chosen?.unit ?? 'EA';
      const qty = sel?.quantity ?? 0;
      const rate = sel?.rate ?? 0;
      const total = qty * rate;
      const subcatLine = sel?.selectedSubcategories?.length
        ? sel.selectedSubcategories.join(', ')
        : '';
      const scopeNotes = sel?.scopeNotes ?? '';
      const roomLabel = room.name.trim() || `${estimateSideLabel(room.side)} Area`;
      let itemDetail = `<strong>${esc(roomLabel)} — ${esc(svc)}</strong>`;
      if (chosen) itemDetail += ` <span class='item-pb'>(${esc(chosen.item)})</span>`;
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

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8" />
  <title>${esc(companyHeading)} - ${esc(docWord)} - ${esc(docNumber)}</title>
  <style>
    @page { size: letter portrait; margin: 0; }
    * { -webkit-print-color-adjust: exact; print-color-adjust: exact; box-sizing: border-box; }
    html, body {
      width: 816px;
      min-width: 816px;
      max-width: 816px;
      margin: 0;
      padding: 0;
      font-family: 'Helvetica Neue', Arial, sans-serif;
      color: #1D2B3A;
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
    .corner-tr { position: absolute; top: 10px; right: 10px; z-index: 1; opacity: 0.25; }
    .corner-bl { position: absolute; bottom: 10px; left: 10px; z-index: 1; opacity: 0.25; }
    .content-layer { position: relative; z-index: 2; width: 100%; }
    .pdf-header-banner { width: 100%; border-radius: 12px; overflow: hidden; border: 2px solid #244675; border-bottom: 4px solid ${pdfPalette.accentHex}; background: #071329; margin-bottom: 14px; box-shadow: 0 4px 14px rgba(7, 19, 41, 0.16); }
    .pdf-header-banner img { display: block; width: 100%; height: 220px; object-fit: contain; object-position: center; background: #071329; }
    .pdf-banner-text { display: flex; flex-wrap: nowrap; justify-content: space-between; align-items: center; background: #0B1F45; color: #FFFFFF; padding: 14px 18px; border-radius: 12px; border-bottom: 4px solid ${pdfPalette.accentHex}; margin-bottom: 14px; font-size: 16px; font-weight: 900; letter-spacing: 0.6px; text-transform: uppercase; }
    .pdf-banner-tag { background: ${pdfPalette.accentHex}; color: #FFFFFF; font-size: 11px; padding: 4px 10px; border-radius: 6px; letter-spacing: 0.8px; white-space: nowrap; }
    .top-row { display: flex; flex-wrap: nowrap; justify-content: space-between; align-items: center; gap: 16px; padding: 10px 14px; margin-bottom: 14px; background: #FFFFFF; border: 1px solid ${pdfPalette.steelHex}; border-left: 5px solid ${pdfPalette.primaryHex}; border-radius: 10px; }
    .title-stack { line-height: 1.1; }
    .title-company { font-size: 16px; font-weight: 900; color: #0B1F45; letter-spacing: 0.4px; }
    .title-doc { font-size: 18px; font-weight: 800; color: ${pdfPalette.primaryHex}; letter-spacing: 0.8px; margin-top: 2px; }
    .meta-col { display: flex; flex-wrap: nowrap; align-items: center; gap: 18px; text-align: right; flex-shrink: 0; }
    .meta-item { line-height: 1.25; white-space: nowrap; }
    .meta-label { font-size: 9.5px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.6px; color: #64748B; }
    .meta-val { font-size: 11.5px; font-weight: 700; color: #0B1F45; margin-top: 1px; }
    .section-pill { background: ${pdfPalette.primaryHex}; color: #FFFFFF; font-size: 13px; font-weight: 700; padding: 7px 16px; border-radius: 99px; border-left: 5px solid ${pdfPalette.accentHex}; margin-bottom: 12px; letter-spacing: 0.2px; }
    .cust-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 16px; }
    .kv-table { width: 100%; border-collapse: collapse; font-size: 11.5px; background: #FFFFFF; table-layout: fixed; }
    .kv-table td { border: 1px solid ${pdfPalette.steelHex}; padding: 5px 8px; vertical-align: middle; word-wrap: break-word; }
    .kv-label { width: 84px; background: ${pdfPalette.skyHex}; font-weight: 700; color: #1D2B3A; }
    .kv-val { color: #4A4A4A; background: #FFFFFF; }
    .main-card { background: #FFFFFF; border: 1.5px solid ${pdfPalette.steelHex}; border-radius: 14px; padding: 18px 20px; }
    .grid-table { width: 100%; border-collapse: collapse; font-size: 11.5px; }
    .grid-table th { background: ${pdfPalette.skyHex}; color: #1D2B3A; font-weight: 700; text-align: left; border: 1px solid ${pdfPalette.steelHex}; padding: 6px 9px; }
    .grid-table td { border: 1px solid ${pdfPalette.steelHex}; padding: 6px 9px; vertical-align: top; color: #4A4A4A; }
    .grid-table tr { break-inside: avoid; }
    .box-section { break-inside: avoid; }
    .proj-title { font-weight: 700; color: #1D2B3A; margin-bottom: 4px; font-size: 12px; }
    .proj-sub { color: #4A4A4A; font-size: 11px; }
    .proj-rooms { display: flex; flex-direction: column; gap: 3px; }
    .proj-room-line { font-size: 11px; color: #4A4A4A; line-height: 1.35; }
    .item-pb { color: ${pdfPalette.steelHex}; font-size: 10.5px; }
    .item-note { color: #4A4A4A; font-size: 10.5px; margin-top: 2px; }
    .muted-cell { color: #4A4A4A; padding: 12px; }
    .center { text-align: center; }
    .right { text-align: right; }
    .bottom-split { display: flex; flex-wrap: nowrap; justify-content: space-between; align-items: flex-start; gap: 18px; margin-top: 14px; break-inside: avoid; }
    .notes-col { flex: 1.15; font-size: 11px; color: #4A4A4A; line-height: 1.45; }
    .notes-col strong { font-size: 12px; color: #1D2B3A; }
    .notes-col p { margin: 5px 0; }
    .totals-col { flex: 0.85; width: 250px; min-width: 250px; flex-shrink: 0; }
    .totals-table { width: 100%; border-collapse: collapse; font-size: 11.5px; }
    .totals-table td { border: 1px solid ${pdfPalette.steelHex}; padding: 6px 9px; }
    .totals-label { background: ${pdfPalette.skyHex}; font-weight: 700; color: #1D2B3A; width: 52%; }
    .totals-val { text-align: right; color: #1D2B3A; font-weight: 600; background: #FFFFFF; }
    .totals-grand td { font-weight: 800; font-size: 12.5px; border-top: 2px solid ${pdfPalette.accentHex}; }
    .contact-sign-row { display: flex; flex-wrap: nowrap; justify-content: space-between; align-items: flex-end; gap: 18px; margin-top: 22px; padding-top: 10px; border-top: 1px solid ${pdfPalette.skyHex}; break-inside: avoid; }
    .contact-col { flex: 1; }
    .contact-heading { font-size: 13px; font-weight: 800; color: ${pdfPalette.primaryHex}; margin-bottom: 8px; }
    .contact-item { display: flex; align-items: center; gap: 8px; font-size: 11px; color: #4A4A4A; margin-bottom: 5px; }
    .signatures { display: flex; flex-wrap: nowrap; gap: 26px; flex: 1; justify-content: flex-end; }
    .sig-col { width: 145px; text-align: center; flex-shrink: 0; }
    .sig-role { font-size: 12px; font-weight: 800; color: ${pdfPalette.primaryHex}; margin-bottom: 24px; }
    .sig-line { border-bottom: 1.5px solid ${pdfPalette.steelHex}; margin-bottom: 5px; }
    .sig-name { font-size: 11px; font-weight: 700; color: #1D2B3A; }
    .sig-org { font-size: 10px; color: #4A4A4A; }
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
  <style>
    @page { size: letter portrait; margin: 0; }
    * { -webkit-print-color-adjust: exact; print-color-adjust: exact; box-sizing: border-box; }
    html, body {
      width: 816px;
      min-width: 816px;
      max-width: 816px;
      margin: 0;
      padding: 0;
      font-family: 'Helvetica Neue', Arial, sans-serif;
      color: #1D2B3A;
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
    .pdf-header-banner { width: 100%; border-radius: 12px; overflow: hidden; border: 2px solid #244675; border-bottom: 4px solid #FF8A24; background: #071329; margin-bottom: 14px; }
    .pdf-header-banner img { display: block; width: 100%; height: 220px; object-fit: contain; object-position: center; background: #071329; }
    .header { display: flex; flex-wrap: nowrap; justify-content: space-between; align-items: center; gap: 16px; border-bottom: 2px solid #075BFF; padding-bottom: 12px; margin-bottom: 16px; }
    .company-name { font-size: 18px; font-weight: 900; letter-spacing: 0.4px; color: #0B1F45; }
    .company-sub { font-size: 11px; color: #4A5568; margin-top: 2px; }
    .doc-meta { text-align: right; font-size: 11px; color: #4A5568; flex-shrink: 0; }
    .doc-badge { display: inline-block; background: #075BFF; color: #FFFFFF; font-size: 10.5px; font-weight: 800; letter-spacing: 0.8px; text-transform: uppercase; padding: 5px 10px; border-radius: 6px; margin-bottom: 6px; }
    .range-banner { background: #F1F6FA; border: 1.5px solid #244675; border-left: 6px solid #FF8A24; border-radius: 12px; padding: 16px 20px; margin-bottom: 18px; display: flex; flex-wrap: nowrap; justify-content: space-between; align-items: center; gap: 16px; }
    .range-label { font-size: 11px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.8px; color: #075BFF; }
    .range-value { font-size: 26px; font-weight: 900; color: #0B1F45; margin-top: 4px; font-variant-numeric: tabular-nums; white-space: nowrap; }
    .range-note { font-size: 10.5px; color: #4A5568; width: 280px; flex-shrink: 0; line-height: 1.4; }
    .section { margin-bottom: 16px; break-inside: avoid; }
    .section-title { font-size: 11.5px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.7px; color: #075BFF; margin-bottom: 8px; border-bottom: 1px solid #D9E6F2; padding-bottom: 4px; }
    .info-grid { width: 100%; border-collapse: collapse; font-size: 12px; }
    .info-grid td { border: 1px solid #CBD5E1; padding: 7px 10px; vertical-align: top; }
    .info-grid td.key { width: 175px; background: #F8FAFC; font-weight: 700; color: #0B1F45; }
    .calc-table { width: 100%; border-collapse: collapse; font-size: 12px; }
    .calc-table th { background: #EAF2FF; color: #0B1F45; font-weight: 700; text-align: left; border: 1px solid #8CCBFF; padding: 7px 10px; }
    .calc-table td { border: 1px solid #CBD5E1; padding: 7px 10px; color: #334155; }
    .right { text-align: right; font-variant-numeric: tabular-nums; }
    .muted { color: #64748B; text-align: center; }
    .notes-box { border: 1px solid #CBD5E1; border-radius: 8px; padding: 10px 12px; font-size: 11.5px; color: #334155; line-height: 1.5; background: #FAFBFD; }
    .disclaimer { margin-top: 20px; border: 1px solid #F5C28B; background: #FFF8F0; border-radius: 10px; padding: 12px 14px; font-size: 10.5px; color: #5C3A14; line-height: 1.5; break-inside: avoid; }
    .disclaimer strong { display: block; font-size: 11px; text-transform: uppercase; letter-spacing: 0.5px; margin-bottom: 4px; color: #9A4A07; }
    .footer { margin-top: 20px; padding-top: 12px; border-top: 1px solid #E2E8F0; display: flex; flex-wrap: nowrap; justify-content: space-between; font-size: 10.5px; color: #64748B; gap: 12px; }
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
          <td>${esc(payload.subcategoryLabel)}</td>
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
