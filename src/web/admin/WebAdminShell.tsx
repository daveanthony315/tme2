import React, { Suspense, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  BarChart3,
  Bell,
  BookOpen,
  ClipboardCheck,
  Clock,
  Cloud,
  FileCheck2,
  FileText,
  Globe,
  Inbox,
  LayoutDashboard,
  Lock,
  LogIn,
  LogOut,
  Menu,
  MessageSquare,
  Settings,
  Shield,
  Smartphone,
  Users,
  X,
} from 'lucide-react';
import { useCloudPlatform } from '../../context/CloudPlatformContext';
import { useEstimator } from '../../context/EstimatorContext';
import { useBackHandler } from '../../hooks/useBackNavigation';
import {
  DEFAULT_BRAND_AUTH_LOADING_BG,
  DEFAULT_BRAND_BACKGROUND,
  DEFAULT_BRAND_EMBLEM,
  resolveSafeBrandAssetUrl,
} from '../../domain/brandDefaults';
import {
  ConfirmActionDialog,
  PdfPreviewModal,
  SnackbarToast,
  resolveBackdropSrc,
  resolveHeaderEmblemSrc,
} from '../../components/CommonComponents';
import { PWAInstallButton } from '../../components/PWAInstallButton';
import { FieldAppLoadingScreen } from '../../components/FieldAppLoadingScreen';
import { WebAdminSection } from '../../types/cloudModels';
import {
  ColorHexCodec,
  HeaderEmblemChoice,
  HeroBackdropChoice,
} from '../../types/models';
import { AdminDashboardSection } from './AdminDashboardSection';
import {
  AdminDocumentsTableSection,
  AdminEstimateBuilderSection,
  AdminLeadsSection,
} from './AdminEstimatingViews';
import {
  AdminCustomersSection,
  AdminPriceBookSection,
  AdminSettingsSection,
} from './AdminPriceBookCustomersSettings';
import { AdminTimeManagementSection } from './AdminTimeManagementSection';
import { AdminCrewHubSection } from './AdminCrewHubSection';
import { RegistrationCommsPanel } from './RegistrationCommsPanel';
import { NotificationCenterPanel } from './NotificationCenterPanel';
import { lazyWithRetry } from '../../utils/lazyWithRetry';

const AdminReportsSection = lazyWithRetry(
  () => import('./AdminReportsSection').then((m) => ({ default: m.AdminReportsSection })),
  'AdminReportsSection'
);
const GoogleWorkspaceHub = lazyWithRetry(
  () =>
    import('../../components/GoogleWorkspaceHub').then((m) => ({ default: m.GoogleWorkspaceHub })),
  'GoogleWorkspaceHub'
);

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
    items: [
      { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { id: 'notifications', label: 'Notification Center', icon: Bell },
    ],
  },
  {
    groupLabel: 'Estimating & Sales',
    items: [
      { id: 'proposals', label: 'Estimates & Proposals', icon: FileCheck2 },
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
    items: [
      { id: 'owner_comms', label: 'Owner Messages', icon: MessageSquare },
      { id: 'settings', label: 'Settings', icon: Settings },
    ],
  },
];

const SECTION_TITLES: Record<WebAdminSection, string> = {
  dashboard: 'Dashboard',
  notifications: 'Notification Center',
  estimating: 'Estimates & Proposals',
  estimate_builder: 'Proposal & Estimate Builder',
  saved_estimates: 'Estimates & Proposals',
  proposals: 'Estimates & Proposals',
  proposal_builder: 'Proposal & Estimate Builder',
  google_workspace: 'Google Forms & Docs',
  leads: 'Website Leads',
  price_book: 'Price Book',
  customers: 'Customers',
  time_management: 'Time Management',
  crew_hub: 'Crew Communications & Checklists',
  reports: 'Financial Reports & Expenses',
  owner_comms: 'Platform Owner Messages',
  settings: 'Settings & Storefront',
};

export const WebAdminShell: React.FC = () => {
  const {
    adminSection,
    setAdminSection,
    goBackAdminSection,
    canGoBackAdminSection,
    setOwnerSection,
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
    launchFieldAppVariant,
    unreadNotificationCount,
    latestLiveAlert,
    dismissLatestLiveAlert,
    markNotificationStatus,
    workflowLock,
    canSwitchTenants,
    navigationLockNotice,
    clearNavigationLockNotice,
  } = useCloudPlatform();
  const { cloudSyncState, liveSettings, palette } = useEstimator();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [confirmSignOut, setConfirmSignOut] = useState(false);
  const adminMainRef = useRef<HTMLElement | null>(null);

  useBackHandler(mobileMenuOpen, () => setMobileMenuOpen(false), 80);
  useBackHandler(canGoBackAdminSection, () => goBackAdminSection(), 30);

  useEffect(() => {
    adminMainRef.current?.scrollTo({ top: 0, behavior: 'auto' });
  }, [adminSection]);

  const sidebarEmblemSrc =
    liveSettings.headerEmblemChoice === HeaderEmblemChoice.HIDDEN
      ? null
      : liveSettings.headerEmblemChoice === HeaderEmblemChoice.CUSTOM
        ? resolveSafeBrandAssetUrl(
            liveSettings.customHeaderEmblemPath || publicProfile.squareEmblemUrl,
            DEFAULT_BRAND_EMBLEM
          )
        : liveSettings.headerEmblemChoice === HeaderEmblemChoice.DEFAULT_EMBLEM
          ? resolveSafeBrandAssetUrl(publicProfile.squareEmblemUrl, DEFAULT_BRAND_EMBLEM)
          : resolveHeaderEmblemSrc(liveSettings);

  const resolvedBackdrop = resolveBackdropSrc(liveSettings);
  const safeProfileHero = resolveSafeBrandAssetUrl(
    publicProfile.heroPhotoUrl,
    DEFAULT_BRAND_BACKGROUND
  );
  const adminBackdropSrc =
    !liveSettings.showBlueprintBackdrop ||
    liveSettings.heroBackdropChoice === HeroBackdropChoice.GRADIENT_ONLY
      ? null
      : liveSettings.heroBackdropChoice === HeroBackdropChoice.ARCHITECT_REDLINE
        ? resolvedBackdrop
        : liveSettings.heroBackdropChoice === HeroBackdropChoice.CUSTOM
          ? liveSettings.customBackdropPath || safeProfileHero
          : safeProfileHero || resolvedBackdrop || DEFAULT_BRAND_BACKGROUND;
  const adminBackdropOpacity = Math.max(
    0,
    Math.min(0.72, (liveSettings.backdropOpacityPct / 100) * 0.9)
  );
  const sidebarCompanyName = liveSettings.companyName.trim() || publicProfile.companyName;

  const sidebarBg = ColorHexCodec.hexWithAlpha(
    palette.isDark ? palette.surfaceVariant : palette.surface,
    Math.max(0.65, Math.min(0.98, palette.navBarAlpha))
  );
  const mobileSidebarBg = ColorHexCodec.hexWithAlpha(
    palette.isDark ? palette.surfaceVariant : palette.surface,
    0.96
  );

  const unreadLeads = quoteRequests.filter((q) => q.status === 'new').length;
  const openChecklistsCount = crewChecklists.filter((c) => c.status !== 'completed').length;

  // Enforce strict authentication & 3-tier RBAC before rendering Admin Portal
  if (!authReady) {
    return (
      <FieldAppLoadingScreen
        variant="loading"
        companyName={activeTenant.companyName}
        statusLabel="Verifying contractor credentials..."
      />
    );
  }

  if (!user) {
    return (
      <div className="relative min-h-screen bg-[#0B1F3B] text-white flex items-center justify-center p-5">
        <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
          <img
            src={DEFAULT_BRAND_AUTH_LOADING_BG}
            alt=""
            className="w-full h-full object-cover object-center opacity-50"
          />
          <div className="absolute inset-0 bg-[#0B1F3B]/68 thdr-blueprint-grid" />
        </div>
        <div className="thdr-top-card relative z-10 w-full max-w-md rounded-[10px] p-7 space-y-5 shadow-2xl">
          <div className="flex items-center gap-3">
            {sidebarEmblemSrc && (
              <img
                src={sidebarEmblemSrc}
                alt={sidebarCompanyName}
                className="h-11 w-11 object-contain shrink-0"
              />
            )}
            <div>
              <div className="font-nav-thdr text-[11px] font-semibold uppercase tracking-widest text-[#4DA3FF]">
                Contractor Admin Portal
              </div>
              <h1 className="font-display-thdr text-lg font-bold text-white uppercase">
                {activeTenant.companyName}
              </h1>
            </div>
          </div>
          <p className="text-xs text-[#E6E6E6]/88 leading-relaxed">
            Sign in with your authorized Google account to access company estimates, Price Book
            rates, customer leads, time approvals, financials, and storefront branding.
          </p>
          {authError && (
            <div className="rounded-[8px] border border-[#E6E6E6]/45 bg-[#10284B] px-3.5 py-2.5 text-xs text-white font-semibold">
              {authError}
            </div>
          )}
          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              disabled={authBusy}
              onClick={() => void signIn()}
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-[8px] thdr-btn-electric disabled:opacity-50 font-nav-thdr text-xs font-semibold uppercase tracking-wider cursor-pointer"
            >
              <LogIn className="h-4 w-4" />
              {authBusy ? 'Signing In...' : 'Contractor Google Sign-In'}
            </button>
            <button
              type="button"
              onClick={() => setMode('public_site')}
              className="px-4 py-2.5 rounded-[8px] thdr-btn-steel font-nav-thdr text-xs font-semibold cursor-pointer"
            >
              Back to Website
            </button>
            <button
              type="button"
              onClick={() => setMode('subscribe')}
              className="w-full px-4 py-2 rounded-[8px] border border-[#2A4E7D] bg-[#08172E]/85 hover:bg-[#10284B] text-[#7CC0FF] hover:text-white font-nav-thdr text-xs font-semibold cursor-pointer transition-colors"
            >
              New Contracting Company? Apply for a Subscription
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Enforce 3-tier RBAC: Contractor Field Users cannot enter the Web Admin Portal
  if (isFieldUser) {
    return (
      <div className="relative min-h-screen bg-[#0B1F3B] text-white flex items-center justify-center p-5">
        <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
          <img
            src={DEFAULT_BRAND_AUTH_LOADING_BG}
            alt=""
            className="w-full h-full object-cover object-center opacity-45"
          />
          <div className="absolute inset-0 bg-[#0B1F3B]/75 thdr-blueprint-grid" />
        </div>
        <div className="thdr-top-card relative z-10 w-full max-w-md rounded-[10px] p-7 space-y-4 shadow-2xl">
          <div className="flex items-center gap-3">
            <div className="h-11 w-11 rounded-[8px] bg-[#0078FF]/20 border border-[#0078FF]/55 flex items-center justify-center text-[#4DA3FF]">
              <Lock className="h-5 w-5" />
            </div>
            <div>
              <div className="font-nav-thdr text-[11px] font-semibold uppercase tracking-widest text-[#4DA3FF]">
                Contractor Field User Access
              </div>
              <h1 className="font-display-thdr text-lg font-bold text-white uppercase">
                Field App Workspace Only
              </h1>
            </div>
          </div>
          <p className="text-xs text-[#E6E6E6]/88 leading-relaxed">
            Your account on <span className="font-bold text-white">{activeTenant.companyName}</span>{' '}
            is scoped to field estimates, room measurements, Crew Hub checklists &amp; messages,
            material calculators, and daily time logging. Admin pricing, financials, and storefront
            controls require Contractor Admin access.
          </p>
          <div className="flex flex-wrap gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => launchStandaloneFieldApp()}
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-[8px] thdr-btn-electric font-nav-thdr text-xs font-semibold uppercase tracking-wider cursor-pointer"
            >
              <Smartphone className="h-4 w-4" />
              Open Standalone Field App
            </button>
            <button
              type="button"
              onClick={() => setMode('public_site')}
              className="px-4 py-2.5 rounded-[8px] thdr-btn-steel font-nav-thdr text-xs font-semibold cursor-pointer"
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
      <div className="relative min-h-screen bg-[#0B1F3B] text-white flex items-center justify-center p-5">
        <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
          <img
            src={DEFAULT_BRAND_AUTH_LOADING_BG}
            alt=""
            className="w-full h-full object-cover object-center opacity-45"
          />
          <div className="absolute inset-0 bg-[#0B1F3B]/75 thdr-blueprint-grid" />
        </div>
        <div className="thdr-top-card relative z-10 w-full max-w-md rounded-[10px] p-7 space-y-4 shadow-2xl">
          <div className="flex items-center gap-3">
            <div className="h-11 w-11 rounded-[8px] bg-[#0078FF]/20 border border-[#0078FF]/55 flex items-center justify-center text-[#4DA3FF]">
              <Lock className="h-5 w-5" />
            </div>
            <div>
              <div className="font-nav-thdr text-[11px] font-semibold uppercase tracking-widest text-[#4DA3FF]">
                Admin Access Restricted
              </div>
              <h1 className="font-display-thdr text-lg font-bold text-white uppercase">
                Account Not Authorized
              </h1>
            </div>
          </div>
          <p className="text-xs text-[#E6E6E6]/88 leading-relaxed">
            Signed in as <span className="font-mono font-bold text-white">{user.email}</span>. This
            Google account is not currently assigned as a Contractor Admin for{' '}
            <span className="font-bold text-white">{activeTenant.companyName}</span>. Ask your
            Platform Owner or Contractor Admin to send an invitation first.
          </p>
          <div className="flex flex-wrap gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => void signOut()}
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-[8px] thdr-btn-electric font-nav-thdr text-xs font-semibold uppercase tracking-wider cursor-pointer"
            >
              <LogOut className="h-4 w-4" />
              Switch Google Account
            </button>
            <button
              type="button"
              onClick={() => setMode('public_site')}
              className="px-4 py-2.5 rounded-[8px] thdr-btn-steel font-nav-thdr text-xs font-semibold cursor-pointer"
            >
              Back to Website
            </button>
          </div>
        </div>
      </div>
    );
  }

  const isWorkspaceSuspended = workflowLock === 'subscriber_suspended' && !isPlatformOwner;

  const renderSection = () => {
    switch (adminSection) {
      case 'dashboard':
        return <AdminDashboardSection />;
      case 'notifications':
        return (
          <NotificationCenterPanel
            viewerRole="tenant_admin"
            onNavigateAdminSection={(sec) => setAdminSection(sec)}
          />
        );
      case 'estimating':
      case 'saved_estimates':
      case 'proposals':
        return <AdminDocumentsTableSection docType="ALL" />;
      case 'estimate_builder':
      case 'proposal_builder':
        return <AdminEstimateBuilderSection />;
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
      case 'owner_comms':
        return <RegistrationCommsPanel />;
      case 'settings':
        return <AdminSettingsSection />;
      default:
        return <AdminDashboardSection />;
    }
  };

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full" style={{ color: palette.textPrimary }}>
      <div
        className="h-16 px-5 flex items-center justify-between border-b shrink-0"
        style={{ borderColor: palette.outlineSubtle }}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          {sidebarEmblemSrc && (
            <img
              src={sidebarEmblemSrc}
              alt={sidebarCompanyName}
              className="h-8 w-8 object-contain bg-transparent shrink-0"
            />
          )}
          <div className="min-w-0">
            <div className="text-sm font-extrabold truncate" style={{ color: palette.textPrimary }}>
              The Mindless Estimator
            </div>
            <div className="text-[10px] font-semibold truncate" style={{ color: palette.textMuted }}>
              {sidebarCompanyName}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="lg:hidden p-1 hover:opacity-80 cursor-pointer"
          style={{ color: palette.textMuted }}
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {ADMIN_NAV_GROUPS.map((group) => (
          <div key={group.groupLabel}>
            <div
              className="px-3 mb-1.5 text-[10px] font-bold uppercase tracking-widest opacity-75"
              style={{ color: palette.textMuted }}
            >
              {group.groupLabel}
            </div>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const active =
                  adminSection === item.id ||
                  (item.id === 'proposals' &&
                    (adminSection === 'proposal_builder' ||
                      adminSection === 'estimate_builder' ||
                      adminSection === 'saved_estimates' ||
                      adminSection === 'estimating'));
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setAdminSection(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className="w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer"
                    style={
                      active
                        ? {
                            background: `linear-gradient(90deg, ${palette.primary} 0%, ${ColorHexCodec.hexWithAlpha(palette.brandHighlight, 0.92)} 100%)`,
                            border: `1px solid ${palette.brandHighlight}`,
                            color: '#FFFFFF',
                            boxShadow: `0 4px 16px ${ColorHexCodec.hexWithAlpha(palette.primary, 0.4)}`,
                          }
                        : {
                            border: '1px solid transparent',
                            color: palette.textMuted,
                          }
                    }
                  >
                    <span className="flex items-center gap-2.5 truncate">
                      <Icon className="h-4 w-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {item.id === 'notifications' && unreadNotificationCount > 0 && (
                      <span
                        className="font-mono text-[10px] px-1.5 py-0.5 rounded font-extrabold"
                        style={{ backgroundColor: '#E11D48', color: '#FFFFFF' }}
                      >
                        {unreadNotificationCount > 99 ? '99+' : unreadNotificationCount}
                      </span>
                    )}
                    {item.id === 'leads' && unreadLeads > 0 && (
                      <span
                        className="font-mono text-[10px] px-1.5 py-0.5 rounded font-extrabold"
                        style={{ backgroundColor: palette.accent, color: '#FFFFFF' }}
                      >
                        {unreadLeads}
                      </span>
                    )}
                    {item.id === 'crew_hub' && openChecklistsCount > 0 && (
                      <span
                        className="font-mono text-[10px] px-1.5 py-0.5 rounded font-extrabold"
                        style={
                          active
                            ? { backgroundColor: '#FFFFFF', color: palette.primary }
                            : { backgroundColor: palette.primary, color: '#FFFFFF' }
                        }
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
      <div
        className="p-3 border-t space-y-2 shrink-0"
        style={{ borderColor: palette.outlineSubtle }}
      >
        {isPlatformOwner && (
          <div
            className="space-y-1.5 pb-2 border-b"
            style={{ borderColor: palette.outlineSubtle }}
          >
            <button
              type="button"
              onClick={() => {
                setOwnerSection('overview');
                setMode('platform_owner');
              }}
              className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-extrabold cursor-pointer transition-opacity hover:opacity-90"
              style={{
                backgroundColor: ColorHexCodec.hexWithAlpha(palette.accent, 0.2),
                border: `1px solid ${ColorHexCodec.hexWithAlpha(palette.accent, 0.5)}`,
                color: palette.isDark ? '#FFFFFF' : palette.textPrimary,
              }}
            >
              <Shield className="h-4 w-4 shrink-0" style={{ color: palette.accent }} />
              Owner Opening Dashboard
            </button>
            {canSwitchTenants && tenants.length > 1 && (
              <select
                value={activeTenantId}
                onChange={(e) => switchActiveTenant(e.target.value)}
                aria-label="Switch Contractor Workspace"
                className="w-full rounded-lg border px-2.5 py-1.5 text-[11px] font-bold cursor-pointer"
                style={{
                  borderColor: palette.outlineSubtle,
                  backgroundColor: ColorHexCodec.hexWithAlpha(palette.bg, 0.8),
                  color: palette.textPrimary,
                }}
              >
                {tenants.map((t) => (
                  <option
                    key={t.id}
                    value={t.id}
                    style={{ backgroundColor: palette.bg, color: palette.textPrimary }}
                  >
                    Tenant: {t.companyName}
                  </option>
                ))}
              </select>
            )}
          </div>
        )}

        {isWorkspaceSuspended ? (
          <button
            type="button"
            onClick={() => {
              setAdminSection('owner_comms');
              setMobileMenuOpen(false);
            }}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg border border-amber-300/40 bg-amber-950/50 text-amber-100 text-xs font-bold cursor-pointer"
          >
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
            Contact Owner to Reactivate
          </button>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => launchStandaloneFieldApp()}
                className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg text-[11px] font-bold cursor-pointer transition-opacity hover:opacity-90"
                style={{
                  backgroundColor: ColorHexCodec.hexWithAlpha(palette.primary, palette.isDark ? 0.4 : 0.16),
                  border: `1px solid ${palette.outlineSubtle}`,
                  color: palette.textPrimary,
                }}
                title="Launch Full Field App"
              >
                <Smartphone className="h-3.5 w-3.5 shrink-0" style={{ color: palette.accent }} />
                <span className="truncate">Full Field</span>
              </button>
              <button
                type="button"
                onClick={() => launchFieldAppVariant('employee_light')}
                className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg border text-[11px] font-semibold cursor-pointer transition-opacity hover:opacity-85"
                style={{
                  borderColor: palette.outlineSubtle,
                  color: palette.textPrimary,
                }}
                title="Launch Employee Light App"
              >
                <Users className="h-3.5 w-3.5 shrink-0" style={{ color: palette.brandHighlight }} />
                <span className="truncate">Crew Light</span>
              </button>
            </div>
            <button
              type="button"
              onClick={() => setMode('public_site')}
              className="w-full flex items-center gap-2 px-3 py-2 rounded-lg border text-xs font-semibold cursor-pointer transition-opacity hover:opacity-85"
              style={{
                borderColor: palette.outlineSubtle,
                color: palette.textMuted,
              }}
            >
              <Globe className="h-4 w-4 shrink-0" />
              View Public Website
            </button>
          </>
        )}

        {user ? (
          <div
            className="pt-2 border-t flex items-center justify-between gap-2 px-1"
            style={{ borderColor: palette.outlineSubtle }}
          >
            <div className="min-w-0">
              <div className="text-[11px] font-bold truncate" style={{ color: palette.textPrimary }}>
                {user.displayName || 'Contractor'}{' '}
                <span className="font-semibold" style={{ color: palette.brandHighlight }}>
                  · {isPlatformOwner ? 'Owner' : 'Admin'}
                </span>
              </div>
              <div className="text-[10px] truncate" style={{ color: palette.textMuted }}>
                {user.email}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setConfirmSignOut(true)}
              className="p-1.5 rounded-lg hover:opacity-80 cursor-pointer"
              style={{ color: palette.textMuted }}
              title="Sign Out"
              aria-label="Sign Out"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            disabled={authBusy}
            onClick={() => void signIn()}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-bold cursor-pointer"
            style={{
              backgroundColor: ColorHexCodec.hexWithAlpha(palette.accent, 0.2),
              border: `1px solid ${ColorHexCodec.hexWithAlpha(palette.accent, 0.5)}`,
              color: palette.textPrimary,
            }}
          >
            <LogIn className="h-3.5 w-3.5" />
            {authBusy ? 'Signing In...' : 'Google Cloud Sign-In'}
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div
      className="relative h-dvh overflow-hidden flex transition-colors duration-200"
      style={{ backgroundColor: palette.bg, color: palette.textPrimary }}
    >
      {/* Fixed Preferred Background visible behind scrolling Admin workspace */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
        {adminBackdropSrc && (
          <img
            src={adminBackdropSrc}
            alt=""
            className="w-full h-full object-cover object-center transition-opacity duration-200"
            style={{ opacity: adminBackdropOpacity }}
          />
        )}
        <div
          className="absolute inset-0 transition-all duration-200"
          style={{
            background: palette.backdropGradientCss,
          }}
        />
      </div>

      {/* Locked Desktop Sidebar (256px — permanently pinned full viewport height) */}
      <aside
        className="relative z-20 hidden lg:flex w-64 shrink-0 h-full backdrop-blur-md flex-col border-r transition-colors duration-200"
        style={{
          backgroundColor: sidebarBg,
          borderColor: palette.outlineSubtle,
        }}
      >
        {renderSidebarContent()}
      </aside>

      {/* Mobile Drawer Overlay */}
      {mobileMenuOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside
            className="relative z-10 w-64 max-w-[85vw] backdrop-blur-md h-full flex flex-col border-r"
            style={{
              backgroundColor: mobileSidebarBg,
              borderColor: palette.outlineSubtle,
            }}
          >
            {renderSidebarContent()}
          </aside>
        </div>
      )}

      {/* Main Content Area (Locked Header + Independent Scrolling Cards Pane) */}
      <div className="relative z-10 flex-1 min-w-0 flex flex-col h-full overflow-hidden">
        {/* Locked Contextual Breadcrumb Header */}
        <header
          className="shrink-0 z-30 h-16 backdrop-blur-md border-b px-4 sm:px-6 flex items-center justify-between gap-4 shadow-sm transition-all duration-200"
          style={{
            background: palette.headerGradientCss,
            borderColor: palette.outlineSubtle,
            color: palette.headerText,
          }}
        >
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-2 rounded-lg hover:bg-white/10 cursor-pointer shrink-0"
              style={{ color: palette.headerText }}
              aria-label="Open Navigation"
            >
              <Menu className="h-5 w-5" />
            </button>
            {canGoBackAdminSection && (
              <button
                type="button"
                onClick={() => goBackAdminSection()}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[8px] border text-xs font-bold cursor-pointer shrink-0 transition-opacity hover:opacity-90"
                style={{
                  backgroundColor: ColorHexCodec.hexWithAlpha(palette.surface, 0.85),
                  borderColor: palette.outlineSubtle,
                  color: palette.headerText,
                }}
                title="Go Back"
                aria-label="Go Back"
              >
                <ArrowLeft className="h-3.5 w-3.5" style={{ color: palette.brandHighlight }} />
                <span className="hidden sm:inline">Back</span>
              </button>
            )}
            <div className="flex items-center gap-2 text-xs sm:text-sm min-w-0">
              <span
                className="font-semibold hidden sm:inline"
                style={{ color: palette.headerMuted }}
              >
                {sidebarCompanyName}
              </span>
              <span className="hidden sm:inline opacity-60" style={{ color: palette.headerMuted }}>
                /
              </span>
              <h1 className="font-extrabold truncate" style={{ color: palette.headerText }}>
                {SECTION_TITLES[adminSection]}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {user ? (
              <div
                className="hidden sm:inline-flex items-center gap-1.5 text-xs font-bold px-2.5 py-1.5 rounded-lg border whitespace-nowrap"
                style={{
                  backgroundColor: ColorHexCodec.hexWithAlpha(palette.success, 0.16),
                  borderColor: ColorHexCodec.hexWithAlpha(palette.success, 0.55),
                  color: '#FFFFFF',
                }}
              >
                <Cloud className="h-3.5 w-3.5" style={{ color: palette.success }} />
                <span>{cloudSyncState === 'syncing' ? 'Syncing Cloud' : 'Cloud Connected'}</span>
              </div>
            ) : (
              <button
                type="button"
                disabled={authBusy}
                onClick={() => void signIn()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap cursor-pointer"
                style={{
                  backgroundColor: ColorHexCodec.hexWithAlpha(palette.accent, 0.28),
                  border: `1px solid ${ColorHexCodec.hexWithAlpha(palette.accent, 0.6)}`,
                  color: palette.headerText,
                }}
              >
                <LogIn className="h-3.5 w-3.5" />
                {authBusy ? 'Signing In...' : 'Sign In to Sync'}
              </button>
            )}

            <PWAInstallButton variant="admin" />

            <button
              type="button"
              onClick={() => setAdminSection('notifications')}
              className="relative inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-opacity hover:opacity-90"
              style={{
                backgroundColor:
                  adminSection === 'notifications'
                    ? palette.primary
                    : ColorHexCodec.hexWithAlpha(palette.primaryDeep, 0.72),
                borderColor:
                  adminSection === 'notifications' ? palette.brandHighlight : palette.outlineSubtle,
                color: palette.headerText,
              }}
              title="Open Notification Center"
              aria-label="Open Notification Center"
            >
              <Bell className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Alerts</span>
              {unreadNotificationCount > 0 && (
                <span className="px-1.5 py-0.2 rounded-full bg-rose-500 text-white font-mono text-[10px] font-extrabold leading-tight">
                  {unreadNotificationCount > 99 ? '99+' : unreadNotificationCount}
                </span>
              )}
            </button>

            {!isWorkspaceSuspended && (
              <button
                type="button"
                onClick={() => setMode('field_app')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-opacity hover:opacity-90"
                style={{
                  backgroundColor: ColorHexCodec.hexWithAlpha(palette.primaryDeep, 0.72),
                  border: `1px solid ${palette.outlineSubtle}`,
                  color: palette.headerText,
                }}
              >
                <Smartphone className="h-3.5 w-3.5" style={{ color: palette.accent }} />
                Field App
              </button>
            )}
          </div>
        </header>

        {(isWorkspaceSuspended || latestLiveAlert || navigationLockNotice) && (
          <div className="shrink-0 z-20 px-4 sm:px-6 pt-3 space-y-2 max-w-[1440px] w-full mx-auto">
            {isWorkspaceSuspended && (
              <div className="rounded-xl border border-amber-300/45 bg-amber-950/75 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-100 shadow-lg">
                <div className="flex items-start gap-2.5 min-w-0">
                  <AlertTriangle className="h-4 w-4 text-amber-300 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-extrabold text-white">
                      Subscription Workspace Paused ({activeTenant.companyName})
                    </div>
                    <p className="text-[11px] text-amber-100/85 mt-0.5">
                      Field Crew, Website Storefront, and surface switching are temporarily locked while your license is suspended. Message the Platform Owner to reactivate.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setAdminSection('owner_comms')}
                  className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-[11px] cursor-pointer shrink-0"
                >
                  Message Platform Owner
                </button>
              </div>
            )}

            {latestLiveAlert && (
              <div className="rounded-xl border border-[#0078FF]/65 bg-[#08172E]/95 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 shadow-lg">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[#0078FF] text-white shrink-0">
                    <Bell className="h-3.5 w-3.5" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-[11px] font-extrabold text-white truncate">
                      {latestLiveAlert.title}
                    </div>
                    <div className="text-[11px] text-sky-100/80 truncate">
                      {latestLiveAlert.message}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      void markNotificationStatus(
                        latestLiveAlert.id,
                        'read',
                        'tenant',
                        latestLiveAlert.tenantId
                      );
                      dismissLatestLiveAlert();
                      setAdminSection('notifications');
                    }}
                    className="px-2.5 py-1 rounded-lg bg-[#0078FF] hover:bg-[#0066DB] text-white text-[11px] font-bold cursor-pointer"
                  >
                    Open Alerts
                  </button>
                  <button
                    type="button"
                    onClick={dismissLatestLiveAlert}
                    className="p-1 rounded-lg text-sky-200/70 hover:text-white cursor-pointer"
                    aria-label="Dismiss alert"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            )}

            {navigationLockNotice && (
              <div className="rounded-xl border border-amber-300/40 bg-amber-950/60 px-3.5 py-2 flex items-center justify-between gap-2 text-xs text-amber-100">
                <span>{navigationLockNotice}</span>
                <button
                  type="button"
                  onClick={clearNavigationLockNotice}
                  className="p-1 text-amber-200 hover:text-white cursor-pointer"
                  aria-label="Dismiss notice"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>
        )}

        {/* Independent Scrolling Admin Workspace View */}
        <main
          ref={adminMainRef}
          className="admin-translucent-canvas flex-1 min-h-0 overflow-y-auto overscroll-contain"
        >
          <div className="p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
            <Suspense
              fallback={
                <FieldAppLoadingScreen
                  variant="loading"
                  contained
                  companyName={sidebarCompanyName}
                  statusLabel="Loading admin section..."
                />
              }
            >
              {renderSection()}
            </Suspense>
          </div>
        </main>
      </div>

      {confirmSignOut && (
        <ConfirmActionDialog
          title="Sign Out of Admin Portal?"
          message={`You are signed in as ${user?.email || 'your account'}. Are you sure you want to sign out?`}
          confirmText="Sign Out"
          danger
          onConfirm={() => void signOut()}
          onDismiss={() => setConfirmSignOut(false)}
        />
      )}

      <PdfPreviewModal />
      <SnackbarToast />
    </div>
  );
};
