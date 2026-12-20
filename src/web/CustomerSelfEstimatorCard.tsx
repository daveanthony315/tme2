import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Calculator,
  Check,
  CheckCircle2,
  ClipboardList,
  Download,
  Edit3,
  FileText,
  Layers,
  Lock,
  Mail,
  Plus,
  Printer,
  RefreshCw,
  RotateCcw,
  Ruler,
  Send,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { PriceBookItem } from '../types/models';
import { PublicProfileData } from '../types/cloudModels';
import { useCloudPlatform } from '../context/CloudPlatformContext';
import {
  CustomerCategoryId,
  CustomerEstimateInput,
  CustomerSide,
  EstimatorEngine,
  RENOVATION_CONDITIONS,
  RENOVATION_PROJECT_TYPES,
  buildUnifiedCustomerCategories,
  computeCustomerEstimate,
} from '../domain/estimatorEngine';
import {
  QUICK_CALCULATOR_TABS,
  QuickCalculatorTabId,
  calculateQuickCalculatorRange,
  mapFolderIdToQuickCalcTab,
} from '../domain/serviceGalleryCatalog';
import {
  buildCustomerPreliminaryEstimateHtml,
  downloadHtmlAsFile,
  printHtmlViaHiddenIframe,
} from '../domain/printHelper';
import { LockedPdfDocumentFrame } from '../components/CommonComponents';
import { AiCompletedScopePayload, AiProjectIntakeTab } from './AiProjectIntakeTab';

export interface CustomerEstimateSummaryPayload {
  side: CustomerSide;
  primaryServiceLabel: string;
  subcategoryLabel: string;
  compactBadgeText: string;
  totalMeasureQty: number;
  totalLow: number;
  totalHigh: number;
  scopeSummaryText: string;
  measurementsSummary: string;
  projectDescription: string;
  additionalNotes: string;
  projectCondition: string;
  renovationProjectType: string;
  isPreliminaryEstimate: true;
}

export interface CustomerRegisteredContact {
  name: string;
  email: string;
  phone: string;
}

export interface EstimatorStep1Trigger {
  tab: 'ai' | 'quick';
  folderId?: string | null;
  nonce: number;
}

interface CustomerSelfEstimatorCardProps {
  priceBook: PriceBookItem[];
  currencySymbol?: string;
  publicProfile: PublicProfileData;
  externalCategoryTrigger?: string | null;
  externalStep1Trigger?: EstimatorStep1Trigger | null;
  onSendToQuote: (payload: CustomerEstimateSummaryPayload) => void;
  onCustomerRegistered?: (contact: CustomerRegisteredContact) => void;
}

type QuickFinishTier = 'standard' | 'midrange' | 'custom';

const QUICK_FINISH_TIERS: { id: QuickFinishTier; label: string; note: string }[] = [
  { id: 'standard', label: 'Standard', note: 'Clean builder-grade refresh' },
  { id: 'midrange', label: 'Mid-Range', note: 'Most popular finishes' },
  { id: 'custom', label: 'Custom', note: 'Upgraded architectural spec' },
];

const DEFAULT_INPUT: CustomerEstimateInput = {
  side: 'interior',
  categoryId: 'drywall',
  subcategoryId: 'drywall_hang_finish',
  lengthFt: 0,
  widthFt: 0,
  heightFt: 0,
  includeCeiling: false,
  includeTrimLf: false,
  trimLinearFt: 0,
  transitionLinearFt: 0,
  doorCount: 0,
  areas: [{ label: 'Main Room', lengthFt: 0, widthFt: 0 }],
  walls: [{ label: 'Wall 1', lengthFt: 0, heightFt: 0 }],
  gables: [],
  openingDeductionSqFt: 0,
  openings: [{ label: 'Opening 1', widthFt: 0, heightFt: 0 }],
  linearRunsFt: [0],
  roofSections: [{ label: 'Main Roof', lengthFt: 0, widthFt: 0, rise: 6, run: 12 }],
  unitCount: 0,
  renovationProjectType: RENOVATION_PROJECT_TYPES[0],
  projectDescription: '',
  projectCondition: RENOVATION_CONDITIONS[0],
  additionalNotes: '',
};

const PITCH_OPTIONS = [
  { rise: 0, label: 'Flat (0/12)' },
  { rise: 4, label: 'Low Slope (4/12)' },
  { rise: 6, label: 'Standard Pitch (6/12)' },
  { rise: 8, label: 'Moderate Steep (8/12)' },
  { rise: 10, label: 'Steep (10/12)' },
  { rise: 12, label: 'Very Steep (12/12)' },
];

const EstimatorNumberInput: React.FC<{
  id?: string;
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: string | number;
  integerOnly?: boolean;
  placeholder?: string;
  className?: string;
}> = ({
  id,
  value,
  onChange,
  min = 0,
  max,
  step = '0.5',
  integerOnly = false,
  placeholder = '0',
  className = '',
}) => {
  const safeValue = Number.isFinite(value) && value >= min ? value : min;
  const [text, setText] = useState(String(safeValue));
  const focusedRef = useRef(false);
  const justFocusedRef = useRef(false);

  useEffect(() => {
    if (focusedRef.current) return;
    const parsed = integerOnly ? parseInt(text, 10) : parseFloat(text);
    const normalized = Number.isFinite(parsed) ? parsed : min;
    if (text === '' || Math.abs(normalized - safeValue) > 1e-6) {
      setText(String(safeValue));
    }
  }, [safeValue, text, min, integerOnly]);

  return (
    <input
      id={id}
      type="number"
      inputMode={integerOnly ? 'numeric' : 'decimal'}
      min={min}
      max={max}
      step={step}
      value={text}
      placeholder={placeholder}
      onFocus={(e) => {
        const el = e.currentTarget;
        focusedRef.current = true;
        justFocusedRef.current = true;
        try {
          el.select();
        } catch {
          // ignore
        }
        requestAnimationFrame(() => {
          try {
            el.select();
          } catch {
            // ignore
          }
        });
      }}
      onMouseUp={(e) => {
        if (justFocusedRef.current) {
          e.preventDefault();
          justFocusedRef.current = false;
        }
      }}
      onBlur={() => {
        focusedRef.current = false;
        justFocusedRef.current = false;
        const n = integerOnly ? parseInt(text, 10) : parseFloat(text);
        const clamped = Number.isFinite(n)
          ? Math.max(min, max !== undefined ? Math.min(max, n) : n)
          : min;
        setText(String(clamped));
        if (Math.abs(clamped - safeValue) > 1e-6) {
          onChange(clamped);
        }
      }}
      onChange={(e) => {
        const raw = e.target.value;
        setText(raw);
        const n = integerOnly ? parseInt(raw, 10) : parseFloat(raw);
        const clamped = Number.isFinite(n)
          ? Math.max(min, max !== undefined ? Math.min(max, n) : n)
          : min;
        onChange(clamped);
      }}
      className={className}
    />
  );
};

export const CustomerSelfEstimatorCard: React.FC<CustomerSelfEstimatorCardProps> = ({
  priceBook,
  currencySymbol = '$',
  publicProfile,
  externalCategoryTrigger,
  externalStep1Trigger,
  onSendToQuote,
  onCustomerRegistered,
}) => {
  const { activeTenantId, isVerifiedContractor, submitPublicQuoteRequest } = useCloudPlatform();
  const regStorageKey = `tme_customer_reg_${activeTenantId}`;

  // Unified Price Book categories (all 10 core trades + any additional live Price Book categories, zero duplicates)
  const unifiedCategories = useMemo(
    () => buildUnifiedCustomerCategories(priceBook),
    [priceBook]
  );

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [step1Tab, setStep1Tab] = useState<'ai' | 'quick'>('ai');
  const [aiContext, setAiContext] = useState<AiCompletedScopePayload | null>(null);
  const [input, setInput] = useState<CustomerEstimateInput>(DEFAULT_INPUT);
  const [refreshTick, setRefreshTick] = useState(0);
  const [lastRefreshedLabel, setLastRefreshedLabel] = useState<string | null>(null);
  const [pdfPreviewHtml, setPdfPreviewHtml] = useState<string | null>(null);
  const cardTopRef = useRef<HTMLDivElement | null>(null);

  // Integrated 7-Tab Quick Calculator state (all measurements start at 0)
  const [quickTabId, setQuickTabId] = useState<QuickCalculatorTabId>('drywall');
  const [quickQty, setQuickQty] = useState<number>(0);
  const [quickTier, setQuickTier] = useState<QuickFinishTier>('midrange');

  // Customer Email Registration Gate state (required for Save, Print, or Forward Estimate)
  const [registeredCustomer, setRegisteredCustomer] = useState<CustomerRegisteredContact | null>(
    () => {
      try {
        const raw = sessionStorage.getItem(regStorageKey);
        if (!raw) return null;
        const parsed = JSON.parse(raw) as CustomerRegisteredContact;
        return parsed?.email ? parsed : null;
      } catch {
        return null;
      }
    }
  );
  const [pendingGateAction, setPendingGateAction] = useState<'save_pdf' | 'forward_estimate' | null>(
    null
  );
  const [gateName, setGateName] = useState('');
  const [gateEmail, setGateEmail] = useState('');
  const [gatePhone, setGatePhone] = useState('');
  const [gateOptIn, setGateOptIn] = useState(true);
  const [gateError, setGateError] = useState<string | null>(null);
  const [gateSubmitting, setGateSubmitting] = useState(false);
  const [forwardedRefId, setForwardedRefId] = useState<string | null>(null);

  const renovationLowPsf = publicProfile.renovationLowPerSqFt ?? 85;
  const renovationHighPsf = publicProfile.renovationHighPerSqFt ?? 150;

  // Support external mode triggers from top website bar (AI Guide / Quick Calculator)
  useEffect(() => {
    if (!externalStep1Trigger) return;
    setStep(1);
    setStep1Tab(externalStep1Trigger.tab);
    if (externalStep1Trigger.tab === 'quick') {
      setQuickTabId(mapFolderIdToQuickCalcTab(externalStep1Trigger.folderId));
      setQuickQty(0);
      setQuickTier('midrange');
    }
  }, [externalStep1Trigger]);

  // Support footer/external quick links into any editable category
  useEffect(() => {
    if (!externalCategoryTrigger) return;
    const mapLegacy: Record<string, CustomerCategoryId> = {
      'windows-doors': 'windows_doors',
      'decks-porches': 'decks',
      'full-renovation': 'full_renovation',
    };
    const resolvedId = (mapLegacy[externalCategoryTrigger] ??
      externalCategoryTrigger) as CustomerCategoryId;
    const found = unifiedCategories.find((c) => c.id === resolvedId);
    if (!found) return;
    setInput((prev) => ({
      ...prev,
      side: found.side,
      categoryId: found.id,
      subcategoryId: found.subcategories[0]?.id ?? '',
    }));
    setStep(2);
  }, [externalCategoryTrigger, unifiedCategories]);

  const activeCategory = useMemo(
    () => unifiedCategories.find((c) => c.id === input.categoryId) ?? unifiedCategories[0],
    [unifiedCategories, input.categoryId]
  );

  const activeSubcategory = useMemo(
    () =>
      activeCategory.subcategories.find((s) => s.id === input.subcategoryId) ??
      activeCategory.subcategories[0] ??
      null,
    [activeCategory, input.subcategoryId]
  );

  const activeQuickTab = useMemo(
    () =>
      QUICK_CALCULATOR_TABS.find((t) => t.id === quickTabId) || QUICK_CALCULATOR_TABS[0],
    [quickTabId]
  );

  const quickRange = useMemo(() => {
    return calculateQuickCalculatorRange({
      tab: activeQuickTab,
      qty: quickQty,
      finishTier: quickTier,
      priceBook,
    });
  }, [activeQuickTab, quickQty, quickTier, priceBook]);

  // Centralized ME-CALC-001 calculation (runs continuously for Live Estimate Preview)
  const estimate = useMemo(
    () => computeCustomerEstimate(input, priceBook, renovationLowPsf, renovationHighPsf),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [input, priceBook, renovationLowPsf, renovationHighPsf, refreshTick]
  );

  const selectCategory = (categoryId: CustomerCategoryId) => {
    const found = unifiedCategories.find((c) => c.id === categoryId);
    if (!found) return;
    setInput((prev) => ({
      ...prev,
      side: found.side,
      categoryId: found.id,
      subcategoryId: found.isFullRenovation ? '' : (found.subcategories[0]?.id ?? ''),
      areas:
        prev.areas.length > 0
          ? prev.areas
          : [{ label: found.isFullRenovation ? 'Area 1' : 'Room 1', lengthFt: 0, widthFt: 0 }],
      walls:
        prev.walls.length > 0
          ? prev.walls
          : [{ label: 'Wall 1', lengthFt: 0, heightFt: 0 }],
    }));
  };

  // Automatically populate the editable estimate from the AI Project Guide & jump to Step 2
  const applyAiScopeToEstimator = (payload: AiCompletedScopePayload) => {
    const { patch } = payload;
    const matchedCategory =
      unifiedCategories.find((c) => c.id === patch.categoryId) ??
      unifiedCategories.find((c) => c.side === patch.side) ??
      unifiedCategories[0];
    const matchedSub =
      matchedCategory.subcategories.find((s) => s.id === patch.subcategoryId) ??
      matchedCategory.subcategories[0] ??
      null;

    const checklistSuffix =
      payload.whatIsNeededChecklist.length > 0
        ? `Recommended scope items: ${payload.whatIsNeededChecklist.join('; ')}`
        : '';
    const combinedNotes = [patch.additionalNotes?.trim(), checklistSuffix]
      .filter(Boolean)
      .join(' · ');

    const validRenovationType =
      patch.renovationProjectType &&
      RENOVATION_PROJECT_TYPES.includes(
        patch.renovationProjectType as (typeof RENOVATION_PROJECT_TYPES)[number]
      )
        ? patch.renovationProjectType
        : undefined;
    const validCondition =
      patch.projectCondition &&
      RENOVATION_CONDITIONS.includes(
        patch.projectCondition as (typeof RENOVATION_CONDITIONS)[number]
      )
        ? patch.projectCondition
        : undefined;

    setInput({
      ...DEFAULT_INPUT,
      side: matchedCategory.side,
      categoryId: matchedCategory.id,
      subcategoryId: matchedCategory.isFullRenovation ? '' : (matchedSub?.id ?? ''),
      lengthFt: typeof patch.lengthFt === 'number' && patch.lengthFt > 0 ? patch.lengthFt : 0,
      widthFt: typeof patch.widthFt === 'number' && patch.widthFt > 0 ? patch.widthFt : 0,
      heightFt: typeof patch.heightFt === 'number' && patch.heightFt > 0 ? patch.heightFt : 0,
      includeCeiling:
        typeof patch.includeCeiling === 'boolean'
          ? patch.includeCeiling
          : Boolean(matchedSub?.includesCeilingByDefault),
      includeTrimLf: Boolean(patch.includeTrimLf),
      trimLinearFt:
        typeof patch.trimLinearFt === 'number' && patch.trimLinearFt > 0
          ? patch.trimLinearFt
          : 0,
      transitionLinearFt:
        typeof patch.transitionLinearFt === 'number' && patch.transitionLinearFt > 0
          ? patch.transitionLinearFt
          : 0,
      doorCount:
        typeof patch.doorCount === 'number' && patch.doorCount > 0
          ? Math.round(patch.doorCount)
          : 0,
      areas:
        patch.areas && patch.areas.length > 0
          ? patch.areas.map((a, idx) => ({
              label: a.label?.trim() || `Area ${idx + 1}`,
              lengthFt: Math.max(0, Number(a.lengthFt) || 0),
              widthFt: Math.max(0, Number(a.widthFt) || 0),
            }))
          : [{ label: matchedCategory.isFullRenovation ? 'Area 1' : 'Room 1', lengthFt: 0, widthFt: 0 }],
      walls:
        patch.walls && patch.walls.length > 0
          ? patch.walls.map((w, idx) => ({
              label: w.label?.trim() || `Wall ${idx + 1}`,
              lengthFt: Math.max(0, Number(w.lengthFt) || 0),
              heightFt: Math.max(0, Number(w.heightFt) || 0),
            }))
          : [{ label: 'Wall 1', lengthFt: 0, heightFt: 0 }],
      gables:
        patch.gables && patch.gables.length > 0
          ? patch.gables.map((g, idx) => ({
              label: g.label?.trim() || `Gable ${idx + 1}`,
              baseFt: Math.max(0, Number(g.baseFt) || 0),
              heightFt: Math.max(0, Number(g.heightFt) || 0),
            }))
          : [],
      openingDeductionSqFt:
        typeof patch.openingDeductionSqFt === 'number' && patch.openingDeductionSqFt > 0
          ? patch.openingDeductionSqFt
          : 0,
      openings:
        patch.openings && patch.openings.length > 0
          ? patch.openings.map((o, idx) => ({
              label: o.label?.trim() || `Opening ${idx + 1}`,
              widthFt: Math.max(0, Number(o.widthFt) || 0),
              heightFt: Math.max(0, Number(o.heightFt) || 0),
            }))
          : [{ label: 'Opening 1', widthFt: 0, heightFt: 0 }],
      linearRunsFt:
        patch.linearRunsFt && patch.linearRunsFt.length > 0
          ? patch.linearRunsFt.map((n) => Math.max(0, Number(n) || 0))
          : [0],
      roofSections:
        patch.roofSections && patch.roofSections.length > 0
          ? patch.roofSections.map((r, idx) => ({
              label: r.label?.trim() || `Section ${idx + 1}`,
              lengthFt: Math.max(0, Number(r.lengthFt) || 0),
              widthFt: Math.max(0, Number(r.widthFt) || 0),
              rise: Number.isFinite(Number(r.rise)) ? Number(r.rise) : 6,
              run: 12,
            }))
          : [{ label: 'Main Roof', lengthFt: 0, widthFt: 0, rise: 6, run: 12 }],
      unitCount:
        typeof patch.unitCount === 'number' && patch.unitCount > 0 ? Number(patch.unitCount) : 0,
      renovationProjectType: validRenovationType ?? RENOVATION_PROJECT_TYPES[0],
      projectCondition: validCondition ?? RENOVATION_CONDITIONS[0],
      projectDescription: patch.projectDescription?.trim() || payload.originalDescription || '',
      additionalNotes: combinedNotes,
    });
    setAiContext(payload);
    setStep(2);
    requestAnimationFrame(() => {
      cardTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  };

  // Load Quick Calculator selection into editable Step 2 estimator (respecting 0 when unentered)
  const handleLoadQuickIntoEditable = () => {
    const terms = activeQuickTab.priceBookCategories.map((c) => c.toLowerCase());
    const targetCat =
      (activeQuickTab.id === 'trim_carpentry'
        ? unifiedCategories.find((c) => {
            const l = c.label.toLowerCase();
            return l.includes('trim') || l.includes('millwork');
          })
        : undefined) ??
      unifiedCategories.find((c) => c.id === activeQuickTab.estimatorCategoryId) ??
      unifiedCategories.find((c) =>
        terms.some((t) => c.label.toLowerCase().includes(t))
      ) ??
      unifiedCategories[0];

    const subMatch = activeQuickTab.subcategoryHint
      ? targetCat.subcategories.find((s) => s.id === activeQuickTab.subcategoryHint)
      : targetCat.subcategories[0];

    const hasQty = quickQty > 0;
    const approxSide = hasQty ? Math.max(1, Math.round(Math.sqrt(quickQty))) : 0;
    const approxOther = hasQty && approxSide > 0 ? Math.max(1, Math.round(quickQty / approxSide)) : 0;
    const tierLabel = QUICK_FINISH_TIERS.find((t) => t.id === quickTier)?.label ?? 'Mid-Range';

    setInput({
      ...DEFAULT_INPUT,
      side: targetCat.side,
      categoryId: targetCat.id,
      subcategoryId: targetCat.isFullRenovation ? '' : (subMatch?.id ?? ''),
      lengthFt: approxSide,
      widthFt: approxOther,
      areas: [{ label: activeQuickTab.label, lengthFt: approxSide, widthFt: approxOther }],
      linearRunsFt: [hasQty ? quickQty : 0],
      roofSections: [
        { label: 'Main Roof', lengthFt: approxSide, widthFt: approxOther, rise: 6, run: 12 },
      ],
      walls:
        activeQuickTab.id === 'siding'
          ? [{ label: 'Wall 1', lengthFt: approxSide, heightFt: approxOther }]
          : [{ label: 'Wall 1', lengthFt: 0, heightFt: 0 }],
      unitCount: hasQty ? quickQty : 0,
      projectDescription: `${activeQuickTab.label} (${tierLabel} finish tier)`,
    });
    setAiContext(null);
    setStep(2);
    requestAnimationFrame(() => {
      cardTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  };

  const handleSendQuickBallparkQuote = () => {
    if (quickQty <= 0) return;
    const tierLabel = QUICK_FINISH_TIERS.find((t) => t.id === quickTier)?.label ?? 'Mid-Range';
    onSendToQuote({
      side: activeQuickTab.side,
      primaryServiceLabel: activeQuickTab.label,
      subcategoryLabel: `${tierLabel} Finish Spec`,
      totalMeasureQty: quickQty,
      totalLow: quickRange.low,
      totalHigh: quickRange.high,
      compactBadgeText: `${activeQuickTab.label} · ${quickQty.toLocaleString()} ${activeQuickTab.unitShort} (${tierLabel})`,
      scopeSummaryText: `Quick Calculator Estimate\nDivision: ${activeQuickTab.side === 'interior' ? 'Interior Renovations' : 'Exterior Renovations'}\nService: ${activeQuickTab.label}\nEstimated Size: ${quickQty.toLocaleString()} ${activeQuickTab.unitShort} — ${activeQuickTab.unitLabel}\nFinish Spec: ${tierLabel}\nPreliminary Range: ${EstimatorEngine.formatMoney(quickRange.low, currencySymbol)} – ${EstimatorEngine.formatMoney(quickRange.high, currencySymbol)}\n\nPlease contact me to verify on-site dimensions and provide a formal proposal.`,
      measurementsSummary: `${quickQty.toLocaleString()} ${activeQuickTab.unitShort} (${activeQuickTab.unitLabel})`,
      projectDescription: `${activeQuickTab.label} (${tierLabel} finish tier)`,
      additionalNotes: 'Generated via Quick Calculator.',
      projectCondition: 'Standard',
      renovationProjectType: activeQuickTab.label,
      isPreliminaryEstimate: true,
    });
  };

  // --- 4 FINAL CUSTOMER ACTIONS ---

  const handleRefreshEstimate = () => {
    setRefreshTick((t) => t + 1);
    setLastRefreshedLabel(
      new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', second: '2-digit' })
    );
  };

  const handleEditMeasurements = () => {
    setStep(2);
    cardTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const buildSummaryPayload = (): CustomerEstimateSummaryPayload => {
    const lines = [
      `Category: ${estimate.categoryLabel} (${estimate.subcategoryLabel})`,
      `Measurements: ${estimate.measurementsSummary}`,
    ];
    if (estimate.unitLines.length > 0) {
      lines.push(
        `Calculated Quantities: ${estimate.unitLines.map((u) => `${u.label}: ${u.formatted}`).join(' · ')}`
      );
    }
    if (estimate.isFullRenovation && input.projectCondition) {
      lines.push(`Reported Conditions: ${input.projectCondition}`);
    }
    if (input.projectDescription.trim()) {
      lines.push(`Description: ${input.projectDescription.trim()}`);
    }
    if (input.additionalNotes.trim()) {
      lines.push(`Customer Notes: ${input.additionalNotes.trim()}`);
    }
    lines.push(
      `Preliminary Estimated Range: ${EstimatorEngine.formatMoney(estimate.lowEstimate, currencySymbol)} – ${EstimatorEngine.formatMoney(estimate.highEstimate, currencySymbol)} (Pending Contractor Review)`
    );

    return {
      side: input.side,
      primaryServiceLabel: estimate.categoryLabel,
      subcategoryLabel: estimate.subcategoryLabel,
      compactBadgeText: `${estimate.categoryLabel} · ${estimate.subcategoryLabel}`,
      totalMeasureQty: estimate.totalSqFt > 0 ? estimate.totalSqFt : estimate.totalLinearFt,
      totalLow: estimate.lowEstimate,
      totalHigh: estimate.highEstimate,
      scopeSummaryText: lines.join('\n'),
      measurementsSummary: estimate.measurementsSummary,
      projectDescription: input.projectDescription.trim(),
      additionalNotes: input.additionalNotes.trim(),
      projectCondition: estimate.isFullRenovation ? input.projectCondition : '',
      renovationProjectType: estimate.isFullRenovation ? input.renovationProjectType : '',
      isPreliminaryEstimate: true,
    };
  };

  const openCustomerPdfPreview = () => {
    const html = buildCustomerPreliminaryEstimateHtml({
      companyName: publicProfile.companyName,
      tagline: publicProfile.tagline,
      serviceArea: publicProfile.serviceArea,
      phoneDisplay: publicProfile.phoneDisplay,
      emailDisplay: publicProfile.emailDisplay,
      logoUrl: publicProfile.documentLogoUrl || publicProfile.wideLogoUrl,
      emblemUrl: publicProfile.squareEmblemUrl,
      sideLabel: input.side === 'exterior' ? 'Exterior' : 'Interior',
      categoryLabel: estimate.categoryLabel,
      subcategoryLabel: estimate.subcategoryLabel,
      matchedServiceId: estimate.matchedServiceId || undefined,
      serviceDescription: estimate.serviceDescription || undefined,
      pdfDescriptionEnabled: estimate.pdfDescriptionEnabled,
      isFullRenovation: estimate.isFullRenovation,
      projectCondition: estimate.isFullRenovation ? input.projectCondition : undefined,
      projectDescription: input.projectDescription.trim() || undefined,
      additionalNotes: input.additionalNotes.trim() || undefined,
      measurementsSummary: estimate.measurementsSummary,
      unitLines: estimate.unitLines.map((u) => ({ label: u.label, formatted: u.formatted })),
      lowEstimate: estimate.lowEstimate,
      highEstimate: estimate.highEstimate,
      currencySymbol,
    });
    setPdfPreviewHtml(html);
  };

  const logRegisteredEstimateAction = async (
    contact: CustomerRegisteredContact,
    action: 'save_pdf' | 'forward_estimate'
  ): Promise<string> => {
    const payload = buildSummaryPayload();
    return submitPublicQuoteRequest({
      name: contact.name,
      email: contact.email,
      phone: contact.phone,
      address: '',
      serviceType: payload.primaryServiceLabel,
      timeline:
        action === 'forward_estimate'
          ? 'Forwarded Preliminary Estimate'
          : 'Saved / Printed Preliminary PDF',
      estimatedSqFt: payload.totalMeasureQty > 0 ? payload.totalMeasureQty : undefined,
      ballparkLow: payload.totalLow,
      ballparkHigh: payload.totalHigh,
      scopeDescription: payload.scopeSummaryText,
      measurementsSummary: payload.measurementsSummary,
      projectDescription: payload.projectDescription,
      additionalNotes: payload.additionalNotes,
      projectCondition: payload.projectCondition,
      renovationProjectType: payload.renovationProjectType,
      isPreliminaryEstimate: true,
      leadSource: action,
      communicationOptIn: true,
    });
  };

  const handleRequestFormalQuote = () => {
    const payload = buildSummaryPayload();
    if (!registeredCustomer) {
      setGateError(null);
      setPendingGateAction('forward_estimate');
      return;
    }
    setGateSubmitting(true);
    void logRegisteredEstimateAction(registeredCustomer, 'forward_estimate')
      .then((refId) => {
        setForwardedRefId(refId);
        onCustomerRegistered?.(registeredCustomer);
      })
      .catch(() => {
        // Fallback to scrolling into full quote request form if network unavailable
        onSendToQuote(payload);
      })
      .finally(() => setGateSubmitting(false));
  };

  const handleOpenCustomerPdf = () => {
    if (!registeredCustomer) {
      setGateError(null);
      setPendingGateAction('save_pdf');
      return;
    }
    openCustomerPdfPreview();
  };

  const handleSubmitEmailGate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingGateAction) return;
    setGateError(null);

    const cleanName = gateName.trim();
    const cleanEmail = gateEmail.trim();
    const cleanPhone = gatePhone.trim();

    if (cleanName.length < 2) {
      setGateError('Please enter your name (at least 2 characters).');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setGateError('Please enter a valid email address.');
      return;
    }
    if (!gateOptIn) {
      setGateError(
        `Please confirm email registration so ${publicProfile.companyName} can communicate with you regarding this estimate.`
      );
      return;
    }

    const contact: CustomerRegisteredContact = {
      name: cleanName,
      email: cleanEmail,
      phone: cleanPhone,
    };

    setGateSubmitting(true);
    try {
      const refId = await logRegisteredEstimateAction(contact, pendingGateAction);
      try {
        sessionStorage.setItem(regStorageKey, JSON.stringify(contact));
      } catch {
        // ignore storage quota
      }
      setRegisteredCustomer(contact);
      onCustomerRegistered?.(contact);
      const completedAction = pendingGateAction;
      setPendingGateAction(null);
      if (completedAction === 'save_pdf') {
        openCustomerPdfPreview();
      } else {
        setForwardedRefId(refId);
      }
    } catch (err) {
      setGateError(
        err instanceof Error
          ? err.message
          : 'Unable to register your estimate right now. Please retry.'
      );
    } finally {
      setGateSubmitting(false);
    }
  };

  const handleStaffBypassGate = () => {
    const action = pendingGateAction;
    setPendingGateAction(null);
    if (action === 'save_pdf') {
      openCustomerPdfPreview();
    } else if (action === 'forward_estimate') {
      onSendToQuote(buildSummaryPayload());
    }
  };

  const stepLabels = [
    { num: 1 as const, label: 'AI Guide / Quick Calc' },
    { num: 2 as const, label: 'Scope & Sizes' },
    { num: 3 as const, label: 'Review & Print' },
  ];

  const renderMeasurementInputs = () => {
    // DEDICATED FULL RENOVATION / REMODEL WORKFLOW (NO TRADITIONAL SUBCATEGORIES)
    if (activeCategory.isFullRenovation) {
      return (
        <div className="space-y-5">
          <div className="rounded-[10px] border border-[#2A4E7D] bg-[#0B1F3B]/90 p-4">
            <div className="text-xs font-extrabold uppercase tracking-wider text-[#4DA3FF]">
              Full Renovation / Remodel Planner
            </div>
            <p className="text-xs text-[#E6E6E6]/80 mt-1 leading-relaxed">
              Tell us about your renovation and enter the approximate dimensions of the space(s).
              Your preliminary high-to-low range updates live as you type.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-[#E6E6E6] mb-1.5">
                Project Type *
              </label>
              <select
                value={input.renovationProjectType}
                onChange={(e) => setInput((p) => ({ ...p, renovationProjectType: e.target.value }))}
                className="w-full rounded-[8px] border border-[#2A4E7D] bg-[#08172E] px-3.5 py-2.5 text-sm font-semibold text-white focus:outline-none focus:border-[#4DA3FF]"
              >
                {RENOVATION_PROJECT_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-[#E6E6E6] mb-1.5">
                General Project Conditions
              </label>
              <select
                value={input.projectCondition}
                onChange={(e) => setInput((p) => ({ ...p, projectCondition: e.target.value }))}
                className="w-full rounded-[8px] border border-[#2A4E7D] bg-[#08172E] px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#4DA3FF]"
              >
                {RENOVATION_CONDITIONS.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#E6E6E6] mb-1.5">
              Brief Project Description
            </label>
            <textarea
              rows={2}
              value={input.projectDescription}
              onChange={(e) => setInput((p) => ({ ...p, projectDescription: e.target.value }))}
              placeholder="Example: Full kitchen remodel opening wall to dining area, new layout, updated lighting and finishes..."
              className="w-full rounded-[8px] border border-[#2A4E7D] bg-[#08172E] px-3.5 py-2.5 text-sm text-white placeholder-[#9BB4D4] focus:outline-none focus:border-[#4DA3FF]"
            />
          </div>

          {/* Multi-Area Renovation Measurements */}
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="text-xs font-extrabold uppercase tracking-wider text-white">
                  Relevant Measurements (Feet)
                </div>
                <div className="text-[11px] text-[#E6E6E6]">
                  Add one or more rooms/areas. Each area is calculated as Length × Width.
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  setInput((p) => ({
                    ...p,
                    areas: [
                      ...p.areas,
                      { label: `Area ${p.areas.length + 1}`, lengthFt: 0, widthFt: 0 },
                    ],
                  }))
                }
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#0078FF] hover:bg-[#4DA3FF] text-white text-xs font-bold transition-colors cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Area
              </button>
            </div>

            <div className="space-y-2.5">
              {input.areas.map((area, idx) => (
                <div
                  key={idx}
                  className="grid grid-cols-12 gap-2 items-end bg-[#10284B] border border-[#2A4E7D] rounded-[8px] p-3"
                >
                  <div className="col-span-12 sm:col-span-5">
                    <label className="block text-[11px] font-bold text-[#E6E6E6] mb-1">
                      Room / Area Name
                    </label>
                    <input
                      type="text"
                      value={area.label ?? ''}
                      onChange={(e) =>
                        setInput((p) => ({
                          ...p,
                          areas: p.areas.map((a, i) =>
                            i === idx ? { ...a, label: e.target.value } : a
                          ),
                        }))
                      }
                      placeholder={`Area ${idx + 1}`}
                      className="w-full rounded-lg border border-[#2A4E7D] bg-[#08172E] px-2.5 py-2 text-xs text-white placeholder-[#9BB4D4] focus:outline-none focus:border-[#4DA3FF]"
                    />
                  </div>
                  <div className="col-span-5 sm:col-span-3">
                    <label className="block text-[11px] font-bold text-[#E6E6E6] mb-1">
                      Length (FT)
                    </label>
                    <EstimatorNumberInput
                      value={area.lengthFt}
                      onChange={(val) =>
                        setInput((p) => ({
                          ...p,
                          areas: p.areas.map((a, i) => (i === idx ? { ...a, lengthFt: val } : a)),
                        }))
                      }
                      className="w-full rounded-lg border border-[#2A4E7D] bg-[#08172E] px-2.5 py-2 font-mono text-xs text-white focus:outline-none focus:border-[#4DA3FF]"
                    />
                  </div>
                  <div className="col-span-5 sm:col-span-3">
                    <label className="block text-[11px] font-bold text-[#E6E6E6] mb-1">
                      Width (FT)
                    </label>
                    <EstimatorNumberInput
                      value={area.widthFt}
                      onChange={(val) =>
                        setInput((p) => ({
                          ...p,
                          areas: p.areas.map((a, i) => (i === idx ? { ...a, widthFt: val } : a)),
                        }))
                      }
                      className="w-full rounded-lg border border-[#2A4E7D] bg-[#08172E] px-2.5 py-2 font-mono text-xs text-white focus:outline-none focus:border-[#4DA3FF]"
                    />
                  </div>
                  <div className="col-span-2 sm:col-span-1 flex justify-end">
                    {input.areas.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          setInput((p) => ({
                            ...p,
                            areas: p.areas.filter((_, i) => i !== idx),
                          }))
                        }
                        aria-label="Remove area"
                        className="p-2 rounded-lg text-[#E6E6E6] hover:text-[#4DA3FF] hover:bg-[#4DA3FF]/10 cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#E6E6E6] mb-1.5">
              Additional Customer Notes (Optional)
            </label>
            <textarea
              rows={2}
              value={input.additionalNotes}
              onChange={(e) => setInput((p) => ({ ...p, additionalNotes: e.target.value }))}
              placeholder="Timeline goals, access notes, or questions for our contractor walkthrough..."
              className="w-full rounded-[8px] border border-[#2A4E7D] bg-[#08172E] px-3.5 py-2.5 text-sm text-white placeholder-[#9BB4D4] focus:outline-none focus:border-[#4DA3FF]"
            />
          </div>
        </div>
      );
    }

    if (!activeSubcategory) return null;

    // STANDARD MATERIAL-FREE SERVICE SCOPES + EXACT ME-CALC-001 INPUTS
    return (
      <div className="space-y-5">
        {/* Material-Free Scope Selector */}
        <div>
          <label className="block text-xs font-extrabold uppercase tracking-wider text-[#E6E6E6] mb-2">
            Select Project Scope
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {activeCategory.subcategories.map((sub) => {
              const selected = sub.id === activeSubcategory.id;
              return (
                <button
                  key={sub.id}
                  type="button"
                  onClick={() =>
                    setInput((p) => ({
                      ...p,
                      subcategoryId: sub.id,
                      includeCeiling: Boolean(sub.includesCeilingByDefault),
                    }))
                  }
                  className={`text-left rounded-[8px] border p-3.5 transition-all cursor-pointer ${
                    selected
                      ? 'thdr-tab-electric'
                      : 'border-[#2A4E7D] bg-[#10284B] hover:border-[#4DA3FF]/70'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-extrabold text-white">{sub.label}</span>
                    {selected && <Check className="h-4 w-4 text-white shrink-0" />}
                  </div>
                  <p className="text-[11px] text-[#E6E6E6]/85 mt-1 leading-snug">{sub.helper}</p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Mode-Specific Measured Dimension Inputs */}
        <div className="rounded-[10px] border border-[#2A4E7D] bg-[#0B1F3B]/85 p-4 space-y-4">
          <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#4DA3FF]">
            <Ruler className="h-4 w-4" />
            <span>Enter Actual Measurements (Feet)</span>
          </div>

          {activeSubcategory.measurementMode === 'room_lwh' && (
            <div className="space-y-3">
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#E6E6E6] mb-1">Length (FT)</label>
                  <EstimatorNumberInput
                    value={input.lengthFt}
                    onChange={(val) => setInput((p) => ({ ...p, lengthFt: val }))}
                    className="w-full rounded-[8px] border border-[#2A4E7D] bg-[#08172E] px-3 py-2.5 font-mono text-sm text-white focus:outline-none focus:border-[#4DA3FF]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#E6E6E6] mb-1">Width (FT)</label>
                  <EstimatorNumberInput
                    value={input.widthFt}
                    onChange={(val) => setInput((p) => ({ ...p, widthFt: val }))}
                    className="w-full rounded-[8px] border border-[#2A4E7D] bg-[#08172E] px-3 py-2.5 font-mono text-sm text-white focus:outline-none focus:border-[#4DA3FF]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#E6E6E6] mb-1">Height (FT)</label>
                  <EstimatorNumberInput
                    value={input.heightFt}
                    onChange={(val) => setInput((p) => ({ ...p, heightFt: val }))}
                    className="w-full rounded-[8px] border border-[#2A4E7D] bg-[#08172E] px-3 py-2.5 font-mono text-sm text-white focus:outline-none focus:border-[#4DA3FF]"
                  />
                </div>
              </div>

              {activeSubcategory.supportsCeilingToggle && (
                <label className="flex items-center gap-2.5 text-xs font-bold text-[#E6E6E6] bg-[#10284B] border border-[#2A4E7D] rounded-[8px] px-3.5 py-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={input.includeCeiling}
                    onChange={(e) => setInput((p) => ({ ...p, includeCeiling: e.target.checked }))}
                    className="h-4 w-4 accent-[#0078FF]"
                  />
                  <span>Include ceiling area (adds Length × Width to four-wall area)</span>
                </label>
              )}

              {activeSubcategory.supportsTrimLf && (
                <div>
                  <label className="block text-xs font-bold text-[#E6E6E6] mb-1">
                    Trim Linear Footage (LF) — Optional override (defaults to room perimeter)
                  </label>
                  <EstimatorNumberInput
                    value={input.trimLinearFt}
                    step="1"
                    onChange={(val) => setInput((p) => ({ ...p, trimLinearFt: val }))}
                    className="w-full rounded-[8px] border border-[#2A4E7D] bg-[#08172E] px-3 py-2 font-mono text-sm text-white placeholder-[#9BB4D4] focus:outline-none focus:border-[#4DA3FF]"
                  />
                </div>
              )}
            </div>
          )}

          {(activeSubcategory.measurementMode === 'patch_lw' ||
            activeSubcategory.measurementMode === 'deck_lw') && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-[#E6E6E6] mb-1">Length (FT)</label>
                <EstimatorNumberInput
                  value={input.lengthFt}
                  onChange={(val) => setInput((p) => ({ ...p, lengthFt: val }))}
                  className="w-full rounded-[8px] border border-[#2A4E7D] bg-[#08172E] px-3 py-2.5 font-mono text-sm text-white focus:outline-none focus:border-[#4DA3FF]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#E6E6E6] mb-1">Width (FT)</label>
                <EstimatorNumberInput
                  value={input.widthFt}
                  onChange={(val) => setInput((p) => ({ ...p, widthFt: val }))}
                  className="w-full rounded-[8px] border border-[#2A4E7D] bg-[#08172E] px-3 py-2.5 font-mono text-sm text-white focus:outline-none focus:border-[#4DA3FF]"
                />
              </div>
            </div>
          )}

          {activeSubcategory.measurementMode === 'backsplash_lh' && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-[#E6E6E6] mb-1">
                  Backsplash Length (FT)
                </label>
                <EstimatorNumberInput
                  value={input.lengthFt}
                  onChange={(val) => setInput((p) => ({ ...p, lengthFt: val }))}
                  className="w-full rounded-[8px] border border-[#2A4E7D] bg-[#08172E] px-3 py-2.5 font-mono text-sm text-white focus:outline-none focus:border-[#4DA3FF]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#E6E6E6] mb-1">
                  Backsplash Height (FT)
                </label>
                <EstimatorNumberInput
                  value={input.heightFt}
                  step="0.25"
                  onChange={(val) => setInput((p) => ({ ...p, heightFt: val }))}
                  className="w-full rounded-[8px] border border-[#2A4E7D] bg-[#08172E] px-3 py-2.5 font-mono text-sm text-white focus:outline-none focus:border-[#4DA3FF]"
                />
              </div>
            </div>
          )}

          {activeSubcategory.measurementMode === 'multi_room_lw' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#E6E6E6]">
                  Add each room&apos;s Length × Width (SF)
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setInput((p) => ({
                      ...p,
                      areas: [
                        ...p.areas,
                        { label: `Room ${p.areas.length + 1}`, lengthFt: 0, widthFt: 0 },
                      ],
                    }))
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#0078FF] hover:bg-[#4DA3FF] text-white text-xs font-bold transition-colors cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Room
                </button>
              </div>
              {input.areas.map((area, idx) => (
                <div
                  key={idx}
                  className="grid grid-cols-12 gap-2 items-end bg-[#10284B] border border-[#2A4E7D] rounded-[8px] p-3"
                >
                  <div className="col-span-12 sm:col-span-5">
                    <label className="block text-[11px] font-bold text-[#E6E6E6] mb-1">Room</label>
                    <input
                      type="text"
                      value={area.label ?? ''}
                      onChange={(e) =>
                        setInput((p) => ({
                          ...p,
                          areas: p.areas.map((a, i) =>
                            i === idx ? { ...a, label: e.target.value } : a
                          ),
                        }))
                      }
                      className="w-full rounded-lg border border-[#2A4E7D] bg-[#08172E] px-2.5 py-2 text-xs text-white focus:outline-none focus:border-[#4DA3FF]"
                    />
                  </div>
                  <div className="col-span-5 sm:col-span-3">
                    <label className="block text-[11px] font-bold text-[#E6E6E6] mb-1">
                      Length (FT)
                    </label>
                    <EstimatorNumberInput
                      value={area.lengthFt}
                      onChange={(val) =>
                        setInput((p) => ({
                          ...p,
                          areas: p.areas.map((a, i) => (i === idx ? { ...a, lengthFt: val } : a)),
                        }))
                      }
                      className="w-full rounded-lg border border-[#2A4E7D] bg-[#08172E] px-2.5 py-2 font-mono text-xs text-white focus:outline-none focus:border-[#4DA3FF]"
                    />
                  </div>
                  <div className="col-span-5 sm:col-span-3">
                    <label className="block text-[11px] font-bold text-[#E6E6E6] mb-1">
                      Width (FT)
                    </label>
                    <EstimatorNumberInput
                      value={area.widthFt}
                      onChange={(val) =>
                        setInput((p) => ({
                          ...p,
                          areas: p.areas.map((a, i) => (i === idx ? { ...a, widthFt: val } : a)),
                        }))
                      }
                      className="w-full rounded-lg border border-[#2A4E7D] bg-[#08172E] px-2.5 py-2 font-mono text-xs text-white focus:outline-none focus:border-[#4DA3FF]"
                    />
                  </div>
                  <div className="col-span-2 sm:col-span-1 flex justify-end">
                    {input.areas.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          setInput((p) => ({
                            ...p,
                            areas: p.areas.filter((_, i) => i !== idx),
                          }))
                        }
                        className="p-2 text-[#E6E6E6] hover:text-[#4DA3FF] cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
              {activeSubcategory.supportsTransitionsLf && (
                <div>
                  <label className="block text-xs font-bold text-[#E6E6E6] mb-1">
                    Flooring Transitions (LF — optional, calculated separately)
                  </label>
                  <EstimatorNumberInput
                    value={input.transitionLinearFt}
                    step="1"
                    onChange={(val) => setInput((p) => ({ ...p, transitionLinearFt: val }))}
                    className="w-full rounded-[8px] border border-[#2A4E7D] bg-[#08172E] px-3 py-2 font-mono text-sm text-white placeholder-[#9BB4D4] focus:outline-none focus:border-[#4DA3FF]"
                  />
                </div>
              )}
            </div>
          )}

          {activeSubcategory.measurementMode === 'shower_walls' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#E6E6E6]">
                  Measure each wall independently (Length × Height)
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setInput((p) => ({
                      ...p,
                      walls: [
                        ...p.walls,
                        { label: `Wall ${p.walls.length + 1}`, lengthFt: 0, heightFt: 0 },
                      ],
                    }))
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#0078FF] hover:bg-[#4DA3FF] text-white text-xs font-bold transition-colors cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Wall
                </button>
              </div>
              {input.walls.map((wall, idx) => (
                <div
                  key={idx}
                  className="grid grid-cols-12 gap-2 items-end bg-[#10284B] border border-[#2A4E7D] rounded-[8px] p-3"
                >
                  <div className="col-span-12 sm:col-span-5">
                    <label className="block text-[11px] font-bold text-[#E6E6E6] mb-1">Wall</label>
                    <input
                      type="text"
                      value={wall.label ?? ''}
                      onChange={(e) =>
                        setInput((p) => ({
                          ...p,
                          walls: p.walls.map((w, i) =>
                            i === idx ? { ...w, label: e.target.value } : w
                          ),
                        }))
                      }
                      className="w-full rounded-lg border border-[#2A4E7D] bg-[#08172E] px-2.5 py-2 text-xs text-white focus:outline-none focus:border-[#4DA3FF]"
                    />
                  </div>
                  <div className="col-span-5 sm:col-span-3">
                    <label className="block text-[11px] font-bold text-[#E6E6E6] mb-1">
                      Length (FT)
                    </label>
                    <EstimatorNumberInput
                      value={wall.lengthFt}
                      onChange={(val) =>
                        setInput((p) => ({
                          ...p,
                          walls: p.walls.map((w, i) => (i === idx ? { ...w, lengthFt: val } : w)),
                        }))
                      }
                      className="w-full rounded-lg border border-[#2A4E7D] bg-[#08172E] px-2.5 py-2 font-mono text-xs text-white focus:outline-none focus:border-[#4DA3FF]"
                    />
                  </div>
                  <div className="col-span-5 sm:col-span-3">
                    <label className="block text-[11px] font-bold text-[#E6E6E6] mb-1">
                      Height (FT)
                    </label>
                    <EstimatorNumberInput
                      value={wall.heightFt}
                      onChange={(val) =>
                        setInput((p) => ({
                          ...p,
                          walls: p.walls.map((w, i) => (i === idx ? { ...w, heightFt: val } : w)),
                        }))
                      }
                      className="w-full rounded-lg border border-[#2A4E7D] bg-[#08172E] px-2.5 py-2 font-mono text-xs text-white focus:outline-none focus:border-[#4DA3FF]"
                    />
                  </div>
                  <div className="col-span-2 sm:col-span-1 flex justify-end">
                    {input.walls.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          setInput((p) => ({
                            ...p,
                            walls: p.walls.filter((_, i) => i !== idx),
                          }))
                        }
                        className="p-2 text-[#E6E6E6] hover:text-[#4DA3FF] cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {activeSubcategory.measurementMode === 'openings' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#E6E6E6]">
                  Enter each opening (Width × Height in FT)
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setInput((p) => ({
                      ...p,
                      openings: [
                        ...p.openings,
                        { label: `Opening ${p.openings.length + 1}`, widthFt: 0, heightFt: 0 },
                      ],
                    }))
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#0078FF] hover:bg-[#4DA3FF] text-white text-xs font-bold transition-colors cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Opening
                </button>
              </div>
              {input.openings.map((op, idx) => (
                <div
                  key={idx}
                  className="grid grid-cols-12 gap-2 items-end bg-[#10284B] border border-[#2A4E7D] rounded-[8px] p-3"
                >
                  <div className="col-span-12 sm:col-span-5">
                    <label className="block text-[11px] font-bold text-[#E6E6E6] mb-1">Label</label>
                    <input
                      type="text"
                      value={op.label ?? ''}
                      onChange={(e) =>
                        setInput((p) => ({
                          ...p,
                          openings: p.openings.map((o, i) =>
                            i === idx ? { ...o, label: e.target.value } : o
                          ),
                        }))
                      }
                      className="w-full rounded-lg border border-[#2A4E7D] bg-[#08172E] px-2.5 py-2 text-xs text-white focus:outline-none focus:border-[#4DA3FF]"
                    />
                  </div>
                  <div className="col-span-5 sm:col-span-3">
                    <label className="block text-[11px] font-bold text-[#E6E6E6] mb-1">
                      Width (FT)
                    </label>
                    <EstimatorNumberInput
                      value={op.widthFt}
                      step="0.25"
                      onChange={(val) =>
                        setInput((p) => ({
                          ...p,
                          openings: p.openings.map((o, i) => (i === idx ? { ...o, widthFt: val } : o)),
                        }))
                      }
                      className="w-full rounded-lg border border-[#2A4E7D] bg-[#08172E] px-2.5 py-2 font-mono text-xs text-white focus:outline-none focus:border-[#4DA3FF]"
                    />
                  </div>
                  <div className="col-span-5 sm:col-span-3">
                    <label className="block text-[11px] font-bold text-[#E6E6E6] mb-1">
                      Height (FT)
                    </label>
                    <EstimatorNumberInput
                      value={op.heightFt}
                      step="0.25"
                      onChange={(val) =>
                        setInput((p) => ({
                          ...p,
                          openings: p.openings.map((o, i) =>
                            i === idx ? { ...o, heightFt: val } : o
                          ),
                        }))
                      }
                      className="w-full rounded-lg border border-[#2A4E7D] bg-[#08172E] px-2.5 py-2 font-mono text-xs text-white focus:outline-none focus:border-[#4DA3FF]"
                    />
                  </div>
                  <div className="col-span-2 sm:col-span-1 flex justify-end">
                    {input.openings.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          setInput((p) => ({
                            ...p,
                            openings: p.openings.filter((_, i) => i !== idx),
                          }))
                        }
                        className="p-2 text-[#E6E6E6] hover:text-[#4DA3FF] cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
              {activeSubcategory.supportsTrimLf && (
                <label className="flex items-center gap-2.5 text-xs font-bold text-[#E6E6E6] bg-[#10284B] border border-[#2A4E7D] rounded-[8px] px-3.5 py-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={input.includeTrimLf}
                    onChange={(e) => setInput((p) => ({ ...p, includeTrimLf: e.target.checked }))}
                    className="h-4 w-4 accent-[#0078FF]"
                  />
                  <span>Include trim / casing (tracked separately in linear feet)</span>
                </label>
              )}
            </div>
          )}

          {activeSubcategory.measurementMode === 'linear_runs' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#E6E6E6]">
                  Add each run in linear feet (LF)
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setInput((p) => ({ ...p, linearRunsFt: [...p.linearRunsFt, 0] }))
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#0078FF] hover:bg-[#4DA3FF] text-white text-xs font-bold transition-colors cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Run
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {input.linearRunsFt.map((run, idx) => (
                  <div
                    key={idx}
                    className="flex items-end gap-2 bg-[#10284B] border border-[#2A4E7D] rounded-[8px] p-3"
                  >
                    <div className="flex-1">
                      <label className="block text-[11px] font-bold text-[#E6E6E6] mb-1">
                        Run {idx + 1} (LF)
                      </label>
                      <EstimatorNumberInput
                        value={run}
                        step="1"
                        onChange={(val) =>
                          setInput((p) => ({
                            ...p,
                            linearRunsFt: p.linearRunsFt.map((r, i) => (i === idx ? val : r)),
                          }))
                        }
                        className="w-full rounded-lg border border-[#2A4E7D] bg-[#08172E] px-2.5 py-2 font-mono text-xs text-white focus:outline-none focus:border-[#4DA3FF]"
                      />
                    </div>
                    {input.linearRunsFt.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          setInput((p) => ({
                            ...p,
                            linearRunsFt: p.linearRunsFt.filter((_, i) => i !== idx),
                          }))
                        }
                        className="p-2 text-[#E6E6E6] hover:text-[#4DA3FF] cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
              {activeSubcategory.supportsDoorCount && (
                <div>
                  <label className="block text-xs font-bold text-[#E6E6E6] mb-1">
                    Number of Doors (EA — optional, tracked separately)
                  </label>
                  <EstimatorNumberInput
                    value={input.doorCount}
                    step="1"
                    integerOnly
                    onChange={(val) => setInput((p) => ({ ...p, doorCount: val }))}
                    className="w-full rounded-[8px] border border-[#2A4E7D] bg-[#08172E] px-3 py-2 font-mono text-sm text-white placeholder-[#9BB4D4] focus:outline-none focus:border-[#4DA3FF]"
                  />
                </div>
              )}
            </div>
          )}

          {activeSubcategory.measurementMode === 'siding_walls_gables' && (
            <div className="space-y-4">
              {/* Exterior Wall Elevations */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#E6E6E6]">Wall Elevations (L × H)</span>
                  <button
                    type="button"
                    onClick={() =>
                      setInput((p) => ({
                        ...p,
                        walls: [
                          ...p.walls,
                          { label: `Wall ${p.walls.length + 1}`, lengthFt: 0, heightFt: 0 },
                        ],
                      }))
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#0078FF] hover:bg-[#4DA3FF] text-white text-xs font-bold transition-colors cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Wall
                  </button>
                </div>
                {input.walls.map((wall, idx) => (
                  <div
                    key={idx}
                    className="grid grid-cols-12 gap-2 items-end bg-[#10284B] border border-[#2A4E7D] rounded-[8px] p-3"
                  >
                    <div className="col-span-12 sm:col-span-5">
                      <label className="block text-[11px] font-bold text-[#E6E6E6] mb-1">
                        Wall Side
                      </label>
                      <input
                        type="text"
                        value={wall.label ?? ''}
                        onChange={(e) =>
                          setInput((p) => ({
                            ...p,
                            walls: p.walls.map((w, i) =>
                              i === idx ? { ...w, label: e.target.value } : w
                            ),
                          }))
                        }
                        className="w-full rounded-lg border border-[#2A4E7D] bg-[#08172E] px-2.5 py-2 text-xs text-white focus:outline-none focus:border-[#4DA3FF]"
                      />
                    </div>
                    <div className="col-span-5 sm:col-span-3">
                      <label className="block text-[11px] font-bold text-[#E6E6E6] mb-1">
                        Length (FT)
                      </label>
                      <EstimatorNumberInput
                        value={wall.lengthFt}
                        step="1"
                        onChange={(val) =>
                          setInput((p) => ({
                            ...p,
                            walls: p.walls.map((w, i) =>
                              i === idx ? { ...w, lengthFt: val } : w
                            ),
                          }))
                        }
                        className="w-full rounded-lg border border-[#2A4E7D] bg-[#08172E] px-2.5 py-2 font-mono text-xs text-white focus:outline-none focus:border-[#4DA3FF]"
                      />
                    </div>
                    <div className="col-span-5 sm:col-span-3">
                      <label className="block text-[11px] font-bold text-[#E6E6E6] mb-1">
                        Height (FT)
                      </label>
                      <EstimatorNumberInput
                        value={wall.heightFt}
                        step="1"
                        onChange={(val) =>
                          setInput((p) => ({
                            ...p,
                            walls: p.walls.map((w, i) =>
                              i === idx ? { ...w, heightFt: val } : w
                            ),
                          }))
                        }
                        className="w-full rounded-lg border border-[#2A4E7D] bg-[#08172E] px-2.5 py-2 font-mono text-xs text-white focus:outline-none focus:border-[#4DA3FF]"
                      />
                    </div>
                    <div className="col-span-2 sm:col-span-1 flex justify-end">
                      {input.walls.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setInput((p) => ({
                              ...p,
                              walls: p.walls.filter((_, i) => i !== idx),
                            }))
                          }
                          className="p-2 text-[#E6E6E6] hover:text-[#4DA3FF] cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {/* Optional Gables ((Base × Height) ÷ 2) */}
              <div className="space-y-2.5 pt-2 border-t border-[#2A4E7D]">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#E6E6E6]">
                    Gable Peaks (Optional — Base × Height ÷ 2)
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setInput((p) => ({
                        ...p,
                        gables: [
                          ...p.gables,
                          { label: `Gable ${p.gables.length + 1}`, baseFt: 0, heightFt: 0 },
                        ],
                      }))
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#2A4E7D] bg-[#10284B] hover:border-[#4DA3FF] text-white text-xs font-bold transition-colors cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Gable
                  </button>
                </div>
                {input.gables.map((g, idx) => (
                  <div
                    key={idx}
                    className="grid grid-cols-12 gap-2 items-end bg-[#10284B] border border-[#2A4E7D] rounded-[8px] p-3"
                  >
                    <div className="col-span-12 sm:col-span-5">
                      <label className="block text-[11px] font-bold text-[#E6E6E6] mb-1">
                        Gable
                      </label>
                      <input
                        type="text"
                        value={g.label ?? ''}
                        onChange={(e) =>
                          setInput((p) => ({
                            ...p,
                            gables: p.gables.map((item, i) =>
                              i === idx ? { ...item, label: e.target.value } : item
                            ),
                          }))
                        }
                        className="w-full rounded-lg border border-[#2A4E7D] bg-[#08172E] px-2.5 py-2 text-xs text-white focus:outline-none focus:border-[#4DA3FF]"
                      />
                    </div>
                    <div className="col-span-5 sm:col-span-3">
                      <label className="block text-[11px] font-bold text-[#E6E6E6] mb-1">
                        Base (FT)
                      </label>
                      <EstimatorNumberInput
                        value={g.baseFt}
                        step="1"
                        onChange={(val) =>
                          setInput((p) => ({
                            ...p,
                            gables: p.gables.map((item, i) =>
                              i === idx ? { ...item, baseFt: val } : item
                            ),
                          }))
                        }
                        className="w-full rounded-lg border border-[#2A4E7D] bg-[#08172E] px-2.5 py-2 font-mono text-xs text-white focus:outline-none focus:border-[#4DA3FF]"
                      />
                    </div>
                    <div className="col-span-5 sm:col-span-3">
                      <label className="block text-[11px] font-bold text-[#E6E6E6] mb-1">
                        Height (FT)
                      </label>
                      <EstimatorNumberInput
                        value={g.heightFt}
                        step="1"
                        onChange={(val) =>
                          setInput((p) => ({
                            ...p,
                            gables: p.gables.map((item, i) =>
                              i === idx ? { ...item, heightFt: val } : item
                            ),
                          }))
                        }
                        className="w-full rounded-lg border border-[#2A4E7D] bg-[#08172E] px-2.5 py-2 font-mono text-xs text-white focus:outline-none focus:border-[#4DA3FF]"
                      />
                    </div>
                    <div className="col-span-2 sm:col-span-1 flex justify-end">
                      <button
                        type="button"
                        onClick={() =>
                          setInput((p) => ({
                            ...p,
                            gables: p.gables.filter((_, i) => i !== idx),
                          }))
                        }
                        className="p-2 text-[#E6E6E6] hover:text-[#4DA3FF] cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeSubcategory.measurementMode === 'roof_sections' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#E6E6E6]">
                  Add each roof section (Horizontal L × W &amp; Pitch)
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setInput((p) => ({
                      ...p,
                      roofSections: [
                        ...p.roofSections,
                        {
                          label: `Section ${p.roofSections.length + 1}`,
                          lengthFt: 0,
                          widthFt: 0,
                          rise: 6,
                          run: 12,
                        },
                      ],
                    }))
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#0078FF] hover:bg-[#4DA3FF] text-white text-xs font-bold transition-colors cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Section
                </button>
              </div>
              {input.roofSections.map((sec, idx) => (
                <div
                  key={idx}
                  className="grid grid-cols-12 gap-2 items-end bg-[#10284B] border border-[#2A4E7D] rounded-[8px] p-3"
                >
                  <div className="col-span-12 sm:col-span-3">
                    <label className="block text-[11px] font-bold text-[#E6E6E6] mb-1">
                      Section
                    </label>
                    <input
                      type="text"
                      value={sec.label ?? ''}
                      onChange={(e) =>
                        setInput((p) => ({
                          ...p,
                          roofSections: p.roofSections.map((s, i) =>
                            i === idx ? { ...s, label: e.target.value } : s
                          ),
                        }))
                      }
                      className="w-full rounded-lg border border-[#2A4E7D] bg-[#08172E] px-2.5 py-2 text-xs text-white focus:outline-none focus:border-[#4DA3FF]"
                    />
                  </div>
                  <div className="col-span-4 sm:col-span-2">
                    <label className="block text-[11px] font-bold text-[#E6E6E6] mb-1">
                      Length (FT)
                    </label>
                    <EstimatorNumberInput
                      value={sec.lengthFt}
                      step="1"
                      onChange={(val) =>
                        setInput((p) => ({
                          ...p,
                          roofSections: p.roofSections.map((s, i) =>
                            i === idx ? { ...s, lengthFt: val } : s
                          ),
                        }))
                      }
                      className="w-full rounded-lg border border-[#2A4E7D] bg-[#08172E] px-2.5 py-2 font-mono text-xs text-white focus:outline-none focus:border-[#4DA3FF]"
                    />
                  </div>
                  <div className="col-span-4 sm:col-span-2">
                    <label className="block text-[11px] font-bold text-[#E6E6E6] mb-1">
                      Width (FT)
                    </label>
                    <EstimatorNumberInput
                      value={sec.widthFt}
                      step="1"
                      onChange={(val) =>
                        setInput((p) => ({
                          ...p,
                          roofSections: p.roofSections.map((s, i) =>
                            i === idx ? { ...s, widthFt: val } : s
                          ),
                        }))
                      }
                      className="w-full rounded-lg border border-[#2A4E7D] bg-[#08172E] px-2.5 py-2 font-mono text-xs text-white focus:outline-none focus:border-[#4DA3FF]"
                    />
                  </div>
                  <div className="col-span-4 sm:col-span-4">
                    <label className="block text-[11px] font-bold text-[#E6E6E6] mb-1">
                      Roof Pitch
                    </label>
                    <select
                      value={sec.rise ?? 6}
                      onChange={(e) =>
                        setInput((p) => ({
                          ...p,
                          roofSections: p.roofSections.map((s, i) =>
                            i === idx ? { ...s, rise: Number(e.target.value), run: 12 } : s
                          ),
                        }))
                      }
                      className="w-full rounded-lg border border-[#2A4E7D] bg-[#08172E] px-2 py-2 text-xs text-white focus:outline-none focus:border-[#4DA3FF]"
                    >
                      {PITCH_OPTIONS.map((po) => (
                        <option key={po.rise} value={po.rise}>
                          {po.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="col-span-12 sm:col-span-1 flex justify-end">
                    {input.roofSections.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          setInput((p) => ({
                            ...p,
                            roofSections: p.roofSections.filter((_, i) => i !== idx),
                          }))
                        }
                        className="p-2 text-[#E6E6E6] hover:text-[#4DA3FF] cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {activeSubcategory.measurementMode === 'unit_count' && (
            <div className="space-y-3">
              <div className="bg-[#10284B] border border-[#2A4E7D] rounded-[8px] p-4 space-y-2">
                <label className="block text-xs font-bold text-[#E6E6E6]">
                  Estimated Quantity / Count ({activeSubcategory.primaryUnit})
                </label>
                <p className="text-[11px] text-[#E6E6E6]">
                  Enter how many fixtures, openings, hours, or project units you need for{' '}
                  {activeSubcategory.label}.
                </p>
                <EstimatorNumberInput
                  value={input.unitCount ?? 0}
                  step="1"
                  integerOnly
                  onChange={(val) => setInput((p) => ({ ...p, unitCount: val }))}
                  className="w-36 rounded-lg border border-[#2A4E7D] bg-[#08172E] px-3 py-2 font-mono text-sm font-bold text-white focus:outline-none focus:border-[#4DA3FF]"
                />
              </div>
            </div>
          )}
        </div>

        {/* Optional Description & Notes */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-[#E6E6E6] mb-1">
              Brief Project Description (Optional)
            </label>
            <input
              type="text"
              value={input.projectDescription}
              onChange={(e) => setInput((p) => ({ ...p, projectDescription: e.target.value }))}
              placeholder="e.g., Main bedroom and hallway refresh"
              className="w-full rounded-[8px] border border-[#2A4E7D] bg-[#08172E] px-3 py-2 text-xs text-white placeholder-[#9BB4D4] focus:outline-none focus:border-[#4DA3FF]"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-[#E6E6E6] mb-1">
              Additional Notes (Optional)
            </label>
            <input
              type="text"
              value={input.additionalNotes}
              onChange={(e) => setInput((p) => ({ ...p, additionalNotes: e.target.value }))}
              placeholder="e.g., Prefer weekday walkthrough"
              className="w-full rounded-[8px] border border-[#2A4E7D] bg-[#08172E] px-3 py-2 text-xs text-white placeholder-[#9BB4D4] focus:outline-none focus:border-[#4DA3FF]"
            />
          </div>
        </div>
      </div>
    );
  };

  return (
    <div
      ref={cardTopRef}
      className="blueprint-glass-canvas border border-[#2A4E7D] rounded-[10px] shadow-2xl overflow-x-clip scroll-mt-4"
    >
      {/* Top Progress Header — scrolls cleanly on mobile, sticky on desktop */}
      <div className="lg:sticky lg:top-0 lg:z-30 rounded-t-[10px] bg-[#0B1F3B] border-b border-[#2A4E7D] text-white px-5 sm:px-7 py-3.5 flex flex-wrap items-center justify-between gap-3 shadow-[0_8px_22px_rgba(3,10,24,0.5)]">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="h-9 w-9 rounded-[8px] bg-[#0078FF]/20 border border-[#4DA3FF]/50 flex items-center justify-center shrink-0">
            <Layers className="h-4 w-4 text-[#4DA3FF]" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-extrabold uppercase tracking-[0.14em] text-[#E6E6E6] truncate">
              Unified Price Book Estimator
            </div>
            <div className="hidden sm:block text-xs text-[#E6E6E6]/80 truncate">
              AI Price Book Guide · Quick Calculator · Editable Scope &amp; Print
            </div>
            {estimate.hasValidMeasurements && (
              <div className="lg:hidden text-[11px] font-mono font-extrabold text-[#4DA3FF] tabular-nums">
                Est: {EstimatorEngine.formatMoney(estimate.lowEstimate, currencySymbol)} –{' '}
                {EstimatorEngine.formatMoney(estimate.highEstimate, currencySymbol)}
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2">
          {stepLabels.map((s) => {
            const active = step === s.num;
            const done = step > s.num;
            return (
              <button
                key={s.num}
                type="button"
                onClick={() => setStep(s.num)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[8px] text-[11px] font-bold transition-all cursor-pointer border ${
                  active
                    ? 'thdr-tab-electric'
                    : done
                      ? 'bg-[#10284B] border-[#2A4E7D] text-[#E6E6E6] hover:border-[#4DA3FF]'
                      : 'border-transparent text-[#9BB4D4] hover:text-[#E6E6E6]'
                }`}
              >
                <span className="font-mono">{s.num}</span>
                <span className="hidden sm:inline">{s.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Two-Column Responsive Body: Guided Workflow + Locked Live Estimate Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 lg:items-start divide-y lg:divide-y-0 lg:divide-x divide-[#2A4E7D]">
        {/* LEFT COLUMN: Active Step Workflow */}
        <div className="lg:col-span-7 p-5 sm:p-7 space-y-6">
          {/* STEP 1: AI PROJECT GUIDE · 7-TAB QUICK CALCULATOR */}
          {step === 1 && (
            <div className="space-y-5">
              {/* Step 1 Mode Switcher Tabs */}
              <div
                role="tablist"
                aria-label="Choose how to start your estimate"
                className="grid grid-cols-2 gap-1.5 rounded-[10px] border border-[#2A4E7D] bg-[#08172E]/85 p-1.5"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={step1Tab === 'ai'}
                  onClick={() => setStep1Tab('ai')}
                  className={`inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-[8px] border px-3 py-2 text-xs font-extrabold transition-all cursor-pointer ${
                    step1Tab === 'ai'
                      ? 'thdr-tab-electric'
                      : 'border-transparent text-[#E6E6E6] hover:text-white hover:bg-[#10284B]/70'
                  }`}
                >
                  <Sparkles
                    className={`h-3.5 w-3.5 shrink-0 ${
                      step1Tab === 'ai' ? 'text-white' : 'text-[#4DA3FF]'
                    }`}
                  />
                  <span className="truncate">AI Project Guide</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={step1Tab === 'quick'}
                  onClick={() => setStep1Tab('quick')}
                  className={`inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-[8px] border px-3 py-2 text-xs font-extrabold transition-all cursor-pointer ${
                    step1Tab === 'quick'
                      ? 'thdr-tab-electric'
                      : 'border-transparent text-[#E6E6E6] hover:text-white hover:bg-[#10284B]/70'
                  }`}
                >
                  <Calculator className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">Quick Calculator</span>
                </button>
              </div>

              {/* TAB 1: AI GUIDED PROJECT INTAKE & PRICE BOOK WALKTHROUGH */}
              {step1Tab === 'ai' && (
                <AiProjectIntakeTab
                  companyName={publicProfile.companyName}
                  unifiedCategories={unifiedCategories}
                  priceBook={priceBook}
                  renovationLowPsf={renovationLowPsf}
                  renovationHighPsf={renovationHighPsf}
                  currencySymbol={currencySymbol}
                  onApplyScopeToEstimator={applyAiScopeToEstimator}
                />
              )}

              {/* TAB 2: 7-TRADE QUICK CALCULATOR (ALL START AT 0) */}
              {step1Tab === 'quick' && (
                <div className="space-y-4">
                  <div>
                    <h3 className="font-display-thdr text-xl sm:text-2xl font-extrabold text-white">
                      Quick Calculator
                    </h3>
                    <p className="text-xs sm:text-sm text-[#E6E6E6]/80 mt-1">
                      Select a service tab below and enter or slide your project size above 0 to
                      calculate a live Price Book range.
                    </p>
                  </div>

                  {/* 7 Requested Trade Tabs ONLY */}
                  <div className="flex flex-wrap gap-1.5">
                    {QUICK_CALCULATOR_TABS.map((tab) => {
                      const active = tab.id === activeQuickTab.id;
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => {
                            setQuickTabId(tab.id);
                            setQuickQty(0);
                          }}
                          className={`min-h-[38px] inline-flex items-center justify-center rounded-[8px] border px-3 py-1.5 text-xs font-extrabold transition-all cursor-pointer ${
                            active
                              ? 'thdr-tab-electric'
                              : 'bg-[#08172E]/75 border-[#2A4E7D] text-[#E6E6E6] hover:border-[#4DA3FF] hover:text-white'
                          }`}
                        >
                          {tab.label}
                        </button>
                      );
                    })}
                  </div>

                  <div className="rounded-[10px] border border-[#2A4E7D] bg-[#08172E]/70 p-4 space-y-3">
                    <div className="flex items-center justify-between gap-3">
                      <label
                        htmlFor="unified-quick-qty"
                        className="text-xs font-bold text-[#E6E6E6] flex items-center gap-1.5"
                      >
                        <Ruler className="h-3.5 w-3.5 text-[#4DA3FF] shrink-0" />
                        <span>{activeQuickTab.unitLabel}</span>
                      </label>
                      <EstimatorNumberInput
                        id="unified-quick-qty"
                        min={0}
                        max={activeQuickTab.maxQty * 2}
                        step={activeQuickTab.step}
                        value={quickQty}
                        onChange={(val) => setQuickQty(val)}
                        className="w-24 rounded-lg border border-[#2A4E7D] bg-[#0B1F3B] px-2.5 py-1.5 text-right font-mono text-sm font-extrabold text-white focus:outline-none focus:border-[#4DA3FF]"
                      />
                    </div>
                    <input
                      type="range"
                      aria-label={activeQuickTab.unitLabel}
                      min={0}
                      max={activeQuickTab.maxQty}
                      step={activeQuickTab.step}
                      value={Math.min(activeQuickTab.maxQty, Math.max(0, quickQty))}
                      onChange={(e) => setQuickQty(Number(e.target.value))}
                      className="w-full accent-[#0078FF] cursor-pointer"
                    />
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    {QUICK_FINISH_TIERS.map((tier) => {
                      const active = quickTier === tier.id;
                      return (
                        <button
                          key={tier.id}
                          type="button"
                          onClick={() => setQuickTier(tier.id)}
                          className={`rounded-[8px] border p-2.5 text-left transition-all cursor-pointer ${
                            active
                              ? 'thdr-tab-electric'
                              : 'bg-[#08172E]/65 border-[#2A4E7D] text-[#E6E6E6]/80 hover:border-[#4DA3FF]/70'
                          }`}
                        >
                          <div className="text-xs font-extrabold text-white">{tier.label}</div>
                          <div className="text-[10px] text-[#E6E6E6] mt-0.5 leading-snug">
                            {tier.note}
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  <div className="rounded-[10px] border border-[#4DA3FF]/60 bg-gradient-to-br from-[#10284B] to-[#08172E] p-4 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-display-thdr font-bold uppercase tracking-[0.16em] text-[#4DA3FF]">
                        Preliminary Ballpark Range
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setQuickQty(0);
                          setQuickTier('midrange');
                        }}
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-[#E6E6E6] hover:text-white cursor-pointer"
                      >
                        <RotateCcw className="h-3 w-3" />
                        <span>Reset to 0</span>
                      </button>
                    </div>
                    <div className="font-mono text-2xl sm:text-3xl font-black text-white tabular-nums tracking-tight">
                      {EstimatorEngine.formatMoney(quickRange.low, currencySymbol)}
                      <span className="text-[#E6E6E6] mx-2">–</span>
                      {EstimatorEngine.formatMoney(quickRange.high, currencySymbol)}
                    </div>
                    <div className="text-[11px] text-[#E6E6E6]/80">
                      {quickQty > 0
                        ? `Live Price Book range for ${activeQuickTab.label} (${quickQty.toLocaleString()} ${activeQuickTab.unitShort}).`
                        : `Starts at ${currencySymbol}0.00 until you tap or slide a ${activeQuickTab.unitShort} measurement above 0.`}
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row gap-2.5">
                    <button
                      type="button"
                      onClick={handleLoadQuickIntoEditable}
                      className="flex-1 min-h-[46px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-[8px] thdr-btn-electric font-display-thdr font-extrabold text-xs uppercase tracking-wider cursor-pointer"
                    >
                      <Ruler className="h-4 w-4 shrink-0" />
                      <span>Load Into Editable Estimate</span>
                      <ArrowRight className="h-4 w-4 shrink-0" />
                    </button>
                    <button
                      type="button"
                      disabled={quickQty <= 0}
                      onClick={handleSendQuickBallparkQuote}
                      className="sm:w-auto min-h-[46px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-[8px] thdr-btn-electric disabled:opacity-45 font-display-thdr font-extrabold text-xs uppercase tracking-wider cursor-pointer"
                    >
                      <span>Request Quote</span>
                      <ArrowRight className="h-4 w-4 shrink-0" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* STEP 2: EDITABLE SCOPE & MEASUREMENTS (FROM AI GUIDE OR QUICK CALC) */}
          {step === 2 && (
            <div className="space-y-5">
              {aiContext && (
                <div className="rounded-[10px] border border-[#4DA3FF]/55 bg-gradient-to-br from-[#0B1F3B]/95 to-[#10284B]/88 p-4 space-y-2.5 shadow-[0_0_20px_rgba(0,120,255,0.2)]">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="inline-flex items-center gap-2">
                      <Sparkles className="h-4 w-4 text-[#4DA3FF] shrink-0" />
                      <span className="text-xs font-extrabold uppercase tracking-wider text-[#E6E6E6]">
                        AI-Prepared Estimate · Everything Below Is Editable
                      </span>
                    </div>
                    <div className="flex items-center gap-3 text-[11px] font-bold">
                      <button
                        type="button"
                        onClick={() => {
                          setStep1Tab('ai');
                          setStep(1);
                        }}
                        className="text-[#E6E6E6] hover:text-white underline cursor-pointer"
                      >
                        Re-run AI Guide
                      </button>
                      <button
                        type="button"
                        onClick={() => setAiContext(null)}
                        aria-label="Dismiss AI summary banner"
                        className="text-[#E6E6E6] hover:text-white cursor-pointer"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                  <p className="text-xs sm:text-sm text-white font-semibold leading-relaxed">
                    {aiContext.friendlySummary}
                  </p>
                  {aiContext.whatIsNeededChecklist.length > 0 && (
                    <div className="pt-1.5 border-t border-[#2A4E7D] space-y-1">
                      <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#4DA3FF]">
                        <ClipboardList className="h-3.5 w-3.5" />
                        <span>What&apos;s Typically Included / Needed</span>
                      </div>
                      <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1 text-[11px] text-[#E6E6E6]/90">
                        {aiContext.whatIsNeededChecklist.map((item, idx) => (
                          <li key={idx} className="flex items-start gap-1.5">
                            <Check className="h-3 w-3 text-[#4DA3FF] shrink-0 mt-0.5" />
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {estimate.hasValidMeasurements && (
                    <div className="pt-1 flex justify-end">
                      <button
                        type="button"
                        onClick={() => setStep(3)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#0078FF] hover:bg-[#4DA3FF] text-white text-[11px] font-extrabold uppercase tracking-wider cursor-pointer transition-colors"
                      >
                        <span>Review, Save &amp; Print</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-display-thdr text-xl sm:text-2xl font-extrabold text-white">
                    2. {activeCategory.label} — Scope &amp; Measurements
                  </h3>
                  <p className="text-xs text-[#E6E6E6]/80 mt-0.5">
                    Tap any box to highlight 0 and enter sizes. Your Live Estimate Preview updates
                    in real time.
                  </p>
                </div>
                <select
                  aria-label="Switch Price Book Category"
                  value={activeCategory.id}
                  onChange={(e) => selectCategory(e.target.value as CustomerCategoryId)}
                  className="rounded-[8px] border border-[#2A4E7D] bg-[#08172E] px-3 py-1.5 text-xs font-bold text-white focus:outline-none focus:border-[#4DA3FF]"
                >
                  {unifiedCategories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.side === 'exterior' ? 'Exterior' : 'Interior'} · {cat.label}
                    </option>
                  ))}
                </select>
              </div>

              {renderMeasurementInputs()}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#2A4E7D]">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-[8px] border border-[#2A4E7D] bg-[#0B1F3B] text-xs font-bold text-[#E6E6E6] hover:border-[#4DA3FF] cursor-pointer"
                >
                  <ArrowLeft className="h-4 w-4" />
                  Back to AI / Quick Calc
                </button>
                <button
                  type="button"
                  disabled={!estimate.hasValidMeasurements}
                  onClick={() => setStep(3)}
                  className="inline-flex items-center gap-2 px-6 py-2.5 rounded-[8px] thdr-btn-electric disabled:opacity-50 text-xs font-extrabold uppercase tracking-wider cursor-pointer"
                >
                  Review, Save &amp; Print
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}

          {/* STEP 3: REVIEW & FINAL CUSTOMER ACTIONS */}
          {step === 3 && (
            <div className="space-y-5">
              <div>
                <div className="text-xs font-extrabold uppercase tracking-wider text-[#4DA3FF]">
                  Preliminary Estimate Summary
                </div>
                <h3 className="font-display-thdr text-xl sm:text-2xl font-extrabold text-white mt-0.5">
                  3. Review, Save, Edit or Print Estimate
                </h3>
                <p className="text-xs text-[#E6E6E6]/80 mt-1">
                  This is a preliminary high-to-low estimate based on your entered measurements.
                  Request a formal quote to schedule an on-site contractor review.
                </p>
              </div>

              {/* Prominent High-to-Low Range Box */}
              <div className="rounded-[10px] bg-[#08172E] border border-[#2A4E7D] text-white p-5 sm:p-6 space-y-2">
                <div className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#E6E6E6]">
                  Estimated Price Range ({estimate.categoryLabel} · {estimate.subcategoryLabel})
                </div>
                <div className="font-mono text-2xl sm:text-3xl font-black tracking-tight tabular-nums text-[#4DA3FF]">
                  {estimate.hasValidMeasurements
                    ? `${EstimatorEngine.formatMoney(estimate.lowEstimate, currencySymbol)} – ${EstimatorEngine.formatMoney(estimate.highEstimate, currencySymbol)}`
                    : `${currencySymbol}0.00 – ${currencySymbol}0.00`}
                </div>
                <p className="text-[11px] text-[#E6E6E6]/75 leading-relaxed">
                  Preliminary planning range only — not a formal binding quote. Material choices and
                  final site conditions are confirmed with your contractor.
                </p>
              </div>

              {/* Summary Table */}
              <div className="rounded-[10px] border border-[#2A4E7D] bg-[#10284B]/72 p-4 space-y-2.5 text-xs">
                {estimate.serviceDescription && estimate.pdfDescriptionEnabled && (
                  <div className="pb-2.5 border-b border-[#2A4E7D]">
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="font-bold uppercase tracking-wider text-[10px] text-[#4DA3FF]">
                        Scope Description
                      </span>
                      {estimate.matchedServiceId && (
                        <span className="font-mono text-[10px] text-[#E6E6E6]/75">
                          ID {estimate.matchedServiceId}
                        </span>
                      )}
                    </div>
                    <p className="text-[#E6E6E6] leading-relaxed">{estimate.serviceDescription}</p>
                  </div>
                )}
                <div className="flex justify-between gap-2">
                  <span className="font-bold text-[#E6E6E6]">Measurements</span>
                  <span className="text-right font-semibold text-white">
                    {estimate.measurementsSummary}
                  </span>
                </div>
                {estimate.unitLines.map((u) => (
                  <div
                    key={u.label}
                    className="flex justify-between gap-2 pt-2 border-t border-[#2A4E7D]"
                  >
                    <span className="text-[#E6E6E6]/80">{u.label}</span>
                    <span className="font-mono font-extrabold text-[#4DA3FF] tabular-nums">
                      {u.formatted}
                    </span>
                  </div>
                ))}
                {estimate.isFullRenovation && input.projectCondition && (
                  <div className="flex justify-between gap-2 pt-2 border-t border-[#2A4E7D]">
                    <span className="text-[#E6E6E6]/80">Reported Conditions</span>
                    <span className="text-right text-white">{input.projectCondition}</span>
                  </div>
                )}
                {input.projectDescription.trim() && (
                  <div className="pt-2 border-t border-[#2A4E7D]">
                    <span className="font-bold text-[#E6E6E6]">Description: </span>
                    <span className="text-[#E6E6E6]">{input.projectDescription.trim()}</span>
                  </div>
                )}
                {input.additionalNotes.trim() && (
                  <div className="pt-2 border-t border-[#2A4E7D]">
                    <span className="font-bold text-[#E6E6E6]">Notes: </span>
                    <span className="text-[#E6E6E6]">{input.additionalNotes.trim()}</span>
                  </div>
                )}
              </div>

              {/* Registered Email Confirmation Strip or Forwarded Confirmation */}
              {registeredCustomer && (
                <div className="rounded-[8px] border border-[#0078FF]/35 bg-[#0078FF]/35 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-[#4DA3FF]">
                  <span className="inline-flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-[#4DA3FF] shrink-0" />
                    <span>
                      Registered for estimate communications:{' '}
                      <strong className="text-white">{registeredCustomer.name}</strong> (
                      {registeredCustomer.email})
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setGateName(registeredCustomer.name);
                      setGateEmail(registeredCustomer.email);
                      setGatePhone(registeredCustomer.phone);
                      setPendingGateAction('save_pdf');
                    }}
                    className="text-sky-200 hover:text-white underline font-semibold cursor-pointer"
                  >
                    Update Email
                  </button>
                </div>
              )}

              {forwardedRefId && (
                <div className="rounded-[10px] border border-[#0078FF]/45 bg-[#0078FF]/55 p-4 space-y-2 text-xs text-[#4DA3FF]">
                  <div className="flex items-center gap-2 font-extrabold text-sm text-white">
                    <CheckCircle2 className="h-5 w-5 text-[#4DA3FF] shrink-0" />
                    <span>Estimate forwarded to {publicProfile.companyName}</span>
                  </div>
                  <p className="leading-relaxed">
                    Your preliminary estimate and contact details have been sent under reference{' '}
                    <span className="font-mono font-bold text-[#4DA3FF]">{forwardedRefId}</span>.
                    We will reach out via email to follow up on your project.
                  </p>
                  <button
                    type="button"
                    onClick={() => onSendToQuote(buildSummaryPayload())}
                    className="inline-flex items-center gap-1.5 text-sky-200 hover:text-white font-bold underline cursor-pointer"
                  >
                    Add property address or schedule notes
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}

              {/* ALL 4 REQUIRED FINAL CUSTOMER ACTIONS */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <button
                  type="button"
                  onClick={handleRequestFormalQuote}
                  disabled={!estimate.hasValidMeasurements || gateSubmitting}
                  className="sm:col-span-2 inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-[8px] thdr-btn-electric disabled:opacity-50 text-xs sm:text-sm font-extrabold uppercase tracking-wider cursor-pointer"
                >
                  <Send className="h-4 w-4" />
                  {gateSubmitting
                    ? 'Forwarding Estimate...'
                    : `Forward Estimate to ${publicProfile.companyName}`}
                </button>

                <button
                  type="button"
                  onClick={handleOpenCustomerPdf}
                  disabled={!estimate.hasValidMeasurements}
                  className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-[8px] thdr-btn-electric disabled:opacity-50 text-xs font-extrabold uppercase tracking-wider cursor-pointer"
                >
                  <FileText className="h-4 w-4" />
                  Save / Print PDF
                </button>

                <button
                  type="button"
                  onClick={handleEditMeasurements}
                  className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-[8px] border border-[#2A4E7D] bg-[#0B1F3B] hover:border-[#4DA3FF] text-white text-xs font-extrabold uppercase tracking-wider transition-colors cursor-pointer"
                >
                  <Edit3 className="h-4 w-4" />
                  Edit Measurements
                </button>

                <button
                  type="button"
                  onClick={handleRefreshEstimate}
                  className="sm:col-span-2 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-[8px] border border-[#2A4E7D] bg-[#08172E]/75 hover:border-[#4DA3FF] text-[#E6E6E6] text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Refresh Estimate
                  {lastRefreshedLabel && (
                    <span className="font-normal normal-case text-[#E6E6E6]">
                      (Updated {lastRefreshedLabel})
                    </span>
                  )}
                </button>
              </div>
              {!registeredCustomer && (
                <p className="text-[11px] text-[#E6E6E6] flex items-center gap-1.5">
                  <Mail className="h-3.5 w-3.5 text-[#4DA3FF] shrink-0" />
                  <span>
                    Quick email registration is required to save, print, or forward your estimate
                    for website communications.
                  </span>
                </p>
              )}
            </div>
          )}
        </div>

        {/* RIGHT COLUMN: LOCKED LIVE ESTIMATE PREVIEW */}
        <aside className="lg:col-span-5 lg:sticky lg:top-[65px] lg:self-start lg:max-h-[calc(100dvh-154px)] lg:overflow-y-auto bg-[#0B1F3B]/82 rounded-b-3xl lg:rounded-bl-none p-5 sm:p-6 flex flex-col justify-between gap-5">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#2A4E7D]">
              <div>
                <div className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#4DA3FF]">
                  Live Estimate Preview
                </div>
                <div className="text-xs text-[#E6E6E6]/75">Updates in real time as you enter details</div>
              </div>
              <button
                type="button"
                onClick={handleRefreshEstimate}
                title="Refresh Estimate"
                className="p-2 rounded-lg border border-[#2A4E7D] bg-[#10284B] text-[#E6E6E6] hover:text-white hover:border-[#4DA3FF] cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" />
              </button>
            </div>

            {/* Live High-to-Low Range */}
            <div className="rounded-[10px] border border-[#4DA3FF]/70 bg-[#08172E]/90 p-4 space-y-1 shadow-[0_0_20px_rgba(0,120,255,0.2)]">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#E6E6E6]">
                Estimated Price Range
              </div>
              <div className="font-mono text-2xl font-black text-[#4DA3FF] tabular-nums">
                {estimate.hasValidMeasurements
                  ? `${EstimatorEngine.formatMoney(estimate.lowEstimate, currencySymbol)} – ${EstimatorEngine.formatMoney(estimate.highEstimate, currencySymbol)}`
                  : `${currencySymbol}0.00 – ${currencySymbol}0.00`}
              </div>
              <div className="text-[11px] text-[#E6E6E6]/70">
                Preliminary range · Starts at {currencySymbol}0.00 until measurements are entered
              </div>
            </div>

            {/* Selected Category & Scope */}
            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#E6E6E6] font-semibold">Location</span>
                <span className="font-bold text-white capitalize">{input.side}</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#E6E6E6] font-semibold">Category</span>
                <span className="font-bold text-white">{estimate.categoryLabel}</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#E6E6E6] font-semibold">
                  {estimate.isFullRenovation ? 'Project Type' : 'Scope'}
                </span>
                <span className="font-bold text-[#4DA3FF] text-right">
                  {estimate.subcategoryLabel}
                </span>
              </div>
              {estimate.serviceDescription && estimate.pdfDescriptionEnabled && (
                <div className="mt-2 rounded-[8px] border border-[#2A4E7D] border-l-[3px] border-l-[#0078FF] bg-[#08172E]/85 p-2.5 text-[11px] text-[#E6E6E6]/90 leading-relaxed">
                  {estimate.serviceDescription}
                </div>
              )}
            </div>

            {/* Calculated Areas / Quantities by Distinct Unit */}
            <div className="rounded-[8px] border border-[#2A4E7D] bg-[#10284B]/72 p-3.5 space-y-2">
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#E6E6E6]">
                Calculated Areas &amp; Quantities
              </div>
              {estimate.unitLines.length === 0 ? (
                <div className="text-xs text-[#9BB4D4]">
                  Enter dimensions in Step 2 to see exact measured quantities.
                </div>
              ) : (
                <div className="space-y-1.5">
                  {estimate.unitLines.map((u) => (
                    <div
                      key={u.label}
                      className="flex items-center justify-between gap-2 text-xs"
                    >
                      <span className="text-[#E6E6E6]/80">{u.label}</span>
                      <span className="font-mono font-extrabold text-white tabular-nums">
                        {u.formatted}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Entered Measurements & Description */}
            <div className="rounded-[8px] border border-[#2A4E7D] bg-[#10284B]/72 p-3.5 space-y-1.5 text-xs">
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#E6E6E6]">
                Entered Measurements
              </div>
              <p className="text-[#E6E6E6] leading-relaxed">{estimate.measurementsSummary}</p>
              {input.projectDescription.trim() && (
                <p className="text-[#E6E6E6]/85 pt-1.5 border-t border-[#2A4E7D]">
                  <strong className="text-white">Description:</strong>{' '}
                  {input.projectDescription.trim()}
                </p>
              )}
              {input.additionalNotes.trim() && (
                <p className="text-[#E6E6E6]/85 italic">
                  Notes: {input.additionalNotes.trim()}
                </p>
              )}
            </div>
          </div>

          {/* Quick Preview Actions */}
          <div className="space-y-2 pt-3 border-t border-[#2A4E7D]">
            {step !== 3 && (
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleEditMeasurements}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-[8px] border border-[#2A4E7D] bg-[#10284B] hover:border-[#4DA3FF] text-xs font-bold text-white cursor-pointer"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                  Edit Sizes
                </button>
                <button
                  type="button"
                  onClick={handleOpenCustomerPdf}
                  disabled={!estimate.hasValidMeasurements}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-[8px] thdr-btn-electric disabled:opacity-50 text-xs font-bold cursor-pointer"
                >
                  <FileText className="h-3.5 w-3.5" />
                  Save / Print PDF
                </button>
              </div>
            )}
            <button
              type="button"
              onClick={handleRequestFormalQuote}
              disabled={!estimate.hasValidMeasurements || gateSubmitting}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-[8px] thdr-btn-electric disabled:opacity-50 text-xs font-extrabold uppercase tracking-wider cursor-pointer"
            >
              <Send className="h-3.5 w-3.5" />
              {gateSubmitting ? 'Forwarding...' : 'Forward Estimate'}
            </button>
          </div>
        </aside>
      </div>

      {/* Customer Email Registration Gate Modal (Required to Save, Print, or Forward Estimate) */}
      {pendingGateAction && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#08172E]/80 backdrop-blur-xs p-4"
          onClick={() => !gateSubmitting && setPendingGateAction(null)}
        >
          <div
            className="w-full max-w-md rounded-[10px] bg-[#10284B]/80 backdrop-blur-md border border-[#2A4E7D] p-6 sm:p-7 shadow-2xl text-white space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-[8px] bg-[#4DA3FF]/20 border border-[#4DA3FF]/50 flex items-center justify-center text-[#4DA3FF] shrink-0">
                  <Lock className="h-5 w-5" />
                </div>
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#4DA3FF]">
                    Quick Email Registration
                  </div>
                  <h3 className="text-base sm:text-lg font-extrabold text-white">
                    {pendingGateAction === 'forward_estimate'
                      ? `Forward Estimate to ${publicProfile.companyName}`
                      : 'Unlock Save & Print PDF'}
                  </h3>
                </div>
              </div>
              <button
                type="button"
                disabled={gateSubmitting}
                onClick={() => setPendingGateAction(null)}
                aria-label="Close registration modal"
                className="p-1.5 rounded-lg text-[#E6E6E6] hover:text-white cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <p className="text-xs text-[#E6E6E6]/85 leading-relaxed">
              Browsing the estimator is always open. Register your email below to{' '}
              {pendingGateAction === 'forward_estimate'
                ? 'send this preliminary estimate to our contractor queue'
                : 'save, download, or print your preliminary PDF copy'}{' '}
              and enable follow-up communications through {publicProfile.companyName}.
            </p>

            {/* Compact Range Preview */}
            <div className="rounded-[8px] border border-[#2A4E7D] bg-[#08172E]/85 px-4 py-3 flex items-center justify-between gap-3 text-xs">
              <span className="text-[#E6E6E6] font-semibold truncate">
                {estimate.categoryLabel} · {estimate.subcategoryLabel}
              </span>
              <span className="font-mono font-extrabold text-[#4DA3FF] tabular-nums shrink-0">
                {EstimatorEngine.formatMoney(estimate.lowEstimate, currencySymbol)} –{' '}
                {EstimatorEngine.formatMoney(estimate.highEstimate, currencySymbol)}
              </span>
            </div>

            {gateError && (
              <div className="rounded-[8px] border border-[#4DA3FF] bg-[#4DA3FF]/15 px-3.5 py-2.5 text-xs font-semibold text-white">
                {gateError}
              </div>
            )}

            <form onSubmit={(e) => void handleSubmitEmailGate(e)} className="space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-[#E6E6E6] mb-1">Full Name *</label>
                <input
                  type="text"
                  required
                  value={gateName}
                  onChange={(e) => setGateName(e.target.value)}
                  placeholder="Jordan Rivera"
                  className="w-full rounded-[8px] border border-[#2A4E7D] bg-[#08172E]/85 px-3.5 py-2.5 text-sm text-white placeholder:text-[#9BB4D4] focus:outline-none focus:border-[#4DA3FF]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#E6E6E6] mb-1">
                  Email Address *
                </label>
                <input
                  type="email"
                  required
                  value={gateEmail}
                  onChange={(e) => setGateEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-[8px] border border-[#2A4E7D] bg-[#08172E]/85 px-3.5 py-2.5 text-sm text-white placeholder:text-[#9BB4D4] focus:outline-none focus:border-[#4DA3FF]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#E6E6E6] mb-1">
                  Phone Number (Optional)
                </label>
                <input
                  type="tel"
                  value={gatePhone}
                  onChange={(e) => setGatePhone(e.target.value)}
                  placeholder="(315) 555-0142"
                  className="w-full rounded-[8px] border border-[#2A4E7D] bg-[#08172E]/85 px-3.5 py-2.5 text-sm text-white placeholder:text-[#9BB4D4] focus:outline-none focus:border-[#4DA3FF]"
                />
              </div>

              <label className="flex items-start gap-2.5 text-xs text-[#E6E6E6]/85 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={gateOptIn}
                  onChange={(e) => setGateOptIn(e.target.checked)}
                  className="h-4 w-4 mt-0.5 accent-[#4DA3FF] shrink-0"
                />
                <span className="leading-snug">
                  Register my email for project communications and follow-up from{' '}
                  {publicProfile.companyName}.
                </span>
              </label>

              <div className="flex flex-col gap-2 pt-1">
                <button
                  type="submit"
                  disabled={gateSubmitting}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-[8px] thdr-btn-electric disabled:opacity-50 text-xs font-extrabold uppercase tracking-wider cursor-pointer"
                >
                  {pendingGateAction === 'forward_estimate' ? (
                    <Send className="h-4 w-4" />
                  ) : (
                    <FileText className="h-4 w-4" />
                  )}
                  {gateSubmitting
                    ? 'Registering...'
                    : pendingGateAction === 'forward_estimate'
                      ? 'Register & Forward Estimate'
                      : 'Register & Open Printable PDF'}
                </button>

                {isVerifiedContractor && (
                  <button
                    type="button"
                    onClick={handleStaffBypassGate}
                    className="w-full py-2 text-[11px] font-semibold text-[#E6E6E6] hover:text-white cursor-pointer"
                  >
                    Signed in as Staff · Skip Customer Gate
                  </button>
                )}
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Customer Preliminary Estimate PDF Preview & Print / Download Modal */}
      {pdfPreviewHtml && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#08172E]/85 backdrop-blur-xs p-2 sm:p-5"
          onClick={() => setPdfPreviewHtml(null)}
        >
          <div
            className="blueprint-glass-canvas rounded-[10px] border border-[#2A4E7D] shadow-2xl w-full max-w-[876px] h-[94vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 bg-[#0B1F3B] border-b border-[#2A4E7D] text-white">
              <div className="flex items-center gap-2 min-w-0">
                <FileText className="h-4 w-4 text-[#4DA3FF] shrink-0" />
                <span className="text-sm font-extrabold truncate">
                  Preliminary Estimate Summary
                  {registeredCustomer ? ` · ${registeredCustomer.email}` : ''}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => printHtmlViaHiddenIframe(pdfPreviewHtml)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[8px] thdr-btn-electric text-xs font-extrabold cursor-pointer"
                >
                  <Printer className="h-3.5 w-3.5" />
                  Print / Save as PDF
                </button>
                <button
                  type="button"
                  onClick={() =>
                    downloadHtmlAsFile(
                      `preliminary-estimate-${input.categoryId}.html`,
                      pdfPreviewHtml
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white/15 hover:bg-white/25 text-white text-xs font-bold cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download Copy
                </button>
                <button
                  type="button"
                  onClick={() => setPdfPreviewHtml(null)}
                  aria-label="Close PDF preview"
                  className="p-1.5 rounded-lg text-white/75 hover:text-white cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>
            <LockedPdfDocumentFrame
              html={pdfPreviewHtml}
              title="Customer Preliminary Estimate Preview"
            />
          </div>
        </div>
      )}
    </div>
  );
};
