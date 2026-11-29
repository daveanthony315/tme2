import React, { useEffect, useState } from 'react';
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

export const BlueprintBackdrop: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { palette, settings } = useEstimator();
  const backdropSrc = resolveBackdropSrc(settings);
  const effectivePct =
    settings.backdropOpacityPct === 18 || settings.backdropOpacityPct === 65
      ? 92
      : settings.backdropOpacityPct;
  const imgOpacity = Math.max(0.2, Math.min(1, effectivePct / 100));

  return (
    <div
      className="relative min-h-screen w-full overflow-x-clip flex flex-col"
      style={{
        backgroundColor: palette.bg,
        color: palette.textPrimary,
        fontSize: settings.largeFieldText ? '112%' : '100%',
      }}
    >
      {backdropSrc && (
        <div
          aria-hidden
          className="pointer-events-none fixed inset-0 z-0 bg-cover bg-center bg-no-repeat"
          style={{
            backgroundImage: `url("${backdropSrc}")`,
            opacity: imgOpacity,
          }}
        />
      )}
      <div
        aria-hidden
        className="pointer-events-none fixed inset-0 z-0"
        style={{ background: palette.backdropGradientCss }}
      />
      <div className="relative z-10 flex flex-1 flex-col min-h-screen">{children}</div>
    </div>
  );
};

export const ThdrHeaderBar: React.FC = () => {
  const { palette, settings, headerStatus, setRoute, route } = useEstimator();
  const { isFieldUser } = useCloudPlatform();
  const emblemSrc = resolveHeaderEmblemSrc(settings);
  const companyName = settings.companyName.trim() || 'The Mindless Estimator';
  const companyTagline = settings.companyTagline.trim() || 'HOUSE DR · INTERIOR / EXTERIOR';

  return (
    <header
      className="sticky top-0 z-30 w-full backdrop-blur-md shadow-sm"
      style={{
        background: palette.headerGradientCss,
        borderBottom: `1.5px solid ${palette.outline}`,
      }}
    >
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-3 py-2.5 sm:px-5">
        <button
          type="button"
          onClick={() => setRoute('home')}
          className="flex min-w-0 items-center gap-2.5 rounded-xl px-1.5 py-1 text-left transition-opacity hover:opacity-90 cursor-pointer"
          title="Return to Home"
        >
          {emblemSrc && (
            <img
              src={emblemSrc}
              alt="Company Emblem"
              className="h-10 w-10 shrink-0 object-contain bg-transparent"
            />
          )}
          <div className="min-w-0">
            <div
              className="truncate text-base sm:text-lg font-extrabold tracking-wide leading-tight"
              style={{ color: palette.headerText }}
            >
              {companyName}
            </div>
            <div
              className="truncate text-[11px] font-semibold tracking-wider uppercase"
              style={{ color: palette.headerMuted }}
            >
              {companyTagline}
            </div>
          </div>
        </button>

        <div className="flex items-center gap-2 shrink-0">
          <div
            className="hidden sm:inline-flex items-center rounded-full border px-3 py-1 text-xs font-bold font-mono-num"
            style={{
              backgroundColor: ColorHexCodec.hexWithAlpha(palette.primaryDeep, 0.55),
              borderColor: ColorHexCodec.hexWithAlpha(palette.accent, 0.7),
              color: palette.headerText,
            }}
          >
            {headerStatus}
          </div>

          <button
            type="button"
            onClick={() => setRoute('customers')}
            aria-label="Customers"
            title="Customers"
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border backdrop-blur-[3px] transition-all active:scale-95 hover:brightness-110 cursor-pointer"
            style={{
              backgroundColor:
                route === 'customers'
                  ? ColorHexCodec.hexWithAlpha(palette.accent, 0.48)
                  : ColorHexCodec.hexWithAlpha(palette.accent, 0.2),
              borderColor:
                route === 'customers' ? palette.accent : palette.outline,
              color: '#FFFFFF',
            }}
          >
            <Users className="h-5 w-5" />
          </button>

          {!isFieldUser && (
            <button
              type="button"
              onClick={() => setRoute('settings')}
              aria-label="Settings"
              title="Settings & Customizations"
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border backdrop-blur-[3px] transition-all active:scale-95 hover:brightness-110 cursor-pointer"
              style={{
                backgroundColor:
                  route === 'settings'
                    ? ColorHexCodec.hexWithAlpha(palette.accent, 0.48)
                    : ColorHexCodec.hexWithAlpha(palette.accent, 0.2),
                borderColor:
                  route === 'settings' ? palette.accent : palette.outline,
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
      className={`rounded-2xl p-4 sm:p-5 shadow-md backdrop-blur-[4px] ${className}`}
      style={{
        background: palette.cardGradientCss,
        border: `1.5px solid ${accentBorder ? palette.accent : palette.outline}`,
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
      className={`rounded-xl p-3.5 backdrop-blur-[2px] ${className}`}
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
  const fillAlpha = orangeAccent ? 0.46 : 0.36;
  return (
    <button
      type={type}
      disabled={disabled}
      onClick={onClick}
      className={`inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold text-white shadow-sm backdrop-blur-[3px] transition-all active:scale-[0.98] disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer hover:brightness-115 ${className}`}
      style={{
        backgroundColor: ColorHexCodec.hexWithAlpha(palette.accent, fillAlpha),
        border: `1.5px solid ${palette.accent}`,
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
      className={`inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold backdrop-blur-[3px] transition-all active:scale-[0.98] disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer hover:brightness-115 ${className}`}
      style={{
        backgroundColor: ColorHexCodec.hexWithAlpha(palette.accent, 0.22),
        border: `1.5px solid ${palette.outline}`,
        color: '#FFFFFF',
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
      className={`inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition-all active:scale-[0.98] disabled:opacity-45 cursor-pointer ${className}`}
      style={{
        backgroundColor: palette.dangerBg,
        border: `1px solid ${palette.danger}`,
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
    backgroundColor: ColorHexCodec.hexWithAlpha(palette.surfaceVariant, palette.inputAlpha),
    borderColor: palette.outline,
    color: palette.textPrimary,
  };

  return (
    <label className={`block w-full ${className}`}>
      {label && (
        <span
          className="mb-1 block text-xs font-bold tracking-wide"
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
          className="w-full rounded-xl border px-3 py-2 text-sm outline-none transition-colors focus:ring-2 backdrop-blur-[2px] placeholder:text-sky-100/55"
          style={baseStyle}
        />
      ) : (
        <input
          type={type}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className="w-full min-h-[42px] rounded-xl border px-3 py-2 text-sm outline-none transition-colors focus:ring-2 backdrop-blur-[2px] placeholder:text-sky-100/55"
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
          className="mb-1 block text-xs font-bold tracking-wide"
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
        className="w-full min-h-[42px] rounded-xl border px-3 py-2 text-sm font-mono-num outline-none transition-colors focus:ring-2 backdrop-blur-[2px] placeholder:text-sky-100/55"
        style={{
          backgroundColor: ColorHexCodec.hexWithAlpha(palette.surfaceVariant, palette.inputAlpha),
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
          className="mb-1 block text-xs font-bold tracking-wide"
          style={{ color: palette.textMuted }}
        >
          {label}
        </span>
      )}
      <div className="relative">
        <select
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="w-full min-h-[42px] appearance-none rounded-xl border py-2 pl-3 pr-9 text-sm outline-none cursor-pointer backdrop-blur-[2px]"
          style={{
            backgroundColor: ColorHexCodec.hexWithAlpha(palette.surfaceVariant, palette.inputAlpha),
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
          className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2"
          style={{ color: palette.textMuted }}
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
}> = ({ text, selected, onClick, className = '' }) => {
  const { palette } = useEstimator();

  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold transition-all active:scale-95 hover:brightness-115 cursor-pointer backdrop-blur-[3px] ${className}`}
      style={{
        backgroundColor: selected
          ? ColorHexCodec.hexWithAlpha(palette.accent, 0.48)
          : ColorHexCodec.hexWithAlpha(palette.accent, 0.18),
        border: `1.5px solid ${selected ? palette.accent : palette.outline}`,
        color: '#FFFFFF',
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
      className="flex items-center justify-between gap-4 rounded-xl border px-3.5 py-2.5 backdrop-blur-[2px]"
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
            ? palette.accent
            : ColorHexCodec.hexWithAlpha(palette.textMuted, 0.35),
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
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
      <div
        className="w-full max-w-md rounded-2xl p-5 shadow-2xl backdrop-blur-md"
        style={{
          backgroundColor: ColorHexCodec.hexWithAlpha(palette.surface, 0.86),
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
};

export const PdfPreviewModal: React.FC = () => {
  const { pdfPreviewHtml, pdfPreviewTitle, closePdfPreview, palette } = useEstimator();
  if (!pdfPreviewHtml) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3 sm:p-6 backdrop-blur-xs">
      <div
        className="flex h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl shadow-2xl"
        style={{
          backgroundColor: palette.surface,
          border: `1.5px solid ${palette.outline}`,
        }}
      >
        <div
          className="flex items-center justify-between gap-3 px-4 py-3 border-b"
          style={{
            background: palette.headerGradientCss,
            borderColor: palette.outline,
          }}
        >
          <div className="min-w-0">
            <div className="truncate text-sm sm:text-base font-extrabold text-white">
              Print / Save PDF Preview
            </div>
            <div className="truncate text-xs text-white/80">{pdfPreviewTitle}</div>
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
        <div className="flex-1 bg-slate-200 p-2 sm:p-4 overflow-hidden">
          <iframe
            title="Document Print Preview"
            sandbox="allow-same-origin"
            srcDoc={pdfPreviewHtml}
            className="h-full w-full rounded-xl bg-white shadow-md border border-slate-300"
          />
        </div>
      </div>
    </div>
  );
};

export const SnackbarToast: React.FC = () => {
  const { snackbar, clearSnackbar, palette } = useEstimator();
  if (!snackbar) return null;

  return (
    <div className="fixed bottom-20 md:bottom-6 left-1/2 z-50 -translate-x-1/2 px-4 w-full max-w-md pointer-events-none">
      <div
        className="pointer-events-auto flex items-center justify-between gap-3 rounded-2xl px-4 py-3 text-sm font-bold text-white shadow-xl"
        style={{
          backgroundColor: palette.primaryDeep,
          border: `1.5px solid ${palette.accent}`,
        }}
      >
        <span>{snackbar}</span>
        <button
          type="button"
          onClick={clearSnackbar}
          className="rounded-lg p-1 hover:bg-white/15 cursor-pointer"
          aria-label="Dismiss message"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};
