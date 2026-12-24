import {
  doc,
  deleteDoc,
  getDoc,
  getDocFromServer,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { clampNum, clampStr, FOUNDING_TENANT_ID } from '../types/cloudModels';
import {
  AppSettings,
  CategoryMeta,
  Customer,
  DocumentType,
  EstimateDraft,
  EstimateRoom,
  EstimateSide,
  PriceBookItem,
  ProposalStatus,
  SavedProposal,
  TakeoffResult,
  TimeframeBenchmark,
} from '../types/models';
import { encodeEstimateDraftJson } from './codec';

// Strip undefined recursively so Firestore never rejects payloads
function stripUndefined<T>(input: T): T {
  if (Array.isArray(input)) {
    return input.map((v) => stripUndefined(v)) as unknown as T;
  }
  if (input && typeof input === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(input as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefined(v);
      }
    }
    return out as T;
  }
  return input;
}

export function estimateDocId(numericId: number): string {
  return `est_${numericId}`.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
}

export function customerDocId(numericId: number): string {
  return `cust_${numericId}`.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
}

export function priceBookOverrideDocId(numericId: number): string {
  return `pb_${numericId}`.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
}

export function firestoreDocToSavedProposal(data: Record<string, unknown>): SavedProposal {
  const numericId = Number(data.numericId ?? 1);
  const docType =
    data.docType === DocumentType.PROPOSAL ? DocumentType.PROPOSAL : DocumentType.ESTIMATE;
  const status = (
    Object.values(ProposalStatus).includes(data.status as ProposalStatus)
      ? data.status
      : ProposalStatus.DRAFT
  ) as ProposalStatus;
  const rooms = Array.isArray(data.rooms) ? (data.rooms as EstimateRoom[]) : [];
  const manualMaterials =
    data.manualMaterials && typeof data.manualMaterials === 'object'
      ? (data.manualMaterials as Record<string, number>)
      : {};

  const reconstructedDraft: EstimateDraft = {
    id: numericId,
    docType,
    customerId: data.customerId != null ? Number(data.customerId) : null,
    customer: String(data.customer ?? ''),
    project: String(data.project ?? ''),
    date: String(data.date ?? ''),
    validUntil: String(data.validUntil ?? ''),
    proposalStatus: status,
    depositPercentText: String(data.depositPercentText ?? '25'),
    termsText: String(data.termsText ?? ''),
    estimateSide:
      data.estimateSide === EstimateSide.EXTERIOR
        ? EstimateSide.EXTERIOR
        : EstimateSide.INTERIOR,
    detailsVisible: false,
    rooms,
    manualMaterials,
    includeMaterials:
      typeof data.includeMaterials === 'boolean' ? data.includeMaterials : undefined,
    discountText: String(data.discountText ?? '0'),
    taxText: String(data.taxText ?? '0'),
    revisionNotes: String(data.revisionNotes ?? ''),
    shareToken: String(data.shareToken ?? ''),
  };

  return {
    id: numericId,
    docType,
    status,
    customer: reconstructedDraft.customer || 'Unnamed Customer',
    project: reconstructedDraft.project || 'Untitled Project',
    date: reconstructedDraft.date,
    total: Number(data.total ?? 0),
    savedAt: String(data.savedAt ?? new Date().toLocaleString()),
    payloadJson: encodeEstimateDraftJson(reconstructedDraft),
    laborTotal: Number(data.laborTotal ?? 0),
    materialsTotal: Number(data.materialsTotal ?? 0),
    estimatedHours: Number(data.estimatedHours ?? 0),
    revisionNotes: reconstructedDraft.revisionNotes,
    shareToken: reconstructedDraft.shareToken,
  };
}

export async function upsertEstimateToCloud(
  tenantId: string,
  uid: string,
  draft: EstimateDraft,
  record: SavedProposal,
  takeoff: TakeoffResult
): Promise<void> {
  const safeTenant = tenantId || FOUNDING_TENANT_ID;
  const docId = estimateDocId(record.id);
  const path = `tenants/${safeTenant}/estimates/${docId}`;
  const ref = doc(db, 'tenants', safeTenant, 'estimates', docId);
  const mutableFields = {
    docType: draft.docType === DocumentType.PROPOSAL ? 'proposal' : 'estimate',
    status: record.status,
    customerId: draft.customerId ?? null,
    customer: clampStr(record.customer, 160),
    project: clampStr(record.project, 200),
    date: clampStr(record.date, 32),
    validUntil: clampStr(draft.validUntil, 32),
    depositPercentText: clampStr(draft.depositPercentText, 24),
    termsText: clampStr(draft.termsText, 4000),
    estimateSide: draft.estimateSide === EstimateSide.EXTERIOR ? 'exterior' : 'interior',
    discountText: clampStr(draft.discountText, 24),
    taxText: clampStr(draft.taxText, 24),
    total: clampNum(record.total, 0, 100000000),
    laborTotal: clampNum(takeoff.jobCost, 0, 100000000),
    materialsTotal: clampNum(
      Math.max(0, takeoff.serviceTotal - takeoff.jobCost),
      0,
      100000000
    ),
    estimatedHours: clampNum(record.estimatedHours ?? 0, 0, 100000),
    rooms: stripUndefined(draft.rooms.slice(0, 50)),
    manualMaterials: stripUndefined(draft.manualMaterials),
    ...(typeof draft.includeMaterials === 'boolean'
      ? { includeMaterials: draft.includeMaterials }
      : {}),
    revisionNotes: clampStr(draft.revisionNotes ?? record.revisionNotes ?? '', 2000),
    shareToken: clampStr(draft.shareToken ?? record.shareToken ?? '', 128),
    savedAt: clampStr(record.savedAt, 64),
    updatedAt: serverTimestamp(),
  };

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, mutableFields);
    } else {
      await setDoc(ref, {
        ownerId: uid,
        numericId: record.id,
        ...mutableFields,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateEstimateStatusInCloud(
  tenantId: string,
  numericId: number,
  status: ProposalStatus
): Promise<void> {
  const safeTenant = tenantId || FOUNDING_TENANT_ID;
  const docId = estimateDocId(numericId);
  const path = `tenants/${safeTenant}/estimates/${docId}`;
  try {
    const ref = doc(db, 'tenants', safeTenant, 'estimates', docId);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        status,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateEstimateShareTokenInCloud(
  tenantId: string,
  numericId: number,
  shareToken: string
): Promise<void> {
  const safeTenant = tenantId || FOUNDING_TENANT_ID;
  const docId = estimateDocId(numericId);
  const path = `tenants/${safeTenant}/estimates/${docId}`;
  try {
    const ref = doc(db, 'tenants', safeTenant, 'estimates', docId);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        shareToken: clampStr(shareToken, 128),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteEstimateFromCloud(tenantId: string, numericId: number): Promise<void> {
  const safeTenant = tenantId || FOUNDING_TENANT_ID;
  const docId = estimateDocId(numericId);
  const path = `tenants/${safeTenant}/estimates/${docId}`;
  try {
    await deleteDoc(doc(db, 'tenants', safeTenant, 'estimates', docId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function upsertCustomerToCloud(
  tenantId: string,
  uid: string,
  customer: Customer,
  source = 'contractor'
): Promise<void> {
  const safeTenant = tenantId || FOUNDING_TENANT_ID;
  const docId = customerDocId(customer.id);
  const path = `tenants/${safeTenant}/customers/${docId}`;
  const ref = doc(db, 'tenants', safeTenant, 'customers', docId);
  const mutableFields = {
    name: clampStr(customer.name, 160) || 'Unnamed Client',
    company: clampStr(customer.company, 160),
    phone: clampStr(customer.phone, 40),
    email: clampStr(customer.email, 180),
    address: clampStr(customer.address, 300),
    notes: clampStr(customer.notes, 2000),
    source: clampStr(source, 40),
    updatedAt: serverTimestamp(),
  };
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, mutableFields);
    } else {
      await setDoc(ref, {
        ownerId: uid,
        numericId: customer.id,
        createdDate: clampStr(customer.createdAt, 32),
        ...mutableFields,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteCustomerFromCloud(tenantId: string, numericId: number): Promise<void> {
  const safeTenant = tenantId || FOUNDING_TENANT_ID;
  const docId = customerDocId(numericId);
  const path = `tenants/${safeTenant}/customers/${docId}`;
  try {
    await deleteDoc(doc(db, 'tenants', safeTenant, 'customers', docId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function upsertPriceBookOverrideToCloud(
  tenantId: string,
  uid: string,
  item: PriceBookItem,
  deleted = false
): Promise<void> {
  const safeTenant = tenantId || FOUNDING_TENANT_ID;
  const docId = priceBookOverrideDocId(item.id);
  const path = `tenants/${safeTenant}/priceBookOverrides/${docId}`;
  const ref = doc(db, 'tenants', safeTenant, 'priceBookOverrides', docId);
  const mutableFields = {
    deleted,
    category: clampStr(item.category, 120),
    item: clampStr(item.item, 200),
    unit: clampStr(item.unit, 24),
    measurementBasis: clampStr(item.measurementBasis, 64),
    marketSection: clampStr(item.marketSection, 40),
    laborRate: clampNum(item.laborRate, 0, 10000),
    hourlyRate: clampNum(item.hourlyRate, 0, 10000),
    estimatedCompletionHours: clampNum(item.estimatedCompletionHours, 0, 10000),
    benchmarkUnitPrice: clampNum(item.benchmarkUnitPrice, 0, 1000000),
    lowUnitPrice: clampNum(item.lowUnitPrice, 0, 1000000),
    highUnitPrice: clampNum(item.highUnitPrice, 0, 1000000),
    payload: stripUndefined(item),
    updatedAt: serverTimestamp(),
  };
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, mutableFields);
    } else {
      await setDoc(ref, {
        ownerId: uid,
        numericId: item.id,
        ...mutableFields,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

const MAX_FIRESTORE_SETTINGS_BYTES = 920_000;

export async function upsertWorkspaceSettingsToCloud(
  tenantId: string,
  uid: string,
  settings: AppSettings,
  categories: CategoryMeta[],
  timeframes: TimeframeBenchmark[]
): Promise<void> {
  const safeTenant = tenantId || FOUNDING_TENANT_ID;
  const path = `tenants/${safeTenant}/workspaceSettings/main`;
  const ref = doc(db, 'tenants', safeTenant, 'workspaceSettings', 'main');
  const cleanSettings = stripUndefined(settings);
  const cleanCategories = stripUndefined(categories.slice(0, 100));
  const cleanTimeframes = stripUndefined(timeframes.slice(0, 100));

  const approxBytes = new Blob([
    JSON.stringify({
      settings: cleanSettings,
      categories: cleanCategories,
      timeframes: cleanTimeframes,
    }),
  ]).size;

  if (approxBytes > MAX_FIRESTORE_SETTINGS_BYTES) {
    throw new Error(
      `Settings payload is too large for Cloud sync (${Math.round(approxBytes / 1024)} KB / 920 KB limit). Please use smaller custom logo or backdrop images.`
    );
  }

  const mutableFields = {
    settings: cleanSettings,
    categories: cleanCategories,
    timeframes: cleanTimeframes,
    updatedAt: serverTimestamp(),
  };
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const existingData = snap.data();
      if (existingData?.createdAt && existingData?.ownerId) {
        await updateDoc(ref, mutableFields);
      } else {
        await setDoc(ref, {
          ownerId: String(existingData?.ownerId || uid),
          ...mutableFields,
          createdAt: existingData?.createdAt ?? serverTimestamp(),
        });
      }
    } else {
      await setDoc(ref, {
        ownerId: uid,
        ...mutableFields,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchWorkspaceSettingsFromCloud(tenantId: string): Promise<{
  settings?: Partial<AppSettings>;
  categories?: CategoryMeta[];
  timeframes?: TimeframeBenchmark[];
} | null> {
  const safeTenant = tenantId || FOUNDING_TENANT_ID;
  const path = `tenants/${safeTenant}/workspaceSettings/main`;
  const ref = doc(db, 'tenants', safeTenant, 'workspaceSettings', 'main');
  try {
    let snap;
    try {
      snap = await getDocFromServer(ref);
    } catch {
      snap = await getDoc(ref);
    }
    if (!snap.exists()) return null;
    const v = snap.data();
    return {
      settings: v.settings && typeof v.settings === 'object' ? (v.settings as Partial<AppSettings>) : undefined,
      categories: Array.isArray(v.categories) ? (v.categories as CategoryMeta[]) : undefined,
      timeframes: Array.isArray(v.timeframes) ? (v.timeframes as TimeframeBenchmark[]) : undefined,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}
