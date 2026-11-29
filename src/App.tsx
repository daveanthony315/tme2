import React from 'react';
import {
  BookOpen,
  Calculator,
  Cloud,
  FileCheck2,
  Globe,
  Home,
  LayoutDashboard,
  LogIn,
  Ruler,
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
import { SettingsScreen } from './screens/SettingsScreen';
import { PrivacyPolicyScreen } from './screens/PrivacyPolicyScreen';
import { PublicWebsiteView } from './web/PublicWebsiteView';
import { ClientProposalView } from './web/ClientProposalView';
import { WebAdminShell } from './web/admin/WebAdminShell';
import { AppRoute, ColorHexCodec, DocumentType } from './types/models';

const TOP_NAV_ITEMS: { route: AppRoute; label: string; icon: React.FC<{ className?: string }> }[] = [
  { route: 'home', label: 'Home', icon: Home },
  { route: 'estimator', label: 'Estimate', icon: Ruler },
  { route: 'proposals', label: 'Proposals', icon: FileCheck2 },
  { route: 'price_book', label: 'Price Book', icon: BookOpen },
  { route: 'materials', label: 'Materials', icon: Calculator },
];

const ThdrFieldAppShell: React.FC = () => {
  const { route, setRoute, palette, cloudSyncState } = useEstimator();
  const { setMode, setAdminSection, user, signIn, authBusy } = useCloudPlatform();

  const renderScreen = () => {
    switch (route) {
      case 'home':
        return <HomeScreen />;
      case 'estimator':
        return <EstimatorScreen />;
      case 'saved_estimates':
        return <SavedDocumentsScreen docType={DocumentType.ESTIMATE} />;
      case 'proposals':
        return <SavedDocumentsScreen docType={DocumentType.PROPOSAL} />;
      case 'price_book':
        return <PriceBookScreen />;
      case 'materials':
        return <MaterialsScreen />;
      case 'customers':
        return <CustomersScreen />;
      case 'settings':
        return <SettingsScreen />;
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
            Field App Mode
          </span>
          <span className="hidden sm:inline opacity-60">·</span>
          <span className="hidden sm:inline truncate">
            {user
              ? cloudSyncState === 'syncing'
                ? 'Syncing with Cloud...'
                : 'Live Cloud Sync Active'
              : 'Local Mode (Sign in to sync to Web Portal)'}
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
          {TOP_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active =
              route === item.route ||
              (item.route === 'estimator' && route === 'saved_estimates');
            return (
              <button
                key={item.route}
                type="button"
                onClick={() => setRoute(item.route)}
                className="flex flex-col lg:flex-row items-center gap-1.5 lg:gap-3 rounded-xl px-2.5 py-2.5 text-xs lg:text-sm font-bold transition-all cursor-pointer"
                style={{
                  backgroundColor: active
                    ? ColorHexCodec.hexWithAlpha(palette.primary, 0.18)
                    : 'transparent',
                  border: `1px solid ${active ? palette.outline : 'transparent'}`,
                  color: active ? palette.brandHighlight : palette.textMuted,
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
        {TOP_NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active =
            route === item.route ||
            (item.route === 'estimator' && route === 'saved_estimates');
          return (
            <button
              key={item.route}
              type="button"
              onClick={() => setRoute(item.route)}
              className="flex flex-col items-center justify-center gap-0.5 rounded-xl py-1 text-[10px] font-bold cursor-pointer"
              style={{
                backgroundColor: active
                  ? ColorHexCodec.hexWithAlpha(palette.primary, 0.16)
                  : 'transparent',
                color: active ? palette.brandHighlight : palette.textMuted,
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

const UnifiedPlatformRouter: React.FC = () => {
  const { mode } = useCloudPlatform();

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
