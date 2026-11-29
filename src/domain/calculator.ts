import { RoomDimensions } from '../types/models';

export enum FlooringPattern {
  ACTUAL_NET = 'ACTUAL_NET',
  STANDARD_INLINE = 'STANDARD_INLINE',
  CARPET_VINYL_ROLL = 'CARPET_VINYL_ROLL',
  DIAGONAL = 'DIAGONAL',
  HERRINGBONE = 'HERRINGBONE',
}

export const FLOORING_PATTERN_META: Record<
  FlooringPattern,
  { wasteFactor: number; label: string }
> = {
  [FlooringPattern.ACTUAL_NET]: {
    wasteFactor: 0.0,
    label: 'Measured area only — 0% allowance (Standard)',
  },
  [FlooringPattern.STANDARD_INLINE]: {
    wasteFactor: 0.1,
    label: 'Optional contractor allowance — 10%',
  },
  [FlooringPattern.CARPET_VINYL_ROLL]: {
    wasteFactor: 0.1,
    label: 'Optional roll goods allowance — 10%',
  },
  [FlooringPattern.DIAGONAL]: {
    wasteFactor: 0.15,
    label: 'Optional diagonal pattern allowance — 15%',
  },
  [FlooringPattern.HERRINGBONE]: {
    wasteFactor: 0.2,
    label: 'Optional herringbone / chevron allowance — 20%',
  },
};

export interface RoomMeasurementSummary {
  floorAreaSqFt: number;
  ceilingAreaSqFt: number;
  wallPerimeterFt: number;
  wallAreaSqFt: number;
  wallsAndCeilingSqFt: number;
  linearFootageFt: number;
  roofingSquares: number;
  sidingSquares: number;
  volumeCubicFt: number;
  volumeCubicYd: number;
}

export interface RectangularAreaInput {
  label?: string;
  lengthFt: number;
  widthFt: number;
}

export interface WallDimensionInput {
  label?: string;
  lengthFt: number;
  heightFt: number;
}

export interface GableDimensionInput {
  label?: string;
  baseFt: number;
  heightFt: number;
}

export interface OpeningDimensionInput {
  label?: string;
  widthFt: number;
  heightFt: number;
  trimLinearFt?: number;
}

export interface RoofSectionInput {
  label?: string;
  lengthFt: number;
  widthFt: number;
  rise?: number;
  run?: number;
}

/**
 * ME-CALC-001 v2.0 Master Calculation Engine.
 * Governing principle:
 * - All estimating quantities derive strictly from measured dimensions.
 * - Zero automatic waste factors, zero hidden multipliers, zero inflated areas.
 * - Material purchasing allowances are strictly optional (default 0) and contractor-controlled.
 * - Surface area (SF), linear footage (LF), volume (CF/CY), roofing squares, siding squares,
 *   and material purchasing counts remain strictly separated.
 */
export const ConstructionMaterialCalculator = {
  // ME-CALC-001 Section 1: Zero automatic waste policy (all defaults = 0)
  DEFAULT_WASTE_FACTOR: 0.0,
  FLOORING_STANDARD_WASTE: 0.0,
  FLOORING_DIAGONAL_WASTE: 0.15,
  FLOORING_HERRINGBONE_WASTE: 0.2,
  TILE_WASTE_FACTOR: 0.0,
  PAINT_WASTE_FACTOR: 0.0,
  DRYWALL_WASTE_FACTOR: 0.0,
  FRAMING_STUD_WASTE_FACTOR: 0.0,
  ROOFING_WASTE_FACTOR: 0.0,
  SIDING_WASTE_FACTOR: 0.0,
  CONCRETE_WASTE_FACTOR: 0.0,
  CMU_WASTE_FACTOR: 0.0,

  PAINT_COVERAGE_SF_PER_GALLON: 350.0,
  WINDOW_DEDUCTION_SF: 15.0,
  DOOR_DEDUCTION_SF: 20.0,
  ROOFING_SQUARE_SQFT: 100.0,
  SIDING_SQUARE_SQFT: 100.0,
  CUBIC_FEET_PER_CUBIC_YARD: 27.0,

  ceilSnap(value: number): number {
    if (value <= 0) return 0;
    return Math.ceil(value - 1e-10);
  },

  round2(value: number): number {
    return Math.round(value * 100.0) / 100.0;
  },

  round3(value: number): number {
    return Math.round(value * 1000.0) / 1000.0;
  },

  // --- SECTION 2: UNIVERSAL ROOM MEASUREMENTS ---

  /** Floor Area = Length × Width (SF) */
  floorArea(lengthFt: number, widthFt: number): number {
    return Math.max(0, lengthFt) * Math.max(0, widthFt);
  },

  /** Ceiling Area = Length × Width (SF) */
  ceilingArea(lengthFt: number, widthFt: number): number {
    return Math.max(0, lengthFt) * Math.max(0, widthFt);
  },

  /** Room Perimeter = 2 × (Length + Width) (LF) */
  wallPerimeter(lengthFt: number, widthFt: number): number {
    return 2.0 * (Math.max(0, lengthFt) + Math.max(0, widthFt));
  },

  /** Four-Wall Area = 2 × (Length + Width) × Height (SF) */
  wallArea(lengthFt: number, widthFt: number, heightFt = 0.0): number {
    return this.wallPerimeter(lengthFt, widthFt) * Math.max(0, heightFt);
  },

  /** Total Wall and Ceiling Area = Four-Wall Area + Ceiling Area (SF) */
  wallsAndCeilingArea(lengthFt: number, widthFt: number, heightFt: number): number {
    return this.wallArea(lengthFt, widthFt, heightFt) + this.ceilingArea(lengthFt, widthFt);
  },

  /** Linear Footage = 2 × (Length + Width) (LF) */
  linearFootage(lengthFt: number, widthFt: number): number {
    return this.wallPerimeter(lengthFt, widthFt);
  },

  /** Volume = Length × Width × Height (CF) — labeled simply "Volume" per ME-CALC-001 §2F */
  volumeCubicFeet(lengthFt: number, widthFt: number, heightOrDepthFt: number): number {
    return Math.max(0, lengthFt) * Math.max(0, widthFt) * Math.max(0, heightOrDepthFt);
  },

  /** Cubic Yards = Cubic Feet ÷ 27 (rounded to 3 decimal places for precision, e.g., 50 / 27 = 1.852) */
  cubicFeetToCubicYards(cubicFeet: number): number {
    return this.round3(Math.max(0, cubicFeet) / this.CUBIC_FEET_PER_CUBIC_YARD);
  },

  /** Roofing Squares = Actual Roof Area ÷ 100 */
  roofingSquares(roofAreaSqFt: number): number {
    return Math.max(0, roofAreaSqFt) / this.ROOFING_SQUARE_SQFT;
  },

  /** Siding Squares = Total Siding Area ÷ 100 */
  sidingSquares(sidingAreaSqFt: number): number {
    return Math.max(0, sidingAreaSqFt) / this.SIDING_SQUARE_SQFT;
  },

  measureRoom(lengthFt: number, widthFt: number, heightFt: number): RoomMeasurementSummary {
    const l = Math.max(0, lengthFt);
    const w = Math.max(0, widthFt);
    const h = Math.max(0, heightFt);
    const floor = this.floorArea(l, w);
    const ceiling = this.ceilingArea(l, w);
    const perim = this.wallPerimeter(l, w);
    const wall = this.wallArea(l, w, h);
    const wallsAndCeiling = wall + ceiling;
    const linear = this.linearFootage(l, w);
    const roofSq = this.roofingSquares(floor);
    const sidSq = this.sidingSquares(wall);
    const cf = this.volumeCubicFeet(l, w, h);
    const cy = this.cubicFeetToCubicYards(cf);
    return {
      floorAreaSqFt: floor,
      ceilingAreaSqFt: ceiling,
      wallPerimeterFt: perim,
      wallAreaSqFt: wall,
      wallsAndCeilingSqFt: wallsAndCeiling,
      linearFootageFt: linear,
      roofingSquares: roofSq,
      sidingSquares: sidSq,
      volumeCubicFt: cf,
      volumeCubicYd: cy,
    };
  },

  toRoomDimensions(m: RoomMeasurementSummary): RoomDimensions {
    return {
      floor: m.floorAreaSqFt,
      wall: m.wallAreaSqFt,
      ceiling: m.ceilingAreaSqFt,
      perim: m.wallPerimeterFt,
      squares: m.roofingSquares,
    };
  },

  // --- SECTION 3: DRYWALL FORMULAS ---

  /** Patch and Repair = Length × Width (actual repair dimensions; never includes ceiling) */
  drywallPatchArea(lengthFt: number, widthFt: number): number {
    return this.floorArea(lengthFt, widthFt);
  },

  /**
   * Drywall Takeoff:
   * - Measured surface area remains strictly separate from sheet purchasing quantities.
   * - Sheet quantity = ceil(Total Surface Area ÷ Sheet Coverage) with optional contractor allowance (default 0).
   */
  calculateDrywall(
    wallAreaSqFt: number,
    ceilingAreaSqFt = 0.0,
    sheetSizeSqFt = 32.0,
    wasteFactor = 0.0
  ) {
    const measuredWallSqFt = Math.max(0, wallAreaSqFt);
    const measuredCeilingSqFt = Math.max(0, ceilingAreaSqFt);
    const total = measuredWallSqFt + measuredCeilingSqFt;
    const sheet = sheetSizeSqFt > 0 ? sheetSizeSqFt : 32.0;
    const safeWaste = Math.max(0, wasteFactor);
    const sheetsWithoutAllowance = total > 0 ? this.ceilSnap(total / sheet) : 0;
    const sheetsNeeded = total > 0 ? this.ceilSnap((total * (1.0 + safeWaste)) / sheet) : 0;
    const jointCompoundBuckets = total > 0 ? this.ceilSnap(total / 500.0) : 0;
    const drywallTapeLf = sheetsNeeded * 24.0;
    return {
      measuredWallSqFt,
      measuredCeilingSqFt,
      totalSurfaceSqFt: total,
      sheetSizeSqFt: sheet,
      wasteFactor: safeWaste,
      sheetsWithoutAllowance,
      sheetsNeeded,
      jointCompoundBuckets,
      drywallTapeLf,
    };
  },

  // --- SECTION 4: PAINTING FORMULAS ---

  /**
   * Painting Takeoff:
   * - Keeps trim linear footage strictly separate from paintable square footage.
   * - Zero automatic waste by default (optional contractor wasteFactor defaults to 0).
   */
  calculatePaint(
    surfaceAreaSqFt: number,
    windows = 0,
    doors = 0,
    coats = 2,
    wasteFactor = 0.0,
    coverageSqFtPerGallon = 350.0,
    trimLinearFt = 0.0
  ) {
    const gross = Math.max(0, surfaceAreaSqFt);
    const safeWindows = Math.max(0, windows);
    const safeDoors = Math.max(0, doors);
    const deductions =
      safeWindows * this.WINDOW_DEDUCTION_SF + safeDoors * this.DOOR_DEDUCTION_SF;
    const net = Math.max(0, gross - deductions);
    const safeCoats = Math.max(1, coats);
    const safeWaste = Math.max(0, wasteFactor);
    const safeCoverage =
      coverageSqFtPerGallon > 0 ? coverageSqFtPerGallon : this.PAINT_COVERAGE_SF_PER_GALLON;
    const safeTrimLf = Math.max(0, trimLinearFt);
    const totalCoatSf = net * safeCoats;
    const gallonsWithoutWaste =
      totalCoatSf > 0 ? this.ceilSnap(totalCoatSf / safeCoverage) : 0;
    const gallonsWithWaste =
      totalCoatSf > 0 ? this.ceilSnap((totalCoatSf * (1.0 + safeWaste)) / safeCoverage) : 0;
    const painterTapeRolls =
      safeTrimLf > 0 && net > 0 ? Math.max(1.0, this.ceilSnap(safeTrimLf / 180.0)) : 0;

    return {
      grossSurfaceSqFt: gross,
      openingDeductionsSqFt: deductions,
      netPaintableSqFt: net,
      trimLinearFt: safeTrimLf,
      coats: safeCoats,
      wasteFactor: safeWaste,
      gallonsWithoutWaste,
      gallonsWithWaste,
      painterTapeRolls,
    };
  },

  // --- SECTION 5: FLOORING FORMULAS ---

  /** Multi-Room Flooring: Sum each room's Length × Width */
  calculateMultiRoomFlooring(rooms: RectangularAreaInput[]): number {
    return rooms.reduce((sum, r) => sum + this.floorArea(r.lengthFt, r.widthFt), 0);
  },

  /**
   * Flooring Takeoff:
   * - Measured floor SF strictly separate from purchasing units and transition LF.
   * - Zero automatic waste by default (optional contractor wasteFactor defaults to 0).
   */
  calculateFlooring(
    netAreaSqFt: number,
    wasteFactor = 0.0,
    underlaymentWasteFactor = 0.0,
    unitCoverageSqFt = 1.0,
    transitionLinearFt = 0.0
  ) {
    const net = Math.max(0, netAreaSqFt);
    const safeWaste = Math.max(0, wasteFactor);
    const safeCoverage = unitCoverageSqFt > 0 ? unitCoverageSqFt : 1.0;
    const gross = net * (1.0 + safeWaste);
    return {
      netAreaSqFt: net,
      wasteFactor: safeWaste,
      grossAreaWithWasteSqFt: gross,
      recommendedOrderSqFt: this.ceilSnap(gross),
      purchasingUnits: net > 0 ? this.ceilSnap(gross / safeCoverage) : 0,
      underlaymentSqFt: this.ceilSnap(net * (1.0 + Math.max(0, underlaymentWasteFactor))),
      transitionLinearFt: Math.max(0, transitionLinearFt),
    };
  },

  // --- SECTION 6: TILE FORMULAS ---

  /** Shower Wall Tile: Calculate each wall independently (Length × Height) and sum */
  calculateTileShowerWalls(walls: WallDimensionInput[]) {
    const wallAreas = walls.map((w, idx) => ({
      label: w.label || `Wall ${idx + 1}`,
      areaSqFt: Math.max(0, w.lengthFt) * Math.max(0, w.heightFt),
    }));
    const totalSqFt = wallAreas.reduce((sum, w) => sum + w.areaSqFt, 0);
    return { wallAreas, totalSqFt };
  },

  /** Backsplash Tile: Length × Height (SF) */
  calculateTileBacksplash(lengthFt: number, heightFt: number): number {
    return Math.max(0, lengthFt) * Math.max(0, heightFt);
  },

  /** Tile Takeoff: Zero automatic waste by default (optional contractor allowance defaults to 0) */
  calculateTile(netAreaSqFt: number, wasteFactor = 0.0) {
    const net = Math.max(0, netAreaSqFt);
    const safeWaste = Math.max(0, wasteFactor);
    const gross = net * (1.0 + safeWaste);
    return {
      netAreaSqFt: net,
      wasteFactor: safeWaste,
      grossAreaWithWasteSqFt: gross,
      recommendedOrderSqFt: this.ceilSnap(gross),
      thinsetBags: net > 0 ? this.ceilSnap(net / 50.0) : 0,
      groutBags: net > 0 ? this.ceilSnap(net / 100.0) : 0,
    };
  },

  // --- SECTION 7: WINDOWS AND DOORS FORMULAS ---

  /** Opening Area = Width × Height (SF) */
  calculateOpeningArea(widthFt: number, heightFt: number): number {
    return Math.max(0, widthFt) * Math.max(0, heightFt);
  },

  /** Openings Summary: Keeps count (EA), opening area (SF), and trim (LF) strictly separate */
  calculateOpenings(openings: OpeningDimensionInput[]) {
    let totalOpeningSqFt = 0;
    let totalTrimLinearFt = 0;
    for (const op of openings) {
      totalOpeningSqFt += this.calculateOpeningArea(op.widthFt, op.heightFt);
      const trimLf =
        op.trimLinearFt !== undefined && op.trimLinearFt > 0
          ? op.trimLinearFt
          : 2.0 * (Math.max(0, op.widthFt) + Math.max(0, op.heightFt));
      totalTrimLinearFt += Math.max(0, trimLf);
    }
    return {
      count: openings.length,
      totalOpeningSqFt: this.round2(totalOpeningSqFt),
      totalTrimLinearFt: this.round2(totalTrimLinearFt),
    };
  },

  // --- SECTION 8: ROOFING FORMULAS ---

  /** Slope Factor = √[1 + (Rise ÷ Run)²] */
  roofSlopeFactor(rise: number, run = 12.0): number {
    const safeRise = Math.max(0, rise);
    const safeRun = run > 0 ? run : 12.0;
    return Math.sqrt(1.0 + Math.pow(safeRise / safeRun, 2));
  },

  /** Single Roof Section: Horizontal Area × Slope Factor = Actual Roof Area; Squares = Area ÷ 100 */
  calculateRoofSection(
    lengthFt: number,
    widthFt: number,
    rise = 0.0,
    run = 12.0,
    wasteFactor = 0.0
  ) {
    const horizontalAreaSqFt = this.floorArea(lengthFt, widthFt);
    const slopeFactor = this.roofSlopeFactor(rise, run);
    const actualRoofAreaSqFt = horizontalAreaSqFt * slopeFactor;
    const netSquares = this.roofingSquares(actualRoofAreaSqFt);
    const safeWaste = Math.max(0, wasteFactor);
    const squaresWithWaste = netSquares * (1.0 + safeWaste);
    const shingleBundles = squaresWithWaste > 0 ? this.ceilSnap(squaresWithWaste * 3.0) : 0;
    return {
      horizontalAreaSqFt,
      slopeFactor: this.round3(slopeFactor),
      actualRoofAreaSqFt: this.round2(actualRoofAreaSqFt),
      netSquares: this.round3(netSquares),
      wasteFactor: safeWaste,
      squaresWithWaste: this.round3(squaresWithWaste),
      shingleBundles,
    };
  },

  /** Multi-Section Roof: Calculate each section independently and sum */
  calculateMultiSectionRoof(sections: RoofSectionInput[], wasteFactor = 0.0) {
    const computed = sections.map((s) =>
      this.calculateRoofSection(s.lengthFt, s.widthFt, s.rise ?? 0, s.run ?? 12, wasteFactor)
    );
    const totalHorizontalSqFt = computed.reduce((sum, s) => sum + s.horizontalAreaSqFt, 0);
    const totalActualRoofSqFt = computed.reduce((sum, s) => sum + s.actualRoofAreaSqFt, 0);
    const netSquares = this.roofingSquares(totalActualRoofSqFt);
    const safeWaste = Math.max(0, wasteFactor);
    const squaresWithWaste = netSquares * (1.0 + safeWaste);
    return {
      sections: computed,
      totalHorizontalSqFt: this.round2(totalHorizontalSqFt),
      totalActualRoofSqFt: this.round2(totalActualRoofSqFt),
      netSquares: this.round3(netSquares),
      wasteFactor: safeWaste,
      squaresWithWaste: this.round3(squaresWithWaste),
      shingleBundles: squaresWithWaste > 0 ? this.ceilSnap(squaresWithWaste * 3.0) : 0,
    };
  },

  /** Roofing Takeoff from pre-calculated actual roof SF (zero automatic waste by default) */
  calculateRoofing(roofAreaSqFt: number, wasteFactor = 0.0) {
    const area = Math.max(0, roofAreaSqFt);
    const safeWaste = Math.max(0, wasteFactor);
    const netSquares = this.roofingSquares(area);
    const squaresWithWaste = netSquares * (1.0 + safeWaste);
    const shingleBundles = squaresWithWaste > 0 ? this.ceilSnap(squaresWithWaste * 3.0) : 0;
    return {
      roofAreaSqFt: area,
      netSquares,
      wasteFactor: safeWaste,
      squaresWithWaste,
      shingleBundles,
    };
  },

  // --- SECTION 9: SIDING FORMULAS ---

  /** Gable Area = (Base × Height) ÷ 2 (SF) */
  gableArea(baseFt: number, heightFt: number): number {
    return (Math.max(0, baseFt) * Math.max(0, heightFt)) / 2.0;
  },

  /**
   * Siding Takeoff:
   * - Wall areas (L × H) + Gable areas ((B × H) ÷ 2) - Optional opening deductions = Net SF.
   * - Siding Squares = Net SF ÷ 100.
   * - Zero automatic waste by default.
   */
  calculateSiding(
    walls: WallDimensionInput[],
    gables: GableDimensionInput[] = [],
    openingDeductionsSqFt = 0.0,
    wasteFactor = 0.0
  ) {
    const wallSqFt = walls.reduce(
      (sum, w) => sum + Math.max(0, w.lengthFt) * Math.max(0, w.heightFt),
      0
    );
    const gableSqFt = gables.reduce((sum, g) => sum + this.gableArea(g.baseFt, g.heightFt), 0);
    const grossSqFt = wallSqFt + gableSqFt;
    const deductions = Math.max(0, openingDeductionsSqFt);
    const netSqFt = Math.max(0, grossSqFt - deductions);
    const netSidingSquares = this.sidingSquares(netSqFt);
    const safeWaste = Math.max(0, wasteFactor);
    const sidingSquaresWithAllowance = netSidingSquares * (1.0 + safeWaste);
    return {
      wallSqFt: this.round2(wallSqFt),
      gableSqFt: this.round2(gableSqFt),
      grossSqFt: this.round2(grossSqFt),
      openingDeductionsSqFt: this.round2(deductions),
      netSqFt: this.round2(netSqFt),
      sidingSquares: this.round3(netSidingSquares),
      wasteFactor: safeWaste,
      sidingSquaresWithAllowance: this.round3(sidingSquaresWithAllowance),
    };
  },

  // --- SECTION 10: FENCING FORMULAS ---

  /**
   * Fencing Takeoff:
   * - Total LF = Sum of all individual fence runs.
   * - Posts per straight run = ceil(Run ÷ Post Spacing) + 1 (adjusted for shared corner posts).
   * - Panels per run = ceil(Run ÷ Panel Width).
   * - LF, posts, and panels remain strictly separated.
   */
  calculateFencing(
    runsFt: number[],
    postSpacingFt = 8.0,
    panelWidthFt = 8.0,
    sharedCornerPosts = 0
  ) {
    const validRuns = runsFt.map((r) => Math.max(0, r)).filter((r) => r > 0);
    const safeSpacing = postSpacingFt > 0 ? postSpacingFt : 8.0;
    const safePanelWidth = panelWidthFt > 0 ? panelWidthFt : 8.0;
    const totalLinearFt = validRuns.reduce((sum, r) => sum + r, 0);
    const rawPosts = validRuns.reduce((sum, r) => sum + this.ceilSnap(r / safeSpacing) + 1, 0);
    const postsNeeded = Math.max(0, rawPosts - Math.max(0, Math.floor(sharedCornerPosts)));
    const panelsNeeded = validRuns.reduce((sum, r) => sum + this.ceilSnap(r / safePanelWidth), 0);
    return {
      totalLinearFt: this.round2(totalLinearFt),
      postsNeeded,
      panelsNeeded,
    };
  },

  // --- SECTION 11: DECKING FORMULAS ---

  /**
   * Decking Takeoff:
   * - Deck Surface Area = Length × Width (SF)
   * - Deck Perimeter = 2 × (Length + Width) (LF)
   * - Decking Board Quantity = ceil(Surface Area ÷ Effective Board Coverage) — kept separate from SF.
   */
  calculateDecking(
    lengthFt: number,
    widthFt: number,
    effectiveBoardCoverageSqFt = 1.0,
    wasteFactor = 0.0
  ) {
    const surfaceSqFt = this.floorArea(lengthFt, widthFt);
    const perimeterLinearFt = this.wallPerimeter(lengthFt, widthFt);
    const safeBoardCov = effectiveBoardCoverageSqFt > 0 ? effectiveBoardCoverageSqFt : 1.0;
    const safeWaste = Math.max(0, wasteFactor);
    const boardsNeeded =
      surfaceSqFt > 0 ? this.ceilSnap((surfaceSqFt * (1.0 + safeWaste)) / safeBoardCov) : 0;
    return {
      surfaceSqFt: this.round2(surfaceSqFt),
      perimeterLinearFt: this.round2(perimeterLinearFt),
      boardsNeeded,
      wasteFactor: safeWaste,
    };
  },

  // --- SECTION 12: INSULATION FORMULAS ---

  /**
   * Insulation Takeoff:
   * - Keeps Wall/Ceiling Surface Area (SF) strictly separate from Volume (CF).
   */
  calculateInsulation(
    wallSqFt: number,
    ceilingSqFt: number,
    volumeLengthFt = 0.0,
    volumeWidthFt = 0.0,
    volumeDepthFt = 0.0
  ) {
    const wall = Math.max(0, wallSqFt);
    const ceiling = Math.max(0, ceilingSqFt);
    const totalSurfaceSqFt = wall + ceiling;
    const volumeCubicFt = this.volumeCubicFeet(volumeLengthFt, volumeWidthFt, volumeDepthFt);
    return {
      wallSqFt: this.round2(wall),
      ceilingSqFt: this.round2(ceiling),
      totalSurfaceSqFt: this.round2(totalSurfaceSqFt),
      volumeCubicFt: this.round2(volumeCubicFt),
    };
  },

  // --- SECTION 13: CONCRETE FORMULAS ---

  /**
   * Concrete Slab (thickness in feet, e.g., 10 × 10 × 0.5 = 50 CF = 1.852 CY).
   * Zero automatic waste by default.
   */
  calculateConcreteSlab(
    lengthFt: number,
    widthFt: number,
    thicknessFt: number,
    wasteFactor = 0.0
  ) {
    const areaSqFt = this.floorArea(lengthFt, widthFt);
    const tFt = Math.max(0, thicknessFt);
    const safeWaste = Math.max(0, wasteFactor);
    const volumeCubicFt = this.volumeCubicFeet(lengthFt, widthFt, tFt);
    const cubicYards = this.cubicFeetToCubicYards(volumeCubicFt);
    const cubicYardsWithWaste = this.round3((volumeCubicFt / this.CUBIC_FEET_PER_CUBIC_YARD) * (1.0 + safeWaste));
    return {
      areaSqFt: this.round2(areaSqFt),
      volumeCubicFt: this.round3(volumeCubicFt),
      cubicYards,
      cubicYardsWithWaste,
      bags60Lb: cubicYardsWithWaste > 0 ? this.ceilSnap(cubicYardsWithWaste * 45.0) : 0,
      bags80Lb: cubicYardsWithWaste > 0 ? this.ceilSnap(cubicYardsWithWaste * 34.0) : 0,
      wasteFactor: safeWaste,
    };
  },

  /** Backward-compatible Concrete Slab accepting thickness in inches (zero automatic waste by default) */
  calculateConcrete(
    lengthFt: number,
    widthFt: number,
    thicknessInches: number,
    wasteFactor = 0.0
  ) {
    return this.calculateConcreteSlab(
      lengthFt,
      widthFt,
      Math.max(0, thicknessInches) / 12.0,
      wasteFactor
    );
  },

  /** Rectangular Footing: Volume = Length × Width × Depth (CF), Cubic Yards = CF ÷ 27 */
  calculateRectangularFooting(
    lengthFt: number,
    widthFt: number,
    depthFt: number,
    wasteFactor = 0.0
  ) {
    return this.calculateConcreteSlab(lengthFt, widthFt, depthFt, wasteFactor);
  },

  /** Cylindrical Footing / Sonotube: Volume = π × r² × Depth (CF), Cubic Yards = CF ÷ 27 */
  calculateCylindricalFooting(radiusFt: number, depthFt: number, wasteFactor = 0.0) {
    const r = Math.max(0, radiusFt);
    const d = Math.max(0, depthFt);
    const safeWaste = Math.max(0, wasteFactor);
    const volumeCubicFt = Math.PI * r * r * d;
    const cubicYards = this.cubicFeetToCubicYards(volumeCubicFt);
    const cubicYardsWithWaste = this.round3(
      (volumeCubicFt / this.CUBIC_FEET_PER_CUBIC_YARD) * (1.0 + safeWaste)
    );
    return {
      volumeCubicFt: this.round3(volumeCubicFt),
      cubicYards,
      cubicYardsWithWaste,
      bags60Lb: cubicYardsWithWaste > 0 ? this.ceilSnap(cubicYardsWithWaste * 45.0) : 0,
      bags80Lb: cubicYardsWithWaste > 0 ? this.ceilSnap(cubicYardsWithWaste * 34.0) : 0,
      wasteFactor: safeWaste,
    };
  },

  // --- SECTION 14: EXCAVATION AND FILL FORMULAS ---

  /** Excavation / Fill Volume: Length × Width × Depth (CF) and CF ÷ 27 (CY) */
  calculateExcavation(lengthFt: number, widthFt: number, depthFt: number) {
    const volumeCubicFt = this.volumeCubicFeet(lengthFt, widthFt, depthFt);
    const cubicYards = this.cubicFeetToCubicYards(volumeCubicFt);
    return {
      volumeCubicFt: this.round3(volumeCubicFt),
      cubicYards,
    };
  },

  // --- SECTION 15: FULL RENOVATION / REMODEL FORMULAS ---

  /**
   * Full Renovation / Remodel:
   * - Total Project SF = Sum of all entered renovation areas (L × W).
   * - Low Estimate = Total Project SF × Low Rate per SF.
   * - High Estimate = Total Project SF × High Rate per SF.
   */
  calculateRenovation(
    areas: RectangularAreaInput[],
    lowRatePerSqFt: number,
    highRatePerSqFt: number
  ) {
    const totalSqFt = this.round2(
      areas.reduce((sum, a) => sum + this.floorArea(a.lengthFt, a.widthFt), 0)
    );
    const lowRate = Math.max(0, lowRatePerSqFt);
    const highRate = Math.max(lowRate, highRatePerSqFt);
    return {
      totalSqFt,
      lowRatePerSqFt: lowRate,
      highRatePerSqFt: highRate,
      lowEstimate: this.round2(totalSqFt * lowRate),
      highEstimate: this.round2(totalSqFt * highRate),
    };
  },

  // --- MASONRY & FRAMING CONTRACTOR TOOLS (Zero Automatic Waste by Default) ---

  calculateCmu(wallLengthFt: number, wallHeightFt: number, wasteFactor = 0.0) {
    const area = Math.max(0, wallLengthFt) * Math.max(0, wallHeightFt);
    const safeWaste = Math.max(0, wasteFactor);
    return {
      wallAreaSqFt: area,
      wasteFactor: safeWaste,
      blocksNeeded: area > 0 ? this.ceilSnap((area / 0.89) * (1.0 + safeWaste)) : 0,
    };
  },

  calculateFraming(wallLengthLf: number, wallHeightFt: number, studWasteFactor = 0.0) {
    const l = Math.max(0, wallLengthLf);
    const h = Math.max(0, wallHeightFt);
    const safeWaste = Math.max(0, studWasteFactor);
    const studsNeeded =
      l > 0 && h > 0 ? this.ceilSnap((l / 1.33 + 1.0) * (1.0 + safeWaste)) : 0;
    return {
      wallLengthLf: l,
      wallSurfaceSqFt: l * h,
      studWasteFactor: safeWaste,
      studsNeeded,
      platesLf: l > 0 ? this.ceilSnap(l * 3.0) : 0,
    };
  },
};
