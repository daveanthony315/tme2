import React, { useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Edit3,
  ExternalLink,
  MailCheck,
  Save,
  Sparkles,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import { useCloudPlatform } from '../../context/CloudPlatformContext';
import { useEstimator } from '../../context/EstimatorContext';
import {
  LicenseStatus,
  SubscriptionApplicationRecord,
  SubscriptionApplicationStatus,
  SubscriptionBillingCycle,
  SubscriptionPlanTier,
} from '../../types/cloudModels';
import { ConfirmActionDialog } from '../../components/CommonComponents';

interface SubscriptionApprovalsQueueProps {
  onOpenTenantSurface: (tenantId: string, surface: 'public_site' | 'web_admin' | 'field_app') => void;
}

export const SubscriptionApprovalsQueue: React.FC<SubscriptionApprovalsQueueProps> = ({
  onOpenTenantSurface,
}) => {
  const {
    subscriptionApplications,
    masterTemplates,
    buildSubscribeMarketingUrl,
    setMode,
    updateSubscriptionApplication,
    approveSubscriptionApplication,
    rejectSubscriptionApplication,
    deleteSubscriptionApplication,
  } = useCloudPlatform();
  const { showSnackbar } = useEstimator();

  const [filterStatus, setFilterStatus] = useState<'all' | SubscriptionApplicationStatus>('pending');
  const [copiedUrl, setCopiedUrl] = useState(false);

  // Approve workflow state
  const [approvingAppId, setApprovingAppId] = useState<string | null>(null);
  const [approvePlanTier, setApprovePlanTier] = useState<SubscriptionPlanTier>('pro');
  const [approveStatus, setApproveStatus] = useState<LicenseStatus>('active');
  const [approveSeats, setApproveSeats] = useState('10');
  const [approveTemplateId, setApproveTemplateId] = useState<string>(
    masterTemplates[0]?.id || 'blueprint_nightfall'
  );
  const [approveOwnerNotes, setApproveOwnerNotes] = useState('');
  const [busyActionId, setBusyActionId] = useState<string | null>(null);

  // Reject workflow state
  const [rejectingAppId, setRejectingAppId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  // Inline Edit workflow state
  const [editingAppId, setEditingAppId] = useState<string | null>(null);
  const [editCompany, setEditCompany] = useState('');
  const [editContact, setEditContact] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editArea, setEditArea] = useState('');
  const [editDomain, setEditDomain] = useState('');
  const [editTier, setEditTier] = useState<SubscriptionPlanTier>('pro');
  const [editCycle, setEditCycle] = useState<SubscriptionBillingCycle>('monthly');
  const [editSeats, setEditSeats] = useState('10');
  const [editNotes, setEditNotes] = useState('');
  const [editOwnerNotes, setEditOwnerNotes] = useState('');

  // Confirm delete dialog
  const [pendingDeleteApp, setPendingDeleteApp] = useState<SubscriptionApplicationRecord | null>(
    null
  );

  const counts = useMemo(() => {
    let pending = 0;
    let approved = 0;
    let rejected = 0;
    subscriptionApplications.forEach((a) => {
      if (a.status === 'pending') pending++;
      else if (a.status === 'approved') approved++;
      else rejected++;
    });
    return { pending, approved, rejected, all: subscriptionApplications.length };
  }, [subscriptionApplications]);

  const visibleApps = useMemo(() => {
    if (filterStatus === 'all') return subscriptionApplications;
    return subscriptionApplications.filter((a) => a.status === filterStatus);
  }, [subscriptionApplications, filterStatus]);

  const marketingUrl = buildSubscribeMarketingUrl();

  const handleCopyMarketingLink = async () => {
    try {
      await navigator.clipboard.writeText(marketingUrl);
      setCopiedUrl(true);
      showSnackbar('Copied public subscription marketing link');
      window.setTimeout(() => setCopiedUrl(false), 2400);
    } catch {
      showSnackbar(`Share link: ${marketingUrl}`);
    }
  };

  const openApprovePanel = (app: SubscriptionApplicationRecord) => {
    setRejectingAppId(null);
    setEditingAppId(null);
    setApprovingAppId(app.id);
    setApprovePlanTier(app.planTier);
    setApproveStatus('active');
    setApproveSeats(String(app.requestedSeats || 5));
    setApproveTemplateId(masterTemplates[0]?.id || 'blueprint_nightfall');
    setApproveOwnerNotes(app.ownerNotes || '');
  };

  const openRejectPanel = (app: SubscriptionApplicationRecord) => {
    setApprovingAppId(null);
    setEditingAppId(null);
    setRejectingAppId(app.id);
    setRejectReason(app.ownerNotes || '');
  };

  const openEditPanel = (app: SubscriptionApplicationRecord) => {
    setApprovingAppId(null);
    setRejectingAppId(null);
    setEditingAppId(app.id);
    setEditCompany(app.companyName);
    setEditContact(app.contactName);
    setEditPhone(app.phone);
    setEditArea(app.serviceArea);
    setEditDomain(app.desiredDomain);
    setEditTier(app.planTier);
    setEditCycle(app.billingCycle);
    setEditSeats(String(app.requestedSeats));
    setEditNotes(app.notes);
    setEditOwnerNotes(app.ownerNotes);
  };

  const handleConfirmApprove = async (app: SubscriptionApplicationRecord) => {
    setBusyActionId(app.id);
    try {
      const tenant = await approveSubscriptionApplication(app.id, {
        planTier: approvePlanTier,
        licenseStatus: approveStatus,
        seatLimit: Number(approveSeats) || app.requestedSeats || 5,
        templateId: approveTemplateId,
        ownerNotes: approveOwnerNotes.trim(),
      });
      setApprovingAppId(null);
      showSnackbar(
        `Approved "${tenant.companyName}" — workspace provisioned and ${app.applicantEmail} activated as Contractor Admin.`
      );
    } catch (err) {
      showSnackbar(err instanceof Error ? err.message : 'Unable to approve application.');
    } finally {
      setBusyActionId(null);
    }
  };

  const handleConfirmReject = async (app: SubscriptionApplicationRecord) => {
    setBusyActionId(app.id);
    try {
      await rejectSubscriptionApplication(
        app.id,
        rejectReason.trim() || 'Application declined by Platform Owner.'
      );
      setRejectingAppId(null);
      showSnackbar(`Declined subscription application for "${app.companyName}".`);
    } catch (err) {
      showSnackbar(err instanceof Error ? err.message : 'Unable to decline application.');
    } finally {
      setBusyActionId(null);
    }
  };

  const handleSaveEdit = async (e: React.FormEvent, app: SubscriptionApplicationRecord) => {
    e.preventDefault();
    setBusyActionId(app.id);
    try {
      await updateSubscriptionApplication(app.id, {
        companyName: editCompany.trim(),
        contactName: editContact.trim(),
        phone: editPhone.trim(),
        serviceArea: editArea.trim(),
        desiredDomain: editDomain.trim(),
        planTier: editTier,
        billingCycle: editCycle,
        requestedSeats: Number(editSeats) || 5,
        notes: editNotes.trim(),
        ownerNotes: editOwnerNotes.trim(),
      });
      setEditingAppId(null);
      showSnackbar(`Saved changes to "${editCompany.trim() || app.companyName}" application.`);
    } catch (err) {
      showSnackbar(err instanceof Error ? err.message : 'Unable to update application.');
    } finally {
      setBusyActionId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!pendingDeleteApp) return;
    const target = pendingDeleteApp;
    setPendingDeleteApp(null);
    setBusyActionId(target.id);
    try {
      await deleteSubscriptionApplication(target.id);
      showSnackbar(`Deleted subscription application for "${target.companyName}".`);
    } catch (err) {
      showSnackbar(err instanceof Error ? err.message : 'Unable to delete application.');
    } finally {
      setBusyActionId(null);
    }
  };

  const glassCardCls = 'thdr-top-card rounded-[10px] p-5 sm:p-6 shadow-lg';
  const inputCls =
    'w-full rounded-[8px] border border-[#2A4E7D] bg-[#08172E]/85 px-3 py-2 text-xs text-white placeholder:text-[#9BB4D4] focus:outline-none focus:border-[#0078FF]';

  return (
    <div className="space-y-4">
      {/* Subscriber Marketing & Sales Link Banner */}
      <div className={`${glassCardCls} flex flex-col lg:flex-row lg:items-center justify-between gap-4`}>
        <div className="space-y-1 min-w-0">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-[0.18em] text-[#4DA3FF]">
            <Sparkles className="h-3.5 w-3.5" />
            <span>Subscriber Marketing &amp; Sales Portal</span>
          </div>
          <h2 className="text-sm sm:text-base font-extrabold text-white">
            Market &amp; Sell Subscriptions with Verified Google Email Onboarding
          </h2>
          <p className="text-xs text-[#E6E6E6]/80">
            Share your subscription page with contractors. Applicants authenticate their email via Google, pick a plan, and arrive below for your approval, editing, or removal.
          </p>
          <div className="pt-1 font-mono text-[11px] text-[#7CC0FF] truncate">
            {marketingUrl}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void handleCopyMarketingLink()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[8px] thdr-btn-electric text-xs font-bold cursor-pointer"
          >
            {copiedUrl ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            {copiedUrl ? 'Copied Link' : 'Copy Marketing Link'}
          </button>
          <button
            type="button"
            onClick={() => setMode('subscribe')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[8px] thdr-btn-steel text-xs font-bold cursor-pointer"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            Preview Subscription Page
          </button>
        </div>
      </div>

      {/* Subscription Applications Queue */}
      <div className={`${glassCardCls} p-0 overflow-hidden`}>
        <div className="px-5 py-3.5 border-b border-sky-200/20 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-xs sm:text-sm font-extrabold uppercase tracking-wider text-white flex items-center gap-2">
              <MailCheck className="h-4 w-4 text-[#0078FF]" />
              <span>Google-Verified Subscription Applications</span>
              {counts.pending > 0 && (
                <span className="px-2 py-0.5 rounded-[4px] bg-[#0078FF] text-white font-mono text-[10px] font-extrabold">
                  {counts.pending} pending
                </span>
              )}
            </h3>
            <p className="text-[11px] text-[#E6E6E6]/75 mt-0.5">
              Approve applications to automatically provision an isolated workspace and activate the applicant&apos;s Google email as Contractor Admin.
            </p>
          </div>

          <div className="inline-flex items-center rounded-[8px] border border-[#2A4E7D] bg-[#08172E]/80 p-0.5 text-[11px] font-bold">
            {(
              [
                ['pending', `Pending (${counts.pending})`],
                ['approved', `Approved (${counts.approved})`],
                ['rejected', `Declined (${counts.rejected})`],
                ['all', `All (${counts.all})`],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setFilterStatus(key)}
                className={`px-2.5 py-1 rounded-[6px] border cursor-pointer transition-all ${
                  filterStatus === key
                    ? 'thdr-tab-electric'
                    : 'border-transparent text-[#E6E6E6]/80 hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {visibleApps.length === 0 ? (
          <div className="p-6 text-center text-xs text-[#E6E6E6]/75">
            {filterStatus === 'pending'
              ? 'No pending subscription applications right now. Copy and share your marketing link above to onboard new contractor subscribers.'
              : 'No subscription applications in this filter.'}
          </div>
        ) : (
          <div className="divide-y divide-sky-200/15">
            {visibleApps.map((app) => {
              const isApproving = approvingAppId === app.id;
              const isRejecting = rejectingAppId === app.id;
              const isEditing = editingAppId === app.id;
              const isBusy = busyActionId === app.id;

              return (
                <div key={app.id} className="p-4 sm:p-5 space-y-3 hover:bg-white/[0.02]">
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-extrabold text-white">{app.companyName}</span>
                        <span className="px-2 py-0.5 rounded-[4px] border border-[#0078FF]/70 bg-[#0078FF]/20 text-[10px] font-extrabold uppercase tracking-wider text-white">
                          {app.status}
                        </span>
                        <span className="text-[11px] font-bold uppercase tracking-wider text-[#7CC0FF]">
                          {app.planTier} · {app.billingCycle} · {app.requestedSeats} seats
                        </span>
                      </div>

                      <div className="text-xs text-[#E6E6E6]/85 flex flex-wrap items-center gap-x-3 gap-y-1">
                        <span className="font-semibold text-white">{app.contactName}</span>
                        <span className="font-mono text-[#7CC0FF] inline-flex items-center gap-1">
                          <MailCheck className="h-3 w-3" />
                          {app.applicantEmail}
                        </span>
                        {app.phone && <span className="font-mono">{app.phone}</span>}
                        {app.serviceArea && <span>{app.serviceArea}</span>}
                        {app.desiredDomain && (
                          <span className="font-mono">Domain: {app.desiredDomain}</span>
                        )}
                        {app.createdAtLabel && (
                          <span className="inline-flex items-center gap-1 text-[#9BB4D4]">
                            <Clock className="h-3 w-3" />
                            {app.createdAtLabel}
                          </span>
                        )}
                      </div>

                      {app.notes && (
                        <p className="text-xs text-[#E6E6E6]/80 pt-0.5">
                          <span className="font-bold text-[#9EC8FF] mr-1.5">Applicant Notes:</span>
                          {app.notes}
                        </p>
                      )}
                      {app.ownerNotes && (
                        <p className="text-xs text-[#E6E6E6]/80">
                          <span className="font-bold text-[#4DA3FF] mr-1.5">Owner Note:</span>
                          {app.ownerNotes}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      {app.status === 'pending' && (
                        <>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              isApproving ? setApprovingAppId(null) : openApprovePanel(app)
                            }
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-[6px] thdr-btn-electric text-xs font-bold cursor-pointer disabled:opacity-50"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Approve
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              isRejecting ? setRejectingAppId(null) : openRejectPanel(app)
                            }
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-[6px] thdr-btn-steel text-xs font-bold cursor-pointer disabled:opacity-50"
                          >
                            <XCircle className="h-3.5 w-3.5" />
                            Decline
                          </button>
                        </>
                      )}

                      {app.status === 'approved' && app.approvedTenantId && (
                        <>
                          <button
                            type="button"
                            onClick={() => onOpenTenantSurface(app.approvedTenantId, 'web_admin')}
                            className="px-2.5 py-1.5 rounded-[6px] thdr-btn-electric text-xs font-bold cursor-pointer"
                          >
                            Open Admin
                          </button>
                          <button
                            type="button"
                            onClick={() => onOpenTenantSurface(app.approvedTenantId, 'public_site')}
                            className="px-2.5 py-1.5 rounded-[6px] thdr-btn-steel text-xs font-bold cursor-pointer"
                          >
                            Open Site
                          </button>
                        </>
                      )}

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => (isEditing ? setEditingAppId(null) : openEditPanel(app))}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[6px] border border-sky-200/25 hover:bg-white/10 text-xs font-bold text-white cursor-pointer"
                      >
                        <Edit3 className="h-3.5 w-3.5 text-[#4DA3FF]" />
                        {isEditing ? 'Close' : 'Edit'}
                      </button>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => setPendingDeleteApp(app)}
                        className="p-1.5 rounded-[6px] border border-sky-200/20 text-[#E6E6E6]/75 hover:text-white hover:bg-[#08172E] cursor-pointer"
                        title="Delete application permanently"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Inline Approve & Provision Drawer */}
                  {isApproving && (
                    <div className="p-4 rounded-[8px] border border-[#0078FF]/70 bg-[#08172E]/90 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-extrabold uppercase tracking-wider text-[#7CC0FF]">
                          Approve &amp; Provision Workspace for {app.companyName}
                        </span>
                        <button
                          type="button"
                          onClick={() => setApprovingAppId(null)}
                          className="text-xs text-[#E6E6E6]/80 hover:text-white cursor-pointer"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                        <label className="space-y-1 block">
                          <span className="text-[11px] font-bold text-[#9EC8FF]">Plan Tier</span>
                          <select
                            value={approvePlanTier}
                            onChange={(e) =>
                              setApprovePlanTier(e.target.value as SubscriptionPlanTier)
                            }
                            className={inputCls}
                          >
                            <option value="starter">Starter</option>
                            <option value="pro">Pro</option>
                            <option value="enterprise">Enterprise</option>
                          </select>
                        </label>
                        <label className="space-y-1 block">
                          <span className="text-[11px] font-bold text-[#9EC8FF]">
                            License Status
                          </span>
                          <select
                            value={approveStatus}
                            onChange={(e) => setApproveStatus(e.target.value as LicenseStatus)}
                            className={inputCls}
                          >
                            <option value="active">Active</option>
                            <option value="trial">Trial</option>
                          </select>
                        </label>
                        <label className="space-y-1 block">
                          <span className="text-[11px] font-bold text-[#9EC8FF]">Seat Limit</span>
                          <input
                            type="number"
                            min={1}
                            max={250}
                            value={approveSeats}
                            onChange={(e) => setApproveSeats(e.target.value)}
                            className={inputCls}
                          />
                        </label>
                        <label className="space-y-1 block">
                          <span className="text-[11px] font-bold text-[#9EC8FF]">
                            Branding Template
                          </span>
                          <select
                            value={approveTemplateId}
                            onChange={(e) => setApproveTemplateId(e.target.value)}
                            className={inputCls}
                          >
                            {masterTemplates.map((tpl) => (
                              <option key={tpl.id} value={tpl.id}>
                                {tpl.name}
                              </option>
                            ))}
                          </select>
                        </label>
                      </div>
                      <input
                        type="text"
                        maxLength={1000}
                        value={approveOwnerNotes}
                        onChange={(e) => setApproveOwnerNotes(e.target.value)}
                        placeholder="Optional approval / welcome note visible to the subscriber..."
                        className={inputCls}
                      />
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setApprovingAppId(null)}
                          className="px-3.5 py-1.5 rounded-[6px] thdr-btn-steel text-xs font-bold cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleConfirmApprove(app)}
                          className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-[6px] thdr-btn-electric text-xs font-bold cursor-pointer disabled:opacity-50"
                        >
                          <Check className="h-3.5 w-3.5" />
                          {isBusy ? 'Provisioning...' : 'Confirm Approve & Provision'}
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Inline Decline Drawer */}
                  {isRejecting && (
                    <div className="p-4 rounded-[8px] border border-[#E6E6E6]/45 bg-[#08172E]/90 space-y-3">
                      <div className="text-xs font-extrabold uppercase tracking-wider text-white">
                        Decline Application for {app.companyName}
                      </div>
                      <input
                        type="text"
                        maxLength={1000}
                        value={rejectReason}
                        onChange={(e) => setRejectReason(e.target.value)}
                        placeholder="Reason or note for the applicant (optional)..."
                        className={inputCls}
                      />
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setRejectingAppId(null)}
                          className="px-3.5 py-1.5 rounded-[6px] thdr-btn-steel text-xs font-bold cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleConfirmReject(app)}
                          className="px-4 py-1.5 rounded-[6px] thdr-btn-electric text-xs font-bold cursor-pointer disabled:opacity-50"
                        >
                          {isBusy ? 'Saving...' : 'Confirm Decline'}
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Inline Edit Application Form */}
                  {isEditing && (
                    <form
                      onSubmit={(e) => void handleSaveEdit(e, app)}
                      className="p-4 rounded-[8px] border border-[#2A4E7D] bg-[#08172E]/90 space-y-3"
                    >
                      <div className="text-xs font-extrabold uppercase tracking-wider text-[#7CC0FF]">
                        Edit Application Details
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                        <input
                          type="text"
                          required
                          value={editCompany}
                          onChange={(e) => setEditCompany(e.target.value)}
                          placeholder="Company Name"
                          className={inputCls}
                        />
                        <input
                          type="text"
                          required
                          value={editContact}
                          onChange={(e) => setEditContact(e.target.value)}
                          placeholder="Contact Name"
                          className={inputCls}
                        />
                        <input
                          type="text"
                          value={editPhone}
                          onChange={(e) => setEditPhone(e.target.value)}
                          placeholder="Phone"
                          className={inputCls}
                        />
                        <input
                          type="text"
                          value={editArea}
                          onChange={(e) => setEditArea(e.target.value)}
                          placeholder="Service Area"
                          className={inputCls}
                        />
                        <input
                          type="text"
                          value={editDomain}
                          onChange={(e) => setEditDomain(e.target.value)}
                          placeholder="Desired Custom Domain"
                          className={inputCls}
                        />
                        <div className="flex gap-2">
                          <select
                            value={editTier}
                            onChange={(e) => setEditTier(e.target.value as SubscriptionPlanTier)}
                            className={inputCls}
                          >
                            <option value="starter">Starter</option>
                            <option value="pro">Pro</option>
                            <option value="enterprise">Enterprise</option>
                          </select>
                          <select
                            value={editCycle}
                            onChange={(e) =>
                              setEditCycle(e.target.value as SubscriptionBillingCycle)
                            }
                            className={inputCls}
                          >
                            <option value="monthly">Monthly</option>
                            <option value="annual">Annual</option>
                          </select>
                        </div>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                        <input
                          type="number"
                          min={1}
                          max={250}
                          value={editSeats}
                          onChange={(e) => setEditSeats(e.target.value)}
                          placeholder="Seats"
                          className={inputCls}
                        />
                        <input
                          type="text"
                          value={editNotes}
                          onChange={(e) => setEditNotes(e.target.value)}
                          placeholder="Applicant Notes"
                          className={`${inputCls} sm:col-span-3`}
                        />
                      </div>
                      <input
                        type="text"
                        value={editOwnerNotes}
                        onChange={(e) => setEditOwnerNotes(e.target.value)}
                        placeholder="Owner Review Note"
                        className={inputCls}
                      />
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingAppId(null)}
                          className="px-3.5 py-1.5 rounded-[6px] thdr-btn-steel text-xs font-bold cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          disabled={isBusy}
                          className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-[6px] thdr-btn-electric text-xs font-bold cursor-pointer disabled:opacity-50"
                        >
                          <Save className="h-3.5 w-3.5" />
                          {isBusy ? 'Saving...' : 'Save Application'}
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {pendingDeleteApp && (
        <ConfirmActionDialog
          title={`Delete Application "${pendingDeleteApp.companyName}"?`}
          message={`Permanently delete the subscription application submitted by ${pendingDeleteApp.applicantEmail}? This cannot be undone.`}
          confirmText="Delete Application"
          danger
          onConfirm={() => void handleConfirmDelete()}
          onDismiss={() => setPendingDeleteApp(null)}
        />
      )}
    </div>
  );
};
