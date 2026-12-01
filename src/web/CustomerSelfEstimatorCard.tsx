import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Download,
  Edit3,
  FileText,
  Home,
  Layers,
  Lock,
  Mail,
  Plus,
  Printer,
  RefreshCw,
  Ruler,
  Send,
  Sparkles,
  Trash2,
  Trees,
  X,
} from 'lucide-react';
import { PriceBookItem } from '../types/models';
import { PublicProfileData } from '../types/cloudModels';
import { useCloudPlatform } from '../context/CloudPlatformContext';
import {
  CUSTOMER_CATEGORIES,
  CustomerCategoryId,
  CustomerEstimateInput,
  CustomerSide,
  EstimatorEngine,
  RENOVATION_CONDITIONS,
  RENOVATION_PROJECT_TYPES,
  computeCustomerEstimate,
} from '../domain/estimatorEngine';
import {
  buildCustomerPreliminaryEstimateHtml,
  downloadHtmlAsFile,
  printHtmlViaHiddenIframe,
} from '../domain/printHelper';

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

interface CustomerSelfEstimatorCardProps {
  priceBook: PriceBookItem[];
  currencySymbol?: string;
  publicProfile: PublicProfileData;
  externalCategoryTrigger?: string | null;
  onSendToQuote: (payload: CustomerEstimateSummaryPayload) => void;
  onCustomerRegistered?: (contact: CustomerRegisteredContact) => void;
}

const DEFAULT_INPUT: CustomerEstimateInput = {
  side: 'interior',
  categoryId: 'drywall',
  subcategoryId: 'drywall_hang_finish',
  lengthFt: 12,
  widthFt: 10,
  heightFt: 8,
  includeCeiling: false,
  includeTrimLf: false,
  trimLinearFt: 0,
  transitionLinearFt: 0,
  doorCount: 0,
  areas: [{ label: 'Main Room', lengthFt: 12, widthFt: 10 }],
  walls: [
    { label: 'Back Wall', lengthFt: 5, heightFt: 8 },
    { label: 'Left Wall', lengthFt: 3, heightFt: 8 },
    { label: 'Right Wall', lengthFt: 3, heightFt: 8 },
  ],
  gables: [],
  openingDeductionSqFt: 0,
  openings: [{ label: 'Opening 1', widthFt: 3, heightFt: 4 }],
  linearRunsFt: [60],
  roofSections: [{ label: 'Main Roof', lengthFt: 30, widthFt: 20, rise: 6, run: 12 }],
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

function parseNonNegative(value: string): number {
  const n = parseFloat(value);
  return Number.isFinite(n) && n >= 0 ? n : 0;
}

export const CustomerSelfEstimatorCard: React.FC<CustomerSelfEstimatorCardProps> = ({
  priceBook,
  currencySymbol = '$',
  publicProfile,
  externalCategoryTrigger,
  onSendToQuote,
  onCustomerRegistered,
}) => {
  const { activeTenantId, isVerifiedContractor, submitPublicQuoteRequest } = useCloudPlatform();
  const regStorageKey = `tme_customer_reg_${activeTenantId}`;

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [input, setInput] = useState<CustomerEstimateInput>(DEFAULT_INPUT);
  const [refreshTick, setRefreshTick] = useState(0);
  const [lastRefreshedLabel, setLastRefreshedLabel] = useState<string | null>(null);
  const [pdfPreviewHtml, setPdfPreviewHtml] = useState<string | null>(null);
  const cardTopRef = useRef<HTMLDivElement | null>(null);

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

  // Support footer/external quick links into any category
  useEffect(() => {
    if (!externalCategoryTrigger) return;
    const mapLegacy: Record<string, CustomerCategoryId> = {
      'windows-doors': 'windows_doors',
      'decks-porches': 'decks',
      'full-renovation': 'full_renovation',
    };
    const resolvedId = (mapLegacy[externalCategoryTrigger] ??
      externalCategoryTrigger) as CustomerCategoryId;
    const found = CUSTOMER_CATEGORIES.find((c) => c.id === resolvedId);
    if (!found) return;
    setInput((prev) => ({
      ...prev,
      side: found.side,
      categoryId: found.id,
      subcategoryId: found.subcategories[0]?.id ?? '',
    }));
    setStep(3);
  }, [externalCategoryTrigger]);

  const activeCategory = useMemo(
    () => CUSTOMER_CATEGORIES.find((c) => c.id === input.categoryId) ?? CUSTOMER_CATEGORIES[0],
    [input.categoryId]
  );

  const activeSubcategory = useMemo(
    () =>
      activeCategory.subcategories.find((s) => s.id === input.subcategoryId) ??
      activeCategory.subcategories[0] ??
      null,
    [activeCategory, input.subcategoryId]
  );

  const visibleCategories = useMemo(
    () => CUSTOMER_CATEGORIES.filter((c) => c.side === input.side),
    [input.side]
  );

  // Centralized ME-CALC-001 calculation (runs continuously for Live Estimate Preview)
  const estimate = useMemo(
    () => computeCustomerEstimate(input, priceBook, renovationLowPsf, renovationHighPsf),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [input, priceBook, renovationLowPsf, renovationHighPsf, refreshTick]
  );

  const selectSide = (side: CustomerSide) => {
    const firstInSide = CUSTOMER_CATEGORIES.find((c) => c.side === side) ?? CUSTOMER_CATEGORIES[0];
    setInput((prev) => ({
      ...prev,
      side,
      categoryId: firstInSide.id,
      subcategoryId: firstInSide.subcategories[0]?.id ?? '',
    }));
    setStep(2);
  };

  const selectCategory = (categoryId: CustomerCategoryId) => {
    const found = CUSTOMER_CATEGORIES.find((c) => c.id === categoryId);
    if (!found) return;
    setInput((prev) => ({
      ...prev,
      side: found.side,
      categoryId: found.id,
      subcategoryId: found.subcategories[0]?.id ?? '',
      // Give sensible clean starter rows for multi-row categories if currently empty
      areas:
        prev.areas.length > 0
          ? prev.areas
          : [{ label: found.isFullRenovation ? 'Renovation Area 1' : 'Room 1', lengthFt: 12, widthFt: 10 }],
      walls:
        found.id === 'siding'
          ? prev.walls.length > 0
            ? prev.walls
            : [{ label: 'Front Elevation', lengthFt: 30, heightFt: 10 }]
          : prev.walls.length > 0
            ? prev.walls
            : [
                { label: 'Back Wall', lengthFt: 5, heightFt: 8 },
                { label: 'Left Wall', lengthFt: 3, heightFt: 8 },
                { label: 'Right Wall', lengthFt: 3, heightFt: 8 },
              ],
    }));
    setStep(3);
  };

  // --- 4 FINAL CUSTOMER ACTIONS ---

  const handleRefreshEstimate = () => {
    setRefreshTick((t) => t + 1);
    setLastRefreshedLabel(
      new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', second: '2-digit' })
    );
  };

  const handleEditMeasurements = () => {
    setStep(3);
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
    { num: 1 as const, label: 'Area' },
    { num: 2 as const, label: 'Category' },
    { num: 3 as const, label: 'Measurements' },
    { num: 4 as const, label: 'Review' },
  ];

  const renderMeasurementInputs = () => {
    // DEDICATED FULL RENOVATION / REMODEL WORKFLOW (NO TRADITIONAL SUBCATEGORIES)
    if (activeCategory.isFullRenovation) {
      return (
        <div className="space-y-5">
          <div className="rounded-2xl border border-[#244675] bg-[#0B1F45]/90 p-4">
            <div className="text-xs font-extrabold uppercase tracking-wider text-[#16A8FF]">
              Full Renovation / Remodel Planner
            </div>
            <p className="text-xs text-[#EAF2FF]/80 mt-1 leading-relaxed">
              Tell us about your renovation and enter the approximate dimensions of the space(s).
              Your preliminary high-to-low range updates live as you type.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-[#EAF2FF] mb-1.5">
                Project Type *
              </label>
              <select
                value={input.renovationProjectType}
                onChange={(e) => setInput((p) => ({ ...p, renovationProjectType: e.target.value }))}
                className="w-full rounded-xl border border-[#244675] bg-[#071329] px-3.5 py-2.5 text-sm font-semibold text-white focus:outline-none focus:border-[#16A8FF]"
              >
                {RENOVATION_PROJECT_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-[#EAF2FF] mb-1.5">
                General Project Conditions
              </label>
              <select
                value={input.projectCondition}
                onChange={(e) => setInput((p) => ({ ...p, projectCondition: e.target.value }))}
                className="w-full rounded-xl border border-[#244675] bg-[#071329] px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#16A8FF]"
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
            <label className="block text-xs font-bold text-[#EAF2FF] mb-1.5">
              Brief Project Description
            </label>
            <textarea
              rows={2}
              value={input.projectDescription}
              onChange={(e) => setInput((p) => ({ ...p, projectDescription: e.target.value }))}
              placeholder="Example: Full kitchen remodel opening wall to dining area, new layout, updated lighting and finishes..."
              className="w-full rounded-xl border border-[#244675] bg-[#071329] px-3.5 py-2.5 text-sm text-white placeholder-[#64748B] focus:outline-none focus:border-[#16A8FF]"
            />
          </div>

          {/* Multi-Area Renovation Measurements */}
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="text-xs font-extrabold uppercase tracking-wider text-white">
                  Relevant Measurements (Feet)
                </div>
                <div className="text-[11px] text-[#8CCBFF]">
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
                      { label: `Area ${p.areas.length + 1}`, lengthFt: 10, widthFt: 10 },
                    ],
                  }))
                }
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#075BFF] hover:bg-[#16A8FF] text-white text-xs font-bold transition-colors cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Area
              </button>
            </div>

            <div className="space-y-2.5">
              {input.areas.map((area, idx) => (
                <div
                  key={idx}
                  className="grid grid-cols-12 gap-2 items-end bg-[#142746] border border-[#244675] rounded-xl p-3"
                >
                  <div className="col-span-12 sm:col-span-5">
                    <label className="block text-[11px] font-bold text-[#EAF2FF] mb-1">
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
                      className="w-full rounded-lg border border-[#244675] bg-[#071329] px-2.5 py-2 text-xs text-white placeholder-[#64748B] focus:outline-none focus:border-[#16A8FF]"
                    />
                  </div>
                  <div className="col-span-5 sm:col-span-3">
                    <label className="block text-[11px] font-bold text-[#EAF2FF] mb-1">
                      Length (FT)
                    </label>
                    <input
                      type="number"
                      min={0}
                      step="0.5"
                      value={area.lengthFt || ''}
                      onChange={(e) =>
                        setInput((p) => ({
                          ...p,
                          areas: p.areas.map((a, i) =>
                            i === idx ? { ...a, lengthFt: parseNonNegative(e.target.value) } : a
                          ),
                        }))
                      }
                      className="w-full rounded-lg border border-[#244675] bg-[#071329] px-2.5 py-2 font-mono text-xs text-white focus:outline-none focus:border-[#16A8FF]"
                    />
                  </div>
                  <div className="col-span-5 sm:col-span-3">
                    <label className="block text-[11px] font-bold text-[#EAF2FF] mb-1">
                      Width (FT)
                    </label>
                    <input
                      type="number"
                      min={0}
                      step="0.5"
                      value={area.widthFt || ''}
                      onChange={(e) =>
                        setInput((p) => ({
                          ...p,
                          areas: p.areas.map((a, i) =>
                            i === idx ? { ...a, widthFt: parseNonNegative(e.target.value) } : a
                          ),
                        }))
                      }
                      className="w-full rounded-lg border border-[#244675] bg-[#071329] px-2.5 py-2 font-mono text-xs text-white focus:outline-none focus:border-[#16A8FF]"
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
                        className="p-2 rounded-lg text-[#8CCBFF] hover:text-[#EF4444] hover:bg-[#EF4444]/10 cursor-pointer"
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
            <label className="block text-xs font-bold text-[#EAF2FF] mb-1.5">
              Additional Customer Notes (Optional)
            </label>
            <textarea
              rows={2}
              value={input.additionalNotes}
              onChange={(e) => setInput((p) => ({ ...p, additionalNotes: e.target.value }))}
              placeholder="Timeline goals, access notes, or questions for our contractor walkthrough..."
              className="w-full rounded-xl border border-[#244675] bg-[#071329] px-3.5 py-2.5 text-sm text-white placeholder-[#64748B] focus:outline-none focus:border-[#16A8FF]"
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
          <label className="block text-xs font-extrabold uppercase tracking-wider text-[#8CCBFF] mb-2">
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
                  className={`text-left rounded-xl border p-3.5 transition-all cursor-pointer ${
                    selected
                      ? 'border-[#16A8FF] bg-[#075BFF]/20 ring-1 ring-[#16A8FF] shadow-[0_0_16px_rgba(7,91,255,0.22)]'
                      : 'border-[#244675] bg-[#142746] hover:border-[#16A8FF]/70'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-extrabold text-white">{sub.label}</span>
                    {selected && <Check className="h-4 w-4 text-[#16A8FF] shrink-0" />}
                  </div>
                  <p className="text-[11px] text-[#EAF2FF]/75 mt-1 leading-snug">{sub.helper}</p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Mode-Specific Measured Dimension Inputs */}
        <div className="rounded-2xl border border-[#244675] bg-[#0B1F45]/85 p-4 space-y-4">
          <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#16A8FF]">
            <Ruler className="h-4 w-4" />
            <span>Enter Actual Measurements (Feet)</span>
          </div>

          {activeSubcategory.measurementMode === 'room_lwh' && (
            <div className="space-y-3">
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#EAF2FF] mb-1">Length (FT)</label>
                  <input
                    type="number"
                    min={0}
                    step="0.5"
                    value={input.lengthFt || ''}
                    onChange={(e) =>
                      setInput((p) => ({ ...p, lengthFt: parseNonNegative(e.target.value) }))
                    }
                    className="w-full rounded-xl border border-[#244675] bg-[#071329] px-3 py-2.5 font-mono text-sm text-white focus:outline-none focus:border-[#16A8FF]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#EAF2FF] mb-1">Width (FT)</label>
                  <input
                    type="number"
                    min={0}
                    step="0.5"
                    value={input.widthFt || ''}
                    onChange={(e) =>
                      setInput((p) => ({ ...p, widthFt: parseNonNegative(e.target.value) }))
                    }
                    className="w-full rounded-xl border border-[#244675] bg-[#071329] px-3 py-2.5 font-mono text-sm text-white focus:outline-none focus:border-[#16A8FF]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#EAF2FF] mb-1">Height (FT)</label>
                  <input
                    type="number"
                    min={0}
                    step="0.5"
                    value={input.heightFt || ''}
                    onChange={(e) =>
                      setInput((p) => ({ ...p, heightFt: parseNonNegative(e.target.value) }))
                    }
                    className="w-full rounded-xl border border-[#244675] bg-[#071329] px-3 py-2.5 font-mono text-sm text-white focus:outline-none focus:border-[#16A8FF]"
                  />
                </div>
              </div>

              {activeSubcategory.supportsCeilingToggle && (
                <label className="flex items-center gap-2.5 text-xs font-bold text-[#EAF2FF] bg-[#142746] border border-[#244675] rounded-xl px-3.5 py-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={input.includeCeiling}
                    onChange={(e) => setInput((p) => ({ ...p, includeCeiling: e.target.checked }))}
                    className="h-4 w-4 accent-[#075BFF]"
                  />
                  <span>Include ceiling area (adds Length × Width to four-wall area)</span>
                </label>
              )}

              {activeSubcategory.supportsTrimLf && (
                <div>
                  <label className="block text-xs font-bold text-[#EAF2FF] mb-1">
                    Trim Linear Footage (LF) — Optional override (defaults to room perimeter)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="1"
                    value={input.trimLinearFt || ''}
                    placeholder={`Auto perimeter: ${EstimatorEngine.formatQty(2 * (input.lengthFt + input.widthFt))} LF`}
                    onChange={(e) =>
                      setInput((p) => ({ ...p, trimLinearFt: parseNonNegative(e.target.value) }))
                    }
                    className="w-full rounded-xl border border-[#244675] bg-[#071329] px-3 py-2 font-mono text-sm text-white placeholder-[#64748B] focus:outline-none focus:border-[#16A8FF]"
                  />
                </div>
              )}
            </div>
          )}

          {(activeSubcategory.measurementMode === 'patch_lw' ||
            activeSubcategory.measurementMode === 'deck_lw') && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-[#EAF2FF] mb-1">Length (FT)</label>
                <input
                  type="number"
                  min={0}
                  step="0.5"
                  value={input.lengthFt || ''}
                  onChange={(e) =>
                    setInput((p) => ({ ...p, lengthFt: parseNonNegative(e.target.value) }))
                  }
                  className="w-full rounded-xl border border-[#244675] bg-[#071329] px-3 py-2.5 font-mono text-sm text-white focus:outline-none focus:border-[#16A8FF]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#EAF2FF] mb-1">Width (FT)</label>
                <input
                  type="number"
                  min={0}
                  step="0.5"
                  value={input.widthFt || ''}
                  onChange={(e) =>
                    setInput((p) => ({ ...p, widthFt: parseNonNegative(e.target.value) }))
                  }
                  className="w-full rounded-xl border border-[#244675] bg-[#071329] px-3 py-2.5 font-mono text-sm text-white focus:outline-none focus:border-[#16A8FF]"
                />
              </div>
            </div>
          )}

          {activeSubcategory.measurementMode === 'backsplash_lh' && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-[#EAF2FF] mb-1">
                  Backsplash Length (FT)
                </label>
                <input
                  type="number"
                  min={0}
                  step="0.5"
                  value={input.lengthFt || ''}
                  onChange={(e) =>
                    setInput((p) => ({ ...p, lengthFt: parseNonNegative(e.target.value) }))
                  }
                  className="w-full rounded-xl border border-[#244675] bg-[#071329] px-3 py-2.5 font-mono text-sm text-white focus:outline-none focus:border-[#16A8FF]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#EAF2FF] mb-1">
                  Backsplash Height (FT)
                </label>
                <input
                  type="number"
                  min={0}
                  step="0.25"
                  value={input.heightFt || ''}
                  onChange={(e) =>
                    setInput((p) => ({ ...p, heightFt: parseNonNegative(e.target.value) }))
                  }
                  className="w-full rounded-xl border border-[#244675] bg-[#071329] px-3 py-2.5 font-mono text-sm text-white focus:outline-none focus:border-[#16A8FF]"
                />
              </div>
            </div>
          )}

          {activeSubcategory.measurementMode === 'multi_room_lw' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#EAF2FF]">
                  Add each room&apos;s Length × Width (SF)
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setInput((p) => ({
                      ...p,
                      areas: [
                        ...p.areas,
                        { label: `Room ${p.areas.length + 1}`, lengthFt: 10, widthFt: 10 },
                      ],
                    }))
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#075BFF] hover:bg-[#16A8FF] text-white text-xs font-bold transition-colors cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Room
                </button>
              </div>
              {input.areas.map((area, idx) => (
                <div
                  key={idx}
                  className="grid grid-cols-12 gap-2 items-end bg-[#142746] border border-[#244675] rounded-xl p-3"
                >
                  <div className="col-span-12 sm:col-span-5">
                    <label className="block text-[11px] font-bold text-[#EAF2FF] mb-1">Room</label>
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
                      className="w-full rounded-lg border border-[#244675] bg-[#071329] px-2.5 py-2 text-xs text-white focus:outline-none focus:border-[#16A8FF]"
                    />
                  </div>
                  <div className="col-span-5 sm:col-span-3">
                    <label className="block text-[11px] font-bold text-[#EAF2FF] mb-1">
                      Length (FT)
                    </label>
                    <input
                      type="number"
                      min={0}
                      step="0.5"
                      value={area.lengthFt || ''}
                      onChange={(e) =>
                        setInput((p) => ({
                          ...p,
                          areas: p.areas.map((a, i) =>
                            i === idx ? { ...a, lengthFt: parseNonNegative(e.target.value) } : a
                          ),
                        }))
                      }
                      className="w-full rounded-lg border border-[#244675] bg-[#071329] px-2.5 py-2 font-mono text-xs text-white focus:outline-none focus:border-[#16A8FF]"
                    />
                  </div>
                  <div className="col-span-5 sm:col-span-3">
                    <label className="block text-[11px] font-bold text-[#EAF2FF] mb-1">
                      Width (FT)
                    </label>
                    <input
                      type="number"
                      min={0}
                      step="0.5"
                      value={area.widthFt || ''}
                      onChange={(e) =>
                        setInput((p) => ({
                          ...p,
                          areas: p.areas.map((a, i) =>
                            i === idx ? { ...a, widthFt: parseNonNegative(e.target.value) } : a
                          ),
                        }))
                      }
                      className="w-full rounded-lg border border-[#244675] bg-[#071329] px-2.5 py-2 font-mono text-xs text-white focus:outline-none focus:border-[#16A8FF]"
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
                        className="p-2 text-[#8CCBFF] hover:text-[#EF4444] cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
              {activeSubcategory.supportsTransitionsLf && (
                <div>
                  <label className="block text-xs font-bold text-[#EAF2FF] mb-1">
                    Flooring Transitions (LF — optional, calculated separately)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="1"
                    value={input.transitionLinearFt || ''}
                    placeholder="0"
                    onChange={(e) =>
                      setInput((p) => ({
                        ...p,
                        transitionLinearFt: parseNonNegative(e.target.value),
                      }))
                    }
                    className="w-full rounded-xl border border-[#244675] bg-[#071329] px-3 py-2 font-mono text-sm text-white placeholder-[#64748B] focus:outline-none focus:border-[#16A8FF]"
                  />
                </div>
              )}
            </div>
          )}

          {activeSubcategory.measurementMode === 'shower_walls' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#EAF2FF]">
                  Measure each wall independently (Length × Height)
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setInput((p) => ({
                      ...p,
                      walls: [
                        ...p.walls,
                        { label: `Wall ${p.walls.length + 1}`, lengthFt: 3, heightFt: 8 },
                      ],
                    }))
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#075BFF] hover:bg-[#16A8FF] text-white text-xs font-bold transition-colors cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Wall
                </button>
              </div>
              {input.walls.map((wall, idx) => (
                <div
                  key={idx}
                  className="grid grid-cols-12 gap-2 items-end bg-[#142746] border border-[#244675] rounded-xl p-3"
                >
                  <div className="col-span-12 sm:col-span-5">
                    <label className="block text-[11px] font-bold text-[#EAF2FF] mb-1">Wall</label>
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
                      className="w-full rounded-lg border border-[#244675] bg-[#071329] px-2.5 py-2 text-xs text-white focus:outline-none focus:border-[#16A8FF]"
                    />
                  </div>
                  <div className="col-span-5 sm:col-span-3">
                    <label className="block text-[11px] font-bold text-[#EAF2FF] mb-1">
                      Length (FT)
                    </label>
                    <input
                      type="number"
                      min={0}
                      step="0.5"
                      value={wall.lengthFt || ''}
                      onChange={(e) =>
                        setInput((p) => ({
                          ...p,
                          walls: p.walls.map((w, i) =>
                            i === idx ? { ...w, lengthFt: parseNonNegative(e.target.value) } : w
                          ),
                        }))
                      }
                      className="w-full rounded-lg border border-[#244675] bg-[#071329] px-2.5 py-2 font-mono text-xs text-white focus:outline-none focus:border-[#16A8FF]"
                    />
                  </div>
                  <div className="col-span-5 sm:col-span-3">
                    <label className="block text-[11px] font-bold text-[#EAF2FF] mb-1">
                      Height (FT)
                    </label>
                    <input
                      type="number"
                      min={0}
                      step="0.5"
                      value={wall.heightFt || ''}
                      onChange={(e) =>
                        setInput((p) => ({
                          ...p,
                          walls: p.walls.map((w, i) =>
                            i === idx ? { ...w, heightFt: parseNonNegative(e.target.value) } : w
                          ),
                        }))
                      }
                      className="w-full rounded-lg border border-[#244675] bg-[#071329] px-2.5 py-2 font-mono text-xs text-white focus:outline-none focus:border-[#16A8FF]"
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
                        className="p-2 text-[#8CCBFF] hover:text-[#EF4444] cursor-pointer"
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
                <span className="text-xs font-bold text-[#EAF2FF]">
                  Enter each opening (Width × Height in FT)
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setInput((p) => ({
                      ...p,
                      openings: [
                        ...p.openings,
                        { label: `Opening ${p.openings.length + 1}`, widthFt: 3, heightFt: 4 },
                      ],
                    }))
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#075BFF] hover:bg-[#16A8FF] text-white text-xs font-bold transition-colors cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Opening
                </button>
              </div>
              {input.openings.map((op, idx) => (
                <div
                  key={idx}
                  className="grid grid-cols-12 gap-2 items-end bg-[#142746] border border-[#244675] rounded-xl p-3"
                >
                  <div className="col-span-12 sm:col-span-5">
                    <label className="block text-[11px] font-bold text-[#EAF2FF] mb-1">Label</label>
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
                      className="w-full rounded-lg border border-[#244675] bg-[#071329] px-2.5 py-2 text-xs text-white focus:outline-none focus:border-[#16A8FF]"
                    />
                  </div>
                  <div className="col-span-5 sm:col-span-3">
                    <label className="block text-[11px] font-bold text-[#EAF2FF] mb-1">
                      Width (FT)
                    </label>
                    <input
                      type="number"
                      min={0}
                      step="0.25"
                      value={op.widthFt || ''}
                      onChange={(e) =>
                        setInput((p) => ({
                          ...p,
                          openings: p.openings.map((o, i) =>
                            i === idx ? { ...o, widthFt: parseNonNegative(e.target.value) } : o
                          ),
                        }))
                      }
                      className="w-full rounded-lg border border-[#244675] bg-[#071329] px-2.5 py-2 font-mono text-xs text-white focus:outline-none focus:border-[#16A8FF]"
                    />
                  </div>
                  <div className="col-span-5 sm:col-span-3">
                    <label className="block text-[11px] font-bold text-[#EAF2FF] mb-1">
                      Height (FT)
                    </label>
                    <input
                      type="number"
                      min={0}
                      step="0.25"
                      value={op.heightFt || ''}
                      onChange={(e) =>
                        setInput((p) => ({
                          ...p,
                          openings: p.openings.map((o, i) =>
                            i === idx ? { ...o, heightFt: parseNonNegative(e.target.value) } : o
                          ),
                        }))
                      }
                      className="w-full rounded-lg border border-[#244675] bg-[#071329] px-2.5 py-2 font-mono text-xs text-white focus:outline-none focus:border-[#16A8FF]"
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
                        className="p-2 text-[#8CCBFF] hover:text-[#EF4444] cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
              {activeSubcategory.supportsTrimLf && (
                <label className="flex items-center gap-2.5 text-xs font-bold text-[#EAF2FF] bg-[#142746] border border-[#244675] rounded-xl px-3.5 py-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={input.includeTrimLf}
                    onChange={(e) => setInput((p) => ({ ...p, includeTrimLf: e.target.checked }))}
                    className="h-4 w-4 accent-[#075BFF]"
                  />
                  <span>Include trim / casing (tracked separately in linear feet)</span>
                </label>
              )}
            </div>
          )}

          {activeSubcategory.measurementMode === 'linear_runs' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#EAF2FF]">
                  Add each run in linear feet (LF)
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setInput((p) => ({ ...p, linearRunsFt: [...p.linearRunsFt, 20] }))
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#075BFF] hover:bg-[#16A8FF] text-white text-xs font-bold transition-colors cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Run
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {input.linearRunsFt.map((run, idx) => (
                  <div
                    key={idx}
                    className="flex items-end gap-2 bg-[#142746] border border-[#244675] rounded-xl p-3"
                  >
                    <div className="flex-1">
                      <label className="block text-[11px] font-bold text-[#EAF2FF] mb-1">
                        Run {idx + 1} (LF)
                      </label>
                      <input
                        type="number"
                        min={0}
                        step="1"
                        value={run || ''}
                        onChange={(e) =>
                          setInput((p) => ({
                            ...p,
                            linearRunsFt: p.linearRunsFt.map((r, i) =>
                              i === idx ? parseNonNegative(e.target.value) : r
                            ),
                          }))
                        }
                        className="w-full rounded-lg border border-[#244675] bg-[#071329] px-2.5 py-2 font-mono text-xs text-white focus:outline-none focus:border-[#16A8FF]"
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
                        className="p-2 text-[#8CCBFF] hover:text-[#EF4444] cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
              {activeSubcategory.supportsDoorCount && (
                <div>
                  <label className="block text-xs font-bold text-[#EAF2FF] mb-1">
                    Number of Doors (EA — optional, tracked separately)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="1"
                    value={input.doorCount || ''}
                    placeholder="0"
                    onChange={(e) =>
                      setInput((p) => ({
                        ...p,
                        doorCount: Math.floor(parseNonNegative(e.target.value)),
                      }))
                    }
                    className="w-full rounded-xl border border-[#244675] bg-[#071329] px-3 py-2 font-mono text-sm text-white placeholder-[#64748B] focus:outline-none focus:border-[#16A8FF]"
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
                  <span className="text-xs font-bold text-[#EAF2FF]">Wall Elevations (L × H)</span>
                  <button
                    type="button"
                    onClick={() =>
                      setInput((p) => ({
                        ...p,
                        walls: [
                          ...p.walls,
                          { label: `Wall ${p.walls.length + 1}`, lengthFt: 25, heightFt: 10 },
                        ],
                      }))
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#075BFF] hover:bg-[#16A8FF] text-white text-xs font-bold transition-colors cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Wall
                  </button>
                </div>
                {input.walls.map((wall, idx) => (
                  <div
                    key={idx}
                    className="grid grid-cols-12 gap-2 items-end bg-[#142746] border border-[#244675] rounded-xl p-3"
                  >
                    <div className="col-span-12 sm:col-span-5">
                      <label className="block text-[11px] font-bold text-[#EAF2FF] mb-1">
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
                        className="w-full rounded-lg border border-[#244675] bg-[#071329] px-2.5 py-2 text-xs text-white focus:outline-none focus:border-[#16A8FF]"
                      />
                    </div>
                    <div className="col-span-5 sm:col-span-3">
                      <label className="block text-[11px] font-bold text-[#EAF2FF] mb-1">
                        Length (FT)
                      </label>
                      <input
                        type="number"
                        min={0}
                        step="1"
                        value={wall.lengthFt || ''}
                        onChange={(e) =>
                          setInput((p) => ({
                            ...p,
                            walls: p.walls.map((w, i) =>
                              i === idx ? { ...w, lengthFt: parseNonNegative(e.target.value) } : w
                            ),
                          }))
                        }
                        className="w-full rounded-lg border border-[#244675] bg-[#071329] px-2.5 py-2 font-mono text-xs text-white focus:outline-none focus:border-[#16A8FF]"
                      />
                    </div>
                    <div className="col-span-5 sm:col-span-3">
                      <label className="block text-[11px] font-bold text-[#EAF2FF] mb-1">
                        Height (FT)
                      </label>
                      <input
                        type="number"
                        min={0}
                        step="1"
                        value={wall.heightFt || ''}
                        onChange={(e) =>
                          setInput((p) => ({
                            ...p,
                            walls: p.walls.map((w, i) =>
                              i === idx ? { ...w, heightFt: parseNonNegative(e.target.value) } : w
                            ),
                          }))
                        }
                        className="w-full rounded-lg border border-[#244675] bg-[#071329] px-2.5 py-2 font-mono text-xs text-white focus:outline-none focus:border-[#16A8FF]"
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
                          className="p-2 text-[#8CCBFF] hover:text-[#EF4444] cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {/* Optional Gables ((Base × Height) ÷ 2) */}
              <div className="space-y-2.5 pt-2 border-t border-[#244675]">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#EAF2FF]">
                    Gable Peaks (Optional — Base × Height ÷ 2)
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setInput((p) => ({
                        ...p,
                        gables: [
                          ...p.gables,
                          { label: `Gable ${p.gables.length + 1}`, baseFt: 24, heightFt: 8 },
                        ],
                      }))
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#244675] bg-[#142746] hover:border-[#16A8FF] text-white text-xs font-bold transition-colors cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Gable
                  </button>
                </div>
                {input.gables.map((g, idx) => (
                  <div
                    key={idx}
                    className="grid grid-cols-12 gap-2 items-end bg-[#142746] border border-[#244675] rounded-xl p-3"
                  >
                    <div className="col-span-12 sm:col-span-5">
                      <label className="block text-[11px] font-bold text-[#EAF2FF] mb-1">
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
                        className="w-full rounded-lg border border-[#244675] bg-[#071329] px-2.5 py-2 text-xs text-white focus:outline-none focus:border-[#16A8FF]"
                      />
                    </div>
                    <div className="col-span-5 sm:col-span-3">
                      <label className="block text-[11px] font-bold text-[#EAF2FF] mb-1">
                        Base (FT)
                      </label>
                      <input
                        type="number"
                        min={0}
                        step="1"
                        value={g.baseFt || ''}
                        onChange={(e) =>
                          setInput((p) => ({
                            ...p,
                            gables: p.gables.map((item, i) =>
                              i === idx ? { ...item, baseFt: parseNonNegative(e.target.value) } : item
                            ),
                          }))
                        }
                        className="w-full rounded-lg border border-[#244675] bg-[#071329] px-2.5 py-2 font-mono text-xs text-white focus:outline-none focus:border-[#16A8FF]"
                      />
                    </div>
                    <div className="col-span-5 sm:col-span-3">
                      <label className="block text-[11px] font-bold text-[#EAF2FF] mb-1">
                        Height (FT)
                      </label>
                      <input
                        type="number"
                        min={0}
                        step="1"
                        value={g.heightFt || ''}
                        onChange={(e) =>
                          setInput((p) => ({
                            ...p,
                            gables: p.gables.map((item, i) =>
                              i === idx ? { ...item, heightFt: parseNonNegative(e.target.value) } : item
                            ),
                          }))
                        }
                        className="w-full rounded-lg border border-[#244675] bg-[#071329] px-2.5 py-2 font-mono text-xs text-white focus:outline-none focus:border-[#16A8FF]"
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
                        className="p-2 text-[#8CCBFF] hover:text-[#EF4444] cursor-pointer"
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
                <span className="text-xs font-bold text-[#EAF2FF]">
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
                          lengthFt: 20,
                          widthFt: 15,
                          rise: 6,
                          run: 12,
                        },
                      ],
                    }))
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#075BFF] hover:bg-[#16A8FF] text-white text-xs font-bold transition-colors cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Section
                </button>
              </div>
              {input.roofSections.map((sec, idx) => (
                <div
                  key={idx}
                  className="grid grid-cols-12 gap-2 items-end bg-[#142746] border border-[#244675] rounded-xl p-3"
                >
                  <div className="col-span-12 sm:col-span-3">
                    <label className="block text-[11px] font-bold text-[#EAF2FF] mb-1">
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
                      className="w-full rounded-lg border border-[#244675] bg-[#071329] px-2.5 py-2 text-xs text-white focus:outline-none focus:border-[#16A8FF]"
                    />
                  </div>
                  <div className="col-span-4 sm:col-span-2">
                    <label className="block text-[11px] font-bold text-[#EAF2FF] mb-1">
                      Length (FT)
                    </label>
                    <input
                      type="number"
                      min={0}
                      step="1"
                      value={sec.lengthFt || ''}
                      onChange={(e) =>
                        setInput((p) => ({
                          ...p,
                          roofSections: p.roofSections.map((s, i) =>
                            i === idx ? { ...s, lengthFt: parseNonNegative(e.target.value) } : s
                          ),
                        }))
                      }
                      className="w-full rounded-lg border border-[#244675] bg-[#071329] px-2.5 py-2 font-mono text-xs text-white focus:outline-none focus:border-[#16A8FF]"
                    />
                  </div>
                  <div className="col-span-4 sm:col-span-2">
                    <label className="block text-[11px] font-bold text-[#EAF2FF] mb-1">
                      Width (FT)
                    </label>
                    <input
                      type="number"
                      min={0}
                      step="1"
                      value={sec.widthFt || ''}
                      onChange={(e) =>
                        setInput((p) => ({
                          ...p,
                          roofSections: p.roofSections.map((s, i) =>
                            i === idx ? { ...s, widthFt: parseNonNegative(e.target.value) } : s
                          ),
                        }))
                      }
                      className="w-full rounded-lg border border-[#244675] bg-[#071329] px-2.5 py-2 font-mono text-xs text-white focus:outline-none focus:border-[#16A8FF]"
                    />
                  </div>
                  <div className="col-span-4 sm:col-span-4">
                    <label className="block text-[11px] font-bold text-[#EAF2FF] mb-1">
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
                      className="w-full rounded-lg border border-[#244675] bg-[#071329] px-2 py-2 text-xs text-white focus:outline-none focus:border-[#16A8FF]"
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
                        className="p-2 text-[#8CCBFF] hover:text-[#EF4444] cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Optional Description & Notes */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-[#EAF2FF] mb-1">
              Brief Project Description (Optional)
            </label>
            <input
              type="text"
              value={input.projectDescription}
              onChange={(e) => setInput((p) => ({ ...p, projectDescription: e.target.value }))}
              placeholder="e.g., Main bedroom and hallway refresh"
              className="w-full rounded-xl border border-[#244675] bg-[#071329] px-3 py-2 text-xs text-white placeholder-[#64748B] focus:outline-none focus:border-[#16A8FF]"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-[#EAF2FF] mb-1">
              Additional Notes (Optional)
            </label>
            <input
              type="text"
              value={input.additionalNotes}
              onChange={(e) => setInput((p) => ({ ...p, additionalNotes: e.target.value }))}
              placeholder="e.g., Prefer weekday walkthrough"
              className="w-full rounded-xl border border-[#244675] bg-[#071329] px-3 py-2 text-xs text-white placeholder-[#64748B] focus:outline-none focus:border-[#16A8FF]"
            />
          </div>
        </div>
      </div>
    );
  };

  return (
    <div
      ref={cardTopRef}
      className="blueprint-glass-canvas border border-[#244675] rounded-3xl shadow-2xl overflow-hidden"
    >
      {/* Top Progress Header */}
      <div className="bg-[#0B1F45] border-b border-[#244675] text-white px-5 sm:px-7 py-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <div className="h-9 w-9 rounded-xl bg-[#075BFF]/20 border border-[#16A8FF]/50 flex items-center justify-center">
            <Layers className="h-4 w-4 text-[#16A8FF]" />
          </div>
          <div>
            <div className="text-xs font-extrabold uppercase tracking-[0.14em] text-[#8CCBFF]">
              Guided Project Estimator
            </div>
            <div className="text-xs text-[#EAF2FF]/80">
              Measured dimensions · Zero material guesswork · Instant preliminary range
            </div>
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
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-bold transition-all cursor-pointer border ${
                  active
                    ? 'bg-[#075BFF] border-[#16A8FF] text-white shadow-[0_0_12px_rgba(22,168,255,0.35)]'
                    : done
                      ? 'bg-[#142746] border-[#244675] text-[#8CCBFF] hover:border-[#16A8FF]'
                      : 'border-transparent text-[#64748B] hover:text-[#EAF2FF]'
                }`}
              >
                <span className="font-mono">{s.num}</span>
                <span className="hidden sm:inline">{s.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Two-Column Responsive Body: Guided Workflow + Continuous Live Estimate Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-[#244675]">
        {/* LEFT COLUMN: Active Step Workflow */}
        <div className="lg:col-span-7 p-5 sm:p-7 space-y-6">
          {/* STEP 1: INTERIOR OR EXTERIOR */}
          {step === 1 && (
            <div className="space-y-5">
              <div>
                <h3 className="font-display-thdr text-xl sm:text-2xl font-extrabold text-white">
                  1. Where is your project located?
                </h3>
                <p className="text-xs sm:text-sm text-[#EAF2FF]/80 mt-1">
                  Start by selecting Interior or Exterior, or jump directly into a Full Renovation.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <button
                  type="button"
                  onClick={() => selectSide('interior')}
                  className={`text-left rounded-2xl border-2 p-5 transition-all cursor-pointer ${
                    input.side === 'interior'
                      ? 'border-[#16A8FF] bg-[#075BFF]/20 shadow-[0_0_18px_rgba(22,168,255,0.22)]'
                      : 'border-[#244675] bg-[#142746]/85 hover:border-[#16A8FF]'
                  }`}
                >
                  <Home className="h-7 w-7 text-[#16A8FF] mb-3" />
                  <div className="text-lg font-extrabold text-white">Interior Project</div>
                  <p className="text-xs text-[#EAF2FF]/80 mt-1 leading-relaxed">
                    Drywall, Painting, Flooring, Tile, Windows &amp; Doors, or Full Renovation /
                    Remodel.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => selectSide('exterior')}
                  className={`text-left rounded-2xl border-2 p-5 transition-all cursor-pointer ${
                    input.side === 'exterior'
                      ? 'border-[#16A8FF] bg-[#075BFF]/20 shadow-[0_0_18px_rgba(22,168,255,0.22)]'
                      : 'border-[#244675] bg-[#142746]/85 hover:border-[#16A8FF]'
                  }`}
                >
                  <Trees className="h-7 w-7 text-[#FF8A24] mb-3" />
                  <div className="text-lg font-extrabold text-white">Exterior Project</div>
                  <p className="text-xs text-[#EAF2FF]/80 mt-1 leading-relaxed">
                    Decks &amp; Porches, Fencing, Siding, and Roofing.
                  </p>
                </button>
              </div>

              {/* Dedicated Full Renovation / Remodel Direct Card */}
              <button
                type="button"
                onClick={() => selectCategory('full_renovation')}
                className="w-full text-left rounded-2xl border-2 border-[#244675] bg-gradient-to-r from-[#0B1F45] to-[#142746] text-white p-5 hover:border-[#16A8FF] transition-all cursor-pointer"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="space-y-1">
                    <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#FF8A24]">
                      <Sparkles className="h-3.5 w-3.5" />
                      <span>Dedicated Remodel Planner</span>
                    </div>
                    <div className="text-lg font-extrabold">Full Renovation / Remodel</div>
                    <p className="text-xs text-[#EAF2FF]/80 leading-relaxed">
                      Planning a kitchen, bathroom, basement, or whole-home remodel? Enter your
                      project type, rough measurements, and notes for an instant renovation range.
                    </p>
                  </div>
                  <ArrowRight className="h-5 w-5 text-[#16A8FF] shrink-0 mt-1" />
                </div>
              </button>
            </div>
          )}

          {/* STEP 2: CATEGORY SELECTION */}
          {step === 2 && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="font-display-thdr text-xl sm:text-2xl font-extrabold text-[#0F172A]">
                    2. Choose your {input.side === 'exterior' ? 'Exterior' : 'Interior'} category
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-600 mt-1">
                    Select the primary project category below.
                  </p>
                </div>
                <div className="inline-flex rounded-xl border border-[#244675] bg-[#071329]/85 p-0.5 text-xs font-bold">
                  <button
                    type="button"
                    onClick={() => selectSide('interior')}
                    className={`px-3 py-1.5 rounded-lg cursor-pointer transition-colors ${
                      input.side === 'interior'
                        ? 'bg-[#075BFF] text-white shadow-xs'
                        : 'text-[#EAF2FF]/80 hover:text-white'
                    }`}
                  >
                    Interior
                  </button>
                  <button
                    type="button"
                    onClick={() => selectSide('exterior')}
                    className={`px-3 py-1.5 rounded-lg cursor-pointer transition-colors ${
                      input.side === 'exterior'
                        ? 'bg-[#075BFF] text-white shadow-xs'
                        : 'text-[#EAF2FF]/80 hover:text-white'
                    }`}
                  >
                    Exterior
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {visibleCategories.map((cat) => {
                  const selected = cat.id === input.categoryId;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => selectCategory(cat.id)}
                      className={`text-left rounded-2xl border p-4 transition-all cursor-pointer ${
                        cat.isFullRenovation
                          ? selected
                            ? 'sm:col-span-2 border-2 border-[#16A8FF] bg-[#075BFF]/25 text-white'
                            : 'sm:col-span-2 border border-[#244675] bg-[#0B1F45] text-white hover:border-[#16A8FF]'
                          : selected
                            ? 'border-2 border-[#16A8FF] bg-[#075BFF]/22 text-white shadow-[0_0_16px_rgba(22,168,255,0.22)]'
                            : 'border-[#244675] bg-[#142746]/85 text-white hover:border-[#16A8FF]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-extrabold">{cat.label}</span>
                        <ArrowRight
                          className={`h-4 w-4 shrink-0 ${
                            selected ? 'text-[#FF8A24]' : 'text-[#8CCBFF]'
                          }`}
                        />
                      </div>
                      <p className="text-xs mt-1 leading-snug text-[#EAF2FF]/80">
                        {cat.shortDesc}
                      </p>
                    </button>
                  );
                })}
              </div>

              <div className="flex justify-between pt-2">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-[#8CCBFF] hover:text-white cursor-pointer"
                >
                  <ArrowLeft className="h-4 w-4" />
                  Back to Area
                </button>
              </div>
            </div>
          )}

          {/* STEP 3: PROJECT INFO & MEASUREMENTS */}
          {step === 3 && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-display-thdr text-xl sm:text-2xl font-extrabold text-white">
                    3. {activeCategory.label} — Details &amp; Measurements
                  </h3>
                  <p className="text-xs text-[#EAF2FF]/80 mt-0.5">
                    Enter your measurements in feet. Your Live Estimate Preview updates immediately.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="text-xs font-bold text-[#8CCBFF] hover:text-white underline cursor-pointer"
                >
                  Change Category
                </button>
              </div>

              {renderMeasurementInputs()}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#244675]">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-[#244675] bg-[#0B1F45] text-xs font-bold text-[#EAF2FF] hover:border-[#16A8FF] cursor-pointer"
                >
                  <ArrowLeft className="h-4 w-4" />
                  Back
                </button>
                <button
                  type="button"
                  disabled={!estimate.hasValidMeasurements}
                  onClick={() => setStep(4)}
                  className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl thdr-btn-orange disabled:opacity-50 text-xs font-extrabold uppercase tracking-wider cursor-pointer"
                >
                  Calculate &amp; Review Estimate
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}

          {/* STEP 4: REVIEW & ALL 4 FINAL CUSTOMER ACTIONS */}
          {step === 4 && (
            <div className="space-y-5">
              <div>
                <div className="text-xs font-extrabold uppercase tracking-wider text-[#16A8FF]">
                  Preliminary Estimate Summary
                </div>
                <h3 className="font-display-thdr text-xl sm:text-2xl font-extrabold text-white mt-0.5">
                  4. Review Your Estimated Range
                </h3>
                <p className="text-xs text-[#EAF2FF]/80 mt-1">
                  This is a preliminary high-to-low estimate based on your entered measurements.
                  Request a formal quote to schedule an on-site contractor review.
                </p>
              </div>

              {/* Prominent High-to-Low Range Box */}
              <div className="rounded-2xl bg-[#071329] border border-[#244675] text-white p-5 sm:p-6 space-y-2">
                <div className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#8CCBFF]">
                  Estimated Price Range ({estimate.categoryLabel} · {estimate.subcategoryLabel})
                </div>
                <div className="font-mono text-2xl sm:text-3xl font-black tracking-tight tabular-nums text-[#FF8A24]">
                  {estimate.hasValidMeasurements
                    ? `${EstimatorEngine.formatMoney(estimate.lowEstimate, currencySymbol)} – ${EstimatorEngine.formatMoney(estimate.highEstimate, currencySymbol)}`
                    : 'Enter measurements to calculate'}
                </div>
                <p className="text-[11px] text-[#EAF2FF]/75 leading-relaxed">
                  Preliminary planning range only — not a formal binding quote. Material choices and
                  final site conditions are confirmed with your contractor.
                </p>
              </div>

              {/* Summary Table */}
              <div className="rounded-2xl border border-[#244675] bg-[#142746] p-4 space-y-2.5 text-xs">
                <div className="flex justify-between gap-2">
                  <span className="font-bold text-[#8CCBFF]">Measurements</span>
                  <span className="text-right font-semibold text-white">
                    {estimate.measurementsSummary}
                  </span>
                </div>
                {estimate.unitLines.map((u) => (
                  <div
                    key={u.label}
                    className="flex justify-between gap-2 pt-2 border-t border-[#244675]"
                  >
                    <span className="text-[#EAF2FF]/80">{u.label}</span>
                    <span className="font-mono font-extrabold text-[#16A8FF] tabular-nums">
                      {u.formatted}
                    </span>
                  </div>
                ))}
                {estimate.isFullRenovation && input.projectCondition && (
                  <div className="flex justify-between gap-2 pt-2 border-t border-[#244675]">
                    <span className="text-[#EAF2FF]/80">Reported Conditions</span>
                    <span className="text-right text-white">{input.projectCondition}</span>
                  </div>
                )}
                {input.projectDescription.trim() && (
                  <div className="pt-2 border-t border-[#244675]">
                    <span className="font-bold text-[#8CCBFF]">Description: </span>
                    <span className="text-[#EAF2FF]">{input.projectDescription.trim()}</span>
                  </div>
                )}
                {input.additionalNotes.trim() && (
                  <div className="pt-2 border-t border-[#244675]">
                    <span className="font-bold text-[#8CCBFF]">Notes: </span>
                    <span className="text-[#EAF2FF]">{input.additionalNotes.trim()}</span>
                  </div>
                )}
              </div>

              {/* Registered Email Confirmation Strip or Forwarded Confirmation */}
              {registeredCustomer && (
                <div className="rounded-xl border border-emerald-400/35 bg-emerald-950/35 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-emerald-100">
                  <span className="inline-flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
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
                <div className="rounded-2xl border border-emerald-400/45 bg-emerald-950/55 p-4 space-y-2 text-xs text-emerald-100">
                  <div className="flex items-center gap-2 font-extrabold text-sm text-white">
                    <CheckCircle2 className="h-5 w-5 text-emerald-400 shrink-0" />
                    <span>Estimate forwarded to {publicProfile.companyName}</span>
                  </div>
                  <p className="leading-relaxed">
                    Your preliminary estimate and contact details have been sent under reference{' '}
                    <span className="font-mono font-bold text-emerald-300">{forwardedRefId}</span>.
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
                  className="sm:col-span-2 inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl thdr-btn-orange disabled:opacity-50 text-xs sm:text-sm font-extrabold uppercase tracking-wider cursor-pointer"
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
                  className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl thdr-btn-electric disabled:opacity-50 text-xs font-extrabold uppercase tracking-wider cursor-pointer"
                >
                  <FileText className="h-4 w-4" />
                  Save / Print PDF
                </button>

                <button
                  type="button"
                  onClick={handleEditMeasurements}
                  className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl border border-[#244675] bg-[#0B1F45] hover:border-[#16A8FF] text-white text-xs font-extrabold uppercase tracking-wider transition-colors cursor-pointer"
                >
                  <Edit3 className="h-4 w-4" />
                  Edit Measurements
                </button>

                <button
                  type="button"
                  onClick={handleRefreshEstimate}
                  className="sm:col-span-2 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-[#244675] bg-[#071329]/75 hover:border-[#16A8FF] text-[#EAF2FF] text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Refresh Estimate
                  {lastRefreshedLabel && (
                    <span className="font-normal normal-case text-[#8CCBFF]">
                      (Updated {lastRefreshedLabel})
                    </span>
                  )}
                </button>
              </div>
              {!registeredCustomer && (
                <p className="text-[11px] text-[#8CCBFF] flex items-center gap-1.5">
                  <Mail className="h-3.5 w-3.5 text-[#16A8FF] shrink-0" />
                  <span>
                    Quick email registration is required to save, print, or forward your estimate
                    for website communications.
                  </span>
                </p>
              )}
            </div>
          )}
        </div>

        {/* RIGHT COLUMN: CONTINUOUS LIVE ESTIMATE PREVIEW */}
        <aside className="lg:col-span-5 bg-[#0B1F45]/82 p-5 sm:p-6 flex flex-col justify-between gap-5">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#244675]">
              <div>
                <div className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#16A8FF]">
                  Live Estimate Preview
                </div>
                <div className="text-xs text-[#EAF2FF]/75">Updates in real time as you enter details</div>
              </div>
              <button
                type="button"
                onClick={handleRefreshEstimate}
                title="Refresh Estimate"
                className="p-2 rounded-lg border border-[#244675] bg-[#142746] text-[#8CCBFF] hover:text-white hover:border-[#16A8FF] cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" />
              </button>
            </div>

            {/* Live High-to-Low Range */}
            <div className="rounded-2xl border border-[#16A8FF]/70 bg-[#071329]/90 p-4 space-y-1 shadow-[0_0_20px_rgba(7,91,255,0.2)]">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#8CCBFF]">
                Estimated Price Range
              </div>
              <div className="font-mono text-2xl font-black text-[#FF8A24] tabular-nums">
                {estimate.hasValidMeasurements
                  ? `${EstimatorEngine.formatMoney(estimate.lowEstimate, currencySymbol)} – ${EstimatorEngine.formatMoney(estimate.highEstimate, currencySymbol)}`
                  : '—'}
              </div>
              <div className="text-[11px] text-[#EAF2FF]/70">
                Preliminary range · No automatic waste or hidden add-ons
              </div>
            </div>

            {/* Selected Category & Scope */}
            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#8CCBFF] font-semibold">Location</span>
                <span className="font-bold text-white capitalize">{input.side}</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#8CCBFF] font-semibold">Category</span>
                <span className="font-bold text-white">{estimate.categoryLabel}</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#8CCBFF] font-semibold">
                  {estimate.isFullRenovation ? 'Project Type' : 'Scope'}
                </span>
                <span className="font-bold text-[#16A8FF] text-right">
                  {estimate.subcategoryLabel}
                </span>
              </div>
            </div>

            {/* Calculated Areas / Quantities by Distinct Unit */}
            <div className="rounded-xl border border-[#244675] bg-[#142746] p-3.5 space-y-2">
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#8CCBFF]">
                Calculated Areas &amp; Quantities
              </div>
              {estimate.unitLines.length === 0 ? (
                <div className="text-xs text-[#64748B]">
                  Enter dimensions in Step 3 to see exact measured quantities.
                </div>
              ) : (
                <div className="space-y-1.5">
                  {estimate.unitLines.map((u) => (
                    <div
                      key={u.label}
                      className="flex items-center justify-between gap-2 text-xs"
                    >
                      <span className="text-[#EAF2FF]/80">{u.label}</span>
                      <span className="font-mono font-extrabold text-white tabular-nums">
                        {u.formatted}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Entered Measurements & Description */}
            <div className="rounded-xl border border-[#244675] bg-[#142746] p-3.5 space-y-1.5 text-xs">
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#8CCBFF]">
                Entered Measurements
              </div>
              <p className="text-[#EAF2FF] leading-relaxed">{estimate.measurementsSummary}</p>
              {input.projectDescription.trim() && (
                <p className="text-[#EAF2FF]/85 pt-1.5 border-t border-[#244675]">
                  <strong className="text-white">Description:</strong>{' '}
                  {input.projectDescription.trim()}
                </p>
              )}
              {input.additionalNotes.trim() && (
                <p className="text-[#8CCBFF]/85 italic">
                  Notes: {input.additionalNotes.trim()}
                </p>
              )}
            </div>
          </div>

          {/* Quick Preview Actions */}
          <div className="space-y-2 pt-3 border-t border-[#244675]">
            {step !== 4 && (
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleEditMeasurements}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-[#244675] bg-[#142746] hover:border-[#16A8FF] text-xs font-bold text-white cursor-pointer"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                  Edit Sizes
                </button>
                <button
                  type="button"
                  onClick={handleOpenCustomerPdf}
                  disabled={!estimate.hasValidMeasurements}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl thdr-btn-electric disabled:opacity-50 text-xs font-bold cursor-pointer"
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
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl thdr-btn-orange disabled:opacity-50 text-xs font-extrabold uppercase tracking-wider cursor-pointer"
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
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#071329]/80 backdrop-blur-xs p-4"
          onClick={() => !gateSubmitting && setPendingGateAction(null)}
        >
          <div
            className="w-full max-w-md rounded-3xl bg-[#142746]/95 backdrop-blur-md border border-[#244675] p-6 sm:p-7 shadow-2xl text-white space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-xl bg-[#FF8A24]/20 border border-[#FF8A24]/50 flex items-center justify-center text-[#FF8A24] shrink-0">
                  <Lock className="h-5 w-5" />
                </div>
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#FF8A24]">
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
                className="p-1.5 rounded-lg text-[#8CCBFF] hover:text-white cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <p className="text-xs text-[#EAF2FF]/85 leading-relaxed">
              Browsing the estimator is always open. Register your email below to{' '}
              {pendingGateAction === 'forward_estimate'
                ? 'send this preliminary estimate to our contractor queue'
                : 'save, download, or print your preliminary PDF copy'}{' '}
              and enable follow-up communications through {publicProfile.companyName}.
            </p>

            {/* Compact Range Preview */}
            <div className="rounded-xl border border-[#244675] bg-[#071329]/85 px-4 py-3 flex items-center justify-between gap-3 text-xs">
              <span className="text-[#EAF2FF] font-semibold truncate">
                {estimate.categoryLabel} · {estimate.subcategoryLabel}
              </span>
              <span className="font-mono font-extrabold text-[#FF8A24] tabular-nums shrink-0">
                {EstimatorEngine.formatMoney(estimate.lowEstimate, currencySymbol)} –{' '}
                {EstimatorEngine.formatMoney(estimate.highEstimate, currencySymbol)}
              </span>
            </div>

            {gateError && (
              <div className="rounded-xl border border-[#EF4444] bg-[#EF4444]/15 px-3.5 py-2.5 text-xs font-semibold text-red-100">
                {gateError}
              </div>
            )}

            <form onSubmit={(e) => void handleSubmitEmailGate(e)} className="space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-[#EAF2FF] mb-1">Full Name *</label>
                <input
                  type="text"
                  required
                  value={gateName}
                  onChange={(e) => setGateName(e.target.value)}
                  placeholder="Jordan Rivera"
                  className="w-full rounded-xl border border-[#244675] bg-[#071329]/85 px-3.5 py-2.5 text-sm text-white placeholder:text-[#64748B] focus:outline-none focus:border-[#16A8FF]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#EAF2FF] mb-1">
                  Email Address *
                </label>
                <input
                  type="email"
                  required
                  value={gateEmail}
                  onChange={(e) => setGateEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-xl border border-[#244675] bg-[#071329]/85 px-3.5 py-2.5 text-sm text-white placeholder:text-[#64748B] focus:outline-none focus:border-[#16A8FF]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#EAF2FF] mb-1">
                  Phone Number (Optional)
                </label>
                <input
                  type="tel"
                  value={gatePhone}
                  onChange={(e) => setGatePhone(e.target.value)}
                  placeholder="(315) 555-0142"
                  className="w-full rounded-xl border border-[#244675] bg-[#071329]/85 px-3.5 py-2.5 text-sm text-white placeholder:text-[#64748B] focus:outline-none focus:border-[#16A8FF]"
                />
              </div>

              <label className="flex items-start gap-2.5 text-xs text-[#EAF2FF]/85 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={gateOptIn}
                  onChange={(e) => setGateOptIn(e.target.checked)}
                  className="h-4 w-4 mt-0.5 accent-[#FF8A24] shrink-0"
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
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl thdr-btn-orange disabled:opacity-50 text-xs font-extrabold uppercase tracking-wider cursor-pointer"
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
                    className="w-full py-2 text-[11px] font-semibold text-[#8CCBFF] hover:text-white cursor-pointer"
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
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#071329]/80 backdrop-blur-xs p-3 sm:p-6"
          onClick={() => setPdfPreviewHtml(null)}
        >
          <div
            className="blueprint-glass-canvas rounded-2xl border border-[#244675] shadow-2xl w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 bg-[#0B1F45] border-b border-[#244675] text-white">
              <div className="flex items-center gap-2 min-w-0">
                <FileText className="h-4 w-4 text-[#16A8FF] shrink-0" />
                <span className="text-sm font-extrabold truncate">
                  Preliminary Estimate Summary
                  {registeredCustomer ? ` · ${registeredCustomer.email}` : ''}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => printHtmlViaHiddenIframe(pdfPreviewHtml)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl thdr-btn-orange text-xs font-extrabold cursor-pointer"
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
            <div className="flex-1 bg-slate-100 p-3 sm:p-5 overflow-auto">
              <iframe
                title="Customer Preliminary Estimate Preview"
                sandbox="allow-same-origin"
                srcDoc={pdfPreviewHtml}
                className="w-full h-[68vh] bg-white rounded-xl border border-slate-300 shadow-xs"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
