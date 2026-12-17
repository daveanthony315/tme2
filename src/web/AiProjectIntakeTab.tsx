import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Check,
  CheckCircle2,
  ClipboardList,
  Loader2,
  RotateCcw,
  Sparkles,
  Wrench,
} from 'lucide-react';
import { CustomerCategoryDef } from '../domain/estimatorEngine';
import {
  AiQuestionAnswer,
  AiScopeEstimatePatch,
  AiScopeEstimatorResponse,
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
  onApplyScopeToEstimator: (payload: AiCompletedScopePayload) => void;
  onSwitchToManual: () => void;
}

const STARTER_PROMPTS = [
  'My hall bathroom is dated and the tub tile is cracked — want a fresh remodel',
  'Need our living room walls and ceiling painted, roughly 14 by 18 ft',
  'Our backyard wooden deck boards are rotting and need replacement',
  'Want to redo our kitchen with new layout and finishes',
  'Replace 6 old drafty windows and install new interior trim',
  'Patch a water-damaged drywall section in the bedroom ceiling',
];

export const AiProjectIntakeTab: React.FC<AiProjectIntakeTabProps> = ({
  companyName,
  unifiedCategories,
  onApplyScopeToEstimator,
  onSwitchToManual,
}) => {
  const [description, setDescription] = useState('');
  const [analyzing, setAnalyzing] = useState(false);
  const [finalizing, setFinalizing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<AiScopeEstimatorResponse | null>(null);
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

  const emitCompleted = (res: AiScopeEstimatorResponse, rawDesc: string) => {
    onApplyScopeToEstimator({
      patch: res.estimatePatch,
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
        }),
      });
      const data = (await resp.json()) as AiScopeEstimatorResponse & { error?: string };
      if (!resp.ok || data.error) {
        throw new Error(data.error || 'Could not analyze project right now.');
      }

      if (data.status === 'ready' && (!data.questions || data.questions.length === 0)) {
        emitCompleted(data, clean);
        return;
      }

      setAnalysis(data);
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
          : 'Unable to reach the AI Project Guide. Please retry or use Manual Self-Service.'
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
        }),
      });
      const data = (await resp.json()) as AiScopeEstimatorResponse & { error?: string };
      if (!resp.ok || data.error) {
        throw new Error(data.error || 'Could not build estimate right now.');
      }
      emitCompleted(data, clean);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to finalize your AI estimate. You can still apply the initial draft or switch to Manual.'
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
    setSelectedAnswers({});
    setCustomNotes({});
    setError(null);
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
                  Don&apos;t worry about trade terms or exact square footage. Describe your goals or
                  issues below — our AI estimator will ask a few easy questions, identify what&apos;s
                  actually needed, and pre-fill your editable estimate automatically.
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
                    <span>Analyzing Project &amp; Services...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" />
                    <span>Start Guided Questionnaire</span>
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={onSwitchToManual}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 font-nav-thdr text-xs font-semibold text-[#E6E6E6] hover:text-white cursor-pointer"
              >
                <Wrench className="h-3.5 w-3.5 text-[#4DA3FF]" />
                <span>Prefer Manual Self-Service?</span>
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Phase 2: Integrated Smart Questionnaire + Trade Checklist */}
      {analysis && (
        <div className="space-y-4">
          {/* AI Understanding Summary */}
          <div className="rounded-[10px] border border-[#0078FF]/55 bg-[#0B1F3B]/95 p-4 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-[6px] bg-[#0078FF]/25 border border-[#0078FF]/55 px-2.5 py-1 font-nav-thdr text-[11px] font-semibold text-white">
                  <Sparkles className="h-3 w-3 text-[#4DA3FF]" />
                  {analysis.detectedTradeLabel}
                </span>
                <span className="font-nav-thdr text-[11px] font-semibold text-[#4DA3FF] inline-flex items-center gap-1">
                  <CheckCircle2 className="h-3.5 w-3.5 text-[#0078FF]" />
                  Price Book Matched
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
          </div>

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

          {/* Smart Clarifying Questions */}
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="font-nav-thdr text-xs font-semibold uppercase tracking-wider text-[#4DA3FF]">
                  Quick Follow-Up Questions ({answeredCount}/{analysis.questions.length})
                </div>
                <p className="text-[11px] text-[#E6E6E6]/80">
                  Tap the closest option below — we&apos;ll automatically fill out your full editable
                  estimate on the next step.
                </p>
              </div>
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
                              ? 'border-[#0078FF] bg-[#0078FF]/28 text-white ring-1 ring-[#0078FF]'
                              : 'border-[#2A4E7D] bg-[#10284B]/85 text-[#E6E6E6] hover:border-[#0078FF]/70'
                          }`}
                        >
                          <span>{opt}</span>
                          {picked && <Check className="h-3.5 w-3.5 text-[#4DA3FF] shrink-0" />}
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
                      placeholder="Optional exact size or extra detail..."
                      className="w-full rounded-[8px] border border-[#2A4E7D] bg-[#08172E] px-3 py-2 text-xs text-white placeholder-[#E6E6E6]/45 focus:outline-none focus:border-[#0078FF]"
                    />
                  )}
                </div>
              );
            })}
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
              onClick={() => emitCompleted(analysis, description.trim())}
              className="inline-flex min-h-[42px] items-center justify-center gap-1.5 px-4 py-2 rounded-[8px] thdr-btn-steel font-nav-thdr text-xs font-semibold text-[#E6E6E6] hover:text-white cursor-pointer"
            >
              Skip Questions &amp; Fill Now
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
                  <span>Building Your Editable Estimate...</span>
                </>
              ) : (
                <>
                  <span>Build My Editable Estimate</span>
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
