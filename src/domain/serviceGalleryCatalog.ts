import kitchenShowcaseImg from '../assets/images/gallery_kitchen_remodel_1796615320578.jpg';
import bathroomShowcaseImg from '../assets/images/gallery_bathroom_tile_1796615321406.jpg';
import interiorLivingShowcaseImg from '../assets/images/gallery_interior_living_1796615322814.jpg';
import deckShowcaseImg from '../assets/images/gallery_custom_deck_1796615324336.jpg';
import sidingShowcaseImg from '../assets/images/gallery_exterior_siding_1796615324341.jpg';
import roofingShowcaseImg from '../assets/images/gallery_roofing_craft_1796615325522.jpg';
import { EstimateCatalog, PriceBookItem } from '../types/models';
import { GalleryPhotoSide } from '../types/cloudModels';

export interface StarterGalleryPhoto {
  id: string;
  title: string;
  caption: string;
  imageUrl: string;
}

export interface ServiceFolderDefinition {
  folderId: string;
  side: GalleryPhotoSide;
  title: string;
  shortTagline: string;
  overview: string;
  includedHighlights: string[];
  typicalTimeline: string;
  priceBookCategories: string[];
  estimatorCategoryId: string;
  quickCalcUnitLabel: string;
  quickCalcDefaultQty: number;
  quickCalcMinQty: number;
  quickCalcMaxQty: number;
  quickCalcStep: number;
  quickCalcFallbackLowRate: number;
  quickCalcFallbackHighRate: number;
  coverImageUrl: string;
  starterPhotos: StarterGalleryPhoto[];
}

export const DIVISION_COVERS: Record<GalleryPhotoSide, string> = {
  interior: kitchenShowcaseImg,
  exterior: sidingShowcaseImg,
};

export const CORE_SERVICE_FOLDERS: ServiceFolderDefinition[] = [
  // ======================== INTERIOR FOLDERS ========================
  {
    folderId: 'kitchens',
    side: 'interior',
    title: 'Kitchens',
    shortTagline: 'Cabinetry, islands, countertops, tile & lighting',
    overview:
      'Complete kitchen remodels engineered around workflow, storage, and lasting finishes. From selective wall removal and layout upgrades to custom cabinetry, quartz islands, backsplash tile, and under-cabinet lighting, every detail is measured and scheduled clearly.',
    includedHighlights: [
      'Layout planning, demolition, and dust-contained site prep',
      'Base, wall, and island cabinetry installation with precision leveling',
      'Countertop templating coordination, tile backsplashes, and plumbing/electrical trim-out',
      'Hardwood, LVP, or porcelain tile flooring and craftsman casing & crown trim',
    ],
    typicalTimeline: '3–6 weeks depending on layout changes and cabinetry lead times',
    priceBookCategories: ['Cabinetry', 'Tile', 'Flooring', 'Plumbing', 'Electrical'],
    estimatorCategoryId: 'full_renovation',
    quickCalcUnitLabel: 'Kitchen Floor Area (sq ft)',
    quickCalcDefaultQty: 180,
    quickCalcMinQty: 60,
    quickCalcMaxQty: 600,
    quickCalcStep: 10,
    quickCalcFallbackLowRate: 115,
    quickCalcFallbackHighRate: 210,
    coverImageUrl: kitchenShowcaseImg,
    starterPhotos: [
      {
        id: 'starter_kitchen_1',
        title: 'Craftsman Navy & Quartz Island Remodel',
        caption:
          'Custom navy shaker lowers, white upper cabinetry, waterfall quartz island, subway backsplash, and wide-plank white oak flooring.',
        imageUrl: kitchenShowcaseImg,
      },
    ],
  },
  {
    folderId: 'bathrooms',
    side: 'interior',
    title: 'Bathrooms',
    shortTagline: 'Walk-in tile showers, vanities & waterproofing',
    overview:
      'Moisture-proof bathroom renovations built from the studs out. We combine certified waterproofing membranes, heated or porcelain tile floors, custom double vanities, frameless glass enclosures, and crisp ventilation upgrades.',
    includedHighlights: [
      'Full tub-to-shower conversions and waterproofed custom tile niches',
      'Vanity, quartz countertop, backlit mirror, and fixture installations',
      'Subfloor inspection, cement board prep, and large-format porcelain or stone tile',
      'GFCI electrical, recessed wet-rated lighting, and quiet exhaust ventilation',
    ],
    typicalTimeline: '2–4 weeks from demolition through final glass & fixture trim-out',
    priceBookCategories: ['Tile', 'Plumbing', 'Drywall', 'Painting', 'Electrical'],
    estimatorCategoryId: 'tile',
    quickCalcUnitLabel: 'Bathroom Floor Area (sq ft)',
    quickCalcDefaultQty: 80,
    quickCalcMinQty: 30,
    quickCalcMaxQty: 260,
    quickCalcStep: 5,
    quickCalcFallbackLowRate: 130,
    quickCalcFallbackHighRate: 245,
    coverImageUrl: bathroomShowcaseImg,
    starterPhotos: [
      {
        id: 'starter_bath_1',
        title: 'Primary Suite Walk-In Shower & Oak Double Vanity',
        caption:
          'Frameless glass enclosure, honed marble-look porcelain tile with recessed niche, custom white oak floating vanity, and matte black fixtures.',
        imageUrl: bathroomShowcaseImg,
      },
    ],
  },
  {
    folderId: 'drywall',
    side: 'interior',
    title: 'Drywall',
    shortTagline: 'Hanging, taping, Level 4/5 skim & repairs',
    overview:
      'Smooth, seamless walls and ceilings ready for raking daylight. Whether hanging new framing, skimming plaster cracks, repairing water damage, or delivering glass-smooth Level 5 finishes, we protect adjacent rooms and control dust thoroughly.',
    includedHighlights: [
      '1/2" standard, 5/8" fire-rated, and moisture-resistant green/purple board installation',
      'Precision corner bead, multi-coat mudding, and dust-extracted sanding',
      'Ceiling texture removal, popcorn scraping, and seamless patch blending',
      'Prime-ready inspection under directional work lights before paint',
    ],
    typicalTimeline: '2–5 days per room or floor',
    priceBookCategories: ['Drywall'],
    estimatorCategoryId: 'drywall',
    quickCalcUnitLabel: 'Wall & Ceiling Area (sq ft)',
    quickCalcDefaultQty: 600,
    quickCalcMinQty: 100,
    quickCalcMaxQty: 4000,
    quickCalcStep: 50,
    quickCalcFallbackLowRate: 4.5,
    quickCalcFallbackHighRate: 8.5,
    coverImageUrl: interiorLivingShowcaseImg,
    starterPhotos: [
      {
        id: 'starter_drywall_1',
        title: 'Smooth Level 5 Living Room Walls & Ceiling',
        caption:
          'Freshly hung, taped, and skim-finished walls and recessed-lit ceiling with razor-sharp corner lines.',
        imageUrl: interiorLivingShowcaseImg,
      },
    ],
  },
  {
    folderId: 'painting',
    side: 'interior',
    title: 'Painting',
    shortTagline: 'Walls, ceilings, trim, doors & cabinetry',
    overview:
      'Crisp cut lines, thorough surface prep, and durable multi-coat interior finishes. We caulk trim joints, patch nail pops, prime stained areas, and apply wash-friendly paints tailored to high-traffic family spaces.',
    includedHighlights: [
      'Complete floor masking, furniture protection, and hardware removal',
      'Wall, ceiling, accent wall, baseboard, crown, and door enamel coatings',
      'Stain-blocking primers and low-VOC satin, eggshell, or matte finishes',
      'Clean daily wrap-up and detailed touch-up walkthrough',
    ],
    typicalTimeline: '2–4 days for typical multi-room packages',
    priceBookCategories: ['Painting'],
    estimatorCategoryId: 'painting',
    quickCalcUnitLabel: 'Paintable Wall/Room Area (sq ft)',
    quickCalcDefaultQty: 800,
    quickCalcMinQty: 150,
    quickCalcMaxQty: 5000,
    quickCalcStep: 50,
    quickCalcFallbackLowRate: 3.0,
    quickCalcFallbackHighRate: 6.25,
    coverImageUrl: interiorLivingShowcaseImg,
    starterPhotos: [
      {
        id: 'starter_painting_1',
        title: 'Warm Alabaster Walls & Satin White Trim Package',
        caption:
          'Multi-coat architectural interior finish with bright semi-gloss window casings, built-ins, and stair railings.',
        imageUrl: interiorLivingShowcaseImg,
      },
    ],
  },
  {
    folderId: 'flooring',
    side: 'interior',
    title: 'Flooring',
    shortTagline: 'Hardwood, LVP, laminate & subfloor leveling',
    overview:
      'Quiet, level, continuous flooring installed with tight transitions and proper expansion tolerances. We evaluate subfloor flatness first so every plank locks tight without squeaks or bounce.',
    includedHighlights: [
      'Old carpet, tile, or damaged flooring removal and haul-away',
      'Subfloor fastening, self-leveling underlayment, and moisture barriers',
      'Engineered hardwood, solid oak, luxury vinyl plank (LVP), and stair treads',
      'Matched shoe molding, flush reducers, and door undercut precision',
    ],
    typicalTimeline: '2–5 days for main-level living areas',
    priceBookCategories: ['Flooring'],
    estimatorCategoryId: 'flooring',
    quickCalcUnitLabel: 'Floor Area (sq ft)',
    quickCalcDefaultQty: 500,
    quickCalcMinQty: 100,
    quickCalcMaxQty: 3500,
    quickCalcStep: 25,
    quickCalcFallbackLowRate: 7.5,
    quickCalcFallbackHighRate: 15.5,
    coverImageUrl: interiorLivingShowcaseImg,
    starterPhotos: [
      {
        id: 'starter_flooring_1',
        title: 'Wide-Plank White Oak Continuous Living Floor',
        caption:
          'Seamless main-level oak planks paired with matched stair treads and crisp white craftsman baseboards.',
        imageUrl: interiorLivingShowcaseImg,
      },
    ],
  },
  {
    folderId: 'tile',
    side: 'interior',
    title: 'Tile',
    shortTagline: 'Showers, floors, backsplashes & mudrooms',
    overview:
      'Precision tile setting with flat lippage-free joints, symmetrical layouts, and waterproof assemblies. Ideal for walk-in showers, kitchen backsplashes, fireplace surrounds, and mudroom entry floors.',
    includedHighlights: [
      'Uncoupling membranes (Ditra/kerdi-grade) and sloped waterproof shower pans',
      'Large-format porcelain, ceramic subway, herringbone, and natural stone layouts',
      'Epoxy or stain-resistant grout sealing and color-matched silicone movement joints',
      'Schluter metal edge profiles and mitered stone trim details',
    ],
    typicalTimeline: '3–6 days depending on waterproofing cure and grout sealing',
    priceBookCategories: ['Tile'],
    estimatorCategoryId: 'tile',
    quickCalcUnitLabel: 'Tile Surface Area (sq ft)',
    quickCalcDefaultQty: 120,
    quickCalcMinQty: 25,
    quickCalcMaxQty: 1200,
    quickCalcStep: 10,
    quickCalcFallbackLowRate: 18,
    quickCalcFallbackHighRate: 36,
    coverImageUrl: bathroomShowcaseImg,
    starterPhotos: [
      {
        id: 'starter_tile_1',
        title: 'Honed Porcelain Shower & Marble-Look Floor Tile',
        caption:
          'Laser-aligned wall tiles with custom recessed shower niche and clean frameless glass curb detailing.',
        imageUrl: bathroomShowcaseImg,
      },
    ],
  },
  {
    folderId: 'bedrooms',
    side: 'interior',
    title: 'Bedrooms',
    shortTagline: 'Primary suites, closets, lighting & trim',
    overview:
      'Turn tired bedrooms into calm, functional retreats with custom closet framing, recessed lighting, new flooring, sound-damped interior doors, and crisp trim carpentry.',
    includedHighlights: [
      'Walk-in closet framing, built-in shelving, and solid-core interior doors',
      'Ceiling fan/recessed lighting boxes, dimmer switches, and updated outlets',
      'Fresh drywall repair, accent walls, flooring upgrades, and window casing',
    ],
    typicalTimeline: '1–2 weeks per bedroom suite',
    priceBookCategories: ['Drywall', 'Painting', 'Flooring', 'Trim & Millwork'],
    estimatorCategoryId: 'full_renovation',
    quickCalcUnitLabel: 'Bedroom Area (sq ft)',
    quickCalcDefaultQty: 220,
    quickCalcMinQty: 80,
    quickCalcMaxQty: 700,
    quickCalcStep: 10,
    quickCalcFallbackLowRate: 35,
    quickCalcFallbackHighRate: 78,
    coverImageUrl: interiorLivingShowcaseImg,
    starterPhotos: [
      {
        id: 'starter_bedroom_1',
        title: 'Finished Craftsman Interior Suite Craftsmanship',
        caption:
          'Bright alabaster walls, natural oak flooring, upgraded double-hung windows, and custom trim millwork.',
        imageUrl: interiorLivingShowcaseImg,
      },
    ],
  },
  {
    folderId: 'basements',
    side: 'interior',
    title: 'Basements',
    shortTagline: 'Full finishing, family rooms, wet bars & egress',
    overview:
      'Unlock valuable lower-level living space designed for durability and comfort. We frame moisture-smart perimeter walls, insulate to code, conceal mechanical soffits neatly, and finish family lounges, home offices, and guest suites.',
    includedHighlights: [
      'Moisture-resistant framing, rigid foam/batt insulation, and vapor control',
      'Clean soffit boxing around ductwork and recessed LED ceiling lighting',
      'Waterproof LVP or sealed concrete flooring, built-in wet bars, and basement baths',
    ],
    typicalTimeline: '3–6 weeks depending on square footage and plumbing scope',
    priceBookCategories: ['Framing', 'Insulation', 'Drywall', 'Flooring', 'Electrical'],
    estimatorCategoryId: 'full_renovation',
    quickCalcUnitLabel: 'Basement Area to Finish (sq ft)',
    quickCalcDefaultQty: 650,
    quickCalcMinQty: 150,
    quickCalcMaxQty: 2500,
    quickCalcStep: 50,
    quickCalcFallbackLowRate: 52,
    quickCalcFallbackHighRate: 98,
    coverImageUrl: interiorLivingShowcaseImg,
    starterPhotos: [
      {
        id: 'starter_basement_1',
        title: 'Finished Lower-Level Lounge & Beverage Bar',
        caption:
          'Open staircase transition leading down into a finished lower-level lounge with custom wet bar and bright recessed lighting.',
        imageUrl: interiorLivingShowcaseImg,
      },
    ],
  },
  {
    folderId: 'attics',
    side: 'interior',
    title: 'Attics & Bonus Rooms',
    shortTagline: 'Insulation, conversions, knee walls & storage',
    overview:
      'Transform underused attic footprints into insulated bonus rooms, offices, or clean climate-smart storage spaces with proper ventilation baffles, air sealing, and subfloor decking.',
    includedHighlights: [
      'Air sealing, ridge/soffit ventilation baffles, and high-R blown or batt insulation',
      'Bonus room framing, knee-wall storage doors, drywall, and flooring',
      'Pull-down stair replacements and safe structural framing upgrades',
    ],
    typicalTimeline: '1–3 weeks depending on insulation vs. full finish conversion',
    priceBookCategories: ['Insulation', 'Framing', 'Drywall'],
    estimatorCategoryId: 'full_renovation',
    quickCalcUnitLabel: 'Attic / Bonus Area (sq ft)',
    quickCalcDefaultQty: 400,
    quickCalcMinQty: 100,
    quickCalcMaxQty: 2000,
    quickCalcStep: 25,
    quickCalcFallbackLowRate: 28,
    quickCalcFallbackHighRate: 72,
    coverImageUrl: interiorLivingShowcaseImg,
    starterPhotos: [],
  },
  {
    folderId: 'trim-millwork',
    side: 'interior',
    title: 'Trim & Millwork',
    shortTagline: 'Baseboards, crown, wainscoting & built-ins',
    overview:
      'Architectural finish carpentry that ties every room together. We craft tight coped corners, custom fireplace mantels, mudroom lockers, window casings, and stair trim.',
    includedHighlights: [
      'Craftsman baseboards, door/window casings, and multi-piece crown molding',
      'Board-and-batten, shiplap, wainscoting, and fireplace built-in bookcases',
      'Staircase balusters, oak newel posts, and custom mudroom benches',
    ],
    typicalTimeline: '2–5 days for standard room packages',
    priceBookCategories: ['Trim & Millwork'],
    estimatorCategoryId: 'full_renovation',
    quickCalcUnitLabel: 'Trim Length (linear ft)',
    quickCalcDefaultQty: 180,
    quickCalcMinQty: 30,
    quickCalcMaxQty: 1200,
    quickCalcStep: 10,
    quickCalcFallbackLowRate: 8,
    quickCalcFallbackHighRate: 18,
    coverImageUrl: interiorLivingShowcaseImg,
    starterPhotos: [
      {
        id: 'starter_trim_1',
        title: 'Custom Fireplace Built-Ins & Craftsman Staircase',
        caption:
          'White oak flanking bookcases, fireplace mantel surround, and paneled craftsman staircase woodwork.',
        imageUrl: interiorLivingShowcaseImg,
      },
    ],
  },
  {
    folderId: 'cabinetry',
    side: 'interior',
    title: 'Cabinetry',
    shortTagline: 'Kitchen, bath, pantry & mudroom cabinets',
    overview:
      'Laser-leveled cabinet installation for kitchens, pantries, laundry rooms, and bathrooms—complete with soft-close hardware, filler scribes, crown risers, and exact appliance clearances.',
    includedHighlights: [
      'Wall, base, tall pantry, and island cabinet installation',
      'Custom scribe fitting against uneven older walls and floors',
      'Pulls, knobs, soft-close hinges, and pull-out organizer accessories',
    ],
    typicalTimeline: '2–5 days installation once cabinetry arrives',
    priceBookCategories: ['Cabinetry'],
    estimatorCategoryId: 'full_renovation',
    quickCalcUnitLabel: 'Cabinet Run (linear ft)',
    quickCalcDefaultQty: 24,
    quickCalcMinQty: 6,
    quickCalcMaxQty: 80,
    quickCalcStep: 2,
    quickCalcFallbackLowRate: 220,
    quickCalcFallbackHighRate: 520,
    coverImageUrl: kitchenShowcaseImg,
    starterPhotos: [
      {
        id: 'starter_cab_1',
        title: 'Two-Tone Shaker Kitchen Cabinetry & Crown',
        caption:
          'Ceiling-height upper cabinets with crown molding paired with navy base drawers and brushed hardware.',
        imageUrl: kitchenShowcaseImg,
      },
    ],
  },
  {
    folderId: 'windows-doors-interior',
    side: 'interior',
    title: 'Windows & Doors',
    shortTagline: 'Interior doors, pocket doors & replacement windows',
    overview:
      'Draft-free windows and smooth-swinging interior doors installed square and plumb. We upgrade hollow doors to solid-core panels, install barn/pocket doors, and trim every opening cleanly.',
    includedHighlights: [
      'Pre-hung solid-core interior doors, pocket doors, and French doors',
      'Energy-efficient double-hung, casement, and picture window replacements',
      'Low-expansion foam air sealing, insulated shims, and matched interior casing',
    ],
    typicalTimeline: '1–3 days for typical door or window packages',
    priceBookCategories: ['Windows & Doors'],
    estimatorCategoryId: 'windows_doors',
    quickCalcUnitLabel: 'Window / Door Openings (count)',
    quickCalcDefaultQty: 6,
    quickCalcMinQty: 1,
    quickCalcMaxQty: 30,
    quickCalcStep: 1,
    quickCalcFallbackLowRate: 420,
    quickCalcFallbackHighRate: 980,
    coverImageUrl: kitchenShowcaseImg,
    starterPhotos: [],
  },
  {
    folderId: 'framing-demolition',
    side: 'interior',
    title: 'Framing & Demolition',
    shortTagline: 'Structural walls, beams, openings & clean demo',
    overview:
      'Safe selective demolition and structural carpentry to open up cramped floor plans, reframe closets, install engineered headers/beams, and prep clean plumb walls for finish trades.',
    includedHighlights: [
      'Protected selective demolition, debris containment, and dumpster haul-away',
      'New partition walls, widened room openings, and load-bearing beam framing',
      'Subfloor repairs, joist sistering, and code-compliant structural hardware',
    ],
    typicalTimeline: '2–6 days depending on structural complexity',
    priceBookCategories: ['Framing', 'Demolition'],
    estimatorCategoryId: 'full_renovation',
    quickCalcUnitLabel: 'Affected Project Area (sq ft)',
    quickCalcDefaultQty: 300,
    quickCalcMinQty: 50,
    quickCalcMaxQty: 2000,
    quickCalcStep: 25,
    quickCalcFallbackLowRate: 14,
    quickCalcFallbackHighRate: 32,
    coverImageUrl: interiorLivingShowcaseImg,
    starterPhotos: [],
  },
  {
    folderId: 'insulation',
    side: 'interior',
    title: 'Insulation',
    shortTagline: 'Batt, blown-in, rigid foam & air sealing',
    overview:
      'Keep Central New York winters out and lower utility bills year-round with properly fitted cavity insulation, basement rim-joist sealing, and attic thermal upgrades.',
    includedHighlights: [
      'Fiberglass & mineral wool sound/thermal batt installation',
      'Rim-joist air sealing, rigid foam board, and vapor retarder assemblies',
      'Attic blown-in cellulose/fiberglass top-offs and old insulation removal',
    ],
    typicalTimeline: '1–2 days per area',
    priceBookCategories: ['Insulation'],
    estimatorCategoryId: 'full_renovation',
    quickCalcUnitLabel: 'Insulated Area (sq ft)',
    quickCalcDefaultQty: 800,
    quickCalcMinQty: 100,
    quickCalcMaxQty: 3500,
    quickCalcStep: 50,
    quickCalcFallbackLowRate: 2.5,
    quickCalcFallbackHighRate: 5.5,
    coverImageUrl: interiorLivingShowcaseImg,
    starterPhotos: [],
  },
  {
    folderId: 'plumbing-electrical-hvac',
    side: 'interior',
    title: 'Plumbing, Electrical & HVAC',
    shortTagline: 'Fixtures, lighting, circuits & comfort rough-ins',
    overview:
      'Coordinated mechanical upgrades seamlessly integrated into your remodel—so lighting layouts, plumbing rough-ins, fixtures, and duct transitions align perfectly with your finished walls and cabinetry.',
    includedHighlights: [
      'Recessed LED lighting, vanity sconces, under-cabinet strips, and GFCI circuits',
      'Kitchen & bath fixture swaps, supply/drain rough-ins, and shower valves',
      'Bath exhaust venting, duct rerouting, and register upgrades',
    ],
    typicalTimeline: 'Coordinated alongside framing and finish trim-out phases',
    priceBookCategories: ['Plumbing', 'Electrical', 'HVAC'],
    estimatorCategoryId: 'full_renovation',
    quickCalcUnitLabel: 'Fixtures / Drops / Zones (count)',
    quickCalcDefaultQty: 8,
    quickCalcMinQty: 1,
    quickCalcMaxQty: 40,
    quickCalcStep: 1,
    quickCalcFallbackLowRate: 260,
    quickCalcFallbackHighRate: 620,
    coverImageUrl: bathroomShowcaseImg,
    starterPhotos: [],
  },

  // ======================== EXTERIOR FOLDERS ========================
  {
    folderId: 'decks-porches',
    side: 'exterior',
    title: 'Decks & Porches',
    shortTagline: 'Composite & cedar decks, railings, stairs & porches',
    overview:
      'Code-built outdoor living spaces engineered for harsh freeze-thaw seasons. We pour frost-depth footings, flash ledger boards watertight, and finish with low-maintenance composite or cedar decking and architectural railings.',
    includedHighlights: [
      'Frost-depth footings, structural framing, and flashed ledger connections',
      'Trex/composite or natural cedar decking with hidden fastener systems',
      'Aluminum, wood, or cable railings, wide stairs, and warm post-cap lighting',
      'Front porch rebuilds, tongue-and-groove ceilings, and stone column wraps',
    ],
    typicalTimeline: '1–3 weeks depending on footprint and multi-level framing',
    priceBookCategories: ['Decks'],
    estimatorCategoryId: 'decks',
    quickCalcUnitLabel: 'Deck / Porch Area (sq ft)',
    quickCalcDefaultQty: 280,
    quickCalcMinQty: 60,
    quickCalcMaxQty: 1200,
    quickCalcStep: 20,
    quickCalcFallbackLowRate: 42,
    quickCalcFallbackHighRate: 85,
    coverImageUrl: deckShowcaseImg,
    starterPhotos: [
      {
        id: 'starter_deck_1',
        title: 'Custom Cedar-Tone Deck & Architectural Railing',
        caption:
          'Multi-zone backyard deck with black aluminum balusters, wide solid steps, pergola accent, and dusk post-cap lighting.',
        imageUrl: deckShowcaseImg,
      },
    ],
  },
  {
    folderId: 'siding',
    side: 'exterior',
    title: 'Siding',
    shortTagline: 'Fiber-cement, vinyl, cedar shakes & exterior trim',
    overview:
      'Boost curb appeal and seal your home against wind-driven rain and snow. We inspect sheathing, install breathable house wrap and window flashing, and hang straight, tightly mitered siding and fascia trim.',
    includedHighlights: [
      'Old siding tear-off, sheathing repair, and taped weather-resistive barrier',
      'Fiber-cement lap, insulated vinyl, board-and-batten, and gable shake accents',
      'PVC/aluminum-wrapped window trim, soffits, fascia, and decorative brackets',
    ],
    typicalTimeline: '1–2 weeks for full-house elevations',
    priceBookCategories: ['Siding'],
    estimatorCategoryId: 'siding',
    quickCalcUnitLabel: 'Exterior Wall Area (sq ft)',
    quickCalcDefaultQty: 1600,
    quickCalcMinQty: 200,
    quickCalcMaxQty: 5000,
    quickCalcStep: 100,
    quickCalcFallbackLowRate: 10,
    quickCalcFallbackHighRate: 21,
    coverImageUrl: sidingShowcaseImg,
    starterPhotos: [
      {
        id: 'starter_siding_1',
        title: 'Slate-Navy Fiber-Cement Siding & Stone Porch Trim',
        caption:
          'Full exterior refresh featuring deep navy lap siding, cedar gable accents, crisp white fascia trim, and craftsman front entry.',
        imageUrl: sidingShowcaseImg,
      },
    ],
  },
  {
    folderId: 'roofing',
    side: 'exterior',
    title: 'Roofing',
    shortTagline: 'Architectural shingles, flashing, ridge vents & gutters',
    overview:
      'Dependable roofing systems installed with full ice-and-water shield protection along eaves and valleys, balanced intake/ridge ventilation, and clean magnetic nail sweeps around your property.',
    includedHighlights: [
      'Complete tear-off, rotted decking replacement, and synthetic underlayment',
      'Ice-and-water membrane protection at eaves, valleys, and chimney flashings',
      'Architectural dimensional shingles, ridge vents, drip edge, and gutter upgrades',
    ],
    typicalTimeline: '2–4 days for most residential roofs',
    priceBookCategories: ['Roofing'],
    estimatorCategoryId: 'roofing',
    quickCalcUnitLabel: 'Roof Footprint (sq ft)',
    quickCalcDefaultQty: 1800,
    quickCalcMinQty: 300,
    quickCalcMaxQty: 6000,
    quickCalcStep: 100,
    quickCalcFallbackLowRate: 6.5,
    quickCalcFallbackHighRate: 12.5,
    coverImageUrl: roofingShowcaseImg,
    starterPhotos: [
      {
        id: 'starter_roof_1',
        title: 'Charcoal Architectural Shingle Roof & Gutters',
        caption:
          'New dimensional shingle roof with clean valley flashing, chimney counter-flashing, and black aluminum gutters.',
        imageUrl: roofingShowcaseImg,
      },
    ],
  },
  {
    folderId: 'fencing',
    side: 'exterior',
    title: 'Fencing',
    shortTagline: 'Privacy wood, vinyl, aluminum & custom gates',
    overview:
      'Straight, plumb perimeter fencing anchored in concrete footings below frost line. Ideal for backyard privacy, pet containment, and clean side-yard gates built not to sag.',
    includedHighlights: [
      'Cedar/pressure-treated privacy panels, vinyl privacy, or ornamental aluminum',
      'Deep concrete-set posts aligned cleanly to grade contours',
      'Heavy-duty steel-framed walk and double drive gates with self-closing latches',
    ],
    typicalTimeline: '2–5 days depending on linear footage and terrain',
    priceBookCategories: ['Fencing'],
    estimatorCategoryId: 'fencing',
    quickCalcUnitLabel: 'Fence Run (linear ft)',
    quickCalcDefaultQty: 140,
    quickCalcMinQty: 25,
    quickCalcMaxQty: 800,
    quickCalcStep: 10,
    quickCalcFallbackLowRate: 34,
    quickCalcFallbackHighRate: 64,
    coverImageUrl: sidingShowcaseImg,
    starterPhotos: [],
  },
  {
    folderId: 'exterior-painting',
    side: 'exterior',
    title: 'Exterior Painting',
    shortTagline: 'Siding, porch ceilings, trim, shutters & doors',
    overview:
      'Long-lasting exterior coatings backed by thorough washing, scraping, sanding, and bonding primers so paint adheres tightly through sun, snow, and humidity.',
    includedHighlights: [
      'Power wash, loose paint scraping, caulking, and bare-wood spot priming',
      'Two full finish coats of weather-shield exterior acrylic across siding and trim',
      'Front door, shutter, porch deck, and railing accent finishes',
    ],
    typicalTimeline: '3–6 weather-clear days',
    priceBookCategories: ['Exterior Painting'],
    estimatorCategoryId: 'siding',
    quickCalcUnitLabel: 'Exterior Surface Area (sq ft)',
    quickCalcDefaultQty: 1500,
    quickCalcMinQty: 200,
    quickCalcMaxQty: 5000,
    quickCalcStep: 100,
    quickCalcFallbackLowRate: 3.5,
    quickCalcFallbackHighRate: 7.0,
    coverImageUrl: sidingShowcaseImg,
    starterPhotos: [],
  },
  {
    folderId: 'exterior-windows-doors',
    side: 'exterior',
    title: 'Exterior Windows & Doors',
    shortTagline: 'Entry doors, patio sliders, storm doors & windows',
    overview:
      'Energy-saving entry doors, patio sliders, and replacement windows flashed properly at the sill pan and header so drafts and water leaks stay permanently outside.',
    includedHighlights: [
      'Fiberglass, steel, or craftsman wood entry doors with multi-point locks',
      'Sliding glass patio doors, French patio units, and replacement windows',
      'Sill pan flashing, exterior aluminum/PVC trim wraps, and weatherstripping',
    ],
    typicalTimeline: '1–3 days depending on opening count',
    priceBookCategories: ['Windows & Doors'],
    estimatorCategoryId: 'windows_doors',
    quickCalcUnitLabel: 'Exterior Openings (count)',
    quickCalcDefaultQty: 4,
    quickCalcMinQty: 1,
    quickCalcMaxQty: 25,
    quickCalcStep: 1,
    quickCalcFallbackLowRate: 650,
    quickCalcFallbackHighRate: 1550,
    coverImageUrl: sidingShowcaseImg,
    starterPhotos: [],
  },
  {
    folderId: 'exterior-framing-demo',
    side: 'exterior',
    title: 'Exterior Framing & Structures',
    shortTagline: 'Porch roofs, pergolas, structural repairs & demo',
    overview:
      'Heavy-duty exterior carpentry including porch roof additions, cedar pergolas, structural sill/rim-joist rot repairs, and clean demolition of aging decks or sheds.',
    includedHighlights: [
      'Old deck, porch, or outbuilding demolition and clean site clearing',
      'Porch roof framing, gable brackets, pergolas, and beam replacements',
      'Rot remediation on sills, corner posts, and structural rim joists',
    ],
    typicalTimeline: '3–10 days depending on structural scope',
    priceBookCategories: ['Framing', 'Demolition'],
    estimatorCategoryId: 'decks',
    quickCalcUnitLabel: 'Structure Footprint (sq ft)',
    quickCalcDefaultQty: 200,
    quickCalcMinQty: 40,
    quickCalcMaxQty: 1000,
    quickCalcStep: 20,
    quickCalcFallbackLowRate: 28,
    quickCalcFallbackHighRate: 62,
    coverImageUrl: deckShowcaseImg,
    starterPhotos: [],
  },
];

function slugifyFolderId(name: string, side: GalleryPhotoSide): string {
  const base = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return `${side}-${base || 'service'}`;
}

/**
 * Merges core curated folders with any custom Interior/Exterior categories
 * present in the contractor's live Price Book so every offered service has its own folder.
 */
export function buildServiceFolders(priceBook: PriceBookItem[]): ServiceFolderDefinition[] {
  const folders = [...CORE_SERVICE_FOLDERS];
  const coveredInterior = new Set<string>(
    folders
      .filter((f) => f.side === 'interior')
      .flatMap((f) => f.priceBookCategories.map((c) => c.toLowerCase()))
  );
  const coveredExterior = new Set<string>(
    folders
      .filter((f) => f.side === 'exterior')
      .flatMap((f) => f.priceBookCategories.map((c) => c.toLowerCase()))
  );

  // Also ensure any EstimateCatalog default services not explicitly covered get included
  const customCategories = new Map<string, { name: string; side: GalleryPhotoSide }>();
  for (const item of priceBook) {
    const cat = item.category.trim();
    if (!cat) continue;
    const isExt =
      item.marketSection.toLowerCase().includes('exterior') ||
      EstimateCatalog.EXTERIOR_SERVICES.some((s) => s.toLowerCase() === cat.toLowerCase());
    const side: GalleryPhotoSide = isExt ? 'exterior' : 'interior';
    const covered = side === 'exterior' ? coveredExterior : coveredInterior;
    if (!covered.has(cat.toLowerCase())) {
      const key = `${side}:${cat.toLowerCase()}`;
      if (!customCategories.has(key)) {
        customCategories.set(key, { name: cat, side });
      }
    }
  }

  for (const { name, side } of customCategories.values()) {
    folders.push({
      folderId: slugifyFolderId(name, side),
      side,
      title: name,
      shortTagline: `${side === 'interior' ? 'Interior' : 'Exterior'} specialty trade & custom finish work`,
      overview: `Dedicated ${name.toLowerCase()} services backed by our itemized Price Book, measured job-site takeoffs, and clear written proposals.`,
      includedHighlights: [
        `Measured takeoff and transparent line-item pricing for ${name}`,
        'Protected job-site setup and clean daily wrap-up',
        'Quality materials and final homeowner walkthrough',
      ],
      typicalTimeline: 'Scheduled upon on-site walkthrough',
      priceBookCategories: [name],
      estimatorCategoryId: side === 'exterior' ? 'decks' : 'full_renovation',
      quickCalcUnitLabel: 'Estimated Project Scope (sq ft / units)',
      quickCalcDefaultQty: 150,
      quickCalcMinQty: 10,
      quickCalcMaxQty: 2000,
      quickCalcStep: 10,
      quickCalcFallbackLowRate: 18,
      quickCalcFallbackHighRate: 42,
      coverImageUrl: DIVISION_COVERS[side],
      starterPhotos: [],
    });
  }

  return folders;
}

export type QuickCalculatorTabId =
  | 'drywall'
  | 'painting'
  | 'flooring_tile'
  | 'fencing'
  | 'siding'
  | 'roofing'
  | 'trim_carpentry';

export interface QuickCalculatorTabDef {
  id: QuickCalculatorTabId;
  label: string;
  shortDesc: string;
  side: GalleryPhotoSide;
  unitLabel: string;
  unitShort: 'SF' | 'LF';
  minQty: number;
  maxQty: number;
  step: number;
  priceBookCategories: string[];
  estimatorCategoryId: string;
  subcategoryHint?: string;
  fallbackLowRate: number;
  fallbackHighRate: number;
}

export const QUICK_CALCULATOR_TABS: QuickCalculatorTabDef[] = [
  {
    id: 'drywall',
    label: 'Drywall',
    shortDesc: 'Hang, tape, mud, skim-coat & repair',
    side: 'interior',
    unitLabel: 'Wall / Ceiling Area (SF)',
    unitShort: 'SF',
    minQty: 0,
    maxQty: 2500,
    step: 25,
    priceBookCategories: ['Drywall'],
    estimatorCategoryId: 'drywall',
    fallbackLowRate: 3.25,
    fallbackHighRate: 5.75,
  },
  {
    id: 'painting',
    label: 'Painting',
    shortDesc: 'Walls, ceilings, prep & prime',
    side: 'interior',
    unitLabel: 'Paintable Area (SF)',
    unitShort: 'SF',
    minQty: 0,
    maxQty: 3500,
    step: 25,
    priceBookCategories: ['Painting', 'Interior Painting'],
    estimatorCategoryId: 'painting',
    fallbackLowRate: 2.0,
    fallbackHighRate: 4.25,
  },
  {
    id: 'flooring_tile',
    label: 'Flooring & Tile',
    shortDesc: 'LVP, hardwood, laminate, floor & wall tile',
    side: 'interior',
    unitLabel: 'Floor / Tile Area (SF)',
    unitShort: 'SF',
    minQty: 0,
    maxQty: 2000,
    step: 25,
    priceBookCategories: ['Flooring', 'Tile'],
    estimatorCategoryId: 'flooring',
    fallbackLowRate: 6.5,
    fallbackHighRate: 14.5,
  },
  {
    id: 'fencing',
    label: 'Fencing',
    shortDesc: 'Wood privacy, vinyl & picket runs',
    side: 'exterior',
    unitLabel: 'Linear Footage (LF)',
    unitShort: 'LF',
    minQty: 0,
    maxQty: 400,
    step: 10,
    priceBookCategories: ['Fencing'],
    estimatorCategoryId: 'fencing',
    fallbackLowRate: 32,
    fallbackHighRate: 68,
  },
  {
    id: 'siding',
    label: 'Siding',
    shortDesc: 'Vinyl, fiber cement, wrap & trim',
    side: 'exterior',
    unitLabel: 'Exterior Wall Area (SF)',
    unitShort: 'SF',
    minQty: 0,
    maxQty: 3000,
    step: 50,
    priceBookCategories: ['Siding'],
    estimatorCategoryId: 'siding',
    fallbackLowRate: 7.5,
    fallbackHighRate: 14.5,
  },
  {
    id: 'roofing',
    label: 'Roofing',
    shortDesc: 'Architectural shingle tear-off & replacement',
    side: 'exterior',
    unitLabel: 'Roof Surface Area (SF)',
    unitShort: 'SF',
    minQty: 0,
    maxQty: 4000,
    step: 50,
    priceBookCategories: ['Roofing'],
    estimatorCategoryId: 'roofing',
    fallbackLowRate: 5.0,
    fallbackHighRate: 9.5,
  },
  {
    id: 'trim_carpentry',
    label: 'Trim Carpentry / Molding',
    shortDesc: 'Baseboard, window/door casing & crown molding',
    side: 'interior',
    unitLabel: 'Trim / Molding Length (LF)',
    unitShort: 'LF',
    minQty: 0,
    maxQty: 600,
    step: 10,
    priceBookCategories: ['Trim & Millwork', 'Trim & Finish Carpentry', 'Trim', 'Millwork'],
    estimatorCategoryId: 'windows_doors',
    subcategoryHint: 'wd_trim_casing',
    fallbackLowRate: 6.0,
    fallbackHighRate: 13.5,
  },
];

export function mapFolderIdToQuickCalcTab(folderId?: string | null): QuickCalculatorTabId {
  switch (folderId) {
    case 'drywall':
      return 'drywall';
    case 'painting':
      return 'painting';
    case 'flooring':
    case 'tile':
      return 'flooring_tile';
    case 'fencing':
      return 'fencing';
    case 'siding':
      return 'siding';
    case 'roofing':
      return 'roofing';
    case 'windows-doors':
    case 'trim':
    case 'trim_carpentry':
      return 'trim_carpentry';
    default:
      return 'drywall';
  }
}

export function calculateQuickCalculatorRange(params: {
  tab: QuickCalculatorTabDef;
  qty: number;
  finishTier: 'standard' | 'midrange' | 'custom';
  priceBook: PriceBookItem[];
}): { low: number; high: number; matchedItemCount: number } {
  const { tab, qty, finishTier, priceBook } = params;
  const terms = tab.priceBookCategories.map((c) => c.toLowerCase());
  const matched = priceBook.filter((item) => {
    if (item.active === false) return false;
    const cleanCat = item.category.replace(/^\d+\s*/, '').trim().toLowerCase();
    const matchesCat = terms.some((t) => cleanCat === t || cleanCat.includes(t));
    return matchesCat && (item.benchmarkUnitPrice > 0 || item.lowUnitPrice > 0 || item.highUnitPrice > 0);
  });

  if (!Number.isFinite(qty) || qty <= 0) {
    return { low: 0, high: 0, matchedItemCount: matched.length };
  }

  const tierMult = finishTier === 'standard' ? 0.88 : finishTier === 'custom' ? 1.28 : 1.0;

  let lowRate = tab.fallbackLowRate;
  let highRate = tab.fallbackHighRate;

  const comparableRates = matched
    .map((item) => {
      const unit = (item.unit || '').trim().toUpperCase();
      // Only pool items compatible with the tab unit (SF/SQ for area tabs, LF for linear tabs)
      const isAreaTab = tab.unitShort === 'SF';
      if (isAreaTab && unit !== 'SF' && unit !== 'SQFT' && unit !== 'SQ FT' && unit !== 'SQ') {
        return null;
      }
      if (!isAreaTab && unit !== 'LF' && unit !== 'LIN FT') {
        return null;
      }
      const divisor = unit === 'SQ' ? 100 : 1;
      const baseBench = item.benchmarkUnitPrice > 0 ? item.benchmarkUnitPrice : 0;
      const itemLow = (item.lowUnitPrice > 0 ? item.lowUnitPrice : baseBench * 0.85) / divisor;
      const itemHigh = (item.highUnitPrice > 0 ? item.highUnitPrice : baseBench * 1.15) / divisor;
      if (itemLow <= 0 && itemHigh <= 0) return null;
      return {
        low: Math.min(itemLow || itemHigh, itemHigh || itemLow),
        high: Math.max(itemLow || itemHigh, itemHigh || itemLow),
      };
    })
    .filter((r): r is { low: number; high: number } => r !== null);

  if (comparableRates.length > 0) {
    const avgLow = comparableRates.reduce((sum, r) => sum + r.low, 0) / comparableRates.length;
    const avgHigh = comparableRates.reduce((sum, r) => sum + r.high, 0) / comparableRates.length;
    lowRate = Math.min(
      Math.max(avgLow, tab.fallbackLowRate * 0.55),
      tab.fallbackHighRate * 1.65
    );
    highRate = Math.max(
      lowRate * 1.15,
      Math.min(Math.max(avgHigh, tab.fallbackHighRate * 0.65), tab.fallbackHighRate * 2.1)
    );
  }

  const rawLow = Math.max(25, qty * lowRate * tierMult);
  const rawHigh = Math.max(rawLow * 1.15, qty * highRate * tierMult);

  return {
    low: Math.round(rawLow / 25) * 25,
    high: Math.round(rawHigh / 25) * 25,
    matchedItemCount: matched.length,
  };
}

/**
 * Computes a live Low-High ballpark estimate range for EZ Estimator Lite
 * using matching Price Book unit rates when present, falling back to curated ranges.
 */
export function calculateQuickLiteRange(params: {
  folder: ServiceFolderDefinition;
  qty: number;
  finishTier: 'standard' | 'midrange' | 'custom';
  priceBook: PriceBookItem[];
  renovationLowPerSqFt?: number;
  renovationHighPerSqFt?: number;
}): { low: number; high: number; matchedItemCount: number } {
  const { folder, qty, finishTier, priceBook, renovationLowPerSqFt, renovationHighPerSqFt } =
    params;
  const catSet = new Set(folder.priceBookCategories.map((c) => c.toLowerCase()));
  const matched = priceBook.filter(
    (item) =>
      catSet.has(item.category.toLowerCase()) &&
      (item.benchmarkUnitPrice > 0 || item.lowUnitPrice > 0)
  );
  if (!Number.isFinite(qty) || qty <= 0) {
    return { low: 0, high: 0, matchedItemCount: matched.length };
  }
  const safeQty = qty;
  const tierMult = finishTier === 'standard' ? 0.88 : finishTier === 'custom' ? 1.28 : 1.0;

  let lowRate = folder.quickCalcFallbackLowRate;
  let highRate = folder.quickCalcFallbackHighRate;

  // For full room renovations (Kitchens, Bathrooms, Basements), respect contractor $/SF settings if higher/tuned
  if (
    (folder.folderId === 'kitchens' || folder.folderId === 'bathrooms') &&
    renovationLowPerSqFt &&
    renovationHighPerSqFt
  ) {
    const roomBoost = folder.folderId === 'bathrooms' ? 1.35 : 1.2;
    lowRate = Math.max(folder.quickCalcFallbackLowRate, renovationLowPerSqFt * roomBoost);
    highRate = Math.max(folder.quickCalcFallbackHighRate, renovationHighPerSqFt * roomBoost);
  } else if (matched.length > 0 && folder.priceBookCategories.length === 1) {
    // Direct single-trade folder: anchor smoothly to real Price Book low/high average rates
    const avgLow =
      matched.reduce((acc, it) => acc + (it.lowUnitPrice || it.benchmarkUnitPrice), 0) /
      Math.max(1, matched.length);
    const avgHigh =
      matched.reduce((acc, it) => acc + (it.highUnitPrice || it.benchmarkUnitPrice), 0) /
      Math.max(1, matched.length);
    // Guard against lump-sum outlier items skewing per-sq-ft sliders
    lowRate = Math.min(
      Math.max(avgLow, folder.quickCalcFallbackLowRate * 0.6),
      folder.quickCalcFallbackHighRate * 1.5
    );
    highRate = Math.max(
      lowRate * 1.18,
      Math.min(
        Math.max(avgHigh, folder.quickCalcFallbackHighRate * 0.7),
        folder.quickCalcFallbackHighRate * 2.0
      )
    );
  }

  const rawLow = Math.max(25, safeQty * lowRate * tierMult);
  const rawHigh = Math.max(rawLow * 1.18, safeQty * highRate * tierMult);

  return {
    low: Math.round(rawLow / 25) * 25,
    high: Math.round(rawHigh / 25) * 25,
    matchedItemCount: matched.length,
  };
}

/**
 * Compresses an uploaded File into a clean, Firestore-safe JPEG data URL (<= 220 KB)
 * so contractor folder uploads store reliably and render fast on mobile & desktop.
 */
export async function compressGalleryImageFile(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please choose a JPG, PNG, or WebP image file.');
  }
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Could not decode the selected image.'));
    el.src = dataUrl;
  });

  const maxDim = 1200;
  let width = img.naturalWidth || img.width;
  let height = img.naturalHeight || img.height;
  if (width > maxDim || height > maxDim) {
    const scale = maxDim / Math.max(width, height);
    width = Math.max(1, Math.round(width * scale));
    height = Math.max(1, Math.round(height * scale));
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Image processing is not available in this browser.');
  }
  ctx.drawImage(img, 0, 0, width, height);

  let quality = 0.82;
  let result = canvas.toDataURL('image/jpeg', quality);
  while (result.length > 235_000 && quality > 0.42) {
    quality -= 0.1;
    result = canvas.toDataURL('image/jpeg', quality);
  }
  if (result.length > 250_000) {
    // Downscale one step further if still above cap
    canvas.width = Math.round(width * 0.72);
    canvas.height = Math.round(height * 0.72);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    result = canvas.toDataURL('image/jpeg', 0.72);
  }
  if (result.length > 265_000) {
    throw new Error('Photo is still too large after compression. Please pick a smaller image.');
  }
  return result;
}
