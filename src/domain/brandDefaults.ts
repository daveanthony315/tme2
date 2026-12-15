// Official House DR brand & artwork assets verified on disk under /public/assets/
export const DEFAULT_BRAND_HERO_HEADER = '/assets/branding/hero_header_framed.webp';

export const DEFAULT_BRAND_PDF_HEADER = '/assets/branding/house_dr_pdf_header_flat_2d.jpg';

export const DEFAULT_BRAND_BACKGROUND = '/assets/branding/blueprint_nightfall_bg.webp';

export const DEFAULT_BRAND_LOGO = '/assets/branding/thdr_brand_logo.png';

export const DEFAULT_BRAND_EMBLEM = '/assets/branding/thdr_logo.png';

export const DEFAULT_BRAND_MASCOT = '/assets/branding/thdr_mascot_avatar.png';

export const ARCHITECT_REDLINE_BACKDROP =
  '/assets/aistudio/Gemini_Generated_Image_z0mvxkz0mvxkz0mv_34fce092.jpeg';

export const ARCHITECT_REDLINE_MASCOT =
  '/assets/aistudio/Gemini_Generated_Image_xsf8l3xsf8l3xsf8_452de833.jpeg';

const REMOVED_LEGACY_AISTUDIO_ASSETS = new Set([
  '/assets/aistudio/Blue_logo-4__2__8b75d087.png',
  '/assets/aistudio/NB__2__53c432df.png',
  '/assets/aistudio/House_DR_Avatar_Transparent_7a67ed04.png',
  '/assets/aistudio/Untitled_-_November_29__2026_at_20.22.46-7_d59aa949.png',
  '/assets/aistudio/Blueprint_Nightfall__Warmly_Lit_Craftsman_Home_a2e7700b.png',
  '/assets/aistudio/house-dr-hero-header.jpg',
  '/assets/aistudio/house-dr-pdf-header.jpg',
  '/assets/branding/house_dr_hero_header.jpg',
]);

/**
 * Returns a valid brand image URL, falling back automatically when a saved profile
 * is empty or still references a removed legacy /assets/aistudio/*.png path.
 */
export function resolveSafeBrandAssetUrl(
  customUrl: string | undefined | null,
  fallbackUrl: string
): string {
  const trimmed = (customUrl ?? '').trim();
  if (!trimmed || REMOVED_LEGACY_AISTUDIO_ASSETS.has(trimmed)) {
    return fallbackUrl;
  }
  return trimmed;
}
