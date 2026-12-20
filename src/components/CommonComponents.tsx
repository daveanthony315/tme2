import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft,
  ChevronDown,
  Printer,
  Settings,
  Users,
  X,
  Check,
  AlertTriangle,
} from 'lucide-react';
import { useCloudPlatform } from '../context/CloudPlatformContext';
import { useEstimator } from '../context/EstimatorContext';
import { useLockBodyScroll } from '../hooks/useLockBodyScroll';
import { useBackHandler } from '../hooks/useBackNavigation';
import {
  AppSettings,
  BackgroundStyle,
  BrandLogoChoice,
  ColorHexCodec,
  HeaderEmblemChoice,
  HeroBackdropChoice,
  MascotSlotChoice,
} from '../types/models';
import { getElectricTabStyle, ThdrPalette } from '../theme/palette';
import { printHtmlViaHiddenIframe } from '../domain/printHelper';
import {
  ARCHITECT_REDLINE_BACKDROP,
  ARCHITECT_REDLINE_MASCOT,
  DEFAULT_BRAND_BACKGROUND,
  DEFAULT_BRAND_EMBLEM,
  DEFAULT_BRAND_LOGO,
  DEFAULT_BRAND_MASCOT,
  resolveSafeBrandAssetUrl,
} from '../domain/brandDefaults';

export function resolveHeaderEmblemSrc(settings: AppSettings): string | null {
  switch (settings.headerEmblemChoice) {
    case HeaderEmblemChoice.HIDDEN:
      return null;
    case HeaderEmblemChoice.MASCOT_BADGE:
      return DEFAULT_BRAND_MASCOT;
    case HeaderEmblemChoice.ARCHITECT_REDLINE_MASCOT:
      return ARCHITECT_REDLINE_MASCOT;
    case HeaderEmblemChoice.FULL_LOCKUP:
      return DEFAULT_BRAND_LOGO;
    case HeaderEmblemChoice.CUSTOM:
      return resolveSafeBrandAssetUrl(settings.customHeaderEmblemPath, DEFAULT_BRAND_EMBLEM);
    case HeaderEmblemChoice.DEFAULT_EMBLEM:
    default:
      return DEFAULT_BRAND_EMBLEM;
  }
}

export function resolveBrandLogoSrc(settings: AppSettings): string | null {
  switch (settings.brandLogoChoice) {
    case BrandLogoChoice.HIDDEN:
      return null;
    case BrandLogoChoice.DEFAULT_EMBLEM:
      return DEFAULT_BRAND_EMBLEM;
    case BrandLogoChoice.MASCOT_BADGE:
      return DEFAULT_BRAND_MASCOT;
    case BrandLogoChoice.CUSTOM:
      return resolveSafeBrandAssetUrl(settings.customBrandLogoPath, DEFAULT_BRAND_LOGO);
    case BrandLogoChoice.DEFAULT_LOCKUP:
    default:
      return DEFAULT_BRAND_LOGO;
  }
}

export function resolveBackdropSrc(settings: AppSettings): string | null {
  if (!settings.showBlueprintBackdrop) return null;
  switch (settings.heroBackdropChoice) {
    case HeroBackdropChoice.GRADIENT_ONLY:
      return null;
    case HeroBackdropChoice.ARCHITECT_REDLINE:
      return ARCHITECT_REDLINE_BACKDROP;
    case HeroBackdropChoice.CUSTOM:
      return settings.customBackdropPath || DEFAULT_BRAND_BACKGROUND;
    case HeroBackdropChoice.DEFAULT_BLUEPRINT:
    default:
      return DEFAULT_BRAND_BACKGROUND;
  }
}

export function resolveMascotSrc(settings: AppSettings): string | null {
  switch (settings.mascotChoice) {
    case MascotSlotChoice.HIDDEN:
      return null;
    case MascotSlotChoice.ARCHITECT_REDLINE:
      return ARCHITECT_REDLINE_MASCOT;
    case MascotSlotChoice.CIRCULAR_BADGE:
      return DEFAULT_BRAND_MASCOT;
    case MascotSlotChoice.COMPANY_EMBLEM:
      return DEFAULT_BRAND_EMBLEM;
    case MascotSlotChoice.CUSTOM:
      return resolveSafeBrandAssetUrl(settings.customMascotPath, DEFAULT_BRAND_MASCOT);
    case MascotSlotChoice.STANDING_MASCOT:
    default:
      return DEFAULT_BRAND_MASCOT;
  }
}

export const ThemedBackgroundLayers: React.FC<{
  palette: ThdrPalette;
  backdropSrc?: string | null;
  backdropOpacity?: number;
  imageClassName?: string;
  contained?: boolean;
  hideOnPrint?: boolean;
  className?: string;
}> = ({
  palette,
  backdropSrc,
  backdropOpacity = 0.45,
  imageClassName = 'w-full h-full object-cover object-center',
  contained = false,
  hideOnPrint = false,
  className = '',
}) => {
  const showPhoto =
    palette.backgroundStyle === BackgroundStyle.BLUEPRINT && Boolean(backdropSrc);
  const hasPattern =
    palette.backgroundStyle !== BackgroundStyle.SOLID &&
    Boolean(palette.bgPatternCss) &&
    palette.bgPatternCss !== 'none';

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none ${contained ? 'absolute' : 'fixed'} inset-0 z-0 overflow-hidden ${hideOnPrint ? 'print:hidden' : ''} ${className}`}
      style={{ backgroundColor: palette.bg }}
    >
      {showPhoto && backdropSrc && (
        <img
          src={backdropSrc}
          alt=""
          referrerPolicy="no-referrer"
          className={`${imageClassName} transition-opacity duration-200`}
          style={{ opacity: backdropOpacity }}
        />
      )}
      <div
        className="absolute inset-0 transition-all duration-200"
        style={{ background: palette.backdropGradientCss }}
      />
      {hasPattern && (
        <div
          className="absolute inset-0 transition-opacity duration-200"
          style={{
            backgroundImage: palette.bgPatternCss,
            backgroundSize: palette.bgPatternSize,
            backgroundRepeat: 'repeat',
          }}
        />
      )}
    </div>
  );
};

export const BlueprintBackdrop: React.FC<{
  children: React.ReactNode;
  contained?: boolean;
  lockedViewport?: boolean;
}> = ({ children, contained = false, lockedViewport = false }) => {
  const { palette, liveSettings } = useEstimator();
  const backdropSrc = resolveBackdropSrc(liveSettings);
  const imgOpacity = Math.max(0, Math.min(0.72, (liveSettings.backdropOpacityPct / 100) * 0.9));

  const outerHeightClass = lockedViewport
    ? contained
      ? 'h-full overflow-hidden'
      : 'h-dvh overflow-hidden'
    : contained
      ? 'min-h-full overflow-x-clip'
      : 'min-h-screen overflow-x-clip';

  const innerHeightClass = lockedViewport
    ? 'min-h-0 h-full overflow-hidden'
    : contained
      ? 'min-h-full'
      : 'min-h-screen';

  return (
    <div
      className={`relative w-full flex flex-col ${outerHeightClass} transition-colors duration-200`}
      style={{
        backgroundColor: palette.bg,
        color: palette.textPrimary,
      }}
    >
      <ThemedBackgroundLayers
        palette={palette}
        backdropSrc={backdropSrc}
        backdropOpacity={imgOpacity}
        contained={contained}
      />
      <div className={`relative z-10 flex flex-1 flex-col ${innerHeightClass}`}>
        {children}
      </div>
    </div>
  );
};

export const ThdrHeaderBar: React.FC = () => {
  const { palette, liveSettings, headerStatus, setRoute, goBack, route } = useEstimator();
  const { isFieldUser, fieldAppVariant, fieldViewportMode } = useCloudPlatform();
  const isMobileViewport = fieldViewportMode === 'mobile';
  const isCrewLight = isFieldUser || fieldAppVariant === 'employee_light';
  const emblemSrc = resolveHeaderEmblemSrc(liveSettings);
  const companyName = liveSettings.companyName.trim() || 'The House DR Home Improvement';
  const companyTagline =
    liveSettings.companyTagline.trim() || 'The Right Prescription for Your Home.';

  return (
    <header
      className="thdr-safe-header shrink-0 z-30 w-full backdrop-blur-md shadow-[0_8px_24px_rgba(4,12,26,0.52)]"
      style={{
        background: palette.headerGradientCss,
        borderBottom: palette.isDark
          ? `1.5px solid ${ColorHexCodec.hexWithAlpha(palette.primary, 0.55)}`
          : `2px solid ${palette.accent}`,
      }}
    >
      <div
        className={`thdr-header-inner mx-auto flex max-w-7xl items-center justify-between gap-2 ${
          isMobileViewport ? 'px-2.5 py-2' : 'px-3 py-2.5 sm:px-5'
        }`}
      >
        {route !== 'home' && (
          <button
            type="button"
            onClick={() => goBack()}
            aria-label="Go Back"
            title="Go Back"
            className="inline-flex h-9 shrink-0 items-center justify-center gap-1 rounded-[8px] border px-2.5 text-xs font-extrabold transition-all active:scale-95 hover:brightness-110 cursor-pointer"
            style={{
              backgroundColor: ColorHexCodec.hexWithAlpha(palette.surface, 0.88),
              borderColor: palette.outline,
              color: '#FFFFFF',
            }}
          >
            <ArrowLeft className="h-4 w-4 shrink-0" style={{ color: palette.brandHighlight }} />
            <span className="hidden sm:inline">Back</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => setRoute('home')}
          className="flex min-w-0 flex-1 items-center gap-2.5 rounded-xl px-1 py-0.5 text-left transition-opacity hover:opacity-90 cursor-pointer"
          title="Return to Dashboard"
        >
          {emblemSrc && (
            <img
              src={emblemSrc}
              alt="Company Emblem"
              className={`${
                isMobileViewport ? 'h-9 w-9' : 'h-10 w-10'
              } rounded-[8px] shrink-0 object-contain bg-transparent`}
            />
          )}
          <div className="min-w-0 flex-1">
            <div
              className={`${
                isMobileViewport ? 'text-[15px]' : 'text-base sm:text-lg'
              } truncate font-extrabold tracking-wide leading-tight font-display-thdr`}
              style={{ color: palette.headerText }}
            >
              {companyName}
            </div>
            <div
              className="thdr-header-tagline truncate text-[11px] font-semibold tracking-wide"
              style={{ color: palette.headerMuted }}
            >
              {companyTagline}
            </div>
          </div>
        </button>

        <div className="flex items-center gap-2 shrink-0">
          {!isMobileViewport && (
            <div
              className="hidden sm:inline-flex items-center rounded-lg border px-3 py-1.5 text-xs font-bold font-mono-num"
              style={{
                backgroundColor: ColorHexCodec.hexWithAlpha(palette.bg, 0.72),
                borderColor: palette.outline,
                color: palette.headerMuted,
              }}
            >
              {headerStatus}
            </div>
          )}

          {!isMobileViewport && route !== 'home' && (
            <button
              type="button"
              onClick={() => setRoute('customers')}
              aria-label="Customers"
              title="Customers"
              className="inline-flex h-11 w-11 items-center justify-center rounded-xl border transition-all active:scale-95 hover:brightness-110 cursor-pointer"
              style={{
                backgroundColor:
                  route === 'customers'
                    ? palette.primary
                    : ColorHexCodec.hexWithAlpha(palette.surface, 0.85),
                borderColor: route === 'customers' ? palette.brandHighlight : palette.outline,
                boxShadow:
                  route === 'customers'
                    ? `0 0 14px ${ColorHexCodec.hexWithAlpha(palette.brandHighlight, 0.35)}`
                    : undefined,
                color: '#FFFFFF',
              }}
            >
              <Users className="h-5 w-5" />
            </button>
          )}

          {!isMobileViewport && !isCrewLight && route !== 'home' && (
            <button
              type="button"
              onClick={() => setRoute('settings')}
              aria-label="Settings"
              title="Settings & Customizations"
              className="inline-flex h-11 w-11 items-center justify-center rounded-xl border transition-all active:scale-95 hover:brightness-110 cursor-pointer"
              style={{
                backgroundColor:
                  route === 'settings'
                    ? palette.primary
                    : ColorHexCodec.hexWithAlpha(palette.surface, 0.85),
                borderColor: route === 'settings' ? palette.brandHighlight : palette.outline,
                boxShadow:
                  route === 'settings'
                    ? `0 0 14px ${ColorHexCodec.hexWithAlpha(palette.brandHighlight, 0.35)}`
                    : undefined,
                color: '#FFFFFF',
              }}
            >
              <Settings className="h-5 w-5" />
            </button>
          )}
        </div>
      </div>
    </header>
  );
};

export const ThdrCard: React.FC<{
  children: React.ReactNode;
  className?: string;
  accentBorder?: boolean;
}> = ({ children, className = '', accentBorder = false }) => {
  const { palette } = useEstimator();
  return (
    <div
      className={`rounded-[10px] p-4 sm:p-5 shadow-lg backdrop-blur-[10px] transition-colors ${className}`}
      style={{
        background: palette.cardGradientCss,
        border: `1.5px solid ${accentBorder ? palette.primary : palette.outline}`,
        color: palette.textPrimary,
        boxShadow: palette.isDark
          ? accentBorder
            ? `inset 0 1px 0 rgba(230, 230, 230, 0.18), 0 0 0 1px ${ColorHexCodec.hexWithAlpha(palette.primary, 0.45)}, 0 12px 30px rgba(4, 12, 26, 0.50)`
            : 'inset 0 1px 0 rgba(230, 230, 230, 0.14), 0 10px 28px rgba(4, 12, 26, 0.44)'
          : accentBorder
            ? `0 0 0 1px ${ColorHexCodec.hexWithAlpha(palette.accent, 0.32)}, 0 10px 26px rgba(11, 31, 59, 0.14)`
            : '0 10px 24px rgba(11, 31, 59, 0.10)',
      }}
    >
      {children}
    </div>
  );
};

export const ThdrSubCard: React.FC<{
  children: React.ReactNode;
  className?: string;
}> = ({ children, className = '' }) => {
  const { palette } = useEstimator();
  return (
    <div
      className={`rounded-[8px] p-3.5 backdrop-blur-[6px] ${className}`}
      style={{
        backgroundColor: ColorHexCodec.hexWithAlpha(
          palette.surfaceVariant,
          palette.subCardAlpha
        ),
        border: `1px solid ${palette.outlineSubtle}`,
        boxShadow: palette.isDark ? 'inset 0 1px 0 rgba(230, 230, 230, 0.08)' : undefined,
      }}
    >
      {children}
    </div>
  );
};

export const ThdrPrimaryButton: React.FC<{
  children: React.ReactNode;
  onClick?: () => void;
  orangeAccent?: boolean;
  disabled?: boolean;
  type?: 'button' | 'submit';
  className?: string;
}> = ({
  children,
  onClick,
  orangeAccent = false,
  disabled = false,
  type = 'button',
  className = '',
}) => {
  const { palette } = useEstimator();
  const baseBg = orangeAccent
    ? `linear-gradient(180deg, ${palette.brandHighlight} 0%, ${palette.accent} 52%, ${palette.accentSecondary} 100%)`
    : `linear-gradient(180deg, ${palette.brandHighlight} 0%, ${palette.primary} 52%, ${palette.primaryDeep} 100%)`;
  const borderColor = palette.brandHighlight;
  const glowColor = palette.primary;

  return (
    <button
      type={type}
      disabled={disabled}
      onClick={onClick}
      className={`font-ui-thdr inline-flex min-h-[44px] items-center justify-center gap-2 rounded-[8px] px-4 py-2.5 text-sm font-semibold tracking-wide shadow-sm transition-all active:scale-[0.98] disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer hover:brightness-110 whitespace-nowrap ${className}`}
      style={{
        background: baseBg,
        border: `1.5px solid ${borderColor}`,
        color: orangeAccent ? palette.onAccentContainer : '#FFFFFF',
        boxShadow: `inset 0 1px 0 rgba(255, 255, 255, 0.28), 0 6px 20px ${ColorHexCodec.hexWithAlpha(glowColor, 0.36)}`,
      }}
    >
      {children}
    </button>
  );
};

export const ThdrSecondaryButton: React.FC<{
  children: React.ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  type?: 'button' | 'submit';
  className?: string;
}> = ({ children, onClick, disabled = false, type = 'button', className = '' }) => {
  const { palette } = useEstimator();
  return (
    <button
      type={type}
      disabled={disabled}
      onClick={onClick}
      className={`font-ui-thdr inline-flex min-h-[44px] items-center justify-center gap-2 rounded-[8px] px-4 py-2.5 text-sm font-semibold tracking-wide transition-all active:scale-[0.98] disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer hover:brightness-115 whitespace-nowrap ${className}`}
      style={{
        background: palette.isDark
          ? `linear-gradient(180deg, rgba(230, 230, 230, 0.12) 0%, ${ColorHexCodec.hexWithAlpha(palette.surface, 0.92)} 100%)`
          : ColorHexCodec.hexWithAlpha(palette.surfaceVariant, 0.9),
        border: `1.5px solid ${palette.outline}`,
        color: palette.textPrimary,
        boxShadow: palette.isDark ? 'inset 0 1px 0 rgba(255, 255, 255, 0.14)' : undefined,
      }}
    >
      {children}
    </button>
  );
};

export const ThdrDangerButton: React.FC<{
  children: React.ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  className?: string;
}> = ({ children, onClick, disabled = false, className = '' }) => {
  const { palette } = useEstimator();
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`font-ui-thdr inline-flex min-h-[44px] items-center justify-center gap-2 rounded-[8px] px-4 py-2.5 text-sm font-semibold tracking-wide transition-all active:scale-[0.98] disabled:opacity-45 cursor-pointer hover:brightness-110 whitespace-nowrap ${className}`}
      style={{
        backgroundColor: palette.dangerBg,
        border: `1.5px solid ${palette.danger}`,
        color: palette.textPrimary,
      }}
    >
      {children}
    </button>
  );
};

export const ThdrTextField: React.FC<{
  label?: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  multiline?: boolean;
  rows?: number;
  type?: string;
  className?: string;
}> = ({
  label,
  value,
  onChange,
  placeholder,
  multiline = false,
  rows = 3,
  type = 'text',
  className = '',
}) => {
  const { palette } = useEstimator();
  const justFocusedRef = useRef(false);
  const baseStyle: React.CSSProperties = {
    backgroundColor: ColorHexCodec.hexWithAlpha(palette.bg, palette.inputAlpha),
    borderColor: palette.outline,
    color: palette.textPrimary,
  };

  return (
    <label className={`block w-full ${className}`}>
      {label && (
        <span
          className="mb-1.5 block text-xs font-bold tracking-wide"
          style={{ color: palette.textMuted }}
        >
          {label}
        </span>
      )}
      {multiline ? (
        <textarea
          rows={rows}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className="w-full rounded-[8px] border px-3.5 py-2.5 text-sm outline-none transition-all focus:border-[#0078FF] focus:ring-2 focus:ring-[#0078FF]/30 placeholder:text-[#B3C2D6]/65"
          style={baseStyle}
        />
      ) : (
        <input
          type={type}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onFocus={
            type === 'number'
              ? (e) => {
                  const el = e.currentTarget;
                  justFocusedRef.current = true;
                  try {
                    el.select();
                  } catch {
                    // ignore
                  }
                  requestAnimationFrame(() => {
                    try {
                      el.select();
                    } catch {
                      // ignore
                    }
                  });
                }
              : undefined
          }
          onMouseUp={
            type === 'number'
              ? (e) => {
                  if (justFocusedRef.current) {
                    e.preventDefault();
                    justFocusedRef.current = false;
                  }
                }
              : undefined
          }
          placeholder={placeholder}
          className="w-full min-h-[44px] rounded-[8px] border px-3.5 py-2.5 text-sm outline-none transition-all focus:border-[#0078FF] focus:ring-2 focus:ring-[#0078FF]/30 placeholder:text-[#B3C2D6]/65"
          style={baseStyle}
        />
      )}
    </label>
  );
};

export const ThdrNumberField: React.FC<{
  label?: string;
  value: number;
  onChange: (value: number) => void;
  placeholder?: string;
  step?: string;
  min?: number;
  allowDecimal?: boolean;
  className?: string;
}> = ({
  label,
  value,
  onChange,
  placeholder = '0',
  step = 'any',
  min = 0,
  allowDecimal = true,
  className = '',
}) => {
  const { palette } = useEstimator();
  const safeValue = Number.isFinite(value) ? value : 0;
  const [text, setText] = useState(String(safeValue));
  const focusedRef = useRef(false);
  const justFocusedRef = useRef(false);

  useEffect(() => {
    if (focusedRef.current) return;
    const parsed = parseFloat(text);
    const normalized = Number.isFinite(parsed) ? parsed : 0;
    if (text === '' || Math.abs(normalized - safeValue) > 1e-6) {
      setText(String(safeValue));
    }
  }, [safeValue, text]);

  return (
    <label className={`block w-full ${className}`}>
      {label && (
        <span
          className="mb-1.5 block text-xs font-bold tracking-wide"
          style={{ color: palette.textMuted }}
        >
          {label}
        </span>
      )}
      <input
        type="number"
        inputMode={allowDecimal ? 'decimal' : 'numeric'}
        step={step}
        min={min}
        value={text}
        placeholder={placeholder}
        onFocus={(e) => {
          const el = e.currentTarget;
          focusedRef.current = true;
          justFocusedRef.current = true;
          try {
            el.select();
          } catch {
            // ignore
          }
          requestAnimationFrame(() => {
            try {
              el.select();
            } catch {
              // ignore
            }
          });
        }}
        onMouseUp={(e) => {
          if (justFocusedRef.current) {
            e.preventDefault();
            justFocusedRef.current = false;
          }
        }}
        onBlur={() => {
          focusedRef.current = false;
          justFocusedRef.current = false;
          const n = allowDecimal ? parseFloat(text) : parseInt(text, 10);
          const clean = Number.isFinite(n) ? Math.max(min, n) : min;
          setText(String(clean));
          if (Math.abs(clean - safeValue) > 1e-6) {
            onChange(clean);
          }
        }}
        onChange={(e) => {
          const raw = e.target.value;
          setText(raw);
          const n = allowDecimal ? parseFloat(raw) : parseInt(raw, 10);
          onChange(Number.isFinite(n) ? Math.max(min, n) : 0);
        }}
        className="w-full min-h-[44px] rounded-[8px] border px-3.5 py-2.5 text-sm font-mono-num outline-none transition-all focus:border-[#0078FF] focus:ring-2 focus:ring-[#0078FF]/30 placeholder:text-[#B3C2D6]/65"
        style={{
          backgroundColor: ColorHexCodec.hexWithAlpha(palette.bg, palette.inputAlpha),
          borderColor: palette.outline,
          color: palette.textPrimary,
        }}
      />
    </label>
  );
};

export const ThdrDropdownField: React.FC<{
  label?: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
  className?: string;
}> = ({ label, value, options, onChange, className = '' }) => {
  const { palette } = useEstimator();
  return (
    <label className={`block w-full ${className}`}>
      {label && (
        <span
          className="mb-1.5 block text-xs font-bold tracking-wide"
          style={{ color: palette.textMuted }}
        >
          {label}
        </span>
      )}
      <div className="relative">
        <select
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="w-full min-h-[44px] appearance-none rounded-[8px] border py-2.5 pl-3.5 pr-9 text-sm outline-none cursor-pointer transition-all focus:border-[#0078FF] focus:ring-2 focus:ring-[#0078FF]/30"
          style={{
            backgroundColor: ColorHexCodec.hexWithAlpha(palette.bg, palette.inputAlpha),
            borderColor: palette.outline,
            color: palette.textPrimary,
          }}
        >
          {options.map((opt) => (
            <option
              key={opt.value}
              value={opt.value}
              style={{
                backgroundColor: palette.bg,
                color: palette.textPrimary,
              }}
            >
              {opt.label}
            </option>
          ))}
        </select>
        <ChevronDown
          className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2"
          style={{ color: palette.headerMuted }}
        />
      </div>
    </label>
  );
};

export const SelectablePill: React.FC<{
  text: string;
  selected: boolean;
  onClick: () => void;
  accentWhenSelected?: boolean;
  className?: string;
}> = ({ text, selected, onClick, accentWhenSelected = false, className = '' }) => {
  const { palette } = useEstimator();

  return (
    <button
      type="button"
      onClick={onClick}
      className={`font-ui-thdr inline-flex min-h-[38px] items-center gap-1.5 rounded-[8px] border-[1.5px] px-3.5 py-1.5 text-xs font-semibold tracking-wide transition-all active:scale-95 hover:brightness-110 cursor-pointer whitespace-nowrap ${className}`}
      style={
        selected
          ? getElectricTabStyle(palette, accentWhenSelected)
          : {
              backgroundColor: ColorHexCodec.hexWithAlpha(palette.surfaceVariant, 0.88),
              borderColor: palette.outline,
              color: palette.textMuted,
            }
      }
    >
      {selected && <Check className="h-3.5 w-3.5 shrink-0" />}
      <span>{text}</span>
    </button>
  );
};

export const ThdrSwitchRow: React.FC<{
  label: string;
  description?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}> = ({ label, description, checked, onChange }) => {
  const { palette } = useEstimator();
  return (
    <div
      className="flex items-center justify-between gap-4 rounded-xl border px-3.5 py-2.5"
      style={{
        backgroundColor: ColorHexCodec.hexWithAlpha(palette.surfaceVariant, palette.subCardAlpha),
        borderColor: palette.outlineSubtle,
      }}
    >
      <div className="min-w-0">
        <div className="text-sm font-bold" style={{ color: palette.textPrimary }}>
          {label}
        </div>
        {description && (
          <div className="text-xs mt-0.5" style={{ color: palette.textMuted }}>
            {description}
          </div>
        )}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className="relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors cursor-pointer"
        style={{
          backgroundColor: checked
            ? palette.primary
            : ColorHexCodec.hexWithAlpha('#64748B', 0.45),
        }}
      >
        <span
          className={`inline-block h-5 w-5 rounded-full bg-white shadow transition-transform ${
            checked ? 'translate-x-6' : 'translate-x-1'
          }`}
        />
      </button>
    </div>
  );
};

export const ConfirmActionDialog: React.FC<{
  title: string;
  message: string;
  confirmText?: string;
  danger?: boolean;
  onConfirm: () => void;
  onDismiss: () => void;
}> = ({
  title,
  message,
  confirmText = 'Confirm',
  danger = true,
  onConfirm,
  onDismiss,
}) => {
  const { palette } = useEstimator();
  useLockBodyScroll(true);
  useBackHandler(true, onDismiss, 110);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onDismiss();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onDismiss]);

  const dialog = (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onDismiss();
        }
      }}
      className="fixed inset-0 z-[95] flex items-center justify-center bg-[#08172E]/82 p-4 backdrop-blur-xs overscroll-none"
    >
      <div
        className="w-full max-w-md rounded-[10px] p-5 shadow-2xl backdrop-blur-md overscroll-contain"
        style={{
          backgroundColor: ColorHexCodec.hexWithAlpha(palette.surface, 0.97),
          border: `1.5px solid ${palette.primary}`,
          color: palette.textPrimary,
          boxShadow: '0 0 0 1px rgba(0, 120, 255, 0.35), 0 18px 44px rgba(4, 12, 26, 0.65)',
        }}
      >
        <div className="flex items-start gap-3">
          {danger && (
            <div
              className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-[8px] border border-[#E6E6E6]/35"
              style={{ backgroundColor: palette.dangerBg, color: palette.textPrimary }}
            >
              <AlertTriangle className="h-5 w-5" />
            </div>
          )}
          <div className="min-w-0">
            <h3 className="font-display-thdr text-base font-bold tracking-wide">{title}</h3>
            <p className="mt-1.5 text-sm leading-relaxed" style={{ color: palette.textMuted }}>
              {message}
            </p>
          </div>
        </div>
        <div className="mt-5 flex justify-end gap-2.5">
          <ThdrSecondaryButton onClick={onDismiss}>Cancel</ThdrSecondaryButton>
          {danger ? (
            <ThdrDangerButton
              onClick={() => {
                onConfirm();
                onDismiss();
              }}
            >
              {confirmText}
            </ThdrDangerButton>
          ) : (
            <ThdrPrimaryButton
              orangeAccent
              onClick={() => {
                onConfirm();
                onDismiss();
              }}
            >
              {confirmText}
            </ThdrPrimaryButton>
          )}
        </div>
      </div>
    </div>
  );

  if (typeof document === 'undefined') return dialog;
  return createPortal(dialog, document.body);
};

export const US_LETTER_WIDTH_PX = 816; // 8.5in at 96 DPI
export const US_LETTER_MIN_HEIGHT_PX = 1056; // 11in at 96 DPI

/**
 * Locked US Letter (8.5" x 11") document viewport.
 * Always renders the PDF document at exact 1:1 print width (816px) and natural print height
 * so layout, font sizes, tables, and columns never resize or rearrange based on the screen size.
 */
export const LockedPdfDocumentFrame: React.FC<{
  html: string;
  title: string;
}> = ({ html, title }) => {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const [docHeight, setDocHeight] = useState<number>(US_LETTER_MIN_HEIGHT_PX);

  useEffect(() => {
    setDocHeight(US_LETTER_MIN_HEIGHT_PX);
  }, [html]);

  const syncDocumentHeight = () => {
    const iframe = iframeRef.current;
    if (!iframe) return;
    try {
      const doc = iframe.contentDocument || iframe.contentWindow?.document;
      if (!doc) return;
      const bodyHeight = Math.max(
        doc.body?.scrollHeight || 0,
        doc.documentElement?.scrollHeight || 0,
        US_LETTER_MIN_HEIGHT_PX
      );
      setDocHeight(bodyHeight);
    } catch {
      setDocHeight(US_LETTER_MIN_HEIGHT_PX);
    }
  };

  return (
    <div className="flex-1 overflow-auto overscroll-contain bg-[#0B1F3B] p-4 sm:p-6">
      <div className="mx-auto w-[816px]">
        <div className="mb-2 flex items-center justify-between text-[11px] font-ui-thdr font-semibold uppercase tracking-wider text-[#E6E6E6]">
          <span>US Letter · 8.5&quot; × 11&quot; Print Layout</span>
          <span className="font-mono-num text-[#4DA3FF]">100% Locked Print Scale</span>
        </div>
        <div
          className="overflow-hidden bg-white shadow-[0_18px_48px_rgba(4,12,26,0.65)] ring-1 ring-[#0078FF]/45"
          style={{
            width: `${US_LETTER_WIDTH_PX}px`,
            minWidth: `${US_LETTER_WIDTH_PX}px`,
            maxWidth: `${US_LETTER_WIDTH_PX}px`,
          }}
        >
          <iframe
            ref={iframeRef}
            title={title}
            sandbox="allow-same-origin"
            srcDoc={html}
            scrolling="no"
            onLoad={() => {
              syncDocumentHeight();
              setTimeout(syncDocumentHeight, 250);
              setTimeout(syncDocumentHeight, 700);
            }}
            style={{
              width: `${US_LETTER_WIDTH_PX}px`,
              minWidth: `${US_LETTER_WIDTH_PX}px`,
              maxWidth: `${US_LETTER_WIDTH_PX}px`,
              height: `${docHeight}px`,
              display: 'block',
              border: 0,
              backgroundColor: '#FFFFFF',
            }}
          />
        </div>
      </div>
    </div>
  );
};

export const PdfPreviewModal: React.FC = () => {
  const {
    pdfPreviewHtml,
    pdfPreviewTitle,
    pdfPreviewWarnings,
    pdfPreviewDownloadUrl,
    pdfPreviewFilename,
    isGeneratingPdf,
    generateAndStoreEstimatePdf,
    closePdfPreview,
    palette,
  } = useEstimator();
  const isOpen = Boolean(pdfPreviewHtml);
  useLockBodyScroll(isOpen);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        closePdfPreview();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, closePdfPreview]);

  if (!pdfPreviewHtml) return null;

  const handleGenerateBackendPdf = async () => {
    const res = await generateAndStoreEstimatePdf();
    if (res?.pdfUrl) {
      const a = document.createElement('a');
      a.href = res.pdfUrl;
      a.download = res.filename || 'THDR-Estimate.pdf';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    }
  };

  const modal = (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Print / Save PDF Preview"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          closePdfPreview();
        }
      }}
      className="fixed inset-0 z-[90] flex items-center justify-center bg-[#08172E]/88 p-2 sm:p-5 backdrop-blur-xs overscroll-none"
    >
      <div
        className="flex h-[94dvh] w-full max-w-[876px] flex-col overflow-hidden rounded-[10px] shadow-2xl overscroll-contain"
        style={{
          backgroundColor: palette.surface,
          border: `1.5px solid ${palette.primary}`,
        }}
      >
        <div
          className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b shrink-0"
          style={{
            background: palette.headerGradientCss,
            borderColor: palette.outline,
          }}
        >
          <div className="min-w-0">
            <div className="truncate text-sm sm:text-base font-extrabold text-white">
              Print / Save PDF Preview
            </div>
            <div className="truncate text-xs" style={{ color: palette.headerMuted }}>
              {pdfPreviewTitle}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <ThdrSecondaryButton
              disabled={isGeneratingPdf}
              onClick={() => void handleGenerateBackendPdf()}
              className="!min-h-[40px] !px-3 !text-xs"
            >
              <span>{isGeneratingPdf ? 'Generating PDF...' : 'Store & Download PDF'}</span>
            </ThdrSecondaryButton>
            {pdfPreviewDownloadUrl && (
              <a
                href={pdfPreviewDownloadUrl}
                download={pdfPreviewFilename || 'THDR-Estimate.pdf'}
                className="inline-flex min-h-[40px] items-center justify-center rounded-[8px] border border-[#0078FF] bg-[#0B1F3B] px-3 text-xs font-bold text-white hover:bg-[#0078FF]/25"
              >
                Open Stored PDF
              </a>
            )}
            <ThdrPrimaryButton
              orangeAccent
              onClick={() => printHtmlViaHiddenIframe(pdfPreviewHtml)}
            >
              <Printer className="h-4 w-4" />
              <span>Print / Save PDF</span>
            </ThdrPrimaryButton>
            <button
              type="button"
              onClick={closePdfPreview}
              aria-label="Close preview"
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-white/15 text-white hover:bg-white/25 cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>
        {pdfPreviewWarnings.length > 0 && (
          <div
            className="px-4 py-2.5 border-b text-xs shrink-0"
            style={{
              backgroundColor: '#0B1F3B',
              borderColor: '#0078FF',
              color: '#FFFFFF',
            }}
          >
            <div className="font-extrabold uppercase tracking-wider text-[#4DA3FF] mb-1">
              Owner Review Required ({pdfPreviewWarnings.length} Description Warning
              {pdfPreviewWarnings.length === 1 ? '' : 's'})
            </div>
            <ul className="space-y-0.5 text-[#E6E6E6]">
              {pdfPreviewWarnings.map((w, idx) => (
                <li key={idx}>• {w}</li>
              ))}
            </ul>
          </div>
        )}
        <LockedPdfDocumentFrame html={pdfPreviewHtml} title="Document Print Preview" />
      </div>
    </div>
  );

  if (typeof document === 'undefined') return modal;
  return createPortal(modal, document.body);
};

export const SnackbarToast: React.FC = () => {
  const { snackbar, clearSnackbar, palette } = useEstimator();
  if (!snackbar) return null;

  const lower = snackbar.toLowerCase();
  const isError =
    lower.includes('error') ||
    lower.includes('fail') ||
    lower.includes('unable') ||
    lower.includes('invalid') ||
    lower.includes('could not');
  const isSuccess =
    !isError &&
    (lower.includes('saved') ||
      lower.includes('created') ||
      lower.includes('updated') ||
      lower.includes('synced') ||
      lower.includes('refreshed') ||
      lower.includes('exported') ||
      lower.includes('copied') ||
      lower.includes('converted') ||
      lower.includes('added'));

  const borderColor = isError
    ? palette.danger
    : isSuccess
      ? palette.success
      : palette.brandHighlight;
  const indicatorBg = isError
    ? palette.danger
    : isSuccess
      ? palette.success
      : palette.primary;

  return (
    <div className="fixed bottom-20 md:bottom-6 left-1/2 z-50 -translate-x-1/2 px-4 w-full max-w-md pointer-events-none">
      <div
        className="pointer-events-auto flex items-center justify-between gap-3 rounded-[10px] px-4 py-3 text-sm font-ui-thdr font-semibold text-white shadow-2xl backdrop-blur-md"
        style={{
          backgroundColor: ColorHexCodec.hexWithAlpha(palette.bg, 0.96),
          border: `1.5px solid ${borderColor}`,
          boxShadow: `0 10px 30px rgba(4, 12, 26, 0.65), 0 0 18px ${ColorHexCodec.hexWithAlpha(palette.primary, 0.28)}`,
        }}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <span
            className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-white"
            style={{ backgroundColor: indicatorBg }}
          >
            {isError ? <AlertTriangle className="h-3.5 w-3.5" /> : <Check className="h-3.5 w-3.5" />}
          </span>
          <span className="leading-snug">{snackbar}</span>
        </div>
        <button
          type="button"
          onClick={clearSnackbar}
          className="rounded-lg p-1 hover:bg-white/15 cursor-pointer shrink-0"
          aria-label="Dismiss message"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};
