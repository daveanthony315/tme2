import {
  AppSettings,
  CalcResultRow,
  DEFAULT_APP_SETTINGS,
  EstimateRoom,
  EstimateSide,
  MaterialCalcKind,
  MeasurementBasis,
  PriceBookItem,
  RoomDimensions,
  RoomServiceSelection,
  TakeoffResult,
  createRoomServiceSelection,
  getEffectiveBasis,
  getEffectiveUnit,
  measurementBasisFromKey,
  measurementBasisOptionsForUnit,
} from '../types/models';
import {
  ConstructionMaterialCalculator,
  GableDimensionInput,
  OpeningDimensionInput,
  RectangularAreaInput,
  RoofSectionInput,
  WallDimensionInput,
} from './calculator';

const exteriorPatterns = [
  /\bexterior\b/i,
  /\bdeck\b/i,
  /\bporch\b/i,
  /\bfence\b/i,
  /\bsiding\b/i,
  /\broof\b/i,
  /\brafter\b/i,
  /\btruss\b/i,
  /\bsoffit\b/i,
  /\bfascia\b/i,
  /\bgutter\b/i,
  /\bdriveway\b/i,
  /\blandscape\b/i,
  /\bpatio\b/i,
  /\bstorm door\b/i,
  /\bentry door\b/i,
  /\bsliding patio\b/i,
  /\bwindow flashing\b/i,
  /\bweatherstripping\b/i,
  /\bgarage exterior\b/i,
];

const interiorPatterns = [
  /\binterior\b/i,
  /\bkitchen\b/i,
  /\bbathroom\b/i,
  /\bdrywall\b/i,
  /\bplaster\b/i,
  /\bsubfloor\b/i,
  /\bfloor\b/i,
  /\bceiling\b/i,
  /\bwall tile\b/i,
  /\bvanity\b/i,
  /\bcabinet\b/i,
  /\bbaseboard\b/i,
  /\bcasing\b/i,
  /\bcrown\b/i,
  /\btrim\b/i,
  /\bcloset\b/i,
  /\bstair\b/i,
  /\bshower\b/i,
  /\btub\b/i,
  /\btoilet\b/i,
  /\bsink\b/i,
  /\bfaucet\b/i,
  /\binterior door\b/i,
  /\bpartition\b/i,
  /\bjoist\b/i,
  /\bblocking\b/i,
  /\bfire blocking\b/i,
  /\bfinish carpentry\b/i,
];

const windowsDoorsFilter =
  /Exterior|Storm Door|Sliding Patio|Window Replacement|Picture Window|Basement Window|Egress Window|Window Flashing|Weatherstripping|Door & Window Repairs|Custom Door\/Window/i;

const exteriorPaintingFilter = /Exterior|Deck Staining|Fence Staining/i;

const serviceAliases: Record<string, string[]> = {
  'Trim & Millwork': ['Trim', 'Millwork'],
  'Windows & Doors': ['Doors & Windows'],
  Decks: ['Decks & Porches'],
  'Exterior Painting': ['Painting'],
};

const moneyFormatter = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const qtyFormatter = new Intl.NumberFormat('en-US', {
  maximumFractionDigits: 2,
});

const qty3Formatter = new Intl.NumberFormat('en-US', {
  maximumFractionDigits: 3,
});

// ============================================================================
// CENTRALIZED CUSTOMER ESTIMATING ENGINE (ME-CALC-001 v2.0 + Master Dev Spec)
// ============================================================================
// Strict rules enforced here:
// 1. ZERO material selection across all customer-facing categories & scopes.
// 2. ZERO automatic waste factors and ZERO hidden multipliers.
// 3. Distinct unit totals (SF, LF, CF, Roofing SQ, Siding SQ, EA) never mixed.
// 4. Customer output ALWAYS returns a High-to-Low Range ONLY (never a single
//    fixed price, never internal costs, never labor rates or unit price sheets).
// 5. Drywall strictly retains: Hang Only, Hang and Finish, Patch and Repair.
// 6. Full Renovation / Remodel has NO traditional subcategories and uses
//    contractor-controlled low/high $/SF pricing.

export type CustomerSide = 'interior' | 'exterior';

export type CoreCustomerCategoryId =
  | 'drywall'
  | 'painting'
  | 'flooring'
  | 'tile'
  | 'windows_doors'
  | 'full_renovation'
  | 'decks'
  | 'fencing'
  | 'siding'
  | 'roofing';

export type CustomerCategoryId = CoreCustomerCategoryId | (string & {});

export type CustomerMeasurementMode =
  | 'room_lwh'
  | 'patch_lw'
  | 'multi_room_lw'
  | 'shower_walls'
  | 'backsplash_lh'
  | 'openings'
  | 'linear_runs'
  | 'deck_lw'
  | 'siding_walls_gables'
  | 'roof_sections'
  | 'renovation_areas'
  | 'unit_count';

export interface CustomerSubcategoryDef {
  id: string;
  label: string;
  helper: string;
  measurementMode: CustomerMeasurementMode;
  primaryUnit: 'SF' | 'LF' | 'EA' | 'ROOF_SQ' | 'SIDING_SQ';
  supportsCeilingToggle?: boolean;
  includesCeilingByDefault?: boolean;
  supportsTrimLf?: boolean;
  supportsTransitionsLf?: boolean;
  supportsDoorCount?: boolean;
  priceBookTerms: string[];
  priceBookItemPattern?: RegExp;
  fallbackLowRate: number;
  fallbackHighRate: number;
  secondaryTrimLowRate?: number;
  secondaryTrimHighRate?: number;
  secondaryDoorLowRate?: number;
  secondaryDoorHighRate?: number;
  serviceId?: string;
}

export interface CustomerCategoryDef {
  id: CustomerCategoryId;
  side: CustomerSide;
  label: string;
  shortDesc: string;
  isFullRenovation?: boolean;
  subcategories: CustomerSubcategoryDef[];
}

export const RENOVATION_PROJECT_TYPES = [
  'Kitchen Renovation',
  'Bathroom Remodel',
  'Basement Finishing / Remodel',
  'Primary Suite Remodel',
  'Complete Interior Renovation',
  'Whole-Home Remodel',
  'Other Renovation Project',
] as const;

export const RENOVATION_CONDITIONS = [
  'Existing space in good shape — updating finishes & layout',
  'Dated interior — standard demolition & full refresh',
  'Older / worn condition — repair & restoration expected',
  'Unfinished / open framing — build-out from bare structure',
  'Unsure — needs contractor on-site walkthrough',
] as const;

export const CUSTOMER_CATEGORIES: CustomerCategoryDef[] = [
  {
    id: 'drywall',
    side: 'interior',
    label: 'Drywall',
    shortDesc: 'Hang only, hang & finish, or measured patch and repair.',
    subcategories: [
      {
        id: 'drywall_hang_only',
        label: 'Hang Only',
        helper: 'Four-wall area: 2 × (L + W) × H. Optional ceiling area (L × W).',
        measurementMode: 'room_lwh',
        primaryUnit: 'SF',
        supportsCeilingToggle: true,
        includesCeilingByDefault: false,
        priceBookTerms: ['Drywall'],
        priceBookItemPattern: /hang/i,
        fallbackLowRate: 2.25,
        fallbackHighRate: 3.75,
      },
      {
        id: 'drywall_hang_finish',
        label: 'Hang and Finish',
        helper: 'Four-wall area: 2 × (L + W) × H. Optional ceiling area (L × W).',
        measurementMode: 'room_lwh',
        primaryUnit: 'SF',
        supportsCeilingToggle: true,
        includesCeilingByDefault: false,
        priceBookTerms: ['Drywall'],
        priceBookItemPattern: /drywall|hang|finish/i,
        fallbackLowRate: 3.5,
        fallbackHighRate: 5.75,
      },
      {
        id: 'drywall_patch_repair',
        label: 'Patch and Repair',
        helper: 'Actual repair area: Length × Width (ceiling not included).',
        measurementMode: 'patch_lw',
        primaryUnit: 'SF',
        supportsCeilingToggle: false,
        includesCeilingByDefault: false,
        priceBookTerms: ['Drywall'],
        priceBookItemPattern: /patch|repair/i,
        fallbackLowRate: 6.0,
        fallbackHighRate: 12.0,
      },
    ],
  },
  {
    id: 'painting',
    side: 'interior',
    label: 'Painting',
    shortDesc: 'Walls, ceilings, and separately measured trim.',
    subcategories: [
      {
        id: 'paint_walls_only',
        label: 'Walls Only',
        helper: 'Four-wall area: 2 × (L + W) × H.',
        measurementMode: 'room_lwh',
        primaryUnit: 'SF',
        includesCeilingByDefault: false,
        priceBookTerms: ['Painting'],
        priceBookItemPattern: /interior|wall/i,
        fallbackLowRate: 1.75,
        fallbackHighRate: 3.25,
      },
      {
        id: 'paint_walls_ceiling',
        label: 'Walls and Ceiling',
        helper: 'Wall area + ceiling area (L × W).',
        measurementMode: 'room_lwh',
        primaryUnit: 'SF',
        includesCeilingByDefault: true,
        priceBookTerms: ['Painting'],
        priceBookItemPattern: /interior|wall|ceiling/i,
        fallbackLowRate: 1.85,
        fallbackHighRate: 3.4,
      },
      {
        id: 'paint_walls_ceiling_trim',
        label: 'Walls, Ceiling and Trim',
        helper: 'Paintable SF plus separately calculated trim in linear feet (LF).',
        measurementMode: 'room_lwh',
        primaryUnit: 'SF',
        includesCeilingByDefault: true,
        supportsTrimLf: true,
        priceBookTerms: ['Painting'],
        priceBookItemPattern: /interior|wall|ceiling/i,
        fallbackLowRate: 1.85,
        fallbackHighRate: 3.4,
        secondaryTrimLowRate: 2.5,
        secondaryTrimHighRate: 4.5,
      },
      {
        id: 'paint_ceiling_only',
        label: 'Ceiling Only',
        helper: 'Ceiling area: Length × Width.',
        measurementMode: 'patch_lw',
        primaryUnit: 'SF',
        priceBookTerms: ['Painting'],
        priceBookItemPattern: /ceiling/i,
        fallbackLowRate: 1.65,
        fallbackHighRate: 3.1,
      },
      {
        id: 'paint_trim_doors',
        label: 'Trim and Doors',
        helper: 'Actual trim linear footage (LF) and optional door count (EA).',
        measurementMode: 'linear_runs',
        primaryUnit: 'LF',
        supportsDoorCount: true,
        priceBookTerms: ['Painting'],
        priceBookItemPattern: /trim|baseboard|casing|door/i,
        fallbackLowRate: 2.5,
        fallbackHighRate: 4.75,
        secondaryDoorLowRate: 95,
        secondaryDoorHighRate: 175,
      },
    ],
  },
  {
    id: 'flooring',
    side: 'interior',
    label: 'Flooring',
    shortDesc: 'Single or multi-room floor measurements and separate transitions.',
    subcategories: [
      {
        id: 'flooring_standard',
        label: 'Single Room Flooring',
        helper: 'Measured floor area: Length × Width (SF).',
        measurementMode: 'multi_room_lw',
        primaryUnit: 'SF',
        supportsTransitionsLf: true,
        priceBookTerms: ['Flooring'],
        priceBookItemPattern: /floor|install/i,
        fallbackLowRate: 4.0,
        fallbackHighRate: 8.5,
        secondaryTrimLowRate: 6.0,
        secondaryTrimHighRate: 12.0,
      },
      {
        id: 'flooring_multi_room',
        label: 'Multiple Rooms Flooring',
        helper: 'Add each room’s Length × Width; areas are summed cleanly.',
        measurementMode: 'multi_room_lw',
        primaryUnit: 'SF',
        supportsTransitionsLf: true,
        priceBookTerms: ['Flooring'],
        priceBookItemPattern: /floor|install/i,
        fallbackLowRate: 4.0,
        fallbackHighRate: 8.5,
        secondaryTrimLowRate: 6.0,
        secondaryTrimHighRate: 12.0,
      },
      {
        id: 'flooring_transitions',
        label: 'Flooring Transitions & Trim',
        helper: 'Measured separately in linear feet (LF).',
        measurementMode: 'linear_runs',
        primaryUnit: 'LF',
        priceBookTerms: ['Flooring', 'Trim'],
        priceBookItemPattern: /transition|molding|baseboard|shoe/i,
        fallbackLowRate: 6.0,
        fallbackHighRate: 12.0,
      },
    ],
  },
  {
    id: 'tile',
    side: 'interior',
    label: 'Tile',
    shortDesc: 'Floor tile, multi-wall shower surrounds, backsplashes, and repairs.',
    subcategories: [
      {
        id: 'tile_floor',
        label: 'Floor Tile',
        helper: 'Measured floor area: Length × Width (SF).',
        measurementMode: 'multi_room_lw',
        primaryUnit: 'SF',
        priceBookTerms: ['Tile'],
        priceBookItemPattern: /floor|tile/i,
        fallbackLowRate: 9.0,
        fallbackHighRate: 16.5,
      },
      {
        id: 'tile_shower_walls',
        label: 'Shower Walls',
        helper: 'Enter each shower wall independently (Length × Height) — summed automatically.',
        measurementMode: 'shower_walls',
        primaryUnit: 'SF',
        priceBookTerms: ['Tile'],
        priceBookItemPattern: /shower|wall|tub/i,
        fallbackLowRate: 12.0,
        fallbackHighRate: 22.0,
      },
      {
        id: 'tile_tub_surround',
        label: 'Tub Surround',
        helper: 'Enter each surround wall independently (Length × Height).',
        measurementMode: 'shower_walls',
        primaryUnit: 'SF',
        priceBookTerms: ['Tile'],
        priceBookItemPattern: /tub|shower|wall/i,
        fallbackLowRate: 11.0,
        fallbackHighRate: 20.0,
      },
      {
        id: 'tile_backsplash',
        label: 'Backsplash',
        helper: 'Measured backsplash area: Length × Height (SF).',
        measurementMode: 'backsplash_lh',
        primaryUnit: 'SF',
        priceBookTerms: ['Tile'],
        priceBookItemPattern: /backsplash/i,
        fallbackLowRate: 14.0,
        fallbackHighRate: 26.0,
      },
      {
        id: 'tile_repair',
        label: 'Tile Repair',
        helper: 'Actual repair area: Length × Width (SF).',
        measurementMode: 'patch_lw',
        primaryUnit: 'SF',
        priceBookTerms: ['Tile'],
        priceBookItemPattern: /repair|tile/i,
        fallbackLowRate: 15.0,
        fallbackHighRate: 28.0,
      },
    ],
  },
  {
    id: 'windows_doors',
    side: 'interior',
    label: 'Windows & Doors',
    shortDesc: 'Window & door openings plus separately measured trim.',
    subcategories: [
      {
        id: 'wd_windows',
        label: 'Window Replacement',
        helper: 'Enter each window opening (Width × Height). Trim LF tracked separately.',
        measurementMode: 'openings',
        primaryUnit: 'EA',
        supportsTrimLf: true,
        priceBookTerms: ['Doors & Windows', 'Windows & Doors'],
        priceBookItemPattern: /window/i,
        fallbackLowRate: 325,
        fallbackHighRate: 650,
        secondaryTrimLowRate: 4.5,
        secondaryTrimHighRate: 9.0,
      },
      {
        id: 'wd_interior_doors',
        label: 'Interior Doors',
        helper: 'Enter each door opening (Width × Height). Trim LF tracked separately.',
        measurementMode: 'openings',
        primaryUnit: 'EA',
        supportsTrimLf: true,
        priceBookTerms: ['Doors & Windows', 'Windows & Doors'],
        priceBookItemPattern: /interior door/i,
        fallbackLowRate: 225,
        fallbackHighRate: 425,
        secondaryTrimLowRate: 4.5,
        secondaryTrimHighRate: 9.0,
      },
      {
        id: 'wd_exterior_doors',
        label: 'Exterior Doors',
        helper: 'Enter each exterior door opening (Width × Height). Trim LF tracked separately.',
        measurementMode: 'openings',
        primaryUnit: 'EA',
        supportsTrimLf: true,
        priceBookTerms: ['Doors & Windows', 'Windows & Doors'],
        priceBookItemPattern: /exterior|entry|storm|patio/i,
        fallbackLowRate: 450,
        fallbackHighRate: 950,
        secondaryTrimLowRate: 5.5,
        secondaryTrimHighRate: 11.0,
      },
      {
        id: 'wd_trim_casing',
        label: 'Trim & Casing',
        helper: 'Measured in linear feet (LF).',
        measurementMode: 'linear_runs',
        primaryUnit: 'LF',
        priceBookTerms: ['Trim', 'Millwork'],
        priceBookItemPattern: /casing|trim|baseboard/i,
        fallbackLowRate: 4.5,
        fallbackHighRate: 9.0,
      },
    ],
  },
  {
    id: 'full_renovation',
    side: 'interior',
    label: 'Full Renovation / Remodel',
    shortDesc: 'Kitchens, bathrooms, basements, or complete home renovations by square footage.',
    isFullRenovation: true,
    subcategories: [],
  },
  {
    id: 'decks',
    side: 'exterior',
    label: 'Decks & Porches',
    shortDesc: 'Deck surface area (SF) and perimeter / railing runs (LF) kept separate.',
    subcategories: [
      {
        id: 'deck_new',
        label: 'New Deck Construction',
        helper: 'Deck surface area (L × W) with perimeter (2 × (L + W)) shown separately.',
        measurementMode: 'deck_lw',
        primaryUnit: 'SF',
        priceBookTerms: ['Decks', 'Decks & Porches'],
        priceBookItemPattern: /deck|build|frame/i,
        fallbackLowRate: 26.0,
        fallbackHighRate: 52.0,
      },
      {
        id: 'deck_resurface',
        label: 'Deck Surface Replacement',
        helper: 'Deck surface area: Length × Width (SF).',
        measurementMode: 'deck_lw',
        primaryUnit: 'SF',
        priceBookTerms: ['Decks', 'Decks & Porches'],
        priceBookItemPattern: /resurface|decking|board/i,
        fallbackLowRate: 14.0,
        fallbackHighRate: 28.0,
      },
      {
        id: 'deck_railing',
        label: 'Railing & Perimeter Upgrade',
        helper: 'Measured strictly in linear feet (LF).',
        measurementMode: 'linear_runs',
        primaryUnit: 'LF',
        priceBookTerms: ['Decks', 'Decks & Porches'],
        priceBookItemPattern: /rail|baluster/i,
        fallbackLowRate: 35.0,
        fallbackHighRate: 75.0,
      },
      {
        id: 'deck_repair',
        label: 'Deck Repair',
        helper: 'Measured repair area: Length × Width (SF).',
        measurementMode: 'deck_lw',
        primaryUnit: 'SF',
        priceBookTerms: ['Decks', 'Decks & Porches'],
        priceBookItemPattern: /repair|deck/i,
        fallbackLowRate: 12.0,
        fallbackHighRate: 24.0,
      },
    ],
  },
  {
    id: 'fencing',
    side: 'exterior',
    label: 'Fencing',
    shortDesc: 'Summed fence runs in linear feet (LF) with separate post & panel planning.',
    subcategories: [
      {
        id: 'fence_install',
        label: 'Fence Installation',
        helper: 'Add each individual fence run (LF); runs are summed accurately.',
        measurementMode: 'linear_runs',
        primaryUnit: 'LF',
        priceBookTerms: ['Fencing'],
        priceBookItemPattern: /fence|install/i,
        fallbackLowRate: 24.0,
        fallbackHighRate: 48.0,
      },
      {
        id: 'fence_repair',
        label: 'Fence Repair',
        helper: 'Enter measured repair run length (LF).',
        measurementMode: 'linear_runs',
        primaryUnit: 'LF',
        priceBookTerms: ['Fencing'],
        priceBookItemPattern: /repair|fence/i,
        fallbackLowRate: 18.0,
        fallbackHighRate: 36.0,
      },
      {
        id: 'fence_gate',
        label: 'Gate Installation',
        helper: 'Enter gate openings (Width × Height).',
        measurementMode: 'openings',
        primaryUnit: 'EA',
        priceBookTerms: ['Fencing'],
        priceBookItemPattern: /gate/i,
        fallbackLowRate: 275,
        fallbackHighRate: 550,
      },
    ],
  },
  {
    id: 'siding',
    side: 'exterior',
    label: 'Siding',
    shortDesc: 'Wall elevations, gables, and exact Siding Squares (100 SF per square).',
    subcategories: [
      {
        id: 'siding_full',
        label: 'Full Exterior Siding',
        helper: 'Wall areas (L × H) + gable areas ((Base × H) ÷ 2) = Total SF & Siding Squares.',
        measurementMode: 'siding_walls_gables',
        primaryUnit: 'SIDING_SQ',
        priceBookTerms: ['Siding'],
        priceBookItemPattern: /siding/i,
        fallbackLowRate: 650,
        fallbackHighRate: 1250,
      },
      {
        id: 'siding_partial',
        label: 'Partial Wall / Accent Siding',
        helper: 'Measured wall and gable areas converted to Siding Squares (÷ 100).',
        measurementMode: 'siding_walls_gables',
        primaryUnit: 'SIDING_SQ',
        priceBookTerms: ['Siding'],
        priceBookItemPattern: /siding/i,
        fallbackLowRate: 700,
        fallbackHighRate: 1350,
      },
      {
        id: 'siding_repair',
        label: 'Siding & Trim Repair',
        helper: 'Measured repair wall area (SF).',
        measurementMode: 'siding_walls_gables',
        primaryUnit: 'SF',
        priceBookTerms: ['Siding'],
        priceBookItemPattern: /repair|siding/i,
        fallbackLowRate: 9.0,
        fallbackHighRate: 18.0,
      },
    ],
  },
  {
    id: 'roofing',
    side: 'exterior',
    label: 'Roofing',
    shortDesc: 'Horizontal sections with pitch slope factor and exact Roofing Squares.',
    subcategories: [
      {
        id: 'roof_replacement',
        label: 'Full Roof Replacement',
        helper: 'Horizontal (L × W) × Slope Factor √[1+(Rise÷Run)²] ÷ 100 = Roofing Squares.',
        measurementMode: 'roof_sections',
        primaryUnit: 'ROOF_SQ',
        priceBookTerms: ['Roofing'],
        priceBookItemPattern: /roof|shingle/i,
        fallbackLowRate: 450,
        fallbackHighRate: 850,
      },
      {
        id: 'roof_repair',
        label: 'Roof Repair & Flashing',
        helper: 'Measured roof repair section area (SF) with slope factor.',
        measurementMode: 'roof_sections',
        primaryUnit: 'SF',
        priceBookTerms: ['Roofing'],
        priceBookItemPattern: /repair|flashing|roof/i,
        fallbackLowRate: 8.5,
        fallbackHighRate: 16.5,
      },
    ],
  },
];

export interface CustomerEstimateInput {
  side: CustomerSide;
  categoryId: CustomerCategoryId;
  subcategoryId: string;
  // Universal room / patch / deck / backsplash inputs
  lengthFt: number;
  widthFt: number;
  heightFt: number;
  includeCeiling: boolean;
  includeTrimLf: boolean;
  trimLinearFt: number;
  transitionLinearFt: number;
  doorCount: number;
  // Multi-area inputs (Flooring, Tile Floor, Full Renovation)
  areas: RectangularAreaInput[];
  // Shower walls / Siding walls
  walls: WallDimensionInput[];
  // Siding gables & optional opening deduction
  gables: GableDimensionInput[];
  openingDeductionSqFt: number;
  // Windows & Doors / Gates
  openings: OpeningDimensionInput[];
  // Fencing / Linear runs
  linearRunsFt: number[];
  // Roofing sections
  roofSections: RoofSectionInput[];
  // Optional count for EA/JOB/HR Price Book items
  unitCount?: number;
  // Full Renovation / Remodel metadata
  renovationProjectType: string;
  projectDescription: string;
  projectCondition: string;
  additionalNotes: string;
}

const CORE_COVERED_PRICEBOOK_CATEGORIES = new Set([
  'drywall',
  'painting',
  'interior painting',
  'flooring',
  'tile',
  'doors & windows',
  'windows & doors',
  'decks',
  'decks & porches',
  'fencing',
  'siding',
  'roofing',
]);

function inferPriceBookCategorySide(categoryName: string, items: PriceBookItem[]): CustomerSide {
  const lower = categoryName.toLowerCase();
  if (
    /exterior|gutter|concrete|masonry|driveway|patio|porch|stucco|fascia|soffit|landscap|excavat|foundation/.test(
      lower
    )
  ) {
    return 'exterior';
  }
  const hasExteriorSection = items.some((it) =>
    (it.marketSection || '').toLowerCase().includes('exterior')
  );
  const hasInteriorSection = items.some((it) =>
    (it.marketSection || '').toLowerCase().includes('interior')
  );
  if (hasExteriorSection && !hasInteriorSection) {
    return 'exterior';
  }
  return 'interior';
}

function slugifyCategory(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

/**
 * Returns the unified customer estimator catalog anchored by all 10 core ME-CALC-001
 * categories (exact formulas & fees preserved) PLUS every additional unique category
 * from the contractor's live Price Book without duplicating any service.
 */
export function buildUnifiedCustomerCategories(
  priceBook: PriceBookItem[]
): CustomerCategoryDef[] {
  const result: CustomerCategoryDef[] = [...CUSTOMER_CATEGORIES];
  if (!priceBook || priceBook.length === 0) return result;

  const grouped = new Map<string, PriceBookItem[]>();
  for (const item of priceBook) {
    const rawCat = (item.category || '').trim();
    if (!rawCat) continue;
    const key = rawCat.toLowerCase();
    if (CORE_COVERED_PRICEBOOK_CATEGORIES.has(key)) continue;
    const list = grouped.get(rawCat) ?? [];
    list.push(item);
    grouped.set(rawCat, list);
  }

  for (const [catName, items] of grouped.entries()) {
    const slug = slugifyCategory(catName);
    if (!slug) continue;
    const side = inferPriceBookCategorySide(catName, items);

    // Deduplicate subcategories by item name within the Price Book category
    const seenSubNames = new Set<string>();
    const subcategories: CustomerSubcategoryDef[] = [];

    for (const item of items) {
      const label = (item.item || '').trim();
      if (!label) continue;
      const subKey = label.toLowerCase();
      if (seenSubNames.has(subKey)) continue;
      seenSubNames.add(subKey);

      const u = (item.unit || 'SF').trim().toUpperCase();
      const baseBench = item.benchmarkUnitPrice > 0 ? item.benchmarkUnitPrice : 0;
      const lowRate =
        item.lowUnitPrice > 0 ? item.lowUnitPrice : baseBench > 0 ? baseBench * 0.85 : 25;
      const highRate =
        item.highUnitPrice > 0
          ? Math.max(lowRate, item.highUnitPrice)
          : baseBench > 0
            ? Math.max(lowRate, baseBench * 1.15)
            : lowRate * 1.5;

      let measurementMode: CustomerMeasurementMode = 'unit_count';
      let primaryUnit: CustomerSubcategoryDef['primaryUnit'] = 'EA';
      let helper = `Enter quantity (${item.unit || 'EA'}) based on your Price Book rate.`;

      if (u === 'SF' || u === 'SQFT' || u === 'SQ FT') {
        measurementMode = 'multi_room_lw';
        primaryUnit = 'SF';
        helper = 'Add one or more measured areas (Length × Width in feet).';
      } else if (u === 'LF' || u === 'LIN FT') {
        measurementMode = 'linear_runs';
        primaryUnit = 'LF';
        helper = 'Enter measured linear run(s) in feet (LF).';
      } else if (u === 'SQ') {
        measurementMode = 'siding_walls_gables';
        primaryUnit = 'SIDING_SQ';
        helper = 'Measure wall elevations in feet (100 SF = 1 Square).';
      }

      subcategories.push({
        id: `pb_${slug}_${slugifyCategory(label)}`,
        label,
        helper,
        measurementMode,
        primaryUnit,
        priceBookTerms: [catName],
        priceBookItemPattern: new RegExp(
          label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'),
          'i'
        ),
        fallbackLowRate: ConstructionMaterialCalculator.round2(lowRate),
        fallbackHighRate: ConstructionMaterialCalculator.round2(highRate),
        serviceId: (item.serviceId ?? '').trim() || undefined,
      });
    }

    if (subcategories.length === 0) continue;

    const previewNames = subcategories
      .slice(0, 3)
      .map((s) => s.label)
      .join(', ');

    result.push({
      id: `pb_${slug}`,
      side,
      label: catName,
      shortDesc: `${previewNames}${subcategories.length > 3 ? ` & ${subcategories.length - 3} more` : ''}.`,
      subcategories,
    });
  }

  return result;
}

export interface CustomerCalculatedUnitLine {
  label: string;
  value: number;
  unit: 'SF' | 'LF' | 'CF' | 'Roofing SQ' | 'Siding SQ' | 'EA';
  formatted: string;
}

export interface CustomerEstimateResult {
  categoryLabel: string;
  subcategoryLabel: string;
  isFullRenovation: boolean;
  hasValidMeasurements: boolean;
  // Strictly separated measurement totals (never added across incompatible units)
  totalSqFt: number;
  totalLinearFt: number;
  totalCubicFt: number;
  totalRoofingSquares: number;
  totalSidingSquares: number;
  totalOpeningsCount: number;
  // Structured display lines for Live Preview, Quote Request & Customer PDF
  unitLines: CustomerCalculatedUnitLine[];
  measurementsSummary: string;
  // Strict High-to-Low Range ONLY (never a single price)
  lowEstimate: number;
  highEstimate: number;
  // Linked customer-facing Master Price Book service metadata (resolved by service_id)
  matchedServiceId?: string;
  serviceDescription?: string;
  pdfDescriptionEnabled?: boolean;
}

function resolveMatchedCustomerPriceBookItem(
  sub: CustomerSubcategoryDef,
  priceBook: PriceBookItem[]
): PriceBookItem | null {
  if (sub.serviceId) {
    const byId = priceBook.find(
      (it) => (it.serviceId ?? '').trim() === sub.serviceId && it.active !== false
    );
    if (byId) return byId;
  }
  const cleanTerms = sub.priceBookTerms.map((t) => t.toLowerCase());
  const inCat = priceBook.filter((item) => {
    if (item.active === false) return false;
    const cleanCat = item.category.replace(/^\d+\s*/, '').toLowerCase();
    return cleanTerms.some((t) => cleanCat === t || cleanCat.includes(t));
  });
  if (inCat.length === 0) return null;
  if (sub.priceBookItemPattern) {
    const matched = inCat.find((it) => sub.priceBookItemPattern!.test(it.item));
    if (matched) return matched;
  }
  return inCat[0] ?? null;
}

function resolvePriceBookRange(
  sub: CustomerSubcategoryDef,
  priceBook: PriceBookItem[],
  targetUnit: 'SF' | 'LF' | 'EA' | 'ROOF_SQ' | 'SIDING_SQ'
): { lowRate: number; highRate: number } {
  const cleanTerms = sub.priceBookTerms.map((t) => t.toLowerCase());
  const inCat = priceBook.filter((item) => {
    const cleanCat = item.category.replace(/^\d+\s*/, '').toLowerCase();
    return cleanTerms.some((t) => cleanCat === t || cleanCat.includes(t));
  });

  const matching = sub.priceBookItemPattern
    ? inCat.filter((it) => sub.priceBookItemPattern!.test(it.item))
    : inCat;
  const pool = matching.length > 0 ? matching : inCat;

  const expectedUnits =
    targetUnit === 'ROOF_SQ' || targetUnit === 'SIDING_SQ'
      ? ['SQ', 'SF']
      : [targetUnit];

  const unitPool = pool.filter((it) =>
    expectedUnits.includes(it.unit.trim().toUpperCase())
  );
  if (unitPool.length === 0) {
    return { lowRate: sub.fallbackLowRate, highRate: sub.fallbackHighRate };
  }

  let lowSum = 0;
  let highSum = 0;
  let count = 0;

  for (const it of unitPool) {
    const u = it.unit.trim().toUpperCase();
    const scale =
      (targetUnit === 'ROOF_SQ' || targetUnit === 'SIDING_SQ') && u === 'SF'
        ? 100.0
        : 1.0;
    const baseBench = it.benchmarkUnitPrice > 0 ? it.benchmarkUnitPrice : 0;
    const low = (it.lowUnitPrice > 0 ? it.lowUnitPrice : baseBench * 0.85) * scale;
    const high = (it.highUnitPrice > 0 ? it.highUnitPrice : baseBench * 1.15) * scale;
    if (low > 0 && high > 0) {
      lowSum += Math.min(low, high);
      highSum += Math.max(low, high);
      count++;
    }
  }

  if (count === 0) {
    return { lowRate: sub.fallbackLowRate, highRate: sub.fallbackHighRate };
  }

  return {
    lowRate: ConstructionMaterialCalculator.round2(lowSum / count),
    highRate: ConstructionMaterialCalculator.round2(highSum / count),
  };
}

export function computeCustomerEstimate(
  input: CustomerEstimateInput,
  priceBook: PriceBookItem[],
  renovationLowPerSqFt = DEFAULT_APP_SETTINGS.renovationLowPerSqFt,
  renovationHighPerSqFt = DEFAULT_APP_SETTINGS.renovationHighPerSqFt
): CustomerEstimateResult {
  const allCategories = buildUnifiedCustomerCategories(priceBook);
  const category =
    allCategories.find((c) => c.id === input.categoryId) ?? allCategories[0];

  let totalSqFt = 0;
  let totalLinearFt = 0;
  let totalCubicFt = 0;
  let totalRoofingSquares = 0;
  let totalSidingSquares = 0;
  let totalOpeningsCount = 0;
  const unitLines: CustomerCalculatedUnitLine[] = [];
  const summaryParts: string[] = [];

  // 1. FULL RENOVATION / REMODEL (Dedicated workflow, no traditional subcategories)
  if (category.isFullRenovation) {
    const validAreas = input.areas.filter((a) => a.lengthFt > 0 && a.widthFt > 0);
    const calc = ConstructionMaterialCalculator.calculateRenovation(
      validAreas,
      renovationLowPerSqFt,
      renovationHighPerSqFt
    );
    totalSqFt = calc.totalSqFt;

    validAreas.forEach((a, idx) => {
      const areaSf = ConstructionMaterialCalculator.floorArea(a.lengthFt, a.widthFt);
      const label = a.label?.trim() || `Area ${idx + 1}`;
      summaryParts.push(
        `${label}: ${qtyFormatter.format(a.lengthFt)} × ${qtyFormatter.format(a.widthFt)} ft (${qtyFormatter.format(areaSf)} SF)`
      );
    });

    if (totalSqFt > 0) {
      unitLines.push({
        label: 'Total Renovation Area',
        value: totalSqFt,
        unit: 'SF',
        formatted: `${qtyFormatter.format(totalSqFt)} SF`,
      });
    }

    return {
      categoryLabel: category.label,
      subcategoryLabel: input.renovationProjectType || 'Full Renovation / Remodel',
      isFullRenovation: true,
      hasValidMeasurements: totalSqFt > 0,
      totalSqFt,
      totalLinearFt: 0,
      totalCubicFt: 0,
      totalRoofingSquares: 0,
      totalSidingSquares: 0,
      totalOpeningsCount: 0,
      unitLines,
      measurementsSummary:
        summaryParts.length > 0
          ? `${summaryParts.join(' · ')} — Total: ${qtyFormatter.format(totalSqFt)} SF`
          : 'No measurements entered yet',
      lowEstimate: calc.lowEstimate,
      highEstimate: calc.highEstimate,
    };
  }

  // 2. STANDARD INTERIOR & EXTERIOR CATEGORIES (Material-free)
  const sub =
    category.subcategories.find((s) => s.id === input.subcategoryId) ??
    category.subcategories[0];

  const rates = resolvePriceBookRange(sub, priceBook, sub.primaryUnit);
  let lowEstimate = 0;
  let highEstimate = 0;

  switch (sub.measurementMode) {
    case 'room_lwh': {
      const l = Math.max(0, input.lengthFt);
      const w = Math.max(0, input.widthFt);
      const h = Math.max(0, input.heightFt);
      const room = ConstructionMaterialCalculator.measureRoom(l, w, h);
      const useCeiling = sub.supportsCeilingToggle
        ? input.includeCeiling
        : Boolean(sub.includesCeilingByDefault);

      const wallSf = room.wallAreaSqFt;
      const ceilingSf = useCeiling ? room.ceilingAreaSqFt : 0;
      totalSqFt = ConstructionMaterialCalculator.round2(wallSf + ceilingSf);
      totalCubicFt = ConstructionMaterialCalculator.round2(room.volumeCubicFt);

      if (l > 0 && w > 0 && h > 0) {
        summaryParts.push(
          `Room: ${qtyFormatter.format(l)} ft L × ${qtyFormatter.format(w)} ft W × ${qtyFormatter.format(h)} ft H`
        );
        unitLines.push({
          label: 'Four-Wall Area',
          value: wallSf,
          unit: 'SF',
          formatted: `${qtyFormatter.format(wallSf)} SF`,
        });
        if (useCeiling) {
          unitLines.push({
            label: 'Ceiling Area',
            value: ceilingSf,
            unit: 'SF',
            formatted: `${qtyFormatter.format(ceilingSf)} SF`,
          });
          unitLines.push({
            label: 'Total Wall & Ceiling Area',
            value: totalSqFt,
            unit: 'SF',
            formatted: `${qtyFormatter.format(totalSqFt)} SF`,
          });
        }
        unitLines.push({
          label: 'Room Perimeter',
          value: room.wallPerimeterFt,
          unit: 'LF',
          formatted: `${qtyFormatter.format(room.wallPerimeterFt)} LF`,
        });
      }

      lowEstimate += totalSqFt * rates.lowRate;
      highEstimate += totalSqFt * rates.highRate;

      if (sub.supportsTrimLf) {
        const trimLf =
          input.trimLinearFt > 0 ? input.trimLinearFt : room.wallPerimeterFt;
        totalLinearFt = ConstructionMaterialCalculator.round2(trimLf);
        if (totalLinearFt > 0) {
          unitLines.push({
            label: 'Trim Linear Footage (Separate)',
            value: totalLinearFt,
            unit: 'LF',
            formatted: `${qtyFormatter.format(totalLinearFt)} LF`,
          });
          summaryParts.push(`Trim: ${qtyFormatter.format(totalLinearFt)} LF`);
          lowEstimate += totalLinearFt * (sub.secondaryTrimLowRate ?? 2.5);
          highEstimate += totalLinearFt * (sub.secondaryTrimHighRate ?? 4.5);
        }
      }
      break;
    }

    case 'patch_lw': {
      const l = Math.max(0, input.lengthFt);
      const w = Math.max(0, input.widthFt);
      totalSqFt = ConstructionMaterialCalculator.round2(
        ConstructionMaterialCalculator.floorArea(l, w)
      );
      if (totalSqFt > 0) {
        summaryParts.push(
          `Measured Area: ${qtyFormatter.format(l)} ft × ${qtyFormatter.format(w)} ft (${qtyFormatter.format(totalSqFt)} SF)`
        );
        unitLines.push({
          label: category.id === 'drywall' ? 'Repair Surface Area' : 'Measured Surface Area',
          value: totalSqFt,
          unit: 'SF',
          formatted: `${qtyFormatter.format(totalSqFt)} SF`,
        });
      }
      lowEstimate += totalSqFt * rates.lowRate;
      highEstimate += totalSqFt * rates.highRate;
      break;
    }

    case 'multi_room_lw': {
      const validAreas = input.areas.filter((a) => a.lengthFt > 0 && a.widthFt > 0);
      totalSqFt = ConstructionMaterialCalculator.round2(
        ConstructionMaterialCalculator.calculateMultiRoomFlooring(validAreas)
      );
      validAreas.forEach((a, idx) => {
        const sf = ConstructionMaterialCalculator.floorArea(a.lengthFt, a.widthFt);
        const label = a.label?.trim() || `Room ${idx + 1}`;
        summaryParts.push(
          `${label}: ${qtyFormatter.format(a.lengthFt)} × ${qtyFormatter.format(a.widthFt)} ft (${qtyFormatter.format(sf)} SF)`
        );
      });
      if (totalSqFt > 0) {
        unitLines.push({
          label: 'Total Floor Area',
          value: totalSqFt,
          unit: 'SF',
          formatted: `${qtyFormatter.format(totalSqFt)} SF`,
        });
      }
      lowEstimate += totalSqFt * rates.lowRate;
      highEstimate += totalSqFt * rates.highRate;

      if (sub.supportsTransitionsLf && input.transitionLinearFt > 0) {
        totalLinearFt = ConstructionMaterialCalculator.round2(input.transitionLinearFt);
        unitLines.push({
          label: 'Flooring Transitions (Separate)',
          value: totalLinearFt,
          unit: 'LF',
          formatted: `${qtyFormatter.format(totalLinearFt)} LF`,
        });
        summaryParts.push(`Transitions: ${qtyFormatter.format(totalLinearFt)} LF`);
        lowEstimate += totalLinearFt * (sub.secondaryTrimLowRate ?? 6.0);
        highEstimate += totalLinearFt * (sub.secondaryTrimHighRate ?? 12.0);
      }
      break;
    }

    case 'shower_walls': {
      const validWalls = input.walls.filter((w) => w.lengthFt > 0 && w.heightFt > 0);
      const calc = ConstructionMaterialCalculator.calculateTileShowerWalls(validWalls);
      totalSqFt = ConstructionMaterialCalculator.round2(calc.totalSqFt);
      validWalls.forEach((w, idx) => {
        const sf = w.lengthFt * w.heightFt;
        const label = w.label?.trim() || `Wall ${idx + 1}`;
        summaryParts.push(
          `${label}: ${qtyFormatter.format(w.lengthFt)} × ${qtyFormatter.format(w.heightFt)} ft (${qtyFormatter.format(sf)} SF)`
        );
      });
      if (totalSqFt > 0) {
        unitLines.push({
          label: 'Total Tile Wall Area',
          value: totalSqFt,
          unit: 'SF',
          formatted: `${qtyFormatter.format(totalSqFt)} SF`,
        });
      }
      lowEstimate += totalSqFt * rates.lowRate;
      highEstimate += totalSqFt * rates.highRate;
      break;
    }

    case 'backsplash_lh': {
      const l = Math.max(0, input.lengthFt);
      const h = Math.max(0, input.heightFt);
      totalSqFt = ConstructionMaterialCalculator.round2(
        ConstructionMaterialCalculator.calculateTileBacksplash(l, h)
      );
      if (totalSqFt > 0) {
        summaryParts.push(
          `Backsplash: ${qtyFormatter.format(l)} ft L × ${qtyFormatter.format(h)} ft H (${qtyFormatter.format(totalSqFt)} SF)`
        );
        unitLines.push({
          label: 'Backsplash Area',
          value: totalSqFt,
          unit: 'SF',
          formatted: `${qtyFormatter.format(totalSqFt)} SF`,
        });
      }
      lowEstimate += totalSqFt * rates.lowRate;
      highEstimate += totalSqFt * rates.highRate;
      break;
    }

    case 'openings': {
      const validOpenings = input.openings.filter((o) => o.widthFt > 0 && o.heightFt > 0);
      const calc = ConstructionMaterialCalculator.calculateOpenings(validOpenings);
      totalOpeningsCount = calc.count;
      totalSqFt = calc.totalOpeningSqFt;
      if (totalOpeningsCount > 0) {
        validOpenings.forEach((o, idx) => {
          const label = o.label?.trim() || `Opening ${idx + 1}`;
          summaryParts.push(
            `${label}: ${qtyFormatter.format(o.widthFt)} × ${qtyFormatter.format(o.heightFt)} ft`
          );
        });
        unitLines.push({
          label: 'Openings Count',
          value: totalOpeningsCount,
          unit: 'EA',
          formatted: `${totalOpeningsCount} EA`,
        });
        unitLines.push({
          label: 'Combined Opening Area',
          value: totalSqFt,
          unit: 'SF',
          formatted: `${qtyFormatter.format(totalSqFt)} SF`,
        });
      }
      lowEstimate += totalOpeningsCount * rates.lowRate;
      highEstimate += totalOpeningsCount * rates.highRate;

      if (sub.supportsTrimLf && input.includeTrimLf && totalOpeningsCount > 0) {
        totalLinearFt =
          input.trimLinearFt > 0
            ? ConstructionMaterialCalculator.round2(input.trimLinearFt)
            : calc.totalTrimLinearFt;
        unitLines.push({
          label: 'Trim / Casing Linear Footage (Separate)',
          value: totalLinearFt,
          unit: 'LF',
          formatted: `${qtyFormatter.format(totalLinearFt)} LF`,
        });
        summaryParts.push(`Trim: ${qtyFormatter.format(totalLinearFt)} LF`);
        lowEstimate += totalLinearFt * (sub.secondaryTrimLowRate ?? 4.5);
        highEstimate += totalLinearFt * (sub.secondaryTrimHighRate ?? 9.0);
      }
      break;
    }

    case 'linear_runs': {
      const validRuns = input.linearRunsFt.filter((r) => r > 0);
      const fenceCalc = ConstructionMaterialCalculator.calculateFencing(validRuns);
      totalLinearFt = fenceCalc.totalLinearFt;
      if (totalLinearFt > 0) {
        validRuns.forEach((r, idx) => {
          summaryParts.push(`Run ${idx + 1}: ${qtyFormatter.format(r)} LF`);
        });
        unitLines.push({
          label: 'Total Linear Footage',
          value: totalLinearFt,
          unit: 'LF',
          formatted: `${qtyFormatter.format(totalLinearFt)} LF`,
        });
      }
      lowEstimate += totalLinearFt * rates.lowRate;
      highEstimate += totalLinearFt * rates.highRate;

      if (sub.supportsDoorCount && input.doorCount > 0) {
        const doors = Math.max(0, Math.floor(input.doorCount));
        totalOpeningsCount = doors;
        unitLines.push({
          label: 'Doors (Separate)',
          value: doors,
          unit: 'EA',
          formatted: `${doors} EA`,
        });
        summaryParts.push(`Doors: ${doors} EA`);
        lowEstimate += doors * (sub.secondaryDoorLowRate ?? 95);
        highEstimate += doors * (sub.secondaryDoorHighRate ?? 175);
      }
      break;
    }

    case 'deck_lw': {
      const l = Math.max(0, input.lengthFt);
      const w = Math.max(0, input.widthFt);
      const deckCalc = ConstructionMaterialCalculator.calculateDecking(l, w);
      totalSqFt = deckCalc.surfaceSqFt;
      totalLinearFt = deckCalc.perimeterLinearFt;
      if (totalSqFt > 0) {
        summaryParts.push(
          `Deck Footprint: ${qtyFormatter.format(l)} ft × ${qtyFormatter.format(w)} ft (${qtyFormatter.format(totalSqFt)} SF · Perimeter ${qtyFormatter.format(totalLinearFt)} LF)`
        );
        unitLines.push({
          label: 'Deck Surface Area',
          value: totalSqFt,
          unit: 'SF',
          formatted: `${qtyFormatter.format(totalSqFt)} SF`,
        });
        unitLines.push({
          label: 'Deck Perimeter (Separate)',
          value: totalLinearFt,
          unit: 'LF',
          formatted: `${qtyFormatter.format(totalLinearFt)} LF`,
        });
      }
      lowEstimate += totalSqFt * rates.lowRate;
      highEstimate += totalSqFt * rates.highRate;
      break;
    }

    case 'siding_walls_gables': {
      const validWalls = input.walls.filter((w) => w.lengthFt > 0 && w.heightFt > 0);
      const validGables = input.gables.filter((g) => g.baseFt > 0 && g.heightFt > 0);
      const calc = ConstructionMaterialCalculator.calculateSiding(
        validWalls,
        validGables,
        Math.max(0, input.openingDeductionSqFt),
        0
      );
      totalSqFt = calc.netSqFt;
      totalSidingSquares = calc.sidingSquares;
      validWalls.forEach((w, idx) => {
        summaryParts.push(
          `${w.label?.trim() || `Wall ${idx + 1}`}: ${qtyFormatter.format(w.lengthFt)} × ${qtyFormatter.format(w.heightFt)} ft`
        );
      });
      validGables.forEach((g, idx) => {
        summaryParts.push(
          `${g.label?.trim() || `Gable ${idx + 1}`}: ${qtyFormatter.format(g.baseFt)} base × ${qtyFormatter.format(g.heightFt)} ft H`
        );
      });
      if (calc.openingDeductionsSqFt > 0) {
        summaryParts.push(`Opening Deductions: -${qtyFormatter.format(calc.openingDeductionsSqFt)} SF`);
      }
      if (totalSqFt > 0) {
        unitLines.push({
          label: 'Net Siding Area',
          value: totalSqFt,
          unit: 'SF',
          formatted: `${qtyFormatter.format(totalSqFt)} SF`,
        });
        unitLines.push({
          label: 'Siding Squares (100 SF / sq)',
          value: totalSidingSquares,
          unit: 'Siding SQ',
          formatted: `${qty3Formatter.format(totalSidingSquares)} SQ`,
        });
      }
      const pricingQty = sub.primaryUnit === 'SIDING_SQ' ? totalSidingSquares : totalSqFt;
      lowEstimate += pricingQty * rates.lowRate;
      highEstimate += pricingQty * rates.highRate;
      break;
    }

    case 'roof_sections': {
      const validSections = input.roofSections.filter((s) => s.lengthFt > 0 && s.widthFt > 0);
      const calc = ConstructionMaterialCalculator.calculateMultiSectionRoof(validSections, 0);
      totalSqFt = calc.totalActualRoofSqFt;
      totalRoofingSquares = calc.netSquares;
      validSections.forEach((s, idx) => {
        const rise = Math.max(0, s.rise ?? 0);
        const run = s.run && s.run > 0 ? s.run : 12;
        summaryParts.push(
          `${s.label?.trim() || `Section ${idx + 1}`}: ${qtyFormatter.format(s.lengthFt)} × ${qtyFormatter.format(s.widthFt)} ft (${rise}/${run} pitch)`
        );
      });
      if (totalSqFt > 0) {
        unitLines.push({
          label: 'Actual Roof Surface Area',
          value: totalSqFt,
          unit: 'SF',
          formatted: `${qtyFormatter.format(totalSqFt)} SF`,
        });
        unitLines.push({
          label: 'Roofing Squares (100 SF / sq)',
          value: totalRoofingSquares,
          unit: 'Roofing SQ',
          formatted: `${qty3Formatter.format(totalRoofingSquares)} SQ`,
        });
      }
      const pricingQty = sub.primaryUnit === 'ROOF_SQ' ? totalRoofingSquares : totalSqFt;
      lowEstimate += pricingQty * rates.lowRate;
      highEstimate += pricingQty * rates.highRate;
      break;
    }

    case 'unit_count': {
      const qty = Math.max(0, input.unitCount ?? 0);
      totalOpeningsCount = qty;
      if (qty > 0) {
        summaryParts.push(`Quantity: ${qtyFormatter.format(qty)} EA`);
        unitLines.push({
          label: 'Estimated Quantity',
          value: qty,
          unit: 'EA',
          formatted: `${qtyFormatter.format(qty)} EA`,
        });
      }
      lowEstimate += qty * rates.lowRate;
      highEstimate += qty * rates.highRate;
      break;
    }
  }

  const hasValidMeasurements =
    totalSqFt > 0 ||
    totalLinearFt > 0 ||
    totalRoofingSquares > 0 ||
    totalSidingSquares > 0 ||
    totalOpeningsCount > 0;

  const matchedPbItem = resolveMatchedCustomerPriceBookItem(sub, priceBook);

  return {
    categoryLabel: category.label,
    subcategoryLabel: sub.label,
    isFullRenovation: false,
    hasValidMeasurements,
    totalSqFt: ConstructionMaterialCalculator.round2(totalSqFt),
    totalLinearFt: ConstructionMaterialCalculator.round2(totalLinearFt),
    totalCubicFt: ConstructionMaterialCalculator.round2(totalCubicFt),
    totalRoofingSquares: ConstructionMaterialCalculator.round3(totalRoofingSquares),
    totalSidingSquares: ConstructionMaterialCalculator.round3(totalSidingSquares),
    totalOpeningsCount,
    unitLines,
    measurementsSummary:
      summaryParts.length > 0 ? summaryParts.join(' · ') : 'No measurements entered yet',
    lowEstimate: ConstructionMaterialCalculator.round2(lowEstimate),
    highEstimate: ConstructionMaterialCalculator.round2(Math.max(lowEstimate, highEstimate)),
    matchedServiceId: matchedPbItem?.serviceId ?? undefined,
    serviceDescription: matchedPbItem?.description?.trim() || undefined,
    pdfDescriptionEnabled: matchedPbItem ? matchedPbItem.pdfDescriptionEnabled !== false : false,
  };
}

// ============================================================================
// CORE CONTRACTOR ESTIMATING ENGINE
// ============================================================================

export const EstimatorEngine = {
  ceilSnap: ConstructionMaterialCalculator.ceilSnap.bind(ConstructionMaterialCalculator),
  round2: ConstructionMaterialCalculator.round2.bind(ConstructionMaterialCalculator),
  round3: ConstructionMaterialCalculator.round3.bind(ConstructionMaterialCalculator),

  inferMarketSection(item: string, category: string): string {
    const text = `${item} ${category}`;
    if (exteriorPatterns.some((rx) => rx.test(text))) return 'Exterior';
    if (interiorPatterns.some((rx) => rx.test(text))) return 'Interior';
    if (category.startsWith('011') || category.startsWith('012')) return 'Exterior';
    return 'Interior';
  },

  computeDimensions(room: EstimateRoom): RoomDimensions {
    return ConstructionMaterialCalculator.toRoomDimensions(
      ConstructionMaterialCalculator.measureRoom(room.lengthFt, room.widthFt, room.heightFt)
    );
  },

  pbItemsForService(service: string, priceBook: PriceBookItem[]): PriceBookItem[] {
    const terms = (serviceAliases[service] ?? [service]).map((t) => t.toLowerCase());
    let found = priceBook.filter((entry) => {
      const cleanCat = entry.category.replace(/^\d+\s*/, '').toLowerCase();
      return terms.some((t) => cleanCat === t || cleanCat.includes(t));
    });
    if (service === 'Windows & Doors') {
      found = found.filter((it) => windowsDoorsFilter.test(it.item));
    }
    if (service === 'Exterior Painting') {
      found = found.filter((it) => exteriorPaintingFilter.test(it.item));
    }
    return found;
  },

  effectiveBasisForSelection(
    sel: RoomServiceSelection,
    chosen: PriceBookItem,
    effectiveUnit: string
  ): MeasurementBasis {
    const valid = measurementBasisOptionsForUnit(effectiveUnit);
    const override = sel.overrideMeasurementBasis.trim();
    if (override.length > 0) {
      const parsed = measurementBasisFromKey(override);
      if (valid.includes(parsed)) return parsed;
    }
    if (effectiveUnit.trim().toUpperCase() === chosen.unit.trim().toUpperCase()) {
      return getEffectiveBasis(chosen);
    }
    return MeasurementBasis.AUTO;
  },

  defaultRateForUnit(chosen: PriceBookItem, unit: string): number {
    const upper = unit.trim().toUpperCase();
    const chosenUpper = chosen.unit.trim().toUpperCase();
    if (upper === 'HR') {
      return chosen.hourlyRate > 0 ? chosen.hourlyRate : 85.0;
    }
    if (upper === chosenUpper) {
      return chosen.benchmarkUnitPrice;
    }
    if (chosenUpper === 'SF' && upper === 'SQ') {
      return this.round2(
        chosen.benchmarkUnitPrice * ConstructionMaterialCalculator.ROOFING_SQUARE_SQFT
      );
    }
    if (chosenUpper === 'SQ' && upper === 'SF') {
      return this.round2(
        chosen.benchmarkUnitPrice / ConstructionMaterialCalculator.ROOFING_SQUARE_SQFT
      );
    }
    return chosen.benchmarkUnitPrice;
  },

  /**
   * Computes ME-CALC-001 compliant default drywall area from room selection:
   * - Patch and repair: L × W (no ceiling)
   * - Hang only / Hang and finish: 4-wall area (2 × (L + W) × H), plus ceiling if 'Ceiling work included?' === 'Yes'
   */
  drywallAreaForRoom(dims: RoomDimensions, sel?: RoomServiceSelection): number {
    const subs = sel?.selectedSubcategories ?? [];
    const patchOnly = subs.length > 0 && subs.every((s) => s === 'Patch and repair');
    if (patchOnly) {
      return dims.floor;
    }
    const ceilingAnswer = sel?.questionAnswers?.['Drywall_4']?.[0];
    const includeCeiling = ceilingAnswer === 'Yes';
    return includeCeiling ? dims.wall + dims.ceiling : dims.wall;
  },

  defaultQty(
    unit: string,
    dims: RoomDimensions,
    room: EstimateRoom,
    service: string,
    basis: MeasurementBasis,
    sel?: RoomServiceSelection
  ): number {
    let raw = 0;
    switch (basis) {
      case MeasurementBasis.MANUAL:
        raw = 0;
        break;
      case MeasurementBasis.FLOOR_AREA:
        raw = dims.floor;
        break;
      case MeasurementBasis.WALL_AREA:
        raw = dims.wall;
        break;
      case MeasurementBasis.CEILING_AREA:
        raw = dims.ceiling;
        break;
      case MeasurementBasis.WALLS_CEILING_AREA:
        raw = dims.wall + dims.ceiling;
        break;
      case MeasurementBasis.PERIMETER:
        raw = dims.perim;
        break;
      case MeasurementBasis.FENCE_LENGTH:
        raw = room.fenceLF;
        break;
      case MeasurementBasis.FLOOR_SQUARES:
        raw = ConstructionMaterialCalculator.roofingSquares(dims.floor);
        break;
      case MeasurementBasis.VOLUME_CF:
        raw = ConstructionMaterialCalculator.volumeCubicFeet(
          room.lengthFt,
          room.widthFt,
          room.heightFt
        );
        break;
      case MeasurementBasis.VOLUME_CY:
        raw = ConstructionMaterialCalculator.cubicFeetToCubicYards(
          ConstructionMaterialCalculator.volumeCubicFeet(
            room.lengthFt,
            room.widthFt,
            room.heightFt
          )
        );
        break;
      case MeasurementBasis.DOOR_COUNT:
        raw = Math.max(0, room.doors);
        break;
      case MeasurementBasis.WINDOW_COUNT:
        raw = Math.max(0, room.windows);
        break;
      case MeasurementBasis.ONE_PER_ROOM:
        raw = 1.0;
        break;
      case MeasurementBasis.AUTO:
      default:
        switch (unit.trim().toUpperCase()) {
          case 'SF':
            if (
              room.side === EstimateSide.EXTERIOR &&
              (service === 'Decks' || service === 'Decks & Porches')
            ) {
              raw = dims.floor;
            } else if (room.side === EstimateSide.EXTERIOR) {
              raw = dims.wall;
            } else if (service === 'Flooring' || service === 'Roofing') {
              raw = dims.floor;
            } else if (service === 'Drywall') {
              raw = this.drywallAreaForRoom(dims, sel);
            } else if (service === 'Painting') {
              const paintSubs = sel?.selectedSubcategories ?? [];
              if (paintSubs.length === 0 || paintSubs.includes('Walls only')) {
                raw = dims.wall;
              } else if (
                paintSubs.includes('Ceiling only') &&
                !paintSubs.includes('Walls and ceiling') &&
                !paintSubs.includes('Walls, ceiling and trim')
              ) {
                raw = dims.ceiling;
              } else {
                raw = dims.wall + dims.ceiling;
              }
            } else {
              raw = dims.wall + dims.ceiling;
            }
            break;
          case 'LF':
            raw =
              service === 'Fencing' && room.side === EstimateSide.EXTERIOR
                ? room.fenceLF
                : dims.perim;
            break;
          case 'SQ':
            raw =
              service === 'Siding'
                ? ConstructionMaterialCalculator.sidingSquares(dims.wall)
                : ConstructionMaterialCalculator.roofingSquares(dims.floor);
            break;
          case 'CF':
            raw = ConstructionMaterialCalculator.volumeCubicFeet(
              room.lengthFt,
              room.widthFt,
              room.heightFt
            );
            break;
          case 'CY':
            raw = ConstructionMaterialCalculator.cubicFeetToCubicYards(
              ConstructionMaterialCalculator.volumeCubicFeet(
                room.lengthFt,
                room.widthFt,
                room.heightFt
              )
            );
            break;
          case 'HR':
          case 'ROOM':
          default:
            raw = 1.0;
            break;
        }
        break;
    }
    return unit.trim().toUpperCase() === 'CY'
      ? this.round3(Math.max(0, raw))
      : this.round2(Math.max(0, raw));
  },

  syncRoomServiceSelections(room: EstimateRoom, priceBook: PriceBookItem[]): EstimateRoom {
    const d = this.computeDimensions(room);
    const updated: Record<string, RoomServiceSelection> = { ...room.serviceSelections };
    for (const service of room.services) {
      const items = this.pbItemsForService(service, priceBook);
      if (items.length === 0) {
        if (!updated[service]) {
          updated[service] = createRoomServiceSelection(service);
        }
        continue;
      }
      const current = updated[service] ?? createRoomServiceSelection(service);
      const currentSid = (current.selectedServiceId ?? '').trim();
      const chosenById = currentSid
        ? items.find((it) => (it.serviceId ?? '').trim() === currentSid) ??
          priceBook.find((it) => (it.serviceId ?? '').trim() === currentSid)
        : undefined;
      const chosen =
        chosenById ??
        items.find((it) => it.item === current.selectedPbItemName) ??
        items.find((it) => it.active !== false) ??
        items[0];
      const effectiveUnit = getEffectiveUnit(current, chosen.unit);
      const basis = this.effectiveBasisForSelection(current, chosen, effectiveUnit);
      const rate = current.rateInitialized
        ? current.rate
        : this.defaultRateForUnit(chosen, effectiveUnit);
      const qty = current.quantityManual
        ? Math.max(0, current.quantity)
        : this.defaultQty(effectiveUnit, d, room, service, basis, current);

      const nextServiceId = (chosen.serviceId ?? '').trim();
      const serviceChanged =
        Boolean(currentSid && nextServiceId && currentSid !== nextServiceId) ||
        Boolean(current.selectedPbItemName && current.selectedPbItemName !== chosen.item);
      const keepLockedSnapshot =
        Boolean(current.descriptionSnapshotLocked) &&
        !serviceChanged &&
        Boolean((current.serviceDescriptionSnapshot ?? '').trim());

      const resolvedDescription = keepLockedSnapshot
        ? current.serviceDescriptionSnapshot ?? ''
        : (chosen.description ?? '').trim();
      const resolvedPdfEnabled = keepLockedSnapshot
        ? current.pdfDescriptionEnabledSnapshot !== false
        : chosen.pdfDescriptionEnabled !== false;

      updated[service] = {
        ...current,
        selectedServiceId: nextServiceId,
        selectedPbItemName: chosen.item,
        serviceDescriptionSnapshot: resolvedDescription,
        pdfDescriptionEnabledSnapshot: resolvedPdfEnabled,
        descriptionSnapshotAt: keepLockedSnapshot
          ? current.descriptionSnapshotAt
          : current.descriptionSnapshotAt || new Date().toISOString(),
        descriptionSnapshotLocked: keepLockedSnapshot ? true : Boolean(current.descriptionSnapshotLocked),
        missingDescriptionFlag: !resolvedDescription || !nextServiceId,
        rate,
        rateInitialized: true,
        quantity: qty,
      };
    }
    return { ...room, serviceSelections: updated };
  },

  computeTakeoff(
    rooms: EstimateRoom[],
    priceBook: PriceBookItem[],
    manualMaterials: Record<string, number>,
    discount: number,
    taxPercent: number,
    settings: AppSettings = DEFAULT_APP_SETTINGS
  ): TakeoffResult {
    const raw: Record<string, number> = {};
    let serviceTotal = 0;
    let totalCost = 0;
    const breakdown: Record<string, number> = {};

    const addRaw = (name: string, qty: number) => {
      if (qty > 0) {
        raw[name] = (raw[name] ?? 0) + qty;
      }
    };

    for (const room of rooms) {
      const d = this.computeDimensions(room);
      for (const service of room.services) {
        const items = this.pbItemsForService(service, priceBook);
        if (items.length === 0) continue;
        const sel = room.serviceSelections[service] ?? createRoomServiceSelection(service);
        const selSid = (sel.selectedServiceId ?? '').trim();
        const chosen =
          (selSid
            ? items.find((it) => (it.serviceId ?? '').trim() === selSid) ??
              priceBook.find((it) => (it.serviceId ?? '').trim() === selSid)
            : undefined) ??
          items.find((it) => it.item === sel.selectedPbItemName) ??
          items[0];
        const effectiveUnit = getEffectiveUnit(sel, chosen.unit);
        const basis = this.effectiveBasisForSelection(sel, chosen, effectiveUnit);
        const autoQty = this.defaultQty(effectiveUnit, d, room, service, basis, sel);
        const qty = Math.max(0, sel.quantityManual ? sel.quantity : autoQty);
        const rate = Math.max(
          0,
          sel.rateInitialized ? sel.rate : this.defaultRateForUnit(chosen, effectiveUnit)
        );
        const lineTotal = qty * rate;
        serviceTotal += lineTotal;

        const effectiveLaborRate =
          chosen.laborRate > 0 ? chosen.laborRate : settings.defaultHourlyRate;
        const internalPerUnit =
          effectiveUnit.trim().toUpperCase() === 'HR'
            ? effectiveLaborRate
            : effectiveLaborRate * chosen.benchmarkLaborHoursPerUnit;
        totalCost += qty * internalPerUnit;
        breakdown[service] = (breakdown[service] ?? 0) + lineTotal;

        const subs = sel.selectedSubcategories ?? [];

        if (service === 'Drywall') {
          const drywallArea = this.drywallAreaForRoom(d, sel);
          const patchOnly = subs.length > 0 && subs.every((s) => s === 'Patch and repair');
          const hangOnly = subs.length > 0 && subs.every((s) => s === 'Hang only');
          addRaw('Drywall board area SF', drywallArea);
          if (!hangOnly) {
            addRaw('Drywall finishing area SF', drywallArea);
          }
          if (patchOnly) {
            addRaw('Drywall patch area SF', drywallArea);
          }
        }

        if (service === 'Painting') {
          const paintSubs = subs.length > 0 ? subs : ['Walls only'];
          const wallArea =
            paintSubs.includes('Walls only') ||
            paintSubs.includes('Walls and ceiling') ||
            paintSubs.includes('Walls, ceiling and trim')
              ? d.wall
              : 0;
          const ceilArea =
            paintSubs.includes('Walls and ceiling') ||
            paintSubs.includes('Walls, ceiling and trim') ||
            paintSubs.includes('Ceiling only')
              ? d.ceiling
              : 0;
          const area = wallArea + ceilArea;
          if (area > 0) {
            const coatsText = sel.questionAnswers['Painting_2']?.[0];
            const match = coatsText?.match(/\d+/);
            const coats = match ? parseInt(match[0], 10) : 2;
            addRaw('Paint coverage area SF', area * coats);
            addRaw('Painter tape LF', d.perim);
          }
        }

        if (service === 'Flooring' || (service === 'Tile' && subs.includes('Floor tile'))) {
          addRaw(service === 'Tile' ? 'Tile floor area SF' : 'Flooring area SF', d.floor);
        }

        if (service === 'Framing') {
          addRaw('Framing perimeter LF', d.perim);
          addRaw('Framing height sum', room.heightFt > 0 ? room.heightFt : 8.0);
          addRaw('Framing room count', 1);
        }

        if (service === 'Roofing') {
          addRaw('Roofing area SF', d.floor);
        }

        if (service === 'Siding') {
          addRaw('Siding area SF', d.wall);
        }
      }
    }

    const clampWaste = (pct: number) => Math.max(0, Math.min(50, pct)) / 100.0;
    const drywallWaste = clampWaste(settings.defaultDrywallWastePct);
    const flooringWaste = clampWaste(settings.defaultFlooringWastePct);
    const tileWaste = clampWaste(settings.defaultTileWastePct);
    const roofingWaste = clampWaste(settings.defaultRoofingWastePct);
    const paintWaste = clampWaste(settings.defaultPaintWastePct);
    const paintCov =
      settings.paintCoverageSqFtPerGal > 0 ? settings.paintCoverageSqFtPerGal : 350.0;

    const allowanceTag = (pct: number) => (pct > 0 ? ` (incl. ${pct}% allowance)` : '');

    const mats: Record<string, number> = {};
    const boardArea = raw['Drywall board area SF'] ?? 0;
    const finishArea = raw['Drywall finishing area SF'] ?? 0;

    if (boardArea > 0) {
      const drywall = ConstructionMaterialCalculator.calculateDrywall(
        boardArea,
        0,
        32,
        drywallWaste
      );
      mats[`Drywall sheets (4×8)${allowanceTag(settings.defaultDrywallWastePct)}`] =
        drywall.sheetsNeeded;
    }
    if (finishArea > 0) {
      const finishCalc = ConstructionMaterialCalculator.calculateDrywall(
        finishArea,
        0,
        32,
        drywallWaste
      );
      const sheetSource = boardArea > 0 ? boardArea : finishArea;
      const drywallSheets = ConstructionMaterialCalculator.calculateDrywall(
        sheetSource,
        0,
        32,
        drywallWaste
      ).sheetsNeeded;
      mats['Joint compound (4.5 gal)'] = finishCalc.jointCompoundBuckets;
      mats['Drywall tape (LF)'] = drywallSheets * 24.0;
    }

    const paintCoverage = raw['Paint coverage area SF'] ?? 0;
    if (paintCoverage > 0) {
      const paintReq = ConstructionMaterialCalculator.calculatePaint(
        paintCoverage,
        0,
        0,
        1,
        paintWaste,
        paintCov
      );
      mats[
        `Paint / primer gallons (${Math.round(paintCov)} SF/gal)${allowanceTag(settings.defaultPaintWastePct)}`
      ] = paintWaste > 0 ? paintReq.gallonsWithWaste : paintReq.gallonsWithoutWaste;
    }

    const tapeLf = raw['Painter tape LF'] ?? 0;
    if (tapeLf > 0) {
      mats['Painter tape rolls (180 LF per roll)'] = Math.max(
        1.0,
        this.ceilSnap(tapeLf / 180.0)
      );
    }

    const flooringArea = raw['Flooring area SF'] ?? 0;
    if (flooringArea > 0) {
      const floorReq = ConstructionMaterialCalculator.calculateFlooring(
        flooringArea,
        flooringWaste
      );
      mats[`Flooring (SF)${allowanceTag(settings.defaultFlooringWastePct)}`] =
        floorReq.recommendedOrderSqFt;
      mats['Underlayment (SF)'] = floorReq.underlaymentSqFt;
    }

    const tileFloor = raw['Tile floor area SF'] ?? 0;
    if (tileFloor > 0) {
      const tileReq = ConstructionMaterialCalculator.calculateTile(tileFloor, tileWaste);
      mats[`Tile (SF)${allowanceTag(settings.defaultTileWastePct)}`] =
        tileReq.recommendedOrderSqFt;
      mats['Thinset (bags, approx. 50 SF each)'] = tileReq.thinsetBags;
      mats['Grout (bags, approx. 100 SF each)'] = tileReq.groutBags;
    }

    const framingLf = raw['Framing perimeter LF'] ?? 0;
    if (framingLf > 0) {
      const avgHeight =
        (raw['Framing room count'] ?? 0) > 0
          ? (raw['Framing height sum'] ?? 8.0) / (raw['Framing room count'] ?? 1)
          : 8.0;
      const framingReq = ConstructionMaterialCalculator.calculateFraming(framingLf, avgHeight, 0);
      mats['2×4 studs (16 in. O.C.)'] = framingReq.studsNeeded;
      mats['Framing plates (LF)'] = framingReq.platesLf;
    }

    const roofArea = raw['Roofing area SF'] ?? 0;
    if (roofArea > 0) {
      const roofReq = ConstructionMaterialCalculator.calculateRoofing(roofArea, roofingWaste);
      mats[`Roofing squares${allowanceTag(settings.defaultRoofingWastePct)}`] = this.round3(
        roofReq.squaresWithWaste
      );
      mats['Shingle bundles (3 per square)'] = roofReq.shingleBundles;
    }

    const sidingArea = raw['Siding area SF'] ?? 0;
    if (sidingArea > 0) {
      mats['Siding squares (100 SF per square)'] = this.round3(
        ConstructionMaterialCalculator.sidingSquares(sidingArea)
      );
    }

    for (const [name, qty] of Object.entries(manualMaterials)) {
      if (qty > 0) {
        mats[name] = (mats[name] ?? 0) + qty;
      }
    }

    const safeDiscount = Math.max(0, discount);
    const safeTax = Math.max(0, taxPercent);
    const grandTotal = Math.max(0, serviceTotal - safeDiscount) * (1.0 + safeTax / 100.0);
    const grossProfit = grandTotal - totalCost;

    return {
      materials: mats,
      serviceTotal,
      jobCost: totalCost,
      grandTotal,
      grossProfit,
      serviceBreakdown: breakdown,
    };
  },

  calculateMaterialTool(
    kind: MaterialCalcKind,
    p1 = 0,
    p2 = 0,
    p3 = 0,
    p4 = 0
  ): { ok: true; rows: CalcResultRow[] } | { ok: false; error: string } {
    switch (kind) {
      case MaterialCalcKind.CONCRETE: {
        // p1 = Length (ft), p2 = Width (ft), p3 = Thickness (inches), p4 = optional allowance %
        const l = Math.max(0, p1);
        const w = Math.max(0, p2);
        const tInches = Math.max(0, p3);
        const wasteFactor = Math.max(0, p4) / 100.0;
        if (l <= 0 || w <= 0 || tInches <= 0) {
          return { ok: false, error: 'Enter length, width, and thickness greater than zero.' };
        }
        const req = ConstructionMaterialCalculator.calculateConcrete(l, w, tInches, wasteFactor);
        return {
          ok: true,
          rows: [
            {
              key: 'concrete::cf',
              name: 'Volume (L × W × Thickness)',
              qty: req.volumeCubicFt,
              unit: 'CF',
              displayQty: this.formatQty3(req.volumeCubicFt),
            },
            {
              key: 'concrete::vol',
              name:
                wasteFactor > 0
                  ? `Concrete volume (incl. ${this.formatQty(p4)}% allowance)`
                  : 'Concrete volume (CF ÷ 27)',
              qty: req.cubicYardsWithWaste,
              unit: 'CY',
              displayQty: this.formatQty3(req.cubicYardsWithWaste),
            },
            {
              key: 'concrete::60',
              name: 'Concrete bags — 60 lb',
              qty: req.bags60Lb,
              unit: 'bags',
              displayQty: this.formatQty(req.bags60Lb),
            },
            {
              key: 'concrete::80',
              name: 'Concrete bags — 80 lb',
              qty: req.bags80Lb,
              unit: 'bags',
              displayQty: this.formatQty(req.bags80Lb),
            },
          ],
        };
      }
      case MaterialCalcKind.CMU: {
        const l = Math.max(0, p1);
        const h = Math.max(0, p2);
        const wasteFactor = Math.max(0, p3) / 100.0;
        if (l <= 0 || h <= 0) {
          return { ok: false, error: 'Enter wall length and height greater than zero.' };
        }
        const req = ConstructionMaterialCalculator.calculateCmu(l, h, wasteFactor);
        return {
          ok: true,
          rows: [
            {
              key: 'cmu::area',
              name: 'Wall surface area',
              qty: req.wallAreaSqFt,
              unit: 'SF',
              displayQty: this.formatQty(req.wallAreaSqFt),
            },
            {
              key: 'cmu::blocks',
              name:
                wasteFactor > 0
                  ? `8 × 8 × 16 CMU blocks (incl. ${this.formatQty(p3)}% allowance)`
                  : '8 × 8 × 16 CMU blocks',
              qty: req.blocksNeeded,
              unit: 'blocks',
              displayQty: this.formatQty(req.blocksNeeded),
            },
          ],
        };
      }
      case MaterialCalcKind.FRAMING: {
        const l = Math.max(0, p1);
        const h = Math.max(0, p2);
        const wasteFactor = Math.max(0, p3) / 100.0;
        if (l <= 0 || h <= 0) {
          return { ok: false, error: 'Enter wall length and height greater than zero.' };
        }
        const req = ConstructionMaterialCalculator.calculateFraming(l, h, wasteFactor);
        return {
          ok: true,
          rows: [
            {
              key: 'framing::studs',
              name:
                wasteFactor > 0
                  ? `2×4 studs — 16 in. O.C. (incl. ${this.formatQty(p3)}% allowance)`
                  : '2×4 studs — 16 in. O.C.',
              qty: req.studsNeeded,
              unit: 'studs',
              displayQty: this.formatQty(req.studsNeeded),
            },
            {
              key: 'framing::plates',
              name: '2×4 plates — three runs',
              qty: req.platesLf,
              unit: 'LF',
              displayQty: this.formatQty(req.platesLf),
            },
            {
              key: 'framing::sf',
              name: 'Wall framing surface',
              qty: req.wallSurfaceSqFt,
              unit: 'SF',
              displayQty: this.formatQty(req.wallSurfaceSqFt),
            },
          ],
        };
      }
      case MaterialCalcKind.DRYWALL: {
        const w = Math.max(0, p1);
        const c = Math.max(0, p2);
        const sheetArea = p3 === 48.0 ? 48.0 : 32.0;
        const wasteFactor = Math.max(0, p4) / 100.0;
        if (w + c <= 0) {
          return { ok: false, error: 'Enter wall and/or ceiling area greater than zero.' };
        }
        const req = ConstructionMaterialCalculator.calculateDrywall(w, c, sheetArea, wasteFactor);
        const label = sheetArea === 48.0 ? '4×12' : '4×8';
        return {
          ok: true,
          rows: [
            {
              key: 'drywall::area',
              name: 'Measured drywall surface area',
              qty: req.totalSurfaceSqFt,
              unit: 'SF',
              displayQty: this.formatQty(req.totalSurfaceSqFt),
            },
            {
              key: 'drywall::sheets',
              name:
                wasteFactor > 0
                  ? `Drywall sheets (${label}, incl. ${this.formatQty(p4)}% allowance)`
                  : `Drywall sheets (${label}, rounded up)`,
              qty: req.sheetsNeeded,
              unit: 'sheets',
              displayQty: this.formatQty(req.sheetsNeeded),
            },
          ],
        };
      }
      case MaterialCalcKind.PAINT: {
        const gross = Math.max(0, p1);
        const windows = Math.max(0, Math.floor(p2));
        const doors = Math.max(0, Math.floor(p3));
        const coats = Math.max(1, Math.floor(p4));
        if (gross <= 0) {
          return { ok: false, error: 'Enter paint surface area greater than zero.' };
        }
        const req = ConstructionMaterialCalculator.calculatePaint(gross, windows, doors, coats, 0);
        return {
          ok: true,
          rows: [
            {
              key: 'paint::net',
              name: 'Net paintable area after opening deductions',
              qty: req.netPaintableSqFt,
              unit: 'SF',
              displayQty: this.formatQty(req.netPaintableSqFt),
            },
            {
              key: 'paint::gal',
              name: `Paint / primer for ${coats} coat(s) at 350 SF/gal`,
              qty: req.gallonsWithoutWaste,
              unit: 'gallons',
              displayQty: this.formatQty(req.gallonsWithoutWaste),
            },
          ],
        };
      }
      case MaterialCalcKind.FLOORING: {
        const area = Math.max(0, p1);
        const factor = p2 >= 1.0 ? p2 : 1.0;
        if (area <= 0) {
          return { ok: false, error: 'Enter floor area greater than zero.' };
        }
        const wasteFactor = Math.max(0, factor - 1.0);
        const req = ConstructionMaterialCalculator.calculateFlooring(area, wasteFactor);
        const wastePct = this.round2(wasteFactor * 100.0);
        return {
          ok: true,
          rows: [
            {
              key: 'flooring::net',
              name: 'Measured floor area',
              qty: req.netAreaSqFt,
              unit: 'SF',
              displayQty: this.formatQty(req.netAreaSqFt),
            },
            {
              key: 'flooring::qty',
              name:
                wastePct > 0
                  ? `Purchasing quantity (incl. ${this.formatQty(wastePct)}% contractor allowance)`
                  : 'Purchasing quantity (0% allowance)',
              qty: req.recommendedOrderSqFt,
              unit: 'SF',
              displayQty: this.formatQty(req.recommendedOrderSqFt),
            },
          ],
        };
      }
      case MaterialCalcKind.ROOFING: {
        // p1 = Length (ft), p2 = Width (ft), p3 = Pitch Rise (per 12 run), p4 = optional allowance %
        const l = Math.max(0, p1);
        const w = Math.max(0, p2);
        const rise = Math.max(0, p3);
        const wasteFactor = Math.max(0, p4) / 100.0;
        if (l <= 0 || w <= 0) {
          return { ok: false, error: 'Enter length and width greater than zero.' };
        }
        const req = ConstructionMaterialCalculator.calculateRoofSection(l, w, rise, 12, wasteFactor);
        const perim = ConstructionMaterialCalculator.linearFootage(l, w);
        return {
          ok: true,
          rows: [
            {
              key: 'roofing::horiz',
              name: 'Horizontal area (L × W)',
              qty: req.horizontalAreaSqFt,
              unit: 'SF',
              displayQty: this.formatQty(req.horizontalAreaSqFt),
            },
            {
              key: 'roofing::slope',
              name: `Slope factor (${this.formatQty(rise)}/12 pitch)`,
              qty: req.slopeFactor,
              unit: '×',
              displayQty: this.formatQty3(req.slopeFactor),
            },
            {
              key: 'roofing::area',
              name: 'Actual roof surface area',
              qty: req.actualRoofAreaSqFt,
              unit: 'SF',
              displayQty: this.formatQty(req.actualRoofAreaSqFt),
            },
            {
              key: 'roofing::net_sq',
              name:
                wasteFactor > 0
                  ? `Roofing squares (incl. ${this.formatQty(p4)}% allowance)`
                  : 'Roofing squares (Area ÷ 100)',
              qty: req.squaresWithWaste,
              unit: 'SQ',
              displayQty: this.formatQty3(req.squaresWithWaste),
            },
            {
              key: 'roofing::bundles',
              name: 'Shingle bundles (3 per square)',
              qty: req.shingleBundles,
              unit: 'bundles',
              displayQty: this.formatQty(req.shingleBundles),
            },
            {
              key: 'roofing::perim',
              name: 'Linear perimeter (2 × (L + W))',
              qty: perim,
              unit: 'LF',
              displayQty: this.formatQty(perim),
            },
          ],
        };
      }
      case MaterialCalcKind.SIDING: {
        // p1 = Wall Length (ft), p2 = Wall Height (ft), p3 = Gable Base (ft), p4 = Gable Height (ft)
        const wallL = Math.max(0, p1);
        const wallH = Math.max(0, p2);
        const gableB = Math.max(0, p3);
        const gableH = Math.max(0, p4);
        if (wallL * wallH + gableB * gableH <= 0) {
          return { ok: false, error: 'Enter wall and/or gable dimensions greater than zero.' };
        }
        const req = ConstructionMaterialCalculator.calculateSiding(
          wallL > 0 && wallH > 0 ? [{ lengthFt: wallL, heightFt: wallH }] : [],
          gableB > 0 && gableH > 0 ? [{ baseFt: gableB, heightFt: gableH }] : [],
          0,
          0
        );
        return {
          ok: true,
          rows: [
            {
              key: 'siding::wall',
              name: 'Wall area (L × H)',
              qty: req.wallSqFt,
              unit: 'SF',
              displayQty: this.formatQty(req.wallSqFt),
            },
            ...(req.gableSqFt > 0
              ? [
                  {
                    key: 'siding::gable',
                    name: 'Gable area ((Base × H) ÷ 2)',
                    qty: req.gableSqFt,
                    unit: 'SF',
                    displayQty: this.formatQty(req.gableSqFt),
                  },
                ]
              : []),
            {
              key: 'siding::net',
              name: 'Total siding area',
              qty: req.netSqFt,
              unit: 'SF',
              displayQty: this.formatQty(req.netSqFt),
            },
            {
              key: 'siding::sq',
              name: 'Siding squares (Area ÷ 100)',
              qty: req.sidingSquares,
              unit: 'SQ',
              displayQty: this.formatQty3(req.sidingSquares),
            },
          ],
        };
      }
      case MaterialCalcKind.EXCAVATION: {
        // p1 = Length (ft), p2 = Width (ft), p3 = Depth (ft)
        const l = Math.max(0, p1);
        const w = Math.max(0, p2);
        const d = Math.max(0, p3);
        if (l <= 0 || w <= 0 || d <= 0) {
          return { ok: false, error: 'Enter length, width, and depth greater than zero.' };
        }
        const req = ConstructionMaterialCalculator.calculateExcavation(l, w, d);
        return {
          ok: true,
          rows: [
            {
              key: 'excavation::cf',
              name: 'Volume (L × W × Depth)',
              qty: req.volumeCubicFt,
              unit: 'CF',
              displayQty: this.formatQty3(req.volumeCubicFt),
            },
            {
              key: 'excavation::cy',
              name: 'Cubic yards (CF ÷ 27)',
              qty: req.cubicYards,
              unit: 'CY',
              displayQty: this.formatQty3(req.cubicYards),
            },
          ],
        };
      }
    }
  },

  formatMoney(amount: number, currencySymbol = '$'): string {
    const clean = Number.isFinite(amount) ? amount : 0;
    const formatted = moneyFormatter.format(clean);
    if (!currencySymbol || currencySymbol === '$') return formatted;
    return formatted.replace('$', currencySymbol);
  },

  formatQty(qty: number): string {
    return qtyFormatter.format(Number.isFinite(qty) ? qty : 0);
  },

  formatQty3(qty: number): string {
    return qty3Formatter.format(Number.isFinite(qty) ? qty : 0);
  },
};
