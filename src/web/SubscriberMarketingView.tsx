import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  CheckCircle2,
  ClipboardList,
  Clock,
  Copy,
  Edit3,
  FileSpreadsheet,
  Globe,
  HardHat,
  Layers,
  Lock,
  LogOut,
  Mail,
  MailCheck,
  Save,
  Send,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { useCloudPlatform } from '../context/CloudPlatformContext';
import {
  PENDING_ONBOARDING_TENANT_ID,
  SUBSCRIPTION_PLAN_CATALOG,
  SubscriptionApplicationRecord,
  SubscriptionBillingCycle,
  SubscriptionPlanTier,
} from '../types/cloudModels';
import { BlueprintBackdrop, ConfirmActionDialog } from '../components/CommonComponents';
import { DEFAULT_BRAND_EMBLEM } from '../domain/brandDefaults';

const PLATFORM_FEATURES = [
  {
    icon: Globe,
    title: 'White-Label Contractor Website',
    desc: 'Your own branded website with custom domain routing, interior/exterior service galleries, and an interactive homeowner self-estimator.',
  },
  {
    icon: FileSpreadsheet,
    title: 'Precision Room-by-Room Estimator',
    desc: 'Scope interior and exterior projects fast with customizable labor rates, material multipliers, and a locked company price book.',
  },
  {
    icon: Smartphone,
    title: 'Full Mobile Field App',
    desc: 'Build estimates, manage customers, generate PDFs, and track job expenses straight from the job site on phones and tablets.',
  },
  {
    icon: HardHat,
    title: 'Employee Light Crew App',
    desc: 'Give field crew role-scoped access to daily checklists, crew messaging, and time logging without exposing office pricing.',
  },
  {
    icon: ClipboardList,
    title: 'Interactive Client Proposals',
    desc: 'Send itemized digital proposals and estimates clients can review and approve online with clear deposits and payment terms.',
  },
  {
    icon: ShieldCheck,
    title: 'Google-Authenticated Security',
    desc: 'Every subscriber, administrator, and crew member signs in through verified Google accounts inside an isolated cloud workspace.',
  },
];

export const SubscriberMarketingView: React.FC = () => {
  const {
    user,
    authBusy,
    authError,
    isPlatformOwner,
    signIn,
    signOut,
    goBackMode,
    setMode,
    setOwnerSection,
    switchActiveTenant,
    launchFieldAppVariant,
    buildSubscribeMarketingUrl,
    subscriptionApplications,
    submitSubscriptionApplication,
    updateSubscriptionApplication,
    deleteSubscriptionApplication,
    registrationComms,
    sendRegistrationComm,
    workflowLock,
    navigationLockNotice,
    clearNavigationLockNotice,
  } = useCloudPlatform();

  const [commSubject, setCommSubject] = useState('');
  const [commBody, setCommBody] = useState('');
  const [sendingComm, setSendingComm] = useState(false);

  const [billingCycle, setBillingCycle] = useState<SubscriptionBillingCycle>('monthly');
  const [selectedTier, setSelectedTier] = useState<SubscriptionPlanTier>('pro');
  const [companyName, setCompanyName] = useState('');
  const [contactName, setContactName] = useState('');
  const [phone, setPhone] = useState('');
  const [serviceArea, setServiceArea] = useState('');
  const [desiredDomain, setDesiredDomain] = useState('');
  const [requestedSeats, setRequestedSeats] = useState('10');
  const [notes, setNotes] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [copiedUrl, setCopiedUrl] = useState(false);

  // Inline editing for applicant's own pending application
  const [editingAppId, setEditingAppId] = useState<string | null>(null);
  const [editCompanyName, setEditCompanyName] = useState('');
  const [editContactName, setEditContactName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editServiceArea, setEditServiceArea] = useState('');
  const [editDesiredDomain, setEditDesiredDomain] = useState('');
  const [editPlanTier, setEditPlanTier] = useState<SubscriptionPlanTier>('pro');
  const [editBillingCycle, setEditBillingCycle] = useState<SubscriptionBillingCycle>('monthly');
  const [editRequestedSeats, setEditRequestedSeats] = useState('10');
  const [editNotes, setEditNotes] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  const [confirmWithdrawApp, setConfirmWithdrawApp] = useState<SubscriptionApplicationRecord | null>(
    null
  );

  const applySectionRef = useRef<HTMLElement | null>(null);
  const plansSectionRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (user?.displayName && !contactName) {
      setContactName(user.displayName);
    }
  }, [user?.displayName, contactName]);

  const isVerifiedGoogle = Boolean(user && user.emailVerified && user.email);
  const selectedPlan =
    SUBSCRIPTION_PLAN_CATALOG.find((p) => p.tier === selectedTier) || SUBSCRIPTION_PLAN_CATALOG[1];
  const myApplications = isPlatformOwner
    ? subscriptionApplications.filter((a) => a.applicantUid === user?.uid)
    : subscriptionApplications;

  const handleSelectPlan = (tier: SubscriptionPlanTier, scrollToForm = true) => {
    setSelectedTier(tier);
    const plan = SUBSCRIPTION_PLAN_CATALOG.find((p) => p.tier === tier);
    if (plan) {
      setRequestedSeats(String(plan.includedSeats));
    }
    if (scrollToForm) {
      applySectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleCopySignupUrl = async () => {
    const url = buildSubscribeMarketingUrl();
    try {
      await navigator.clipboard.writeText(url);
      setCopiedUrl(true);
      window.setTimeout(() => setCopiedUrl(false), 2600);
    } catch {
      setFeedback({ type: 'ok', text: `Shareable Subscription Link: ${url}` });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (!isVerifiedGoogle) {
      setFeedback({ type: 'err', text: 'Sign in with your Google email account first to apply.' });
      return;
    }
    if (companyName.trim().length < 2) {
      setFeedback({ type: 'err', text: 'Please enter your contracting business name.' });
      return;
    }
    setSubmitting(true);
    try {
      await submitSubscriptionApplication({
        contactName: contactName.trim() || user?.displayName || 'Subscriber Applicant',
        companyName: companyName.trim(),
        phone: phone.trim(),
        serviceArea: serviceArea.trim(),
        desiredDomain: desiredDomain.trim(),
        planTier: selectedTier,
        billingCycle,
        requestedSeats: Number(requestedSeats) || selectedPlan.includedSeats,
        notes: notes.trim(),
      });
      setCompanyName('');
      setPhone('');
      setServiceArea('');
      setDesiredDomain('');
      setNotes('');
      setFeedback({
        type: 'ok',
        text: 'Subscription application submitted with your verified Google email. The Platform Owner will review and approve your workspace shortly.',
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to submit application.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const startEditingApp = (app: SubscriptionApplicationRecord) => {
    setEditingAppId(app.id);
    setEditCompanyName(app.companyName);
    setEditContactName(app.contactName);
    setEditPhone(app.phone);
    setEditServiceArea(app.serviceArea);
    setEditDesiredDomain(app.desiredDomain);
    setEditPlanTier(app.planTier);
    setEditBillingCycle(app.billingCycle);
    setEditRequestedSeats(String(app.requestedSeats));
    setEditNotes(app.notes);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingAppId) return;
    setSavingEdit(true);
    setFeedback(null);
    try {
      await updateSubscriptionApplication(editingAppId, {
        companyName: editCompanyName.trim(),
        contactName: editContactName.trim(),
        phone: editPhone.trim(),
        serviceArea: editServiceArea.trim(),
        desiredDomain: editDesiredDomain.trim(),
        planTier: editPlanTier,
        billingCycle: editBillingCycle,
        requestedSeats: Number(editRequestedSeats) || 5,
        notes: editNotes.trim(),
      });
      setEditingAppId(null);
      setFeedback({ type: 'ok', text: 'Pending subscription application updated.' });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Could not update application.',
      });
    } finally {
      setSavingEdit(false);
    }
  };

  const handleConfirmWithdraw = async () => {
    if (!confirmWithdrawApp) return;
    const target = confirmWithdrawApp;
    setConfirmWithdrawApp(null);
    try {
      await deleteSubscriptionApplication(target.id);
      if (editingAppId === target.id) setEditingAppId(null);
      setFeedback({ type: 'ok', text: `Application for "${target.companyName}" withdrawn.` });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Could not delete application.',
      });
    }
  };

  const handleBack = () => {
    if (!goBackMode()) {
      setMode(isPlatformOwner ? 'platform_owner' : 'public_site');
    }
  };

  return (
    <BlueprintBackdrop lockedViewport>
      {/* Top Architectural Navigation Bar */}
      <header className="shrink-0 z-30 w-full px-4 sm:px-6 py-3 border-b border-[#2A4E7D] bg-[#0B1F3B]/95 backdrop-blur-md">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={handleBack}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[6px] thdr-btn-steel text-xs font-bold cursor-pointer shrink-0"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back
            </button>
            <img
              src={DEFAULT_BRAND_EMBLEM}
              alt="THDR Monogram"
              className="h-9 w-9 rounded-[8px] object-contain shrink-0 drop-shadow-[0_0_8px_rgba(0,120,255,0.45)]"
            />
            <div className="min-w-0">
              <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#7CC0FF] truncate">
                THDR Contracting SaaS Platform
              </div>
              <div className="text-sm sm:text-base font-extrabold text-white tracking-wide truncate">
                Contractor Subscription Portal
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {isPlatformOwner && (
              <button
                type="button"
                onClick={() => {
                  setMode('platform_owner');
                  setOwnerSection('contractors');
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[6px] thdr-btn-electric text-xs font-bold cursor-pointer"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                Owner Approvals
              </button>
            )}
            {isVerifiedGoogle ? (
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-[6px] border border-[#2A4E7D] bg-[#10284B]/90 text-xs text-white">
                <MailCheck className="h-3.5 w-3.5 text-[#7CC0FF] shrink-0" />
                <span className="truncate max-w-[170px] font-semibold">{user?.email}</span>
                <button
                  type="button"
                  onClick={signOut}
                  disabled={authBusy}
                  className="text-[#9EC8FF] hover:text-white cursor-pointer pl-1 border-l border-[#2A4E7D]"
                  title="Switch Google Account"
                >
                  <LogOut className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={signIn}
                disabled={authBusy}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-[6px] thdr-btn-electric text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                <MailCheck className="h-3.5 w-3.5" />
                {authBusy ? 'Connecting...' : 'Sign In with Google'}
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Scrollable Content */}
      <main className="flex-1 min-h-0 overflow-y-auto overscroll-contain">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-10 space-y-10">
          {navigationLockNotice && (
            <div className="rounded-[8px] border border-amber-300/45 bg-amber-950/70 px-4 py-3 flex items-center justify-between gap-3 text-xs text-amber-100 shadow-md">
              <div className="flex items-center gap-2.5">
                <Lock className="h-4 w-4 text-amber-300 shrink-0" />
                <span>{navigationLockNotice}</span>
              </div>
              <button
                type="button"
                onClick={clearNavigationLockNotice}
                className="p-1 text-amber-200 hover:text-white cursor-pointer"
                aria-label="Dismiss navigation lock message"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          {!isPlatformOwner && isVerifiedGoogle && (
            <div className="thdr-panel p-4 sm:p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#7CC0FF]">
                  Automatic Subscriber Onboarding &amp; Access Path
                </div>
                <span className="px-2.5 py-0.5 rounded-[4px] border border-[#0078FF]/60 bg-[#0078FF]/20 text-[10px] font-extrabold uppercase tracking-wider text-white">
                  {workflowLock === 'contractor_admin_active'
                    ? 'Workspace Auto-Unlocked'
                    : workflowLock === 'subscriber_rejected'
                      ? 'Revisions Needed'
                      : myApplications.some((a) => a.status === 'pending')
                        ? 'Awaiting Owner Approval (Portal Locked)'
                        : 'Step 2: Submit Application'}
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                {[
                  {
                    step: '1. Google Verified',
                    done: true,
                    desc: user?.email || 'Authenticated',
                  },
                  {
                    step: '2. Application Sent',
                    done: myApplications.length > 0,
                    desc:
                      myApplications.length > 0
                        ? myApplications[0].companyName
                        : 'Complete form below',
                  },
                  {
                    step: '3. Owner Approval & Email',
                    done: myApplications.some((a) => a.status === 'approved'),
                    desc: myApplications.some((a) => a.status === 'pending')
                      ? 'Reviewing & emailing'
                      : 'Instant welcome email',
                  },
                  {
                    step: '4. Admin Portal Unlocked',
                    done: workflowLock === 'contractor_admin_active',
                    desc: 'Auto-enters workspace',
                  },
                ].map((s) => (
                  <div
                    key={s.step}
                    className={`rounded-[6px] border p-2.5 ${
                      s.done
                        ? 'border-[#0078FF]/70 bg-[#0078FF]/15 text-white'
                        : 'border-[#2A4E7D]/70 bg-[#08172E]/70 text-[#E6E6E6]/75'
                    }`}
                  >
                    <div className="font-bold text-[11px] flex items-center gap-1.5">
                      <CheckCircle2
                        className={`h-3.5 w-3.5 shrink-0 ${
                          s.done ? 'text-emerald-300' : 'text-[#9EC8FF]/40'
                        }`}
                      />
                      <span>{s.step}</span>
                    </div>
                    <div className="text-[10px] opacity-80 truncate mt-0.5">{s.desc}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Platform Owner Marketing Share Banner */}
          {isPlatformOwner && (
            <div className="thdr-panel thdr-panel-active p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#7CC0FF] flex items-center gap-1.5">
                  <Sparkles className="h-3.5 w-3.5" />
                  Owner Marketing Mode — Shareable Subscription Page
                </div>
                <p className="text-xs sm:text-sm text-[#E6E6E6]">
                  Send this link to prospective contracting companies. They authenticate with Google email, pick a plan, and appear in your Owner Approvals queue for one-click approval, editing, or deletion.
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0 flex-wrap">
                <button
                  type="button"
                  onClick={handleCopySignupUrl}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[6px] thdr-btn-electric text-xs font-bold cursor-pointer"
                >
                  {copiedUrl ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  {copiedUrl ? 'Link Copied' : 'Copy Marketing Link'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('platform_owner');
                    setOwnerSection('contractors');
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[6px] thdr-btn-steel text-xs font-bold cursor-pointer"
                >
                  Manage Approvals
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}

          {/* Hero Section */}
          <section className="thdr-panel p-6 sm:p-10 relative overflow-hidden">
            <div className="max-w-3xl space-y-5 relative z-10">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-[4px] border border-[#0078FF]/60 bg-[#0078FF]/15 text-[11px] font-bold uppercase tracking-[0.18em] text-[#9EC8FF]">
                <Layers className="h-3.5 w-3.5" />
                All-In-One Remodeling &amp; Contracting Ecosystem
              </div>

              <h1 className="text-2xl sm:text-4xl lg:text-[42px] font-extrabold text-white leading-tight tracking-wide">
                Run Your Estimating, Field Crew &amp; Branded Website From One Platform.
              </h1>

              <p className="text-sm sm:text-base text-[#E6E6E6] leading-relaxed max-w-2xl">
                Built specifically for remodeling and construction contractors. Launch your own white-label website, price room-by-room estimates on-site, send interactive proposals, and manage your field team with verified Google authentication.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() =>
                    plansSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                  }
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-[6px] thdr-btn-electric text-sm font-bold cursor-pointer"
                >
                  View Subscription Plans
                  <ArrowRight className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    applySectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                  }
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-[6px] thdr-btn-steel text-sm font-bold cursor-pointer"
                >
                  <MailCheck className="h-4 w-4" />
                  Apply with Google Email
                </button>
              </div>
            </div>

            {/* Architectural Metric Strip */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mt-8 pt-6 border-t border-[#2A4E7D]/80">
              {[
                { label: 'Isolated Cloud Workspaces', value: '100% Dedicated' },
                { label: 'Account Authentication', value: 'Google Verified' },
                { label: 'Mobile & Desktop Apps', value: 'Admin + Field + Crew' },
                { label: 'White-Label Branding', value: 'Custom Domains' },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="p-3.5 rounded-[6px] border border-[#2A4E7D]/70 bg-[#08172E]/80"
                >
                  <div className="text-xs text-[#9EC8FF] font-semibold uppercase tracking-wider">
                    {stat.label}
                  </div>
                  <div className="text-base sm:text-lg font-extrabold text-white mt-0.5">
                    {stat.value}
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Platform Capabilities Grid */}
          <section className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#7CC0FF]">
                  Engineered For Contractors
                </div>
                <h2 className="text-xl sm:text-2xl font-extrabold text-white mt-1">
                  Everything Included In Your Subscription
                </h2>
              </div>
              <p className="text-xs sm:text-sm text-[#E6E6E6]/85 max-w-md">
                Every approved contractor receives a completely isolated multi-user environment with role-based permissions.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {PLATFORM_FEATURES.map((feat) => {
                const Icon = feat.icon;
                return (
                  <div key={feat.title} className="thdr-panel p-5 space-y-2.5">
                    <div className="h-10 w-10 rounded-[6px] border border-[#0078FF]/60 bg-[#0078FF]/15 flex items-center justify-center text-[#7CC0FF]">
                      <Icon className="h-5 w-5" />
                    </div>
                    <h3 className="text-sm sm:text-base font-bold text-white">{feat.title}</h3>
                    <p className="text-xs sm:text-sm text-[#E6E6E6]/85 leading-relaxed">
                      {feat.desc}
                    </p>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Pricing Plans Section */}
          <section ref={plansSectionRef} className="space-y-5 scroll-mt-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#7CC0FF]">
                  Transparent Licensing
                </div>
                <h2 className="text-xl sm:text-2xl font-extrabold text-white mt-1">
                  Choose Your Contractor Subscription Tier
                </h2>
              </div>

              {/* Monthly / Annual Billing Toggle */}
              <div className="inline-flex items-center p-1 rounded-[6px] border border-[#2A4E7D] bg-[#08172E] self-start sm:self-auto">
                <button
                  type="button"
                  onClick={() => setBillingCycle('monthly')}
                  className={`px-3.5 py-1.5 rounded-[4px] border text-xs font-bold cursor-pointer transition-all ${
                    billingCycle === 'monthly'
                      ? 'thdr-tab-electric'
                      : 'border-transparent text-[#E6E6E6] hover:text-white'
                  }`}
                >
                  Monthly
                </button>
                <button
                  type="button"
                  onClick={() => setBillingCycle('annual')}
                  className={`px-3.5 py-1.5 rounded-[4px] border text-xs font-bold cursor-pointer transition-all ${
                    billingCycle === 'annual'
                      ? 'thdr-tab-electric'
                      : 'border-transparent text-[#E6E6E6] hover:text-white'
                  }`}
                >
                  Annual · Save 20%
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              {SUBSCRIPTION_PLAN_CATALOG.map((plan) => {
                const isSelected = selectedTier === plan.tier;
                const price =
                  billingCycle === 'annual' ? plan.annualMonthlyPrice : plan.monthlyPrice;
                return (
                  <div
                    key={plan.tier}
                    className={`thdr-panel p-6 flex flex-col justify-between gap-5 transition-all ${
                      isSelected || plan.recommended ? 'thdr-panel-active' : ''
                    }`}
                  >
                    <div className="space-y-4">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold uppercase tracking-[0.18em] text-[#7CC0FF]">
                          {plan.tier}
                        </span>
                        {plan.recommended && (
                          <span className="px-2.5 py-0.5 rounded-[4px] bg-[#0078FF] text-white text-[10px] font-extrabold uppercase tracking-wider">
                            Most Popular
                          </span>
                        )}
                      </div>

                      <div>
                        <h3 className="text-lg font-extrabold text-white">{plan.name}</h3>
                        <p className="text-xs text-[#E6E6E6]/80 mt-1 leading-relaxed">
                          {plan.tagline}
                        </p>
                      </div>

                      <div className="pb-4 border-b border-[#2A4E7D]/80">
                        <div className="flex items-baseline gap-1.5">
                          <span className="text-3xl sm:text-4xl font-extrabold text-white">
                            ${price}
                          </span>
                          <span className="text-xs text-[#9EC8FF] font-semibold">
                            / month {billingCycle === 'annual' ? '(billed annually)' : ''}
                          </span>
                        </div>
                        <div className="text-xs text-[#E6E6E6] mt-1 font-semibold flex items-center gap-1.5">
                          <Users className="h-3.5 w-3.5 text-[#0078FF]" />
                          Includes up to {plan.includedSeats} team seats
                        </div>
                      </div>

                      <ul className="space-y-2.5">
                        {plan.highlights.map((item) => (
                          <li key={item} className="flex items-start gap-2 text-xs sm:text-sm text-[#E6E6E6]">
                            <CheckCircle2 className="h-4 w-4 text-[#0078FF] shrink-0 mt-0.5" />
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleSelectPlan(plan.tier, true)}
                      className={`w-full py-2.5 px-4 rounded-[6px] text-xs font-bold uppercase tracking-wider cursor-pointer transition-colors ${
                        isSelected ? 'thdr-btn-electric' : 'thdr-btn-steel'
                      }`}
                    >
                      {isSelected ? `Selected: ${plan.name}` : `Select ${plan.name}`}
                    </button>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Subscription Application & Google Authentication Section */}
          <section ref={applySectionRef} className="grid grid-cols-1 lg:grid-cols-12 gap-6 scroll-mt-4">
            {/* Left Column: Step 1 Google Email Verification + Live Status */}
            <div className="lg:col-span-5 space-y-5">
              <div className="thdr-panel p-5 sm:p-6 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#7CC0FF]">
                    Step 1 · Required
                  </span>
                  <Lock className="h-4 w-4 text-[#0078FF]" />
                </div>
                <h3 className="text-lg font-extrabold text-white">
                  Google Email Authentication
                </h3>
                <p className="text-xs sm:text-sm text-[#E6E6E6]/85 leading-relaxed">
                  We verify every contractor subscriber with Google authentication. Once the Platform Owner approves your request, this exact Google email becomes your Contractor Administrator login.
                </p>

                {isVerifiedGoogle ? (
                  <div className="p-4 rounded-[6px] border border-[#0078FF]/70 bg-[#0078FF]/15 space-y-3">
                    <div className="flex items-center gap-2.5">
                      <CheckCircle2 className="h-5 w-5 text-[#7CC0FF] shrink-0" />
                      <div className="min-w-0">
                        <div className="text-xs font-bold uppercase tracking-wider text-[#9EC8FF]">
                          Google Email Verified
                        </div>
                        <div className="text-sm font-extrabold text-white truncate">
                          {user?.email}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={signOut}
                      disabled={authBusy}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[6px] thdr-btn-steel text-xs font-bold cursor-pointer"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      Switch Google Account
                    </button>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <button
                      type="button"
                      onClick={signIn}
                      disabled={authBusy}
                      className="w-full py-3 px-4 rounded-[6px] thdr-btn-electric text-sm font-bold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                    >
                      <MailCheck className="h-4 w-4" />
                      {authBusy ? 'Authenticating with Google...' : 'Verify Email & Sign In with Google'}
                    </button>
                    {authError && (
                      <div className="p-3 rounded-[6px] border border-[#E6E6E6]/40 bg-[#08172E] text-xs text-white">
                        {authError}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* How Approval Works */}
              <div className="thdr-panel p-5 space-y-3">
                <div className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#7CC0FF]">
                  Onboarding Process
                </div>
                <ol className="space-y-2.5 text-xs sm:text-sm text-[#E6E6E6]">
                  <li className="flex items-start gap-2.5">
                    <span className="h-5 w-5 rounded-[4px] bg-[#0078FF] text-white text-[11px] font-extrabold flex items-center justify-center shrink-0 mt-0.5">
                      1
                    </span>
                    <span>Sign in and authenticate your business email using Google.</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="h-5 w-5 rounded-[4px] bg-[#0078FF] text-white text-[11px] font-extrabold flex items-center justify-center shrink-0 mt-0.5">
                      2
                    </span>
                    <span>Choose your subscription tier and submit your company details.</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="h-5 w-5 rounded-[4px] bg-[#0078FF] text-white text-[11px] font-extrabold flex items-center justify-center shrink-0 mt-0.5">
                      3
                    </span>
                    <span>The Platform Owner reviews, approves, and provisions your isolated workspace.</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="h-5 w-5 rounded-[4px] bg-[#0078FF] text-white text-[11px] font-extrabold flex items-center justify-center shrink-0 mt-0.5">
                      4
                    </span>
                    <span>Launch your Admin Portal, Field App, and Branded Website immediately.</span>
                  </li>
                </ol>
              </div>
            </div>

            {/* Right Column: Step 2 Subscription Application Form */}
            <div className="lg:col-span-7">
              <form onSubmit={handleSubmit} className="thdr-panel p-5 sm:p-7 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#2A4E7D]/80">
                  <div>
                    <div className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#7CC0FF]">
                      Step 2 · Subscription Request
                    </div>
                    <h3 className="text-lg sm:text-xl font-extrabold text-white mt-0.5">
                      Apply For Your Contractor Workspace
                    </h3>
                  </div>
                  <div className="px-3 py-1.5 rounded-[6px] border border-[#0078FF]/70 bg-[#0078FF]/15 text-xs font-bold text-white">
                    {selectedPlan.name} · $
                    {billingCycle === 'annual'
                      ? selectedPlan.annualMonthlyPrice
                      : selectedPlan.monthlyPrice}
                    /mo
                  </div>
                </div>

                {feedback && (
                  <div
                    className={`p-3.5 rounded-[6px] border text-xs sm:text-sm font-semibold ${
                      feedback.type === 'ok'
                        ? 'border-[#0078FF] bg-[#0078FF]/20 text-white'
                        : 'border-[#E6E6E6]/60 bg-[#08172E] text-white'
                    }`}
                  >
                    {feedback.text}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <label className="space-y-1.5 block">
                    <span className="text-xs font-bold uppercase tracking-wider text-[#9EC8FF]">
                      Company / Business Name *
                    </span>
                    <input
                      type="text"
                      required
                      maxLength={140}
                      value={companyName}
                      onChange={(e) => setCompanyName(e.target.value)}
                      placeholder="e.g. Summit Ridge Remodeling LLC"
                      disabled={!isVerifiedGoogle || submitting}
                      className="w-full px-3.5 py-2.5 rounded-[6px] bg-[#08172E] border border-[#2A4E7D] text-sm text-white placeholder-[#9EC8FF]/45 focus:outline-none focus:border-[#0078FF] disabled:opacity-50"
                    />
                  </label>

                  <label className="space-y-1.5 block">
                    <span className="text-xs font-bold uppercase tracking-wider text-[#9EC8FF]">
                      Owner / Contact Full Name *
                    </span>
                    <input
                      type="text"
                      required
                      maxLength={120}
                      value={contactName}
                      onChange={(e) => setContactName(e.target.value)}
                      placeholder="Full Name"
                      disabled={!isVerifiedGoogle || submitting}
                      className="w-full px-3.5 py-2.5 rounded-[6px] bg-[#08172E] border border-[#2A4E7D] text-sm text-white placeholder-[#9EC8FF]/45 focus:outline-none focus:border-[#0078FF] disabled:opacity-50"
                    />
                  </label>

                  <label className="space-y-1.5 block">
                    <span className="text-xs font-bold uppercase tracking-wider text-[#9EC8FF]">
                      Business Phone
                    </span>
                    <input
                      type="tel"
                      maxLength={40}
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="(555) 234-5678"
                      disabled={!isVerifiedGoogle || submitting}
                      className="w-full px-3.5 py-2.5 rounded-[6px] bg-[#08172E] border border-[#2A4E7D] text-sm text-white placeholder-[#9EC8FF]/45 focus:outline-none focus:border-[#0078FF] disabled:opacity-50"
                    />
                  </label>

                  <label className="space-y-1.5 block">
                    <span className="text-xs font-bold uppercase tracking-wider text-[#9EC8FF]">
                      Primary Service Area
                    </span>
                    <input
                      type="text"
                      maxLength={160}
                      value={serviceArea}
                      onChange={(e) => setServiceArea(e.target.value)}
                      placeholder="City, County, or Region"
                      disabled={!isVerifiedGoogle || submitting}
                      className="w-full px-3.5 py-2.5 rounded-[6px] bg-[#08172E] border border-[#2A4E7D] text-sm text-white placeholder-[#9EC8FF]/45 focus:outline-none focus:border-[#0078FF] disabled:opacity-50"
                    />
                  </label>

                  <label className="space-y-1.5 block">
                    <span className="text-xs font-bold uppercase tracking-wider text-[#9EC8FF]">
                      Subscription Plan
                    </span>
                    <select
                      value={selectedTier}
                      onChange={(e) =>
                        handleSelectPlan(e.target.value as SubscriptionPlanTier, false)
                      }
                      disabled={!isVerifiedGoogle || submitting}
                      className="w-full px-3.5 py-2.5 rounded-[6px] bg-[#08172E] border border-[#2A4E7D] text-sm text-white focus:outline-none focus:border-[#0078FF] disabled:opacity-50"
                    >
                      {SUBSCRIPTION_PLAN_CATALOG.map((p) => (
                        <option key={p.tier} value={p.tier}>
                          {p.name} — $
                          {billingCycle === 'annual' ? p.annualMonthlyPrice : p.monthlyPrice}/mo
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="space-y-1.5 block">
                    <span className="text-xs font-bold uppercase tracking-wider text-[#9EC8FF]">
                      Team Seats Requested
                    </span>
                    <input
                      type="number"
                      min={1}
                      max={250}
                      value={requestedSeats}
                      onChange={(e) => setRequestedSeats(e.target.value)}
                      disabled={!isVerifiedGoogle || submitting}
                      className="w-full px-3.5 py-2.5 rounded-[6px] bg-[#08172E] border border-[#2A4E7D] text-sm text-white focus:outline-none focus:border-[#0078FF] disabled:opacity-50"
                    />
                  </label>
                </div>

                <label className="space-y-1.5 block">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#9EC8FF]">
                    Preferred Custom Website Domain (Optional)
                  </span>
                  <input
                    type="text"
                    maxLength={128}
                    value={desiredDomain}
                    onChange={(e) => setDesiredDomain(e.target.value)}
                    placeholder="e.g. summitridgecontracting.com"
                    disabled={!isVerifiedGoogle || submitting}
                    className="w-full px-3.5 py-2.5 rounded-[6px] bg-[#08172E] border border-[#2A4E7D] text-sm text-white placeholder-[#9EC8FF]/45 focus:outline-none focus:border-[#0078FF] disabled:opacity-50"
                  />
                </label>

                <label className="space-y-1.5 block">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#9EC8FF]">
                    Business Specialties &amp; Onboarding Notes
                  </span>
                  <textarea
                    rows={3}
                    maxLength={1200}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Tell us about your crew size, trades, or custom branding needs..."
                    disabled={!isVerifiedGoogle || submitting}
                    className="w-full px-3.5 py-2.5 rounded-[6px] bg-[#08172E] border border-[#2A4E7D] text-sm text-white placeholder-[#9EC8FF]/45 focus:outline-none focus:border-[#0078FF] disabled:opacity-50"
                  />
                </label>

                <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="text-xs text-[#9EC8FF]">
                    {isVerifiedGoogle
                      ? `Submitting as verified Google user: ${user?.email}`
                      : 'Complete Step 1 (Google Sign-In) above to unlock submission.'}
                  </div>
                  <button
                    type="submit"
                    disabled={!isVerifiedGoogle || submitting}
                    className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-[6px] thdr-btn-electric text-xs sm:text-sm font-bold uppercase tracking-wider cursor-pointer disabled:opacity-50"
                  >
                    <Building2 className="h-4 w-4" />
                    {submitting ? 'Submitting Application...' : 'Submit Subscription Application'}
                  </button>
                </div>
              </form>
            </div>
          </section>

          {/* Applicant's Live Subscription Applications & Status Tracker */}
          {isVerifiedGoogle && myApplications.length > 0 && (
            <section className="space-y-4">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#7CC0FF]">
                  Live Account Status
                </div>
                <h2 className="text-xl font-extrabold text-white mt-0.5">
                  Your Subscription Applications ({myApplications.length})
                </h2>
              </div>

              <div className="space-y-4">
                {myApplications.map((app) => {
                  const isEditing = editingAppId === app.id;
                  return (
                    <div
                      key={app.id}
                      className={`thdr-panel p-5 space-y-4 ${
                        app.status === 'approved' ? 'thdr-panel-active' : ''
                      }`}
                    >
                      {isEditing ? (
                        <form onSubmit={handleSaveEdit} className="space-y-3">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold uppercase tracking-wider text-[#7CC0FF]">
                              Edit Pending Application
                            </span>
                            <button
                              type="button"
                              onClick={() => setEditingAppId(null)}
                              className="text-xs text-[#E6E6E6] hover:text-white inline-flex items-center gap-1 cursor-pointer"
                            >
                              <X className="h-3.5 w-3.5" />
                              Cancel
                            </button>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                            <input
                              type="text"
                              required
                              value={editCompanyName}
                              onChange={(e) => setEditCompanyName(e.target.value)}
                              placeholder="Company Name"
                              className="px-3 py-2 rounded-[6px] bg-[#08172E] border border-[#2A4E7D] text-xs text-white"
                            />
                            <input
                              type="text"
                              required
                              value={editContactName}
                              onChange={(e) => setEditContactName(e.target.value)}
                              placeholder="Contact Name"
                              className="px-3 py-2 rounded-[6px] bg-[#08172E] border border-[#2A4E7D] text-xs text-white"
                            />
                            <input
                              type="tel"
                              value={editPhone}
                              onChange={(e) => setEditPhone(e.target.value)}
                              placeholder="Phone"
                              className="px-3 py-2 rounded-[6px] bg-[#08172E] border border-[#2A4E7D] text-xs text-white"
                            />
                            <input
                              type="text"
                              value={editServiceArea}
                              onChange={(e) => setEditServiceArea(e.target.value)}
                              placeholder="Service Area"
                              className="px-3 py-2 rounded-[6px] bg-[#08172E] border border-[#2A4E7D] text-xs text-white"
                            />
                            <input
                              type="text"
                              value={editDesiredDomain}
                              onChange={(e) => setEditDesiredDomain(e.target.value)}
                              placeholder="Custom Domain"
                              className="px-3 py-2 rounded-[6px] bg-[#08172E] border border-[#2A4E7D] text-xs text-white"
                            />
                            <div className="flex gap-2">
                              <select
                                value={editPlanTier}
                                onChange={(e) =>
                                  setEditPlanTier(e.target.value as SubscriptionPlanTier)
                                }
                                className="flex-1 px-2.5 py-2 rounded-[6px] bg-[#08172E] border border-[#2A4E7D] text-xs text-white"
                              >
                                <option value="starter">Starter</option>
                                <option value="pro">Pro</option>
                                <option value="enterprise">Enterprise</option>
                              </select>
                              <select
                                value={editBillingCycle}
                                onChange={(e) =>
                                  setEditBillingCycle(e.target.value as SubscriptionBillingCycle)
                                }
                                className="flex-1 px-2.5 py-2 rounded-[6px] bg-[#08172E] border border-[#2A4E7D] text-xs text-white"
                              >
                                <option value="monthly">Monthly</option>
                                <option value="annual">Annual</option>
                              </select>
                            </div>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                            <input
                              type="number"
                              min={1}
                              max={250}
                              value={editRequestedSeats}
                              onChange={(e) => setEditRequestedSeats(e.target.value)}
                              placeholder="Seats"
                              className="px-3 py-2 rounded-[6px] bg-[#08172E] border border-[#2A4E7D] text-xs text-white"
                            />
                            <input
                              type="text"
                              value={editNotes}
                              onChange={(e) => setEditNotes(e.target.value)}
                              placeholder="Notes"
                              className="sm:col-span-3 px-3 py-2 rounded-[6px] bg-[#08172E] border border-[#2A4E7D] text-xs text-white"
                            />
                          </div>
                          <div className="flex justify-end gap-2">
                            <button
                              type="submit"
                              disabled={savingEdit}
                              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[6px] thdr-btn-electric text-xs font-bold cursor-pointer"
                            >
                              <Save className="h-3.5 w-3.5" />
                              {savingEdit ? 'Saving...' : 'Save Changes'}
                            </button>
                          </div>
                        </form>
                      ) : (
                        <>
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div>
                              <div className="flex items-center gap-2 flex-wrap">
                                <h3 className="text-base font-extrabold text-white">
                                  {app.companyName}
                                </h3>
                                <span className="px-2.5 py-0.5 rounded-[4px] border border-[#0078FF]/70 bg-[#0078FF]/20 text-[10px] font-extrabold uppercase tracking-wider text-white">
                                  {app.status === 'pending' && 'Pending Owner Approval'}
                                  {app.status === 'approved' && 'Approved & Active'}
                                  {app.status === 'rejected' && 'Declined'}
                                </span>
                                <span className="text-xs text-[#9EC8FF] uppercase font-bold">
                                  {app.planTier} · {app.billingCycle} · {app.requestedSeats} seats
                                </span>
                              </div>
                              <div className="text-xs text-[#E6E6E6]/80 mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
                                <span>{app.contactName}</span>
                                <span>{app.applicantEmail}</span>
                                {app.serviceArea && <span>{app.serviceArea}</span>}
                                {app.desiredDomain && <span>Domain: {app.desiredDomain}</span>}
                                {app.createdAtLabel && (
                                  <span className="inline-flex items-center gap-1">
                                    <Clock className="h-3 w-3" />
                                    {app.createdAtLabel}
                                  </span>
                                )}
                              </div>
                            </div>

                            <div className="flex items-center gap-2 flex-wrap">
                              {app.status === 'pending' && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => startEditingApp(app)}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[6px] thdr-btn-steel text-xs font-bold cursor-pointer"
                                  >
                                    <Edit3 className="h-3.5 w-3.5" />
                                    Edit
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmWithdrawApp(app)}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[6px] border border-[#E6E6E6]/40 bg-[#08172E] hover:bg-[#10284B] text-xs font-bold text-[#E6E6E6] cursor-pointer"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                    Withdraw
                                  </button>
                                </>
                              )}

                              {app.status === 'approved' && app.approvedTenantId && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      switchActiveTenant(app.approvedTenantId);
                                      setMode('web_admin');
                                    }}
                                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[6px] thdr-btn-electric text-xs font-bold cursor-pointer"
                                  >
                                    <Building2 className="h-3.5 w-3.5" />
                                    Open Contractor Admin
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      launchFieldAppVariant('full', app.approvedTenantId)
                                    }
                                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[6px] thdr-btn-steel text-xs font-bold cursor-pointer"
                                  >
                                    <Smartphone className="h-3.5 w-3.5" />
                                    Launch Field App
                                  </button>
                                </>
                              )}
                            </div>
                          </div>

                          {app.ownerNotes && (
                            <div className="p-3 rounded-[6px] border border-[#2A4E7D] bg-[#08172E]/85 text-xs text-[#E6E6E6]">
                              <span className="font-bold uppercase tracking-wider text-[#7CC0FF] mr-2">
                                Owner Note:
                              </span>
                              {app.ownerNotes}
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Registration Emails & Direct Owner Messages (Pre- & Post-Approval) */}
          {isVerifiedGoogle && !isPlatformOwner && (myApplications.length > 0 || registrationComms.length > 0) && (
            <section className="space-y-4">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#7CC0FF]">
                  Registration Email Communications
                </div>
                <h2 className="text-xl font-extrabold text-white mt-0.5">
                  Messages &amp; Registration Updates with Platform Owner
                </h2>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!commSubject.trim() || !commBody.trim()) return;
                    setSendingComm(true);
                    setFeedback(null);
                    try {
                      const primaryApp = myApplications[0];
                      await sendRegistrationComm({
                        tenantId:
                          primaryApp?.approvedTenantId || PENDING_ONBOARDING_TENANT_ID,
                        category: 'registration',
                        subject: commSubject.trim(),
                        body: commBody.trim(),
                        applicationId: primaryApp?.id,
                        applicantUid: user?.uid,
                        sendEmailCopy: true,
                      });
                      setCommSubject('');
                      setCommBody('');
                      setFeedback({
                        type: 'ok',
                        text: 'Message sent to Platform Owner & logged in live Notification Center.',
                      });
                    } catch (err) {
                      setFeedback({
                        type: 'err',
                        text: err instanceof Error ? err.message : 'Unable to send message.',
                      });
                    } finally {
                      setSendingComm(false);
                    }
                  }}
                  className="lg:col-span-5 thdr-panel p-5 space-y-3"
                >
                  <div className="flex items-center gap-2 text-xs font-extrabold text-white">
                    <Mail className="h-4 w-4 text-[#7CC0FF]" />
                    <span>Message Platform Owner</span>
                  </div>
                  <input
                    type="text"
                    required
                    maxLength={140}
                    value={commSubject}
                    onChange={(e) => setCommSubject(e.target.value)}
                    placeholder="Subject (e.g., Question about license or domain)"
                    className="w-full px-3 py-2 rounded-[6px] bg-[#08172E] border border-[#2A4E7D] text-xs text-white"
                  />
                  <textarea
                    rows={3}
                    required
                    maxLength={1500}
                    value={commBody}
                    onChange={(e) => setCommBody(e.target.value)}
                    placeholder="Send your registration question or onboarding note directly to the Platform Owner..."
                    className="w-full px-3 py-2 rounded-[6px] bg-[#08172E] border border-[#2A4E7D] text-xs text-white"
                  />
                  <button
                    type="submit"
                    disabled={sendingComm}
                    className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-[6px] thdr-btn-electric text-xs font-bold cursor-pointer disabled:opacity-50"
                  >
                    <Send className="h-3.5 w-3.5" />
                    {sendingComm ? 'Sending...' : 'Send Registration Message'}
                  </button>
                </form>

                <div className="lg:col-span-7 thdr-panel p-5 space-y-3">
                  <div className="text-xs font-extrabold text-white">
                    Email &amp; Thread History ({registrationComms.length})
                  </div>
                  {registrationComms.length === 0 ? (
                    <div className="text-xs text-[#E6E6E6]/75 py-4">
                      No registration messages yet. Any welcome emails, revision requests, or Owner replies appear here automatically.
                    </div>
                  ) : (
                    <div className="space-y-2.5 max-h-[360px] overflow-y-auto pr-1">
                      {registrationComms.map((comm) => (
                        <div
                          key={comm.id}
                          className="rounded-[6px] border border-[#2A4E7D] bg-[#08172E]/85 p-3 space-y-1.5"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                            <span className="font-extrabold text-white">{comm.subject}</span>
                            <div className="flex items-center gap-1.5">
                              {comm.emailDeliveryStatus && comm.emailDeliveryStatus !== 'not_sent' && (
                                <span className="px-2 py-0.5 rounded bg-[#0078FF]/20 text-[#9EC8FF] text-[10px] font-bold">
                                  {comm.emailDeliveryStatus === 'sent' ? 'Email Sent' : 'Logged'}
                                </span>
                              )}
                              <span className="text-[#9EC8FF] font-semibold">
                                {comm.senderRole === 'platform_owner' ? 'Platform Owner' : 'You'}
                              </span>
                            </div>
                          </div>
                          <p className="text-xs text-[#E6E6E6]/88 whitespace-pre-wrap leading-relaxed">
                            {comm.body}
                          </p>
                          {comm.createdAtLabel && (
                            <div className="text-[10px] text-[#9EC8FF]/65 font-mono">
                              {comm.createdAtLabel}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </section>
          )}
        </div>
      </main>

      {confirmWithdrawApp && (
        <ConfirmActionDialog
          title="Withdraw Subscription Application?"
          message={`Permanently delete your pending subscription application for "${confirmWithdrawApp.companyName}"? You can submit a new application anytime.`}
          confirmText="Withdraw Application"
          danger
          onConfirm={() => void handleConfirmWithdraw()}
          onDismiss={() => setConfirmWithdrawApp(null)}
        />
      )}
    </BlueprintBackdrop>
  );
};
