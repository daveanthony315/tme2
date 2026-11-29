import {
  APP_ACCENT_COLOR_META,
  AppAccentColor,
  AppSettings,
  AppThemePreset,
  ColorHexCodec,
  CustomColorScheme,
  getActiveCustomScheme,
} from '../types/models';

export const BrandColors = {
  SlateBlue: '#2F5D8A',
  SlateBlueDeep: '#22466A',
  SteelBlue: '#5E8FB9',
  SkyBlue: '#CDE3F5',
  SoftGray: '#E6E7EA',
  CleanWhite: '#FFFFFF',
  AccentOrange: '#F5832B',
  WarmOrange: '#E8A460',
  WarmYellow: '#FFD88A',
  SageGreen: '#8FAA77',
  WoodBrown: '#A67C52',
  Charcoal: '#4A4A4A',
  SlateInk: '#1D2B3A',
  BlueprintBg: '#122133',
  BlueprintSurface: '#1B324C',
  BlueprintSurfaceVariant: '#16293F',
  BlueprintSurfaceHigh: '#244162',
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
  const primaryHex = ColorHexCodec.normalizeHex(scheme.primaryHex, '#2F5D8A');
  const secondaryHex = ColorHexCodec.normalizeHex(scheme.secondaryHex, '#5E8FB9');
  const accentHex = ColorHexCodec.normalizeHex(scheme.accentHex, '#F5832B');
  const bgHex = ColorHexCodec.normalizeHex(
    scheme.backgroundHex,
    scheme.isDark ? '#0B1630' : '#162C47'
  );
  const surfaceHex = ColorHexCodec.normalizeHex(
    scheme.surfaceHex,
    scheme.isDark ? '#1B3657' : '#24486F'
  );
  const textPrimaryHex = ColorHexCodec.normalizeHex(
    scheme.textPrimaryHex,
    scheme.isDark ? '#FFFFFF' : '#1D2B3A'
  );
  const textMutedHex = ColorHexCodec.normalizeHex(
    scheme.textMutedHex,
    scheme.isDark ? '#CDE3F5' : '#4A4A4A'
  );
  const outlineHex = ColorHexCodec.normalizeHex(scheme.outlineHex, secondaryHex);

  const primaryDeepHex = ColorHexCodec.darkenHex(primaryHex, 0.28);
  const accentSecondaryHex = ColorHexCodec.lightenHex(accentHex, 0.25);
  const surfaceVariantHex = ColorHexCodec.blendHex(surfaceHex, bgHex, 0.38);
  const surfaceHighHex = ColorHexCodec.blendHex(
    surfaceHex,
    secondaryHex,
    scheme.isDark ? 0.26 : 0.24
  );

  const brandHighlight = scheme.isDark
    ? ColorHexCodec.relativeLuminance(secondaryHex) < 0.35
      ? ColorHexCodec.lightenHex(secondaryHex, 0.45)
      : secondaryHex
    : ColorHexCodec.relativeLuminance(primaryHex) > 0.65
      ? primaryDeepHex
      : primaryHex;

  const headerIsLight = ColorHexCodec.relativeLuminance(primaryHex) > 0.68;
  const headerText = headerIsLight ? BrandColors.SlateInk : BrandColors.CleanWhite;
  const headerMuted = headerIsLight
    ? BrandColors.Charcoal
    : ColorHexCodec.lightenHex(secondaryHex, 0.52);

  const cardAlpha = Math.max(42, Math.min(72, scheme.cardOpacityPct - 18)) / 100;
  const navAlpha = Math.max(50, Math.min(74, scheme.navOpacityPct - 14)) / 100;
  const subAlpha = Math.max(0.32, Math.min(0.56, cardAlpha - 0.16));
  const inputAlpha = Math.max(0.28, Math.min(0.46, cardAlpha - 0.22));

  const backdropGradientCss = `linear-gradient(180deg, ${alpha(bgHex, 0.12)}, ${alpha(primaryDeepHex, 0.08)}, ${alpha(bgHex, 0.22)})`;

  const headerGradientCss = `linear-gradient(90deg, ${alpha(primaryDeepHex, Math.min(0.72, navAlpha))}, ${alpha(primaryHex, Math.min(0.68, navAlpha))}, ${alpha(secondaryHex, Math.min(0.62, navAlpha))})`;

  const cardGradientCss = `linear-gradient(180deg, ${alpha(surfaceHex, cardAlpha)}, ${alpha(surfaceVariantHex, Math.max(0.42, cardAlpha - 0.05))}, ${alpha(secondaryHex, Math.max(0.36, cardAlpha - 0.12))})`;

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
    outline: alpha(outlineHex, 0.52),
    outlineSubtle: alpha(outlineHex, 0.28),
    danger: scheme.isDark ? '#F87171' : '#C23B36',
    dangerBg: scheme.isDark ? 'rgba(127, 29, 29, 0.48)' : 'rgba(252, 234, 234, 0.45)',
    warning: scheme.isDark ? BrandColors.WarmYellow : '#9E5A14',
    warningContainer: scheme.isDark
      ? alpha(BrandColors.AccentOrangeContainer, 0.55)
      : alpha(BrandColors.WarmYellow, 0.32),
    success: scheme.isDark ? '#6EE7B7' : '#5A7744',
    woodAccent: BrandColors.WoodBrown,
    headerText,
    headerMuted,
    onAccentContainer: BrandColors.CleanWhite,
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

  switch (settings.themePreset) {
    case AppThemePreset.HOUSE_DR_STUDIO:
      return {
        isDark: true,
        bg: '#0B1630',
        surface: '#1C395B',
        surfaceVariant: '#132842',
        surfaceHigh: '#29507A',
        primary: BrandColors.SlateBlue,
        primaryDeep: BrandColors.SlateBlueDeep,
        accent,
        accentSecondary: accentSec,
        brandHighlight: '#94C1D9',
        textPrimary: BrandColors.CleanWhite,
        textMuted: BrandColors.SkyBlue,
        outline: alpha('#94C1D9', 0.44),
        outlineSubtle: alpha('#94C1D9', 0.24),
        danger: '#F87171',
        dangerBg: 'rgba(127, 29, 29, 0.46)',
        warning: BrandColors.WarmYellow,
        warningContainer: alpha(BrandColors.AccentOrangeContainer, 0.52),
        success: '#6EE7B7',
        woodAccent: BrandColors.WoodBrown,
        headerText: BrandColors.CleanWhite,
        headerMuted: BrandColors.SkyBlue,
        onAccentContainer: BrandColors.CleanWhite,
        backdropGradientCss: `linear-gradient(180deg, ${alpha('#0B1630', 0.1)}, ${alpha('#0B1630', 0.05)}, ${alpha('#0B1630', 0.2)})`,
        headerGradientCss: `linear-gradient(90deg, ${alpha(BrandColors.SlateBlueDeep, 0.72)}, ${alpha(BrandColors.SlateBlue, 0.68)}, ${alpha(BrandColors.SteelBlue, 0.62)})`,
        cardGradientCss: `linear-gradient(180deg, ${alpha(BrandColors.SlateBlueDeep, 0.64)}, ${alpha(BrandColors.SlateBlue, 0.58)}, ${alpha(BrandColors.SteelBlue, 0.48)})`,
        navBarAlpha: 0.72,
        subCardAlpha: 0.42,
        inputAlpha: 0.38,
      };

    case AppThemePreset.BLUEPRINT_NAVY:
      return {
        isDark: true,
        bg: BrandColors.BlueprintBg,
        surface: BrandColors.BlueprintSurface,
        surfaceVariant: BrandColors.BlueprintSurfaceVariant,
        surfaceHigh: BrandColors.BlueprintSurfaceHigh,
        primary: BrandColors.SlateBlue,
        primaryDeep: BrandColors.SlateBlueDeep,
        accent,
        accentSecondary: accentSec,
        brandHighlight: BrandColors.SkyBlue,
        textPrimary: BrandColors.CleanWhite,
        textMuted: BrandColors.SkyBlue,
        outline: alpha(BrandColors.SteelBlue, 0.52),
        outlineSubtle: alpha(BrandColors.SteelBlue, 0.28),
        danger: '#F87171',
        dangerBg: 'rgba(127, 29, 29, 0.46)',
        warning: BrandColors.WarmYellow,
        warningContainer: alpha(BrandColors.AccentOrangeContainer, 0.52),
        success: '#6EE7B7',
        woodAccent: BrandColors.WoodBrown,
        headerText: BrandColors.CleanWhite,
        headerMuted: BrandColors.SkyBlue,
        onAccentContainer: BrandColors.CleanWhite,
        backdropGradientCss: `linear-gradient(180deg, ${alpha(BrandColors.BlueprintBg, 0.12)}, ${alpha(BrandColors.SlateBlueDeep, 0.08)}, ${alpha(BrandColors.BlueprintBg, 0.22)})`,
        headerGradientCss: `linear-gradient(90deg, ${alpha(BrandColors.SlateBlueDeep, 0.72)}, ${alpha(BrandColors.BlueprintSurface, 0.68)}, ${alpha(BrandColors.SlateBlue, 0.62)})`,
        cardGradientCss: `linear-gradient(180deg, ${alpha(BrandColors.BlueprintSurface, 0.62)}, ${alpha(BrandColors.BlueprintBg, 0.58)}, ${alpha(BrandColors.SteelBlue, 0.44)})`,
        navBarAlpha: 0.72,
        subCardAlpha: 0.42,
        inputAlpha: 0.38,
      };

    case AppThemePreset.MIDNIGHT_SLATE:
      return {
        isDark: true,
        bg: '#141921',
        surface: '#242B35',
        surfaceVariant: '#1B212A',
        surfaceHigh: '#323B48',
        primary: BrandColors.SlateBlue,
        primaryDeep: BrandColors.SlateBlueDeep,
        accent,
        accentSecondary: accentSec,
        brandHighlight: BrandColors.SkyBlue,
        textPrimary: BrandColors.CleanWhite,
        textMuted: '#C5CCD6',
        outline: alpha(BrandColors.SteelBlue, 0.48),
        outlineSubtle: alpha(BrandColors.SteelBlue, 0.28),
        danger: '#F87171',
        dangerBg: 'rgba(127, 29, 29, 0.46)',
        warning: BrandColors.WarmYellow,
        warningContainer: 'rgba(66, 49, 26, 0.52)',
        success: '#6EE7B7',
        woodAccent: BrandColors.WoodBrown,
        headerText: BrandColors.CleanWhite,
        headerMuted: BrandColors.SkyBlue,
        onAccentContainer: BrandColors.CleanWhite,
        backdropGradientCss: `linear-gradient(180deg, ${alpha('#141921', 0.14)}, ${alpha('#1D2229', 0.08)}, ${alpha('#141921', 0.22)})`,
        headerGradientCss: `linear-gradient(90deg, ${alpha('#252C36', 0.72)}, ${alpha(BrandColors.SlateBlueDeep, 0.68)}, ${alpha('#2C3643', 0.62)})`,
        cardGradientCss: `linear-gradient(180deg, ${alpha('#2A313B', 0.62)}, ${alpha('#222830', 0.58)}, ${alpha(BrandColors.SteelBlue, 0.42)})`,
        navBarAlpha: 0.72,
        subCardAlpha: 0.42,
        inputAlpha: 0.38,
      };

    case AppThemePreset.WORKSHOP_PINE:
      return {
        isDark: true,
        bg: '#131D19',
        surface: '#21312A',
        surfaceVariant: '#18241F',
        surfaceHigh: '#2F4238',
        primary: '#5D7A4A',
        primaryDeep: '#486138',
        accent,
        accentSecondary: accentSec,
        brandHighlight: BrandColors.SageGreen,
        textPrimary: BrandColors.CleanWhite,
        textMuted: '#D2DEC8',
        outline: alpha(BrandColors.SageGreen, 0.5),
        outlineSubtle: alpha(BrandColors.SageGreen, 0.28),
        danger: '#F87171',
        dangerBg: 'rgba(127, 29, 29, 0.46)',
        warning: BrandColors.WarmYellow,
        warningContainer: 'rgba(71, 52, 27, 0.52)',
        success: '#6EE7B7',
        woodAccent: BrandColors.WoodBrown,
        headerText: BrandColors.CleanWhite,
        headerMuted: '#D7E6CC',
        onAccentContainer: BrandColors.CleanWhite,
        backdropGradientCss: `linear-gradient(180deg, ${alpha('#131D19', 0.14)}, ${alpha('#1A2420', 0.08)}, ${alpha('#131D19', 0.22)})`,
        headerGradientCss: `linear-gradient(90deg, ${alpha('#213028', 0.72)}, ${alpha('#344936', 0.68)}, ${alpha('#27392E', 0.62)})`,
        cardGradientCss: `linear-gradient(180deg, ${alpha('#25352E', 0.62)}, ${alpha('#1E2B25', 0.58)}, ${alpha(BrandColors.SageGreen, 0.42)})`,
        navBarAlpha: 0.72,
        subCardAlpha: 0.42,
        inputAlpha: 0.38,
      };
  }
}
