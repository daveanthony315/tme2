import React from 'react';
import {
  Activity,
  ArrowUpRight,
  Bell,
  Building2,
  Globe,
  HardHat,
  LayoutDashboard,
  MessageSquare,
  Shield,
  Smartphone,
  UserCog,
} from 'lucide-react';
import { useCloudPlatform } from '../../context/CloudPlatformContext';
import {
  FOUNDING_TENANT_ID,
  PLATFORM_OWNER_EMAIL,
  PlatformOwnerSection,
} from '../../types/cloudModels';

interface OwnerOpeningDashboardProps {
  onNavigateSection: (section: PlatformOwnerSection) => void;
  onOpenWebsite: (tenantId: string) => void;
  onOpenWebAdmin: (tenantId: string) => void;
  onLaunchFullField: (tenantId: string) => void;
  onLaunchEmployeeLight: (tenantId: string) => void;
}

export const OwnerOpeningDashboard: React.FC<OwnerOpeningDashboardProps> = ({
  onNavigateSection,
  onOpenWebsite,
  onOpenWebAdmin,
  onLaunchFullField,
  onLaunchEmployeeLight,
}) => {
  const {
    user,
    tenants,
    activeTenantId,
    activeTenant,
    switchActiveTenant,
    domainBindings,
    allUserMemberships,
    registrationComms,
    notifications,
    unreadNotificationCount,
    subscriptionApplications,
  } = useCloudPlatform();

  const activeLicenses = tenants.filter((t) => t.licenseStatus === 'active').length;
  const trialLicenses = tenants.filter((t) => t.licenseStatus === 'trial').length;
  const openCommsCount = registrationComms.filter((c) => c.status !== 'resolved').length;
  const pendingApplicationsCount = subscriptionApplications.filter(
    (a) => a.status === 'pending'
  ).length;
  const totalSeatCapacity = tenants.reduce((sum, t) => sum + (t.seatLimit || 0), 0);

  const glassCardCls =
    'thdr-top-card rounded-[10px] shadow-[0_12px_28px_rgba(6,17,36,0.48)]';

  return (
    <div className="space-y-6">
      {/* Executive Welcome Banner & Active Subscriber Context */}
      <section className={`${glassCardCls} p-5 sm:p-7`}>
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 font-nav-thdr text-[11px] font-semibold uppercase tracking-[0.2em] text-[#4DA3FF]">
              <Shield className="h-3.5 w-3.5 text-[#0078FF]" />
              <span>Owner-Only Command Dashboard</span>
            </div>
            <h2 className="font-display-thdr text-2xl sm:text-3xl font-bold tracking-tight text-white uppercase">
              Welcome back, {user?.displayName?.split(' ')[0] || 'Dave'}.
            </h2>
            <p className="text-xs sm:text-sm text-[#E6E6E6]/85 leading-relaxed">
              Everything runs inside this single Owner Platform—use the left drop-down selector or
              quick cards below to open the live customer website, run estimating operations, switch
              into the Full or Employee Light Field App (Mobile &amp; Desktop views), and manage
              subscribers without leaving your workspace.
            </p>
          </div>

          {/* Active Subscriber Workspace Selector */}
          <div className="w-full lg:w-80 rounded-[8px] border border-[#2A4E7D] bg-[#08172E]/85 p-4 space-y-2 shrink-0">
            <label className="block font-nav-thdr text-[10px] font-semibold uppercase tracking-widest text-[#E6E6E6]/80">
              Active Launch Workspace
            </label>
            <select
              value={activeTenantId}
              onChange={(e) => switchActiveTenant(e.target.value)}
              className="w-full rounded-[8px] border border-[#2A4E7D] bg-[#0B1F3B] px-3 py-2.5 text-xs font-semibold text-white cursor-pointer focus:outline-none focus:border-[#0078FF]"
            >
              {tenants.map((t) => (
                <option key={t.id} value={t.id} className="bg-[#0B1F3B] text-white">
                  {t.companyName}
                  {t.id === FOUNDING_TENANT_ID ? ' (Founding)' : ''}
                </option>
              ))}
            </select>
            <div className="flex items-center justify-between text-[11px] text-[#E6E6E6]/80 font-mono">
              <span className="truncate">{activeTenant.primaryDomain || activeTenant.slug}</span>
              <span className="text-[#4DA3FF] font-bold uppercase">{activeTenant.licenseStatus}</span>
            </div>
          </div>
        </div>

        {/* Live KPI Strip */}
        <div className="mt-6 pt-5 border-t border-[#2A4E7D]/70 grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="rounded-[8px] border border-[#2A4E7D] bg-[#08172E]/75 p-3.5">
            <div className="font-nav-thdr text-[10px] font-semibold uppercase tracking-wider text-[#E6E6E6]/75">
              Subscribers
            </div>
            <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-white">
              {tenants.length}
            </div>
            <div className="mt-0.5 text-[11px] text-[#E6E6E6]/80">
              {activeLicenses} active · {trialLicenses} trial
            </div>
          </div>

          <div className="rounded-[8px] border border-[#2A4E7D] bg-[#08172E]/75 p-3.5">
            <div className="font-nav-thdr text-[10px] font-semibold uppercase tracking-wider text-[#E6E6E6]/75">
              Registered Users
            </div>
            <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-white">
              {allUserMemberships.length}
            </div>
            <div className="mt-0.5 text-[11px] text-[#E6E6E6]/80">
              {totalSeatCapacity} total seat capacity
            </div>
          </div>

          <div className="rounded-[8px] border border-[#2A4E7D] bg-[#08172E]/75 p-3.5">
            <div className="font-nav-thdr text-[10px] font-semibold uppercase tracking-wider text-[#E6E6E6]/75">
              Bound Domains
            </div>
            <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-white">
              {domainBindings.length}
            </div>
            <div className="mt-0.5 text-[11px] text-[#E6E6E6]/80">Active host routes</div>
          </div>

          <div className="rounded-[8px] border border-[#2A4E7D] bg-[#08172E]/75 p-3.5">
            <div className="font-nav-thdr text-[10px] font-semibold uppercase tracking-wider text-[#E6E6E6]/75">
              Open Registration Comms
            </div>
            <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-white">
              {openCommsCount}
            </div>
            <div className="mt-0.5 text-[11px] text-[#E6E6E6]/80">
              {registrationComms.length} total thread{registrationComms.length === 1 ? '' : 's'}
            </div>
          </div>
        </div>

        {/* Live Notification Center Quick-Open Bar */}
        <button
          type="button"
          onClick={() => onNavigateSection('notifications')}
          className="mt-4 w-full rounded-[8px] border border-[#0078FF]/55 bg-[#0078FF]/12 hover:bg-[#0078FF]/22 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-left cursor-pointer transition-colors"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-9 w-9 rounded-[8px] bg-[#0078FF] text-white flex items-center justify-center shrink-0">
              <Bell className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <div className="text-xs sm:text-sm font-extrabold text-white">
                Live Notification Center ·{' '}
                <span className="text-[#4DA3FF]">
                  {unreadNotificationCount} unread alert{unreadNotificationCount === 1 ? '' : 's'}
                </span>
                {pendingApplicationsCount > 0 && (
                  <span className="ml-2 px-2 py-0.5 rounded bg-emerald-500/20 border border-emerald-300/40 text-emerald-200 text-[10px] uppercase">
                    {pendingApplicationsCount} pending subscriber
                    {pendingApplicationsCount === 1 ? '' : 's'}
                  </span>
                )}
              </div>
              <div className="text-[11px] text-[#E6E6E6]/80 truncate">
                {notifications[0]
                  ? `Latest: ${notifications[0].title} (${notifications[0].companyName})`
                  : 'All live interactions from websites, subscribers, registration emails, and field apps land here.'}
              </div>
            </div>
          </div>
          <span className="inline-flex items-center gap-1 font-nav-thdr text-xs font-bold uppercase tracking-wider text-[#4DA3FF] shrink-0">
            Open Inbox <ArrowUpRight className="h-4 w-4" />
          </span>
        </button>
      </section>

      {/* Primary Launchpad — Symmetric 2x2 Surface Launcher */}
      <section className="space-y-3">
        <div className="flex items-center justify-between px-1">
          <h3 className="font-nav-thdr text-xs font-semibold uppercase tracking-[0.18em] text-[#4DA3FF]">
            Launch Live Surfaces · {activeTenant.companyName}
          </h3>
          <span className="text-[11px] text-[#E6E6E6]/75 font-mono hidden sm:inline">
            Owner: {PLATFORM_OWNER_EMAIL}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* 1. Live Customer-Facing Website */}
          <button
            type="button"
            onClick={() => onOpenWebsite(activeTenantId)}
            className={`${glassCardCls} thdr-surface-card-hover p-5 text-left transition-all group cursor-pointer flex flex-col justify-between gap-4`}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="h-11 w-11 rounded-[8px] bg-[#0078FF]/18 border border-[#0078FF]/55 flex items-center justify-center text-[#4DA3FF] shrink-0">
                <Globe className="h-5 w-5" />
              </div>
              <span className="inline-flex items-center gap-1 font-nav-thdr text-xs font-semibold uppercase tracking-wider text-[#4DA3FF] group-hover:text-white group-hover:translate-x-0.5 transition-all">
                Open Live Site <ArrowUpRight className="h-4 w-4" />
              </span>
            </div>
            <div>
              <div className="font-display-thdr text-base font-bold text-white uppercase">
                Live Customer-Facing Website
              </div>
              <p className="mt-1 text-xs text-[#E6E6E6]/82 leading-relaxed">
                Open the public storefront, AI project estimator, quick calculator, service photo
                gallery, and quote intake for {activeTenant.companyName}.
              </p>
            </div>
          </button>

          {/* 2. Contractor Web Admin Portal */}
          <button
            type="button"
            onClick={() => onOpenWebAdmin(activeTenantId)}
            className={`${glassCardCls} thdr-surface-card-hover p-5 text-left transition-all group cursor-pointer flex flex-col justify-between gap-4`}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="h-11 w-11 rounded-[8px] bg-[#0078FF]/18 border border-[#0078FF]/55 flex items-center justify-center text-[#4DA3FF] shrink-0">
                <LayoutDashboard className="h-5 w-5" />
              </div>
              <span className="inline-flex items-center gap-1 font-nav-thdr text-xs font-semibold uppercase tracking-wider text-[#4DA3FF] group-hover:text-white group-hover:translate-x-0.5 transition-all">
                Open Web Admin <ArrowUpRight className="h-4 w-4" />
              </span>
            </div>
            <div>
              <div className="font-display-thdr text-base font-bold text-white uppercase">
                Contractor Web Admin Portal
              </div>
              <p className="mt-1 text-xs text-[#E6E6E6]/82 leading-relaxed">
                Manage Price Book rates, saved estimates, client proposals, leads, branding, time
                approvals, and financials for {activeTenant.companyName}.
              </p>
            </div>
          </button>

          {/* 3. Full Field App */}
          <button
            type="button"
            onClick={() => onLaunchFullField(activeTenantId)}
            className={`${glassCardCls} thdr-surface-card-hover p-5 text-left transition-all group cursor-pointer flex flex-col justify-between gap-4`}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="h-11 w-11 rounded-[8px] bg-[#0078FF]/18 border border-[#0078FF]/55 flex items-center justify-center text-[#4DA3FF] shrink-0">
                <Smartphone className="h-5 w-5" />
              </div>
              <span className="inline-flex items-center gap-1 font-nav-thdr text-xs font-semibold uppercase tracking-wider text-[#4DA3FF] group-hover:text-white group-hover:translate-x-0.5 transition-all">
                Launch Full App <ArrowUpRight className="h-4 w-4" />
              </span>
            </div>
            <div>
              <div className="font-display-thdr text-base font-bold text-white uppercase">
                Full Field App (Contractor Edition)
              </div>
              <p className="mt-1 text-xs text-[#E6E6E6]/82 leading-relaxed">
                Opens in Mobile Phone View by default with a 1-tap toggle to Desktop Site View.
                Includes estimating, Price Book, calculators, proposals, crew hub, and settings.
              </p>
            </div>
          </button>

          {/* 4. Employee Light Version */}
          <button
            type="button"
            onClick={() => onLaunchEmployeeLight(activeTenantId)}
            className={`${glassCardCls} thdr-surface-card-hover p-5 text-left transition-all group cursor-pointer flex flex-col justify-between gap-4`}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="h-11 w-11 rounded-[8px] bg-[#0078FF]/18 border border-[#0078FF]/55 flex items-center justify-center text-[#4DA3FF] shrink-0">
                <HardHat className="h-5 w-5" />
              </div>
              <span className="inline-flex items-center gap-1 font-nav-thdr text-xs font-semibold uppercase tracking-wider text-[#4DA3FF] group-hover:text-white group-hover:translate-x-0.5 transition-all">
                Launch Light App <ArrowUpRight className="h-4 w-4" />
              </span>
            </div>
            <div>
              <div className="font-display-thdr text-base font-bold text-white uppercase">
                Employee Light Version (Field Crew)
              </div>
              <p className="mt-1 text-xs text-[#E6E6E6]/82 leading-relaxed">
                Opens in Mobile Phone View (interchangeable with Desktop View). Streamlined crew
                tools with financials, Price Book edits, and admin settings locked out.
              </p>
            </div>
          </button>
        </div>
      </section>

      {/* Owner Settings & Governance — Symmetric 2x2 Control Cards */}
      <section className="space-y-3">
        <div className="px-1">
          <h3 className="font-nav-thdr text-xs font-semibold uppercase tracking-[0.18em] text-[#4DA3FF]">
            Owner Settings &amp; Platform Governance
          </h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Subscribers CRUD */}
          <button
            type="button"
            onClick={() => onNavigateSection('contractors')}
            className={`${glassCardCls} thdr-surface-card-hover p-5 text-left transition-all group cursor-pointer space-y-3`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <Building2 className="h-5 w-5 text-[#4DA3FF]" />
                <span className="font-display-thdr text-sm sm:text-base font-bold text-white uppercase">
                  Owner Settings &amp; Subscribers
                </span>
              </div>
              <span className="font-mono text-xs font-bold text-[#E6E6E6]">
                {tenants.length} active
              </span>
            </div>
            <p className="text-xs text-[#E6E6E6]/82 leading-relaxed">
              Create, add, edit, suspend, or delete app subscribers. Adjust license tiers, seat
              limits, renewal dates, and launch Full or Light apps per subscriber.
            </p>
          </button>

          {/* Registration Layers Analysis */}
          <button
            type="button"
            onClick={() => onNavigateSection('analysis')}
            className={`${glassCardCls} thdr-surface-card-hover p-5 text-left transition-all group cursor-pointer space-y-3`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <Activity className="h-5 w-5 text-[#4DA3FF]" />
                <span className="font-display-thdr text-sm sm:text-base font-bold text-white uppercase">
                  Registration Layers Analysis
                </span>
              </div>
              <span className="font-mono text-xs font-bold text-[#4DA3FF]">5 Layers</span>
            </div>
            <p className="text-xs text-[#E6E6E6]/82 leading-relaxed">
              Run a live diagnostic audit across subscriber provisioning, custom domain bindings,
              verified-email invite claim funnels, Master Gate RBAC seats, and storefront readiness.
            </p>
          </button>

          {/* Registration Communications */}
          <button
            type="button"
            onClick={() => onNavigateSection('communications')}
            className={`${glassCardCls} thdr-surface-card-hover p-5 text-left transition-all group cursor-pointer space-y-3`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <MessageSquare className="h-5 w-5 text-[#4DA3FF]" />
                <span className="font-display-thdr text-sm sm:text-base font-bold text-white uppercase">
                  Registration Communications
                </span>
              </div>
              <span className="font-mono text-xs font-bold text-[#4DA3FF]">
                {openCommsCount} open
              </span>
            </div>
            <p className="text-xs text-[#E6E6E6]/82 leading-relaxed">
              Centralized communications hub between you and every subscriber for onboarding,
              registrations, license renewals, custom domain setup, and direct follow-ups.
            </p>
          </button>

          {/* User Edit Directory */}
          <button
            type="button"
            onClick={() => onNavigateSection('users')}
            className={`${glassCardCls} thdr-surface-card-hover p-5 text-left transition-all group cursor-pointer space-y-3`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <UserCog className="h-5 w-5 text-[#4DA3FF]" />
                <span className="font-display-thdr text-sm sm:text-base font-bold text-white uppercase">
                  User Edit &amp; Access
                </span>
              </div>
              <span className="font-mono text-xs font-bold text-[#E6E6E6]">
                {allUserMemberships.length} users
              </span>
            </div>
            <p className="text-xs text-[#E6E6E6]/82 leading-relaxed">
              Edit user names, switch roles between Contractor Admin and Employee Light crew,
              pause or reactivate seats, edit pending invites, and browse all registered users.
            </p>
          </button>
        </div>
      </section>
    </div>
  );
};
