import { decodeEstimateDraftJson } from './codec';
import { EstimatorEngine } from './estimatorEngine';
import { WorkspaceAuthExpiredError } from './googleFormsApi';
import {
  AppSettings,
  DocumentType,
  PriceBookItem,
  SavedProposal,
  documentTypeTitle,
  getEffectiveUnit,
  shouldIncludeMaterialsInDocument,
} from '../types/models';

export interface DriveDocFile {
  id: string;
  name: string;
  modifiedTime?: string;
  webViewLink?: string;
}

export interface GoogleDocDetail {
  documentId: string;
  title: string;
  bodyText: string;
  endIndex: number;
  webViewLink: string;
}

export interface ContractorDocTemplate {
  id: string;
  label: string;
  description: string;
  defaultTitle: string;
  bodyText: string;
}

export const CONTRACTOR_DOC_TEMPLATES: ContractorDocTemplate[] = [
  {
    id: 'scope_of_work',
    label: 'Project Scope of Work & Agreement',
    description:
      'Structured contractor scope of work document with project overview, inclusions, exclusions, schedule, and signature lines.',
    defaultTitle: 'Project Scope of Work Agreement',
    bodyText: [
      'PROJECT SCOPE OF WORK & AGREEMENT',
      '',
      'Client Name: ____________________________',
      'Property Address: _______________________',
      'Date: ___________________________________',
      '',
      '1. PROJECT OVERVIEW',
      'Describe interior/exterior areas, rooms, and key finishes to be completed.',
      '',
      '2. INCLUDED SERVICES & MATERIALS',
      '- Prep & site protection',
      '- Primary trade work and installation',
      '- Job-site cleanup and debris haul-off',
      '',
      '3. EXCLUSIONS & ALLOWANCES',
      '- Concealed structural, plumbing, or electrical conditions uncovered after demolition require a written Change Order.',
      '',
      '4. PAYMENT SCHEDULE',
      '- Deposit upon approval: 25%',
      '- Progress draw: 50%',
      '- Final balance upon walk-through completion: 25%',
      '',
      '5. APPROVAL SIGNATURES',
      'Client Signature: _______________________   Date: __________',
      'Contractor Signature: ___________________   Date: __________',
    ].join('\n'),
  },
  {
    id: 'change_order',
    label: 'Change Order Authorization',
    description:
      'Document scope additions, unforeseen site repairs, cost adjustments, and schedule impact for client approval.',
    defaultTitle: 'Change Order Authorization',
    bodyText: [
      'CHANGE ORDER AUTHORIZATION',
      '',
      'Change Order #: __________',
      'Client Name: ____________________________',
      'Project / Job Address: __________________',
      'Date: ___________________________________',
      '',
      'DESCRIPTION OF ADDITIONAL / REVISED WORK:',
      'Detail the added rooms, materials, or unforeseen repairs requested.',
      '',
      'PRICE ADJUSTMENT:',
      'Additional Labor & Materials: $__________',
      'Revised Contract Total:       $__________',
      '',
      'SCHEDULE IMPACT:',
      'Estimated additional working days: ______',
      '',
      'CLIENT AUTHORIZATION:',
      'By signing below, the client authorizes the revised scope and pricing above.',
      'Client Signature: _______________________   Date: __________',
      'Contractor Signature: ___________________   Date: __________',
    ].join('\n'),
  },
  {
    id: 'completion_signoff',
    label: 'Final Walk-Through & Completion Sign-Off',
    description:
      'Punch list sign-off and final walk-through confirmation for completed renovation jobs.',
    defaultTitle: 'Project Completion & Walk-Through Sign-Off',
    bodyText: [
      'FINAL WALK-THROUGH & COMPLETION SIGN-OFF',
      '',
      'Client Name: ____________________________',
      'Project Name: ___________________________',
      'Completion Date: ________________________',
      '',
      'WALK-THROUGH CHECKLIST:',
      '[ ] All contracted areas inspected with homeowner',
      '[ ] Workmanship, trim, paint, and finishes approved',
      '[ ] Tools, debris, and protection materials removed',
      '[ ] Care & warranty information reviewed',
      '',
      'PUNCH LIST ITEMS (IF ANY):',
      '- None / list minor touch-ups here',
      '',
      'SIGN-OFF:',
      'Client Signature: _______________________   Date: __________',
      'Contractor Signature: ___________________   Date: __________',
    ].join('\n'),
  },
  {
    id: 'blank',
    label: 'Custom Blank Document',
    description: 'Create an empty Google Doc in your Drive ready for notes or custom copy.',
    defaultTitle: 'New Project Document',
    bodyText: '',
  },
];

export function extractGoogleDocId(rawInput: string): string {
  const trimmed = rawInput.trim();
  if (!trimmed) return '';
  const urlMatch = trimmed.match(/\/document\/d\/([a-zA-Z0-9_-]+)/);
  if (urlMatch?.[1]) {
    return urlMatch[1];
  }
  return trimmed;
}

async function docsFetchJson<T>(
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
      // ignore
    }
    throw new WorkspaceAuthExpiredError(
      detail
        ? `Google Docs permission required: ${detail}`
        : 'Your Google Docs authorization expired. Sign in with Google to reconnect.'
    );
  }

  if (!res.ok) {
    let errMsg = `Google Docs API request failed (${res.status})`;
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

export async function listGoogleDocs(
  accessToken: string,
  searchQuery = ''
): Promise<DriveDocFile[]> {
  const clauses = ["mimeType='application/vnd.google-apps.document'", 'trashed=false'];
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
  const data = await docsFetchJson<{ files?: DriveDocFile[] }>(
    `https://www.googleapis.com/drive/v3/files?${params.toString()}`,
    accessToken
  );
  return data.files ?? [];
}

interface RawGoogleDoc {
  documentId?: string;
  title?: string;
  body?: {
    content?: Array<{
      startIndex?: number;
      endIndex?: number;
      paragraph?: {
        elements?: Array<{
          textRun?: { content?: string };
        }>;
      };
      table?: {
        tableRows?: Array<{
          tableCells?: Array<{
            content?: Array<{
              paragraph?: {
                elements?: Array<{
                  textRun?: { content?: string };
                }>;
              };
            }>;
          }>;
        }>;
      };
    }>;
  };
}

function parseGoogleDoc(raw: RawGoogleDoc): GoogleDocDetail {
  const chunks: string[] = [];
  let maxEndIndex = 1;

  for (const el of raw.body?.content ?? []) {
    if (typeof el.endIndex === 'number' && el.endIndex > maxEndIndex) {
      maxEndIndex = el.endIndex;
    }
    if (el.paragraph?.elements) {
      const line = el.paragraph.elements.map((pe) => pe.textRun?.content ?? '').join('');
      chunks.push(line);
    } else if (el.table?.tableRows) {
      for (const row of el.table.tableRows) {
        const cellTexts = (row.tableCells ?? []).map((cell) =>
          (cell.content ?? [])
            .map((c) =>
              (c.paragraph?.elements ?? [])
                .map((pe) => (pe.textRun?.content ?? '').trim())
                .join('')
            )
            .filter(Boolean)
            .join(' ')
        );
        chunks.push(`${cellTexts.join(' | ')}\n`);
      }
    }
  }

  const documentId = raw.documentId ?? '';
  return {
    documentId,
    title: raw.title || 'Untitled Document',
    bodyText: chunks.join('').replace(/\n+$/, ''),
    endIndex: maxEndIndex,
    webViewLink: documentId
      ? `https://docs.google.com/document/d/${encodeURIComponent(documentId)}/edit`
      : '',
  };
}

export async function getGoogleDoc(
  accessToken: string,
  documentId: string
): Promise<GoogleDocDetail> {
  const safeId = encodeURIComponent(documentId.trim());
  const raw = await docsFetchJson<RawGoogleDoc>(
    `https://docs.googleapis.com/v1/documents/${safeId}`,
    accessToken
  );
  return parseGoogleDoc(raw);
}

export async function createGoogleDoc(
  accessToken: string,
  title: string,
  bodyText: string
): Promise<GoogleDocDetail> {
  const cleanTitle = title.trim() || 'Untitled Document';
  const created = await docsFetchJson<RawGoogleDoc>(
    'https://docs.googleapis.com/v1/documents',
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({ title: cleanTitle }),
    }
  );
  const documentId = created.documentId ?? '';
  if (!documentId) {
    throw new Error('Google Docs did not return a document ID after creation.');
  }

  if (bodyText.trim().length > 0) {
    const safeId = encodeURIComponent(documentId.trim());
    await docsFetchJson<Record<string, unknown>>(
      `https://docs.googleapis.com/v1/documents/${safeId}:batchUpdate`,
      accessToken,
      {
        method: 'POST',
        body: JSON.stringify({
          requests: [
            {
              insertText: {
                location: { index: 1 },
                text: bodyText,
              },
            },
          ],
        }),
      }
    );
  }

  return getGoogleDoc(accessToken, documentId);
}

export async function appendTextToGoogleDoc(
  accessToken: string,
  documentId: string,
  textToAppend: string
): Promise<GoogleDocDetail> {
  const current = await getGoogleDoc(accessToken, documentId);
  const insertAt = Math.max(1, current.endIndex - 1);
  const prefix = current.bodyText.trim().length > 0 ? '\n\n' : '';
  const safeId = encodeURIComponent(documentId.trim());
  await docsFetchJson<Record<string, unknown>>(
    `https://docs.googleapis.com/v1/documents/${safeId}:batchUpdate`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        requests: [
          {
            insertText: {
              location: { index: insertAt },
              text: `${prefix}${textToAppend.trim()}`,
            },
          },
        ],
      }),
    }
  );
  return getGoogleDoc(accessToken, documentId);
}

export async function replaceGoogleDocContent(
  accessToken: string,
  documentId: string,
  nextBodyText: string
): Promise<GoogleDocDetail> {
  const current = await getGoogleDoc(accessToken, documentId);
  const requests: Record<string, unknown>[] = [];
  if (current.endIndex > 2) {
    requests.push({
      deleteContentRange: {
        range: {
          startIndex: 1,
          endIndex: current.endIndex - 1,
        },
      },
    });
  }
  if (nextBodyText.length > 0) {
    requests.push({
      insertText: {
        location: { index: 1 },
        text: nextBodyText,
      },
    });
  }

  if (requests.length > 0) {
    const safeId = encodeURIComponent(documentId.trim());
    await docsFetchJson<Record<string, unknown>>(
      `https://docs.googleapis.com/v1/documents/${safeId}:batchUpdate`,
      accessToken,
      {
        method: 'POST',
        body: JSON.stringify({ requests }),
      }
    );
  }
  return getGoogleDoc(accessToken, documentId);
}

export async function deleteGoogleDoc(accessToken: string, documentId: string): Promise<void> {
  const safeId = encodeURIComponent(documentId.trim());
  await docsFetchJson<Record<string, unknown>>(
    `https://www.googleapis.com/drive/v3/files/${safeId}`,
    accessToken,
    { method: 'DELETE' }
  );
}

export function formatSavedDocumentForGoogleDoc(
  saved: SavedProposal,
  settings: AppSettings,
  priceBook: PriceBookItem[]
): { title: string; bodyText: string } {
  const cur = settings.currencySymbol || '$';
  const typeLabel = documentTypeTitle(saved.docType);
  const title = `${typeLabel} #${saved.id} - ${saved.project} (${saved.customer})`;

  const lines: string[] = [
    `${settings.companyName || 'The Mindless Estimator'}`,
    settings.companyTagline ? settings.companyTagline : '',
    [settings.companyPhone, settings.companyEmail, settings.companyAddress]
      .filter(Boolean)
      .join(' · '),
    '',
    `${typeLabel.toUpperCase()} #${String(saved.id).padStart(3, '0')}`,
    `Customer: ${saved.customer}`,
    `Project:  ${saved.project}`,
    `Date:     ${saved.date}`,
    '',
  ].filter((l, i) => !(l === '' && i < 3));

  try {
    const draft = decodeEstimateDraftJson(saved.payloadJson);
    const discountNum = Math.max(0, parseFloat(draft.discountText) || 0);
    const taxPct = Math.max(0, parseFloat(draft.taxText) || 0);
    const takeoff = EstimatorEngine.computeTakeoff(
      draft.rooms,
      priceBook,
      draft.manualMaterials,
      discountNum,
      taxPct,
      settings
    );

    if (saved.docType === DocumentType.PROPOSAL && draft.validUntil) {
      lines.push(`Valid Until: ${draft.validUntil}`);
    }

    lines.push('ROOM & AREA BREAKDOWN', '----------------------------------------');
    if (draft.rooms.length === 0) {
      lines.push('No room items added yet.');
    } else {
      draft.rooms.forEach((room, idx) => {
        const dims = EstimatorEngine.computeDimensions(room);
        const areaName = room.name.trim() || `${room.side.toUpperCase()} Area ${idx + 1}`;
        lines.push(
          `${idx + 1}. ${areaName} (${room.side.toUpperCase()})` +
            (room.lengthFt > 0 && room.widthFt > 0
              ? ` — ${room.lengthFt}' × ${room.widthFt}' (${dims.floor.toFixed(0)} SF floor, ${dims.wall.toFixed(0)} SF walls)`
              : '')
        );
        if (room.condition) lines.push(`   Condition: ${room.condition}`);
        if (room.roomNotes) lines.push(`   Notes: ${room.roomNotes}`);
        room.services.forEach((svc) => {
          const sel = room.serviceSelections[svc];
          if (!sel) return;
          const pbItems = EstimatorEngine.pbItemsForService(svc, priceBook);
          const chosen =
            pbItems.find((it) => it.item === sel.selectedPbItemName) ?? pbItems[0] ?? null;
          const unit = getEffectiveUnit(sel, chosen?.unit ?? 'EA');
          const lineTotal = sel.quantity * sel.rate;
          lines.push(
            `   • ${svc}${chosen ? ` (${chosen.item})` : ''}: ${EstimatorEngine.formatQty(sel.quantity)} ${unit} × ${EstimatorEngine.formatMoney(sel.rate, cur)} = ${EstimatorEngine.formatMoney(lineTotal, cur)}`
          );
          if (sel.selectedSubcategories.length > 0) {
            lines.push(`     Subcategories: ${sel.selectedSubcategories.join(', ')}`);
          }
          if (sel.scopeNotes) {
            lines.push(`     Scope Notes: ${sel.scopeNotes}`);
          }
        });
        lines.push('');
      });
    }

    const matEntries = Object.entries(takeoff.materials);
    const includeMaterials = shouldIncludeMaterialsInDocument(draft, settings);
    if (includeMaterials && matEntries.length > 0) {
      lines.push('MATERIALS TAKEOFF REFERENCE', '----------------------------------------');
      matEntries.forEach(([matName, qty]) => {
        lines.push(`• ${matName}: ${EstimatorEngine.formatQty(qty)}`);
      });
      lines.push('');
    }

    const taxAmt = Math.max(0, takeoff.serviceTotal - discountNum) * (taxPct / 100);
    lines.push('PRICING SUMMARY', '----------------------------------------');
    lines.push(`Services Subtotal: ${EstimatorEngine.formatMoney(takeoff.serviceTotal, cur)}`);
    if (discountNum > 0) {
      lines.push(`Discount:         -${EstimatorEngine.formatMoney(discountNum, cur)}`);
    }
    if (taxPct > 0) {
      lines.push(
        `Tax (${EstimatorEngine.formatQty(taxPct)}%):       ${EstimatorEngine.formatMoney(taxAmt, cur)}`
      );
    }
    lines.push(`${typeLabel} Grand Total: ${EstimatorEngine.formatMoney(takeoff.grandTotal, cur)}`);

    if (saved.docType === DocumentType.PROPOSAL) {
      const depPct = Math.max(
        0,
        Math.min(100, parseFloat(draft.depositPercentText) || settings.defaultProposalDepositPct)
      );
      if (depPct > 0) {
        lines.push(
          `Deposit Due (${EstimatorEngine.formatQty(depPct)}%): ${EstimatorEngine.formatMoney(takeoff.grandTotal * (depPct / 100), cur)}`
        );
      }
      if (draft.termsText.trim()) {
        lines.push('', 'TERMS & CONDITIONS', '----------------------------------------');
        lines.push(draft.termsText.trim());
      }
    }

    lines.push(
      '',
      'APPROVAL SIGNATURES',
      '----------------------------------------',
      'Client Signature: _______________________   Date: __________',
      'Contractor Signature: ___________________   Date: __________'
    );
  } catch {
    lines.push(`Total: ${EstimatorEngine.formatMoney(saved.total, cur)}`);
  }

  return { title, bodyText: lines.join('\n') };
}
