import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Mail,
  MailCheck,
  MessageSquare,
  Pin,
  Search,
  Send,
  Trash2,
} from 'lucide-react';
import { useCloudPlatform } from '../../context/CloudPlatformContext';
import { useEstimator } from '../../context/EstimatorContext';
import {
  PENDING_ONBOARDING_TENANT_ID,
  RegistrationCommCategory,
  RegistrationCommStatus,
} from '../../types/cloudModels';

const CATEGORY_LABELS: Record<RegistrationCommCategory, string> = {
  onboarding: 'Onboarding',
  registration: 'Registration',
  billing_license: 'Billing & License',
  domain_setup: 'Domain Setup',
  support: 'Support',
  announcement: 'Announcement',
};

const STATUS_LABELS: Record<RegistrationCommStatus, string> = {
  open: 'Open',
  awaiting_subscriber: 'Awaiting Subscriber',
  resolved: 'Resolved',
};

const QUICK_TEMPLATES: {
  label: string;
  category: RegistrationCommCategory;
  subject: string;
  body: string;
}[] = [
  {
    label: 'Welcome & Sign-In',
    category: 'onboarding',
    subject: 'Your Contractor Workspace & Field App Registration is Ready',
    body: 'Welcome aboard! Your isolated workspace and Contractor Admin access have been provisioned. Sign in with your verified Google email to configure your Price Book, branding, and invite your field crew to the Employee Light Field App.',
  },
  {
    label: 'Domain DNS Ready',
    category: 'domain_setup',
    subject: 'Custom Domain Routing Instructions',
    body: 'Your custom domain binding is registered on our platform. Please update your DNS A/AAAA and www CNAME records at your registrar and reply here once propagated so we can confirm SSL.',
  },
  {
    label: 'Seat / License Check-In',
    category: 'billing_license',
    subject: 'Subscription Plan & Crew Seat Allocation Check-In',
    body: 'Checking in on your current subscription tier and crew seat capacity. Reply here if you need additional field crew seats, plan upgrades, or renewal adjustments.',
  },
];

interface RegistrationCommsPanelProps {
  initialTenantFilter?: string;
}

export const RegistrationCommsPanel: React.FC<RegistrationCommsPanelProps> = ({
  initialTenantFilter,
}) => {
  const {
    isPlatformOwner,
    tenants,
    activeTenantId,
    activeTenant,
    registrationComms,
    sendRegistrationComm,
    updateRegistrationCommStatus,
    toggleRegistrationCommPinned,
    deleteRegistrationComm,
    subscriptionApplications,
  } = useCloudPlatform();
  const { showSnackbar } = useEstimator();

  const [composeTenantId, setComposeTenantId] = useState<string>(
    initialTenantFilter && initialTenantFilter !== 'all' ? initialTenantFilter : activeTenantId
  );
  const [composeAppId, setComposeAppId] = useState<string>('');
  const [category, setCategory] = useState<RegistrationCommCategory>('registration');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [recipientEmail, setRecipientEmail] = useState('');
  const [sending, setSending] = useState(false);

  // Filters
  const [tenantFilter, setTenantFilter] = useState<string>(initialTenantFilter || 'all');
  const [statusFilter, setStatusFilter] = useState<'all' | RegistrationCommStatus>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | RegistrationCommCategory>('all');
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    if (initialTenantFilter && initialTenantFilter !== 'all') {
      setTenantFilter(initialTenantFilter);
      setComposeTenantId(initialTenantFilter);
    }
  }, [initialTenantFilter]);

  const pendingApps = useMemo(
    () => subscriptionApplications.filter((a) => a.status === 'pending'),
    [subscriptionApplications]
  );

  const selectedPendingApp = useMemo(
    () => pendingApps.find((a) => a.id === composeAppId) || pendingApps[0],
    [pendingApps, composeAppId]
  );

  const selectedComposeTenant = useMemo(
    () => tenants.find((t) => t.id === composeTenantId) || activeTenant,
    [tenants, composeTenantId, activeTenant]
  );

  useEffect(() => {
    if (!isPlatformOwner) return;
    if (composeTenantId === PENDING_ONBOARDING_TENANT_ID) {
      setRecipientEmail(selectedPendingApp?.applicantEmail || '');
      if (selectedPendingApp && !composeAppId) {
        setComposeAppId(selectedPendingApp.id);
      }
    } else {
      setRecipientEmail(selectedComposeTenant.ownerEmail || '');
    }
  }, [
    isPlatformOwner,
    composeTenantId,
    composeAppId,
    selectedPendingApp,
    selectedComposeTenant.id,
    selectedComposeTenant.ownerEmail,
  ]);

  const filteredComms = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return registrationComms.filter((c) => {
      if (isPlatformOwner && tenantFilter !== 'all' && c.tenantId !== tenantFilter) return false;
      if (statusFilter !== 'all' && c.status !== statusFilter) return false;
      if (categoryFilter !== 'all' && c.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        c.subject.toLowerCase().includes(q) ||
        c.body.toLowerCase().includes(q) ||
        c.companyName.toLowerCase().includes(q) ||
        c.senderEmail.toLowerCase().includes(q) ||
        c.recipientEmail.toLowerCase().includes(q)
      );
    });
  }, [
    registrationComms,
    isPlatformOwner,
    tenantFilter,
    statusFilter,
    categoryFilter,
    searchQuery,
  ]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject.trim() || !body.trim()) {
      showSnackbar('Enter both a subject and message body.');
      return;
    }
    setSending(true);
    try {
      const isPendingCompose = isPlatformOwner && composeTenantId === PENDING_ONBOARDING_TENANT_ID;
      const sent = await sendRegistrationComm({
        tenantId: isPlatformOwner ? composeTenantId : activeTenantId,
        category,
        subject: subject.trim(),
        body: body.trim(),
        recipientEmail: recipientEmail.trim() || undefined,
        applicationId: isPendingCompose ? selectedPendingApp?.id : undefined,
        applicantUid: isPendingCompose ? selectedPendingApp?.applicantUid : undefined,
        sendEmailCopy: true,
      });
      setSubject('');
      setBody('');
      showSnackbar(
        sent.emailDeliveryStatus === 'sent'
          ? 'Registration email dispatched & thread saved'
          : 'Registration communication logged & live-notified'
      );
    } catch (err) {
      showSnackbar(err instanceof Error ? err.message : 'Unable to send communication.');
    } finally {
      setSending(false);
    }
  };

  const applyTemplate = (tpl: (typeof QUICK_TEMPLATES)[number]) => {
    setCategory(tpl.category);
    setSubject(tpl.subject);
    setBody(tpl.body);
  };

  const glassCardCls =
    'rounded-2xl bg-[#10284B]/72 backdrop-blur-md border border-sky-200/25 p-5 sm:p-6 shadow-lg';
  const inputCls =
    'w-full rounded-xl border border-sky-200/30 bg-[#08172E]/60 px-3 py-2 text-xs text-white placeholder:text-sky-100/50 focus:outline-none focus:border-[#0078FF]/55';

  const openCount = registrationComms.filter((c) => c.status === 'open').length;
  const awaitingCount = registrationComms.filter((c) => c.status === 'awaiting_subscriber').length;
  const resolvedCount = registrationComms.filter((c) => c.status === 'resolved').length;

  return (
    <div className="space-y-5">
      {/* KPI Summary */}
      <div className="grid grid-cols-3 gap-3">
        <div className={glassCardCls}>
          <div className="text-[10px] font-bold uppercase tracking-wider text-sky-200/75">
            Open / Needs Reply
          </div>
          <div className="mt-1 text-2xl font-black font-mono tabular-nums text-[#4DA3FF]">
            {openCount}
          </div>
        </div>
        <div className={glassCardCls}>
          <div className="text-[10px] font-bold uppercase tracking-wider text-sky-200/75">
            Awaiting Subscriber
          </div>
          <div className="mt-1 text-2xl font-black font-mono tabular-nums text-sky-300">
            {awaitingCount}
          </div>
        </div>
        <div className={glassCardCls}>
          <div className="text-[10px] font-bold uppercase tracking-wider text-sky-200/75">
            Resolved
          </div>
          <div className="mt-1 text-2xl font-black font-mono tabular-nums text-[#4DA3FF]">
            {resolvedCount}
          </div>
        </div>
      </div>

      {/* Composer */}
      <form onSubmit={(e) => void handleSend(e)} className={`${glassCardCls} space-y-4`}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-[#4DA3FF] text-[11px] font-extrabold uppercase tracking-[0.18em]">
              <MessageSquare className="h-3.5 w-3.5" />
              <span>Owner ↔ Subscriber Registration Channel</span>
            </div>
            <h2 className="text-base font-extrabold text-white mt-0.5">
              {isPlatformOwner
                ? 'Log or Send Subscriber Registration Communication'
                : 'Message Platform Owner'}
            </h2>
          </div>

          {isPlatformOwner && (
            <div className="flex flex-wrap gap-1.5">
              {QUICK_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.label}
                  type="button"
                  onClick={() => applyTemplate(tpl)}
                  className="px-2.5 py-1.5 rounded-lg border border-sky-200/25 bg-[#08172E]/65 hover:bg-white/10 text-[11px] font-bold text-sky-100 cursor-pointer"
                >
                  + {tpl.label}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {isPlatformOwner && (
            <div>
              <label className="block text-[11px] font-bold text-sky-100 mb-1">
                Subscriber / Applicant *
              </label>
              <select
                value={composeTenantId}
                onChange={(e) => setComposeTenantId(e.target.value)}
                className={inputCls}
              >
                {tenants.map((t) => (
                  <option key={t.id} value={t.id} className="bg-[#08172E]">
                    {t.companyName} ({t.slug})
                  </option>
                ))}
                <option value={PENDING_ONBOARDING_TENANT_ID} className="bg-[#08172E]">
                  Pending Onboarding Applicant ({pendingApps.length})
                </option>
              </select>
              {composeTenantId === PENDING_ONBOARDING_TENANT_ID && pendingApps.length > 0 && (
                <select
                  value={composeAppId || selectedPendingApp?.id || ''}
                  onChange={(e) => setComposeAppId(e.target.value)}
                  className={`${inputCls} mt-2`}
                  aria-label="Select pending applicant"
                >
                  {pendingApps.map((a) => (
                    <option key={a.id} value={a.id} className="bg-[#08172E]">
                      {a.companyName} ({a.applicantEmail})
                    </option>
                  ))}
                </select>
              )}
            </div>
          )}

          <div>
            <label className="block text-[11px] font-bold text-sky-100 mb-1">Category</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as RegistrationCommCategory)}
              className={inputCls}
            >
              {(Object.keys(CATEGORY_LABELS) as RegistrationCommCategory[]).map((key) => (
                <option key={key} value={key} className="bg-[#08172E]">
                  {CATEGORY_LABELS[key]}
                </option>
              ))}
            </select>
          </div>

          {isPlatformOwner && (
            <div>
              <label className="block text-[11px] font-bold text-sky-100 mb-1">
                Subscriber Contact Email
              </label>
              <input
                type="email"
                value={recipientEmail}
                onChange={(e) => setRecipientEmail(e.target.value)}
                placeholder="owner@subscribercompany.com"
                className={`${inputCls} font-mono`}
              />
            </div>
          )}
        </div>

        <div>
          <label className="block text-[11px] font-bold text-sky-100 mb-1">Subject *</label>
          <input
            type="text"
            required
            maxLength={160}
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="e.g., Onboarding registration details, seat increase, or DNS setup"
            className={inputCls}
          />
        </div>

        <div>
          <label className="block text-[11px] font-bold text-sky-100 mb-1">Message *</label>
          <textarea
            rows={3}
            required
            maxLength={2000}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Write registration instructions, licensing updates, or subscriber follow-up notes..."
            className={inputCls}
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] text-sky-200/70">
            Stored securely in Firestore and visible to the Platform Owner and that subscriber&apos;s
            Contractor Admin.
          </span>
          <button
            type="submit"
            disabled={sending}
            className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[#0078FF] hover:bg-[#0078FF] disabled:opacity-50 text-white text-xs font-extrabold cursor-pointer"
          >
            <Send className="h-3.5 w-3.5" />
            {sending ? 'Sending...' : 'Send Communication'}
          </button>
        </div>
      </form>

      {/* Filter Bar */}
      <div className={`${glassCardCls} flex flex-wrap items-center gap-2.5`}>
        <div className="relative flex-1 min-w-[200px]">
          <Search className="h-4 w-4 text-sky-200/60 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search subject, message, subscriber, or email..."
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-sky-200/25 bg-[#08172E]/55 text-xs text-white placeholder:text-sky-100/50 focus:outline-none focus:border-[#0078FF]/55"
          />
        </div>

        {isPlatformOwner && (
          <select
            value={tenantFilter}
            onChange={(e) => setTenantFilter(e.target.value)}
            className="rounded-xl border border-sky-200/25 bg-[#08172E]/55 px-3 py-2 text-xs font-bold text-white cursor-pointer"
          >
            <option value="all" className="bg-[#08172E]">
              All Subscribers &amp; Applicants
            </option>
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

        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value as 'all' | RegistrationCommCategory)}
          className="rounded-xl border border-sky-200/25 bg-[#08172E]/55 px-3 py-2 text-xs font-bold text-white cursor-pointer"
        >
          <option value="all" className="bg-[#08172E]">
            All Categories
          </option>
          {(Object.keys(CATEGORY_LABELS) as RegistrationCommCategory[]).map((key) => (
            <option key={key} value={key} className="bg-[#08172E]">
              {CATEGORY_LABELS[key]}
            </option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'all' | RegistrationCommStatus)}
          className="rounded-xl border border-sky-200/25 bg-[#08172E]/55 px-3 py-2 text-xs font-bold text-white cursor-pointer"
        >
          <option value="all" className="bg-[#08172E]">
            All Statuses
          </option>
          <option value="open" className="bg-[#08172E]">
            Open
          </option>
          <option value="awaiting_subscriber" className="bg-[#08172E]">
            Awaiting Subscriber
          </option>
          <option value="resolved" className="bg-[#08172E]">
            Resolved
          </option>
        </select>
      </div>

      {/* Communications Feed */}
      <div className="space-y-3">
        {filteredComms.length === 0 ? (
          <div className={`${glassCardCls} py-10 text-center text-xs text-sky-100/75`}>
            No registration communications match the current filter. Use the composer above to send
            onboarding or registration messages to any subscriber.
          </div>
        ) : (
          filteredComms.map((comm) => {
            const safeMailto =
              comm.recipientEmail && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(comm.recipientEmail)
                ? `mailto:${encodeURIComponent(comm.recipientEmail)}?subject=${encodeURIComponent(
                    comm.subject
                  )}&body=${encodeURIComponent(comm.body)}`
                : null;

            return (
              <article
                key={comm.id}
                className={`${glassCardCls} space-y-3 ${
                  comm.pinned ? 'border-[#0078FF]/55' : ''
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-[11px]">
                      {comm.pinned && (
                        <span className="inline-flex items-center gap-1 font-extrabold text-[#4DA3FF]">
                          <Pin className="h-3 w-3" /> Pinned
                        </span>
                      )}
                      <span className="font-extrabold text-white">{comm.companyName}</span>
                      <span className="text-sky-200/60">·</span>
                      <span className="font-bold text-sky-300">
                        {CATEGORY_LABELS[comm.category]}
                      </span>
                      <span className="text-sky-200/60">·</span>
                      <span
                        className={`font-bold ${
                          comm.senderRole === 'platform_owner'
                            ? 'text-[#4DA3FF]'
                            : 'text-[#4DA3FF]'
                        }`}
                      >
                        {comm.senderRole === 'platform_owner'
                          ? 'Platform Owner'
                          : 'Subscriber Admin'}
                      </span>
                      {comm.emailDeliveryStatus && comm.emailDeliveryStatus !== 'not_sent' && (
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[10px] font-bold ${
                            comm.emailDeliveryStatus === 'sent'
                              ? 'border-emerald-300/40 bg-emerald-500/15 text-emerald-200'
                              : 'border-sky-200/25 bg-[#08172E]/70 text-sky-200'
                          }`}
                        >
                          <MailCheck className="h-3 w-3" />
                          {comm.emailDeliveryStatus === 'sent' ? 'Email Dispatched' : 'Logged In-App'}
                        </span>
                      )}
                    </div>
                    <h3 className="text-sm sm:text-base font-extrabold text-white">
                      {comm.subject}
                    </h3>
                    <div className="text-[11px] font-mono text-sky-200/70">
                      From: {comm.senderName} ({comm.senderEmail})
                      {comm.recipientEmail ? ` → ${comm.recipientEmail}` : ''}
                      {comm.createdAtLabel ? ` · ${comm.createdAtLabel}` : ''}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <select
                      value={comm.status}
                      onChange={(e) =>
                        void updateRegistrationCommStatus(
                          comm.id,
                          e.target.value as RegistrationCommStatus
                        )
                      }
                      aria-label="Communication status"
                      className="rounded-lg border border-sky-200/25 bg-[#08172E]/75 px-2.5 py-1 text-[11px] font-bold text-white cursor-pointer"
                    >
                      {(Object.keys(STATUS_LABELS) as RegistrationCommStatus[]).map((st) => (
                        <option key={st} value={st} className="bg-[#08172E]">
                          {STATUS_LABELS[st]}
                        </option>
                      ))}
                    </select>

                    {comm.status !== 'resolved' && (
                      <button
                        type="button"
                        onClick={() => void updateRegistrationCommStatus(comm.id, 'resolved')}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#0078FF]/35 bg-[#08172E]/85 hover:bg-[#08172E]/85 text-[11px] font-bold text-[#4DA3FF] cursor-pointer"
                      >
                        <CheckCircle2 className="h-3 w-3" />
                        Resolve
                      </button>
                    )}

                    {safeMailto && (
                      <a
                        href={safeMailto}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-sky-200/25 hover:bg-white/10 text-[11px] font-bold text-sky-100"
                        title="Open in default email client"
                      >
                        <Mail className="h-3 w-3" />
                        Email
                      </a>
                    )}

                    {isPlatformOwner && (
                      <>
                        <button
                          type="button"
                          onClick={() => void toggleRegistrationCommPinned(comm.id)}
                          className={`p-1.5 rounded-lg border border-sky-200/20 cursor-pointer ${
                            comm.pinned
                              ? 'bg-[#0078FF]/25 text-[#4DA3FF]'
                              : 'text-sky-200/70 hover:bg-white/10 hover:text-white'
                          }`}
                          title={comm.pinned ? 'Unpin' : 'Pin to top'}
                        >
                          <Pin className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void deleteRegistrationComm(comm.id)}
                          className="p-1.5 rounded-lg text-sky-200/70 hover:text-[#E6E6E6] hover:bg-[#08172E]/90 cursor-pointer"
                          title="Delete communication"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                </div>

                <p className="text-xs sm:text-sm text-sky-100/90 leading-relaxed whitespace-pre-wrap rounded-xl bg-[#08172E]/45 border border-sky-200/15 p-3.5">
                  {comm.body}
                </p>
              </article>
            );
          })
        )}
      </div>
    </div>
  );
};
