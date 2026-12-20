import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Calculator,
  Check,
  Home,
  Printer,
  Save,
  Trees,
} from 'lucide-react';
import { useCloudPlatform } from '../context/CloudPlatformContext';
import { useEstimator } from '../context/EstimatorContext';
import {
  ThdrCard,
  ThdrPrimaryButton,
  ThdrSecondaryButton,
  ThdrSubCard,
  ThdrTextField,
} from '../components/CommonComponents';
import { EstimatorDocumentHeaderSection } from '../components/EstimatorDocumentHeaderSection';
import { RoomCard } from '../components/RoomCard';
import {
  ColorHexCodec,
  DocumentType,
  EstimateCatalog,
  EstimateSide,
  documentTypeTitle,
} from '../types/models';
import { EstimatorEngine } from '../domain/estimatorEngine';

export const EstimatorScreen: React.FC<{
  modeDocType?: DocumentType;
  restrictToEstimate?: boolean;
  hideSummaryActions?: boolean;
  onOpenSavedList?: () => void;
}> = ({ modeDocType, restrictToEstimate = false, hideSummaryActions = false, onOpenSavedList }) => {
  const {
    draft,
    takeoff,
    palette,
    settings,
    priceBook,
    setEstimateSide,
    addRoom,
    setDraftField,
    saveCurrentDocument,
    openPdfPreview,
    setRoute,
  } = useEstimator();
  const { isFieldUser } = useCloudPlatform();

  const [selectedSide, setSelectedSide] = useState<EstimateSide | null>(null);
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [selectedSubcategories, setSelectedSubcategories] = useState<Record<string, string[]>>({});

  const effectiveDocType = restrictToEstimate
    ? DocumentType.ESTIMATE
    : (draft.docType ?? modeDocType ?? DocumentType.PROPOSAL);
  const isProposal = effectiveDocType === DocumentType.PROPOSAL;

  const sideCategories = useMemo(() => {
    if (!selectedSide) return [];
    const base =
      selectedSide === EstimateSide.EXTERIOR
        ? [...EstimateCatalog.EXTERIOR_SERVICES]
        : [...EstimateCatalog.INTERIOR_SERVICES];
    const seen = new Set(base.map((c) => c.toLowerCase()));
    for (const item of priceBook) {
      const cat = item.category.trim();
      if (!cat) continue;
      const isExt =
        item.marketSection.toLowerCase().includes('exterior') ||
        EstimateCatalog.EXTERIOR_SERVICES.some((s) => s.toLowerCase() === cat.toLowerCase());
      const matchesSide =
        selectedSide === EstimateSide.EXTERIOR ? isExt : !isExt;
      if (matchesSide && !seen.has(cat.toLowerCase())) {
        seen.add(cat.toLowerCase());
        base.push(cat);
      }
    }
    return base;
  }, [selectedSide, priceBook]);

  const totalSelectedSubcategories = selectedCategories.reduce(
    (sum, cat) => sum + (selectedSubcategories[cat]?.length ?? 0),
    0
  );

  const handleSelectSide = (side: EstimateSide) => {
    setEstimateSide(side);
    if (selectedSide !== side) {
      setSelectedSide(side);
      setSelectedCategories([]);
      setSelectedSubcategories({});
    }
  };

  const handleToggleCategory = (category: string) => {
    setSelectedCategories((prev) => {
      if (prev.includes(category)) {
        setSelectedSubcategories((subs) => {
          const next = { ...subs };
          delete next[category];
          return next;
        });
        return prev.filter((c) => c !== category);
      }
      return [...prev, category];
    });
  };

  const handleToggleSubcategory = (category: string, sub: string) => {
    setSelectedSubcategories((prev) => {
      const current = prev[category] ?? [];
      const next = current.includes(sub)
        ? current.filter((item) => item !== sub)
        : [...current, sub];
      return { ...prev, [category]: next };
    });
  };

  const handleContinueToMeasurements = () => {
    if (!selectedSide || selectedCategories.length === 0) return;
    const newRoomId = addRoom('', selectedSide, selectedCategories, selectedSubcategories);
    setSelectedSide(null);
    setSelectedCategories([]);
    setSelectedSubcategories({});
    requestAnimationFrame(() => {
      document.getElementById(`room-card-${newRoomId}`)?.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      });
    });
  };

  const matEntries = Object.entries(takeoff.materials);
  const breakdownEntries = Object.entries(takeoff.serviceBreakdown);

  const discountNum = Math.max(0, parseFloat(draft.discountText) || 0);
  const taxPct = Math.max(0, parseFloat(draft.taxText) || 0);
  const taxAmt = Math.max(0, takeoff.serviceTotal - discountNum) * (taxPct / 100);
  const depositPct = Math.max(
    0,
    Math.min(100, parseFloat(draft.depositPercentText) || settings.defaultProposalDepositPct)
  );
  const depositAmt = takeoff.grandTotal * (depositPct / 100);

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-4 px-3 py-4 sm:px-5 pb-24 md:pb-8">
      <EstimatorDocumentHeaderSection
        modeDocType={effectiveDocType}
        restrictToEstimate={restrictToEstimate}
        onOpenSavedList={onOpenSavedList}
      />

      {/* Single-Card Scope Selector: Interior/Exterior -> Services -> Subcategories -> Measurements */}
      <ThdrCard>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div
              className="text-[11px] font-extrabold uppercase tracking-wider"
              style={{ color: palette.accent }}
            >
              {!selectedSide
                ? 'Step 1 of 3 · Interior or Exterior'
                : selectedCategories.length === 0
                  ? 'Step 2 of 3 · Select Services'
                  : 'Step 3 of 3 · Select Subcategories'}
            </div>
            <h2 className="text-base font-extrabold">
              {draft.rooms.length === 0 ? 'Select Scope Before Measurements' : 'Add Another Area'}
            </h2>
            <p className="text-xs mt-0.5" style={{ color: palette.textMuted }}>
              {!selectedSide
                ? 'Choose Interior or Exterior, then pick services and subcategories right in this card before entering measurements.'
                : selectedCategories.length === 0
                  ? `Select one or more ${selectedSide === EstimateSide.EXTERIOR ? 'exterior' : 'interior'} services below to load their subcategories.`
                  : 'Select applicable subcategories below, then continue to measurements and details.'}
            </p>
          </div>
          {selectedSide && (
            <button
              type="button"
              onClick={() => {
                setSelectedSide(null);
                setSelectedCategories([]);
                setSelectedSubcategories({});
              }}
              className="text-xs font-bold underline underline-offset-2 cursor-pointer"
              style={{ color: palette.textMuted }}
            >
              Reset
            </button>
          )}
        </div>

        {/* Step 1: Interior / Exterior Selection */}
        <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => handleSelectSide(EstimateSide.INTERIOR)}
            className="flex items-center justify-between gap-3 rounded-xl border p-3.5 text-left transition-all active:scale-[0.99] cursor-pointer hover:brightness-95"
            style={{
              backgroundColor:
                selectedSide === EstimateSide.INTERIOR
                  ? ColorHexCodec.hexWithAlpha(palette.primary, 0.24)
                  : ColorHexCodec.hexWithAlpha(palette.primary, 0.08),
              borderColor:
                selectedSide === EstimateSide.INTERIOR
                  ? palette.brandHighlight
                  : ColorHexCodec.hexWithAlpha(palette.primary, 0.35),
              boxShadow:
                selectedSide === EstimateSide.INTERIOR
                  ? `0 0 0 1px ${palette.brandHighlight}`
                  : undefined,
              color: palette.textPrimary,
            }}
          >
            <div className="flex items-center gap-3 min-w-0">
              <div
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
                style={{
                  backgroundColor: ColorHexCodec.hexWithAlpha(palette.primary, 0.18),
                  color: palette.brandHighlight,
                }}
              >
                <Home className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-extrabold">Interior</div>
                <div className="text-xs truncate" style={{ color: palette.textMuted }}>
                  Drywall, Painting, Flooring, Tile, Trim &amp; more
                </div>
              </div>
            </div>
            <div
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
              style={{
                backgroundColor:
                  selectedSide === EstimateSide.INTERIOR
                    ? palette.brandHighlight
                    : ColorHexCodec.hexWithAlpha(palette.primary, 0.16),
                color:
                  selectedSide === EstimateSide.INTERIOR ? '#FFFFFF' : palette.brandHighlight,
              }}
            >
              {selectedSide === EstimateSide.INTERIOR ? (
                <Check className="h-4 w-4" />
              ) : (
                <ArrowRight className="h-4 w-4" />
              )}
            </div>
          </button>

          <button
            type="button"
            onClick={() => handleSelectSide(EstimateSide.EXTERIOR)}
            className="flex items-center justify-between gap-3 rounded-xl border p-3.5 text-left transition-all active:scale-[0.99] cursor-pointer hover:brightness-95"
            style={{
              backgroundColor:
                selectedSide === EstimateSide.EXTERIOR
                  ? ColorHexCodec.hexWithAlpha(palette.accent, 0.24)
                  : ColorHexCodec.hexWithAlpha(palette.accent, 0.08),
              borderColor:
                selectedSide === EstimateSide.EXTERIOR
                  ? palette.accent
                  : ColorHexCodec.hexWithAlpha(palette.accent, 0.35),
              boxShadow:
                selectedSide === EstimateSide.EXTERIOR
                  ? `0 0 0 1px ${palette.accent}`
                  : undefined,
              color: palette.textPrimary,
            }}
          >
            <div className="flex items-center gap-3 min-w-0">
              <div
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
                style={{
                  backgroundColor: ColorHexCodec.hexWithAlpha(palette.accent, 0.18),
                  color: palette.accent,
                }}
              >
                <Trees className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-extrabold">Exterior</div>
                <div className="text-xs truncate" style={{ color: palette.textMuted }}>
                  Decks, Fencing, Roofing, Siding, Exterior Painting &amp; more
                </div>
              </div>
            </div>
            <div
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
              style={{
                backgroundColor:
                  selectedSide === EstimateSide.EXTERIOR
                    ? palette.accent
                    : ColorHexCodec.hexWithAlpha(palette.accent, 0.18),
                color: selectedSide === EstimateSide.EXTERIOR ? '#FFFFFF' : palette.accent,
              }}
            >
              {selectedSide === EstimateSide.EXTERIOR ? (
                <Check className="h-4 w-4" />
              ) : (
                <ArrowRight className="h-4 w-4" />
              )}
            </div>
          </button>
        </div>

        {/* Step 2 & Step 3: Services & Subcategories populated inside the SAME card */}
        {selectedSide && (
          <div className="mt-4 flex flex-col gap-3">
            <ThdrSubCard>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-sm font-extrabold">
                    {selectedSide === EstimateSide.EXTERIOR ? 'Exterior' : 'Interior'} Services
                  </div>
                  <div className="text-xs" style={{ color: palette.textMuted }}>
                    Select one or more services to display subcategories below.
                  </div>
                </div>
                {selectedCategories.length > 0 && (
                  <span
                    className="text-xs font-extrabold"
                    style={{ color: palette.accent }}
                  >
                    {selectedCategories.length} selected
                  </span>
                )}
              </div>

              <div className="mt-3 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
                {sideCategories.map((category) => {
                  const isSelected = selectedCategories.includes(category);
                  const activeColor =
                    selectedSide === EstimateSide.EXTERIOR
                      ? palette.accent
                      : palette.brandHighlight;
                  return (
                    <button
                      key={category}
                      type="button"
                      onClick={() => handleToggleCategory(category)}
                      className="flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-left text-xs font-bold transition-all active:scale-[0.99] cursor-pointer hover:brightness-95"
                      style={{
                        backgroundColor: isSelected
                          ? ColorHexCodec.hexWithAlpha(activeColor, 0.22)
                          : ColorHexCodec.hexWithAlpha(palette.surface, 0.72),
                        borderColor: isSelected ? activeColor : palette.outlineSubtle,
                        color: palette.textPrimary,
                      }}
                    >
                      <span className="truncate">{category}</span>
                      <span
                        className="flex h-4 w-4 shrink-0 items-center justify-center rounded"
                        style={{
                          backgroundColor: isSelected
                            ? activeColor
                            : ColorHexCodec.hexWithAlpha(palette.outlineSubtle, 0.4),
                          color: isSelected ? '#FFFFFF' : 'transparent',
                        }}
                      >
                        <Check className="h-3 w-3" />
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Step 3: Subcategories populated right inside the SAME card */}
              {selectedCategories.length > 0 && (
                <div
                  className="mt-4 pt-4 border-t flex flex-col gap-3.5"
                  style={{ borderColor: palette.outlineSubtle }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-sm font-extrabold">Subcategories</div>
                      <div className="text-xs" style={{ color: palette.textMuted }}>
                        Choose the specific work subcategories before moving on to measurements.
                      </div>
                    </div>
                    {totalSelectedSubcategories > 0 && (
                      <span
                        className="text-xs font-extrabold"
                        style={{ color: palette.accent }}
                      >
                        {totalSelectedSubcategories} selected
                      </span>
                    )}
                  </div>

                  {selectedCategories.map((category) => {
                    const catalogSubs =
                      EstimateCatalog.SERVICE_DEFINITIONS[category]?.subcategories ?? [];
                    const seenSubs = new Set(catalogSubs.map((s) => s.toLowerCase()));
                    const extraPbSubs = EstimatorEngine.pbItemsForService(category, priceBook)
                      .map((it) => it.item.trim())
                      .filter((name) => {
                        if (!name || seenSubs.has(name.toLowerCase())) return false;
                        seenSubs.add(name.toLowerCase());
                        return true;
                      });
                    const subcategories = [...catalogSubs, ...extraPbSubs];
                    const picked = selectedSubcategories[category] ?? [];
                    const activeColor =
                      selectedSide === EstimateSide.EXTERIOR
                        ? palette.accent
                        : palette.brandHighlight;
                    if (subcategories.length === 0) return null;
                    return (
                      <div key={category}>
                        <div className="mb-1.5 flex items-center justify-between gap-2">
                          <span
                            className="text-xs font-extrabold uppercase tracking-wider"
                            style={{ color: activeColor }}
                          >
                            {category}
                          </span>
                          {picked.length > 0 && (
                            <span
                              className="text-[11px] font-bold"
                              style={{ color: palette.textMuted }}
                            >
                              {picked.length} picked
                            </span>
                          )}
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
                          {subcategories.map((sub) => {
                            const isSubSelected = picked.includes(sub);
                            return (
                              <button
                                key={`${category}-${sub}`}
                                type="button"
                                onClick={() => handleToggleSubcategory(category, sub)}
                                className="flex items-center justify-between gap-2 rounded-xl border px-2.5 py-2 text-left text-xs font-semibold transition-all active:scale-[0.99] cursor-pointer hover:brightness-95"
                                style={{
                                  backgroundColor: isSubSelected
                                    ? ColorHexCodec.hexWithAlpha(activeColor, 0.22)
                                    : ColorHexCodec.hexWithAlpha(palette.surface, 0.65),
                                  borderColor: isSubSelected
                                    ? activeColor
                                    : palette.outlineSubtle,
                                  color: palette.textPrimary,
                                }}
                              >
                                <span className="truncate">{sub}</span>
                                <span
                                  className="flex h-4 w-4 shrink-0 items-center justify-center rounded"
                                  style={{
                                    backgroundColor: isSubSelected
                                      ? activeColor
                                      : ColorHexCodec.hexWithAlpha(palette.outlineSubtle, 0.35),
                                    color: isSubSelected ? '#FFFFFF' : 'transparent',
                                  }}
                                >
                                  <Check className="h-3 w-3" />
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              <div
                className="mt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-3 border-t"
                style={{ borderColor: palette.outlineSubtle }}
              >
                <div className="text-xs" style={{ color: palette.textMuted }}>
                  {selectedCategories.length === 0
                    ? 'Select at least one service to continue to measurements.'
                    : totalSelectedSubcategories > 0
                      ? `${selectedCategories.length} service${selectedCategories.length === 1 ? '' : 's'} · ${totalSelectedSubcategories} subcategor${totalSelectedSubcategories === 1 ? 'y' : 'ies'} ready`
                      : `Selected: ${selectedCategories.join(', ')}`}
                </div>
                <ThdrPrimaryButton
                  orangeAccent
                  disabled={selectedCategories.length === 0}
                  onClick={handleContinueToMeasurements}
                >
                  <span>Continue to Measurements</span>
                  <ArrowRight className="h-4 w-4" />
                </ThdrPrimaryButton>
              </div>
            </ThdrSubCard>
          </div>
        )}
      </ThdrCard>

      {/* Room / Area Measurement & Pricing Cards List */}
      {draft.rooms.length > 0 && (
        <div className="flex flex-col gap-4">
          {draft.rooms.map((room) => (
            <RoomCard key={room.id} room={room} />
          ))}
        </div>
      )}

      {/* Consolidated Materials Needed Preview */}
      {matEntries.length > 0 && (
        <ThdrCard>
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-extrabold">Consolidated Materials Needed</h2>
              <p className="text-xs" style={{ color: palette.textMuted }}>
                Auto-computed from room dimensions, waste defaults, and manual additions.
              </p>
            </div>
            <ThdrSecondaryButton
              onClick={() => setRoute('materials')}
              className="!min-h-[36px] !px-3 !text-xs"
            >
              <Calculator className="h-3.5 w-3.5" />
              <span>Materials &amp; Calc</span>
            </ThdrSecondaryButton>
          </div>

          <div className="mt-3 overflow-x-auto rounded-xl border" style={{ borderColor: palette.outlineSubtle }}>
            <table className="w-full text-left text-xs sm:text-sm">
              <thead>
                <tr
                  style={{
                    backgroundColor: ColorHexCodec.hexWithAlpha(palette.primary, 0.14),
                    color: palette.textPrimary,
                  }}
                >
                  <th className="px-3 py-2 font-extrabold">Material Item</th>
                  <th className="px-3 py-2 text-right font-extrabold">
                    {isProposal ? 'Quantity' : 'Estimated Qty'}
                  </th>
                </tr>
              </thead>
              <tbody>
                {matEntries.map(([name, qty]) => (
                  <tr
                    key={name}
                    className="border-t"
                    style={{ borderColor: palette.outlineSubtle }}
                  >
                    <td className="px-3 py-2">{name}</td>
                    <td className="px-3 py-2 text-right font-bold font-mono-num">
                      {EstimatorEngine.formatQty(qty)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </ThdrCard>
      )}

      {/* Estimate / Proposal Summary Card */}
      <div
        className="rounded-2xl p-5 shadow-xl"
        style={{
          background: palette.headerGradientCss,
          border: `1.5px solid ${palette.outline}`,
          boxShadow: `0 0 0 1px ${ColorHexCodec.hexWithAlpha(palette.brandHighlight, 0.28)}, 0 12px 30px rgba(3, 10, 24, 0.55)`,
          color: palette.headerText,
        }}
      >
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <div
              className="text-xs font-extrabold uppercase tracking-wider"
              style={{ color: palette.headerMuted }}
            >
              {documentTypeTitle(effectiveDocType)} Grand Total
            </div>
            <div
              className="mt-1 text-3xl sm:text-4xl font-extrabold font-mono-num"
              style={{ color: palette.accent }}
            >
              {EstimatorEngine.formatMoney(takeoff.grandTotal, settings.currencySymbol)}
            </div>
            {!restrictToEstimate && depositPct > 0 && (
              <div className="mt-1 text-xs font-bold" style={{ color: palette.headerMuted }}>
                Deposit Due ({EstimatorEngine.formatQty(depositPct)}%):{' '}
                <span className="font-mono-num text-white">
                  {EstimatorEngine.formatMoney(depositAmt, settings.currencySymbol)}
                </span>
              </div>
            )}
          </div>

          {!hideSummaryActions && (
            <div className="flex flex-wrap gap-2.5">
              <ThdrPrimaryButton
                orangeAccent={isProposal}
                onClick={() =>
                  saveCurrentDocument(
                    draft.docType === effectiveDocType
                      ? undefined
                      : { ...draft, docType: effectiveDocType }
                  )
                }
              >
                <Save className="h-4 w-4" />
                <span>Save {documentTypeTitle(effectiveDocType)}</span>
              </ThdrPrimaryButton>
              <button
                type="button"
                onClick={() =>
                  openPdfPreview(
                    draft.docType === effectiveDocType
                      ? undefined
                      : { ...draft, docType: effectiveDocType }
                  )
                }
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border px-4 py-2 text-sm font-bold text-white transition-all hover:border-[#4DA3FF] cursor-pointer"
                style={{
                  backgroundColor: ColorHexCodec.hexWithAlpha(palette.surface, 0.9),
                  borderColor: palette.outline,
                }}
              >
                <Printer className="h-4 w-4" />
                <span>Print / Save PDF</span>
              </button>
            </div>
          )}
        </div>

        {/* Discount & Tax Controls */}
        <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div
            className="rounded-xl border p-3"
            style={{
              backgroundColor: ColorHexCodec.hexWithAlpha(palette.bg, 0.72),
              borderColor: palette.outlineSubtle,
            }}
          >
            <ThdrTextField
              label={`Discount (${settings.currencySymbol})`}
              type="number"
              value={draft.discountText}
              onChange={(v) => setDraftField({ discountText: v })}
              placeholder="0"
            />
          </div>
          <div
            className="rounded-xl border p-3"
            style={{
              backgroundColor: ColorHexCodec.hexWithAlpha(palette.bg, 0.72),
              borderColor: palette.outlineSubtle,
            }}
          >
            <ThdrTextField
              label="Tax (%)"
              type="number"
              value={draft.taxText}
              onChange={(v) => setDraftField({ taxText: v })}
              placeholder="0"
            />
          </div>
        </div>

        {/* Totals & Service Breakdown */}
        <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-3 text-xs sm:text-sm">
          <div
            className="rounded-xl border p-3.5 space-y-1.5"
            style={{
              backgroundColor: ColorHexCodec.hexWithAlpha(palette.bg, 0.78),
              borderColor: palette.outlineSubtle,
            }}
          >
            <div className="flex justify-between">
              <span style={{ color: palette.textMuted }}>Services Subtotal</span>
              <span className="font-bold font-mono-num text-white">
                {EstimatorEngine.formatMoney(takeoff.serviceTotal, settings.currencySymbol)}
              </span>
            </div>
            {discountNum > 0 && (
              <div className="flex justify-between">
                <span style={{ color: palette.textMuted }}>Discount</span>
                <span className="font-bold font-mono-num text-white">
                  -{EstimatorEngine.formatMoney(discountNum, settings.currencySymbol)}
                </span>
              </div>
            )}
            <div className="flex justify-between">
              <span style={{ color: palette.textMuted }}>
                Tax ({EstimatorEngine.formatQty(taxPct)}%)
              </span>
              <span className="font-bold font-mono-num text-white">
                {EstimatorEngine.formatMoney(taxAmt, settings.currencySymbol)}
              </span>
            </div>
            {settings.showInternalCostProfit && !isFieldUser && (
              <>
                <div className="my-1.5 border-t" style={{ borderColor: palette.outlineSubtle }} />
                <div className="flex justify-between text-xs">
                  <span style={{ color: palette.textMuted }}>Internal Job Cost</span>
                  <span className="font-mono-num font-bold text-white">
                    {EstimatorEngine.formatMoney(takeoff.jobCost, settings.currencySymbol)}
                  </span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="font-bold">Gross Profit</span>
                  <span
                    className="font-mono-num font-extrabold"
                    style={{ color: palette.success }}
                  >
                    {EstimatorEngine.formatMoney(takeoff.grossProfit, settings.currencySymbol)}
                  </span>
                </div>
              </>
            )}
          </div>

          <div
            className="rounded-xl border p-3.5"
            style={{
              backgroundColor: ColorHexCodec.hexWithAlpha(palette.bg, 0.78),
              borderColor: palette.outlineSubtle,
            }}
          >
            <div
              className="mb-1.5 text-xs font-extrabold uppercase tracking-wider"
              style={{ color: palette.headerMuted }}
            >
              Service Breakdown
            </div>
            {breakdownEntries.length === 0 ? (
              <div className="text-xs" style={{ color: '#64748B' }}>
                No billable services selected yet.
              </div>
            ) : (
              <div className="space-y-1">
                {breakdownEntries.map(([svc, amt]) => (
                  <div key={svc} className="flex justify-between text-xs">
                    <span className="truncate pr-2 text-[#E6E6E6]">{svc}</span>
                    <span className="font-bold font-mono-num text-white">
                      {EstimatorEngine.formatMoney(amt, settings.currencySymbol)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
