import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Download,
  Lock,
  RefreshCw,
  RotateCcw,
  Save,
  Settings,
  Upload,
} from 'lucide-react';
import { useEstimator } from '../context/EstimatorContext';
import {
  ConfirmActionDialog,
  SelectablePill,
  ThdrCard,
  ThdrDangerButton,
  ThdrNumberField,
  ThdrPrimaryButton,
  ThdrSecondaryButton,
  ThdrSwitchRow,
  ThdrTextField,
} from '../components/CommonComponents';
import {
  CustomColorSchemeEditorDialog,
  CustomColorSchemesSection,
} from '../components/CustomColorSchemeEditor';
import {
  BrandingImagesStudioSection,
  PdfCustomizerSection,
} from '../components/SettingsCustomizationsSections';
import {
  APP_ACCENT_COLOR_META,
  APP_THEME_PRESET_META,
  AppAccentColor,
  AppSettings,
  AppThemePreset,
  ColorHexCodec,
  CustomColorScheme,
  EstimateSide,
  createStarterSchemeFromSettings,
} from '../types/models';
import {
  downloadTextFile,
  readFileAsText,
  sanitizeCustomColorScheme,
} from '../domain/codec';

export const SettingsScreen: React.FC<{ embedded?: boolean }> = ({ embedded = false }) => {
  const {
    settings,
    palette,
    setSettingsPreview,
    saveSettings,
    resetSettingsToDefaults,
    exportSettingsJson,
    importSettingsJson,
    refreshAppState,
    setRoute,
    showSnackbar,
  } = useEstimator();

  const [draft, setDraft] = useState<AppSettings>(settings);
  const [saving, setSaving] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [editingScheme, setEditingScheme] = useState<{
    scheme: CustomColorScheme;
    isExisting: boolean;
  } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const settingsImportRef = useRef<HTMLInputElement | null>(null);
  const schemeImportRef = useRef<HTMLInputElement | null>(null);
  const ownsPreviewRef = useRef(false);

  useEffect(() => {
    setDraft(settings);
  }, [settings]);

  const hasUnsaved = useMemo(
    () => JSON.stringify(draft) !== JSON.stringify(settings),
    [draft, settings]
  );

  // Live in-app preview for every change (colors, themes, logos, backdrop, opacity, text scale, etc.)
  useEffect(() => {
    if (editingScheme) return;
    if (hasUnsaved) {
      ownsPreviewRef.current = true;
      setSettingsPreview(draft);
    } else if (ownsPreviewRef.current) {
      ownsPreviewRef.current = false;
      setSettingsPreview(null);
    }
  }, [draft, hasUnsaved, editingScheme, setSettingsPreview]);

  useEffect(() => {
    return () => {
      if (ownsPreviewRef.current) {
        ownsPreviewRef.current = false;
        setSettingsPreview(null);
      }
    };
  }, [setSettingsPreview]);

  const patch = (next: Partial<AppSettings>) =>
    setDraft((prev) => ({ ...prev, ...next }));

  // Apply live immediately AND persist to local + Cloud for one-click personalization toggles/picks
  const applyAndSave = async (nextPatch: Partial<AppSettings>) => {
    const merged: AppSettings = { ...draft, ...nextPatch };
    setDraft(merged);
    setSaving(true);
    try {
      const ok = await saveSettings(merged);
      if (ok) {
        setSettingsPreview(null);
      }
    } finally {
      setSaving(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const ok = await saveSettings(draft);
      if (ok) {
        setSettingsPreview(null);
      }
    } finally {
      setSaving(false);
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      setSettingsPreview(null);
      await refreshAppState();
    } finally {
      setRefreshing(false);
    }
  };

  const handleDiscard = () => {
    setDraft(settings);
    setSettingsPreview(null);
    showSnackbar('Discarded unsaved changes & restored saved preview');
  };

  const handleExportSettings = () => {
    const json = exportSettingsJson();
    downloadTextFile('thdr-settings-backup.json', json);
    showSnackbar('Downloaded Settings & Customizations backup');
  };

  const handleImportSettings = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await readFileAsText(file);
      await importSettingsJson(text);
    } catch {
      showSnackbar('Invalid Settings backup JSON file.');
    }
  };

  const handleImportScheme = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await readFileAsText(file);
      const parsed = JSON.parse(text);
      const clean = sanitizeCustomColorScheme(parsed, `scheme_${Date.now()}`);
      const nextSchemes = [clean, ...draft.customColorSchemes.filter((s) => s.id !== clean.id)];
      const nextSettings: AppSettings = {
        ...draft,
        customColorSchemes: nextSchemes,
        activeCustomSchemeId: clean.id,
      };
      setDraft(nextSettings);
      const ok = await saveSettings(nextSettings, { silent: true });
      if (ok) {
        showSnackbar(`Imported & applied scheme "${clean.name}"`);
      }
    } catch {
      showSnackbar('Could not parse custom color scheme JSON.');
    }
  };

  return (
    <div
      className={`mx-auto flex w-full max-w-5xl flex-col gap-4 px-3 py-4 sm:px-5 ${
        embedded ? 'pb-8' : 'pb-32 md:pb-24'
      }`}
    >
      {/* Header + Save / Refresh / Backup / Restore */}
      <ThdrCard>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Settings className="h-6 w-6 shrink-0" style={{ color: palette.brandHighlight }} />
            <div>
              <h1 className="text-xl sm:text-2xl font-extrabold">
                Settings &amp; Personalization
              </h1>
              <p className="text-xs sm:text-sm" style={{ color: palette.textMuted }}>
                All color, theme, logo, backdrop, and layout changes preview live across the app.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <ThdrSecondaryButton
              className="!min-h-[38px] !px-3 !text-xs"
              disabled={refreshing}
              onClick={() => void handleRefresh()}
            >
              <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              <span>{refreshing ? 'Refreshing...' : 'Refresh'}</span>
            </ThdrSecondaryButton>
            <ThdrPrimaryButton
              orangeAccent
              className="!min-h-[38px] !px-4 !text-xs"
              disabled={saving}
              onClick={() => void handleSave()}
            >
              <Save className="h-3.5 w-3.5" />
              <span>{saving ? 'Saving...' : 'Save Settings'}</span>
            </ThdrPrimaryButton>
            <ThdrSecondaryButton
              className="!min-h-[38px] !px-3 !text-xs"
              onClick={handleExportSettings}
            >
              <Download className="h-3.5 w-3.5" />
              <span>Export Backup</span>
            </ThdrSecondaryButton>
            <ThdrSecondaryButton
              className="!min-h-[38px] !px-3 !text-xs"
              onClick={() => settingsImportRef.current?.click()}
            >
              <Upload className="h-3.5 w-3.5" />
              <span>Restore Backup</span>
            </ThdrSecondaryButton>
            <input
              ref={settingsImportRef}
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={handleImportSettings}
            />
            <input
              ref={schemeImportRef}
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={handleImportScheme}
            />
          </div>
        </div>
      </ThdrCard>

      {/* 1. Company & Contact Info */}
      <ThdrCard>
        <h2 className="text-base font-extrabold">1. Company &amp; Contact Information</h2>
        <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
          <ThdrTextField
            label="Company / App Display Name"
            value={draft.companyName}
            onChange={(v) => patch({ companyName: v })}
          />
          <ThdrTextField
            label="Company Tagline"
            value={draft.companyTagline}
            onChange={(v) => patch({ companyTagline: v })}
          />
          <ThdrTextField
            label="Phone Number"
            value={draft.companyPhone}
            onChange={(v) => patch({ companyPhone: v })}
            placeholder="(555) 123-4567"
          />
          <ThdrTextField
            label="Email Address"
            value={draft.companyEmail}
            onChange={(v) => patch({ companyEmail: v })}
            placeholder="estimates@thehousedrcny.com"
          />
          <ThdrTextField
            label="Business Address"
            value={draft.companyAddress}
            onChange={(v) => patch({ companyAddress: v })}
          />
          <ThdrTextField
            label="Contractor License #"
            value={draft.companyLicense}
            onChange={(v) => patch({ companyLicense: v })}
          />
        </div>
      </ThdrCard>

      {/* 2. Pre-Positioned Images & Logos */}
      <BrandingImagesStudioSection draft={draft} onChange={patch} />

      {/* 3. Theme, Custom Color Schemes, Accents & Display */}
      <ThdrCard>
        <h2 className="text-base font-extrabold">3. Theme, Custom Color Schemes &amp; Display</h2>
        <div className="mt-3 flex flex-col gap-3.5">
          <CustomColorSchemesSection
            schemes={draft.customColorSchemes}
            activeCustomSchemeId={draft.activeCustomSchemeId}
            onCreateScheme={() =>
              setEditingScheme({
                scheme: createStarterSchemeFromSettings(
                  draft,
                  `scheme_${Date.now()}`,
                  `Custom Scheme ${draft.customColorSchemes.length + 1}`
                ),
                isExisting: false,
              })
            }
            onImportScheme={() => schemeImportRef.current?.click()}
            onApplyScheme={(scheme) => {
              void applyAndSave({ activeCustomSchemeId: scheme.id });
            }}
            onEditScheme={(scheme) =>
              setEditingScheme({ scheme, isExisting: true })
            }
            onDuplicateScheme={(scheme) => {
              const copy: CustomColorScheme = {
                ...scheme,
                id: `scheme_${Date.now()}`,
                name: `${scheme.name} Copy`,
              };
              const next = {
                ...draft,
                customColorSchemes: [copy, ...draft.customColorSchemes],
              };
              setDraft(next);
              void saveSettings(next, { silent: true }).then((ok) => {
                if (ok) showSnackbar(`Duplicated "${scheme.name}"`);
              });
            }}
            onExportScheme={(scheme) => {
              downloadTextFile(
                `${scheme.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.json`,
                JSON.stringify(scheme, null, 2)
              );
              showSnackbar(`Exported scheme "${scheme.name}"`);
            }}
            onDeleteScheme={(scheme) => {
              const next: AppSettings = {
                ...draft,
                customColorSchemes: draft.customColorSchemes.filter(
                  (s) => s.id !== scheme.id
                ),
                activeCustomSchemeId:
                  draft.activeCustomSchemeId === scheme.id
                    ? ''
                    : draft.activeCustomSchemeId,
              };
              setDraft(next);
              void saveSettings(next, { silent: true }).then((ok) => {
                if (ok) showSnackbar(`Deleted "${scheme.name}"`);
              });
            }}
          />

          {/* Built-in Theme Presets */}
          <div>
            <div className="mb-1.5 text-xs font-bold" style={{ color: palette.textMuted }}>
              Built-In Theme Presets
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {Object.values(AppThemePreset).map((preset) => {
                const meta = APP_THEME_PRESET_META[preset];
                const isSelected =
                  !draft.activeCustomSchemeId && draft.themePreset === preset;
                return (
                  <button
                    key={preset}
                    type="button"
                    onClick={() =>
                      void applyAndSave({ themePreset: preset, activeCustomSchemeId: '' })
                    }
                    className="rounded-xl p-3 text-left transition-all cursor-pointer"
                    style={{
                      backgroundColor: isSelected
                        ? ColorHexCodec.hexWithAlpha(palette.primary, 0.24)
                        : ColorHexCodec.hexWithAlpha(palette.surfaceVariant, 0.8),
                      border: `${isSelected ? '2px' : '1px'} solid ${
                        isSelected ? palette.accent : palette.outlineSubtle
                      }`,
                    }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-extrabold">{meta.label}</span>
                      <span
                        className="text-[10px] font-bold uppercase"
                        style={{ color: palette.brandHighlight }}
                      >
                        {isSelected ? 'ACTIVE · ' : ''}
                        {meta.isDark ? 'Dark' : 'Light'}
                      </span>
                    </div>
                    <div className="mt-0.5 text-xs" style={{ color: palette.textMuted }}>
                      {meta.description}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Accent Color */}
          <div>
            <div className="mb-1.5 text-xs font-bold" style={{ color: palette.textMuted }}>
              Accent Highlight Color
            </div>
            <div className="flex flex-wrap gap-2">
              {Object.values(AppAccentColor).map((acc) => {
                const meta = APP_ACCENT_COLOR_META[acc];
                return (
                  <SelectablePill
                    key={acc}
                    text={meta.label}
                    selected={!draft.activeCustomSchemeId && draft.accentColor === acc}
                    accentWhenSelected
                    onClick={() =>
                      void applyAndSave({ accentColor: acc, activeCustomSchemeId: '' })
                    }
                  />
                );
              })}
            </div>
          </div>

          {/* Display Toggles */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <ThdrSwitchRow
              label="Show Blueprint Backdrop"
              description="Render architectural blueprint artwork behind workspace cards."
              checked={draft.showBlueprintBackdrop}
              onChange={(v) => void applyAndSave({ showBlueprintBackdrop: v })}
            />
            <ThdrSwitchRow
              label="Large Field Text (1.12×)"
              description="Increase text scale for outdoor / jobsite readability."
              checked={draft.largeFieldText}
              onChange={(v) => void applyAndSave({ largeFieldText: v })}
            />
            <ThdrSwitchRow
              label="Show Internal Cost & Gross Profit"
              description="Display estimated labor job cost and profit in Estimator summary."
              checked={draft.showInternalCostProfit}
              onChange={(v) => void applyAndSave({ showInternalCostProfit: v })}
            />
          </div>
        </div>
      </ThdrCard>

      {/* 4. Complete PDF Customizer */}
      <PdfCustomizerSection draft={draft} onChange={patch} />

      {/* 5. Pricing & Estimate Defaults */}
      <ThdrCard>
        <h2 className="text-base font-extrabold">5. Pricing &amp; Estimate Defaults</h2>
        <div className="mt-3 grid grid-cols-1 sm:grid-cols-3 gap-3">
          <ThdrNumberField
            label="Default Hourly Rate"
            value={draft.defaultHourlyRate}
            onChange={(v) => patch({ defaultHourlyRate: v })}
          />
          <ThdrNumberField
            label="Default Tax (%)"
            value={draft.defaultTaxPercent}
            onChange={(v) => patch({ defaultTaxPercent: v })}
          />
          <ThdrTextField
            label="Currency Symbol"
            value={draft.currencySymbol}
            onChange={(v) => patch({ currencySymbol: v || '$' })}
          />
        </div>
        <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
          <ThdrNumberField
            label="Full Renovation Low Rate ($/SF)"
            value={draft.renovationLowPerSqFt}
            onChange={(v) => patch({ renovationLowPerSqFt: v })}
          />
          <ThdrNumberField
            label="Full Renovation High Rate ($/SF)"
            value={draft.renovationHighPerSqFt}
            onChange={(v) => patch({ renovationHighPerSqFt: v })}
          />
        </div>
        <div className="mt-3">
          <div className="mb-1.5 text-xs font-bold" style={{ color: palette.textMuted }}>
            Default Estimate Side
          </div>
          <div className="flex gap-2">
            <SelectablePill
              text="INTERIOR"
              selected={draft.defaultEstimateSide === EstimateSide.INTERIOR}
              onClick={() => patch({ defaultEstimateSide: EstimateSide.INTERIOR })}
            />
            <SelectablePill
              text="EXTERIOR"
              selected={draft.defaultEstimateSide === EstimateSide.EXTERIOR}
              accentWhenSelected
              onClick={() => patch({ defaultEstimateSide: EstimateSide.EXTERIOR })}
            />
          </div>
        </div>
      </ThdrCard>

      {/* 6. Optional Contractor Material Allowances & Coverage */}
      <ThdrCard>
        <h2 className="text-base font-extrabold">6. Optional Contractor Material Allowances &amp; Coverage</h2>
        <p className="mt-1 text-xs" style={{ color: palette.textMuted }}>
          Measured quantities default to 0% automatic waste. Add an optional contractor-controlled
          purchasing allowance below only when desired for material takeoffs.
        </p>
        <div className="mt-3 grid grid-cols-2 sm:grid-cols-3 gap-3">
          <ThdrNumberField
            label="Flooring Allowance (%)"
            value={draft.defaultFlooringWastePct}
            allowDecimal={false}
            step="1"
            onChange={(v) => patch({ defaultFlooringWastePct: Math.floor(v) })}
          />
          <ThdrNumberField
            label="Paint Allowance (%)"
            value={draft.defaultPaintWastePct}
            allowDecimal={false}
            step="1"
            onChange={(v) => patch({ defaultPaintWastePct: Math.floor(v) })}
          />
          <ThdrNumberField
            label="Drywall Allowance (%)"
            value={draft.defaultDrywallWastePct}
            allowDecimal={false}
            step="1"
            onChange={(v) => patch({ defaultDrywallWastePct: Math.floor(v) })}
          />
          <ThdrNumberField
            label="Tile Allowance (%)"
            value={draft.defaultTileWastePct}
            allowDecimal={false}
            step="1"
            onChange={(v) => patch({ defaultTileWastePct: Math.floor(v) })}
          />
          <ThdrNumberField
            label="Roofing Allowance (%)"
            value={draft.defaultRoofingWastePct}
            allowDecimal={false}
            step="1"
            onChange={(v) => patch({ defaultRoofingWastePct: Math.floor(v) })}
          />
          <ThdrNumberField
            label="Paint Coverage (SF/gal)"
            value={draft.paintCoverageSqFtPerGal}
            onChange={(v) => patch({ paintCoverageSqFtPerGal: v })}
          />
        </div>
      </ThdrCard>

      {/* 7. Proposal Terms & Deposit Defaults */}
      <ThdrCard>
        <h2 className="text-base font-extrabold">7. Proposal Terms &amp; Deposit Defaults</h2>
        <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
          <ThdrNumberField
            label="Default Validity (days)"
            value={draft.defaultProposalValidDays}
            allowDecimal={false}
            step="1"
            onChange={(v) => patch({ defaultProposalValidDays: Math.floor(v) })}
          />
          <ThdrNumberField
            label="Default Deposit (%)"
            value={draft.defaultProposalDepositPct}
            onChange={(v) => patch({ defaultProposalDepositPct: v })}
          />
        </div>
        <div className="mt-3">
          <ThdrTextField
            label="Default Proposal Terms"
            value={draft.defaultProposalTerms}
            onChange={(v) => patch({ defaultProposalTerms: v })}
            multiline
            rows={3}
          />
        </div>
        <div className="mt-3">
          <ThdrSwitchRow
            label="Include Signature Block on Proposals"
            checked={draft.includeSignatureBlockOnProposal}
            onChange={(v) => patch({ includeSignatureBlockOnProposal: v })}
          />
        </div>
      </ThdrCard>

      {/* 8. Privacy Policy & Reset Controls */}
      <ThdrCard>
        <h2 className="text-base font-extrabold">8. Privacy Policy &amp; Data Controls</h2>
        <div className="mt-3 flex flex-col gap-3">
          <ThdrTextField
            label="Published Privacy Policy HTTPS URL (optional)"
            value={draft.privacyPolicyUrl}
            onChange={(v) => patch({ privacyPolicyUrl: v })}
            placeholder="https://yourdomain.com/privacy-policy"
          />
          <div className="flex flex-wrap gap-2.5">
            <ThdrSecondaryButton onClick={() => setRoute('privacy_policy')}>
              <Lock className="h-4 w-4" />
              <span>View In-App Privacy Policy</span>
            </ThdrSecondaryButton>
            <ThdrDangerButton onClick={() => setConfirmReset(true)}>
              <RotateCcw className="h-4 w-4" />
              <span>Reset All Settings to Defaults</span>
            </ThdrDangerButton>
          </div>
        </div>
      </ThdrCard>

      {/* Sticky / Floating Bottom Action Bar */}
      <div
        className={
          embedded
            ? 'sticky bottom-3 z-30 pt-2'
            : 'fixed bottom-16 md:bottom-4 left-0 right-0 z-30 px-3 sm:px-6 pointer-events-none'
        }
      >
        <div
          className="pointer-events-auto mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-2 rounded-2xl px-4 py-2.5 shadow-xl backdrop-blur-md"
          style={{
            backgroundColor: ColorHexCodec.hexWithAlpha(palette.surface, 0.96),
            border: `1.5px solid ${hasUnsaved ? palette.accent : palette.outline}`,
          }}
        >
          <div className="text-xs font-extrabold">
            {hasUnsaved ? (
              <span style={{ color: palette.accent }}>
                Live Preview Active · Unsaved changes
              </span>
            ) : (
              <span style={{ color: palette.textMuted }}>All settings saved</span>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <ThdrSecondaryButton
              className="!min-h-[36px] !px-3 !text-xs"
              disabled={refreshing}
              onClick={() => void handleRefresh()}
            >
              <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              <span>{refreshing ? 'Refreshing...' : 'Refresh'}</span>
            </ThdrSecondaryButton>
            {hasUnsaved && (
              <ThdrSecondaryButton
                className="!min-h-[36px] !px-3 !text-xs"
                onClick={handleDiscard}
              >
                Discard
              </ThdrSecondaryButton>
            )}
            <ThdrPrimaryButton
              orangeAccent
              className="!min-h-[36px] !px-4 !text-xs"
              disabled={saving}
              onClick={() => void handleSave()}
            >
              <Save className="h-3.5 w-3.5" />
              <span>{saving ? 'Saving...' : 'Save Settings'}</span>
            </ThdrPrimaryButton>
          </div>
        </div>
      </div>

      {/* Custom Color Scheme Editor Modal */}
      {editingScheme && (
        <CustomColorSchemeEditorDialog
          initialScheme={editingScheme.scheme}
          isEditingExisting={editingScheme.isExisting}
          currentSettingsSnapshot={draft}
          onSave={(saved) => {
            const exists = draft.customColorSchemes.some((s) => s.id === saved.id);
            const list = exists
              ? draft.customColorSchemes.map((s) => (s.id === saved.id ? saved : s))
              : [saved, ...draft.customColorSchemes];
            const next: AppSettings = {
              ...draft,
              customColorSchemes: list,
              activeCustomSchemeId: saved.id,
            };
            setDraft(next);
            setEditingScheme(null);
            void saveSettings(next, { silent: true }).then((ok) => {
              if (ok) {
                setSettingsPreview(null);
                showSnackbar(`Saved & applied color scheme "${saved.name}"`);
              }
            });
          }}
          onDismiss={() => setEditingScheme(null)}
        />
      )}

      {confirmReset && (
        <ConfirmActionDialog
          title="Reset Settings to Defaults?"
          message="Restore all House DR branding, theme, waste, and PDF settings back to factory defaults?"
          confirmText="Reset Defaults"
          onConfirm={() => {
            setSettingsPreview(null);
            void resetSettingsToDefaults();
          }}
          onDismiss={() => setConfirmReset(false)}
        />
      )}
    </div>
  );
};
