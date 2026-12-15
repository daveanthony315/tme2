import React from 'react';
import {
  Activity,
  ArrowUpRight,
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
  } = useCloudPlatform();

  const activeLicenses = tenants.filter((t) => t.licenseStatus === 'active').length;
  const trialLicenses = tenants.filter((t) => t.licenseStatus === 'trial').length;
  const openCommsCount = registrationComms.filter((c) => c.status !== 'resolved').length;
  const totalSeatCapacity = tenants.reduce((sum, t) => sum + (t.seatLimit || 0), 0);

  const glassCardCls =
    'rounded-2xl bg-[#10243E]/72 backdrop-blur-md border border-sky-200/25 shadow-lg';

  return (
    <div className="space-y-6">
      {/* Executive Welcome Banner & Active Subscriber Context */}
      <section className={`${glassCardCls} p-5 sm:p-7`}>
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[0.2em] text-orange-300">
              <Shield className="h-3.5 w-3.5" />
              <span>Owner-Only Command Dashboard</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
              Welcome back, {user?.displayName?.split(' ')[0] || 'Dave'}.
            </h2>
            <p className="text-xs sm:text-sm text-sky-100/80 leading-relaxed">
              Everything runs inside this single Owner Platform—use the left drop-down selector or
              quick cards below to open the live customer website, run estimating operations, switch
              into the Full or Employee Light Field App (Mobile &amp; Desktop views), and manage
              subscribers without leaving your workspace.
            </p>
          </div>

          {/* Active Subscriber Workspace Selector */}
          <div className="w-full lg:w-80 rounded-xl border border-sky-200/25 bg-[#0B1C32]/65 p-4 space-y-2 shrink-0">
            <label className="block text-[10px] font-bold uppercase tracking-widest text-sky-200/75">
              Active Launch Workspace
            </label>
            <select
              value={activeTenantId}
              onChange={(e) => switchActiveTenant(e.target.value)}
              className="w-full rounded-xl border border-sky-200/30 bg-[#0B1630] px-3 py-2.5 text-xs font-extrabold text-white cursor-pointer focus:outline-none focus:border-orange-400"
            >
              {tenants.map((t) => (
                <option key={t.id} value={t.id} className="bg-[#0B1630] text-white">
                  {t.companyName}
                  {t.id === FOUNDING_TENANT_ID ? ' (Founding)' : ''}
                </option>
              ))}
            </select>
            <div className="flex items-center justify-between text-[11px] text-sky-200/75 font-mono">
              <span className="truncate">{activeTenant.primaryDomain || activeTenant.slug}</span>
              <span className="text-emerald-300 font-bold uppercase">{activeTenant.licenseStatus}</span>
            </div>
          </div>
        </div>

        {/* Live KPI Strip */}
        <div className="mt-6 pt-5 border-t border-sky-200/15 grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="rounded-xl border border-sky-200/20 bg-[#0B1C32]/45 p-3.5">
            <div className="text-[10px] font-bold uppercase tracking-wider text-sky-200/70">
              Subscribers
            </div>
            <div className="mt-1 text-2xl font-black font-mono tabular-nums text-white">
              {tenants.length}
            </div>
            <div className="mt-0.5 text-[11px] text-sky-100/70">
              {activeLicenses} active · {trialLicenses} trial
            </div>
          </div>

          <div className="rounded-xl border border-sky-200/20 bg-[#0B1C32]/45 p-3.5">
            <div className="text-[10px] font-bold uppercase tracking-wider text-sky-200/70">
              Registered Users
            </div>
            <div className="mt-1 text-2xl font-black font-mono tabular-nums text-white">
              {allUserMemberships.length}
            </div>
            <div className="mt-0.5 text-[11px] text-sky-100/70">
              {totalSeatCapacity} total seat capacity
            </div>
          </div>

          <div className="rounded-xl border border-sky-200/20 bg-[#0B1C32]/45 p-3.5">
            <div className="text-[10px] font-bold uppercase tracking-wider text-sky-200/70">
              Bound Domains
            </div>
            <div className="mt-1 text-2xl font-black font-mono tabular-nums text-white">
              {domainBindings.length}
            </div>
            <div className="mt-0.5 text-[11px] text-sky-100/70">Active host routes</div>
          </div>

          <div className="rounded-xl border border-sky-200/20 bg-[#0B1C32]/45 p-3.5">
            <div className="text-[10px] font-bold uppercase tracking-wider text-sky-200/70">
              Open Registration Comms
            </div>
            <div className="mt-1 text-2xl font-black font-mono tabular-nums text-white">
              {openCommsCount}
            </div>
            <div className="mt-0.5 text-[11px] text-sky-100/70">
              {registrationComms.length} total thread{registrationComms.length === 1 ? '' : 's'}
            </div>
          </div>
        </div>
      </section>

      {/* Primary Launchpad — Symmetric 2x2 Surface Launcher */}
      <section className="space-y-3">
        <div className="flex items-center justify-between px-1">
          <h3 className="text-xs font-extrabold uppercase tracking-[0.18em] text-sky-200/80">
            Launch Live Surfaces · {activeTenant.companyName}
          </h3>
          <span className="text-[11px] text-sky-200/65 font-mono hidden sm:inline">
            Owner: {PLATFORM_OWNER_EMAIL}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* 1. Live Customer-Facing Website */}
          <button
            type="button"
            onClick={() => onOpenWebsite(activeTenantId)}
            className={`${glassCardCls} p-5 text-left hover:border-orange-400/70 hover:bg-[#142D4C]/82 transition-all group cursor-pointer flex flex-col justify-between gap-4`}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="h-11 w-11 rounded-xl bg-sky-500/20 border border-sky-300/35 flex items-center justify-center text-sky-300 shrink-0">
                <Globe className="h-5 w-5" />
              </div>
              <span className="inline-flex items-center gap-1 text-xs font-extrabold text-orange-300 group-hover:translate-x-0.5 transition-transform">
                Open Live Site <ArrowUpRight className="h-4 w-4" />
              </span>
            </div>
            <div>
              <div className="text-base font-extrabold text-white">
                Live Customer-Facing Website
              </div>
              <p className="mt-1 text-xs text-sky-100/75 leading-relaxed">
                Open the public storefront, AI project estimator, quick calculator, service photo
                gallery, and quote intake for {activeTenant.companyName}.
              </p>
            </div>
          </button>

          {/* 2. Contractor Web Admin Portal */}
          <button
            type="button"
            onClick={() => onOpenWebAdmin(activeTenantId)}
            className={`${glassCardCls} p-5 text-left hover:border-orange-400/70 hover:bg-[#142D4C]/82 transition-all group cursor-pointer flex flex-col justify-between gap-4`}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="h-11 w-11 rounded-xl bg-orange-500/20 border border-orange-300/35 flex items-center justify-center text-orange-300 shrink-0">
                <LayoutDashboard className="h-5 w-5" />
              </div>
              <span className="inline-flex items-center gap-1 text-xs font-extrabold text-orange-300 group-hover:translate-x-0.5 transition-transform">
                Open Web Admin <ArrowUpRight className="h-4 w-4" />
              </span>
            </div>
            <div>
              <div className="text-base font-extrabold text-white">
                Contractor Web Admin Portal
              </div>
              <p className="mt-1 text-xs text-sky-100/75 leading-relaxed">
                Manage Price Book rates, saved estimates, client proposals, leads, branding, time
                approvals, and financials for {activeTenant.companyName}.
              </p>
            </div>
          </button>

          {/* 3. Full Field App */}
          <button
            type="button"
            onClick={() => onLaunchFullField(activeTenantId)}
            className={`${glassCardCls} p-5 text-left hover:border-orange-400/70 hover:bg-[#142D4C]/82 transition-all group cursor-pointer flex flex-col justify-between gap-4`}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="h-11 w-11 rounded-xl bg-emerald-500/20 border border-emerald-300/35 flex items-center justify-center text-emerald-300 shrink-0">
                <Smartphone className="h-5 w-5" />
              </div>
              <span className="inline-flex items-center gap-1 text-xs font-extrabold text-emerald-300 group-hover:translate-x-0.5 transition-transform">
                Launch Full App <ArrowUpRight className="h-4 w-4" />
              </span>
            </div>
            <div>
              <div className="text-base font-extrabold text-white">
                Full Field App (Contractor Edition)
              </div>
              <p className="mt-1 text-xs text-sky-100/75 leading-relaxed">
                Opens in Mobile Phone View by default with a 1-tap toggle to Desktop Site View.
                Includes estimating, Price Book, calculators, proposals, crew hub, and settings.
              </p>
            </div>
          </button>

          {/* 4. Employee Light Version */}
          <button
            type="button"
            onClick={() => onLaunchEmployeeLight(activeTenantId)}
            className={`${glassCardCls} p-5 text-left hover:border-sky-300/70 hover:bg-[#142D4C]/82 transition-all group cursor-pointer flex flex-col justify-between gap-4`}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="h-11 w-11 rounded-xl bg-indigo-500/25 border border-indigo-300/35 flex items-center justify-center text-indigo-200 shrink-0">
                <HardHat className="h-5 w-5" />
              </div>
              <span className="inline-flex items-center gap-1 text-xs font-extrabold text-sky-300 group-hover:translate-x-0.5 transition-transform">
                Launch Light App <ArrowUpRight className="h-4 w-4" />
              </span>
            </div>
            <div>
              <div className="text-base font-extrabold text-white">
                Employee Light Version (Field Crew)
              </div>
              <p className="mt-1 text-xs text-sky-100/75 leading-relaxed">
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
          <h3 className="text-xs font-extrabold uppercase tracking-[0.18em] text-sky-200/80">
            Owner Settings &amp; Platform Governance
          </h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Subscribers CRUD */}
          <button
            type="button"
            onClick={() => onNavigateSection('contractors')}
            className={`${glassCardCls} p-5 text-left hover:border-orange-400/70 hover:bg-[#142D4C]/82 transition-all group cursor-pointer space-y-3`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <Building2 className="h-5 w-5 text-orange-400" />
                <span className="text-base font-extrabold text-white">
                  Owner Settings &amp; Subscribers
                </span>
              </div>
              <span className="font-mono text-xs font-bold text-sky-200/80">
                {tenants.length} active
              </span>
            </div>
            <p className="text-xs text-sky-100/75 leading-relaxed">
              Create, add, edit, suspend, or delete app subscribers. Adjust license tiers, seat
              limits, renewal dates, and launch Full or Light apps per subscriber.
            </p>
          </button>

          {/* Registration Layers Analysis */}
          <button
            type="button"
            onClick={() => onNavigateSection('analysis')}
            className={`${glassCardCls} p-5 text-left hover:border-orange-400/70 hover:bg-[#142D4C]/82 transition-all group cursor-pointer space-y-3`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <Activity className="h-5 w-5 text-emerald-400" />
                <span className="text-base font-extrabold text-white">
                  Registration Layers Analysis
                </span>
              </div>
              <span className="text-xs font-bold text-emerald-300">5 Layers</span>
            </div>
            <p className="text-xs text-sky-100/75 leading-relaxed">
              Run a live diagnostic audit across subscriber provisioning, custom domain bindings,
              verified-email invite claim funnels, Master Gate RBAC seats, and storefront readiness.
            </p>
          </button>

          {/* Registration Communications */}
          <button
            type="button"
            onClick={() => onNavigateSection('communications')}
            className={`${glassCardCls} p-5 text-left hover:border-orange-400/70 hover:bg-[#142D4C]/82 transition-all group cursor-pointer space-y-3`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <MessageSquare className="h-5 w-5 text-sky-300" />
                <span className="text-base font-extrabold text-white">
                  Registration Communications
                </span>
              </div>
              <span className="font-mono text-xs font-bold text-orange-300">
                {openCommsCount} open
              </span>
            </div>
            <p className="text-xs text-sky-100/75 leading-relaxed">
              Centralized communications hub between you and every subscriber for onboarding,
              registrations, license renewals, custom domain setup, and direct follow-ups.
            </p>
          </button>

          {/* User Edit Directory */}
          <button
            type="button"
            onClick={() => onNavigateSection('users')}
            className={`${glassCardCls} p-5 text-left hover:border-orange-400/70 hover:bg-[#142D4C]/82 transition-all group cursor-pointer space-y-3`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <UserCog className="h-5 w-5 text-amber-300" />
                <span className="text-base font-extrabold text-white">User Edit &amp; Access</span>
              </div>
              <span className="font-mono text-xs font-bold text-sky-200/80">
                {allUserMemberships.length} users
              </span>
            </div>
            <p className="text-xs text-sky-100/75 leading-relaxed">
              Edit user names, switch roles between Contractor Admin and Employee Light crew,
              pause or reactivate seats, edit pending invites, and browse all registered users.
            </p>
          </button>
        </div>
      </section>
    </div>
  );
};
