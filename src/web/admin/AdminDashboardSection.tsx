import React, { useMemo } from 'react';
import {
  ArrowUpRight,
  Clock,
  Cloud,
  DollarSign,
  FileCheck2,
  Inbox,
  Plus,
  Ruler,
  Smartphone,
  TrendingUp,
  Users,
} from 'lucide-react';
import { useCloudPlatform } from '../../context/CloudPlatformContext';
import { useEstimator } from '../../context/EstimatorContext';
import { EstimatorEngine } from '../../domain/estimatorEngine';
import { DocumentType, ProposalStatus } from '../../types/models';

export const AdminDashboardSection: React.FC = () => {
  const {
    setAdminSection,
    setMode,
    timeEntries,
    expenses,
    quoteRequests,
    sharedProposals,
    user,
    signIn,
    authBusy,
  } = useCloudPlatform();
  const {
    savedProposals,
    customers,
    settings,
    startNewProposal,
    loadSavedProposal,
    openPdfPreview,
    printSavedProposal,
    cloudSyncState,
    syncLocalDataToCloud,
  } = useEstimator();

  const cur = settings.currencySymbol || '$';

  const metrics = useMemo(() => {
    const approvedRevenue = savedProposals
      .filter((p) => p.status === ProposalStatus.APPROVED)
      .reduce((sum, p) => sum + (p.total || 0), 0);

    const openPipeline = savedProposals
      .filter((p) => p.status === ProposalStatus.DRAFT || p.status === ProposalStatus.SENT)
      .reduce((sum, p) => sum + (p.total || 0), 0);

    const directExpenses = expenses.reduce((sum, e) => sum + (e.amount || 0), 0);
    const laborCost = timeEntries.reduce((sum, t) => sum + (t.laborCost || 0), 0);
    const totalCosts = directExpenses + laborCost;
    const netProfit = approvedRevenue - totalCosts;
    const marginPct = approvedRevenue > 0 ? Math.round((netProfit / approvedRevenue) * 100) : 0;

    const totalHours = timeEntries.reduce((sum, t) => sum + (t.hours || 0), 0);
    const newLeadsCount = quoteRequests.filter((l) => l.status === 'new').length;
    const decided = savedProposals.filter(
      (p) => p.status === ProposalStatus.APPROVED || p.status === ProposalStatus.DECLINED
    );
    const winRate =
      decided.length > 0
        ? Math.round(
            (decided.filter((p) => p.status === ProposalStatus.APPROVED).length / decided.length) *
              100
          )
        : 0;

    return {
      approvedRevenue,
      openPipeline,
      totalCosts,
      directExpenses,
      laborCost,
      netProfit,
      marginPct,
      totalHours,
      newLeadsCount,
      winRate,
    };
  }, [savedProposals, expenses, timeEntries, quoteRequests]);

  const recentDocs = savedProposals.slice(0, 6);
  const recentLeads = quoteRequests.slice(0, 4);

  return (
    <div className="space-y-6">
      {/* Cloud Sync Banner if not signed in yet */}
      {!user && (
        <div className="bg-slate-900 text-white rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border border-slate-800">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#4DA3FF]">
              <Cloud className="h-4 w-4" />
              <span>Local Preview Mode</span>
            </div>
            <p className="text-sm text-slate-200">
              Sign in with your Google contractor account to sync estimates, leads, crew hours, and
              price book changes across the Website Portal and Field App in real time.
            </p>
          </div>
          <button
            type="button"
            disabled={authBusy}
            onClick={() => void signIn()}
            className="px-4 py-2.5 rounded-lg bg-[#0078FF] hover:bg-[#0078FF] text-white text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer"
          >
            {authBusy ? 'Connecting...' : 'Sign In with Google'}
          </button>
        </div>
      )}

      {/* Executive KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="thdr-top-card bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Approved Revenue</span>
            <DollarSign className="h-4 w-4 text-[#4DA3FF]" />
          </div>
          <div className="font-mono text-2xl font-extrabold text-slate-900 tabular-nums mt-2">
            {EstimatorEngine.formatMoney(metrics.approvedRevenue, cur)}
          </div>
          <div className="mt-2 flex items-center justify-between text-xs">
            <span className="text-slate-500">Win rate</span>
            <span className="font-mono font-bold text-[#4DA3FF] tabular-nums">
              {metrics.winRate}%
            </span>
          </div>
        </div>

        <div className="thdr-top-card bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Expenses & Crew Labor</span>
            <TrendingUp className="h-4 w-4 text-[#E6E6E6]" />
          </div>
          <div className="font-mono text-2xl font-extrabold text-slate-900 tabular-nums mt-2">
            {EstimatorEngine.formatMoney(metrics.totalCosts, cur)}
          </div>
          <div className="mt-2 flex items-center justify-between text-xs">
            <span className="text-slate-500">Net Profit ({metrics.marginPct}%)</span>
            <span
              className={`font-mono font-bold tabular-nums ${
                metrics.netProfit >= 0 ? 'text-[#4DA3FF]' : 'text-[#E6E6E6]'
              }`}
            >
              {EstimatorEngine.formatMoney(metrics.netProfit, cur)}
            </span>
          </div>
        </div>

        <div className="thdr-top-card bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Open Pipeline</span>
            <FileCheck2 className="h-4 w-4 text-[#4DA3FF]" />
          </div>
          <div className="font-mono text-2xl font-extrabold text-slate-900 tabular-nums mt-2">
            {EstimatorEngine.formatMoney(metrics.openPipeline, cur)}
          </div>
          <div className="mt-2 flex items-center justify-between text-xs">
            <span className="text-slate-500">Saved docs / Shared links</span>
            <span className="font-mono font-bold text-slate-800 tabular-nums">
              {savedProposals.length} / {sharedProposals.length}
            </span>
          </div>
        </div>

        <div className="thdr-top-card bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Crew Hours & Leads</span>
            <Clock className="h-4 w-4 text-slate-700" />
          </div>
          <div className="font-mono text-2xl font-extrabold text-slate-900 tabular-nums mt-2">
            {metrics.totalHours.toFixed(1)} hrs
          </div>
          <div className="mt-2 flex items-center justify-between text-xs">
            <span className="text-slate-500">CRM Clients · New Leads</span>
            <span className="font-mono font-bold text-[#4DA3FF] tabular-nums">
              {customers.length} · {metrics.newLeadsCount} new
            </span>
          </div>
        </div>
      </div>

      {/* Quick Action Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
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
          <button
            type="button"
            onClick={() => setMode('field_app')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer"
          >
            <Smartphone className="h-3.5 w-3.5 text-[#4DA3FF]" />
            Open Streamlined Field App
          </button>
          <button
            type="button"
            onClick={() => setAdminSection('time_management')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold cursor-pointer"
          >
            <Clock className="h-3.5 w-3.5" />
            Log Crew Hours
          </button>
          <button
            type="button"
            onClick={() => setAdminSection('reports')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold cursor-pointer"
          >
            <TrendingUp className="h-3.5 w-3.5" />
            View Reports & Expenses
          </button>
        </div>

        {user && (
          <button
            type="button"
            onClick={() => void syncLocalDataToCloud()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-semibold cursor-pointer"
          >
            <Cloud className="h-3.5 w-3.5 text-[#4DA3FF]" />
            {cloudSyncState === 'syncing' ? 'Syncing...' : 'Push Local Records to Cloud'}
          </button>
        )}
      </div>

      {/* Main Split: Recent Estimates/Proposals + Incoming Website Leads */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-8 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-extrabold text-slate-900">
                Recent Estimates & Proposals
              </h2>
              <p className="text-xs text-slate-500">
                Quick estimates saved from the Field App sync here automatically for full editing.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setAdminSection('proposals')}
              className="inline-flex items-center gap-1 text-xs font-bold text-[#4DA3FF] hover:text-[#4DA3FF] cursor-pointer"
            >
              View All
              <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {recentDocs.length === 0 ? (
            <div className="p-8 text-center space-y-3">
              <Ruler className="h-8 w-8 text-slate-300 mx-auto" />
              <div className="text-sm font-bold text-slate-800">No proposals or estimates saved yet</div>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">
                Start a quick walk-through takeoff in the Field App or build a full itemized
                proposal right here in the Web Admin Suite.
              </p>
              <button
                type="button"
                onClick={() => {
                  startNewProposal(null);
                  setAdminSection('proposal_builder');
                }}
                className="px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-bold cursor-pointer"
              >
                Create First Proposal
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-500 font-bold uppercase tracking-wider">
                    <th className="py-2.5 px-4">Project / Client</th>
                    <th className="py-2.5 px-3">Type</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3 text-right">Total</th>
                    <th className="py-2.5 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {recentDocs.map((doc) => (
                    <tr key={doc.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-900">{doc.project}</div>
                        <div className="text-slate-500">{doc.customer} · {doc.date}</div>
                      </td>
                      <td className="py-3 px-3 capitalize font-semibold text-slate-700">
                        {doc.docType === DocumentType.PROPOSAL ? 'Proposal' : 'Estimate'}
                      </td>
                      <td className="py-3 px-3">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded font-bold uppercase text-[10px] ${
                            doc.status === ProposalStatus.APPROVED
                              ? 'bg-[#0078FF]/15 text-[#4DA3FF] border border-[#0078FF]/55'
                              : doc.status === ProposalStatus.SENT
                                ? 'bg-[#0078FF]/15 text-[#4DA3FF] border border-[#0078FF]/55'
                                : doc.status === ProposalStatus.DECLINED
                                  ? 'bg-[#10284B]/80 text-[#E6E6E6] border border-[#4DA3FF]/55'
                                  : 'bg-slate-100 text-slate-700 border border-slate-200'
                          }`}
                        >
                          {doc.status}
                        </span>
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
                          className="text-[#4DA3FF] hover:text-[#4DA3FF] font-bold cursor-pointer"
                        >
                          Refine
                        </button>
                        <button
                          type="button"
                          onClick={() => printSavedProposal(doc)}
                          className="text-slate-600 hover:text-slate-900 font-semibold cursor-pointer"
                        >
                          PDF
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="xl:col-span-4 bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Inbox className="h-4 w-4 text-[#4DA3FF]" />
              <h2 className="text-sm font-extrabold text-slate-900">Website Quote Leads</h2>
            </div>
            <button
              type="button"
              onClick={() => setAdminSection('leads')}
              className="text-xs font-bold text-[#4DA3FF] hover:text-[#4DA3FF] cursor-pointer"
            >
              Manage
            </button>
          </div>

          <div className="divide-y divide-slate-100 flex-1">
            {recentLeads.length === 0 ? (
              <div className="p-6 text-center space-y-2">
                <Users className="h-7 w-7 text-slate-300 mx-auto" />
                <p className="text-xs font-semibold text-slate-700">No website quote leads yet</p>
                <p className="text-xs text-slate-500">
                  Homeowner submissions from The House DR CNY website appear here immediately.
                </p>
              </div>
            ) : (
              recentLeads.map((lead) => (
                <div key={lead.id} className="p-4 space-y-1.5 hover:bg-slate-50/70">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-900 truncate">{lead.name}</span>
                    <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-[#0078FF]/15 text-[#4DA3FF] border border-[#0078FF]/55">
                      {lead.status}
                    </span>
                  </div>
                  <div className="text-xs text-slate-600 font-semibold">{lead.serviceType}</div>
                  <p className="text-xs text-slate-500 line-clamp-2">{lead.scopeDescription}</p>
                </div>
              ))
            )}
          </div>

          <div className="p-3 border-t border-slate-100 bg-slate-50">
            <button
              type="button"
              onClick={() => openPdfPreview()}
              className="w-full py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 cursor-pointer"
            >
              Preview Active Draft PDF
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
