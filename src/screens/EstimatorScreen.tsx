import React from 'react';
import { Home, Plus, Printer, Save, Calculator, Trees } from 'lucide-react';
import { useCloudPlatform } from '../context/CloudPlatformContext';
import { useEstimator } from '../context/EstimatorContext';
import {
  ThdrCard,
  ThdrPrimaryButton,
  ThdrSecondaryButton,
  ThdrTextField,
} from '../components/CommonComponents';
import { EstimatorDocumentHeaderSection } from '../components/EstimatorDocumentHeaderSection';
import { RoomCard } from '../components/RoomCard';
import {
  ColorHexCodec,
  DocumentType,
  EstimateSide,
  documentTypeTitle,
} from '../types/models';
import { EstimatorEngine } from '../domain/estimatorEngine';

export const EstimatorScreen: React.FC = () => {
  const {
    draft,
    takeoff,
    palette,
    settings,
    setEstimateSide,
    addRoom,
    setDraftField,
    saveCurrentDocument,
    openPdfPreview,
    setRoute,
  } = useEstimator();
  const { isFieldUser } = useCloudPlatform();

  const isProposal = draft.docType === DocumentType.PROPOSAL;

  const handleStartArea = (side: EstimateSide) => {
    setEstimateSide(side);
    addRoom('', side);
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
      <EstimatorDocumentHeaderSection />

      {/* Simplified Interior / Exterior Starter Card */}
      <ThdrCard>
        <div>
          <h2 className="text-base font-extrabold">
            {draft.rooms.length === 0 ? 'Select Interior or Exterior' : 'Add Another Area'}
          </h2>
          <p className="text-xs mt-0.5" style={{ color: palette.textMuted }}>
            Choose Interior or Exterior to open a measurement &amp; pricing card and enter the area name.
          </p>
        </div>

        <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => handleStartArea(EstimateSide.INTERIOR)}
            className="flex items-center justify-between gap-3 rounded-xl border p-3.5 text-left transition-all active:scale-[0.99] cursor-pointer hover:brightness-95"
            style={{
              backgroundColor: ColorHexCodec.hexWithAlpha(palette.primary, 0.08),
              borderColor: ColorHexCodec.hexWithAlpha(palette.primary, 0.35),
              color: palette.textPrimary,
            }}
          >
            <div className="flex items-center gap-3 min-w-0">
              <div
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
                style={{
                  backgroundColor: ColorHexCodec.hexWithAlpha(palette.primary, 0.16),
                  color: palette.brandHighlight,
                }}
              >
                <Home className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-extrabold">Interior</div>
                <div className="text-xs truncate" style={{ color: palette.textMuted }}>
                  Name room, enter dimensions &amp; select services
                </div>
              </div>
            </div>
            <div
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
              style={{
                backgroundColor: ColorHexCodec.hexWithAlpha(palette.primary, 0.16),
                color: palette.brandHighlight,
              }}
            >
              <Plus className="h-4 w-4" />
            </div>
          </button>

          <button
            type="button"
            onClick={() => handleStartArea(EstimateSide.EXTERIOR)}
            className="flex items-center justify-between gap-3 rounded-xl border p-3.5 text-left transition-all active:scale-[0.99] cursor-pointer hover:brightness-95"
            style={{
              backgroundColor: ColorHexCodec.hexWithAlpha(palette.accent, 0.08),
              borderColor: ColorHexCodec.hexWithAlpha(palette.accent, 0.35),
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
                  Name exterior area, enter dimensions &amp; select services
                </div>
              </div>
            </div>
            <div
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
              style={{
                backgroundColor: ColorHexCodec.hexWithAlpha(palette.accent, 0.18),
                color: palette.accent,
              }}
            >
              <Plus className="h-4 w-4" />
            </div>
          </button>
        </div>
      </ThdrCard>

      {/* Room Cards List */}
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
                  <th className="px-3 py-2 text-right font-extrabold">Estimated Qty</th>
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

      {/* Estimate / Proposal Summary Gradient Box */}
      <div
        className="rounded-2xl p-5 shadow-md"
        style={{
          background: palette.headerGradientCss,
          border: `1.5px solid ${palette.accent}`,
          color: palette.headerText,
        }}
      >
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <div
              className="text-xs font-extrabold uppercase tracking-wider"
              style={{ color: palette.headerMuted }}
            >
              {documentTypeTitle(draft.docType)} Grand Total
            </div>
            <div className="mt-1 text-3xl sm:text-4xl font-extrabold font-mono-num">
              {EstimatorEngine.formatMoney(takeoff.grandTotal, settings.currencySymbol)}
            </div>
            {isProposal && (
              <div className="mt-1 text-xs font-bold" style={{ color: palette.headerMuted }}>
                Deposit Due ({EstimatorEngine.formatQty(depositPct)}%):{' '}
                <span className="font-mono-num text-white">
                  {EstimatorEngine.formatMoney(depositAmt, settings.currencySymbol)}
                </span>
              </div>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            <ThdrPrimaryButton orangeAccent onClick={() => saveCurrentDocument()}>
              <Save className="h-4 w-4" />
              <span>Save {documentTypeTitle(draft.docType)}</span>
            </ThdrPrimaryButton>
            <button
              type="button"
              onClick={() => openPdfPreview()}
              className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl border border-white/40 bg-white/15 px-4 py-2 text-sm font-bold text-white hover:bg-white/25 cursor-pointer"
            >
              <Printer className="h-4 w-4" />
              <span>Print / Save PDF</span>
            </button>
          </div>
        </div>

        {/* Discount & Tax Controls */}
        <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="rounded-xl bg-[#0B1E36]/25 border border-white/15 p-3">
            <ThdrTextField
              label={`Discount (${settings.currencySymbol})`}
              type="number"
              value={draft.discountText}
              onChange={(v) => setDraftField({ discountText: v })}
              placeholder="0"
              className="[&_span]:!text-white/90"
            />
          </div>
          <div className="rounded-xl bg-[#0B1E36]/25 border border-white/15 p-3">
            <ThdrTextField
              label="Tax (%)"
              type="number"
              value={draft.taxText}
              onChange={(v) => setDraftField({ taxText: v })}
              placeholder="0"
              className="[&_span]:!text-white/90"
            />
          </div>
        </div>

        {/* Totals & Service Breakdown */}
        <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-3 text-xs sm:text-sm">
          <div className="rounded-xl bg-black/20 p-3.5 space-y-1.5">
            <div className="flex justify-between">
              <span className="opacity-85">Services Subtotal</span>
              <span className="font-bold font-mono-num">
                {EstimatorEngine.formatMoney(takeoff.serviceTotal, settings.currencySymbol)}
              </span>
            </div>
            {discountNum > 0 && (
              <div className="flex justify-between">
                <span className="opacity-85">Discount</span>
                <span className="font-bold font-mono-num">
                  -{EstimatorEngine.formatMoney(discountNum, settings.currencySymbol)}
                </span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="opacity-85">Tax ({EstimatorEngine.formatQty(taxPct)}%)</span>
              <span className="font-bold font-mono-num">
                {EstimatorEngine.formatMoney(taxAmt, settings.currencySymbol)}
              </span>
            </div>
            {settings.showInternalCostProfit && !isFieldUser && (
              <>
                <div className="my-1.5 border-t border-white/20" />
                <div className="flex justify-between text-xs opacity-90">
                  <span>Internal Job Cost (est.)</span>
                  <span className="font-mono-num font-bold">
                    {EstimatorEngine.formatMoney(takeoff.jobCost, settings.currencySymbol)}
                  </span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="font-bold">Est. Gross Profit</span>
                  <span
                    className="font-mono-num font-extrabold"
                    style={{ color: '#A9F5B8' }}
                  >
                    {EstimatorEngine.formatMoney(takeoff.grossProfit, settings.currencySymbol)}
                  </span>
                </div>
              </>
            )}
          </div>

          <div className="rounded-xl bg-black/20 p-3.5">
            <div className="mb-1.5 text-xs font-extrabold uppercase tracking-wider opacity-85">
              Service Breakdown
            </div>
            {breakdownEntries.length === 0 ? (
              <div className="text-xs opacity-75">No billable services selected yet.</div>
            ) : (
              <div className="space-y-1">
                {breakdownEntries.map(([svc, amt]) => (
                  <div key={svc} className="flex justify-between text-xs">
                    <span className="truncate pr-2">{svc}</span>
                    <span className="font-bold font-mono-num">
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
