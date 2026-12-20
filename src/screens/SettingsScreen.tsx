import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Building2,
  Database,
  Download,
  FileText,
  Image as ImageIcon,
  ImagePlus,
  Lock,
  Palette,
  RefreshCw,
  RotateCcw,
  Save,
  Settings,
  Sliders,
  Sparkles,
  Upload,
} from 'lucide-react';
import { useEstimator } from '../context/EstimatorContext';
import { useCloudPlatform } from '../context/CloudPlatformContext';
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
  LiveSettingsPreviewCard,
  PreviewHighlightSlot,
  PreviewSurface,
} from '../components/LiveSettingsPreviewCard';
import {
  APP_ACCENT_COLOR_META,
  APP_THEME_PRESET_META,
  AppAccentColor,
  AppSettings,
  AppThemePreset,
  BACKGROUND_STYLE_META,
  BackgroundStyle,
  ColorHexCodec,
  CustomColorScheme,
  EstimateSide,
  applyPatchToActiveTheme,
  createStarterSchemeFromSettings,
  getActiveCustomScheme,
  getActiveThemeKey,
  getStarterBundleForPreset,
  resetActiveThemeToStarter,
  switchSelectedTheme,
} from '../types/models';
import {
  buildSchemeBackgroundVisual,
  getElectricTabStyle,
  paletteFor,
  resolveEffectiveBackgroundStyle,
} from '../theme/palette';
import {
  ARCHITECT_REDLINE_BACKDROP,
  DEFAULT_BRAND_BACKGROUND,
} from '../domain/brandDefaults';
import { downloadTextFile, readFileAsText } from '../domain/codec';
import {
  exportActiveThemePackage,
  extractThemeFromImageFile,
  parseUploadedThemeJson,
} from '../domain/themeUpload';

type SettingsTabId = 'studio' | 'company' | 'backup';
type StudioLayerId = 'colors' | 'artwork' | 'pdf';

const SETTINGS_TABS: Array<{
  id: SettingsTabId;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>;
  defaultSurface: PreviewSurface;
  defaultHighlight: PreviewHighlightSlot;
}> = [
  {
    id: 'studio',
    label: 'Theme Studio',
    shortLabel: 'Themes',
    icon: Palette,
    defaultSurface: 'field_app',
    defaultHighlight: 'theme_colors',
  },
  {
    id: 'company',
    label: 'Company & Rates',
    shortLabel: 'Company',
    icon: Building2,
    defaultSurface: 'field_app',
    defaultHighlight: 'company_info',
  },
  {
    id: 'backup',
    label: 'Backup & Data',
    shortLabel: 'Backup',
    icon: Database,
    defaultSurface: 'field_app',
    defaultHighlight: 'none',
  },
];

const STUDIO_LAYERS: Array<{
  id: StudioLayerId;
  label: string;
  icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>;
  surface: PreviewSurface;
  highlight: PreviewHighlightSlot;
}> = [
  {
    id: 'colors',
    label: 'Colors & Display',
    icon: Sliders,
    surface: 'field_app',
    highlight: 'theme_colors',
  },
  {
    id: 'artwork',
    label: 'Artwork & Logos',
    icon: ImageIcon,
    surface: 'field_app',
    highlight: 'header_emblem',
  },
  {
    id: 'pdf',
    label: 'PDF & Proposal Look',
    icon: FileText,
    surface: 'pdf',
    highlight: 'pdf_theme',
  },
];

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
  const { publicProfile } = useCloudPlatform();

  const [draft, setDraft] = useState<AppSettings>(settings);
  const [activeTab, setActiveTab] = useState<SettingsTabId>('studio');
  const [studioLayer, setStudioLayer] = useState<StudioLayerId>('colors');
  const [previewSurface, setPreviewSurface] = useState<PreviewSurface>('field_app');
  const [highlightedSlot, setHighlightedSlot] = useState<PreviewHighlightSlot>('theme_colors');
  const [saving, setSaving] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [uploadingThemeImage, setUploadingThemeImage] = useState(false);
  const [editingScheme, setEditingScheme] = useState<{
    scheme: CustomColorScheme;
    isExisting: boolean;
  } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const settingsImportRef = useRef<HTMLInputElement | null>(null);
  const themeJsonImportRef = useRef<HTMLInputElement | null>(null);
  const themeImageUploadRef = useRef<HTMLInputElement | null>(null);
  const ownsPreviewRef = useRef(false);

  useEffect(() => {
    setDraft(settings);
  }, [settings]);

  const hasUnsaved = useMemo(
    () => JSON.stringify(draft) !== JSON.stringify(settings),
    [draft, settings]
  );

  const activeCustomScheme = useMemo(() => getActiveCustomScheme(draft), [draft]);
  const activeThemeLabel = activeCustomScheme
    ? activeCustomScheme.name
    : APP_THEME_PRESET_META[draft.themePreset]?.label ?? 'House DR Master';

  // Live system-wide preview across Owner Dashboard, Live Website, Field App & PDFs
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

  const handleSelectTab = (tabId: SettingsTabId) => {
    setActiveTab(tabId);
    const meta = SETTINGS_TABS.find((t) => t.id === tabId);
    if (meta) {
      setPreviewSurface(meta.defaultSurface);
      setHighlightedSlot(meta.defaultHighlight);
    }
  };

  const handleSelectStudioLayer = (layerId: StudioLayerId) => {
    setStudioLayer(layerId);
    const meta = STUDIO_LAYERS.find((l) => l.id === layerId);
    if (meta) {
      setPreviewSurface(meta.surface);
      setHighlightedSlot(meta.highlight);
    }
  };

  const handlePreviewCalloutClick = (slot: PreviewHighlightSlot) => {
    setHighlightedSlot(slot);
    if (
      slot === 'header_emblem' ||
      slot === 'brand_logo' ||
      slot === 'mascot' ||
      slot === 'backdrop'
    ) {
      setActiveTab('studio');
      setStudioLayer('artwork');
      setPreviewSurface('field_app');
    } else if (slot === 'theme_colors') {
      setActiveTab('studio');
      setStudioLayer('colors');
      setPreviewSurface('field_app');
    } else if (slot === 'pdf_header' || slot === 'pdf_theme' || slot === 'pdf_sections') {
      setActiveTab('studio');
      setStudioLayer('pdf');
      setPreviewSurface('pdf');
    } else if (slot === 'company_info') {
      setActiveTab('company');
      setPreviewSurface('field_app');
    }
  };

  // Global non-theme patch (company info, rates, proposal terms)
  const patchGlobal = (next: Partial<AppSettings>) =>
    setDraft((prev) => ({ ...prev, ...next }));

  // Per-theme scoped patch: writes changes onto the active theme AND snapshots them under themeOverrides[activeKey]
  const patchActiveTheme = (next: Partial<AppSettings>) =>
    setDraft((prev) => applyPatchToActiveTheme(prev, next));

  // Commit any complete next settings object immediately (system-wide + cloud)
  const commitSettings = async (nextSettings: AppSettings, toastMessage?: string) => {
    setDraft(nextSettings);
    setSaving(true);
    try {
      const ok = await saveSettings(nextSettings, { silent: Boolean(toastMessage) });
      if (ok) {
        setSettingsPreview(null);
        if (toastMessage) showSnackbar(toastMessage);
      }
    } finally {
      setSaving(false);
    }
  };

  // Apply a per-theme patch immediately and persist
  const applyAndSaveThemePatch = async (nextPatch: Partial<AppSettings>) => {
    const merged = applyPatchToActiveTheme(draft, nextPatch);
    await commitSettings(merged);
  };

  // Switch between any of the 3 starter themes or uploaded/custom themes while preserving each theme's edits
  const handleSelectTheme = async (target: {
    preset?: AppThemePreset;
    customSchemeId?: string;
    label: string;
  }) => {
    setHighlightedSlot('theme_colors');
    const switched = switchSelectedTheme(draft, {
      preset: target.preset,
      customSchemeId: target.customSchemeId,
    });
    await commitSettings(switched, `Switched system-wide theme to "${target.label}"`);
  };

  // Upload any image/artwork -> extract cohesive palette + attach as backdrop -> save as new theme & activate
  const handleUploadThemeImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadingThemeImage(true);
    try {
      const { scheme, bundle } = await extractThemeFromImageFile(file);
      const currentKey = getActiveThemeKey(draft);
      const savedCurrent = applyPatchToActiveTheme(draft, {}).themeOverrides ?? {};
      const nextKey = `custom:${scheme.id}`;
      const starter = getStarterBundleForPreset(draft.themePreset, scheme);
      const mergedBundle = { ...starter, ...bundle };
      const nextSettings: AppSettings = {
        ...draft,
        customColorSchemes: [scheme, ...draft.customColorSchemes],
        activeCustomSchemeId: scheme.id,
        ...mergedBundle,
        themeOverrides: {
          ...savedCurrent,
          [currentKey]: savedCurrent[currentKey],
          [nextKey]: mergedBundle,
        },
      };
      await commitSettings(
        nextSettings,
        `Uploaded & applied theme "${scheme.name}" across the entire platform`
      );
    } catch (err) {
      showSnackbar(
        err instanceof Error ? err.message : 'Could not build theme from uploaded image.'
      );
    } finally {
      setUploadingThemeImage(false);
    }
  };

  // Upload full .json Theme Package (colors + artwork + PDF settings) or legacy CustomColorScheme .json
  const handleUploadThemeJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await readFileAsText(file);
      const { scheme, bundle } = parseUploadedThemeJson(text);
      const savedCurrent = applyPatchToActiveTheme(draft, {}).themeOverrides ?? {};
      const nextKey = `custom:${scheme.id}`;
      const starter = getStarterBundleForPreset(draft.themePreset, scheme);
      const mergedBundle = { ...starter, ...bundle };
      const nextSettings: AppSettings = {
        ...draft,
        customColorSchemes: [
          scheme,
          ...draft.customColorSchemes.filter((s) => s.id !== scheme.id),
        ],
        activeCustomSchemeId: scheme.id,
        ...mergedBundle,
        themeOverrides: {
          ...savedCurrent,
          [nextKey]: mergedBundle,
        },
      };
      await commitSettings(
        nextSettings,
        `Uploaded & applied theme package "${scheme.name}"`
      );
    } catch {
      showSnackbar('Invalid theme file. Upload a House DR theme .json or any image.');
    }
  };

  const handleExportActiveTheme = () => {
    const { filename, json, themeName } = exportActiveThemePackage(draft);
    downloadTextFile(filename, json);
    showSnackbar(`Exported complete theme package "${themeName}"`);
  };

  const handleResetActiveTheme = async () => {
    const restored = resetActiveThemeToStarter(draft);
    await commitSettings(restored, `Reset "${activeThemeLabel}" back to its starter defaults`);
  };

  const handleSave = async () => {
    await commitSettings(draft);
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

  return (
    <div
      className={`mx-auto flex w-full max-w-6xl flex-col gap-4 px-3 py-4 sm:px-5 ${
        embedded ? 'pb-8' : 'pb-32 md:pb-24'
      }`}
    >
      {/* Hidden File Inputs */}
      <input
        ref={settingsImportRef}
        type="file"
        accept=".json,application/json"
        className="hidden"
        onChange={handleImportSettings}
      />
      <input
        ref={themeJsonImportRef}
        type="file"
        accept=".json,application/json"
        className="hidden"
        onChange={handleUploadThemeJson}
      />
      <input
        ref={themeImageUploadRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        className="hidden"
        onChange={handleUploadThemeImage}
      />

      {/* Compact Header + 3 Unified Category Tabs — scrolls naturally so cards stay unobstructed on mobile */}
      <ThdrCard>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Settings className="h-6 w-6 shrink-0" style={{ color: palette.brandHighlight }} />
            <div>
              <h1 className="text-lg sm:text-2xl font-extrabold">
                Personalization &amp; System Settings
              </h1>
              <p className="text-xs sm:text-sm" style={{ color: palette.textMuted }}>
                Every theme change updates the Owner Dashboard, Customer Website, Field App &amp;
                PDFs together.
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
          </div>
        </div>

        {/* Streamlined 3-Tab Navigation Bar */}
        <div className="mt-3.5 grid grid-cols-3 gap-2">
          {SETTINGS_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleSelectTab(tab.id)}
                className="flex items-center justify-center sm:justify-start gap-2 rounded-xl border-[1.5px] px-3 py-2.5 text-xs font-extrabold transition-all cursor-pointer"
                style={
                  active
                    ? getElectricTabStyle(palette)
                    : {
                        backgroundColor: ColorHexCodec.hexWithAlpha(palette.surfaceVariant, 0.65),
                        color: palette.textMuted,
                        borderColor: palette.outlineSubtle,
                      }
                }
              >
                <Icon
                  className="h-4 w-4 shrink-0"
                  style={{ color: active ? '#FFFFFF' : palette.brandHighlight }}
                />
                <span className="truncate sm:hidden">{tab.shortLabel}</span>
                <span className="truncate hidden sm:inline">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </ThdrCard>

      {/* Main Split Workspace: Sticky Live Preview + Unified Controls */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <div
          className={`order-1 lg:order-2 lg:col-span-5 lg:sticky z-20 ${
            embedded ? 'lg:top-[68px]' : 'lg:top-[148px]'
          }`}
        >
          <LiveSettingsPreviewCard
            draft={draft}
            palette={palette}
            publicProfile={publicProfile}
            surface={previewSurface}
            onChangeSurface={setPreviewSurface}
            highlightedSlot={highlightedSlot}
            hasUnsaved={hasUnsaved}
            onSelectCallout={handlePreviewCalloutClick}
          />
        </div>

        <div className="order-2 lg:order-1 lg:col-span-7 flex flex-col gap-4">
          {/* TAB 1: UNIFIED THEME STUDIO */}
          {activeTab === 'studio' && (
            <>
              {/* 1. Theme Library (3 Starter Themes + Theme Uploads) */}
              <ThdrCard>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div>
                    <div className="flex items-center gap-2">
                      <Sparkles className="h-5 w-5" style={{ color: palette.accent }} />
                      <h2 className="text-base font-extrabold">
                        Theme Library &amp; Uploads
                      </h2>
                    </div>
                    <p className="mt-0.5 text-xs" style={{ color: palette.textMuted }}>
                      3 starter themes ready out of the box, plus upload any image or theme package.
                      Edits save independently per selected theme.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <ThdrPrimaryButton
                      orangeAccent
                      className="!min-h-[34px] !px-3 !text-xs"
                      disabled={uploadingThemeImage}
                      onClick={() => themeImageUploadRef.current?.click()}
                    >
                      <ImagePlus className="h-3.5 w-3.5" />
                      <span>{uploadingThemeImage ? 'Extracting...' : 'Upload Theme Image'}</span>
                    </ThdrPrimaryButton>
                    <ThdrSecondaryButton
                      className="!min-h-[34px] !px-2.5 !text-xs"
                      onClick={() => themeJsonImportRef.current?.click()}
                    >
                      <Upload className="h-3.5 w-3.5" />
                      <span>Upload .JSON</span>
                    </ThdrSecondaryButton>
                  </div>
                </div>

                {/* 3 Curated Starter Themes */}
                <div className="mt-3.5">
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <span className="text-xs font-bold" style={{ color: palette.textMuted }}>
                      Starter Themes (3)
                    </span>
                    <span className="text-[11px] font-bold" style={{ color: palette.brandHighlight }}>
                      Active: {activeThemeLabel}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    {Object.values(AppThemePreset).map((preset) => {
                      const meta = APP_THEME_PRESET_META[preset];
                      const isSelected =
                        !draft.activeCustomSchemeId && draft.themePreset === preset;
                      const isRedline = preset === AppThemePreset.ARCHITECT_REDLINE;
                      const isMaster = preset === AppThemePreset.HOUSE_DR_STUDIO;
                      const hasSavedCustom = Boolean(draft.themeOverrides?.[`preset:${preset}`]);
                      const effectiveBgStyle = resolveEffectiveBackgroundStyle(draft);
                      const starterPalette = paletteFor({
                        ...draft,
                        themePreset: preset,
                        activeCustomSchemeId: '',
                        backgroundStyle: effectiveBgStyle,
                      });
                      const showStarterPhoto =
                        effectiveBgStyle === BackgroundStyle.BLUEPRINT && (isRedline || isMaster);
                      return (
                        <button
                          key={preset}
                          type="button"
                          onClick={() =>
                            void handleSelectTheme({
                              preset,
                              customSchemeId: '',
                              label: meta.label,
                            })
                          }
                          className="rounded-xl p-2.5 text-left transition-all cursor-pointer flex flex-col justify-between gap-2"
                          style={{
                            backgroundColor: isSelected
                              ? ColorHexCodec.hexWithAlpha(
                                  palette.primary,
                                  palette.isDark ? 0.28 : 0.12
                                )
                              : ColorHexCodec.hexWithAlpha(palette.surfaceVariant, 0.8),
                            border: `${isSelected ? '2px' : '1px'} solid ${
                              isSelected ? palette.accent : palette.outlineSubtle
                            }`,
                          }}
                        >
                          <div>
                            {/* Visual Mini Header Strip */}
                            <div
                              className="relative h-14 w-full overflow-hidden rounded-lg border border-black/15 mb-2"
                              style={{ backgroundColor: starterPalette.bg }}
                            >
                              {showStarterPhoto && (
                                <img
                                  src={
                                    isRedline ? ARCHITECT_REDLINE_BACKDROP : DEFAULT_BRAND_BACKGROUND
                                  }
                                  alt={meta.label}
                                  className="h-full w-full object-cover opacity-55"
                                />
                              )}
                              <div
                                className="absolute inset-0"
                                style={{ background: starterPalette.backdropGradientCss }}
                              />
                              {starterPalette.bgPatternCss !== 'none' && (
                                <div
                                  className="absolute inset-0"
                                  style={{
                                    backgroundImage: starterPalette.bgPatternCss,
                                    backgroundSize: starterPalette.bgPatternSize,
                                    backgroundRepeat: 'repeat',
                                  }}
                                />
                              )}
                              <div className="absolute top-1 left-1 flex items-center gap-1">
                                <span
                                  className="rounded px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wider text-white"
                                  style={{
                                    backgroundColor: isSelected
                                      ? palette.accent
                                      : 'rgba(7,19,41,0.78)',
                                  }}
                                >
                                  {isSelected ? 'Active' : meta.isDark ? 'Dark' : 'Light'}
                                </span>
                                {hasSavedCustom && (
                                  <span className="rounded bg-black/65 px-1.5 py-0.5 text-[9px] font-bold text-white">
                                    Edited
                                  </span>
                                )}
                              </div>
                            </div>

                            <div className="text-xs font-extrabold leading-tight">
                              {meta.label}
                            </div>
                            <div
                              className="mt-0.5 text-[11px] leading-snug line-clamp-2"
                              style={{ color: palette.textMuted }}
                            >
                              {meta.description}
                            </div>
                          </div>

                          <div className="flex items-center gap-1 pt-0.5">
                            {meta.swatches.map((hex) => (
                              <span
                                key={hex}
                                className="h-3 w-3 rounded-full border border-black/20"
                                style={{ backgroundColor: hex }}
                                title={hex}
                              />
                            ))}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Uploaded & Custom Themes */}
                <div className="mt-4 pt-3.5 border-t" style={{ borderColor: palette.outlineSubtle }}>
                  <CustomColorSchemesSection
                    schemes={draft.customColorSchemes}
                    activeCustomSchemeId={draft.activeCustomSchemeId}
                    onCreateScheme={() =>
                      setEditingScheme({
                        scheme: createStarterSchemeFromSettings(
                          draft,
                          `scheme_${Date.now()}`,
                          `Custom Theme ${draft.customColorSchemes.length + 1}`
                        ),
                        isExisting: false,
                      })
                    }
                    onImportScheme={() => themeJsonImportRef.current?.click()}
                    onApplyScheme={(scheme) =>
                      void handleSelectTheme({
                        customSchemeId: scheme.id,
                        label: scheme.name,
                      })
                    }
                    onEditScheme={(scheme) => setEditingScheme({ scheme, isExisting: true })}
                    onDuplicateScheme={(scheme) => {
                      const copy: CustomColorScheme = {
                        ...scheme,
                        id: `scheme_${Date.now()}`,
                        name: `${scheme.name} Copy`,
                      };
                      const existingBundle = draft.themeOverrides?.[`custom:${scheme.id}`];
                      const next: AppSettings = {
                        ...draft,
                        customColorSchemes: [copy, ...draft.customColorSchemes],
                        themeOverrides: existingBundle
                          ? {
                              ...(draft.themeOverrides ?? {}),
                              [`custom:${copy.id}`]: { ...existingBundle },
                            }
                          : draft.themeOverrides,
                      };
                      void commitSettings(next, `Duplicated "${scheme.name}"`);
                    }}
                    onExportScheme={(scheme) => {
                      const prev = switchSelectedTheme(draft, { customSchemeId: scheme.id });
                      const { filename, json } = exportActiveThemePackage(prev);
                      downloadTextFile(filename, json);
                      showSnackbar(`Exported theme package "${scheme.name}"`);
                    }}
                    onDeleteScheme={(scheme) => {
                      const nextOverrides = { ...(draft.themeOverrides ?? {}) };
                      delete nextOverrides[`custom:${scheme.id}`];
                      const wasActive = draft.activeCustomSchemeId === scheme.id;
                      const filtered = draft.customColorSchemes.filter((s) => s.id !== scheme.id);
                      const base: AppSettings = {
                        ...draft,
                        customColorSchemes: filtered,
                        themeOverrides: nextOverrides,
                      };
                      const next = wasActive
                        ? switchSelectedTheme(base, {
                            preset: draft.themePreset,
                            customSchemeId: '',
                          })
                        : base;
                      void commitSettings(next, `Deleted "${scheme.name}"`);
                    }}
                  />
                </div>

                {/* Unified Background Style Across All Platforms & Color Schemes */}
                <div className="mt-4 pt-3.5 border-t" style={{ borderColor: palette.outlineSubtle }}>
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-extrabold">
                        Background Style (Website, Field App &amp; Admin)
                      </div>
                      <div className="text-[11px]" style={{ color: palette.textMuted }}>
                        Matches the active color scheme automatically across every theme and
                        platform.
                      </div>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    {(
                      [
                        BackgroundStyle.GRAPH_PAPER,
                        BackgroundStyle.BLUEPRINT,
                        BackgroundStyle.SOLID,
                      ] as const
                    ).map((bgStyleOption) => {
                      const styleMeta = BACKGROUND_STYLE_META[bgStyleOption];
                      const activeBgStyle = resolveEffectiveBackgroundStyle(draft);
                      const isStyleActive = activeBgStyle === bgStyleOption;
                      const previewVisual = buildSchemeBackgroundVisual(
                        {
                          isDark: palette.isDark,
                          bg: palette.bg,
                          surfaceVariant: palette.surfaceVariant,
                          primary: palette.primary,
                          accent: palette.accent,
                          brandHighlight: palette.brandHighlight,
                          textMuted: palette.textMuted,
                          outline: palette.outline,
                          baseGradientCss: palette.backdropGradientCss,
                        },
                        bgStyleOption
                      );
                      return (
                        <button
                          key={bgStyleOption}
                          type="button"
                          onClick={() => {
                            setHighlightedSlot('backdrop');
                            void commitSettings(
                              { ...draft, backgroundStyle: bgStyleOption },
                              `Background style set to ${styleMeta.label}`
                            );
                          }}
                          className="rounded-xl p-2.5 text-left transition-all cursor-pointer flex flex-col gap-2"
                          style={{
                            backgroundColor: isStyleActive
                              ? ColorHexCodec.hexWithAlpha(
                                  palette.primary,
                                  palette.isDark ? 0.28 : 0.12
                                )
                              : ColorHexCodec.hexWithAlpha(palette.surfaceVariant, 0.8),
                            border: `${isStyleActive ? '2px' : '1px'} solid ${
                              isStyleActive ? palette.accent : palette.outlineSubtle
                            }`,
                          }}
                        >
                          <div
                            className="relative h-12 w-full overflow-hidden rounded-lg border"
                            style={{
                              backgroundColor: palette.bg,
                              borderColor: palette.outlineSubtle,
                            }}
                          >
                            {bgStyleOption === BackgroundStyle.BLUEPRINT &&
                              draft.showBlueprintBackdrop && (
                                <img
                                  src={DEFAULT_BRAND_BACKGROUND}
                                  alt=""
                                  className="h-full w-full object-cover opacity-35"
                                />
                              )}
                            <div
                              className="absolute inset-0"
                              style={{ background: previewVisual.backdropGradientCss }}
                            />
                            {previewVisual.bgPatternCss !== 'none' && (
                              <div
                                className="absolute inset-0"
                                style={{
                                  backgroundImage: previewVisual.bgPatternCss,
                                  backgroundSize: previewVisual.bgPatternSize,
                                  backgroundRepeat: 'repeat',
                                }}
                              />
                            )}
                            {isStyleActive && (
                              <span
                                className="absolute top-1 left-1 rounded px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wider text-white"
                                style={{ backgroundColor: palette.accent }}
                              >
                                Active
                              </span>
                            )}
                          </div>
                          <div>
                            <div className="text-xs font-extrabold leading-tight">
                              {styleMeta.label}
                            </div>
                            <div
                              className="mt-0.5 text-[11px] leading-snug"
                              style={{ color: palette.textMuted }}
                            >
                              {styleMeta.description}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </ThdrCard>

              {/* 2. Combined Per-Theme Editor (Colors & Display | Artwork & Logos | PDF Look) */}
              <ThdrCard>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-3 border-b" style={{ borderColor: palette.outlineSubtle }}>
                  <div>
                    <div className="text-[11px] font-black uppercase tracking-wider" style={{ color: palette.accent }}>
                      Editing Selected Theme
                    </div>
                    <h2 className="text-base font-extrabold">{activeThemeLabel}</h2>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {activeCustomScheme && (
                      <ThdrSecondaryButton
                        className="!min-h-[32px] !px-2.5 !text-xs"
                        onClick={() =>
                          setEditingScheme({ scheme: activeCustomScheme, isExisting: true })
                        }
                      >
                        <Palette className="h-3.5 w-3.5" />
                        <span>Edit Palette</span>
                      </ThdrSecondaryButton>
                    )}
                    <ThdrSecondaryButton
                      className="!min-h-[32px] !px-2.5 !text-xs"
                      onClick={handleExportActiveTheme}
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>Export Theme</span>
                    </ThdrSecondaryButton>
                    <ThdrSecondaryButton
                      className="!min-h-[32px] !px-2.5 !text-xs"
                      onClick={() => void handleResetActiveTheme()}
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>Reset Theme</span>
                    </ThdrSecondaryButton>
                  </div>
                </div>

                {/* Unified 3-Layer Editor Switcher for the Active Theme */}
                <div className="mt-3 grid grid-cols-3 gap-1.5">
                  {STUDIO_LAYERS.map((layer) => {
                    const Icon = layer.icon;
                    const active = studioLayer === layer.id;
                    return (
                      <button
                        key={layer.id}
                        type="button"
                        onClick={() => handleSelectStudioLayer(layer.id)}
                        className="flex items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-extrabold transition-all cursor-pointer"
                        style={
                          active
                            ? getElectricTabStyle(palette, true)
                            : {
                                backgroundColor: ColorHexCodec.hexWithAlpha(palette.surfaceVariant, 0.72),
                                color: palette.textMuted,
                                borderColor: palette.outlineSubtle,
                              }
                        }
                      >
                        <Icon className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate">{layer.label}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Layer A: Colors, Accent & System Display */}
                {studioLayer === 'colors' && (
                  <div
                    className="mt-4 flex flex-col gap-3.5"
                    onClick={() => setHighlightedSlot('theme_colors')}
                  >
                    {!activeCustomScheme ? (
                      <div>
                        <div className="mb-1.5 text-xs font-bold" style={{ color: palette.textMuted }}>
                          Accent Highlight for {activeThemeLabel}
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {Object.values(AppAccentColor).map((acc) => {
                            const meta = APP_ACCENT_COLOR_META[acc];
                            return (
                              <SelectablePill
                                key={acc}
                                text={meta.label}
                                selected={draft.accentColor === acc}
                                accentWhenSelected
                                onClick={() => {
                                  setHighlightedSlot('theme_colors');
                                  void applyAndSaveThemePatch({ accentColor: acc });
                                }}
                              />
                            );
                          })}
                        </div>
                        <div className="mt-2.5">
                          <ThdrSecondaryButton
                            className="!min-h-[34px] !px-3 !text-xs"
                            onClick={() =>
                              setEditingScheme({
                                scheme: createStarterSchemeFromSettings(
                                  draft,
                                  `scheme_${Date.now()}`,
                                  `${activeThemeLabel} Custom`
                                ),
                                isExisting: false,
                              })
                            }
                          >
                            <Palette className="h-3.5 w-3.5" />
                            <span>Customize Exact Colors &amp; Card Opacity</span>
                          </ThdrSecondaryButton>
                        </div>
                      </div>
                    ) : (
                      <div
                        className="rounded-xl p-3 flex flex-wrap items-center justify-between gap-2"
                        style={{
                          backgroundColor: ColorHexCodec.hexWithAlpha(palette.surfaceVariant, 0.7),
                          border: `1px solid ${palette.outlineSubtle}`,
                        }}
                      >
                        <div>
                          <div className="text-xs font-extrabold">
                            Custom Palette: {activeCustomScheme.name}
                          </div>
                          <div className="text-[11px]" style={{ color: palette.textMuted }}>
                            Card Opacity {activeCustomScheme.cardOpacityPct}% · Nav{' '}
                            {activeCustomScheme.navOpacityPct}% ·{' '}
                            {activeCustomScheme.isDark ? 'Dark Mode' : 'Light Mode'}
                          </div>
                        </div>
                        <ThdrPrimaryButton
                          orangeAccent
                          className="!min-h-[34px] !px-3 !text-xs"
                          onClick={() =>
                            setEditingScheme({ scheme: activeCustomScheme, isExisting: true })
                          }
                        >
                          <Palette className="h-3.5 w-3.5" />
                          <span>Edit Colors &amp; Opacity</span>
                        </ThdrPrimaryButton>
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <ThdrSwitchRow
                        label="Blueprint Scene Photo Overlay"
                        description="Show the architectural photo behind Blueprint grids (disabled automatically on Solid or Graph Paper)."
                        checked={draft.showBlueprintBackdrop}
                        onChange={(v) => {
                          setHighlightedSlot('backdrop');
                          void applyAndSaveThemePatch({ showBlueprintBackdrop: v });
                        }}
                      />
                      <ThdrSwitchRow
                        label="Large Field Text (1.12×)"
                        description="Increase text scale system-wide for outdoor jobsite readability."
                        checked={draft.largeFieldText}
                        onChange={(v) => {
                          setHighlightedSlot('theme_colors');
                          void commitSettings({ ...draft, largeFieldText: v });
                        }}
                      />
                      <ThdrSwitchRow
                        label="Show Internal Cost & Gross Profit"
                        description="Display estimated labor job cost and profit in Estimator summary."
                        checked={draft.showInternalCostProfit}
                        onChange={(v) => void commitSettings({ ...draft, showInternalCostProfit: v })}
                      />
                    </div>
                  </div>
                )}

                {/* Layer B: Artwork, Backdrop & Logos (Scoped to Active Theme) */}
                {studioLayer === 'artwork' && (
                  <div className="mt-4">
                    <BrandingImagesStudioSection
                      draft={draft}
                      onChange={patchActiveTheme}
                      hideInlinePreview
                      onHighlightSlot={(slot) => {
                        setHighlightedSlot(slot);
                        setPreviewSurface('field_app');
                      }}
                    />
                  </div>
                )}

                {/* Layer C: PDF & Proposal Styling (Scoped to Active Theme) */}
                {studioLayer === 'pdf' && (
                  <div className="mt-4">
                    <PdfCustomizerSection
                      draft={draft}
                      onChange={patchActiveTheme}
                      hideInlinePreview
                      onHighlightSlot={(slot) => {
                        setHighlightedSlot(slot);
                        setPreviewSurface('pdf');
                      }}
                    />
                  </div>
                )}
              </ThdrCard>
            </>
          )}

          {/* TAB 2: COMPANY, RATES & PROPOSAL DEFAULTS */}
          {activeTab === 'company' && (
            <>
              <ThdrCard>
                <div className="flex items-center gap-2">
                  <Building2 className="h-5 w-5" style={{ color: palette.brandHighlight }} />
                  <h2 className="text-base font-extrabold">Company &amp; Contact Information</h2>
                </div>
                <div
                  className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3"
                  onFocus={() => setHighlightedSlot('company_info')}
                >
                  <ThdrTextField
                    label="Company / App Display Name"
                    value={draft.companyName}
                    onChange={(v) => patchGlobal({ companyName: v })}
                  />
                  <ThdrTextField
                    label="Company Tagline"
                    value={draft.companyTagline}
                    onChange={(v) => patchGlobal({ companyTagline: v })}
                  />
                  <ThdrTextField
                    label="Phone Number"
                    value={draft.companyPhone}
                    onChange={(v) => patchGlobal({ companyPhone: v })}
                    placeholder="(555) 123-4567"
                  />
                  <ThdrTextField
                    label="Email Address"
                    value={draft.companyEmail}
                    onChange={(v) => patchGlobal({ companyEmail: v })}
                    placeholder="estimates@thehousedrcny.com"
                  />
                  <ThdrTextField
                    label="Business Address"
                    value={draft.companyAddress}
                    onChange={(v) => patchGlobal({ companyAddress: v })}
                  />
                  <ThdrTextField
                    label="Contractor License #"
                    value={draft.companyLicense}
                    onChange={(v) => patchGlobal({ companyLicense: v })}
                  />
                </div>
              </ThdrCard>

              <ThdrCard>
                <h2 className="text-base font-extrabold">Pricing &amp; Estimate Defaults</h2>
                <div className="mt-3 grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <ThdrNumberField
                    label="Default Hourly Rate"
                    value={draft.defaultHourlyRate}
                    onChange={(v) => patchGlobal({ defaultHourlyRate: v })}
                  />
                  <ThdrNumberField
                    label="Default Tax (%)"
                    value={draft.defaultTaxPercent}
                    onChange={(v) => patchGlobal({ defaultTaxPercent: v })}
                  />
                  <ThdrTextField
                    label="Currency Symbol"
                    value={draft.currencySymbol}
                    onChange={(v) => patchGlobal({ currencySymbol: v || '$' })}
                  />
                </div>
                <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <ThdrNumberField
                    label="Full Renovation Low Rate ($/SF)"
                    value={draft.renovationLowPerSqFt}
                    onChange={(v) => patchGlobal({ renovationLowPerSqFt: v })}
                  />
                  <ThdrNumberField
                    label="Full Renovation High Rate ($/SF)"
                    value={draft.renovationHighPerSqFt}
                    onChange={(v) => patchGlobal({ renovationHighPerSqFt: v })}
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
                      onClick={() => patchGlobal({ defaultEstimateSide: EstimateSide.INTERIOR })}
                    />
                    <SelectablePill
                      text="EXTERIOR"
                      selected={draft.defaultEstimateSide === EstimateSide.EXTERIOR}
                      accentWhenSelected
                      onClick={() => patchGlobal({ defaultEstimateSide: EstimateSide.EXTERIOR })}
                    />
                  </div>
                </div>
              </ThdrCard>

              <ThdrCard>
                <h2 className="text-base font-extrabold">Proposal Terms &amp; Deposit Defaults</h2>
                <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <ThdrNumberField
                    label="Default Validity (days)"
                    value={draft.defaultProposalValidDays}
                    allowDecimal={false}
                    step="1"
                    onChange={(v) => patchGlobal({ defaultProposalValidDays: Math.floor(v) })}
                  />
                  <ThdrNumberField
                    label="Default Deposit (%)"
                    value={draft.defaultProposalDepositPct}
                    onChange={(v) => patchGlobal({ defaultProposalDepositPct: v })}
                  />
                </div>
                <div className="mt-3">
                  <ThdrTextField
                    label="Default Proposal Terms"
                    value={draft.defaultProposalTerms}
                    onChange={(v) => patchGlobal({ defaultProposalTerms: v })}
                    multiline
                    rows={3}
                  />
                </div>
                <div className="mt-3">
                  <ThdrSwitchRow
                    label="Include Signature Block on Proposals"
                    checked={draft.includeSignatureBlockOnProposal}
                    onChange={(v) => {
                      setHighlightedSlot('pdf_sections');
                      setPreviewSurface('pdf');
                      patchGlobal({ includeSignatureBlockOnProposal: v });
                    }}
                  />
                </div>
              </ThdrCard>

              <ThdrCard>
                <h2 className="text-base font-extrabold">
                  Optional Material Allowances &amp; Coverage
                </h2>
                <p className="mt-1 text-xs" style={{ color: palette.textMuted }}>
                  Measured quantities default to 0% automatic waste. Add an optional
                  contractor-controlled purchasing allowance below when desired.
                </p>
                <div className="mt-3 grid grid-cols-2 sm:grid-cols-3 gap-3">
                  <ThdrNumberField
                    label="Flooring Allowance (%)"
                    value={draft.defaultFlooringWastePct}
                    allowDecimal={false}
                    step="1"
                    onChange={(v) => patchGlobal({ defaultFlooringWastePct: Math.floor(v) })}
                  />
                  <ThdrNumberField
                    label="Paint Allowance (%)"
                    value={draft.defaultPaintWastePct}
                    allowDecimal={false}
                    step="1"
                    onChange={(v) => patchGlobal({ defaultPaintWastePct: Math.floor(v) })}
                  />
                  <ThdrNumberField
                    label="Drywall Allowance (%)"
                    value={draft.defaultDrywallWastePct}
                    allowDecimal={false}
                    step="1"
                    onChange={(v) => patchGlobal({ defaultDrywallWastePct: Math.floor(v) })}
                  />
                  <ThdrNumberField
                    label="Tile Allowance (%)"
                    value={draft.defaultTileWastePct}
                    allowDecimal={false}
                    step="1"
                    onChange={(v) => patchGlobal({ defaultTileWastePct: Math.floor(v) })}
                  />
                  <ThdrNumberField
                    label="Roofing Allowance (%)"
                    value={draft.defaultRoofingWastePct}
                    allowDecimal={false}
                    step="1"
                    onChange={(v) => patchGlobal({ defaultRoofingWastePct: Math.floor(v) })}
                  />
                  <ThdrNumberField
                    label="Paint Coverage (SF/gal)"
                    value={draft.paintCoverageSqFtPerGal}
                    onChange={(v) => patchGlobal({ paintCoverageSqFtPerGal: v })}
                  />
                </div>
              </ThdrCard>
            </>
          )}

          {/* TAB 3: BACKUP, PRIVACY & RESET */}
          {activeTab === 'backup' && (
            <>
              <ThdrCard>
                <div className="flex items-center gap-2">
                  <Database className="h-5 w-5" style={{ color: palette.brandHighlight }} />
                  <h2 className="text-base font-extrabold">Backup &amp; Restore Settings</h2>
                </div>
                <p className="mt-1 text-xs" style={{ color: palette.textMuted }}>
                  Download a complete JSON snapshot of your themes, uploaded packages, logos, PDF
                  preferences, and rates, or restore from a previous backup file.
                </p>
                <div className="mt-3 flex flex-wrap gap-2.5">
                  <ThdrSecondaryButton onClick={handleExportSettings}>
                    <Download className="h-4 w-4" />
                    <span>Export Backup JSON</span>
                  </ThdrSecondaryButton>
                  <ThdrSecondaryButton onClick={() => settingsImportRef.current?.click()}>
                    <Upload className="h-4 w-4" />
                    <span>Restore Backup JSON</span>
                  </ThdrSecondaryButton>
                </div>
              </ThdrCard>

              <ThdrCard>
                <h2 className="text-base font-extrabold">Privacy Policy &amp; Factory Reset</h2>
                <div className="mt-3 flex flex-col gap-3">
                  <ThdrTextField
                    label="Published Privacy Policy HTTPS URL (optional)"
                    value={draft.privacyPolicyUrl}
                    onChange={(v) => patchGlobal({ privacyPolicyUrl: v })}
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
            </>
          )}
        </div>
      </div>

      {/* Bottom Action Bar — inline on mobile so it never covers scrolling cards; sticky on desktop */}
      <div
        className={
          embedded
            ? 'pt-2 lg:sticky lg:bottom-3 lg:z-30'
            : 'pt-2 lg:fixed lg:bottom-4 lg:left-0 lg:right-0 lg:z-30 lg:px-6 lg:pointer-events-none'
        }
      >
        <div
          className="pointer-events-auto mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2 rounded-2xl px-4 py-2.5 shadow-xl backdrop-blur-md"
          style={{
            backgroundColor: ColorHexCodec.hexWithAlpha(palette.surface, 0.96),
            border: `1.5px solid ${hasUnsaved ? palette.accent : palette.outline}`,
          }}
        >
          <div className="text-xs font-extrabold">
            {hasUnsaved ? (
              <span style={{ color: palette.accent }}>
                Live Preview Active ({activeThemeLabel}) · Unsaved changes
              </span>
            ) : (
              <span style={{ color: palette.textMuted }}>
                All settings saved · Active theme: {activeThemeLabel}
              </span>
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
            const withList: AppSettings = {
              ...draft,
              customColorSchemes: list,
            };
            const next = exists
              ? applyPatchToActiveTheme({ ...withList, activeCustomSchemeId: saved.id }, {})
              : switchSelectedTheme(withList, { customSchemeId: saved.id });
            setEditingScheme(null);
            void commitSettings(next, `Saved & applied theme "${saved.name}" system-wide`);
          }}
          onDismiss={() => setEditingScheme(null)}
        />
      )}

      {confirmReset && (
        <ConfirmActionDialog
          title="Reset All Settings to Defaults?"
          message="Restore all themes, branding, rates, and PDF settings back to the 3 starter defaults?"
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
