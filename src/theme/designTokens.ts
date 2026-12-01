/**
 * THE HOUSE DR — MASTER DESIGN SYSTEM TOKENS (Version 1.0)
 * Unified visual identity across Public Website, Web Admin Portal, and Mobile Field App.
 * Brand Tagline: "The Right Prescription for Your Home."
 */

export const HOUSE_DR_COLORS = {
  // Backgrounds
  midnightNavy: '#071329',
  deepBlueprint: '#0B1F45',

  // Brand & Illumination Blues
  electricBlue: '#075BFF',
  neonBlue: '#16A8FF',
  iceBlue: '#8CCBFF',

  // Typography
  pureWhite: '#FFFFFF',
  coolWhite: '#EAF2FF',
  steelGray: '#64748B',

  // Surfaces & Dividers
  panelSlate: '#142746',
  borderBlue: '#244675',

  // Conversion & Action Accents
  constructionOrange: '#FF8A24',
  deepOrange: '#D96A16',

  // Semantic Status
  successGreen: '#26B765',
  alertRed: '#EF4444',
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
  displayFont: "'Montserrat', 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif",
  bodyFont: "'Manrope', 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif",
  monoFont: "'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace",
} as const;

export const HOUSE_DR_RADII = {
  card: '16px',
  panel: '12px',
  button: '12px',
  input: '12px',
  pill: '9999px',
} as const;

export const HOUSE_DR_SHADOWS = {
  card: '0 10px 28px rgba(3, 10, 24, 0.45)',
  electricGlow: '0 0 0 1px rgba(22, 168, 255, 0.55), 0 8px 24px rgba(7, 91, 255, 0.34)',
  electricHoverGlow: '0 0 0 1px #16A8FF, 0 0 22px rgba(22, 168, 255, 0.35)',
  orangeGlow: '0 0 0 1px rgba(255, 138, 36, 0.65), 0 8px 22px rgba(217, 106, 22, 0.36)',
  subtlePanelGlow: '0 0 0 1px rgba(36, 70, 117, 0.85), 0 8px 24px rgba(4, 12, 28, 0.42)',
} as const;

export const HOUSE_DR_GRADIENTS = {
  midnightCanvas: 'linear-gradient(180deg, #071329 0%, #0B1F45 55%, #071329 100%)',
  deepBlueprintHeader: 'linear-gradient(90deg, rgba(7, 19, 41, 0.96) 0%, rgba(11, 31, 69, 0.94) 55%, rgba(16, 42, 92, 0.92) 100%)',
  panelSlateCard: 'linear-gradient(180deg, rgba(20, 39, 70, 0.94) 0%, rgba(14, 30, 58, 0.96) 100%)',
  electricButton: 'linear-gradient(180deg, #16A8FF 0%, #075BFF 100%)',
  orangeButton: 'linear-gradient(180deg, #FF8A24 0%, #D96A16 100%)',
  heroScrim:
    'linear-gradient(105deg, rgba(7, 19, 41, 0.90) 0%, rgba(7, 19, 41, 0.68) 52%, rgba(11, 31, 69, 0.44) 100%)',
} as const;
