// Official THDR Unified Architectural Blueprint Visual Assets (Master UI/UX Theme Package)
// Strictly 4-color architectural drafting identity: #0B1F3B, #0078FF, #E6E6E6, #FFFFFF
// Zero cartoon artwork and zero DR monogram embedded in background images.

import thdrHeroBlueprintImg from '../assets/images/thdr_hero_blueprint_1797492466572.jpg';
import thdrDashboardBackdropImg from '../assets/images/thdr_dashboard_backdrop_1797492470862.jpg';
import thdrAuthLoadingBgImg from '../assets/images/thdr_auth_loading_bg_1797492467674.jpg';
import thdrSteelPanelTextureImg from '../assets/images/thdr_steel_panel_texture_1797492467971.jpg';
import thdrPdfBlueprintHeaderImg from '../assets/images/thdr_pdf_blueprint_header_1797496843934.jpg';
import thdrLightSteelBlueprintImg from '../assets/images/thdr_light_steel_blueprint_1797496844564.jpg';

export const DEFAULT_BRAND_HERO_HEADER = thdrHeroBlueprintImg;

export const DEFAULT_BRAND_PDF_HEADER = thdrPdfBlueprintHeaderImg;

export const DEFAULT_BRAND_BACKGROUND = thdrDashboardBackdropImg;

export const DEFAULT_BRAND_AUTH_LOADING_BG = thdrAuthLoadingBgImg;

export const OPENING_LOADING_GIF_URL = '/assets/aistudio/opening_splash.webp';

export const DEFAULT_BRAND_STEEL_PANEL_TEXTURE = thdrSteelPanelTextureImg;

export const DEFAULT_BRAND_LOGO =
  '/assets/aistudio/Untitled_-_November_29__2026_at_20.22.46-5__4__6ff8dd43.png';

export const DEFAULT_BRAND_EMBLEM =
  '/assets/aistudio/1797719075129_25fa7421.jpg';

export const DEFAULT_BRAND_MASCOT =
  '/assets/aistudio/Untitled_-_December_07__2026_at_01.23.02_55bca174.png';

export const ARCHITECT_REDLINE_BACKDROP = thdrLightSteelBlueprintImg;

export const ARCHITECT_REDLINE_MASCOT = DEFAULT_BRAND_MASCOT;

const REMOVED_LEGACY_AISTUDIO_ASSETS = new Set([
  '/assets/aistudio/20261220_012713_99f7e8d0.gif',
  '/assets/aistudio/1796791270999_72ed6737.gif',
  '/assets/aistudio/1796791270999_72ed6737.gif?v=3',
  '/assets/aistudio/Untitled_-_November_29__2026_at_20.22.46-6__3__774c126a.png',
  '/assets/branding/thdr_brand_logo.png',
  '/assets/aistudio/Blue_logo-4__2__8b75d087.png',
  '/assets/aistudio/NB__2__53c432df.png',
  '/assets/aistudio/House_DR_Avatar_Transparent_7a67ed04.png',
  '/assets/aistudio/Untitled_-_November_29__2026_at_20.22.46-7_d59aa949.png',
  '/assets/aistudio/Website-3_62b96bb0.png',
  '/assets/aistudio/Blueprint_Nightfall__Warmly_Lit_Craftsman_Home_a2e7700b.png',
  '/assets/aistudio/Gemini_Generated_Image_z0mvxkz0mvxkz0mv_34fce092.jpeg',
  '/assets/aistudio/Gemini_Generated_Image_xsf8l3xsf8l3xsf8_452de833.jpeg',
  '/assets/aistudio/house-dr-hero-header.jpg',
  '/assets/aistudio/house-dr-pdf-header.jpg',
  '/assets/branding/house_dr_hero_header.jpg',
  '/assets/branding/house_dr_pdf_header_flat_2d.jpg',
  '/assets/branding/hero_header_framed.webp',
  '/assets/branding/blueprint_nightfall_bg.webp',
  '/assets/branding/field_loading.webp',
  '/assets/branding/thdr_mascot_avatar.png',
  '/assets/branding/thdr_logo.png',
]);

/**
 * Returns a valid brand image URL, upgrading legacy/superseded backdrop URLs
 * automatically to the latest approved THDR architectural blueprint asset.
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
