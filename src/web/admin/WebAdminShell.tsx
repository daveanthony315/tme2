import React, { useState } from 'react';
import {
  BarChart3,
  BookOpen,
  ClipboardCheck,
  Clock,
  Cloud,
  FileCheck2,
  FileSpreadsheet,
  FileText,
  Globe,
  Inbox,
  LayoutDashboard,
  Lock,
  LogIn,
  LogOut,
  Menu,
  Ruler,
  Settings,
  Shield,
  Smartphone,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import { useCloudPlatform } from '../../context/CloudPlatformContext';
import { useEstimator } from '../../context/EstimatorContext';
import { DEFAULT_BRAND_BACKGROUND, DEFAULT_BRAND_EMBLEM } from '../../domain/brandDefaults';
import { PdfPreviewModal, SnackbarToast } from '../../components/CommonComponents';
import { PWAInstallButton } from '../../components/PWAInstallButton';
import { WebAdminSection } from '../../types/cloudModels';
import { DocumentType } from '../../types/models';
import { AdminDashboardSection } from './AdminDashboardSection';
import {
  AdminDocumentsTableSection,
  AdminEstimateBuilderSection,
  AdminEstimatingHubSection,
  AdminLeadsSection,
} from './AdminEstimatingViews';
import {
  AdminCustomersSection,
  AdminPriceBookSection,
  AdminSettingsSection,
} from './AdminPriceBookCustomersSettings';
import { AdminReportsSection } from './AdminReportsSection';
import { AdminTimeManagementSection } from './AdminTimeManagementSection';
import { AdminCrewHubSection } from './AdminCrewHubSection';
import { GoogleWorkspaceHub } from '../../components/GoogleWorkspaceHub';

interface NavGroup {
  groupLabel: string;
  items: {
    id: WebAdminSection;
    label: string;
    icon: React.FC<{ className?: string }>;
  }[];
}

const ADMIN_NAV_GROUPS: NavGroup[] = [
  {
    groupLabel: 'Overview',
    items: [{ id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard }],
  },
  {
    groupLabel: 'Estimating & Sales',
    items: [
      { id: 'estimating', label: 'Estimating', icon: Wrench },
      { id: 'estimate_builder', label: 'Estimate Builder', icon: Ruler },
      { id: 'saved_estimates', label: 'Saved Estimates', icon: FileSpreadsheet },
      { id: 'proposals', label: 'Proposals', icon: FileCheck2 },
      { id: 'leads', label: 'Website Leads', icon: Inbox },
      { id: 'google_workspace', label: 'Google Forms & Docs', icon: FileText },
    ],
  },
  {
    groupLabel: 'Operations & Finance',
    items: [
      { id: 'price_book', label: 'Price Book', icon: BookOpen },
      { id: 'customers', label: 'Customers', icon: Users },
      { id: 'time_management', label: 'Time Management', icon: Clock },
      { id: 'crew_hub', label: 'Crew Comms & Checklists', icon: ClipboardCheck },
      { id: 'reports', label: 'Reports', icon: BarChart3 },
    ],
  },
  {
    groupLabel: 'Configuration',
    items: [{ id: 'settings', label: 'Settings', icon: Settings }],
  },
];

const SECTION_TITLES: Record<WebAdminSection, string> = {
  dashboard: 'Dashboard',
  estimating: 'Estimating Hub',
  estimate_builder: 'Estimate Builder',
  saved_estimates: 'Saved Estimates',
  proposals: 'Proposals',
  proposal_builder: 'Proposal Builder',
  google_workspace: 'Google Forms & Docs',
  leads: 'Website Leads',
  price_book: 'Price Book',
  customers: 'Customers',
  time_management: 'Time Management',
  crew_hub: 'Crew Communications & Checklists',
  reports: 'Financial Reports & Expenses',
  settings: 'Settings & Storefront',
};

export const WebAdminShell: React.FC = () => {
  const {
    adminSection,
    setAdminSection,
    setMode,
    user,
    authReady,
    authError,
    signIn,
    signOut,
    authBusy,
    quoteRequests,
    crewChecklists,
    publicProfile,
    isPlatformOwner,
    isContractorAdmin,
    isFieldUser,
    activeTenant,
    activeTenantId,
    tenants,
    switchActiveTenant,
    launchStandaloneFieldApp,
  } = useCloudPlatform();
  const { cloudSyncState, settings, ensureDraftDocType } = useEstimator();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const sidebarEmblemSrc =
    publicProfile.squareEmblemUrl ||
    settings.customHeaderEmblemPath ||
    DEFAULT_BRAND_EMBLEM;
  const adminBackdropSrc = publicProfile.heroPhotoUrl || DEFAULT_BRAND_BACKGROUND;

  const unreadLeads = quoteRequests.filter((q) => q.status === 'new').length;
  const openChecklistsCount = crewChecklists.filter((c) => c.status !== 'completed').length;

  // Enforce strict authentication & 3-tier RBAC before rendering Admin Portal
  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#0B1630] text-white flex items-center justify-center p-6">
        <div className="rounded-2xl bg-[#10243E]/70 backdrop-blur-md border border-sky-200/25 px-6 py-5 text-sm font-bold text-sky-100">
          Verifying contractor credentials...
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="relative min-h-screen bg-[#0B1630] text-white flex items-center justify-center p-5">
        <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
          <img
            src={adminBackdropSrc}
            alt=""
            className="w-full h-full object-cover object-center"
          />
          <div className="absolute inset-0 bg-[#0B1630]/60" />
        </div>
        <div className="relative z-10 w-full max-w-md rounded-3xl bg-[#10243E]/78 backdrop-blur-md border border-sky-200/30 p-7 space-y-5 shadow-2xl">
          <div className="flex items-center gap-3">
            <img
              src={sidebarEmblemSrc}
              alt={publicProfile.companyName}
              className="h-11 w-11 object-contain shrink-0"
            />
            <div>
              <div className="text-[11px] font-bold uppercase tracking-widest text-orange-300">
                Contractor Admin Portal
              </div>
              <h1 className="text-lg font-extrabold text-white">{activeTenant.companyName}</h1>
            </div>
          </div>
          <p className="text-xs text-sky-100/80 leading-relaxed">
            Sign in with your authorized Google account to access company estimates, Price Book
            rates, customer leads, time approvals, financials, and storefront branding.
          </p>
          {authError && (
            <div className="rounded-xl border border-red-400/40 bg-red-950/55 px-3.5 py-2.5 text-xs text-red-200 font-semibold">
              {authError}
            </div>
          )}
          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              disabled={authBusy}
              onClick={() => void signIn()}
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-orange-500 hover:bg-orange-600 disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
            >
              <LogIn className="h-4 w-4" />
              {authBusy ? 'Signing In...' : 'Contractor Google Sign-In'}
            </button>
            <button
              type="button"
              onClick={() => setMode('public_site')}
              className="px-4 py-2.5 rounded-xl border border-sky-200/25 hover:bg-white/10 text-sky-100 text-xs font-bold cursor-pointer"
            >
              Back to Website
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Enforce 3-tier RBAC: Contractor Field Users cannot enter the Web Admin Portal
  if (isFieldUser) {
    return (
      <div className="relative min-h-screen bg-[#0B1630] text-white flex items-center justify-center p-5">
        <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
          <img
            src={adminBackdropSrc}
            alt=""
            className="w-full h-full object-cover object-center"
          />
          <div className="absolute inset-0 bg-[#0B1630]/60" />
        </div>
        <div className="relative z-10 w-full max-w-md rounded-3xl bg-[#10243E]/78 backdrop-blur-md border border-sky-200/30 p-7 space-y-4 shadow-2xl">
          <div className="flex items-center gap-3">
            <div className="h-11 w-11 rounded-2xl bg-sky-500/20 border border-sky-300/40 flex items-center justify-center text-sky-300">
              <Lock className="h-5 w-5" />
            </div>
            <div>
              <div className="text-[11px] font-bold uppercase tracking-widest text-sky-300">
                Contractor Field User Access
              </div>
              <h1 className="text-lg font-extrabold text-white">Field App Workspace Only</h1>
            </div>
          </div>
          <p className="text-xs text-sky-100/80 leading-relaxed">
            Your account on <span className="font-bold text-white">{activeTenant.companyName}</span>{' '}
            is scoped to field estimates, room measurements, Crew Hub checklists &amp; messages,
            material calculators, and daily time logging. Admin pricing, financials, and storefront
            controls require Contractor Admin access.
          </p>
          <div className="flex flex-wrap gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => launchStandaloneFieldApp()}
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs font-bold cursor-pointer"
            >
              <Smartphone className="h-4 w-4" />
              Open Standalone Field App
            </button>
            <button
              type="button"
              onClick={() => setMode('public_site')}
              className="px-4 py-2.5 rounded-xl border border-sky-200/25 hover:bg-white/10 text-sky-100 text-xs font-bold cursor-pointer"
            >
              Website
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Block signed-in Google accounts that are not invited as Contractor Admin / Platform Owner
  if (!isContractorAdmin) {
    return (
      <div className="relative min-h-screen bg-[#0B1630] text-white flex items-center justify-center p-5">
        <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
          <img
            src={adminBackdropSrc}
            alt=""
            className="w-full h-full object-cover object-center"
          />
          <div className="absolute inset-0 bg-[#0B1630]/60" />
        </div>
        <div className="relative z-10 w-full max-w-md rounded-3xl bg-[#10243E]/78 backdrop-blur-md border border-sky-200/30 p-7 space-y-4 shadow-2xl">
          <div className="flex items-center gap-3">
            <div className="h-11 w-11 rounded-2xl bg-amber-500/20 border border-amber-300/40 flex items-center justify-center text-amber-300">
              <Lock className="h-5 w-5" />
            </div>
            <div>
              <div className="text-[11px] font-bold uppercase tracking-widest text-amber-300">
                Admin Access Restricted
              </div>
              <h1 className="text-lg font-extrabold text-white">Account Not Authorized</h1>
            </div>
          </div>
          <p className="text-xs text-sky-100/80 leading-relaxed">
            Signed in as <span className="font-mono font-bold text-white">{user.email}</span>. This
            Google account is not currently assigned as a Contractor Admin for{' '}
            <span className="font-bold text-white">{activeTenant.companyName}</span>. Ask your
            Platform Owner or Contractor Admin to send an invitation first.
          </p>
          <div className="flex flex-wrap gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => void signOut()}
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs font-bold cursor-pointer"
            >
              <LogOut className="h-4 w-4" />
              Switch Google Account
            </button>
            <button
              type="button"
              onClick={() => setMode('public_site')}
              className="px-4 py-2.5 rounded-xl border border-sky-200/25 hover:bg-white/10 text-sky-100 text-xs font-bold cursor-pointer"
            >
              Back to Website
            </button>
          </div>
        </div>
      </div>
    );
  }

  const renderSection = () => {
    switch (adminSection) {
      case 'dashboard':
        return <AdminDashboardSection />;
      case 'estimating':
        return <AdminEstimatingHubSection />;
      case 'estimate_builder':
        return <AdminEstimateBuilderSection modeDocType={DocumentType.ESTIMATE} />;
      case 'saved_estimates':
        return <AdminDocumentsTableSection docType={DocumentType.ESTIMATE} />;
      case 'proposals':
        return <AdminDocumentsTableSection docType={DocumentType.PROPOSAL} />;
      case 'proposal_builder':
        return <AdminEstimateBuilderSection modeDocType={DocumentType.PROPOSAL} />;
      case 'google_workspace':
        return <GoogleWorkspaceHub variant="admin" />;
      case 'leads':
        return <AdminLeadsSection />;
      case 'price_book':
        return <AdminPriceBookSection />;
      case 'customers':
        return <AdminCustomersSection />;
      case 'time_management':
        return <AdminTimeManagementSection />;
      case 'crew_hub':
        return <AdminCrewHubSection />;
      case 'reports':
        return <AdminReportsSection />;
      case 'settings':
        return <AdminSettingsSection />;
      default:
        return <AdminDashboardSection />;
    }
  };

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full">
      <div className="h-16 px-5 flex items-center justify-between border-b border-slate-800 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <img
            src={sidebarEmblemSrc}
            alt={publicProfile.companyName}
            className="h-8 w-8 object-contain bg-transparent shrink-0"
          />
          <div className="min-w-0">
            <div className="text-sm font-extrabold text-white truncate">The Mindless Estimator</div>
            <div className="text-[10px] font-semibold text-slate-400 truncate">
              {publicProfile.companyName}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="lg:hidden p-1 text-slate-400 hover:text-white cursor-pointer"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {ADMIN_NAV_GROUPS.map((group) => (
          <div key={group.groupLabel}>
            <div className="px-3 mb-1.5 text-[10px] font-bold uppercase tracking-widest text-slate-500">
              {group.groupLabel}
            </div>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const active =
                  adminSection === item.id ||
                  (item.id === 'proposals' && adminSection === 'proposal_builder');
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      if (item.id === 'estimate_builder') {
                        ensureDraftDocType(DocumentType.ESTIMATE);
                      }
                      setAdminSection(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                      active
                        ? 'bg-orange-500 text-white'
                        : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 truncate">
                      <Icon className="h-4 w-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {item.id === 'leads' && unreadLeads > 0 && (
                      <span
                        className={`font-mono text-[10px] px-1.5 py-0.5 rounded font-extrabold ${
                          active ? 'bg-white text-orange-600' : 'bg-orange-500 text-white'
                        }`}
                      >
                        {unreadLeads}
                      </span>
                    )}
                    {item.id === 'crew_hub' && openChecklistsCount > 0 && (
                      <span
                        className={`font-mono text-[10px] px-1.5 py-0.5 rounded font-extrabold ${
                          active ? 'bg-white text-orange-600' : 'bg-sky-500/80 text-white'
                        }`}
                      >
                        {openChecklistsCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Bottom Surface Switcher + Platform Owner Controls + Auth */}
      <div className="p-3 border-t border-slate-800 space-y-2 shrink-0">
        {isPlatformOwner && (
          <div className="space-y-1.5 pb-2 border-b border-slate-800">
            <button
              type="button"
              onClick={() => setMode('platform_owner')}
              className="w-full flex items-center gap-2 px-3 py-2 rounded-lg bg-orange-500/20 border border-orange-400/45 hover:bg-orange-500/30 text-orange-200 text-xs font-extrabold cursor-pointer"
            >
              <Shield className="h-4 w-4 text-orange-400 shrink-0" />
              Platform Owner Console
            </button>
            {tenants.length > 1 && (
              <select
                value={activeTenantId}
                onChange={(e) => switchActiveTenant(e.target.value)}
                aria-label="Switch Contractor Workspace"
                className="w-full rounded-lg border border-sky-200/25 bg-[#0B1C32]/75 px-2.5 py-1.5 text-[11px] font-bold text-white cursor-pointer"
              >
                {tenants.map((t) => (
                  <option key={t.id} value={t.id} className="bg-[#0B1630]">
                    Tenant: {t.companyName}
                  </option>
                ))}
              </select>
            )}
          </div>
        )}

        <button
          type="button"
          onClick={() => launchStandaloneFieldApp()}
          className="w-full flex items-center gap-2 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-bold cursor-pointer"
        >
          <Smartphone className="h-4 w-4 text-orange-400 shrink-0" />
          Standalone Field App
        </button>
        <button
          type="button"
          onClick={() => setMode('public_site')}
          className="w-full flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-700 hover:bg-slate-800 text-slate-300 text-xs font-semibold cursor-pointer"
        >
          <Globe className="h-4 w-4 text-slate-400 shrink-0" />
          View Public Website
        </button>

        {user ? (
          <div className="pt-2 border-t border-slate-800 flex items-center justify-between gap-2 px-1">
            <div className="min-w-0">
              <div className="text-[11px] font-bold text-white truncate">
                {user.displayName || 'Contractor'}{' '}
                <span className="text-orange-300 font-semibold">
                  · {isPlatformOwner ? 'Owner' : 'Admin'}
                </span>
              </div>
              <div className="text-[10px] text-slate-400 truncate">{user.email}</div>
            </div>
            <button
              type="button"
              onClick={() => void signOut()}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
              title="Sign Out"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            disabled={authBusy}
            onClick={() => void signIn()}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-orange-500/15 border border-orange-500/40 hover:bg-orange-500/25 text-orange-300 text-xs font-bold cursor-pointer"
          >
            <LogIn className="h-3.5 w-3.5" />
            {authBusy ? 'Signing In...' : 'Google Cloud Sign-In'}
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div className="relative min-h-screen bg-[#0B1630] text-white flex">
      {/* Fixed Preferred Background visible behind scrolling Admin workspace */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
        <img
          src={adminBackdropSrc}
          alt=""
          className="w-full h-full object-cover object-center"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(180deg, rgba(11,22,48,0.16) 0%, rgba(11,22,48,0.10) 50%, rgba(11,22,48,0.28) 100%)',
          }}
        />
      </div>

      {/* Desktop Fixed Sidebar (256px) */}
      <aside className="relative z-20 hidden lg:flex w-64 shrink-0 bg-[#0E1F38]/76 backdrop-blur-md text-white sticky top-0 h-screen flex-col border-r border-sky-200/20">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Drawer Overlay */}
      {mobileMenuOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 w-64 max-w-[85vw] bg-[#0E1F38]/90 backdrop-blur-md text-white h-full flex flex-col border-r border-sky-200/20">
            {renderSidebarContent()}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="relative z-10 flex-1 min-w-0 flex flex-col">
        {/* Contextual Breadcrumb Header */}
        <header className="sticky top-0 z-30 h-16 bg-[#142C4A]/68 backdrop-blur-md border-b border-sky-200/20 px-4 sm:px-6 flex items-center justify-between gap-4 shadow-sm">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-2 rounded-lg text-sky-100 hover:bg-white/10 cursor-pointer"
              aria-label="Open Navigation"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 text-xs sm:text-sm min-w-0">
              <span className="text-sky-200/80 font-semibold hidden sm:inline">The Mindless Estimator</span>
              <span className="text-sky-200/50 hidden sm:inline">/</span>
              <h1 className="font-extrabold text-white truncate">
                {SECTION_TITLES[adminSection]}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {user ? (
              <div className="hidden sm:inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-200 px-2.5 py-1.5 rounded-lg bg-emerald-950/50 border border-emerald-400/35 whitespace-nowrap">
                <Cloud className="h-3.5 w-3.5" />
                <span>{cloudSyncState === 'syncing' ? 'Syncing Cloud' : 'Cloud Connected'}</span>
              </div>
            ) : (
              <button
                type="button"
                disabled={authBusy}
                onClick={() => void signIn()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-orange-400/40 bg-orange-500/20 hover:bg-orange-500/30 text-orange-200 text-xs font-bold whitespace-nowrap cursor-pointer"
              >
                <LogIn className="h-3.5 w-3.5" />
                {authBusy ? 'Signing In...' : 'Sign In to Sync'}
              </button>
            )}

            <PWAInstallButton variant="admin" />

            <button
              type="button"
              onClick={() => setMode('field_app')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0B1E36]/70 border border-sky-200/25 hover:bg-[#1C395B]/80 text-white text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Smartphone className="h-3.5 w-3.5 text-orange-400" />
              Field App
            </button>
          </div>
        </header>

        {/* Active Admin Workspace View */}
        <main className="admin-translucent-canvas flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {renderSection()}
        </main>
      </div>

      <PdfPreviewModal />
      <SnackbarToast />
    </div>
  );
};
