import pricebookSeedRaw from '../data/pricebook_seed.json';
import timeframesSeedRaw from '../data/timeframes_seed.json';
import {
  AppAccentColor,
  AppSettings,
  AppThemePreset,
  BackgroundStyle,
  BrandLogoChoice,
  CategoryMeta,
  ColorHexCodec,
  CustomColorScheme,
  DEFAULT_APP_SETTINGS,
  EstimateDraft,
  EstimateRoom,
  HeaderEmblemChoice,
  HeroBackdropChoice,
  HeroMascotPosition,
  MascotSlotChoice,
  PdfColorTheme,
  PdfLogoMode,
  PriceBookItem,
  RoomServiceSelection,
  TimeframeBenchmark,
  createRoomServiceSelection,
  documentTypeFromKey,
  estimateSideFromKey,
  proposalStatusFromKey,
} from '../types/models';
import { EstimatorEngine } from './estimatorEngine';
import {
  extractCategoryId,
  linkMasterDescriptionsToPriceBook,
} from './serviceDescriptionRegistry';

const CATEGORY_ORDER_PREFIX = /^(\d+)\s*/;

export function sortCategoryNames(names: string[]): string[] {
  return [...names].sort((a, b) => {
    const numA = a.match(CATEGORY_ORDER_PREFIX)?.[1];
    const numB = b.match(CATEGORY_ORDER_PREFIX)?.[1];
    if (numA && numB) {
      const diff = parseInt(numA, 10) - parseInt(numB, 10);
      if (diff !== 0) return diff;
    } else if (numA) {
      return -1;
    } else if (numB) {
      return 1;
    }
    return a.localeCompare(b, undefined, { sensitivity: 'base' });
  });
}

function asNum(v: unknown, fallback = 0): number {
  const n = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(n) ? n : fallback;
}

function asStr(v: unknown, fallback = ''): string {
  return typeof v === 'string' ? v : fallback;
}

function asBool(v: unknown, fallback = false): boolean {
  return typeof v === 'boolean' ? v : fallback;
}

function parsePriceBookRow(raw: Record<string, unknown>, id: number): PriceBookItem {
  const category = asStr(raw.category, 'Uncategorized').trim() || 'Uncategorized';
  const item = asStr(raw.item, 'Item').trim() || 'Item';
  const unit = asStr(raw.unit, 'EA').trim().toUpperCase() || 'EA';
  const laborRate = asNum(raw.labor_rate ?? raw.laborRate, 85.0);
  const hourlyRate = asNum(raw.hourly_rate ?? raw.hourlyRate, laborRate > 0 ? laborRate : 85.0);
  const benchmarkLaborHoursPerUnit = asNum(
    raw.benchmark_labor_hours_per_unit ?? raw.benchmarkLaborHoursPerUnit,
    0.0
  );
  const estimatedCompletionHours = asNum(
    raw.estimated_completion_hours ?? raw.estimatedCompletionHours,
    benchmarkLaborHoursPerUnit > 0 ? benchmarkLaborHoursPerUnit : 1.0
  );
  const marketSectionRaw = asStr(raw.market_section ?? raw.marketSection, '').trim();
  const marketSection =
    marketSectionRaw === 'Interior' || marketSectionRaw === 'Exterior'
      ? marketSectionRaw
      : EstimatorEngine.inferMarketSection(item, category);

  const serviceId = asStr(raw.service_id ?? raw.serviceId, '').trim();
  const categoryId =
    asStr(raw.category_id ?? raw.categoryId, '').trim() || extractCategoryId(category);
  const subcategoryId =
    asStr(raw.subcategory_id ?? raw.subcategoryId, '').trim() || serviceId;
  const description = asStr(raw.description, '').trim();
  const pdfDescriptionEnabled =
    raw.pdf_description_enabled !== undefined
      ? asBool(raw.pdf_description_enabled, true)
      : raw.pdfDescriptionEnabled !== undefined
        ? asBool(raw.pdfDescriptionEnabled, true)
        : true;
  const active = raw.active !== undefined ? asBool(raw.active, true) : true;
  const updatedAt = asStr(raw.updated_at ?? raw.updatedAt, '').trim();
  const descriptionStatus = asStr(raw.description_status ?? raw.descriptionStatus, '').trim();

  return {
    id,
    serviceId,
    categoryId,
    subcategoryId,
    category,
    item,
    description,
    pdfDescriptionEnabled,
    active,
    updatedAt,
    descriptionStatus,
    unmatchedFlag: asBool(raw.unmatchedFlag, false),
    unit,
    measurementBasis: asStr(raw.measurement_basis ?? raw.measurementBasis, 'auto') || 'auto',
    marketSection,
    laborRate,
    hourlyRate,
    estimatedCompletionHours,
    benchmarkLaborHoursPerUnit,
    lowHoursPerUnit: asNum(raw.low_hours_per_unit ?? raw.lowHoursPerUnit, 0),
    highHoursPerUnit: asNum(raw.high_hours_per_unit ?? raw.highHoursPerUnit, 0),
    benchmarkUnitPrice: asNum(raw.benchmark_unit_price ?? raw.benchmarkUnitPrice, 0),
    lowUnitPrice: asNum(raw.low_unit_price ?? raw.lowUnitPrice, 0),
    highUnitPrice: asNum(raw.high_unit_price ?? raw.highUnitPrice, 0),
    benchmarkProductionUnitsPerLaborHour: asNum(
      raw.benchmark_production_units_per_labor_hour ??
        raw.benchmarkProductionUnitsPerLaborHour,
      0
    ),
    crewAssumption: asStr(raw.crew_assumption ?? raw.crewAssumption, '1-person crew'),
    crewCount: asNum(raw.crew_count ?? raw.crewCount, 1.0),
    minimumLaborCharge: asNum(raw.minimum_labor_charge ?? raw.minimumLaborCharge, 0),
    standardCondition: asStr(raw.standard_condition ?? raw.standardCondition, 'Standard'),
    adjustmentEasy: asNum(raw.adjustment_easy ?? raw.adjustmentEasy, 0.85),
    adjustmentStandard: asNum(raw.adjustment_standard ?? raw.adjustmentStandard, 1.0),
    adjustmentDifficult: asNum(raw.adjustment_difficult ?? raw.adjustmentDifficult, 1.25),
    adjustmentVeryDifficult: asNum(
      raw.adjustment_very_difficult ?? raw.adjustmentVeryDifficult,
      1.5
    ),
    scopeNotes: asStr(raw.scope_notes ?? raw.scopeNotes, ''),
    materialIncluded: asBool(raw.material_included ?? raw.materialIncluded, false),
    equipmentIncluded: asBool(raw.equipment_included ?? raw.equipmentIncluded, false),
    permitsIncluded: asBool(raw.permits_included ?? raw.permitsIncluded, false),
    cleanupIncluded: asStr(raw.cleanup_included ?? raw.cleanupIncluded, 'Not specified'),
    sourceStatus: asStr(raw.source_status ?? raw.sourceStatus, 'Custom THDR entry'),
  };
}

export function loadSeedPriceBook(): {
  items: PriceBookItem[];
  categories: CategoryMeta[];
} {
  const arr = Array.isArray(pricebookSeedRaw)
    ? (pricebookSeedRaw as Record<string, unknown>[])
    : [];
  const rawItems = arr.map((row, idx) => parsePriceBookRow(row, idx + 1));
  const { items } = linkMasterDescriptionsToPriceBook(rawItems);
  const catNames = sortCategoryNames(Array.from(new Set(items.map((it) => it.category))));
  const categories: CategoryMeta[] = catNames.map((name) => ({ name, description: '' }));
  return { items, categories };
}

export function loadSeedTimeframes(): TimeframeBenchmark[] {
  const arr = Array.isArray(timeframesSeedRaw)
    ? (timeframesSeedRaw as Record<string, unknown>[])
    : [];
  return arr.map((row, idx) => ({
    id: idx + 1,
    projectType: asStr(row.project_type ?? row.projectType, 'Project'),
    category: asStr(row.category, 'General'),
    typicalScope: asStr(row.typical_scope ?? row.typicalScope, ''),
    crewCalendar: asStr(row.crew_calendar ?? row.crewCalendar, ''),
    lowHours: asNum(row.low_hours ?? row.lowHours, 0),
    highHours: asNum(row.high_hours ?? row.highHours, 0),
    notes: asStr(row.notes, ''),
  }));
}

export function encodePriceBookBackupJson(
  items: PriceBookItem[],
  categories: CategoryMeta[],
  timeframes: TimeframeBenchmark[]
): string {
  const payload = {
    version: 8,
    savedAt: new Date().toISOString(),
    categories: categories.map((c) => ({ name: c.name, description: c.description })),
    items: items.map((it) => ({
      service_id: it.serviceId ?? '',
      category_id: it.categoryId ?? extractCategoryId(it.category),
      subcategory_id: it.subcategoryId ?? it.serviceId ?? '',
      category: it.category,
      item: it.item,
      description: it.description ?? '',
      pdf_description_enabled: it.pdfDescriptionEnabled !== false,
      active: it.active !== false,
      updated_at: it.updatedAt ?? new Date().toISOString(),
      description_status: it.descriptionStatus ?? '',
      unit: it.unit,
      measurement_basis: it.measurementBasis,
      market_section: it.marketSection,
      labor_rate: it.laborRate,
      hourly_rate: it.hourlyRate,
      estimated_completion_hours: it.estimatedCompletionHours,
      benchmark_labor_hours_per_unit: it.benchmarkLaborHoursPerUnit,
      low_hours_per_unit: it.lowHoursPerUnit,
      high_hours_per_unit: it.highHoursPerUnit,
      benchmark_unit_price: it.benchmarkUnitPrice,
      low_unit_price: it.lowUnitPrice,
      high_unit_price: it.highUnitPrice,
      benchmark_production_units_per_labor_hour: it.benchmarkProductionUnitsPerLaborHour,
      crew_assumption: it.crewAssumption,
      crew_count: it.crewCount,
      minimum_labor_charge: it.minimumLaborCharge,
      standard_condition: it.standardCondition,
      adjustment_easy: it.adjustmentEasy,
      adjustment_standard: it.adjustmentStandard,
      adjustment_difficult: it.adjustmentDifficult,
      adjustment_very_difficult: it.adjustmentVeryDifficult,
      scope_notes: it.scopeNotes,
      material_included: it.materialIncluded,
      equipment_included: it.equipmentIncluded,
      permits_included: it.permitsIncluded,
      cleanup_included: it.cleanupIncluded,
      source_status: it.sourceStatus,
    })),
    timeframes: timeframes.map((tf) => ({
      project_type: tf.projectType,
      category: tf.category,
      typical_scope: tf.typicalScope,
      crew_calendar: tf.crewCalendar,
      low_hours: tf.lowHours,
      high_hours: tf.highHours,
      notes: tf.notes,
    })),
  };
  return JSON.stringify(payload, null, 2);
}

export function decodePriceBookBackupJson(jsonStr: string): {
  items: PriceBookItem[];
  categories: CategoryMeta[];
  timeframes: TimeframeBenchmark[] | null;
} {
  const parsed = JSON.parse(jsonStr);
  const rawItems: Record<string, unknown>[] = Array.isArray(parsed)
    ? parsed
    : Array.isArray(parsed?.items)
      ? parsed.items
      : [];

  if (rawItems.length === 0) {
    throw new Error('Backup file contains no Price Book items.');
  }

  const parsedItems = rawItems.map((row, idx) => parsePriceBookRow(row, idx + 1));
  const { items } = linkMasterDescriptionsToPriceBook(parsedItems, undefined, {
    preserveOwnerEdits: true,
  });

  const catMap = new Map<string, string>();
  if (Array.isArray(parsed?.categories)) {
    for (const c of parsed.categories) {
      if (typeof c === 'string') {
        catMap.set(c, '');
      } else if (c && typeof c.name === 'string') {
        catMap.set(c.name, asStr(c.description, ''));
      }
    }
  }
  for (const it of items) {
    if (!catMap.has(it.category)) catMap.set(it.category, '');
  }
  const categories = sortCategoryNames(Array.from(catMap.keys())).map((name) => ({
    name,
    description: catMap.get(name) ?? '',
  }));

  let timeframes: TimeframeBenchmark[] | null = null;
  if (Array.isArray(parsed?.timeframes)) {
    timeframes = parsed.timeframes.map((row: Record<string, unknown>, idx: number) => ({
      id: idx + 1,
      projectType: asStr(row.project_type ?? row.projectType, 'Project'),
      category: asStr(row.category, 'General'),
      typicalScope: asStr(row.typical_scope ?? row.typicalScope, ''),
      crewCalendar: asStr(row.crew_calendar ?? row.crewCalendar, ''),
      lowHours: asNum(row.low_hours ?? row.lowHours, 0),
      highHours: asNum(row.high_hours ?? row.highHours, 0),
      notes: asStr(row.notes, ''),
    }));
  }

  return { items, categories, timeframes };
}

export function encodeEstimateDraftJson(draft: EstimateDraft): string {
  return JSON.stringify(draft);
}

export function decodeEstimateDraftJson(jsonStr: string): EstimateDraft {
  const raw = JSON.parse(jsonStr) as Partial<EstimateDraft>;
  const rooms: EstimateRoom[] = Array.isArray(raw.rooms)
    ? raw.rooms.map((r, i) => {
        const sels: Record<string, RoomServiceSelection> = {};
        if (r.serviceSelections && typeof r.serviceSelections === 'object') {
          for (const [k, v] of Object.entries(r.serviceSelections)) {
            sels[k] = createRoomServiceSelection(k, v);
          }
        }
        return {
          id: r.id || `room-${Date.now()}-${i}`,
          name: r.name || 'Room',
          side: estimateSideFromKey(r.side),
          lengthFt: asNum(r.lengthFt, 0),
          widthFt: asNum(r.widthFt, 0),
          heightFt: asNum(r.heightFt, 0),
          fenceLF: asNum(r.fenceLF, 0),
          doors: Math.max(0, Math.floor(asNum(r.doors, 0))),
          windows: Math.max(0, Math.floor(asNum(r.windows, 0))),
          condition: asStr(r.condition, ''),
          roomNotes: asStr(r.roomNotes, ''),
          expanded: typeof r.expanded === 'boolean' ? r.expanded : true,
          services: Array.isArray(r.services) ? r.services.map(String) : [],
          serviceSelections: sels,
        };
      })
    : [];

  return {
    id: typeof raw.id === 'number' ? raw.id : null,
    docType: documentTypeFromKey(raw.docType),
    customerId: typeof raw.customerId === 'number' ? raw.customerId : null,
    customer: asStr(raw.customer, ''),
    project: asStr(raw.project, ''),
    date: asStr(raw.date, ''),
    validUntil: asStr(raw.validUntil, ''),
    proposalStatus: proposalStatusFromKey(raw.proposalStatus),
    depositPercentText: asStr(raw.depositPercentText, '25'),
    termsText: asStr(raw.termsText, ''),
    estimateSide: estimateSideFromKey(raw.estimateSide),
    detailsVisible: Boolean(raw.detailsVisible),
    rooms,
    manualMaterials:
      raw.manualMaterials && typeof raw.manualMaterials === 'object'
        ? { ...raw.manualMaterials }
        : {},
    discountText: asStr(raw.discountText, '0'),
    taxText: asStr(raw.taxText, '0'),
    revisionNotes: asStr(raw.revisionNotes, ''),
    shareToken: asStr(raw.shareToken, ''),
    generatedPdfId: asStr(raw.generatedPdfId, ''),
    generatedPdfUrl: asStr(raw.generatedPdfUrl, ''),
    generatedPdfRef: asStr(raw.generatedPdfRef, ''),
    generatedPdfAt: asStr(raw.generatedPdfAt, ''),
  };
}

export function sanitizeCustomColorScheme(
  raw: Partial<CustomColorScheme>,
  fallbackId?: string
): CustomColorScheme {
  const isDark = Boolean(raw.isDark);
  return {
    id: asStr(raw.id, '').trim() || fallbackId || `scheme_${Date.now()}`,
    name: asStr(raw.name, '').trim() || 'Custom Scheme',
    isDark,
    primaryHex: ColorHexCodec.normalizeHex(asStr(raw.primaryHex, '#0078FF'), '#0078FF'),
    secondaryHex: ColorHexCodec.normalizeHex(asStr(raw.secondaryHex, '#4DA3FF'), '#4DA3FF'),
    accentHex: ColorHexCodec.normalizeHex(asStr(raw.accentHex, '#0078FF'), '#0078FF'),
    backgroundHex: ColorHexCodec.normalizeHex(
      asStr(raw.backgroundHex, isDark ? '#0B1F3B' : '#E6E6E6'),
      isDark ? '#0B1F3B' : '#E6E6E6'
    ),
    surfaceHex: ColorHexCodec.normalizeHex(
      asStr(raw.surfaceHex, isDark ? '#10284B' : '#FFFFFF'),
      isDark ? '#10284B' : '#FFFFFF'
    ),
    textPrimaryHex: ColorHexCodec.normalizeHex(
      asStr(raw.textPrimaryHex, isDark ? '#FFFFFF' : '#0B1F3B'),
      isDark ? '#FFFFFF' : '#0B1F3B'
    ),
    textMutedHex: ColorHexCodec.normalizeHex(
      asStr(raw.textMutedHex, isDark ? '#E6E6E6' : '#2A4E7D'),
      isDark ? '#E6E6E6' : '#2A4E7D'
    ),
    outlineHex: ColorHexCodec.normalizeHex(asStr(raw.outlineHex, '#2A4E7D'), '#2A4E7D'),
    cardOpacityPct: Math.max(55, Math.min(100, Math.round(asNum(raw.cardOpacityPct, 86)))),
    navOpacityPct: Math.max(55, Math.min(100, Math.round(asNum(raw.navOpacityPct, 96)))),
  };
}

export function mergeLoadedSettings(raw: Partial<AppSettings>): AppSettings {
  const migratedCompanyName =
    raw.companyName?.trim().toUpperCase() === 'EZ ESTIMATOR'
      ? DEFAULT_APP_SETTINGS.companyName
      : raw.companyName;

  // One-time visual schema migration (v1 -> v2) upgrades legacy saved sessions
  // (e.g., old redline/orange themes or mascot hero settings) to the authoritative
  // THDR Main 4-Color Scheme while preserving all business, pricing & company settings.
  const isLegacyThemeSession = asNum(raw.themeSchemaVersion, 0) < 2;

  const rawPresetStr = String(raw.themePreset ?? '');
  const parsedPreset: AppThemePreset = Object.values(AppThemePreset).includes(
    rawPresetStr as AppThemePreset
  )
    ? (rawPresetStr as AppThemePreset)
    : rawPresetStr === 'workshop_pine'
      ? AppThemePreset.MIDNIGHT_SLATE
      : DEFAULT_APP_SETTINGS.themePreset;

  const migratedPreset: AppThemePreset = isLegacyThemeSession
    ? DEFAULT_APP_SETTINGS.themePreset
    : parsedPreset;

  const resolvedAccentRaw = Object.values(AppAccentColor).includes(raw.accentColor as AppAccentColor)
    ? (raw.accentColor as AppAccentColor)
    : DEFAULT_APP_SETTINGS.accentColor;
  const migratedAccent = isLegacyThemeSession
    ? DEFAULT_APP_SETTINGS.accentColor
    : migratedPreset === AppThemePreset.HOUSE_DR_STUDIO &&
        resolvedAccentRaw === AppAccentColor.COPPER_ORANGE
      ? AppAccentColor.ELECTRIC_CYAN
      : resolvedAccentRaw;

  const resolvedMascotRaw = Object.values(MascotSlotChoice).includes(
    raw.mascotChoice as MascotSlotChoice
  )
    ? (raw.mascotChoice as MascotSlotChoice)
    : DEFAULT_APP_SETTINGS.mascotChoice;
  const migratedMascot = isLegacyThemeSession
    ? MascotSlotChoice.HIDDEN
    : migratedPreset === AppThemePreset.HOUSE_DR_STUDIO &&
        resolvedMascotRaw === MascotSlotChoice.STANDING_MASCOT
      ? MascotSlotChoice.HIDDEN
      : resolvedMascotRaw;

  const merged: AppSettings = {
    ...DEFAULT_APP_SETTINGS,
    ...raw,
    themeSchemaVersion: 2,
    companyName: migratedCompanyName ?? DEFAULT_APP_SETTINGS.companyName,
    themePreset: migratedPreset,
    accentColor: migratedAccent,
    activeCustomSchemeId: isLegacyThemeSession ? '' : asStr(raw.activeCustomSchemeId, ''),
    showBlueprintBackdrop: isLegacyThemeSession
      ? true
      : asBool(raw.showBlueprintBackdrop, DEFAULT_APP_SETTINGS.showBlueprintBackdrop),
    headerEmblemChoice: isLegacyThemeSession
      ? DEFAULT_APP_SETTINGS.headerEmblemChoice
      : Object.values(HeaderEmblemChoice).includes(raw.headerEmblemChoice as HeaderEmblemChoice)
        ? (raw.headerEmblemChoice as HeaderEmblemChoice)
        : DEFAULT_APP_SETTINGS.headerEmblemChoice,
    brandLogoChoice: isLegacyThemeSession
      ? DEFAULT_APP_SETTINGS.brandLogoChoice
      : Object.values(BrandLogoChoice).includes(raw.brandLogoChoice as BrandLogoChoice)
        ? (raw.brandLogoChoice as BrandLogoChoice)
        : DEFAULT_APP_SETTINGS.brandLogoChoice,
    heroBackdropChoice: isLegacyThemeSession
      ? DEFAULT_APP_SETTINGS.heroBackdropChoice
      : Object.values(HeroBackdropChoice).includes(raw.heroBackdropChoice as HeroBackdropChoice)
        ? (raw.heroBackdropChoice as HeroBackdropChoice)
        : DEFAULT_APP_SETTINGS.heroBackdropChoice,
    mascotChoice: migratedMascot,
    homeMascotPosition: isLegacyThemeSession
      ? HeroMascotPosition.HIDDEN
      : Object.values(HeroMascotPosition).includes(raw.homeMascotPosition as HeroMascotPosition)
        ? (raw.homeMascotPosition as HeroMascotPosition)
        : DEFAULT_APP_SETTINGS.homeMascotPosition,
    backdropOpacityPct: isLegacyThemeSession
      ? DEFAULT_APP_SETTINGS.backdropOpacityPct
      : Math.max(0, Math.min(100, Math.round(asNum(raw.backdropOpacityPct, DEFAULT_APP_SETTINGS.backdropOpacityPct)))),
    backgroundStyle: Object.values(BackgroundStyle).includes(raw.backgroundStyle as BackgroundStyle)
      ? (raw.backgroundStyle as BackgroundStyle)
      : raw.showBlueprintBackdrop === false
        ? BackgroundStyle.SOLID
        : DEFAULT_APP_SETTINGS.backgroundStyle,
    pdfColorTheme: isLegacyThemeSession
      ? DEFAULT_APP_SETTINGS.pdfColorTheme
      : Object.values(PdfColorTheme).includes(raw.pdfColorTheme as PdfColorTheme)
        ? (raw.pdfColorTheme as PdfColorTheme)
        : DEFAULT_APP_SETTINGS.pdfColorTheme,
    pdfLogoMode: Object.values(PdfLogoMode).includes(raw.pdfLogoMode as PdfLogoMode)
      ? (raw.pdfLogoMode as PdfLogoMode)
      : DEFAULT_APP_SETTINGS.pdfLogoMode,
    defaultEstimateSide: estimateSideFromKey(raw.defaultEstimateSide),
    customColorSchemes: Array.isArray(raw.customColorSchemes)
      ? raw.customColorSchemes.map((s, idx) => ({
          ...sanitizeCustomColorScheme(s, `scheme_loaded_${idx}`),
          uploadedBackdropPath:
            typeof s?.uploadedBackdropPath === 'string' ? s.uploadedBackdropPath : undefined,
        }))
      : [],
    themeOverrides: isLegacyThemeSession
      ? {}
      : raw.themeOverrides && typeof raw.themeOverrides === 'object'
        ? { ...raw.themeOverrides }
        : {},
    renovationLowPerSqFt: Math.max(
      0,
      asNum(raw.renovationLowPerSqFt, DEFAULT_APP_SETTINGS.renovationLowPerSqFt)
    ),
    renovationHighPerSqFt: Math.max(
      0,
      asNum(raw.renovationHighPerSqFt, DEFAULT_APP_SETTINGS.renovationHighPerSqFt)
    ),
  };
  if (merged.renovationHighPerSqFt < merged.renovationLowPerSqFt) {
    merged.renovationHighPerSqFt = merged.renovationLowPerSqFt;
  }
  return merged;
}

export function downloadTextFile(filename: string, content: string, mime = 'application/json') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export function readFileAsText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(new Error('Could not read file'));
    reader.readAsText(file);
  });
}

export interface BrandImageOptimizeOptions {
  maxWidth: number;
  maxHeight: number;
  preserveAlpha: boolean;
  maxDataUrlChars?: number;
}

export interface OptimizedBrandImageResult {
  dataUrl: string;
  naturalWidth: number;
  naturalHeight: number;
  outputWidth: number;
  outputHeight: number;
  approxKb: number;
}

export function optimizeBrandImageFile(
  file: File,
  options: BrandImageOptimizeOptions
): Promise<OptimizedBrandImageResult> {
  const maxChars = options.maxDataUrlChars ?? (options.preserveAlpha ? 180000 : 250000);

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read image file'));
    reader.onload = () => {
      const rawDataUrl = String(reader.result ?? '');
      const img = new Image();
      img.onerror = () => reject(new Error('Unsupported image format'));
      img.onload = () => {
        const naturalWidth = Math.max(1, img.naturalWidth || img.width || 1);
        const naturalHeight = Math.max(1, img.naturalHeight || img.height || 1);

        const baseScale = Math.min(
          1,
          options.maxWidth / naturalWidth,
          options.maxHeight / naturalHeight
        );
        let targetW = Math.max(1, Math.round(naturalWidth * baseScale));
        let targetH = Math.max(1, Math.round(naturalHeight * baseScale));

        const renderToCanvas = (w: number, h: number, mime: string, quality?: number): string => {
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          if (!ctx) return rawDataUrl;
          // Strictly clear to transparent alpha; never fill an opaque background behind transparent/blank PNGs
          ctx.clearRect(0, 0, w, h);
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(img, 0, 0, w, h);
          return quality !== undefined ? canvas.toDataURL(mime, quality) : canvas.toDataURL(mime);
        };

        if (options.preserveAlpha) {
          // Always preserve full alpha channel (PNG) including blank/backgroundless PNGs & SVGs
          let outUrl = renderToCanvas(targetW, targetH, 'image/png');
          let attempts = 0;
          while (outUrl.length > maxChars && attempts < 6 && Math.max(targetW, targetH) > 120) {
            targetW = Math.max(1, Math.round(targetW * 0.8));
            targetH = Math.max(1, Math.round(targetH * 0.8));
            outUrl = renderToCanvas(targetW, targetH, 'image/png');
            attempts += 1;
          }
          resolve({
            dataUrl: outUrl,
            naturalWidth,
            naturalHeight,
            outputWidth: targetW,
            outputHeight: targetH,
            approxKb: Math.max(1, Math.round((outUrl.length * 0.75) / 1024)),
          });
          return;
        }

        // Full-bleed photography / backdrop slots: adaptive JPEG compression for crispness within Firestore limits
        const qualities = [0.84, 0.74, 0.64, 0.54];
        let outUrl = renderToCanvas(targetW, targetH, 'image/jpeg', qualities[0]);
        for (let qIdx = 1; qIdx < qualities.length && outUrl.length > maxChars; qIdx += 1) {
          outUrl = renderToCanvas(targetW, targetH, 'image/jpeg', qualities[qIdx]);
        }
        let shrinkAttempts = 0;
        while (outUrl.length > maxChars && shrinkAttempts < 4 && Math.max(targetW, targetH) > 640) {
          targetW = Math.max(1, Math.round(targetW * 0.82));
          targetH = Math.max(1, Math.round(targetH * 0.82));
          outUrl = renderToCanvas(targetW, targetH, 'image/jpeg', 0.62);
          shrinkAttempts += 1;
        }

        resolve({
          dataUrl: outUrl,
          naturalWidth,
          naturalHeight,
          outputWidth: targetW,
          outputHeight: targetH,
          approxKb: Math.max(1, Math.round((outUrl.length * 0.75) / 1024)),
        });
      };
      img.src = rawDataUrl;
    };
    reader.readAsDataURL(file);
  });
}

export async function compressImageFileToDataUrl(
  file: File,
  maxDim = 960,
  preserveAlpha?: boolean
): Promise<string> {
  const lower = file.name.toLowerCase();
  const autoAlpha =
    file.type === 'image/png' ||
    file.type === 'image/webp' ||
    file.type === 'image/svg+xml' ||
    lower.endsWith('.png') ||
    lower.endsWith('.webp') ||
    lower.endsWith('.svg');
  const result = await optimizeBrandImageFile(file, {
    maxWidth: maxDim,
    maxHeight: maxDim,
    preserveAlpha: preserveAlpha ?? autoAlpha,
  });
  return result.dataUrl;
}

export function todayIsoDate(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function plusDaysIsoDate(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}
