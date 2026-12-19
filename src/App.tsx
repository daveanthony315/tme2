import React, { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { CloudPlatformProvider, useCloudPlatform } from './context/CloudPlatformContext';
import { EstimatorProvider, useEstimator } from './context/EstimatorContext';
import { BlueprintBackdrop, SnackbarToast } from './components/CommonComponents';
import { FieldAppLoadingScreen } from './components/FieldAppLoadingScreen';
import { OfflineIndicator } from './components/PWAInstallButton';
import { useBackHandler, useGlobalPhoneBackGuard } from './hooks/useBackNavigation';

const FieldAppWorkspace = lazy(() =>
  import('./components/FieldAppWorkspace').then((m) => ({ default: m.FieldAppWorkspace }))
);
const PrivacyPolicyScreen = lazy(() =>
  import('./screens/PrivacyPolicyScreen').then((m) => ({ default: m.PrivacyPolicyScreen }))
);
const PublicWebsiteView = lazy(() =>
  import('./web/PublicWebsiteView').then((m) => ({ default: m.PublicWebsiteView }))
);
const ClientProposalView = lazy(() =>
  import('./web/ClientProposalView').then((m) => ({ default: m.ClientProposalView }))
);
const WebAdminShell = lazy(() =>
  import('./web/admin/WebAdminShell').then((m) => ({ default: m.WebAdminShell }))
);
const PlatformOwnerConsole = lazy(() =>
  import('./web/admin/PlatformOwnerConsole').then((m) => ({ default: m.PlatformOwnerConsole }))
);
const SubscriberMarketingView = lazy(() =>
  import('./web/SubscriberMarketingView').then((m) => ({ default: m.SubscriberMarketingView }))
);

const OPENING_SESSION_KEY = 'thdr_opening_seen';

const RouteLoadingFallback: React.FC = () => (
  <FieldAppLoadingScreen variant="loading" statusLabel="Loading workspace..." />
);

const StandalonePrivacyPolicyView: React.FC = () => {
  const { goBackMode, setMode, isPlatformOwner, publicProfile } = useCloudPlatform();
  const handleBack = () => {
    if (!goBackMode()) {
      setMode(isPlatformOwner ? 'platform_owner' : 'public_site');
    }
  };
  return (
    <BlueprintBackdrop lockedViewport>
      <header className="shrink-0 z-30 w-full px-4 py-3 border-b border-[#2A4E7D] bg-[#0B1F3B]/95 backdrop-blur-md flex items-center justify-between gap-3">
        <div className="text-xs font-extrabold text-white truncate">
          {publicProfile.companyName} · Privacy Policy
        </div>
        <button
          type="button"
          onClick={handleBack}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[8px] thdr-btn-electric text-white text-xs font-bold cursor-pointer transition-colors shrink-0"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back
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
  const { mode, authReady, publicProfile, goBackMode, canGoBackMode } = useCloudPlatform();
  const { pdfPreviewHtml, closePdfPreview, showSnackbar } = useEstimator();

  // Global Android / Mobile Hardware Back Guard — prevents Back from exiting the app or logging out
  useGlobalPhoneBackGuard(() => {
    showSnackbar('You are on the Home screen · Use Sign Out to log out');
  });

  // Close open PDF preview modal on Back before changing screens
  useBackHandler(Boolean(pdfPreviewHtml), () => closePdfPreview(), 100);

  // Step back across top-level workspace modes when no inner screen/section handled Back
  useBackHandler(canGoBackMode, () => goBackMode(), 20);

  const [showOpeningPage, setShowOpeningPage] = useState<boolean>(() => {
    try {
      return window.sessionStorage.getItem(OPENING_SESSION_KEY) !== '1';
    } catch {
      return true;
    }
  });
  const [openingFading, setOpeningFading] = useState(false);
  const [openingGifReady, setOpeningGifReady] = useState(false);

  const dismissOpeningPage = useCallback(() => {
    try {
      window.sessionStorage.setItem(OPENING_SESSION_KEY, '1');
    } catch {
      // Ignore storage failures in restricted contexts
    }
    setOpeningFading(true);
    window.setTimeout(() => {
      setShowOpeningPage(false);
    }, 400);
  }, []);

  const handleOpeningGifReady = useCallback(() => {
    setOpeningGifReady(true);
  }, []);

  useEffect(() => {
    if (!showOpeningPage || !authReady) return;
    const durationMs = openingGifReady ? 3500 : 4800;
    const fadeTimer = window.setTimeout(() => {
      try {
        window.sessionStorage.setItem(OPENING_SESSION_KEY, '1');
      } catch {
        // Ignore
      }
      setOpeningFading(true);
    }, durationMs);
    const hideTimer = window.setTimeout(() => {
      setShowOpeningPage(false);
    }, durationMs + 400);

    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(hideTimer);
    };
  }, [showOpeningPage, authReady, openingGifReady]);

  let screen: React.ReactNode;
  if (mode === 'platform_owner') {
    screen = <PlatformOwnerConsole />;
  } else if (mode === 'subscribe') {
    screen = <SubscriberMarketingView />;
  } else if (mode === 'privacy_policy') {
    screen = <StandalonePrivacyPolicyView />;
  } else if (mode === 'client_proposal') {
    screen = <ClientProposalView />;
  } else if (mode === 'web_admin') {
    screen = <WebAdminShell />;
  } else if (mode === 'field_app') {
    screen = <FieldAppWorkspace />;
  } else {
    screen = <PublicWebsiteView />;
  }

  return (
    <>
      <Suspense fallback={<RouteLoadingFallback />}>{screen}</Suspense>
      {showOpeningPage && (
        <FieldAppLoadingScreen
          variant="opening"
          companyName={publicProfile.companyName || 'The House DR Home Improvement'}
          tagline={publicProfile.tagline || 'The Right Prescription for Your Home.'}
          statusLabel={authReady ? 'Welcome — Opening Workspace...' : 'Initializing workspace...'}
          canSkip
          fadingOut={openingFading}
          onGifReady={handleOpeningGifReady}
          onSkip={dismissOpeningPage}
        />
      )}
    </>
  );
};

export function App() {
  return (
    <ErrorBoundary>
      <CloudPlatformProvider>
        <EstimatorProvider>
          <OfflineIndicator />
          <UnifiedPlatformRouter />
        </EstimatorProvider>
      </CloudPlatformProvider>
    </ErrorBoundary>
  );
}

export default App;
