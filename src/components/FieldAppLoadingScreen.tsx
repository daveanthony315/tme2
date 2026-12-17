import React, { useEffect, useState } from 'react';
import { useLockBodyScroll } from '../hooks/useLockBodyScroll';
import { DEFAULT_BRAND_AUTH_LOADING_BG } from '../domain/brandDefaults';

export const FIELD_APP_LOADING_GIF_URL = DEFAULT_BRAND_AUTH_LOADING_BG;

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
      className={`fixed inset-0 z-[120] flex flex-col items-center justify-center bg-[#0B1F3B] text-white select-none overscroll-none transition-opacity duration-350 ${
        fadingOut ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      {/* Precision architectural blueprint backdrop & drafting grid */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 thdr-blueprint-grid"
        style={{
          background:
            'radial-gradient(circle at 50% 45%, rgba(0, 120, 255, 0.22) 0%, rgba(11, 31, 59, 0.65) 55%, rgba(8, 23, 46, 0.96) 100%)',
        }}
      />

      {/* Approved THDR architectural blueprint loading backdrop (zero DR monogram) */}
      <div className="relative flex h-full w-full items-center justify-center overflow-hidden">
        <img
          src={FIELD_APP_LOADING_GIF_URL}
          alt={`${companyName} architectural blueprint`}
          referrerPolicy="no-referrer"
          onLoad={() => setImgLoaded(true)}
          onError={() => setImgLoaded(true)}
          className={`h-full w-full max-h-[100dvh] object-cover object-center opacity-75 transition-opacity duration-300 ${
            imgLoaded ? 'opacity-75' : 'opacity-0'
          }`}
        />

        {/* Scrim + geometric steel loading status console */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#08172E] via-[#0B1F3B]/85 to-transparent px-6 pt-20 pb-10 sm:pb-12">
          <div className="mx-auto flex w-full max-w-md flex-col items-center gap-3.5 text-center rounded-[10px] border border-[#0078FF]/45 bg-[#0B1F3B]/88 px-6 py-5 backdrop-blur-md shadow-[0_0_28px_rgba(0,120,255,0.24)]">
            <div className="font-display-thdr text-xs sm:text-sm font-bold uppercase tracking-[0.2em] text-white">
              {companyName}
            </div>

            <div className="h-1.5 w-full max-w-[240px] overflow-hidden rounded-[4px] bg-[#E6E6E6]/20 border border-[#E6E6E6]/25">
              <div
                className="h-full bg-gradient-to-r from-[#0052B8] via-[#0078FF] to-[#4DA3FF] shadow-[0_0_12px_rgba(0,120,255,0.8)]"
                style={{
                  width: imgLoaded ? '100%' : '28%',
                  transition: imgLoaded ? 'width 2.6s linear' : 'width 0.4s ease-out',
                }}
              />
            </div>

            <div className="flex items-center gap-3">
              <span className="font-ui-thdr text-xs font-semibold tracking-wide text-[#E6E6E6]">
                {statusLabel}
              </span>
              {canSkip && onSkip && (
                <button
                  type="button"
                  onClick={onSkip}
                  className="pointer-events-auto font-ui-thdr rounded-[8px] border border-[#E6E6E6]/35 bg-[#10284B]/90 px-3 py-1 text-[11px] font-semibold text-white transition-colors hover:border-[#0078FF] hover:bg-[#0078FF]/25 cursor-pointer"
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
