import React, { useMemo, useState } from 'react';
import {
  Bell,
  Building2,
  Check,
  CheckCheck,
  CheckCircle2,
  Clock,
  Edit3,
  ExternalLink,
  Mail,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import { useCloudPlatform } from '../../context/CloudPlatformContext';
import { useEstimator } from '../../context/EstimatorContext';
import {
  FOUNDING_TENANT_ID,
  LicensePlanTier,
  LicenseStatus,
  NotificationCategory,
  NotificationSourceSurface,
  PENDING_ONBOARDING_TENANT_ID,
  PlatformNotificationRecord,
  RegistrationCommCategory,
  SUBSCRIPTION_PLAN_CATALOG,
  SubscriptionApplicationRecord,
  SubscriptionBillingCycle,
  SubscriptionPlanTier,
  TenantRecord,
} from '../../types/cloudModels';

type FilterBucket = 'all' | 'unread' | 'subscribers' | 'customers' | 'crew';

interface NotificationCenterPanelProps {
  viewerRole: 'owner' | 'tenant_admin' | 'field_employee';
  onNavigateOwnerSection?: (section: any) => void;
  onNavigateAdminSection?: (section: any) => void;
  onNavigateFieldRoute?: (route: any) => void;
}

const SOURCE_LABELS: Record<NotificationSourceSurface, string> = {
  customer_website: 'Customer Website',
  client_proposal: 'Client Proposal',
  potential_subscriber: 'Potential Subscriber',
  field_app: 'Field Crew App',
  subscriber_admin: 'Subscriber Portal',
  system_owner: 'Platform System',
};

const CATEGORY_LABELS: Record<NotificationCategory, string> = {
  quote_lead: 'Quote Request',
  preliminary_estimate: 'Customer Estimate',
  proposal_response: 'Proposal Decision',
  subscription_application: 'New Application',
  subscriber_update: 'Subscriber Update',
  registration_email: 'Registration Email',
  crew_message: 'Crew Message',
  crew_checklist: 'Job Checklist',
  time_entry: 'Time Log',
  invite_claimed: 'Invite Claimed',
};

const inputCls =
  'w-full rounded-lg border border-sky-200/25 bg-[#08172E]/80 px-3 py-2 text-xs text-white placeholder-sky-200/45 focus:outline-none focus:ring-2 focus:ring-[#0078FF]';

export const NotificationCenterPanel: React.FC<NotificationCenterPanelProps> = ({
  viewerRole,
  onNavigateOwnerSection,
  onNavigateAdminSection,
  onNavigateFieldRoute,
}) => {
  const {
    notifications,
    unreadNotificationCount,
    markNotificationStatus,
    markAllNotificationsRead,
    deleteNotification,
    tenants,
    masterTemplates,
    subscriptionApplications,
    approveSubscriptionApplication,
    rejectSubscriptionApplication,
    updateSubscriptionApplication,
    updateTenant,
    sendRegistrationComm,
    switchActiveTenant,
    openClientProposal,
  } = useCloudPlatform();
  const { showSnackbar } = useEstimator();

  const [bucket, setBucket] = useState<FilterBucket>('all');
  const [tenantFilter, setTenantFilter] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState('');

  // Inline Owner interactive drawers keyed by notification ID
  const [expandedAction, setExpandedAction] = useState<{
    notifId: string;
    mode: 'approve' | 'edit_app' | 'edit_tenant' | 'decline' | 'email';
  } | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Approve draft
  const [approvePlan, setApprovePlan] = useState<SubscriptionPlanTier>('pro');
  const [approveStatus, setApproveStatus] = useState<LicenseStatus>('active');
  const [approveSeats, setApproveSeats] = useState<number>(10);
  const [approveTemplate, setApproveTemplate] = useState<string>('blueprint_nightfall');
  const [approveNotes, setApproveNotes] = useState<string>('');

  // Edit Application draft
  const [appDraft, setAppDraft] = useState<Partial<SubscriptionApplicationRecord>>({});

  // Edit Tenant draft
  const [tenantDraft, setTenantDraft] = useState<Partial<TenantRecord>>({});

  // Decline draft
  const [declineNotes, setDeclineNotes] = useState('');

  // Email draft
  const [emailTo, setEmailTo] = useState('');
  const [emailCategory, setEmailCategory] = useState<RegistrationCommCategory>('registration');
  const [emailSubject, setEmailSubject] = useState('');
  const [emailBody, setEmailBody] = useState('');

  const scope: 'platform' | 'tenant' = viewerRole === 'owner' ? 'platform' : 'tenant';
  const pendingAppsCount = useMemo(
    () => subscriptionApplications.filter((a) => a.status === 'pending').length,
    [subscriptionApplications]
  );

  const filteredNotifications = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return notifications.filter((n) => {
      if (bucket === 'unread' && n.status !== 'unread') return false;
      if (
        bucket === 'subscribers' &&
        !['subscription_application', 'subscriber_update', 'registration_email', 'invite_claimed'].includes(
          n.category
        )
      ) {
        return false;
      }
      if (
        bucket === 'customers' &&
        !['quote_lead', 'preliminary_estimate', 'proposal_response'].includes(n.category)
      ) {
        return false;
      }
      if (
        bucket === 'crew' &&
        !['crew_message', 'crew_checklist', 'time_entry', 'invite_claimed'].includes(n.category)
      ) {
        return false;
      }
      if (viewerRole === 'owner' && tenantFilter !== 'all' && n.tenantId !== tenantFilter) {
        return false;
      }
      if (q) {
        const hay = `${n.title} ${n.message} ${n.companyName} ${n.actorName} ${n.actorEmail} ${n.category} ${n.sourceSurface}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [notifications, bucket, tenantFilter, searchTerm, viewerRole]);

  const bucketCounts = useMemo(
    () => ({
      all: notifications.length,
      unread: unreadNotificationCount,
      subscribers: notifications.filter((n) =>
        ['subscription_application', 'subscriber_update', 'registration_email', 'invite_claimed'].includes(
          n.category
        )
      ).length,
      customers: notifications.filter((n) =>
        ['quote_lead', 'preliminary_estimate', 'proposal_response'].includes(n.category)
      ).length,
      crew: notifications.filter((n) =>
        ['crew_message', 'crew_checklist', 'time_entry', 'invite_claimed'].includes(n.category)
      ).length,
    }),
    [notifications, unreadNotificationCount]
  );

  const openApproveForm = (notifId: string, app: SubscriptionApplicationRecord) => {
    setApprovePlan(app.planTier);
    setApproveStatus('active');
    setApproveSeats(app.requestedSeats || 10);
    setApproveTemplate(masterTemplates[0]?.id || 'blueprint_nightfall');
    setApproveNotes(app.ownerNotes || '');
    setExpandedAction({ notifId, mode: 'approve' });
  };

  const openEditAppForm = (notifId: string, app: SubscriptionApplicationRecord) => {
    setAppDraft({
      contactName: app.contactName,
      companyName: app.companyName,
      phone: app.phone,
      serviceArea: app.serviceArea,
      desiredDomain: app.desiredDomain,
      planTier: app.planTier,
      billingCycle: app.billingCycle,
      requestedSeats: app.requestedSeats,
      notes: app.notes,
      ownerNotes: app.ownerNotes,
    });
    setExpandedAction({ notifId, mode: 'edit_app' });
  };

  const openEditTenantForm = (notifId: string, tenant: TenantRecord) => {
    setTenantDraft({
      companyName: tenant.companyName,
      ownerEmail: tenant.ownerEmail,
      primaryDomain: tenant.primaryDomain,
      planTier: tenant.planTier,
      licenseStatus: tenant.licenseStatus,
      seatLimit: tenant.seatLimit,
      customDomainEnabled: tenant.customDomainEnabled,
      whiteLabelEnabled: tenant.whiteLabelEnabled,
      templateId: tenant.templateId,
      renewalDate: tenant.renewalDate,
      notes: tenant.notes,
    });
    setExpandedAction({ notifId, mode: 'edit_tenant' });
  };

  const openDeclineForm = (notifId: string, app: SubscriptionApplicationRecord) => {
    setDeclineNotes(app.ownerNotes || '');
    setExpandedAction({ notifId, mode: 'decline' });
  };

  const openEmailForm = (
    notifId: string,
    n: PlatformNotificationRecord,
    app?: SubscriptionApplicationRecord,
    tenant?: TenantRecord
  ) => {
    const targetEmail =
      app?.applicantEmail || tenant?.ownerEmail || n.emailRecipient || n.actorEmail || '';
    setEmailTo(targetEmail);
    setEmailCategory(app?.status === 'pending' ? 'registration' : 'onboarding');
    setEmailSubject(`Re: ${n.title}`);
    setEmailBody('');
    setExpandedAction({ notifId, mode: 'email' });
  };

  const handleJumpToTarget = (n: PlatformNotificationRecord) => {
    if (n.status === 'unread') {
      void markNotificationStatus(n.id, 'read', scope, n.tenantId);
    }
    if (n.shareId && n.category === 'proposal_response' && viewerRole !== 'field_employee') {
      if (viewerRole === 'owner' && onNavigateOwnerSection) {
        if (n.tenantId && n.tenantId !== PENDING_ONBOARDING_TENANT_ID) {
          switchActiveTenant(n.tenantId);
        }
        onNavigateOwnerSection('ops_proposals');
        return;
      }
      if (viewerRole === 'tenant_admin' && onNavigateAdminSection) {
        onNavigateAdminSection('proposals');
        return;
      }
      openClientProposal(n.shareId);
      return;
    }

    if (viewerRole === 'owner' && onNavigateOwnerSection) {
      if (n.tenantId && n.tenantId !== PENDING_ONBOARDING_TENANT_ID) {
        switchActiveTenant(n.tenantId);
      }
      if (n.category === 'subscription_application') {
        onNavigateOwnerSection('contractors');
      } else if (n.category === 'registration_email') {
        onNavigateOwnerSection('communications');
      } else if (n.category === 'quote_lead' || n.category === 'preliminary_estimate') {
        onNavigateOwnerSection('ops_leads');
      } else if (n.category === 'proposal_response') {
        onNavigateOwnerSection('ops_proposals');
      } else if (n.category === 'time_entry') {
        onNavigateOwnerSection('ops_time_management');
      } else if (n.category === 'crew_message' || n.category === 'crew_checklist') {
        onNavigateOwnerSection('ops_crew_hub');
      } else {
        onNavigateOwnerSection('contractors');
      }
      return;
    }

    if (viewerRole === 'tenant_admin' && onNavigateAdminSection) {
      if (n.category === 'quote_lead' || n.category === 'preliminary_estimate') {
        onNavigateAdminSection('leads');
      } else if (n.category === 'proposal_response') {
        onNavigateAdminSection('proposals');
      } else if (n.category === 'time_entry') {
        onNavigateAdminSection('time_management');
      } else if (n.category === 'crew_message' || n.category === 'crew_checklist') {
        onNavigateAdminSection('crew_hub');
      } else if (n.category === 'registration_email' || n.category === 'subscriber_update') {
        onNavigateAdminSection('owner_comms');
      } else if (n.category === 'invite_claimed') {
        onNavigateAdminSection('settings');
      } else {
        onNavigateAdminSection('dashboard');
      }
      return;
    }

    if (viewerRole === 'field_employee' && onNavigateFieldRoute) {
      if (n.category === 'time_entry') {
        onNavigateFieldRoute('field_time_log');
      } else if (n.category === 'crew_message' || n.category === 'crew_checklist') {
        onNavigateFieldRoute('crew_hub');
      } else {
        onNavigateFieldRoute('home');
      }
    }
  };

  return (
    <div className="space-y-5">
      {/* Header & Summary */}
      <div className="rounded-2xl border border-sky-200/25 bg-[#10284B]/80 backdrop-blur-md p-5 sm:p-6 shadow-xl">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-widest text-[#4DA3FF]">
              <Bell className="h-3.5 w-3.5" />
              Live Background Notification Engine
            </div>
            <h2 className="text-lg sm:text-xl font-black text-white mt-1">
              {viewerRole === 'owner'
                ? 'Platform Notification Center & Subscriber Control'
                : viewerRole === 'tenant_admin'
                  ? 'Contractor Live Notification Center'
                  : 'Crew Notifications & Job-Site Updates'}
            </h2>
            <p className="text-xs text-sky-100/80 mt-1 max-w-3xl leading-relaxed">
              {viewerRole === 'owner'
                ? 'Real-time live alerts from your customer websites, client proposals, potential subscriber applications, registration emails, and employee field apps. Approve, decline, email, and edit any subscriber directly below.'
                : viewerRole === 'tenant_admin'
                  ? 'Live customer website quote leads, client proposal approvals, employee time logs, checklists, and Platform Owner notices for your company.'
                  : 'Real-time crew messages, urgent job-site alerts, and assigned project checklists from your supervisor.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {unreadNotificationCount > 0 && (
              <button
                type="button"
                onClick={() => void markAllNotificationsRead(scope)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0078FF] hover:bg-[#0066DB] text-white text-xs font-extrabold cursor-pointer shadow-md"
              >
                <CheckCheck className="h-3.5 w-3.5" />
                Mark All Read ({unreadNotificationCount})
              </button>
            )}
          </div>
        </div>

        {/* Summary Counters */}
        <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="rounded-xl border border-sky-200/20 bg-[#08172E]/60 px-3.5 py-2.5">
            <div className="text-[10px] font-bold uppercase tracking-wider text-sky-200/70">
              Unread Live Alerts
            </div>
            <div className="text-xl font-black text-white mt-0.5 tabular-nums">
              {unreadNotificationCount}
            </div>
          </div>
          <div className="rounded-xl border border-sky-200/20 bg-[#08172E]/60 px-3.5 py-2.5">
            <div className="text-[10px] font-bold uppercase tracking-wider text-sky-200/70">
              Total Feed Events
            </div>
            <div className="text-xl font-black text-[#4DA3FF] mt-0.5 tabular-nums">
              {notifications.length}
            </div>
          </div>
          {viewerRole === 'owner' ? (
            <>
              <div className="rounded-xl border border-sky-200/20 bg-[#08172E]/60 px-3.5 py-2.5">
                <div className="text-[10px] font-bold uppercase tracking-wider text-sky-200/70">
                  Pending Subscribers
                </div>
                <div className="text-xl font-black text-emerald-300 mt-0.5 tabular-nums">
                  {pendingAppsCount}
                </div>
              </div>
              <div className="rounded-xl border border-sky-200/20 bg-[#08172E]/60 px-3.5 py-2.5">
                <div className="text-[10px] font-bold uppercase tracking-wider text-sky-200/70">
                  Customer &amp; Crew Events
                </div>
                <div className="text-xl font-black text-white mt-0.5 tabular-nums">
                  {bucketCounts.customers + bucketCounts.crew}
                </div>
              </div>
            </>
          ) : (
            <>
              <div className="rounded-xl border border-sky-200/20 bg-[#08172E]/60 px-3.5 py-2.5">
                <div className="text-[10px] font-bold uppercase tracking-wider text-sky-200/70">
                  Customer Leads &amp; Proposals
                </div>
                <div className="text-xl font-black text-emerald-300 mt-0.5 tabular-nums">
                  {bucketCounts.customers}
                </div>
              </div>
              <div className="rounded-xl border border-sky-200/20 bg-[#08172E]/60 px-3.5 py-2.5">
                <div className="text-[10px] font-bold uppercase tracking-wider text-sky-200/70">
                  Crew Updates &amp; Hours
                </div>
                <div className="text-xl font-black text-white mt-0.5 tabular-nums">
                  {bucketCounts.crew}
                </div>
              </div>
            </>
          )}
        </div>

        {/* Filter Bar */}
        <div className="mt-4 flex flex-col lg:flex-row lg:items-center gap-3 pt-4 border-t border-sky-200/15">
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: 'all', label: `All (${bucketCounts.all})` },
                { id: 'unread', label: `Unread (${bucketCounts.unread})` },
                ...(viewerRole === 'owner'
                  ? [{ id: 'subscribers', label: `Subscribers (${bucketCounts.subscribers})` }]
                  : []),
                ...(viewerRole !== 'field_employee'
                  ? [{ id: 'customers', label: `Customers (${bucketCounts.customers})` }]
                  : []),
                { id: 'crew', label: `Field Crew (${bucketCounts.crew})` },
              ] as { id: FilterBucket; label: string }[]
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setBucket(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer transition-colors ${
                  bucket === tab.id
                    ? 'bg-[#0078FF] text-white'
                    : 'bg-[#08172E]/65 text-sky-100/80 border border-sky-200/20 hover:bg-white/10'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex flex-1 flex-col sm:flex-row gap-2 lg:justify-end">
            {viewerRole === 'owner' && (
              <select
                value={tenantFilter}
                onChange={(e) => setTenantFilter(e.target.value)}
                aria-label="Filter notifications by subscriber"
                className="rounded-lg border border-sky-200/25 bg-[#08172E]/80 px-3 py-1.5 text-xs text-white focus:outline-none focus:ring-2 focus:ring-[#0078FF]"
              >
                <option value="all" className="bg-[#08172E]">All Subscribers &amp; Pending</option>
                <option value={PENDING_ONBOARDING_TENANT_ID} className="bg-[#08172E]">
                  Pending Onboarding Applicants
                </option>
                {tenants.map((t) => (
                  <option key={t.id} value={t.id} className="bg-[#08172E]">
                    {t.companyName}
                  </option>
                ))}
              </select>
            )}
            <div className="relative min-w-[200px]">
              <Search className="h-3.5 w-3.5 text-sky-200/60 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search alerts, email, business..."
                className="w-full rounded-lg border border-sky-200/25 bg-[#08172E]/80 pl-8 pr-3 py-1.5 text-xs text-white placeholder-sky-200/45 focus:outline-none focus:ring-2 focus:ring-[#0078FF]"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Live Pending Applications Quick Interactive Strip (Owner Only) */}
      {viewerRole === 'owner' && pendingAppsCount > 0 && (
        <div className="rounded-2xl border border-emerald-400/40 bg-[#10284B]/85 backdrop-blur-md p-4 sm:p-5 shadow-xl space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-emerald-300">
              <Sparkles className="h-4 w-4" />
              Pending Subscriber Approvals Ready for Review ({pendingAppsCount})
            </div>
            <span className="text-[11px] text-sky-100/75">
              Approving unlocks the contractor&apos;s workspace &amp; dispatches onboarding email
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {subscriptionApplications
              .filter((a) => a.status === 'pending')
              .map((app) => {
                const cardKey = `app_quick_${app.id}`;
                const isThisExpanded = expandedAction?.notifId === cardKey;
                return (
                  <div
                    key={app.id}
                    className="rounded-xl border border-sky-200/25 bg-[#08172E]/70 p-4 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-sm font-black text-white">{app.companyName}</div>
                        <div className="text-[11px] text-sky-200/80">
                          {app.contactName} · <span className="font-mono">{app.applicantEmail}</span>
                        </div>
                        <div className="text-[11px] text-[#4DA3FF] font-bold mt-0.5">
                          {app.planTier.toUpperCase()} ({app.billingCycle}) · {app.requestedSeats} seats
                          {app.serviceArea ? ` · ${app.serviceArea}` : ''}
                        </div>
                      </div>
                      <span className="px-2 py-0.5 rounded-md bg-amber-500/20 border border-amber-300/35 text-amber-200 text-[10px] font-bold uppercase">
                        Pending
                      </span>
                    </div>
                    {app.notes && (
                      <div className="text-[11px] text-sky-100/80 bg-[#0B1F3B]/75 rounded-lg px-2.5 py-2 border border-sky-200/15">
                        &ldquo;{app.notes}&rdquo;
                      </div>
                    )}
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      <button
                        type="button"
                        onClick={() =>
                          isThisExpanded && expandedAction?.mode === 'approve'
                            ? setExpandedAction(null)
                            : openApproveForm(cardKey, app)
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold cursor-pointer"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Approve &amp; Unlock
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          isThisExpanded && expandedAction?.mode === 'edit_app'
                            ? setExpandedAction(null)
                            : openEditAppForm(cardKey, app)
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-sky-200/30 bg-[#10284B]/80 hover:bg-white/10 text-sky-100 text-[11px] font-bold cursor-pointer"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        Edit Info
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          isThisExpanded && expandedAction?.mode === 'decline'
                            ? setExpandedAction(null)
                            : openDeclineForm(cardKey, app)
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-rose-300/30 bg-rose-950/40 hover:bg-rose-900/50 text-rose-200 text-[11px] font-bold cursor-pointer"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        Decline
                      </button>
                    </div>
                    {isThisExpanded && renderOwnerActionDrawer(cardKey, undefined, app, undefined)}
                  </div>
                );
              })}
          </div>
        </div>
      )}

      {/* Main Live Notifications Feed */}
      <div className="space-y-3">
        {filteredNotifications.length === 0 ? (
          <div className="rounded-2xl border border-sky-200/20 bg-[#10284B]/70 p-10 text-center space-y-2">
            <Bell className="h-8 w-8 text-sky-200/40 mx-auto" />
            <div className="text-sm font-bold text-white">No matching notifications</div>
            <p className="text-xs text-sky-100/70 max-w-md mx-auto">
              Live events will appear here automatically whenever customers request estimates, respond to proposals, contractors apply, registration emails are sent, or field crew post messages/hours.
            </p>
          </div>
        ) : (
          filteredNotifications.map((n) => {
            const linkedApp = n.applicationId
              ? subscriptionApplications.find((a) => a.id === n.applicationId)
              : n.actorEmail
                ? subscriptionApplications.find(
                    (a) => a.applicantEmail.toLowerCase() === n.actorEmail.toLowerCase()
                  )
                : undefined;
            const linkedTenant =
              n.tenantId && n.tenantId !== PENDING_ONBOARDING_TENANT_ID
                ? tenants.find((t) => t.id === n.tenantId)
                : linkedApp?.approvedTenantId
                  ? tenants.find((t) => t.id === linkedApp.approvedTenantId)
                  : undefined;
            const isUnread = n.status === 'unread';
            const isResolved = n.status === 'resolved';
            const isExpanded = expandedAction?.notifId === n.id;

            const priorityBadge =
              n.priority === 'urgent'
                ? 'bg-rose-500/20 border-rose-300/40 text-rose-200'
                : n.priority === 'high'
                  ? 'bg-amber-500/20 border-amber-300/40 text-amber-200'
                  : 'bg-sky-400/15 border-sky-300/25 text-sky-200';

            return (
              <div
                key={n.id}
                className={`rounded-2xl border p-4 sm:p-5 transition-colors shadow-lg ${
                  isUnread
                    ? 'border-[#0078FF]/70 bg-[#10284B]/95'
                    : isResolved
                      ? 'border-sky-200/15 bg-[#08172E]/55 opacity-80'
                      : 'border-sky-200/25 bg-[#10284B]/75'
                }`}
              >
                <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-3">
                  <div className="min-w-0 space-y-1.5 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider">
                      {isUnread && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#0078FF] text-white">
                          LIVE NEW
                        </span>
                      )}
                      <span className={`px-2 py-0.5 rounded border ${priorityBadge}`}>
                        {n.priority}
                      </span>
                      <span className="px-2 py-0.5 rounded border border-sky-200/25 bg-[#08172E]/70 text-sky-200">
                        {SOURCE_LABELS[n.sourceSurface] || n.sourceSurface}
                      </span>
                      <span className="px-2 py-0.5 rounded border border-sky-200/20 bg-[#08172E]/50 text-[#4DA3FF]">
                        {CATEGORY_LABELS[n.category] || n.category}
                      </span>
                      {n.emailDeliveryStatus && n.emailDeliveryStatus !== 'not_sent' && (
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border ${
                            n.emailDeliveryStatus === 'sent'
                              ? 'border-emerald-300/40 bg-emerald-500/15 text-emerald-200'
                              : 'border-sky-200/25 bg-[#08172E]/70 text-sky-200'
                          }`}
                        >
                          <Mail className="h-2.5 w-2.5" />
                          {n.emailDeliveryStatus === 'sent'
                            ? `Email Sent${n.emailRecipient ? ` → ${n.emailRecipient}` : ''}`
                            : 'Email Logged'}
                        </span>
                      )}
                    </div>

                    <div className="text-sm sm:text-base font-extrabold text-white leading-snug">
                      {n.title}
                    </div>
                    <p className="text-xs text-sky-100/85 leading-relaxed whitespace-pre-wrap">
                      {n.message}
                    </p>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-sky-200/75 pt-0.5">
                      <span className="inline-flex items-center gap-1 font-bold text-white/90">
                        <Building2 className="h-3 w-3 text-[#4DA3FF]" />
                        {n.companyName}
                      </span>
                      <span>
                        Actor: <strong className="text-white">{n.actorName}</strong>
                        {n.actorEmail ? ` (${n.actorEmail})` : ''}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {n.createdAtLabel || 'Just now'}
                      </span>
                    </div>
                  </div>

                  {/* Right Action Cluster */}
                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleJumpToTarget(n)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#0078FF]/90 hover:bg-[#0078FF] text-white text-[11px] font-bold cursor-pointer"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      Open
                    </button>

                    {n.status === 'unread' ? (
                      <button
                        type="button"
                        onClick={() => void markNotificationStatus(n.id, 'read', scope, n.tenantId)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-sky-200/25 bg-[#08172E]/60 hover:bg-white/10 text-sky-100 text-[11px] font-bold cursor-pointer"
                      >
                        <Check className="h-3.5 w-3.5" />
                        Read
                      </button>
                    ) : n.status !== 'resolved' ? (
                      <button
                        type="button"
                        onClick={() => void markNotificationStatus(n.id, 'resolved', scope, n.tenantId)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-emerald-300/35 bg-emerald-950/40 hover:bg-emerald-900/50 text-emerald-200 text-[11px] font-bold cursor-pointer"
                      >
                        <CheckCheck className="h-3.5 w-3.5" />
                        Resolve
                      </button>
                    ) : (
                      <span className="px-2.5 py-1 rounded-lg border border-emerald-300/25 bg-emerald-500/10 text-emerald-200 text-[10px] font-bold uppercase">
                        Resolved
                      </span>
                    )}

                    {viewerRole !== 'field_employee' && (
                      <button
                        type="button"
                        onClick={() => void deleteNotification(n.id, scope, n.tenantId)}
                        title="Delete notification"
                        className="p-1.5 rounded-lg border border-sky-200/20 bg-[#08172E]/50 hover:bg-rose-950/60 text-sky-200/70 hover:text-rose-200 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Owner Interactive Controls Directly Inside Card */}
                {viewerRole === 'owner' && (
                  <div className="mt-3 pt-3 border-t border-sky-200/15 flex flex-wrap items-center gap-2">
                    {linkedApp && linkedApp.status === 'pending' && (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            isExpanded && expandedAction?.mode === 'approve'
                              ? setExpandedAction(null)
                              : openApproveForm(n.id, linkedApp)
                          }
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold cursor-pointer"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Approve Subscriber
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            isExpanded && expandedAction?.mode === 'decline'
                              ? setExpandedAction(null)
                              : openDeclineForm(n.id, linkedApp)
                          }
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-rose-300/35 bg-rose-950/40 hover:bg-rose-900/60 text-rose-200 text-[11px] font-bold cursor-pointer"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          Decline Application
                        </button>
                      </>
                    )}

                    {linkedApp && (
                      <button
                        type="button"
                        onClick={() =>
                          isExpanded && expandedAction?.mode === 'edit_app'
                            ? setExpandedAction(null)
                            : openEditAppForm(n.id, linkedApp)
                        }
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-sky-200/25 bg-[#08172E]/65 hover:bg-white/10 text-sky-100 text-[11px] font-bold cursor-pointer"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        Edit Application
                      </button>
                    )}

                    {linkedTenant && (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            isExpanded && expandedAction?.mode === 'edit_tenant'
                              ? setExpandedAction(null)
                              : openEditTenantForm(n.id, linkedTenant)
                          }
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-sky-200/25 bg-[#08172E]/65 hover:bg-white/10 text-sky-100 text-[11px] font-bold cursor-pointer"
                        >
                          <ShieldCheck className="h-3.5 w-3.5 text-[#4DA3FF]" />
                          Edit Subscriber ({linkedTenant.licenseStatus})
                        </button>
                        {linkedTenant.id !== FOUNDING_TENANT_ID && (
                          <button
                            type="button"
                            disabled={busyId === n.id}
                            onClick={async () => {
                              setBusyId(n.id);
                              try {
                                const nextStatus: LicenseStatus =
                                  linkedTenant.licenseStatus === 'suspended' ? 'active' : 'suspended';
                                await updateTenant(linkedTenant.id, { licenseStatus: nextStatus });
                                showSnackbar(
                                  `${linkedTenant.companyName} status set to ${nextStatus.toUpperCase()}`
                                );
                              } finally {
                                setBusyId(null);
                              }
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-sky-200/25 hover:bg-white/10 text-sky-200 text-[11px] font-bold cursor-pointer"
                          >
                            {linkedTenant.licenseStatus === 'suspended' ? 'Reactivate' : 'Suspend'}
                          </button>
                        )}
                      </>
                    )}

                    {(linkedApp || linkedTenant || n.actorEmail) && (
                      <button
                        type="button"
                        onClick={() =>
                          isExpanded && expandedAction?.mode === 'email'
                            ? setExpandedAction(null)
                            : openEmailForm(n.id, n, linkedApp, linkedTenant)
                        }
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#0078FF]/45 bg-[#0078FF]/15 hover:bg-[#0078FF]/30 text-sky-100 text-[11px] font-bold cursor-pointer"
                      >
                        <Mail className="h-3.5 w-3.5 text-[#4DA3FF]" />
                        Email / Message
                      </button>
                    )}
                  </div>
                )}

                {viewerRole === 'owner' &&
                  isExpanded &&
                  renderOwnerActionDrawer(n.id, n, linkedApp, linkedTenant)}
              </div>
            );
          })
        )}
      </div>
    </div>
  );

  function renderOwnerActionDrawer(
    drawerKey: string,
    notif: PlatformNotificationRecord | undefined,
    app: SubscriptionApplicationRecord | undefined,
    tenant: TenantRecord | undefined
  ) {
    if (!expandedAction || expandedAction.notifId !== drawerKey) return null;

    if (expandedAction.mode === 'approve' && app) {
      return (
        <div className="mt-3 rounded-xl border border-emerald-400/40 bg-[#08172E]/90 p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="text-xs font-extrabold text-emerald-300">
              Approve &amp; Auto-Unlock Subscriber Workspace — {app.companyName}
            </div>
            <button
              type="button"
              onClick={() => setExpandedAction(null)}
              className="p-1 text-sky-200/70 hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 text-xs">
            <div>
              <label className="block text-[10px] font-bold text-sky-200 mb-1">Plan Tier</label>
              <select
                value={approvePlan}
                onChange={(e) => {
                  const tier = e.target.value as SubscriptionPlanTier;
                  setApprovePlan(tier);
                  const cat = SUBSCRIPTION_PLAN_CATALOG.find((c) => c.tier === tier);
                  if (cat) setApproveSeats(cat.includedSeats);
                }}
                className={inputCls}
              >
                <option value="starter" className="bg-[#08172E]">Starter</option>
                <option value="pro" className="bg-[#08172E]">Pro</option>
                <option value="enterprise" className="bg-[#08172E]">Enterprise</option>
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-bold text-sky-200 mb-1">License Status</label>
              <select
                value={approveStatus}
                onChange={(e) => setApproveStatus(e.target.value as LicenseStatus)}
                className={inputCls}
              >
                <option value="active" className="bg-[#08172E]">Active</option>
                <option value="trial" className="bg-[#08172E]">Trial</option>
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-bold text-sky-200 mb-1">Seat Limit</label>
              <input
                type="number"
                min={1}
                max={250}
                value={approveSeats}
                onChange={(e) => setApproveSeats(Number(e.target.value) || 5)}
                className={inputCls}
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-sky-200 mb-1">Master Template</label>
              <select
                value={approveTemplate}
                onChange={(e) => setApproveTemplate(e.target.value)}
                className={inputCls}
              >
                {masterTemplates.map((t) => (
                  <option key={t.id} value={t.id} className="bg-[#08172E]">
                    {t.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-[10px] font-bold text-sky-200 mb-1">
              Onboarding Note (included in welcome email)
            </label>
            <input
              type="text"
              value={approveNotes}
              onChange={(e) => setApproveNotes(e.target.value)}
              placeholder="Welcome aboard! Your portal is ready..."
              className={inputCls}
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setExpandedAction(null)}
              className="px-3 py-1.5 rounded-lg border border-sky-200/25 text-xs font-bold text-sky-100 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={busyId === drawerKey}
              onClick={async () => {
                setBusyId(drawerKey);
                try {
                  const provisioned = await approveSubscriptionApplication(app.id, {
                    planTier: approvePlan,
                    licenseStatus: approveStatus,
                    seatLimit: approveSeats,
                    templateId: approveTemplate,
                    ownerNotes: approveNotes,
                  });
                  if (notif) {
                    await markNotificationStatus(notif.id, 'resolved', 'platform');
                  }
                  setExpandedAction(null);
                  showSnackbar(
                    `Approved ${provisioned.companyName} & dispatched welcome email!`
                  );
                } catch (err) {
                  showSnackbar(err instanceof Error ? err.message : 'Approval failed');
                } finally {
                  setBusyId(null);
                }
              }}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-extrabold cursor-pointer"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              {busyId === drawerKey ? 'Provisioning...' : 'Confirm Approval & Send Email'}
            </button>
          </div>
        </div>
      );
    }

    if (expandedAction.mode === 'edit_app' && app) {
      return (
        <div className="mt-3 rounded-xl border border-sky-300/35 bg-[#08172E]/90 p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="text-xs font-extrabold text-[#4DA3FF]">
              Edit Subscriber Application — {app.companyName}
            </div>
            <button
              type="button"
              onClick={() => setExpandedAction(null)}
              className="p-1 text-sky-200/70 hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div>
              <label className="block text-[10px] font-bold text-sky-200 mb-1">Company Name</label>
              <input
                type="text"
                value={appDraft.companyName ?? ''}
                onChange={(e) => setAppDraft((p) => ({ ...p, companyName: e.target.value }))}
                className={inputCls}
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-sky-200 mb-1">Contact Name</label>
              <input
                type="text"
                value={appDraft.contactName ?? ''}
                onChange={(e) => setAppDraft((p) => ({ ...p, contactName: e.target.value }))}
                className={inputCls}
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-sky-200 mb-1">Phone</label>
              <input
                type="text"
                value={appDraft.phone ?? ''}
                onChange={(e) => setAppDraft((p) => ({ ...p, phone: e.target.value }))}
                className={inputCls}
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-sky-200 mb-1">Service Area</label>
              <input
                type="text"
                value={appDraft.serviceArea ?? ''}
                onChange={(e) => setAppDraft((p) => ({ ...p, serviceArea: e.target.value }))}
                className={inputCls}
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-sky-200 mb-1">Desired Domain</label>
              <input
                type="text"
                value={appDraft.desiredDomain ?? ''}
                onChange={(e) => setAppDraft((p) => ({ ...p, desiredDomain: e.target.value }))}
                className={`${inputCls} font-mono`}
              />
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              <div>
                <label className="block text-[10px] font-bold text-sky-200 mb-1">Plan</label>
                <select
                  value={appDraft.planTier ?? 'pro'}
                  onChange={(e) =>
                    setAppDraft((p) => ({ ...p, planTier: e.target.value as SubscriptionPlanTier }))
                  }
                  className={inputCls}
                >
                  <option value="starter" className="bg-[#08172E]">Starter</option>
                  <option value="pro" className="bg-[#08172E]">Pro</option>
                  <option value="enterprise" className="bg-[#08172E]">Enterprise</option>
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-bold text-sky-200 mb-1">Cycle</label>
                <select
                  value={appDraft.billingCycle ?? 'monthly'}
                  onChange={(e) =>
                    setAppDraft((p) => ({
                      ...p,
                      billingCycle: e.target.value as SubscriptionBillingCycle,
                    }))
                  }
                  className={inputCls}
                >
                  <option value="monthly" className="bg-[#08172E]">Mo</option>
                  <option value="annual" className="bg-[#08172E]">Yr</option>
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-bold text-sky-200 mb-1">Seats</label>
                <input
                  type="number"
                  min={1}
                  max={250}
                  value={appDraft.requestedSeats ?? 5}
                  onChange={(e) =>
                    setAppDraft((p) => ({ ...p, requestedSeats: Number(e.target.value) || 1 }))
                  }
                  className={inputCls}
                />
              </div>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[10px] font-bold text-sky-200 mb-1">Applicant Notes</label>
              <input
                type="text"
                value={appDraft.notes ?? ''}
                onChange={(e) => setAppDraft((p) => ({ ...p, notes: e.target.value }))}
                className={inputCls}
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-sky-200 mb-1">Owner Notes</label>
              <input
                type="text"
                value={appDraft.ownerNotes ?? ''}
                onChange={(e) => setAppDraft((p) => ({ ...p, ownerNotes: e.target.value }))}
                className={inputCls}
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setExpandedAction(null)}
              className="px-3 py-1.5 rounded-lg border border-sky-200/25 text-xs font-bold text-sky-100 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={busyId === drawerKey}
              onClick={async () => {
                setBusyId(drawerKey);
                try {
                  await updateSubscriptionApplication(app.id, appDraft);
                  setExpandedAction(null);
                  showSnackbar(`Saved application updates for ${appDraft.companyName || app.companyName}`);
                } catch (err) {
                  showSnackbar(err instanceof Error ? err.message : 'Save failed');
                } finally {
                  setBusyId(null);
                }
              }}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-[#0078FF] hover:bg-[#0066DB] disabled:opacity-50 text-white text-xs font-extrabold cursor-pointer"
            >
              <Check className="h-3.5 w-3.5" />
              Save Application
            </button>
          </div>
        </div>
      );
    }

    if (expandedAction.mode === 'edit_tenant' && tenant) {
      return (
        <div className="mt-3 rounded-xl border border-[#0078FF]/45 bg-[#08172E]/90 p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="text-xs font-extrabold text-[#4DA3FF]">
              Edit Subscriber Workspace — {tenant.companyName}
            </div>
            <button
              type="button"
              onClick={() => setExpandedAction(null)}
              className="p-1 text-sky-200/70 hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div>
              <label className="block text-[10px] font-bold text-sky-200 mb-1">Company Name</label>
              <input
                type="text"
                value={tenantDraft.companyName ?? ''}
                onChange={(e) => setTenantDraft((p) => ({ ...p, companyName: e.target.value }))}
                className={inputCls}
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-sky-200 mb-1">Owner Email</label>
              <input
                type="email"
                value={tenantDraft.ownerEmail ?? ''}
                onChange={(e) => setTenantDraft((p) => ({ ...p, ownerEmail: e.target.value }))}
                className={inputCls}
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-sky-200 mb-1">Primary Domain</label>
              <input
                type="text"
                value={tenantDraft.primaryDomain ?? ''}
                onChange={(e) => setTenantDraft((p) => ({ ...p, primaryDomain: e.target.value }))}
                className={`${inputCls} font-mono`}
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-sky-200 mb-1">Plan Tier</label>
              <select
                value={tenantDraft.planTier ?? 'pro'}
                onChange={(e) =>
                  setTenantDraft((p) => ({ ...p, planTier: e.target.value as LicensePlanTier }))
                }
                className={inputCls}
              >
                <option value="founder" className="bg-[#08172E]">Founder</option>
                <option value="starter" className="bg-[#08172E]">Starter</option>
                <option value="pro" className="bg-[#08172E]">Pro</option>
                <option value="enterprise" className="bg-[#08172E]">Enterprise</option>
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-bold text-sky-200 mb-1">License Status</label>
              <select
                value={tenantDraft.licenseStatus ?? 'active'}
                onChange={(e) =>
                  setTenantDraft((p) => ({ ...p, licenseStatus: e.target.value as LicenseStatus }))
                }
                className={inputCls}
              >
                <option value="active" className="bg-[#08172E]">Active</option>
                <option value="trial" className="bg-[#08172E]">Trial</option>
                <option value="suspended" className="bg-[#08172E]">Suspended</option>
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-bold text-sky-200 mb-1">Seat Limit</label>
              <input
                type="number"
                min={1}
                max={500}
                value={tenantDraft.seatLimit ?? 10}
                onChange={(e) =>
                  setTenantDraft((p) => ({ ...p, seatLimit: Number(e.target.value) || 5 }))
                }
                className={inputCls}
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-sky-200 mb-1">Template ID</label>
              <select
                value={tenantDraft.templateId ?? 'blueprint_nightfall'}
                onChange={(e) => setTenantDraft((p) => ({ ...p, templateId: e.target.value }))}
                className={inputCls}
              >
                {masterTemplates.map((t) => (
                  <option key={t.id} value={t.id} className="bg-[#08172E]">
                    {t.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-bold text-sky-200 mb-1">Renewal Date</label>
              <input
                type="date"
                value={tenantDraft.renewalDate ?? ''}
                onChange={(e) => setTenantDraft((p) => ({ ...p, renewalDate: e.target.value }))}
                className={inputCls}
              />
            </div>
            <div className="flex items-end gap-4 pb-1.5">
              <label className="inline-flex items-center gap-1.5 text-[11px] font-bold text-sky-100 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(tenantDraft.customDomainEnabled)}
                  onChange={(e) =>
                    setTenantDraft((p) => ({ ...p, customDomainEnabled: e.target.checked }))
                  }
                />
                Custom Domain
              </label>
              <label className="inline-flex items-center gap-1.5 text-[11px] font-bold text-sky-100 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(tenantDraft.whiteLabelEnabled)}
                  onChange={(e) =>
                    setTenantDraft((p) => ({ ...p, whiteLabelEnabled: e.target.checked }))
                  }
                />
                White Label
              </label>
            </div>
          </div>
          <div>
            <label className="block text-[10px] font-bold text-sky-200 mb-1">Owner Notes</label>
            <input
              type="text"
              value={tenantDraft.notes ?? ''}
              onChange={(e) => setTenantDraft((p) => ({ ...p, notes: e.target.value }))}
              className={inputCls}
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setExpandedAction(null)}
              className="px-3 py-1.5 rounded-lg border border-sky-200/25 text-xs font-bold text-sky-100 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={busyId === drawerKey}
              onClick={async () => {
                setBusyId(drawerKey);
                try {
                  await updateTenant(tenant.id, tenantDraft);
                  setExpandedAction(null);
                  showSnackbar(`Updated subscriber ${tenantDraft.companyName || tenant.companyName}`);
                } catch (err) {
                  showSnackbar(err instanceof Error ? err.message : 'Subscriber update failed');
                } finally {
                  setBusyId(null);
                }
              }}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-[#0078FF] hover:bg-[#0066DB] disabled:opacity-50 text-white text-xs font-extrabold cursor-pointer"
            >
              <Check className="h-3.5 w-3.5" />
              Save Subscriber
            </button>
          </div>
        </div>
      );
    }

    if (expandedAction.mode === 'decline' && app) {
      return (
        <div className="mt-3 rounded-xl border border-rose-300/35 bg-[#08172E]/90 p-4 space-y-3">
          <div className="text-xs font-extrabold text-rose-200">
            Decline / Request Revisions — {app.companyName} ({app.applicantEmail})
          </div>
          <input
            type="text"
            value={declineNotes}
            onChange={(e) => setDeclineNotes(e.target.value)}
            placeholder="Reason or requested info (sent to applicant by email + portal thread)..."
            className={inputCls}
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setExpandedAction(null)}
              className="px-3 py-1.5 rounded-lg border border-sky-200/25 text-xs font-bold text-sky-100 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={busyId === drawerKey}
              onClick={async () => {
                setBusyId(drawerKey);
                try {
                  await rejectSubscriptionApplication(
                    app.id,
                    declineNotes || 'Application needs additional verification before approval.'
                  );
                  if (notif) {
                    await markNotificationStatus(notif.id, 'resolved', 'platform');
                  }
                  setExpandedAction(null);
                  showSnackbar(`Declined ${app.companyName} & sent applicant notice.`);
                } catch (err) {
                  showSnackbar(err instanceof Error ? err.message : 'Decline failed');
                } finally {
                  setBusyId(null);
                }
              }}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-white text-xs font-extrabold cursor-pointer"
            >
              <XCircle className="h-3.5 w-3.5" />
              Confirm Decline &amp; Notify
            </button>
          </div>
        </div>
      );
    }

    if (expandedAction.mode === 'email') {
      return (
        <div className="mt-3 rounded-xl border border-[#0078FF]/45 bg-[#08172E]/90 p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="text-xs font-extrabold text-[#4DA3FF]">
              Dispatch Registration Email &amp; In-App Message
            </div>
            <button
              type="button"
              onClick={() => setExpandedAction(null)}
              className="p-1 text-sky-200/70 hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div>
              <label className="block text-[10px] font-bold text-sky-200 mb-1">Recipient Email</label>
              <input
                type="email"
                value={emailTo}
                onChange={(e) => setEmailTo(e.target.value)}
                className={inputCls}
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-sky-200 mb-1">Category</label>
              <select
                value={emailCategory}
                onChange={(e) => setEmailCategory(e.target.value as RegistrationCommCategory)}
                className={inputCls}
              >
                <option value="registration" className="bg-[#08172E]">Registration</option>
                <option value="onboarding" className="bg-[#08172E]">Onboarding</option>
                <option value="billing_license" className="bg-[#08172E]">Billing &amp; License</option>
                <option value="domain_setup" className="bg-[#08172E]">Domain Setup</option>
                <option value="support" className="bg-[#08172E]">Support</option>
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-bold text-sky-200 mb-1">Subject</label>
              <input
                type="text"
                value={emailSubject}
                onChange={(e) => setEmailSubject(e.target.value)}
                className={inputCls}
              />
            </div>
          </div>
          <textarea
            rows={3}
            value={emailBody}
            onChange={(e) => setEmailBody(e.target.value)}
            placeholder="Write onboarding instructions, license details, or verification request..."
            className={inputCls}
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setExpandedAction(null)}
              className="px-3 py-1.5 rounded-lg border border-sky-200/25 text-xs font-bold text-sky-100 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={busyId === drawerKey || !emailBody.trim()}
              onClick={async () => {
                setBusyId(drawerKey);
                try {
                  const targetTenantId =
                    tenant?.id ||
                    app?.approvedTenantId ||
                    (notif?.tenantId && notif.tenantId !== PENDING_ONBOARDING_TENANT_ID
                      ? notif.tenantId
                      : PENDING_ONBOARDING_TENANT_ID);
                  const sent = await sendRegistrationComm({
                    tenantId: targetTenantId,
                    category: emailCategory,
                    subject: emailSubject,
                    body: emailBody,
                    recipientEmail: emailTo,
                    applicationId: app?.id || notif?.applicationId,
                    applicantUid: app?.applicantUid,
                    sendEmailCopy: true,
                  });
                  if (notif) {
                    await markNotificationStatus(notif.id, 'read', 'platform');
                  }
                  setExpandedAction(null);
                  showSnackbar(
                    sent.emailDeliveryStatus === 'sent'
                      ? `Email & message delivered to ${emailTo}`
                      : `Message logged & portal notified for ${emailTo}`
                  );
                } catch (err) {
                  showSnackbar(err instanceof Error ? err.message : 'Send failed');
                } finally {
                  setBusyId(null);
                }
              }}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-[#0078FF] hover:bg-[#0066DB] disabled:opacity-50 text-white text-xs font-extrabold cursor-pointer"
            >
              <Send className="h-3.5 w-3.5" />
              Send Email &amp; Log Thread
            </button>
          </div>
        </div>
      );
    }

    return null;
  }
};
