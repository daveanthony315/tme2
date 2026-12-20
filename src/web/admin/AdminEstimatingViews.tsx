import React, { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  FileCheck2,
  FileText,
  Inbox,
  Plus,
  Printer,
  Search,
  Send,
  Share2,
  Smartphone,
  Trash2,
} from 'lucide-react';
import { useCloudPlatform } from '../../context/CloudPlatformContext';
import { useEstimator } from '../../context/EstimatorContext';
import { EstimatorEngine } from '../../domain/estimatorEngine';
import {
  isEstimateIssued,
  resolveLineItemDescription,
  resolveServiceRecordById,
} from '../../domain/serviceDescriptionRegistry';
import { EstimatorScreen } from '../../screens/EstimatorScreen';
import {
  QuoteRequestLead,
  QuoteRequestStatus,
  SharedProposalServiceDetail,
} from '../../types/cloudModels';
import {
  DocumentType,
  ProposalStatus,
  SavedProposal,
  getEffectiveUnit,
} from '../../types/models';

export const AdminEstimatingHubSection: React.FC = () => {
  const { setAdminSection, setMode, quoteRequests } = useCloudPlatform();
  const {
    savedProposals,
    draft,
    takeoff,
    settings,
    startNewProposal,
    loadSavedProposal,
  } = useEstimator();

  const cur = settings.currencySymbol || '$';
  const estCount = savedProposals.filter((d) => d.docType === DocumentType.ESTIMATE).length;
  const propCount = savedProposals.filter((d) => d.docType === DocumentType.PROPOSAL).length;
  const newLeads = quoteRequests.filter((q) => q.status === 'new').length;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between space-y-4">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-[#4DA3FF]">
              Active Working Draft
            </div>
            <h3 className="text-base font-extrabold text-slate-900 mt-1">
              {draft.project.trim() || 'Untitled Draft'}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {draft.customer.trim() || 'No client assigned'} · {draft.rooms.length} room(s)
            </p>
            <div className="font-mono text-xl font-extrabold text-slate-900 tabular-nums mt-3">
              {EstimatorEngine.formatMoney(takeoff.grandTotal, cur)}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setAdminSection('proposal_builder')}
            className="w-full py-2.5 rounded-lg bg-[#0078FF] hover:bg-[#0078FF] text-white text-xs font-bold cursor-pointer"
          >
            Continue in Builder
          </button>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between space-y-4">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Saved Pipeline
            </div>
            <div className="mt-2 grid grid-cols-2 gap-3">
              <div className="rounded-lg bg-slate-50 border border-slate-200 p-3">
                <div className="font-mono text-xl font-extrabold text-slate-900 tabular-nums">
                  {propCount}
                </div>
                <div className="text-xs text-slate-500">Proposals</div>
              </div>
              <div className="rounded-lg bg-slate-50 border border-slate-200 p-3">
                <div className="font-mono text-xl font-extrabold text-slate-900 tabular-nums">
                  {estCount}
                </div>
                <div className="text-xs text-slate-500">Estimates</div>
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              startNewProposal(null);
              setAdminSection('proposal_builder');
            }}
            className="w-full py-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer"
          >
            + New Proposal
          </button>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between space-y-4">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Field App & Website Intake
            </div>
            <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
              Capture quick measurements on-site with the streamlined Field App, or convert{' '}
              <span className="font-mono font-bold text-[#4DA3FF]">{newLeads} new</span> website
              quote request(s) into itemized estimates.
            </p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setMode('field_app')}
              className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-bold cursor-pointer"
            >
              <Smartphone className="h-3.5 w-3.5 text-[#4DA3FF]" />
              Field App
            </button>
            <button
              type="button"
              onClick={() => setAdminSection('leads')}
              className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer"
            >
              <Inbox className="h-3.5 w-3.5 text-[#4DA3FF]" />
              Leads ({newLeads})
            </button>
          </div>
        </div>
      </div>

      {/* Field-Synced Quick Resume Queue */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <h3 className="text-sm font-extrabold text-slate-900">
            Jump Into Any Cloud Estimate or Proposal
          </h3>
          <button
            type="button"
            onClick={() => setAdminSection('proposals')}
            className="text-xs font-bold text-[#4DA3FF] hover:underline cursor-pointer"
          >
            Open Full Table
          </button>
        </div>
        {savedProposals.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            No saved documents yet. Create a new proposal or save one from the Field App.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {savedProposals.slice(0, 8).map((doc) => (
              <div
                key={doc.id}
                className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 hover:bg-slate-50"
              >
                <div>
                  <div className="text-xs font-bold text-slate-900">
                    #{doc.id} · {doc.project}
                  </div>
                  <div className="text-xs text-slate-500">
                    {doc.customer} · {doc.date} · {doc.docType.toUpperCase()} ({doc.status})
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  <span className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                    {EstimatorEngine.formatMoney(doc.total, cur)}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      loadSavedProposal(doc, false);
                      setAdminSection('proposal_builder');
                    }}
                    className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer"
                  >
                    Open in Builder
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export const AdminEstimateBuilderSection: React.FC<{ modeDocType?: DocumentType }> = ({
  modeDocType,
}) => {
  const { setAdminSection, publishSharedProposal, openClientProposal, publicProfile } =
    useCloudPlatform();
  const {
    draft,
    priceBook,
    setDraftField,
    takeoff,
    settings,
    saveCurrentDocument,
    attachShareToken,
    openPdfPreview,
    showSnackbar,
  } = useEstimator();

  const [publishing, setPublishing] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const effectiveDocType = draft.docType ?? modeDocType ?? DocumentType.PROPOSAL;
  const cur = settings.currencySymbol || '$';
  const depositPct = Math.max(0, Math.min(100, parseFloat(draft.depositPercentText) || 0));
  const depositDue = Math.round(takeoff.grandTotal * (depositPct / 100) * 100) / 100;
  const discountAmount = Math.round(Math.max(0, parseFloat(draft.discountText) || 0) * 100) / 100;
  const taxPct = Math.max(0, parseFloat(draft.taxText) || 0);
  const taxableSubtotal = Math.max(0, takeoff.serviceTotal - discountAmount);
  const taxAmount = Math.round(taxableSubtotal * (taxPct / 100) * 100) / 100;
  const estHours =
    settings.defaultHourlyRate > 0
      ? Math.round((takeoff.jobCost / settings.defaultHourlyRate) * 10) / 10
      : 0;
  const shareUrl = draft.shareToken
    ? `${window.location.origin}${window.location.pathname}?proposal=${draft.shareToken}`
    : '';

  const handlePublishShareLink = async () => {
    setPublishing(true);
    try {
      const saved = saveCurrentDocument();
      const issued = isEstimateIssued(draft);
      const roomSummaries = draft.rooms.map((r) => {
        const dims = EstimatorEngine.computeDimensions(r);
        let roomTotal = 0;
        const serviceDetails: SharedProposalServiceDetail[] = r.services.map((svc) => {
          const sel = r.serviceSelections[svc];
          const items = EstimatorEngine.pbItemsForService(svc, priceBook);
          const chosen =
            resolveServiceRecordById(sel?.selectedServiceId, priceBook) ??
            items.find((it) => it.item === sel?.selectedPbItemName) ??
            items[0] ??
            null;
          const unit = sel ? getEffectiveUnit(sel, chosen?.unit ?? 'EA') : chosen?.unit ?? 'EA';
          const qty = sel?.quantity ?? 0;
          const rate = sel?.rate ?? 0;
          const lineTotal = Math.round(Math.max(0, qty * rate) * 100) / 100;
          roomTotal += lineTotal;

          const resolved = resolveLineItemDescription(sel, priceBook, {
            isIssued: issued,
            fallbackPbItem: chosen,
            serviceLabel: svc,
          });

          return {
            serviceId: resolved.serviceId,
            serviceName: svc,
            itemName: resolved.itemName || chosen?.item || svc,
            description: resolved.pdfDescriptionEnabled ? resolved.description : '',
            pdfDescriptionEnabled: resolved.pdfDescriptionEnabled,
            quantity: qty,
            unit,
            rate,
            lineTotal,
          };
        });
        return {
          name: r.name,
          side: r.side,
          dimensions:
            r.lengthFt > 0 && r.widthFt > 0
              ? `${r.lengthFt}' × ${r.widthFt}' (${Math.round(dims.floor)} sq ft)`
              : r.fenceLF > 0
                ? `${r.fenceLF} LF`
                : 'Standard scope',
          services: r.services,
          serviceDetails,
          roomTotal: Math.round(roomTotal * 100) / 100,
        };
      });

      const shareId = await publishSharedProposal({
        estimateNumericId: saved.id,
        existingShareId: draft.shareToken || undefined,
        companyName: settings.companyName || 'The House DR CNY',
        companyLogoUrl:
          publicProfile.wideLogoUrl ||
          settings.customBrandLogoPath ||
          publicProfile.squareEmblemUrl ||
          settings.customHeaderEmblemPath ||
          '',
        companyTagline: settings.companyTagline,
        companyPhone: settings.companyPhone,
        companyEmail: settings.companyEmail,
        companyAddress: settings.companyAddress,
        customerName: saved.customer,
        projectName: saved.project,
        docType: saved.docType === DocumentType.PROPOSAL ? 'proposal' : 'estimate',
        date: saved.date,
        validUntil: draft.validUntil,
        depositPercent: depositPct,
        termsText: draft.termsText,
        subtotal: takeoff.serviceTotal,
        discount: discountAmount,
        tax: taxAmount,
        grandTotal: takeoff.grandTotal,
        currencySymbol: cur,
        roomSummaries,
      });

      attachShareToken(saved.id, shareId);
      showSnackbar('Published shareable Client Proposal link to Cloud');
    } catch (err) {
      showSnackbar(err instanceof Error ? err.message : 'Failed to publish client link.');
    } finally {
      setPublishing(false);
    }
  };

  const handleCopyShareUrl = () => {
    if (!shareUrl) return;
    navigator.clipboard?.writeText(shareUrl).catch(() => {});
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      {/* Left: Full Room & Service Takeoff Builder (single authoritative save controls live in right panel) */}
      <div className="xl:col-span-8 bg-slate-950 rounded-2xl border border-slate-800 overflow-hidden">
        <EstimatorScreen
          modeDocType={effectiveDocType}
          hideSummaryActions
          onOpenSavedList={() => setAdminSection('proposals')}
        />
      </div>

      {/* Right: Expanded Desktop Web Refinement & Client Publish Studio */}
      <div className="xl:col-span-4 space-y-4 xl:sticky xl:top-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-extrabold text-slate-900">
              Web Refinement &amp; Margin Studio
            </h3>
            <span className="font-mono text-xs font-bold text-slate-500">
              {draft.id ? `#${draft.id}` : 'Unsaved'}
            </span>
          </div>

          <div className="space-y-2 text-xs">
            <div className="flex justify-between text-slate-600">
              <span>Service Subtotal</span>
              <span className="font-mono font-bold text-slate-900 tabular-nums">
                {EstimatorEngine.formatMoney(takeoff.serviceTotal, cur)}
              </span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>Job Cost (~{estHours.toFixed(1)} hrs)</span>
              <span className="font-mono font-semibold text-slate-800 tabular-nums">
                {EstimatorEngine.formatMoney(takeoff.jobCost, cur)}
              </span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>Gross Profit</span>
              <span className="font-mono font-bold text-[#4DA3FF] tabular-nums">
                {EstimatorEngine.formatMoney(takeoff.grossProfit, cur)}
              </span>
            </div>
            <div className="flex justify-between pt-2 border-t border-slate-200 text-sm font-extrabold text-slate-900">
              <span>Grand Total</span>
              <span className="font-mono tabular-nums">
                {EstimatorEngine.formatMoney(takeoff.grandTotal, cur)}
              </span>
            </div>
            {depositPct > 0 && (
              <div className="flex justify-between text-xs text-slate-500">
                <span>Deposit Schedule ({depositPct}%)</span>
                <span className="font-mono font-bold text-slate-800 tabular-nums">
                  {EstimatorEngine.formatMoney(depositDue, cur)}
                </span>
              </div>
            )}
          </div>

          {/* Revision / Office Notes */}
          <div className="pt-2 border-t border-slate-100">
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              Internal Office &amp; Revision Notes
            </label>
            <textarea
              rows={3}
              value={draft.revisionNotes ?? ''}
              onChange={(e) => setDraftField({ revisionNotes: e.target.value })}
              placeholder="Track office adjustments, change orders, or subcontractor quotes..."
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-slate-900"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => saveCurrentDocument()}
              className="py-2.5 px-3 rounded-lg bg-[#0078FF] hover:brightness-110 text-white text-xs font-bold cursor-pointer"
            >
              Save to Cloud
            </button>
            <button
              type="button"
              onClick={() => openPdfPreview()}
              className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-bold cursor-pointer"
            >
              <Printer className="h-3.5 w-3.5" />
              Print / PDF
            </button>
          </div>
        </div>

        {/* Client Proposal Share Portal Card */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <div className="flex items-center gap-2">
            <Share2 className="h-4 w-4 text-[#4DA3FF]" />
            <h3 className="text-sm font-extrabold text-slate-900">Client Proposal Share Link</h3>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">
            Publish a clean, read-only client webpage so your customer can review room totals and
            approve online—with internal labor costs hidden.
          </p>

          <button
            type="button"
            disabled={publishing}
            onClick={() => void handlePublishShareLink()}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-[#0078FF] hover:brightness-110 disabled:opacity-60 text-white text-xs font-bold cursor-pointer"
          >
            <Send className="h-3.5 w-3.5" />
            {publishing
              ? 'Publishing Snapshot...'
              : draft.shareToken
                ? 'Update Published Client Link'
                : 'Publish Shareable Client Link'}
          </button>

          {draft.shareToken && (
            <div className="space-y-2 pt-2 border-t border-slate-100">
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  readOnly
                  value={shareUrl}
                  className="flex-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-mono text-[11px] text-slate-700"
                />
                <button
                  type="button"
                  onClick={handleCopyShareUrl}
                  className="p-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 cursor-pointer"
                  title="Copy Link"
                >
                  {copiedLink ? (
                    <Check className="h-3.5 w-3.5 text-[#4DA3FF]" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>
              <button
                type="button"
                onClick={() => openClientProposal(draft.shareToken!)}
                className="w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-bold text-slate-800 cursor-pointer"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Open Client Proposal View
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export const AdminDocumentsTableSection: React.FC<{ docType?: DocumentType | 'ALL' }> = ({
  docType = 'ALL',
}) => {
  const { setAdminSection, openClientProposal } = useCloudPlatform();
  const {
    savedProposals,
    settings,
    startNewProposal,
    loadSavedProposal,
    deleteSavedProposal,
    updateSavedProposalStatus,
    convertEstimateToProposal,
    printSavedProposal,
  } = useEstimator();

  const [searchText, setSearchText] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | DocumentType>(
    docType === 'ALL' ? 'all' : docType
  );
  const [statusFilter, setStatusFilter] = useState<'all' | ProposalStatus>('all');
  const cur = settings.currencySymbol || '$';

  const rows = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return savedProposals.filter((p) => {
      if (typeFilter !== 'all' && p.docType !== typeFilter) return false;
      if (statusFilter !== 'all' && p.status !== statusFilter) return false;
      if (!q) return true;
      return (
        p.project.toLowerCase().includes(q) ||
        p.customer.toLowerCase().includes(q) ||
        String(p.id).includes(q)
      );
    });
  }, [savedProposals, typeFilter, statusFilter, searchText]);

  const totalValue = rows.reduce((s, r) => s + (r.total || 0), 0);

  return (
    <div className="space-y-4">
      {/* Proposal-Flow Filter & Action Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[240px]">
          <div className="relative flex-1 max-w-xs">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="Search proposals & estimates..."
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 text-xs text-slate-900 focus:outline-none focus:border-slate-900"
            />
          </div>

          <div className="flex items-center rounded-lg border border-slate-200 p-0.5 bg-slate-50 text-xs font-semibold">
            {(
              [
                { key: 'all', label: 'All' },
                { key: DocumentType.PROPOSAL, label: 'Proposals' },
                { key: DocumentType.ESTIMATE, label: 'Estimates' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => setTypeFilter(opt.key)}
                className={`px-2.5 py-1.5 rounded-md cursor-pointer ${
                  typeFilter === opt.key
                    ? 'bg-white text-slate-900 shadow-xs font-bold'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="flex items-center rounded-lg border border-slate-200 p-0.5 bg-slate-50 text-xs font-semibold">
            {(['all', ...Object.values(ProposalStatus)] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-2.5 py-1.5 rounded-md capitalize cursor-pointer ${
                  statusFilter === st
                    ? 'bg-white text-slate-900 shadow-xs font-bold'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="text-xs text-slate-500">
            Showing <span className="font-mono font-bold text-slate-900">{rows.length}</span> ·{' '}
            <span className="font-mono font-bold text-slate-900 tabular-nums">
              {EstimatorEngine.formatMoney(totalValue, cur)}
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              startNewProposal(null);
              setAdminSection('proposal_builder');
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0078FF] hover:brightness-110 text-white text-xs font-bold cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            New Proposal
          </button>
        </div>
      </div>

      {/* High-Density Proposal-Flow Data Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {rows.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <FileCheck2 className="h-8 w-8 text-slate-300 mx-auto" />
            <div className="text-sm font-bold text-slate-800">
              No proposals or estimates match your filter
            </div>
            <p className="text-xs text-slate-500">
              Create a new proposal here or save one from the Field App.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-500 font-bold uppercase tracking-wider">
                  <th className="py-2.5 px-4">ID</th>
                  <th className="py-2.5 px-3">Project &amp; Client</th>
                  <th className="py-2.5 px-3">Type</th>
                  <th className="py-2.5 px-3">Date</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3 text-right">Total</th>
                  <th className="py-2.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((doc: SavedProposal) => {
                  const docIsProposal = doc.docType === DocumentType.PROPOSAL;
                  return (
                    <tr key={doc.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-4 font-mono font-bold text-slate-500">#{doc.id}</td>
                      <td className="py-3 px-3">
                        <div className="font-bold text-slate-900">{doc.project}</div>
                        <div className="text-slate-500">{doc.customer}</div>
                      </td>
                      <td className="py-3 px-3">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded font-bold uppercase text-[10px] border ${
                            docIsProposal
                              ? 'bg-[#0078FF]/15 text-[#4DA3FF] border-[#0078FF]/45'
                              : 'bg-slate-100 text-slate-700 border-slate-200'
                          }`}
                        >
                          {docIsProposal ? 'Proposal' : 'Estimate'}
                        </span>
                      </td>
                      <td className="py-3 px-3 font-mono text-slate-600">{doc.date}</td>
                      <td className="py-3 px-3">
                        <select
                          value={doc.status}
                          onChange={(e) =>
                            updateSavedProposalStatus(doc.id, e.target.value as ProposalStatus)
                          }
                          className="rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] font-bold uppercase text-slate-800 cursor-pointer"
                        >
                          {Object.values(ProposalStatus).map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-3 px-3 text-right font-mono font-bold text-slate-900 tabular-nums">
                        {EstimatorEngine.formatMoney(doc.total, cur)}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap space-x-2">
                        <button
                          type="button"
                          onClick={() => {
                            loadSavedProposal(doc, false);
                            setAdminSection('proposal_builder');
                          }}
                          className="px-2.5 py-1 rounded bg-slate-900 hover:bg-slate-800 text-white font-bold cursor-pointer"
                        >
                          Edit
                        </button>
                        {!docIsProposal && (
                          <button
                            type="button"
                            onClick={() => {
                              convertEstimateToProposal(doc, false);
                              setAdminSection('proposal_builder');
                            }}
                            className="px-2.5 py-1 rounded border border-[#0078FF]/55 bg-[#0078FF]/15 hover:bg-[#0078FF]/20 text-[#4DA3FF] font-bold cursor-pointer"
                          >
                            Convert
                          </button>
                        )}
                        {doc.shareToken && (
                          <button
                            type="button"
                            onClick={() => openClientProposal(doc.shareToken!)}
                            className="px-2 py-1 rounded border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold cursor-pointer"
                          >
                            Client Link
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => printSavedProposal(doc)}
                          className="p-1 text-slate-500 hover:text-slate-900 cursor-pointer align-middle"
                          title="PDF Preview"
                        >
                          <FileText className="h-4 w-4 inline" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteSavedProposal(doc.id)}
                          className="p-1 text-slate-400 hover:text-[#E6E6E6] cursor-pointer align-middle"
                          title="Delete"
                        >
                          <Trash2 className="h-4 w-4 inline" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export const AdminLeadsSection: React.FC<{ onConvertNavigate?: () => void }> = ({
  onConvertNavigate,
}) => {
  const {
    quoteRequests,
    updateLeadStatus,
    deleteLead,
    setAdminSection,
    isAdmin,
    user,
  } = useCloudPlatform();
  const { startEstimateFromLead, settings } = useEstimator();
  const [filter, setFilter] = useState<'all' | QuoteRequestStatus>('all');
  const cur = settings.currencySymbol || '$';

  const filtered = quoteRequests.filter((l) => (filter === 'all' ? true : l.status === filter));

  const handleConvert = async (lead: QuoteRequestLead) => {
    const { savedRecord } = startEstimateFromLead({
      name: lead.name,
      email: lead.email,
      phone: lead.phone,
      address: lead.address,
      serviceType: lead.serviceType,
      scopeDescription: lead.scopeDescription,
      measurementsSummary: lead.measurementsSummary,
      projectDescription: lead.projectDescription,
      additionalNotes: lead.additionalNotes,
      projectCondition: lead.projectCondition,
      renovationProjectType: lead.renovationProjectType,
      estimatedSqFt: lead.estimatedSqFt,
      ballparkLow: lead.ballparkLow,
      ballparkHigh: lead.ballparkHigh,
      isPreliminaryEstimate: lead.isPreliminaryEstimate,
    });
    await updateLeadStatus(lead.id, 'converted', savedRecord.id);
    if (onConvertNavigate) {
      onConvertNavigate();
    } else {
      setAdminSection('proposal_builder');
    }
  };

  return (
    <div className="space-y-4">
      {user && !isAdmin && (
        <div className="bg-[#0078FF]/15 border border-[#0078FF]/55 rounded-xl p-4 text-xs text-[#4DA3FF]">
          Public website lead records contain customer contact PII and sync from Firestore only for
          the administrator account. Local test submissions still appear below.
        </div>
      )}

      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-extrabold text-slate-900">
            Incoming Website Quote Requests
          </h2>
          <p className="text-xs text-slate-500">
            Homeowners who submit the form on The House DR CNY website appear here for 1-click
            conversion into CRM customers and active estimates.
          </p>
        </div>

        <div className="flex items-center rounded-lg border border-slate-200 p-0.5 bg-slate-50 text-xs font-semibold">
          {(['all', 'new', 'contacted', 'converted', 'archived'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setFilter(st)}
              className={`px-2.5 py-1.5 rounded-md capitalize cursor-pointer ${
                filter === st
                  ? 'bg-white text-slate-900 shadow-xs font-bold'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-2">
          <Inbox className="h-8 w-8 text-slate-300 mx-auto" />
          <div className="text-sm font-bold text-slate-800">No quote requests in this view</div>
          <p className="text-xs text-slate-500">
            Test the public quote form on The House DR CNY website to see leads stream in here.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {filtered.map((lead) => (
            <div
              key={lead.id}
              className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-5"
            >
              <div className="space-y-2 flex-1">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="text-sm font-extrabold text-slate-900">{lead.name}</span>
                  <span className="text-xs font-bold text-[#4DA3FF]">{lead.serviceType}</span>
                  {lead.renovationProjectType && (
                    <span className="text-xs font-semibold text-slate-600">
                      ({lead.renovationProjectType})
                    </span>
                  )}
                  <span className="text-xs text-slate-400">· {lead.createdAtLabel}</span>
                  <span className="text-xs font-semibold text-slate-500">
                    ·{' '}
                    {lead.leadSource === 'save_pdf' || lead.leadSource === 'print_pdf'
                      ? 'Email Gate · Saved/Printed PDF'
                      : lead.leadSource === 'forward_estimate'
                        ? 'Email Gate · Forwarded Estimate'
                        : 'Website Quote Form'}
                  </span>
                  {lead.status !== 'converted' && (
                    <span className="text-[11px] font-bold text-[#4DA3FF] bg-[#0078FF]/15 border border-[#0078FF]/55 rounded px-2 py-0.5">
                      Preliminary Estimate · Pending Review
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-slate-600">
                  {lead.phone && <span className="font-mono">{lead.phone}</span>}
                  <span>{lead.email}</span>
                  {lead.communicationOptIn && (
                    <span className="text-[#4DA3FF] font-semibold">Email comms opted in</span>
                  )}
                  {lead.address && <span>{lead.address}</span>}
                  {lead.timeline && <span>Timeline: {lead.timeline}</span>}
                </div>
                {lead.ballparkLow != null && lead.ballparkHigh != null && (
                  <div className="text-xs font-mono font-bold text-slate-800 bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5 inline-block tabular-nums">
                    Preliminary Customer Range: {EstimatorEngine.formatMoney(lead.ballparkLow, cur)} –{' '}
                    {EstimatorEngine.formatMoney(lead.ballparkHigh, cur)}
                    {lead.estimatedSqFt ? ` (${lead.estimatedSqFt} SF)` : ''}
                  </div>
                )}
                {lead.measurementsSummary && (
                  <div className="text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
                    <span className="font-bold text-slate-900">Measurements: </span>
                    {lead.measurementsSummary}
                  </div>
                )}
                {lead.projectCondition && (
                  <div className="text-xs text-slate-600">
                    <span className="font-bold text-slate-800">Reported Condition: </span>
                    {lead.projectCondition}
                  </div>
                )}
                <p className="text-xs text-slate-700 leading-relaxed">{lead.scopeDescription}</p>
                {lead.additionalNotes && (
                  <p className="text-xs text-slate-600 italic">
                    Notes: {lead.additionalNotes}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <a
                  href={`mailto:${encodeURIComponent(lead.email)}?subject=${encodeURIComponent(`Your Preliminary ${lead.serviceType} Estimate`)}`}
                  className="px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold"
                >
                  Email Client
                </a>
                <select
                  value={lead.status}
                  onChange={(e) =>
                    void updateLeadStatus(lead.id, e.target.value as QuoteRequestStatus)
                  }
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-bold uppercase text-slate-700 cursor-pointer"
                >
                  <option value="new">New</option>
                  <option value="contacted">Contacted</option>
                  <option value="converted">Converted</option>
                  <option value="archived">Archived</option>
                </select>

                <button
                  type="button"
                  onClick={() => void handleConvert(lead)}
                  className="px-3.5 py-2 rounded-lg bg-[#0078FF] hover:bg-[#0078FF] text-white text-xs font-bold cursor-pointer"
                >
                  Convert to Estimate
                </button>

                <button
                  type="button"
                  onClick={() => void deleteLead(lead.id)}
                  className="p-2 rounded-lg border border-slate-200 text-slate-400 hover:text-[#E6E6E6] cursor-pointer"
                  title="Delete Lead"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
