import { CustomerCategoryId, CustomerEstimateInput, CustomerSide } from './estimatorTypesBridge';

export interface AiClarifyingQuestion {
  id: string;
  question: string;
  helper?: string;
  options: string[];
  allowCustomText?: boolean;
}

export interface AiQuestionAnswer {
  questionId: string;
  question: string;
  answer: string;
}

export interface AiScopeEstimatePatch {
  side: CustomerSide;
  categoryId: CustomerCategoryId;
  subcategoryId: string;
  lengthFt?: number;
  widthFt?: number;
  heightFt?: number;
  includeCeiling?: boolean;
  includeTrimLf?: boolean;
  trimLinearFt?: number;
  transitionLinearFt?: number;
  doorCount?: number;
  areas?: Array<{ label: string; lengthFt: number; widthFt: number }>;
  walls?: Array<{ label: string; lengthFt: number; heightFt: number }>;
  gables?: Array<{ label: string; baseFt: number; heightFt: number }>;
  openingDeductionSqFt?: number;
  openings?: Array<{ label: string; widthFt: number; heightFt: number }>;
  linearRunsFt?: number[];
  roofSections?: Array<{
    label: string;
    lengthFt: number;
    widthFt: number;
    rise: number;
    run: number;
  }>;
  renovationProjectType?: string;
  projectCondition?: string;
  unitCount?: number;
  projectDescription: string;
  additionalNotes: string;
}

export interface AiScopeEstimatorRequest {
  mode: 'analyze' | 'finalize';
  description: string;
  answers?: AiQuestionAnswer[];
  companyName?: string;
  availableServices?: string[];
}

export interface AiScopeEstimatorResponse {
  status: 'needs_questions' | 'ready';
  friendlySummary: string;
  detectedTradeLabel: string;
  confidenceNote: string;
  whatIsNeededChecklist: string[];
  questions: AiClarifyingQuestion[];
  estimatePatch: AiScopeEstimatePatch;
}

export type CustomerEstimateDraftTarget = CustomerEstimateInput;
