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
import {
  DEFAULT_BRAND_BACKGROUND,
  DEFAULT_BRAND_LOGO,
  DEFAULT_BRAND_PDF_HEADER,
} from '../domain/brandDefaults';
import { EstimatorEngine } from '../domain/estimatorEngine';
import { SharedProposalSnapshot } from '../types/cloudModels';

export const ClientProposalView: React.FC = () => {
  const {
    activeShareId,
    fetchSharedProposal,
    submitClientProposalResponse,
    setMode,
    isContractorAdmin,
    publicProfile,
  } = useCloudPlatform();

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
      <div className="min-h-screen bg-[#071329] flex items-center justify-center p-6">
        <div className="max-w-md w-full thdr-surface-card rounded-2xl p-8 text-center space-y-3">
          <div className="h-8 w-8 rounded-full border-2 border-[#16A8FF] border-t-transparent animate-spin mx-auto" />
          <p className="text-sm font-semibold text-white">Loading proposal document...</p>
        </div>
      </div>
    );
  }

  if (!proposal) {
    return (
      <div className="min-h-screen bg-[#071329] flex items-center justify-center p-6">
        <div className="max-w-md w-full thdr-surface-card rounded-2xl p-8 space-y-4">
          <h1 className="text-xl font-bold text-white">Proposal Not Found</h1>
          <p className="text-sm text-[#EAF2FF]/85">
            This share link may have expired or been removed by the contractor.
          </p>
          <button
            type="button"
            onClick={() => setMode('public_site')}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#FF8A24] hover:bg-[#D96A16] text-white text-sm font-bold cursor-pointer transition-colors"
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

  const proposalBackdropSrc = publicProfile.heroPhotoUrl || DEFAULT_BRAND_BACKGROUND;

  return (
    <div className="relative min-h-screen bg-[#071329] print:bg-white text-white pb-16">
      {/* Fixed Preferred Background behind scrolling proposal sheet (hidden on print) */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 overflow-hidden print:hidden"
      >
        <img
          src={proposalBackdropSrc}
          alt=""
          className="w-full h-full object-cover object-center opacity-35"
        />
        <div
          className="absolute inset-0 thdr-blueprint-grid"
          style={{
            background:
              'linear-gradient(180deg, rgba(7,19,41,0.72) 0%, rgba(11,31,69,0.68) 55%, rgba(7,19,41,0.88) 100%)',
          }}
        />
      </div>

      {/* Top Action Bar */}
      <header className="sticky top-0 z-30 bg-[#0B1F45]/95 backdrop-blur-md border-b border-[#244675] shadow-md print:hidden">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => setMode(isContractorAdmin ? 'web_admin' : 'public_site')}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#8CCBFF] hover:text-white cursor-pointer transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
            {isContractorAdmin ? 'Back to Admin Portal' : 'Back to Website'}
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#075BFF] hover:bg-[#16A8FF] border border-[#16A8FF] text-xs font-bold text-white cursor-pointer transition-colors"
            >
              <Printer className="h-3.5 w-3.5" />
              Print Copy
            </button>
          </div>
        </div>
      </header>

      <main className="relative z-10 max-w-4xl mx-auto px-4 sm:px-6 pt-8 space-y-6">
        {/* Main Document Sheet */}
        <div className="blueprint-glass-canvas print:bg-white border border-[#244675] print:border-slate-200 rounded-2xl overflow-hidden shadow-xl print:shadow-none">
          {/* Flat 2D Print-Ready Header Banner */}
          <div className="w-full bg-[#071329] border-b-4 border-[#FF8A24]">
            <img
              src={DEFAULT_BRAND_PDF_HEADER}
              alt={`${proposal.companyName} Document Header`}
              referrerPolicy="no-referrer"
              className="block w-full h-auto max-h-[240px] object-contain object-center bg-[#071329]"
            />
          </div>

          {/* Header Metadata Bar */}
          <div className="bg-[#0B1F45] print:bg-slate-900 text-white px-6 sm:px-8 py-6 border-b border-[#244675] flex flex-col sm:flex-row sm:items-center justify-between gap-6">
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
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-[#FF8A24]">
                <FileText className="h-4 w-4" />
                <span>
                  {proposal.docType === 'proposal' ? 'Client Proposal' : 'Project Estimate'} #
                  {proposal.estimateNumericId}
                </span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight font-display-thdr">
                {proposal.companyName}
              </h1>
              {proposal.companyTagline && (
                <p className="text-xs text-[#8CCBFF]">{proposal.companyTagline}</p>
              )}
            </div>

            <div className="text-xs text-slate-300 space-y-1 sm:text-right">
              {proposal.companyPhone && (
                <div className="flex sm:justify-end items-center gap-1.5">
                  <Phone className="h-3.5 w-3.5 text-orange-400" />
                  <span className="font-mono">{proposal.companyPhone}</span>
                </div>
              )}
              {proposal.companyEmail && (
                <div className="flex sm:justify-end items-center gap-1.5">
                  <Mail className="h-3.5 w-3.5 text-orange-400" />
                  <span>{proposal.companyEmail}</span>
                </div>
              )}
              {proposal.companyAddress && (
                <div className="flex sm:justify-end items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 text-orange-400" />
                  <span>{proposal.companyAddress}</span>
                </div>
              )}
            </div>
          </div>

          {/* Project Summary Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 px-6 sm:px-8 py-5 bg-slate-50 border-b border-slate-200 text-xs">
            <div>
              <div className="text-slate-500 font-semibold">Prepared For</div>
              <div className="text-sm font-bold text-slate-900 mt-0.5">{proposal.customerName}</div>
            </div>
            <div>
              <div className="text-slate-500 font-semibold">Project</div>
              <div className="text-sm font-bold text-slate-900 mt-0.5">{proposal.projectName}</div>
            </div>
            <div>
              <div className="text-slate-500 font-semibold">Issue Date</div>
              <div className="font-mono font-bold text-slate-900 mt-0.5">{proposal.date}</div>
            </div>
            <div>
              <div className="text-slate-500 font-semibold">Valid Through</div>
              <div className="font-mono font-bold text-slate-900 mt-0.5">
                {proposal.validUntil || '30 Days'}
              </div>
            </div>
          </div>

          {/* Room-by-Room Scope Breakdown */}
          <div className="px-6 sm:px-8 py-6 space-y-4">
            <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-500">
              Itemized Scope of Work
            </h2>

            {proposal.roomSummaries.length === 0 ? (
              <p className="text-sm text-slate-600">
                General scope summary prepared by {proposal.companyName}.
              </p>
            ) : (
              <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl overflow-hidden">
                {proposal.roomSummaries.map((room, i) => (
                  <div
                    key={`${room.name}_${i}`}
                    className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-900">
                          {room.name.trim() || (room.side === 'exterior' ? 'Exterior Area' : 'Interior Area')}
                        </span>
                        <span className="text-xs font-semibold text-slate-500 capitalize">
                          ({room.side})
                        </span>
                      </div>
                      {room.dimensions && (
                        <div className="font-mono text-xs text-slate-500">{room.dimensions}</div>
                      )}
                      {room.services.length > 0 && (
                        <div className="text-xs text-slate-700 pt-1">
                          {room.services.join(' · ')}
                        </div>
                      )}
                    </div>
                    <div className="font-mono text-base font-bold text-slate-900 tabular-nums shrink-0">
                      {EstimatorEngine.formatMoney(room.roomTotal, cur)}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Financial Summary */}
            <div className="pt-4 flex justify-end">
              <div className="w-full sm:w-80 space-y-2 text-sm">
                <div className="flex justify-between text-slate-600">
                  <span>Subtotal</span>
                  <span className="font-mono font-semibold tabular-nums">
                    {EstimatorEngine.formatMoney(proposal.subtotal, cur)}
                  </span>
                </div>
                {proposal.discount > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>Discount</span>
                    <span className="font-mono font-semibold tabular-nums">
                      -{EstimatorEngine.formatMoney(proposal.discount, cur)}
                    </span>
                  </div>
                )}
                {proposal.tax > 0 && (
                  <div className="flex justify-between text-slate-600">
                    <span>Tax</span>
                    <span className="font-mono font-semibold tabular-nums">
                      {EstimatorEngine.formatMoney(proposal.tax, cur)}
                    </span>
                  </div>
                )}
                <div className="flex justify-between pt-3 border-t border-slate-200 text-base font-extrabold text-slate-900">
                  <span>Total Investment</span>
                  <span className="font-mono tabular-nums">
                    {EstimatorEngine.formatMoney(proposal.grandTotal, cur)}
                  </span>
                </div>
                {proposal.depositPercent > 0 && (
                  <div className="pt-2 text-xs text-slate-600 space-y-1 border-t border-slate-100">
                    <div className="flex justify-between">
                      <span>Deposit to Schedule ({proposal.depositPercent}%)</span>
                      <span className="font-mono font-bold text-slate-900 tabular-nums">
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
              <div className="pt-6 border-t border-slate-200">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 mb-2">
                  Terms & Conditions
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed whitespace-pre-line">
                  {proposal.termsText}
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Client Approval / Revision Panel */}
        <div className="blueprint-glass-canvas border border-[#244675] rounded-2xl p-6 sm:p-8 space-y-4 print:hidden">
          {errorMsg && (
            <div className="rounded-xl bg-[#EF4444]/15 border border-[#EF4444] px-4 py-3 text-xs font-semibold text-red-100">
              {errorMsg}
            </div>
          )}

          {proposal.clientStatus === 'approved' ? (
            <div className="flex items-start gap-3 text-[#26B765]">
              <CheckCircle2 className="h-6 w-6 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <h3 className="text-base font-bold text-white">Proposal Approved</h3>
                <p className="text-sm text-[#EAF2FF]/85">
                  This proposal has been formally approved and locked. {proposal.companyName} has
                  been notified to finalize scheduling and deposit details.
                </p>
                {proposal.clientResponseNote && (
                  <p className="text-xs text-[#EAF2FF] bg-[#071329]/75 border border-[#244675] rounded-lg p-3 mt-2">
                    Your note: "{proposal.clientResponseNote}"
                  </p>
                )}
              </div>
            </div>
          ) : proposal.clientStatus === 'revision_requested' ? (
            <div className="flex items-start gap-3 text-[#FF8A24]">
              <Clock className="h-6 w-6 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <h3 className="text-base font-bold text-white">Revision Requested</h3>
                <p className="text-sm text-[#EAF2FF]/85">
                  Your feedback has been sent directly to {proposal.companyName}. Once updated, the
                  revised proposal will appear at this same link.
                </p>
                {proposal.clientResponseNote && (
                  <p className="text-xs text-[#EAF2FF] bg-[#071329]/75 border border-[#244675] rounded-lg p-3 mt-2">
                    Your requested change: "{proposal.clientResponseNote}"
                  </p>
                )}
              </div>
            </div>
          ) : (
            <>
              <div className="flex items-center gap-2">
                <MessageSquare className="h-4 w-4 text-[#FF8A24]" />
                <h3 className="text-base font-bold text-white">Respond to This Proposal</h3>
              </div>
              <p className="text-xs text-[#EAF2FF]/85">
                Add any scheduling preferences or requested scope adjustments, then approve or
                request a revision below.
              </p>
              <textarea
                rows={3}
                value={responseNote}
                onChange={(e) => setResponseNote(e.target.value)}
                placeholder="Optional note for your contractor (e.g., preferred start week or material finish choice)..."
                className="w-full rounded-xl border border-[#244675] bg-[#071329]/85 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#16A8FF]"
              />
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleRespond('approved')}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#26B765] hover:brightness-110 disabled:opacity-60 text-white text-sm font-bold cursor-pointer transition-all"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  {submitting ? 'Submitting...' : 'Approve Proposal'}
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleRespond('revision_requested')}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-[#244675] bg-[#0B1F45] hover:border-[#16A8FF] disabled:opacity-60 text-white text-sm font-bold cursor-pointer transition-colors"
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
