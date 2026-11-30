import React from 'react';
import { ChevronDown, ChevronUp, FileCheck2, FilePlus2, FolderOpen } from 'lucide-react';
import { useEstimator } from '../context/EstimatorContext';
import {
  ThdrCard,
  ThdrDropdownField,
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
} from '../types/models';

export const EstimatorDocumentHeaderSection: React.FC<{
  modeDocType?: DocumentType;
  onOpenSavedList?: () => void;
}> = ({ modeDocType, onOpenSavedList }) => {
  const {
    draft,
    customers,
    savedProposals,
    palette,
    setDraftField,
    assignCustomerToDraft,
    startNewEstimate,
    startNewProposal,
    setRoute,
  } = useEstimator();

  const effectiveDocType = modeDocType ?? draft.docType;
  const isProposal = effectiveDocType === DocumentType.PROPOSAL;
  const savedEstimatesCount = savedProposals.filter(
    (p) => p.docType === DocumentType.ESTIMATE
  ).length;
  const savedProposalsCount = savedProposals.filter(
    (p) => p.docType === DocumentType.PROPOSAL
  ).length;

  const handleOpenSaved = () => {
    if (onOpenSavedList) {
      onOpenSavedList();
    } else {
      setRoute(isProposal ? 'proposals' : 'saved_estimates');
    }
  };

  return (
    <ThdrCard>
      {/* Workspace Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div
            className="text-[11px] font-extrabold uppercase tracking-wider"
            style={{ color: palette.accent }}
          >
            {isProposal ? 'Proposal Workspace' : 'Estimate Workspace'}
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold">
            {isProposal ? 'Proposal Builder' : 'Room-by-Room Estimator'}
          </h1>
        </div>
      </div>

      {/* Quick Create / Saved Shortcuts (strictly scoped to current tab) */}
      <div className="mt-3 grid grid-cols-2 gap-2">
        {isProposal ? (
          <>
            <button
              type="button"
              onClick={() => startNewProposal(null)}
              className="flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold cursor-pointer hover:brightness-95"
              style={{
                backgroundColor: ColorHexCodec.hexWithAlpha(palette.accent, 0.16),
                borderColor: palette.accent,
                color: palette.textPrimary,
              }}
            >
              <FileCheck2 className="h-3.5 w-3.5" />
              <span>New Proposal</span>
            </button>
            <button
              type="button"
              onClick={handleOpenSaved}
              className="flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold cursor-pointer hover:brightness-95"
              style={{
                backgroundColor: ColorHexCodec.hexWithAlpha(palette.surface, 0.7),
                borderColor: palette.outlineSubtle,
                color: palette.textPrimary,
              }}
            >
              <FolderOpen className="h-3.5 w-3.5" />
              <span>Saved Proposals ({savedProposalsCount})</span>
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={() => startNewEstimate(null)}
              className="flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold cursor-pointer hover:brightness-95"
              style={{
                backgroundColor: ColorHexCodec.hexWithAlpha(palette.primary, 0.14),
                borderColor: palette.outline,
                color: palette.brandHighlight,
              }}
            >
              <FilePlus2 className="h-3.5 w-3.5" />
              <span>New Estimate</span>
            </button>
            <button
              type="button"
              onClick={handleOpenSaved}
              className="flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold cursor-pointer hover:brightness-95"
              style={{
                backgroundColor: ColorHexCodec.hexWithAlpha(palette.surface, 0.7),
                borderColor: palette.outlineSubtle,
                color: palette.textPrimary,
              }}
            >
              <FolderOpen className="h-3.5 w-3.5" />
              <span>Saved Estimates ({savedEstimatesCount})</span>
            </button>
          </>
        )}
      </div>

      {/* Collapsible Customer & Project Details */}
      <ThdrSubCard className="mt-4">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-sm font-extrabold">
              {documentTypeTitle(effectiveDocType)} Details &amp; Customer
            </div>
            <div className="truncate text-xs" style={{ color: palette.textMuted }}>
              {draft.customer.trim() || 'No customer selected'} ·{' '}
              {draft.project.trim() || 'Untitled project'} · {draft.date || 'No date'}
            </div>
          </div>
          <ThdrSecondaryButton
            onClick={() => setDraftField({ detailsVisible: !draft.detailsVisible })}
            className="!min-h-[36px] !px-3 !py-1.5 !text-xs"
          >
            {draft.detailsVisible ? (
              <>
                <span>Hide Details</span>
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

            {isProposal && (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <ThdrDropdownField
                    label="Proposal Status"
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
                  label="Proposal Terms & Conditions"
                  value={draft.termsText}
                  onChange={(v) => setDraftField({ termsText: v })}
                  multiline
                  rows={3}
                  placeholder="Enter validity, payment schedule, change order terms..."
                />
              </>
            )}
          </div>
        )}
      </ThdrSubCard>
    </ThdrCard>
  );
};
