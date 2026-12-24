import React, { useState } from 'react';
import { ArrowRight, Check, ChevronDown, ChevronUp, RotateCcw, Trash2 } from 'lucide-react';
import { useEstimator } from '../context/EstimatorContext';
import {
  SelectablePill,
  ThdrDropdownField,
  ThdrNumberField,
  ThdrPrimaryButton,
  ThdrSecondaryButton,
  ThdrSubCard,
  ThdrTextField,
} from './CommonComponents';
import {
  ColorHexCodec,
  EstimateCatalog,
  EstimateRoom,
  MEASUREMENT_BASIS_LABELS,
  PRICING_UNIT_CATEGORIES,
  PriceBookConstants,
  PricingUnitCategory,
  createRoomServiceSelection,
  getEffectiveUnit,
  getUnitPricePresetsFor,
  measurementBasisOptionsForUnit,
  pricingUnitCategoryFromUnit,
} from '../types/models';
import { EstimatorEngine } from '../domain/estimatorEngine';
import {
  isEstimateIssued,
  resolveLineItemDescription,
  resolveServiceRecordById,
} from '../domain/serviceDescriptionRegistry';

export const ServicePricingCard: React.FC<{
  room: EstimateRoom;
  service: string;
  expanded?: boolean;
  onToggleExpand?: () => void;
  onDoneAdvance?: () => void;
  doneButtonLabel?: string;
}> = ({
  room,
  service,
  expanded: controlledExpanded,
  onToggleExpand,
  onDoneAdvance,
  doneButtonLabel = 'Done Pricing',
}) => {
  const {
    draft,
    priceBook,
    palette,
    settings,
    toggleRoomService,
    updateRoomServiceSelection,
    resetRoomServiceQty,
  } = useEstimator();

  const [internalExpanded, setInternalExpanded] = useState(true);
  const [scopeOpen, setScopeOpen] = useState(false);

  const isExpanded =
    controlledExpanded !== undefined ? controlledExpanded : internalExpanded;
  const handleToggle = () => {
    if (onToggleExpand) {
      onToggleExpand();
    } else {
      setInternalExpanded((prev) => !prev);
    }
  };

  const pbItems = EstimatorEngine.pbItemsForService(service, priceBook);
  const sel = room.serviceSelections[service] ?? createRoomServiceSelection(service);
  const chosen =
    resolveServiceRecordById(sel.selectedServiceId, priceBook) ??
    pbItems.find((it) => it.item === sel.selectedPbItemName) ??
    pbItems[0] ??
    null;
  const resolvedDesc = resolveLineItemDescription(sel, priceBook, {
    isIssued: isEstimateIssued(draft),
    fallbackPbItem: chosen,
    serviceLabel: service,
  });
  const effectiveUnit = getEffectiveUnit(sel, chosen?.unit ?? 'EA');
  const unitCategory = pricingUnitCategoryFromUnit(effectiveUnit);
  const validBases = measurementBasisOptionsForUnit(effectiveUnit);
  const effectiveBasis = chosen
    ? EstimatorEngine.effectiveBasisForSelection(sel, chosen, effectiveUnit)
    : validBases[0];
  const presets = chosen ? getUnitPricePresetsFor(chosen, effectiveUnit) : [];
  const lineTotal = sel.quantity * sel.rate;
  const serviceDef = EstimateCatalog.SERVICE_DEFINITIONS[service];

  const handleSelectPbItem = (selectedKey: string) => {
    const nextItem =
      pbItems.find((it) => (it.serviceId && it.serviceId === selectedKey) || it.item === selectedKey) ??
      null;
    if (!nextItem) return;
    const nextDesc = (nextItem.description ?? '').trim();
    const nextSid = (nextItem.serviceId ?? '').trim();
    updateRoomServiceSelection(room.id, service, (current) => ({
      ...current,
      selectedPbItemName: nextItem.item,
      selectedServiceId: nextSid,
      serviceDescriptionSnapshot: nextDesc,
      pdfDescriptionEnabledSnapshot: nextItem.pdfDescriptionEnabled !== false,
      descriptionSnapshotAt: new Date().toISOString(),
      descriptionSnapshotLocked: false,
      missingDescriptionFlag: !nextDesc || !nextSid,
      overrideUnit: '',
      overrideMeasurementBasis: '',
      rate: EstimatorEngine.defaultRateForUnit(nextItem, nextItem.unit),
      rateInitialized: true,
      quantityManual: false,
    }));
  };

  const handleUnitCategoryChange = (cat: PricingUnitCategory) => {
    const firstUnit = PRICING_UNIT_CATEGORIES[cat].units[0];
    updateRoomServiceSelection(room.id, service, (current, ch) => {
      const nextRate = ch ? EstimatorEngine.defaultRateForUnit(ch, firstUnit) : current.rate;
      return {
        ...current,
        overrideUnit: firstUnit,
        overrideMeasurementBasis: '',
        rate: nextRate,
        rateInitialized: true,
        quantityManual: false,
      };
    });
  };

  const handleUnitChange = (unit: string) => {
    updateRoomServiceSelection(room.id, service, (current, ch) => {
      const nextRate = ch ? EstimatorEngine.defaultRateForUnit(ch, unit) : current.rate;
      return {
        ...current,
        overrideUnit: unit,
        overrideMeasurementBasis: '',
        rate: nextRate,
        rateInitialized: true,
        quantityManual: false,
      };
    });
  };

  const handleToggleSubcategory = (sub: string) => {
    updateRoomServiceSelection(room.id, service, (current) => {
      const exists = current.selectedSubcategories.includes(sub);
      return {
        ...current,
        selectedSubcategories: exists
          ? current.selectedSubcategories.filter((s) => s !== sub)
          : [...current.selectedSubcategories, sub],
      };
    });
  };

  const handleAnswerQuestion = (qKey: string, option: string, isMulti: boolean) => {
    updateRoomServiceSelection(room.id, service, (current) => {
      const prev = current.questionAnswers[qKey] ?? [];
      let next: string[];
      if (isMulti) {
        next = prev.includes(option) ? prev.filter((o) => o !== option) : [...prev, option];
      } else {
        next = prev.includes(option) ? [] : [option];
      }
      return {
        ...current,
        questionAnswers: { ...current.questionAnswers, [qKey]: next },
      };
    });
  };

  const hasPriceReady = lineTotal > 0;

  return (
    <ThdrSubCard
      className={`transition-colors ${isExpanded ? 'ring-1 ring-[#0078FF]/55' : ''}`}
    >
      <button
        type="button"
        onClick={handleToggle}
        className="flex w-full items-center justify-between gap-2 text-left cursor-pointer"
      >
        <div className="flex items-start gap-2.5 min-w-0 flex-1">
          <span
            className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg"
            style={{
              backgroundColor: hasPriceReady && !isExpanded
                ? ColorHexCodec.hexWithAlpha(palette.accent, 0.2)
                : ColorHexCodec.hexWithAlpha(palette.primary, 0.16),
              color: hasPriceReady && !isExpanded ? palette.accent : palette.brandHighlight,
            }}
          >
            {hasPriceReady && !isExpanded ? (
              <Check className="h-3.5 w-3.5" />
            ) : isExpanded ? (
              <ChevronUp className="h-4 w-4" />
            ) : (
              <ChevronDown className="h-4 w-4" />
            )}
          </span>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <span className="text-sm font-extrabold">{service}</span>
              <span
                className="text-xs font-mono-num font-bold"
                style={{ color: palette.brandHighlight }}
              >
                {EstimatorEngine.formatQty(sel.quantity)} {effectiveUnit} ×{' '}
                {EstimatorEngine.formatMoney(sel.rate, settings.currencySymbol)}
              </span>
            </div>
            {(chosen || sel.selectedSubcategories.length > 0) && (
              <div className="mt-0.5 text-xs truncate" style={{ color: palette.textMuted }}>
                {chosen ? chosen.item : ''}
                {chosen && sel.selectedSubcategories.length > 0 ? ' · ' : ''}
                {sel.selectedSubcategories.length > 0
                  ? `Scope: ${sel.selectedSubcategories.join(', ')}`
                  : ''}
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div
            className="text-base font-extrabold font-mono-num"
            style={{ color: palette.accent }}
          >
            {EstimatorEngine.formatMoney(lineTotal, settings.currencySymbol)}
          </div>
        </div>
      </button>

      {isExpanded && (
        <>
          {/* Price Book Item Picker */}
          {pbItems.length > 0 ? (
            <div className="mt-3">
              <ThdrDropdownField
                label="Price Book Rate Item"
                value={chosen?.serviceId || chosen?.item || ''}
                options={pbItems.map((it) => ({
                  value: it.serviceId || it.item,
                  label: `${it.serviceId ? `[${it.serviceId}] ` : ''}${it.item} (${EstimatorEngine.formatMoney(it.benchmarkUnitPrice, settings.currencySymbol)} / ${it.unit})`,
                }))}
                onChange={handleSelectPbItem}
              />
            </div>
          ) : (
        <div
          className="mt-2 rounded-lg p-2 text-xs"
          style={{
            backgroundColor: palette.warningContainer,
            color: palette.warning,
          }}
        >
          No matching Price Book items found for {service}. Add an item in Price Book or enter
          manual rate below.
        </div>
      )}

      {/* Linked Customer-Facing Service Description Preview (auto-updates by service_id) */}
      <div
        className="mt-3 rounded-[8px] border p-2.5"
        style={{
          backgroundColor: ColorHexCodec.hexWithAlpha(palette.bg, 0.7),
          borderColor: resolvedDesc.warning ? palette.primary : palette.outlineSubtle,
          borderLeft: `3px solid ${palette.primary}`,
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-1.5 mb-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className="text-[10px] font-extrabold uppercase tracking-wider"
              style={{ color: palette.brandHighlight }}
            >
              PDF Service Description
            </span>
            {resolvedDesc.serviceId && (
              <span
                className="rounded px-1.5 py-0.5 text-[10px] font-mono-num font-bold"
                style={{
                  backgroundColor: ColorHexCodec.hexWithAlpha(palette.primary, 0.2),
                  color: '#FFFFFF',
                }}
              >
                ID {resolvedDesc.serviceId}
              </span>
            )}
            {resolvedDesc.snapshotLocked && (
              <span
                className="rounded px-1.5 py-0.5 text-[10px] font-bold uppercase"
                style={{
                  backgroundColor: ColorHexCodec.hexWithAlpha('#E6E6E6', 0.16),
                  color: '#E6E6E6',
                }}
              >
                Snapshot Locked
              </span>
            )}
          </div>
          <span
            className="text-[10px] font-bold uppercase"
            style={{
              color: resolvedDesc.pdfDescriptionEnabled ? palette.brandHighlight : palette.textMuted,
            }}
          >
            {resolvedDesc.pdfDescriptionEnabled ? 'PDF: Enabled' : 'PDF: Hidden'}
          </span>
        </div>

        {resolvedDesc.description ? (
          <p className="text-xs leading-relaxed" style={{ color: palette.textPrimary }}>
            {resolvedDesc.description}
          </p>
        ) : (
          <p className="text-xs font-semibold leading-relaxed" style={{ color: '#E6E6E6' }}>
            {resolvedDesc.warning ||
              'Missing customer-facing description for this service. Review in Price Book before issuing PDF.'}
          </p>
        )}

        {resolvedDesc.warning && resolvedDesc.description && (
          <div
            className="mt-1.5 rounded px-2 py-1 text-[11px] font-semibold border"
            style={{
              backgroundColor: ColorHexCodec.hexWithAlpha('#0078FF', 0.14),
              borderColor: ColorHexCodec.hexWithAlpha('#0078FF', 0.45),
              color: '#FFFFFF',
            }}
          >
            Owner Review: {resolvedDesc.warning}
          </div>
        )}
      </div>

      {/* Pricing Unit Category Pills */}
      <div className="mt-3">
        <div className="mb-1.5 text-[11px] font-bold" style={{ color: palette.textMuted }}>
          Billing Method
        </div>
        <div className="flex flex-wrap gap-1.5">
          {Object.values(PricingUnitCategory).map((cat) => (
            <SelectablePill
              key={cat}
              text={PRICING_UNIT_CATEGORIES[cat].label}
              selected={unitCategory === cat}
              onClick={() => handleUnitCategoryChange(cat)}
            />
          ))}
        </div>
      </div>

      {/* Unit & Measurement Basis Dropdowns */}
      <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <ThdrDropdownField
          label="Billing Unit"
          value={effectiveUnit}
          options={PRICING_UNIT_CATEGORIES[unitCategory].units.map((u) => ({
            value: u,
            label: PriceBookConstants.describeUnit(u),
          }))}
          onChange={handleUnitChange}
        />
        <ThdrDropdownField
          label="Auto-Quantity Basis"
          value={effectiveBasis}
          options={validBases.map((b) => ({
            value: b,
            label: MEASUREMENT_BASIS_LABELS[b],
          }))}
          onChange={(val) =>
            updateRoomServiceSelection(room.id, service, (current) => ({
              ...current,
              overrideMeasurementBasis: val,
              quantityManual: false,
            }))
          }
        />
      </div>

      {/* Quick Price Presets */}
      {presets.length > 0 && (
        <div className="mt-3">
          <div className="mb-1.5 text-[11px] font-bold" style={{ color: palette.textMuted }}>
            Rate Presets ({effectiveUnit})
          </div>
          <div className="flex flex-wrap gap-1.5">
            {presets.map((preset) => {
              const active = Math.abs(sel.rate - preset.amount) < 0.01;
              return (
                <SelectablePill
                  key={`${preset.label}-${preset.amount}`}
                  text={`${preset.label} ${EstimatorEngine.formatMoney(preset.amount, settings.currencySymbol)}`}
                  selected={active}
                  accentWhenSelected
                  onClick={() =>
                    updateRoomServiceSelection(room.id, service, (current) => ({
                      ...current,
                      rate: preset.amount,
                      rateInitialized: true,
                    }))
                  }
                />
              );
            })}
          </div>
        </div>
      )}

      {/* Quantity & Rate Inputs */}
      <div className="mt-3 grid grid-cols-2 sm:grid-cols-3 gap-2.5 items-end">
        <ThdrNumberField
          label={`Qty (${effectiveUnit})${sel.quantityManual ? ' · Manual' : ' · Auto'}`}
          value={sel.quantity}
          onChange={(val) =>
            updateRoomServiceSelection(room.id, service, (current) => ({
              ...current,
              quantity: val,
              quantityManual: true,
            }))
          }
        />
        <ThdrNumberField
          label={`Rate (${settings.currencySymbol}/${effectiveUnit})`}
          value={sel.rate}
          onChange={(val) =>
            updateRoomServiceSelection(room.id, service, (current) => ({
              ...current,
              rate: val,
              rateInitialized: true,
            }))
          }
        />
        <ThdrSecondaryButton
          onClick={() => resetRoomServiceQty(room.id, service)}
          className="col-span-2 sm:col-span-1 !min-h-[42px] !text-xs"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span>Reset Auto Qty</span>
        </ThdrSecondaryButton>
      </div>

      {/* Expandable Scope Subcategories, Questions & Notes */}
      <div className="mt-3">
        <button
          type="button"
          onClick={() => setScopeOpen((prev) => !prev)}
          className="flex w-full items-center justify-between rounded-xl border px-3 py-2 text-xs font-bold cursor-pointer"
          style={{
            backgroundColor: ColorHexCodec.hexWithAlpha(palette.surface, 0.72),
            borderColor: palette.outlineSubtle,
            color: palette.brandHighlight,
          }}
        >
          <span>
            Scope Details, Subcategories &amp; Questions
            {sel.selectedSubcategories.length > 0
              ? ` (${sel.selectedSubcategories.length} selected)`
              : ''}
          </span>
          {scopeOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        </button>

        {scopeOpen && (() => {
          const catalogSubs = serviceDef?.subcategories ?? [];
          const seenSubs = new Set(catalogSubs.map((s) => s.toLowerCase()));
          const extraPbSubs = pbItems
            .map((it) => it.item.trim())
            .filter((name) => {
              if (!name || seenSubs.has(name.toLowerCase())) return false;
              seenSubs.add(name.toLowerCase());
              return true;
            });
          const allSubs = [...catalogSubs, ...extraPbSubs];
          return (
          <div className="mt-3 flex flex-col gap-3">
            {allSubs.length > 0 && (
              <div>
                <div className="mb-1.5 text-xs font-bold" style={{ color: palette.textMuted }}>
                  Subcategories
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {allSubs.map((sub) => (
                    <SelectablePill
                      key={sub}
                      text={sub}
                      selected={sel.selectedSubcategories.includes(sub)}
                      onClick={() => handleToggleSubcategory(sub)}
                    />
                  ))}
                </div>
              </div>
            )}

            {serviceDef &&
              serviceDef.questions.map((q, idx) => {
                const qKey = `${service}_${idx}`;
                const answers = sel.questionAnswers[qKey] ?? [];
                return (
                  <div key={qKey}>
                    <div className="mb-1.5 text-xs font-bold" style={{ color: palette.textMuted }}>
                      {q.label}{' '}
                      <span className="font-normal opacity-75">
                        {q.isMulti ? '(select all that apply)' : '(single choice)'}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {q.options.map((opt) => (
                        <SelectablePill
                          key={opt}
                          text={opt}
                          selected={answers.includes(opt)}
                          accentWhenSelected
                          onClick={() => handleAnswerQuestion(qKey, opt, q.isMulti)}
                        />
                      ))}
                    </div>
                  </div>
                );
              })}

          </div>
          );
        })()}
      </div>

      {/* Service Scope Notes & Secondary Delete at Bottom of Card */}
      <div
        className="mt-3 pt-3 border-t flex flex-col gap-2.5"
        style={{ borderColor: palette.outlineSubtle }}
      >
        <ThdrTextField
          label="Service Scope Notes (printed on PDF)"
          value={sel.scopeNotes}
          onChange={(v) =>
            updateRoomServiceSelection(room.id, service, (current) => ({
              ...current,
              scopeNotes: v,
            }))
          }
          placeholder="Special prep, exclusions, finish notes..."
          multiline
          rows={2}
        />

        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => toggleRoomService(room.id, service)}
            title={`Remove ${service}`}
            className="inline-flex min-h-[34px] items-center justify-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-bold cursor-pointer transition-all hover:brightness-110 active:scale-[0.99]"
            style={{
              backgroundColor: palette.dangerBg,
              borderColor: ColorHexCodec.hexWithAlpha(palette.danger, 0.4),
              color: palette.danger,
            }}
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Remove {service}</span>
          </button>

          <ThdrPrimaryButton
            onClick={() => {
              if (onDoneAdvance) {
                onDoneAdvance();
              } else {
                handleToggle();
              }
            }}
            className="!min-h-[36px] !px-3.5 !py-1.5 !text-xs"
          >
            <span>{doneButtonLabel}</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </ThdrPrimaryButton>
        </div>
      </div>
        </>
      )}
    </ThdrSubCard>
  );
};
