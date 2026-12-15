import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Calculator,
  ClipboardCheck,
  Clock,
  Cloud,
  FileCheck2,
  FileText,
  Globe,
  LayoutDashboard,
  Lock,
  LogIn,
  LogOut,
  Ruler,
  Shield,
  Smartphone,
} from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { CloudPlatformProvider, useCloudPlatform } from './context/CloudPlatformContext';
import { EstimatorProvider, useEstimator } from './context/EstimatorContext';
import { DEFAULT_BRAND_EMBLEM } from './domain/brandDefaults';
import {
  BlueprintBackdrop,
  PdfPreviewModal,
  SnackbarToast,
  ThdrHeaderBar,
} from './components/CommonComponents';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';
import { FieldAppLoadingScreen } from './components/FieldAppLoadingScreen';
import { HomeScreen } from './screens/HomeScreen';
import { EstimatorScreen } from './screens/EstimatorScreen';
import { SavedDocumentsScreen } from './screens/SavedDocumentsScreen';
import { CustomersScreen } from './screens/CustomersScreen';
import { PriceBookScreen } from './screens/PriceBookScreen';
import { MaterialsScreen } from './screens/MaterialsScreen';
import { FieldTimeLogScreen } from './screens/FieldTimeLogScreen';
import { CrewHubScreen } from './screens/CrewHubScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { PrivacyPolicyScreen } from './screens/PrivacyPolicyScreen';
import { PublicWebsiteView } from './web/PublicWebsiteView';
import { ClientProposalView } from './web/ClientProposalView';
import { WebAdminShell } from './web/admin/WebAdminShell';
import { PlatformOwnerConsole } from './web/admin/PlatformOwnerConsole';
import { GoogleWorkspaceHub } from './components/GoogleWorkspaceHub';
import { AppRoute, ColorHexCodec, DocumentType } from './types/models';

const ADMIN_DESKTOP_NAV: {
  route: AppRoute;
  label: string;
  icon: React.FC<{ className?: string }>;
}[] = [
  { route: 'home', label: 'Dashboard', icon: LayoutDashboard },
  { route: 'estimator', label: 'Estimate', icon: Ruler },
  { route: 'proposals', label: 'Proposals', icon: FileCheck2 },
  { route: 'google_workspace', label: 'Forms & Docs', icon: FileText },
  { route: 'price_book', label: 'Price Book', icon: BookOpen },
  { route: 'materials', label: 'Materials', icon: Calculator },
  { route: 'crew_hub', label: 'Crew Hub', icon: ClipboardCheck },
  { route: 'field_time_log', label: 'Time Log', icon: Clock },
];

const ADMIN_MOBILE_NAV_ROUTES: AppRoute[] = [
  'home',
  'estimator',
  'proposals',
  'crew_hub',
  'field_time_log',
];

const ADMIN_MOBILE_NAV = ADMIN_MOBILE_NAV_ROUTES.map(
  (r) => ADMIN_DESKTOP_NAV.find((item) => item.route === r)!
);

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

const ThdrFieldAppShell: React.FC = () => {
  const { route, setRoute, openEstimateWorkspace, palette, cloudSyncState, settings } =
    useEstimator();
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
    activeTenant,
    publicProfile,
    isStandaloneFieldLaunch,
    isLockedStandaloneFieldHost,
    exitStandaloneFieldMode,
  } = useCloudPlatform();

  const [showSplash, setShowSplash] = useState(true);
  const [splashFading, setSplashFading] = useState(false);
  const [gifReady, setGifReady] = useState(false);

  const handleGifReady = useCallback(() => {
    setGifReady(true);
  }, []);

  const dismissSplash = useCallback(() => {
    setSplashFading(true);
    window.setTimeout(() => {
      setShowSplash(false);
    }, 350);
  }, []);

  // Play one full 3-second GIF cycle once loaded (and authReady), with a safe fallback timeout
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

  const fieldMainRef = useRef<HTMLElement | null>(null);
  const isCrewLightView = isFieldUser || fieldAppVariant === 'employee_light';

  // Always open the Field App into the Business Dashboard unless an explicit ?tab= shortcut was requested
  useEffect(() => {
    try {
      const tabParam = new URLSearchParams(window.location.search).get('tab');
      if (!tabParam) {
        setRoute('home');
      }
    } catch {
      setRoute('home');
    }
    // Run once when the Field App shell opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keep active route in sync if toggled into Employee Light mode from an admin-only screen
  useEffect(() => {
    if (!isCrewLightView) return;
    if (
      route === 'proposals' ||
      route === 'proposal_builder' ||
      route === 'google_workspace' ||
      route === 'price_book' ||
      route === 'settings'
    ) {
      setRoute('home');
    }
  }, [isCrewLightView, route, setRoute]);

  // Reset main scroll container to top whenever switching Field App screens
  useEffect(() => {
    fieldMainRef.current?.scrollTo({ top: 0, behavior: 'auto' });
  }, [route]);

  const fieldBrandEmblem =
    publicProfile.squareEmblemUrl ||
    settings.customHeaderEmblemPath ||
    DEFAULT_BRAND_EMBLEM;

  const showLoadingOverlay = !authReady || showSplash;

  const renderAuthGate = (): React.ReactNode => {
    if (!authReady) {
      return null;
    }

    if (!user) {
      return (
        <BlueprintBackdrop>
          <div className="flex-1 flex flex-col items-center justify-center p-5 gap-4">
          <div className="w-full max-w-md rounded-3xl bg-[#142746]/78 backdrop-blur-md border border-[#244675] p-7 space-y-5 shadow-2xl text-white">
            <div className="flex items-center gap-3.5">
              {isStandaloneFieldLaunch ? (
                <img
                  src={fieldBrandEmblem}
                  alt={activeTenant.companyName}
                  className="h-14 w-14 rounded-2xl object-contain bg-[#0B1F45] border border-[#244675] p-1.5 shrink-0"
                />
              ) : (
                <div className="h-11 w-11 rounded-2xl bg-[#075BFF]/20 border border-[#16A8FF]/50 flex items-center justify-center text-[#16A8FF] shrink-0">
                  <Lock className="h-5 w-5" />
                </div>
              )}
              <div className="min-w-0">
                <div className="text-[11px] font-bold uppercase tracking-widest text-[#FF8A24]">
                  {isStandaloneFieldLaunch ? 'Standalone Field App' : 'Contractor Field App'}
                </div>
                <h1 className="text-lg font-extrabold text-white truncate">
                  {activeTenant.companyName}
                </h1>
                {isStandaloneFieldLaunch && (
                  <p className="text-[11px] text-[#8CCBFF] truncate">
                    THDR EZ Estimator · Contractor Estimating Suite
                  </p>
                )}
              </div>
            </div>
            <p className="text-xs text-[#EAF2FF]/85 leading-relaxed">
              Sign in with your invited Google account to access job-site estimating, room
              measurements, Crew Hub checklists &amp; messages, material calculators, and field
              shift time logging.
            </p>
            {authError && (
              <div className="rounded-xl border border-[#EF4444]/50 bg-[#EF4444]/15 px-3.5 py-2.5 text-xs text-red-100 font-semibold">
                {authError}
              </div>
            )}
            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                disabled={authBusy}
                onClick={() => void signIn()}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-[#FF8A24] hover:bg-[#D96A16] disabled:opacity-50 text-white text-xs font-extrabold tracking-wide cursor-pointer shadow-lg transition-colors"
              >
                <LogIn className="h-4 w-4" />
                {authBusy ? 'Signing In...' : 'Crew & Contractor Google Sign-In'}
              </button>

              {isStandaloneFieldLaunch ? (
                <div className="flex items-center justify-between gap-2 pt-1 border-t border-[#244675]">
                  <span className="inline-flex items-center gap-1.5 text-[11px] text-[#8CCBFF] font-semibold">
                    <Smartphone className="h-3.5 w-3.5 text-[#16A8FF] shrink-0" />
                    Add to phone home screen
                  </span>
                  <PWAInstallButton variant="field" />
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setMode('public_site')}
                  className="w-full px-4 py-2.5 rounded-xl border border-[#244675] bg-[#0B1F45]/80 hover:border-[#16A8FF] text-[#EAF2FF] text-xs font-bold cursor-pointer transition-colors"
                >
                  Back to Website
                </button>
              )}
            </div>
          </div>

          {isStandaloneFieldLaunch && !isLockedStandaloneFieldHost && (
            <button
              type="button"
              onClick={() => exitStandaloneFieldMode('public_site')}
              className="text-[11px] font-semibold text-[#8CCBFF] hover:text-white underline underline-offset-4 cursor-pointer"
            >
              Exit standalone preview &amp; open Customer Website
            </button>
          )}
        </div>
      </BlueprintBackdrop>
    );
  }

  if (!isVerifiedContractor) {
    return (
      <BlueprintBackdrop>
        <div className="flex-1 flex flex-col items-center justify-center p-5 gap-4">
          <div className="w-full max-w-md rounded-3xl bg-[#142746]/78 backdrop-blur-md border border-[#244675] p-7 space-y-4 shadow-2xl text-white">
            <div className="flex items-center gap-3">
              <div className="h-11 w-11 rounded-2xl bg-[#FF8A24]/20 border border-[#FF8A24]/50 flex items-center justify-center text-[#FF8A24] shrink-0">
                <Lock className="h-5 w-5" />
              </div>
              <div>
                <div className="text-[11px] font-bold uppercase tracking-widest text-[#FF8A24]">
                  Invitation Required
                </div>
                <h1 className="text-lg font-extrabold text-white">Workspace Access Pending</h1>
              </div>
            </div>
            <p className="text-xs text-[#EAF2FF]/85 leading-relaxed">
              Signed in as <span className="font-mono font-bold text-white">{user.email}</span>.
              Ask your Contractor Admin on{' '}
              <span className="font-bold text-white">{activeTenant.companyName}</span> to invite
              this email under Settings → Team Access, then refresh or sign in again.
            </p>
            <div className="flex flex-wrap gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => void signOut()}
                className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#FF8A24] hover:bg-[#D96A16] text-white text-xs font-bold cursor-pointer transition-colors"
              >
                <LogOut className="h-4 w-4" />
                Switch Google Account
              </button>
              {!isStandaloneFieldLaunch && (
                <button
                  type="button"
                  onClick={() => setMode('public_site')}
                  className="px-4 py-2.5 rounded-xl border border-[#244675] bg-[#0B1F45]/80 hover:border-[#16A8FF] text-[#EAF2FF] text-xs font-bold cursor-pointer transition-colors"
                >
                  Back to Website
                </button>
              )}
            </div>
          </div>
          {isStandaloneFieldLaunch && !isLockedStandaloneFieldHost && (
            <button
              type="button"
              onClick={() => exitStandaloneFieldMode('public_site')}
              className="text-[11px] font-semibold text-[#8CCBFF] hover:text-white underline underline-offset-4 cursor-pointer"
            >
              Exit standalone preview &amp; open Customer Website
            </button>
          )}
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
            companyName={activeTenant.companyName}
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

  const desktopNav = isCrewLightView ? FIELD_USER_NAV : ADMIN_DESKTOP_NAV;
  const mobileNav = isCrewLightView ? FIELD_USER_NAV : ADMIN_MOBILE_NAV;

  const renderScreen = () => {
    switch (route) {
      case 'home':
        return <HomeScreen />;
      case 'estimator':
        return <EstimatorScreen modeDocType={DocumentType.ESTIMATE} />;
      case 'saved_estimates':
        return <SavedDocumentsScreen docType={DocumentType.ESTIMATE} />;
      case 'proposals':
        return isCrewLightView ? (
          <HomeScreen />
        ) : (
          <SavedDocumentsScreen docType={DocumentType.PROPOSAL} />
        );
      case 'proposal_builder':
        return isCrewLightView ? (
          <HomeScreen />
        ) : (
          <EstimatorScreen modeDocType={DocumentType.PROPOSAL} />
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
      case 'privacy_policy':
        return <PrivacyPolicyScreen />;
      default:
        return <HomeScreen />;
    }
  };

  const navBg = ColorHexCodec.hexWithAlpha(palette.surfaceVariant, palette.navBarAlpha);

  return (
    <>
      <BlueprintBackdrop lockedViewport>
        {/* Locked Top Chrome: Status / Bridge Bar + Brand Header */}
        <div className="shrink-0 z-30">
          {/* Compact App Status / Bridge Bar */}
          <div
            className="w-full px-3 sm:px-4 py-1.5 border-b flex items-center justify-between gap-2 text-[11px] font-bold"
            style={{
              backgroundColor: palette.bg,
              borderColor: palette.outline,
              color: palette.textMuted,
            }}
          >
            <div className="flex items-center gap-2 min-w-0">
              <span
                className="inline-flex items-center gap-1 uppercase tracking-wider shrink-0"
                style={{ color: palette.accent }}
              >
                {isStandaloneFieldLaunch && <Smartphone className="h-3 w-3 shrink-0" />}
                {isStandaloneFieldLaunch
                  ? isCrewLightView
                    ? 'Employee Light App'
                    : 'THDR EZ Estimator'
                  : isCrewLightView
                    ? 'Employee Light Mode'
                    : 'Full Field App'}
              </span>
              <span className="hidden sm:inline opacity-50">·</span>
              <span className="hidden md:inline text-white/90 truncate">
                {activeTenant.companyName}
              </span>
              <span className="hidden sm:inline opacity-50">·</span>
              <span className="hidden sm:inline truncate" style={{ color: palette.headerMuted }}>
                {cloudSyncState === 'syncing' ? 'Syncing with Cloud...' : 'Live Cloud Sync'}
              </span>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              <PWAInstallButton variant="field" />
              <span className="inline-flex items-center gap-1" style={{ color: palette.success }}>
                <Cloud className="h-3 w-3" />
                <span className="hidden sm:inline">Synced</span>
              </span>

              {isPlatformOwner && !isFieldUser && (
                <button
                  type="button"
                  onClick={() =>
                    setFieldAppVariant(fieldAppVariant === 'employee_light' ? 'full' : 'employee_light')
                  }
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#0B2A4F] border border-[#16A8FF]/45 hover:bg-[#103B6E] text-[#8CCBFF] cursor-pointer"
                  title={
                    fieldAppVariant === 'employee_light'
                      ? 'Switch to Full Field App'
                      : 'Preview Employee Light Version'
                  }
                >
                  <Smartphone className="h-3 w-3" />
                  <span className="hidden sm:inline">
                    {fieldAppVariant === 'employee_light' ? 'Switch to Full' : 'Employee Light'}
                  </span>
                </button>
              )}

              {isPlatformOwner && (
                <button
                  type="button"
                  onClick={() => {
                    setOwnerSection('overview');
                    setMode('platform_owner');
                  }}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#FF8A24]/20 border border-[#FF8A24]/50 hover:bg-[#FF8A24]/30 text-[#FF8A24] cursor-pointer"
                  title="Return to Owner Opening Dashboard"
                >
                  <Shield className="h-3 w-3" />
                  <span className="hidden sm:inline">Owner Hub</span>
                </button>
              )}

              {!isCrewLightView && (
                <button
                  type="button"
                  onClick={() => {
                    setAdminSection('dashboard');
                    setMode('web_admin');
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#142746] border border-[#244675] hover:border-[#16A8FF] text-white cursor-pointer transition-colors"
                >
                  <LayoutDashboard className="h-3 w-3 text-[#16A8FF]" />
                  <span>{isStandaloneFieldLaunch ? 'Admin' : 'Full Web Portal'}</span>
                </button>
              )}

              {!isStandaloneFieldLaunch ? (
                <button
                  type="button"
                  onClick={() => setMode('public_site')}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg hover:bg-white/10 text-[#8CCBFF] hover:text-white cursor-pointer transition-colors"
                  title="View Public Website"
                >
                  <Globe className="h-3 w-3" />
                  <span className="hidden sm:inline">Website</span>
                </button>
              ) : (
                <>
                  {!isFieldUser && !isLockedStandaloneFieldHost && (
                    <button
                      type="button"
                      onClick={() => exitStandaloneFieldMode('web_admin')}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg hover:bg-white/10 text-[#8CCBFF] hover:text-white cursor-pointer"
                      title="Exit Standalone Field App Preview"
                    >
                      <ArrowLeft className="h-3 w-3" />
                      <span className="hidden sm:inline">Exit Preview</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => void signOut()}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg hover:bg-white/10 text-[#8CCBFF] hover:text-white cursor-pointer"
                    title={`Sign out (${user?.email ?? ''})`}
                  >
                    <LogOut className="h-3 w-3" />
                    <span className="hidden sm:inline">Sign Out</span>
                  </button>
                </>
              )}
            </div>
          </div>

          <ThdrHeaderBar />
        </div>

        <div className="flex flex-1 min-h-0 overflow-hidden">
          {/* Locked Desktop / Tablet Navigation Rail — Electric Blue active nav */}
          <aside
            aria-label="Primary Navigation"
            className="hidden md:flex w-24 lg:w-52 shrink-0 flex-col gap-1.5 border-r p-2.5 backdrop-blur-md h-full overflow-y-auto"
            style={{
              backgroundColor: navBg,
              borderColor: palette.outline,
            }}
          >
            {desktopNav.map((item) => {
              const Icon = item.icon;
              const active =
                route === item.route ||
                (item.route === 'estimator' && route === 'saved_estimates') ||
                (item.route === 'proposals' && route === 'proposal_builder');
              return (
                <button
                  key={item.route}
                  type="button"
                  onClick={() =>
                    item.route === 'estimator' ? openEstimateWorkspace() : setRoute(item.route)
                  }
                  className="flex flex-col lg:flex-row items-center gap-1.5 lg:gap-3 rounded-xl px-2.5 py-2.5 text-xs lg:text-sm font-bold transition-all cursor-pointer shrink-0"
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
                  <Icon className="h-5 w-5 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </aside>

          {/* Independent Main Scroll Content (Cards scroll here while chrome stays locked) */}
          <main
            ref={fieldMainRef}
            className="thdr-safe-main flex-1 min-w-0 h-full overflow-y-auto overscroll-contain"
          >
            {renderScreen()}
          </main>
        </div>

        {/* Locked Mobile Bottom Navigation Bar — Deep Blueprint with Electric Blue active tab */}
        <nav
          aria-label="Mobile Navigation"
          className="thdr-safe-bottom-nav md:hidden shrink-0 z-30 grid grid-cols-5 border-t backdrop-blur-md px-1.5 py-1.5"
          style={{
            backgroundColor: navBg,
            borderColor: palette.outline,
          }}
        >
          {mobileNav.map((item) => {
            const Icon = item.icon;
            const active =
              route === item.route ||
              (item.route === 'estimator' && route === 'saved_estimates') ||
              (item.route === 'proposals' && route === 'proposal_builder');
            return (
              <button
                key={item.route}
                type="button"
                onClick={() =>
                  item.route === 'estimator' ? openEstimateWorkspace() : setRoute(item.route)
                }
                className="thdr-mobile-nav-btn flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 min-h-[48px] text-[10px] font-bold cursor-pointer border transition-all"
                style={{
                  backgroundColor: active
                    ? ColorHexCodec.hexWithAlpha(palette.primary, 0.88)
                    : 'transparent',
                  borderColor: active ? palette.brandHighlight : 'transparent',
                  boxShadow: active
                    ? `0 0 12px ${ColorHexCodec.hexWithAlpha(palette.brandHighlight, 0.35)}`
                    : undefined,
                  color: active ? '#FFFFFF' : palette.headerMuted,
                }}
              >
                <Icon className="h-5 w-5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <PdfPreviewModal />
        <SnackbarToast />
      </BlueprintBackdrop>
      {showLoadingOverlay && (
        <FieldAppLoadingScreen
          companyName={activeTenant.companyName}
          statusLabel="Loading Field App..."
          canSkip
          fadingOut={splashFading}
          onGifReady={handleGifReady}
          onSkip={dismissSplash}
        />
      )}
    </>
  );
};

const StandalonePrivacyPolicyView: React.FC = () => {
  const { setMode, publicProfile } = useCloudPlatform();
  return (
    <BlueprintBackdrop lockedViewport>
      <header className="shrink-0 z-30 w-full px-4 py-3 border-b border-[#244675] bg-[#0B1F45]/95 backdrop-blur-md flex items-center justify-between gap-3">
        <div className="text-xs font-extrabold text-white truncate">
          {publicProfile.companyName} · Privacy Policy
        </div>
        <button
          type="button"
          onClick={() => setMode('public_site')}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#075BFF] hover:bg-[#16A8FF] text-white text-xs font-bold cursor-pointer transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Return to Website
        </button>
      </header>
      <main className="flex-1 min-h-0 overflow-y-auto overscroll-contain">
        <PrivacyPolicyScreen />
      </main>
      <SnackbarToast />
    </BlueprintBackdrop>
  );
};

const UnifiedPlatformRouter: React.FC = () => {
  const { mode } = useCloudPlatform();

  if (mode === 'platform_owner') {
    return <PlatformOwnerConsole />;
  }
  if (mode === 'privacy_policy') {
    return <StandalonePrivacyPolicyView />;
  }
  if (mode === 'client_proposal') {
    return <ClientProposalView />;
  }
  if (mode === 'web_admin') {
    return <WebAdminShell />;
  }
  if (mode === 'field_app') {
    return <ThdrFieldAppShell />;
  }
  return <PublicWebsiteView />;
};

export default function App() {
  return (
    <ErrorBoundary>
      <CloudPlatformProvider>
        <EstimatorProvider>
          <UnifiedPlatformRouter />
          <OfflineIndicator />
        </EstimatorProvider>
      </CloudPlatformProvider>
    </ErrorBoundary>
  );
}
