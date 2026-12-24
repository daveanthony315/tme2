import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { collection, doc, onSnapshot } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { useCloudPlatform } from './CloudPlatformContext';
import {
  decodeEstimateDraftJson,
  decodePriceBookBackupJson,
  encodeEstimateDraftJson,
  encodePriceBookBackupJson,
  loadSeedPriceBook,
  loadSeedTimeframes,
  mergeLoadedSettings,
  plusDaysIsoDate,
  sanitizeCustomColorScheme,
  sortCategoryNames,
  todayIsoDate,
} from '../domain/codec';
import {
  deleteCustomerFromCloud,
  deleteEstimateFromCloud,
  fetchWorkspaceSettingsFromCloud,
  firestoreDocToSavedProposal,
  updateEstimateShareTokenInCloud,
  updateEstimateStatusInCloud,
  upsertCustomerToCloud,
  upsertEstimateToCloud,
  upsertPriceBookOverrideToCloud,
  upsertWorkspaceSettingsToCloud,
} from '../domain/firestoreSync';
import { EstimatorEngine } from '../domain/estimatorEngine';
import {
  buildEstimateHtml,
  buildEstimateHtmlWithReport,
  printHtmlViaHiddenIframe,
} from '../domain/printHelper';
import {
  isEstimateIssued,
  linkMasterDescriptionsToPriceBook,
  resolveServiceRecordById,
  snapshotEstimateDescriptions,
} from '../domain/serviceDescriptionRegistry';
import { getElectricTabStyle, paletteFor, ThdrPalette } from '../theme/palette';
import {
  AppRoute,
  AppSettings,
  CalcResultRow,
  CategoryMeta,
  ColorHexCodec,
  CustomColorScheme,
  Customer,
  DEFAULT_APP_SETTINGS,
  DocumentType,
  EstimateDraft,
  EstimateRoom,
  EstimateSide,
  MaterialCalcKind,
  PriceBookConstants,
  PriceBookItem,
  PriceViewMode,
  ProposalStatus,
  RoomServiceSelection,
  SavedProposal,
  TakeoffResult,
  TimeframeBenchmark,
  createRoomServiceSelection,
  documentTypeTitle,
  getEffectiveUnit,
} from '../types/models';

const STORAGE_KEYS = {
  priceBook: 'thdr_pricebook_v1',
  categories: 'thdr_categories_v1',
  timeframes: 'thdr_timeframes_v1',
  savedDocs: 'thdr_saved_docs_v1',
  customers: 'thdr_customers_v1',
  settings: 'thdr_settings_v1',
  draft: 'thdr_active_draft_v1',
};

function readStorage<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function writeStorage(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

function createInitialDraft(
  settings: AppSettings,
  docType: DocumentType = DocumentType.ESTIMATE
): EstimateDraft {
  return {
    id: null,
    docType,
    customerId: null,
    customer: '',
    project: '',
    date: todayIsoDate(),
    validUntil: plusDaysIsoDate(settings.defaultProposalValidDays),
    proposalStatus: ProposalStatus.DRAFT,
    depositPercentText: EstimatorEngine.formatQty(settings.defaultProposalDepositPct),
    termsText: settings.defaultProposalTerms,
    estimateSide: settings.defaultEstimateSide,
    detailsVisible: false,
    rooms: [],
    manualMaterials: {},
    includeMaterials: settings.pdfShowMaterialsTable,
    discountText: '0',
    taxText:
      settings.defaultTaxPercent > 0
        ? EstimatorEngine.formatQty(settings.defaultTaxPercent)
        : '0',
  };
}

export interface EstimatorContextValue {
  route: AppRoute;
  setRoute: (route: AppRoute) => void;
  goBack: () => boolean;
  canGoBack: boolean;

  // Data
  priceBook: PriceBookItem[];
  categories: CategoryMeta[];
  timeframes: TimeframeBenchmark[];
  savedProposals: SavedProposal[];
  customers: Customer[];
  settings: AppSettings;
  liveSettings: AppSettings;
  isPreviewingSettings: boolean;
  setSettingsPreview: (preview: AppSettings | null) => void;
  palette: ThdrPalette;
  draft: EstimateDraft;
  takeoff: TakeoffResult;
  headerStatus: string;
  snackbar: string | null;
  showSnackbar: (msg: string) => void;
  clearSnackbar: () => void;

  // PDF Preview Modal & Backend PDF Generation
  pdfPreviewHtml: string | null;
  pdfPreviewTitle: string;
  pdfPreviewWarnings: string[];
  pdfPreviewDownloadUrl: string | null;
  pdfPreviewFilename: string | null;
  isGeneratingPdf: boolean;
  openPdfPreview: (
    docDraft?: EstimateDraft,
    docCustomer?: Customer | null
  ) => void;
  generateAndStoreEstimatePdf: (
    docDraft?: EstimateDraft,
    docCustomer?: Customer | null
  ) => Promise<{
    pdfId: string;
    pdfRef: string;
    pdfUrl: string;
    htmlUrl: string;
    filename: string;
    warnings: string[];
  } | null>;
  closePdfPreview: () => void;
  printDocument: (docDraft?: EstimateDraft, docCustomer?: Customer | null) => void;
  printSavedProposal: (proposal: SavedProposal) => void;

  // Estimator Draft actions
  startNewEstimate: (customer?: Customer | null) => void;
  startNewProposal: (customer?: Customer | null) => void;
  openEstimateWorkspace: () => void;
  ensureDraftDocType: (docType: DocumentType) => void;
  setDraftDocType: (docType: DocumentType) => void;
  setDraftField: (patch: Partial<EstimateDraft>) => void;
  assignCustomerToDraft: (customer: Customer | null) => void;
  setEstimateSide: (side: EstimateSide) => void;
  addRoom: (
    roomName: string,
    side: EstimateSide,
    initialServices?: string[],
    initialSubcategories?: Record<string, string[]>
  ) => string;
  updateRoom: (roomId: string, updater: (r: EstimateRoom) => EstimateRoom) => void;
  removeRoom: (roomId: string) => void;
  toggleRoomExpanded: (roomId: string) => void;
  toggleRoomService: (roomId: string, service: string) => void;
  updateRoomServiceSelection: (
    roomId: string,
    service: string,
    updater: (sel: RoomServiceSelection, chosen: PriceBookItem | null) => RoomServiceSelection
  ) => void;
  resetRoomServiceQty: (roomId: string, service: string) => void;
  addManualMaterial: (name: string, qty: number) => void;
  removeManualMaterial: (name: string) => void;

  // Save / Saved docs
  saveCurrentDocument: (overrideDraft?: EstimateDraft) => SavedProposal;
  loadSavedProposal: (proposal: SavedProposal, navigateToFieldEstimator?: boolean) => void;
  deleteSavedProposal: (id: number) => void;
  updateSavedProposalStatus: (id: number, status: ProposalStatus) => void;
  convertEstimateToProposal: (proposal: SavedProposal, navigateToFieldEstimator?: boolean) => void;
  attachShareToken: (id: number, shareToken: string) => void;
  startEstimateFromLead: (lead: {
    name: string;
    email: string;
    phone: string;
    address: string;
    serviceType: string;
    scopeDescription: string;
    measurementsSummary?: string;
    projectDescription?: string;
    additionalNotes?: string;
    projectCondition?: string;
    renovationProjectType?: string;
    estimatedSqFt?: number;
    ballparkLow?: number;
    ballparkHigh?: number;
    isPreliminaryEstimate?: boolean;
  }) => { customerRecord: Customer; savedRecord: SavedProposal };
  cloudSyncState: 'local' | 'syncing' | 'synced';
  syncLocalDataToCloud: () => Promise<void>;

  // Customers
  saveCustomer: (customer: Omit<Customer, 'id' | 'createdAt'> & { id?: number }) => Customer;
  deleteCustomer: (id: number) => void;

  // Price Book
  pbSearch: string;
  setPbSearch: (v: string) => void;
  pbCategoryFilter: string;
  setPbCategoryFilter: (v: string) => void;
  pbViewMode: PriceViewMode;
  setPbViewMode: (v: PriceViewMode) => void;
  addCategory: (name: string, description: string) => void;
  renameCategory: (oldName: string, newName: string) => void;
  updateCategoryDescription: (name: string, description: string) => void;
  deleteCategory: (name: string) => void;
  bulkUpdateCategory: (
    category: string,
    patch: {
      unit?: string;
      measurementBasis?: string;
      hourlyRate?: number | null;
      laborRate?: number | null;
      benchmarkUnitPrice?: number | null;
      lowUnitPrice?: number | null;
      highUnitPrice?: number | null;
      estimatedCompletionHours?: number | null;
      marketSection?: string;
    }
  ) => void;
  addPriceBookItem: (item: Omit<PriceBookItem, 'id'>) => void;
  updatePriceBookItem: (item: PriceBookItem) => void;
  deletePriceBookItem: (id: number) => void;
  exportPriceBookJson: () => string;
  importPriceBookJson: (jsonStr: string) => void;
  resetPriceBookToSeed: () => void;
  relinkMasterDescriptions: (preserveOwnerEdits?: boolean) => void;

  // Timeframes
  addTimeframe: (tf: Omit<TimeframeBenchmark, 'id'>) => void;
  updateTimeframe: (tf: TimeframeBenchmark) => void;
  deleteTimeframe: (id: number) => void;

  // Calculators
  calcResults: CalcResultRow[];
  runMaterialCalculator: (
    kind: MaterialCalcKind,
    p1?: number,
    p2?: number,
    p3?: number,
    p4?: number
  ) => void;
  addCalcResultsToMaterials: () => void;
  clearCalcResults: () => void;

  // Settings & Customizations
  saveSettings: (next: AppSettings, options?: { silent?: boolean }) => Promise<boolean>;
  resetSettingsToDefaults: () => Promise<boolean>;
  saveCustomColorScheme: (scheme: CustomColorScheme, applyNow?: boolean) => Promise<boolean>;
  deleteCustomColorScheme: (schemeId: string) => Promise<boolean>;
  exportSettingsJson: () => string;
  importSettingsJson: (jsonStr: string) => Promise<boolean>;
  refreshAppState: () => Promise<void>;
}

const EstimatorContext = createContext<EstimatorContextValue | null>(null);

const SHORTCUT_ROUTES: AppRoute[] = [
  'home',
  'estimator',
  'materials',
  'crew_hub',
  'field_time_log',
  'customers',
];

function getInitialFieldRoute(): AppRoute {
  try {
    const tab = new URLSearchParams(window.location.search).get('tab');
    if (tab && SHORTCUT_ROUTES.includes(tab as AppRoute)) {
      return tab as AppRoute;
    }
  } catch {
    // ignore
  }
  return 'home';
}

export const EstimatorProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [routeHistory, setRouteHistory] = useState<AppRoute[]>(() => [getInitialFieldRoute()]);
  const route = routeHistory[routeHistory.length - 1];

  const [settings, setSettings] = useState<AppSettings>(() => {
    const saved = readStorage<Partial<AppSettings>>(STORAGE_KEYS.settings);
    return saved ? mergeLoadedSettings(saved) : DEFAULT_APP_SETTINGS;
  });

  const [priceBook, setPriceBook] = useState<PriceBookItem[]>(() => {
    const saved = readStorage<PriceBookItem[]>(STORAGE_KEYS.priceBook);
    if (saved && saved.length > 0) {
      return linkMasterDescriptionsToPriceBook(saved, undefined, {
        preserveOwnerEdits: true,
      }).items;
    }
    return loadSeedPriceBook().items;
  });

  const [categories, setCategories] = useState<CategoryMeta[]>(() => {
    const saved = readStorage<CategoryMeta[]>(STORAGE_KEYS.categories);
    if (saved && saved.length > 0) return saved;
    return loadSeedPriceBook().categories;
  });

  const [timeframes, setTimeframes] = useState<TimeframeBenchmark[]>(() => {
    const saved = readStorage<TimeframeBenchmark[]>(STORAGE_KEYS.timeframes);
    if (saved && saved.length > 0) return saved;
    return loadSeedTimeframes();
  });

  const [savedProposals, setSavedProposals] = useState<SavedProposal[]>(() => {
    return readStorage<SavedProposal[]>(STORAGE_KEYS.savedDocs) ?? [];
  });

  const [customers, setCustomers] = useState<Customer[]>(() => {
    return readStorage<Customer[]>(STORAGE_KEYS.customers) ?? [];
  });

  const [draft, setDraft] = useState<EstimateDraft>(() => {
    const saved = readStorage<EstimateDraft>(STORAGE_KEYS.draft);
    if (saved) return saved;
    return createInitialDraft(
      readStorage<Partial<AppSettings>>(STORAGE_KEYS.settings)
        ? mergeLoadedSettings(readStorage<Partial<AppSettings>>(STORAGE_KEYS.settings)!)
        : DEFAULT_APP_SETTINGS
    );
  });

  const [pbSearch, setPbSearch] = useState('');
  const [pbCategoryFilter, setPbCategoryFilter] = useState(PriceBookConstants.FILTER_ALL);
  const [pbViewMode, setPbViewMode] = useState<PriceViewMode>(PriceViewMode.BENCHMARK);
  const [calcResults, setCalcResults] = useState<CalcResultRow[]>([]);
  const [snackbar, setSnackbar] = useState<string | null>(null);
  const [pdfPreviewHtml, setPdfPreviewHtml] = useState<string | null>(null);
  const [pdfPreviewTitle, setPdfPreviewTitle] = useState('');
  const [pdfPreviewWarnings, setPdfPreviewWarnings] = useState<string[]>([]);
  const [pdfPreviewDownloadUrl, setPdfPreviewDownloadUrl] = useState<string | null>(null);
  const [pdfPreviewFilename, setPdfPreviewFilename] = useState<string | null>(null);
  const [pdfPreviewDraftSnapshot, setPdfPreviewDraftSnapshot] = useState<EstimateDraft | null>(null);
  const [pdfPreviewCustomerSnapshot, setPdfPreviewCustomerSnapshot] = useState<Customer | null>(null);
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);

  const {
    user,
    authReady,
    isVerifiedContractor,
    activeTenantId,
    canEditPriceBook,
    isContractorAdmin,
    refreshPublicProfile,
  } = useCloudPlatform();
  const [cloudSyncState, setCloudSyncState] = useState<'local' | 'syncing' | 'synced'>('local');
  const [settingsPreview, setSettingsPreviewState] = useState<AppSettings | null>(null);
  const seedItemsRef = useRef<PriceBookItem[]>(loadSeedPriceBook().items);
  const tenantPrefix = `tme_t_${activeTenantId}_`;
  const pendingSettingsWritesRef = useRef(0);
  const settingsRef = useRef(settings);
  const categoriesRef = useRef(categories);
  const timeframesRef = useRef(timeframes);

  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);
  useEffect(() => {
    categoriesRef.current = categories;
  }, [categories]);
  useEffect(() => {
    timeframesRef.current = timeframes;
  }, [timeframes]);

  // Hydrate tenant-scoped local slices whenever activeTenantId switches
  useEffect(() => {
    const savedSettings =
      readStorage<Partial<AppSettings>>(`${tenantPrefix}settings`) ??
      readStorage<Partial<AppSettings>>(STORAGE_KEYS.settings);
    setSettings(savedSettings ? mergeLoadedSettings(savedSettings) : DEFAULT_APP_SETTINGS);
    const savedPb = readStorage<PriceBookItem[]>(`${tenantPrefix}priceBook`);
    setPriceBook(
      savedPb && savedPb.length > 0
        ? linkMasterDescriptionsToPriceBook(savedPb, undefined, { preserveOwnerEdits: true }).items
        : loadSeedPriceBook().items
    );
    const savedCats = readStorage<CategoryMeta[]>(`${tenantPrefix}categories`);
    setCategories(savedCats && savedCats.length > 0 ? savedCats : loadSeedPriceBook().categories);
    const savedTf = readStorage<TimeframeBenchmark[]>(`${tenantPrefix}timeframes`);
    setTimeframes(savedTf && savedTf.length > 0 ? savedTf : loadSeedTimeframes());
    setSavedProposals(readStorage<SavedProposal[]>(`${tenantPrefix}savedDocs`) ?? []);
    setCustomers(readStorage<Customer[]>(`${tenantPrefix}customers`) ?? []);
  }, [tenantPrefix]);

  // Persist slices to tenant-scoped localStorage (and mirror settings to fallback key so initial load matches)
  useEffect(() => {
    writeStorage(`${tenantPrefix}settings`, settings);
    writeStorage(STORAGE_KEYS.settings, settings);
  }, [tenantPrefix, settings]);
  useEffect(() => writeStorage(`${tenantPrefix}priceBook`, priceBook), [tenantPrefix, priceBook]);
  useEffect(() => writeStorage(`${tenantPrefix}categories`, categories), [tenantPrefix, categories]);
  useEffect(() => writeStorage(`${tenantPrefix}timeframes`, timeframes), [tenantPrefix, timeframes]);
  useEffect(() => writeStorage(`${tenantPrefix}savedDocs`, savedProposals), [tenantPrefix, savedProposals]);
  useEffect(() => writeStorage(`${tenantPrefix}customers`, customers), [tenantPrefix, customers]);
  useEffect(() => writeStorage(STORAGE_KEYS.draft, draft), [draft]);

  const showSnackbar = useCallback((msg: string) => {
    setSnackbar(msg);
  }, []);

  const clearSnackbar = useCallback(() => setSnackbar(null), []);

  useEffect(() => {
    if (!snackbar) return;
    const t = setTimeout(() => setSnackbar(null), 3400);
    return () => clearTimeout(t);
  }, [snackbar]);

  // Real-time Tenant-Scoped Firestore subscriptions when authenticated as verified tenant staff
  useEffect(() => {
    if (!authReady || !isVerifiedContractor || !user) {
      setCloudSyncState('local');
      return;
    }

    setCloudSyncState('syncing');
    const unsubs: (() => void)[] = [];

    // 1. Tenant Estimates & Proposals
    unsubs.push(
      onSnapshot(
        collection(db, 'tenants', activeTenantId, 'estimates'),
        (snap) => {
          const rows = snap.docs.map((d) =>
            firestoreDocToSavedProposal(d.data() as Record<string, unknown>)
          );
          rows.sort((a, b) => b.id - a.id);
          setSavedProposals(rows);
          setCloudSyncState('synced');
        },
        (error) => {
          handleFirestoreError(error, OperationType.LIST, `tenants/${activeTenantId}/estimates`);
        }
      )
    );

    // 2. Tenant Customers (CRM)
    unsubs.push(
      onSnapshot(
        collection(db, 'tenants', activeTenantId, 'customers'),
        (snap) => {
          const rows: Customer[] = snap.docs.map((d) => {
            const v = d.data();
            return {
              id: Number(v.numericId ?? 1),
              name: String(v.name ?? ''),
              company: String(v.company ?? ''),
              phone: String(v.phone ?? ''),
              email: String(v.email ?? ''),
              address: String(v.address ?? ''),
              notes: String(v.notes ?? ''),
              createdAt: String(v.createdDate ?? todayIsoDate()),
            };
          });
          rows.sort((a, b) => b.id - a.id);
          setCustomers(rows);
        },
        (error) => {
          handleFirestoreError(error, OperationType.LIST, `tenants/${activeTenantId}/customers`);
        }
      )
    );

    // 3. Tenant Price Book Overrides layered onto bundled 300-item master seed
    unsubs.push(
      onSnapshot(
        collection(db, 'tenants', activeTenantId, 'priceBookOverrides'),
        (snap) => {
          const map = new Map<number, PriceBookItem>();
          for (const baseItem of seedItemsRef.current) {
            map.set(baseItem.id, baseItem);
          }
          for (const d of snap.docs) {
            const v = d.data();
            const numericId = Number(v.numericId ?? 0);
            if (!numericId) continue;
            if (v.deleted) {
              map.delete(numericId);
            } else if (v.payload && typeof v.payload === 'object') {
              map.set(numericId, { ...(v.payload as PriceBookItem), id: numericId });
            }
          }
          const mergedItems = Array.from(map.values()).sort((a, b) => a.id - b.id);
          setPriceBook(
            linkMasterDescriptionsToPriceBook(mergedItems, undefined, {
              preserveOwnerEdits: true,
            }).items
          );
        },
        (error) => {
          handleFirestoreError(
            error,
            OperationType.LIST,
            `tenants/${activeTenantId}/priceBookOverrides`
          );
        }
      )
    );

    // 4. Tenant Workspace Settings, Categories & Timeframes
    unsubs.push(
      onSnapshot(
        doc(db, 'tenants', activeTenantId, 'workspaceSettings', 'main'),
        (snap) => {
          if (!snap.exists()) return;
          // Do not overwrite in-flight local settings writes with an older server snapshot
          if (pendingSettingsWritesRef.current > 0) return;
          const v = snap.data();
          if (v.settings && typeof v.settings === 'object') {
            setSettings(mergeLoadedSettings(v.settings as Partial<AppSettings>));
          }
          if (Array.isArray(v.categories) && v.categories.length > 0) {
            setCategories(v.categories as CategoryMeta[]);
          }
          if (Array.isArray(v.timeframes) && v.timeframes.length > 0) {
            setTimeframes(v.timeframes as TimeframeBenchmark[]);
          }
        },
        (error) => {
          handleFirestoreError(
            error,
            OperationType.GET,
            `tenants/${activeTenantId}/workspaceSettings/main`
          );
        }
      )
    );

    return () => {
      unsubs.forEach((u) => u());
    };
  }, [authReady, isVerifiedContractor, user, activeTenantId]);

  const setRoute = useCallback((next: AppRoute) => {
    setRouteHistory((prev) => {
      if (prev[prev.length - 1] === next) return prev;
      return [...prev.slice(-15), next];
    });
  }, []);

  const canGoBack = routeHistory.length > 1 || route !== 'home';

  const goBack = useCallback((): boolean => {
    if (routeHistory.length > 1) {
      setRouteHistory((prev) => (prev.length > 1 ? prev.slice(0, -1) : ['home']));
      return true;
    }
    if (route !== 'home') {
      setRouteHistory(['home']);
      return true;
    }
    return false;
  }, [routeHistory.length, route]);

  const setSettingsPreview = useCallback((preview: AppSettings | null) => {
    setSettingsPreviewState(preview);
  }, []);

  const liveSettings = settingsPreview ?? settings;
  const isPreviewingSettings = settingsPreview !== null;

  const palette = useMemo(() => paletteFor(liveSettings), [liveSettings]);

  // Apply live personalization theme variables & root font scaling across both Web Admin & Field App
  useEffect(() => {
    const root = document.documentElement;
    const subcardAlpha = Math.max(0.38, Math.min(0.96, palette.subCardAlpha));
    const inputAlpha = Math.max(0.42, Math.min(0.98, palette.inputAlpha));
    const panelAlpha = Math.max(0.55, Math.min(0.96, palette.navBarAlpha));
    root.style.setProperty('--tme-bg', palette.bg);
    root.style.setProperty('--tme-surface', palette.surface);
    root.style.setProperty('--tme-surface-variant', palette.surfaceVariant);
    root.style.setProperty('--tme-surface-high', palette.surfaceHigh);
    root.style.setProperty('--tme-primary', palette.primary);
    root.style.setProperty('--tme-primary-deep', palette.primaryDeep);
    root.style.setProperty('--tme-accent', palette.accent);
    root.style.setProperty('--tme-accent-secondary', palette.accentSecondary);
    root.style.setProperty('--tme-brand-highlight', palette.brandHighlight);
    root.style.setProperty('--tme-text-primary', palette.textPrimary);
    root.style.setProperty('--tme-text-muted', palette.textMuted);
    root.style.setProperty('--tme-outline', palette.outline);
    root.style.setProperty('--tme-outline-subtle', palette.outlineSubtle);
    root.style.setProperty('--tme-header-gradient', palette.headerGradientCss);
    root.style.setProperty('--tme-card-gradient', palette.cardGradientCss);
    root.style.setProperty('--tme-backdrop-gradient', palette.backdropGradientCss);
    root.style.setProperty('--tme-bg-pattern', palette.bgPatternCss);
    root.style.setProperty('--tme-bg-size', palette.bgPatternSize);
    root.style.setProperty(
      '--tme-subcard-bg',
      ColorHexCodec.hexWithAlpha(palette.surfaceVariant, subcardAlpha)
    );
    root.style.setProperty(
      '--tme-panel-bg',
      ColorHexCodec.hexWithAlpha(palette.bg, panelAlpha)
    );
    root.style.setProperty(
      '--tme-input-bg',
      ColorHexCodec.hexWithAlpha(palette.isDark ? palette.bg : palette.surface, inputAlpha)
    );
    root.style.setProperty(
      '--tme-hover-tint',
      ColorHexCodec.hexWithAlpha(palette.accent, palette.isDark ? 0.18 : 0.12)
    );
    // Sync legacy --thdr-* design tokens so Public Website, Owner Dashboard, and Field App all respond system-wide
    root.style.setProperty('--thdr-midnight-navy', palette.bg);
    root.style.setProperty('--thdr-deep-blueprint', palette.primaryDeep);
    root.style.setProperty('--thdr-electric-blue', palette.primary);
    root.style.setProperty('--thdr-neon-blue', palette.brandHighlight);
    root.style.setProperty('--thdr-ice-blue', palette.textMuted);
    root.style.setProperty('--thdr-panel-slate', palette.surface);
    root.style.setProperty('--thdr-border-blue', palette.outline);
    root.style.setProperty('--thdr-orange', palette.accent);
    root.style.setProperty('--thdr-deep-orange', palette.accentSecondary);
    const activeTabStyle = getElectricTabStyle(palette);
    root.style.setProperty('--tme-tab-electric-bg', String(activeTabStyle.backgroundImage ?? ''));
    root.style.setProperty('--tme-tab-electric-border', String(activeTabStyle.borderColor ?? '#4DA3FF'));
    root.style.setProperty('--tme-tab-electric-text', String(activeTabStyle.color ?? '#FFFFFF'));
    root.style.setProperty('--tme-tab-electric-shadow', String(activeTabStyle.boxShadow ?? ''));
    root.dataset.thdrThemeMode = palette.isDark ? 'dark' : 'light';
    root.dataset.thdrPreset = liveSettings.themePreset;
    root.dataset.thdrBgStyle = palette.backgroundStyle;
    root.dataset.thdrLargeText = liveSettings.largeFieldText ? 'true' : 'false';
    return () => {
      delete root.dataset.thdrLargeText;
    };
  }, [palette, liveSettings.largeFieldText, liveSettings.themePreset]);

  const takeoff = useMemo(() => {
    const discount = Math.max(0, parseFloat(draft.discountText) || 0);
    const tax = Math.max(0, parseFloat(draft.taxText) || 0);
    return EstimatorEngine.computeTakeoff(
      draft.rooms,
      priceBook,
      draft.manualMaterials,
      discount,
      tax,
      settings
    );
  }, [draft.rooms, draft.manualMaterials, draft.discountText, draft.taxText, priceBook, settings]);

  const headerStatus = useMemo(() => {
    if (route === 'proposals') {
      const totalDocs = savedProposals.length;
      return `${totalDocs} Saved Doc${totalDocs === 1 ? '' : 's'}`;
    }
    if (route === 'saved_estimates') {
      const estimateCount = savedProposals.filter((p) => p.docType === DocumentType.ESTIMATE).length;
      return `${estimateCount} Estimate${estimateCount === 1 ? '' : 's'}`;
    }
    const type = documentTypeTitle(draft.docType);
    if (draft.rooms.length === 0) return `${type} · ${priceBook.length} PB items`;
    return `${type} · ${draft.rooms.length} room${draft.rooms.length === 1 ? '' : 's'} · ${EstimatorEngine.formatMoney(takeoff.grandTotal, settings.currencySymbol)}`;
  }, [
    route,
    savedProposals,
    draft.docType,
    draft.rooms.length,
    priceBook.length,
    takeoff.grandTotal,
    settings.currencySymbol,
  ]);

  // Draft operations
  const startNewDocument = useCallback(
    (docType: DocumentType, customer?: Customer | null) => {
      const next = createInitialDraft(settings, docType);
      if (customer) {
        next.customerId = customer.id;
        next.customer = customer.name;
      }
      setDraft(next);
      setRoute(docType === DocumentType.PROPOSAL ? 'proposal_builder' : 'estimator');
      showSnackbar(
        customer
          ? `Started new ${documentTypeTitle(docType).toLowerCase()} for ${customer.name}`
          : `Started new ${documentTypeTitle(docType).toLowerCase()}`
      );
    },
    [settings, setRoute, showSnackbar]
  );

  const startNewEstimate = useCallback(
    (customer?: Customer | null) => startNewDocument(DocumentType.ESTIMATE, customer),
    [startNewDocument]
  );

  const startNewProposal = useCallback(
    (customer?: Customer | null) => startNewDocument(DocumentType.PROPOSAL, customer),
    [startNewDocument]
  );

  const ensureDraftDocType = useCallback(
    (docType: DocumentType) => {
      setDraft((prev) => {
        if (prev.docType === docType) return prev;
        return createInitialDraft(settings, docType);
      });
    },
    [settings]
  );

  const openEstimateWorkspace = useCallback(() => {
    ensureDraftDocType(DocumentType.ESTIMATE);
    setRoute('estimator');
  }, [ensureDraftDocType, setRoute]);

  const setDraftDocType = useCallback((docType: DocumentType) => {
    setDraft((prev) => ({
      ...prev,
      docType,
      validUntil: prev.validUntil || plusDaysIsoDate(settings.defaultProposalValidDays),
      termsText: prev.termsText || settings.defaultProposalTerms,
      generatedPdfId: undefined,
      generatedPdfUrl: undefined,
      generatedPdfRef: undefined,
      generatedPdfAt: undefined,
    }));
  }, [settings.defaultProposalTerms, settings.defaultProposalValidDays]);

  const setDraftField = useCallback((patch: Partial<EstimateDraft>) => {
    const isUiOnlyPatch = Object.keys(patch).every((k) => k === 'detailsVisible');
    setDraft((prev) => ({
      ...prev,
      ...patch,
      ...(isUiOnlyPatch
        ? {}
        : {
            generatedPdfId: undefined,
            generatedPdfUrl: undefined,
            generatedPdfRef: undefined,
            generatedPdfAt: undefined,
          }),
    }));
  }, []);

  const assignCustomerToDraft = useCallback((customer: Customer | null) => {
    if (!customer) {
      setDraft((prev) => ({
        ...prev,
        customerId: null,
        generatedPdfId: undefined,
        generatedPdfUrl: undefined,
        generatedPdfRef: undefined,
        generatedPdfAt: undefined,
      }));
    } else {
      setDraft((prev) => ({
        ...prev,
        customerId: customer.id,
        customer: customer.name,
        generatedPdfId: undefined,
        generatedPdfUrl: undefined,
        generatedPdfRef: undefined,
        generatedPdfAt: undefined,
      }));
    }
  }, []);

  const setEstimateSide = useCallback((side: EstimateSide) => {
    setDraft((prev) => ({
      ...prev,
      estimateSide: side,
      generatedPdfId: undefined,
      generatedPdfUrl: undefined,
      generatedPdfRef: undefined,
      generatedPdfAt: undefined,
    }));
  }, []);

  const addRoom = useCallback(
    (
      roomName: string,
      side: EstimateSide,
      initialServices: string[] = [],
      initialSubcategories: Record<string, string[]> = {}
    ): string => {
      const uniqueServices = Array.from(new Set(initialServices.filter(Boolean)));
      const initialSelections: Record<string, RoomServiceSelection> = {};
      for (const svc of uniqueServices) {
        const baseSel = createRoomServiceSelection(svc);
        const pickedSubs = Array.from(new Set((initialSubcategories[svc] ?? []).filter(Boolean)));
        initialSelections[svc] = {
          ...baseSel,
          selectedSubcategories: pickedSubs,
        };
      }
      const newId = `room_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const baseRoom: EstimateRoom = {
        id: newId,
        name: roomName,
        side,
        lengthFt: 0,
        widthFt: 0,
        heightFt: 0,
        fenceLF: 0,
        doors: 0,
        windows: 0,
        condition: '',
        roomNotes: '',
        expanded: true,
        services: uniqueServices,
        serviceSelections: initialSelections,
      };
      const syncedRoom =
        uniqueServices.length > 0
          ? EstimatorEngine.syncRoomServiceSelections(baseRoom, priceBook)
          : baseRoom;
      setDraft((prev) => ({
        ...prev,
        detailsVisible: false,
        generatedPdfId: undefined,
        generatedPdfUrl: undefined,
        generatedPdfRef: undefined,
        generatedPdfAt: undefined,
        rooms: [
          ...prev.rooms.map((r) => (r.expanded ? { ...r, expanded: false } : r)),
          syncedRoom,
        ],
      }));
      return newId;
    },
    [priceBook]
  );

  const updateRoom = useCallback(
    (roomId: string, updater: (r: EstimateRoom) => EstimateRoom) => {
      setDraft((prev) => ({
        ...prev,
        generatedPdfId: undefined,
        generatedPdfUrl: undefined,
        generatedPdfRef: undefined,
        generatedPdfAt: undefined,
        rooms: prev.rooms.map((r) => {
          if (r.id !== roomId) return r;
          const next = updater(r);
          return EstimatorEngine.syncRoomServiceSelections(next, priceBook);
        }),
      }));
    },
    [priceBook]
  );

  const removeRoom = useCallback((roomId: string) => {
    setDraft((prev) => ({
      ...prev,
      generatedPdfId: undefined,
      generatedPdfUrl: undefined,
      generatedPdfRef: undefined,
      generatedPdfAt: undefined,
      rooms: prev.rooms.filter((r) => r.id !== roomId),
    }));
  }, []);

  const toggleRoomExpanded = useCallback((roomId: string) => {
    setDraft((prev) => {
      const target = prev.rooms.find((r) => r.id === roomId);
      const willExpand = target ? !target.expanded : false;
      return {
        ...prev,
        detailsVisible: willExpand ? false : prev.detailsVisible,
        rooms: prev.rooms.map((r) =>
          r.id === roomId
            ? { ...r, expanded: !r.expanded }
            : willExpand && r.expanded
              ? { ...r, expanded: false }
              : r
        ),
      };
    });
  }, []);

  const toggleRoomService = useCallback(
    (roomId: string, service: string) => {
      updateRoom(roomId, (room) => {
        const exists = room.services.includes(service);
        const services = exists
          ? room.services.filter((s) => s !== service)
          : [...room.services, service];
        const selections = { ...room.serviceSelections };
        if (exists) {
          delete selections[service];
        } else if (!selections[service]) {
          selections[service] = createRoomServiceSelection(service);
        }
        return { ...room, services, serviceSelections: selections };
      });
    },
    [updateRoom]
  );

  const updateRoomServiceSelection = useCallback(
    (
      roomId: string,
      service: string,
      updater: (sel: RoomServiceSelection, chosen: PriceBookItem | null) => RoomServiceSelection
    ) => {
      setDraft((prev) => ({
        ...prev,
        generatedPdfId: undefined,
        generatedPdfUrl: undefined,
        generatedPdfRef: undefined,
        generatedPdfAt: undefined,
        rooms: prev.rooms.map((room) => {
          if (room.id !== roomId) return room;
          const items = EstimatorEngine.pbItemsForService(service, priceBook);
          const current =
            room.serviceSelections[service] ?? createRoomServiceSelection(service);
          const chosen =
            resolveServiceRecordById(current.selectedServiceId, priceBook) ??
            items.find((it) => it.item === current.selectedPbItemName) ??
            items[0] ??
            null;
          const updatedSel = updater(current, chosen);
          const nextRoom: EstimateRoom = {
            ...room,
            serviceSelections: {
              ...room.serviceSelections,
              [service]: updatedSel,
            },
          };
          return EstimatorEngine.syncRoomServiceSelections(nextRoom, priceBook);
        }),
      }));
    },
    [priceBook]
  );

  const resetRoomServiceQty = useCallback(
    (roomId: string, service: string) => {
      updateRoomServiceSelection(roomId, service, (sel, chosen) => {
        const room = draft.rooms.find((r) => r.id === roomId);
        if (!room || !chosen) return { ...sel, quantityManual: false };
        const effectiveUnit = getEffectiveUnit(sel, chosen.unit);
        const basis = EstimatorEngine.effectiveBasisForSelection(sel, chosen, effectiveUnit);
        const d = EstimatorEngine.computeDimensions(room);
        const qty = EstimatorEngine.defaultQty(effectiveUnit, d, room, service, basis);
        return { ...sel, quantityManual: false, quantity: qty };
      });
    },
    [draft.rooms, updateRoomServiceSelection]
  );

  const addManualMaterial = useCallback(
    (name: string, qty: number) => {
      const clean = name.trim();
      if (!clean || qty <= 0) {
        showSnackbar('Enter a material name and quantity greater than zero.');
        return;
      }
      setDraft((prev) => ({
        ...prev,
        generatedPdfId: undefined,
        generatedPdfUrl: undefined,
        generatedPdfRef: undefined,
        generatedPdfAt: undefined,
        manualMaterials: {
          ...prev.manualMaterials,
          [clean]: (prev.manualMaterials[clean] ?? 0) + qty,
        },
      }));
      showSnackbar(`Added ${clean} to project materials`);
    },
    [showSnackbar]
  );

  const removeManualMaterial = useCallback((name: string) => {
    setDraft((prev) => {
      const next = { ...prev.manualMaterials };
      delete next[name];
      return {
        ...prev,
        generatedPdfId: undefined,
        generatedPdfUrl: undefined,
        generatedPdfRef: undefined,
        generatedPdfAt: undefined,
        manualMaterials: next,
      };
    });
  }, []);

  // Save / load proposals & estimates
  const saveCurrentDocument = useCallback(
    (overrideDraft?: EstimateDraft) => {
      const targetDraft = overrideDraft ?? draft;
      const existingId = targetDraft.id;
      const nextId =
        existingId ??
        (savedProposals.reduce((maxId, p) => Math.max(maxId, p.id), 0) + 1);
      const baseDraft: EstimateDraft = {
        ...targetDraft,
        id: nextId,
        date: targetDraft.date.trim() || todayIsoDate(),
      };
      const { draft: updatedDraft, warnings } = snapshotEstimateDescriptions(
        baseDraft,
        priceBook,
        { lockSnapshot: isEstimateIssued(baseDraft) }
      );
      const targetTakeoff = EstimatorEngine.computeTakeoff(
        updatedDraft.rooms,
        priceBook,
        updatedDraft.manualMaterials,
        Math.max(0, parseFloat(updatedDraft.discountText) || 0),
        Math.max(0, parseFloat(updatedDraft.taxText) || 0),
        settings
      );
      const record: SavedProposal = {
        id: nextId,
        docType: updatedDraft.docType,
        status: updatedDraft.proposalStatus,
        customer: updatedDraft.customer.trim() || 'Unnamed Customer',
        project: updatedDraft.project.trim() || 'Untitled Project',
        date: updatedDraft.date,
        total: targetTakeoff.grandTotal,
        savedAt: new Date().toLocaleString(),
        payloadJson: encodeEstimateDraftJson(updatedDraft),
        laborTotal: targetTakeoff.jobCost,
        materialsTotal: Math.max(0, targetTakeoff.serviceTotal - targetTakeoff.jobCost),
        estimatedHours:
          settings.defaultHourlyRate > 0
            ? Math.round((targetTakeoff.jobCost / settings.defaultHourlyRate) * 10) / 10
            : 0,
        revisionNotes: updatedDraft.revisionNotes ?? '',
        shareToken: updatedDraft.shareToken ?? '',
        generatedPdfId: updatedDraft.generatedPdfId,
        generatedPdfUrl: updatedDraft.generatedPdfUrl,
        generatedPdfRef: updatedDraft.generatedPdfRef,
        generatedPdfAt: updatedDraft.generatedPdfAt,
      };
      setDraft(updatedDraft);
      setSavedProposals((prev) => {
        const exists = prev.some((p) => p.id === nextId);
        if (exists) return prev.map((p) => (p.id === nextId ? record : p));
        return [record, ...prev];
      });
      if (isVerifiedContractor && user) {
        void upsertEstimateToCloud(activeTenantId, user.uid, updatedDraft, record, targetTakeoff);
      }
      if (warnings.length > 0) {
        showSnackbar(
          `Saved ${documentTypeTitle(updatedDraft.docType)} (${warnings.length} service description warning${warnings.length === 1 ? '' : 's'} — review before issuing PDF)`
        );
      } else {
        showSnackbar(
          isVerifiedContractor
            ? `Saved ${documentTypeTitle(updatedDraft.docType)} to Cloud: ${record.project}`
            : `Saved ${documentTypeTitle(updatedDraft.docType)}: ${record.project}`
        );
      }
      return record;
    },
    [
      draft,
      savedProposals,
      priceBook,
      settings,
      isVerifiedContractor,
      user,
      activeTenantId,
      showSnackbar,
    ]
  );

  const loadSavedProposal = useCallback(
    (proposal: SavedProposal, navigateToFieldEstimator = true) => {
      try {
        const decoded = decodeEstimateDraftJson(proposal.payloadJson);
        const syncedRooms = decoded.rooms.map((r) =>
          EstimatorEngine.syncRoomServiceSelections(r, priceBook)
        );
        setDraft({
          ...decoded,
          id: proposal.id,
          docType: proposal.docType,
          proposalStatus: proposal.status,
          revisionNotes: proposal.revisionNotes ?? decoded.revisionNotes ?? '',
          shareToken: proposal.shareToken ?? decoded.shareToken ?? '',
          rooms: syncedRooms,
        });
        if (navigateToFieldEstimator) {
          setRoute(
            proposal.docType === DocumentType.PROPOSAL ? 'proposal_builder' : 'estimator'
          );
        }
        showSnackbar(`Loaded ${documentTypeTitle(proposal.docType)}: ${proposal.project}`);
      } catch {
        showSnackbar('Could not open saved document.');
      }
    },
    [priceBook, setRoute, showSnackbar]
  );

  const deleteSavedProposal = useCallback(
    (id: number) => {
      if (isVerifiedContractor && !isContractorAdmin) {
        showSnackbar('Only a Contractor Administrator can delete saved documents.');
        return;
      }
      setSavedProposals((prev) => prev.filter((p) => p.id !== id));
      setDraft((prev) => (prev.id === id ? { ...prev, id: null } : prev));
      if (isContractorAdmin && user) {
        void deleteEstimateFromCloud(activeTenantId, id);
      }
      showSnackbar('Deleted saved document');
    },
    [isVerifiedContractor, isContractorAdmin, user, activeTenantId, showSnackbar]
  );

  const updateSavedProposalStatus = useCallback(
    (id: number, status: ProposalStatus) => {
      const shouldLockSnapshots =
        status === ProposalStatus.SENT || status === ProposalStatus.APPROVED;
      setSavedProposals((prev) =>
        prev.map((p) => {
          if (p.id !== id) return p;
          let payloadJson = p.payloadJson;
          try {
            const decoded = decodeEstimateDraftJson(p.payloadJson);
            const nextDraft: EstimateDraft = { ...decoded, proposalStatus: status };
            const snapshotted = shouldLockSnapshots
              ? snapshotEstimateDescriptions(nextDraft, priceBook, { lockSnapshot: true }).draft
              : nextDraft;
            payloadJson = encodeEstimateDraftJson(snapshotted);
          } catch {
            // keep existing payload
          }
          return { ...p, status, payloadJson };
        })
      );
      setDraft((prev) => {
        if (prev.id !== id) return prev;
        const nextDraft: EstimateDraft = { ...prev, proposalStatus: status };
        return shouldLockSnapshots
          ? snapshotEstimateDescriptions(nextDraft, priceBook, { lockSnapshot: true }).draft
          : nextDraft;
      });
      if (isVerifiedContractor && user) {
        void updateEstimateStatusInCloud(activeTenantId, id, status);
      }
      showSnackbar(
        shouldLockSnapshots
          ? `Updated status to ${status.toUpperCase()} · Service descriptions locked`
          : `Updated status to ${status.toUpperCase()}`
      );
    },
    [isVerifiedContractor, user, activeTenantId, priceBook, showSnackbar]
  );

  const attachShareToken = useCallback(
    (id: number, shareToken: string) => {
      setSavedProposals((prev) =>
        prev.map((p) => {
          if (p.id !== id) return p;
          let payloadJson = p.payloadJson;
          try {
            const decoded = decodeEstimateDraftJson(p.payloadJson);
            payloadJson = encodeEstimateDraftJson({ ...decoded, shareToken });
          } catch {
            // keep existing payload
          }
          return { ...p, shareToken, payloadJson };
        })
      );
      setDraft((prev) => (prev.id === id ? { ...prev, shareToken } : prev));
      if (isVerifiedContractor && user) {
        void updateEstimateShareTokenInCloud(activeTenantId, id, shareToken);
      }
    },
    [isVerifiedContractor, user, activeTenantId]
  );

  const convertEstimateToProposal = useCallback(
    (proposal: SavedProposal, navigateToFieldEstimator = true) => {
      try {
        const decoded = decodeEstimateDraftJson(proposal.payloadJson);
        const nextId =
          savedProposals.reduce((maxId, p) => Math.max(maxId, p.id), 0) + 1;
        const baseConverted: EstimateDraft = {
          ...decoded,
          id: nextId,
          docType: DocumentType.PROPOSAL,
          proposalStatus: ProposalStatus.DRAFT,
          validUntil:
            decoded.validUntil || plusDaysIsoDate(settings.defaultProposalValidDays),
          depositPercentText:
            decoded.depositPercentText ||
            EstimatorEngine.formatQty(settings.defaultProposalDepositPct),
          termsText: decoded.termsText || settings.defaultProposalTerms,
        };
        const converted = snapshotEstimateDescriptions(baseConverted, priceBook, {
          lockSnapshot: false,
        }).draft;
        const targetTakeoff = EstimatorEngine.computeTakeoff(
          converted.rooms,
          priceBook,
          converted.manualMaterials,
          Math.max(0, parseFloat(converted.discountText) || 0),
          Math.max(0, parseFloat(converted.taxText) || 0),
          settings
        );
        const record: SavedProposal = {
          id: nextId,
          docType: DocumentType.PROPOSAL,
          status: ProposalStatus.DRAFT,
          customer: converted.customer.trim() || 'Unnamed Customer',
          project: converted.project.trim() || 'Untitled Project',
          date: converted.date || todayIsoDate(),
          total: proposal.total,
          savedAt: new Date().toLocaleString(),
          payloadJson: encodeEstimateDraftJson(converted),
          laborTotal: targetTakeoff.jobCost,
          materialsTotal: Math.max(0, targetTakeoff.serviceTotal - targetTakeoff.jobCost),
          estimatedHours:
            settings.defaultHourlyRate > 0
              ? Math.round((targetTakeoff.jobCost / settings.defaultHourlyRate) * 10) / 10
              : 0,
          revisionNotes: converted.revisionNotes ?? '',
        };
        setSavedProposals((prev) => [record, ...prev]);
        setDraft(converted);
        if (isVerifiedContractor && user) {
          void upsertEstimateToCloud(activeTenantId, user.uid, converted, record, targetTakeoff);
        }
        if (navigateToFieldEstimator) {
          setRoute('proposal_builder');
        }
        showSnackbar(`Converted estimate to Proposal #${nextId}`);
      } catch {
        showSnackbar('Could not convert estimate to proposal.');
      }
    },
    [
      savedProposals,
      settings,
      priceBook,
      isVerifiedContractor,
      user,
      activeTenantId,
      setRoute,
      showSnackbar,
    ]
  );

  // Print & PDF Preview
  const resolveCustomerForDraft = useCallback(
    (targetDraft: EstimateDraft): Customer | null => {
      if (targetDraft.customerId != null) {
        const byId = customers.find((c) => c.id === targetDraft.customerId);
        if (byId) return byId;
      }
      const name = targetDraft.customer.trim().toLowerCase();
      if (!name) return null;
      return customers.find((c) => c.name.trim().toLowerCase() === name) ?? null;
    },
    [customers]
  );

  const openPdfPreview = useCallback(
    (docDraft?: EstimateDraft, docCustomer?: Customer | null) => {
      const target = docDraft ?? draft;
      const discount = Math.max(0, parseFloat(target.discountText) || 0);
      const tax = Math.max(0, parseFloat(target.taxText) || 0);
      const targetTakeoff =
        target === draft
          ? takeoff
          : EstimatorEngine.computeTakeoff(
              target.rooms,
              priceBook,
              target.manualMaterials,
              discount,
              tax,
              settings
            );
      const cust = docCustomer !== undefined ? docCustomer : resolveCustomerForDraft(target);
      const report = buildEstimateHtmlWithReport(
        target,
        targetTakeoff,
        priceBook,
        settings,
        cust,
        { showOwnerWarnings: true }
      );
      setPdfPreviewTitle(
        `${documentTypeTitle(target.docType)} — ${target.project.trim() || target.customer.trim() || 'Draft'}`
      );
      setPdfPreviewWarnings(report.warnings);
      setPdfPreviewDownloadUrl(target.generatedPdfUrl ?? null);
      setPdfPreviewFilename(null);
      setPdfPreviewDraftSnapshot(target);
      setPdfPreviewCustomerSnapshot(cust);
      setPdfPreviewHtml(report.html);
      if (report.warnings.length > 0) {
        showSnackbar(
          `PDF Preview generated with ${report.warnings.length} service description warning${report.warnings.length === 1 ? '' : 's'}.`
        );
      }
    },
    [draft, takeoff, priceBook, settings, resolveCustomerForDraft, showSnackbar]
  );

  const generateAndStoreEstimatePdf = useCallback(
    async (docDraft?: EstimateDraft, docCustomer?: Customer | null) => {
      const target = docDraft ?? pdfPreviewDraftSnapshot ?? draft;
      const cust =
        docCustomer !== undefined
          ? docCustomer
          : pdfPreviewCustomerSnapshot ?? resolveCustomerForDraft(target);
      const estimateId = target.id != null ? String(target.id) : `draft_${Date.now()}`;
      setIsGeneratingPdf(true);
      try {
        const response = await fetch(
          `/api/estimates/${encodeURIComponent(estimateId)}/pdf`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              draft: target,
              customer: cust,
              settings,
              priceBook,
              showOwnerWarningsInHtml: true,
            }),
          }
        );
        const data = (await response.json()) as {
          ok?: boolean;
          error?: string;
          pdfId?: string;
          pdfRef?: string;
          pdfUrl?: string;
          htmlUrl?: string;
          filename?: string;
          generatedAt?: string;
          warnings?: string[];
        };
        if (!response.ok || !data.ok || !data.pdfId || !data.pdfUrl || !data.pdfRef) {
          throw new Error(data.error || 'Failed to generate estimate PDF.');
        }

        const warnings = Array.isArray(data.warnings) ? data.warnings : [];
        setPdfPreviewWarnings(warnings);
        setPdfPreviewDownloadUrl(data.pdfUrl);
        setPdfPreviewFilename(data.filename ?? `${estimateId}.pdf`);

        // Persist PDF reference onto active draft & saved proposal if matched
        if (target.id != null) {
          setDraft((prev) =>
            prev.id === target.id
              ? {
                  ...prev,
                  generatedPdfId: data.pdfId,
                  generatedPdfUrl: data.pdfUrl,
                  generatedPdfRef: data.pdfRef,
                  generatedPdfAt: data.generatedAt,
                }
              : prev
          );
          setSavedProposals((prev) =>
            prev.map((p) =>
              p.id === target.id
                ? {
                    ...p,
                    generatedPdfId: data.pdfId,
                    generatedPdfUrl: data.pdfUrl,
                    generatedPdfRef: data.pdfRef,
                    generatedPdfAt: data.generatedAt,
                  }
                : p
            )
          );
        }

        showSnackbar(
          warnings.length > 0
            ? `Stored PDF ${data.filename ?? ''} (${warnings.length} description warning${warnings.length === 1 ? '' : 's'})`
            : `Generated & stored official PDF (${data.filename ?? 'Ready'})`
        );

        return {
          pdfId: data.pdfId,
          pdfRef: data.pdfRef,
          pdfUrl: data.pdfUrl,
          htmlUrl: data.htmlUrl ?? '',
          filename: data.filename ?? `${estimateId}.pdf`,
          warnings,
        };
      } catch (err) {
        showSnackbar(
          err instanceof Error ? err.message : 'Unable to generate PDF on backend.'
        );
        return null;
      } finally {
        setIsGeneratingPdf(false);
      }
    },
    [
      draft,
      pdfPreviewDraftSnapshot,
      pdfPreviewCustomerSnapshot,
      priceBook,
      settings,
      resolveCustomerForDraft,
      showSnackbar,
    ]
  );

  const closePdfPreview = useCallback(() => {
    setPdfPreviewHtml(null);
    setPdfPreviewWarnings([]);
    setPdfPreviewDownloadUrl(null);
    setPdfPreviewFilename(null);
    setPdfPreviewDraftSnapshot(null);
    setPdfPreviewCustomerSnapshot(null);
  }, []);

  const printDocument = useCallback(
    (docDraft?: EstimateDraft, docCustomer?: Customer | null) => {
      const target = docDraft ?? draft;
      const discount = Math.max(0, parseFloat(target.discountText) || 0);
      const tax = Math.max(0, parseFloat(target.taxText) || 0);
      const targetTakeoff =
        target === draft
          ? takeoff
          : EstimatorEngine.computeTakeoff(
              target.rooms,
              priceBook,
              target.manualMaterials,
              discount,
              tax,
              settings
            );
      const cust = docCustomer !== undefined ? docCustomer : resolveCustomerForDraft(target);
      const html = buildEstimateHtml(target, targetTakeoff, priceBook, settings, cust);
      printHtmlViaHiddenIframe(html);
    },
    [draft, takeoff, priceBook, settings, resolveCustomerForDraft]
  );

  const printSavedProposal = useCallback(
    (proposal: SavedProposal) => {
      try {
        const decoded = decodeEstimateDraftJson(proposal.payloadJson);
        openPdfPreview({
          ...decoded,
          id: proposal.id,
          docType: proposal.docType,
          proposalStatus: proposal.status,
          generatedPdfId: proposal.generatedPdfId ?? decoded.generatedPdfId,
          generatedPdfUrl: proposal.generatedPdfUrl ?? decoded.generatedPdfUrl,
          generatedPdfRef: proposal.generatedPdfRef ?? decoded.generatedPdfRef,
          generatedPdfAt: proposal.generatedPdfAt ?? decoded.generatedPdfAt,
        });
      } catch {
        showSnackbar('Could not build PDF for saved document.');
      }
    },
    [openPdfPreview, showSnackbar]
  );

  // Customers
  const saveCustomer = useCallback(
    (input: Omit<Customer, 'id' | 'createdAt'> & { id?: number }) => {
      const existing = input.id != null ? customers.find((c) => c.id === input.id) : null;
      const nextId =
        existing?.id ??
        (customers.reduce((maxId, c) => Math.max(maxId, c.id), 0) + 1);
      const record: Customer = {
        id: nextId,
        name: input.name.trim(),
        company: input.company.trim(),
        phone: input.phone.trim(),
        email: input.email.trim(),
        address: input.address.trim(),
        notes: input.notes.trim(),
        createdAt: existing?.createdAt ?? todayIsoDate(),
      };
      setCustomers((prev) =>
        existing
          ? prev.map((c) => (c.id === nextId ? record : c))
          : [record, ...prev]
      );
      if (isVerifiedContractor && user) {
        void upsertCustomerToCloud(activeTenantId, user.uid, record);
      }
      showSnackbar(existing ? `Updated customer ${record.name}` : `Added customer ${record.name}`);
      return record;
    },
    [customers, isVerifiedContractor, user, activeTenantId, showSnackbar]
  );

  const deleteCustomer = useCallback(
    (id: number) => {
      if (isVerifiedContractor && !isContractorAdmin) {
        showSnackbar('Only a Contractor Administrator can delete customers.');
        return;
      }
      setCustomers((prev) => prev.filter((c) => c.id !== id));
      setDraft((prev) => (prev.customerId === id ? { ...prev, customerId: null } : prev));
      if (isContractorAdmin && user) {
        void deleteCustomerFromCloud(activeTenantId, id);
      }
      showSnackbar('Deleted customer');
    },
    [isVerifiedContractor, isContractorAdmin, user, activeTenantId, showSnackbar]
  );

  const startEstimateFromLead = useCallback(
    (lead: {
      name: string;
      email: string;
      phone: string;
      address: string;
      serviceType: string;
      scopeDescription: string;
      measurementsSummary?: string;
      projectDescription?: string;
      additionalNotes?: string;
      projectCondition?: string;
      renovationProjectType?: string;
      estimatedSqFt?: number;
      ballparkLow?: number;
      ballparkHigh?: number;
      isPreliminaryEstimate?: boolean;
    }) => {
      const existingCustomer = customers.find(
        (c) =>
          (lead.email && c.email.toLowerCase() === lead.email.toLowerCase()) ||
          c.name.toLowerCase() === lead.name.toLowerCase()
      );
      const customerRecord =
        existingCustomer ??
        saveCustomer({
          name: lead.name,
          company: '',
          phone: lead.phone,
          email: lead.email,
          address: lead.address,
          notes: `Website quote request (${lead.serviceType}): ${lead.scopeDescription}`,
        });
      const next = createInitialDraft(settings, DocumentType.ESTIMATE);
      next.customerId = customerRecord.id;
      next.customer = customerRecord.name;
      next.project = `${lead.serviceType} — ${lead.name}`;
      const noteLines = [
        'PRELIMINARY CUSTOMER ESTIMATE — PENDING CONTRACTOR REVIEW',
        `Service Category: ${lead.serviceType}`,
      ];
      if (lead.renovationProjectType) {
        noteLines.push(`Renovation Type: ${lead.renovationProjectType}`);
      }
      if (lead.projectCondition) {
        noteLines.push(`Reported Conditions: ${lead.projectCondition}`);
      }
      if (lead.measurementsSummary) {
        noteLines.push(`Customer Measurements: ${lead.measurementsSummary}`);
      }
      if (lead.ballparkLow != null && lead.ballparkHigh != null) {
        const cur = settings.currencySymbol || '$';
        noteLines.push(
          `Preliminary Customer Range: ${EstimatorEngine.formatMoney(lead.ballparkLow, cur)} – ${EstimatorEngine.formatMoney(lead.ballparkHigh, cur)}`
        );
      }
      if (lead.projectDescription) {
        noteLines.push(`Project Description: ${lead.projectDescription}`);
      }
      if (lead.additionalNotes) {
        noteLines.push(`Customer Notes: ${lead.additionalNotes}`);
      }
      noteLines.push(`Submitted Scope Summary: ${lead.scopeDescription}`);
      next.revisionNotes = noteLines.join('\n');
      const savedRecord = saveCurrentDocument(next);
      showSnackbar(`Converted lead to draft estimate for ${customerRecord.name}`);
      return { customerRecord, savedRecord };
    },
    [customers, saveCustomer, saveCurrentDocument, settings, showSnackbar]
  );

  // Helper to sync workspaceSettings/main (settings + categories + timeframes) to Cloud
  const syncWorkspaceSettingsDoc = useCallback(
    async (
      nextSettings: AppSettings,
      nextCategories: CategoryMeta[],
      nextTimeframes: TimeframeBenchmark[]
    ): Promise<boolean> => {
      if (!isContractorAdmin || !user) return true;
      pendingSettingsWritesRef.current += 1;
      setCloudSyncState('syncing');
      try {
        await upsertWorkspaceSettingsToCloud(
          activeTenantId,
          user.uid,
          nextSettings,
          nextCategories,
          nextTimeframes
        );
        setCloudSyncState('synced');
        return true;
      } catch (err) {
        setCloudSyncState('local');
        const msg =
          err instanceof Error && err.message
            ? err.message
            : 'Saved locally, but Cloud sync failed. Check connection or image sizes and try again.';
        showSnackbar(msg);
        return false;
      } finally {
        pendingSettingsWritesRef.current = Math.max(0, pendingSettingsWritesRef.current - 1);
      }
    },
    [isContractorAdmin, user, activeTenantId, showSnackbar]
  );

  // Price Book operations
  const addCategory = useCallback(
    (name: string, description: string) => {
      const clean = name.trim();
      if (!clean) return;
      if (categories.some((c) => c.name.toLowerCase() === clean.toLowerCase())) {
        showSnackbar(`Category "${clean}" already exists.`);
        return;
      }
      const nextNames = sortCategoryNames([...categories.map((c) => c.name), clean]);
      const descMap = new Map(categories.map((c) => [c.name, c.description]));
      descMap.set(clean, description.trim());
      const nextCats = nextNames.map((n) => ({ name: n, description: descMap.get(n) ?? '' }));
      setCategories(nextCats);
      void syncWorkspaceSettingsDoc(settingsRef.current, nextCats, timeframesRef.current);
      showSnackbar(`Added category "${clean}"`);
    },
    [categories, showSnackbar, syncWorkspaceSettingsDoc]
  );

  const renameCategory = useCallback(
    (oldName: string, newName: string) => {
      const clean = newName.trim();
      if (!clean || clean === oldName) return;
      setPriceBook((prev) =>
        prev.map((it) => (it.category === oldName ? { ...it, category: clean } : it))
      );
      const descMap = new Map(categoriesRef.current.map((c) => [c.name, c.description]));
      const oldDesc = descMap.get(oldName) ?? '';
      descMap.delete(oldName);
      descMap.set(clean, oldDesc);
      const nextCats = sortCategoryNames(Array.from(descMap.keys())).map((n) => ({
        name: n,
        description: descMap.get(n) ?? '',
      }));
      setCategories(nextCats);
      void syncWorkspaceSettingsDoc(settingsRef.current, nextCats, timeframesRef.current);
      if (pbCategoryFilter === oldName) setPbCategoryFilter(clean);
      showSnackbar(`Renamed category to "${clean}"`);
    },
    [pbCategoryFilter, showSnackbar, syncWorkspaceSettingsDoc]
  );

  const updateCategoryDescription = useCallback(
    (name: string, description: string) => {
      const nextCats = categoriesRef.current.map((c) =>
        c.name === name ? { ...c, description: description.trim() } : c
      );
      setCategories(nextCats);
      void syncWorkspaceSettingsDoc(settingsRef.current, nextCats, timeframesRef.current);
      showSnackbar(`Updated description for ${name}`);
    },
    [showSnackbar, syncWorkspaceSettingsDoc]
  );

  const deleteCategory = useCallback(
    (name: string) => {
      setPriceBook((prev) => prev.filter((it) => it.category !== name));
      const nextCats = categoriesRef.current.filter((c) => c.name !== name);
      setCategories(nextCats);
      void syncWorkspaceSettingsDoc(settingsRef.current, nextCats, timeframesRef.current);
      if (pbCategoryFilter === name) setPbCategoryFilter(PriceBookConstants.FILTER_ALL);
      showSnackbar(`Removed service category "${name}"`);
    },
    [pbCategoryFilter, showSnackbar, syncWorkspaceSettingsDoc]
  );

  const bulkUpdateCategory = useCallback(
    (
      category: string,
      patch: {
        unit?: string;
        measurementBasis?: string;
        hourlyRate?: number | null;
        laborRate?: number | null;
        benchmarkUnitPrice?: number | null;
        lowUnitPrice?: number | null;
        highUnitPrice?: number | null;
        estimatedCompletionHours?: number | null;
        marketSection?: string;
      }
    ) => {
      setPriceBook((prev) =>
        prev.map((it) => {
          if (it.category !== category) return it;
          const nextUnit = patch.unit ? patch.unit.toUpperCase() : it.unit;
          const nextHourly =
            patch.hourlyRate != null ? patch.hourlyRate : it.hourlyRate;
          const nextLabor =
            patch.laborRate != null ? patch.laborRate : it.laborRate;
          const nextEstHrs =
            patch.estimatedCompletionHours != null
              ? patch.estimatedCompletionHours
              : it.estimatedCompletionHours;
          let nextBench =
            patch.benchmarkUnitPrice != null
              ? patch.benchmarkUnitPrice
              : it.benchmarkUnitPrice;
          if (nextUnit === 'HR' && patch.benchmarkUnitPrice == null && (patch.hourlyRate != null || patch.estimatedCompletionHours != null || patch.unit === 'HR')) {
            nextBench = EstimatorEngine.round2(nextHourly * nextEstHrs);
          }
          return {
            ...it,
            unit: nextUnit,
            measurementBasis: patch.measurementBasis || it.measurementBasis,
            hourlyRate: nextHourly,
            laborRate: nextLabor,
            estimatedCompletionHours: nextEstHrs,
            benchmarkUnitPrice: nextBench,
            lowUnitPrice:
              patch.lowUnitPrice != null ? patch.lowUnitPrice : it.lowUnitPrice,
            highUnitPrice:
              patch.highUnitPrice != null ? patch.highUnitPrice : it.highUnitPrice,
            marketSection: patch.marketSection || it.marketSection,
          };
        })
      );
      showSnackbar(`Applied bulk updates to ${category}`);
    },
    [showSnackbar]
  );

  const addPriceBookItem = useCallback(
    (item: Omit<PriceBookItem, 'id'>) => {
      if (isVerifiedContractor && !canEditPriceBook) {
        showSnackbar('Price Book editing requires Contractor Administrator permission.');
        return;
      }
      const nextId = priceBook.reduce((m, it) => Math.max(m, it.id), 0) + 1;
      const newItem: PriceBookItem = { ...item, id: nextId };
      setPriceBook((prev) => [...prev, newItem]);
      if (!categories.some((c) => c.name === item.category)) {
        addCategory(item.category, '');
      }
      if (canEditPriceBook && user) {
        void upsertPriceBookOverrideToCloud(activeTenantId, user.uid, newItem, false);
      }
      showSnackbar(`Added "${item.item}" to ${item.category}`);
    },
    [
      priceBook,
      categories,
      addCategory,
      isVerifiedContractor,
      canEditPriceBook,
      user,
      activeTenantId,
      showSnackbar,
    ]
  );

  const updatePriceBookItem = useCallback(
    (updated: PriceBookItem) => {
      if (isVerifiedContractor && !canEditPriceBook) {
        showSnackbar('Price Book editing requires Contractor Administrator permission.');
        return;
      }
      setPriceBook((prev) => prev.map((it) => (it.id === updated.id ? updated : it)));
      if (canEditPriceBook && user) {
        void upsertPriceBookOverrideToCloud(activeTenantId, user.uid, updated, false);
      }
    },
    [isVerifiedContractor, canEditPriceBook, user, activeTenantId, showSnackbar]
  );

  const deletePriceBookItem = useCallback(
    (id: number) => {
      if (isVerifiedContractor && !canEditPriceBook) {
        showSnackbar('Price Book editing requires Contractor Administrator permission.');
        return;
      }
      const target = priceBook.find((it) => it.id === id);
      setPriceBook((prev) => prev.filter((it) => it.id !== id));
      if (canEditPriceBook && user && target) {
        void upsertPriceBookOverrideToCloud(activeTenantId, user.uid, target, true);
      }
      showSnackbar('Removed Price Book item');
    },
    [priceBook, isVerifiedContractor, canEditPriceBook, user, activeTenantId, showSnackbar]
  );

  const exportPriceBookJson = useCallback(
    () => encodePriceBookBackupJson(priceBook, categories, timeframes),
    [priceBook, categories, timeframes]
  );

  const importPriceBookJson = useCallback(
    (jsonStr: string) => {
      if (isVerifiedContractor && !canEditPriceBook) {
        showSnackbar('Price Book import requires Owner / Administrator permission.');
        return;
      }
      const decoded = decodePriceBookBackupJson(jsonStr);
      const linked = linkMasterDescriptionsToPriceBook(decoded.items, undefined, {
        preserveOwnerEdits: true,
      });
      setPriceBook(linked.items);
      setCategories(decoded.categories);
      if (decoded.timeframes) setTimeframes(decoded.timeframes);
      showSnackbar(
        `Imported ${linked.items.length} Price Book items (${linked.audit.descriptionsConnectedCount} descriptions linked)`
      );
    },
    [isVerifiedContractor, canEditPriceBook, showSnackbar]
  );

  const resetPriceBookToSeed = useCallback(() => {
    if (isVerifiedContractor && !canEditPriceBook) {
      showSnackbar('Price Book reset requires Owner / Administrator permission.');
      return;
    }
    const seed = loadSeedPriceBook();
    setPriceBook(seed.items);
    setCategories(seed.categories);
    setTimeframes(loadSeedTimeframes());
    showSnackbar('Restored default THDR Price Book & Timeframes (300 descriptions linked)');
  }, [isVerifiedContractor, canEditPriceBook, showSnackbar]);

  const relinkMasterDescriptions = useCallback(
    (preserveOwnerEdits = true) => {
      if (isVerifiedContractor && !canEditPriceBook) {
        showSnackbar('Re-linking Master JSON descriptions requires Owner / Administrator permission.');
        return;
      }
      const result = linkMasterDescriptionsToPriceBook(priceBook, undefined, {
        preserveOwnerEdits,
      });
      setPriceBook(result.items);
      showSnackbar(
        `Linked ${result.audit.descriptionsConnectedCount}/${result.audit.totalPriceBookServices} Master JSON descriptions (approved pricing preserved)`
      );
    },
    [priceBook, isVerifiedContractor, canEditPriceBook, showSnackbar]
  );

  // Timeframes
  const addTimeframe = useCallback(
    (tf: Omit<TimeframeBenchmark, 'id'>) => {
      const nextId = timeframesRef.current.reduce((m, t) => Math.max(m, t.id), 0) + 1;
      const nextTfs = [...timeframesRef.current, { ...tf, id: nextId }];
      setTimeframes(nextTfs);
      void syncWorkspaceSettingsDoc(settingsRef.current, categoriesRef.current, nextTfs);
      showSnackbar(`Added timeframe "${tf.projectType}"`);
    },
    [showSnackbar, syncWorkspaceSettingsDoc]
  );

  const updateTimeframe = useCallback(
    (tf: TimeframeBenchmark) => {
      const nextTfs = timeframesRef.current.map((t) => (t.id === tf.id ? tf : t));
      setTimeframes(nextTfs);
      void syncWorkspaceSettingsDoc(settingsRef.current, categoriesRef.current, nextTfs);
      showSnackbar(`Updated timeframe "${tf.projectType}"`);
    },
    [showSnackbar, syncWorkspaceSettingsDoc]
  );

  const deleteTimeframe = useCallback(
    (id: number) => {
      const nextTfs = timeframesRef.current.filter((t) => t.id !== id);
      setTimeframes(nextTfs);
      void syncWorkspaceSettingsDoc(settingsRef.current, categoriesRef.current, nextTfs);
      showSnackbar('Deleted timeframe benchmark');
    },
    [showSnackbar, syncWorkspaceSettingsDoc]
  );

  // Material Calculators
  const runMaterialCalculator = useCallback(
    (kind: MaterialCalcKind, p1 = 0, p2 = 0, p3 = 0, p4 = 0) => {
      const res = EstimatorEngine.calculateMaterialTool(kind, p1, p2, p3, p4);
      if (res.ok === false) {
        showSnackbar(res.error);
        return;
      }
      setCalcResults((prev) => {
        const prefix = res.rows[0]?.key.split('::')[0] ?? '';
        const filtered = prev.filter((r) => !r.key.startsWith(`${prefix}::`));
        return [...res.rows, ...filtered];
      });
      showSnackbar('Calculated materials — see results below');
    },
    [showSnackbar]
  );

  const addCalcResultsToMaterials = useCallback(() => {
    if (calcResults.length === 0) return;
    setDraft((prev) => {
      const next = { ...prev.manualMaterials };
      for (const r of calcResults) {
        if (r.qty > 0 && r.unit !== '%') {
          const label = `${r.name} (${r.unit})`;
          next[label] = (next[label] ?? 0) + r.qty;
        }
      }
      return { ...prev, manualMaterials: next };
    });
    showSnackbar('Added calculator results to project materials');
  }, [calcResults, showSnackbar]);

  const clearCalcResults = useCallback(() => {
    setCalcResults([]);
    showSnackbar('Cleared calculator results');
  }, [showSnackbar]);

  // Settings & Customizations
  const saveSettings = useCallback(
    async (next: AppSettings, options?: { silent?: boolean }): Promise<boolean> => {
      if (isVerifiedContractor && !isContractorAdmin) {
        showSnackbar('Workspace settings require Contractor Administrator permission.');
        return false;
      }
      settingsRef.current = next;
      setSettings(next);
      writeStorage(`${tenantPrefix}settings`, next);
      writeStorage(STORAGE_KEYS.settings, next);

      const synced = await syncWorkspaceSettingsDoc(
        next,
        categoriesRef.current,
        timeframesRef.current
      );
      if (synced && !options?.silent) {
        showSnackbar(
          isContractorAdmin && user
            ? 'Settings & customizations saved to Cloud'
            : 'Settings & customizations saved'
        );
      }
      return synced;
    },
    [
      isVerifiedContractor,
      isContractorAdmin,
      user,
      tenantPrefix,
      syncWorkspaceSettingsDoc,
      showSnackbar,
    ]
  );

  const resetSettingsToDefaults = useCallback(async (): Promise<boolean> => {
    if (isVerifiedContractor && !isContractorAdmin) {
      showSnackbar('Workspace settings require Contractor Administrator permission.');
      return false;
    }
    const ok = await saveSettings(DEFAULT_APP_SETTINGS, { silent: true });
    if (ok) {
      showSnackbar('Restored default workspace settings');
    }
    return ok;
  }, [isVerifiedContractor, isContractorAdmin, saveSettings, showSnackbar]);

  const syncLocalDataToCloud = useCallback(async () => {
    if (!isVerifiedContractor || !user) {
      showSnackbar('Sign in with Google first to sync local records to Cloud.');
      return;
    }
    setCloudSyncState('syncing');
    try {
      if (isContractorAdmin) {
        await upsertWorkspaceSettingsToCloud(
          activeTenantId,
          user.uid,
          settingsRef.current,
          categoriesRef.current,
          timeframesRef.current
        );
      }
      for (const c of customers) {
        await upsertCustomerToCloud(activeTenantId, user.uid, c);
      }
      for (const p of savedProposals) {
        try {
          const decoded = decodeEstimateDraftJson(p.payloadJson);
          const t = EstimatorEngine.computeTakeoff(
            decoded.rooms,
            priceBook,
            decoded.manualMaterials,
            Math.max(0, parseFloat(decoded.discountText) || 0),
            Math.max(0, parseFloat(decoded.taxText) || 0),
            settingsRef.current
          );
          await upsertEstimateToCloud(activeTenantId, user.uid, decoded, p, t);
        } catch {
          // skip malformed legacy payload
        }
      }
      setCloudSyncState('synced');
      showSnackbar('Synced local estimates, customers, and settings to Firebase Cloud');
    } catch (err) {
      setCloudSyncState('local');
      showSnackbar(
        err instanceof Error ? err.message : 'Cloud sync encountered an error. Please retry.'
      );
    }
  }, [
    isVerifiedContractor,
    isContractorAdmin,
    user,
    activeTenantId,
    customers,
    savedProposals,
    priceBook,
    showSnackbar,
  ]);

  const saveCustomColorScheme = useCallback(
    async (scheme: CustomColorScheme, applyNow = true): Promise<boolean> => {
      const clean = sanitizeCustomColorScheme(scheme);
      const prev = settingsRef.current;
      const exists = prev.customColorSchemes.some((s) => s.id === clean.id);
      const list = exists
        ? prev.customColorSchemes.map((s) => (s.id === clean.id ? clean : s))
        : [clean, ...prev.customColorSchemes];
      const next: AppSettings = {
        ...prev,
        customColorSchemes: list,
        activeCustomSchemeId: applyNow ? clean.id : prev.activeCustomSchemeId,
      };
      const ok = await saveSettings(next, { silent: true });
      if (ok) {
        showSnackbar(`Saved color scheme "${clean.name}"`);
      }
      return ok;
    },
    [saveSettings, showSnackbar]
  );

  const deleteCustomColorScheme = useCallback(
    async (schemeId: string): Promise<boolean> => {
      const prev = settingsRef.current;
      const next: AppSettings = {
        ...prev,
        customColorSchemes: prev.customColorSchemes.filter((s) => s.id !== schemeId),
        activeCustomSchemeId:
          prev.activeCustomSchemeId === schemeId ? '' : prev.activeCustomSchemeId,
      };
      const ok = await saveSettings(next, { silent: true });
      if (ok) {
        showSnackbar('Deleted custom color scheme');
      }
      return ok;
    },
    [saveSettings, showSnackbar]
  );

  const exportSettingsJson = useCallback(
    () =>
      JSON.stringify(
        {
          version: 1,
          exportedAt: new Date().toISOString(),
          settings,
        },
        null,
        2
      ),
    [settings]
  );

  const importSettingsJson = useCallback(
    async (jsonStr: string): Promise<boolean> => {
      const parsed = JSON.parse(jsonStr);
      const rawSettings = parsed?.settings ?? parsed;
      const merged = mergeLoadedSettings(rawSettings);
      const ok = await saveSettings(merged, { silent: true });
      if (ok) {
        showSnackbar('Restored settings & custom branding backup');
      }
      return ok;
    },
    [saveSettings, showSnackbar]
  );

  const refreshAppState = useCallback(async () => {
    setDraft((prev) => ({
      ...prev,
      rooms: prev.rooms.map((r) => EstimatorEngine.syncRoomServiceSelections(r, priceBook)),
    }));

    if (isVerifiedContractor && user) {
      setCloudSyncState('syncing');
      try {
        const [cloudWorkspace] = await Promise.all([
          fetchWorkspaceSettingsFromCloud(activeTenantId),
          refreshPublicProfile(),
        ]);
        if (cloudWorkspace?.settings) {
          const merged = mergeLoadedSettings(cloudWorkspace.settings);
          settingsRef.current = merged;
          setSettings(merged);
          writeStorage(`${tenantPrefix}settings`, merged);
          writeStorage(STORAGE_KEYS.settings, merged);
        }
        if (cloudWorkspace?.categories && cloudWorkspace.categories.length > 0) {
          setCategories(cloudWorkspace.categories);
        }
        if (cloudWorkspace?.timeframes && cloudWorkspace.timeframes.length > 0) {
          setTimeframes(cloudWorkspace.timeframes);
        }
        setCloudSyncState('synced');
        showSnackbar('Refreshed settings, branding, and active rates from Cloud');
        return;
      } catch {
        setCloudSyncState('local');
        showSnackbar('Could not reach Cloud — refreshed local workspace & active rates');
        return;
      }
    }

    const localSaved =
      readStorage<Partial<AppSettings>>(`${tenantPrefix}settings`) ??
      readStorage<Partial<AppSettings>>(STORAGE_KEYS.settings);
    if (localSaved) {
      setSettings(mergeLoadedSettings(localSaved));
    }
    await refreshPublicProfile().catch(() => null);
    showSnackbar('Refreshed workspace settings & synced active rates');
  }, [
    priceBook,
    isVerifiedContractor,
    user,
    activeTenantId,
    tenantPrefix,
    refreshPublicProfile,
    showSnackbar,
  ]);

  const value: EstimatorContextValue = {
    route,
    setRoute,
    goBack,
    canGoBack,
    priceBook,
    categories,
    timeframes,
    savedProposals,
    customers,
    settings,
    liveSettings,
    isPreviewingSettings,
    setSettingsPreview,
    palette,
    draft,
    takeoff,
    headerStatus,
    snackbar,
    showSnackbar,
    clearSnackbar,
    pdfPreviewHtml,
    pdfPreviewTitle,
    pdfPreviewWarnings,
    pdfPreviewDownloadUrl,
    pdfPreviewFilename,
    isGeneratingPdf,
    openPdfPreview,
    generateAndStoreEstimatePdf,
    closePdfPreview,
    printDocument,
    printSavedProposal,
    startNewEstimate,
    startNewProposal,
    openEstimateWorkspace,
    ensureDraftDocType,
    setDraftDocType,
    setDraftField,
    assignCustomerToDraft,
    setEstimateSide,
    addRoom,
    updateRoom,
    removeRoom,
    toggleRoomExpanded,
    toggleRoomService,
    updateRoomServiceSelection,
    resetRoomServiceQty,
    addManualMaterial,
    removeManualMaterial,
    saveCurrentDocument,
    loadSavedProposal,
    deleteSavedProposal,
    updateSavedProposalStatus,
    convertEstimateToProposal,
    attachShareToken,
    startEstimateFromLead,
    cloudSyncState,
    syncLocalDataToCloud,
    saveCustomer,
    deleteCustomer,
    pbSearch,
    setPbSearch,
    pbCategoryFilter,
    setPbCategoryFilter,
    pbViewMode,
    setPbViewMode,
    addCategory,
    renameCategory,
    updateCategoryDescription,
    deleteCategory,
    bulkUpdateCategory,
    addPriceBookItem,
    updatePriceBookItem,
    deletePriceBookItem,
    exportPriceBookJson,
    importPriceBookJson,
    resetPriceBookToSeed,
    relinkMasterDescriptions,
    addTimeframe,
    updateTimeframe,
    deleteTimeframe,
    calcResults,
    runMaterialCalculator,
    addCalcResultsToMaterials,
    clearCalcResults,
    saveSettings,
    resetSettingsToDefaults,
    saveCustomColorScheme,
    deleteCustomColorScheme,
    exportSettingsJson,
    importSettingsJson,
    refreshAppState,
  };

  return <EstimatorContext.Provider value={value}>{children}</EstimatorContext.Provider>;
};

export function useEstimator(): EstimatorContextValue {
  const ctx = useContext(EstimatorContext);
  if (!ctx) throw new Error('useEstimator must be used inside EstimatorProvider');
  return ctx;
}
