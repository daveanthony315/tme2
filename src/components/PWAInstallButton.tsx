import React, { useState } from 'react';
import { Download, Share, Smartphone, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

type PWAInstallVariant = 'glass' | 'admin' | 'field';

interface PWAInstallButtonProps {
  variant?: PWAInstallVariant;
  className?: string;
  label?: string;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  variant = 'glass',
  className = '',
  label,
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  // Automatically hide once running as an installed standalone PWA
  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuide(true);
  };

  const variantClasses: Record<PWAInstallVariant, string> = {
    glass:
      'font-ui-thdr inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[8px] border border-[#E6E6E6]/35 bg-[#10284B]/85 hover:border-[#0078FF] hover:bg-[#0078FF]/20 text-white font-semibold text-xs uppercase tracking-[0.08em] transition-colors whitespace-nowrap shrink-0 cursor-pointer',
    admin:
      'font-ui-thdr inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[8px] border border-[#0078FF]/45 bg-[#0078FF]/18 hover:bg-[#0078FF]/30 text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer',
    field:
      'font-ui-thdr inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[8px] bg-[#0078FF]/20 border border-[#0078FF]/50 text-white hover:bg-[#0078FF]/32 text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer',
  };

  const defaultLabel =
    variant === 'field'
      ? isIOS
        ? 'Add Field App'
        : 'Install Field App'
      : isIOS
        ? 'Install on iOS'
        : 'Install App';
  const buttonLabel = label || defaultLabel;

  return (
    <>
      <button
        type="button"
        onClick={() => void handleClick()}
        className={`${variantClasses[variant]} ${className}`.trim()}
        title="Install the standalone Field App on your phone or tablet"
      >
        <Download className="h-3.5 w-3.5 shrink-0" />
        <span>{buttonLabel}</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-install-guide-title"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="w-full max-w-md rounded-[10px] bg-[#0B1F3B]/96 backdrop-blur-md text-white p-6 shadow-2xl border border-[#0078FF]/55"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <img
                  src="/pwa-192x192.png"
                  alt="The Mindless Estimator Field App"
                  className="h-12 w-12 rounded-xl border border-sky-200/30 shadow-xs shrink-0"
                />
                <div>
                  <h3
                    id="pwa-install-guide-title"
                    className="text-base font-extrabold text-white"
                  >
                    Install Standalone Field App
                  </h3>
                  <p className="text-xs text-sky-200/80">
                    Launches straight into your Field App full-screen &amp; offline
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Close install instructions"
                className="p-1.5 rounded-lg text-sky-200/80 hover:text-white hover:bg-white/10 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {isIOS ? (
              <div className="mt-4 space-y-3 text-sm text-sky-100">
                <p className="font-semibold text-white">On iPhone or iPad (Safari):</p>
                <ol className="space-y-2 list-decimal list-inside text-xs sm:text-sm leading-relaxed">
                  <li>
                    Tap the <strong className="inline-flex items-center gap-1"><Share className="h-3.5 w-3.5 inline text-[#94C1D9]" /> Share</strong> button in Safari&apos;s toolbar.
                  </li>
                  <li>
                    Scroll down and tap <strong>Add to Home Screen</strong>.
                  </li>
                  <li>
                    Tap <strong>Add</strong> — opening the home-screen icon launches directly into
                    the standalone Field App without browser bars.
                  </li>
                </ol>
              </div>
            ) : (
              <div className="mt-4 space-y-3 text-sm text-sky-100">
                <div className="flex items-center gap-2 text-xs font-semibold text-sky-100 bg-[#0B1E36]/55 border border-sky-300/30 rounded-xl px-3 py-2">
                  <Smartphone className="h-4 w-4 shrink-0 text-[#94C1D9]" />
                  <span>
                    Open the standalone Field App link directly in Chrome or Edge (not inside an
                    embedded preview) to trigger one-tap installation.
                  </span>
                </div>
                <ol className="space-y-2 list-decimal list-inside text-xs sm:text-sm leading-relaxed">
                  <li>
                    <strong>Android (Chrome):</strong> Tap the <strong>⋮ Menu</strong> button and
                    choose <strong>Install app</strong> or <strong>Add to Home screen</strong>.
                    Tapping the icon opens directly into the Field App.
                  </li>
                  <li>
                    <strong>Desktop (Chrome / Edge):</strong> Click the <strong>Install</strong>{' '}
                    icon in the address bar to run the Field App in its own app window.
                  </li>
                </ol>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-5 w-full rounded-[8px] thdr-btn-electric py-2.5 text-sm font-semibold text-white transition cursor-pointer"
            >
              Got It
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) {
    return null;
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-16 md:bottom-4 left-4 z-50 flex items-center gap-2 rounded-[8px] bg-[#0B1F3B]/95 px-3.5 py-2 text-xs font-ui-thdr font-semibold text-white shadow-lg border border-[#0078FF]"
    >
      <WifiOff className="h-3.5 w-3.5 shrink-0 text-[#4DA3FF]" />
      <span>Offline Mode — Saved data &amp; calculators remain available.</span>
    </div>
  );
};
