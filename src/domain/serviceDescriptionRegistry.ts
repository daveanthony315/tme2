import masterDescriptionsSource from '../data/thdr_master_descriptions_source.json';
import {
  EstimateDraft,
  EstimateRoom,
  PriceBookItem,
  ProposalStatus,
  RoomServiceSelection,
} from '../types/models';

export interface MasterServiceDescriptionRecord {
  service_id: string;
  category_id: string;
  subcategory_id?: string;
  category: string;
  service_name: string;
  description: string;
  pdf_description_enabled: boolean;
  active: boolean;
  updated_at: string;
  description_status?: string;
}

export interface DuplicateDescriptionGroup {
  description: string;
  serviceIds: string[];
  count: number;
}

export interface MasterJsonValidationResult {
  valid: boolean;
  errors: string[];
  totalItems: number;
  validServiceRecords: MasterServiceDescriptionRecord[];
  missingServiceIdIndices: number[];
  duplicateServiceIds: string[];
  missingDescriptionServiceIds: string[];
  duplicateDescriptionGroups: DuplicateDescriptionGroup[];
  inactiveServiceIds: string[];
  schemaVersion: string;
  sourceVersion: number | null;
  status: string;
}

export interface ServiceDescriptionLinkAudit {
  totalPriceBookServices: number;
  totalMasterJsonRecords: number;
  matchedServicesCount: number;
  descriptionsConnectedCount: number;
  unmatchedServicesCount: number;
  unmatchedServiceKeys: string[];
  missingDescriptionServiceIds: string[];
  duplicateServiceIds: string[];
  duplicateDescriptionGroupsCount: number;
  duplicateDescriptionItemsCount: number;
  duplicateDescriptionGroups: DuplicateDescriptionGroup[];
  inactiveServicesCount: number;
  pricingPreserved: boolean;
  validationErrors: string[];
  auditedAt: string;
}

export interface ResolvedLineItemDescription {
  serviceId: string;
  categoryId: string;
  subcategoryId: string;
  serviceName: string;
  itemName: string;
  description: string;
  pdfDescriptionEnabled: boolean;
  active: boolean;
  source: 'snapshot' | 'live_service_id' | 'missing';
  snapshotLocked: boolean;
  warning?: string;
}

export function extractCategoryId(category: string): string {
  const clean = (category || '').trim();
  const match = clean.match(/^(\d{1,4})\b/);
  if (match) return match[1];
  return clean
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '') || 'uncategorized';
}

function exactHierarchyKey(category: string, itemName: string): string {
  return `${(category || '').trim()}|||${(itemName || '').trim()}`;
}

export function isEstimateIssued(draft: Pick<EstimateDraft, 'proposalStatus'>): boolean {
  return (
    draft.proposalStatus === ProposalStatus.SENT ||
    draft.proposalStatus === ProposalStatus.APPROVED
  );
}

/**
 * Reads and validates the entire Master Price Book JSON structure.
 * Guards against invalid JSON, missing service_id, duplicate service_id,
 * missing descriptions, and duplicate description wording.
 */
export function validateMasterPriceBookJson(rawInput: unknown): MasterJsonValidationResult {
  const errors: string[] = [];
  let parsed: unknown = rawInput;

  if (typeof rawInput === 'string') {
    try {
      parsed = JSON.parse(rawInput);
    } catch (err) {
      return {
        valid: false,
        errors: [
          `Invalid Master Price Book JSON: ${err instanceof Error ? err.message : 'Unable to parse JSON.'}`,
        ],
        totalItems: 0,
        validServiceRecords: [],
        missingServiceIdIndices: [],
        duplicateServiceIds: [],
        missingDescriptionServiceIds: [],
        duplicateDescriptionGroups: [],
        inactiveServiceIds: [],
        schemaVersion: '',
        sourceVersion: null,
        status: 'invalid',
      };
    }
  }

  if (!parsed || typeof parsed !== 'object') {
    return {
      valid: false,
      errors: ['Master Price Book JSON must be an object containing an items array.'],
      totalItems: 0,
      validServiceRecords: [],
      missingServiceIdIndices: [],
      duplicateServiceIds: [],
      missingDescriptionServiceIds: [],
      duplicateDescriptionGroups: [],
      inactiveServiceIds: [],
      schemaVersion: '',
      sourceVersion: null,
      status: 'invalid',
    };
  }

  const obj = parsed as Record<string, unknown>;
  const rawItems = Array.isArray(obj.items) ? obj.items : null;
  if (!rawItems) {
    return {
      valid: false,
      errors: ['Master Price Book JSON is missing the required "items" array.'],
      totalItems: 0,
      validServiceRecords: [],
      missingServiceIdIndices: [],
      duplicateServiceIds: [],
      missingDescriptionServiceIds: [],
      duplicateDescriptionGroups: [],
      inactiveServiceIds: [],
      schemaVersion: String(obj.schema_version ?? ''),
      sourceVersion: typeof obj.version === 'number' ? obj.version : null,
      status: String(obj.status ?? 'invalid'),
    };
  }

  const savedAt =
    typeof obj.savedAt === 'string' && obj.savedAt.trim()
      ? obj.savedAt.trim()
      : new Date().toISOString();

  const seenIds = new Set<string>();
  const duplicateServiceIds = new Set<string>();
  const missingServiceIdIndices: number[] = [];
  const missingDescriptionServiceIds: string[] = [];
  const inactiveServiceIds: string[] = [];
  const descToIds = new Map<string, string[]>();
  const validServiceRecords: MasterServiceDescriptionRecord[] = [];

  rawItems.forEach((entry, idx) => {
    if (!entry || typeof entry !== 'object') {
      errors.push(`Item at index ${idx} is not a valid object.`);
      missingServiceIdIndices.push(idx);
      return;
    }
    const row = entry as Record<string, unknown>;
    const serviceId = String(row.service_id ?? row.serviceId ?? '').trim();
    const category = String(row.category ?? '').trim();
    const serviceName = String(row.service_name ?? row.item ?? '').trim();
    const description = String(row.description ?? '').trim();
    const active = row.active !== false;
    const pdfDescriptionEnabled =
      row.pdf_description_enabled !== false && row.pdfDescriptionEnabled !== false;
    const categoryId =
      String(row.category_id ?? row.categoryId ?? '').trim() || extractCategoryId(category);
    const subcategoryId =
      String(row.subcategory_id ?? row.subcategoryId ?? '').trim() || serviceId;
    const updatedAt =
      typeof row.updated_at === 'string' && row.updated_at.trim()
        ? row.updated_at.trim()
        : typeof row.updatedAt === 'string' && row.updatedAt.trim()
          ? row.updatedAt.trim()
          : savedAt;
    const descriptionStatus = String(
      row.description_status ?? row.descriptionStatus ?? 'draft_for_owner_review'
    ).trim();

    if (!serviceId) {
      missingServiceIdIndices.push(idx);
      errors.push(`Row ${idx + 1} ("${serviceName || 'Unnamed'}") is missing a unique service_id.`);
      return;
    }

    if (seenIds.has(serviceId)) {
      duplicateServiceIds.add(serviceId);
      errors.push(`Duplicate service_id detected: "${serviceId}".`);
      return;
    }
    seenIds.add(serviceId);

    if (!description) {
      missingDescriptionServiceIds.push(serviceId);
    } else {
      const list = descToIds.get(description) ?? [];
      list.push(serviceId);
      descToIds.set(description, list);
    }

    if (!active) {
      inactiveServiceIds.push(serviceId);
    }

    validServiceRecords.push({
      service_id: serviceId,
      category_id: categoryId,
      subcategory_id: subcategoryId,
      category,
      service_name: serviceName,
      description,
      pdf_description_enabled: pdfDescriptionEnabled,
      active,
      updated_at: updatedAt,
      description_status: descriptionStatus,
    });
  });

  const duplicateDescriptionGroups: DuplicateDescriptionGroup[] = [];
  for (const [desc, ids] of descToIds.entries()) {
    if (ids.length > 1) {
      duplicateDescriptionGroups.push({
        description: desc,
        serviceIds: ids,
        count: ids.length,
      });
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    totalItems: rawItems.length,
    validServiceRecords,
    missingServiceIdIndices,
    duplicateServiceIds: Array.from(duplicateServiceIds),
    missingDescriptionServiceIds,
    duplicateDescriptionGroups,
    inactiveServiceIds,
    schemaVersion: String(obj.schema_version ?? ''),
    sourceVersion: typeof obj.version === 'number' ? obj.version : null,
    status: String(obj.status ?? ''),
  };
}

let cachedDefaultValidation: MasterJsonValidationResult | null = null;

export function getDefaultMasterDescriptionsValidation(): MasterJsonValidationResult {
  if (!cachedDefaultValidation) {
    cachedDefaultValidation = validateMasterPriceBookJson(masterDescriptionsSource);
  }
  return cachedDefaultValidation;
}

export function getDefaultMasterServiceRecordMap(): Map<string, MasterServiceDescriptionRecord> {
  const validation = getDefaultMasterDescriptionsValidation();
  const map = new Map<string, MasterServiceDescriptionRecord>();
  for (const rec of validation.validServiceRecords) {
    map.set(rec.service_id, rec);
  }
  return map;
}

/**
 * Connects customer-facing service descriptions from the Master Price Book JSON
 * to existing PriceBookItem records WITHOUT replacing approved pricing, units,
 * labor rates, or estimator settings.
 *
 * Matching rules:
 * 1. Exact unique `service_id` match first.
 * 2. Only when a legacy PriceBookItem lacks a `serviceId`, performs an exact
 *    `(category + item)` structural match (NEVER approximate/fuzzy name matching).
 * 3. Unmatched items are flagged (`unmatchedFlag: true`) for owner review.
 */
export function linkMasterDescriptionsToPriceBook(
  priceBook: PriceBookItem[],
  masterJsonInput: unknown = masterDescriptionsSource,
  options: { preserveOwnerEdits?: boolean } = { preserveOwnerEdits: true }
): { items: PriceBookItem[]; audit: ServiceDescriptionLinkAudit } {
  const preserveOwnerEdits = options.preserveOwnerEdits !== false;
  const validation = validateMasterPriceBookJson(masterJsonInput);

  const byServiceId = new Map<string, MasterServiceDescriptionRecord>();
  const byExactHierarchy = new Map<string, MasterServiceDescriptionRecord>();
  for (const rec of validation.validServiceRecords) {
    byServiceId.set(rec.service_id, rec);
    byExactHierarchy.set(exactHierarchyKey(rec.category, rec.service_name), rec);
  }

  let matchedServicesCount = 0;
  let descriptionsConnectedCount = 0;
  let inactiveServicesCount = 0;
  const unmatchedServiceKeys: string[] = [];
  const missingDescriptionServiceIds: string[] = [];
  const seenOutputServiceIds = new Set<string>();
  const duplicateOutputServiceIds = new Set<string>();

  const linkedItems: PriceBookItem[] = priceBook.map((pb) => {
    const existingServiceId = (pb.serviceId ?? '').trim();
    let matched: MasterServiceDescriptionRecord | undefined;

    if (existingServiceId) {
      matched = byServiceId.get(existingServiceId);
    } else {
      matched = byExactHierarchy.get(exactHierarchyKey(pb.category, pb.item));
    }

    if (matched) {
      matchedServicesCount++;
      const resolvedServiceId = existingServiceId || matched.service_id;
      if (seenOutputServiceIds.has(resolvedServiceId)) {
        duplicateOutputServiceIds.add(resolvedServiceId);
      } else {
        seenOutputServiceIds.add(resolvedServiceId);
      }

      const ownerHasCustomDescription =
        preserveOwnerEdits &&
        pb.descriptionStatus === 'owner_approved' &&
        typeof pb.description === 'string' &&
        pb.description.trim().length > 0;

      const resolvedDescription = ownerHasCustomDescription
        ? pb.description!.trim()
        : (pb.description && preserveOwnerEdits && pb.description.trim().length > 0
            ? pb.description.trim()
            : matched.description);

      const resolvedPdfEnabled =
        typeof pb.pdfDescriptionEnabled === 'boolean' && preserveOwnerEdits
          ? pb.pdfDescriptionEnabled
          : matched.pdf_description_enabled;

      const resolvedActive =
        typeof pb.active === 'boolean' && preserveOwnerEdits ? pb.active : matched.active;

      if (!resolvedActive) inactiveServicesCount++;
      if (resolvedDescription.trim().length > 0) {
        descriptionsConnectedCount++;
      } else {
        missingDescriptionServiceIds.push(resolvedServiceId);
      }

      // CRITICAL: Spread `pb` intact so approved pricing, units, labor rates, and settings are NEVER overwritten!
      return {
        ...pb,
        serviceId: resolvedServiceId,
        categoryId: pb.categoryId?.trim() || matched.category_id,
        subcategoryId: pb.subcategoryId?.trim() || matched.subcategory_id || resolvedServiceId,
        description: resolvedDescription,
        pdfDescriptionEnabled: resolvedPdfEnabled,
        active: resolvedActive,
        updatedAt: pb.updatedAt?.trim() || matched.updated_at,
        descriptionStatus: pb.descriptionStatus?.trim() || matched.description_status || 'linked_from_master',
        unmatchedFlag: false,
      };
    }

    // Unmatched service: DO NOT guess or attach an unrelated description! Flag for owner review.
    const key = `${pb.category} / ${pb.item}`;
    unmatchedServiceKeys.push(key);
    const hasOwnerDesc = Boolean(pb.description?.trim());
    if (hasOwnerDesc) {
      descriptionsConnectedCount++;
    } else {
      missingDescriptionServiceIds.push(existingServiceId || `UNMATCHED_ID_${pb.id}`);
    }
    if (pb.active === false) inactiveServicesCount++;

    return {
      ...pb,
      serviceId: existingServiceId,
      categoryId: pb.categoryId?.trim() || extractCategoryId(pb.category),
      subcategoryId: pb.subcategoryId?.trim() || existingServiceId,
      description: pb.description?.trim() ?? '',
      pdfDescriptionEnabled: pb.pdfDescriptionEnabled !== false,
      active: pb.active !== false,
      updatedAt: pb.updatedAt?.trim() || new Date().toISOString(),
      descriptionStatus: hasOwnerDesc ? pb.descriptionStatus || 'owner_custom' : 'unmatched_needs_review',
      unmatchedFlag: true,
    };
  });

  const duplicateDescriptionItemsCount = validation.duplicateDescriptionGroups.reduce(
    (sum, g) => sum + g.count,
    0
  );

  const allDupServiceIds = Array.from(
    new Set([...validation.duplicateServiceIds, ...Array.from(duplicateOutputServiceIds)])
  );

  return {
    items: linkedItems,
    audit: {
      totalPriceBookServices: priceBook.length,
      totalMasterJsonRecords: validation.totalItems,
      matchedServicesCount,
      descriptionsConnectedCount,
      unmatchedServicesCount: unmatchedServiceKeys.length,
      unmatchedServiceKeys,
      missingDescriptionServiceIds,
      duplicateServiceIds: allDupServiceIds,
      duplicateDescriptionGroupsCount: validation.duplicateDescriptionGroups.length,
      duplicateDescriptionItemsCount,
      duplicateDescriptionGroups: validation.duplicateDescriptionGroups,
      inactiveServicesCount,
      pricingPreserved: true,
      validationErrors: validation.errors,
      auditedAt: new Date().toISOString(),
    },
  };
}

/**
 * Strict lookup by unique `service_id`. Never guesses by approximate name.
 */
export function resolveServiceRecordById(
  serviceId: string | undefined | null,
  priceBook: PriceBookItem[]
): PriceBookItem | null {
  const cleanId = (serviceId ?? '').trim();
  if (!cleanId) return null;
  return priceBook.find((item) => (item.serviceId ?? '').trim() === cleanId) ?? null;
}

/**
 * Resolves the authoritative customer-facing description for an estimate line item.
 * - For issued/locked estimates, strictly preserves the stored description snapshot.
 * - For active drafts, resolves by exact `service_id` from the Price Book.
 * - Never substitutes an unrelated description; flags missing/inactive services.
 */
export function resolveLineItemDescription(
  sel: RoomServiceSelection | undefined,
  priceBook: PriceBookItem[],
  options: {
    isIssued?: boolean;
    fallbackPbItem?: PriceBookItem | null;
    serviceLabel?: string;
  } = {}
): ResolvedLineItemDescription {
  const isIssued = Boolean(options.isIssued);
  const serviceName = sel?.serviceName || options.serviceLabel || 'Service';
  const snapshotText = (sel?.serviceDescriptionSnapshot ?? '').trim();
  const snapshotLocked = Boolean(sel?.descriptionSnapshotLocked) || isIssued;
  const rawServiceId = (sel?.selectedServiceId ?? options.fallbackPbItem?.serviceId ?? '').trim();

  // 1. Document integrity: issued or locked estimates retain their exact snapshotted description
  if (snapshotLocked && snapshotText.length > 0) {
    const liveMatch = resolveServiceRecordById(rawServiceId, priceBook);
    const pdfEnabled =
      typeof sel?.pdfDescriptionEnabledSnapshot === 'boolean'
        ? sel.pdfDescriptionEnabledSnapshot
        : liveMatch?.pdfDescriptionEnabled !== false;
    return {
      serviceId: rawServiceId,
      categoryId: liveMatch?.categoryId ?? extractCategoryId(liveMatch?.category ?? serviceName),
      subcategoryId: liveMatch?.subcategoryId ?? rawServiceId,
      serviceName,
      itemName: sel?.selectedPbItemName || liveMatch?.item || options.fallbackPbItem?.item || serviceName,
      description: snapshotText,
      pdfDescriptionEnabled: pdfEnabled,
      active: liveMatch ? liveMatch.active !== false : true,
      source: 'snapshot',
      snapshotLocked: true,
    };
  }

  // 2. Active draft: strictly match by unique service_id
  if (!rawServiceId) {
    return {
      serviceId: '',
      categoryId: extractCategoryId(options.fallbackPbItem?.category ?? serviceName),
      subcategoryId: '',
      serviceName,
      itemName: sel?.selectedPbItemName || options.fallbackPbItem?.item || serviceName,
      description: '',
      pdfDescriptionEnabled: false,
      active: options.fallbackPbItem ? options.fallbackPbItem.active !== false : false,
      source: 'missing',
      snapshotLocked: false,
      warning: `Missing service_id for "${sel?.selectedPbItemName || serviceName}". Link a valid Master Price Book service_id before issuing PDF.`,
    };
  }

  const matched = resolveServiceRecordById(rawServiceId, priceBook);
  if (!matched) {
    // If a snapshot exists from when it was saved, preserve it with a warning
    if (snapshotText.length > 0) {
      return {
        serviceId: rawServiceId,
        categoryId: extractCategoryId(serviceName),
        subcategoryId: rawServiceId,
        serviceName,
        itemName: sel?.selectedPbItemName || serviceName,
        description: snapshotText,
        pdfDescriptionEnabled: sel?.pdfDescriptionEnabledSnapshot !== false,
        active: false,
        source: 'snapshot',
        snapshotLocked: Boolean(sel?.descriptionSnapshotLocked),
        warning: `Service ID "${rawServiceId}" is no longer in the active Price Book; displaying saved snapshot.`,
      };
    }
    return {
      serviceId: rawServiceId,
      categoryId: extractCategoryId(serviceName),
      subcategoryId: rawServiceId,
      serviceName,
      itemName: sel?.selectedPbItemName || serviceName,
      description: '',
      pdfDescriptionEnabled: false,
      active: false,
      source: 'missing',
      snapshotLocked: false,
      warning: `Unmatched service_id "${rawServiceId}" for "${sel?.selectedPbItemName || serviceName}". Owner review required.`,
    };
  }

  const isActive = matched.active !== false;
  const description = (matched.description ?? '').trim();
  const pdfEnabled = matched.pdfDescriptionEnabled !== false;

  if (!isActive) {
    return {
      serviceId: matched.serviceId ?? rawServiceId,
      categoryId: matched.categoryId ?? extractCategoryId(matched.category),
      subcategoryId: matched.subcategoryId ?? rawServiceId,
      serviceName,
      itemName: matched.item,
      description,
      pdfDescriptionEnabled: pdfEnabled,
      active: false,
      source: description ? 'live_service_id' : 'missing',
      snapshotLocked: false,
      warning: `Service "${matched.item}" (${rawServiceId}) is marked inactive in the Price Book. Review before issuing.`,
    };
  }

  if (!description) {
    return {
      serviceId: matched.serviceId ?? rawServiceId,
      categoryId: matched.categoryId ?? extractCategoryId(matched.category),
      subcategoryId: matched.subcategoryId ?? rawServiceId,
      serviceName,
      itemName: matched.item,
      description: '',
      pdfDescriptionEnabled: false,
      active: true,
      source: 'missing',
      snapshotLocked: false,
      warning: `Missing customer-facing description for "${matched.item}" (${rawServiceId}). Owner review required — no fallback description substituted.`,
    };
  }

  return {
    serviceId: matched.serviceId ?? rawServiceId,
    categoryId: matched.categoryId ?? extractCategoryId(matched.category),
    subcategoryId: matched.subcategoryId ?? rawServiceId,
    serviceName,
    itemName: matched.item,
    description,
    pdfDescriptionEnabled: pdfEnabled,
    active: true,
    source: 'live_service_id',
    snapshotLocked: false,
  };
}

/**
 * Captures and optionally locks description snapshots on every selected line item
 * of an EstimateDraft to guarantee document integrity on save/issue/convert.
 */
export function snapshotEstimateDescriptions(
  draft: EstimateDraft,
  priceBook: PriceBookItem[],
  options: { lockSnapshot?: boolean; forceRefreshUnlocked?: boolean } = {}
): { draft: EstimateDraft; warnings: string[] } {
  const lockSnapshot = Boolean(options.lockSnapshot) || isEstimateIssued(draft);
  const nowIso = new Date().toISOString();
  const warnings: string[] = [];

  const nextRooms: EstimateRoom[] = draft.rooms.map((room) => {
    const nextSelections: Record<string, RoomServiceSelection> = { ...room.serviceSelections };

    for (const svc of room.services) {
      const sel = nextSelections[svc];
      if (!sel) continue;

      // Never overwrite an already-locked snapshot on an issued document
      if (sel.descriptionSnapshotLocked && (sel.serviceDescriptionSnapshot ?? '').trim().length > 0) {
        continue;
      }

      const byId = resolveServiceRecordById(sel.selectedServiceId, priceBook);
      const fallbackExact =
        byId ??
        priceBook.find(
          (it) => it.item === sel.selectedPbItemName && (it.serviceId ?? '').trim().length > 0
        ) ??
        null;

      const resolved = resolveLineItemDescription(sel, priceBook, {
        isIssued: false,
        fallbackPbItem: fallbackExact,
        serviceLabel: svc,
      });

      if (resolved.warning) {
        warnings.push(`${room.name || 'Room'} — ${svc}: ${resolved.warning}`);
      }

      nextSelections[svc] = {
        ...sel,
        selectedServiceId: resolved.serviceId || sel.selectedServiceId || '',
        serviceDescriptionSnapshot: resolved.description,
        pdfDescriptionEnabledSnapshot: resolved.pdfDescriptionEnabled,
        descriptionSnapshotAt: nowIso,
        descriptionSnapshotLocked: lockSnapshot,
        missingDescriptionFlag: !resolved.description.trim() || !resolved.serviceId,
      };
    }

    return {
      ...room,
      serviceSelections: nextSelections,
    };
  });

  return {
    draft: {
      ...draft,
      rooms: nextRooms,
    },
    warnings,
  };
}

/**
 * Audit helper for live Price Book state (used in Owner Price Book UI).
 */
export function auditCurrentPriceBookDescriptions(
  priceBook: PriceBookItem[]
): ServiceDescriptionLinkAudit {
  const masterValidation = getDefaultMasterDescriptionsValidation();
  let matchedServicesCount = 0;
  let descriptionsConnectedCount = 0;
  let inactiveServicesCount = 0;
  const unmatchedServiceKeys: string[] = [];
  const missingDescriptionServiceIds: string[] = [];
  const seenIds = new Set<string>();
  const dupIds = new Set<string>();
  const descGroups = new Map<string, string[]>();

  for (const it of priceBook) {
    const sid = (it.serviceId ?? '').trim();
    const desc = (it.description ?? '').trim();
    if (it.active === false) inactiveServicesCount++;

    if (!sid || it.unmatchedFlag) {
      unmatchedServiceKeys.push(`${it.category} / ${it.item}`);
    } else {
      matchedServicesCount++;
      if (seenIds.has(sid)) {
        dupIds.add(sid);
      } else {
        seenIds.add(sid);
      }
    }

    if (desc.length > 0) {
      descriptionsConnectedCount++;
      const list = descGroups.get(desc) ?? [];
      list.push(sid || `ID_${it.id}`);
      descGroups.set(desc, list);
    } else {
      missingDescriptionServiceIds.push(sid || `${it.category} / ${it.item}`);
    }
  }

  const duplicateDescriptionGroups: DuplicateDescriptionGroup[] = [];
  for (const [description, serviceIds] of descGroups.entries()) {
    if (serviceIds.length > 1) {
      duplicateDescriptionGroups.push({
        description,
        serviceIds,
        count: serviceIds.length,
      });
    }
  }

  return {
    totalPriceBookServices: priceBook.length,
    totalMasterJsonRecords: masterValidation.totalItems,
    matchedServicesCount,
    descriptionsConnectedCount,
    unmatchedServicesCount: unmatchedServiceKeys.length,
    unmatchedServiceKeys,
    missingDescriptionServiceIds,
    duplicateServiceIds: Array.from(dupIds),
    duplicateDescriptionGroupsCount: duplicateDescriptionGroups.length,
    duplicateDescriptionItemsCount: duplicateDescriptionGroups.reduce((s, g) => s + g.count, 0),
    duplicateDescriptionGroups,
    inactiveServicesCount,
    pricingPreserved: true,
    validationErrors: masterValidation.errors,
    auditedAt: new Date().toISOString(),
  };
}
