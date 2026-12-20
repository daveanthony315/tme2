import React, { useState } from 'react';
import {
  Building2,
  Calculator,
  ChevronDown,
  ChevronUp,
  Eye,
  FileText,
  Globe,
  Hammer,
  Image as ImageIcon,
  LayoutGrid,
  MapPin,
  Smartphone,
  Sparkles,
  Tag,
  Users,
} from 'lucide-react';
import {
  AppSettings,
  BACKGROUND_STYLE_META,
  BackgroundStyle,
  ColorHexCodec,
  HeroMascotPosition,
  PdfLogoMode,
} from '../types/models';
import { PublicProfileData } from '../types/cloudModels';
import { getElectricTabStyle, ThdrPalette } from '../theme/palette';
import {
  resolveBackdropSrc,
  resolveBrandLogoSrc,
  resolveHeaderEmblemSrc,
  resolveMascotSrc,
} from './CommonComponents';
import {
  DEFAULT_BRAND_BACKGROUND,
  DEFAULT_BRAND_HERO_HEADER,
  DEFAULT_BRAND_PDF_HEADER,
  resolveSafeBrandAssetUrl,
} from '../domain/brandDefaults';
import { resolvePdfPalette } from '../domain/printHelper';

export type PreviewSurface = 'field_app' | 'website' | 'pdf';

export type PreviewHighlightSlot =
  | 'none'
  | 'header_emblem'
  | 'brand_logo'
  | 'mascot'
  | 'backdrop'
  | 'theme_colors'
  | 'company_info'
  | 'pdf_header'
  | 'pdf_theme'
  | 'pdf_sections';

interface LiveSettingsPreviewCardProps {
  draft: AppSettings;
  palette: ThdrPalette;
  publicProfile?: PublicProfileData;
  surface: PreviewSurface;
  onChangeSurface: (surface: PreviewSurface) => void;
  highlightedSlot?: PreviewHighlightSlot;
  hasUnsaved?: boolean;
  onSelectCallout?: (slot: PreviewHighlightSlot) => void;
}

const HIGHLIGHT_LABELS: Record<PreviewHighlightSlot, string> = {
  none: 'Live Preview',
  header_emblem: 'Top Header Emblem',
  brand_logo: 'Home Hero Brand Logo',
  mascot: 'Mascot Artwork & Position',
  backdrop: 'Backdrop Scene & Opacity',
  theme_colors: 'Theme, Cards & Accent Colors',
  company_info: 'Company Name & Contact Info',
  pdf_header: 'PDF Header Banner & Logo',
  pdf_theme: 'PDF Color Theme & Accent',
  pdf_sections: 'PDF Sections & Signatures',
};

const PlacementTag: React.FC<{
  label: string;
  active?: boolean;
  onClick?: () => void;
  className?: string;
}> = ({ label, active, onClick, className = '' }) => (
  <button
    type="button"
    onClick={onClick}
    className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wide shadow-md transition-all cursor-pointer ${
      active
        ? 'bg-[#0078FF] text-white ring-2 ring-white scale-105'
        : 'bg-slate-950/90 text-sky-300 border border-sky-400/50 hover:bg-[#0078FF] hover:text-white'
    } ${className}`}
  >
    <MapPin className="h-2.5 w-2.5 shrink-0" />
    <span>{label}</span>
  </button>
);

export const LiveSettingsPreviewCard: React.FC<LiveSettingsPreviewCardProps> = ({
  draft,
  palette,
  publicProfile,
  surface,
  onChangeSurface,
  highlightedSlot = 'none',
  hasUnsaved = false,
  onSelectCallout,
}) => {
  const [showLabels, setShowLabels] = useState(true);
  const [mobileExpanded, setMobileExpanded] = useState(true);

  const emblemSrc = resolveHeaderEmblemSrc(draft);
  const brandSrc = resolveBrandLogoSrc(draft);
  const mascotSrc = resolveMascotSrc(draft);
  const backdropSrc = resolveBackdropSrc(draft);
  const pdfPal = resolvePdfPalette(draft);

  const companyName = draft.companyName.trim() || 'The House DR Home Improvement';
  const companyTagline = draft.companyTagline.trim() || 'HOUSE DR · INTERIOR / EXTERIOR';
  const companyPhone = draft.companyPhone.trim() || publicProfile?.phoneDisplay || '315-794-1702';

  const websiteHeroBanner = resolveSafeBrandAssetUrl(
    publicProfile?.wideLogoUrl,
    DEFAULT_BRAND_HERO_HEADER
  );
  const websiteBackdrop = resolveSafeBrandAssetUrl(
    publicProfile?.heroPhotoUrl,
    backdropSrc || DEFAULT_BRAND_BACKGROUND
  );

  const pdfHeaderImage =
    draft.pdfLogoMode === PdfLogoMode.CUSTOM_PDF_IMAGE && draft.customPdfLogoPath
      ? draft.customPdfLogoPath
      : draft.pdfLogoMode === PdfLogoMode.LOCKUP_ONLY && brandSrc
        ? brandSrc
        : draft.pdfLogoMode === PdfLogoMode.EMBLEM_ONLY && emblemSrc
          ? emblemSrc
          : DEFAULT_BRAND_PDF_HEADER;

  const isSlot = (slot: PreviewHighlightSlot) => highlightedSlot === slot;
  const ringStyle = (slot: PreviewHighlightSlot): React.CSSProperties =>
    isSlot(slot)
      ? {
          outline: '2px solid #0078FF',
          outlineOffset: '2px',
          boxShadow: '0 0 0 4px rgba(255, 138, 36, 0.28)',
        }
      : {};

  return (
    <div
      className="rounded-2xl overflow-hidden shadow-xl transition-all"
      style={{
        backgroundColor: ColorHexCodec.hexWithAlpha(palette.surface, 0.92),
        border: `1.5px solid ${hasUnsaved ? palette.accent : palette.outline}`,
      }}
    >
      {/* Preview Top Bar */}
      <div
        className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 border-b"
        style={{
          backgroundColor: ColorHexCodec.hexWithAlpha(palette.bg, 0.72),
          borderColor: palette.outlineSubtle,
        }}
      >
        <div className="flex items-center gap-2 min-w-0">
          <span
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg"
            style={{
              backgroundColor: ColorHexCodec.hexWithAlpha(palette.accent, 0.2),
              color: palette.accent,
            }}
          >
            <Eye className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-extrabold tracking-tight" style={{ color: palette.textPrimary }}>
                Live Preview Screenshot
              </span>
              <span
                className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[9px] font-black uppercase"
                style={{
                  backgroundColor: ColorHexCodec.hexWithAlpha(
                    hasUnsaved ? palette.accent : palette.success,
                    0.2
                  ),
                  color: hasUnsaved ? palette.accent : palette.success,
                }}
              >
                <span className="h-1.5 w-1.5 rounded-full bg-current animate-pulse" />
                {hasUnsaved ? 'Live Draft' : 'Synced'}
              </span>
            </div>
            <div className="truncate text-[10px]" style={{ color: palette.textMuted }}>
              {highlightedSlot !== 'none'
                ? `Editing: ${HIGHLIGHT_LABELS[highlightedSlot]}`
                : 'Changes appear here in real time'}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowLabels((v) => !v)}
            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-bold transition-colors cursor-pointer"
            style={{
              backgroundColor: showLabels
                ? ColorHexCodec.hexWithAlpha(palette.primary, 0.28)
                : ColorHexCodec.hexWithAlpha(palette.surfaceVariant, 0.7),
              color: showLabels ? palette.brandHighlight : palette.textMuted,
              border: `1px solid ${showLabels ? palette.primary : palette.outlineSubtle}`,
            }}
            title="Toggle placement callout tags"
          >
            <Tag className="h-3 w-3" />
            <span>{showLabels ? 'Labels On' : 'Labels Off'}</span>
          </button>

          <button
            type="button"
            onClick={() => setMobileExpanded((v) => !v)}
            className="lg:hidden inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-bold cursor-pointer"
            style={{
              backgroundColor: ColorHexCodec.hexWithAlpha(palette.surfaceVariant, 0.8),
              color: palette.textPrimary,
              border: `1px solid ${palette.outlineSubtle}`,
            }}
          >
            <span>{mobileExpanded ? 'Hide' : 'Show'}</span>
            {mobileExpanded ? (
              <ChevronUp className="h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" />
            )}
          </button>
        </div>
      </div>

      {/* Collapsible Body on Mobile, Always Open on Desktop */}
      <div className={`${mobileExpanded ? 'block' : 'hidden lg:block'}`}>
        {/* Surface Switcher */}
        <div
          className="grid grid-cols-3 gap-1.5 px-3 py-2 border-b"
          style={{
            backgroundColor: ColorHexCodec.hexWithAlpha(palette.surfaceVariant, 0.45),
            borderColor: palette.outlineSubtle,
          }}
        >
          {(
            [
              { id: 'field_app', label: 'Field App', icon: Smartphone },
              { id: 'website', label: 'Website', icon: Globe },
              { id: 'pdf', label: 'PDF Sheet', icon: FileText },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = surface === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onChangeSurface(item.id)}
                className="flex items-center justify-center gap-1.5 rounded-xl border py-1.5 px-2 text-[11px] font-extrabold transition-all cursor-pointer"
                style={
                  active
                    ? getElectricTabStyle(palette)
                    : {
                        backgroundColor: ColorHexCodec.hexWithAlpha(palette.surface, 0.7),
                        color: palette.textMuted,
                        borderColor: palette.outlineSubtle,
                      }
                }
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* Viewport Screenshot Frame */}
        <div className="p-3">
          {/* 1. FIELD APP MINI-SCREENSHOT */}
          {surface === 'field_app' && (
            <div
              className="relative overflow-hidden rounded-xl border shadow-inner"
              style={{
                backgroundColor: palette.bg,
                borderColor: isSlot('theme_colors') || isSlot('backdrop')
                  ? '#0078FF'
                  : palette.outline,
                ...ringStyle('backdrop'),
              }}
            >
              {/* Live Blueprint / Photo Backdrop (Blueprint style only) */}
              {palette.backgroundStyle === BackgroundStyle.BLUEPRINT &&
                draft.showBlueprintBackdrop &&
                backdropSrc && (
                  <img
                    src={backdropSrc}
                    alt="Backdrop preview"
                    className="pointer-events-none absolute inset-0 h-full w-full object-cover"
                    style={{ opacity: Math.min(0.95, Math.max(0.05, draft.backdropOpacityPct / 100)) }}
                  />
                )}
              <div
                className="pointer-events-none absolute inset-0"
                style={{ background: palette.backdropGradientCss }}
              />
              {palette.backgroundStyle !== BackgroundStyle.SOLID &&
                palette.bgPatternCss !== 'none' && (
                  <div
                    className="pointer-events-none absolute inset-0"
                    style={{
                      backgroundImage: palette.bgPatternCss,
                      backgroundSize: palette.bgPatternSize,
                      backgroundRepeat: 'repeat',
                    }}
                  />
                )}

              <div className="relative z-10">
                {/* Simulated App Top Header Bar */}
                <div
                  className="relative flex items-center justify-between gap-2 px-3 py-2 border-b"
                  style={{
                    background: palette.headerGradientCss,
                    borderColor: palette.outline,
                    ...ringStyle('header_emblem'),
                  }}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    {emblemSrc ? (
                      <img
                        src={emblemSrc}
                        alt="Header Emblem"
                        className="h-7 w-7 shrink-0 rounded-md object-contain bg-slate-950/30 p-0.5"
                      />
                    ) : (
                      <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-white/10 text-[9px] font-bold text-white/60">
                        OFF
                      </div>
                    )}
                    <div className="min-w-0" style={ringStyle('company_info')}>
                      <div
                        className="truncate text-[11px] font-extrabold leading-tight"
                        style={{ color: palette.headerText }}
                      >
                        {companyName}
                      </div>
                      <div
                        className="truncate text-[8px] font-semibold uppercase tracking-wider"
                        style={{ color: palette.headerMuted }}
                      >
                        {companyTagline}
                      </div>
                    </div>
                  </div>
                  <div
                    className="shrink-0 rounded-md px-2 py-0.5 text-[9px] font-black text-white"
                    style={{ backgroundColor: palette.accent }}
                  >
                    + Estimate
                  </div>
                </div>

                {showLabels && (
                  <div className="flex flex-wrap items-center justify-between gap-1 px-2.5 pt-1.5">
                    <PlacementTag
                      label="1. Top Header Emblem"
                      active={isSlot('header_emblem')}
                      onClick={() => onSelectCallout?.('header_emblem')}
                    />
                    <PlacementTag
                      label={`4. ${BACKGROUND_STYLE_META[palette.backgroundStyle].label}`}
                      active={isSlot('backdrop')}
                      onClick={() => onSelectCallout?.('backdrop')}
                    />
                  </div>
                )}

                {/* Simulated Home Hero Banner */}
                <div className="p-2.5 space-y-2.5">
                  {draft.showHomeHeroBanner ? (
                    <div
                      className="relative rounded-xl p-2.5 backdrop-blur-md transition-all"
                      style={{
                        background: palette.cardGradientCss,
                        border: `1px solid ${palette.outline}`,
                        ...ringStyle('brand_logo'),
                      }}
                    >
                      <div
                        className={`flex items-center gap-2.5 ${
                          draft.homeMascotPosition === HeroMascotPosition.LEFT
                            ? 'flex-row-reverse justify-end'
                            : 'justify-between'
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          {brandSrc && (
                            <img
                              src={brandSrc}
                              alt="Hero Brand Logo"
                              className="h-8 max-w-[130px] object-contain"
                            />
                          )}
                          <div
                            className="mt-1 truncate text-[10px] font-bold"
                            style={{ color: palette.textPrimary }}
                          >
                            Field Operations Command Center
                          </div>
                          <div className="truncate text-[9px]" style={{ color: palette.textMuted }}>
                            {companyPhone}
                          </div>
                        </div>

                        {mascotSrc && draft.homeMascotPosition !== HeroMascotPosition.HIDDEN && (
                          <div
                            className="shrink-0 rounded-lg p-1"
                            style={ringStyle('mascot')}
                          >
                            <img
                              src={mascotSrc}
                              alt="Mascot"
                              className="h-12 w-12 object-contain drop-shadow"
                            />
                          </div>
                        )}
                      </div>

                      {showLabels && (
                        <div className="mt-2 flex flex-wrap gap-1">
                          <PlacementTag
                            label="2. Hero Brand Logo"
                            active={isSlot('brand_logo')}
                            onClick={() => onSelectCallout?.('brand_logo')}
                          />
                          <PlacementTag
                            label={
                              draft.homeMascotPosition === HeroMascotPosition.HIDDEN
                                ? '3. Mascot (Hidden)'
                                : '3. Mascot Slot'
                            }
                            active={isSlot('mascot')}
                            onClick={() => onSelectCallout?.('mascot')}
                          />
                        </div>
                      )}
                    </div>
                  ) : (
                    <div
                      className="rounded-xl border border-dashed px-3 py-2 text-center text-[10px] font-bold"
                      style={{
                        borderColor: palette.outlineSubtle,
                        color: palette.textMuted,
                        backgroundColor: ColorHexCodec.hexWithAlpha(palette.surface, 0.55),
                      }}
                    >
                      Home Hero Banner is toggled OFF
                    </div>
                  )}

                  {/* Simulated Symmetrical 2x2 Dashboard Tiles */}
                  <div
                    className="grid grid-cols-2 gap-2 rounded-xl p-1"
                    style={ringStyle('theme_colors')}
                  >
                    {[
                      { label: 'New Estimate', icon: Calculator, accent: true },
                      { label: 'Customers', icon: Users, accent: false },
                      { label: 'Price Book', icon: Hammer, accent: false },
                      { label: 'Website & Art', icon: Globe, accent: false },
                    ].map((tile) => {
                      const TileIcon = tile.icon;
                      return (
                        <div
                          key={tile.label}
                          className="rounded-xl p-2 backdrop-blur-md"
                          style={{
                            backgroundColor: ColorHexCodec.hexWithAlpha(palette.surface, 0.78),
                            border: `1px solid ${tile.accent ? palette.accent : palette.outlineSubtle}`,
                          }}
                        >
                          <div
                            className="flex h-6 w-6 items-center justify-center rounded-lg"
                            style={{
                              backgroundColor: ColorHexCodec.hexWithAlpha(
                                tile.accent ? palette.accent : palette.primary,
                                0.24
                              ),
                              color: tile.accent ? palette.accent : palette.brandHighlight,
                            }}
                          >
                            <TileIcon className="h-3.5 w-3.5" />
                          </div>
                          <div
                            className="mt-1.5 text-[10px] font-extrabold leading-tight"
                            style={{ color: palette.textPrimary }}
                          >
                            {tile.label}
                          </div>
                          <div
                            className="mt-0.5 text-[8px]"
                            style={{ color: palette.textMuted }}
                          >
                            Tap to open
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {showLabels && (
                    <div className="flex flex-wrap items-center justify-between gap-1">
                      <PlacementTag
                        label="5. Theme, Cards & Accent"
                        active={isSlot('theme_colors')}
                        onClick={() => onSelectCallout?.('theme_colors')}
                      />
                      <span className="text-[9px] font-bold" style={{ color: palette.textMuted }}>
                        Text scale: {draft.largeFieldText ? '1.12× Large' : '1.0× Standard'}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* 2. PUBLIC WEBSITE MINI-SCREENSHOT */}
          {surface === 'website' && (
            <div
              className="relative overflow-hidden rounded-xl border bg-[#061124] text-white shadow-inner"
              style={{ borderColor: palette.outline }}
            >
              {/* Simulated Website Top Navbar */}
              <div
                className="flex items-center justify-between gap-2 px-3 py-2 border-b border-sky-400/20"
                style={{
                  backgroundColor: ColorHexCodec.hexWithAlpha(palette.bg, 0.94),
                  ...ringStyle('header_emblem'),
                }}
              >
                <div className="flex items-center gap-1.5 min-w-0">
                  {emblemSrc && (
                    <img
                      src={emblemSrc}
                      alt="Website Emblem"
                      className="h-6 w-6 shrink-0 object-contain"
                    />
                  )}
                  <span className="truncate text-[10px] font-extrabold">{companyName}</span>
                </div>
                <div className="flex items-center gap-1 text-[8px] font-bold text-sky-200/80">
                  <span>Services</span>
                  <span>·</span>
                  <span>Gallery</span>
                  <span
                    className="rounded px-1.5 py-0.5 text-white font-black"
                    style={{ backgroundColor: palette.accent }}
                  >
                    Estimate
                  </span>
                </div>
              </div>

              {/* Simulated Website Hero */}
              <div
                className="relative overflow-hidden p-3"
                style={{ backgroundColor: palette.bg }}
              >
                {palette.backgroundStyle === BackgroundStyle.BLUEPRINT && (
                  <img
                    src={websiteBackdrop}
                    alt="Website Hero Backdrop"
                    className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-55"
                  />
                )}
                <div
                  className="pointer-events-none absolute inset-0"
                  style={{ background: palette.backdropGradientCss }}
                />
                {palette.backgroundStyle !== BackgroundStyle.SOLID &&
                  palette.bgPatternCss !== 'none' && (
                    <div
                      className="pointer-events-none absolute inset-0"
                      style={{
                        backgroundImage: palette.bgPatternCss,
                        backgroundSize: palette.bgPatternSize,
                        backgroundRepeat: 'repeat',
                      }}
                    />
                  )}

                <div className="relative z-10 space-y-2">
                  <div
                    className="overflow-hidden rounded-lg border border-sky-400/35 bg-[#08172E]/70"
                    style={ringStyle('brand_logo')}
                  >
                    <img
                      src={websiteHeroBanner}
                      alt="Website Hero Graphic"
                      className="block w-full h-24 object-contain bg-[#08172E]"
                    />
                  </div>

                  <div className="rounded-lg border border-white/15 bg-[#0B1F3B]/75 p-2.5 backdrop-blur-sm">
                    <div className="text-[11px] font-black leading-snug text-white">
                      {publicProfile?.heroHeadline || 'The Right Prescription for Your Home'}
                    </div>
                    <div className="mt-0.5 line-clamp-2 text-[9px] text-sky-100/80">
                      {publicProfile?.heroSubheadline ||
                        'Full-service interior and exterior remodeling with transparent estimates.'}
                    </div>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      <span
                        className="rounded-md px-2 py-1 text-[9px] font-black text-white"
                        style={{ backgroundColor: palette.primary }}
                      >
                        Explore Services
                      </span>
                      <span
                        className="rounded-md px-2 py-1 text-[9px] font-black text-white"
                        style={{ backgroundColor: palette.accent }}
                      >
                        Quick Calculator
                      </span>
                      <span className="rounded-md border border-sky-300/35 bg-white/10 px-2 py-1 text-[9px] font-bold text-white">
                        Get Estimate
                      </span>
                    </div>
                  </div>

                  {showLabels && (
                    <div className="flex flex-wrap gap-1">
                      <PlacementTag
                        label="Website Header"
                        active={isSlot('header_emblem')}
                        onClick={() => onSelectCallout?.('header_emblem')}
                      />
                      <PlacementTag
                        label="Hero Graphic"
                        active={isSlot('brand_logo')}
                        onClick={() => onSelectCallout?.('brand_logo')}
                      />
                      <PlacementTag
                        label="Hero Backdrop"
                        active={isSlot('backdrop')}
                        onClick={() => onSelectCallout?.('backdrop')}
                      />
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* 3. PDF DOCUMENT SHEET MINI-SCREENSHOT */}
          {surface === 'pdf' && (
            <div
              className="relative overflow-hidden rounded-xl border p-3 shadow-inner"
              style={{
                background: draft.pdfShowSplitBackdrop
                  ? `linear-gradient(to bottom, #F8FBFF 0%, #F8FBFF 54%, ${pdfPal.softGrayHex} 54%, ${pdfPal.softGrayHex} 100%)`
                  : '#FFFFFF',
                borderColor: pdfPal.steelHex,
                color: '#1D2B3A',
                ...ringStyle('pdf_theme'),
              }}
            >
              {/* Optional Corner Blueprint Pattern Accent */}
              {draft.pdfShowCornerPattern && (
                <div
                  className="pointer-events-none absolute top-0 right-0 h-14 w-14 opacity-20"
                  style={{
                    background: `radial-gradient(circle at top right, ${pdfPal.primaryHex}, transparent 72%)`,
                  }}
                />
              )}

              {/* PDF Header Banner */}
              {draft.pdfShowBrandBadge && draft.pdfLogoMode !== PdfLogoMode.HIDDEN ? (
                <div
                  className="relative mb-2 overflow-hidden rounded-lg border bg-[#08172E]"
                  style={{
                    borderColor: '#2A4E7D',
                    borderBottomWidth: 3,
                    borderBottomColor: pdfPal.accentHex,
                    ...ringStyle('pdf_header'),
                  }}
                >
                  <img
                    src={pdfHeaderImage}
                    alt="PDF Header Preview"
                    referrerPolicy="no-referrer"
                    className="block w-full h-24 object-contain object-center bg-[#08172E]"
                  />
                  {showLabels && (
                    <div className="absolute top-1.5 left-1.5">
                      <PlacementTag
                        label="PDF Header Logo"
                        active={isSlot('pdf_header')}
                        onClick={() => onSelectCallout?.('pdf_header')}
                      />
                    </div>
                  )}
                </div>
              ) : (
                <div className="mb-2 rounded-lg border border-dashed border-slate-300 bg-slate-50 px-2.5 py-2 text-center text-[10px] font-bold text-slate-500">
                  PDF Header Banner Hidden
                </div>
              )}

              {/* Title + Doc Number Bar */}
              <div
                className="flex items-center justify-between gap-2 rounded-lg border bg-white px-2.5 py-2"
                style={{ borderColor: pdfPal.steelHex }}
              >
                <div className="min-w-0">
                  <div className="truncate text-[10px] font-black uppercase text-[#0B1F3B]">
                    {draft.pdfCompanyTitleOverride.trim() || companyName}
                  </div>
                  <div className="text-[10px] font-extrabold" style={{ color: pdfPal.primaryHex }}>
                    {draft.pdfEstimateTitle || 'ESTIMATE'} / {draft.pdfProposalTitle || 'PROPOSAL'}
                  </div>
                </div>
                <div className="text-right text-[9px] shrink-0">
                  <div
                    className="ml-auto mb-1 h-1 w-9 rounded"
                    style={{ backgroundColor: pdfPal.accentHex }}
                  />
                  <div className="font-bold text-[#0B1F3B]">
                    {(draft.pdfDocNumberPrefix || 'THDR').toUpperCase()}-2026-001
                  </div>
                </div>
              </div>

              {/* Customer & Line Items Preview */}
              <div
                className="mt-2 rounded-lg border bg-white p-2 text-[9px]"
                style={{ borderColor: pdfPal.steelHex, ...ringStyle('pdf_sections') }}
              >
                {draft.pdfShowCustomerSection && (
                  <div
                    className="mb-1.5 rounded-full px-2 py-0.5 font-bold text-white"
                    style={{
                      backgroundColor: pdfPal.primaryHex,
                      borderLeft: `4px solid ${pdfPal.accentHex}`,
                    }}
                  >
                    {draft.pdfCustomerSectionTitle || 'Customer Information'}
                  </div>
                )}

                <div
                  className="flex justify-between font-bold py-1 border-b"
                  style={{ borderColor: pdfPal.skyHex }}
                >
                  <span>Scope / Line Item</span>
                  <span>Total</span>
                </div>
                <div className="flex justify-between py-1 text-slate-600">
                  <span>Kitchen — Drywall &amp; Painting</span>
                  <span className="font-bold text-slate-900">
                    {draft.currencySymbol || '$'}2,450.00
                  </span>
                </div>
                {draft.pdfShowMaterialsTable && (
                  <div className="mt-1 rounded bg-slate-50 px-2 py-1 text-[8px] font-semibold text-slate-600 border border-slate-200">
                    + Materials Takeoff Breakdown Table Included
                  </div>
                )}

                {(draft.includeSignatureBlockOnEstimate || draft.includeSignatureBlockOnProposal) && (
                  <div className="mt-2 grid grid-cols-2 gap-2 border-t border-slate-200 pt-1.5 text-[8px] text-slate-500">
                    <div>
                      <div className="h-3 border-b border-slate-400" />
                      <div className="mt-0.5 font-bold truncate">
                        {draft.pdfContractorSignatureLabel || 'Contractor Signature'}
                      </div>
                    </div>
                    <div>
                      <div className="h-3 border-b border-slate-400" />
                      <div className="mt-0.5 font-bold truncate">
                        {draft.pdfClientSignatureLabel || 'Client Approval'}
                      </div>
                    </div>
                  </div>
                )}

                {draft.pdfShowContactSection && (
                  <div className="mt-1.5 border-t border-slate-100 pt-1 text-center text-[8px] font-semibold text-slate-500">
                    {companyPhone} · {draft.companyEmail || 'estimates@thehousedrcny.com'}
                  </div>
                )}
              </div>

              {showLabels && (
                <div className="mt-2 flex flex-wrap gap-1">
                  <PlacementTag
                    label="PDF Accent & Theme"
                    active={isSlot('pdf_theme')}
                    onClick={() => onSelectCallout?.('pdf_theme')}
                  />
                  <PlacementTag
                    label="Sections & Signatures"
                    active={isSlot('pdf_sections')}
                    onClick={() => onSelectCallout?.('pdf_sections')}
                  />
                </div>
              )}
            </div>
          )}

          {/* Quick Interactive Legend Footer */}
          <div
            className="mt-2.5 flex items-center justify-between gap-2 rounded-xl px-2.5 py-1.5 text-[10px]"
            style={{
              backgroundColor: ColorHexCodec.hexWithAlpha(palette.surfaceVariant, 0.55),
              color: palette.textMuted,
            }}
          >
            <div className="flex items-center gap-1.5 min-w-0">
              <Sparkles className="h-3 w-3 shrink-0" style={{ color: palette.accent }} />
              <span className="truncate">
                Tap any label badge on the preview to jump to that control.
              </span>
            </div>
            <div className="hidden sm:flex items-center gap-1 shrink-0">
              <Building2 className="h-3 w-3" style={{ color: palette.brandHighlight }} />
              <LayoutGrid className="h-3 w-3" style={{ color: palette.brandHighlight }} />
              <ImageIcon className="h-3 w-3" style={{ color: palette.brandHighlight }} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
