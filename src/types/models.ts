export enum EstimateSide {
  INTERIOR = 'interior',
  EXTERIOR = 'exterior',
}

export const estimateSideLabel = (side: EstimateSide): string =>
  side === EstimateSide.EXTERIOR ? 'EXTERIOR' : 'INTERIOR';

export const estimateSideFromKey = (key?: string | null): EstimateSide =>
  key === 'exterior' ? EstimateSide.EXTERIOR : EstimateSide.INTERIOR;

export enum DocumentType {
  ESTIMATE = 'estimate',
  PROPOSAL = 'proposal',
}

export const documentTypeTitle = (type: DocumentType): string =>
  type === DocumentType.PROPOSAL ? 'Proposal' : 'Estimate';

export const documentTypePluralTitle = (type: DocumentType): string =>
  type === DocumentType.PROPOSAL ? 'Proposals' : 'Estimates';

export const documentTypeFromKey = (key?: string | null): DocumentType =>
  key === 'proposal' ? DocumentType.PROPOSAL : DocumentType.ESTIMATE;

export enum ProposalStatus {
  DRAFT = 'draft',
  SENT = 'sent',
  APPROVED = 'approved',
  DECLINED = 'declined',
}

export const PROPOSAL_STATUS_LABELS: Record<ProposalStatus, string> = {
  [ProposalStatus.DRAFT]: 'Draft',
  [ProposalStatus.SENT]: 'Sent',
  [ProposalStatus.APPROVED]: 'Approved',
  [ProposalStatus.DECLINED]: 'Declined',
};

export const proposalStatusFromKey = (key?: string | null): ProposalStatus => {
  if (key === 'sent') return ProposalStatus.SENT;
  if (key === 'approved') return ProposalStatus.APPROVED;
  if (key === 'declined') return ProposalStatus.DECLINED;
  return ProposalStatus.DRAFT;
};

export enum PriceViewMode {
  BENCHMARK = 'BENCHMARK',
  LOW = 'LOW',
  HIGH = 'HIGH',
}

export const PRICE_VIEW_MODE_LABELS: Record<PriceViewMode, string> = {
  [PriceViewMode.BENCHMARK]: 'THDR benchmark',
  [PriceViewMode.LOW]: 'Low planning rate',
  [PriceViewMode.HIGH]: 'High planning rate',
};

export enum MeasurementBasis {
  AUTO = 'auto',
  FLOOR_AREA = 'floor_area',
  WALL_AREA = 'wall_area',
  CEILING_AREA = 'ceiling_area',
  WALLS_CEILING_AREA = 'walls_ceiling_area',
  PERIMETER = 'perimeter',
  FENCE_LENGTH = 'fence_length',
  FLOOR_SQUARES = 'floor_squares',
  VOLUME_CF = 'volume_cf',
  VOLUME_CY = 'volume_cy',
  DOOR_COUNT = 'door_count',
  WINDOW_COUNT = 'window_count',
  ONE_PER_ROOM = 'one_per_room',
  MANUAL = 'manual',
}

export const MEASUREMENT_BASIS_LABELS: Record<MeasurementBasis, string> = {
  [MeasurementBasis.AUTO]: 'Automatic from unit',
  [MeasurementBasis.FLOOR_AREA]: 'Floor area (SF)',
  [MeasurementBasis.WALL_AREA]: 'Wall area (SF)',
  [MeasurementBasis.CEILING_AREA]: 'Ceiling area (SF)',
  [MeasurementBasis.WALLS_CEILING_AREA]: 'Walls + ceiling area (SF)',
  [MeasurementBasis.PERIMETER]: 'Room perimeter (LF)',
  [MeasurementBasis.FENCE_LENGTH]: 'Fence length (LF)',
  [MeasurementBasis.FLOOR_SQUARES]: 'Floor area converted to squares (SQ)',
  [MeasurementBasis.VOLUME_CF]: 'Volume (CF)',
  [MeasurementBasis.VOLUME_CY]: 'Volume (CY)',
  [MeasurementBasis.DOOR_COUNT]: 'Door count (EA)',
  [MeasurementBasis.WINDOW_COUNT]: 'Window count (EA)',
  [MeasurementBasis.ONE_PER_ROOM]: 'One per room',
  [MeasurementBasis.MANUAL]: 'Manual quantity',
};

export function measurementBasisFromKey(key?: string | null): MeasurementBasis {
  const all = Object.values(MeasurementBasis);
  return all.find((b) => b === key) ?? MeasurementBasis.AUTO;
}

export function measurementBasisOptionsForUnit(unit: string): MeasurementBasis[] {
  let specific: MeasurementBasis[] = [];
  switch (unit.trim().toUpperCase()) {
    case 'SF':
      specific = [
        MeasurementBasis.FLOOR_AREA,
        MeasurementBasis.WALL_AREA,
        MeasurementBasis.CEILING_AREA,
        MeasurementBasis.WALLS_CEILING_AREA,
      ];
      break;
    case 'LF':
      specific = [MeasurementBasis.PERIMETER, MeasurementBasis.FENCE_LENGTH];
      break;
    case 'SQ':
      specific = [MeasurementBasis.FLOOR_SQUARES];
      break;
    case 'CF':
      specific = [MeasurementBasis.VOLUME_CF];
      break;
    case 'CY':
      specific = [MeasurementBasis.VOLUME_CY];
      break;
    case 'EA':
      specific = [
        MeasurementBasis.DOOR_COUNT,
        MeasurementBasis.WINDOW_COUNT,
        MeasurementBasis.ONE_PER_ROOM,
      ];
      break;
    case 'ROOM':
      specific = [MeasurementBasis.ONE_PER_ROOM];
      break;
    default:
      specific = [];
  }
  return [MeasurementBasis.AUTO, ...specific, MeasurementBasis.MANUAL];
}

export enum PricingUnitCategory {
  HOURLY = 'HOURLY',
  MEASUREMENT = 'MEASUREMENT',
  INDIVIDUAL = 'INDIVIDUAL',
}

export const PRICING_UNIT_CATEGORIES: Record<
  PricingUnitCategory,
  { label: string; units: string[] }
> = {
  [PricingUnitCategory.HOURLY]: { label: 'Hourly', units: ['HR'] },
  [PricingUnitCategory.MEASUREMENT]: {
    label: 'Measurement',
    units: ['SF', 'LF', 'SQ', 'CF', 'CY'],
  },
  [PricingUnitCategory.INDIVIDUAL]: {
    label: 'Individual unit',
    units: ['EA', 'ROOM', 'STEP', 'FLIGHT', 'FLAT'],
  },
};

export function pricingUnitCategoryFromUnit(unit: string): PricingUnitCategory {
  const upper = unit.trim().toUpperCase();
  if (PRICING_UNIT_CATEGORIES[PricingUnitCategory.HOURLY].units.includes(upper)) {
    return PricingUnitCategory.HOURLY;
  }
  if (PRICING_UNIT_CATEGORIES[PricingUnitCategory.MEASUREMENT].units.includes(upper)) {
    return PricingUnitCategory.MEASUREMENT;
  }
  return PricingUnitCategory.INDIVIDUAL;
}

export const PriceBookConstants = {
  STANDARD_UNITS: ['EA', 'SF', 'LF', 'CF', 'CY', 'SQ', 'HR', 'ROOM', 'STEP', 'FLIGHT', 'FLAT'],
  UNIT_DESCRIPTIONS: {
    HR: 'Hourly',
    SF: 'Square feet (SF)',
    LF: 'Linear feet (LF)',
    SQ: 'Roofing / floor squares (100 SF)',
    CF: 'Cubic feet (CF)',
    CY: 'Cubic yards (CY)',
    EA: 'Each (individual unit)',
    ROOM: 'Per room',
    STEP: 'Per step',
    FLIGHT: 'Per flight',
    FLAT: 'Flat rate',
  } as Record<string, string>,
  describeUnit(unit: string): string {
    const upper = unit.trim().toUpperCase();
    return `${upper} · ${this.UNIT_DESCRIPTIONS[upper] ?? upper}`;
  },
  FILTER_ALL: '',
  FILTER_INTERIOR: '__INTERIOR__',
  FILTER_EXTERIOR: '__EXTERIOR__',
};

export interface UnitPricePreset {
  label: string;
  amount: number;
}

export interface PriceBookItem {
  id: number;
  serviceId?: string;
  categoryId?: string;
  subcategoryId?: string;
  category: string;
  item: string;
  description?: string;
  pdfDescriptionEnabled?: boolean;
  active?: boolean;
  updatedAt?: string;
  descriptionStatus?: string;
  unmatchedFlag?: boolean;
  unit: string;
  measurementBasis: string;
  marketSection: string;
  laborRate: number;
  hourlyRate: number;
  estimatedCompletionHours: number;
  benchmarkLaborHoursPerUnit: number;
  lowHoursPerUnit: number;
  highHoursPerUnit: number;
  benchmarkUnitPrice: number;
  lowUnitPrice: number;
  highUnitPrice: number;
  benchmarkProductionUnitsPerLaborHour: number;
  crewAssumption: string;
  crewCount: number;
  minimumLaborCharge: number;
  standardCondition: string;
  adjustmentEasy: number;
  adjustmentStandard: number;
  adjustmentDifficult: number;
  adjustmentVeryDifficult: number;
  scopeNotes: string;
  materialIncluded: boolean;
  equipmentIncluded: boolean;
  permitsIncluded: boolean;
  cleanupIncluded: string;
  sourceStatus: string;
}

export function getEffectiveBasis(item: PriceBookItem): MeasurementBasis {
  const basis = measurementBasisFromKey(item.measurementBasis);
  return measurementBasisOptionsForUnit(item.unit).includes(basis)
    ? basis
    : MeasurementBasis.AUTO;
}

export function getDisplayUnitPrice(item: PriceBookItem, mode: PriceViewMode): number {
  switch (mode) {
    case PriceViewMode.LOW:
      return item.lowUnitPrice;
    case PriceViewMode.HIGH:
      return item.highUnitPrice;
    default:
      return item.benchmarkUnitPrice;
  }
}

export function getUnitPricePresetsFor(item: PriceBookItem, unit: string): UnitPricePreset[] {
  const list: UnitPricePreset[] = [];
  const isHr = unit.trim().toUpperCase() === 'HR';
  const sameAsItem = unit.trim().toUpperCase() === item.unit.trim().toUpperCase();

  if (isHr) {
    const hr = item.hourlyRate > 0 ? item.hourlyRate : 85.0;
    list.push({ label: 'Hourly', amount: hr });
    if (item.laborRate > 0 && item.laborRate !== hr) {
      list.push({ label: 'Labor', amount: item.laborRate });
    }
    if (item.minimumLaborCharge > 0) {
      list.push({ label: 'Min charge', amount: item.minimumLaborCharge });
    }
  } else {
    let scale = 1.0;
    if (item.unit.toUpperCase() === 'SF' && unit.toUpperCase() === 'SQ') {
      scale = 100.0;
    } else if (item.unit.toUpperCase() === 'SQ' && unit.toUpperCase() === 'SF') {
      scale = 0.01;
    }
    if (sameAsItem || scale !== 1.0) {
      if (item.lowUnitPrice > 0) list.push({ label: 'Low', amount: item.lowUnitPrice * scale });
      if (item.benchmarkUnitPrice > 0)
        list.push({ label: 'Benchmark', amount: item.benchmarkUnitPrice * scale });
      if (item.highUnitPrice > 0) list.push({ label: 'High', amount: item.highUnitPrice * scale });
    } else {
      if (item.benchmarkUnitPrice > 0)
        list.push({ label: 'Item Bench', amount: item.benchmarkUnitPrice });
    }
    if (item.hourlyRate > 0) list.push({ label: 'Hourly rate', amount: item.hourlyRate });
  }

  const seen = new Set<string>();
  return list.filter((p) => {
    const key = `${p.label}:${p.amount}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export interface CategoryMeta {
  name: string;
  description: string;
}

export interface TimeframeBenchmark {
  id: number;
  projectType: string;
  category: string;
  typicalScope: string;
  crewCalendar: string;
  lowHours: number;
  highHours: number;
  notes: string;
}

export interface RoomDimensions {
  floor: number;
  wall: number;
  ceiling: number;
  perim: number;
  squares: number;
}

export interface RoomServiceSelection {
  serviceName: string;
  selectedServiceId?: string;
  selectedPbItemName: string;
  serviceDescriptionSnapshot?: string;
  pdfDescriptionEnabledSnapshot?: boolean;
  descriptionSnapshotAt?: string;
  descriptionSnapshotLocked?: boolean;
  missingDescriptionFlag?: boolean;
  overrideUnit: string;
  overrideMeasurementBasis: string;
  quantity: number;
  quantityManual: boolean;
  rate: number;
  rateInitialized: boolean;
  scopeNotes: string;
  selectedSubcategories: string[];
  questionAnswers: Record<string, string[]>;
}

export function createRoomServiceSelection(
  serviceName: string,
  partial: Partial<RoomServiceSelection> = {}
): RoomServiceSelection {
  return {
    serviceName,
    selectedServiceId: '',
    selectedPbItemName: '',
    serviceDescriptionSnapshot: '',
    pdfDescriptionEnabledSnapshot: true,
    descriptionSnapshotAt: '',
    descriptionSnapshotLocked: false,
    missingDescriptionFlag: false,
    overrideUnit: '',
    overrideMeasurementBasis: '',
    quantity: 0,
    quantityManual: false,
    rate: 0,
    rateInitialized: false,
    scopeNotes: '',
    selectedSubcategories: [],
    questionAnswers: {},
    ...partial,
  };
}

export function getEffectiveUnit(sel: RoomServiceSelection, defaultUnit: string): string {
  const trimmed = sel.overrideUnit.trim();
  return trimmed.length > 0 ? trimmed : defaultUnit;
}

export interface EstimateRoom {
  id: string;
  name: string;
  side: EstimateSide;
  lengthFt: number;
  widthFt: number;
  heightFt: number;
  fenceLF: number;
  doors: number;
  windows: number;
  condition: string;
  roomNotes: string;
  expanded: boolean;
  services: string[];
  serviceSelections: Record<string, RoomServiceSelection>;
}

export interface EstimateDraft {
  id: number | null;
  docType: DocumentType;
  customerId: number | null;
  customer: string;
  project: string;
  date: string;
  validUntil: string;
  proposalStatus: ProposalStatus;
  depositPercentText: string;
  termsText: string;
  estimateSide: EstimateSide;
  detailsVisible: boolean;
  rooms: EstimateRoom[];
  manualMaterials: Record<string, number>;
  includeMaterials?: boolean;
  discountText: string;
  taxText: string;
  revisionNotes?: string;
  shareToken?: string;
  generatedPdfId?: string;
  generatedPdfUrl?: string;
  generatedPdfRef?: string;
  generatedPdfAt?: string;
}

export function shouldIncludeMaterialsInDocument(
  draft: Pick<EstimateDraft, 'includeMaterials'> | null | undefined,
  settings: Pick<AppSettings, 'pdfShowMaterialsTable'> | null | undefined
): boolean {
  if (typeof draft?.includeMaterials === 'boolean') {
    return draft.includeMaterials;
  }
  return settings?.pdfShowMaterialsTable ?? true;
}

export interface SavedProposal {
  id: number;
  docType: DocumentType;
  status: ProposalStatus;
  customer: string;
  project: string;
  date: string;
  total: number;
  savedAt: string;
  payloadJson: string;
  laborTotal?: number;
  materialsTotal?: number;
  estimatedHours?: number;
  revisionNotes?: string;
  shareToken?: string;
  generatedPdfId?: string;
  generatedPdfUrl?: string;
  generatedPdfRef?: string;
  generatedPdfAt?: string;
}

export interface Customer {
  id: number;
  name: string;
  company: string;
  phone: string;
  email: string;
  address: string;
  notes: string;
  createdAt: string;
}

export interface TakeoffResult {
  materials: Record<string, number>;
  serviceTotal: number;
  jobCost: number;
  grandTotal: number;
  grossProfit: number;
  serviceBreakdown: Record<string, number>;
}

export interface ServiceQuestionDef {
  label: string;
  isMulti: boolean;
  options: string[];
}

export interface ServiceDefinition {
  subcategories: string[];
  questions: ServiceQuestionDef[];
}

export enum MaterialCalcKind {
  CONCRETE = 'CONCRETE',
  CMU = 'CMU',
  FRAMING = 'FRAMING',
  DRYWALL = 'DRYWALL',
  PAINT = 'PAINT',
  FLOORING = 'FLOORING',
  ROOFING = 'ROOFING',
  SIDING = 'SIDING',
  EXCAVATION = 'EXCAVATION',
}

export const MATERIAL_CALC_TITLES: Record<MaterialCalcKind, string> = {
  [MaterialCalcKind.CONCRETE]: 'Concrete — Slabs & Footings',
  [MaterialCalcKind.CMU]: 'CMU — Masonry Walls',
  [MaterialCalcKind.FRAMING]: 'Framing — Studs & Plates',
  [MaterialCalcKind.DRYWALL]: 'Drywall — Sheet Takeoff',
  [MaterialCalcKind.PAINT]: 'Paint — Gallons & Openings',
  [MaterialCalcKind.FLOORING]: 'Flooring & Tile — Measured Area',
  [MaterialCalcKind.ROOFING]: 'Roofing — Slope Factor & Squares',
  [MaterialCalcKind.SIDING]: 'Siding — Walls, Gables & Squares',
  [MaterialCalcKind.EXCAVATION]: 'Excavation & Fill — Volume (CF / CY)',
};

export interface CalcResultRow {
  key: string;
  name: string;
  qty: number;
  unit: string;
  displayQty: string;
}

// App Customizations & Branding — 3 curated starter themes + unlimited uploaded/custom themes
export enum AppThemePreset {
  HOUSE_DR_STUDIO = 'house_dr_studio',
  ARCHITECT_REDLINE = 'architect_redline',
  MIDNIGHT_SLATE = 'midnight_slate',
}

export const APP_THEME_PRESET_META: Record<
  AppThemePreset,
  { label: string; description: string; isDark: boolean; swatches: string[] }
> = {
  [AppThemePreset.HOUSE_DR_STUDIO]: {
    label: 'THDR Blueprint Master',
    description:
      'Authoritative THDR Theme Package · Midnight Navy (#0B1F3B), Electric Blue (#0078FF), Light Steel Gray (#E6E6E6) & White (#FFFFFF)',
    isDark: true,
    swatches: ['#0B1F3B', '#0078FF', '#E6E6E6', '#FFFFFF'],
  },
  [AppThemePreset.ARCHITECT_REDLINE]: {
    label: 'THDR Light Steel Blueprint',
    description:
      'Brushed Light Steel Gray (#E6E6E6) & White (#FFFFFF) drafting surface with Midnight Navy (#0B1F3B) & Electric Blue (#0078FF) accents',
    isDark: false,
    swatches: ['#E6E6E6', '#FFFFFF', '#0B1F3B', '#0078FF'],
  },
  [AppThemePreset.MIDNIGHT_SLATE]: {
    label: 'THDR Deep Navy Steel',
    description:
      'Recessed Midnight Navy architectural blueprint variant with brushed steel surfaces & Electric Blue (#0078FF) illumination',
    isDark: true,
    swatches: ['#08172E', '#0B1F3B', '#E6E6E6', '#0078FF'],
  },
};

export enum AppAccentColor {
  COPPER_ORANGE = 'orange',
  ARCHITECT_REDLINE = 'redline',
  ELECTRIC_CYAN = 'cyan',
  EMERALD_TEAL = 'teal',
  GOLD_AMBER = 'amber',
}

export const APP_ACCENT_COLOR_META: Record<
  AppAccentColor,
  { label: string; primaryHex: string; secondaryHex: string }
> = {
  [AppAccentColor.COPPER_ORANGE]: {
    label: 'Electric Blue (Primary)',
    primaryHex: '#0078FF',
    secondaryHex: '#0052B8',
  },
  [AppAccentColor.ARCHITECT_REDLINE]: {
    label: 'Steel Highlight',
    primaryHex: '#4DA3FF',
    secondaryHex: '#0078FF',
  },
  [AppAccentColor.ELECTRIC_CYAN]: {
    label: 'Electric Blue (#0078FF)',
    primaryHex: '#0078FF',
    secondaryHex: '#0052B8',
  },
  [AppAccentColor.EMERALD_TEAL]: {
    label: 'Ice Steel Blue',
    primaryHex: '#3B95FF',
    secondaryHex: '#0062D1',
  },
  [AppAccentColor.GOLD_AMBER]: {
    label: 'Brushed Steel (#E6E6E6)',
    primaryHex: '#E6E6E6',
    secondaryHex: '#B8C7DC',
  },
};

export enum BrandingSlot {
  HEADER_EMBLEM = 'header_emblem',
  BRAND_LOCKUP = 'brand_lockup',
  HERO_BACKDROP = 'hero_backdrop',
  HOME_MASCOT = 'home_mascot',
  PDF_LOGO = 'pdf_logo',
}

export enum HeaderEmblemChoice {
  DEFAULT_EMBLEM = 'default_emblem',
  MASCOT_BADGE = 'mascot_badge',
  ARCHITECT_REDLINE_MASCOT = 'architect_redline_mascot',
  FULL_LOCKUP = 'full_lockup',
  CUSTOM = 'custom',
  HIDDEN = 'hidden',
}

export const HEADER_EMBLEM_LABELS: Record<HeaderEmblemChoice, string> = {
  [HeaderEmblemChoice.DEFAULT_EMBLEM]: 'THDR Emblem',
  [HeaderEmblemChoice.MASCOT_BADGE]: 'Steel Badge',
  [HeaderEmblemChoice.ARCHITECT_REDLINE_MASCOT]: 'Architectural Emblem',
  [HeaderEmblemChoice.FULL_LOCKUP]: 'Full Lockup',
  [HeaderEmblemChoice.CUSTOM]: 'Custom Upload',
  [HeaderEmblemChoice.HIDDEN]: 'Hidden',
};

export enum BrandLogoChoice {
  DEFAULT_LOCKUP = 'default_lockup',
  DEFAULT_EMBLEM = 'default_emblem',
  MASCOT_BADGE = 'mascot_badge',
  CUSTOM = 'custom',
  HIDDEN = 'hidden',
}

export const BRAND_LOGO_LABELS: Record<BrandLogoChoice, string> = {
  [BrandLogoChoice.DEFAULT_LOCKUP]: 'Full Brand Lockup',
  [BrandLogoChoice.DEFAULT_EMBLEM]: 'THDR Emblem',
  [BrandLogoChoice.MASCOT_BADGE]: 'Steel Badge',
  [BrandLogoChoice.CUSTOM]: 'Custom Upload',
  [BrandLogoChoice.HIDDEN]: 'Hidden',
};

export enum HeroBackdropChoice {
  DEFAULT_BLUEPRINT = 'default_blueprint',
  ARCHITECT_REDLINE = 'architect_redline',
  GRADIENT_ONLY = 'gradient_only',
  CUSTOM = 'custom',
}

export const HERO_BACKDROP_LABELS: Record<HeroBackdropChoice, string> = {
  [HeroBackdropChoice.DEFAULT_BLUEPRINT]: 'Midnight Blueprint Scene',
  [HeroBackdropChoice.ARCHITECT_REDLINE]: 'Light Steel Drafting',
  [HeroBackdropChoice.GRADIENT_ONLY]: 'Clean Navy Gradient',
  [HeroBackdropChoice.CUSTOM]: 'Custom Photo',
};

export enum BackgroundStyle {
  GRAPH_PAPER = 'graph_paper',
  BLUEPRINT = 'blueprint',
  SOLID = 'solid',
}

export const BACKGROUND_STYLE_META: Record<
  BackgroundStyle,
  { label: string; shortLabel: string; description: string }
> = {
  [BackgroundStyle.GRAPH_PAPER]: {
    label: 'Simple Graph Paper',
    shortLabel: 'Graph Paper',
    description: 'Clean square drafting grid calibrated directly to each theme color scheme.',
  },
  [BackgroundStyle.BLUEPRINT]: {
    label: 'Blueprint Style',
    shortLabel: 'Blueprint',
    description: 'Architectural blueprint drafting sheet & coordinates matched to each theme.',
  },
  [BackgroundStyle.SOLID]: {
    label: 'Solid Background',
    shortLabel: 'Solid',
    description: 'Flat solid background canvas in each theme color with zero grid lines.',
  },
};

export enum MascotSlotChoice {
  STANDING_MASCOT = 'standing_mascot',
  ARCHITECT_REDLINE = 'architect_redline',
  CIRCULAR_BADGE = 'circular_badge',
  COMPANY_EMBLEM = 'company_emblem',
  CUSTOM = 'custom',
  HIDDEN = 'hidden',
}

export const MASCOT_SLOT_LABELS: Record<MascotSlotChoice, string> = {
  [MascotSlotChoice.STANDING_MASCOT]: 'THDR Emblem',
  [MascotSlotChoice.ARCHITECT_REDLINE]: 'Architectural Mark',
  [MascotSlotChoice.CIRCULAR_BADGE]: 'Steel Badge',
  [MascotSlotChoice.COMPANY_EMBLEM]: 'Company Emblem',
  [MascotSlotChoice.CUSTOM]: 'Custom Upload',
  [MascotSlotChoice.HIDDEN]: 'Hidden',
};

export enum HeroMascotPosition {
  RIGHT = 'right',
  LEFT = 'left',
  HIDDEN = 'hidden',
}

export const HERO_MASCOT_POSITION_LABELS: Record<HeroMascotPosition, string> = {
  [HeroMascotPosition.RIGHT]: 'Right',
  [HeroMascotPosition.LEFT]: 'Left',
  [HeroMascotPosition.HIDDEN]: 'Hidden',
};

export enum PdfColorTheme {
  HOUSE_DR_SLATE = 'house_dr_slate',
  ARCHITECT_REDLINE = 'architect_redline',
  MATCH_ACTIVE_THEME = 'match_active_theme',
  MATCH_APP_ACCENT = 'match_app_accent',
  CLASSIC_NAVY = 'classic_navy',
  CHARCOAL_ORANGE = 'charcoal_orange',
  FOREST_TIMBER = 'forest_timber',
  MINIMAL_INK = 'minimal_ink',
}

export interface PdfThemeColors {
  label: string;
  primaryHex: string;
  deepHex: string;
  steelHex: string;
  skyHex: string;
  softGrayHex: string;
  accentHex: string;
}

export const PDF_COLOR_THEME_META: Record<PdfColorTheme, PdfThemeColors> = {
  [PdfColorTheme.HOUSE_DR_SLATE]: {
    label: 'THDR Blueprint Master',
    primaryHex: '#0078FF',
    deepHex: '#0B1F3B',
    steelHex: '#4DA3FF',
    skyHex: '#E6E6E6',
    softGrayHex: '#E6E6E6',
    accentHex: '#0078FF',
  },
  [PdfColorTheme.ARCHITECT_REDLINE]: {
    label: 'THDR Light Steel Blueprint',
    primaryHex: '#0B1F3B',
    deepHex: '#08172E',
    steelHex: '#2A4E7D',
    skyHex: '#E6E6E6',
    softGrayHex: '#F4F7FA',
    accentHex: '#0078FF',
  },
  [PdfColorTheme.MATCH_ACTIVE_THEME]: {
    label: 'Match Active App Theme',
    primaryHex: '#0078FF',
    deepHex: '#0B1F3B',
    steelHex: '#4DA3FF',
    skyHex: '#E6E6E6',
    softGrayHex: '#F2F5F9',
    accentHex: '#0078FF',
  },
  [PdfColorTheme.MATCH_APP_ACCENT]: {
    label: 'Match App Accent',
    primaryHex: '#0078FF',
    deepHex: '#0B1F3B',
    steelHex: '#4DA3FF',
    skyHex: '#E6E6E6',
    softGrayHex: '#F2F5F9',
    accentHex: '#0078FF',
  },
  [PdfColorTheme.CLASSIC_NAVY]: {
    label: 'Executive Midnight Navy',
    primaryHex: '#0B1F3B',
    deepHex: '#08172E',
    steelHex: '#2A4E7D',
    skyHex: '#E6E6E6',
    softGrayHex: '#F2F5F9',
    accentHex: '#0078FF',
  },
  [PdfColorTheme.CHARCOAL_ORANGE]: {
    label: 'Steel & Electric Blue',
    primaryHex: '#10284B',
    deepHex: '#0B1F3B',
    steelHex: '#2A4E7D',
    skyHex: '#E6E6E6',
    softGrayHex: '#F2F5F9',
    accentHex: '#0078FF',
  },
  [PdfColorTheme.FOREST_TIMBER]: {
    label: 'Architectural Blueprint Steel',
    primaryHex: '#16335D',
    deepHex: '#0B1F3B',
    steelHex: '#4DA3FF',
    skyHex: '#E6E6E6',
    softGrayHex: '#F2F5F9',
    accentHex: '#0078FF',
  },
  [PdfColorTheme.MINIMAL_INK]: {
    label: 'Clean Navy & Light Steel',
    primaryHex: '#0B1F3B',
    deepHex: '#08172E',
    steelHex: '#2A4E7D',
    skyHex: '#E6E6E6',
    softGrayHex: '#FFFFFF',
    accentHex: '#0078FF',
  },
};

export enum PdfLogoMode {
  EMBLEM_AND_LOCKUP = 'emblem_and_lockup',
  EMBLEM_ONLY = 'emblem_only',
  LOCKUP_ONLY = 'lockup_only',
  CUSTOM_PDF_IMAGE = 'custom_pdf_image',
  TEXT_BADGE = 'text_badge',
  HIDDEN = 'hidden',
}

export const PDF_LOGO_MODE_LABELS: Record<PdfLogoMode, string> = {
  [PdfLogoMode.EMBLEM_AND_LOCKUP]: 'Emblem + Full Logo',
  [PdfLogoMode.EMBLEM_ONLY]: 'Emblem Only',
  [PdfLogoMode.LOCKUP_ONLY]: 'Full Logo Only',
  [PdfLogoMode.CUSTOM_PDF_IMAGE]: 'Custom PDF Upload',
  [PdfLogoMode.TEXT_BADGE]: 'Text Badge Only',
  [PdfLogoMode.HIDDEN]: 'Hidden',
};

export interface CustomColorScheme {
  id: string;
  name: string;
  isDark: boolean;
  primaryHex: string;
  secondaryHex: string;
  accentHex: string;
  backgroundHex: string;
  surfaceHex: string;
  textPrimaryHex: string;
  textMutedHex: string;
  outlineHex: string;
  cardOpacityPct: number;
  navOpacityPct: number;
  uploadedBackdropPath?: string;
}

export interface ThemeBundleOverride {
  accentColor?: AppAccentColor;
  showBlueprintBackdrop?: boolean;
  headerEmblemChoice?: HeaderEmblemChoice;
  customHeaderEmblemPath?: string;
  brandLogoChoice?: BrandLogoChoice;
  customBrandLogoPath?: string;
  heroBackdropChoice?: HeroBackdropChoice;
  customBackdropPath?: string;
  mascotChoice?: MascotSlotChoice;
  customMascotPath?: string;
  homeMascotPosition?: HeroMascotPosition;
  showHomeHeroBanner?: boolean;
  backdropOpacityPct?: number;
  pdfColorTheme?: PdfColorTheme;
  pdfLogoMode?: PdfLogoMode;
  customPdfLogoPath?: string;
}

export const ColorHexCodec = {
  isValidHex(raw: string): boolean {
    const clean = raw.trim().replace(/^#/, '');
    return (clean.length === 6 || clean.length === 3) && /^[0-9a-fA-F]+$/.test(clean);
  },

  normalizeHex(raw: string, fallback: string): string {
    const clean = raw.trim().replace(/^#/, '').toUpperCase();
    if (clean.length === 3 && /^[0-9A-F]{3}$/.test(clean)) {
      return `#${clean[0]}${clean[0]}${clean[1]}${clean[1]}${clean[2]}${clean[2]}`;
    }
    if (clean.length === 6 && /^[0-9A-F]{6}$/.test(clean)) {
      return `#${clean}`;
    }
    return fallback.toUpperCase();
  },

  hexToRgb(hex: string, fallback = '#2F5D8A'): [number, number, number] {
    const norm = this.normalizeHex(hex, fallback);
    const num = parseInt(norm.slice(1), 16);
    return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
  },

  rgbToHex(r: number, g: number, b: number): string {
    const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
    return (
      '#' +
      [clamp(r), clamp(g), clamp(b)]
        .map((n) => n.toString(16).padStart(2, '0').toUpperCase())
        .join('')
    );
  },

  hexWithAlpha(hex: string, alpha: number, fallback = '#2F5D8A'): string {
    const [r, g, b] = this.hexToRgb(hex, fallback);
    const a = Math.max(0, Math.min(1, alpha));
    return `rgba(${r}, ${g}, ${b}, ${a.toFixed(3)})`;
  },

  blendHex(hexA: string, hexB: string, ratioB: number): string {
    const t = Math.max(0, Math.min(1, ratioB));
    const [ar, ag, ab] = this.hexToRgb(hexA, '#2F5D8A');
    const [br, bg, bb] = this.hexToRgb(hexB, '#FFFFFF');
    return this.rgbToHex(ar + (br - ar) * t, ag + (bg - ag) * t, ab + (bb - ab) * t);
  },

  darkenHex(hex: string, amount: number): string {
    return this.blendHex(hex, '#000000', amount);
  },

  lightenHex(hex: string, amount: number): string {
    return this.blendHex(hex, '#FFFFFF', amount);
  },

  relativeLuminance(hex: string): number {
    const [r, g, b] = this.hexToRgb(hex, '#000000');
    return 0.2126 * (r / 255) + 0.7152 * (g / 255) + 0.0722 * (b / 255);
  },

  hexToHsv(hex: string): [number, number, number] {
    const [r255, g255, b255] = this.hexToRgb(hex, '#2F5D8A');
    const r = r255 / 255;
    const g = g255 / 255;
    const b = b255 / 255;
    const maxVal = Math.max(r, g, b);
    const minVal = Math.min(r, g, b);
    const d = maxVal - minVal;
    let h = 0;
    const s = maxVal === 0 ? 0 : d / maxVal;
    const v = maxVal;
    if (d !== 0) {
      switch (maxVal) {
        case r:
          h = ((g - b) / d + (g < b ? 6 : 0)) * 60;
          break;
        case g:
          h = ((b - r) / d + 2) * 60;
          break;
        case b:
          h = ((r - g) / d + 4) * 60;
          break;
      }
    }
    return [h, s, v];
  },

  hsvToHex(h: number, s: number, v: number): string {
    const hh = ((h % 360) + 360) % 360;
    const c = v * s;
    const x = c * (1 - Math.abs(((hh / 60) % 2) - 1));
    const m = v - c;
    let r = 0,
      g = 0,
      b = 0;
    if (hh < 60) [r, g, b] = [c, x, 0];
    else if (hh < 120) [r, g, b] = [x, c, 0];
    else if (hh < 180) [r, g, b] = [0, c, x];
    else if (hh < 240) [r, g, b] = [0, x, c];
    else if (hh < 300) [r, g, b] = [x, 0, c];
    else [r, g, b] = [c, 0, x];
    return this.rgbToHex((r + m) * 255, (g + m) * 255, (b + m) * 255);
  },
};

export interface AppSettings {
  companyName: string;
  companyTagline: string;
  companyPhone: string;
  companyEmail: string;
  companyAddress: string;
  companyLicense: string;
  themePreset: AppThemePreset;
  accentColor: AppAccentColor;
  customColorSchemes: CustomColorScheme[];
  activeCustomSchemeId: string;
  showBlueprintBackdrop: boolean;
  largeFieldText: boolean;
  showInternalCostProfit: boolean;
  defaultHourlyRate: number;
  defaultTaxPercent: number;
  currencySymbol: string;
  defaultEstimateSide: EstimateSide;
  defaultFlooringWastePct: number;
  defaultPaintWastePct: number;
  defaultDrywallWastePct: number;
  defaultTileWastePct: number;
  defaultRoofingWastePct: number;
  paintCoverageSqFtPerGal: number;
  renovationLowPerSqFt: number;
  renovationHighPerSqFt: number;
  defaultProposalValidDays: number;
  defaultProposalDepositPct: number;
  defaultProposalTerms: string;
  includeSignatureBlockOnProposal: boolean;
  privacyPolicyUrl: string;
  // Pre-positioned App Branding Images & Placement
  headerEmblemChoice: HeaderEmblemChoice;
  customHeaderEmblemPath: string;
  brandLogoChoice: BrandLogoChoice;
  customBrandLogoPath: string;
  heroBackdropChoice: HeroBackdropChoice;
  customBackdropPath: string;
  mascotChoice: MascotSlotChoice;
  customMascotPath: string;
  homeMascotPosition: HeroMascotPosition;
  showHomeHeroBanner: boolean;
  backdropOpacityPct: number;
  backgroundStyle: BackgroundStyle;
  // Complete PDF Customizations
  pdfColorTheme: PdfColorTheme;
  pdfLogoMode: PdfLogoMode;
  customPdfLogoPath: string;
  pdfShowBrandBadge: boolean;
  pdfShowCornerPattern: boolean;
  pdfShowSplitBackdrop: boolean;
  pdfCompanyTitleOverride: string;
  pdfEstimateTitle: string;
  pdfProposalTitle: string;
  pdfDocNumberPrefix: string;
  pdfShowCustomerSection: boolean;
  pdfCustomerSectionTitle: string;
  pdfShowProjectDescription: boolean;
  pdfProjectSectionTitle: string;
  pdfShowMaterialsTable: boolean;
  pdfMaterialsSectionTitle: string;
  pdfShowNotesSection: boolean;
  pdfCustomEstimateNotes: string;
  pdfShowContactSection: boolean;
  pdfContactSectionTitle: string;
  includeSignatureBlockOnEstimate: boolean;
  pdfContractorSignatureLabel: string;
  pdfClientSignatureLabel: string;
  themeOverrides?: Record<string, ThemeBundleOverride>;
  themeSchemaVersion?: number;
}

export const DEFAULT_APP_SETTINGS: AppSettings = {
  companyName: 'The House DR Home Improvement',
  companyTagline: 'The Right Prescription for Your Home.',
  companyPhone: '',
  companyEmail: '',
  companyAddress: '',
  companyLicense: '',
  themePreset: AppThemePreset.HOUSE_DR_STUDIO,
  accentColor: AppAccentColor.ELECTRIC_CYAN,
  customColorSchemes: [],
  activeCustomSchemeId: '',
  showBlueprintBackdrop: true,
  largeFieldText: false,
  showInternalCostProfit: true,
  defaultHourlyRate: 85.0,
  defaultTaxPercent: 0.0,
  currencySymbol: '$',
  defaultEstimateSide: EstimateSide.INTERIOR,
  defaultFlooringWastePct: 0,
  defaultPaintWastePct: 0,
  defaultDrywallWastePct: 0,
  defaultTileWastePct: 0,
  defaultRoofingWastePct: 0,
  paintCoverageSqFtPerGal: 350.0,
  renovationLowPerSqFt: 85.0,
  renovationHighPerSqFt: 150.0,
  defaultProposalValidDays: 30,
  defaultProposalDepositPct: 25.0,
  defaultProposalTerms:
    'Pricing valid for 30 days. Work begins upon written approval and deposit. Concealed damage or scope changes require written change order.',
  includeSignatureBlockOnProposal: true,
  privacyPolicyUrl: '',
  headerEmblemChoice: HeaderEmblemChoice.DEFAULT_EMBLEM,
  customHeaderEmblemPath: '',
  brandLogoChoice: BrandLogoChoice.DEFAULT_LOCKUP,
  customBrandLogoPath: '',
  heroBackdropChoice: HeroBackdropChoice.DEFAULT_BLUEPRINT,
  customBackdropPath: '',
  mascotChoice: MascotSlotChoice.STANDING_MASCOT,
  customMascotPath: '',
  homeMascotPosition: HeroMascotPosition.RIGHT,
  showHomeHeroBanner: true,
  backdropOpacityPct: 38,
  backgroundStyle: BackgroundStyle.BLUEPRINT,
  pdfColorTheme: PdfColorTheme.MATCH_ACTIVE_THEME,
  pdfLogoMode: PdfLogoMode.EMBLEM_AND_LOCKUP,
  customPdfLogoPath: '',
  pdfShowBrandBadge: true,
  pdfShowCornerPattern: true,
  pdfShowSplitBackdrop: true,
  pdfCompanyTitleOverride: '',
  pdfEstimateTitle: 'ESTIMATE',
  pdfProposalTitle: 'PROPOSAL',
  pdfDocNumberPrefix: 'THDR',
  pdfShowCustomerSection: true,
  pdfCustomerSectionTitle: 'Customer Information',
  pdfShowProjectDescription: true,
  pdfProjectSectionTitle: 'Project Description',
  pdfShowMaterialsTable: true,
  pdfMaterialsSectionTitle: 'Materials Takeoff Reference',
  pdfShowNotesSection: true,
  pdfCustomEstimateNotes: '',
  pdfShowContactSection: true,
  pdfContactSectionTitle: 'Contact Us',
  includeSignatureBlockOnEstimate: true,
  pdfContractorSignatureLabel: 'Contractor',
  pdfClientSignatureLabel: 'Client',
  themeOverrides: {},
  themeSchemaVersion: 2,
};

export function getActiveCustomScheme(settings: AppSettings): CustomColorScheme | null {
  if (!settings.activeCustomSchemeId.trim()) return null;
  return (
    settings.customColorSchemes.find((s) => s.id === settings.activeCustomSchemeId) ?? null
  );
}

export function getActiveThemeKey(settings: AppSettings): string {
  const custom = getActiveCustomScheme(settings);
  if (custom) return `custom:${custom.id}`;
  return `preset:${settings.themePreset}`;
}

export function getStarterBundleForPreset(
  preset: AppThemePreset,
  customScheme?: CustomColorScheme | null
): Required<ThemeBundleOverride> {
  if (customScheme) {
    const hasUploadedBackdrop = Boolean(customScheme.uploadedBackdropPath?.trim());
    return {
      accentColor: AppAccentColor.ELECTRIC_CYAN,
      showBlueprintBackdrop: true,
      headerEmblemChoice: HeaderEmblemChoice.DEFAULT_EMBLEM,
      customHeaderEmblemPath: '',
      brandLogoChoice: BrandLogoChoice.DEFAULT_LOCKUP,
      customBrandLogoPath: '',
      heroBackdropChoice: hasUploadedBackdrop
        ? HeroBackdropChoice.CUSTOM
        : HeroBackdropChoice.DEFAULT_BLUEPRINT,
      customBackdropPath: customScheme.uploadedBackdropPath ?? '',
      mascotChoice: MascotSlotChoice.STANDING_MASCOT,
      customMascotPath: '',
      homeMascotPosition: HeroMascotPosition.RIGHT,
      showHomeHeroBanner: true,
      backdropOpacityPct: customScheme.isDark ? 34 : 52,
      pdfColorTheme: PdfColorTheme.MATCH_ACTIVE_THEME,
      pdfLogoMode: PdfLogoMode.EMBLEM_AND_LOCKUP,
      customPdfLogoPath: '',
    };
  }
  if (preset === AppThemePreset.ARCHITECT_REDLINE) {
    return {
      accentColor: AppAccentColor.ELECTRIC_CYAN,
      showBlueprintBackdrop: true,
      headerEmblemChoice: HeaderEmblemChoice.DEFAULT_EMBLEM,
      customHeaderEmblemPath: '',
      brandLogoChoice: BrandLogoChoice.DEFAULT_LOCKUP,
      customBrandLogoPath: '',
      heroBackdropChoice: HeroBackdropChoice.ARCHITECT_REDLINE,
      customBackdropPath: '',
      mascotChoice: MascotSlotChoice.STANDING_MASCOT,
      customMascotPath: '',
      homeMascotPosition: HeroMascotPosition.RIGHT,
      showHomeHeroBanner: true,
      backdropOpacityPct: 56,
      pdfColorTheme: PdfColorTheme.MATCH_ACTIVE_THEME,
      pdfLogoMode: PdfLogoMode.EMBLEM_AND_LOCKUP,
      customPdfLogoPath: '',
    };
  }
  if (preset === AppThemePreset.MIDNIGHT_SLATE) {
    return {
      accentColor: AppAccentColor.ELECTRIC_CYAN,
      showBlueprintBackdrop: true,
      headerEmblemChoice: HeaderEmblemChoice.DEFAULT_EMBLEM,
      customHeaderEmblemPath: '',
      brandLogoChoice: BrandLogoChoice.DEFAULT_LOCKUP,
      customBrandLogoPath: '',
      heroBackdropChoice: HeroBackdropChoice.DEFAULT_BLUEPRINT,
      customBackdropPath: '',
      mascotChoice: MascotSlotChoice.STANDING_MASCOT,
      customMascotPath: '',
      homeMascotPosition: HeroMascotPosition.RIGHT,
      showHomeHeroBanner: true,
      backdropOpacityPct: 26,
      pdfColorTheme: PdfColorTheme.MATCH_ACTIVE_THEME,
      pdfLogoMode: PdfLogoMode.EMBLEM_AND_LOCKUP,
      customPdfLogoPath: '',
    };
  }
  return {
    accentColor: AppAccentColor.ELECTRIC_CYAN,
    showBlueprintBackdrop: true,
    headerEmblemChoice: HeaderEmblemChoice.DEFAULT_EMBLEM,
    customHeaderEmblemPath: '',
    brandLogoChoice: BrandLogoChoice.DEFAULT_LOCKUP,
    customBrandLogoPath: '',
    heroBackdropChoice: HeroBackdropChoice.DEFAULT_BLUEPRINT,
    customBackdropPath: '',
    mascotChoice: MascotSlotChoice.STANDING_MASCOT,
    customMascotPath: '',
    homeMascotPosition: HeroMascotPosition.RIGHT,
    showHomeHeroBanner: true,
    backdropOpacityPct: 38,
    pdfColorTheme: PdfColorTheme.MATCH_ACTIVE_THEME,
    pdfLogoMode: PdfLogoMode.EMBLEM_AND_LOCKUP,
    customPdfLogoPath: '',
  };
}

export function captureThemeBundle(settings: AppSettings): Required<ThemeBundleOverride> {
  return {
    accentColor: settings.accentColor,
    showBlueprintBackdrop: settings.showBlueprintBackdrop,
    headerEmblemChoice: settings.headerEmblemChoice,
    customHeaderEmblemPath: settings.customHeaderEmblemPath,
    brandLogoChoice: settings.brandLogoChoice,
    customBrandLogoPath: settings.customBrandLogoPath,
    heroBackdropChoice: settings.heroBackdropChoice,
    customBackdropPath: settings.customBackdropPath,
    mascotChoice: settings.mascotChoice,
    customMascotPath: settings.customMascotPath,
    homeMascotPosition: settings.homeMascotPosition,
    showHomeHeroBanner: settings.showHomeHeroBanner,
    backdropOpacityPct: settings.backdropOpacityPct,
    pdfColorTheme: settings.pdfColorTheme,
    pdfLogoMode: settings.pdfLogoMode,
    customPdfLogoPath: settings.customPdfLogoPath,
  };
}

export function applyPatchToActiveTheme(
  settings: AppSettings,
  patch: Partial<AppSettings>
): AppSettings {
  const merged: AppSettings = { ...settings, ...patch };
  const activeKey = getActiveThemeKey(merged);
  const nextOverrides: Record<string, ThemeBundleOverride> = {
    ...(merged.themeOverrides ?? {}),
    [activeKey]: captureThemeBundle(merged),
  };
  return {
    ...merged,
    themeOverrides: nextOverrides,
  };
}

export function switchSelectedTheme(
  settings: AppSettings,
  target: { preset?: AppThemePreset; customSchemeId?: string }
): AppSettings {
  const currentKey = getActiveThemeKey(settings);
  const savedOverrides: Record<string, ThemeBundleOverride> = {
    ...(settings.themeOverrides ?? {}),
    [currentKey]: captureThemeBundle(settings),
  };

  const nextCustomId = target.customSchemeId ?? '';
  const nextPreset = target.preset ?? settings.themePreset;
  const nextCustomScheme = nextCustomId
    ? settings.customColorSchemes.find((s) => s.id === nextCustomId) ?? null
    : null;
  const nextKey = nextCustomScheme ? `custom:${nextCustomScheme.id}` : `preset:${nextPreset}`;

  const starter = getStarterBundleForPreset(nextPreset, nextCustomScheme);
  const incomingBundle: ThemeBundleOverride = {
    ...starter,
    ...(savedOverrides[nextKey] ?? {}),
  };

  return {
    ...settings,
    themePreset: nextPreset,
    activeCustomSchemeId: nextCustomScheme ? nextCustomScheme.id : '',
    ...incomingBundle,
    themeOverrides: {
      ...savedOverrides,
      [nextKey]: incomingBundle,
    },
  };
}

export function resetActiveThemeToStarter(settings: AppSettings): AppSettings {
  const activeCustom = getActiveCustomScheme(settings);
  const activeKey = getActiveThemeKey(settings);
  const starter = getStarterBundleForPreset(settings.themePreset, activeCustom);
  const nextOverrides = { ...(settings.themeOverrides ?? {}) };
  delete nextOverrides[activeKey];
  return {
    ...settings,
    ...starter,
    themeOverrides: nextOverrides,
  };
}

export function createStarterSchemeFromSettings(
  settings: AppSettings,
  newId: string,
  name: string
): CustomColorScheme {
  const active = getActiveCustomScheme(settings);
  if (active) {
    return { ...active, id: newId, name };
  }
  const accentMeta = APP_ACCENT_COLOR_META[settings.accentColor] ?? APP_ACCENT_COLOR_META[AppAccentColor.COPPER_ORANGE];
  switch (settings.themePreset) {
    case AppThemePreset.HOUSE_DR_STUDIO:
      return {
        id: newId,
        name,
        isDark: true,
        primaryHex: '#0078FF',
        secondaryHex: '#4DA3FF',
        accentHex: '#0078FF',
        backgroundHex: '#0B1F3B',
        surfaceHex: '#10284B',
        textPrimaryHex: '#FFFFFF',
        textMutedHex: '#E6E6E6',
        outlineHex: '#2A4E7D',
        cardOpacityPct: 86,
        navOpacityPct: 96,
      };
    case AppThemePreset.ARCHITECT_REDLINE:
      return {
        id: newId,
        name,
        isDark: false,
        primaryHex: '#0B1F3B',
        secondaryHex: '#2A4E7D',
        accentHex: '#0078FF',
        backgroundHex: '#E6E6E6',
        surfaceHex: '#FFFFFF',
        textPrimaryHex: '#0B1F3B',
        textMutedHex: '#2A4E7D',
        outlineHex: '#8EA8C4',
        cardOpacityPct: 92,
        navOpacityPct: 96,
      };
    case AppThemePreset.MIDNIGHT_SLATE:
      return {
        id: newId,
        name,
        isDark: true,
        primaryHex: '#0078FF',
        secondaryHex: '#4DA3FF',
        accentHex: accentMeta.primaryHex,
        backgroundHex: '#08172E',
        surfaceHex: '#10284B',
        textPrimaryHex: '#FFFFFF',
        textMutedHex: '#E6E6E6',
        outlineHex: '#2A4E7D',
        cardOpacityPct: 86,
        navOpacityPct: 95,
      };
  }
}

export const EstimateCatalog = {
  INTERIOR_ROOM_TYPES: [
    'Kitchen',
    'Bathroom',
    'Bedroom',
    'Living Room',
    'Dining Room',
    'Hallway',
    'Laundry',
    'Basement',
    'Attic',
    'Garage',
    'Office',
    'Other',
  ],

  EXTERIOR_AREA_TYPES: [
    'Deck / Porch',
    'Fence Line',
    'Exterior Door / Window',
    'Exterior Surface',
  ],

  ROOM_CONDITIONS: [
    'New construction',
    'Good',
    'Fair',
    'Poor',
    'Unknown / inspect',
  ],

  INTERIOR_SERVICES: [
    'Drywall',
    'Painting',
    'Flooring',
    'Tile',
    'Demolition',
    'Framing',
    'Insulation',
    'Trim & Millwork',
    'Windows & Doors',
    'Cabinetry',
    'Plumbing',
    'HVAC',
    'Electrical',
  ],

  EXTERIOR_SERVICES: [
    'Decks',
    'Fencing',
    'Roofing',
    'Siding',
    'Exterior Painting',
    'Windows & Doors',
    'Demolition',
    'Framing',
  ],

  SERVICE_DEFINITIONS: {
    Insulation: {
      subcategories: [
        'Batt insulation',
        'Blown-in insulation',
        'Rigid foam insulation',
        'Spray foam insulation',
        'Vapor barrier',
        'Insulation removal',
      ],
      questions: [
        {
          label: 'Area',
          isMulti: false,
          options: ['Walls', 'Ceilings / attic', 'Floor / crawlspace', 'Multiple areas'],
        },
        {
          label: 'Existing insulation',
          isMulti: false,
          options: ['None', 'Batt', 'Blown-in', 'Rigid foam', 'Unknown'],
        },
        {
          label: 'Vapor retarder',
          isMulti: false,
          options: ['Required', 'Not required', 'Verify'],
        },
        {
          label: 'Access',
          isMulti: false,
          options: ['Open framing', 'Attic access', 'Crawlspace', 'Restricted'],
        },
      ],
    },
    Plumbing: {
      subcategories: [
        'Fixture replacement',
        'Rough-in',
        'Drain / waste / vent',
        'Water supply lines',
        'Water heater',
        'Leak repair',
        'Bathroom plumbing',
        'Kitchen plumbing',
      ],
      questions: [
        {
          label: 'Work type',
          isMulti: false,
          options: ['Repair', 'Replacement', 'New installation', 'Rough-in'],
        },
        {
          label: 'Fixtures involved',
          isMulti: true,
          options: ['Toilet', 'Sink', 'Faucet', 'Shower', 'Tub', 'Water heater', 'Other'],
        },
        {
          label: 'Wall / floor access',
          isMulti: false,
          options: ['Open', 'Requires opening', 'Unknown'],
        },
        {
          label: 'Permit / inspection',
          isMulti: false,
          options: ['Included', 'Not included', 'Verify'],
        },
      ],
    },
    HVAC: {
      subcategories: [
        'Equipment installation',
        'Ductwork',
        'Duct modification',
        'Ventilation',
        'Bath fan',
        'Thermostat',
        'Service / repair',
      ],
      questions: [
        {
          label: 'System type',
          isMulti: false,
          options: ['Forced air', 'Mini-split', 'Boiler', 'Other / verify'],
        },
        {
          label: 'Ductwork scope',
          isMulti: false,
          options: ['None', 'New', 'Modify existing', 'Repair'],
        },
        {
          label: 'Access',
          isMulti: false,
          options: ['Open', 'Attic', 'Basement / crawlspace', 'Restricted'],
        },
        {
          label: 'Permit / startup',
          isMulti: false,
          options: ['Included', 'Not included', 'Verify'],
        },
      ],
    },
    Electrical: {
      subcategories: [
        'Fixture installation',
        'Switch / receptacle',
        'New circuit',
        'Panel work',
        'Lighting',
        'Wiring',
        'Smoke / CO devices',
      ],
      questions: [
        {
          label: 'Work type',
          isMulti: false,
          options: ['Replacement', 'New installation', 'Relocation', 'Troubleshooting'],
        },
        {
          label: 'Circuit / panel work',
          isMulti: false,
          options: ['No', 'Yes', 'Verify'],
        },
        {
          label: 'Fixtures / devices',
          isMulti: false,
          options: ['1-3', '4-8', '9+', 'Count separately'],
        },
        {
          label: 'Permit / inspection',
          isMulti: false,
          options: ['Included', 'Not included', 'Verify'],
        },
      ],
    },
    'Trim & Millwork': {
      subcategories: [
        'Baseboard',
        'Casing',
        'Crown molding',
        'Window trim',
        'Door trim',
        'Chair rail',
        'Wainscoting',
        'Built-ins',
      ],
      questions: [
        {
          label: 'Measurement basis',
          isMulti: false,
          options: ['Linear feet', 'Each / count', 'Square feet', 'Mixed'],
        },
        {
          label: 'Material',
          isMulti: false,
          options: ['MDF', 'Pine', 'Hardwood', 'PVC', 'Customer supplied', 'Other'],
        },
        {
          label: 'Finish',
          isMulti: false,
          options: ['Unfinished', 'Painted', 'Stained / clear'],
        },
        {
          label: 'Removal',
          isMulti: false,
          options: ['No', 'Remove existing trim', 'Partial removal'],
        },
      ],
    },
    'Windows & Doors': {
      subcategories: [
        'Interior door',
        'Exterior door',
        'Prehung door',
        'Slab door',
        'Window replacement',
        'New window opening',
        'Hardware / lockset',
        'Casing / trim',
      ],
      questions: [
        {
          label: 'Quantity',
          isMulti: false,
          options: ['1', '2-3', '4-6', '7+'],
        },
        {
          label: 'Opening condition',
          isMulti: false,
          options: [
            'Existing standard opening',
            'Requires modification',
            'New opening',
            'Unknown',
          ],
        },
        {
          label: 'Unit supplied by',
          isMulti: false,
          options: ['Contractor', 'Customer', 'Not determined'],
        },
        {
          label: 'Trim / disposal',
          isMulti: false,
          options: ['Included', 'Excluded', 'Separate price'],
        },
      ],
    },
    Cabinetry: {
      subcategories: [
        'Base cabinets',
        'Wall cabinets',
        'Tall cabinets',
        'Vanity',
        'Cabinet installation',
        'Cabinet removal',
        'Hardware',
        'Countertop coordination',
      ],
      questions: [
        {
          label: 'Quantity basis',
          isMulti: false,
          options: ['Each cabinet', 'Linear feet', 'Full kitchen / room', 'Field measure'],
        },
        {
          label: 'Cabinet type',
          isMulti: false,
          options: ['Stock', 'Semi-custom', 'Custom', 'Customer supplied'],
        },
        {
          label: 'Assembly',
          isMulti: false,
          options: ['Preassembled', 'RTA / assemble on site'],
        },
        {
          label: 'Countertops',
          isMulti: false,
          options: ['Included', 'Excluded', 'Separate trade'],
        },
      ],
    },
    Decks: {
      subcategories: [
        'Pressure-treated deck',
        'Composite deck',
        'Deck framing',
        'Deck boards',
        'Railing',
        'Stairs',
        'Footings / posts',
        'Deck repair',
      ],
      questions: [
        {
          label: 'Deck dimensions',
          isMulti: false,
          options: ['Enter length and width', 'Irregular / multi-level'],
        },
        {
          label: 'Height above grade',
          isMulti: false,
          options: ['Under 2 ft', '2-4 ft', '4-8 ft', 'Over 8 ft'],
        },
        {
          label: 'Foundation',
          isMulti: false,
          options: [
            'Concrete footings',
            'Ground-contact rated supports',
            'Existing structure',
            'Verify',
          ],
        },
        {
          label: 'Railing / stairs',
          isMulti: false,
          options: ['Neither', 'Railing', 'Stairs', 'Both'],
        },
      ],
    },
    Siding: {
      subcategories: [
        'Vinyl siding',
        'Fiber cement siding',
        'Wood siding',
        'Siding repair',
        'House wrap',
        'Soffit',
        'Fascia',
        'Aluminum trim',
      ],
      questions: [
        {
          label: 'Wall area',
          isMulti: false,
          options: ['Measure each elevation', 'Use verified total SF', 'Repair area only'],
        },
        {
          label: 'Existing siding removal',
          isMulti: false,
          options: ['No', 'One layer', 'Multiple layers', 'Partial'],
        },
        {
          label: 'House wrap',
          isMulti: false,
          options: ['Include', 'Exclude', 'Existing / verify'],
        },
        {
          label: 'Trim / access',
          isMulti: true,
          options: ['Soffit', 'Fascia', 'Corner trim', 'Second story', 'Limited access'],
        },
      ],
    },
    Drywall: {
      subcategories: [
        'Hang only',
        'Hang and finish',
        'Patch and repair',
      ],
      questions: [
        {
          label: 'Demo required?',
          isMulti: false,
          options: ['No', 'Remove drywall', 'Remove plaster and lath', 'Partial removal'],
        },
        {
          label: 'Existing surface',
          isMulti: false,
          options: ['Open framing', 'Existing drywall', 'Plaster and lath', 'Mixed / unknown'],
        },
        {
          label: 'Finish level',
          isMulti: false,
          options: ['Not applicable - hang only', 'Level 3', 'Level 4', 'Level 5'],
        },
        {
          label: 'Insulation / vapor barrier?',
          isMulti: false,
          options: ['No', 'Insulation', 'Vapor barrier', 'Both', 'Unknown'],
        },
        {
          label: 'Ceiling work included?',
          isMulti: false,
          options: ['Yes', 'No'],
        },
        {
          label: 'Special conditions',
          isMulti: true,
          options: [
            'High ceilings',
            'Stairwell / vaulted',
            'Fire-rated assembly',
            'Moisture-resistant board',
            'Difficult access',
          ],
        },
      ],
    },
    Painting: {
      subcategories: [
        'Walls only',
        'Walls and ceiling',
        'Walls, ceiling and trim',
        'Ceiling only',
        'Trim and doors',
        'Cabinet painting',
      ],
      questions: [
        {
          label: 'Surface condition',
          isMulti: false,
          options: [
            'New / unpainted',
            'Good condition',
            'Minor repairs',
            'Heavy repairs / peeling',
            'Unknown',
          ],
        },
        {
          label: 'Preparation',
          isMulti: true,
          options: [
            'Wash / degrease',
            'Scrape loose paint',
            'Sand',
            'Caulk',
            'Spot prime',
            'Full prime',
            'Skim coat',
          ],
        },
        {
          label: 'Coats',
          isMulti: false,
          options: ['1 coat', '2 coats', '3 coats', 'Determine after inspection'],
        },
        {
          label: 'Paint finish',
          isMulti: false,
          options: ['Flat', 'Matte', 'Eggshell', 'Satin', 'Semi-gloss', 'Gloss', 'Not selected'],
        },
        {
          label: 'Color change',
          isMulti: false,
          options: ['Similar color', 'Light to dark', 'Dark to light', 'Multiple colors'],
        },
        {
          label: 'Special conditions',
          isMulti: true,
          options: [
            'High ceilings',
            'Stairwell / vaulted',
            'Occupied room',
            'Furniture moving',
            'Lead-paint concern / verify',
          ],
        },
      ],
    },
    'Exterior Painting': {
      subcategories: [
        'Body / siding',
        'Trim & fascia',
        'Deck / porch staining',
        'Fence staining',
      ],
      questions: [
        {
          label: 'Surface condition',
          isMulti: false,
          options: ['Good condition', 'Minor prep', 'Heavy scraping / priming', 'Unknown'],
        },
        {
          label: 'Coats',
          isMulti: false,
          options: ['1 coat', '2 coats', '3 coats', 'Determine after inspection'],
        },
      ],
    },
    Flooring: {
      subcategories: [
        'LVP / vinyl plank',
        'Laminate',
        'Hardwood',
        'Engineered wood',
        'Carpet',
        'Floor tile',
        'Subfloor only',
      ],
      questions: [
        {
          label: 'Existing flooring',
          isMulti: false,
          options: [
            'Carpet',
            'Vinyl / sheet goods',
            'Tile',
            'Hardwood',
            'Laminate / LVP',
            'Bare subfloor',
            'Multiple layers',
            'Unknown',
          ],
        },
        {
          label: 'Removal required?',
          isMulti: false,
          options: ['No', 'Remove one layer', 'Remove multiple layers', 'Partial removal'],
        },
        {
          label: 'Subfloor condition',
          isMulti: false,
          options: [
            'Good',
            'Minor repairs',
            'Leveling required',
            'Replacement required',
            'Unknown - inspect',
          ],
        },
        {
          label: 'Installation pattern',
          isMulti: false,
          options: ['Straight lay', 'Diagonal', 'Herringbone / specialty', 'Not determined'],
        },
        {
          label: 'Transitions / baseboards',
          isMulti: true,
          options: [
            'New transitions',
            'Reuse transitions',
            'Remove and reinstall baseboards',
            'New baseboards',
            'Undercut jambs',
          ],
        },
        {
          label: 'Special conditions',
          isMulti: true,
          options: [
            'Furniture moving',
            'Stairs',
            'Occupied home',
            'Moisture concern',
            'Uneven floor',
          ],
        },
      ],
    },
    Tile: {
      subcategories: [
        'Floor tile',
        'Shower walls',
        'Tub surround',
        'Backsplash',
        'Accent / niche',
        'Tile repair',
      ],
      questions: [
        {
          label: 'Tile format',
          isMulti: false,
          options: [
            'Mosaic / small format',
            'Standard format',
            'Large format',
            'Slab / specialty',
            'Not selected',
          ],
        },
        {
          label: 'Substrate',
          isMulti: false,
          options: [
            'Cement board',
            'Approved waterproof backer',
            'Existing tile',
            'Drywall',
            'Concrete',
            'Unknown',
          ],
        },
        {
          label: 'Waterproofing required?',
          isMulti: false,
          options: ['Yes', 'No', 'Verify scope'],
        },
        {
          label: 'Removal required?',
          isMulti: false,
          options: ['No', 'Remove tile', 'Remove tile and substrate', 'Partial removal'],
        },
        {
          label: 'Layout',
          isMulti: false,
          options: ['Straight lay', 'Diagonal', 'Pattern / specialty', 'Not determined'],
        },
        {
          label: 'Special conditions',
          isMulti: true,
          options: [
            'Niche',
            'Bench',
            'Outside corners',
            'Many cuts',
            'Uneven substrate',
            'Shower pan / floor',
          ],
        },
      ],
    },
    Demolition: {
      subcategories: [
        'Selective demolition',
        'Full room demolition',
        'Flooring removal',
        'Drywall / plaster removal',
        'Tile removal',
        'Cabinet / fixture removal',
      ],
      questions: [
        {
          label: 'Material to remove',
          isMulti: true,
          options: [
            'Drywall',
            'Plaster and lath',
            'Flooring',
            'Tile and backer',
            'Cabinets',
            'Fixtures',
            'Framing',
            'Other',
          ],
        },
        {
          label: 'Disposal',
          isMulti: false,
          options: [
            'Contractor disposal',
            'Customer dumpster',
            'On-site pile',
            'Not included / TBD',
          ],
        },
        {
          label: 'Protection required',
          isMulti: true,
          options: [
            'Floor protection',
            'Dust containment',
            'Plastic barriers',
            'Protect adjacent rooms',
          ],
        },
        {
          label: 'Hidden conditions',
          isMulti: false,
          options: [
            'No known concerns',
            'Possible concealed utilities',
            'Possible water damage',
            'Unknown - inspect',
          ],
        },
      ],
    },
    Framing: {
      subcategories: [
        'Partition wall',
        'Structural framing',
        'Ceiling framing',
        'Backing / blocking',
        'Door or window opening',
      ],
      questions: [
        {
          label: 'Framing type',
          isMulti: false,
          options: [
            'Non-load-bearing',
            'Load-bearing / engineered review',
            'Ceiling / soffit',
            'Repair / reinforcement',
            'Unknown',
          ],
        },
        {
          label: 'Material',
          isMulti: false,
          options: ['2x4', '2x6', 'Engineered lumber', 'Mixed / specified later'],
        },
        {
          label: 'Wall height',
          isMulti: false,
          options: ['8 ft', '9 ft', '10 ft', 'Over 10 ft / vaulted'],
        },
        {
          label: 'Plans / engineering',
          isMulti: false,
          options: [
            'Not required for known scope',
            'Plans provided',
            'Engineering required',
            'Verify before pricing',
          ],
        },
        {
          label: 'Special conditions',
          isMulti: true,
          options: [
            'Tie-in to existing',
            'Uneven surfaces',
            'Limited access',
            'Structural support / shoring',
          ],
        },
      ],
    },
    Fencing: {
      subcategories: [
        'Wood fence',
        'Vinyl fence',
        'Chain link',
        'Fence repair',
        'Gate installation',
      ],
      questions: [
        {
          label: 'Fence height',
          isMulti: false,
          options: ['4 ft', '5 ft', '6 ft', 'Other / verify'],
        },
        {
          label: 'Post setting',
          isMulti: false,
          options: [
            'Soil',
            'Concrete / existing surface',
            'Remove and replace posts',
            'Unknown',
          ],
        },
        {
          label: 'Removal required?',
          isMulti: false,
          options: ['No', 'Remove existing fence', 'Remove posts only'],
        },
        {
          label: 'Site conditions',
          isMulti: true,
          options: ['Slope', 'Rocky ground', 'Roots', 'Limited access', 'Gate / corner posts'],
        },
      ],
    },
    Roofing: {
      subcategories: [
        'Shingle installation',
        'Roof tear-off',
        'Underlayment / ice barrier',
        'Roof repair',
        'Flashing',
      ],
      questions: [
        {
          label: 'Roof pitch',
          isMulti: false,
          options: [
            'Low slope',
            '4/12 to 6/12',
            '7/12 to 9/12',
            '10/12 or steeper',
            'Unknown - measure',
          ],
        },
        {
          label: 'Existing layers',
          isMulti: false,
          options: ['One', 'Two', 'Three or more', 'Unknown'],
        },
        {
          label: 'Tear-off',
          isMulti: false,
          options: ['No', 'One layer', 'Two layers', 'Three layers / verify'],
        },
        {
          label: 'Roof details',
          isMulti: true,
          options: [
            'Valleys',
            'Chimney',
            'Skylights',
            'Dormers',
            'Steep access',
            'Complex flashing',
          ],
        },
      ],
    },
  } as Record<string, ServiceDefinition>,
};

export type AppRoute =
  | 'home'
  | 'estimator'
  | 'saved_estimates'
  | 'proposals'
  | 'proposal_builder'
  | 'google_workspace'
  | 'price_book'
  | 'materials'
  | 'customers'
  | 'field_time_log'
  | 'crew_hub'
  | 'notifications'
  | 'settings'
  | 'privacy_policy';
