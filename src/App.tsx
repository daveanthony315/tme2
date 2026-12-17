import React, { Suspense, lazy } from 'react';
import { ArrowLeft } from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { CloudPlatformProvider, useCloudPlatform } from './context/CloudPlatformContext';
import { EstimatorProvider } from './context/EstimatorContext';
import { BlueprintBackdrop, SnackbarToast } from './components/CommonComponents';
import { OfflineIndicator } from './components/PWAInstallButton';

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

const RouteLoadingFallback: React.FC = () => (
  <div className="min-h-[100dvh] w-full bg-[#071329] text-white flex items-center justify-center p-6">
    <div className="rounded-2xl bg-[#142746]/80 border border-[#244675] px-5 py-4 text-xs font-bold tracking-wide text-[#EAF2FF]">
      Loading workspace...
    </div>
  </div>
);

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
          onClick={() => setMode('platform_owner')}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#075BFF] hover:bg-[#16A8FF] text-white text-xs font-bold cursor-pointer transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Return to Owner Dashboard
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

  let screen: React.ReactNode;
  if (mode === 'platform_owner') {
    screen = <PlatformOwnerConsole />;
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

  return <Suspense fallback={<RouteLoadingFallback />}>{screen}</Suspense>;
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
