import React, { useEffect, useState } from 'react';
import { useLockBodyScroll } from '../hooks/useLockBodyScroll';

export const FIELD_APP_LOADING_GIF_URL = '/assets/aistudio/1796625369730_76e94956.gif';

interface FieldAppLoadingScreenProps {
  companyName?: string;
  statusLabel?: string;
  canSkip?: boolean;
  fadingOut?: boolean;
  onGifReady?: () => void;
  onSkip?: () => void;
}

export const FieldAppLoadingScreen: React.FC<FieldAppLoadingScreenProps> = ({
  companyName = 'The House DR Home Improvement',
  statusLabel = 'Loading Field App...',
  canSkip = false,
  fadingOut = false,
  onGifReady,
  onSkip,
}) => {
  const [imgLoaded, setImgLoaded] = useState(false);

  useLockBodyScroll(true);

  useEffect(() => {
    if (imgLoaded) {
      onGifReady?.();
    }
  }, [imgLoaded, onGifReady]);

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={statusLabel}
      className={`fixed inset-0 z-[120] flex flex-col items-center justify-center bg-[#060c14] text-white select-none overscroll-none transition-opacity duration-350 ${
        fadingOut ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      {/* Subtle radial backdrop glow to blend portrait GIF edges cleanly on wide screens */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 45%, rgba(255, 138, 36, 0.14) 0%, rgba(11, 31, 69, 0.35) 45%, rgba(6, 12, 20, 0.98) 85%)',
        }}
      />

      {/* Full-frame animated Field App loading GIF (unclipped on mobile & desktop) */}
      <div className="relative flex h-full w-full items-center justify-center overflow-hidden">
        <img
          src={FIELD_APP_LOADING_GIF_URL}
          alt={`${companyName} Field App loading animation`}
          onLoad={() => setImgLoaded(true)}
          onError={() => setImgLoaded(true)}
          className={`h-full w-full max-h-[100dvh] object-contain object-center transition-opacity duration-300 ${
            imgLoaded ? 'opacity-100' : 'opacity-0'
          }`}
        />

        {/* Bottom scrim with sleek loading progress bar & optional skip */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#060c14]/95 via-[#060c14]/65 to-transparent px-6 pt-16 pb-8 sm:pb-10">
          <div className="mx-auto flex w-full max-w-sm flex-col items-center gap-3 text-center">
            <div className="text-xs font-extrabold uppercase tracking-[0.22em] text-[#FF8A24]">
              {companyName}
            </div>

            <div className="h-1.5 w-48 overflow-hidden rounded-full bg-white/15">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#16A8FF] via-[#FF8A24] to-[#FFB36B]"
                style={{
                  width: imgLoaded ? '100%' : '25%',
                  transition: imgLoaded ? 'width 2.9s linear' : 'width 0.4s ease-out',
                }}
              />
            </div>

            <div className="flex items-center gap-3">
              <span className="text-xs font-semibold text-[#EAF2FF]/90">{statusLabel}</span>
              {canSkip && onSkip && (
                <button
                  type="button"
                  onClick={onSkip}
                  className="pointer-events-auto rounded-lg border border-white/20 bg-white/10 px-2.5 py-1 text-[11px] font-bold text-white/90 backdrop-blur-xs transition-colors hover:bg-white/20 cursor-pointer"
                >
                  Skip
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
