/**
 * THDR — MASTER UI/UX DESIGN SYSTEM TOKENS (Unified Website & Application System)
 * Authoritative 4-Color Locked Palette:
 *   - Midnight Navy:    #0B1F3B (Primary backgrounds)
 *   - Electric Blue:    #0078FF (Accents, active states, edge illumination)
 *   - Light Steel Gray: #E6E6E6 (Brushed-steel surfaces, panels, secondary typography)
 *   - White:            #FFFFFF (Primary typography and icons)
 *
 * All tonal variations, transparency layers, and gradients are derived strictly
 * from these four primary colors. Zero orange, red, green, yellow, or purple accents.
 */

export const THDR_LOCKED_PALETTE = {
  midnightNavy: '#0B1F3B',
  electricBlue: '#0078FF',
  lightSteelGray: '#E6E6E6',
  white: '#FFFFFF',
} as const;

export const HOUSE_DR_COLORS = {
  // Primary Locked Four Colors
  midnightNavy: '#0B1F3B',
  electricBlue: '#0078FF',
  lightSteelGray: '#E6E6E6',
  pureWhite: '#FFFFFF',

  // Tonal Navy Surfaces (derived strictly from #0B1F3B + #E6E6E6 / #0078FF)
  deepBlueprint: '#08172E',
  panelSlate: '#10284B',
  panelElevated: '#16335D',
  borderBlue: '#2A4E7D',

  // Tonal Electric Blue Illumination (derived strictly from #0078FF + #FFFFFF / #0B1F3B)
  neonBlue: '#4DA3FF',
  electricBlueDeep: '#0052B8',
  iceBlue: '#9BC8FF',

  // Tonal Steel & White Typography (derived strictly from #E6E6E6 + #FFFFFF + #0B1F3B)
  coolWhite: '#E6E6E6',
  steelGray: '#B3C2D6',

  // Unified Action & Semantic Aliases (strictly locked to the 4-color system — zero orange/red/green)
  constructionOrange: '#0078FF',
  deepOrange: '#0052B8',
  successGreen: '#0078FF',
  alertRed: '#E6E6E6',
} as const;

export const HOUSE_DR_BRAND = {
  name: 'The House DR Home Improvement',
  shortName: 'THE HOUSE DR',
  mobileAppName: 'THDR EZ Estimator',
  mobileAppSubtitle: 'Contractor Estimating Suite',
  tagline: 'The Right Prescription for Your Home.',
  pillars: 'Design · Renovation · Home Improvement',
} as const;

export const HOUSE_DR_TYPOGRAPHY = {
  displayFont: "'Orbitron', -apple-system, BlinkMacSystemFont, sans-serif",
  uiFont: "'Exo 2', -apple-system, BlinkMacSystemFont, sans-serif",
  bodyFont: "'Rajdhani', -apple-system, BlinkMacSystemFont, sans-serif",
  monoFont: "'Rajdhani', 'JetBrains Mono', ui-monospace, SFMono-Regular, monospace",
} as const;

export const HOUSE_DR_SPACING = {
  xs: '4px',
  sm: '8px',
  md: '12px',
  lg: '16px',
  xl: '24px',
  xxl: '32px',
} as const;

export const HOUSE_DR_RADII = {
  card: '10px',
  panel: '8px',
  button: '8px',
  input: '8px',
  pill: '6px',
} as const;

export const HOUSE_DR_ICON_SIZES = {
  xs: '14px',
  sm: '16px',
  md: '20px',
  lg: '24px',
} as const;

export const HOUSE_DR_SHADOWS = {
  card: '0 10px 28px rgba(4, 12, 26, 0.52), inset 0 1px 0 rgba(230, 230, 230, 0.14)',
  electricGlow: '0 0 0 1px rgba(0, 120, 255, 0.65), 0 8px 24px rgba(0, 120, 255, 0.34)',
  electricHoverGlow: '0 0 0 1px #4DA3FF, 0 0 22px rgba(0, 120, 255, 0.42)',
  orangeGlow: '0 0 0 1px rgba(0, 120, 255, 0.65), 0 8px 24px rgba(0, 120, 255, 0.34)',
  subtlePanelGlow: '0 0 0 1px rgba(230, 230, 230, 0.18), 0 8px 24px rgba(4, 12, 26, 0.46)',
} as const;

export const HOUSE_DR_GRADIENTS = {
  midnightCanvas: 'linear-gradient(180deg, #0B1F3B 0%, #08172E 55%, #0B1F3B 100%)',
  deepBlueprintHeader:
    'linear-gradient(90deg, rgba(8, 23, 46, 0.97) 0%, rgba(11, 31, 59, 0.96) 52%, rgba(16, 40, 75, 0.95) 100%)',
  panelSlateCard:
    'linear-gradient(180deg, rgba(16, 40, 75, 0.90) 0%, rgba(11, 31, 59, 0.92) 100%)',
  brushedSteelSurface:
    'linear-gradient(135deg, rgba(230, 230, 230, 0.96) 0%, rgba(255, 255, 255, 0.98) 50%, rgba(214, 222, 232, 0.95) 100%)',
  electricButton: 'linear-gradient(180deg, #268CFF 0%, #0078FF 52%, #0052B8 100%)',
  orangeButton: 'linear-gradient(180deg, #268CFF 0%, #0078FF 52%, #0052B8 100%)',
  heroScrim:
    'linear-gradient(100deg, rgba(11, 31, 59, 0.94) 0%, rgba(11, 31, 59, 0.72) 48%, rgba(11, 31, 59, 0.30) 100%)',
} as const;
