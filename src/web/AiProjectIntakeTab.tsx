import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Check,
  CheckCircle2,
  ClipboardList,
  DollarSign,
  Loader2,
  Plus,
  RotateCcw,
  Ruler,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { EstimateCatalog, PriceBookItem } from '../types/models';
import {
  CustomerCategoryDef,
  CustomerEstimateInput,
  EstimatorEngine,
  RENOVATION_CONDITIONS,
  RENOVATION_PROJECT_TYPES,
  computeCustomerEstimate,
} from '../domain/estimatorEngine';
import {
  AiQuestionAnswer,
  AiScopeEstimatePatch,
  AiScopeEstimatorResponse,
  PriceBookAiSummaryItem,
  ServiceDefinitionAiSummary,
} from '../types/aiScoping';

export interface AiCompletedScopePayload {
  patch: AiScopeEstimatePatch;
  friendlySummary: string;
  detectedTradeLabel: string;
  confidenceNote: string;
  whatIsNeededChecklist: string[];
  originalDescription: string;
}

interface AiProjectIntakeTabProps {
  companyName: string;
  unifiedCategories: CustomerCategoryDef[];
  priceBook: PriceBookItem[];
  renovationLowPsf: number;
  renovationHighPsf: number;
  currencySymbol?: string;
  onApplyScopeToEstimator: (payload: AiCompletedScopePayload) => void;
}

const STARTER_PROMPTS = [
  'My hall bathroom is dated and the tub tile is cracked — want a fresh remodel',
  'Need our living room walls and ceiling painted, roughly 14 by 18 ft',
  'Our backyard wooden deck boards are rotting and need replacement',
  'Want to redo our kitchen with new layout and finishes',
  'Replace 6 old drafty windows and install new interior trim',
  'Patch a water-damaged drywall section in the bedroom ceiling',
];

const GuidedZeroNumberInput: React.FC<{
  value: number;
  onChange: (val: number) => void;
  min?: number;
  step?: string;
  className?: string;
  placeholder?: string;
}> = ({ value, onChange, min = 0, step = '0.5', className = '', placeholder = '0' }) => {
  const safeVal = Number.isFinite(value) && value >= 0 ? value : 0;
  const [text, setText] = useState(String(safeVal));
  const focusedRef = useRef(false);
  const justFocusedRef = useRef(false);

  React.useEffect(() => {
    if (focusedRef.current) return;
    const parsed = parseFloat(text);
    const norm = Number.isFinite(parsed) ? parsed : 0;
    if (text === '' || Math.abs(norm - safeVal) > 1e-6) {
      setText(String(safeVal));
    }
  }, [safeVal, text]);

  return (
    <input
      type="number"
      inputMode="decimal"
      min={min}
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
        const n = parseFloat(text);
        const clean = Number.isFinite(n) ? Math.max(min, n) : min;
        setText(String(clean));
        if (Math.abs(clean - safeVal) > 1e-6) {
          onChange(clean);
        }
      }}
      onChange={(e) => {
        const raw = e.target.value;
        setText(raw);
        const n = parseFloat(raw);
        onChange(Number.isFinite(n) && n >= min ? n : 0);
      }}
      className={className}
    />
  );
};

function createZeroGuidedDraft(
  patch: AiScopeEstimatePatch,
  categories: CustomerCategoryDef[]
): CustomerEstimateInput {
  const matchedCat =
    categories.find((c) => c.id === patch.categoryId) ??
    categories.find((c) => c.side === patch.side) ??
    categories[0];
  const matchedSub =
    matchedCat.subcategories.find((s) => s.id === patch.subcategoryId) ??
    matchedCat.subcategories[0] ??
    null;

  return {
    side: matchedCat.side,
    categoryId: matchedCat.id,
    subcategoryId: matchedCat.isFullRenovation ? '' : (matchedSub?.id ?? ''),
    lengthFt: Number(patch.lengthFt) > 0 ? Number(patch.lengthFt) : 0,
    widthFt: Number(patch.widthFt) > 0 ? Number(patch.widthFt) : 0,
    heightFt: Number(patch.heightFt) > 0 ? Number(patch.heightFt) : 0,
    includeCeiling: Boolean(patch.includeCeiling ?? matchedSub?.includesCeilingByDefault),
    includeTrimLf: Boolean(patch.includeTrimLf),
    trimLinearFt: Number(patch.trimLinearFt) > 0 ? Number(patch.trimLinearFt) : 0,
    transitionLinearFt:
      Number(patch.transitionLinearFt) > 0 ? Number(patch.transitionLinearFt) : 0,
    doorCount: Number(patch.doorCount) > 0 ? Math.round(Number(patch.doorCount)) : 0,
    areas:
      patch.areas && patch.areas.some((a) => Number(a.lengthFt) > 0 && Number(a.widthFt) > 0)
        ? patch.areas.map((a, idx) => ({
            label: a.label?.trim() || `Area ${idx + 1}`,
            lengthFt: Math.max(0, Number(a.lengthFt) || 0),
            widthFt: Math.max(0, Number(a.widthFt) || 0),
          }))
        : [{ label: matchedCat.isFullRenovation ? 'Area 1' : 'Room 1', lengthFt: 0, widthFt: 0 }],
    walls:
      patch.walls && patch.walls.some((w) => Number(w.lengthFt) > 0 && Number(w.heightFt) > 0)
        ? patch.walls.map((w, idx) => ({
            label: w.label?.trim() || `Wall ${idx + 1}`,
            lengthFt: Math.max(0, Number(w.lengthFt) || 0),
            heightFt: Math.max(0, Number(w.heightFt) || 0),
          }))
        : [{ label: 'Wall 1', lengthFt: 0, heightFt: 0 }],
    gables:
      patch.gables && patch.gables.some((g) => Number(g.baseFt) > 0 && Number(g.heightFt) > 0)
        ? patch.gables.map((g, idx) => ({
            label: g.label?.trim() || `Gable ${idx + 1}`,
            baseFt: Math.max(0, Number(g.baseFt) || 0),
            heightFt: Math.max(0, Number(g.heightFt) || 0),
          }))
        : [],
    openingDeductionSqFt:
      Number(patch.openingDeductionSqFt) > 0 ? Number(patch.openingDeductionSqFt) : 0,
    openings:
      patch.openings && patch.openings.some((o) => Number(o.widthFt) > 0 && Number(o.heightFt) > 0)
        ? patch.openings.map((o, idx) => ({
            label: o.label?.trim() || `Opening ${idx + 1}`,
            widthFt: Math.max(0, Number(o.widthFt) || 0),
            heightFt: Math.max(0, Number(o.heightFt) || 0),
          }))
        : [{ label: 'Opening 1', widthFt: 0, heightFt: 0 }],
    linearRunsFt:
      patch.linearRunsFt && patch.linearRunsFt.some((r) => Number(r) > 0)
        ? patch.linearRunsFt.map((r) => Math.max(0, Number(r) || 0))
        : [0],
    roofSections:
      patch.roofSections &&
      patch.roofSections.some((r) => Number(r.lengthFt) > 0 && Number(r.widthFt) > 0)
        ? patch.roofSections.map((r, idx) => ({
            label: r.label?.trim() || `Section ${idx + 1}`,
            lengthFt: Math.max(0, Number(r.lengthFt) || 0),
            widthFt: Math.max(0, Number(r.widthFt) || 0),
            rise: Number.isFinite(Number(r.rise)) ? Number(r.rise) : 6,
            run: 12,
          }))
        : [{ label: 'Main Roof', lengthFt: 0, widthFt: 0, rise: 6, run: 12 }],
    unitCount: Number(patch.unitCount) > 0 ? Number(patch.unitCount) : 0,
    renovationProjectType: patch.renovationProjectType || RENOVATION_PROJECT_TYPES[0],
    projectCondition: patch.projectCondition || RENOVATION_CONDITIONS[0],
    projectDescription: patch.projectDescription || '',
    additionalNotes: patch.additionalNotes || '',
  };
}

export const AiProjectIntakeTab: React.FC<AiProjectIntakeTabProps> = ({
  companyName,
  unifiedCategories,
  priceBook,
  renovationLowPsf,
  renovationHighPsf,
  currencySymbol = '$',
  onApplyScopeToEstimator,
}) => {
  const [description, setDescription] = useState('');
  const [analyzing, setAnalyzing] = useState(false);
  const [finalizing, setFinalizing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<AiScopeEstimatorResponse | null>(null);
  const [guidedDraft, setGuidedDraft] = useState<CustomerEstimateInput | null>(null);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, string>>({});
  const [customNotes, setCustomNotes] = useState<Record<string, string>>({});

  const catalogSummary = useMemo(
    () =>
      unifiedCategories.map((cat) => ({
        id: cat.id,
        side: cat.side,
        label: cat.label,
        isFullRenovation: Boolean(cat.isFullRenovation),
        subcategories: cat.subcategories.map((s) => ({
          id: s.id,
          label: s.label,
          measurementMode: s.measurementMode,
          primaryUnit: s.primaryUnit,
        })),
      })),
    [unifiedCategories]
  );

  const priceBookSummary: PriceBookAiSummaryItem[] = useMemo(
    () =>
      priceBook
        .filter((item) => item.active !== false)
        .map((item) => ({
          serviceId: item.serviceId ?? '',
          category: item.category,
          item: item.item,
          unit: item.unit,
          lowUnitPrice: item.lowUnitPrice,
          benchmarkUnitPrice: item.benchmarkUnitPrice,
          highUnitPrice: item.highUnitPrice,
          description: item.description ? item.description.slice(0, 140) : undefined,
        })),
    [priceBook]
  );

  const serviceDefinitions: ServiceDefinitionAiSummary[] = useMemo(
    () =>
      Object.entries(EstimateCatalog.SERVICE_DEFINITIONS).map(([category, def]) => ({
        category,
        subcategories: def.subcategories,
        questions: def.questions.map((q) => ({
          label: q.label,
          options: q.options,
        })),
      })),
    []
  );

  const activeCategory = useMemo(() => {
    if (!guidedDraft) return null;
    return (
      unifiedCategories.find((c) => c.id === guidedDraft.categoryId) ?? unifiedCategories[0]
    );
  }, [guidedDraft, unifiedCategories]);

  const activeSubcategory = useMemo(() => {
    if (!activeCategory || !guidedDraft || activeCategory.isFullRenovation) return null;
    return (
      activeCategory.subcategories.find((s) => s.id === guidedDraft.subcategoryId) ??
      activeCategory.subcategories[0] ??
      null
    );
  }, [activeCategory, guidedDraft]);

  const liveGuidedEstimate = useMemo(() => {
    if (!guidedDraft) return null;
    return computeCustomerEstimate(guidedDraft, priceBook, renovationLowPsf, renovationHighPsf);
  }, [guidedDraft, priceBook, renovationLowPsf, renovationHighPsf]);

  const buildMergedPatch = (basePatch: AiScopeEstimatePatch): AiScopeEstimatePatch => {
    if (!guidedDraft) return basePatch;
    return {
      ...basePatch,
      side: guidedDraft.side,
      categoryId: guidedDraft.categoryId,
      subcategoryId: guidedDraft.subcategoryId,
      lengthFt: guidedDraft.lengthFt,
      widthFt: guidedDraft.widthFt,
      heightFt: guidedDraft.heightFt,
      includeCeiling: guidedDraft.includeCeiling,
      includeTrimLf: guidedDraft.includeTrimLf,
      trimLinearFt: guidedDraft.trimLinearFt,
      transitionLinearFt: guidedDraft.transitionLinearFt,
      doorCount: guidedDraft.doorCount,
      areas: guidedDraft.areas.map((a, idx) => ({
        label: a.label ?? `Area ${idx + 1}`,
        lengthFt: a.lengthFt,
        widthFt: a.widthFt,
      })),
      walls: guidedDraft.walls.map((w, idx) => ({
        label: w.label ?? `Wall ${idx + 1}`,
        lengthFt: w.lengthFt,
        heightFt: w.heightFt,
      })),
      gables: guidedDraft.gables.map((g, idx) => ({
        label: g.label ?? `Gable ${idx + 1}`,
        baseFt: g.baseFt,
        heightFt: g.heightFt,
      })),
      openingDeductionSqFt: guidedDraft.openingDeductionSqFt,
      openings: guidedDraft.openings.map((o, idx) => ({
        label: o.label ?? `Opening ${idx + 1}`,
        widthFt: o.widthFt,
        heightFt: o.heightFt,
      })),
      linearRunsFt: guidedDraft.linearRunsFt,
      roofSections: guidedDraft.roofSections.map((r, idx) => ({
        label: r.label ?? `Section ${idx + 1}`,
        lengthFt: r.lengthFt,
        widthFt: r.widthFt,
        rise: r.rise ?? 6,
        run: r.run ?? 12,
      })),
      unitCount: guidedDraft.unitCount,
      renovationProjectType: guidedDraft.renovationProjectType,
      projectCondition: guidedDraft.projectCondition,
      projectDescription: basePatch.projectDescription || guidedDraft.projectDescription,
      additionalNotes: basePatch.additionalNotes || guidedDraft.additionalNotes,
    };
  };

  const emitCompleted = (res: AiScopeEstimatorResponse, rawDesc: string, useGuidedOverrides = true) => {
    onApplyScopeToEstimator({
      patch: useGuidedOverrides ? buildMergedPatch(res.estimatePatch) : res.estimatePatch,
      friendlySummary: res.friendlySummary,
      detectedTradeLabel: res.detectedTradeLabel,
      confidenceNote: res.confidenceNote,
      whatIsNeededChecklist: res.whatIsNeededChecklist ?? [],
      originalDescription: rawDesc,
    });
  };

  const handleAnalyze = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const clean = description.trim();
    if (clean.length < 4) {
      setError('Tell us a little about your project first (e.g., room, issue, or goal).');
      return;
    }

    setError(null);
    setAnalyzing(true);
    try {
      const resp = await fetch('/api/ai/scope-estimator', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'analyze',
          description: clean,
          companyName,
          catalogSummary,
          priceBookSummary,
          renovationRates: {
            lowPerSqFt: renovationLowPsf,
            highPerSqFt: renovationHighPsf,
          },
          serviceDefinitions,
        }),
      });
      const data = (await resp.json()) as AiScopeEstimatorResponse & { error?: string };
      if (!resp.ok || data.error) {
        throw new Error(data.error || 'Could not analyze project right now.');
      }

      if (data.status === 'ready' && (!data.questions || data.questions.length === 0)) {
        emitCompleted(data, clean, false);
        return;
      }

      setAnalysis(data);
      setGuidedDraft(createZeroGuidedDraft(data.estimatePatch, unifiedCategories));
      const defaults: Record<string, string> = {};
      for (const q of data.questions ?? []) {
        if (q.options?.[0]) {
          defaults[q.id] = '';
        }
      }
      setSelectedAnswers(defaults);
      setCustomNotes({});
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to reach the AI Project Guide. Please retry or use the Quick Calculator tab.'
      );
    } finally {
      setAnalyzing(false);
    }
  };

  const handleFinalize = async () => {
    if (!analysis) return;
    const clean = description.trim();
    setError(null);
    setFinalizing(true);

    const answersPayload: AiQuestionAnswer[] = (analysis.questions ?? []).map((q) => {
      const picked = selectedAnswers[q.id]?.trim() || '';
      const extra = customNotes[q.id]?.trim() || '';
      const combined =
        picked && extra
          ? `${picked} (${extra})`
          : extra || picked || 'Not sure — use contractor standard estimate';
      return {
        questionId: q.id,
        question: q.question,
        answer: combined,
      };
    });

    if (activeCategory && activeSubcategory) {
      answersPayload.push({
        questionId: 'selected_subcategory',
        question: 'Selected Trade Subcategory',
        answer: `${activeCategory.label} — ${activeSubcategory.label}`,
      });
    }

    try {
      const resp = await fetch('/api/ai/scope-estimator', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'finalize',
          description: clean,
          answers: answersPayload,
          companyName,
          catalogSummary,
          priceBookSummary,
          renovationRates: {
            lowPerSqFt: renovationLowPsf,
            highPerSqFt: renovationHighPsf,
          },
          serviceDefinitions,
        }),
      });
      const data = (await resp.json()) as AiScopeEstimatorResponse & { error?: string };
      if (!resp.ok || data.error) {
        throw new Error(data.error || 'Could not build estimate right now.');
      }
      emitCompleted(data, clean, true);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to finalize your AI estimate right now. You can apply the current draft directly.'
      );
    } finally {
      setFinalizing(false);
    }
  };

  const answeredCount = useMemo(() => {
    if (!analysis?.questions?.length) return 0;
    return analysis.questions.filter(
      (q) => Boolean(selectedAnswers[q.id]?.trim() || customNotes[q.id]?.trim())
    ).length;
  }, [analysis, selectedAnswers, customNotes]);

  const handleReset = () => {
    setAnalysis(null);
    setGuidedDraft(null);
    setSelectedAnswers({});
    setCustomNotes({});
    setError(null);
  };

  const renderGuidedMeasurementControls = () => {
    if (!guidedDraft || !activeCategory) return null;

    if (activeCategory.isFullRenovation) {
      return (
        <div className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[11px] font-bold text-[#E6E6E6] mb-1">
                Project Type
              </label>
              <select
                value={guidedDraft.renovationProjectType}
                onChange={(e) =>
                  setGuidedDraft((p) =>
                    p ? { ...p, renovationProjectType: e.target.value } : p
                  )
                }
                className="w-full rounded-[8px] border border-[#2A4E7D] bg-[#08172E] px-3 py-2 text-xs text-white focus:outline-none focus:border-[#0078FF]"
              >
                {RENOVATION_PROJECT_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold text-[#E6E6E6] mb-1">
                Space Condition
              </label>
              <select
                value={guidedDraft.projectCondition}
                onChange={(e) =>
                  setGuidedDraft((p) => (p ? { ...p, projectCondition: e.target.value } : p))
                }
                className="w-full rounded-[8px] border border-[#2A4E7D] bg-[#08172E] px-3 py-2 text-xs text-white focus:outline-none focus:border-[#0078FF]"
              >
                {RENOVATION_CONDITIONS.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-[#E6E6E6]">
              Room Dimensions (Feet — starts at 0)
            </span>
            <button
              type="button"
              onClick={() =>
                setGuidedDraft((p) =>
                  p
                    ? {
                        ...p,
                        areas: [
                          ...p.areas,
                          { label: `Area ${p.areas.length + 1}`, lengthFt: 0, widthFt: 0 },
                        ],
                      }
                    : p
                )
              }
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#0078FF] text-white text-[11px] font-bold cursor-pointer"
            >
              <Plus className="h-3 w-3" />
              Add Area
            </button>
          </div>
          {guidedDraft.areas.map((area, idx) => (
            <div key={idx} className="grid grid-cols-12 gap-2 items-end">
              <div className="col-span-4">
                <label className="block text-[10px] text-[#E6E6E6] mb-1">Area</label>
                <input
                  type="text"
                  value={area.label ?? ''}
                  onChange={(e) =>
                    setGuidedDraft((p) =>
                      p
                        ? {
                            ...p,
                            areas: p.areas.map((a, i) =>
                              i === idx ? { ...a, label: e.target.value } : a
                            ),
                          }
                        : p
                    )
                  }
                  className="w-full rounded-lg border border-[#2A4E7D] bg-[#08172E] px-2.5 py-2 text-xs text-white focus:outline-none focus:border-[#0078FF]"
                />
              </div>
              <div className="col-span-3">
                <label className="block text-[10px] text-[#E6E6E6] mb-1">Length (FT)</label>
                <GuidedZeroNumberInput
                  value={area.lengthFt}
                  onChange={(v) =>
                    setGuidedDraft((p) =>
                      p
                        ? {
                            ...p,
                            areas: p.areas.map((a, i) =>
                              i === idx ? { ...a, lengthFt: v } : a
                            ),
                          }
                        : p
                    )
                  }
                  className="w-full rounded-lg border border-[#2A4E7D] bg-[#08172E] px-2.5 py-2 font-mono text-xs text-white focus:outline-none focus:border-[#0078FF]"
                />
              </div>
              <div className="col-span-3">
                <label className="block text-[10px] text-[#E6E6E6] mb-1">Width (FT)</label>
                <GuidedZeroNumberInput
                  value={area.widthFt}
                  onChange={(v) =>
                    setGuidedDraft((p) =>
                      p
                        ? {
                            ...p,
                            areas: p.areas.map((a, i) =>
                              i === idx ? { ...a, widthFt: v } : a
                            ),
                          }
                        : p
                    )
                  }
                  className="w-full rounded-lg border border-[#2A4E7D] bg-[#08172E] px-2.5 py-2 font-mono text-xs text-white focus:outline-none focus:border-[#0078FF]"
                />
              </div>
              <div className="col-span-2 flex justify-end">
                {guidedDraft.areas.length > 1 && (
                  <button
                    type="button"
                    onClick={() =>
                      setGuidedDraft((p) =>
                        p ? { ...p, areas: p.areas.filter((_, i) => i !== idx) } : p
                      )
                    }
                    className="p-2 text-[#E6E6E6] hover:text-[#4DA3FF] cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      );
    }

    if (!activeSubcategory) return null;

    switch (activeSubcategory.measurementMode) {
      case 'room_lwh':
        return (
          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label className="block text-[10px] text-[#E6E6E6] mb-1">Length (FT)</label>
              <GuidedZeroNumberInput
                value={guidedDraft.lengthFt}
                onChange={(v) => setGuidedDraft((p) => (p ? { ...p, lengthFt: v } : p))}
                className="w-full rounded-lg border border-[#2A4E7D] bg-[#08172E] px-2.5 py-2 font-mono text-xs text-white focus:outline-none focus:border-[#0078FF]"
              />
            </div>
            <div>
              <label className="block text-[10px] text-[#E6E6E6] mb-1">Width (FT)</label>
              <GuidedZeroNumberInput
                value={guidedDraft.widthFt}
                onChange={(v) => setGuidedDraft((p) => (p ? { ...p, widthFt: v } : p))}
                className="w-full rounded-lg border border-[#2A4E7D] bg-[#08172E] px-2.5 py-2 font-mono text-xs text-white focus:outline-none focus:border-[#0078FF]"
              />
            </div>
            <div>
              <label className="block text-[10px] text-[#E6E6E6] mb-1">Height (FT)</label>
              <GuidedZeroNumberInput
                value={guidedDraft.heightFt}
                onChange={(v) => setGuidedDraft((p) => (p ? { ...p, heightFt: v } : p))}
                className="w-full rounded-lg border border-[#2A4E7D] bg-[#08172E] px-2.5 py-2 font-mono text-xs text-white focus:outline-none focus:border-[#0078FF]"
              />
            </div>
          </div>
        );

      case 'patch_lw':
      case 'deck_lw':
        return (
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[10px] text-[#E6E6E6] mb-1">Length (FT)</label>
              <GuidedZeroNumberInput
                value={guidedDraft.lengthFt}
                onChange={(v) => setGuidedDraft((p) => (p ? { ...p, lengthFt: v } : p))}
                className="w-full rounded-lg border border-[#2A4E7D] bg-[#08172E] px-2.5 py-2 font-mono text-xs text-white focus:outline-none focus:border-[#0078FF]"
              />
            </div>
            <div>
              <label className="block text-[10px] text-[#E6E6E6] mb-1">Width (FT)</label>
              <GuidedZeroNumberInput
                value={guidedDraft.widthFt}
                onChange={(v) => setGuidedDraft((p) => (p ? { ...p, widthFt: v } : p))}
                className="w-full rounded-lg border border-[#2A4E7D] bg-[#08172E] px-2.5 py-2 font-mono text-xs text-white focus:outline-none focus:border-[#0078FF]"
              />
            </div>
          </div>
        );

      case 'backsplash_lh':
        return (
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[10px] text-[#E6E6E6] mb-1">Length (FT)</label>
              <GuidedZeroNumberInput
                value={guidedDraft.lengthFt}
                onChange={(v) => setGuidedDraft((p) => (p ? { ...p, lengthFt: v } : p))}
                className="w-full rounded-lg border border-[#2A4E7D] bg-[#08172E] px-2.5 py-2 font-mono text-xs text-white focus:outline-none focus:border-[#0078FF]"
              />
            </div>
            <div>
              <label className="block text-[10px] text-[#E6E6E6] mb-1">Height (FT)</label>
              <GuidedZeroNumberInput
                value={guidedDraft.heightFt}
                onChange={(v) => setGuidedDraft((p) => (p ? { ...p, heightFt: v } : p))}
                className="w-full rounded-lg border border-[#2A4E7D] bg-[#08172E] px-2.5 py-2 font-mono text-xs text-white focus:outline-none focus:border-[#0078FF]"
              />
            </div>
          </div>
        );

      case 'multi_room_lw':
        return (
          <div className="space-y-2">
            {guidedDraft.areas.map((area, idx) => (
              <div key={idx} className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[10px] text-[#E6E6E6] mb-1">
                    {area.label || `Room ${idx + 1}`} Length (FT)
                  </label>
                  <GuidedZeroNumberInput
                    value={area.lengthFt}
                    onChange={(v) =>
                      setGuidedDraft((p) =>
                        p
                          ? {
                              ...p,
                              areas: p.areas.map((a, i) =>
                                i === idx ? { ...a, lengthFt: v } : a
                              ),
                            }
                          : p
                      )
                    }
                    className="w-full rounded-lg border border-[#2A4E7D] bg-[#08172E] px-2.5 py-2 font-mono text-xs text-white focus:outline-none focus:border-[#0078FF]"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-[#E6E6E6] mb-1">
                    {area.label || `Room ${idx + 1}`} Width (FT)
                  </label>
                  <GuidedZeroNumberInput
                    value={area.widthFt}
                    onChange={(v) =>
                      setGuidedDraft((p) =>
                        p
                          ? {
                              ...p,
                              areas: p.areas.map((a, i) =>
                                i === idx ? { ...a, widthFt: v } : a
                              ),
                            }
                          : p
                      )
                    }
                    className="w-full rounded-lg border border-[#2A4E7D] bg-[#08172E] px-2.5 py-2 font-mono text-xs text-white focus:outline-none focus:border-[#0078FF]"
                  />
                </div>
              </div>
            ))}
          </div>
        );

      case 'shower_walls':
      case 'siding_walls_gables':
        return (
          <div className="space-y-2">
            {guidedDraft.walls.map((w, idx) => (
              <div key={idx} className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[10px] text-[#E6E6E6] mb-1">
                    {w.label || `Wall ${idx + 1}`} Length (FT)
                  </label>
                  <GuidedZeroNumberInput
                    value={w.lengthFt}
                    onChange={(v) =>
                      setGuidedDraft((p) =>
                        p
                          ? {
                              ...p,
                              walls: p.walls.map((item, i) =>
                                i === idx ? { ...item, lengthFt: v } : item
                              ),
                            }
                          : p
                      )
                    }
                    className="w-full rounded-lg border border-[#2A4E7D] bg-[#08172E] px-2.5 py-2 font-mono text-xs text-white focus:outline-none focus:border-[#0078FF]"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-[#E6E6E6] mb-1">
                    {w.label || `Wall ${idx + 1}`} Height (FT)
                  </label>
                  <GuidedZeroNumberInput
                    value={w.heightFt}
                    onChange={(v) =>
                      setGuidedDraft((p) =>
                        p
                          ? {
                              ...p,
                              walls: p.walls.map((item, i) =>
                                i === idx ? { ...item, heightFt: v } : item
                              ),
                            }
                          : p
                      )
                    }
                    className="w-full rounded-lg border border-[#2A4E7D] bg-[#08172E] px-2.5 py-2 font-mono text-xs text-white focus:outline-none focus:border-[#0078FF]"
                  />
                </div>
              </div>
            ))}
          </div>
        );

      case 'linear_runs':
        return (
          <div>
            <label className="block text-[10px] text-[#E6E6E6] mb-1">Total Linear Run (LF)</label>
            <GuidedZeroNumberInput
              value={guidedDraft.linearRunsFt[0] ?? 0}
              onChange={(v) =>
                setGuidedDraft((p) =>
                  p ? { ...p, linearRunsFt: [v, ...p.linearRunsFt.slice(1)] } : p
                )
              }
              className="w-full sm:w-48 rounded-lg border border-[#2A4E7D] bg-[#08172E] px-2.5 py-2 font-mono text-xs text-white focus:outline-none focus:border-[#0078FF]"
            />
          </div>
        );

      case 'roof_sections':
        return (
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[10px] text-[#E6E6E6] mb-1">Roof Length (FT)</label>
              <GuidedZeroNumberInput
                value={guidedDraft.roofSections[0]?.lengthFt ?? 0}
                onChange={(v) =>
                  setGuidedDraft((p) =>
                    p
                      ? {
                          ...p,
                          roofSections: p.roofSections.map((s, i) =>
                            i === 0 ? { ...s, lengthFt: v } : s
                          ),
                        }
                      : p
                  )
                }
                className="w-full rounded-lg border border-[#2A4E7D] bg-[#08172E] px-2.5 py-2 font-mono text-xs text-white focus:outline-none focus:border-[#0078FF]"
              />
            </div>
            <div>
              <label className="block text-[10px] text-[#E6E6E6] mb-1">Roof Width (FT)</label>
              <GuidedZeroNumberInput
                value={guidedDraft.roofSections[0]?.widthFt ?? 0}
                onChange={(v) =>
                  setGuidedDraft((p) =>
                    p
                      ? {
                          ...p,
                          roofSections: p.roofSections.map((s, i) =>
                            i === 0 ? { ...s, widthFt: v } : s
                          ),
                        }
                      : p
                  )
                }
                className="w-full rounded-lg border border-[#2A4E7D] bg-[#08172E] px-2.5 py-2 font-mono text-xs text-white focus:outline-none focus:border-[#0078FF]"
              />
            </div>
          </div>
        );

      case 'openings':
        return (
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[10px] text-[#E6E6E6] mb-1">Opening Width (FT)</label>
              <GuidedZeroNumberInput
                value={guidedDraft.openings[0]?.widthFt ?? 0}
                onChange={(v) =>
                  setGuidedDraft((p) =>
                    p
                      ? {
                          ...p,
                          openings: p.openings.map((o, i) =>
                            i === 0 ? { ...o, widthFt: v } : o
                          ),
                        }
                      : p
                  )
                }
                className="w-full rounded-lg border border-[#2A4E7D] bg-[#08172E] px-2.5 py-2 font-mono text-xs text-white focus:outline-none focus:border-[#0078FF]"
              />
            </div>
            <div>
              <label className="block text-[10px] text-[#E6E6E6] mb-1">Opening Height (FT)</label>
              <GuidedZeroNumberInput
                value={guidedDraft.openings[0]?.heightFt ?? 0}
                onChange={(v) =>
                  setGuidedDraft((p) =>
                    p
                      ? {
                          ...p,
                          openings: p.openings.map((o, i) =>
                            i === 0 ? { ...o, heightFt: v } : o
                          ),
                        }
                      : p
                  )
                }
                className="w-full rounded-lg border border-[#2A4E7D] bg-[#08172E] px-2.5 py-2 font-mono text-xs text-white focus:outline-none focus:border-[#0078FF]"
              />
            </div>
          </div>
        );

      case 'unit_count':
      default:
        return (
          <div>
            <label className="block text-[10px] text-[#E6E6E6] mb-1">
              Estimated Count / Quantity ({activeSubcategory.primaryUnit})
            </label>
            <GuidedZeroNumberInput
              value={guidedDraft.unitCount ?? 0}
              step="1"
              onChange={(v) => setGuidedDraft((p) => (p ? { ...p, unitCount: v } : p))}
              className="w-full sm:w-44 rounded-lg border border-[#2A4E7D] bg-[#08172E] px-2.5 py-2 font-mono text-xs text-white focus:outline-none focus:border-[#0078FF]"
            />
          </div>
        );
    }
  };

  return (
    <div className="space-y-5">
      {/* Phase 1: Plain-English Description Box */}
      {!analysis && (
        <form onSubmit={(e) => void handleAnalyze(e)} className="space-y-4">
          <div className="rounded-[10px] border border-[#0078FF]/45 bg-gradient-to-br from-[#0B1F3B]/95 to-[#10284B]/90 p-4 sm:p-5 space-y-3.5 shadow-[0_0_24px_rgba(0,120,255,0.18)]">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5 font-nav-thdr text-[11px] font-semibold uppercase tracking-[0.16em] text-[#4DA3FF]">
                  <Sparkles className="h-3.5 w-3.5 text-[#0078FF]" />
                  <span>Step 1 · AI Guided Scope Intake</span>
                </div>
                <h3 className="font-display-thdr text-lg sm:text-xl font-bold text-white">
                  Tell us what you&apos;re looking to do in plain English
                </h3>
                <p className="text-xs text-[#E6E6E6]/85 leading-relaxed">
                  Describe your goals or issues below. Our Price Book AI Estimator will match your
                  project to our internal Price Book pricing, walk you through the right trade
                  subcategories and follow-up questions, and apply everything directly to your
                  editable estimate.
                </p>
              </div>
            </div>

            <textarea
              rows={4}
              value={description}
              onChange={(e) => {
                setDescription(e.target.value);
                if (error) setError(null);
              }}
              placeholder="Example: Our downstairs bathroom shower is leaking and dated, we want new tile walls, fresh paint, and a new vanity. Not totally sure on the exact dimensions..."
              className="w-full rounded-[8px] border border-[#2A4E7D] bg-[#08172E]/95 px-3.5 py-3 text-sm text-white placeholder-[#E6E6E6]/45 focus:outline-none focus:border-[#0078FF] focus:ring-2 focus:ring-[#0078FF]/25"
            />

            {/* Starter Prompt Chips */}
            <div className="space-y-1.5">
              <div className="font-nav-thdr text-[11px] font-semibold uppercase tracking-wider text-[#E6E6E6]/85">
                Or tap a common project to start:
              </div>
              <div className="flex flex-wrap gap-1.5">
                {STARTER_PROMPTS.map((sample) => (
                  <button
                    key={sample}
                    type="button"
                    onClick={() => {
                      setDescription(sample);
                      setError(null);
                    }}
                    className="rounded-[6px] border border-[#2A4E7D] bg-[#08172E]/85 hover:border-[#0078FF] hover:bg-[#0078FF]/20 px-2.5 py-1.5 text-[11px] text-[#E6E6E6] text-left transition-colors cursor-pointer"
                  >
                    {sample}
                  </button>
                ))}
              </div>
            </div>

            {error && (
              <div className="rounded-[8px] border border-[#E6E6E6]/45 bg-[#10284B] px-3.5 py-2.5 flex items-start gap-2 text-xs text-white">
                <AlertCircle className="h-4 w-4 text-[#4DA3FF] shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-1">
              <button
                type="submit"
                disabled={analyzing || description.trim().length < 4}
                className="inline-flex min-h-[46px] items-center justify-center gap-2 px-5 py-2.5 rounded-[8px] thdr-btn-electric disabled:opacity-50 font-nav-thdr text-xs sm:text-sm font-semibold uppercase tracking-wider cursor-pointer"
              >
                {analyzing ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Matching Price Book &amp; Scope...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" />
                    <span>Start Guided Walkthrough</span>
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Phase 2: Interactive Walkthrough (Subcategories + Price Book Rates + Questions + Zero-Start Sizes) */}
      {analysis && guidedDraft && activeCategory && (
        <div className="space-y-4">
          {/* AI Understanding & Matched Price Book Basis */}
          <div className="rounded-[10px] border border-[#0078FF]/55 bg-[#0B1F3B]/95 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex items-center gap-2 flex-wrap">
                <span className="inline-flex items-center gap-1 rounded-[6px] bg-[#0078FF]/25 border border-[#0078FF]/55 px-2.5 py-1 font-nav-thdr text-[11px] font-semibold text-white">
                  <Sparkles className="h-3 w-3 text-[#4DA3FF]" />
                  {analysis.detectedTradeLabel}
                </span>
                <span className="font-nav-thdr text-[11px] font-semibold text-[#4DA3FF] inline-flex items-center gap-1">
                  <CheckCircle2 className="h-3.5 w-3.5 text-[#0078FF]" />
                  Internal Price Book Applied
                </span>
              </div>
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-1 font-nav-thdr text-[11px] font-semibold text-[#E6E6E6] hover:text-white cursor-pointer"
              >
                <RotateCcw className="h-3 w-3 text-[#4DA3FF]" />
                Edit Description
              </button>
            </div>

            <p className="text-sm font-semibold text-white leading-relaxed">
              {analysis.friendlySummary}
            </p>
            {analysis.confidenceNote && (
              <p className="text-[11px] text-[#E6E6E6]/85">{analysis.confidenceNote}</p>
            )}

            {/* Matched Price Book Items & Live Range Preview (Strictly $0 until dimensions > 0) */}
            <div className="rounded-[8px] border border-[#2A4E7D] bg-[#08172E]/85 p-3 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-nav-thdr text-[11px] font-semibold uppercase tracking-wider text-[#4DA3FF]">
                  <DollarSign className="h-3.5 w-3.5 text-[#0078FF]" />
                  Price Book Rate Basis &amp; Live Estimate
                </span>
                <span className="font-mono text-sm font-extrabold text-white tabular-nums">
                  {liveGuidedEstimate
                    ? `${EstimatorEngine.formatMoney(liveGuidedEstimate.lowEstimate, currencySymbol)} – ${EstimatorEngine.formatMoney(liveGuidedEstimate.highEstimate, currencySymbol)}`
                    : `${currencySymbol}0.00 – ${currencySymbol}0.00`}
                </span>
              </div>

              {analysis.matchedPriceBookItems && analysis.matchedPriceBookItems.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {analysis.matchedPriceBookItems.slice(0, 4).map((pb, idx) => (
                    <span
                      key={`${pb.serviceId}_${idx}`}
                      className="inline-flex items-center gap-1 rounded-[6px] border border-[#2A4E7D] bg-[#10284B]/80 px-2 py-1 text-[10px] text-[#E6E6E6]"
                    >
                      <span className="font-semibold text-white">{pb.item}</span>
                      <span className="font-mono text-[#4DA3FF]">
                        {currencySymbol}
                        {pb.lowUnitPrice.toFixed(0)}–{currencySymbol}
                        {pb.highUnitPrice.toFixed(0)}/{pb.unit}
                      </span>
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Interactive Subcategory Selector (Synced with Estimator Tabs) */}
          {!activeCategory.isFullRenovation && activeCategory.subcategories.length > 0 && (
            <div className="rounded-[10px] border border-[#2A4E7D] bg-[#10284B]/85 p-4 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-nav-thdr text-xs font-semibold uppercase tracking-wider text-[#4DA3FF]">
                  Service Category &amp; Subcategory
                </span>
                <select
                  aria-label="Estimator service category"
                  value={guidedDraft.categoryId}
                  onChange={(e) => {
                    const nextCat = unifiedCategories.find((c) => c.id === e.target.value);
                    if (!nextCat) return;
                    setGuidedDraft((prev) =>
                      prev
                        ? {
                            ...prev,
                            side: nextCat.side,
                            categoryId: nextCat.id,
                            subcategoryId: nextCat.isFullRenovation
                              ? ''
                              : (nextCat.subcategories[0]?.id ?? ''),
                          }
                        : prev
                    );
                  }}
                  className="rounded-lg border border-[#2A4E7D] bg-[#08172E] px-2.5 py-1 text-xs font-semibold text-white focus:outline-none focus:border-[#0078FF]"
                >
                  {unifiedCategories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {activeCategory.subcategories.map((sub) => {
                  const selected = sub.id === activeSubcategory?.id;
                  return (
                    <button
                      key={sub.id}
                      type="button"
                      onClick={() =>
                        setGuidedDraft((prev) =>
                          prev
                            ? {
                                ...prev,
                                subcategoryId: sub.id,
                                includeCeiling: Boolean(sub.includesCeilingByDefault),
                              }
                            : prev
                        )
                      }
                      className={`text-left rounded-[8px] border px-3 py-2 text-xs font-semibold transition-all cursor-pointer flex items-center justify-between gap-2 ${
                        selected
                          ? 'thdr-tab-electric'
                          : 'border-[#2A4E7D] bg-[#0B1F3B]/85 text-[#E6E6E6] hover:border-[#0078FF]'
                      }`}
                    >
                      <span className="truncate">{sub.label}</span>
                      {selected && <Check className="h-3.5 w-3.5 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* What's Typically Needed (Contractor Trade Knowledge) */}
          {analysis.whatIsNeededChecklist && analysis.whatIsNeededChecklist.length > 0 && (
            <div className="rounded-[10px] border border-[#2A4E7D] bg-[#10284B]/85 p-4 space-y-2">
              <div className="flex items-center gap-2 font-nav-thdr text-xs font-semibold uppercase tracking-wider text-[#4DA3FF]">
                <ClipboardList className="h-4 w-4 text-[#0078FF]" />
                <span>What&apos;s Typically Needed for This Job</span>
              </div>
              <ul className="space-y-1.5">
                {analysis.whatIsNeededChecklist.map((item, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-2 text-xs text-[#E6E6E6] leading-snug"
                  >
                    <Check className="h-3.5 w-3.5 text-[#0078FF] shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Guided Follow-Up Questions */}
          {analysis.questions.length > 0 && (
            <div className="space-y-3">
              <div>
                <div className="font-nav-thdr text-xs font-semibold uppercase tracking-wider text-[#4DA3FF]">
                  Guided Scope Questions ({answeredCount}/{analysis.questions.length})
                </div>
                <p className="text-[11px] text-[#E6E6E6]/80">
                  Answer what you know below — we&apos;ll apply your selections and Price Book
                  details straight into your editable estimate.
                </p>
              </div>

              {analysis.questions.map((q, qIdx) => {
                const current = selectedAnswers[q.id] ?? '';
                return (
                  <div
                    key={q.id}
                    className="rounded-[10px] border border-[#2A4E7D] bg-[#0B1F3B]/90 p-4 space-y-2.5"
                  >
                    <div>
                      <div className="font-nav-thdr text-sm font-semibold text-white">
                        {qIdx + 1}. {q.question}
                      </div>
                      {q.helper && (
                        <div className="text-[11px] text-[#E6E6E6]/80 mt-0.5">{q.helper}</div>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {q.options.map((opt) => {
                        const picked = current === opt;
                        return (
                          <button
                            key={opt}
                            type="button"
                            onClick={() =>
                              setSelectedAnswers((prev) => ({
                                ...prev,
                                [q.id]: opt,
                              }))
                            }
                            className={`flex items-center justify-between gap-2 rounded-[8px] border px-3 py-2.5 text-left text-xs font-semibold transition-all cursor-pointer ${
                              picked
                                ? 'thdr-tab-electric'
                                : 'border-[#2A4E7D] bg-[#10284B]/85 text-[#E6E6E6] hover:border-[#0078FF]/70'
                            }`}
                          >
                            <span>{opt}</span>
                            {picked && <Check className="h-3.5 w-3.5 shrink-0" />}
                          </button>
                        );
                      })}
                    </div>

                    {q.allowCustomText && (
                      <input
                        type="text"
                        value={customNotes[q.id] ?? ''}
                        onChange={(e) =>
                          setCustomNotes((prev) => ({ ...prev, [q.id]: e.target.value }))
                        }
                        placeholder="Optional extra detail..."
                        className="w-full rounded-[8px] border border-[#2A4E7D] bg-[#08172E] px-3 py-2 text-xs text-white placeholder-[#E6E6E6]/45 focus:outline-none focus:border-[#0078FF]"
                      />
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Guided Zero-Start Measurements */}
          <div className="rounded-[10px] border border-[#2A4E7D] bg-[#0B1F3B]/90 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="inline-flex items-center gap-1.5 font-nav-thdr text-xs font-semibold uppercase tracking-wider text-[#4DA3FF]">
                <Ruler className="h-3.5 w-3.5 text-[#0078FF]" />
                <span>Measurements (Starts at 0 · Optional Here)</span>
              </div>
              <span className="text-[11px] text-[#E6E6E6]/75">Tap any box to enter sizes</span>
            </div>
            {renderGuidedMeasurementControls()}
          </div>

          {error && (
            <div className="rounded-[8px] border border-[#E6E6E6]/45 bg-[#10284B] px-3.5 py-2.5 flex items-start gap-2 text-xs text-white">
              <AlertCircle className="h-4 w-4 text-[#4DA3FF] shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-2 border-t border-[#2A4E7D]">
            <button
              type="button"
              disabled={finalizing}
              onClick={() => emitCompleted(analysis, description.trim(), true)}
              className="inline-flex min-h-[42px] items-center justify-center gap-1.5 px-4 py-2 rounded-[8px] thdr-btn-steel font-nav-thdr text-xs font-semibold text-[#E6E6E6] hover:text-white cursor-pointer"
            >
              Skip Questions &amp; Open Estimate
            </button>

            <button
              type="button"
              disabled={finalizing}
              onClick={() => void handleFinalize()}
              className="inline-flex min-h-[46px] items-center justify-center gap-2 px-6 py-2.5 rounded-[8px] thdr-btn-electric disabled:opacity-50 font-nav-thdr text-xs sm:text-sm font-semibold uppercase tracking-wider cursor-pointer"
            >
              {finalizing ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Applying to Estimate...</span>
                </>
              ) : (
                <>
                  <span>Apply to Estimate (Edit / Save / Print)</span>
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
