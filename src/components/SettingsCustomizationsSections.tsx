import React, { useRef } from 'react';
import { FileText, Image as ImageIcon, Trash2, Upload } from 'lucide-react';
import { useEstimator } from '../context/EstimatorContext';
import {
  SelectablePill,
  ThdrCard,
  ThdrSecondaryButton,
  ThdrSubCard,
  ThdrSwitchRow,
  ThdrTextField,
  resolveBrandLogoSrc,
  resolveHeaderEmblemSrc,
  resolveMascotSrc,
} from './CommonComponents';
import {
  AppSettings,
  BACKGROUND_STYLE_META,
  BRAND_LOGO_LABELS,
  BackgroundStyle,
  BrandLogoChoice,
  BrandingSlot,
  HEADER_EMBLEM_LABELS,
  HERO_BACKDROP_LABELS,
  HERO_MASCOT_POSITION_LABELS,
  HeaderEmblemChoice,
  HeroBackdropChoice,
  HeroMascotPosition,
  MASCOT_SLOT_LABELS,
  MascotSlotChoice,
  PDF_COLOR_THEME_META,
  PDF_LOGO_MODE_LABELS,
  PdfColorTheme,
  PdfLogoMode,
} from '../types/models';
import { resolveEffectiveBackgroundStyle } from '../theme/palette';
import { compressImageFileToDataUrl } from '../domain/codec';
import { resolvePdfPalette } from '../domain/printHelper';
import { DEFAULT_BRAND_PDF_HEADER } from '../domain/brandDefaults';
import type { PreviewHighlightSlot } from './LiveSettingsPreviewCard';

export const BrandingImagesStudioSection: React.FC<{
  draft: AppSettings;
  onChange: (patch: Partial<AppSettings>) => void;
  hideInlinePreview?: boolean;
  onHighlightSlot?: (slot: PreviewHighlightSlot) => void;
}> = ({ draft, onChange, hideInlinePreview = false, onHighlightSlot }) => {
  const { palette, showSnackbar } = useEstimator();
  const slotRef = useRef<BrandingSlot>(BrandingSlot.HEADER_EMBLEM);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const triggerUpload = (slot: BrandingSlot) => {
    slotRef.current = slot;
    fileInputRef.current?.click();
  };

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const preserveAlpha = slotRef.current !== BrandingSlot.HERO_BACKDROP;
      const dataUrl = await compressImageFileToDataUrl(
        file,
        preserveAlpha ? 960 : 1400,
        preserveAlpha
      );
      switch (slotRef.current) {
        case BrandingSlot.HEADER_EMBLEM:
          onChange({
            customHeaderEmblemPath: dataUrl,
            headerEmblemChoice: HeaderEmblemChoice.CUSTOM,
          });
          break;
        case BrandingSlot.BRAND_LOCKUP:
          onChange({
            customBrandLogoPath: dataUrl,
            brandLogoChoice: BrandLogoChoice.CUSTOM,
          });
          break;
        case BrandingSlot.HERO_BACKDROP:
          onChange({
            customBackdropPath: dataUrl,
            heroBackdropChoice: HeroBackdropChoice.CUSTOM,
            showBlueprintBackdrop: true,
          });
          break;
        case BrandingSlot.HOME_MASCOT:
          onChange({
            customMascotPath: dataUrl,
            mascotChoice: MascotSlotChoice.CUSTOM,
          });
          break;
        case BrandingSlot.PDF_LOGO:
          onChange({
            customPdfLogoPath: dataUrl,
            pdfLogoMode: PdfLogoMode.CUSTOM_PDF_IMAGE,
          });
          break;
      }
      showSnackbar('Uploaded custom branding image');
    } catch {
      showSnackbar('Could not process selected image file.');
    }
  };

  const emblemSrc = resolveHeaderEmblemSrc(draft);
  const brandSrc = resolveBrandLogoSrc(draft);
  const mascotSrc = resolveMascotSrc(draft);

  return (
    <ThdrCard>
      <div className="flex items-center gap-2">
        <ImageIcon className="h-5 w-5" style={{ color: palette.brandHighlight }} />
        <h2 className="text-base font-extrabold">Pre-Positioned Images &amp; Logos</h2>
      </div>
      <p className="mt-0.5 text-xs" style={{ color: palette.textMuted }}>
        Pick built-in House DR art or upload your own logo, emblem, mascot, and blueprint
        backdrop. Numbered slots match the Live Preview Screenshot.
      </p>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleFileSelected}
      />

      {/* Optional Inline Mini Preview (hidden when sticky LiveSettingsPreviewCard is active) */}
      {!hideInlinePreview && (
        <div
          className="mt-3 rounded-xl p-3.5 text-white"
          style={{ background: palette.headerGradientCss, border: `1px solid ${palette.accent}` }}
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              {emblemSrc && (
                <img
                  src={emblemSrc}
                  alt="Header Emblem Preview"
                  className="h-9 w-9 object-contain bg-transparent"
                />
              )}
              <div className="min-w-0">
                <div className="truncate text-sm font-extrabold">
                  {draft.companyName.trim() || 'The Mindless Estimator'}
                </div>
                <div className="truncate text-[10px] opacity-85">
                  {draft.companyTagline.trim() || 'HOUSE DR · INTERIOR / EXTERIOR'}
                </div>
              </div>
            </div>
            {brandSrc && (
              <img
                src={brandSrc}
                alt="Brand Lockup Preview"
                className="h-9 max-w-[120px] object-contain bg-transparent"
              />
            )}
            {mascotSrc && draft.homeMascotPosition !== HeroMascotPosition.HIDDEN && (
              <img
                src={mascotSrc}
                alt="Mascot Preview"
                className="h-11 w-11 object-contain bg-transparent"
              />
            )}
          </div>
        </div>
      )}

      <div className="mt-3 flex flex-col gap-3">
        {/* 1. Header Emblem */}
        <ThdrSubCard>
          <div
            onClick={() => onHighlightSlot?.('header_emblem')}
            className="cursor-pointer"
          >
            <div className="flex items-center gap-2 mb-1.5">
              <span className="inline-flex h-5 w-5 items-center justify-center rounded-md bg-[#0078FF]/20 text-[10px] font-black text-[#4DA3FF]">
                1
              </span>
              <div className="text-xs font-extrabold">Top Header Emblem</div>
              <span className="text-[10px]" style={{ color: palette.textMuted }}>
                · Top-left bar icon
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {Object.values(HeaderEmblemChoice).map((c) => (
                <SelectablePill
                  key={c}
                  text={HEADER_EMBLEM_LABELS[c]}
                  selected={draft.headerEmblemChoice === c}
                  onClick={() => {
                    onHighlightSlot?.('header_emblem');
                    onChange({ headerEmblemChoice: c });
                  }}
                />
              ))}
            </div>
            <div className="mt-2.5 flex flex-wrap gap-2">
              <ThdrSecondaryButton
                className="!min-h-[36px] !px-3 !text-xs"
                onClick={() => {
                  onHighlightSlot?.('header_emblem');
                  triggerUpload(BrandingSlot.HEADER_EMBLEM);
                }}
              >
                <Upload className="h-3.5 w-3.5" />
                <span>Upload Custom Emblem</span>
              </ThdrSecondaryButton>
              {draft.customHeaderEmblemPath && (
                <ThdrSecondaryButton
                  className="!min-h-[36px] !px-3 !text-xs"
                  onClick={() => {
                    onHighlightSlot?.('header_emblem');
                    onChange({
                      customHeaderEmblemPath: '',
                      headerEmblemChoice: HeaderEmblemChoice.DEFAULT_EMBLEM,
                    });
                  }}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Clear Upload</span>
                </ThdrSecondaryButton>
              )}
            </div>
          </div>
        </ThdrSubCard>

        {/* 2. Home Brand Lockup */}
        <ThdrSubCard>
          <div
            onClick={() => onHighlightSlot?.('brand_logo')}
            className="cursor-pointer"
          >
            <div className="flex items-center gap-2 mb-1.5">
              <span className="inline-flex h-5 w-5 items-center justify-center rounded-md bg-[#0078FF]/20 text-[10px] font-black text-[#4DA3FF]">
                2
              </span>
              <div className="text-xs font-extrabold">Home Hero Brand Logo</div>
              <span className="text-[10px]" style={{ color: palette.textMuted }}>
                · Main dashboard banner
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {Object.values(BrandLogoChoice).map((c) => (
                <SelectablePill
                  key={c}
                  text={BRAND_LOGO_LABELS[c]}
                  selected={draft.brandLogoChoice === c}
                  onClick={() => {
                    onHighlightSlot?.('brand_logo');
                    onChange({ brandLogoChoice: c });
                  }}
                />
              ))}
            </div>
            <div className="mt-2.5 flex flex-wrap gap-2">
              <ThdrSecondaryButton
                className="!min-h-[36px] !px-3 !text-xs"
                onClick={() => {
                  onHighlightSlot?.('brand_logo');
                  triggerUpload(BrandingSlot.BRAND_LOCKUP);
                }}
              >
                <Upload className="h-3.5 w-3.5" />
                <span>Upload Brand Logo</span>
              </ThdrSecondaryButton>
              {draft.customBrandLogoPath && (
                <ThdrSecondaryButton
                  className="!min-h-[36px] !px-3 !text-xs"
                  onClick={() => {
                    onHighlightSlot?.('brand_logo');
                    onChange({
                      customBrandLogoPath: '',
                      brandLogoChoice: BrandLogoChoice.DEFAULT_LOCKUP,
                    });
                  }}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Clear Upload</span>
                </ThdrSecondaryButton>
              )}
            </div>
          </div>
        </ThdrSubCard>

        {/* 3. Home Mascot & Position */}
        <ThdrSubCard>
          <div
            onClick={() => onHighlightSlot?.('mascot')}
            className="cursor-pointer"
          >
            <div className="flex items-center gap-2 mb-1.5">
              <span className="inline-flex h-5 w-5 items-center justify-center rounded-md bg-[#0078FF]/20 text-[10px] font-black text-[#4DA3FF]">
                3
              </span>
              <div className="text-xs font-extrabold">Mascot Artwork &amp; Placement</div>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {Object.values(MascotSlotChoice).map((c) => (
                <SelectablePill
                  key={c}
                  text={MASCOT_SLOT_LABELS[c]}
                  selected={draft.mascotChoice === c}
                  onClick={() => {
                    onHighlightSlot?.('mascot');
                    onChange({ mascotChoice: c });
                  }}
                />
              ))}
            </div>
            <div className="mt-2.5 text-[11px] font-bold" style={{ color: palette.textMuted }}>
              Hero Mascot Position
            </div>
            <div className="mt-1 flex flex-wrap gap-1.5">
              {Object.values(HeroMascotPosition).map((pos) => (
                <SelectablePill
                  key={pos}
                  text={HERO_MASCOT_POSITION_LABELS[pos]}
                  selected={draft.homeMascotPosition === pos}
                  accentWhenSelected
                  onClick={() => {
                    onHighlightSlot?.('mascot');
                    onChange({ homeMascotPosition: pos });
                  }}
                />
              ))}
            </div>
            <div className="mt-2.5 flex flex-wrap gap-2">
              <ThdrSecondaryButton
                className="!min-h-[36px] !px-3 !text-xs"
                onClick={() => {
                  onHighlightSlot?.('mascot');
                  triggerUpload(BrandingSlot.HOME_MASCOT);
                }}
              >
                <Upload className="h-3.5 w-3.5" />
                <span>Upload Custom Mascot</span>
              </ThdrSecondaryButton>
            </div>
          </div>
        </ThdrSubCard>

        {/* 4. Background Style & Blueprint Scene */}
        <ThdrSubCard>
          <div
            onClick={() => onHighlightSlot?.('backdrop')}
            className="cursor-pointer"
          >
            <div className="flex items-center gap-2 mb-1.5">
              <span className="inline-flex h-5 w-5 items-center justify-center rounded-md bg-[#0078FF]/20 text-[10px] font-black text-[#4DA3FF]">
                4
              </span>
              <div className="text-xs font-extrabold">Background Style &amp; Scene</div>
            </div>
            <div className="mb-2.5 flex flex-wrap gap-1.5">
              {(
                [
                  BackgroundStyle.GRAPH_PAPER,
                  BackgroundStyle.BLUEPRINT,
                  BackgroundStyle.SOLID,
                ] as const
              ).map((styleOpt) => (
                <SelectablePill
                  key={styleOpt}
                  text={BACKGROUND_STYLE_META[styleOpt].label}
                  selected={resolveEffectiveBackgroundStyle(draft) === styleOpt}
                  accentWhenSelected
                  onClick={() => {
                    onHighlightSlot?.('backdrop');
                    onChange({ backgroundStyle: styleOpt });
                  }}
                />
              ))}
            </div>
            {resolveEffectiveBackgroundStyle(draft) === BackgroundStyle.BLUEPRINT ? (
              <>
                <div className="flex flex-wrap gap-1.5">
                  {Object.values(HeroBackdropChoice).map((c) => (
                    <SelectablePill
                      key={c}
                      text={HERO_BACKDROP_LABELS[c]}
                      selected={draft.heroBackdropChoice === c}
                      onClick={() => {
                        onHighlightSlot?.('backdrop');
                        onChange({ heroBackdropChoice: c });
                      }}
                    />
                  ))}
                </div>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  <ThdrSecondaryButton
                    className="!min-h-[36px] !px-3 !text-xs"
                    onClick={() => {
                      onHighlightSlot?.('backdrop');
                      triggerUpload(BrandingSlot.HERO_BACKDROP);
                    }}
                  >
                    <Upload className="h-3.5 w-3.5" />
                    <span>Upload Backdrop Photo</span>
                  </ThdrSecondaryButton>
                </div>
                <div className="mt-3 text-xs">
                  <div className="font-bold">
                    Backdrop Artwork Opacity: {draft.backdropOpacityPct}%
                  </div>
                  <input
                    type="range"
                    min={5}
                    max={90}
                    value={draft.backdropOpacityPct}
                    onChange={(e) => {
                      onHighlightSlot?.('backdrop');
                      onChange({ backdropOpacityPct: Number(e.target.value) });
                    }}
                    className="mt-1 w-full accent-[#0078FF] touch-pan-x"
                  />
                </div>
              </>
            ) : (
              <div
                className="rounded-lg px-2.5 py-2 text-[11px] leading-snug"
                style={{ color: palette.textMuted }}
              >
                {BACKGROUND_STYLE_META[resolveEffectiveBackgroundStyle(draft)].description} —
                re-colored automatically for every color scheme across all platforms.
              </div>
            )}
            <div className="mt-2">
              <ThdrSwitchRow
                label="Show Home Hero Banner"
                description="Display the branded hero welcome banner at the top of Home."
                checked={draft.showHomeHeroBanner}
                onChange={(v) => {
                  onHighlightSlot?.('brand_logo');
                  onChange({ showHomeHeroBanner: v });
                }}
              />
            </div>
          </div>
        </ThdrSubCard>
      </div>
    </ThdrCard>
  );
};

export const PdfCustomizerSection: React.FC<{
  draft: AppSettings;
  onChange: (patch: Partial<AppSettings>) => void;
  hideInlinePreview?: boolean;
  onHighlightSlot?: (slot: PreviewHighlightSlot) => void;
}> = ({ draft, onChange, hideInlinePreview = false, onHighlightSlot }) => {
  const { palette, showSnackbar } = useEstimator();
  const pdfLogoRef = useRef<HTMLInputElement | null>(null);
  const pdfPal = resolvePdfPalette(draft);

  const handlePdfLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const dataUrl = await compressImageFileToDataUrl(file, 800);
      onHighlightSlot?.('pdf_header');
      onChange({
        customPdfLogoPath: dataUrl,
        pdfLogoMode: PdfLogoMode.CUSTOM_PDF_IMAGE,
      });
      showSnackbar('Uploaded custom PDF header logo');
    } catch {
      showSnackbar('Could not read PDF logo image.');
    }
  };

  return (
    <ThdrCard>
      <div className="flex items-center gap-2">
        <FileText className="h-5 w-5" style={{ color: palette.brandHighlight }} />
        <h2 className="text-base font-extrabold">Complete PDF Customizer</h2>
      </div>
      <p className="mt-0.5 text-xs" style={{ color: palette.textMuted }}>
        Control PDF color theme, header logo mode, split backdrop, corner pattern, section
        titles, and signature labels.
      </p>

      <input
        ref={pdfLogoRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handlePdfLogoUpload}
      />

      {/* Optional Inline Mini PDF Preview */}
      {!hideInlinePreview && (
        <div
          className="mt-3 overflow-hidden rounded-xl border p-3"
        style={{
          background: draft.pdfShowSplitBackdrop
            ? `linear-gradient(to bottom, #F8FBFF 0%, #F8FBFF 58%, ${pdfPal.softGrayHex} 58%, ${pdfPal.softGrayHex} 100%)`
            : '#FFFFFF',
          borderColor: pdfPal.steelHex,
          color: '#1D2B3A',
        }}
      >
        {draft.pdfShowBrandBadge && draft.pdfLogoMode !== PdfLogoMode.HIDDEN && (
          <div
            className="mb-2 overflow-hidden rounded-lg border bg-[#08172E]"
            style={{
              borderColor: '#2A4E7D',
              borderBottomWidth: 3,
              borderBottomColor: pdfPal.accentHex,
            }}
          >
            <img
              src={
                draft.pdfLogoMode === PdfLogoMode.CUSTOM_PDF_IMAGE && draft.customPdfLogoPath
                  ? draft.customPdfLogoPath
                  : DEFAULT_BRAND_PDF_HEADER
              }
              alt="PDF Header Preview"
              referrerPolicy="no-referrer"
              className="block w-full h-32 sm:h-36 object-contain object-center bg-[#08172E]"
            />
          </div>
        )}
        <div className="flex items-center justify-between gap-2 rounded-lg border bg-white px-2.5 py-2" style={{ borderColor: pdfPal.steelHex }}>
          <div>
            <div className="text-[11px] font-black uppercase text-[#0B1F3B]">
              {draft.pdfCompanyTitleOverride.trim() || draft.companyName || 'The House DR Home Improvement'}
            </div>
            <div className="text-[11px] font-bold" style={{ color: pdfPal.primaryHex }}>
              {draft.pdfEstimateTitle || 'ESTIMATE'} / {draft.pdfProposalTitle || 'PROPOSAL'}
            </div>
          </div>
          <div className="text-right text-[10px]">
            <div
              className="ml-auto mb-1 h-1 w-10 rounded"
              style={{ backgroundColor: pdfPal.accentHex }}
            />
            <div className="font-bold text-[#0B1F3B]">
              {(draft.pdfDocNumberPrefix || 'THDR').toUpperCase()}-EST-2026-001
            </div>
          </div>
        </div>

        <div
          className="mt-2 rounded-lg border bg-white p-2.5 text-[10px]"
          style={{ borderColor: pdfPal.steelHex }}
        >
          {draft.pdfShowCustomerSection && (
            <div
              className="mb-1.5 rounded-full px-2.5 py-0.5 font-bold text-white"
              style={{
                backgroundColor: pdfPal.primaryHex,
                borderLeft: `4px solid ${pdfPal.accentHex}`,
              }}
            >
              {draft.pdfCustomerSectionTitle || 'Customer Information'}
            </div>
          )}
          <div className="flex justify-between font-bold py-1 border-b" style={{ borderColor: pdfPal.skyHex }}>
            <span>Item / Service Description</span>
            <span>Total</span>
          </div>
          <div className="flex justify-between py-1 text-slate-600">
            <span>Kitchen — Drywall &amp; Painting</span>
            <span className="font-bold text-slate-900">$2,450.00</span>
          </div>
        </div>
      </div>
      )}

      {/* PDF Color Theme */}
      <div className="mt-3 flex flex-col gap-3">
        <div>
          <div className="mb-1.5 text-xs font-bold" style={{ color: palette.textMuted }}>
            PDF Color Theme
          </div>
          <div className="flex flex-wrap gap-1.5">
            {Object.values(PdfColorTheme).map((theme) => (
              <SelectablePill
                key={theme}
                text={PDF_COLOR_THEME_META[theme].label}
                selected={draft.pdfColorTheme === theme}
                accentWhenSelected
                onClick={() => {
                  onHighlightSlot?.('pdf_theme');
                  onChange({ pdfColorTheme: theme });
                }}
              />
            ))}
          </div>
        </div>

        {/* PDF Logo Mode */}
        <div>
          <div className="mb-1.5 text-xs font-bold" style={{ color: palette.textMuted }}>
            PDF Header Logo Mode
          </div>
          <div className="flex flex-wrap gap-1.5">
            {Object.values(PdfLogoMode).map((mode) => (
              <SelectablePill
                key={mode}
                text={PDF_LOGO_MODE_LABELS[mode]}
                selected={draft.pdfLogoMode === mode}
                onClick={() => {
                  onHighlightSlot?.('pdf_header');
                  onChange({ pdfLogoMode: mode });
                }}
              />
            ))}
          </div>
          <div className="mt-2">
            <ThdrSecondaryButton
              className="!min-h-[36px] !px-3 !text-xs"
              onClick={() => {
                onHighlightSlot?.('pdf_header');
                pdfLogoRef.current?.click();
              }}
            >
              <Upload className="h-3.5 w-3.5" />
              <span>Upload Custom PDF Logo</span>
            </ThdrSecondaryButton>
          </div>
        </div>

        {/* Visual Toggles */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <ThdrSwitchRow
            label="Show Brand Badge"
            checked={draft.pdfShowBrandBadge}
            onChange={(v) => {
              onHighlightSlot?.('pdf_header');
              onChange({ pdfShowBrandBadge: v });
            }}
          />
          <ThdrSwitchRow
            label="Show Corner Pattern"
            checked={draft.pdfShowCornerPattern}
            onChange={(v) => {
              onHighlightSlot?.('pdf_theme');
              onChange({ pdfShowCornerPattern: v });
            }}
          />
          <ThdrSwitchRow
            label="Split Two-Tone Backdrop"
            checked={draft.pdfShowSplitBackdrop}
            onChange={(v) => {
              onHighlightSlot?.('pdf_theme');
              onChange({ pdfShowSplitBackdrop: v });
            }}
          />
          <ThdrSwitchRow
            label="Show Materials Table on PDF"
            checked={draft.pdfShowMaterialsTable}
            onChange={(v) => {
              onHighlightSlot?.('pdf_sections');
              onChange({ pdfShowMaterialsTable: v });
            }}
          />
          <ThdrSwitchRow
            label="Signature Block on Estimates"
            checked={draft.includeSignatureBlockOnEstimate}
            onChange={(v) => {
              onHighlightSlot?.('pdf_sections');
              onChange({ includeSignatureBlockOnEstimate: v });
            }}
          />
          <ThdrSwitchRow
            label="Show Contact Us Footer"
            checked={draft.pdfShowContactSection}
            onChange={(v) => {
              onHighlightSlot?.('pdf_sections');
              onChange({ pdfShowContactSection: v });
            }}
          />
        </div>

        {/* Headings & Labels */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <ThdrTextField
            label="Company Title Override"
            value={draft.pdfCompanyTitleOverride}
            onChange={(v) => onChange({ pdfCompanyTitleOverride: v })}
            placeholder="Uses company name if blank"
          />
          <ThdrTextField
            label="Estimate Heading"
            value={draft.pdfEstimateTitle}
            onChange={(v) => onChange({ pdfEstimateTitle: v })}
          />
          <ThdrTextField
            label="Proposal Heading"
            value={draft.pdfProposalTitle}
            onChange={(v) => onChange({ pdfProposalTitle: v })}
          />
          <ThdrTextField
            label="Doc Number Prefix"
            value={draft.pdfDocNumberPrefix}
            onChange={(v) => onChange({ pdfDocNumberPrefix: v })}
          />
          <ThdrTextField
            label="Contractor Sig Label"
            value={draft.pdfContractorSignatureLabel}
            onChange={(v) => onChange({ pdfContractorSignatureLabel: v })}
          />
          <ThdrTextField
            label="Client Sig Label"
            value={draft.pdfClientSignatureLabel}
            onChange={(v) => onChange({ pdfClientSignatureLabel: v })}
          />
        </div>

        <ThdrTextField
          label="Custom Estimate Notes (optional)"
          value={draft.pdfCustomEstimateNotes}
          onChange={(v) => onChange({ pdfCustomEstimateNotes: v })}
          placeholder="Leave blank for standard House DR validity & site-check note..."
          multiline
          rows={2}
        />
      </div>
    </ThdrCard>
  );
};
