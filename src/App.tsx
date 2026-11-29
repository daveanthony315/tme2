import React from 'react';
import {
  ArrowLeft,
  BookOpen,
  Calculator,
  ClipboardCheck,
  Clock,
  Cloud,
  FileCheck2,
  Globe,
  Home,
  LayoutDashboard,
  Lock,
  LogIn,
  LogOut,
  Ruler,
  Shield,
} from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { CloudPlatformProvider, useCloudPlatform } from './context/CloudPlatformContext';
import { EstimatorProvider, useEstimator } from './context/EstimatorContext';
import {
  BlueprintBackdrop,
  PdfPreviewModal,
  SnackbarToast,
  ThdrHeaderBar,
} from './components/CommonComponents';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';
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
import { AppRoute, ColorHexCodec, DocumentType } from './types/models';

const ADMIN_DESKTOP_NAV: {
  route: AppRoute;
  label: string;
  icon: React.FC<{ className?: string }>;
}[] = [
  { route: 'home', label: 'Home', icon: Home },
  { route: 'estimator', label: 'Estimate', icon: Ruler },
  { route: 'proposals', label: 'Proposals', icon: FileCheck2 },
  { route: 'price_book', label: 'Price Book', icon: BookOpen },
  { route: 'materials', label: 'Materials', icon: Calculator },
  { route: 'crew_hub', label: 'Crew Hub', icon: ClipboardCheck },
  { route: 'field_time_log', label: 'Time Log', icon: Clock },
];

const ADMIN_MOBILE_NAV = [
  ADMIN_DESKTOP_NAV[0],
  ADMIN_DESKTOP_NAV[1],
  ADMIN_DESKTOP_NAV[2],
  ADMIN_DESKTOP_NAV[5],
  ADMIN_DESKTOP_NAV[6],
];

const FIELD_USER_NAV: {
  route: AppRoute;
  label: string;
  icon: React.FC<{ className?: string }>;
}[] = [
  { route: 'home', label: 'Home', icon: Home },
  { route: 'estimator', label: 'Estimate', icon: Ruler },
  { route: 'crew_hub', label: 'Crew Hub', icon: ClipboardCheck },
  { route: 'materials', label: 'Materials', icon: Calculator },
  { route: 'field_time_log', label: 'Time Log', icon: Clock },
];

const ThdrFieldAppShell: React.FC = () => {
  const { route, setRoute, palette, cloudSyncState } = useEstimator();
  const {
    setMode,
    setAdminSection,
    user,
    authReady,
    authError,
    signIn,
    signOut,
    authBusy,
    isVerifiedContractor,
    isPlatformOwner,
    isFieldUser,
    activeTenant,
  } = useCloudPlatform();

  // Enforce verified contractor authentication before exposing internal Field App tools or rates
  if (!authReady) {
    return (
      <BlueprintBackdrop>
        <div className="flex-1 flex items-center justify-center p-6">
          <div className="rounded-2xl bg-[#10243E]/72 backdrop-blur-md border border-sky-200/25 px-6 py-5 text-sm font-bold text-sky-100">
            Verifying Field App access...
          </div>
        </div>
      </BlueprintBackdrop>
    );
  }

  if (!user) {
    return (
      <BlueprintBackdrop>
        <div className="flex-1 flex items-center justify-center p-5">
          <div className="w-full max-w-md rounded-3xl bg-[#10243E]/78 backdrop-blur-md border border-sky-200/30 p-7 space-y-5 shadow-2xl text-white">
            <div className="flex items-center gap-3">
              <div className="h-11 w-11 rounded-2xl bg-orange-500/20 border border-orange-400/40 flex items-center justify-center text-orange-300">
                <Lock className="h-5 w-5" />
              </div>
              <div>
                <div className="text-[11px] font-bold uppercase tracking-widest text-orange-300">
                  Contractor Field App
                </div>
                <h1 className="text-lg font-extrabold text-white">{activeTenant.companyName}</h1>
              </div>
            </div>
            <p className="text-xs text-sky-100/80 leading-relaxed">
              Sign in with your invited Google account to access job-site estimating, room
              measurements, material calculators, and field shift time logging.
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
                {authBusy ? 'Signing In...' : 'Crew & Contractor Sign-In'}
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
      </BlueprintBackdrop>
    );
  }

  if (!isVerifiedContractor) {
    return (
      <BlueprintBackdrop>
        <div className="flex-1 flex items-center justify-center p-5">
          <div className="w-full max-w-md rounded-3xl bg-[#10243E]/78 backdrop-blur-md border border-sky-200/30 p-7 space-y-4 shadow-2xl text-white">
            <div className="flex items-center gap-3">
              <div className="h-11 w-11 rounded-2xl bg-amber-500/20 border border-amber-300/40 flex items-center justify-center text-amber-300">
                <Lock className="h-5 w-5" />
              </div>
              <div>
                <div className="text-[11px] font-bold uppercase tracking-widest text-amber-300">
                  Invitation Required
                </div>
                <h1 className="text-lg font-extrabold text-white">Workspace Access Pending</h1>
              </div>
            </div>
            <p className="text-xs text-sky-100/80 leading-relaxed">
              Signed in as <span className="font-mono font-bold text-white">{user.email}</span>.
              Ask your Contractor Admin on{' '}
              <span className="font-bold text-white">{activeTenant.companyName}</span> to invite
              this email under Settings → Team Access, then refresh or sign in again.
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
      </BlueprintBackdrop>
    );
  }

  const desktopNav = isFieldUser ? FIELD_USER_NAV : ADMIN_DESKTOP_NAV;
  const mobileNav = isFieldUser ? FIELD_USER_NAV : ADMIN_MOBILE_NAV;

  const renderScreen = () => {
    switch (route) {
      case 'home':
        return <HomeScreen />;
      case 'estimator':
        return <EstimatorScreen />;
      case 'saved_estimates':
        return <SavedDocumentsScreen docType={DocumentType.ESTIMATE} />;
      case 'proposals':
        return isFieldUser ? (
          <HomeScreen />
        ) : (
          <SavedDocumentsScreen docType={DocumentType.PROPOSAL} />
        );
      case 'price_book':
        return isFieldUser ? <HomeScreen /> : <PriceBookScreen />;
      case 'materials':
        return <MaterialsScreen />;
      case 'field_time_log':
        return <FieldTimeLogScreen />;
      case 'crew_hub':
        return <CrewHubScreen />;
      case 'customers':
        return <CustomersScreen />;
      case 'settings':
        return isFieldUser ? <HomeScreen /> : <SettingsScreen />;
      case 'privacy_policy':
        return <PrivacyPolicyScreen />;
      default:
        return <HomeScreen />;
    }
  };

  const navBg = ColorHexCodec.hexWithAlpha(palette.surfaceVariant, palette.navBarAlpha);

  return (
    <BlueprintBackdrop>
      {/* Compact Field-to-Web Bridge Bar */}
      <div
        className="w-full px-3 sm:px-4 py-1.5 border-b flex items-center justify-between gap-2 text-[11px] font-bold"
        style={{
          backgroundColor: ColorHexCodec.darkenHex(palette.surface, 0.25),
          borderColor: palette.outlineSubtle,
          color: palette.textMuted,
        }}
      >
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-orange-400 uppercase tracking-wider shrink-0">
            {isFieldUser ? 'Field Crew Mode' : 'Field App Mode'}
          </span>
          <span className="hidden sm:inline opacity-60">·</span>
          <span className="hidden md:inline text-white/90 truncate">
            {activeTenant.companyName}
          </span>
          <span className="hidden sm:inline opacity-60">·</span>
          <span className="hidden sm:inline truncate">
            {user
              ? cloudSyncState === 'syncing'
                ? 'Syncing with Cloud...'
                : 'Live Cloud Sync Active'
              : 'Local Mode (Sign in to sync)'}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <PWAInstallButton variant="field" />
          {!user ? (
            <button
              type="button"
              disabled={authBusy}
              onClick={() => void signIn()}
              className="inline-flex items-center gap-1 px-2 py-1 rounded bg-orange-500/20 border border-orange-500/40 text-orange-300 hover:bg-orange-500/30 cursor-pointer"
            >
              <LogIn className="h-3 w-3" />
              <span>{authBusy ? '...' : 'Cloud Sign-In'}</span>
            </button>
          ) : (
            <span className="inline-flex items-center gap-1 text-emerald-400">
              <Cloud className="h-3 w-3" />
              <span className="hidden sm:inline">Synced</span>
            </span>
          )}

          {isPlatformOwner && (
            <button
              type="button"
              onClick={() => setMode('platform_owner')}
              className="inline-flex items-center gap-1 px-2 py-1 rounded bg-orange-500/25 border border-orange-400/45 hover:bg-orange-500/35 text-orange-200 cursor-pointer"
              title="Open Platform Owner Console"
            >
              <Shield className="h-3 w-3" />
              <span className="hidden sm:inline">Owner</span>
            </button>
          )}

          {!isFieldUser && (
            <button
              type="button"
              onClick={() => {
                setAdminSection('dashboard');
                setMode('web_admin');
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-white/10 hover:bg-white/20 text-white cursor-pointer"
            >
              <LayoutDashboard className="h-3 w-3 text-orange-400" />
              <span>Full Web Portal</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setMode('public_site')}
            className="inline-flex items-center gap-1 px-2 py-1 rounded hover:bg-white/10 text-slate-300 hover:text-white cursor-pointer"
            title="View Public Website"
          >
            <Globe className="h-3 w-3" />
            <span className="hidden sm:inline">Website</span>
          </button>
        </div>
      </div>

      <ThdrHeaderBar />

      <div className="flex flex-1 min-h-0">
        {/* Desktop / Tablet Navigation Rail */}
        <aside
          aria-label="Primary Navigation"
          className="hidden md:flex w-24 lg:w-52 shrink-0 flex-col gap-1.5 border-r p-2.5 backdrop-blur-md sticky top-[62px] h-[calc(100vh-62px)]"
          style={{
            backgroundColor: navBg,
            borderColor: palette.outlineSubtle,
          }}
        >
          {desktopNav.map((item) => {
            const Icon = item.icon;
            const active =
              route === item.route ||
              (item.route === 'estimator' && route === 'saved_estimates');
            return (
              <button
                key={item.route}
                type="button"
                onClick={() => setRoute(item.route)}
                className="flex flex-col lg:flex-row items-center gap-1.5 lg:gap-3 rounded-xl px-2.5 py-2.5 text-xs lg:text-sm font-bold transition-all cursor-pointer backdrop-blur-[2px]"
                style={{
                  backgroundColor: active
                    ? ColorHexCodec.hexWithAlpha(palette.accent, 0.36)
                    : ColorHexCodec.hexWithAlpha(palette.accent, 0.08),
                  border: `1px solid ${active ? palette.accent : palette.outlineSubtle}`,
                  color: active ? '#FFFFFF' : palette.textMuted,
                }}
              >
                <Icon className="h-5 w-5 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </aside>

        {/* Main Scroll Content */}
        <main className="flex-1 min-w-0">{renderScreen()}</main>
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile Navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-30 grid grid-cols-5 border-t backdrop-blur-md px-1 py-1.5"
        style={{
          backgroundColor: navBg,
          borderColor: palette.outlineSubtle,
        }}
      >
        {mobileNav.map((item) => {
          const Icon = item.icon;
          const active =
            route === item.route ||
            (item.route === 'estimator' && route === 'saved_estimates');
          return (
            <button
              key={item.route}
              type="button"
              onClick={() => setRoute(item.route)}
              className="flex flex-col items-center justify-center gap-0.5 rounded-xl py-1 text-[10px] font-bold cursor-pointer border"
              style={{
                backgroundColor: active
                  ? ColorHexCodec.hexWithAlpha(palette.accent, 0.36)
                  : 'transparent',
                borderColor: active ? palette.accent : 'transparent',
                color: active ? '#FFFFFF' : palette.textMuted,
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
  );
};

const StandalonePrivacyPolicyView: React.FC = () => {
  const { setMode, publicProfile } = useCloudPlatform();
  return (
    <BlueprintBackdrop>
      <div className="w-full px-4 py-3 border-b border-sky-200/20 bg-[#0E1F38]/75 backdrop-blur-md flex items-center justify-between gap-3">
        <div className="text-xs font-extrabold text-white truncate">
          {publicProfile.companyName} · Privacy Policy
        </div>
        <button
          type="button"
          onClick={() => setMode('public_site')}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-bold cursor-pointer"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Return to Website
        </button>
      </div>
      <PrivacyPolicyScreen />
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
