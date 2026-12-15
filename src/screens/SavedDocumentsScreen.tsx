import React, { useMemo, useState } from 'react';
import {
  FileCheck2,
  FilePlus2,
  FolderOpen,
  Printer,
  Trash2,
  ArrowRightLeft,
  Search,
} from 'lucide-react';
import { useEstimator } from '../context/EstimatorContext';
import {
  ConfirmActionDialog,
  SelectablePill,
  ThdrCard,
  ThdrDangerButton,
  ThdrDropdownField,
  ThdrPrimaryButton,
  ThdrSecondaryButton,
  ThdrSubCard,
  ThdrTextField,
} from '../components/CommonComponents';
import {
  ColorHexCodec,
  DocumentType,
  PROPOSAL_STATUS_LABELS,
  ProposalStatus,
  SavedProposal,
  documentTypePluralTitle,
  documentTypeTitle,
} from '../types/models';
import { EstimatorEngine } from '../domain/estimatorEngine';

export const SavedDocumentsScreen: React.FC<{ docType: DocumentType }> = ({ docType }) => {
  const {
    savedProposals,
    palette,
    settings,
    startNewEstimate,
    startNewProposal,
    loadSavedProposal,
    deleteSavedProposal,
    updateSavedProposalStatus,
    convertEstimateToProposal,
    printSavedProposal,
  } = useEstimator();

  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | ProposalStatus>('ALL');
  const [pendingDelete, setPendingDelete] = useState<SavedProposal | null>(null);

  const isProposal = docType === DocumentType.PROPOSAL;

  const docs = useMemo(() => {
    const q = query.trim().toLowerCase();
    return savedProposals.filter((p) => {
      if (p.docType !== docType) return false;
      if (isProposal && statusFilter !== 'ALL' && p.status !== statusFilter) return false;
      if (!q) return true;
      return (
        p.customer.toLowerCase().includes(q) ||
        p.project.toLowerCase().includes(q) ||
        p.date.toLowerCase().includes(q)
      );
    });
  }, [savedProposals, docType, isProposal, statusFilter, query]);

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-4 px-3 py-4 sm:px-5 pb-10">
      <ThdrCard className="sticky top-2 z-20">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold">
              Saved {documentTypePluralTitle(docType)}
            </h1>
            <p className="text-xs sm:text-sm mt-0.5" style={{ color: palette.textMuted }}>
              {isProposal
                ? 'Track proposal status, reopen drafts, and print client-ready PDFs.'
                : 'Reopen saved estimates, print PDFs, or convert estimates into formal proposals.'}
            </p>
          </div>
          <ThdrPrimaryButton
            orangeAccent={isProposal}
            onClick={() => (isProposal ? startNewProposal(null) : startNewEstimate(null))}
          >
            {isProposal ? <FileCheck2 className="h-4 w-4" /> : <FilePlus2 className="h-4 w-4" />}
            <span>New {documentTypeTitle(docType)}</span>
          </ThdrPrimaryButton>
        </div>

        <div className="mt-4 flex flex-col gap-3">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2"
              style={{ color: palette.textMuted }}
            />
            <ThdrTextField
              value={query}
              onChange={setQuery}
              placeholder={`Search ${documentTypePluralTitle(docType).toLowerCase()} by customer, project, or date...`}
              className="[&_input]:pl-9"
            />
          </div>

          {isProposal && (
            <div className="flex flex-wrap gap-2">
              <SelectablePill
                text="All Statuses"
                selected={statusFilter === 'ALL'}
                onClick={() => setStatusFilter('ALL')}
              />
              {Object.values(ProposalStatus).map((st) => (
                <SelectablePill
                  key={st}
                  text={PROPOSAL_STATUS_LABELS[st]}
                  selected={statusFilter === st}
                  accentWhenSelected
                  onClick={() => setStatusFilter(st)}
                />
              ))}
            </div>
          )}
        </div>
      </ThdrCard>

      {docs.length === 0 ? (
        <ThdrCard>
          <div className="py-10 text-center">
            <FolderOpen
              className="mx-auto h-10 w-10 mb-2 opacity-60"
              style={{ color: palette.brandHighlight }}
            />
            <div className="text-base font-extrabold">
              No saved {documentTypePluralTitle(docType).toLowerCase()} yet
            </div>
            <p className="mt-1 text-xs" style={{ color: palette.textMuted }}>
              Create a new {documentTypeTitle(docType).toLowerCase()} and click Save to keep it
              here.
            </p>
          </div>
        </ThdrCard>
      ) : (
        <div className="flex flex-col gap-3">
          {docs.map((doc) => (
            <ThdrCard key={doc.id}>
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className="rounded-full px-2.5 py-0.5 text-[11px] font-extrabold font-mono-num"
                      style={{
                        backgroundColor: ColorHexCodec.hexWithAlpha(palette.primary, 0.16),
                        color: palette.brandHighlight,
                      }}
                    >
                      #{String(doc.id).padStart(3, '0')}
                    </span>
                    <h2 className="text-base sm:text-lg font-extrabold truncate">
                      {doc.project}
                    </h2>
                  </div>
                  <div className="mt-1 text-sm font-semibold" style={{ color: palette.textMuted }}>
                    Customer: <span style={{ color: palette.textPrimary }}>{doc.customer}</span>
                  </div>
                  <div className="mt-0.5 text-xs" style={{ color: palette.textMuted }}>
                    Date: {doc.date || '—'} · Saved: {doc.savedAt}
                  </div>
                </div>

                <div className="flex flex-col items-start sm:items-end gap-2 shrink-0">
                  <div
                    className="text-xl font-extrabold font-mono-num"
                    style={{ color: palette.accent }}
                  >
                    {EstimatorEngine.formatMoney(doc.total, settings.currencySymbol)}
                  </div>
                  {isProposal && (
                    <div className="w-40">
                      <ThdrDropdownField
                        value={doc.status}
                        options={Object.values(ProposalStatus).map((st) => ({
                          value: st,
                          label: PROPOSAL_STATUS_LABELS[st],
                        }))}
                        onChange={(val) =>
                          updateSavedProposalStatus(doc.id, val as ProposalStatus)
                        }
                      />
                    </div>
                  )}
                </div>
              </div>

              <ThdrSubCard className="mt-3">
                <div className="flex flex-wrap gap-2">
                  <ThdrPrimaryButton onClick={() => loadSavedProposal(doc)}>
                    <FolderOpen className="h-4 w-4" />
                    <span>Open</span>
                  </ThdrPrimaryButton>
                  <ThdrSecondaryButton onClick={() => printSavedProposal(doc)}>
                    <Printer className="h-4 w-4" />
                    <span>Print / PDF</span>
                  </ThdrSecondaryButton>
                  {!isProposal && (
                    <ThdrPrimaryButton orangeAccent onClick={() => convertEstimateToProposal(doc)}>
                      <ArrowRightLeft className="h-4 w-4" />
                      <span>Convert to Proposal</span>
                    </ThdrPrimaryButton>
                  )}
                  <ThdrDangerButton
                    className="ml-auto"
                    onClick={() => setPendingDelete(doc)}
                  >
                    <Trash2 className="h-4 w-4" />
                    <span>Delete</span>
                  </ThdrDangerButton>
                </div>
              </ThdrSubCard>
            </ThdrCard>
          ))}
        </div>
      )}

      {pendingDelete && (
        <ConfirmActionDialog
          title={`Delete ${documentTypeTitle(pendingDelete.docType)}?`}
          message={`Permanently delete "${pendingDelete.project}" for ${pendingDelete.customer}?`}
          confirmText="Delete"
          onConfirm={() => deleteSavedProposal(pendingDelete.id)}
          onDismiss={() => setPendingDelete(null)}
        />
      )}
    </div>
  );
};
