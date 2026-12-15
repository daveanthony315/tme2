import {
  APP_THEME_PRESET_META,
  AppSettings,
  ColorHexCodec,
  CustomColorScheme,
  HeroBackdropChoice,
  PdfColorTheme,
  ThemeBundleOverride,
  captureThemeBundle,
  createStarterSchemeFromSettings,
  getActiveCustomScheme,
} from '../types/models';
import { compressImageFileToDataUrl, sanitizeCustomColorScheme } from './codec';

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((v) => v.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()
  );
}

function rgbSaturation(r: number, g: number, b: number): number {
  const max = Math.max(r, g, b) / 255;
  const min = Math.min(r, g, b) / 255;
  if (max === min) return 0;
  const l = (max + min) / 2;
  return (max - min) / (1 - Math.abs(2 * l - 1));
}

function rgbLuminance(r: number, g: number, b: number): number {
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
}

/**
 * Extracts a cohesive, accessible UI theme palette directly from any uploaded artwork or photo.
 * Compresses the image so it embeds cleanly as the uploaded theme's backdrop.
 */
export async function extractThemeFromImageFile(
  file: File
): Promise<{ scheme: CustomColorScheme; bundle: ThemeBundleOverride }> {
  const dataUrl = await compressImageFileToDataUrl(file, 1400, false);

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Could not decode uploaded theme image.'));
    el.src = dataUrl;
  });

  const sampleSize = 48;
  const canvas = document.createElement('canvas');
  canvas.width = sampleSize;
  canvas.height = sampleSize;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Browser canvas is unavailable.');
  }
  ctx.drawImage(img, 0, 0, sampleSize, sampleSize);
  const { data } = ctx.getImageData(0, 0, sampleSize, sampleSize);

  let totalLum = 0;
  let pixelCount = 0;
  let rSum = 0;
  let gSum = 0;
  let bSum = 0;

  // Track best saturated accent candidate and best deep/primary color candidate
  let bestAccent = { r: 217, g: 106, b: 22, score: -1 };
  let bestPrimary = { r: 27, g: 54, b: 93, score: -1 };

  for (let i = 0; i < data.length; i += 4) {
    const a = data[i + 3];
    if (a < 180) continue;
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const lum = rgbLuminance(r, g, b);
    const sat = rgbSaturation(r, g, b);

    totalLum += lum;
    rSum += r;
    gSum += g;
    bSum += b;
    pixelCount += 1;

    // Vibrant mid-luminance accent score
    const accentScore = sat * (1 - Math.abs(lum - 0.5) * 1.3);
    if (sat > 0.25 && lum > 0.16 && lum < 0.82 && accentScore > bestAccent.score) {
      bestAccent = { r, g, b, score: accentScore };
    }

    // Rich structural primary score (prefers darker/medium saturated tones)
    const primaryScore = (sat * 0.8 + 0.25) * (1 - Math.abs(lum - 0.3) * 1.4);
    if (lum > 0.08 && lum < 0.55 && primaryScore > bestPrimary.score) {
      bestPrimary = { r, g, b, score: primaryScore };
    }
  }

  const avgLum = pixelCount > 0 ? totalLum / pixelCount : 0.35;
  const avgHex =
    pixelCount > 0 ? rgbToHex(rSum / pixelCount, gSum / pixelCount, bSum / pixelCount) : '#142746';
  const isDark = avgLum < 0.56;

  const rawPrimary = rgbToHex(bestPrimary.r, bestPrimary.g, bestPrimary.b);
  const rawAccent = rgbToHex(bestAccent.r, bestAccent.g, bestAccent.b);

  const primaryHex = isDark
    ? ColorHexCodec.relativeLuminance(rawPrimary) < 0.07
      ? ColorHexCodec.lightenHex(rawPrimary, 0.24)
      : rawPrimary
    : ColorHexCodec.darkenHex(rawPrimary, 0.15);

  const secondaryHex = isDark
    ? ColorHexCodec.lightenHex(primaryHex, 0.35)
    : ColorHexCodec.lightenHex(primaryHex, 0.24);

  const accentHex =
    ColorHexCodec.relativeLuminance(rawAccent) > 0.72
      ? ColorHexCodec.darkenHex(rawAccent, 0.22)
      : rawAccent;

  const backgroundHex = isDark
    ? ColorHexCodec.darkenHex(ColorHexCodec.blendHex(avgHex, primaryHex, 0.5), 0.62)
    : ColorHexCodec.lightenHex(ColorHexCodec.blendHex(avgHex, '#F2F6FA', 0.72), 0.28);

  const surfaceHex = isDark
    ? ColorHexCodec.darkenHex(ColorHexCodec.blendHex(avgHex, primaryHex, 0.55), 0.38)
    : '#FFFFFF';

  const outlineHex = isDark
    ? ColorHexCodec.lightenHex(surfaceHex, 0.22)
    : ColorHexCodec.blendHex(primaryHex, '#B4C6D9', 0.62);

  const baseName = file.name
    .replace(/\.[^.]+$/, '')
    .replace(/[_-]+/g, ' ')
    .trim()
    .slice(0, 32);

  const id = `uploaded_${Date.now()}`;
  const scheme: CustomColorScheme = {
    id,
    name: baseName || `Uploaded Theme`,
    isDark,
    primaryHex,
    secondaryHex,
    accentHex,
    backgroundHex,
    surfaceHex,
    textPrimaryHex: isDark ? '#FFFFFF' : '#0F223D',
    textMutedHex: isDark ? '#DCE8F5' : '#466180',
    outlineHex,
    cardOpacityPct: isDark ? 78 : 92,
    navOpacityPct: isDark ? 92 : 95,
    uploadedBackdropPath: dataUrl,
  };

  const bundle: ThemeBundleOverride = {
    showBlueprintBackdrop: true,
    heroBackdropChoice: HeroBackdropChoice.CUSTOM,
    customBackdropPath: dataUrl,
    backdropOpacityPct: 68,
    pdfColorTheme: PdfColorTheme.MATCH_ACTIVE_THEME,
  };

  return { scheme, bundle };
}

export interface PortableThemePackage {
  format: 'thdr-theme-package-v1';
  exportedAt: string;
  scheme: CustomColorScheme;
  bundle: ThemeBundleOverride;
}

export function exportActiveThemePackage(settings: AppSettings): {
  filename: string;
  json: string;
  themeName: string;
} {
  const activeCustom = getActiveCustomScheme(settings);
  const presetMeta = APP_THEME_PRESET_META[settings.themePreset];
  const themeName = activeCustom?.name || presetMeta?.label || 'Custom Theme';
  const scheme: CustomColorScheme =
    activeCustom ??
    createStarterSchemeFromSettings(settings, `exported_${Date.now()}`, themeName);
  const bundle = captureThemeBundle(settings);

  const pkg: PortableThemePackage = {
    format: 'thdr-theme-package-v1',
    exportedAt: new Date().toISOString(),
    scheme: {
      ...scheme,
      uploadedBackdropPath:
        bundle.heroBackdropChoice === HeroBackdropChoice.CUSTOM && bundle.customBackdropPath
          ? bundle.customBackdropPath
          : scheme.uploadedBackdropPath,
    },
    bundle,
  };

  const slug = themeName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'theme';
  return {
    filename: `${slug}-theme.json`,
    json: JSON.stringify(pkg, null, 2),
    themeName,
  };
}

export function parseUploadedThemeJson(text: string): {
  scheme: CustomColorScheme;
  bundle: ThemeBundleOverride;
} {
  const raw = JSON.parse(text);
  const id = `uploaded_${Date.now()}`;

  if (raw && typeof raw === 'object' && raw.format === 'thdr-theme-package-v1' && raw.scheme) {
    const cleanScheme = sanitizeCustomColorScheme(raw.scheme, id);
    const rawBundle: ThemeBundleOverride =
      raw.bundle && typeof raw.bundle === 'object' ? raw.bundle : {};
    const uploadedBackdrop =
      typeof raw.scheme.uploadedBackdropPath === 'string'
        ? raw.scheme.uploadedBackdropPath
        : typeof rawBundle.customBackdropPath === 'string'
          ? rawBundle.customBackdropPath
          : undefined;
    return {
      scheme: {
        ...cleanScheme,
        id,
        uploadedBackdropPath: uploadedBackdrop,
      },
      bundle: {
        ...rawBundle,
        pdfColorTheme: rawBundle.pdfColorTheme ?? PdfColorTheme.MATCH_ACTIVE_THEME,
      },
    };
  }

  // Fallback: legacy CustomColorScheme JSON file
  const cleanScheme = sanitizeCustomColorScheme(raw, id);
  const uploadedBackdrop =
    typeof raw?.uploadedBackdropPath === 'string' ? raw.uploadedBackdropPath : undefined;
  return {
    scheme: {
      ...cleanScheme,
      id,
      uploadedBackdropPath: uploadedBackdrop,
    },
    bundle: {
      pdfColorTheme: PdfColorTheme.MATCH_ACTIVE_THEME,
      ...(uploadedBackdrop
        ? {
            showBlueprintBackdrop: true,
            heroBackdropChoice: HeroBackdropChoice.CUSTOM,
            customBackdropPath: uploadedBackdrop,
          }
        : {}),
    },
  };
}
