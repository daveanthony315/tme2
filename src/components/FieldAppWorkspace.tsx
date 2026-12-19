import React, { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bell,
  BookOpen,
  Calculator,
  ClipboardCheck,
  Clock,
  Cloud,
  FileCheck2,
  FileText,
  Globe,
  HardHat,
  LayoutDashboard,
  Lock,
  LogIn,
  LogOut,
  Monitor,
  Ruler,
  Settings,
  Shield,
  Smartphone,
  Users,
  X,
} from 'lucide-react';
import { useCloudPlatform } from '../context/CloudPlatformContext';
import { useEstimator } from '../context/EstimatorContext';
import {
  DEFAULT_BRAND_AUTH_LOADING_BG,
  DEFAULT_BRAND_EMBLEM,
  resolveSafeBrandAssetUrl,
} from '../domain/brandDefaults';
import {
  BlueprintBackdrop,
  ConfirmActionDialog,
  PdfPreviewModal,
  SnackbarToast,
  ThdrHeaderBar,
} from './CommonComponents';
import { useBackHandler } from '../hooks/useBackNavigation';
import { PWAInstallButton } from './PWAInstallButton';
import { FieldAppLoadingScreen } from './FieldAppLoadingScreen';
import { lazyWithRetry } from '../utils/lazyWithRetry';
import { AppRoute, ColorHexCodec, DocumentType } from '../types/models';

const HomeScreen = lazyWithRetry(
  () => import('../screens/HomeScreen').then((m) => ({ default: m.HomeScreen })),
  'HomeScreen'
);
const EstimatorScreen = lazyWithRetry(
  () => import('../screens/EstimatorScreen').then((m) => ({ default: m.EstimatorScreen })),
  'EstimatorScreen'
);
const SavedDocumentsScreen = lazyWithRetry(
  () => import('../screens/SavedDocumentsScreen').then((m) => ({ default: m.SavedDocumentsScreen })),
  'SavedDocumentsScreen'
);
const CustomersScreen = lazyWithRetry(
  () => import('../screens/CustomersScreen').then((m) => ({ default: m.CustomersScreen })),
  'CustomersScreen'
);
const PriceBookScreen = lazyWithRetry(
  () => import('../screens/PriceBookScreen').then((m) => ({ default: m.PriceBookScreen })),
  'PriceBookScreen'
);
const MaterialsScreen = lazyWithRetry(
  () => import('../screens/MaterialsScreen').then((m) => ({ default: m.MaterialsScreen })),
  'MaterialsScreen'
);
const FieldTimeLogScreen = lazyWithRetry(
  () => import('../screens/FieldTimeLogScreen').then((m) => ({ default: m.FieldTimeLogScreen })),
  'FieldTimeLogScreen'
);
const CrewHubScreen = lazyWithRetry(
  () => import('../screens/CrewHubScreen').then((m) => ({ default: m.CrewHubScreen })),
  'CrewHubScreen'
);
const SettingsScreen = lazyWithRetry(
  () => import('../screens/SettingsScreen').then((m) => ({ default: m.SettingsScreen })),
  'SettingsScreen'
);
const PrivacyPolicyScreen = lazyWithRetry(
  () => import('../screens/PrivacyPolicyScreen').then((m) => ({ default: m.PrivacyPolicyScreen })),
  'PrivacyPolicyScreen'
);
const GoogleWorkspaceHub = lazyWithRetry(
  () => import('./GoogleWorkspaceHub').then((m) => ({ default: m.GoogleWorkspaceHub })),
  'GoogleWorkspaceHub'
);
const NotificationCenterPanel = lazyWithRetry(
  () =>
    import('../web/admin/NotificationCenterPanel').then((m) => ({
      default: m.NotificationCenterPanel,
    })),
  'NotificationCenterPanel'
);

const ADMIN_DESKTOP_NAV: {
  route: AppRoute;
  label: string;
  icon: React.FC<{ className?: string }>;
}[] = [
  { route: 'home', label: 'Dashboard', icon: LayoutDashboard },
  { route: 'proposals', label: 'Proposals', icon: FileCheck2 },
  { route: 'google_workspace', label: 'Forms & Docs', icon: FileText },
  { route: 'price_book', label: 'Price Book', icon: BookOpen },
  { route: 'materials', label: 'Materials', icon: Calculator },
  { route: 'crew_hub', label: 'Crew Hub', icon: ClipboardCheck },
  { route: 'field_time_log', label: 'Time Log', icon: Clock },
];

const ADMIN_MOBILE_NAV_ROUTES: AppRoute[] = [
  'home',
  'proposals',
  'crew_hub',
  'materials',
  'field_time_log',
];

const ADMIN_MOBILE_NAV = ADMIN_MOBILE_NAV_ROUTES.map(
  (r) => ADMIN_DESKTOP_NAV.find((item) => item.route === r)!
);

const ADMIN_MOBILE_EXTRA_LINKS: {
  route: AppRoute;
  label: string;
  icon: React.FC<{ className?: string }>;
}[] = [
  { route: 'notifications', label: 'Alerts', icon: Bell },
  { route: 'price_book', label: 'Price Book', icon: BookOpen },
  { route: 'customers', label: 'Customers', icon: Users },
  { route: 'google_workspace', label: 'Forms & Docs', icon: FileText },
  { route: 'settings', label: 'Settings', icon: Settings },
];

const FIELD_USER_NAV: {
  route: AppRoute;
  label: string;
  icon: React.FC<{ className?: string }>;
}[] = [
  { route: 'home', label: 'Dashboard', icon: LayoutDashboard },
  { route: 'estimator', label: 'Estimate', icon: Ruler },
  { route: 'crew_hub', label: 'Crew Hub', icon: ClipboardCheck },
  { route: 'materials', label: 'Materials', icon: Calculator },
  { route: 'field_time_log', label: 'Time Log', icon: Clock },
];

interface FieldAppWorkspaceProps {
  /** True when rendered seamlessly inside the unified Owner Dashboard shell */
  embeddedInOwner?: boolean;
}

export const FieldAppWorkspace: React.FC<FieldAppWorkspaceProps> = ({
  embeddedInOwner = false,
}) => {
  const { route, setRoute, goBack, canGoBack, openEstimateWorkspace, palette, cloudSyncState, settings } =
    useEstimator();
  const [confirmSignOut, setConfirmSignOut] = useState(false);

  // Intercept phone Back button to step back cleanly through Field App screens
  useBackHandler(canGoBack, () => goBack(), 40);
  const {
    setMode,
    setAdminSection,
    setOwnerSection,
    user,
    authReady,
    authError,
    signIn,
    signOut,
    authBusy,
    isVerifiedContractor,
    isPlatformOwner,
    isFieldUser,
    fieldAppVariant,
    setFieldAppVariant,
    fieldViewportMode,
    setFieldViewportMode,
    activeTenant,
    publicProfile,
    isStandaloneFieldLaunch,
    isLockedStandaloneFieldHost,
    exitStandaloneFieldMode,
    unreadNotificationCount,
    latestLiveAlert,
    dismissLatestLiveAlert,
    markNotificationStatus,
    workflowLock,
    navigationLockNotice,
    clearNavigationLockNotice,
  } = useCloudPlatform();

  const [showSplash, setShowSplash] = useState(() => {
    if (embeddedInOwner) return false;
    try {
      return window.sessionStorage.getItem('thdr_opening_seen') !== '1';
    } catch {
      return true;
    }
  });
  const [splashFading, setSplashFading] = useState(false);
  const [gifReady, setGifReady] = useState(false);
  const [isDesktopPreviewDevice, setIsDesktopPreviewDevice] = useState<boolean>(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
    return window.matchMedia(
      '(min-width: 1024px) and (orientation: landscape) and (hover: hover) and (pointer: fine)'
    ).matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia(
      '(min-width: 1024px) and (orientation: landscape) and (hover: hover) and (pointer: fine)'
    );
    const onChange = () => setIsDesktopPreviewDevice(mq.matches);
    onChange();
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const handleGifReady = useCallback(() => {
    setGifReady(true);
  }, []);

  const dismissSplash = useCallback(() => {
    setSplashFading(true);
    window.setTimeout(() => {
      setShowSplash(false);
    }, 350);
  }, []);

  const fieldMainRef = useRef<HTMLElement | null>(null);
  const isCrewLightGuard = isFieldUser || fieldAppVariant === 'employee_light';

  // Always initially open the Field App in Mobile (Phone) View and Business Dashboard
  useEffect(() => {
    setFieldViewportMode('mobile');
    try {
      const tabParam = new URLSearchParams(window.location.search).get('tab');
      if (!tabParam) {
        setRoute('home');
      }
    } catch {
      setRoute('home');
    }
    // Run once when the Field App shell mounts
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keep active route in sync if toggled into Employee Light mode from an admin-only screen
  useEffect(() => {
    if (!isCrewLightGuard) return;
    if (
      route === 'proposals' ||
      route === 'proposal_builder' ||
      route === 'google_workspace' ||
      route === 'price_book' ||
      route === 'settings'
    ) {
      setRoute('home');
    }
  }, [isCrewLightGuard, route, setRoute]);

  // Reset main scroll container to top whenever switching Field App screens
  useEffect(() => {
    fieldMainRef.current?.scrollTo({ top: 0, behavior: 'auto' });
  }, [route]);

  // Play one full 3-second GIF cycle once loaded (and authReady) for standalone launch
  useEffect(() => {
    if (!showSplash || !authReady) return;
    const durationMs = gifReady ? 3000 : 4200;
    const fadeTimer = window.setTimeout(() => {
      setSplashFading(true);
    }, durationMs);
    const hideTimer = window.setTimeout(() => {
      setShowSplash(false);
    }, durationMs + 350);

    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(hideTimer);
    };
  }, [showSplash, authReady, gifReady]);

  const fieldBrandEmblem = resolveSafeBrandAssetUrl(
    publicProfile.squareEmblemUrl || settings.customHeaderEmblemPath,
    DEFAULT_BRAND_EMBLEM
  );

  const showLoadingOverlay = !embeddedInOwner && (!authReady || showSplash);

  const renderAuthGate = (): React.ReactNode => {
    if (!authReady) {
      return null;
    }

    if (!user) {
      return (
        <BlueprintBackdrop contained={embeddedInOwner}>
          <div className="relative flex-1 flex flex-col items-center justify-center p-5 gap-4 overflow-hidden">
            <img
              src={DEFAULT_BRAND_AUTH_LOADING_BG}
              alt=""
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 w-full h-full object-cover object-center opacity-35"
            />
            <div className="thdr-top-card relative z-10 w-full max-w-md rounded-[10px] p-7 space-y-5 shadow-2xl text-white">
              <div className="flex items-center gap-3.5">
                {isStandaloneFieldLaunch ? (
                  <img
                    src={fieldBrandEmblem}
                    alt={activeTenant.companyName}
                    className="h-14 w-14 rounded-[8px] object-contain bg-[#0B1F3B] border border-[#2A4E7D] p-1.5 shrink-0"
                  />
                ) : (
                  <div className="h-11 w-11 rounded-[8px] bg-[#0078FF]/20 border border-[#0078FF]/55 flex items-center justify-center text-[#4DA3FF] shrink-0">
                    <Lock className="h-5 w-5" />
                  </div>
                )}
                <div className="min-w-0">
                  <div className="font-nav-thdr text-[11px] font-semibold uppercase tracking-widest text-[#4DA3FF]">
                    {isStandaloneFieldLaunch ? 'Standalone Field App' : 'Contractor Field App'}
                  </div>
                  <h1 className="font-display-thdr text-lg font-bold text-white uppercase truncate">
                    {activeTenant.companyName}
                  </h1>
                  {isStandaloneFieldLaunch && (
                    <p className="text-[11px] text-[#E6E6E6]/85 truncate">
                      THDR EZ Estimator · Contractor Estimating Suite
                    </p>
                  )}
                </div>
              </div>
              <p className="text-xs text-[#E6E6E6]/88 leading-relaxed">
                Sign in with your invited Google account to access job-site estimating, room
                measurements, Crew Hub checklists &amp; messages, material calculators, and field
                shift time logging.
              </p>
              {authError && (
                <div className="rounded-[8px] border border-[#E6E6E6]/45 bg-[#10284B] px-3.5 py-2.5 text-xs text-white font-semibold">
                  {authError}
                </div>
              )}
              <div className="flex flex-col gap-2.5">
                <button
                  type="button"
                  disabled={authBusy}
                  onClick={() => void signIn()}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-[8px] thdr-btn-electric disabled:opacity-50 font-nav-thdr text-xs font-semibold uppercase tracking-wider cursor-pointer"
                >
                  <LogIn className="h-4 w-4" />
                  {authBusy ? 'Signing In...' : 'Crew & Contractor Google Sign-In'}
                </button>

                {isStandaloneFieldLaunch ? (
                  <div className="flex items-center justify-between gap-2 pt-1 border-t border-[#2A4E7D]">
                    <span className="inline-flex items-center gap-1.5 text-[11px] text-[#E6E6E6] font-semibold">
                      <Smartphone className="h-3.5 w-3.5 text-[#4DA3FF] shrink-0" />
                      Add to phone home screen
                    </span>
                    <PWAInstallButton variant="field" />
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setMode('platform_owner')}
                    className="w-full px-4 py-2.5 rounded-[8px] thdr-btn-steel font-nav-thdr text-xs font-semibold cursor-pointer"
                  >
                    Back to Owner Dashboard
                  </button>
                )}
              </div>
            </div>
          </div>
        </BlueprintBackdrop>
      );
    }

    if (!isVerifiedContractor) {
      return (
        <BlueprintBackdrop contained={embeddedInOwner}>
          <div className="relative flex-1 flex flex-col items-center justify-center p-5 gap-4 overflow-hidden">
            <img
              src={DEFAULT_BRAND_AUTH_LOADING_BG}
              alt=""
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 w-full h-full object-cover object-center opacity-35"
            />
            <div className="thdr-top-card relative z-10 w-full max-w-md rounded-[10px] p-7 space-y-4 shadow-2xl text-white">
              <div className="flex items-center gap-3">
                <div className="h-11 w-11 rounded-[8px] bg-[#0078FF]/20 border border-[#0078FF]/55 flex items-center justify-center text-[#4DA3FF] shrink-0">
                  <Lock className="h-5 w-5" />
                </div>
                <div>
                  <div className="font-nav-thdr text-[11px] font-semibold uppercase tracking-widest text-[#4DA3FF]">
                    Invitation Required
                  </div>
                  <h1 className="font-display-thdr text-lg font-bold text-white uppercase">
                    Workspace Access Pending
                  </h1>
                </div>
              </div>
              <p className="text-xs text-[#E6E6E6]/88 leading-relaxed">
                Signed in as <span className="font-mono font-bold text-white">{user.email}</span>.
                Ask your Contractor Admin on{' '}
                <span className="font-bold text-white">{activeTenant.companyName}</span> to invite
                this email under Settings → Team Access, then refresh or sign in again.
              </p>
              <div className="flex flex-col gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => void signOut()}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-[8px] thdr-btn-electric font-nav-thdr text-xs font-semibold uppercase tracking-wider cursor-pointer"
                >
                  <LogOut className="h-4 w-4" />
                  Switch Google Account
                </button>
                <button
                  type="button"
                  onClick={() => setMode('subscribe')}
                  className="w-full px-4 py-2.5 rounded-[8px] thdr-btn-steel font-nav-thdr text-xs font-semibold cursor-pointer"
                >
                  Apply for Your Own Contractor Subscription
                </button>
              </div>
            </div>
          </div>
        </BlueprintBackdrop>
      );
    }

    return undefined;
  };

  const authGateView = renderAuthGate();
  if (authGateView !== undefined) {
    return (
      <>
        {authGateView}
        {showLoadingOverlay && (
          <FieldAppLoadingScreen
            variant={!authReady ? 'loading' : 'opening'}
            companyName={activeTenant.companyName}
            tagline={publicProfile.tagline}
            statusLabel={!authReady ? 'Verifying Field App access...' : 'Opening Field App...'}
            canSkip={authReady}
            fadingOut={authReady && splashFading}
            onGifReady={handleGifReady}
            onSkip={dismissSplash}
          />
        )}
      </>
    );
  }

  const isCrewLightView = isFieldUser || fieldAppVariant === 'employee_light';
  const isMobileView = fieldViewportMode === 'mobile';
  const desktopNav = isCrewLightView ? FIELD_USER_NAV : ADMIN_DESKTOP_NAV;
  const mobileNav = isCrewLightView ? FIELD_USER_NAV : ADMIN_MOBILE_NAV;

  const renderScreen = () => {
    switch (route) {
      case 'home':
        return <HomeScreen />;
      case 'estimator':
        return <EstimatorScreen restrictToEstimate={isCrewLightView} />;
      case 'saved_estimates':
        return (
          <SavedDocumentsScreen
            docType={isCrewLightView ? DocumentType.ESTIMATE : 'ALL'}
          />
        );
      case 'proposals':
        return isCrewLightView ? (
          <HomeScreen />
        ) : (
          <SavedDocumentsScreen docType="ALL" />
        );
      case 'proposal_builder':
        return isCrewLightView ? (
          <HomeScreen />
        ) : (
          <EstimatorScreen />
        );
      case 'google_workspace':
        return isCrewLightView ? <HomeScreen /> : <GoogleWorkspaceHub variant="field" />;
      case 'price_book':
        return isCrewLightView ? <HomeScreen /> : <PriceBookScreen />;
      case 'materials':
        return <MaterialsScreen />;
      case 'field_time_log':
        return <FieldTimeLogScreen />;
      case 'crew_hub':
        return <CrewHubScreen />;
      case 'customers':
        return <CustomersScreen />;
      case 'settings':
        return isCrewLightView ? <HomeScreen /> : <SettingsScreen />;
      case 'notifications':
        return (
          <div className="p-3 sm:p-5 max-w-5xl mx-auto">
            <NotificationCenterPanel
              viewerRole={isCrewLightView ? 'field_employee' : 'tenant_admin'}
              onNavigateFieldRoute={(nextRoute) => setRoute(nextRoute)}
            />
          </div>
        );
      case 'privacy_policy':
        return <PrivacyPolicyScreen />;
      default:
        return <HomeScreen />;
    }
  };

  const navBg = ColorHexCodec.hexWithAlpha(palette.surfaceVariant, palette.navBarAlpha);

  const renderViewportToggle = () => (
    <div
      className="inline-flex items-center rounded-lg border p-0.5 shrink-0"
      style={{
        backgroundColor: ColorHexCodec.hexWithAlpha(palette.surface, 0.85),
        borderColor: palette.outline,
      }}
      role="group"
      aria-label="Field App Viewport Switcher"
    >
      <button
        type="button"
        onClick={() => setFieldViewportMode('mobile')}
        className="inline-flex items-center gap-1 px-1.5 py-1 rounded-md text-[0.65rem] font-extrabold transition-colors cursor-pointer"
        style={{
          backgroundColor: isMobileView ? palette.primary : 'transparent',
          color: isMobileView ? '#FFFFFF' : palette.textMuted,
        }}
        title="Switch to Phone View"
      >
        <Smartphone className="h-3 w-3 shrink-0" />
        <span>Phone</span>
      </button>
      <button
        type="button"
        onClick={() => setFieldViewportMode('desktop')}
        className="inline-flex items-center gap-1 px-1.5 py-1 rounded-md text-[0.65rem] font-extrabold transition-colors cursor-pointer"
        style={{
          backgroundColor: !isMobileView ? palette.primary : 'transparent',
          color: !isMobileView ? '#FFFFFF' : palette.textMuted,
        }}
        title="Switch to Desktop Site View"
      >
        <Monitor className="h-3 w-3 shrink-0" />
        <span>Desktop</span>
      </button>
    </div>
  );

  const showPhoneSimulatorFrame = isMobileView && isDesktopPreviewDevice;

  const renderInnerApp = () => (
    <BlueprintBackdrop contained={embeddedInOwner || showPhoneSimulatorFrame} lockedViewport>
      {/* Locked Top Chrome: Control Strip + Brand Header + Optional Secondary Strip */}
      <div className="shrink-0 z-30">
        {/* Compact Field App Control Strip — guaranteed single row on Phone View at +30% scale */}
        <div
          className={`w-full border-b flex items-center justify-between text-[0.65rem] font-bold ${
            isMobileView ? 'flex-nowrap gap-1 px-2 py-1.5' : 'flex-wrap gap-2 px-3 py-1.5'
          }`}
          style={{
            backgroundColor: palette.bg,
            borderColor: palette.outline,
            color: palette.textMuted,
          }}
        >
        {isMobileView ? (
          <div className="flex items-center gap-1.5 min-w-0 shrink-0">
            {renderViewportToggle()}
          </div>
        ) : (
          <div className="flex items-center gap-2 min-w-0">
            <span
              className="inline-flex items-center gap-1 uppercase tracking-wider shrink-0"
              style={{ color: palette.accent }}
            >
              {isCrewLightView ? (
                <HardHat className="h-3 w-3 shrink-0" />
              ) : (
                <Smartphone className="h-3 w-3 shrink-0" />
              )}
              {isCrewLightView ? 'Employee Light' : 'Full Field App'}
            </span>
            <span className="hidden sm:inline opacity-50">·</span>
            <span className="hidden md:inline text-white/90 truncate">
              {activeTenant.companyName}
            </span>
            <span className="hidden sm:inline opacity-50">·</span>
            <span className="hidden sm:inline truncate" style={{ color: palette.headerMuted }}>
              {cloudSyncState === 'syncing' ? 'Syncing...' : 'Cloud Synced'}
            </span>
          </div>
        )}

        <div className="flex items-center gap-1.5 shrink-0">
          {/* Desktop Site View keeps viewport toggle on the right */}
          {!isMobileView && renderViewportToggle()}

          {/* Live Notifications Bell Badge */}
          <button
            type="button"
            onClick={() => setRoute('notifications')}
            className="relative inline-flex items-center gap-1 px-2 py-1 rounded-lg border cursor-pointer transition-colors"
            style={{
              backgroundColor:
                route === 'notifications'
                  ? palette.primary
                  : ColorHexCodec.hexWithAlpha(palette.surface, 0.85),
              borderColor:
                route === 'notifications' ? palette.brandHighlight : palette.outline,
              color: route === 'notifications' ? '#FFFFFF' : palette.textPrimary,
            }}
            title="Open Notifications"
            aria-label="Open Notifications"
          >
            <Bell className="h-3.5 w-3.5 shrink-0" />
            {unreadNotificationCount > 0 && (
              <span className="px-1 py-0.2 rounded-full bg-rose-500 text-white font-mono text-[9px] font-extrabold leading-tight">
                {unreadNotificationCount > 99 ? '99+' : unreadNotificationCount}
              </span>
            )}
          </button>

          {/* Owner Full <-> Employee Light toggle */}
          {isPlatformOwner && !isFieldUser && (
            <button
              type="button"
              onClick={() => {
                const nextVariant =
                  fieldAppVariant === 'employee_light' ? 'full' : 'employee_light';
                setFieldAppVariant(nextVariant);
                if (embeddedInOwner) {
                  setOwnerSection(nextVariant === 'employee_light' ? 'field_light' : 'field_full');
                }
              }}
              className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border whitespace-nowrap cursor-pointer transition-colors"
              style={{
                backgroundColor: palette.isDark
                  ? '#10284B'
                  : ColorHexCodec.hexWithAlpha(palette.primary, 0.1),
                borderColor: palette.isDark
                  ? 'rgba(0, 120, 255, 0.55)'
                  : palette.outline,
                color: palette.isDark ? '#E6E6E6' : palette.primary,
              }}
              title={
                fieldAppVariant === 'employee_light'
                  ? 'Switch to Full Field App'
                  : 'Switch to Employee Light Version'
              }
            >
              {fieldAppVariant === 'employee_light' ? (
                <Smartphone className="h-3.5 w-3.5 shrink-0" />
              ) : (
                <HardHat className="h-3.5 w-3.5 shrink-0" />
              )}
              <span>{fieldAppVariant === 'employee_light' ? 'Full' : 'Light'}</span>
            </button>
          )}

          {!embeddedInOwner && (
            <>
              {!isMobileView && <PWAInstallButton variant="field" />}
              {!isMobileView && (
                <span className="inline-flex items-center gap-1" style={{ color: palette.success }}>
                  <Cloud className="h-3 w-3" />
                </span>
              )}

              {isPlatformOwner && (
                <button
                  type="button"
                  onClick={() => {
                    setOwnerSection('overview');
                    setMode('platform_owner');
                  }}
                  className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border whitespace-nowrap cursor-pointer transition-colors"
                  style={{
                    backgroundColor: ColorHexCodec.hexWithAlpha(palette.accent, palette.isDark ? 0.2 : 0.12),
                    borderColor: ColorHexCodec.hexWithAlpha(palette.accent, 0.5),
                    color: palette.accent,
                  }}
                  title="Return to Owner Dashboard"
                >
                  <Shield className="h-3.5 w-3.5 shrink-0" />
                  <span>Owner</span>
                </button>
              )}

              {!isPlatformOwner &&
                !isCrewLightView &&
                workflowLock !== 'employee_field_locked' &&
                !isMobileView && (
                  <button
                    type="button"
                    onClick={() => {
                      setAdminSection('dashboard');
                      setMode('web_admin');
                    }}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border cursor-pointer transition-colors"
                    style={{
                      backgroundColor: palette.surface,
                      borderColor: palette.outline,
                      color: palette.textPrimary,
                    }}
                  >
                    <LayoutDashboard className="h-3 w-3" style={{ color: palette.brandHighlight }} />
                    <span>Admin</span>
                  </button>
                )}

              {!isStandaloneFieldLaunch ? (
                !isMobileView && (
                  <button
                    type="button"
                    onClick={() => setMode('public_site')}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg hover:opacity-80 cursor-pointer"
                    style={{ color: palette.textMuted }}
                    title="View Public Website"
                  >
                    <Globe className="h-3 w-3" />
                  </button>
                )
              ) : (
                <>
                  {!isFieldUser && !isLockedStandaloneFieldHost && (
                    <button
                      type="button"
                      onClick={() => exitStandaloneFieldMode('platform_owner')}
                      className="inline-flex items-center justify-center p-1.5 rounded-lg hover:opacity-80 cursor-pointer"
                      style={{ color: palette.textMuted }}
                      title="Exit Standalone Field App"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setConfirmSignOut(true)}
                    className="inline-flex items-center justify-center p-1.5 rounded-lg hover:opacity-80 cursor-pointer"
                    style={{ color: palette.textMuted }}
                    title={`Sign out (${user?.email ?? ''})`}
                    aria-label="Sign Out"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                  </button>
                </>
              )}
            </>
          )}
        </div>
      </div>

      <ThdrHeaderBar />

      {(latestLiveAlert || navigationLockNotice) && (
        <div className="px-2.5 py-1.5 border-b border-[#2A4E7D] bg-[#08172E]/95 space-y-1 text-[11px] text-white">
          {latestLiveAlert && (
            <div className="flex items-center justify-between gap-2">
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
                  setRoute('notifications');
                }}
                className="flex items-center gap-1.5 min-w-0 text-left cursor-pointer hover:underline"
              >
                <Bell className="h-3 w-3 text-[#4DA3FF] shrink-0" />
                <span className="font-bold truncate">{latestLiveAlert.title}</span>
              </button>
              <button
                type="button"
                onClick={dismissLatestLiveAlert}
                className="p-0.5 text-sky-200/70 hover:text-white cursor-pointer shrink-0"
                aria-label="Dismiss notification toast"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          )}
          {navigationLockNotice && (
            <div className="flex items-center justify-between gap-2 text-amber-200">
              <span className="truncate">{navigationLockNotice}</span>
              <button
                type="button"
                onClick={clearNavigationLockNotice}
                className="p-0.5 text-amber-200 hover:text-white cursor-pointer shrink-0"
                aria-label="Dismiss lock notice"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          )}
        </div>
      )}

      {/* Mobile Full Edition Quick Secondary Tools Strip — shown on inner screens (hidden on Dashboard where tiles already appear) */}
      {isMobileView && !isCrewLightView && route !== 'home' && (
        <div
          className="w-full px-2.5 py-1.5 border-b flex items-center gap-1.5 overflow-x-auto"
          style={{
            backgroundColor: ColorHexCodec.hexWithAlpha(palette.bg, 0.92),
            borderColor: palette.outlineSubtle,
          }}
        >
          {ADMIN_MOBILE_EXTRA_LINKS.map((item) => {
            const Icon = item.icon;
            const active = route === item.route;
            return (
              <button
                key={item.route}
                type="button"
                onClick={() => setRoute(item.route)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[34px] rounded-lg text-[11px] font-bold whitespace-nowrap shrink-0 cursor-pointer border transition-colors"
                style={{
                  backgroundColor: active
                    ? ColorHexCodec.hexWithAlpha(palette.primary, 0.85)
                    : ColorHexCodec.hexWithAlpha(palette.surface, 0.65),
                  borderColor: active ? palette.brandHighlight : palette.outlineSubtle,
                  color: active ? '#FFFFFF' : palette.textMuted,
                }}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      )}

      </div>

      <div className="flex flex-1 min-h-0 overflow-hidden">
        {/* Locked Desktop Navigation Rail — shown ONLY in Desktop Site View */}
        {!isMobileView && (
          <aside
            aria-label="Desktop Field App Navigation"
            className="flex w-44 lg:w-52 shrink-0 flex-col gap-1.5 border-r p-2.5 backdrop-blur-md h-full overflow-y-auto"
            style={{
              backgroundColor: navBg,
              borderColor: palette.outline,
            }}
          >
            {desktopNav.map((item) => {
              const Icon = item.icon;
              const active =
                route === item.route ||
                (item.route === 'proposals' &&
                  (route === 'proposal_builder' ||
                    route === 'estimator' ||
                    route === 'saved_estimates')) ||
                (item.route === 'estimator' && route === 'saved_estimates');
              return (
                <button
                  key={item.route}
                  type="button"
                  onClick={() =>
                    item.route === 'estimator' ? openEstimateWorkspace() : setRoute(item.route)
                  }
                  className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-xs lg:text-sm font-bold transition-all cursor-pointer shrink-0"
                  style={{
                    background: active
                      ? `linear-gradient(90deg, ${palette.primary} 0%, ${ColorHexCodec.hexWithAlpha(palette.brandHighlight, 0.9)} 100%)`
                      : ColorHexCodec.hexWithAlpha(palette.surface, 0.52),
                    border: `1.5px solid ${active ? palette.brandHighlight : palette.outlineSubtle}`,
                    boxShadow: active
                      ? `0 0 16px ${ColorHexCodec.hexWithAlpha(palette.primary, 0.42)}`
                      : undefined,
                    color: active ? '#FFFFFF' : palette.textMuted,
                  }}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </aside>
        )}

        {/* Independent Main Scroll Content (Cards scroll here while chrome stays locked) */}
        <main
          ref={fieldMainRef}
          className={`thdr-safe-main flex-1 min-w-0 h-full overflow-y-auto overscroll-contain ${
            isMobileView ? 'pb-4' : ''
          }`}
        >
          <Suspense
            fallback={
              <FieldAppLoadingScreen
                variant="loading"
                contained
                companyName={activeTenant.companyName}
                statusLabel="Loading workspace screen..."
              />
            }
          >
            {renderScreen()}
          </Suspense>
        </main>
      </div>

      {/* Locked Mobile Bottom Navigation Bar — calibrated for +30% scale on S25 Ultra */}
      {isMobileView && (
        <nav
          aria-label="Mobile Field Navigation"
          className="thdr-safe-bottom-nav shrink-0 z-30 grid grid-cols-5 border-t backdrop-blur-md px-1 py-1"
          style={{
            backgroundColor: navBg,
            borderColor: palette.outline,
          }}
        >
          {mobileNav.map((item) => {
            const Icon = item.icon;
            const active =
              route === item.route ||
              (item.route === 'proposals' &&
                (route === 'proposal_builder' ||
                  route === 'estimator' ||
                  route === 'saved_estimates')) ||
              (item.route === 'estimator' && route === 'saved_estimates');
            return (
              <button
                key={item.route}
                type="button"
                onClick={() =>
                  item.route === 'estimator' ? openEstimateWorkspace() : setRoute(item.route)
                }
                className="thdr-mobile-nav-btn flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 px-0.5 min-h-[3.1rem] text-[0.6rem] font-bold cursor-pointer border transition-all min-w-0"
                style={{
                  backgroundColor: active
                    ? ColorHexCodec.hexWithAlpha(palette.primary, 0.88)
                    : 'transparent',
                  borderColor: active ? palette.brandHighlight : 'transparent',
                  boxShadow: active
                    ? `0 0 12px ${ColorHexCodec.hexWithAlpha(palette.brandHighlight, 0.35)}`
                    : undefined,
                  color: active
                    ? '#FFFFFF'
                    : palette.isDark
                      ? palette.headerMuted
                      : palette.textMuted,
                }}
              >
                <Icon className="h-5 w-5 shrink-0" />
                <span className="truncate max-w-full leading-tight">{item.label}</span>
              </button>
            );
          })}
        </nav>
      )}

      {confirmSignOut && (
        <ConfirmActionDialog
          title="Sign Out of THDR?"
          message={`You are currently signed in as ${user?.email || 'your account'}. Are you sure you want to sign out?`}
          confirmText="Sign Out"
          danger
          onConfirm={() => void signOut()}
          onDismiss={() => setConfirmSignOut(false)}
        />
      )}

      {!embeddedInOwner && (
        <>
          <PdfPreviewModal />
          <SnackbarToast />
        </>
      )}
    </BlueprintBackdrop>
  );

  return (
    <>
      {isMobileView ? (
        showPhoneSimulatorFrame ? (
          <div
            className={`w-full flex flex-col items-center justify-center ${
              embeddedInOwner
                ? 'h-full py-2 overflow-hidden'
                : 'h-dvh overflow-hidden py-4 px-4'
            }`}
            style={{ backgroundColor: embeddedInOwner ? undefined : palette.bg }}
          >
            {/* Desktop-only Phone Preview Simulator Frame — Samsung Galaxy S25 Ultra (412 x 915 · 19.5:9) */}
            <div
              className="w-full max-w-[412px] h-full max-h-[915px] rounded-[20px] border shadow-[0_24px_64px_rgba(2,8,23,0.45)] overflow-hidden flex flex-col"
              style={{
                backgroundColor: palette.bg,
                borderColor: palette.outline,
              }}
            >
              {renderInnerApp()}
            </div>
          </div>
        ) : (
          /* Real Phones & Touch Devices (Samsung Galaxy S25 Ultra): Full-bleed edge-to-edge locked 100vw x 100dvh layout */
          <div
            className={
              embeddedInOwner
                ? 'w-full h-full flex flex-col rounded-xl overflow-hidden border'
                : 'w-full max-w-[100vw] h-[100dvh] overflow-hidden flex flex-col'
            }
            style={{
              backgroundColor: palette.bg,
              borderColor: embeddedInOwner ? palette.outline : undefined,
            }}
          >
            {renderInnerApp()}
          </div>
        )
      ) : (
        <div
          className={
            embeddedInOwner
              ? 'w-full h-full rounded-2xl overflow-hidden border shadow-2xl flex flex-col'
              : 'w-full h-dvh overflow-hidden flex flex-col'
          }
          style={{
            backgroundColor: palette.bg,
            borderColor: embeddedInOwner ? palette.outline : undefined,
          }}
        >
          {renderInnerApp()}
        </div>
      )}

      {showLoadingOverlay && (
        <FieldAppLoadingScreen
          variant="opening"
          companyName={activeTenant.companyName}
          tagline={publicProfile.tagline}
          statusLabel="Opening Field App..."
          canSkip
          fadingOut={splashFading}
          onGifReady={handleGifReady}
          onSkip={dismissSplash}
        />
      )}
    </>
  );
};
