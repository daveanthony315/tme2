import React, { useEffect, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { useLockBodyScroll } from '../hooks/useLockBodyScroll';
import {
  DEFAULT_BRAND_AUTH_LOADING_BG,
  OPENING_LOADING_GIF_URL,
} from '../domain/brandDefaults';

export const FIELD_APP_LOADING_GIF_URL = OPENING_LOADING_GIF_URL;

interface FieldAppLoadingScreenProps {
  companyName?: string;
  tagline?: string;
  statusLabel?: string;
  variant?: 'opening' | 'loading';
  contained?: boolean;
  canSkip?: boolean;
  fadingOut?: boolean;
  onGifReady?: () => void;
  onSkip?: () => void;
}

export const FieldAppLoadingScreen: React.FC<FieldAppLoadingScreenProps> = ({
  companyName = 'The House DR Home Improvement',
  tagline = 'The Right Prescription for Your Home.',
  statusLabel = 'Loading workspace...',
  variant = 'loading',
  contained = false,
  canSkip = false,
  fadingOut = false,
  onGifReady,
  onSkip,
}) => {
  const [imgLoaded, setImgLoaded] = useState(false);

  useLockBodyScroll(!contained);

  useEffect(() => {
    if (imgLoaded) {
      onGifReady?.();
    }
  }, [imgLoaded, onGifReady]);

  const isOpening = variant === 'opening';

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={isOpening ? `Opening ${companyName}` : statusLabel}
      className={`${
        contained
          ? 'relative min-h-[420px] h-full w-full rounded-[12px] overflow-hidden'
          : 'fixed inset-0 z-[140] w-full max-w-[100vw] h-[100dvh]'
      } flex flex-col items-center justify-center bg-[#0B1F3B] text-white select-none overscroll-none overflow-hidden transition-opacity duration-400 ${
        fadingOut ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      {/* Ambient blurred backdrop visible on wide landscape desktop monitors behind the portrait frame */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
        style={{ backgroundColor: 'var(--tme-bg, #0B1F3B)' }}
      >
        <img
          src={DEFAULT_BRAND_AUTH_LOADING_BG}
          alt=""
          className="h-full w-full scale-110 object-cover object-center opacity-35 blur-2xl"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 50% 42%, rgba(0, 120, 255, 0.22) 0%, rgba(11, 31, 59, 0.72) 55%, rgba(8, 23, 46, 0.96) 100%)',
          }}
        />
        <div className="absolute inset-0 thdr-blueprint-grid" />
      </div>

      {/* Edge-to-edge 100vw x 100dvh on phones/portrait (Samsung Galaxy S25 Ultra 19.5:9); framed portrait showcase only on desktop landscape */}
      <div className="thdr-opening-stage relative z-10 flex h-full w-full items-center justify-center">
        <div className="thdr-opening-frame relative overflow-hidden bg-[#08172E] flex items-center justify-center">
          <img
            src={OPENING_LOADING_GIF_URL}
            alt={`${companyName} opening animation`}
            onLoad={() => setImgLoaded(true)}
            onError={() => setImgLoaded(true)}
            className={`h-full w-full object-cover object-center transition-opacity duration-300 ${
              imgLoaded ? 'opacity-100' : 'opacity-0'
            }`}
          />

          {/* Top Electric Blue edge accent */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#0052B8] via-[#0078FF] to-[#4DA3FF] shadow-[0_0_16px_rgba(0,120,255,0.85)]"
          />

          {/* Bottom THDR control console calibrated for S25 Ultra readability & safe-area gesture bar */}
          <div
            className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#08172E] via-[#0B1F3B]/90 to-transparent px-4 pt-20"
            style={{ paddingBottom: 'max(1.75rem, calc(env(safe-area-inset-bottom, 0px) + 1rem))' }}
          >
            <div className="mx-auto flex w-full max-w-[400px] flex-col items-center gap-3.5 text-center rounded-[12px] border border-[#0078FF]/50 bg-[#0B1F3B]/88 px-5 py-4 backdrop-blur-md shadow-[0_0_28px_rgba(0,120,255,0.28)]">
              <div className="space-y-1">
                <div className="font-display-thdr text-sm sm:text-base font-bold uppercase tracking-[0.14em] text-white leading-snug">
                  {companyName}
                </div>
                {isOpening && tagline && (
                  <div className="font-body-thdr text-xs font-medium text-[#E6E6E6]/92 leading-snug">
                    {tagline}
                  </div>
                )}
              </div>

              {/* Illuminated Electric Blue Progress Track */}
              <div className="h-2 w-full overflow-hidden rounded-[4px] bg-[#E6E6E6]/20 border border-[#E6E6E6]/25">
                <div
                  className="h-full bg-gradient-to-r from-[#0052B8] via-[#0078FF] to-[#4DA3FF] shadow-[0_0_12px_rgba(0,120,255,0.85)]"
                  style={{
                    width: imgLoaded ? '100%' : '26%',
                    transition: imgLoaded
                      ? `width ${isOpening ? '4.0s' : '3.0s'} linear`
                      : 'width 0.4s ease-out',
                  }}
                />
              </div>

              <div className="flex w-full items-center justify-between gap-3 pt-0.5">
                <span className="font-ui-thdr text-xs font-semibold tracking-wide text-[#E6E6E6] truncate">
                  {statusLabel}
                </span>
                {canSkip && onSkip && (
                  <button
                    type="button"
                    onClick={onSkip}
                    className={`pointer-events-auto inline-flex min-h-[2.75rem] items-center justify-center gap-1.5 shrink-0 font-ui-thdr rounded-[8px] px-4 py-2 text-xs font-bold uppercase tracking-wider cursor-pointer transition-all ${
                      isOpening
                        ? 'thdr-btn-electric'
                        : 'border border-[#E6E6E6]/35 bg-[#10284B]/90 text-white hover:border-[#0078FF] hover:bg-[#0078FF]/25'
                    }`}
                  >
                    <span>{isOpening ? 'Enter' : 'Skip'}</span>
                    {isOpening && <ArrowRight className="h-4 w-4" />}
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
