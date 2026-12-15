import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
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
import {
  AppSettings,
  BrandLogoChoice,
  ColorHexCodec,
  HeaderEmblemChoice,
  HeroBackdropChoice,
  MascotSlotChoice,
} from '../types/models';
import { printHtmlViaHiddenIframe } from '../domain/printHelper';
import {
  ARCHITECT_REDLINE_BACKDROP,
  ARCHITECT_REDLINE_MASCOT,
  DEFAULT_BRAND_BACKGROUND,
  DEFAULT_BRAND_EMBLEM,
  DEFAULT_BRAND_LOGO,
  DEFAULT_BRAND_MASCOT,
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
      return settings.customHeaderEmblemPath || DEFAULT_BRAND_EMBLEM;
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
      return settings.customBrandLogoPath || DEFAULT_BRAND_LOGO;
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
      return settings.customMascotPath || DEFAULT_BRAND_MASCOT;
    case MascotSlotChoice.STANDING_MASCOT:
    default:
      return DEFAULT_BRAND_MASCOT;
  }
}

export const BlueprintBackdrop: React.FC<{
  children: React.ReactNode;
  contained?: boolean;
}> = ({ children, contained = false }) => {
  const { palette, liveSettings } = useEstimator();
  const backdropSrc = resolveBackdropSrc(liveSettings);
  // Showcase the architectural craftsman blueprint backdrop clearly while keeping forms legible
  const imgOpacity = Math.max(0, Math.min(0.72, (liveSettings.backdropOpacityPct / 100) * 0.9));

  return (
    <div
      className={`relative ${contained ? 'min-h-full' : 'min-h-screen'} w-full overflow-x-clip flex flex-col`}
      style={{
        backgroundColor: palette.bg,
        color: palette.textPrimary,
      }}
    >
      {backdropSrc && (
        <div
          aria-hidden
          className={`pointer-events-none ${contained ? 'absolute' : 'fixed'} inset-0 z-0 bg-cover bg-center bg-no-repeat`}
          style={{
            backgroundImage: `url("${backdropSrc}")`,
            opacity: imgOpacity,
          }}
        />
      )}
      <div
        aria-hidden
        className={`pointer-events-none ${contained ? 'absolute' : 'fixed'} inset-0 z-0 thdr-blueprint-grid`}
        style={{ background: palette.backdropGradientCss }}
      />
      <div className={`relative z-10 flex flex-1 flex-col ${contained ? 'min-h-full' : 'min-h-screen'}`}>
        {children}
      </div>
    </div>
  );
};

export const ThdrHeaderBar: React.FC = () => {
  const { palette, liveSettings, headerStatus, setRoute, route } = useEstimator();
  const { isFieldUser, fieldAppVariant, fieldViewportMode } = useCloudPlatform();
  const isMobileViewport = fieldViewportMode === 'mobile';
  const isCrewLight = isFieldUser || fieldAppVariant === 'employee_light';
  const emblemSrc = resolveHeaderEmblemSrc(liveSettings);
  const companyName = liveSettings.companyName.trim() || 'The House DR Home Improvement';
  const companyTagline =
    liveSettings.companyTagline.trim() || 'The Right Prescription for Your Home.';

  return (
    <header
      className="thdr-safe-header sticky top-0 z-30 w-full backdrop-blur-md shadow-md"
      style={{
        background: palette.headerGradientCss,
        borderBottom: palette.isDark
          ? `1.5px solid ${palette.outline}`
          : `2px solid ${palette.accent}`,
      }}
    >
      <div
        className={`thdr-header-inner mx-auto flex max-w-7xl items-center justify-between gap-2.5 ${
          isMobileViewport ? 'px-3 py-2' : 'px-3 py-2.5 sm:px-5'
        }`}
      >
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
              } shrink-0 object-contain bg-transparent`}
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
      className={`rounded-2xl p-4 sm:p-5 shadow-lg backdrop-blur-[8px] transition-colors ${className}`}
      style={{
        background: palette.cardGradientCss,
        border: `1.5px solid ${accentBorder ? palette.brandHighlight : palette.outline}`,
        color: palette.textPrimary,
        boxShadow: palette.isDark
          ? accentBorder
            ? `0 0 0 1px ${ColorHexCodec.hexWithAlpha(palette.brandHighlight, 0.35)}, 0 10px 28px rgba(3, 10, 24, 0.44)`
            : '0 10px 28px rgba(3, 10, 24, 0.36)'
          : accentBorder
            ? `0 0 0 1px ${ColorHexCodec.hexWithAlpha(palette.accent, 0.32)}, 0 10px 26px rgba(15, 34, 61, 0.14)`
            : '0 10px 24px rgba(15, 34, 61, 0.10)',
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
      className={`rounded-xl p-3.5 backdrop-blur-[6px] ${className}`}
      style={{
        backgroundColor: ColorHexCodec.hexWithAlpha(
          palette.surfaceVariant,
          palette.subCardAlpha
        ),
        border: `1px solid ${palette.outlineSubtle}`,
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
    ? `linear-gradient(180deg, ${palette.accent} 0%, ${palette.accentSecondary} 100%)`
    : `linear-gradient(180deg, ${palette.brandHighlight} 0%, ${palette.primary} 100%)`;
  const borderColor = orangeAccent ? palette.accent : palette.brandHighlight;
  const glowColor = orangeAccent ? palette.accentSecondary : palette.primary;

  return (
    <button
      type={type}
      disabled={disabled}
      onClick={onClick}
      className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-extrabold tracking-wide shadow-sm transition-all active:scale-[0.98] disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer hover:brightness-110 ${className}`}
      style={{
        background: baseBg,
        border: `1.5px solid ${borderColor}`,
        color: orangeAccent ? palette.onAccentContainer : '#FFFFFF',
        boxShadow: `0 6px 18px ${ColorHexCodec.hexWithAlpha(glowColor, 0.34)}`,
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
      className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition-all active:scale-[0.98] disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer hover:brightness-115 ${className}`}
      style={{
        backgroundColor: ColorHexCodec.hexWithAlpha(palette.surfaceVariant, 0.88),
        border: `1.5px solid ${palette.outline}`,
        color: palette.textPrimary,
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
      className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition-all active:scale-[0.98] disabled:opacity-45 cursor-pointer hover:brightness-110 ${className}`}
      style={{
        backgroundColor: palette.dangerBg,
        border: `1.5px solid ${palette.danger}`,
        color: palette.danger,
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
          className="w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none transition-all focus:border-[#16A8FF] focus:ring-2 focus:ring-[#16A8FF]/30 placeholder:text-[#64748B]"
          style={baseStyle}
        />
      ) : (
        <input
          type={type}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className="w-full min-h-[44px] rounded-xl border px-3.5 py-2.5 text-sm outline-none transition-all focus:border-[#16A8FF] focus:ring-2 focus:ring-[#16A8FF]/30 placeholder:text-[#64748B]"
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
  const [text, setText] = useState(value === 0 ? '' : String(value));

  useEffect(() => {
    const parsed = parseFloat(text);
    const normalized = Number.isFinite(parsed) ? parsed : 0;
    if (Math.abs(normalized - value) > 1e-6) {
      setText(value === 0 ? '' : String(value));
    }
  }, [value]);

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
        onChange={(e) => {
          const raw = e.target.value;
          setText(raw);
          const n = allowDecimal ? parseFloat(raw) : parseInt(raw, 10);
          onChange(Number.isFinite(n) ? Math.max(min, n) : 0);
        }}
        className="w-full min-h-[44px] rounded-xl border px-3.5 py-2.5 text-sm font-mono-num outline-none transition-all focus:border-[#16A8FF] focus:ring-2 focus:ring-[#16A8FF]/30 placeholder:text-[#64748B]"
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
          className="w-full min-h-[44px] appearance-none rounded-xl border py-2.5 pl-3.5 pr-9 text-sm outline-none cursor-pointer transition-all focus:border-[#16A8FF] focus:ring-2 focus:ring-[#16A8FF]/30"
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
  const activeBg = accentWhenSelected ? palette.accent : palette.primary;
  const activeBorder = accentWhenSelected ? palette.accent : palette.brandHighlight;

  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-bold transition-all active:scale-95 hover:brightness-115 cursor-pointer ${className}`}
      style={{
        backgroundColor: selected
          ? ColorHexCodec.hexWithAlpha(activeBg, 0.92)
          : ColorHexCodec.hexWithAlpha(palette.surfaceVariant, 0.85),
        border: `1.5px solid ${selected ? activeBorder : palette.outline}`,
        boxShadow: selected
          ? `0 0 12px ${ColorHexCodec.hexWithAlpha(activeBorder, 0.3)}`
          : undefined,
        color: selected ? '#FFFFFF' : palette.textMuted,
      }}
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
      className="fixed inset-0 z-[95] flex items-center justify-center bg-[#071329]/75 p-4 backdrop-blur-xs overscroll-none"
    >
      <div
        className="w-full max-w-md rounded-2xl p-5 shadow-2xl backdrop-blur-md overscroll-contain"
        style={{
          backgroundColor: ColorHexCodec.hexWithAlpha(palette.surface, 0.96),
          border: `1.5px solid ${palette.outline}`,
          color: palette.textPrimary,
        }}
      >
        <div className="flex items-start gap-3">
          {danger && (
            <div
              className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
              style={{ backgroundColor: palette.dangerBg, color: palette.danger }}
            >
              <AlertTriangle className="h-5 w-5" />
            </div>
          )}
          <div className="min-w-0">
            <h3 className="text-lg font-extrabold">{title}</h3>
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
    <div className="flex-1 overflow-auto overscroll-contain bg-[#071329] p-4 sm:p-6">
      <div className="mx-auto w-[816px]">
        <div className="mb-2 flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-[#8CCBFF]">
          <span>US Letter · 8.5&quot; × 11&quot; Print Layout</span>
          <span className="font-mono text-[#EAF2FF]">100% Locked Print Scale</span>
        </div>
        <div
          className="overflow-hidden bg-white shadow-[0_18px_48px_rgba(0,0,0,0.65)] ring-1 ring-[#244675]"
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
  const { pdfPreviewHtml, pdfPreviewTitle, closePdfPreview, palette } = useEstimator();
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
      className="fixed inset-0 z-[90] flex items-center justify-center bg-[#071329]/85 p-2 sm:p-5 backdrop-blur-xs overscroll-none"
    >
      <div
        className="flex h-[94dvh] w-full max-w-[876px] flex-col overflow-hidden rounded-2xl shadow-2xl overscroll-contain"
        style={{
          backgroundColor: palette.surface,
          border: `1.5px solid ${palette.outline}`,
        }}
      >
        <div
          className="flex items-center justify-between gap-3 px-4 py-3 border-b shrink-0"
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
          <div className="flex items-center gap-2 shrink-0">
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
        className="pointer-events-auto flex items-center justify-between gap-3 rounded-2xl px-4 py-3 text-sm font-bold text-white shadow-2xl backdrop-blur-md"
        style={{
          backgroundColor: ColorHexCodec.hexWithAlpha(palette.bg, 0.96),
          border: `1.5px solid ${borderColor}`,
          boxShadow: `0 10px 30px rgba(3, 10, 24, 0.6), 0 0 16px ${ColorHexCodec.hexWithAlpha(borderColor, 0.25)}`,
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
