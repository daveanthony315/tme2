export class WorkspaceAuthExpiredError extends Error {
  constructor(message = 'Your Google Forms session expired or needs permission. Please sign in with Google again.') {
    super(message);
    this.name = 'WorkspaceAuthExpiredError';
  }
}

export interface DriveFormFile {
  id: string;
  name: string;
  modifiedTime?: string;
  webViewLink?: string;
}

export type NewQuestionKind = 'short_text' | 'paragraph' | 'radio' | 'checkbox';

export interface NewFormQuestionInput {
  title: string;
  kind: NewQuestionKind;
  required: boolean;
  options?: string[];
}

export interface GoogleFormQuestionView {
  itemId: string;
  questionId: string;
  title: string;
  description?: string;
  required: boolean;
  kindLabel: string;
  options: string[];
}

export interface GoogleFormDetail {
  formId: string;
  title: string;
  documentTitle: string;
  description: string;
  responderUri: string;
  questions: GoogleFormQuestionView[];
}

export interface GoogleFormResponseAnswer {
  questionId: string;
  questionTitle: string;
  values: string[];
}

export interface GoogleFormResponseView {
  responseId: string;
  createTime: string;
  lastSubmittedTime: string;
  respondentEmail?: string;
  answers: GoogleFormResponseAnswer[];
}

export interface ContractorFormTemplate {
  id: string;
  label: string;
  description: string;
  defaultTitle: string;
  formDescription: string;
  questions: NewFormQuestionInput[];
}

export const CONTRACTOR_FORM_TEMPLATES: ContractorFormTemplate[] = [
  {
    id: 'estimate_intake',
    label: 'Client Estimate Intake Form',
    description:
      'Collect homeowner contact info, Interior/Exterior scope, service categories, dimensions, and project notes.',
    defaultTitle: 'Project Estimate Intake Form',
    formDescription:
      'Tell us about your upcoming interior or exterior renovation project so we can prepare your itemized estimate.',
    questions: [
      { title: 'Full Name', kind: 'short_text', required: true },
      { title: 'Email Address', kind: 'short_text', required: true },
      { title: 'Phone Number', kind: 'short_text', required: true },
      { title: 'Property Address', kind: 'short_text', required: false },
      {
        title: 'Project Side',
        kind: 'radio',
        required: true,
        options: ['Interior', 'Exterior', 'Both Interior & Exterior'],
      },
      {
        title: 'Main Service Categories Needed',
        kind: 'checkbox',
        required: true,
        options: [
          'Drywall',
          'Painting',
          'Flooring',
          'Tile',
          'Trim & Millwork',
          'Cabinetry',
          'Windows & Doors',
          'Decks',
          'Fencing',
          'Roofing',
          'Siding',
        ],
      },
      {
        title: 'Approximate Room or Area Dimensions (Length x Width x Height)',
        kind: 'short_text',
        required: false,
      },
      {
        title: 'Project Details & Scope Notes',
        kind: 'paragraph',
        required: false,
      },
      {
        title: 'Target Timeline',
        kind: 'radio',
        required: false,
        options: ['As soon as possible', 'Within 30 days', '1–3 months', 'Planning ahead (3+ months)'],
      },
    ],
  },
  {
    id: 'site_walkthrough',
    label: 'Job-Site Walk-Through Checklist',
    description:
      'Standardize field walk-through notes, existing site conditions, access considerations, and material prep.',
    defaultTitle: 'Job-Site Walk-Through & Pre-Estimate Checklist',
    formDescription:
      'Complete during on-site inspections to log room conditions, access constraints, and material notes.',
    questions: [
      { title: 'Client / Job Name', kind: 'short_text', required: true },
      { title: 'Estimator / Crew Member Name', kind: 'short_text', required: true },
      {
        title: 'Existing Site Condition',
        kind: 'radio',
        required: true,
        options: ['New construction', 'Good', 'Fair', 'Poor', 'Needs further inspection'],
      },
      {
        title: 'Site Protection & Access Requirements',
        kind: 'checkbox',
        required: false,
        options: [
          'Floor protection required',
          'Dust containment / zip walls',
          'Dumpster / debris haul-off',
          'Permit required',
          'Restricted parking or access',
        ],
      },
      {
        title: 'Field Measurements & Observations',
        kind: 'paragraph',
        required: false,
      },
    ],
  },
  {
    id: 'customer_feedback',
    label: 'Post-Job Customer Satisfaction Survey',
    description:
      'Gather homeowner ratings, communication feedback, and permission for testimonials after job completion.',
    defaultTitle: 'Project Completion & Feedback Survey',
    formDescription:
      'Thank you for working with our team! Please share a quick review of your completed project.',
    questions: [
      { title: 'Your Name', kind: 'short_text', required: true },
      { title: 'Project Completed', kind: 'short_text', required: true },
      {
        title: 'Overall Quality of Workmanship',
        kind: 'radio',
        required: true,
        options: ['5 - Excellent', '4 - Very Good', '3 - Good', '2 - Fair', '1 - Needs Improvement'],
      },
      {
        title: 'Communication & Cleanliness',
        kind: 'radio',
        required: true,
        options: ['5 - Excellent', '4 - Very Good', '3 - Good', '2 - Fair', '1 - Needs Improvement'],
      },
      {
        title: 'Comments or Testimonial',
        kind: 'paragraph',
        required: false,
      },
    ],
  },
  {
    id: 'blank',
    label: 'Custom Blank Form',
    description: 'Start with a clean form and add your own custom questions.',
    defaultTitle: 'New Contractor Form',
    formDescription: '',
    questions: [],
  },
];

export function extractGoogleFormId(rawInput: string): string {
  const trimmed = rawInput.trim();
  if (!trimmed) return '';
  const urlMatch = trimmed.match(/\/forms\/d\/(?:e\/)?([a-zA-Z0-9_-]+)/);
  if (urlMatch?.[1]) {
    return urlMatch[1];
  }
  return trimmed;
}

async function workspaceFetchJson<T>(
  url: string,
  accessToken: string,
  init?: RequestInit
): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
      ...(init?.headers ?? {}),
    },
  });

  if (res.status === 401 || res.status === 403) {
    let detail = '';
    try {
      const errBody = (await res.json()) as { error?: { message?: string } };
      detail = errBody?.error?.message ?? '';
    } catch {
      // ignore parse failure
    }
    throw new WorkspaceAuthExpiredError(
      detail
        ? `Google Forms permission required: ${detail}`
        : 'Your Google Forms authorization expired. Sign in with Google to reconnect.'
    );
  }

  if (!res.ok) {
    let errMsg = `Google API request failed (${res.status})`;
    try {
      const errBody = (await res.json()) as { error?: { message?: string } };
      if (errBody?.error?.message) errMsg = errBody.error.message;
    } catch {
      // ignore
    }
    throw new Error(errMsg);
  }

  if (res.status === 204) {
    return {} as T;
  }
  return (await res.json()) as T;
}

export async function listGoogleForms(
  accessToken: string,
  searchQuery = ''
): Promise<DriveFormFile[]> {
  const clauses = ["mimeType='application/vnd.google-apps.form'", 'trashed=false'];
  const cleanSearch = searchQuery.trim().replace(/\\/g, '\\\\').replace(/'/g, "\\'");
  if (cleanSearch) {
    clauses.push(`name contains '${cleanSearch}'`);
  }
  const params = new URLSearchParams({
    q: clauses.join(' and '),
    fields: 'files(id,name,modifiedTime,webViewLink)',
    orderBy: 'modifiedTime desc',
    pageSize: '30',
  });
  const data = await workspaceFetchJson<{ files?: DriveFormFile[] }>(
    `https://www.googleapis.com/drive/v3/files?${params.toString()}`,
    accessToken
  );
  return data.files ?? [];
}

interface RawGoogleFormResponse {
  formId?: string;
  info?: {
    title?: string;
    documentTitle?: string;
    description?: string;
  };
  responderUri?: string;
  items?: Array<{
    itemId?: string;
    title?: string;
    description?: string;
    questionItem?: {
      question?: {
        questionId?: string;
        required?: boolean;
        textQuestion?: { paragraph?: boolean };
        choiceQuestion?: {
          type?: string;
          options?: Array<{ value?: string }>;
        };
        scaleQuestion?: { low?: number; high?: number };
        dateQuestion?: Record<string, unknown>;
        timeQuestion?: Record<string, unknown>;
      };
    };
  }>;
}

function parseFormDetail(raw: RawGoogleFormResponse): GoogleFormDetail {
  const questions: GoogleFormQuestionView[] = [];
  for (const item of raw.items ?? []) {
    const q = item.questionItem?.question;
    if (!q?.questionId) continue;
    let kindLabel = 'Question';
    let options: string[] = [];
    if (q.textQuestion) {
      kindLabel = q.textQuestion.paragraph ? 'Paragraph' : 'Short Answer';
    } else if (q.choiceQuestion) {
      const t = q.choiceQuestion.type ?? 'RADIO';
      kindLabel =
        t === 'CHECKBOX' ? 'Checkboxes' : t === 'DROP_DOWN' ? 'Dropdown' : 'Multiple Choice';
      options = (q.choiceQuestion.options ?? [])
        .map((o) => o.value ?? '')
        .filter((v) => v.length > 0);
    } else if (q.scaleQuestion) {
      kindLabel = `Scale (${q.scaleQuestion.low ?? 1}–${q.scaleQuestion.high ?? 5})`;
    } else if (q.dateQuestion) {
      kindLabel = 'Date';
    } else if (q.timeQuestion) {
      kindLabel = 'Time';
    }
    questions.push({
      itemId: item.itemId ?? q.questionId,
      questionId: q.questionId,
      title: item.title ?? 'Untitled Question',
      description: item.description,
      required: Boolean(q.required),
      kindLabel,
      options,
    });
  }

  return {
    formId: raw.formId ?? '',
    title: raw.info?.title || raw.info?.documentTitle || 'Untitled Form',
    documentTitle: raw.info?.documentTitle || raw.info?.title || 'Untitled Form',
    description: raw.info?.description ?? '',
    responderUri: raw.responderUri ?? '',
    questions,
  };
}

export async function getGoogleForm(
  accessToken: string,
  formId: string
): Promise<GoogleFormDetail> {
  const safeFormId = encodeURIComponent(formId.trim());
  const raw = await workspaceFetchJson<RawGoogleFormResponse>(
    `https://forms.googleapis.com/v1/forms/${safeFormId}`,
    accessToken
  );
  return parseFormDetail(raw);
}

interface RawResponsesList {
  responses?: Array<{
    responseId?: string;
    createTime?: string;
    lastSubmittedTime?: string;
    respondentEmail?: string;
    answers?: Record<
      string,
      {
        questionId?: string;
        textAnswers?: {
          answers?: Array<{ value?: string }>;
        };
      }
    >;
  }>;
}

export async function listGoogleFormResponses(
  accessToken: string,
  form: GoogleFormDetail
): Promise<GoogleFormResponseView[]> {
  const safeFormId = encodeURIComponent(form.formId.trim());
  const raw = await workspaceFetchJson<RawResponsesList>(
    `https://forms.googleapis.com/v1/forms/${safeFormId}/responses`,
    accessToken
  );
  const titleMap = new Map(form.questions.map((q) => [q.questionId, q.title]));
  const questionOrder = new Map(form.questions.map((q, idx) => [q.questionId, idx]));

  const rows = (raw.responses ?? []).map((resp): GoogleFormResponseView => {
    const answers: GoogleFormResponseAnswer[] = Object.entries(resp.answers ?? {}).map(
      ([qId, ans]) => ({
        questionId: ans.questionId ?? qId,
        questionTitle: titleMap.get(ans.questionId ?? qId) ?? `Question ${qId}`,
        values: (ans.textAnswers?.answers ?? [])
          .map((a) => a.value ?? '')
          .filter((v) => v.length > 0),
      })
    );
    answers.sort(
      (a, b) =>
        (questionOrder.get(a.questionId) ?? 999) - (questionOrder.get(b.questionId) ?? 999)
    );
    return {
      responseId: resp.responseId ?? '',
      createTime: resp.createTime ?? '',
      lastSubmittedTime: resp.lastSubmittedTime ?? resp.createTime ?? '',
      respondentEmail: resp.respondentEmail,
      answers,
    };
  });

  rows.sort((a, b) => (b.lastSubmittedTime || '').localeCompare(a.lastSubmittedTime || ''));
  return rows;
}

function buildCreateItemRequest(q: NewFormQuestionInput, index: number) {
  const cleanOptions = (q.options ?? [])
    .map((o) => o.trim())
    .filter((o) => o.length > 0);

  let questionPayload: Record<string, unknown>;
  if (q.kind === 'radio' || q.kind === 'checkbox') {
    const opts = cleanOptions.length > 0 ? cleanOptions : ['Option 1'];
    questionPayload = {
      required: q.required,
      choiceQuestion: {
        type: q.kind === 'checkbox' ? 'CHECKBOX' : 'RADIO',
        options: opts.map((value) => ({ value })),
      },
    };
  } else {
    questionPayload = {
      required: q.required,
      textQuestion: {
        paragraph: q.kind === 'paragraph',
      },
    };
  }

  return {
    createItem: {
      item: {
        title: q.title.trim(),
        questionItem: {
          question: questionPayload,
        },
      },
      location: { index },
    },
  };
}

export async function createGoogleForm(
  accessToken: string,
  input: {
    title: string;
    description: string;
    questions: NewFormQuestionInput[];
  }
): Promise<GoogleFormDetail> {
  const cleanTitle = input.title.trim() || 'Untitled Contractor Form';
  const created = await workspaceFetchJson<RawGoogleFormResponse>(
    'https://forms.googleapis.com/v1/forms',
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        info: {
          title: cleanTitle,
          documentTitle: cleanTitle,
        },
      }),
    }
  );

  const formId = created.formId ?? '';
  if (!formId) {
    throw new Error('Google Forms did not return a form ID after creation.');
  }

  const requests: Record<string, unknown>[] = [];
  if (input.description.trim()) {
    requests.push({
      updateFormInfo: {
        info: {
          description: input.description.trim(),
        },
        updateMask: 'description',
      },
    });
  }
  input.questions.forEach((q, idx) => {
    if (q.title.trim()) {
      requests.push(buildCreateItemRequest(q, idx));
    }
  });

  if (requests.length > 0) {
    const safeFormId = encodeURIComponent(formId.trim());
    const updated = await workspaceFetchJson<{ form?: RawGoogleFormResponse }>(
      `https://forms.googleapis.com/v1/forms/${safeFormId}:batchUpdate`,
      accessToken,
      {
        method: 'POST',
        body: JSON.stringify({
          includeFormInResponse: true,
          requests,
        }),
      }
    );
    if (updated.form) {
      return parseFormDetail(updated.form);
    }
  }

  return getGoogleForm(accessToken, formId);
}

export async function addQuestionToGoogleForm(
  accessToken: string,
  formId: string,
  question: NewFormQuestionInput,
  insertIndex: number
): Promise<GoogleFormDetail> {
  const safeFormId = encodeURIComponent(formId.trim());
  const updated = await workspaceFetchJson<{ form?: RawGoogleFormResponse }>(
    `https://forms.googleapis.com/v1/forms/${safeFormId}:batchUpdate`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        includeFormInResponse: true,
        requests: [buildCreateItemRequest(question, Math.max(0, insertIndex))],
      }),
    }
  );
  if (updated.form) {
    return parseFormDetail(updated.form);
  }
  return getGoogleForm(accessToken, formId);
}

export async function deleteGoogleForm(accessToken: string, formId: string): Promise<void> {
  const safeFormId = encodeURIComponent(formId.trim());
  await workspaceFetchJson<Record<string, unknown>>(
    `https://www.googleapis.com/drive/v3/files/${safeFormId}`,
    accessToken,
    { method: 'DELETE' }
  );
}

export function extractLeadFromFormResponse(
  formTitle: string,
  response: GoogleFormResponseView
): {
  name: string;
  email: string;
  phone: string;
  address: string;
  serviceType: string;
  scopeDescription: string;
  measurementsSummary?: string;
  additionalNotes?: string;
} {
  const findAnswer = (pattern: RegExp): string => {
    const hit = response.answers.find((a) => pattern.test(a.questionTitle));
    return hit ? hit.values.join(', ').trim() : '';
  };

  const name = findAnswer(/\b(full\s*name|client|customer|your\s*name|name)\b/i) || 'Google Form Client';
  const email = response.respondentEmail || findAnswer(/\b(email|e-mail)\b/i) || '';
  const phone = findAnswer(/\b(phone|cell|mobile|tel)\b/i) || '';
  const address = findAnswer(/\b(address|street|property|location)\b/i) || '';
  const serviceType =
    findAnswer(/\b(service|category|categories|trade|project\s*type|side)\b/i) ||
    formTitle ||
    'Google Form Intake';
  const measurementsSummary = findAnswer(/\b(dimension|measurement|sq\s*ft|size|feet|area)\b/i);
  const notes = findAnswer(/\b(detail|scope|note|description|comment)\b/i);

  const summaryLines = response.answers
    .map((a) => `${a.questionTitle}: ${a.values.join(', ')}`)
    .join('\n');

  return {
    name,
    email,
    phone,
    address,
    serviceType,
    scopeDescription: summaryLines || `Submitted via Google Form "${formTitle}"`,
    measurementsSummary: measurementsSummary || undefined,
    additionalNotes: notes || undefined,
  };
}
