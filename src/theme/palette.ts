import {
  APP_ACCENT_COLOR_META,
  AppAccentColor,
  AppSettings,
  AppThemePreset,
  ColorHexCodec,
  CustomColorScheme,
  getActiveCustomScheme,
} from '../types/models';
import { HOUSE_DR_COLORS } from './designTokens';

export const BrandColors = {
  // Master Design System v1.0 Tokens
  MidnightNavy: HOUSE_DR_COLORS.midnightNavy,
  DeepBlueprint: HOUSE_DR_COLORS.deepBlueprint,
  ElectricBlue: HOUSE_DR_COLORS.electricBlue,
  NeonBlue: HOUSE_DR_COLORS.neonBlue,
  IceBlue: HOUSE_DR_COLORS.iceBlue,
  PureWhite: HOUSE_DR_COLORS.pureWhite,
  CoolWhite: HOUSE_DR_COLORS.coolWhite,
  SteelGray: HOUSE_DR_COLORS.steelGray,
  PanelSlate: HOUSE_DR_COLORS.panelSlate,
  BorderBlue: HOUSE_DR_COLORS.borderBlue,
  ConstructionOrange: HOUSE_DR_COLORS.constructionOrange,
  DeepOrange: HOUSE_DR_COLORS.deepOrange,
  SuccessGreen: HOUSE_DR_COLORS.successGreen,
  AlertRed: HOUSE_DR_COLORS.alertRed,

  // Legacy aliases mapped cleanly to Master Design System v1.0
  SlateBlue: HOUSE_DR_COLORS.electricBlue,
  SlateBlueDeep: HOUSE_DR_COLORS.deepBlueprint,
  SteelBlue: HOUSE_DR_COLORS.neonBlue,
  SkyBlue: HOUSE_DR_COLORS.coolWhite,
  SoftGray: HOUSE_DR_COLORS.coolWhite,
  CleanWhite: HOUSE_DR_COLORS.pureWhite,
  AccentOrange: HOUSE_DR_COLORS.constructionOrange,
  WarmOrange: HOUSE_DR_COLORS.deepOrange,
  WarmYellow: '#FFD88A',
  SageGreen: HOUSE_DR_COLORS.successGreen,
  WoodBrown: '#A67C52',
  Charcoal: HOUSE_DR_COLORS.steelGray,
  SlateInk: HOUSE_DR_COLORS.midnightNavy,
  BlueprintBg: HOUSE_DR_COLORS.midnightNavy,
  BlueprintSurface: HOUSE_DR_COLORS.panelSlate,
  BlueprintSurfaceVariant: HOUSE_DR_COLORS.deepBlueprint,
  BlueprintSurfaceHigh: '#1D3761',
  AccentOrangeContainer: '#4F2B12',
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
  const primaryHex = ColorHexCodec.normalizeHex(scheme.primaryHex, HOUSE_DR_COLORS.electricBlue);
  const secondaryHex = ColorHexCodec.normalizeHex(scheme.secondaryHex, HOUSE_DR_COLORS.neonBlue);
  const accentHex = ColorHexCodec.normalizeHex(
    scheme.accentHex,
    HOUSE_DR_COLORS.constructionOrange
  );
  const bgHex = ColorHexCodec.normalizeHex(
    scheme.backgroundHex,
    scheme.isDark ? HOUSE_DR_COLORS.midnightNavy : '#162C47'
  );
  const surfaceHex = ColorHexCodec.normalizeHex(
    scheme.surfaceHex,
    scheme.isDark ? HOUSE_DR_COLORS.panelSlate : '#24486F'
  );
  const textPrimaryHex = ColorHexCodec.normalizeHex(
    scheme.textPrimaryHex,
    scheme.isDark ? HOUSE_DR_COLORS.pureWhite : HOUSE_DR_COLORS.midnightNavy
  );
  const textMutedHex = ColorHexCodec.normalizeHex(
    scheme.textMutedHex,
    scheme.isDark ? HOUSE_DR_COLORS.coolWhite : HOUSE_DR_COLORS.steelGray
  );
  const outlineHex = ColorHexCodec.normalizeHex(scheme.outlineHex, HOUSE_DR_COLORS.borderBlue);

  const primaryDeepHex = ColorHexCodec.darkenHex(primaryHex, 0.34);
  const accentSecondaryHex = ColorHexCodec.darkenHex(accentHex, 0.16);
  const surfaceVariantHex = ColorHexCodec.blendHex(surfaceHex, bgHex, 0.42);
  const surfaceHighHex = ColorHexCodec.blendHex(
    surfaceHex,
    secondaryHex,
    scheme.isDark ? 0.24 : 0.22
  );

  const brandHighlight = scheme.isDark
    ? ColorHexCodec.relativeLuminance(secondaryHex) < 0.35
      ? ColorHexCodec.lightenHex(secondaryHex, 0.45)
      : secondaryHex
    : ColorHexCodec.relativeLuminance(primaryHex) > 0.65
      ? primaryDeepHex
      : primaryHex;

  const headerIsLight = ColorHexCodec.relativeLuminance(primaryHex) > 0.68;
  const headerText = headerIsLight ? HOUSE_DR_COLORS.midnightNavy : HOUSE_DR_COLORS.pureWhite;
  const headerMuted = headerIsLight
    ? HOUSE_DR_COLORS.steelGray
    : ColorHexCodec.lightenHex(secondaryHex, 0.52);

  const cardAlpha = Math.max(55, Math.min(100, scheme.cardOpacityPct)) / 100;
  const navAlpha = Math.max(60, Math.min(100, scheme.navOpacityPct)) / 100;
  const subAlpha = Math.max(0.45, Math.min(0.95, cardAlpha - 0.08));
  const inputAlpha = Math.max(0.42, Math.min(0.94, cardAlpha - 0.1));

  const backdropGradientCss = scheme.isDark
    ? `linear-gradient(180deg, ${alpha(bgHex, 0.72)}, ${alpha(surfaceVariantHex, 0.62)}, ${alpha(bgHex, 0.84)})`
    : `linear-gradient(180deg, ${alpha(bgHex, 0.78)}, ${alpha(surfaceHex, 0.68)}, ${alpha(bgHex, 0.84)})`;

  const headerGradientCss = `linear-gradient(90deg, ${alpha(bgHex, Math.min(0.96, navAlpha))}, ${alpha(surfaceVariantHex, Math.min(0.94, navAlpha))}, ${alpha(primaryDeepHex, Math.min(0.9, navAlpha))})`;

  const cardGradientCss = scheme.isDark
    ? `linear-gradient(180deg, ${alpha(surfaceHex, cardAlpha)}, ${alpha(surfaceVariantHex, Math.max(0.76, cardAlpha - 0.04))})`
    : `linear-gradient(180deg, ${alpha(surfaceHex, Math.max(0.84, cardAlpha))}, ${alpha(surfaceVariantHex, Math.max(0.78, cardAlpha - 0.04))})`;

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
    outlineSubtle: alpha(outlineHex, 0.75),
    danger: HOUSE_DR_COLORS.alertRed,
    dangerBg: scheme.isDark ? 'rgba(239, 68, 68, 0.18)' : 'rgba(252, 234, 234, 0.82)',
    warning: BrandColors.WarmYellow,
    warningContainer: scheme.isDark
      ? alpha(BrandColors.AccentOrangeContainer, 0.55)
      : alpha(BrandColors.WarmYellow, 0.36),
    success: HOUSE_DR_COLORS.successGreen,
    woodAccent: BrandColors.WoodBrown,
    headerText,
    headerMuted,
    onAccentContainer:
      ColorHexCodec.relativeLuminance(accentHex) > 0.62
        ? HOUSE_DR_COLORS.midnightNavy
        : HOUSE_DR_COLORS.pureWhite,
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
    APP_ACCENT_COLOR_META[AppAccentColor.COPPER_ORANGE];
  const accent = accentMeta.primaryHex;
  const accentSec = accentMeta.secondaryHex;
  const onAccentContainer =
    ColorHexCodec.relativeLuminance(accent) > 0.62
      ? HOUSE_DR_COLORS.midnightNavy
      : HOUSE_DR_COLORS.pureWhite;

  switch (settings.themePreset) {
    case AppThemePreset.HOUSE_DR_STUDIO:
      return {
        isDark: true,
        bg: HOUSE_DR_COLORS.midnightNavy,
        surface: HOUSE_DR_COLORS.panelSlate,
        surfaceVariant: HOUSE_DR_COLORS.deepBlueprint,
        surfaceHigh: '#1D3761',
        primary: HOUSE_DR_COLORS.electricBlue,
        primaryDeep: HOUSE_DR_COLORS.deepBlueprint,
        accent,
        accentSecondary: accentSec,
        brandHighlight: HOUSE_DR_COLORS.neonBlue,
        textPrimary: HOUSE_DR_COLORS.pureWhite,
        textMuted: HOUSE_DR_COLORS.coolWhite,
        outline: HOUSE_DR_COLORS.borderBlue,
        outlineSubtle: alpha(HOUSE_DR_COLORS.borderBlue, 0.78),
        danger: HOUSE_DR_COLORS.alertRed,
        dangerBg: 'rgba(239, 68, 68, 0.16)',
        warning: BrandColors.WarmYellow,
        warningContainer: alpha(BrandColors.AccentOrangeContainer, 0.52),
        success: HOUSE_DR_COLORS.successGreen,
        woodAccent: BrandColors.WoodBrown,
        headerText: HOUSE_DR_COLORS.pureWhite,
        headerMuted: HOUSE_DR_COLORS.iceBlue,
        onAccentContainer,
        backdropGradientCss: `linear-gradient(180deg, ${alpha(HOUSE_DR_COLORS.midnightNavy, 0.78)}, ${alpha(HOUSE_DR_COLORS.deepBlueprint, 0.72)}, ${alpha(HOUSE_DR_COLORS.midnightNavy, 0.9)})`,
        headerGradientCss: `linear-gradient(90deg, ${alpha(HOUSE_DR_COLORS.midnightNavy, 0.96)}, ${alpha(HOUSE_DR_COLORS.deepBlueprint, 0.95)}, ${alpha('#112D5E', 0.92)})`,
        cardGradientCss: `linear-gradient(180deg, ${alpha(HOUSE_DR_COLORS.panelSlate, 0.94)}, ${alpha(HOUSE_DR_COLORS.deepBlueprint, 0.9)})`,
        navBarAlpha: 0.94,
        subCardAlpha: 0.78,
        inputAlpha: 0.84,
      };

    case AppThemePreset.BLUEPRINT_NAVY:
      return {
        isDark: true,
        bg: HOUSE_DR_COLORS.midnightNavy,
        surface: '#112546',
        surfaceVariant: HOUSE_DR_COLORS.deepBlueprint,
        surfaceHigh: '#1C3966',
        primary: HOUSE_DR_COLORS.electricBlue,
        primaryDeep: HOUSE_DR_COLORS.deepBlueprint,
        accent,
        accentSecondary: accentSec,
        brandHighlight: HOUSE_DR_COLORS.iceBlue,
        textPrimary: HOUSE_DR_COLORS.pureWhite,
        textMuted: HOUSE_DR_COLORS.coolWhite,
        outline: HOUSE_DR_COLORS.borderBlue,
        outlineSubtle: alpha(HOUSE_DR_COLORS.borderBlue, 0.7),
        danger: HOUSE_DR_COLORS.alertRed,
        dangerBg: 'rgba(239, 68, 68, 0.16)',
        warning: BrandColors.WarmYellow,
        warningContainer: alpha(BrandColors.AccentOrangeContainer, 0.52),
        success: HOUSE_DR_COLORS.successGreen,
        woodAccent: BrandColors.WoodBrown,
        headerText: HOUSE_DR_COLORS.pureWhite,
        headerMuted: HOUSE_DR_COLORS.iceBlue,
        onAccentContainer,
        backdropGradientCss: `linear-gradient(180deg, ${alpha(HOUSE_DR_COLORS.midnightNavy, 0.82)}, ${alpha(HOUSE_DR_COLORS.deepBlueprint, 0.75)}, ${alpha(HOUSE_DR_COLORS.midnightNavy, 0.92)})`,
        headerGradientCss: `linear-gradient(90deg, ${alpha(HOUSE_DR_COLORS.midnightNavy, 0.96)}, ${alpha(HOUSE_DR_COLORS.deepBlueprint, 0.94)}, ${alpha('#143366', 0.9)})`,
        cardGradientCss: `linear-gradient(180deg, ${alpha('#112546', 0.92)}, ${alpha(HOUSE_DR_COLORS.midnightNavy, 0.9)})`,
        navBarAlpha: 0.92,
        subCardAlpha: 0.74,
        inputAlpha: 0.82,
      };

    case AppThemePreset.MIDNIGHT_SLATE:
      return {
        isDark: true,
        bg: '#10141A',
        surface: '#1E242D',
        surfaceVariant: '#161B22',
        surfaceHigh: '#2D3542',
        primary: HOUSE_DR_COLORS.electricBlue,
        primaryDeep: '#252D38',
        accent,
        accentSecondary: accentSec,
        brandHighlight: HOUSE_DR_COLORS.iceBlue,
        textPrimary: HOUSE_DR_COLORS.pureWhite,
        textMuted: '#BFC7D4',
        outline: '#334155',
        outlineSubtle: alpha('#334155', 0.7),
        danger: HOUSE_DR_COLORS.alertRed,
        dangerBg: 'rgba(239, 68, 68, 0.16)',
        warning: BrandColors.WarmYellow,
        warningContainer: 'rgba(66, 49, 26, 0.52)',
        success: HOUSE_DR_COLORS.successGreen,
        woodAccent: BrandColors.WoodBrown,
        headerText: HOUSE_DR_COLORS.pureWhite,
        headerMuted: '#CBD5E1',
        onAccentContainer,
        backdropGradientCss: `linear-gradient(180deg, ${alpha('#0D1117', 0.78)}, ${alpha('#181E27', 0.7)}, ${alpha('#0D1117', 0.86)})`,
        headerGradientCss: `linear-gradient(90deg, ${alpha('#151A22', 0.94)}, ${alpha('#232A36', 0.9)}, ${alpha('#2E3746', 0.86)})`,
        cardGradientCss: `linear-gradient(180deg, ${alpha('#222832', 0.88)}, ${alpha('#191E26', 0.84)})`,
        navBarAlpha: 0.9,
        subCardAlpha: 0.65,
        inputAlpha: 0.72,
      };

    case AppThemePreset.WORKSHOP_PINE:
      return {
        isDark: true,
        bg: '#0E1914',
        surface: '#1B2E25',
        surfaceVariant: '#13221B',
        surfaceHigh: '#294235',
        primary: '#4B6B3B',
        primaryDeep: '#324A27',
        accent,
        accentSecondary: accentSec,
        brandHighlight: '#A8C98F',
        textPrimary: HOUSE_DR_COLORS.pureWhite,
        textMuted: '#CDE0C2',
        outline: '#365845',
        outlineSubtle: alpha('#365845', 0.7),
        danger: HOUSE_DR_COLORS.alertRed,
        dangerBg: 'rgba(239, 68, 68, 0.16)',
        warning: BrandColors.WarmYellow,
        warningContainer: 'rgba(71, 52, 27, 0.52)',
        success: HOUSE_DR_COLORS.successGreen,
        woodAccent: BrandColors.WoodBrown,
        headerText: HOUSE_DR_COLORS.pureWhite,
        headerMuted: '#D7E6CC',
        onAccentContainer,
        backdropGradientCss: `linear-gradient(180deg, ${alpha('#0B1712', 0.74)}, ${alpha('#152920', 0.64)}, ${alpha('#0B1712', 0.84)})`,
        headerGradientCss: `linear-gradient(90deg, ${alpha('#172920', 0.92)}, ${alpha('#2A4230', 0.88)}, ${alpha('#3C5A3B', 0.82)})`,
        cardGradientCss: `linear-gradient(180deg, ${alpha('#1E3328', 0.88)}, ${alpha('#15261E', 0.84)})`,
        navBarAlpha: 0.88,
        subCardAlpha: 0.62,
        inputAlpha: 0.72,
      };
  }
}
