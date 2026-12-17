import {
  APP_ACCENT_COLOR_META,
  AppAccentColor,
  AppSettings,
  AppThemePreset,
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
  navBarAlpha: number;
  subCardAlpha: number;
  inputAlpha: number;
}

const alpha = (hex: string, a: number) => ColorHexCodec.hexWithAlpha(hex, a);

function customSchemePalette(scheme: CustomColorScheme): ThdrPalette {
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

  const backdropGradientCss = scheme.isDark
    ? `linear-gradient(180deg, ${alpha(bgHex, 0.56)}, ${alpha(surfaceVariantHex, 0.44)}, ${alpha(bgHex, 0.72)})`
    : `linear-gradient(180deg, ${alpha(bgHex, 0.56)}, ${alpha(surfaceHex, 0.48)}, ${alpha(bgHex, 0.64)})`;

  const headerGradientCss = `linear-gradient(90deg, ${alpha(bgHex, Math.min(0.98, navAlpha))}, ${alpha(surfaceVariantHex, Math.min(0.96, navAlpha))}, ${alpha(surfaceHex, Math.min(0.94, navAlpha))})`;

  const cardGradientCss = `linear-gradient(180deg, ${alpha(surfaceHex, cardAlpha)}, ${alpha(surfaceVariantHex, Math.max(0.55, cardAlpha - 0.04))})`;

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
    backdropGradientCss,
    headerGradientCss,
    cardGradientCss,
    navBarAlpha: navAlpha,
    subCardAlpha: subAlpha,
    inputAlpha,
  };
}

export function paletteFor(settings: AppSettings): ThdrPalette {
  const custom = getActiveCustomScheme(settings);
  if (custom) return customSchemePalette(custom);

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
    case AppThemePreset.HOUSE_DR_STUDIO:
      // Authoritative Locked 4-Color THDR Master Theme:
      // #0B1F3B Midnight Navy | #0078FF Electric Blue | #E6E6E6 Light Steel Gray | #FFFFFF White
      return {
        isDark: true,
        bg: THDR_LOCKED_PALETTE.midnightNavy,
        surface: HOUSE_DR_COLORS.panelSlate,
        surfaceVariant: HOUSE_DR_COLORS.deepBlueprint,
        surfaceHigh: HOUSE_DR_COLORS.panelElevated,
        primary: THDR_LOCKED_PALETTE.electricBlue,
        primaryDeep: HOUSE_DR_COLORS.electricBlueDeep,
        accent: THDR_LOCKED_PALETTE.electricBlue,
        accentSecondary: HOUSE_DR_COLORS.electricBlueDeep,
        brandHighlight: HOUSE_DR_COLORS.neonBlue,
        textPrimary: THDR_LOCKED_PALETTE.white,
        textMuted: THDR_LOCKED_PALETTE.lightSteelGray,
        outline: HOUSE_DR_COLORS.borderBlue,
        outlineSubtle: 'rgba(230, 230, 230, 0.20)',
        danger: THDR_LOCKED_PALETTE.lightSteelGray,
        dangerBg: 'rgba(230, 230, 230, 0.14)',
        warning: HOUSE_DR_COLORS.neonBlue,
        warningContainer: 'rgba(0, 120, 255, 0.18)',
        success: THDR_LOCKED_PALETTE.electricBlue,
        woodAccent: HOUSE_DR_COLORS.steelGray,
        headerText: THDR_LOCKED_PALETTE.white,
        headerMuted: THDR_LOCKED_PALETTE.lightSteelGray,
        onAccentContainer: THDR_LOCKED_PALETTE.white,
        backdropGradientCss: `linear-gradient(180deg, ${alpha(THDR_LOCKED_PALETTE.midnightNavy, 0.52)}, ${alpha(HOUSE_DR_COLORS.deepBlueprint, 0.42)}, ${alpha(THDR_LOCKED_PALETTE.midnightNavy, 0.70)})`,
        headerGradientCss: `linear-gradient(90deg, ${alpha(HOUSE_DR_COLORS.deepBlueprint, 0.97)}, ${alpha(THDR_LOCKED_PALETTE.midnightNavy, 0.96)}, ${alpha(HOUSE_DR_COLORS.panelSlate, 0.95)})`,
        cardGradientCss: `linear-gradient(180deg, ${alpha(HOUSE_DR_COLORS.panelSlate, 0.88)}, ${alpha(THDR_LOCKED_PALETTE.midnightNavy, 0.90)})`,
        navBarAlpha: 0.96,
        subCardAlpha: 0.72,
        inputAlpha: 0.88,
      };

    case AppThemePreset.ARCHITECT_REDLINE:
      return {
        isDark: false,
        bg: '#EEF3F8',
        surface: '#FFFFFF',
        surfaceVariant: '#E4ECF5',
        surfaceHigh: '#D6E3F0',
        primary: '#0B1F3B',
        primaryDeep: '#08172E',
        accent,
        accentSecondary: accentSec,
        brandHighlight: '#0078FF',
        textPrimary: '#0B1F3B',
        textMuted: '#2A4E7D',
        outline: '#8EA8C4',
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
        backdropGradientCss: `linear-gradient(180deg, ${alpha('#F3F7FB', 0.56)}, ${alpha('#E7EFF7', 0.44)}, ${alpha('#EFF4FA', 0.68)})`,
        headerGradientCss: `linear-gradient(90deg, ${alpha('#08172E', 0.96)}, ${alpha('#0B1F3B', 0.95)}, ${alpha('#16335D', 0.93)})`,
        cardGradientCss: `linear-gradient(180deg, ${alpha('#FFFFFF', 0.92)}, ${alpha('#E6E6E6', 0.88)})`,
        navBarAlpha: 0.95,
        subCardAlpha: 0.88,
        inputAlpha: 0.95,
      };

    case AppThemePreset.MIDNIGHT_SLATE:
      return {
        isDark: true,
        bg: '#08172E',
        surface: '#0F2544',
        surfaceVariant: '#0B1F3B',
        surfaceHigh: '#17355E',
        primary: THDR_LOCKED_PALETTE.electricBlue,
        primaryDeep: HOUSE_DR_COLORS.electricBlueDeep,
        accent: THDR_LOCKED_PALETTE.electricBlue,
        accentSecondary: HOUSE_DR_COLORS.electricBlueDeep,
        brandHighlight: HOUSE_DR_COLORS.neonBlue,
        textPrimary: THDR_LOCKED_PALETTE.white,
        textMuted: THDR_LOCKED_PALETTE.lightSteelGray,
        outline: '#2A4E7D',
        outlineSubtle: 'rgba(230, 230, 230, 0.22)',
        danger: THDR_LOCKED_PALETTE.lightSteelGray,
        dangerBg: 'rgba(230, 230, 230, 0.14)',
        warning: HOUSE_DR_COLORS.neonBlue,
        warningContainer: 'rgba(0, 120, 255, 0.16)',
        success: THDR_LOCKED_PALETTE.electricBlue,
        woodAccent: HOUSE_DR_COLORS.steelGray,
        headerText: THDR_LOCKED_PALETTE.white,
        headerMuted: THDR_LOCKED_PALETTE.lightSteelGray,
        onAccentContainer: THDR_LOCKED_PALETTE.white,
        backdropGradientCss: `linear-gradient(180deg, ${alpha('#08172E', 0.78)}, ${alpha('#0B1F3B', 0.70)}, ${alpha('#08172E', 0.86)})`,
        headerGradientCss: `linear-gradient(90deg, ${alpha('#08172E', 0.96)}, ${alpha('#0B1F3B', 0.94)}, ${alpha('#10284B', 0.92)})`,
        cardGradientCss: `linear-gradient(180deg, ${alpha('#10284B', 0.86)}, ${alpha('#0B1F3B', 0.88)})`,
        navBarAlpha: 0.94,
        subCardAlpha: 0.68,
        inputAlpha: 0.86,
      };
  }
}
