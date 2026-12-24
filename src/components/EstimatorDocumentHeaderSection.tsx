import React from 'react';
import { ArrowRight, Check, ChevronDown, ChevronUp, FileCheck2, FolderOpen } from 'lucide-react';
import { useEstimator } from '../context/EstimatorContext';
import {
  ThdrCard,
  ThdrDropdownField,
  ThdrPrimaryButton,
  ThdrSecondaryButton,
  ThdrSubCard,
  ThdrTextField,
} from './CommonComponents';
import {
  ColorHexCodec,
  DocumentType,
  PROPOSAL_STATUS_LABELS,
  ProposalStatus,
  documentTypeTitle,
  shouldIncludeMaterialsInDocument,
} from '../types/models';
import { getElectricTabStyle } from '../theme/palette';

export const EstimatorDocumentHeaderSection: React.FC<{
  modeDocType?: DocumentType;
  restrictToEstimate?: boolean;
  onOpenSavedList?: () => void;
  onContinueToScope?: () => void;
}> = ({ modeDocType, restrictToEstimate = false, onOpenSavedList, onContinueToScope }) => {
  const {
    draft,
    customers,
    savedProposals,
    settings,
    palette,
    setDraftDocType,
    setDraftField,
    assignCustomerToDraft,
    startNewEstimate,
    startNewProposal,
    setRoute,
  } = useEstimator();

  const effectiveDocType = restrictToEstimate
    ? DocumentType.ESTIMATE
    : (draft.docType ?? modeDocType ?? DocumentType.PROPOSAL);
  const isProposal = effectiveDocType === DocumentType.PROPOSAL;
  const savedCount = restrictToEstimate
    ? savedProposals.filter((p) => p.docType === DocumentType.ESTIMATE).length
    : savedProposals.length;
  const hasCoreDetails = Boolean(draft.customer.trim() || draft.project.trim());
  const materialsIncluded = shouldIncludeMaterialsInDocument(draft, settings);

  const handleOpenSaved = () => {
    if (onOpenSavedList) {
      onOpenSavedList();
    } else {
      setRoute(restrictToEstimate ? 'saved_estimates' : 'proposals');
    }
  };

  const handleNewDocument = () => {
    if (restrictToEstimate) {
      startNewEstimate(null);
    } else {
      startNewProposal(null);
    }
  };

  const handleDoneDetails = () => {
    setDraftField({ detailsVisible: false });
    onContinueToScope?.();
  };

  return (
    <ThdrCard>
      {/* Unified Proposal-Flow Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div
            className="text-[11px] font-extrabold uppercase tracking-wider"
            style={{ color: palette.accent }}
          >
            {restrictToEstimate ? 'Field Estimate Workspace' : 'Proposals & Estimates'}
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold">
            {isProposal ? 'Proposal Builder' : 'Estimate Builder'}
          </h1>
        </div>

        {/* Single Streamlined Navigation & Create Row (no duplicate New buttons) */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleOpenSaved}
            className="flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold cursor-pointer hover:brightness-95 whitespace-nowrap shrink-0"
            style={{
              backgroundColor: ColorHexCodec.hexWithAlpha(palette.surface, 0.72),
              borderColor: palette.outlineSubtle,
              color: palette.textPrimary,
            }}
          >
            <FolderOpen className="h-3.5 w-3.5" />
            <span>Saved ({savedCount})</span>
          </button>
          <button
            type="button"
            onClick={handleNewDocument}
            className="flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold cursor-pointer hover:brightness-95 whitespace-nowrap shrink-0"
            style={{
              backgroundColor: ColorHexCodec.hexWithAlpha(palette.accent, 0.16),
              borderColor: palette.accent,
              color: palette.textPrimary,
            }}
          >
            <FileCheck2 className="h-3.5 w-3.5" />
            <span>{restrictToEstimate ? 'New Estimate' : 'New Proposal'}</span>
          </button>
        </div>
      </div>

      {/* Collapsible Customer & Proposal/Estimate Details */}
      <ThdrSubCard className="mt-4">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setDraftField({ detailsVisible: !draft.detailsVisible })}
            className="min-w-0 flex-1 flex items-center gap-2.5 text-left cursor-pointer"
          >
            <span
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg"
              style={{
                backgroundColor: hasCoreDetails
                  ? ColorHexCodec.hexWithAlpha(palette.accent, 0.2)
                  : ColorHexCodec.hexWithAlpha(palette.primary, 0.16),
                color: hasCoreDetails ? palette.accent : palette.brandHighlight,
              }}
            >
              {hasCoreDetails && !draft.detailsVisible ? (
                <Check className="h-3.5 w-3.5" />
              ) : draft.detailsVisible ? (
                <ChevronUp className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
            </span>
            <div className="min-w-0">
              <div className="text-sm font-extrabold">
                {documentTypeTitle(effectiveDocType)} Details &amp; Customer
              </div>
              <div className="truncate text-xs" style={{ color: palette.textMuted }}>
                {draft.customer.trim() || 'No customer selected'} ·{' '}
                {draft.project.trim() || 'Untitled project'} · {draft.date || 'No date'}
                {!restrictToEstimate && isProposal
                  ? ` · ${PROPOSAL_STATUS_LABELS[draft.proposalStatus]}`
                  : ''}
                {` · ${materialsIncluded ? 'Materials Included' : 'Materials Excluded'}`}
              </div>
            </div>
          </button>
          <ThdrSecondaryButton
            onClick={() => setDraftField({ detailsVisible: !draft.detailsVisible })}
            className="!min-h-[36px] !px-3 !py-1.5 !text-xs shrink-0"
          >
            {draft.detailsVisible ? (
              <>
                <span>Collapse</span>
                <ChevronUp className="h-4 w-4" />
              </>
            ) : (
              <>
                <span>Edit Details</span>
                <ChevronDown className="h-4 w-4" />
              </>
            )}
          </ThdrSecondaryButton>
        </div>

        {draft.detailsVisible && (
          <div className="mt-3.5 flex flex-col gap-3">
            {!restrictToEstimate && (
              <div>
                <div className="mb-1.5 text-xs font-bold" style={{ color: palette.textMuted }}>
                  Document Type
                </div>
                <div
                  className="inline-grid grid-cols-2 rounded-xl border p-1 gap-1"
                  style={{
                    backgroundColor: ColorHexCodec.hexWithAlpha(palette.bg, 0.72),
                    borderColor: palette.outlineSubtle,
                  }}
                >
                  {[
                    { type: DocumentType.PROPOSAL, label: 'Proposal' },
                    { type: DocumentType.ESTIMATE, label: 'Estimate' },
                  ].map((opt) => {
                    const active = effectiveDocType === opt.type;
                    return (
                      <button
                        key={opt.type}
                        type="button"
                        onClick={() => setDraftDocType(opt.type)}
                        className="rounded-lg border px-4 py-1.5 text-xs font-extrabold transition-all cursor-pointer"
                        style={
                          active
                            ? getElectricTabStyle(palette)
                            : {
                                backgroundColor: 'transparent',
                                borderColor: 'transparent',
                                color: palette.textMuted,
                              }
                        }
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {customers.length > 0 && (
              <ThdrDropdownField
                label="Pick Saved Customer (optional)"
                value={draft.customerId != null ? String(draft.customerId) : ''}
                options={[
                  { value: '', label: '— Custom / type customer manually —' },
                  ...customers.map((c) => ({
                    value: String(c.id),
                    label: c.company ? `${c.name} (${c.company})` : c.name,
                  })),
                ]}
                onChange={(val) => {
                  if (!val) {
                    assignCustomerToDraft(null);
                  } else {
                    const found = customers.find((c) => String(c.id) === val) ?? null;
                    assignCustomerToDraft(found);
                  }
                }}
              />
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <ThdrTextField
                label="Customer Name"
                value={draft.customer}
                onChange={(v) => setDraftField({ customer: v })}
                placeholder="Client name"
              />
              <ThdrTextField
                label="Project Name"
                value={draft.project}
                onChange={(v) => setDraftField({ project: v })}
                placeholder="e.g. Kitchen & Bath Remodel"
              />
              <ThdrTextField
                label="Date"
                type="date"
                value={draft.date}
                onChange={(v) => setDraftField({ date: v })}
              />
            </div>

            {!restrictToEstimate && (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <ThdrDropdownField
                    label="Status"
                    value={draft.proposalStatus}
                    options={Object.values(ProposalStatus).map((st) => ({
                      value: st,
                      label: PROPOSAL_STATUS_LABELS[st],
                    }))}
                    onChange={(v) =>
                      setDraftField({ proposalStatus: v as ProposalStatus })
                    }
                  />
                  <ThdrTextField
                    label="Valid Until"
                    type="date"
                    value={draft.validUntil}
                    onChange={(v) => setDraftField({ validUntil: v })}
                  />
                  <ThdrTextField
                    label="Deposit (%)"
                    type="number"
                    value={draft.depositPercentText}
                    onChange={(v) => setDraftField({ depositPercentText: v })}
                    placeholder="25"
                  />
                </div>
                <ThdrTextField
                  label="Terms & Conditions"
                  value={draft.termsText}
                  onChange={(v) => setDraftField({ termsText: v })}
                  multiline
                  rows={3}
                  placeholder="Enter validity, payment schedule, change order terms..."
                />
              </>
            )}

            <div
              className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t"
              style={{ borderColor: palette.outlineSubtle }}
            >
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="text-xs font-bold" style={{ color: palette.textMuted }}>
                  Materials Takeoff
                </span>
                <div
                  className="inline-grid grid-cols-2 rounded-xl border p-1 gap-1"
                  style={{
                    backgroundColor: ColorHexCodec.hexWithAlpha(palette.bg, 0.72),
                    borderColor: palette.outlineSubtle,
                  }}
                >
                  {[
                    { value: true, label: 'Include' },
                    { value: false, label: 'Exclude' },
                  ].map((opt) => {
                    const active = materialsIncluded === opt.value;
                    return (
                      <button
                        key={String(opt.value)}
                        type="button"
                        onClick={() => setDraftField({ includeMaterials: opt.value })}
                        className="rounded-lg border px-3 py-1 text-xs font-extrabold transition-all cursor-pointer"
                        style={
                          active
                            ? getElectricTabStyle(palette)
                            : {
                                backgroundColor: 'transparent',
                                borderColor: 'transparent',
                                color: palette.textMuted,
                              }
                        }
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <ThdrPrimaryButton orangeAccent={isProposal} onClick={handleDoneDetails}>
                <span>Continue to Scope</span>
                <ArrowRight className="h-4 w-4" />
              </ThdrPrimaryButton>
            </div>
          </div>
        )}
      </ThdrSubCard>
    </ThdrCard>
  );
};

