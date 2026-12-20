import React, { Suspense, useCallback, useEffect, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { CloudPlatformProvider, useCloudPlatform } from './context/CloudPlatformContext';
import { EstimatorProvider, useEstimator } from './context/EstimatorContext';
import { BlueprintBackdrop, SnackbarToast } from './components/CommonComponents';
import { FieldAppLoadingScreen } from './components/FieldAppLoadingScreen';
import { OfflineIndicator } from './components/PWAInstallButton';
import { useBackHandler, useGlobalPhoneBackGuard } from './hooks/useBackNavigation';
import { lazyWithRetry } from './utils/lazyWithRetry';

const FieldAppWorkspace = lazyWithRetry(
  () => import('./components/FieldAppWorkspace').then((m) => ({ default: m.FieldAppWorkspace })),
  'FieldAppWorkspace'
);
const PrivacyPolicyScreen = lazyWithRetry(
  () => import('./screens/PrivacyPolicyScreen').then((m) => ({ default: m.PrivacyPolicyScreen })),
  'PrivacyPolicyScreen'
);
const PublicWebsiteView = lazyWithRetry(
  () => import('./web/PublicWebsiteView').then((m) => ({ default: m.PublicWebsiteView })),
  'PublicWebsiteView'
);
const ClientProposalView = lazyWithRetry(
  () => import('./web/ClientProposalView').then((m) => ({ default: m.ClientProposalView })),
  'ClientProposalView'
);
const WebAdminShell = lazyWithRetry(
  () => import('./web/admin/WebAdminShell').then((m) => ({ default: m.WebAdminShell })),
  'WebAdminShell'
);
const PlatformOwnerConsole = lazyWithRetry(
  () => import('./web/admin/PlatformOwnerConsole').then((m) => ({ default: m.PlatformOwnerConsole })),
  'PlatformOwnerConsole'
);
const SubscriberMarketingView = lazyWithRetry(
  () => import('./web/SubscriberMarketingView').then((m) => ({ default: m.SubscriberMarketingView })),
  'SubscriberMarketingView'
);

const OPENING_SESSION_KEY = 'thdr_opening_seen';

const RouteLoadingFallback: React.FC = () => (
  <div className="min-h-[100dvh] w-full bg-[#0B1F3B] flex items-center justify-center">
    <div className="h-8 w-8 rounded-full border-2 border-[#0078FF]/30 border-t-[#0078FF] animate-spin" />
  </div>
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
  const {
    mode,
    authReady,
    publicProfile,
    goBackMode,
    canGoBackMode,
    isLockedPublicStorefrontHost,
    isFieldPwaEnabled,
  } = useCloudPlatform();
  const { pdfPreviewHtml, closePdfPreview, showSnackbar } = useEstimator();

  const isCustomerPublicView =
    isLockedPublicStorefrontHost ||
    mode === 'public_site' ||
    mode === 'client_proposal' ||
    mode === 'privacy_policy';

  // Global Android / Mobile Hardware Back Guard — prevents Back from exiting the app or logging out
  useGlobalPhoneBackGuard(() => {
    showSnackbar(
      isCustomerPublicView
        ? 'You are on the home page'
        : 'You are on the Home screen · Use Sign Out to log out'
    );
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
    if (isCustomerPublicView || !showOpeningPage || !authReady) return;
    const durationMs = openingGifReady ? 4100 : 4700;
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
  }, [isCustomerPublicView, showOpeningPage, authReady, openingGifReady]);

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
      {(isFieldPwaEnabled || !isLockedPublicStorefrontHost) && <OfflineIndicator />}
      <Suspense fallback={<RouteLoadingFallback />}>{screen}</Suspense>
      {!isCustomerPublicView && showOpeningPage && (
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
          <UnifiedPlatformRouter />
        </EstimatorProvider>
      </CloudPlatformProvider>
    </ErrorBoundary>
  );
}

export default App;
