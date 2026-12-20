import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  FileText,
  Mail,
  MapPin,
  MessageSquare,
  Phone,
  Printer,
} from 'lucide-react';
import { useCloudPlatform } from '../context/CloudPlatformContext';
import { useEstimator } from '../context/EstimatorContext';
import {
  DEFAULT_BRAND_BACKGROUND,
  DEFAULT_BRAND_LOGO,
  DEFAULT_BRAND_PDF_HEADER,
  resolveSafeBrandAssetUrl,
} from '../domain/brandDefaults';
import { EstimatorEngine } from '../domain/estimatorEngine';
import { SharedProposalSnapshot } from '../types/cloudModels';
import { ColorHexCodec, HeroBackdropChoice } from '../types/models';
import { FieldAppLoadingScreen } from '../components/FieldAppLoadingScreen';
import { ThemedBackgroundLayers, resolveBackdropSrc } from '../components/CommonComponents';

export const ClientProposalView: React.FC = () => {
  const {
    activeShareId,
    fetchSharedProposal,
    submitClientProposalResponse,
    setMode,
    goBackMode,
    isPlatformOwner,
    isContractorAdmin,
    publicProfile,
  } = useCloudPlatform();
  const { palette, liveSettings } = useEstimator();

  const [loading, setLoading] = useState(true);
  const [proposal, setProposal] = useState<SharedProposalSnapshot | null>(null);
  const [responseNote, setResponseNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    if (!activeShareId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setErrorMsg(null);
    fetchSharedProposal(activeShareId)
      .then((snap) => {
        if (!active) return;
        setProposal(snap);
        setResponseNote(snap?.clientResponseNote ?? '');
      })
      .catch((err) => {
        if (!active) return;
        setErrorMsg(err instanceof Error ? err.message : 'Unable to load this proposal.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [activeShareId, fetchSharedProposal]);

  const handleRespond = async (status: 'approved' | 'revision_requested') => {
    if (!proposal) return;
    setSubmitting(true);
    setErrorMsg(null);
    try {
      await submitClientProposalResponse(proposal.shareId, status, responseNote.trim());
      setProposal({
        ...proposal,
        clientStatus: status,
        clientResponseNote: responseNote.trim(),
      });
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Could not save your response. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <FieldAppLoadingScreen
        variant="loading"
        companyName={publicProfile.companyName}
        statusLabel="Loading proposal document..."
      />
    );
  }

  const themeBackdropSrc = resolveBackdropSrc(liveSettings);
  const proposalBackdropSrc =
    !liveSettings.showBlueprintBackdrop ||
    liveSettings.heroBackdropChoice === HeroBackdropChoice.GRADIENT_ONLY
      ? null
      : liveSettings.heroBackdropChoice !== HeroBackdropChoice.DEFAULT_BLUEPRINT && themeBackdropSrc
        ? themeBackdropSrc
        : resolveSafeBrandAssetUrl(publicProfile.heroPhotoUrl, DEFAULT_BRAND_BACKGROUND);
  const proposalBackdropOpacity = Math.max(
    0,
    Math.min(0.65, (liveSettings.backdropOpacityPct / 100) * 0.85)
  );

  if (!proposal) {
    return (
      <div
        className="relative min-h-screen flex items-center justify-center p-6 transition-colors duration-200"
        style={{ backgroundColor: palette.bg, color: palette.textPrimary }}
      >
        <ThemedBackgroundLayers
          palette={palette}
          backdropSrc={proposalBackdropSrc}
          backdropOpacity={proposalBackdropOpacity}
        />
        <div className="relative z-10 max-w-md w-full thdr-surface-card rounded-[10px] p-8 space-y-4">
          <h1
            className="font-display-thdr text-xl font-bold uppercase"
            style={{ color: palette.textPrimary }}
          >
            Proposal Not Found
          </h1>
          <p className="text-sm" style={{ color: palette.textMuted }}>
            This share link may have expired or been removed by the contractor.
          </p>
          <button
            type="button"
            onClick={() => setMode('public_site')}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-[8px] thdr-btn-electric font-nav-thdr text-sm font-semibold cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" />
            Return to Website
          </button>
        </div>
      </div>
    );
  }

  const cur = proposal.currencySymbol || '$';
  const depositAmount =
    proposal.depositPercent > 0
      ? Math.round(proposal.grandTotal * (proposal.depositPercent / 100) * 100) / 100
      : 0;
  const balanceAmount = Math.max(0, proposal.grandTotal - depositAmount);

  return (
    <div
      className="relative min-h-screen print:bg-white pb-16 transition-colors duration-200"
      style={{ backgroundColor: palette.bg, color: palette.textPrimary }}
    >
      {/* Fixed Scheme-Matched Background behind scrolling proposal sheet (hidden on print) */}
      <ThemedBackgroundLayers
        palette={palette}
        backdropSrc={proposalBackdropSrc}
        backdropOpacity={proposalBackdropOpacity}
        hideOnPrint
      />

      {/* Top Action Bar */}
      <header
        className="sticky top-0 z-30 backdrop-blur-md shadow-md print:hidden"
        style={{
          background: palette.headerGradientCss,
          borderBottom: `1px solid ${ColorHexCodec.hexWithAlpha(palette.outline, 0.55)}`,
        }}
      >
        <div className="max-w-4xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => {
              if (!goBackMode()) {
                setMode(
                  isPlatformOwner ? 'platform_owner' : isContractorAdmin ? 'web_admin' : 'public_site'
                );
              }
            }}
            className="inline-flex items-center gap-1.5 font-nav-thdr text-xs font-semibold text-[#E6E6E6] hover:text-white cursor-pointer transition-colors"
          >
            <ArrowLeft className="h-4 w-4 text-[#4DA3FF]" />
            {isPlatformOwner
              ? 'Back to Owner Platform'
              : isContractorAdmin
                ? 'Back to Admin Portal'
                : 'Back to Website'}
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-[8px] thdr-btn-electric font-nav-thdr text-xs font-semibold text-white cursor-pointer"
            >
              <Printer className="h-3.5 w-3.5" />
              Print Copy
            </button>
          </div>
        </div>
      </header>

      <main className="relative z-10 max-w-4xl mx-auto px-4 sm:px-6 pt-8 space-y-6">
        {/* Main Document Sheet */}
        <div className="bg-white border border-[#2A4E7D] print:border-[#E6E6E6] rounded-[10px] overflow-hidden shadow-xl print:shadow-none">
          {/* Architectural Blueprint Document Header Banner */}
          <div className="w-full bg-[#08172E] border-b-4 border-[#0078FF] overflow-hidden">
            <img
              src={DEFAULT_BRAND_PDF_HEADER}
              alt={`${proposal.companyName} Architectural Blueprint Header`}
              referrerPolicy="no-referrer"
              className="block w-full h-36 sm:h-48 object-cover object-center bg-[#08172E]"
            />
          </div>

          {/* Header Metadata Bar */}
          <div className="bg-[#0B1F3B] text-white px-6 sm:px-8 py-6 border-b border-[#2A4E7D] flex flex-col sm:flex-row sm:items-center justify-between gap-6">
            <div className="space-y-2">
              <img
                src={
                  proposal.companyLogoUrl ||
                  publicProfile.wideLogoUrl ||
                  publicProfile.squareEmblemUrl ||
                  DEFAULT_BRAND_LOGO
                }
                alt={proposal.companyName}
                className="h-14 w-auto max-w-[240px] object-contain object-bottom bg-transparent"
              />
              <div className="flex items-center gap-2 font-nav-thdr text-xs font-semibold uppercase tracking-widest text-[#4DA3FF]">
                <FileText className="h-4 w-4 text-[#0078FF]" />
                <span>
                  {proposal.docType === 'proposal' ? 'Client Proposal' : 'Project Estimate'} #
                  {proposal.estimateNumericId}
                </span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight font-display-thdr">
                {proposal.companyName}
              </h1>
              {proposal.companyTagline && (
                <p className="text-xs text-[#E6E6E6]/85">{proposal.companyTagline}</p>
              )}
            </div>

            <div className="text-xs text-[#E6E6E6] space-y-1 sm:text-right">
              {proposal.companyPhone && (
                <div className="flex sm:justify-end items-center gap-1.5">
                  <Phone className="h-3.5 w-3.5 text-[#4DA3FF]" />
                  <span className="font-mono">{proposal.companyPhone}</span>
                </div>
              )}
              {proposal.companyEmail && (
                <div className="flex sm:justify-end items-center gap-1.5">
                  <Mail className="h-3.5 w-3.5 text-[#4DA3FF]" />
                  <span>{proposal.companyEmail}</span>
                </div>
              )}
              {proposal.companyAddress && (
                <div className="flex sm:justify-end items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 text-[#4DA3FF]" />
                  <span>{proposal.companyAddress}</span>
                </div>
              )}
            </div>
          </div>

          {/* Project Summary Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 px-6 sm:px-8 py-5 bg-[#E6E6E6]/45 border-b border-[#E6E6E6] text-xs">
            <div>
              <div className="text-[#0B1F3B]/70 font-nav-thdr font-semibold uppercase tracking-wider text-[10px]">
                Prepared For
              </div>
              <div className="text-sm font-bold text-[#0B1F3B] mt-0.5">{proposal.customerName}</div>
            </div>
            <div>
              <div className="text-[#0B1F3B]/70 font-nav-thdr font-semibold uppercase tracking-wider text-[10px]">
                Project
              </div>
              <div className="text-sm font-bold text-[#0B1F3B] mt-0.5">{proposal.projectName}</div>
            </div>
            <div>
              <div className="text-[#0B1F3B]/70 font-nav-thdr font-semibold uppercase tracking-wider text-[10px]">
                Issue Date
              </div>
              <div className="font-mono font-bold text-[#0B1F3B] mt-0.5">{proposal.date}</div>
            </div>
            <div>
              <div className="text-[#0B1F3B]/70 font-nav-thdr font-semibold uppercase tracking-wider text-[10px]">
                Valid Through
              </div>
              <div className="font-mono font-bold text-[#0B1F3B] mt-0.5">
                {proposal.validUntil || '30 Days'}
              </div>
            </div>
          </div>

          {/* Room-by-Room Scope Breakdown */}
          <div className="px-6 sm:px-8 py-6 space-y-4">
            <h2 className="font-nav-thdr text-sm font-semibold uppercase tracking-wider text-[#0B1F3B]">
              Itemized Scope of Work
            </h2>

            {proposal.roomSummaries.length === 0 ? (
              <p className="text-sm text-[#0B1F3B]/80">
                General scope summary prepared by {proposal.companyName}.
              </p>
            ) : (
              <div className="divide-y divide-[#E6E6E6] border border-[#E6E6E6] rounded-[8px] overflow-hidden">
                {proposal.roomSummaries.map((room, i) => (
                  <div key={`${room.name}_${i}`} className="p-4 sm:p-5 space-y-3 bg-white">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-[#0B1F3B]">
                            {room.name.trim() ||
                              (room.side === 'exterior' ? 'Exterior Area' : 'Interior Area')}
                          </span>
                          <span className="text-xs font-semibold text-[#0B1F3B]/65 capitalize">
                            ({room.side})
                          </span>
                        </div>
                        {room.dimensions && (
                          <div className="font-mono text-xs text-[#0B1F3B]/70">
                            {room.dimensions}
                          </div>
                        )}
                      </div>
                      <div className="font-mono text-base font-bold text-[#0B1F3B] tabular-nums shrink-0">
                        {EstimatorEngine.formatMoney(room.roomTotal, cur)}
                      </div>
                    </div>

                    {room.serviceDetails && room.serviceDetails.length > 0 ? (
                      <div className="space-y-2.5 pt-1">
                        {room.serviceDetails.map((detail, sIdx) => (
                          <div
                            key={`${detail.serviceId || detail.serviceName}_${sIdx}`}
                            className="rounded-[6px] border border-[#E6E6E6] border-l-[3px] border-l-[#0078FF] bg-[#F8FAFC] p-3 space-y-1.5"
                          >
                            <div className="flex flex-wrap items-baseline justify-between gap-2">
                              <div className="text-xs font-bold text-[#0B1F3B]">
                                {detail.serviceName}
                                {detail.itemName && detail.itemName !== detail.serviceName
                                  ? ` — ${detail.itemName}`
                                  : ''}
                                {detail.serviceId && (
                                  <span className="ml-1.5 font-mono text-[10px] font-bold text-[#2A4E7D]">
                                    [{detail.serviceId}]
                                  </span>
                                )}
                              </div>
                              <div className="font-mono text-xs font-bold text-[#0B1F3B] tabular-nums">
                                {EstimatorEngine.formatMoney(detail.lineTotal, cur)}
                              </div>
                            </div>
                            {detail.pdfDescriptionEnabled && detail.description.trim().length > 0 && (
                              <p className="text-xs text-[#0B1F3B]/85 leading-relaxed">
                                {detail.description}
                              </p>
                            )}
                            <div className="flex flex-wrap gap-x-4 gap-y-0.5 font-mono text-[11px] text-[#0B1F3B]/70 tabular-nums">
                              <span>
                                Quantity: {EstimatorEngine.formatQty(detail.quantity)} {detail.unit}
                              </span>
                              <span>
                                Unit Price: {EstimatorEngine.formatMoney(detail.rate, cur)}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      room.services.length > 0 && (
                        <div className="text-xs text-[#0B1F3B]/85 pt-1">
                          {room.services.join(' · ')}
                        </div>
                      )
                    )}
                  </div>
                ))}
              </div>
            )}

            {/* Financial Summary */}
            <div className="pt-4 flex justify-end">
              <div className="w-full sm:w-80 space-y-2 text-sm">
                <div className="flex justify-between text-[#0B1F3B]/80">
                  <span>Subtotal</span>
                  <span className="font-mono font-semibold tabular-nums">
                    {EstimatorEngine.formatMoney(proposal.subtotal, cur)}
                  </span>
                </div>
                {proposal.discount > 0 && (
                  <div className="flex justify-between text-[#0052B8]">
                    <span>Discount</span>
                    <span className="font-mono font-semibold tabular-nums">
                      -{EstimatorEngine.formatMoney(proposal.discount, cur)}
                    </span>
                  </div>
                )}
                {proposal.tax > 0 && (
                  <div className="flex justify-between text-[#0B1F3B]/80">
                    <span>Tax</span>
                    <span className="font-mono font-semibold tabular-nums">
                      {EstimatorEngine.formatMoney(proposal.tax, cur)}
                    </span>
                  </div>
                )}
                <div className="flex justify-between pt-3 border-t border-[#E6E6E6] text-base font-extrabold text-[#0B1F3B]">
                  <span>Total Investment</span>
                  <span className="font-mono tabular-nums text-[#0052B8]">
                    {EstimatorEngine.formatMoney(proposal.grandTotal, cur)}
                  </span>
                </div>
                {proposal.depositPercent > 0 && (
                  <div className="pt-2 text-xs text-[#0B1F3B]/80 space-y-1 border-t border-[#E6E6E6]">
                    <div className="flex justify-between">
                      <span>Deposit to Schedule ({proposal.depositPercent}%)</span>
                      <span className="font-mono font-bold text-[#0B1F3B] tabular-nums">
                        {EstimatorEngine.formatMoney(depositAmount, cur)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span>Balance Upon Completion</span>
                      <span className="font-mono font-semibold tabular-nums">
                        {EstimatorEngine.formatMoney(balanceAmount, cur)}
                      </span>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Terms */}
            {proposal.termsText && (
              <div className="pt-6 border-t border-[#E6E6E6]">
                <h3 className="font-nav-thdr text-xs font-semibold uppercase tracking-wider text-[#0B1F3B] mb-2">
                  Terms &amp; Conditions
                </h3>
                <p className="text-xs text-[#0B1F3B]/80 leading-relaxed whitespace-pre-line">
                  {proposal.termsText}
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Client Approval / Revision Panel */}
        <div className="thdr-surface-card rounded-[10px] p-6 sm:p-8 space-y-4 print:hidden">
          {errorMsg && (
            <div className="rounded-[8px] bg-[#10284B] border border-[#E6E6E6]/45 px-4 py-3 text-xs font-semibold text-white">
              {errorMsg}
            </div>
          )}

          {proposal.clientStatus === 'approved' ? (
            <div className="flex items-start gap-3 text-[#4DA3FF]">
              <CheckCircle2 className="h-6 w-6 shrink-0 mt-0.5 text-[#0078FF]" />
              <div className="space-y-1">
                <h3 className="font-display-thdr text-base font-bold text-white uppercase">
                  Proposal Approved
                </h3>
                <p className="text-sm text-[#E6E6E6]/90">
                  This proposal has been formally approved and locked. {proposal.companyName} has
                  been notified to finalize scheduling and deposit details.
                </p>
                {proposal.clientResponseNote && (
                  <p className="text-xs text-[#E6E6E6] bg-[#08172E]/85 border border-[#2A4E7D] rounded-[8px] p-3 mt-2">
                    Your note: &quot;{proposal.clientResponseNote}&quot;
                  </p>
                )}
              </div>
            </div>
          ) : proposal.clientStatus === 'revision_requested' ? (
            <div className="flex items-start gap-3 text-[#4DA3FF]">
              <Clock className="h-6 w-6 shrink-0 mt-0.5 text-[#4DA3FF]" />
              <div className="space-y-1">
                <h3 className="font-display-thdr text-base font-bold text-white uppercase">
                  Revision Requested
                </h3>
                <p className="text-sm text-[#E6E6E6]/90">
                  Your feedback has been sent directly to {proposal.companyName}. Once updated, the
                  revised proposal will appear at this same link.
                </p>
                {proposal.clientResponseNote && (
                  <p className="text-xs text-[#E6E6E6] bg-[#08172E]/85 border border-[#2A4E7D] rounded-[8px] p-3 mt-2">
                    Your requested change: &quot;{proposal.clientResponseNote}&quot;
                  </p>
                )}
              </div>
            </div>
          ) : (
            <>
              <div className="flex items-center gap-2">
                <MessageSquare className="h-4 w-4 text-[#0078FF]" />
                <h3 className="font-display-thdr text-base font-bold text-white uppercase">
                  Respond to This Proposal
                </h3>
              </div>
              <p className="text-xs text-[#E6E6E6]/85">
                Add any scheduling preferences or requested scope adjustments, then approve or
                request a revision below.
              </p>
              <textarea
                rows={3}
                value={responseNote}
                onChange={(e) => setResponseNote(e.target.value)}
                placeholder="Optional note for your contractor (e.g., preferred start week or material finish choice)..."
                className="w-full rounded-[8px] border border-[#2A4E7D] bg-[#08172E]/90 px-3.5 py-2.5 text-sm text-white placeholder-[#E6E6E6]/45 focus:outline-none focus:border-[#0078FF]"
              />
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleRespond('approved')}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-[8px] thdr-btn-electric disabled:opacity-60 font-nav-thdr text-sm font-semibold uppercase tracking-wider cursor-pointer"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  {submitting ? 'Submitting...' : 'Approve Proposal'}
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleRespond('revision_requested')}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-[8px] thdr-btn-steel disabled:opacity-60 font-nav-thdr text-sm font-semibold uppercase tracking-wider cursor-pointer"
                >
                  Request Revision
                </button>
              </div>
            </>
          )}
        </div>
      </main>
    </div>
  );
};
