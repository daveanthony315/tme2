import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Info,
  RotateCcw,
  Save,
  Upload,
} from 'lucide-react';
import {
  DEFAULT_BRAND_BACKGROUND,
  DEFAULT_BRAND_EMBLEM,
  DEFAULT_BRAND_HERO_HEADER,
  DEFAULT_BRAND_LOGO,
  DEFAULT_BRAND_MASCOT,
  DEFAULT_BRAND_PDF_HEADER,
  resolveSafeBrandAssetUrl,
} from '../../domain/brandDefaults';
import { useCloudPlatform } from '../../context/CloudPlatformContext';
import { useEstimator } from '../../context/EstimatorContext';
import {
  BACKGROUND_STYLE_META,
  BackgroundStyle,
  BrandLogoChoice,
  ColorHexCodec,
  HeaderEmblemChoice,
  HeroBackdropChoice,
  HeroMascotPosition,
  MascotSlotChoice,
  PdfLogoMode,
} from '../../types/models';
import { resolveEffectiveBackgroundStyle } from '../../theme/palette';
import {
  DEFAULT_PUBLIC_PROFILE,
  HeroBackdropMode,
  HeroFocusPosition,
  WebsiteLogoDisplayMode,
} from '../../types/cloudModels';
import { optimizeBrandImageFile, OptimizedBrandImageResult } from '../../domain/codec';

type StudioSlotId =
  | 'square_emblem'
  | 'wide_logo'
  | 'hero_photo'
  | 'field_backdrop'
  | 'field_mascot'
  | 'pdf_logo';

interface SlotSpec {
  id: StudioSlotId;
  title: string;
  sizeLabel: string;
  ratioLabel: string;
  formatLabel: string;
  placements: string;
  preserveAlpha: boolean;
  maxWidth: number;
  maxHeight: number;
  maxDataUrlChars: number;
  idealMinRatio: number;
  idealMaxRatio: number;
  previewSurface: 'dark' | 'light' | 'photo';
  helperNote: string;
}

const SLOT_SPECS: SlotSpec[] = [
  {
    id: 'square_emblem',
    title: 'Square Emblem / Icon',
    sizeLabel: '512 × 512 px',
    ratioLabel: '1 : 1',
    formatLabel: 'Transparent PNG / SVG',
    placements: 'Website Header · Admin Sidebar · Field App Top Bar · PDF Emblem',
    preserveAlpha: true,
    maxWidth: 512,
    maxHeight: 512,
    maxDataUrlChars: 150000,
    idealMinRatio: 0.75,
    idealMaxRatio: 1.35,
    previewSurface: 'dark',
    helperNote:
      'Transparent / blank-background PNGs float cleanly with no enclosing box or border.',
  },
  {
    id: 'wide_logo',
    title: 'Wide Horizontal Logo Lockup',
    sizeLabel: '1200 × 360 px',
    ratioLabel: '3 : 1 – 4 : 1',
    formatLabel: 'Transparent PNG / SVG',
    placements: 'Website Header (Wide Mode) · Website Footer · Field App Banner · Client Proposals',
    preserveAlpha: true,
    maxWidth: 1100,
    maxHeight: 380,
    maxDataUrlChars: 170000,
    idealMinRatio: 1.6,
    idealMaxRatio: 6.5,
    previewSurface: 'dark',
    helperNote:
      'Best in white or light ink on a transparent background for dark twilight headers.',
  },
  {
    id: 'hero_photo',
    title: 'Public Website Hero Photo',
    sizeLabel: '1920 × 1080 px',
    ratioLabel: '16 : 9',
    formatLabel: 'JPG / WebP (Landscape)',
    placements: 'Public Website Full-Bleed Hero Banner',
    preserveAlpha: false,
    maxWidth: 1600,
    maxHeight: 1000,
    maxDataUrlChars: 240000,
    idealMinRatio: 1.3,
    idealMaxRatio: 2.4,
    previewSurface: 'photo',
    helperNote:
      'Full-bleed architectural or completed remodel photo. Adjust focus & dark scrim below.',
  },
  {
    id: 'field_backdrop',
    title: 'Field App Background Scene',
    sizeLabel: '1600 × 1000 px',
    ratioLabel: '16 : 10',
    formatLabel: 'JPG / WebP',
    placements: 'Contractor Field App Subtle Ambient Backdrop',
    preserveAlpha: false,
    maxWidth: 1400,
    maxHeight: 900,
    maxDataUrlChars: 220000,
    idealMinRatio: 1.1,
    idealMaxRatio: 2.2,
    previewSurface: 'photo',
    helperNote:
      'Subtle blueprint, jobsite texture, or studio backdrop blended behind Field App screens.',
  },
  {
    id: 'field_mascot',
    title: 'Field App Home Mascot / Badge',
    sizeLabel: '600 × 600 px',
    ratioLabel: '1 : 1',
    formatLabel: 'Transparent PNG',
    placements: 'Contractor Field App Home Welcome Banner',
    preserveAlpha: true,
    maxWidth: 600,
    maxHeight: 600,
    maxDataUrlChars: 160000,
    idealMinRatio: 0.6,
    idealMaxRatio: 1.6,
    previewSurface: 'dark',
    helperNote:
      'Transparent cutout PNG with no box or background; can be aligned Right, Left, or Hidden.',
  },
  {
    id: 'pdf_logo',
    title: 'PDF & Print Dark-Ink Logo (Optional)',
    sizeLabel: '1000 × 300 px',
    ratioLabel: '3 : 1 – 4 : 1',
    formatLabel: 'Transparent PNG (Dark Ink)',
    placements: 'Printable Estimate & Proposal PDF Header on White Paper',
    preserveAlpha: true,
    maxWidth: 1000,
    maxHeight: 340,
    maxDataUrlChars: 160000,
    idealMinRatio: 1.4,
    idealMaxRatio: 6.5,
    previewSurface: 'light',
    helperNote:
      'Optional dark-ink logo for crisp white-paper PDFs. Leave blank to reuse your Wide Logo.',
  },
];

const DEFAULT_EMBLEM = DEFAULT_BRAND_EMBLEM;
const DEFAULT_WIDE_LOGO = DEFAULT_BRAND_LOGO;
const DEFAULT_FIELD_BACKDROP = DEFAULT_BRAND_BACKGROUND;
const DEFAULT_MASCOT = DEFAULT_BRAND_MASCOT;

interface StudioDraftState {
  squareEmblemUrl: string;
  wideLogoUrl: string;
  documentLogoUrl: string;
  heroPhotoUrl: string;
  fieldBackdropUrl: string;
  fieldMascotUrl: string;
  headerLogoMode: WebsiteLogoDisplayMode;
  footerLogoMode: WebsiteLogoDisplayMode;
  heroBackdropMode: HeroBackdropMode;
  heroFocusPosition: HeroFocusPosition;
  heroOverlayStrength: number;
  showFieldBackdrop: boolean;
  fieldBackdropOpacity: number;
  backgroundStyle: BackgroundStyle;
  fieldMascotPosition: HeroMascotPosition;
  pdfLogoMode: PdfLogoMode;
}

interface UploadMetaMap {
  [key: string]: {
    naturalWidth: number;
    naturalHeight: number;
    outputWidth: number;
    outputHeight: number;
    approxKb: number;
    ratioHint?: string;
  };
}

export const BrandArtworkStudio: React.FC = () => {
  const { publicProfile, savePublicProfile, isAdmin } = useCloudPlatform();
  const { settings, palette, setSettingsPreview, saveSettings, showSnackbar } = useEstimator();

  const buildDraftFromSources = (): StudioDraftState => ({
    squareEmblemUrl:
      publicProfile.squareEmblemUrl ||
      (settings.headerEmblemChoice === HeaderEmblemChoice.CUSTOM
        ? settings.customHeaderEmblemPath
        : ''),
    wideLogoUrl:
      publicProfile.wideLogoUrl ||
      (settings.brandLogoChoice === BrandLogoChoice.CUSTOM ? settings.customBrandLogoPath : ''),
    documentLogoUrl: publicProfile.documentLogoUrl || settings.customPdfLogoPath || '',
    heroPhotoUrl: publicProfile.heroPhotoUrl || '',
    fieldBackdropUrl:
      settings.heroBackdropChoice === HeroBackdropChoice.CUSTOM ? settings.customBackdropPath : '',
    fieldMascotUrl:
      settings.mascotChoice === MascotSlotChoice.CUSTOM ? settings.customMascotPath : '',
    headerLogoMode: publicProfile.headerLogoMode ?? 'emblem_and_text',
    footerLogoMode: publicProfile.footerLogoMode ?? 'wide_logo',
    heroBackdropMode: publicProfile.heroBackdropMode ?? 'photo',
    heroFocusPosition: publicProfile.heroFocusPosition ?? 'center',
    heroOverlayStrength: publicProfile.heroOverlayStrength ?? 54,
    showFieldBackdrop:
      settings.showBlueprintBackdrop &&
      settings.heroBackdropChoice !== HeroBackdropChoice.GRADIENT_ONLY,
    fieldBackdropOpacity: settings.backdropOpacityPct,
    backgroundStyle: resolveEffectiveBackgroundStyle(settings),
    fieldMascotPosition: settings.homeMascotPosition,
    pdfLogoMode: settings.pdfLogoMode,
  });

  const [draft, setDraft] = useState<StudioDraftState>(buildDraftFromSources);
  const [uploadMeta, setUploadMeta] = useState<UploadMetaMap>({});
  const [guideOpen, setGuideOpen] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(true);
  const [previewFocus, setPreviewFocus] = useState<'all' | 'website' | 'admin' | 'field' | 'pdf'>('all');
  const [draggingSlot, setDraggingSlot] = useState<StudioSlotId | null>(null);
  const [busySlot, setBusySlot] = useState<StudioSlotId | null>(null);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const activeSlotRef = useRef<StudioSlotId>('square_emblem');

  // Keep draft aligned if cloud publicProfile or settings arrive after mount and user has no unsaved edits
  useEffect(() => {
    if (!dirty) {
      setDraft(buildDraftFromSources());
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    publicProfile.squareEmblemUrl,
    publicProfile.wideLogoUrl,
    publicProfile.documentLogoUrl,
    publicProfile.heroPhotoUrl,
    publicProfile.headerLogoMode,
    publicProfile.footerLogoMode,
    publicProfile.heroBackdropMode,
    publicProfile.heroFocusPosition,
    publicProfile.heroOverlayStrength,
    settings.customHeaderEmblemPath,
    settings.headerEmblemChoice,
    settings.customBrandLogoPath,
    settings.brandLogoChoice,
    settings.customPdfLogoPath,
    settings.pdfLogoMode,
    settings.customBackdropPath,
    settings.heroBackdropChoice,
    settings.showBlueprintBackdrop,
    settings.backdropOpacityPct,
    settings.backgroundStyle,
    settings.customMascotPath,
    settings.mascotChoice,
    settings.homeMascotPosition,
  ]);

  // Live in-app preview of uploaded logos, emblem, backdrop, and opacity across the live shell
  useEffect(() => {
    if (!dirty) return;
    const resolvedPdfMode =
      draft.documentLogoUrl && draft.pdfLogoMode === PdfLogoMode.CUSTOM_PDF_IMAGE
        ? PdfLogoMode.CUSTOM_PDF_IMAGE
        : draft.pdfLogoMode === PdfLogoMode.CUSTOM_PDF_IMAGE && !draft.documentLogoUrl
          ? PdfLogoMode.LOCKUP_ONLY
          : draft.pdfLogoMode;
    setSettingsPreview({
      ...settings,
      customHeaderEmblemPath: draft.squareEmblemUrl,
      headerEmblemChoice: draft.squareEmblemUrl
        ? HeaderEmblemChoice.CUSTOM
        : HeaderEmblemChoice.DEFAULT_EMBLEM,
      customBrandLogoPath: draft.wideLogoUrl,
      brandLogoChoice: draft.wideLogoUrl
        ? BrandLogoChoice.CUSTOM
        : BrandLogoChoice.DEFAULT_LOCKUP,
      customPdfLogoPath: draft.documentLogoUrl,
      pdfLogoMode: resolvedPdfMode,
      customBackdropPath: draft.fieldBackdropUrl,
      heroBackdropChoice: !draft.showFieldBackdrop
        ? HeroBackdropChoice.GRADIENT_ONLY
        : draft.fieldBackdropUrl
          ? HeroBackdropChoice.CUSTOM
          : HeroBackdropChoice.DEFAULT_BLUEPRINT,
      showBlueprintBackdrop: draft.showFieldBackdrop,
      backdropOpacityPct: Math.round(draft.fieldBackdropOpacity),
      backgroundStyle: draft.backgroundStyle,
      customMascotPath: draft.fieldMascotUrl,
      mascotChoice: draft.fieldMascotUrl
        ? MascotSlotChoice.CUSTOM
        : MascotSlotChoice.STANDING_MASCOT,
      homeMascotPosition: draft.fieldMascotPosition,
    });
  }, [dirty, draft, settings, setSettingsPreview]);

  useEffect(() => {
    return () => {
      setSettingsPreview(null);
    };
  }, [setSettingsPreview]);

  const patchDraft = (patch: Partial<StudioDraftState>) => {
    setDraft((prev) => ({ ...prev, ...patch }));
    setDirty(true);
  };

  const getSlotValue = (id: StudioSlotId): string => {
    switch (id) {
      case 'square_emblem':
        return draft.squareEmblemUrl;
      case 'wide_logo':
        return draft.wideLogoUrl;
      case 'hero_photo':
        return draft.heroPhotoUrl;
      case 'field_backdrop':
        return draft.fieldBackdropUrl;
      case 'field_mascot':
        return draft.fieldMascotUrl;
      case 'pdf_logo':
        return draft.documentLogoUrl;
    }
  };

  const getSlotResolvedPreview = (id: StudioSlotId): string => {
    switch (id) {
      case 'square_emblem':
        return resolveSafeBrandAssetUrl(draft.squareEmblemUrl, DEFAULT_EMBLEM);
      case 'wide_logo':
        return resolveSafeBrandAssetUrl(draft.wideLogoUrl, DEFAULT_WIDE_LOGO);
      case 'hero_photo':
        return resolveSafeBrandAssetUrl(draft.heroPhotoUrl, DEFAULT_BRAND_BACKGROUND);
      case 'field_backdrop':
        return resolveSafeBrandAssetUrl(draft.fieldBackdropUrl, DEFAULT_FIELD_BACKDROP);
      case 'field_mascot':
        return resolveSafeBrandAssetUrl(draft.fieldMascotUrl, DEFAULT_MASCOT);
      case 'pdf_logo':
        return resolveSafeBrandAssetUrl(draft.documentLogoUrl, DEFAULT_BRAND_PDF_HEADER);
    }
  };

  const setSlotValue = (id: StudioSlotId, value: string) => {
    switch (id) {
      case 'square_emblem':
        patchDraft({ squareEmblemUrl: value });
        break;
      case 'wide_logo':
        patchDraft({ wideLogoUrl: value });
        break;
      case 'hero_photo':
        patchDraft({ heroPhotoUrl: value, heroBackdropMode: 'photo' });
        break;
      case 'field_backdrop':
        patchDraft({ fieldBackdropUrl: value, showFieldBackdrop: true });
        break;
      case 'field_mascot':
        patchDraft({ fieldMascotUrl: value });
        break;
      case 'pdf_logo':
        patchDraft({
          documentLogoUrl: value,
          pdfLogoMode: value ? PdfLogoMode.CUSTOM_PDF_IMAGE : PdfLogoMode.LOCKUP_ONLY,
        });
        break;
    }
  };

  const processFileForSlot = async (slotId: StudioSlotId, file: File) => {
    const spec = SLOT_SPECS.find((s) => s.id === slotId);
    if (!spec) return;
    if (!file.type.startsWith('image/') && !/\.(png|jpe?g|webp|svg)$/i.test(file.name)) {
      showSnackbar('Please choose an image file (PNG, SVG, WebP, or JPG).');
      return;
    }
    setBusySlot(slotId);
    try {
      const result: OptimizedBrandImageResult = await optimizeBrandImageFile(file, {
        maxWidth: spec.maxWidth,
        maxHeight: spec.maxHeight,
        preserveAlpha: spec.preserveAlpha,
        maxDataUrlChars: spec.maxDataUrlChars,
      });

      const ratio = result.naturalWidth / Math.max(1, result.naturalHeight);
      let ratioHint: string | undefined;
      if (ratio < spec.idealMinRatio || ratio > spec.idealMaxRatio) {
        ratioHint = `Uploaded ratio is ${ratio.toFixed(2)}:1 (recommended ${spec.ratioLabel}). Your image still fits cleanly without cropping.`;
      }

      setSlotValue(slotId, result.dataUrl);
      setUploadMeta((prev) => ({
        ...prev,
        [slotId]: {
          naturalWidth: result.naturalWidth,
          naturalHeight: result.naturalHeight,
          outputWidth: result.outputWidth,
          outputHeight: result.outputHeight,
          approxKb: result.approxKb,
          ratioHint,
        },
      }));
      showSnackbar(`Loaded ${spec.title} (${result.outputWidth}×${result.outputHeight}px)`);
    } catch {
      showSnackbar('Could not read that image file. Try a PNG, SVG, WebP, or JPG.');
    } finally {
      setBusySlot(null);
    }
  };

  const openPickerForSlot = (slotId: StudioSlotId) => {
    activeSlotRef.current = slotId;
    fileInputRef.current?.click();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) {
      void processFileForSlot(activeSlotRef.current, file);
    }
  };

  const handleResetSlot = (slotId: StudioSlotId) => {
    setSlotValue(slotId, '');
    setUploadMeta((prev) => {
      const next = { ...prev };
      delete next[slotId];
      return next;
    });
    if (slotId === 'pdf_logo') {
      patchDraft({ documentLogoUrl: '', pdfLogoMode: PdfLogoMode.LOCKUP_ONLY });
    }
    showSnackbar('Slot reset to built-in default (click Save & Publish to apply)');
  };

  const handleResetAll = () => {
    setDraft({
      squareEmblemUrl: '',
      wideLogoUrl: '',
      documentLogoUrl: '',
      heroPhotoUrl: '',
      fieldBackdropUrl: '',
      fieldMascotUrl: '',
      headerLogoMode: DEFAULT_PUBLIC_PROFILE.headerLogoMode ?? 'emblem_and_text',
      footerLogoMode: DEFAULT_PUBLIC_PROFILE.footerLogoMode ?? 'wide_logo',
      heroBackdropMode: DEFAULT_PUBLIC_PROFILE.heroBackdropMode ?? 'photo',
      heroFocusPosition: DEFAULT_PUBLIC_PROFILE.heroFocusPosition ?? 'center',
      heroOverlayStrength: DEFAULT_PUBLIC_PROFILE.heroOverlayStrength ?? 54,
      showFieldBackdrop: true,
      fieldBackdropOpacity: 65,
      backgroundStyle: BackgroundStyle.BLUEPRINT,
      fieldMascotPosition: HeroMascotPosition.RIGHT,
      pdfLogoMode: PdfLogoMode.EMBLEM_AND_LOCKUP,
    });
    setUploadMeta({});
    setDirty(true);
    showSnackbar('All artwork staged to built-in defaults — click Save & Publish to apply.');
  };

  const handlePublishAll = async () => {
    setSaving(true);
    try {
      // 1. Save Website, Admin Sidebar, and Client Proposal branding to PublicProfile (Cloud Firestore)
      await savePublicProfile({
        ...publicProfile,
        squareEmblemUrl: draft.squareEmblemUrl,
        wideLogoUrl: draft.wideLogoUrl,
        documentLogoUrl: draft.documentLogoUrl,
        heroPhotoUrl: draft.heroPhotoUrl,
        heroFocusPosition: draft.heroFocusPosition,
        heroOverlayStrength: draft.heroOverlayStrength,
        heroBackdropMode: draft.heroBackdropMode,
        headerLogoMode: draft.headerLogoMode,
        footerLogoMode: draft.footerLogoMode,
      });

      // 2. Sync Field App & Printable PDF settings in EstimatorContext
      const resolvedPdfMode =
        draft.documentLogoUrl && draft.pdfLogoMode === PdfLogoMode.CUSTOM_PDF_IMAGE
          ? PdfLogoMode.CUSTOM_PDF_IMAGE
          : draft.pdfLogoMode === PdfLogoMode.CUSTOM_PDF_IMAGE && !draft.documentLogoUrl
            ? PdfLogoMode.LOCKUP_ONLY
            : draft.pdfLogoMode;

      const settingsSaved = await saveSettings(
        {
          ...settings,
          customHeaderEmblemPath: draft.squareEmblemUrl,
          headerEmblemChoice: draft.squareEmblemUrl
            ? HeaderEmblemChoice.CUSTOM
            : HeaderEmblemChoice.DEFAULT_EMBLEM,
          customBrandLogoPath: draft.wideLogoUrl,
          brandLogoChoice: draft.wideLogoUrl
            ? BrandLogoChoice.CUSTOM
            : BrandLogoChoice.DEFAULT_LOCKUP,
          customPdfLogoPath: draft.documentLogoUrl,
          pdfLogoMode: resolvedPdfMode,
          customBackdropPath: draft.fieldBackdropUrl,
          heroBackdropChoice: !draft.showFieldBackdrop
            ? HeroBackdropChoice.GRADIENT_ONLY
            : draft.fieldBackdropUrl
              ? HeroBackdropChoice.CUSTOM
              : HeroBackdropChoice.DEFAULT_BLUEPRINT,
          showBlueprintBackdrop: draft.showFieldBackdrop,
          backdropOpacityPct: Math.round(draft.fieldBackdropOpacity),
          backgroundStyle: draft.backgroundStyle,
          customMascotPath: draft.fieldMascotUrl,
          mascotChoice: draft.fieldMascotUrl
            ? MascotSlotChoice.CUSTOM
            : MascotSlotChoice.STANDING_MASCOT,
          homeMascotPosition: draft.fieldMascotPosition,
        },
        { silent: true }
      );

      setSettingsPreview(null);
      setDirty(false);
      if (settingsSaved) {
        showSnackbar(
          isAdmin
            ? 'Published logos & artwork across Website, Admin, Field App, Proposals & PDFs'
            : 'Saved branding changes across all local workspaces'
        );
      }
    } catch (err) {
      showSnackbar(
        err instanceof Error ? err.message : 'Unable to save branding right now. Please retry.'
      );
    } finally {
      setSaving(false);
    }
  };

  // Resolved preview assets
  const previewEmblem = resolveSafeBrandAssetUrl(draft.squareEmblemUrl, DEFAULT_EMBLEM);
  const previewWide = resolveSafeBrandAssetUrl(draft.wideLogoUrl, DEFAULT_WIDE_LOGO);
  const previewHero = resolveSafeBrandAssetUrl(draft.heroPhotoUrl, DEFAULT_BRAND_BACKGROUND);
  const previewFieldBackdrop = resolveSafeBrandAssetUrl(
    draft.fieldBackdropUrl,
    DEFAULT_FIELD_BACKDROP
  );
  const previewMascot = resolveSafeBrandAssetUrl(draft.fieldMascotUrl, DEFAULT_MASCOT);
  const previewPdfLogo = resolveSafeBrandAssetUrl(
    draft.documentLogoUrl,
    DEFAULT_BRAND_PDF_HEADER
  );
  const heroObjectPos =
    draft.heroFocusPosition === 'top'
      ? 'object-top'
      : draft.heroFocusPosition === 'bottom'
        ? 'object-bottom'
        : 'object-center';
  const scrimAlpha = Math.max(0.4, Math.min(0.85, draft.heroOverlayStrength / 100));

  return (
    <section className="bg-white border border-slate-200 rounded-xl overflow-clip">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/svg+xml"
        className="hidden"
        onChange={handleFileChange}
      />

      {/* Studio Header Bar */}
      <div className="px-6 py-5 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-[11px] font-bold uppercase tracking-widest text-slate-500">
            Brand &amp; Artwork Studio
          </p>
          <h2 className="text-lg font-extrabold text-slate-900 tracking-tight">
            Logos, Backgrounds &amp; Placement Guide
          </h2>
          <p className="text-xs text-slate-600 max-w-2xl">
            Upload transparent or blank-background PNG/SVG logos and custom backdrops once to sync
            across your Public Website, Admin Portal, Field App, Client Proposals, and PDFs. All
            logos render framelessly with zero boxes or borders.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleResetAll}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold transition-colors cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset All Defaults
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handlePublishAll()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0078FF] hover:bg-[#0078FF] disabled:opacity-60 text-white text-xs font-bold transition-colors cursor-pointer"
          >
            {saving ? (
              <span>Publishing...</span>
            ) : (
              <>
                <Save className="h-3.5 w-3.5" />
                <span>{dirty ? 'Save & Publish Branding*' : 'Save & Publish Everywhere'}</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Sticky Live 4-Surface Frameless Preview Strip */}
      <div className="lg:sticky lg:top-[60px] z-10 px-4 sm:px-6 py-3.5 bg-slate-50/95 backdrop-blur-md border-b border-slate-200 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-2 w-2 rounded-full bg-[#0078FF] animate-pulse" />
            <span className="text-xs font-extrabold text-slate-900 uppercase tracking-wider">
              Live Preview Screenshot
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'all', label: 'All 4' },
                { id: 'website', label: 'Website' },
                { id: 'field', label: 'Field App' },
                { id: 'pdf', label: 'PDF' },
                { id: 'admin', label: 'Admin' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  setPreviewFocus(opt.id);
                  setPreviewOpen(true);
                }}
                className={`px-2 py-1 rounded-md text-[10px] font-bold transition-colors cursor-pointer ${
                  previewFocus === opt.id && previewOpen
                    ? 'bg-slate-900 text-white'
                    : 'bg-white border border-slate-300 text-slate-600 hover:bg-slate-100'
                }`}
              >
                {opt.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setPreviewOpen((v) => !v)}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-slate-300 bg-white text-[10px] font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
            >
              {previewOpen ? 'Hide' : 'Show'}
              {previewOpen ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
            </button>
          </div>
        </div>

        {previewOpen && (
        <div
          className={`grid gap-3 ${
            previewFocus === 'all'
              ? 'grid-cols-1 md:grid-cols-2 xl:grid-cols-4'
              : 'grid-cols-1 max-w-md'
          }`}
        >
          {/* Surface 1: Public Website Header & Hero */}
          {(previewFocus === 'all' || previewFocus === 'website') && (
          <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
            <div className="px-3 py-1.5 bg-white border-b border-slate-200 flex items-center justify-between text-[11px]">
              <span className="font-bold text-slate-800">1. Public Website</span>
              <span className="text-slate-500">Header + Hero</span>
            </div>
            <div className="bg-[#293241] px-3 py-2 flex items-center justify-between border-b border-white/10">
              <div className="flex items-center gap-2 min-w-0">
                {draft.headerLogoMode === 'wide_logo' ? (
                  <img
                    src={previewWide}
                    alt="Website Wide Logo Preview"
                    className="h-5 w-auto max-w-[110px] object-contain bg-transparent drop-shadow-[0_0_6px_rgba(77,163,255,0.45)]"
                  />
                ) : draft.headerLogoMode === 'emblem_and_text' ? (
                  <>
                    <img
                      src={previewEmblem}
                      alt="Website Emblem Preview"
                      className="h-5 w-5 rounded-md object-contain bg-transparent shrink-0"
                    />
                    <span className="text-[10px] font-extrabold tracking-tight text-white truncate">
                      {publicProfile.companyName}
                    </span>
                  </>
                ) : (
                  <span className="text-[10px] font-extrabold tracking-tight text-white truncate">
                    {publicProfile.companyName}
                  </span>
                )}
              </div>
              <span className="text-[9px] font-bold uppercase tracking-wider text-[#94C1D9]">
                Quote
              </span>
            </div>
            <div
              className="relative h-20 overflow-hidden flex items-center px-3"
              style={{ backgroundColor: palette.bg }}
            >
              {draft.backgroundStyle === BackgroundStyle.BLUEPRINT &&
                draft.heroBackdropMode === 'photo' && (
                  <img
                    src={previewHero}
                    alt="Hero Photo Preview"
                    className={`absolute inset-0 w-full h-full object-cover ${heroObjectPos}`}
                  />
                )}
              <div
                aria-hidden="true"
                className="absolute inset-0"
                style={{
                  background:
                    draft.backgroundStyle === BackgroundStyle.SOLID
                      ? palette.bg
                      : draft.backgroundStyle === BackgroundStyle.BLUEPRINT &&
                          draft.heroBackdropMode === 'photo'
                        ? `linear-gradient(105deg, ${ColorHexCodec.hexWithAlpha(palette.bg, Math.min(0.95, scrimAlpha + 0.14))} 0%, ${ColorHexCodec.hexWithAlpha(palette.bg, scrimAlpha)} 65%, ${ColorHexCodec.hexWithAlpha(palette.bg, Math.max(0.35, scrimAlpha - 0.14))} 100%)`
                        : palette.backdropGradientCss,
                }}
              />
              {draft.backgroundStyle !== BackgroundStyle.SOLID &&
                palette.bgPatternCss !== 'none' && (
                  <div
                    aria-hidden="true"
                    className="absolute inset-0"
                    style={{
                      backgroundImage: palette.bgPatternCss,
                      backgroundSize: palette.bgPatternSize,
                      backgroundRepeat: 'repeat',
                    }}
                  />
                )}
              <div className="relative z-10 space-y-0.5">
                <div
                  className="text-[9px] font-bold uppercase tracking-wider"
                  style={{ color: palette.brandHighlight }}
                >
                  {publicProfile.serviceArea}
                </div>
                <div
                  className="text-xs font-extrabold leading-tight"
                  style={{ color: palette.textPrimary }}
                >
                  The Right Prescription
                </div>
              </div>
            </div>
          </div>
          )}

          {/* Surface 2: Web Admin Sidebar */}
          {(previewFocus === 'all' || previewFocus === 'admin') && (
          <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
            <div className="px-3 py-1.5 bg-white border-b border-slate-200 flex items-center justify-between text-[11px]">
              <span className="font-bold text-slate-800">2. Web Admin Portal</span>
              <span className="text-slate-500">Sidebar Mark</span>
            </div>
            <div className="h-[113px] bg-slate-900 text-white p-3 flex flex-col justify-between">
              <div className="flex items-center gap-2.5 pb-2.5 border-b border-slate-800">
                <img
                  src={previewEmblem}
                  alt="Admin Sidebar Emblem"
                  className="h-7 w-7 object-contain bg-transparent shrink-0"
                />
                <div className="min-w-0">
                  <div className="text-xs font-extrabold text-white truncate">The Mindless Estimator</div>
                  <div className="text-[10px] text-slate-400 truncate">
                    {publicProfile.companyName}
                  </div>
                </div>
              </div>
              <div className="space-y-1 text-[10px] text-slate-400">
                <div className="px-2 py-1 rounded bg-[#0078FF] text-white font-bold">Dashboard</div>
                <div className="px-2 py-0.5">Settings &amp; Storefront</div>
              </div>
            </div>
          </div>
          )}

          {/* Surface 3: Field App Bar & Banner */}
          {(previewFocus === 'all' || previewFocus === 'field') && (
          <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
            <div className="px-3 py-1.5 bg-white border-b border-slate-200 flex items-center justify-between text-[11px]">
              <span className="font-bold text-slate-800">3. Contractor Field App</span>
              <span className="text-slate-500">Bar + Banner</span>
            </div>
            <div
              className="relative h-[113px] overflow-hidden flex flex-col justify-between p-2.5"
              style={{ backgroundColor: palette.bg }}
            >
              {draft.backgroundStyle === BackgroundStyle.BLUEPRINT &&
                draft.showFieldBackdrop && (
                  <img
                    src={previewFieldBackdrop}
                    alt="Field App Backdrop"
                    className="absolute inset-0 w-full h-full object-cover pointer-events-none"
                    style={{ opacity: Math.min(0.6, draft.fieldBackdropOpacity / 100 + 0.1) }}
                  />
                )}
              <div
                aria-hidden="true"
                className="absolute inset-0 pointer-events-none"
                style={{ background: palette.backdropGradientCss }}
              />
              {draft.backgroundStyle !== BackgroundStyle.SOLID &&
                palette.bgPatternCss !== 'none' && (
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 pointer-events-none"
                    style={{
                      backgroundImage: palette.bgPatternCss,
                      backgroundSize: palette.bgPatternSize,
                      backgroundRepeat: 'repeat',
                    }}
                  />
                )}
              <div className="relative z-10 flex items-center gap-2 border-b border-white/15 pb-1.5">
                <img
                  src={previewEmblem}
                  alt="Field Top Emblem"
                  className="h-5 w-5 object-contain bg-transparent shrink-0"
                />
                <span className="text-[10px] font-extrabold text-white truncate">
                  {settings.companyName || publicProfile.companyName}
                </span>
              </div>
              <div
                className={`relative z-10 flex items-center justify-between gap-2 pt-1 ${
                  draft.fieldMascotPosition === HeroMascotPosition.LEFT ? 'flex-row-reverse' : ''
                }`}
              >
                <img
                  src={previewWide}
                  alt="Field Banner Logo"
                  className="h-8 w-auto max-w-[125px] object-contain bg-transparent"
                />
                {draft.fieldMascotPosition !== HeroMascotPosition.HIDDEN && (
                  <img
                    src={previewMascot}
                    alt="Field Mascot"
                    className="h-11 w-11 object-contain bg-transparent shrink-0"
                  />
                )}
              </div>
            </div>
          </div>
          )}

          {/* Surface 4: Printable PDF & Shared Proposal */}
          {(previewFocus === 'all' || previewFocus === 'pdf') && (
          <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
            <div className="px-3 py-1.5 bg-white border-b border-slate-200 flex items-center justify-between text-[11px]">
              <span className="font-bold text-slate-800">4. Proposals &amp; PDFs</span>
              <span className="text-slate-500">White Paper</span>
            </div>
            <div className="bg-white p-2.5 flex flex-col gap-2">
              {draft.pdfLogoMode !== PdfLogoMode.HIDDEN &&
                draft.pdfLogoMode !== PdfLogoMode.TEXT_BADGE && (
                  <div className="rounded-md overflow-hidden border border-[#2A4E7D] border-b-2 border-b-[#0078FF] bg-[#08172E]">
                    <img
                      src={previewPdfLogo}
                      alt="PDF Header Banner Preview"
                      referrerPolicy="no-referrer"
                      className="block w-full h-14 object-contain object-center bg-[#08172E]"
                    />
                  </div>
                )}
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-[11px] font-black text-slate-900 truncate">
                    {settings.companyName || publicProfile.companyName}
                  </div>
                  <div className="text-[9px] font-semibold uppercase tracking-wider text-sky-700">
                    ESTIMATE #1042
                  </div>
                </div>
                <div className="text-right text-[9px] text-slate-500 font-mono tabular-nums shrink-0">
                  <div>VALID 30D</div>
                  <div className="font-bold text-slate-900">$12,450</div>
                </div>
              </div>
              <div className="h-1.5 w-full rounded bg-slate-100 overflow-hidden">
                <div className="h-full w-2/5 bg-[#0078FF]" />
              </div>
            </div>
          </div>
          )}
        </div>
        )}
      </div>

      {/* Collapsible Size & Placement Reference Guide */}
      <div className="border-b border-slate-200">
        <button
          type="button"
          onClick={() => setGuideOpen((o) => !o)}
          className="w-full px-6 py-3.5 flex items-center justify-between gap-3 bg-white hover:bg-slate-50 text-left transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-2 text-xs font-extrabold text-slate-800">
            <Info className="h-4 w-4 text-[#4DA3FF] shrink-0" />
            <span>Quick Artwork Size &amp; Placement Guide (6 Slots)</span>
          </div>
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500">
            {guideOpen ? 'Hide Guide' : 'Show Guide'}
            {guideOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </span>
        </button>

        {guideOpen && (
          <div className="px-6 pb-5 overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-y border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="py-2.5 pr-4 pl-3">Slot</th>
                  <th className="py-2.5 px-3">Recommended Size</th>
                  <th className="py-2.5 px-3">Ratio</th>
                  <th className="py-2.5 px-3">Best Format</th>
                  <th className="py-2.5 pl-3 pr-3">Where It Appears</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-slate-700">
                {SLOT_SPECS.map((spec) => (
                  <tr key={spec.id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 pr-4 pl-3 font-bold text-slate-900 whitespace-nowrap">
                      {spec.title}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-[11px] font-semibold text-slate-800 whitespace-nowrap tabular-nums">
                      {spec.sizeLabel}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-[11px] text-slate-600 whitespace-nowrap">
                      {spec.ratioLabel}
                    </td>
                    <td className="py-2.5 px-3 text-slate-700 whitespace-nowrap">
                      {spec.formatLabel}
                    </td>
                    <td className="py-2.5 pl-3 pr-3 text-slate-600">{spec.placements}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* 6 Interactive Artwork Uploader & Placement Cards */}
      <div className="p-6 grid grid-cols-1 lg:grid-cols-2 gap-5">
        {SLOT_SPECS.map((spec) => {
          const customVal = getSlotValue(spec.id);
          const resolvedPreview = getSlotResolvedPreview(spec.id);
          const meta = uploadMeta[spec.id];
          const isCustom = Boolean(customVal);
          const isDragging = draggingSlot === spec.id;
          const isBusy = busySlot === spec.id;

          return (
            <div
              key={spec.id}
              onDragOver={(e) => {
                e.preventDefault();
                setDraggingSlot(spec.id);
              }}
              onDragLeave={() => setDraggingSlot((curr) => (curr === spec.id ? null : curr))}
              onDrop={(e) => {
                e.preventDefault();
                setDraggingSlot(null);
                const droppedFile = e.dataTransfer.files?.[0];
                if (droppedFile) {
                  void processFileForSlot(spec.id, droppedFile);
                }
              }}
              className={`rounded-xl border transition-colors p-4 flex flex-col justify-between gap-4 ${
                isDragging
                  ? 'border-[#0078FF]/55 bg-[#0078FF]/15'
                  : 'border-slate-200 bg-white'
              }`}
            >
              {/* Top Row: Title + Specs + Status */}
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-extrabold text-slate-900">{spec.title}</h3>
                    <p className="text-[11px] text-slate-500 mt-0.5 font-mono tabular-nums">
                      {spec.sizeLabel} · {spec.ratioLabel} · {spec.formatLabel}
                    </p>
                  </div>
                  <span
                    className={`text-[11px] font-bold shrink-0 ${
                      isCustom ? 'text-[#4DA3FF]' : 'text-slate-400'
                    }`}
                  >
                    {isCustom ? 'Custom Active' : 'Built-In Default'}
                  </span>
                </div>

                {/* Realistic Frameless Preview Canvas (Click or Drop to Upload) */}
                <button
                  type="button"
                  onClick={() => openPickerForSlot(spec.id)}
                  className={`group relative w-full h-32 rounded-lg overflow-hidden flex items-center justify-center transition-opacity cursor-pointer ${
                    spec.previewSurface === 'dark'
                      ? 'bg-[#293241]'
                      : spec.previewSurface === 'light'
                        ? 'bg-white border border-slate-200'
                        : 'bg-slate-900'
                  }`}
                  title={`Click or drag to upload ${spec.title}`}
                >
                  {spec.previewSurface === 'photo' ? (
                    <img
                      src={resolvedPreview}
                      alt={spec.title}
                      className={`w-full h-full object-cover ${
                        spec.id === 'hero_photo' ? heroObjectPos : 'object-center'
                      }`}
                    />
                  ) : (
                    <img
                      src={resolvedPreview}
                      alt={spec.title}
                      className={`bg-transparent object-contain ${
                        spec.id === 'square_emblem'
                          ? 'h-16 w-16'
                          : spec.id === 'field_mascot'
                            ? 'h-24 w-24'
                            : 'h-14 w-auto max-w-[82%]'
                      }`}
                    />
                  )}

                  {/* Subtle Hover Upload Prompt */}
                  <div className="absolute inset-0 bg-slate-950/60 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center gap-1 text-white">
                    <Upload className="h-4 w-4" />
                    <span className="text-xs font-bold">
                      {isBusy ? 'Optimizing...' : 'Click or Drop Image'}
                    </span>
                  </div>
                </button>

                <p className="text-[11px] text-slate-600 leading-relaxed">{spec.helperNote}</p>

                {/* Live Dimensions & Aspect Ratio Hint */}
                {meta && (
                  <div className="text-[11px] text-slate-600 space-y-0.5 font-mono tabular-nums">
                    <div className="flex items-center gap-1.5 text-[#4DA3FF] font-semibold">
                      <Check className="h-3.5 w-3.5 shrink-0" />
                      <span>
                        Ready: {meta.outputWidth}×{meta.outputHeight} px · ~{meta.approxKb} KB
                        {spec.preserveAlpha ? ' · Transparent PNG preserved' : ' · Optimized JPEG'}
                      </span>
                    </div>
                    {meta.ratioHint && (
                      <p className="font-sans text-[11px] text-[#4DA3FF]">{meta.ratioHint}</p>
                    )}
                  </div>
                )}

                {/* Per-Slot Placement Controls */}
                {spec.id === 'square_emblem' && (
                  <div className="pt-2 border-t border-slate-100 space-y-1.5">
                    <label className="block text-[11px] font-bold text-slate-700">
                      Public Website Header Display
                    </label>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(
                        [
                          { id: 'emblem_and_text', label: 'Emblem + Name' },
                          { id: 'wide_logo', label: 'Wide Logo' },
                          { id: 'text_only', label: 'Text Only' },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => patchDraft({ headerLogoMode: opt.id })}
                          className={`px-2 py-1.5 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                            draft.headerLogoMode === opt.id
                              ? 'bg-slate-900 border-slate-900 text-white'
                              : 'bg-white border-slate-200 text-slate-700 hover:border-slate-400'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {spec.id === 'wide_logo' && (
                  <div className="pt-2 border-t border-slate-100 space-y-1.5">
                    <label className="block text-[11px] font-bold text-slate-700">
                      Public Website Footer Display
                    </label>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(
                        [
                          { id: 'wide_logo', label: 'Wide Logo' },
                          { id: 'emblem_and_text', label: 'Emblem + Name' },
                          { id: 'text_only', label: 'Text Only' },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => patchDraft({ footerLogoMode: opt.id })}
                          className={`px-2 py-1.5 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                            draft.footerLogoMode === opt.id
                              ? 'bg-slate-900 border-slate-900 text-white'
                              : 'bg-white border-slate-200 text-slate-700 hover:border-slate-400'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {spec.id === 'hero_photo' && (
                  <div className="pt-2 border-t border-slate-100 space-y-2.5">
                    <div className="grid grid-cols-2 gap-1.5">
                      {(
                        [
                          { id: 'photo', label: 'Use Hero Photo' },
                          { id: 'solid', label: 'Clean Slate Gradient' },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => patchDraft({ heroBackdropMode: opt.id })}
                          className={`px-2 py-1.5 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                            draft.heroBackdropMode === opt.id
                              ? 'bg-slate-900 border-slate-900 text-white'
                              : 'bg-white border-slate-200 text-slate-700 hover:border-slate-400'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                    {draft.heroBackdropMode === 'photo' && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
                        <div>
                          <span className="block text-[11px] font-bold text-slate-700 mb-1">
                            Photo Focus
                          </span>
                          <div className="grid grid-cols-3 gap-1">
                            {(['top', 'center', 'bottom'] as const).map((pos) => (
                              <button
                                key={pos}
                                type="button"
                                onClick={() => patchDraft({ heroFocusPosition: pos })}
                                className={`px-2 py-1 rounded text-[11px] font-bold capitalize border cursor-pointer ${
                                  draft.heroFocusPosition === pos
                                    ? 'bg-slate-900 border-slate-900 text-white'
                                    : 'bg-white border-slate-200 text-slate-700'
                                }`}
                              >
                                {pos}
                              </button>
                            ))}
                          </div>
                        </div>
                        <div>
                          <div className="flex items-center justify-between text-[11px] font-bold text-slate-700 mb-1">
                            <span>Dark Scrim</span>
                            <span className="font-mono tabular-nums">
                              {draft.heroOverlayStrength}%
                            </span>
                          </div>
                          <input
                            type="range"
                            min={40}
                            max={85}
                            step={1}
                            value={draft.heroOverlayStrength}
                            onChange={(e) =>
                              patchDraft({ heroOverlayStrength: Number(e.target.value) })
                            }
                            className="w-full accent-[#0078FF] cursor-pointer"
                          />
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {spec.id === 'field_backdrop' && (
                  <div className="pt-2 border-t border-slate-100 space-y-2.5">
                    <div>
                      <span className="block text-[11px] font-bold text-slate-700 mb-1">
                        Platform Background Style (All Themes &amp; Apps)
                      </span>
                      <div className="grid grid-cols-3 gap-1.5">
                        {(
                          [
                            BackgroundStyle.GRAPH_PAPER,
                            BackgroundStyle.BLUEPRINT,
                            BackgroundStyle.SOLID,
                          ] as const
                        ).map((bgStyleOpt) => (
                          <button
                            key={bgStyleOpt}
                            type="button"
                            onClick={() => patchDraft({ backgroundStyle: bgStyleOpt })}
                            className={`px-2 py-1.5 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                              draft.backgroundStyle === bgStyleOpt
                                ? 'bg-slate-900 border-slate-900 text-white'
                                : 'bg-white border-slate-200 text-slate-700 hover:border-slate-400'
                            }`}
                          >
                            {BACKGROUND_STYLE_META[bgStyleOpt].label}
                          </button>
                        ))}
                      </div>
                    </div>
                    {draft.backgroundStyle === BackgroundStyle.BLUEPRINT && (
                      <>
                        <div className="grid grid-cols-2 gap-1.5">
                          <button
                            type="button"
                            onClick={() => patchDraft({ showFieldBackdrop: true })}
                            className={`px-2 py-1.5 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                              draft.showFieldBackdrop
                                ? 'bg-slate-900 border-slate-900 text-white'
                                : 'bg-white border-slate-200 text-slate-700 hover:border-slate-400'
                            }`}
                          >
                            Show Blueprint Photo
                          </button>
                          <button
                            type="button"
                            onClick={() => patchDraft({ showFieldBackdrop: false })}
                            className={`px-2 py-1.5 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                              !draft.showFieldBackdrop
                                ? 'bg-slate-900 border-slate-900 text-white'
                                : 'bg-white border-slate-200 text-slate-700 hover:border-slate-400'
                            }`}
                          >
                            Blueprint Grid Only
                          </button>
                        </div>
                        {draft.showFieldBackdrop && (
                          <div>
                            <div className="flex items-center justify-between text-[11px] font-bold text-slate-700 mb-1">
                              <span>Background Visibility</span>
                              <span className="font-mono tabular-nums">
                                {Math.round(draft.fieldBackdropOpacity)}%
                              </span>
                            </div>
                            <input
                              type="range"
                              min={0}
                              max={90}
                              step={2}
                              value={draft.fieldBackdropOpacity}
                              onChange={(e) =>
                                patchDraft({ fieldBackdropOpacity: Number(e.target.value) })
                              }
                              className="w-full accent-[#0078FF] cursor-pointer"
                            />
                          </div>
                        )}
                      </>
                    )}
                  </div>
                )}

                {spec.id === 'field_mascot' && (
                  <div className="pt-2 border-t border-slate-100 space-y-1.5">
                    <label className="block text-[11px] font-bold text-slate-700">
                      Field App Home Banner Position
                    </label>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(
                        [
                          { id: HeroMascotPosition.RIGHT, label: 'Right Side' },
                          { id: HeroMascotPosition.LEFT, label: 'Left Side' },
                          { id: HeroMascotPosition.HIDDEN, label: 'Hidden' },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => patchDraft({ fieldMascotPosition: opt.id })}
                          className={`px-2 py-1.5 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                            draft.fieldMascotPosition === opt.id
                              ? 'bg-slate-900 border-slate-900 text-white'
                              : 'bg-white border-slate-200 text-slate-700 hover:border-slate-400'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {spec.id === 'pdf_logo' && (
                  <div className="pt-2 border-t border-slate-100 space-y-1.5">
                    <label className="block text-[11px] font-bold text-slate-700">
                      Printable PDF Header Style
                    </label>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(
                        [
                          { id: PdfLogoMode.CUSTOM_PDF_IMAGE, label: 'PDF Logo' },
                          { id: PdfLogoMode.LOCKUP_ONLY, label: 'Wide Lockup' },
                          { id: PdfLogoMode.EMBLEM_AND_LOCKUP, label: 'Emblem + Wide' },
                          { id: PdfLogoMode.EMBLEM_ONLY, label: 'Emblem Only' },
                          { id: PdfLogoMode.TEXT_BADGE, label: 'Text Only' },
                          { id: PdfLogoMode.HIDDEN, label: 'No Logo' },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => patchDraft({ pdfLogoMode: opt.id })}
                          className={`px-2 py-1.5 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                            draft.pdfLogoMode === opt.id
                              ? 'bg-slate-900 border-slate-900 text-white'
                              : 'bg-white border-slate-200 text-slate-700 hover:border-slate-400'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Card Action Footer */}
              <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => openPickerForSlot(spec.id)}
                  disabled={isBusy}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition-colors cursor-pointer"
                >
                  <Upload className="h-3.5 w-3.5" />
                  {isBusy ? 'Processing...' : isCustom ? 'Replace Image' : 'Upload Image'}
                </button>
                {isCustom && (
                  <button
                    type="button"
                    onClick={() => handleResetSlot(spec.id)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-600 hover:text-[#E6E6E6] hover:bg-[#10284B]/80 transition-colors cursor-pointer"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Reset Default
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};
