import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Copy, Download, Edit, Palette, Trash2, Upload, X } from 'lucide-react';
import { useEstimator } from '../context/EstimatorContext';
import { useLockBodyScroll } from '../hooks/useLockBodyScroll';
import {
  ConfirmActionDialog,
  SelectablePill,
  ThdrPrimaryButton,
  ThdrSecondaryButton,
  ThdrSubCard,
  ThdrTextField,
} from './CommonComponents';
import {
  AppSettings,
  ColorHexCodec,
  CustomColorScheme,
  createStarterSchemeFromSettings,
} from '../types/models';

type SchemeColorSlot =
  | 'primaryHex'
  | 'secondaryHex'
  | 'accentHex'
  | 'backgroundHex'
  | 'surfaceHex'
  | 'textPrimaryHex'
  | 'textMutedHex'
  | 'outlineHex';

const SCHEME_COLOR_SLOTS: { key: SchemeColorSlot; label: string }[] = [
  { key: 'primaryHex', label: 'Primary' },
  { key: 'secondaryHex', label: 'Secondary' },
  { key: 'accentHex', label: 'Accent' },
  { key: 'backgroundHex', label: 'Backdrop' },
  { key: 'surfaceHex', label: 'Card Surface' },
  { key: 'textPrimaryHex', label: 'Primary Text' },
  { key: 'textMutedHex', label: 'Muted Text' },
  { key: 'outlineHex', label: 'Outline' },
];

const CURATED_SWATCH_HEXES = [
  '#2F5D8A',
  '#5E8FB9',
  '#CDE3F5',
  '#E6E7EA',
  '#FFFFFF',
  '#F5832B',
  '#E8A460',
  '#FFD88A',
  '#6B8A54',
  '#8FAA77',
  '#A67C52',
  '#4A4A4A',
  '#1D2B3A',
  '#1B334D',
  '#233F5E',
  '#C23B36',
];

export const CustomColorSchemesSection: React.FC<{
  schemes: CustomColorScheme[];
  activeCustomSchemeId: string;
  onCreateScheme: () => void;
  onImportScheme: () => void;
  onApplyScheme: (scheme: CustomColorScheme) => void;
  onEditScheme: (scheme: CustomColorScheme) => void;
  onDuplicateScheme: (scheme: CustomColorScheme) => void;
  onExportScheme: (scheme: CustomColorScheme) => void;
  onDeleteScheme: (scheme: CustomColorScheme) => void;
}> = ({
  schemes,
  activeCustomSchemeId,
  onCreateScheme,
  onImportScheme,
  onApplyScheme,
  onEditScheme,
  onDuplicateScheme,
  onExportScheme,
  onDeleteScheme,
}) => {
  const { palette } = useEstimator();
  const [pendingDelete, setPendingDelete] = useState<CustomColorScheme | null>(null);

  return (
    <ThdrSubCard>
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Palette className="h-5 w-5" style={{ color: palette.brandHighlight }} />
          <div className="text-sm font-extrabold">My Custom Color Schemes</div>
        </div>
        <span
          className="rounded-full border px-2.5 py-0.5 text-[11px] font-extrabold font-mono-num"
          style={{
            backgroundColor: ColorHexCodec.hexWithAlpha(palette.primary, 0.16),
            borderColor: palette.outline,
            color: palette.brandHighlight,
          }}
        >
          {schemes.length} SAVED
        </span>
      </div>
      <p className="mt-1 text-xs" style={{ color: palette.textMuted }}>
        Name, design, duplicate, upload, export, or delete your own complete color schemes
        including card &amp; navigation translucency.
      </p>

      <div className="mt-3 grid grid-cols-2 gap-2">
        <ThdrPrimaryButton onClick={onCreateScheme}>+ Create Scheme</ThdrPrimaryButton>
        <ThdrSecondaryButton onClick={onImportScheme}>
          <Upload className="h-4 w-4" />
          <span>Upload Scheme</span>
        </ThdrSecondaryButton>
      </div>

      {schemes.length === 0 ? (
        <p className="mt-3 text-xs" style={{ color: palette.textMuted }}>
          No custom color schemes saved yet. Tap &quot;+ Create Scheme&quot; to build one from
          any starter theme or upload a .json scheme file.
        </p>
      ) : (
        <div className="mt-3 flex flex-col gap-2">
          {schemes.map((scheme) => {
            const isActive = scheme.id === activeCustomSchemeId;
            return (
              <div
                key={scheme.id}
                onClick={() => onApplyScheme(scheme)}
                className="rounded-xl p-3 transition-all cursor-pointer"
                style={{
                  backgroundColor: isActive
                    ? ColorHexCodec.hexWithAlpha(palette.primary, 0.2)
                    : ColorHexCodec.hexWithAlpha(palette.surface, 0.8),
                  border: `${isActive ? '2px' : '1px'} solid ${
                    isActive ? palette.brandHighlight : palette.outlineSubtle
                  }`,
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-sm font-extrabold">{scheme.name}</span>
                      <span
                        className="rounded-full px-2 py-0.5 text-[10px] font-bold"
                        style={{
                          backgroundColor: ColorHexCodec.hexWithAlpha(
                            palette.surfaceHigh,
                            0.72
                          ),
                          color: palette.textMuted,
                        }}
                      >
                        {scheme.isDark ? 'Dark' : 'Light'}
                      </span>
                    </div>
                    <div className="mt-1.5 flex items-center gap-1.5">
                      {[
                        scheme.primaryHex,
                        scheme.secondaryHex,
                        scheme.accentHex,
                        scheme.backgroundHex,
                        scheme.surfaceHex,
                      ].map((hex, i) => (
                        <span
                          key={i}
                          className="h-3.5 w-3.5 rounded-full border"
                          style={{ backgroundColor: hex, borderColor: palette.outline }}
                        />
                      ))}
                      <span className="ml-1 text-[11px]" style={{ color: palette.textMuted }}>
                        Cards {scheme.cardOpacityPct}% · Nav {scheme.navOpacityPct}%
                      </span>
                    </div>
                  </div>
                  <span
                    className="rounded-full border px-2.5 py-1 text-[11px] font-extrabold shrink-0"
                    style={{
                      backgroundColor: isActive
                        ? ColorHexCodec.hexWithAlpha(palette.accent, 0.22)
                        : ColorHexCodec.hexWithAlpha(palette.primary, 0.14),
                      borderColor: isActive ? palette.accent : palette.outline,
                      color: isActive ? palette.textPrimary : palette.brandHighlight,
                    }}
                  >
                    {isActive ? 'ACTIVE' : 'Apply'}
                  </span>
                </div>

                <div
                  className="mt-2 flex justify-end gap-1"
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    onClick={() => onEditScheme(scheme)}
                    title={`Edit ${scheme.name}`}
                    className="p-2 rounded-lg hover:bg-black/10 cursor-pointer"
                    style={{ color: palette.brandHighlight }}
                  >
                    <Edit className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDuplicateScheme(scheme)}
                    title={`Duplicate ${scheme.name}`}
                    className="p-2 rounded-lg hover:bg-black/10 cursor-pointer"
                    style={{ color: palette.textMuted }}
                  >
                    <Copy className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onExportScheme(scheme)}
                    title={`Export ${scheme.name}`}
                    className="p-2 rounded-lg hover:bg-black/10 cursor-pointer"
                    style={{ color: palette.textMuted }}
                  >
                    <Download className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setPendingDelete(scheme)}
                    title={`Delete ${scheme.name}`}
                    className="p-2 rounded-lg hover:bg-black/10 cursor-pointer"
                    style={{ color: palette.danger }}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {pendingDelete && (
        <ConfirmActionDialog
          title="Delete Color Scheme?"
          message={`Remove "${pendingDelete.name}" from your custom color schemes?`}
          confirmText="Delete"
          onConfirm={() => onDeleteScheme(pendingDelete)}
          onDismiss={() => setPendingDelete(null)}
        />
      )}
    </ThdrSubCard>
  );
};

export const CustomColorSchemeEditorDialog: React.FC<{
  initialScheme: CustomColorScheme;
  isEditingExisting: boolean;
  currentSettingsSnapshot: AppSettings;
  onSave: (scheme: CustomColorScheme) => void;
  onDismiss: () => void;
}> = ({
  initialScheme,
  isEditingExisting,
  currentSettingsSnapshot,
  onSave,
  onDismiss,
}) => {
  const { palette, setSettingsPreview } = useEstimator();
  const [draft, setDraft] = useState<CustomColorScheme>(initialScheme);
  const [selectedSlot, setSelectedSlot] = useState<SchemeColorSlot>('primaryHex');

  const activeHex = draft[selectedSlot];
  const [hexInput, setHexInput] = useState(activeHex);
  const [hsv, setHsv] = useState<[number, number, number]>(() =>
    ColorHexCodec.hexToHsv(activeHex)
  );

  useEffect(() => {
    setHexInput(activeHex);
    setHsv(ColorHexCodec.hexToHsv(activeHex));
  }, [selectedSlot, activeHex]);

  // Live full-app preview as the user edits any color or opacity slider
  useEffect(() => {
    const exists = currentSettingsSnapshot.customColorSchemes.some((s) => s.id === draft.id);
    const previewSchemes = exists
      ? currentSettingsSnapshot.customColorSchemes.map((s) => (s.id === draft.id ? draft : s))
      : [draft, ...currentSettingsSnapshot.customColorSchemes];
    setSettingsPreview({
      ...currentSettingsSnapshot,
      customColorSchemes: previewSchemes,
      activeCustomSchemeId: draft.id,
    });
  }, [draft, currentSettingsSnapshot, setSettingsPreview]);

  useEffect(() => {
    return () => {
      setSettingsPreview(null);
    };
  }, [setSettingsPreview]);

  const applyHsv = (h: number, s: number, v: number) => {
    setHsv([h, s, v]);
    const nextHex = ColorHexCodec.hsvToHex(h, s, v);
    setHexInput(nextHex);
    setDraft((prev) => ({ ...prev, [selectedSlot]: nextHex }));
  };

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

  const cardAlpha = Math.max(55, Math.min(100, draft.cardOpacityPct)) / 100;
  const navAlpha = Math.max(55, Math.min(100, draft.navOpacityPct)) / 100;
  const headerTextColor =
    ColorHexCodec.relativeLuminance(draft.primaryHex) > 0.68 ? '#1D2B3A' : '#FFFFFF';

  const modalContent = (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isEditingExisting ? 'Edit Color Scheme' : 'Create Custom Color Scheme'}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onDismiss();
        }
      }}
      className="fixed inset-0 z-[90] flex items-center justify-center bg-black/65 p-3 sm:p-4 backdrop-blur-xs overscroll-none"
    >
      <div
        className="flex max-h-[90dvh] w-full max-w-xl flex-col overflow-hidden rounded-2xl p-4 sm:p-5 shadow-2xl overscroll-contain"
        style={{
          backgroundColor: palette.surface,
          border: `1.5px solid ${palette.outline}`,
          color: palette.textPrimary,
        }}
      >
        <div className="flex items-start justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <h2 className="text-base sm:text-lg font-extrabold">
              {isEditingExisting ? 'Edit Color Scheme' : 'Create Custom Color Scheme'}
            </h2>
            <p className="mt-0.5 text-xs" style={{ color: palette.textMuted }}>
              Preview stays pinned below while you tune colors, contrast, and opacity.
            </p>
          </div>
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Close color scheme editor"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition-colors hover:bg-white/10 cursor-pointer"
            style={{
              borderColor: palette.outlineSubtle,
              color: palette.textMuted,
            }}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Pinned Live Mini App Preview (always visible while scrolling controls) */}
        <div
          className="mt-3 shrink-0 overflow-hidden rounded-xl border"
          style={{ backgroundColor: draft.backgroundHex, borderColor: draft.outlineHex }}
        >
          <div
            className="flex items-center justify-between px-3 py-1.5"
            style={{
              background: `linear-gradient(90deg, ${ColorHexCodec.hexWithAlpha(
                draft.primaryHex,
                Math.min(0.96, navAlpha + 0.05)
              )}, ${ColorHexCodec.hexWithAlpha(draft.secondaryHex, navAlpha)})`,
              color: headerTextColor,
            }}
          >
            <span className="truncate text-xs font-extrabold">
              {draft.name.trim() || 'Custom Color Scheme'}
            </span>
            <span className="text-[10px] font-bold opacity-85">
              {draft.isDark ? 'DARK' : 'LIGHT'}
            </span>
          </div>
          <div className="p-2">
            <div
              className="rounded-lg border p-2"
              style={{
                backgroundColor: ColorHexCodec.hexWithAlpha(draft.surfaceHex, cardAlpha),
                borderColor: ColorHexCodec.hexWithAlpha(draft.outlineHex, 0.7),
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs font-extrabold truncate" style={{ color: draft.textPrimaryHex }}>
                    Live Card Surface Preview
                  </div>
                  <div className="mt-0.5 text-[11px] truncate" style={{ color: draft.textMutedHex }}>
                    Muted subtitle &amp; line-item preview text
                  </div>
                </div>
                <div className="flex shrink-0 gap-1.5">
                  <span
                    className="rounded-md px-2 py-1 text-[10px] font-bold text-white"
                    style={{ backgroundColor: draft.primaryHex }}
                  >
                    Primary
                  </span>
                  <span
                    className="rounded-md px-2 py-1 text-[10px] font-bold text-white"
                    style={{ backgroundColor: draft.accentHex }}
                  >
                    Accent
                  </span>
                </div>
              </div>
            </div>
          </div>
          <div
            className="flex justify-between border-t px-3 py-1 text-[10px] font-bold"
            style={{
              backgroundColor: ColorHexCodec.hexWithAlpha(draft.surfaceHex, navAlpha),
              borderColor: ColorHexCodec.hexWithAlpha(draft.outlineHex, 0.4),
            }}
          >
            <span style={{ color: draft.primaryHex }}>Home</span>
            <span style={{ color: draft.textMutedHex }}>Estimate</span>
            <span style={{ color: draft.textMutedHex }}>Proposals</span>
            <span style={{ color: draft.textMutedHex }}>Price Book</span>
          </div>
        </div>

        <div className="mt-3 flex-1 min-h-0 overflow-y-auto overscroll-contain touch-pan-y pr-1 flex flex-col gap-3.5">
          <ThdrTextField
            label="Color Scheme Name"
            value={draft.name}
            onChange={(v) => setDraft({ ...draft, name: v })}
            placeholder="e.g. Custom Slate Studio"
          />

          {/* Base Mode & Starter Templates */}
          <div>
            <div className="mb-1.5 text-xs font-bold" style={{ color: palette.textMuted }}>
              Base Mode &amp; Starter Templates
            </div>
            <div className="flex flex-wrap gap-1.5">
              <SelectablePill
                text="Light Base"
                selected={!draft.isDark}
                onClick={() => setDraft({ ...draft, isDark: false })}
              />
              <SelectablePill
                text="Dark Base"
                selected={draft.isDark}
                onClick={() => setDraft({ ...draft, isDark: true })}
              />
              <SelectablePill
                text="Load Active"
                selected={false}
                onClick={() =>
                  setDraft(
                    createStarterSchemeFromSettings(
                      currentSettingsSnapshot,
                      draft.id,
                      draft.name.trim() || 'Custom Studio'
                    )
                  )
                }
              />
              <SelectablePill
                text="House DR Light"
                selected={false}
                onClick={() =>
                  setDraft({
                    ...draft,
                    isDark: false,
                    primaryHex: '#2F5D8A',
                    secondaryHex: '#5E8FB9',
                    accentHex: '#F5832B',
                    backgroundHex: '#E6E7EA',
                    surfaceHex: '#FFFFFF',
                    textPrimaryHex: '#1D2B3A',
                    textMutedHex: '#4A4A4A',
                    outlineHex: '#5E8FB9',
                    cardOpacityPct: 86,
                    navOpacityPct: 85,
                  })
                }
              />
              <SelectablePill
                text="Blueprint Dark"
                selected={false}
                onClick={() =>
                  setDraft({
                    ...draft,
                    isDark: true,
                    primaryHex: '#2F5D8A',
                    secondaryHex: '#5E8FB9',
                    accentHex: '#F5832B',
                    backgroundHex: '#1B334D',
                    surfaceHex: '#233F5E',
                    textPrimaryHex: '#FFFFFF',
                    textMutedHex: '#CDE3F5',
                    outlineHex: '#5E8FB9',
                    cardOpacityPct: 85,
                    navOpacityPct: 85,
                  })
                }
              />
            </div>
          </div>

          {/* Color Slot Selector */}
          <div>
            <div className="mb-1.5 text-xs font-bold" style={{ color: palette.textMuted }}>
              Select Color Channel to Edit
            </div>
            <div className="flex flex-wrap gap-1.5">
              {SCHEME_COLOR_SLOTS.map((slot) => {
                const selected = selectedSlot === slot.key;
                return (
                  <button
                    key={slot.key}
                    type="button"
                    onClick={() => setSelectedSlot(slot.key)}
                    className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-xs font-bold cursor-pointer"
                    style={{
                      backgroundColor: selected ? palette.primary : palette.surfaceVariant,
                      borderColor: selected ? palette.brandHighlight : palette.outline,
                      color: selected ? '#FFFFFF' : palette.textPrimary,
                    }}
                  >
                    <span
                      className="h-3.5 w-3.5 rounded-full border border-white/80"
                      style={{ backgroundColor: draft[slot.key] }}
                    />
                    <span>{slot.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Curated Swatches + HSV + Hex */}
          <ThdrSubCard>
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold">
                Editing:{' '}
                {SCHEME_COLOR_SLOTS.find((s) => s.key === selectedSlot)?.label}
              </span>
              <span className="inline-flex items-center gap-1.5 text-xs font-mono-num font-bold">
                <span
                  className="h-4 w-4 rounded-full border"
                  style={{ backgroundColor: activeHex, borderColor: palette.outline }}
                />
                {activeHex}
              </span>
            </div>

            <div className="mt-2.5 flex flex-wrap gap-2">
              {CURATED_SWATCH_HEXES.map((swatch) => {
                const isCur = swatch.toLowerCase() === activeHex.toLowerCase();
                return (
                  <button
                    key={swatch}
                    type="button"
                    onClick={() => setDraft({ ...draft, [selectedSlot]: swatch })}
                    className="h-7 w-7 rounded-full cursor-pointer transition-transform active:scale-90"
                    style={{
                      backgroundColor: swatch,
                      border: `${isCur ? '2.5px' : '1px'} solid ${
                        isCur ? palette.accent : palette.outline
                      }`,
                    }}
                    title={swatch}
                  />
                );
              })}
            </div>

            <div className="mt-3 space-y-2 text-xs">
              <label className="block">
                <span style={{ color: palette.textMuted }}>
                  Hue ({Math.round(hsv[0])}°)
                </span>
                <input
                  type="range"
                  min={0}
                  max={360}
                  value={hsv[0]}
                  onChange={(e) => applyHsv(Number(e.target.value), hsv[1], hsv[2])}
                  className="w-full accent-orange-500 touch-pan-x"
                />
              </label>
              <label className="block">
                <span style={{ color: palette.textMuted }}>
                  Saturation ({Math.round(hsv[1] * 100)}%)
                </span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={Math.round(hsv[1] * 100)}
                  onChange={(e) => applyHsv(hsv[0], Number(e.target.value) / 100, hsv[2])}
                  className="w-full accent-orange-500 touch-pan-x"
                />
              </label>
              <label className="block">
                <span style={{ color: palette.textMuted }}>
                  Brightness ({Math.round(hsv[2] * 100)}%)
                </span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={Math.round(hsv[2] * 100)}
                  onChange={(e) => applyHsv(hsv[0], hsv[1], Number(e.target.value) / 100)}
                  className="w-full accent-orange-500 touch-pan-x"
                />
              </label>
            </div>

            <div className="mt-3">
              <ThdrTextField
                label="Hex Color (#RRGGBB)"
                value={hexInput}
                onChange={(raw) => {
                  setHexInput(raw);
                  if (ColorHexCodec.isValidHex(raw)) {
                    const norm = ColorHexCodec.normalizeHex(raw, activeHex);
                    setDraft({ ...draft, [selectedSlot]: norm });
                  }
                }}
                placeholder="#2F5D8A"
              />
            </div>
          </ThdrSubCard>

          {/* Translucency Sliders */}
          <ThdrSubCard>
            <div className="space-y-3 text-xs">
              <label className="block">
                <span className="font-bold">
                  Card &amp; Box Opacity: {draft.cardOpacityPct}%
                </span>
                <input
                  type="range"
                  min={55}
                  max={100}
                  value={draft.cardOpacityPct}
                  onChange={(e) =>
                    setDraft({ ...draft, cardOpacityPct: Number(e.target.value) })
                  }
                  className="mt-1 w-full accent-orange-500 touch-pan-x"
                />
              </label>
              <label className="block">
                <span className="font-bold">
                  Navigation Tabs &amp; Header Opacity: {draft.navOpacityPct}%
                </span>
                <input
                  type="range"
                  min={55}
                  max={100}
                  value={draft.navOpacityPct}
                  onChange={(e) =>
                    setDraft({ ...draft, navOpacityPct: Number(e.target.value) })
                  }
                  className="mt-1 w-full accent-orange-500 touch-pan-x"
                />
              </label>
            </div>
          </ThdrSubCard>
        </div>

        <div className="mt-3 shrink-0 grid grid-cols-2 gap-2.5 pt-2.5 border-t" style={{ borderColor: palette.outlineSubtle }}>
          <ThdrSecondaryButton onClick={onDismiss}>Cancel</ThdrSecondaryButton>
          <ThdrPrimaryButton
            orangeAccent
            onClick={() =>
              onSave({
                ...draft,
                name: draft.name.trim() || 'Custom Scheme',
              })
            }
          >
            Save &amp; Apply
          </ThdrPrimaryButton>
        </div>
      </div>
    </div>
  );

  if (typeof document === 'undefined') return modalContent;
  return createPortal(modalContent, document.body);
};
