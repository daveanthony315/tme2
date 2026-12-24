import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, Download, Eye, Printer } from 'lucide-react';
import { useEstimator } from '../context/EstimatorContext';
import { ThdrCard, ThdrSecondaryButton } from './CommonComponents';
import { EstimatorEngine } from '../domain/estimatorEngine';
import {
  PROPOSAL_LOGO_HERO_PATH,
  buildBlueStippleDots,
  buildProposalDocumentModel,
  buildToolWatermarkDataUri,
} from '../domain/printHelper';
import {
  ColorHexCodec,
  DocumentType,
  EstimateDraft,
  PdfLogoMode,
} from '../types/models';

export const LiveEstimatePdfPreviewCard: React.FC<{
  effectiveDocType: DocumentType;
  defaultExpanded?: boolean;
}> = ({ effectiveDocType, defaultExpanded = true }) => {
  const {
    draft,
    takeoff,
    priceBook,
    settings,
    customers,
    palette,
    isGeneratingPdf,
    setDraftField,
    openPdfPreview,
    printDocument,
    generateAndStoreEstimatePdf,
  } = useEstimator();

  const [expanded, setExpanded] = useState(defaultExpanded);

  const previewDraft: EstimateDraft = useMemo(
    () =>
      draft.docType === effectiveDocType
        ? draft
        : { ...draft, docType: effectiveDocType },
    [draft, effectiveDocType]
  );

  const customer = useMemo(() => {
    if (previewDraft.customerId != null) {
      const byId = customers.find((c) => c.id === previewDraft.customerId);
      if (byId) return byId;
    }
    const name = previewDraft.customer.trim().toLowerCase();
    if (!name) return null;
    return customers.find((c) => c.name.trim().toLowerCase() === name) ?? null;
  }, [customers, previewDraft.customerId, previewDraft.customer]);

  const model = useMemo(
    () =>
      buildProposalDocumentModel(previewDraft, takeoff, priceBook, settings, customer, {
        showOwnerWarnings: false,
      }),
    [previewDraft, takeoff, priceBook, settings, customer]
  );

  const watermarkUri = useMemo(() => buildToolWatermarkDataUri(), []);
  const stippleDots = useMemo(() => buildBlueStippleDots(354, 202, 16, 4.5), []);

  const showHeaderBanner =
    settings.pdfShowBrandBadge && settings.pdfLogoMode !== PdfLogoMode.HIDDEN;
  const pdfHeroSrc =
    settings.pdfLogoMode === PdfLogoMode.CUSTOM_PDF_IMAGE && settings.customPdfLogoPath
      ? settings.customPdfLogoPath
      : PROPOSAL_LOGO_HERO_PATH;

  const summaryHeaderTitle =
    settings.pdfProjectSectionTitle.trim() &&
    settings.pdfProjectSectionTitle.trim() !== 'Project Description'
      ? settings.pdfProjectSectionTitle.trim()
      : 'Project Summary';

  const padRowsCount = Math.max(0, 5 - Math.max(1, model.resolvedLines.length));

  const handleDownloadPdf = async () => {
    const res = await generateAndStoreEstimatePdf(previewDraft, customer);
    if (res?.pdfUrl) {
      const a = document.createElement('a');
      a.href = res.pdfUrl;
      a.download = res.filename || 'THDR-Estimate.pdf';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    }
  };

  const sheetBgStyle: React.CSSProperties = {
    backgroundColor: '#FFFFFF',
    backgroundImage: `url("${watermarkUri}")`,
    backgroundRepeat: 'repeat',
    backgroundSize: '215px 215px',
  };

  return (
    <ThdrCard>
      {/* Toolbar Header */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          className="flex min-w-0 flex-1 items-center gap-2.5 text-left cursor-pointer"
        >
          <span
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
            style={{
              backgroundColor: ColorHexCodec.hexWithAlpha(palette.primary, 0.16),
              color: palette.brandHighlight,
            }}
          >
            {expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <h2 className="text-base font-extrabold">
                Live {model.isProposal ? 'Proposal' : 'Estimate'} PDF Preview
              </h2>
              <span
                className="text-xs font-mono-num font-bold"
                style={{ color: palette.accent }}
              >
                {model.docNumber}
              </span>
            </div>
            <p className="text-xs truncate" style={{ color: palette.textMuted }}>
              2-page client document mirroring the print and downloaded PDF layout
            </p>
          </div>
        </button>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <ThdrSecondaryButton
            onClick={() => setDraftField({ includeMaterials: !model.includeMaterials })}
            className="!min-h-[36px] !px-3 !py-1.5 !text-xs"
          >
            <span>
              {model.includeMaterials ? 'Materials: Included' : 'Materials: Excluded'}
            </span>
          </ThdrSecondaryButton>
          <ThdrSecondaryButton
            onClick={() => openPdfPreview(previewDraft, customer)}
            className="!min-h-[36px] !px-3 !py-1.5 !text-xs"
          >
            <Eye className="h-3.5 w-3.5" />
            <span>Full View</span>
          </ThdrSecondaryButton>
          <ThdrSecondaryButton
            onClick={() => printDocument(previewDraft, customer)}
            className="!min-h-[36px] !px-3 !py-1.5 !text-xs"
          >
            <Printer className="h-3.5 w-3.5" />
            <span>Print</span>
          </ThdrSecondaryButton>
          <ThdrSecondaryButton
            disabled={isGeneratingPdf}
            onClick={() => void handleDownloadPdf()}
            className="!min-h-[36px] !px-3 !py-1.5 !text-xs"
          >
            <Download className="h-3.5 w-3.5" />
            <span>{isGeneratingPdf ? 'Saving PDF...' : 'Download PDF'}</span>
          </ThdrSecondaryButton>
        </div>
      </div>

      {/* Live 2-Page Paper-White PDF Preview */}
      {expanded && (
        <div className="mt-4 space-y-4">
          {/* PAGE 1 SHEET */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between px-1 text-[11px] font-bold uppercase tracking-wider text-slate-400">
              <span>Page 1 · Summary &amp; Cost Breakdown</span>
              <span className="font-mono-num">{model.docNumber}</span>
            </div>

            <div
              className="rounded-xl border border-slate-300 shadow-lg text-[#111827] p-4 sm:p-6 space-y-4 overflow-hidden"
              style={sheetBgStyle}
            >
              {/* Top Header Grid: Logo Hero PNG (Left) + Title & Equal-Size Stippled Client Box (Right) */}
              <div className="space-y-1.5">
                <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                  <div className="hidden md:block md:col-span-6" />
                  <div className="md:col-span-6 flex justify-center">
                    <div
                      className="text-2xl sm:text-3xl font-bold italic text-[#1E3A5F] border-b-2 border-[#1E3A5F] px-3 pb-0.5"
                      style={{ fontFamily: 'Georgia, Cambria, serif' }}
                    >
                      {model.docTitleDisplay}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-stretch">
                  <div className="md:col-span-6 flex items-center justify-center">
                    {showHeaderBanner && settings.pdfLogoMode !== PdfLogoMode.TEXT_BADGE ? (
                      <div className="w-full aspect-[7/4] flex items-center justify-center">
                        <img
                          src={pdfHeroSrc}
                          alt={model.companyHeading}
                          referrerPolicy="no-referrer"
                          className="block w-full h-full object-contain"
                        />
                      </div>
                    ) : (
                      <div className="w-full aspect-[7/4] flex flex-col items-center justify-center rounded-xl border-2 border-[#0052CC] bg-white/90 px-4 py-6 text-center">
                        <div className="text-sm sm:text-base font-extrabold text-[#0052CC] tracking-wide">
                          {model.companyHeading}
                        </div>
                        <div className="text-[11px] font-semibold text-[#1E3A5F] mt-1">
                          {settings.companyTagline || 'The Right Prescription for Your Home.'}
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="md:col-span-6 flex flex-col">
                    {/* Stippled Blue Border Client Box matched 1:1 to Hero size */}
                    <div className="relative w-full flex-1 flex flex-col p-1.5">
                      <svg
                        viewBox="0 0 354 202"
                        preserveAspectRatio="none"
                        className="pointer-events-none absolute inset-0 h-full w-full z-10"
                        aria-hidden="true"
                      >
                        {stippleDots.map((d, i) => (
                          <circle
                            key={i}
                            cx={d.cx}
                            cy={d.cy}
                            r={d.r}
                            fill={d.color}
                          />
                        ))}
                      </svg>

                      <div className="relative z-0 flex-1 flex flex-col overflow-hidden rounded-xl border border-[#262626] bg-white/60">
                        <table className="w-full h-full flex-1 border-collapse text-[11px] table-fixed">
                          <tbody>
                            {model.clientRows.map((row, idx) => (
                              <tr
                                key={row.label}
                                className={
                                  idx < model.clientRows.length - 1
                                    ? 'border-b border-[#374151]'
                                    : ''
                                }
                              >
                                <td className="w-[34%] bg-[#C4C4C4] border-r border-[#374151] px-2 py-2 text-center font-semibold text-[#111827] align-middle">
                                  {row.label}
                                </td>
                                <td className="w-[66%] px-2 py-2 font-medium text-[#111827] break-words align-middle">
                                  {row.value || '\u00A0'}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="w-full text-right text-[10px] font-semibold text-[#374151] pr-1">
                  Ref: {model.docNumber}
                  {previewDraft.date.trim() ? ` · Date: ${previewDraft.date.trim()}` : ''}
                  {model.isProposal && previewDraft.validUntil.trim()
                    ? ` · Valid Until: ${previewDraft.validUntil.trim()}`
                    : ''}
                </div>
              </div>

              {/* Project Summary Table */}
              <div className="overflow-x-auto">
                <table className="w-full border-collapse border border-[#1F2937] bg-white/45 text-xs">
                  <thead>
                    <tr>
                      <th
                        colSpan={2}
                        className="bg-[#C4C4C4] border-b border-[#1F2937] px-3 py-1.5 text-center text-sm font-semibold text-[#111827]"
                      >
                        {summaryHeaderTitle}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {model.resolvedLines.length === 0 ? (
                      <tr>
                        <td
                          colSpan={2}
                          className="border-b border-[#374151] px-3 py-3 text-center text-[#4B5563]"
                        >
                          Select a division and service above to populate itemized pricing live.
                        </td>
                      </tr>
                    ) : (
                      model.resolvedLines.map((line, i) => (
                        <tr
                          key={`${line.roomName}-${line.serviceName}-${i}`}
                          className="border-b border-[#374151]"
                        >
                          <td className="px-2.5 py-1.5 align-top">
                            <div className="font-bold text-[#111827]">
                              {line.roomName} — {line.serviceName}
                              {line.itemName && line.itemName !== line.serviceName && (
                                <span className="font-semibold text-[#1E3A5F]">
                                  {' '}
                                  ({line.itemName})
                                </span>
                              )}
                              {line.serviceId && (
                                <span className="text-[10px] font-bold text-[#4B5563]">
                                  {' '}
                                  [{line.serviceId}]
                                </span>
                              )}
                            </div>
                            {line.description.trim() && (
                              <div className="mt-0.5 text-[11px] leading-snug text-[#1F2937]">
                                {line.description.trim()}
                              </div>
                            )}
                            {line.subcategories && line.subcategories.length > 0 && (
                              <div className="mt-0.5 text-[10px] text-[#374151]">
                                Scope: {line.subcategories.join(', ')}
                              </div>
                            )}
                            {line.scopeNotes?.trim() && (
                              <div className="mt-0.5 text-[10px] text-[#374151]">
                                {line.scopeNotes.trim()}
                              </div>
                            )}
                          </td>
                          <td className="px-2.5 py-1.5 text-right align-top whitespace-nowrap">
                            <div className="text-[10px] text-[#4B5563] tabular-nums">
                              {EstimatorEngine.formatQty(line.quantity)} {line.unit} ×{' '}
                              {EstimatorEngine.formatMoney(line.rate, model.currency)}
                            </div>
                            <div className="font-bold text-[#111827] tabular-nums">
                              {EstimatorEngine.formatMoney(line.lineTotal, model.currency)}
                            </div>
                          </td>
                        </tr>
                      ))
                    )}

                    {Array.from({ length: padRowsCount }).map((_, idx) => (
                      <tr key={`pad-${idx}`} className="border-b border-[#374151]">
                        <td className="h-6 px-2">&nbsp;</td>
                        <td className="h-6 px-2">&nbsp;</td>
                      </tr>
                    ))}

                    <tr className="border-b border-[#374151]">
                      <td className="px-2.5 py-1.5 font-medium text-[#111827]">
                        Final Cleanup &amp; Punch List
                      </td>
                      <td className="px-2.5 py-1.5 text-right font-semibold text-[#111827]">
                        Included
                      </td>
                    </tr>
                    {(model.discount > 0 || model.taxPct > 0) && (
                      <tr className="border-b border-[#374151]">
                        <td className="px-2.5 py-1.5 font-medium text-[#111827]">
                          Services Subtotal
                        </td>
                        <td className="px-2.5 py-1.5 text-right font-semibold tabular-nums text-[#111827]">
                          {EstimatorEngine.formatMoney(model.subtotal, model.currency)}
                        </td>
                      </tr>
                    )}
                    {model.discount > 0 && (
                      <tr className="border-b border-[#374151]">
                        <td className="px-2.5 py-1.5 font-medium text-[#111827]">Discount</td>
                        <td className="px-2.5 py-1.5 text-right font-semibold tabular-nums text-[#111827]">
                          -{EstimatorEngine.formatMoney(model.discount, model.currency)}
                        </td>
                      </tr>
                    )}
                    {model.taxPct > 0 && (
                      <tr className="border-b border-[#374151]">
                        <td className="px-2.5 py-1.5 font-medium text-[#111827]">
                          Tax ({EstimatorEngine.formatQty(model.taxPct)}%)
                        </td>
                        <td className="px-2.5 py-1.5 text-right font-semibold tabular-nums text-[#111827]">
                          {EstimatorEngine.formatMoney(model.taxAmount, model.currency)}
                        </td>
                      </tr>
                    )}
                    <tr>
                      <td className="px-2.5 py-1.5 font-bold text-[#111827]">
                        {model.isProposal ? 'Total Contract Price' : 'Total Estimate Price'}
                      </td>
                      <td className="px-2.5 py-1.5 text-right font-bold tabular-nums text-[#111827]">
                        {EstimatorEngine.formatMoney(model.grandTotal, model.currency)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* Bottom Two-Column Split: Materials (Left) + Category / Cost (Right) */}
              <div
                className={`grid grid-cols-1 gap-4 items-start ${
                  model.includeMaterials && model.matEntries.length > 0
                    ? 'md:grid-cols-12'
                    : 'md:flex md:justify-end'
                }`}
              >
                {model.includeMaterials && model.matEntries.length > 0 && (
                  <div className="md:col-span-7 overflow-x-auto">
                    <table className="w-full border-collapse border border-[#1F2937] bg-white/45 text-[11px]">
                      <thead>
                        <tr>
                          <th className="w-[48%] bg-[#C4C4C4] border border-[#1F2937] px-2 py-1 text-center font-semibold text-[#111827]">
                            Materials
                          </th>
                          <th className="w-[27%] bg-[#C4C4C4] border border-[#1F2937] px-2 py-1 text-center font-semibold text-[#111827]">
                            Quantity
                          </th>
                          <th className="w-[25%] bg-[#C4C4C4] border border-[#1F2937] px-2 py-1 text-center font-semibold text-[#111827]">
                            Estimated Cost
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {model.matEntries.map(([name, qty]) => (
                          <tr key={name}>
                            <td className="bg-[#C4C4C4] border border-[#1F2937] px-2 py-1 font-medium text-[#111827]">
                              {name}
                            </td>
                            <td className="border border-[#1F2937] px-2 py-1 text-center tabular-nums text-[#111827]">
                              {EstimatorEngine.formatQty(qty)}
                            </td>
                            <td className="border border-[#1F2937] px-2 py-1 text-center text-[#111827]">
                              —
                            </td>
                          </tr>
                        ))}
                        <tr>
                          <td className="bg-[#C4C4C4] border border-[#1F2937] px-2 py-1 font-semibold text-[#111827]">
                            Total Est Materials Approx.
                          </td>
                          <td className="border border-[#1F2937] px-2 py-1 text-center text-[#111827]">
                            {model.matEntries.length} items
                          </td>
                          <td className="border border-[#1F2937] px-2 py-1 text-center font-medium text-[#111827]">
                            Included
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                )}

                <div
                  className={
                    model.includeMaterials && model.matEntries.length > 0
                      ? 'md:col-span-5'
                      : 'w-full md:w-[46%]'
                  }
                >
                  <table className="w-full border-collapse border border-[#1F2937] bg-white/45 text-[11px]">
                    <thead>
                      <tr>
                        <th className="w-[46%] bg-[#C4C4C4] border border-[#1F2937] px-2.5 py-1.5 text-left font-semibold text-[#111827]">
                          Category
                        </th>
                        <th className="w-[54%] bg-[#C4C4C4] border border-[#1F2937] px-2.5 py-1.5 text-left font-semibold text-[#111827]">
                          Cost
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {model.categoryCostRows.map((row) => (
                        <tr key={row.label} className={row.isTotal ? 'font-bold' : ''}>
                          <td className="bg-[#C4C4C4] border border-[#1F2937] px-2.5 py-1.5 font-medium text-[#111827]">
                            {row.label}
                          </td>
                          <td className="border border-[#1F2937] px-2.5 py-1.5 font-semibold tabular-nums text-[#111827]">
                            {row.value}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>

          {/* PAGE 2 SHEET */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between px-1 text-[11px] font-bold uppercase tracking-wider text-slate-400">
              <span>Page 2 · Terms, Acceptance &amp; Notes</span>
              <span className="font-mono-num">Contract Signature Sheet</span>
            </div>

            <div
              className="rounded-xl border border-slate-300 shadow-lg text-[#111827] p-4 sm:p-6 space-y-5 overflow-hidden"
              style={sheetBgStyle}
            >
              {/* Terms & Conditions Box */}
              <div className="border border-[#1F2937] bg-white/55">
                <div className="bg-[#C4C4C4] border-b border-[#1F2937] px-3 py-1.5 text-center text-sm font-bold text-[#111827]">
                  Terms &amp; Conditions
                </div>
                <div className="p-3 space-y-1.5 text-[11px] leading-snug text-[#111827]">
                  {model.termsClauses.map((clause, idx) => (
                    <div key={idx} className={clause.isSubline ? 'pl-2.5' : ''}>
                      {clause.initialsBeforeText !== undefined ? (
                        <p>
                          {clause.initialsBeforeText}
                          <span className="font-semibold">(INITIALS)______________</span>
                          {clause.initialsAfterText ?? ''}
                        </p>
                      ) : (
                        <>
                          <p>
                            {clause.text}
                            {clause.boldSuffix && <strong>{clause.boldSuffix}</strong>}
                          </p>
                          {clause.hasInitialsLine && (
                            <div className="mt-0.5 font-semibold">
                              (INITIALS)______________
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Acceptance of Contract Box */}
              {model.showSignatures && (
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse border border-[#1F2937] bg-white/55 text-[11px]">
                    <thead>
                      <tr>
                        <th
                          colSpan={4}
                          className="bg-[#C4C4C4] border-b border-[#1F2937] px-3 py-1.5 text-center text-sm font-bold text-[#111827]"
                        >
                          Acceptance of Contract
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td
                          colSpan={4}
                          className="border-b border-[#1F2937] px-3 py-2 leading-snug text-[#111827]"
                        >
                          {model.acceptanceParagraph}
                        </td>
                      </tr>
                      <tr>
                        <td className="w-[16%] border-t border-r border-[#1F2937] px-2 py-2 font-bold">
                          {model.clientRole}
                        </td>
                        <td className="w-[31%] border-t border-r border-[#1F2937] px-2 py-2 font-bold">
                          Print:
                        </td>
                        <td className="w-[31%] border-t border-r border-[#1F2937] px-2 py-2 font-bold">
                          Sign:
                        </td>
                        <td className="w-[22%] border-t border-[#1F2937] px-2 py-2 font-bold">
                          Date:
                        </td>
                      </tr>
                      <tr>
                        <td className="w-[16%] border-t border-r border-[#1F2937] px-2 py-2 font-bold">
                          {model.contractorRole}
                        </td>
                        <td className="w-[31%] border-t border-r border-[#1F2937] px-2 py-2 font-bold">
                          Print:
                        </td>
                        <td className="w-[31%] border-t border-r border-[#1F2937] px-2 py-2 font-bold">
                          Sign:
                        </td>
                        <td className="w-[22%] border-t border-[#1F2937] px-2 py-2 font-bold">
                          Date:
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              )}

              {/* Centered Notes Box */}
              {settings.pdfShowNotesSection && model.notesParagraphs.length > 0 && (
                <div className="mx-auto w-full sm:w-[70%] border border-[#1F2937] bg-white/55">
                  <div className="bg-[#C4C4C4] border-b border-[#1F2937] px-3 py-1.5 text-center text-sm font-bold text-[#111827]">
                    Notes
                  </div>
                  <div className="p-3 space-y-1.5 text-[11px] leading-relaxed text-[#111827]">
                    {model.notesParagraphs.map((para, idx) => (
                      <p key={idx}>{para}</p>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </ThdrCard>
  );
};
