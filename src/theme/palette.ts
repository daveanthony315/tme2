import type { CSSProperties } from 'react';
import {
  APP_ACCENT_COLOR_META,
  AppAccentColor,
  AppSettings,
  AppThemePreset,
  BackgroundStyle,
  ColorHexCodec,
  CustomColorScheme,
  getActiveCustomScheme,
} from '../types/models';
import { HOUSE_DR_COLORS, THDR_LOCKED_PALETTE } from './designTokens';

export const BrandColors = {
  // Locked 4-Color THDR Master Design System Tokens
  MidnightNavy: THDR_LOCKED_PALETTE.midnightNavy,
  DeepBlueprint: HOUSE_DR_COLORS.deepBlueprint,
  ElectricBlue: THDR_LOCKED_PALETTE.electricBlue,
  NeonBlue: HOUSE_DR_COLORS.neonBlue,
  IceBlue: HOUSE_DR_COLORS.iceBlue,
  PureWhite: THDR_LOCKED_PALETTE.white,
  CoolWhite: THDR_LOCKED_PALETTE.lightSteelGray,
  SteelGray: HOUSE_DR_COLORS.steelGray,
  PanelSlate: HOUSE_DR_COLORS.panelSlate,
  BorderBlue: HOUSE_DR_COLORS.borderBlue,
  ConstructionOrange: THDR_LOCKED_PALETTE.electricBlue,
  DeepOrange: HOUSE_DR_COLORS.electricBlueDeep,
  SuccessGreen: THDR_LOCKED_PALETTE.electricBlue,
  AlertRed: THDR_LOCKED_PALETTE.lightSteelGray,

  // Legacy aliases mapped strictly to tonal variations of the 4 locked colors
  SlateBlue: THDR_LOCKED_PALETTE.electricBlue,
  SlateBlueDeep: HOUSE_DR_COLORS.deepBlueprint,
  SteelBlue: HOUSE_DR_COLORS.neonBlue,
  SkyBlue: THDR_LOCKED_PALETTE.lightSteelGray,
  SoftGray: THDR_LOCKED_PALETTE.lightSteelGray,
  CleanWhite: THDR_LOCKED_PALETTE.white,
  AccentOrange: THDR_LOCKED_PALETTE.electricBlue,
  WarmOrange: HOUSE_DR_COLORS.electricBlueDeep,
  WarmYellow: HOUSE_DR_COLORS.neonBlue,
  SageGreen: THDR_LOCKED_PALETTE.electricBlue,
  WoodBrown: HOUSE_DR_COLORS.steelGray,
  Charcoal: HOUSE_DR_COLORS.steelGray,
  SlateInk: THDR_LOCKED_PALETTE.midnightNavy,
  BlueprintBg: THDR_LOCKED_PALETTE.midnightNavy,
  BlueprintSurface: HOUSE_DR_COLORS.panelSlate,
  BlueprintSurfaceVariant: HOUSE_DR_COLORS.deepBlueprint,
  BlueprintSurfaceHigh: HOUSE_DR_COLORS.panelElevated,
  AccentOrangeContainer: '#0E2B54',
};

export interface ThdrPalette {
  isDark: boolean;
  bg: string;
  surface: string;
  surfaceVariant: string;
  surfaceHigh: string;
  primary: string;
  primaryDeep: string;
  accent: string;
  accentSecondary: string;
  brandHighlight: string;
  textPrimary: string;
  textMuted: string;
  outline: string;
  outlineSubtle: string;
  danger: string;
  dangerBg: string;
  warning: string;
  warningContainer: string;
  success: string;
  woodAccent: string;
  headerText: string;
  headerMuted: string;
  onAccentContainer: string;
  backdropGradientCss: string;
  headerGradientCss: string;
  cardGradientCss: string;
  backgroundStyle: BackgroundStyle;
  bgPatternCss: string;
  bgPatternSize: string;
  navBarAlpha: number;
  subCardAlpha: number;
  inputAlpha: number;
}

const alpha = (hex: string, a: number) => ColorHexCodec.hexWithAlpha(hex, a);

function svgTileDataUrl(svgBody: string, width: number, height: number): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${svgBody}</svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

export interface SchemeBackgroundVisual {
  backgroundStyle: BackgroundStyle;
  bgPatternCss: string;
  bgPatternSize: string;
  backdropGradientCss: string;
}

export function buildSchemeBackgroundVisual(
  schemeColors: {
    isDark: boolean;
    bg: string;
    surfaceVariant: string;
    primary: string;
    accent: string;
    brandHighlight: string;
    textMuted: string;
    outline: string;
    baseGradientCss: string;
  },
  style: BackgroundStyle
): SchemeBackgroundVisual {
  const { isDark, bg, surfaceVariant, primary, accent, brandHighlight, textMuted, outline, baseGradientCss } =
    schemeColors;

  if (style === BackgroundStyle.SOLID) {
    return {
      backgroundStyle: BackgroundStyle.SOLID,
      bgPatternCss: 'none',
      bgPatternSize: 'auto',
      backdropGradientCss: bg,
    };
  }

  if (style === BackgroundStyle.GRAPH_PAPER) {
    const minorColor = alpha(outline, isDark ? 0.30 : 0.34);
    const majorColor = alpha(isDark ? brandHighlight : primary, isDark ? 0.32 : 0.24);
    const tickColor = alpha(accent, isDark ? 0.50 : 0.38);
    const minorLines = [24, 48, 72, 96]
      .map(
        (p) =>
          `<line x1="${p}" y1="0" x2="${p}" y2="120" stroke="${minorColor}" stroke-width="1"/>` +
          `<line x1="0" y1="${p}" x2="120" y2="${p}" stroke="${minorColor}" stroke-width="1"/>`
      )
      .join('');
    const svgBody =
      minorLines +
      `<path d="M120 0H0V120" fill="none" stroke="${majorColor}" stroke-width="1.25"/>` +
      `<path d="M0 4V0H4" fill="none" stroke="${tickColor}" stroke-width="1.5"/>`;
    return {
      backgroundStyle: BackgroundStyle.GRAPH_PAPER,
      bgPatternCss: svgTileDataUrl(svgBody, 120, 120),
      bgPatternSize: '120px 120px',
      backdropGradientCss: `linear-gradient(180deg, ${alpha(bg, 0.14)} 0%, ${alpha(surfaceVariant, 0.08)} 50%, ${alpha(bg, 0.24)} 100%)`,
    };
  }

  // BackgroundStyle.BLUEPRINT
  const fineColor = alpha(isDark ? brandHighlight : primary, isDark ? 0.13 : 0.10);
  const midColor = alpha(outline, isDark ? 0.28 : 0.26);
  const majorColor = alpha(isDark ? textMuted : primary, isDark ? 0.22 : 0.22);
  const guideColor = alpha(accent, isDark ? 0.24 : 0.20);
  const fineLines = [20, 40, 60, 100, 120, 140]
    .map(
      (p) =>
        `<line x1="${p}" y1="0" x2="${p}" y2="160" stroke="${fineColor}" stroke-width="0.8"/>` +
        `<line x1="0" y1="${p}" x2="160" y2="${p}" stroke="${fineColor}" stroke-width="0.8"/>`
    )
    .join('');
  const bpBody =
    fineLines +
    `<line x1="80" y1="0" x2="80" y2="160" stroke="${midColor}" stroke-width="1"/>` +
    `<line x1="0" y1="80" x2="160" y2="80" stroke="${midColor}" stroke-width="1"/>` +
    `<path d="M160 0H0V160" fill="none" stroke="${majorColor}" stroke-width="1.35"/>` +
    `<line x1="0" y1="160" x2="160" y2="0" stroke="${fineColor}" stroke-width="0.8" stroke-dasharray="4 6"/>` +
    `<circle cx="80" cy="80" r="6" fill="none" stroke="${guideColor}" stroke-width="1"/>` +
    `<path d="M74 80H86M80 74V86" stroke="${guideColor}" stroke-width="1"/>`;
  return {
    backgroundStyle: BackgroundStyle.BLUEPRINT,
    bgPatternCss: svgTileDataUrl(bpBody, 160, 160),
    bgPatternSize: '160px 160px',
    backdropGradientCss: baseGradientCss,
  };
}

function customSchemePalette(
  scheme: CustomColorScheme,
  backgroundStyle: BackgroundStyle
): ThdrPalette {
  const primaryHex = ColorHexCodec.normalizeHex(scheme.primaryHex, THDR_LOCKED_PALETTE.electricBlue);
  const secondaryHex = ColorHexCodec.normalizeHex(scheme.secondaryHex, HOUSE_DR_COLORS.neonBlue);
  const accentHex = ColorHexCodec.normalizeHex(
    scheme.accentHex,
    THDR_LOCKED_PALETTE.electricBlue
  );
  const bgHex = ColorHexCodec.normalizeHex(
    scheme.backgroundHex,
    scheme.isDark ? THDR_LOCKED_PALETTE.midnightNavy : THDR_LOCKED_PALETTE.lightSteelGray
  );
  const surfaceHex = ColorHexCodec.normalizeHex(
    scheme.surfaceHex,
    scheme.isDark ? HOUSE_DR_COLORS.panelSlate : THDR_LOCKED_PALETTE.white
  );
  const textPrimaryHex = ColorHexCodec.normalizeHex(
    scheme.textPrimaryHex,
    scheme.isDark ? THDR_LOCKED_PALETTE.white : THDR_LOCKED_PALETTE.midnightNavy
  );
  const textMutedHex = ColorHexCodec.normalizeHex(
    scheme.textMutedHex,
    scheme.isDark ? THDR_LOCKED_PALETTE.lightSteelGray : '#2A4E7D'
  );
  const outlineHex = ColorHexCodec.normalizeHex(scheme.outlineHex, HOUSE_DR_COLORS.borderBlue);

  const primaryDeepHex = ColorHexCodec.darkenHex(primaryHex, 0.32);
  const accentSecondaryHex = ColorHexCodec.darkenHex(accentHex, 0.24);
  const surfaceVariantHex = ColorHexCodec.blendHex(surfaceHex, bgHex, 0.42);
  const surfaceHighHex = ColorHexCodec.blendHex(
    surfaceHex,
    secondaryHex,
    scheme.isDark ? 0.22 : 0.18
  );

  const brandHighlight = scheme.isDark
    ? ColorHexCodec.relativeLuminance(secondaryHex) < 0.35
      ? ColorHexCodec.lightenHex(secondaryHex, 0.42)
      : secondaryHex
    : ColorHexCodec.relativeLuminance(primaryHex) > 0.65
      ? primaryDeepHex
      : primaryHex;

  const headerIsLight = ColorHexCodec.relativeLuminance(primaryHex) > 0.68;
  const headerText = headerIsLight
    ? THDR_LOCKED_PALETTE.midnightNavy
    : THDR_LOCKED_PALETTE.white;
  const headerMuted = headerIsLight
    ? '#2A4E7D'
    : THDR_LOCKED_PALETTE.lightSteelGray;

  const cardAlpha = Math.max(55, Math.min(100, scheme.cardOpacityPct)) / 100;
  const navAlpha = Math.max(60, Math.min(100, scheme.navOpacityPct)) / 100;
  const subAlpha = Math.max(0.42, Math.min(0.92, cardAlpha - 0.12));
  const inputAlpha = Math.max(0.45, Math.min(0.95, cardAlpha - 0.06));

  const baseBackdropGradientCss = scheme.isDark
    ? `linear-gradient(180deg, ${alpha(bgHex, 0.56)}, ${alpha(surfaceVariantHex, 0.44)}, ${alpha(bgHex, 0.72)})`
    : `linear-gradient(180deg, ${alpha(bgHex, 0.56)}, ${alpha(surfaceHex, 0.48)}, ${alpha(bgHex, 0.64)})`;

  const headerGradientCss = `linear-gradient(90deg, ${alpha(bgHex, Math.min(0.98, navAlpha))}, ${alpha(surfaceVariantHex, Math.min(0.96, navAlpha))}, ${alpha(surfaceHex, Math.min(0.94, navAlpha))})`;

  const cardGradientCss = `linear-gradient(180deg, ${alpha(surfaceHex, cardAlpha)}, ${alpha(surfaceVariantHex, Math.max(0.55, cardAlpha - 0.04))})`;

  const bgVisual = buildSchemeBackgroundVisual(
    {
      isDark: scheme.isDark,
      bg: bgHex,
      surfaceVariant: surfaceVariantHex,
      primary: primaryHex,
      accent: accentHex,
      brandHighlight,
      textMuted: textMutedHex,
      outline: outlineHex,
      baseGradientCss: baseBackdropGradientCss,
    },
    backgroundStyle
  );

  return {
    isDark: scheme.isDark,
    bg: bgHex,
    surface: surfaceHex,
    surfaceVariant: surfaceVariantHex,
    surfaceHigh: surfaceHighHex,
    primary: primaryHex,
    primaryDeep: primaryDeepHex,
    accent: accentHex,
    accentSecondary: accentSecondaryHex,
    brandHighlight,
    textPrimary: textPrimaryHex,
    textMuted: textMutedHex,
    outline: outlineHex,
    outlineSubtle: alpha(THDR_LOCKED_PALETTE.lightSteelGray, 0.22),
    danger: THDR_LOCKED_PALETTE.lightSteelGray,
    dangerBg: scheme.isDark ? 'rgba(230, 230, 230, 0.14)' : 'rgba(11, 31, 59, 0.10)',
    warning: HOUSE_DR_COLORS.neonBlue,
    warningContainer: alpha(THDR_LOCKED_PALETTE.electricBlue, 0.16),
    success: THDR_LOCKED_PALETTE.electricBlue,
    woodAccent: HOUSE_DR_COLORS.steelGray,
    headerText,
    headerMuted,
    onAccentContainer:
      ColorHexCodec.relativeLuminance(accentHex) > 0.62
        ? THDR_LOCKED_PALETTE.midnightNavy
        : THDR_LOCKED_PALETTE.white,
    backdropGradientCss: bgVisual.backdropGradientCss,
    headerGradientCss,
    cardGradientCss,
    backgroundStyle: bgVisual.backgroundStyle,
    bgPatternCss: bgVisual.bgPatternCss,
    bgPatternSize: bgVisual.bgPatternSize,
    navBarAlpha: navAlpha,
    subCardAlpha: subAlpha,
    inputAlpha,
  };
}

export function getElectricTabStyle(
  palette: ThdrPalette,
  useAccent = false
): CSSProperties {
  const base = ColorHexCodec.normalizeHex(
    useAccent ? palette.accent : palette.primary,
    THDR_LOCKED_PALETTE.electricBlue
  );
  const isMasterElectricBlue = base.toUpperCase() === THDR_LOCKED_PALETTE.electricBlue;
  const topHex = isMasterElectricBlue ? '#268CFF' : ColorHexCodec.lightenHex(base, 0.14);
  const bottomHex = isMasterElectricBlue
    ? HOUSE_DR_COLORS.electricBlueDeep
    : ColorHexCodec.darkenHex(base, 0.22);
  const borderHex = isMasterElectricBlue
    ? HOUSE_DR_COLORS.neonBlue
    : ColorHexCodec.lightenHex(base, 0.28);
  const textHex =
    ColorHexCodec.relativeLuminance(base) > 0.62
      ? THDR_LOCKED_PALETTE.midnightNavy
      : THDR_LOCKED_PALETTE.white;

  return {
    backgroundColor: base,
    backgroundImage: `linear-gradient(180deg, ${topHex} 0%, ${base} 52%, ${bottomHex} 100%)`,
    borderColor: borderHex,
    color: textHex,
    boxShadow: `inset 0 1px 0 rgba(255, 255, 255, 0.28), 0 4px 16px ${alpha(base, 0.38)}`,
  };
}

export function resolveEffectiveBackgroundStyle(settings: AppSettings): BackgroundStyle {
  if (settings.backgroundStyle && Object.values(BackgroundStyle).includes(settings.backgroundStyle)) {
    return settings.backgroundStyle;
  }
  return settings.showBlueprintBackdrop ? BackgroundStyle.BLUEPRINT : BackgroundStyle.SOLID;
}

export function paletteFor(settings: AppSettings): ThdrPalette {
  const backgroundStyle = resolveEffectiveBackgroundStyle(settings);
  const custom = getActiveCustomScheme(settings);
  if (custom) return customSchemePalette(custom, backgroundStyle);

  const accentMeta =
    APP_ACCENT_COLOR_META[settings.accentColor] ??
    APP_ACCENT_COLOR_META[AppAccentColor.ELECTRIC_CYAN];
  const accent = accentMeta.primaryHex;
  const accentSec = accentMeta.secondaryHex;
  const onAccentContainer =
    ColorHexCodec.relativeLuminance(accent) > 0.62
      ? THDR_LOCKED_PALETTE.midnightNavy
      : THDR_LOCKED_PALETTE.white;

  switch (settings.themePreset) {
    case AppThemePreset.HOUSE_DR_STUDIO: {
      // Authoritative Locked 4-Color THDR Master Theme:
      // #0B1F3B Midnight Navy | #0078FF Electric Blue | #E6E6E6 Light Steel Gray | #FFFFFF White
      const bg = THDR_LOCKED_PALETTE.midnightNavy;
      const surfaceVariant = HOUSE_DR_COLORS.deepBlueprint;
      const primary = THDR_LOCKED_PALETTE.electricBlue;
      const brandHighlight = HOUSE_DR_COLORS.neonBlue;
      const textMuted = THDR_LOCKED_PALETTE.lightSteelGray;
      const outline = HOUSE_DR_COLORS.borderBlue;
      const baseBackdropGradientCss = `linear-gradient(180deg, ${alpha(bg, 0.52)}, ${alpha(surfaceVariant, 0.42)}, ${alpha(bg, 0.70)})`;
      const bgVisual = buildSchemeBackgroundVisual(
        {
          isDark: true,
          bg,
          surfaceVariant,
          primary,
          accent,
          brandHighlight,
          textMuted,
          outline,
          baseGradientCss: baseBackdropGradientCss,
        },
        backgroundStyle
      );
      return {
        isDark: true,
        bg,
        surface: HOUSE_DR_COLORS.panelSlate,
        surfaceVariant,
        surfaceHigh: HOUSE_DR_COLORS.panelElevated,
        primary,
        primaryDeep: HOUSE_DR_COLORS.electricBlueDeep,
        accent,
        accentSecondary: accentSec,
        brandHighlight,
        textPrimary: THDR_LOCKED_PALETTE.white,
        textMuted,
        outline,
        outlineSubtle: 'rgba(230, 230, 230, 0.20)',
        danger: THDR_LOCKED_PALETTE.lightSteelGray,
        dangerBg: 'rgba(230, 230, 230, 0.14)',
        warning: HOUSE_DR_COLORS.neonBlue,
        warningContainer: 'rgba(0, 120, 255, 0.18)',
        success: THDR_LOCKED_PALETTE.electricBlue,
        woodAccent: HOUSE_DR_COLORS.steelGray,
        headerText: THDR_LOCKED_PALETTE.white,
        headerMuted: THDR_LOCKED_PALETTE.lightSteelGray,
        onAccentContainer,
        backdropGradientCss: bgVisual.backdropGradientCss,
        headerGradientCss: `linear-gradient(90deg, ${alpha(HOUSE_DR_COLORS.deepBlueprint, 0.97)}, ${alpha(THDR_LOCKED_PALETTE.midnightNavy, 0.96)}, ${alpha(HOUSE_DR_COLORS.panelSlate, 0.95)})`,
        cardGradientCss: `linear-gradient(180deg, ${alpha(HOUSE_DR_COLORS.panelSlate, 0.88)}, ${alpha(THDR_LOCKED_PALETTE.midnightNavy, 0.90)})`,
        backgroundStyle: bgVisual.backgroundStyle,
        bgPatternCss: bgVisual.bgPatternCss,
        bgPatternSize: bgVisual.bgPatternSize,
        navBarAlpha: 0.96,
        subCardAlpha: 0.72,
        inputAlpha: 0.88,
      };
    }

    case AppThemePreset.ARCHITECT_REDLINE: {
      const bg = '#EEF3F8';
      const surfaceVariant = '#E4ECF5';
      const primary = '#0B1F3B';
      const brandHighlight = '#0078FF';
      const textMuted = '#2A4E7D';
      const outline = '#8EA8C4';
      const baseBackdropGradientCss = `linear-gradient(180deg, ${alpha('#F3F7FB', 0.56)}, ${alpha('#E7EFF7', 0.44)}, ${alpha('#EFF4FA', 0.68)})`;
      const bgVisual = buildSchemeBackgroundVisual(
        {
          isDark: false,
          bg,
          surfaceVariant,
          primary,
          accent,
          brandHighlight,
          textMuted,
          outline,
          baseGradientCss: baseBackdropGradientCss,
        },
        backgroundStyle
      );
      return {
        isDark: false,
        bg,
        surface: '#FFFFFF',
        surfaceVariant,
        surfaceHigh: '#D6E3F0',
        primary,
        primaryDeep: '#08172E',
        accent,
        accentSecondary: accentSec,
        brandHighlight,
        textPrimary: '#0B1F3B',
        textMuted,
        outline,
        outlineSubtle: alpha('#8EA8C4', 0.62),
        danger: '#0B1F3B',
        dangerBg: 'rgba(11, 31, 59, 0.10)',
        warning: '#0078FF',
        warningContainer: 'rgba(0, 120, 255, 0.14)',
        success: '#0078FF',
        woodAccent: '#647B99',
        headerText: THDR_LOCKED_PALETTE.white,
        headerMuted: THDR_LOCKED_PALETTE.lightSteelGray,
        onAccentContainer,
        backdropGradientCss: bgVisual.backdropGradientCss,
        headerGradientCss: `linear-gradient(90deg, ${alpha('#08172E', 0.96)}, ${alpha('#0B1F3B', 0.95)}, ${alpha('#16335D', 0.93)})`,
        cardGradientCss: `linear-gradient(180deg, ${alpha('#FFFFFF', 0.92)}, ${alpha('#E6E6E6', 0.88)})`,
        backgroundStyle: bgVisual.backgroundStyle,
        bgPatternCss: bgVisual.bgPatternCss,
        bgPatternSize: bgVisual.bgPatternSize,
        navBarAlpha: 0.95,
        subCardAlpha: 0.88,
        inputAlpha: 0.95,
      };
    }

    case AppThemePreset.MIDNIGHT_SLATE: {
      const bg = '#08172E';
      const surfaceVariant = '#0B1F3B';
      const primary = THDR_LOCKED_PALETTE.electricBlue;
      const brandHighlight = HOUSE_DR_COLORS.neonBlue;
      const textMuted = THDR_LOCKED_PALETTE.lightSteelGray;
      const outline = '#2A4E7D';
      const baseBackdropGradientCss = `linear-gradient(180deg, ${alpha('#08172E', 0.78)}, ${alpha('#0B1F3B', 0.70)}, ${alpha('#08172E', 0.86)})`;
      const bgVisual = buildSchemeBackgroundVisual(
        {
          isDark: true,
          bg,
          surfaceVariant,
          primary,
          accent,
          brandHighlight,
          textMuted,
          outline,
          baseGradientCss: baseBackdropGradientCss,
        },
        backgroundStyle
      );
      return {
        isDark: true,
        bg,
        surface: '#0F2544',
        surfaceVariant,
        surfaceHigh: '#17355E',
        primary,
        primaryDeep: HOUSE_DR_COLORS.electricBlueDeep,
        accent,
        accentSecondary: accentSec,
        brandHighlight,
        textPrimary: THDR_LOCKED_PALETTE.white,
        textMuted,
        outline,
        outlineSubtle: 'rgba(230, 230, 230, 0.22)',
        danger: THDR_LOCKED_PALETTE.lightSteelGray,
        dangerBg: 'rgba(230, 230, 230, 0.14)',
        warning: HOUSE_DR_COLORS.neonBlue,
        warningContainer: 'rgba(0, 120, 255, 0.16)',
        success: THDR_LOCKED_PALETTE.electricBlue,
        woodAccent: HOUSE_DR_COLORS.steelGray,
        headerText: THDR_LOCKED_PALETTE.white,
        headerMuted: THDR_LOCKED_PALETTE.lightSteelGray,
        onAccentContainer,
        backdropGradientCss: bgVisual.backdropGradientCss,
        headerGradientCss: `linear-gradient(90deg, ${alpha('#08172E', 0.96)}, ${alpha('#0B1F3B', 0.94)}, ${alpha('#10284B', 0.92)})`,
        cardGradientCss: `linear-gradient(180deg, ${alpha('#10284B', 0.86)}, ${alpha('#0B1F3B', 0.88)})`,
        backgroundStyle: bgVisual.backgroundStyle,
        bgPatternCss: bgVisual.bgPatternCss,
        bgPatternSize: bgVisual.bgPatternSize,
        navBarAlpha: 0.94,
        subCardAlpha: 0.68,
        inputAlpha: 0.86,
      };
    }
  }
}
