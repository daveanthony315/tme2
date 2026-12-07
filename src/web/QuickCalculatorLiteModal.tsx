import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Calculator,
  CheckCircle2,
  Home,
  RotateCcw,
  Ruler,
  Trees,
  X,
} from 'lucide-react';
import { PriceBookItem } from '../types/models';
import { GalleryPhotoSide, PublicProfileData } from '../types/cloudModels';
import { EstimatorEngine } from '../domain/estimatorEngine';
import {
  ServiceFolderDefinition,
  calculateQuickLiteRange,
} from '../domain/serviceGalleryCatalog';
import { CustomerEstimateSummaryPayload } from './CustomerSelfEstimatorCard';

interface QuickCalculatorLiteModalProps {
  open: boolean;
  onClose: () => void;
  folders: ServiceFolderDefinition[];
  priceBook: PriceBookItem[];
  currencySymbol: string;
  publicProfile: PublicProfileData;
  initialFolderId?: string | null;
  onSendToQuote: (payload: CustomerEstimateSummaryPayload) => void;
  onOpenFullEstimator: (estimatorCategoryId: string) => void;
}

type FinishTier = 'standard' | 'midrange' | 'custom';

const FINISH_TIERS: { id: FinishTier; label: string; note: string }[] = [
  { id: 'standard', label: 'Standard', note: 'Clean builder-grade refresh' },
  { id: 'midrange', label: 'Mid-Range', note: 'Most popular finishes' },
  { id: 'custom', label: 'Custom', note: 'Upgraded architectural spec' },
];

export const QuickCalculatorLiteModal: React.FC<QuickCalculatorLiteModalProps> = ({
  open,
  onClose,
  folders,
  priceBook,
  currencySymbol,
  publicProfile,
  initialFolderId,
  onSendToQuote,
  onOpenFullEstimator,
}) => {
  const defaultFolder = useMemo(() => {
    if (initialFolderId) {
      const match = folders.find((f) => f.folderId === initialFolderId);
      if (match) return match;
    }
    return folders[0];
  }, [folders, initialFolderId]);

  const [side, setSide] = useState<GalleryPhotoSide>(defaultFolder?.side ?? 'interior');
  const [selectedFolderId, setSelectedFolderId] = useState<string>(
    defaultFolder?.folderId ?? 'kitchens'
  );
  const [qty, setQty] = useState<number>(defaultFolder?.quickCalcDefaultQty ?? 180);
  const [finishTier, setFinishTier] = useState<FinishTier>('midrange');

  useEffect(() => {
    if (!open) return;
    const target =
      (initialFolderId && folders.find((f) => f.folderId === initialFolderId)) || folders[0];
    if (target) {
      setSide(target.side);
      setSelectedFolderId(target.folderId);
      setQty(target.quickCalcDefaultQty);
      setFinishTier('midrange');
    }
  }, [open, initialFolderId, folders]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const sideFolders = useMemo(
    () => folders.filter((f) => f.side === side),
    [folders, side]
  );

  const activeFolder = useMemo(
    () =>
      sideFolders.find((f) => f.folderId === selectedFolderId) ||
      sideFolders[0] ||
      folders[0],
    [sideFolders, selectedFolderId, folders]
  );

  const handleSideChange = (nextSide: GalleryPhotoSide) => {
    setSide(nextSide);
    const first = folders.find((f) => f.side === nextSide);
    if (first) {
      setSelectedFolderId(first.folderId);
      setQty(first.quickCalcDefaultQty);
    }
  };

  const handleFolderChange = (folderId: string) => {
    setSelectedFolderId(folderId);
    const found = folders.find((f) => f.folderId === folderId);
    if (found) {
      setQty(found.quickCalcDefaultQty);
    }
  };

  const range = useMemo(() => {
    if (!activeFolder) return { low: 0, high: 0, matchedItemCount: 0 };
    return calculateQuickLiteRange({
      folder: activeFolder,
      qty,
      finishTier,
      priceBook,
      renovationLowPerSqFt: publicProfile.renovationLowPerSqFt,
      renovationHighPerSqFt: publicProfile.renovationHighPerSqFt,
    });
  }, [
    activeFolder,
    qty,
    finishTier,
    priceBook,
    publicProfile.renovationLowPerSqFt,
    publicProfile.renovationHighPerSqFt,
  ]);

  if (!open || !activeFolder) return null;

  const tierLabel = FINISH_TIERS.find((t) => t.id === finishTier)?.label ?? 'Mid-Range';

  const handleSendQuote = () => {
    const payload: CustomerEstimateSummaryPayload = {
      side,
      primaryServiceLabel: activeFolder.title,
      subcategoryLabel: `${tierLabel} Finish Spec`,
      totalMeasureQty: qty,
      totalLow: range.low,
      totalHigh: range.high,
      compactBadgeText: `${activeFolder.title} · ${qty.toLocaleString()} (${tierLabel})`,
      scopeSummaryText: `EZ Estimator Lite Quick Calculation\nDivision: ${side === 'interior' ? 'Interior Renovations' : 'Exterior Renovations'}\nService: ${activeFolder.title}\nEstimated Size: ${qty.toLocaleString()} — ${activeFolder.quickCalcUnitLabel}\nFinish Spec: ${tierLabel}\nPreliminary Range: ${EstimatorEngine.formatMoney(range.low, currencySymbol)} – ${EstimatorEngine.formatMoney(range.high, currencySymbol)}\n\nPlease contact me to verify on-site dimensions and provide a formal proposal.`,
      measurementsSummary: `${qty.toLocaleString()} (${activeFolder.quickCalcUnitLabel})`,
      projectDescription: `${activeFolder.title} (${tierLabel} finish tier)`,
      additionalNotes: 'Generated via EZ Estimator Lite Quick Calculator.',
      projectCondition: 'Standard',
      renovationProjectType: activeFolder.title,
      isPreliminaryEstimate: true,
    };
    onClose();
    onSendToQuote(payload);
  };

  const handleReset = () => {
    setQty(activeFolder.quickCalcDefaultQty);
    setFinishTier('midrange');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-[#040B1A]/80 backdrop-blur-md overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ez-estimator-lite-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative w-full max-w-xl my-auto rounded-3xl bg-[#0B1F45]/95 border border-[#244675] shadow-[0_24px_70px_rgba(2,8,20,0.75)] overflow-hidden text-white">
        {/* Modal Header */}
        <div className="px-5 sm:px-6 py-4 bg-[#071329]/85 border-b border-[#244675] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#075BFF]/20 border border-[#16A8FF]/50 text-[#16A8FF] shrink-0">
              <Calculator className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-display-thdr font-bold uppercase tracking-[0.18em] text-[#FF8A24]">
                EZ Estimator Lite
              </div>
              <h2
                id="ez-estimator-lite-title"
                className="font-display-thdr text-base sm:text-lg font-extrabold text-white truncate"
              >
                Quick Project Ballpark Calculator
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close quick calculator"
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#244675] bg-[#142746]/80 text-[#EAF2FF] hover:border-[#16A8FF] hover:text-white cursor-pointer shrink-0 transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-5 sm:p-6 space-y-5 max-h-[82vh] overflow-y-auto">
          {/* Step 1: Division Toggle */}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => handleSideChange('interior')}
              className={`min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-xs sm:text-sm font-extrabold uppercase tracking-wider transition-all cursor-pointer ${
                side === 'interior'
                  ? 'bg-[#075BFF] border-[#16A8FF] text-white shadow-[0_0_16px_rgba(7,91,255,0.45)]'
                  : 'bg-[#071329]/70 border-[#244675] text-[#8CCBFF] hover:border-[#16A8FF]'
              }`}
            >
              <Home className="h-4 w-4 shrink-0" />
              <span>Interior</span>
            </button>
            <button
              type="button"
              onClick={() => handleSideChange('exterior')}
              className={`min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-xs sm:text-sm font-extrabold uppercase tracking-wider transition-all cursor-pointer ${
                side === 'exterior'
                  ? 'bg-[#075BFF] border-[#16A8FF] text-white shadow-[0_0_16px_rgba(7,91,255,0.45)]'
                  : 'bg-[#071329]/70 border-[#244675] text-[#8CCBFF] hover:border-[#16A8FF]'
              }`}
            >
              <Trees className="h-4 w-4 shrink-0" />
              <span>Exterior</span>
            </button>
          </div>

          {/* Step 2: Service Selector */}
          <div className="space-y-1.5">
            <label
              htmlFor="quick-calc-service"
              className="block text-xs font-bold uppercase tracking-wider text-[#8CCBFF]"
            >
              Select Service Category
            </label>
            <select
              id="quick-calc-service"
              value={activeFolder.folderId}
              onChange={(e) => handleFolderChange(e.target.value)}
              className="w-full min-h-[46px] rounded-xl border border-[#244675] bg-[#071329]/90 px-3.5 py-2.5 text-sm font-bold text-white focus:outline-none focus:border-[#16A8FF]"
            >
              {sideFolders.map((folder) => (
                <option
                  key={folder.folderId}
                  value={folder.folderId}
                  className="bg-[#071329] text-white"
                >
                  {folder.title} — {folder.shortTagline}
                </option>
              ))}
            </select>
          </div>

          {/* Step 3: Size Slider & Numeric Input */}
          <div className="rounded-2xl border border-[#244675] bg-[#071329]/70 p-4 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <label
                htmlFor="quick-calc-qty"
                className="text-xs font-bold text-[#EAF2FF] flex items-center gap-1.5"
              >
                <Ruler className="h-3.5 w-3.5 text-[#16A8FF] shrink-0" />
                <span>{activeFolder.quickCalcUnitLabel}</span>
              </label>
              <input
                id="quick-calc-qty"
                type="number"
                min={activeFolder.quickCalcMinQty}
                max={activeFolder.quickCalcMaxQty * 2}
                step={activeFolder.quickCalcStep}
                value={qty}
                onChange={(e) => {
                  const n = Number(e.target.value);
                  setQty(Number.isFinite(n) && n >= 1 ? n : activeFolder.quickCalcMinQty);
                }}
                className="w-24 rounded-lg border border-[#244675] bg-[#0B1F45] px-2.5 py-1.5 text-right font-mono text-sm font-extrabold text-white focus:outline-none focus:border-[#16A8FF]"
              />
            </div>

            <input
              type="range"
              aria-label={activeFolder.quickCalcUnitLabel}
              min={activeFolder.quickCalcMinQty}
              max={activeFolder.quickCalcMaxQty}
              step={activeFolder.quickCalcStep}
              value={Math.min(activeFolder.quickCalcMaxQty, Math.max(activeFolder.quickCalcMinQty, qty))}
              onChange={(e) => setQty(Number(e.target.value))}
              className="w-full accent-[#FF8A24] cursor-pointer"
            />
            <div className="flex items-center justify-between text-[11px] font-mono text-[#8CCBFF]/80">
              <span>{activeFolder.quickCalcMinQty.toLocaleString()}</span>
              <span>{activeFolder.quickCalcMaxQty.toLocaleString()}+</span>
            </div>
          </div>

          {/* Step 4: Finish Specification */}
          <div className="space-y-2">
            <div className="text-xs font-bold uppercase tracking-wider text-[#8CCBFF]">
              Finish Specification
            </div>
            <div className="grid grid-cols-3 gap-2">
              {FINISH_TIERS.map((tier) => {
                const active = finishTier === tier.id;
                return (
                  <button
                    key={tier.id}
                    type="button"
                    onClick={() => setFinishTier(tier.id)}
                    className={`rounded-xl border p-2.5 text-left transition-all cursor-pointer ${
                      active
                        ? 'bg-[#075BFF]/25 border-[#16A8FF] text-white'
                        : 'bg-[#071329]/65 border-[#244675] text-[#EAF2FF]/80 hover:border-[#16A8FF]/70'
                    }`}
                  >
                    <div className="text-xs font-extrabold text-white">{tier.label}</div>
                    <div className="text-[10px] text-[#8CCBFF] mt-0.5 leading-snug">
                      {tier.note}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Live Output Range Card */}
          <div className="rounded-2xl border border-[#FF8A24]/60 bg-gradient-to-br from-[#142746] to-[#071329] p-4 sm:p-5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-display-thdr font-bold uppercase tracking-[0.16em] text-[#FF8A24]">
                Preliminary Ballpark Range
              </span>
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-[#8CCBFF] hover:text-white cursor-pointer"
              >
                <RotateCcw className="h-3 w-3" />
                <span>Reset</span>
              </button>
            </div>

            <div className="font-mono text-2xl sm:text-3xl font-black text-white tabular-nums tracking-tight">
              {EstimatorEngine.formatMoney(range.low, currencySymbol)}
              <span className="text-[#8CCBFF] mx-2">–</span>
              {EstimatorEngine.formatMoney(range.high, currencySymbol)}
            </div>

            <div className="flex items-center gap-1.5 text-[11px] text-[#EAF2FF]/80">
              <CheckCircle2 className="h-3.5 w-3.5 text-[#26B765] shrink-0" />
              <span>
                Planning estimate for {activeFolder.title}. Final written pricing is confirmed
                after an on-site walkthrough.
              </span>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
            <button
              type="button"
              onClick={handleSendQuote}
              className="flex-1 min-h-[48px] inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl thdr-btn-orange font-display-thdr font-extrabold text-xs uppercase tracking-wider cursor-pointer"
            >
              <span>Request Official Quote</span>
              <ArrowRight className="h-4 w-4 shrink-0" />
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenFullEstimator(activeFolder.estimatorCategoryId);
              }}
              className="sm:w-auto min-h-[48px] inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl border border-[#244675] bg-[#142746]/85 hover:border-[#16A8FF] text-white font-display-thdr font-bold text-xs uppercase tracking-wider cursor-pointer transition-colors"
            >
              <Ruler className="h-4 w-4 text-[#16A8FF] shrink-0" />
              <span>Full Estimator</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
