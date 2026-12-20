import React, { useState } from 'react';
import { ChevronDown, ChevronUp, Trash2 } from 'lucide-react';
import { useEstimator } from '../context/EstimatorContext';
import {
  ConfirmActionDialog,
  SelectablePill,
  ThdrDangerButton,
  ThdrDropdownField,
  ThdrNumberField,
  ThdrSubCard,
  ThdrSwitchRow,
  ThdrTextField,
} from './CommonComponents';
import {
  ColorHexCodec,
  MEASUREMENT_BASIS_LABELS,
  PriceBookConstants,
  PriceBookItem,
  PriceViewMode,
  getDisplayUnitPrice,
  measurementBasisOptionsForUnit,
} from '../types/models';
import { EstimatorEngine } from '../domain/estimatorEngine';

export const PriceBookItemCard: React.FC<{
  item: PriceBookItem;
  viewMode: PriceViewMode;
  readOnly?: boolean;
  onUpdate: (item: PriceBookItem) => void;
  onDelete: (id: number) => void;
}> = ({ item, viewMode, readOnly = false, onUpdate, onDelete }) => {
  const { palette, settings } = useEstimator();
  const [expanded, setExpanded] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const displayedPrice = getDisplayUnitPrice(item, viewMode);
  const basisOptions = measurementBasisOptionsForUnit(item.unit);
  const isHourly = item.unit.toUpperCase() === 'HR';
  const pdfDescEnabled = item.pdfDescriptionEnabled !== false;
  const isActive = item.active !== false;
  const hasDesc = Boolean(item.description?.trim());

  const patchItem = (patch: Partial<PriceBookItem>) => {
    if (readOnly) return;
    const next: PriceBookItem = {
      ...item,
      ...patch,
      updatedAt: new Date().toISOString(),
    };
    if (
      next.unit.toUpperCase() === 'HR' &&
      (patch.hourlyRate !== undefined ||
        patch.estimatedCompletionHours !== undefined ||
        patch.unit !== undefined)
    ) {
      next.benchmarkUnitPrice = EstimatorEngine.round2(
        next.hourlyRate * next.estimatedCompletionHours
      );
    }
    onUpdate(next);
  };

  return (
    <ThdrSubCard>
      <button
        type="button"
        onClick={() => setExpanded((p) => !p)}
        className="flex w-full items-center justify-between gap-3 text-left cursor-pointer"
      >
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            {item.serviceId && (
              <span
                className="rounded px-1.5 py-0.5 text-[10px] font-mono-num font-extrabold"
                style={{
                  backgroundColor: ColorHexCodec.hexWithAlpha(palette.primary, 0.22),
                  color: '#FFFFFF',
                }}
              >
                {item.serviceId}
              </span>
            )}
            <span className="text-sm font-extrabold">{item.item}</span>
            <span
              className="rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase"
              style={{
                backgroundColor:
                  item.marketSection === 'Exterior'
                    ? ColorHexCodec.hexWithAlpha(palette.accent, 0.2)
                    : ColorHexCodec.hexWithAlpha(palette.primary, 0.16),
                color:
                  item.marketSection === 'Exterior' ? palette.accent : palette.brandHighlight,
              }}
            >
              {item.marketSection}
            </span>
            <span
              className="rounded px-1.5 py-0.5 text-[10px] font-bold uppercase"
              style={{
                backgroundColor: ColorHexCodec.hexWithAlpha('#E6E6E6', 0.14),
                color: pdfDescEnabled && hasDesc ? palette.brandHighlight : palette.textMuted,
              }}
            >
              {!hasDesc ? 'No Desc' : pdfDescEnabled ? 'PDF Desc ON' : 'PDF Desc OFF'}
            </span>
            {!isActive && (
              <span
                className="rounded px-1.5 py-0.5 text-[10px] font-bold uppercase border"
                style={{
                  borderColor: palette.primary,
                  color: '#E6E6E6',
                }}
              >
                Inactive
              </span>
            )}
          </div>
          <div className="mt-0.5 text-xs font-mono-num" style={{ color: palette.textMuted }}>
            Unit: {item.unit} · Labor {EstimatorEngine.formatMoney(item.laborRate, settings.currencySymbol)}/hr ·{' '}
            {item.crewAssumption}
          </div>
          {hasDesc && (
            <div className="mt-1 text-xs line-clamp-2" style={{ color: palette.textPrimary }}>
              {item.description}
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="text-right">
            <div
              className="text-sm sm:text-base font-extrabold font-mono-num"
              style={{ color: palette.accent }}
            >
              {EstimatorEngine.formatMoney(displayedPrice, settings.currencySymbol)}
            </div>
            <div className="text-[10px] font-bold" style={{ color: palette.textMuted }}>
              per {item.unit}
            </div>
          </div>
          {expanded ? (
            <ChevronUp className="h-4 w-4" style={{ color: palette.textMuted }} />
          ) : (
            <ChevronDown className="h-4 w-4" style={{ color: palette.textMuted }} />
          )}
        </div>
      </button>

      {expanded && (
        <div className="mt-3.5 flex flex-col gap-3 border-t pt-3" style={{ borderColor: palette.outlineSubtle }}>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <ThdrTextField
              label="Subcategory / Item Name"
              value={item.item}
              onChange={(v) => patchItem({ item: v })}
            />
            <div>
              <div className="mb-1 text-xs font-bold" style={{ color: palette.textMuted }}>
                Market Section
              </div>
              <div className="flex gap-2">
                {['Interior', 'Exterior'].map((sec) => (
                  <SelectablePill
                    key={sec}
                    text={sec}
                    selected={item.marketSection === sec}
                    accentWhenSelected={sec === 'Exterior'}
                    onClick={() => patchItem({ marketSection: sec })}
                  />
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <ThdrDropdownField
              label="Unit"
              value={item.unit}
              options={PriceBookConstants.STANDARD_UNITS.map((u) => ({
                value: u,
                label: PriceBookConstants.describeUnit(u),
              }))}
              onChange={(u) => patchItem({ unit: u, measurementBasis: 'auto' })}
            />
            <ThdrDropdownField
              label="Measurement Basis"
              value={item.measurementBasis}
              options={basisOptions.map((b) => ({
                value: b,
                label: MEASUREMENT_BASIS_LABELS[b],
              }))}
              onChange={(b) => patchItem({ measurementBasis: b })}
            />
          </div>

          {isHourly && (
            <div
              className="rounded-xl border p-2.5 text-xs font-mono-num"
              style={{
                backgroundColor: ColorHexCodec.hexWithAlpha(palette.primary, 0.12),
                borderColor: palette.outline,
                color: palette.brandHighlight,
              }}
            >
              Hourly Formula: {EstimatorEngine.formatMoney(item.hourlyRate, settings.currencySymbol)}/hr ×{' '}
              {EstimatorEngine.formatQty(item.estimatedCompletionHours)} est. hrs ={' '}
              <strong>
                {EstimatorEngine.formatMoney(
                  item.hourlyRate * item.estimatedCompletionHours,
                  settings.currencySymbol
                )}
              </strong>{' '}
              benchmark price
            </div>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <ThdrNumberField
              label="Benchmark Price"
              value={item.benchmarkUnitPrice}
              onChange={(v) => patchItem({ benchmarkUnitPrice: v })}
            />
            <ThdrNumberField
              label="Low Rate"
              value={item.lowUnitPrice}
              onChange={(v) => patchItem({ lowUnitPrice: v })}
            />
            <ThdrNumberField
              label="High Rate"
              value={item.highUnitPrice}
              onChange={(v) => patchItem({ highUnitPrice: v })}
            />
            <ThdrNumberField
              label="Min Labor Charge"
              value={item.minimumLaborCharge}
              onChange={(v) => patchItem({ minimumLaborCharge: v })}
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <ThdrNumberField
              label="Hourly Rate"
              value={item.hourlyRate}
              onChange={(v) => patchItem({ hourlyRate: v })}
            />
            <ThdrNumberField
              label="Labor Rate"
              value={item.laborRate}
              onChange={(v) => patchItem({ laborRate: v })}
            />
            <ThdrNumberField
              label="Est. Hours"
              value={item.estimatedCompletionHours}
              onChange={(v) => patchItem({ estimatedCompletionHours: v })}
            />
            <ThdrNumberField
              label="Bench Hrs/Unit"
              value={item.benchmarkLaborHoursPerUnit}
              onChange={(v) => patchItem({ benchmarkLaborHoursPerUnit: v })}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <ThdrTextField
              label="Crew Assumption"
              value={item.crewAssumption}
              onChange={(v) => patchItem({ crewAssumption: v })}
            />
            <ThdrTextField
              label="Cleanup / Source Status"
              value={item.cleanupIncluded}
              onChange={(v) => patchItem({ cleanupIncluded: v })}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <ThdrSwitchRow
              label="Material Included"
              checked={item.materialIncluded}
              onChange={(v) => patchItem({ materialIncluded: v })}
            />
            <ThdrSwitchRow
              label="Equipment Included"
              checked={item.equipmentIncluded}
              onChange={(v) => patchItem({ equipmentIncluded: v })}
            />
            <ThdrSwitchRow
              label="Permits Included"
              checked={item.permitsIncluded}
              onChange={(v) => patchItem({ permitsIncluded: v })}
            />
          </div>

          {/* Owner-Controlled Customer-Facing Service Description & PDF Flags */}
          <div
            className="rounded-[8px] border p-3 flex flex-col gap-2.5"
            style={{
              backgroundColor: ColorHexCodec.hexWithAlpha(palette.bg, 0.65),
              borderColor: palette.primary,
            }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-extrabold uppercase tracking-wider" style={{ color: palette.brandHighlight }}>
                Customer-Facing PDF Service Description
              </div>
              <div className="text-[11px] font-mono-num" style={{ color: palette.textMuted }}>
                service_id: {item.serviceId || 'UNMATCHED'} · category_id: {item.categoryId || '—'}
              </div>
            </div>
            {readOnly ? (
              <div className="text-xs leading-relaxed" style={{ color: palette.textPrimary }}>
                {item.description?.trim() || 'No customer-facing description assigned.'}
                <div className="mt-1.5 text-[11px]" style={{ color: palette.textMuted }}>
                  Read-only: Only the Owner / Administrator can modify official Price Book service descriptions.
                </div>
              </div>
            ) : (
              <>
                <ThdrTextField
                  label="Customer-Facing Description (printed directly below service name on Estimate PDF)"
                  value={item.description ?? ''}
                  onChange={(v) =>
                    patchItem({
                      description: v,
                      descriptionStatus: 'owner_approved',
                    })
                  }
                  placeholder="Enter customer-facing scope description for estimates & PDFs..."
                  multiline
                  rows={3}
                />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <ThdrSwitchRow
                    label="Include Description on PDF"
                    checked={pdfDescEnabled}
                    onChange={(v) => patchItem({ pdfDescriptionEnabled: v })}
                  />
                  <ThdrSwitchRow
                    label="Service Active"
                    checked={isActive}
                    onChange={(v) => patchItem({ active: v })}
                  />
                </div>
              </>
            )}
          </div>

          <ThdrTextField
            label="Internal Scope Notes"
            value={item.scopeNotes}
            onChange={(v) => patchItem({ scopeNotes: v })}
            multiline
            rows={2}
          />

          {!readOnly && (
            <div className="flex justify-end">
              <ThdrDangerButton onClick={() => setConfirmDelete(true)}>
                <Trash2 className="h-4 w-4" />
                <span>Delete Item</span>
              </ThdrDangerButton>
            </div>
          )}
        </div>
      )}

      {confirmDelete && (
        <ConfirmActionDialog
          title="Delete Price Book Item?"
          message={`Remove "${item.item}" from "${item.category}"?`}
          confirmText="Delete"
          onConfirm={() => onDelete(item.id)}
          onDismiss={() => setConfirmDelete(false)}
        />
      )}
    </ThdrSubCard>
  );
};
