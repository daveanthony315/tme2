import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType, signInWithGoogle, signOutUser } from '../firebase';
import {
  clampNum,
  clampStr,
  ClientProposalStatus,
  CrewChecklistItem,
  CrewChecklistPriority,
  CrewChecklistRecord,
  CrewChecklistStatus,
  CrewMessageChannel,
  CrewMessageRecord,
  DEFAULT_FOUNDING_TENANT,
  DEFAULT_MASTER_TEMPLATES,
  DEFAULT_PUBLIC_PROFILE,
  DomainBindingRecord,
  emailToInviteKey,
  EmployeeRecord,
  ExpenseCategory,
  ExpenseRecord,
  FieldAppLaunchVariant,
  FieldViewportMode,
  FOUNDING_TENANT_DOMAIN,
  FOUNDING_TENANT_ID,
  GalleryPhotoRecord,
  GalleryPhotoSide,
  hostnameToDocId,
  LegacyMigrationReport,
  LicensePlanTier,
  LicenseStatus,
  makeSafeDocId,
  MasterBrandingTemplate,
  normalizeHostname,
  PLATFORM_OWNER_EMAIL,
  PlatformOwnerSection,
  PlatformRole,
  PublicProfileData,
  QuoteLeadSource,
  QuoteRequestLead,
  QuoteRequestStatus,
  RegistrationCommCategory,
  RegistrationCommRecord,
  RegistrationCommStatus,
  RegistrationLayerHealth,
  RegistrationLayerMetric,
  RegistrationLayerReport,
  SharedProposalRoomSummary,
  SharedProposalSnapshot,
  slugifyTenantId,
  SUBSCRIPTION_PLAN_CATALOG,
  SubscriptionApplicationRecord,
  SubscriptionApplicationStatus,
  SubscriptionBillingCycle,
  SubscriptionPlanTier,
  TenantInviteRecord,
  TenantMemberRecord,
  TenantMemberRole,
  TenantRecord,
  TenantRegistrationAuditRow,
  TimeEntryRecord,
  UserMembershipSummary,
  WebAdminSection,
  WorkspaceMode,
} from '../types/cloudModels';

function localKey(tenantId: string, slice: string): string {
  return `tme_v2_${tenantId}_${slice}`;
}

function readLocal<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeLocal(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage quota
  }
}

function isDedicatedFieldHost(host: string): boolean {
  const h = host.toLowerCase();
  return h.startsWith('field.') || h.startsWith('app.') || h.startsWith('crew.');
}

function isCapacitorNativePlatform(): boolean {
  try {
    const cap = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } })
      .Capacitor;
    return typeof cap?.isNativePlatform === 'function' && cap.isNativePlatform();
  } catch {
    return false;
  }
}

function isStandaloneDisplayMode(): boolean {
  try {
    return (
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true
    );
  } catch {
    return false;
  }
}

function parseInitialRouteFromUrl(): {
  mode: WorkspaceMode;
  shareId: string | null;
  tenantSlug: string | null;
  standaloneField: boolean;
  lockedToFieldHost: boolean;
  hasExplicitRoute: boolean;
  fieldVariant: FieldAppLaunchVariant;
} {
  try {
    const params = new URLSearchParams(window.location.search);
    const tenantParam = params.get('tenant');
    const tenantSlug =
      tenantParam && /^[a-z0-9-]{2,64}$/i.test(tenantParam)
        ? tenantParam.toLowerCase()
        : null;

    const host = window.location.hostname || '';
    const pathname = (window.location.pathname || '/').toLowerCase().replace(/\/+$/, '') || '/';
    const dedicatedHost = isDedicatedFieldHost(host);
    const nativeApp = isCapacitorNativePlatform();
    const installedStandalone = isStandaloneDisplayMode();
    const lockedToFieldHost = dedicatedHost || installedStandalone || nativeApp;
    const explicitStandalone =
      params.get('standalone') === '1' ||
      params.get('launch') === 'field' ||
      pathname === '/field' ||
      pathname === '/app';
    const fieldVariant: FieldAppLaunchVariant =
      params.get('variant') === 'light' ? 'employee_light' : 'full';

    if (params.get('privacy') === '1') {
      return {
        mode: 'privacy_policy',
        shareId: null,
        tenantSlug,
        standaloneField: false,
        lockedToFieldHost,
        hasExplicitRoute: true,
        fieldVariant: 'full',
      };
    }

    const propParam = params.get('proposal');
    if (propParam && /^[a-zA-Z0-9_-]{3,128}$/.test(propParam)) {
      return {
        mode: 'client_proposal',
        shareId: propParam,
        tenantSlug,
        standaloneField: false,
        lockedToFieldHost,
        hasExplicitRoute: true,
        fieldVariant: 'full',
      };
    }

    const modeParam = params.get('mode');
    if (!nativeApp && modeParam === 'owner') {
      return {
        mode: 'platform_owner',
        shareId: null,
        tenantSlug,
        standaloneField: false,
        lockedToFieldHost,
        hasExplicitRoute: true,
        fieldVariant: 'full',
      };
    }
    if (!nativeApp && modeParam === 'admin') {
      return {
        mode: 'web_admin',
        shareId: null,
        tenantSlug,
        standaloneField: false,
        lockedToFieldHost,
        hasExplicitRoute: true,
        fieldVariant: 'full',
      };
    }
    if (!nativeApp && modeParam === 'site') {
      return {
        mode: 'public_site',
        shareId: null,
        tenantSlug,
        standaloneField: false,
        lockedToFieldHost,
        hasExplicitRoute: true,
        fieldVariant: 'full',
      };
    }
    if (!nativeApp && (modeParam === 'subscribe' || pathname === '/subscribe')) {
      return {
        mode: 'subscribe',
        shareId: null,
        tenantSlug,
        standaloneField: false,
        lockedToFieldHost,
        hasExplicitRoute: true,
        fieldVariant: 'full',
      };
    }

    // Standalone Field App auto-launch via native Android shell, dedicated subdomain, installed PWA, /field path, or ?standalone=1
    if (lockedToFieldHost || explicitStandalone) {
      return {
        mode: 'field_app',
        shareId: null,
        tenantSlug,
        standaloneField: true,
        lockedToFieldHost,
        hasExplicitRoute: true,
        fieldVariant,
      };
    }

    if (modeParam === 'field') {
      return {
        mode: 'field_app',
        shareId: null,
        tenantSlug,
        standaloneField: false,
        lockedToFieldHost: false,
        hasExplicitRoute: true,
        fieldVariant,
      };
    }
  } catch {
    // ignore
  }
  return {
    mode: 'platform_owner',
    shareId: null,
    tenantSlug: null,
    standaloneField: false,
    lockedToFieldHost: false,
    hasExplicitRoute: false,
    fieldVariant: 'full',
  };
}

function isPreviewOrLocalHost(host: string): boolean {
  const h = host.toLowerCase();
  return (
    !h ||
    h === 'localhost' ||
    h === '127.0.0.1' ||
    h.endsWith('.run.app') ||
    h.endsWith('.web.app') ||
    h.endsWith('.firebaseapp.com') ||
    h.endsWith('.googleusercontent.com')
  );
}

function mapPublicProfile(data: Record<string, unknown>): PublicProfileData {
  return {
    companyName: String(data.companyName || DEFAULT_PUBLIC_PROFILE.companyName),
    tagline: String(data.tagline || DEFAULT_PUBLIC_PROFILE.tagline),
    serviceArea: String(data.serviceArea || DEFAULT_PUBLIC_PROFILE.serviceArea),
    phoneDisplay: String(data.phoneDisplay || DEFAULT_PUBLIC_PROFILE.phoneDisplay),
    emailDisplay: String(data.emailDisplay || DEFAULT_PUBLIC_PROFILE.emailDisplay),
    heroHeadline: String(data.heroHeadline || DEFAULT_PUBLIC_PROFILE.heroHeadline),
    heroSubheadline: String(data.heroSubheadline || DEFAULT_PUBLIC_PROFILE.heroSubheadline),
    squareEmblemUrl: typeof data.squareEmblemUrl === 'string' ? data.squareEmblemUrl : '',
    wideLogoUrl: typeof data.wideLogoUrl === 'string' ? data.wideLogoUrl : '',
    documentLogoUrl: typeof data.documentLogoUrl === 'string' ? data.documentLogoUrl : '',
    heroPhotoUrl: typeof data.heroPhotoUrl === 'string' ? data.heroPhotoUrl : '',
    heroFocusPosition:
      data.heroFocusPosition === 'top' || data.heroFocusPosition === 'bottom'
        ? data.heroFocusPosition
        : 'center',
    heroOverlayStrength:
      typeof data.heroOverlayStrength === 'number'
        ? clampNum(data.heroOverlayStrength, 40, 85)
        : DEFAULT_PUBLIC_PROFILE.heroOverlayStrength,
    heroBackdropMode: data.heroBackdropMode === 'solid' ? 'solid' : 'photo',
    headerLogoMode:
      data.headerLogoMode === 'wide_logo' || data.headerLogoMode === 'text_only'
        ? data.headerLogoMode
        : 'emblem_and_text',
    footerLogoMode:
      data.footerLogoMode === 'emblem_and_text' || data.footerLogoMode === 'text_only'
        ? data.footerLogoMode
        : 'wide_logo',
    renovationLowPerSqFt:
      typeof data.renovationLowPerSqFt === 'number'
        ? clampNum(data.renovationLowPerSqFt, 0, 5000)
        : DEFAULT_PUBLIC_PROFILE.renovationLowPerSqFt,
    renovationHighPerSqFt:
      typeof data.renovationHighPerSqFt === 'number'
        ? clampNum(data.renovationHighPerSqFt, 0, 5000)
        : DEFAULT_PUBLIC_PROFILE.renovationHighPerSqFt,
  };
}

export interface CloudPlatformContextValue {
  // Auth & 3-Tier RBAC
  user: User | null;
  authReady: boolean;
  isVerifiedContractor: boolean;
  platformRole: PlatformRole;
  isPlatformOwner: boolean;
  isContractorAdmin: boolean;
  isFieldUser: boolean;
  isAdmin: boolean; // true for platform_owner or contractor_admin
  canEditPriceBook: boolean;
  canViewFinancials: boolean;
  canManageBranding: boolean;
  canManageTeam: boolean;
  authBusy: boolean;
  authError: string | null;
  signIn: () => Promise<void>;
  signOut: () => Promise<void>;

  // Multi-Contractor Tenant Resolution & Management
  activeTenantId: string;
  activeTenant: TenantRecord;
  resolvedViaDomain: string | null;
  tenantResolving: boolean;
  tenants: TenantRecord[];
  domainBindings: DomainBindingRecord[];
  masterTemplates: MasterBrandingTemplate[];
  userMembership: UserMembershipSummary | null;
  allUserMemberships: UserMembershipSummary[];
  tenantMembers: TenantMemberRecord[];
  tenantInvites: TenantInviteRecord[];
  registrationComms: RegistrationCommRecord[];
  subscriptionApplications: SubscriptionApplicationRecord[];
  switchActiveTenant: (tenantId: string) => void;

  // Platform Owner Actions
  createTenant: (input: {
    companyName: string;
    slug?: string;
    primaryDomain?: string;
    planTier: LicensePlanTier;
    licenseStatus: LicenseStatus;
    seatLimit: number;
    templateId: string;
    ownerEmail?: string;
    serviceArea?: string;
    phoneDisplay?: string;
    notes?: string;
  }) => Promise<TenantRecord>;
  updateTenant: (
    tenantId: string,
    patch: Partial<
      Pick<
        TenantRecord,
        | 'companyName'
        | 'primaryDomain'
        | 'planTier'
        | 'licenseStatus'
        | 'seatLimit'
        | 'customDomainEnabled'
        | 'whiteLabelEnabled'
        | 'templateId'
        | 'renewalDate'
        | 'ownerEmail'
        | 'notes'
      >
    >
  ) => Promise<void>;
  deleteTenant: (tenantId: string) => Promise<void>;
  bindDomainToTenant: (hostname: string, tenantId: string) => Promise<void>;
  unbindDomain: (hostname: string) => Promise<void>;
  saveMasterTemplate: (template: MasterBrandingTemplate) => Promise<void>;
  deleteMasterTemplate: (templateId: string) => Promise<void>;
  applyMasterTemplateToTenant: (templateId: string, tenantId: string) => Promise<void>;
  migrateLegacyDataToFoundingTenant: () => Promise<LegacyMigrationReport>;
  runRegistrationLayerAnalysis: () => Promise<RegistrationLayerReport>;

  // Owner <-> Subscriber Registration Communications
  sendRegistrationComm: (input: {
    tenantId: string;
    category: RegistrationCommCategory;
    subject: string;
    body: string;
    recipientEmail?: string;
    status?: RegistrationCommStatus;
  }) => Promise<RegistrationCommRecord>;
  updateRegistrationCommStatus: (commId: string, status: RegistrationCommStatus) => Promise<void>;
  toggleRegistrationCommPinned: (commId: string) => Promise<void>;
  deleteRegistrationComm: (commId: string) => Promise<void>;

  // Tenant Team & Invite Management (Platform Owner + Contractor Admin)
  inviteTenantMember: (
    tenantId: string,
    input: { email: string; displayName: string; role: TenantMemberRole }
  ) => Promise<void>;
  updateTenantMember: (
    tenantId: string,
    memberUid: string,
    patch: { displayName?: string; role?: TenantMemberRole; active?: boolean }
  ) => Promise<void>;
  updateTenantInvite: (
    tenantId: string,
    inviteKey: string,
    patch: { displayName?: string; role?: TenantMemberRole }
  ) => Promise<void>;
  toggleTenantMemberActive: (tenantId: string, memberUid: string) => Promise<void>;
  updateTenantMemberRole: (
    tenantId: string,
    memberUid: string,
    role: TenantMemberRole
  ) => Promise<void>;
  revokeTenantMember: (tenantId: string, memberUid: string) => Promise<void>;
  cancelTenantInvite: (tenantId: string, inviteKey: string) => Promise<void>;
  deleteUserAccountRecord: (uid: string) => Promise<void>;

  // Subscriber Marketing & Google-Authenticated Subscription Applications
  buildSubscribeMarketingUrl: () => string;
  submitSubscriptionApplication: (input: {
    contactName: string;
    companyName: string;
    phone: string;
    serviceArea: string;
    desiredDomain: string;
    planTier: SubscriptionPlanTier;
    billingCycle: SubscriptionBillingCycle;
    requestedSeats: number;
    notes: string;
  }) => Promise<SubscriptionApplicationRecord>;
  updateSubscriptionApplication: (
    appId: string,
    patch: Partial<
      Pick<
        SubscriptionApplicationRecord,
        | 'contactName'
        | 'companyName'
        | 'phone'
        | 'serviceArea'
        | 'desiredDomain'
        | 'planTier'
        | 'billingCycle'
        | 'requestedSeats'
        | 'notes'
        | 'ownerNotes'
      >
    >
  ) => Promise<void>;
  approveSubscriptionApplication: (
    appId: string,
    overrides?: {
      planTier?: SubscriptionPlanTier;
      licenseStatus?: LicenseStatus;
      seatLimit?: number;
      templateId?: string;
      ownerNotes?: string;
    }
  ) => Promise<TenantRecord>;
  rejectSubscriptionApplication: (appId: string, ownerNotes: string) => Promise<void>;
  deleteSubscriptionApplication: (appId: string) => Promise<void>;

  // Navigation Mode & Standalone Field App Launch
  mode: WorkspaceMode;
  setMode: (next: WorkspaceMode) => void;
  goBackMode: () => boolean;
  canGoBackMode: boolean;
  fieldAppVariant: FieldAppLaunchVariant;
  setFieldAppVariant: (variant: FieldAppLaunchVariant) => void;
  fieldViewportMode: FieldViewportMode;
  setFieldViewportMode: (viewport: FieldViewportMode) => void;
  launchFieldAppVariant: (
    variant: FieldAppLaunchVariant,
    tenantSlugOverride?: string,
    standalone?: boolean
  ) => void;
  isStandaloneFieldLaunch: boolean;
  isLockedStandaloneFieldHost: boolean;
  launchStandaloneFieldApp: (tenantSlugOverride?: string) => void;
  exitStandaloneFieldMode: (targetMode?: WorkspaceMode) => void;
  buildStandaloneFieldUrl: (tenantSlugOverride?: string) => string;
  adminSection: WebAdminSection;
  setAdminSection: (section: WebAdminSection) => void;
  goBackAdminSection: () => boolean;
  canGoBackAdminSection: boolean;
  ownerSection: PlatformOwnerSection;
  setOwnerSection: (section: PlatformOwnerSection) => void;
  goBackOwnerSection: () => boolean;
  canGoBackOwnerSection: boolean;
  activeShareId: string | null;
  openClientProposal: (shareId: string) => void;

  // Tenant-Scoped Cloud Collections
  employees: EmployeeRecord[];
  timeEntries: TimeEntryRecord[];
  expenses: ExpenseRecord[];
  quoteRequests: QuoteRequestLead[];
  sharedProposals: SharedProposalSnapshot[];
  crewChecklists: CrewChecklistRecord[];
  crewMessages: CrewMessageRecord[];
  galleryPhotos: GalleryPhotoRecord[];
  publicProfile: PublicProfileData;
  loadingCloudData: boolean;

  // Employee CRUD
  addEmployee: (input: {
    name: string;
    role: string;
    hourlyRate: number;
    phone: string;
  }) => Promise<EmployeeRecord>;
  toggleEmployeeActive: (id: string) => Promise<void>;
  deleteEmployee: (id: string) => Promise<void>;

  // Time Entries CRUD
  addTimeEntry: (input: {
    employeeId: string;
    estimateNumericId?: number | null;
    projectName: string;
    workDate: string;
    hours: number;
    billable: boolean;
    notes: string;
  }) => Promise<void>;
  toggleTimeEntryApproved: (id: string) => Promise<void>;
  deleteTimeEntry: (id: string) => Promise<void>;

  // Employee Communications & Checklists CRUD
  createCrewChecklist: (input: {
    title: string;
    projectName: string;
    assignedTo: string;
    dueDate: string;
    priority: CrewChecklistPriority;
    itemLabels: string[];
    notes?: string;
  }) => Promise<CrewChecklistRecord>;
  toggleCrewChecklistItem: (checklistId: string, itemId: string) => Promise<void>;
  updateCrewChecklistNotes: (checklistId: string, notes: string) => Promise<void>;
  deleteCrewChecklist: (checklistId: string) => Promise<void>;
  postCrewMessage: (input: {
    channel: CrewMessageChannel;
    projectName?: string;
    body: string;
    urgent?: boolean;
    pinned?: boolean;
  }) => Promise<void>;
  toggleCrewMessagePinned: (messageId: string) => Promise<void>;
  deleteCrewMessage: (messageId: string) => Promise<void>;

  // Expenses CRUD
  addExpense: (input: {
    estimateNumericId?: number | null;
    projectName: string;
    category: ExpenseCategory;
    vendor: string;
    description: string;
    amount: number;
    expenseDate: string;
  }) => Promise<void>;
  deleteExpense: (id: string) => Promise<void>;

  // Public Quote Leads
  submitPublicQuoteRequest: (input: {
    name: string;
    email: string;
    phone: string;
    address: string;
    serviceType: string;
    timeline: string;
    estimatedSqFt?: number;
    ballparkLow?: number;
    ballparkHigh?: number;
    scopeDescription: string;
    measurementsSummary?: string;
    projectDescription?: string;
    additionalNotes?: string;
    projectCondition?: string;
    renovationProjectType?: string;
    isPreliminaryEstimate?: boolean;
    leadSource?: QuoteLeadSource;
    communicationOptIn?: boolean;
  }) => Promise<string>;
  updateLeadStatus: (
    leadId: string,
    status: QuoteRequestStatus,
    convertedEstimateId?: number | null
  ) => Promise<void>;
  deleteLead: (leadId: string) => Promise<void>;

  // Shared Client Proposals
  publishSharedProposal: (input: {
    estimateNumericId: number;
    existingShareId?: string;
    companyName: string;
    companyLogoUrl?: string;
    companyTagline?: string;
    companyPhone?: string;
    companyEmail?: string;
    companyAddress?: string;
    customerName: string;
    projectName: string;
    docType: 'estimate' | 'proposal';
    date: string;
    validUntil: string;
    depositPercent: number;
    termsText: string;
    subtotal: number;
    discount: number;
    tax: number;
    grandTotal: number;
    currencySymbol: string;
    roomSummaries: SharedProposalRoomSummary[];
  }) => Promise<string>;
  fetchSharedProposal: (shareId: string) => Promise<SharedProposalSnapshot | null>;
  submitClientProposalResponse: (
    shareId: string,
    status: Extract<ClientProposalStatus, 'approved' | 'revision_requested'>,
    note: string
  ) => Promise<void>;

  // Public Website Profile & Service Photo Gallery Folders
  savePublicProfile: (next: PublicProfileData) => Promise<void>;
  refreshPublicProfile: () => Promise<PublicProfileData | null>;
  addGalleryPhoto: (input: {
    folderId: string;
    side: GalleryPhotoSide;
    title: string;
    caption: string;
    imageUrl: string;
  }) => Promise<GalleryPhotoRecord>;
  deleteGalleryPhoto: (photoId: string) => Promise<void>;
}

const CloudPlatformContext = createContext<CloudPlatformContextValue | null>(null);

export const CloudPlatformProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const initial = useMemo(() => parseInitialRouteFromUrl(), []);
  const [modeHistory, setModeHistory] = useState<WorkspaceMode[]>([initial.mode]);
  const mode = modeHistory[modeHistory.length - 1] ?? initial.mode;
  const setModeState = useCallback((next: WorkspaceMode) => {
    setModeHistory((prev) => {
      if (prev[prev.length - 1] === next) return prev;
      return [...prev.slice(-15), next];
    });
  }, []);
  const [isStandaloneFieldLaunch, setIsStandaloneFieldLaunch] = useState<boolean>(
    initial.standaloneField
  );
  const [fieldAppVariant, setFieldAppVariant] = useState<FieldAppLaunchVariant>(
    initial.fieldVariant
  );
  const [fieldViewportMode, setFieldViewportMode] = useState<FieldViewportMode>('mobile');
  const isLockedStandaloneFieldHost = initial.lockedToFieldHost;
  const [adminSectionHistory, setAdminSectionHistory] = useState<WebAdminSection[]>(['dashboard']);
  const adminSection = adminSectionHistory[adminSectionHistory.length - 1] ?? 'dashboard';
  const setAdminSectionState = useCallback((next: WebAdminSection) => {
    setAdminSectionHistory((prev) => {
      if (prev[prev.length - 1] === next) return prev;
      return [...prev.slice(-15), next];
    });
  }, []);
  const [ownerSectionHistory, setOwnerSectionHistory] = useState<PlatformOwnerSection[]>([
    'overview',
  ]);
  const ownerSection = ownerSectionHistory[ownerSectionHistory.length - 1] ?? 'overview';
  const setOwnerSectionState = useCallback((next: PlatformOwnerSection) => {
    setOwnerSectionHistory((prev) => {
      if (prev[prev.length - 1] === next) return prev;
      return [...prev.slice(-15), next];
    });
  }, []);
  const [activeShareId, setActiveShareId] = useState<string | null>(initial.shareId);
  const ownerAutoLandedRef = useRef(false);

  const [activeTenantId, setActiveTenantId] = useState<string>(
    initial.tenantSlug || FOUNDING_TENANT_ID
  );
  const [resolvedViaDomain, setResolvedViaDomain] = useState<string | null>(null);
  const [tenantResolving, setTenantResolving] = useState<boolean>(!initial.tenantSlug);

  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [loadingCloudData, setLoadingCloudData] = useState(false);

  // Platform-wide state (Platform Owner)
  const [tenants, setTenants] = useState<TenantRecord[]>([DEFAULT_FOUNDING_TENANT]);
  const [domainBindings, setDomainBindings] = useState<DomainBindingRecord[]>([
    {
      hostname: FOUNDING_TENANT_DOMAIN,
      tenantId: FOUNDING_TENANT_ID,
      companyName: DEFAULT_FOUNDING_TENANT.companyName,
      active: true,
    },
    {
      hostname: `www.${FOUNDING_TENANT_DOMAIN}`,
      tenantId: FOUNDING_TENANT_ID,
      companyName: DEFAULT_FOUNDING_TENANT.companyName,
      active: true,
    },
  ]);
  const [masterTemplates, setMasterTemplates] = useState<MasterBrandingTemplate[]>(
    DEFAULT_MASTER_TEMPLATES
  );
  const [allUserMemberships, setAllUserMemberships] = useState<UserMembershipSummary[]>([]);
  const [registrationComms, setRegistrationComms] = useState<RegistrationCommRecord[]>([]);
  const [subscriptionApplications, setSubscriptionApplications] = useState<
    SubscriptionApplicationRecord[]
  >([]);

  // User membership & active tenant member role (Master Gate)
  const [userMembership, setUserMembership] = useState<UserMembershipSummary | null>(null);
  const [activeMemberRole, setActiveMemberRole] = useState<TenantMemberRole | null>(null);
  const [tenantMembers, setTenantMembers] = useState<TenantMemberRecord[]>([]);
  const [tenantInvites, setTenantInvites] = useState<TenantInviteRecord[]>([]);

  // Tenant-scoped collections
  const [employees, setEmployees] = useState<EmployeeRecord[]>(() =>
    readLocal<EmployeeRecord[]>(localKey(FOUNDING_TENANT_ID, 'employees'), [])
  );
  const [timeEntries, setTimeEntries] = useState<TimeEntryRecord[]>(() =>
    readLocal<TimeEntryRecord[]>(localKey(FOUNDING_TENANT_ID, 'timeEntries'), [])
  );
  const [expenses, setExpenses] = useState<ExpenseRecord[]>(() =>
    readLocal<ExpenseRecord[]>(localKey(FOUNDING_TENANT_ID, 'expenses'), [])
  );
  const [quoteRequests, setQuoteRequests] = useState<QuoteRequestLead[]>(() =>
    readLocal<QuoteRequestLead[]>(localKey(FOUNDING_TENANT_ID, 'leads'), [])
  );
  const [sharedProposals, setSharedProposals] = useState<SharedProposalSnapshot[]>(() =>
    readLocal<SharedProposalSnapshot[]>(localKey(FOUNDING_TENANT_ID, 'sharedProposals'), [])
  );
  const [crewChecklists, setCrewChecklists] = useState<CrewChecklistRecord[]>(() =>
    readLocal<CrewChecklistRecord[]>(localKey(FOUNDING_TENANT_ID, 'crewChecklists'), [])
  );
  const [crewMessages, setCrewMessages] = useState<CrewMessageRecord[]>(() =>
    readLocal<CrewMessageRecord[]>(localKey(FOUNDING_TENANT_ID, 'crewMessages'), [])
  );
  const [galleryPhotos, setGalleryPhotos] = useState<GalleryPhotoRecord[]>(() =>
    readLocal<GalleryPhotoRecord[]>(localKey(FOUNDING_TENANT_ID, 'galleryPhotos'), [])
  );
  const [publicProfile, setPublicProfile] = useState<PublicProfileData>(() =>
    readLocal<PublicProfileData>(
      localKey(FOUNDING_TENANT_ID, 'publicProfile'),
      DEFAULT_PUBLIC_PROFILE
    )
  );

  const isPlatformOwner = Boolean(
    user &&
      user.emailVerified &&
      user.email?.toLowerCase() === PLATFORM_OWNER_EMAIL.toLowerCase()
  );

  const platformRole: PlatformRole = useMemo(() => {
    if (isPlatformOwner) return 'platform_owner';
    if (user && user.emailVerified && activeMemberRole === 'contractor_admin') {
      return 'contractor_admin';
    }
    if (user && user.emailVerified && activeMemberRole === 'contractor_field') {
      return 'contractor_field';
    }
    return 'public';
  }, [isPlatformOwner, user, activeMemberRole]);

  const isVerifiedContractor = Boolean(
    user && user.emailVerified && platformRole !== 'public'
  );
  const isContractorAdmin = platformRole === 'platform_owner' || platformRole === 'contractor_admin';
  const isFieldUser = platformRole === 'contractor_field';
  const isAdmin = isContractorAdmin;
  const canEditPriceBook = isContractorAdmin;
  const canViewFinancials = isContractorAdmin;
  const canManageBranding = isContractorAdmin;
  const canManageTeam = isContractorAdmin;

  // Always keep Owner in the single Owner Dashboard on default entry; cleanly route non-owner invited staff if they sign in
  useEffect(() => {
    if (!authReady) return;
    if (!ownerAutoLandedRef.current) {
      ownerAutoLandedRef.current = true;
      if (isPlatformOwner && !initial.hasExplicitRoute) {
        setOwnerSectionState('overview');
        setModeState('platform_owner');
      }
    }
    if (user && !isPlatformOwner && mode === 'platform_owner' && activeMemberRole) {
      setModeState(activeMemberRole === 'contractor_field' ? 'field_app' : 'web_admin');
    }
  }, [authReady, user, isPlatformOwner, activeMemberRole, mode, initial.hasExplicitRoute]);

  const activeTenant: TenantRecord = useMemo(() => {
    const found = tenants.find((t) => t.id === activeTenantId);
    if (found) return found;
    if (activeTenantId === FOUNDING_TENANT_ID) return DEFAULT_FOUNDING_TENANT;
    return {
      ...DEFAULT_FOUNDING_TENANT,
      id: activeTenantId,
      slug: activeTenantId,
      companyName: publicProfile.companyName || activeTenantId,
      primaryDomain: resolvedViaDomain || '',
      customDomains: resolvedViaDomain ? [resolvedViaDomain] : [],
      planTier: 'starter',
    };
  }, [tenants, activeTenantId, publicProfile.companyName, resolvedViaDomain]);

  // Persist tenant-scoped local mirrors for offline PWA speed
  useEffect(() => writeLocal(localKey(activeTenantId, 'employees'), employees), [activeTenantId, employees]);
  useEffect(() => writeLocal(localKey(activeTenantId, 'timeEntries'), timeEntries), [activeTenantId, timeEntries]);
  useEffect(() => writeLocal(localKey(activeTenantId, 'expenses'), expenses), [activeTenantId, expenses]);
  useEffect(() => writeLocal(localKey(activeTenantId, 'leads'), quoteRequests), [activeTenantId, quoteRequests]);
  useEffect(
    () => writeLocal(localKey(activeTenantId, 'sharedProposals'), sharedProposals),
    [activeTenantId, sharedProposals]
  );
  useEffect(
    () => writeLocal(localKey(activeTenantId, 'crewChecklists'), crewChecklists),
    [activeTenantId, crewChecklists]
  );
  useEffect(
    () => writeLocal(localKey(activeTenantId, 'crewMessages'), crewMessages),
    [activeTenantId, crewMessages]
  );
  useEffect(
    () => writeLocal(localKey(activeTenantId, 'galleryPhotos'), galleryPhotos),
    [activeTenantId, galleryPhotos]
  );
  useEffect(
    () => writeLocal(localKey(activeTenantId, 'publicProfile'), publicProfile),
    [activeTenantId, publicProfile]
  );

  // 1. Resolve tenant from custom hostname on initial mount (if no ?tenant= override)
  useEffect(() => {
    if (initial.tenantSlug) {
      setTenantResolving(false);
      return;
    }
    let active = true;
    (async () => {
      try {
        const rawHost = window.location.hostname;
        if (isPreviewOrLocalHost(rawHost)) {
          if (active) setTenantResolving(false);
          return;
        }
        const normalized = normalizeHostname(rawHost);
        const candidates = [normalized];
        if (normalized.startsWith('www.')) {
          candidates.push(normalized.slice(4));
        } else if (
          normalized.startsWith('app.') ||
          normalized.startsWith('field.') ||
          normalized.startsWith('crew.')
        ) {
          const rootDomain = normalized.replace(/^(app|field|crew)\./, '');
          if (rootDomain && rootDomain.includes('.')) {
            candidates.push(rootDomain);
          }
        }
        for (const host of candidates) {
          const snap = await getDoc(doc(db, 'domainBindings', hostnameToDocId(host)));
          if (active && snap.exists()) {
            const d = snap.data();
            if (d.active && typeof d.tenantId === 'string' && d.tenantId) {
              setActiveTenantId(d.tenantId);
              setResolvedViaDomain(host);
              break;
            }
          }
        }
      } catch {
        // Gracefully fall back to founding tenant
      } finally {
        if (active) setTenantResolving(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [initial.tenantSlug]);

  // 2. Listen to Firebase Auth state
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        setUserMembership(null);
        setActiveMemberRole(null);
      }
    });
    return () => unsub();
  }, []);

  // 3. Load active tenant's public white-label storefront branding (live subscription + fallback)
  useEffect(() => {
    let active = true;
    const cached = readLocal<PublicProfileData | null>(
      localKey(activeTenantId, 'publicProfile'),
      null
    );
    if (cached) {
      setPublicProfile(cached);
    } else if (activeTenantId === FOUNDING_TENANT_ID) {
      setPublicProfile(DEFAULT_PUBLIC_PROFILE);
    }

    const storefrontRef = doc(db, 'tenants', activeTenantId, 'public', 'storefront');
    const unsub = onSnapshot(
      storefrontRef,
      (tenantSnap) => {
        if (!active) return;
        if (tenantSnap.exists()) {
          setPublicProfile(mapPublicProfile(tenantSnap.data() as Record<string, unknown>));
          return;
        }
        // Backward-compatible fallback for Founding Tenant before migration runs
        if (activeTenantId === FOUNDING_TENANT_ID) {
          void getDoc(doc(db, 'publicProfile', 'house_dr_cny'))
            .then((legacySnap) => {
              if (active && legacySnap.exists()) {
                setPublicProfile(mapPublicProfile(legacySnap.data() as Record<string, unknown>));
              }
            })
            .catch(() => {
              // ignore legacy fallback error
            });
        }
      },
      () => {
        // Fallback to cached / default cleanly if offline
      }
    );

    return () => {
      active = false;
      unsub();
    };
  }, [activeTenantId]);

  // 3b. Load active tenant's public service folder photo gallery (published for visitors; all for admins)
  useEffect(() => {
    let active = true;
    const cached = readLocal<GalleryPhotoRecord[]>(
      localKey(activeTenantId, 'galleryPhotos'),
      []
    );
    setGalleryPhotos(cached);

    const galleryRef = collection(db, 'tenants', activeTenantId, 'galleryPhotos');
    const galleryQ = isContractorAdmin
      ? galleryRef
      : query(galleryRef, where('published', '==', true));

    const unsub = onSnapshot(
      galleryQ,
      (snap) => {
        if (!active) return;
        const rows: GalleryPhotoRecord[] = snap.docs.map((d) => {
          const v = d.data();
          const createdTs = v.createdAt?.toDate ? v.createdAt.toDate() : null;
          return {
            id: d.id,
            ownerId: String(v.ownerId ?? ''),
            folderId: String(v.folderId ?? ''),
            side: v.side === 'exterior' ? 'exterior' : 'interior',
            title: String(v.title ?? 'Project Photo'),
            caption: String(v.caption ?? ''),
            imageUrl: String(v.imageUrl ?? ''),
            sortOrder: Number(v.sortOrder ?? 0),
            published: Boolean(v.published ?? true),
            createdAtLabel: createdTs ? createdTs.toLocaleDateString() : '',
          };
        });
        rows.sort((a, b) => a.sortOrder - b.sortOrder || b.id.localeCompare(a.id));
        setGalleryPhotos(rows);
      },
      () => {
        // Keep local cache cleanly if offline or before first upload
      }
    );

    return () => {
      active = false;
      unsub();
    };
  }, [activeTenantId, isContractorAdmin]);

  // Dynamic browser tab title for white-label storefront & standalone Field App
  useEffect(() => {
    if (isStandaloneFieldLaunch && mode === 'field_app') {
      document.title = `${activeTenant.companyName || 'The Mindless Estimator'} — Field App`;
    } else if (mode === 'public_site') {
      document.title = `${publicProfile.companyName || 'The Mindless Estimator'} — Project Estimator`;
    } else if (mode === 'platform_owner') {
      document.title = 'Platform Owner Console — The Mindless Estimator';
    } else {
      document.title = 'The Mindless Estimator';
    }
  }, [mode, isStandaloneFieldLaunch, activeTenant.companyName, publicProfile.companyName]);

  // 4. Platform Owner bootstrap (ensure Founding Tenant, domain bindings, and master templates exist) + live platform listeners
  useEffect(() => {
    if (!authReady || !isPlatformOwner || !user) return;
    let active = true;

    (async () => {
      try {
        // Seed Founding Tenant record if missing
        const foundingRef = doc(db, 'tenants', FOUNDING_TENANT_ID);
        const foundingSnap = await getDoc(foundingRef);
        if (!foundingSnap.exists()) {
          await setDoc(foundingRef, {
            slug: FOUNDING_TENANT_ID,
            companyName: DEFAULT_FOUNDING_TENANT.companyName,
            primaryDomain: FOUNDING_TENANT_DOMAIN,
            customDomains: [FOUNDING_TENANT_DOMAIN, `www.${FOUNDING_TENANT_DOMAIN}`],
            planTier: 'founder',
            licenseStatus: 'active',
            seatLimit: 25,
            customDomainEnabled: true,
            whiteLabelEnabled: true,
            templateId: 'blueprint_nightfall',
            renewalDate: '',
            ownerEmail: PLATFORM_OWNER_EMAIL,
            notes: DEFAULT_FOUNDING_TENANT.notes,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }

        // Seed domain bindings for thehousedrcny.com & www.thehousedrcny.com
        for (const host of [FOUNDING_TENANT_DOMAIN, `www.${FOUNDING_TENANT_DOMAIN}`]) {
          const dRef = doc(db, 'domainBindings', hostnameToDocId(host));
          const dSnap = await getDoc(dRef);
          if (!dSnap.exists()) {
            await setDoc(dRef, {
              hostname: host,
              tenantId: FOUNDING_TENANT_ID,
              companyName: DEFAULT_FOUNDING_TENANT.companyName,
              active: true,
              updatedAt: serverTimestamp(),
            });
          }
        }

        // Seed master branding templates if missing
        const cfgRef = doc(db, 'platformConfig', 'master');
        const cfgSnap = await getDoc(cfgRef);
        if (!cfgSnap.exists()) {
          await setDoc(cfgRef, {
            templates: DEFAULT_MASTER_TEMPLATES,
            defaultTemplateId: 'blueprint_nightfall',
            updatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        if (active) {
          console.warn('Platform bootstrap check skipped:', err);
        }
      }
    })();

    const unsubs: (() => void)[] = [];

    unsubs.push(
      onSnapshot(
        collection(db, 'tenants'),
        (snap) => {
          const rows: TenantRecord[] = snap.docs.map((d) => {
            const v = d.data();
            const createdTs = v.createdAt?.toDate ? v.createdAt.toDate() : null;
            return {
              id: d.id,
              slug: String(v.slug ?? d.id),
              companyName: String(v.companyName ?? d.id),
              primaryDomain: String(v.primaryDomain ?? ''),
              customDomains: Array.isArray(v.customDomains)
                ? v.customDomains.map(String)
                : [],
              planTier: (v.planTier as LicensePlanTier) || 'starter',
              licenseStatus: (v.licenseStatus as LicenseStatus) || 'active',
              seatLimit: Number(v.seatLimit ?? 10),
              customDomainEnabled: Boolean(v.customDomainEnabled ?? true),
              whiteLabelEnabled: Boolean(v.whiteLabelEnabled ?? true),
              templateId: String(v.templateId ?? 'blueprint_nightfall'),
              renewalDate: String(v.renewalDate ?? ''),
              ownerEmail: String(v.ownerEmail ?? ''),
              notes: String(v.notes ?? ''),
              createdAtLabel: createdTs ? createdTs.toLocaleDateString() : '',
            };
          });
          if (rows.length > 0) {
            rows.sort((a, b) =>
              a.id === FOUNDING_TENANT_ID
                ? -1
                : b.id === FOUNDING_TENANT_ID
                ? 1
                : a.companyName.localeCompare(b.companyName)
            );
            setTenants(rows);
          }
        },
        (error) => handleFirestoreError(error, OperationType.LIST, 'tenants')
      )
    );

    unsubs.push(
      onSnapshot(
        collection(db, 'domainBindings'),
        (snap) => {
          const rows: DomainBindingRecord[] = snap.docs.map((d) => {
            const v = d.data();
            return {
              hostname: String(v.hostname ?? d.id.replace(/__/g, '.')),
              tenantId: String(v.tenantId ?? ''),
              companyName: String(v.companyName ?? ''),
              active: Boolean(v.active ?? true),
            };
          });
          setDomainBindings(rows.sort((a, b) => a.hostname.localeCompare(b.hostname)));
        },
        (error) => handleFirestoreError(error, OperationType.LIST, 'domainBindings')
      )
    );

    unsubs.push(
      onSnapshot(
        doc(db, 'platformConfig', 'master'),
        (snap) => {
          if (snap.exists()) {
            const v = snap.data();
            if (Array.isArray(v.templates) && v.templates.length > 0) {
              setMasterTemplates(v.templates as MasterBrandingTemplate[]);
            }
          }
        },
        (error) => handleFirestoreError(error, OperationType.GET, 'platformConfig/master')
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'userMemberships'), limit(200)),
        (snap) => {
          const rows: UserMembershipSummary[] = snap.docs.map((d) => {
            const v = d.data();
            return {
              uid: String(v.uid ?? d.id),
              email: String(v.email ?? ''),
              tenantIds: Array.isArray(v.tenantIds) ? v.tenantIds.map(String) : [],
              rolesByTenant:
                v.rolesByTenant && typeof v.rolesByTenant === 'object'
                  ? (v.rolesByTenant as Record<string, TenantMemberRole>)
                  : {},
              defaultTenantId: String(v.defaultTenantId ?? ''),
            };
          });
          rows.sort((a, b) => a.email.localeCompare(b.email));
          setAllUserMemberships(rows);
        },
        (error) => handleFirestoreError(error, OperationType.LIST, 'userMemberships')
      )
    );

    return () => {
      active = false;
      unsubs.forEach((u) => u());
    };
  }, [authReady, isPlatformOwner, user]);

  // 4b. Registration Communications live feed (Platform Owner sees all; Contractor Admin sees own tenant)
  useEffect(() => {
    if (!authReady || !user || !isContractorAdmin) {
      setRegistrationComms([]);
      return;
    }
    const commsQ = isPlatformOwner
      ? query(collection(db, 'registrationComms'), limit(150))
      : query(
          collection(db, 'registrationComms'),
          where('tenantId', '==', activeTenantId),
          limit(100)
        );
    const unsub = onSnapshot(
      commsQ,
      (snap) => {
        const rows: RegistrationCommRecord[] = snap.docs.map((d) => {
          const v = d.data();
          const createdTs = v.createdAt?.toDate ? v.createdAt.toDate() : null;
          return {
            id: d.id,
            tenantId: String(v.tenantId ?? ''),
            companyName: String(v.companyName ?? ''),
            senderUid: String(v.senderUid ?? ''),
            senderEmail: String(v.senderEmail ?? ''),
            senderName: String(v.senderName ?? ''),
            senderRole: v.senderRole === 'platform_owner' ? 'platform_owner' : 'contractor_admin',
            recipientEmail: String(v.recipientEmail ?? ''),
            category: (v.category as RegistrationCommCategory) || 'registration',
            subject: String(v.subject ?? ''),
            body: String(v.body ?? ''),
            status: (v.status as RegistrationCommStatus) || 'open',
            pinned: Boolean(v.pinned ?? false),
            createdAtLabel: createdTs ? createdTs.toLocaleString() : '',
            createdAtMs: createdTs ? createdTs.getTime() : 0,
          };
        });
        rows.sort(
          (a, b) =>
            Number(b.pinned) - Number(a.pinned) ||
            (b.createdAtMs || 0) - (a.createdAtMs || 0)
        );
        setRegistrationComms(rows);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'registrationComms')
    );
    return () => unsub();
  }, [authReady, user, isContractorAdmin, isPlatformOwner, activeTenantId]);

  // 4c. Google-Authenticated Subscription Applications live feed (Owner sees all; Applicant sees own)
  useEffect(() => {
    if (!authReady || !user || !user.emailVerified) {
      setSubscriptionApplications([]);
      return;
    }
    const appsQ = isPlatformOwner
      ? query(collection(db, 'subscriptionApplications'), limit(150))
      : query(
          collection(db, 'subscriptionApplications'),
          where('applicantUid', '==', user.uid),
          limit(25)
        );
    const unsub = onSnapshot(
      appsQ,
      (snap) => {
        const rows: SubscriptionApplicationRecord[] = snap.docs.map((d) => {
          const v = d.data();
          const createdTs = v.createdAt?.toDate ? v.createdAt.toDate() : null;
          return {
            id: d.id,
            applicantUid: String(v.applicantUid ?? ''),
            applicantEmail: String(v.applicantEmail ?? ''),
            contactName: String(v.contactName ?? ''),
            companyName: String(v.companyName ?? ''),
            phone: String(v.phone ?? ''),
            serviceArea: String(v.serviceArea ?? ''),
            desiredDomain: String(v.desiredDomain ?? ''),
            planTier:
              v.planTier === 'starter' || v.planTier === 'enterprise' ? v.planTier : 'pro',
            billingCycle: v.billingCycle === 'annual' ? 'annual' : 'monthly',
            requestedSeats: clampNum(Number(v.requestedSeats ?? 5), 1, 250),
            notes: String(v.notes ?? ''),
            status: (v.status as SubscriptionApplicationStatus) || 'pending',
            approvedTenantId: String(v.approvedTenantId ?? ''),
            ownerNotes: String(v.ownerNotes ?? ''),
            createdAtLabel: createdTs ? createdTs.toLocaleString() : '',
            createdAtMs: createdTs ? createdTs.getTime() : 0,
          };
        });
        const statusRank: Record<SubscriptionApplicationStatus, number> = {
          pending: 0,
          approved: 1,
          rejected: 2,
        };
        rows.sort(
          (a, b) =>
            statusRank[a.status] - statusRank[b.status] ||
            (b.createdAtMs || 0) - (a.createdAtMs || 0)
        );
        setSubscriptionApplications(rows);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'subscriptionApplications')
    );
    return () => unsub();
  }, [authReady, user, isPlatformOwner]);

  // 5. Non-Owner Verified User: Resolve membership, auto-claim pending invite for active tenant, and verify Master Gate role
  useEffect(() => {
    if (!authReady || !user || !user.emailVerified || isPlatformOwner) {
      if (isPlatformOwner) setActiveMemberRole('contractor_admin');
      return;
    }
    let active = true;
    const uid = user.uid;
    const userEmail = (user.email || '').trim().toLowerCase();

    (async () => {
      try {
        // First read existing membership summary
        const memSummaryRef = doc(db, 'userMemberships', uid);
        const memSummarySnap = await getDoc(memSummaryRef);
        let summary: UserMembershipSummary | null = null;
        if (memSummarySnap.exists()) {
          const v = memSummarySnap.data();
          summary = {
            uid,
            email: String(v.email ?? userEmail),
            tenantIds: Array.isArray(v.tenantIds) ? v.tenantIds.map(String) : [],
            rolesByTenant:
              v.rolesByTenant && typeof v.rolesByTenant === 'object'
                ? (v.rolesByTenant as Record<string, TenantMemberRole>)
                : {},
            defaultTenantId: String(v.defaultTenantId ?? ''),
          };
          if (active) setUserMembership(summary);
        }

        // Check Master Gate member doc for activeTenantId
        const memberRef = doc(db, 'tenants', activeTenantId, 'members', uid);
        const memberSnap = await getDoc(memberRef);
        if (memberSnap.exists()) {
          const mv = memberSnap.data();
          if (mv.active && (mv.role === 'contractor_admin' || mv.role === 'contractor_field')) {
            if (active) setActiveMemberRole(mv.role);
            return;
          }
        }

        // Not yet a member of activeTenantId -> check for a pending verified-email invite!
        if (userEmail) {
          const invKey = emailToInviteKey(userEmail);
          const invRef = doc(db, 'tenants', activeTenantId, 'invites', invKey);
          const invSnap = await getDoc(invRef);
          if (invSnap.exists()) {
            const iv = invSnap.data();
            if (
              iv.status === 'pending' &&
              String(iv.email || '').toLowerCase() === userEmail &&
              (iv.role === 'contractor_admin' || iv.role === 'contractor_field')
            ) {
              const role = iv.role as TenantMemberRole;
              const batch = writeBatch(db);
              batch.set(memberRef, {
                uid,
                tenantId: activeTenantId,
                email: userEmail,
                displayName: clampStr(user.displayName || String(iv.displayName || userEmail), 120),
                role,
                active: true,
                addedBy: String(iv.invitedBy || 'invite'),
                inviteKey: invKey,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              });
              batch.update(invRef, {
                status: 'claimed',
                claimedByUid: uid,
                updatedAt: serverTimestamp(),
              });
              const nextTenantIds = Array.from(
                new Set([...(summary?.tenantIds ?? []), activeTenantId])
              ).slice(0, 25);
              const nextRoles = { ...(summary?.rolesByTenant ?? {}), [activeTenantId]: role };
              batch.set(memSummaryRef, {
                uid,
                email: userEmail,
                tenantIds: nextTenantIds,
                rolesByTenant: nextRoles,
                defaultTenantId: summary?.defaultTenantId || activeTenantId,
                updatedAt: serverTimestamp(),
              });
              await batch.commit();
              if (active) {
                setActiveMemberRole(role);
                setUserMembership({
                  uid,
                  email: userEmail,
                  tenantIds: nextTenantIds,
                  rolesByTenant: nextRoles,
                  defaultTenantId: summary?.defaultTenantId || activeTenantId,
                });
              }
              return;
            }
          }
        }

        // If user has a default tenant assigned elsewhere and no membership on current tenant, switch cleanly
        if (
          summary &&
          summary.defaultTenantId &&
          summary.defaultTenantId !== activeTenantId &&
          !initial.tenantSlug &&
          !resolvedViaDomain
        ) {
          if (active) setActiveTenantId(summary.defaultTenantId);
          return;
        }

        if (active) setActiveMemberRole(null);
      } catch {
        if (active) setActiveMemberRole(null);
      }
    })();

    return () => {
      active = false;
    };
  }, [authReady, user, isPlatformOwner, activeTenantId, initial.tenantSlug, resolvedViaDomain]);

  // 6. Attach Tenant-Scoped Firestore real-time listeners when authenticated & authorized on activeTenantId
  useEffect(() => {
    if (!authReady || !user || !user.emailVerified || !isVerifiedContractor) {
      setLoadingCloudData(false);
      return;
    }

    setLoadingCloudData(true);
    const uid = user.uid;
    const unsubs: (() => void)[] = [];

    // 1. Employees (Tenant Staff read-only; Admin read/write)
    unsubs.push(
      onSnapshot(
        collection(db, 'tenants', activeTenantId, 'employees'),
        (snap) => {
          const rows: EmployeeRecord[] = snap.docs.map((d) => {
            const v = d.data();
            return {
              id: d.id,
              ownerId: String(v.ownerId ?? uid),
              name: String(v.name ?? ''),
              role: String(v.role ?? ''),
              hourlyRate: Number(v.hourlyRate ?? 0),
              phone: String(v.phone ?? ''),
              active: Boolean(v.active ?? true),
            };
          });
          setEmployees(rows.sort((a, b) => a.name.localeCompare(b.name)));
          setLoadingCloudData(false);
        },
        (error) => {
          setLoadingCloudData(false);
          handleFirestoreError(error, OperationType.LIST, `tenants/${activeTenantId}/employees`);
        }
      )
    );

    // 2. Time Entries (Admin sees all tenant logs; Field User queries strictly own logs)
    const timeQuery = isContractorAdmin
      ? collection(db, 'tenants', activeTenantId, 'timeEntries')
      : query(
          collection(db, 'tenants', activeTenantId, 'timeEntries'),
          where('ownerId', '==', uid)
        );
    unsubs.push(
      onSnapshot(
        timeQuery,
        (snap) => {
          const rows: TimeEntryRecord[] = snap.docs.map((d) => {
            const v = d.data();
            return {
              id: d.id,
              ownerId: String(v.ownerId ?? uid),
              employeeId: String(v.employeeId ?? ''),
              employeeName: String(v.employeeName ?? ''),
              estimateNumericId: v.estimateNumericId != null ? Number(v.estimateNumericId) : null,
              projectName: String(v.projectName ?? ''),
              workDate: String(v.workDate ?? ''),
              hours: Number(v.hours ?? 0),
              hourlyRate: Number(v.hourlyRate ?? 0),
              laborCost: Number(v.laborCost ?? 0),
              billable: Boolean(v.billable ?? true),
              approved: Boolean(v.approved ?? false),
              notes: String(v.notes ?? ''),
            };
          });
          setTimeEntries(rows.sort((a, b) => b.workDate.localeCompare(a.workDate)));
        },
        (error) => {
          handleFirestoreError(error, OperationType.LIST, `tenants/${activeTenantId}/timeEntries`);
        }
      )
    );

    // 3. Shared Proposals
    const shareQ = isPlatformOwner
      ? collection(db, 'sharedProposals')
      : query(collection(db, 'sharedProposals'), where('ownerId', '==', uid));
    unsubs.push(
      onSnapshot(
        shareQ,
        (snap) => {
          const rows: SharedProposalSnapshot[] = snap.docs
            .map((d) => {
              const v = d.data();
              return {
                shareId: d.id,
                ownerId: String(v.ownerId ?? uid),
                tenantId: v.tenantId ? String(v.tenantId) : FOUNDING_TENANT_ID,
                estimateNumericId: Number(v.estimateNumericId ?? 0),
                companyName: String(v.companyName ?? ''),
                companyLogoUrl: v.companyLogoUrl ? String(v.companyLogoUrl) : '',
                companyTagline: v.companyTagline ? String(v.companyTagline) : '',
                companyPhone: v.companyPhone ? String(v.companyPhone) : '',
                companyEmail: v.companyEmail ? String(v.companyEmail) : '',
                companyAddress: v.companyAddress ? String(v.companyAddress) : '',
                customerName: String(v.customerName ?? ''),
                projectName: String(v.projectName ?? ''),
                docType: (v.docType === 'proposal' ? 'proposal' : 'estimate') as 'estimate' | 'proposal',
                date: String(v.date ?? ''),
                validUntil: String(v.validUntil ?? ''),
                depositPercent: Number(v.depositPercent ?? 0),
                termsText: String(v.termsText ?? ''),
                subtotal: Number(v.subtotal ?? 0),
                discount: Number(v.discount ?? 0),
                tax: Number(v.tax ?? 0),
                grandTotal: Number(v.grandTotal ?? 0),
                currencySymbol: String(v.currencySymbol ?? '$'),
                roomSummaries: Array.isArray(v.roomSummaries) ? v.roomSummaries : [],
                clientStatus: (v.clientStatus as ClientProposalStatus) ?? 'pending',
                clientResponseNote: String(v.clientResponseNote ?? ''),
              };
            })
            .filter((r) => !r.tenantId || r.tenantId === activeTenantId);
          setSharedProposals(rows);
        },
        (error) => {
          handleFirestoreError(error, OperationType.LIST, 'sharedProposals');
        }
      )
    );

    // 3b. Employee Checklists (Tenant Staff read & check off; Admin full control)
    unsubs.push(
      onSnapshot(
        collection(db, 'tenants', activeTenantId, 'crewChecklists'),
        (snap) => {
          const rows: CrewChecklistRecord[] = snap.docs.map((d) => {
            const v = d.data();
            const createdTs = v.createdAt?.toDate ? v.createdAt.toDate() : null;
            const rawItems = Array.isArray(v.items) ? v.items : [];
            const items: CrewChecklistItem[] = rawItems.map((it: Record<string, unknown>, idx: number) => ({
              id: String(it.id ?? `item_${idx}`),
              label: String(it.label ?? ''),
              done: Boolean(it.done ?? false),
              completedBy: it.completedBy ? String(it.completedBy) : '',
              completedAt: it.completedAt ? String(it.completedAt) : '',
            }));
            return {
              id: d.id,
              ownerId: String(v.ownerId ?? uid),
              title: String(v.title ?? ''),
              projectName: String(v.projectName ?? ''),
              assignedTo: String(v.assignedTo ?? 'All Crew'),
              dueDate: String(v.dueDate ?? ''),
              priority: v.priority === 'urgent' ? 'urgent' : 'standard',
              status:
                v.status === 'completed' || v.status === 'in_progress'
                  ? (v.status as CrewChecklistStatus)
                  : 'open',
              items,
              notes: String(v.notes ?? ''),
              createdAtLabel: createdTs ? createdTs.toLocaleDateString() : '',
            };
          });
          rows.sort((a, b) => {
            if (a.status === 'completed' && b.status !== 'completed') return 1;
            if (a.status !== 'completed' && b.status === 'completed') return -1;
            if (a.priority === 'urgent' && b.priority !== 'urgent') return -1;
            if (a.priority !== 'urgent' && b.priority === 'urgent') return 1;
            return b.id.localeCompare(a.id);
          });
          setCrewChecklists(rows);
        },
        (error) => {
          handleFirestoreError(error, OperationType.LIST, `tenants/${activeTenantId}/crewChecklists`);
        }
      )
    );

    // 3c. Employee & Office Communications Feed (Tenant Staff read/post)
    unsubs.push(
      onSnapshot(
        collection(db, 'tenants', activeTenantId, 'crewMessages'),
        (snap) => {
          const rows: CrewMessageRecord[] = snap.docs.map((d) => {
            const v = d.data();
            const createdTs = v.createdAt?.toDate ? v.createdAt.toDate() : null;
            return {
              id: d.id,
              ownerId: String(v.ownerId ?? uid),
              authorName: String(v.authorName ?? 'Team Member'),
              authorRole:
                v.authorRole === 'platform_owner' || v.authorRole === 'contractor_admin'
                  ? v.authorRole
                  : 'contractor_field',
              channel:
                v.channel === 'job_update' || v.channel === 'materials' || v.channel === 'safety'
                  ? (v.channel as CrewMessageChannel)
                  : 'general',
              projectName: String(v.projectName ?? ''),
              body: String(v.body ?? ''),
              urgent: Boolean(v.urgent ?? false),
              pinned: Boolean(v.pinned ?? false),
              createdAtLabel: createdTs
                ? createdTs.toLocaleString([], {
                    month: 'short',
                    day: 'numeric',
                    hour: 'numeric',
                    minute: '2-digit',
                  })
                : 'Just now',
              createdAtMs: createdTs ? createdTs.getTime() : Date.now(),
            };
          });
          rows.sort((a, b) => {
            if (a.pinned && !b.pinned) return -1;
            if (!a.pinned && b.pinned) return 1;
            return (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0);
          });
          setCrewMessages(rows);
        },
        (error) => {
          handleFirestoreError(error, OperationType.LIST, `tenants/${activeTenantId}/crewMessages`);
        }
      )
    );

    // 4. Admin-Only Collections (Expenses, Quote Requests, Team Members & Invites)
    if (isContractorAdmin) {
      unsubs.push(
        onSnapshot(
          collection(db, 'tenants', activeTenantId, 'expenses'),
          (snap) => {
            const rows: ExpenseRecord[] = snap.docs.map((d) => {
              const v = d.data();
              return {
                id: d.id,
                ownerId: String(v.ownerId ?? uid),
                estimateNumericId: v.estimateNumericId != null ? Number(v.estimateNumericId) : null,
                projectName: String(v.projectName ?? ''),
                category: (v.category as ExpenseCategory) ?? 'materials',
                vendor: String(v.vendor ?? ''),
                description: String(v.description ?? ''),
                amount: Number(v.amount ?? 0),
                expenseDate: String(v.expenseDate ?? ''),
              };
            });
            setExpenses(rows.sort((a, b) => b.expenseDate.localeCompare(a.expenseDate)));
          },
          (error) => {
            handleFirestoreError(error, OperationType.LIST, `tenants/${activeTenantId}/expenses`);
          }
        )
      );

      unsubs.push(
        onSnapshot(
          collection(db, 'tenants', activeTenantId, 'quoteRequests'),
          (snap) => {
            const rows: QuoteRequestLead[] = snap.docs.map((d) => {
              const v = d.data();
              const createdTs = v.createdAt?.toDate ? v.createdAt.toDate() : null;
              return {
                id: d.id,
                name: String(v.name ?? ''),
                email: String(v.email ?? ''),
                phone: String(v.phone ?? ''),
                address: String(v.address ?? ''),
                serviceType: String(v.serviceType ?? ''),
                timeline: String(v.timeline ?? ''),
                estimatedSqFt: v.estimatedSqFt != null ? Number(v.estimatedSqFt) : undefined,
                ballparkLow: v.ballparkLow != null ? Number(v.ballparkLow) : undefined,
                ballparkHigh: v.ballparkHigh != null ? Number(v.ballparkHigh) : undefined,
                scopeDescription: String(v.scopeDescription ?? ''),
                measurementsSummary: v.measurementsSummary ? String(v.measurementsSummary) : undefined,
                projectDescription: v.projectDescription ? String(v.projectDescription) : undefined,
                additionalNotes: v.additionalNotes ? String(v.additionalNotes) : undefined,
                projectCondition: v.projectCondition ? String(v.projectCondition) : undefined,
                renovationProjectType: v.renovationProjectType ? String(v.renovationProjectType) : undefined,
                isPreliminaryEstimate:
                  typeof v.isPreliminaryEstimate === 'boolean' ? v.isPreliminaryEstimate : undefined,
                leadSource:
                  v.leadSource === 'save_pdf' ||
                  v.leadSource === 'print_pdf' ||
                  v.leadSource === 'forward_estimate' ||
                  v.leadSource === 'quote_form'
                    ? (v.leadSource as QuoteLeadSource)
                    : undefined,
                communicationOptIn:
                  typeof v.communicationOptIn === 'boolean' ? v.communicationOptIn : undefined,
                status: (v.status as QuoteRequestStatus) ?? 'new',
                convertedEstimateId:
                  v.convertedEstimateId != null ? Number(v.convertedEstimateId) : null,
                createdAtLabel: createdTs
                  ? createdTs.toLocaleDateString()
                  : new Date().toLocaleDateString(),
              };
            });
            setQuoteRequests(rows);
          },
          (error) => {
            handleFirestoreError(error, OperationType.LIST, `tenants/${activeTenantId}/quoteRequests`);
          }
        )
      );

      unsubs.push(
        onSnapshot(
          collection(db, 'tenants', activeTenantId, 'members'),
          (snap) => {
            const rows: TenantMemberRecord[] = snap.docs.map((d) => {
              const v = d.data();
              const createdTs = v.createdAt?.toDate ? v.createdAt.toDate() : null;
              return {
                uid: d.id,
                tenantId: activeTenantId,
                email: String(v.email ?? ''),
                displayName: String(v.displayName ?? ''),
                role: (v.role as TenantMemberRole) || 'contractor_field',
                active: Boolean(v.active ?? true),
                addedBy: String(v.addedBy ?? ''),
                createdAtLabel: createdTs ? createdTs.toLocaleDateString() : '',
              };
            });
            setTenantMembers(rows.sort((a, b) => a.email.localeCompare(b.email)));
          },
          (error) => {
            handleFirestoreError(error, OperationType.LIST, `tenants/${activeTenantId}/members`);
          }
        )
      );

      unsubs.push(
        onSnapshot(
          collection(db, 'tenants', activeTenantId, 'invites'),
          (snap) => {
            const rows: TenantInviteRecord[] = snap.docs.map((d) => {
              const v = d.data();
              const createdTs = v.createdAt?.toDate ? v.createdAt.toDate() : null;
              return {
                id: d.id,
                tenantId: activeTenantId,
                email: String(v.email ?? ''),
                displayName: String(v.displayName ?? ''),
                role: (v.role as TenantMemberRole) || 'contractor_field',
                status: v.status === 'claimed' ? 'claimed' : 'pending',
                invitedBy: String(v.invitedBy ?? ''),
                claimedByUid: v.claimedByUid ? String(v.claimedByUid) : undefined,
                createdAtLabel: createdTs ? createdTs.toLocaleDateString() : '',
              };
            });
            setTenantInvites(rows.sort((a, b) => a.email.localeCompare(b.email)));
          },
          (error) => {
            handleFirestoreError(error, OperationType.LIST, `tenants/${activeTenantId}/invites`);
          }
        )
      );
    } else {
      setExpenses([]);
      setQuoteRequests([]);
      setTenantMembers([]);
      setTenantInvites([]);
    }

    return () => {
      unsubs.forEach((u) => u());
    };
  }, [authReady, user, isVerifiedContractor, isContractorAdmin, isPlatformOwner, activeTenantId]);

  const setOwnerSection = useCallback((nextSection: PlatformOwnerSection) => {
    setOwnerSectionState(nextSection);
    if (nextSection === 'field_full') {
      setFieldAppVariant('full');
      setFieldViewportMode('mobile');
    } else if (nextSection === 'field_light') {
      setFieldAppVariant('employee_light');
      setFieldViewportMode('mobile');
    }
  }, [setOwnerSectionState]);

  const goBackOwnerSection = useCallback((): boolean => {
    if (ownerSectionHistory.length > 1) {
      const nextStack = ownerSectionHistory.slice(0, -1);
      const prevSection = nextStack[nextStack.length - 1] ?? 'overview';
      setOwnerSectionHistory(nextStack);
      if (prevSection === 'field_full') {
        setFieldAppVariant('full');
      } else if (prevSection === 'field_light') {
        setFieldAppVariant('employee_light');
      }
      return true;
    }
    if (ownerSection !== 'overview') {
      setOwnerSectionHistory(['overview']);
      return true;
    }
    return false;
  }, [ownerSectionHistory, ownerSection]);

  const canGoBackOwnerSection = ownerSectionHistory.length > 1 || ownerSection !== 'overview';

  const setAdminSection = useCallback(
    (section: WebAdminSection) => {
      setAdminSectionState(section);
      if (isPlatformOwner && mode === 'platform_owner') {
        const map: Record<WebAdminSection, PlatformOwnerSection> = {
          dashboard: 'ops_dashboard',
          estimating: 'ops_estimating',
          estimate_builder: 'ops_estimate_builder',
          saved_estimates: 'ops_saved_estimates',
          proposals: 'ops_proposals',
          proposal_builder: 'ops_proposal_builder',
          google_workspace: 'ops_google_workspace',
          leads: 'ops_leads',
          price_book: 'ops_price_book',
          customers: 'ops_customers',
          time_management: 'ops_time_management',
          crew_hub: 'ops_crew_hub',
          reports: 'ops_reports',
          owner_comms: 'communications',
          settings: 'ops_settings',
        };
        setOwnerSectionState(map[section] || 'ops_dashboard');
      }
    },
    [isPlatformOwner, mode, setAdminSectionState, setOwnerSectionState]
  );

  const goBackAdminSection = useCallback((): boolean => {
    if (adminSectionHistory.length > 1) {
      setAdminSectionHistory((prev) => prev.slice(0, -1));
      return true;
    }
    if (adminSection !== 'dashboard') {
      setAdminSectionHistory(['dashboard']);
      return true;
    }
    return false;
  }, [adminSectionHistory, adminSection]);

  const canGoBackAdminSection = adminSectionHistory.length > 1 || adminSection !== 'dashboard';

  const syncModeToUrl = useCallback(
    (next: WorkspaceMode, keepStandalone: boolean) => {
      try {
        const url = new URL(window.location.href);
        url.searchParams.delete('proposal');
        url.searchParams.delete('privacy');
        url.searchParams.delete('launch');
        if (next === 'platform_owner') {
          url.searchParams.delete('mode');
          url.searchParams.delete('standalone');
          url.searchParams.delete('variant');
        } else if (next === 'web_admin') {
          url.searchParams.set('mode', 'admin');
          url.searchParams.delete('standalone');
          url.searchParams.delete('variant');
        } else if (next === 'field_app') {
          url.searchParams.set('mode', 'field');
          if (keepStandalone) url.searchParams.set('standalone', '1');
          else url.searchParams.delete('standalone');
        } else if (next === 'privacy_policy') {
          url.searchParams.delete('mode');
          url.searchParams.delete('standalone');
          url.searchParams.delete('variant');
          url.searchParams.set('privacy', '1');
        } else if (next === 'subscribe') {
          url.searchParams.set('mode', 'subscribe');
          url.searchParams.delete('standalone');
          url.searchParams.delete('variant');
        } else {
          url.searchParams.set('mode', 'site');
          url.searchParams.delete('standalone');
          url.searchParams.delete('variant');
        }
        const preservedState =
          window.history.state && typeof window.history.state === 'object'
            ? window.history.state
            : { __thdrGuard: true };
        window.history.replaceState(preservedState, '', url.toString());
      } catch {
        // ignore sandboxed iframe errors
      }
    },
    []
  );

  const setMode = useCallback(
    (next: WorkspaceMode) => {
      // Keep the Platform Owner unified inside ONE Owner Platform without bouncing between platforms
      if (
        isPlatformOwner &&
        mode === 'platform_owner' &&
        (next === 'public_site' || next === 'web_admin' || next === 'field_app')
      ) {
        if (next === 'public_site') {
          setOwnerSectionState('live_website');
          return;
        }
        if (next === 'web_admin') {
          setOwnerSectionState('ops_dashboard');
          return;
        }
        if (next === 'field_app') {
          setFieldAppVariant('full');
          setFieldViewportMode('mobile');
          setOwnerSectionState('field_full');
          return;
        }
      }

      if (next === 'field_app') {
        setFieldViewportMode('mobile');
      }

      setModeState(next);
      const keepStandalone = next === 'field_app' && (isStandaloneFieldLaunch || isLockedStandaloneFieldHost);
      if (next !== 'field_app') {
        setIsStandaloneFieldLaunch(false);
        setFieldAppVariant('full');
      }
      syncModeToUrl(next, keepStandalone);
    },
    [
      isPlatformOwner,
      mode,
      isStandaloneFieldLaunch,
      isLockedStandaloneFieldHost,
      setModeState,
      setOwnerSectionState,
      syncModeToUrl,
    ]
  );

  const goBackMode = useCallback((): boolean => {
    if (modeHistory.length > 1) {
      const nextStack = modeHistory.slice(0, -1);
      const prevMode = nextStack[nextStack.length - 1] ?? 'public_site';
      setModeHistory(nextStack);
      const keepStandalone =
        prevMode === 'field_app' && (isStandaloneFieldLaunch || isLockedStandaloneFieldHost);
      if (prevMode !== 'field_app') {
        setIsStandaloneFieldLaunch(false);
        setFieldAppVariant('full');
      }
      syncModeToUrl(prevMode, keepStandalone);
      return true;
    }
    if (mode === 'privacy_policy' || mode === 'client_proposal' || mode === 'subscribe') {
      const fallback: WorkspaceMode = isPlatformOwner
        ? 'platform_owner'
        : isContractorAdmin
          ? 'web_admin'
          : 'public_site';
      setModeHistory([fallback]);
      syncModeToUrl(fallback, false);
      return true;
    }
    return false;
  }, [
    modeHistory,
    mode,
    isPlatformOwner,
    isContractorAdmin,
    isStandaloneFieldLaunch,
    isLockedStandaloneFieldHost,
    syncModeToUrl,
  ]);

  const canGoBackMode =
    modeHistory.length > 1 ||
    mode === 'privacy_policy' ||
    mode === 'client_proposal' ||
    mode === 'subscribe';

  const launchFieldAppVariant = useCallback(
    (
      variant: FieldAppLaunchVariant,
      tenantSlugOverride?: string,
      standalone: boolean = false
    ) => {
      const targetSlug = tenantSlugOverride ? slugifyTenantId(tenantSlugOverride) : activeTenantId;
      if (tenantSlugOverride && targetSlug !== activeTenantId) {
        setActiveTenantId(targetSlug);
      }
      setFieldAppVariant(variant);
      setFieldViewportMode('mobile');

      // When Platform Owner launches Field App without explicit standalone mode, open seamlessly inside ONE Owner Platform
      if (isPlatformOwner && !standalone) {
        setModeState('platform_owner');
        setOwnerSectionState(variant === 'employee_light' ? 'field_light' : 'field_full');
        return;
      }

      setIsStandaloneFieldLaunch(standalone);
      setModeState('field_app');
      try {
        const url = new URL(window.location.href);
        url.searchParams.delete('proposal');
        url.searchParams.delete('privacy');
        url.searchParams.delete('launch');
        url.searchParams.set('mode', 'field');
        if (standalone) url.searchParams.set('standalone', '1');
        else url.searchParams.delete('standalone');
        if (variant === 'employee_light') url.searchParams.set('variant', 'light');
        else url.searchParams.delete('variant');
        if (targetSlug === FOUNDING_TENANT_ID) url.searchParams.delete('tenant');
        else url.searchParams.set('tenant', targetSlug);
        window.history.replaceState(window.history.state || { __thdrGuard: true }, '', url.toString());
      } catch {
        // ignore
      }
    },
    [activeTenantId, isPlatformOwner, setModeState, setOwnerSectionState]
  );

  const launchStandaloneFieldApp = useCallback(
    (tenantSlugOverride?: string) => {
      launchFieldAppVariant('full', tenantSlugOverride, !isPlatformOwner);
    },
    [launchFieldAppVariant, isPlatformOwner]
  );

  const exitStandaloneFieldMode = useCallback(
    (targetMode: WorkspaceMode = 'platform_owner') => {
      setIsStandaloneFieldLaunch(false);
      setFieldAppVariant('full');
      setFieldViewportMode('mobile');
      setModeState(targetMode);
      try {
        const url = new URL(window.location.href);
        url.searchParams.delete('standalone');
        url.searchParams.delete('launch');
        url.searchParams.delete('variant');
        if (targetMode === 'web_admin') url.searchParams.set('mode', 'admin');
        else if (targetMode === 'platform_owner') url.searchParams.delete('mode');
        else if (targetMode === 'field_app') url.searchParams.set('mode', 'field');
        else url.searchParams.set('mode', 'site');
        window.history.replaceState(window.history.state || { __thdrGuard: true }, '', url.toString());
      } catch {
        // ignore
      }
    },
    [setModeState]
  );

  const buildStandaloneFieldUrl = useCallback(
    (tenantSlugOverride?: string) => {
      const slug = tenantSlugOverride ? slugifyTenantId(tenantSlugOverride) : activeTenant.slug;
      const origin = typeof window !== 'undefined' ? window.location.origin : '';
      return slug === FOUNDING_TENANT_ID
        ? `${origin}/?mode=field&standalone=1`
        : `${origin}/?tenant=${encodeURIComponent(slug)}&mode=field&standalone=1`;
    },
    [activeTenant.slug]
  );

  const buildSubscribeMarketingUrl = useCallback(() => {
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    return `${origin}/?mode=subscribe`;
  }, []);

  const switchActiveTenant = useCallback((tenantId: string) => {
    const cleanId = slugifyTenantId(tenantId);
    setActiveTenantId(cleanId);
    setEmployees(readLocal<EmployeeRecord[]>(localKey(cleanId, 'employees'), []));
    setTimeEntries(readLocal<TimeEntryRecord[]>(localKey(cleanId, 'timeEntries'), []));
    setExpenses(readLocal<ExpenseRecord[]>(localKey(cleanId, 'expenses'), []));
    setQuoteRequests(readLocal<QuoteRequestLead[]>(localKey(cleanId, 'leads'), []));
    setSharedProposals(readLocal<SharedProposalSnapshot[]>(localKey(cleanId, 'sharedProposals'), []));
    setCrewChecklists(readLocal<CrewChecklistRecord[]>(localKey(cleanId, 'crewChecklists'), []));
    setCrewMessages(readLocal<CrewMessageRecord[]>(localKey(cleanId, 'crewMessages'), []));
    try {
      const url = new URL(window.location.href);
      if (cleanId === FOUNDING_TENANT_ID) url.searchParams.delete('tenant');
      else url.searchParams.set('tenant', cleanId);
      window.history.replaceState(window.history.state || { __thdrGuard: true }, '', url.toString());
    } catch {
      // ignore
    }
  }, []);

  const openClientProposal = useCallback((shareId: string) => {
    setActiveShareId(shareId);
    setModeState('client_proposal');
    try {
      const url = new URL(window.location.href);
      url.searchParams.delete('mode');
      url.searchParams.delete('privacy');
      url.searchParams.set('proposal', shareId);
      window.history.replaceState(window.history.state || { __thdrGuard: true }, '', url.toString());
    } catch {
      // ignore
    }
  }, [setModeState]);

  const signIn = useCallback(async () => {
    setAuthBusy(true);
    setAuthError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-in failed.';
      setAuthError(msg);
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const signOut = useCallback(async () => {
    setAuthBusy(true);
    try {
      await signOutUser();
    } finally {
      setAuthBusy(false);
    }
  }, []);

  // ===========================================================================
  // PLATFORM OWNER ACTIONS
  // ===========================================================================
  const createTenant = useCallback(
    async (input: {
      companyName: string;
      slug?: string;
      primaryDomain?: string;
      planTier: LicensePlanTier;
      licenseStatus: LicenseStatus;
      seatLimit: number;
      templateId: string;
      ownerEmail?: string;
      serviceArea?: string;
      phoneDisplay?: string;
      notes?: string;
    }): Promise<TenantRecord> => {
      if (!isPlatformOwner || !user) {
        throw new Error('Platform Owner authorization required.');
      }
      const companyName = clampStr(input.companyName, 140) || 'New Contractor';
      const id = slugifyTenantId(input.slug || companyName);
      const primaryDomain = normalizeHostname(input.primaryDomain || '');
      const customDomains = primaryDomain
        ? Array.from(
            new Set([
              primaryDomain,
              primaryDomain.startsWith('www.') ? primaryDomain.slice(4) : `www.${primaryDomain}`,
            ])
          )
        : [];
      const ownerEmail = clampStr(input.ownerEmail || '', 180).toLowerCase();
      const tpl =
        masterTemplates.find((t) => t.id === input.templateId) || DEFAULT_MASTER_TEMPLATES[0];

      const record: TenantRecord = {
        id,
        slug: id,
        companyName,
        primaryDomain,
        customDomains,
        planTier: input.planTier,
        licenseStatus: input.licenseStatus,
        seatLimit: clampNum(input.seatLimit, 1, 500),
        customDomainEnabled: true,
        whiteLabelEnabled: true,
        templateId: tpl.id,
        renewalDate: '',
        ownerEmail,
        notes: clampStr(input.notes || '', 1000),
        createdAtLabel: new Date().toLocaleDateString(),
      };

      const batch = writeBatch(db);
      batch.set(doc(db, 'tenants', id), {
        slug: record.slug,
        companyName: record.companyName,
        primaryDomain: record.primaryDomain,
        customDomains: record.customDomains,
        planTier: record.planTier,
        licenseStatus: record.licenseStatus,
        seatLimit: record.seatLimit,
        customDomainEnabled: record.customDomainEnabled,
        whiteLabelEnabled: record.whiteLabelEnabled,
        templateId: record.templateId,
        renewalDate: record.renewalDate,
        ownerEmail: record.ownerEmail,
        notes: record.notes,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      // Seed isolated white-label storefront profile from selected master template
      batch.set(doc(db, 'tenants', id, 'public', 'storefront'), {
        companyName: record.companyName,
        tagline: 'Residential Remodeling & Precision Contracting',
        serviceArea: clampStr(input.serviceArea || 'Local Service Area', 160),
        phoneDisplay: clampStr(input.phoneDisplay || '', 40),
        emailDisplay: ownerEmail || (primaryDomain ? `estimates@${primaryDomain}` : ''),
        heroHeadline: `${record.companyName} — Transparent Home Project Estimates.`,
        heroSubheadline:
          'Select your interior or exterior project, enter your dimensions, and get an instant estimated price range.',
        squareEmblemUrl: '',
        wideLogoUrl: '',
        documentLogoUrl: '',
        heroPhotoUrl: '',
        heroFocusPosition: 'center',
        heroOverlayStrength: tpl.heroOverlayStrength,
        heroBackdropMode: tpl.heroBackdropMode,
        headerLogoMode: tpl.headerLogoMode,
        footerLogoMode: tpl.footerLogoMode,
        renovationLowPerSqFt: 85,
        renovationHighPerSqFt: 150,
        updatedAt: serverTimestamp(),
      });

      // Bind primary & www custom domains immediately if provided
      for (const host of customDomains) {
        batch.set(doc(db, 'domainBindings', hostnameToDocId(host)), {
          hostname: host,
          tenantId: id,
          companyName: record.companyName,
          active: record.licenseStatus !== 'suspended',
          updatedAt: serverTimestamp(),
        });
      }

      // Send Contractor Administrator invite if an owner email was entered
      if (ownerEmail && ownerEmail !== PLATFORM_OWNER_EMAIL) {
        const invKey = emailToInviteKey(ownerEmail);
        batch.set(doc(db, 'tenants', id, 'invites', invKey), {
          tenantId: id,
          email: ownerEmail,
          displayName: `${record.companyName} Admin`,
          role: 'contractor_admin',
          status: 'pending',
          invitedBy: user.email || PLATFORM_OWNER_EMAIL,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      try {
        await batch.commit();
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, `tenants/${id}`);
      }
      return record;
    },
    [isPlatformOwner, user, masterTemplates]
  );

  const updateTenant = useCallback(
    async (
      tenantId: string,
      patch: Partial<
        Pick<
          TenantRecord,
          | 'companyName'
          | 'primaryDomain'
          | 'planTier'
          | 'licenseStatus'
          | 'seatLimit'
          | 'customDomainEnabled'
          | 'whiteLabelEnabled'
          | 'templateId'
          | 'renewalDate'
          | 'ownerEmail'
          | 'notes'
        >
      >
    ) => {
      if (!isPlatformOwner) throw new Error('Platform Owner authorization required.');
      const path = `tenants/${tenantId}`;
      try {
        const cleanPatch: Record<string, unknown> = { updatedAt: serverTimestamp() };
        if (patch.companyName !== undefined) cleanPatch.companyName = clampStr(patch.companyName, 140);
        if (patch.primaryDomain !== undefined)
          cleanPatch.primaryDomain = normalizeHostname(patch.primaryDomain);
        if (patch.planTier !== undefined) cleanPatch.planTier = patch.planTier;
        if (patch.licenseStatus !== undefined) cleanPatch.licenseStatus = patch.licenseStatus;
        if (patch.seatLimit !== undefined) cleanPatch.seatLimit = clampNum(patch.seatLimit, 1, 500);
        if (patch.customDomainEnabled !== undefined)
          cleanPatch.customDomainEnabled = patch.customDomainEnabled;
        if (patch.whiteLabelEnabled !== undefined)
          cleanPatch.whiteLabelEnabled = patch.whiteLabelEnabled;
        if (patch.templateId !== undefined) cleanPatch.templateId = clampStr(patch.templateId, 64);
        if (patch.renewalDate !== undefined) cleanPatch.renewalDate = clampStr(patch.renewalDate, 32);
        if (patch.ownerEmail !== undefined)
          cleanPatch.ownerEmail = clampStr(patch.ownerEmail, 180).toLowerCase();
        if (patch.notes !== undefined) cleanPatch.notes = clampStr(patch.notes, 1000);
        await updateDoc(doc(db, 'tenants', tenantId), cleanPatch);
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [isPlatformOwner]
  );

  const deleteTenant = useCallback(
    async (tenantId: string) => {
      if (!isPlatformOwner) throw new Error('Platform Owner authorization required.');
      if (tenantId === FOUNDING_TENANT_ID) {
        throw new Error('The founding contractor workspace cannot be deleted.');
      }
      const path = `tenants/${tenantId}`;
      try {
        const batch = writeBatch(db);
        // Remove all domain bindings associated with this subscriber
        const tenantDomains = domainBindings.filter((b) => b.tenantId === tenantId);
        for (const b of tenantDomains) {
          batch.delete(doc(db, 'domainBindings', hostnameToDocId(b.hostname)));
        }
        batch.delete(doc(db, 'tenants', tenantId, 'public', 'storefront'));
        batch.delete(doc(db, 'tenants', tenantId));
        await batch.commit();
        if (activeTenantId === tenantId) {
          switchActiveTenant(FOUNDING_TENANT_ID);
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, path);
      }
    },
    [isPlatformOwner, domainBindings, activeTenantId, switchActiveTenant]
  );

  const bindDomainToTenant = useCallback(
    async (hostname: string, tenantId: string) => {
      if (!isPlatformOwner) throw new Error('Platform Owner authorization required.');
      const cleanHost = normalizeHostname(hostname);
      if (!cleanHost || !cleanHost.includes('.')) {
        throw new Error('Enter a valid domain name such as contractorname.com');
      }
      const targetTenant = tenants.find((t) => t.id === tenantId);
      if (!targetTenant) throw new Error('Selected contractor tenant not found.');

      const hostKey = hostnameToDocId(cleanHost);
      const batch = writeBatch(db);
      batch.set(doc(db, 'domainBindings', hostKey), {
        hostname: cleanHost,
        tenantId,
        companyName: targetTenant.companyName,
        active: true,
        updatedAt: serverTimestamp(),
      });
      const nextDomains = Array.from(new Set([...targetTenant.customDomains, cleanHost])).slice(0, 10);
      batch.update(doc(db, 'tenants', tenantId), {
        primaryDomain: targetTenant.primaryDomain || cleanHost,
        customDomains: nextDomains,
        updatedAt: serverTimestamp(),
      });
      try {
        await batch.commit();
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, `domainBindings/${hostKey}`);
      }
    },
    [isPlatformOwner, tenants]
  );

  const unbindDomain = useCallback(
    async (hostname: string) => {
      if (!isPlatformOwner) throw new Error('Platform Owner authorization required.');
      const cleanHost = normalizeHostname(hostname);
      const hostKey = hostnameToDocId(cleanHost);
      const binding = domainBindings.find((b) => b.hostname === cleanHost);
      const batch = writeBatch(db);
      batch.delete(doc(db, 'domainBindings', hostKey));
      if (binding) {
        const tenant = tenants.find((t) => t.id === binding.tenantId);
        if (tenant) {
          const remaining = tenant.customDomains.filter((d) => d !== cleanHost);
          batch.update(doc(db, 'tenants', tenant.id), {
            customDomains: remaining,
            primaryDomain: tenant.primaryDomain === cleanHost ? remaining[0] || '' : tenant.primaryDomain,
            updatedAt: serverTimestamp(),
          });
        }
      }
      try {
        await batch.commit();
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `domainBindings/${hostKey}`);
      }
    },
    [isPlatformOwner, domainBindings, tenants]
  );

  const saveMasterTemplate = useCallback(
    async (template: MasterBrandingTemplate) => {
      if (!isPlatformOwner) throw new Error('Platform Owner authorization required.');
      const clean: MasterBrandingTemplate = {
        ...template,
        id: slugifyTenantId(template.id || template.name),
        name: clampStr(template.name, 80) || 'Master Template',
        description: clampStr(template.description, 200),
        heroOverlayStrength: clampNum(template.heroOverlayStrength, 40, 85),
        glassOpacity: clampNum(template.glassOpacity, 35, 85),
      };
      const exists = masterTemplates.some((t) => t.id === clean.id);
      const next = (
        exists
          ? masterTemplates.map((t) => (t.id === clean.id ? clean : t))
          : [...masterTemplates, clean]
      ).slice(0, 20);
      setMasterTemplates(next);
      try {
        await setDoc(doc(db, 'platformConfig', 'master'), {
          templates: next,
          defaultTemplateId: next[0]?.id || 'blueprint_nightfall',
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, 'platformConfig/master');
      }
    },
    [isPlatformOwner, masterTemplates]
  );

  const deleteMasterTemplate = useCallback(
    async (templateId: string) => {
      if (!isPlatformOwner) throw new Error('Platform Owner authorization required.');
      const next = masterTemplates.filter((t) => t.id !== templateId);
      if (next.length === 0) return;
      setMasterTemplates(next);
      try {
        await setDoc(doc(db, 'platformConfig', 'master'), {
          templates: next,
          defaultTemplateId: next[0].id,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, 'platformConfig/master');
      }
    },
    [isPlatformOwner, masterTemplates]
  );

  const applyMasterTemplateToTenant = useCallback(
    async (templateId: string, tenantId: string) => {
      if (!isPlatformOwner) throw new Error('Platform Owner authorization required.');
      const tpl = masterTemplates.find((t) => t.id === templateId);
      if (!tpl) throw new Error('Template not found.');
      const storefrontRef = doc(db, 'tenants', tenantId, 'public', 'storefront');
      const existingSnap = await getDoc(storefrontRef);
      const base = existingSnap.exists()
        ? mapPublicProfile(existingSnap.data() as Record<string, unknown>)
        : {
            ...DEFAULT_PUBLIC_PROFILE,
            companyName: tenants.find((t) => t.id === tenantId)?.companyName || 'Contractor',
          };
      const batch = writeBatch(db);
      batch.set(storefrontRef, {
        ...base,
        headerLogoMode: tpl.headerLogoMode,
        footerLogoMode: tpl.footerLogoMode,
        heroBackdropMode: tpl.heroBackdropMode,
        heroOverlayStrength: tpl.heroOverlayStrength,
        updatedAt: serverTimestamp(),
      });
      batch.update(doc(db, 'tenants', tenantId), {
        templateId: tpl.id,
        updatedAt: serverTimestamp(),
      });
      try {
        await batch.commit();
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, `tenants/${tenantId}/public/storefront`);
      }
    },
    [isPlatformOwner, masterTemplates, tenants]
  );

  // Zero-data-loss migration from legacy single-tenant collections into /tenants/the-house-dr-cny/...
  const migrateLegacyDataToFoundingTenant = useCallback(async (): Promise<LegacyMigrationReport> => {
    if (!isPlatformOwner || !user) {
      throw new Error('Platform Owner sign-in required to migrate legacy data.');
    }
    const report: LegacyMigrationReport = {
      estimatesCopied: 0,
      customersCopied: 0,
      priceBookOverridesCopied: 0,
      workspaceSettingsCopied: 0,
      employeesCopied: 0,
      timeEntriesCopied: 0,
      expensesCopied: 0,
      quoteRequestsCopied: 0,
      storefrontCopied: 0,
      completedAt: new Date().toLocaleString(),
    };

    const copyCollection = async (
      legacyCol: string,
      targetCol: string,
      idMapper?: (dId: string, data: Record<string, unknown>) => string
    ): Promise<number> => {
      const snap = await getDocs(collection(db, legacyCol));
      let count = 0;
      for (const d of snap.docs) {
        const raw = d.data();
        const targetId = idMapper ? idMapper(d.id, raw) : d.id;
        const targetRef = doc(db, 'tenants', FOUNDING_TENANT_ID, targetCol, targetId);
        const existingTarget = await getDoc(targetRef);
        if (!existingTarget.exists()) {
          await setDoc(targetRef, {
            ...raw,
            ownerId: String(raw.ownerId || user.uid),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          count++;
        }
      }
      return count;
    };

    report.estimatesCopied = await copyCollection('estimates', 'estimates', (_id, data) =>
      `est_${Number(data.numericId ?? 1)}`.replace(/[^a-zA-Z0-9_-]/g, '')
    );
    report.customersCopied = await copyCollection('customers', 'customers', (_id, data) =>
      `cust_${Number(data.numericId ?? 1)}`.replace(/[^a-zA-Z0-9_-]/g, '')
    );
    report.priceBookOverridesCopied = await copyCollection(
      'priceBookOverrides',
      'priceBookOverrides',
      (_id, data) => `pb_${Number(data.numericId ?? 1)}`.replace(/[^a-zA-Z0-9_-]/g, '')
    );
    report.employeesCopied = await copyCollection('employees', 'employees');
    report.timeEntriesCopied = await copyCollection('timeEntries', 'timeEntries');
    report.expensesCopied = await copyCollection('expenses', 'expenses');

    // Legacy quoteRequests (no ownerId field)
    const leadSnap = await getDocs(collection(db, 'quoteRequests'));
    for (const d of leadSnap.docs) {
      const targetRef = doc(db, 'tenants', FOUNDING_TENANT_ID, 'quoteRequests', d.id);
      const exists = await getDoc(targetRef);
      if (!exists.exists()) {
        await setDoc(targetRef, {
          ...d.data(),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        report.quoteRequestsCopied++;
      }
    }

    // Legacy workspaceSettings/{uid}
    const wsSnap = await getDoc(doc(db, 'workspaceSettings', user.uid));
    if (wsSnap.exists()) {
      const targetWs = doc(db, 'tenants', FOUNDING_TENANT_ID, 'workspaceSettings', 'main');
      const exists = await getDoc(targetWs);
      if (!exists.exists()) {
        await setDoc(targetWs, {
          ...wsSnap.data(),
          ownerId: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        report.workspaceSettingsCopied = 1;
      }
    }

    // Legacy publicProfile/house_dr_cny
    const pubSnap = await getDoc(doc(db, 'publicProfile', 'house_dr_cny'));
    if (pubSnap.exists()) {
      const targetPub = doc(db, 'tenants', FOUNDING_TENANT_ID, 'public', 'storefront');
      await setDoc(targetPub, {
        ...mapPublicProfile(pubSnap.data() as Record<string, unknown>),
        updatedAt: serverTimestamp(),
      });
      report.storefrontCopied = 1;
    }

    return report;
  }, [isPlatformOwner, user]);

  // ===========================================================================
  // TEAM MEMBERSHIP & INVITE MANAGEMENT
  // ===========================================================================
  const inviteTenantMember = useCallback(
    async (
      tenantId: string,
      input: { email: string; displayName: string; role: TenantMemberRole }
    ) => {
      if (!isContractorAdmin || !user) throw new Error('Administrator authorization required.');
      if (!isPlatformOwner && input.role === 'contractor_admin') {
        throw new Error('Only the Platform Owner can assign Contractor Administrators.');
      }
      const cleanEmail = input.email.trim().toLowerCase();
      if (!cleanEmail || !cleanEmail.includes('@')) {
        throw new Error('Enter a valid email address.');
      }
      const invKey = emailToInviteKey(cleanEmail);
      const path = `tenants/${tenantId}/invites/${invKey}`;
      try {
        await setDoc(doc(db, 'tenants', tenantId, 'invites', invKey), {
          tenantId,
          email: cleanEmail,
          displayName: clampStr(input.displayName || cleanEmail.split('@')[0], 120),
          role: input.role,
          status: 'pending',
          invitedBy: user.email || user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, path);
      }
    },
    [isContractorAdmin, isPlatformOwner, user]
  );

  const updateTenantMember = useCallback(
    async (
      tenantId: string,
      memberUid: string,
      patch: { displayName?: string; role?: TenantMemberRole; active?: boolean }
    ) => {
      if (!isContractorAdmin) throw new Error('Administrator authorization required.');
      if (patch.role !== undefined && !isPlatformOwner) {
        throw new Error('Only the Platform Owner can change admin/field roles.');
      }
      const path = `tenants/${tenantId}/members/${memberUid}`;
      const cleanPatch: Record<string, unknown> = { updatedAt: serverTimestamp() };
      if (patch.displayName !== undefined) {
        cleanPatch.displayName = clampStr(patch.displayName, 120) || 'Team Member';
      }
      if (patch.role !== undefined) {
        cleanPatch.role = patch.role;
      }
      if (patch.active !== undefined) {
        cleanPatch.active = Boolean(patch.active);
      }
      try {
        await updateDoc(doc(db, 'tenants', tenantId, 'members', memberUid), cleanPatch);
        // Sync userMemberships summary if Platform Owner changed role
        if (isPlatformOwner && patch.role !== undefined) {
          const memRef = doc(db, 'userMemberships', memberUid);
          const memSnap = await getDoc(memRef);
          if (memSnap.exists()) {
            const v = memSnap.data();
            const existingRoles =
              v.rolesByTenant && typeof v.rolesByTenant === 'object'
                ? { ...(v.rolesByTenant as Record<string, TenantMemberRole>) }
                : {};
            existingRoles[tenantId] = patch.role;
            await updateDoc(memRef, {
              rolesByTenant: existingRoles,
              updatedAt: serverTimestamp(),
            });
          }
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [isContractorAdmin, isPlatformOwner]
  );

  const updateTenantInvite = useCallback(
    async (
      tenantId: string,
      inviteKey: string,
      patch: { displayName?: string; role?: TenantMemberRole }
    ) => {
      if (!isContractorAdmin || !user) throw new Error('Administrator authorization required.');
      const existingInv = tenantInvites.find((inv) => inv.id === inviteKey && inv.tenantId === tenantId);
      if (!existingInv) return;
      const nextRole = patch.role ?? existingInv.role;
      const nextDisplayName = clampStr(
        patch.displayName !== undefined ? patch.displayName : existingInv.displayName,
        120
      );
      if (!isPlatformOwner && nextRole === 'contractor_admin') {
        throw new Error('Only the Platform Owner can assign Contractor Administrators.');
      }
      const path = `tenants/${tenantId}/invites/${inviteKey}`;
      try {
        if (nextRole !== existingInv.role) {
          // Invite role is immutable on update in rules -> cleanly replace pending invite
          await deleteDoc(doc(db, 'tenants', tenantId, 'invites', inviteKey));
          await setDoc(doc(db, 'tenants', tenantId, 'invites', inviteKey), {
            tenantId,
            email: existingInv.email,
            displayName: nextDisplayName || existingInv.email.split('@')[0],
            role: nextRole,
            status: 'pending',
            invitedBy: user.email || user.uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } else {
          await updateDoc(doc(db, 'tenants', tenantId, 'invites', inviteKey), {
            displayName: nextDisplayName || existingInv.email.split('@')[0],
            updatedAt: serverTimestamp(),
          });
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [isContractorAdmin, isPlatformOwner, user, tenantInvites]
  );

  const toggleTenantMemberActive = useCallback(
    async (tenantId: string, memberUid: string) => {
      if (!isContractorAdmin) throw new Error('Administrator authorization required.');
      const target = tenantMembers.find((m) => m.uid === memberUid && m.tenantId === tenantId);
      if (!target) return;
      await updateTenantMember(tenantId, memberUid, { active: !target.active });
    },
    [isContractorAdmin, tenantMembers, updateTenantMember]
  );

  const updateTenantMemberRole = useCallback(
    async (tenantId: string, memberUid: string, role: TenantMemberRole) => {
      await updateTenantMember(tenantId, memberUid, { role });
    },
    [updateTenantMember]
  );

  const revokeTenantMember = useCallback(
    async (tenantId: string, memberUid: string) => {
      if (!isContractorAdmin) throw new Error('Administrator authorization required.');
      const path = `tenants/${tenantId}/members/${memberUid}`;
      try {
        await deleteDoc(doc(db, 'tenants', tenantId, 'members', memberUid));
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, path);
      }
    },
    [isContractorAdmin]
  );

  const cancelTenantInvite = useCallback(
    async (tenantId: string, inviteKey: string) => {
      if (!isContractorAdmin) throw new Error('Administrator authorization required.');
      const path = `tenants/${tenantId}/invites/${inviteKey}`;
      try {
        await deleteDoc(doc(db, 'tenants', tenantId, 'invites', inviteKey));
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, path);
      }
    },
    [isContractorAdmin]
  );

  const deleteUserAccountRecord = useCallback(
    async (targetUid: string) => {
      if (!isPlatformOwner || !user) {
        throw new Error('Platform Owner authorization required.');
      }
      if (!targetUid || targetUid === user.uid) {
        throw new Error('The Platform Owner account cannot be deleted.');
      }
      const path = `userMemberships/${targetUid}`;
      try {
        const memRef = doc(db, 'userMemberships', targetUid);
        const memSnap = await getDoc(memRef);
        const tenantIdsToClean = new Set<string>();
        if (memSnap.exists()) {
          const data = memSnap.data();
          if (Array.isArray(data.tenantIds)) {
            data.tenantIds.forEach((tid: unknown) => {
              if (typeof tid === 'string' && tid) tenantIdsToClean.add(tid);
            });
          }
        }
        const localRow = allUserMemberships.find((m) => m.uid === targetUid);
        localRow?.tenantIds.forEach((tid) => {
          if (tid) tenantIdsToClean.add(tid);
        });
        if (tenantMembers.some((m) => m.uid === targetUid)) {
          tenantIdsToClean.add(activeTenantId);
        }

        const batch = writeBatch(db);
        tenantIdsToClean.forEach((tid) => {
          batch.delete(doc(db, 'tenants', tid, 'members', targetUid));
        });
        batch.delete(memRef);
        await batch.commit();
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, path);
      }
    },
    [isPlatformOwner, user, allUserMemberships, tenantMembers, activeTenantId]
  );

  // ===========================================================================
  // SUBSCRIBER MARKETING & GOOGLE-AUTHENTICATED SUBSCRIPTION APPLICATIONS
  // ===========================================================================
  const submitSubscriptionApplication = useCallback(
    async (input: {
      contactName: string;
      companyName: string;
      phone: string;
      serviceArea: string;
      desiredDomain: string;
      planTier: SubscriptionPlanTier;
      billingCycle: SubscriptionBillingCycle;
      requestedSeats: number;
      notes: string;
    }): Promise<SubscriptionApplicationRecord> => {
      if (!user || !user.emailVerified || !user.email) {
        throw new Error('Please sign in with a verified Google email account first.');
      }
      const companyName = clampStr(input.companyName, 140);
      if (companyName.length < 2) {
        throw new Error('Please enter your company or contracting business name.');
      }
      const contactName = clampStr(input.contactName || user.displayName || '', 120);
      if (contactName.length < 1) {
        throw new Error('Please enter your full name.');
      }
      const planInfo =
        SUBSCRIPTION_PLAN_CATALOG.find((p) => p.tier === input.planTier) ||
        SUBSCRIPTION_PLAN_CATALOG[1];
      const id = makeSafeDocId('subapp');
      const verifiedEmail = clampStr(user.email, 180);
      const record: SubscriptionApplicationRecord = {
        id,
        applicantUid: user.uid,
        applicantEmail: verifiedEmail,
        contactName,
        companyName,
        phone: clampStr(input.phone, 40),
        serviceArea: clampStr(input.serviceArea, 160),
        desiredDomain: normalizeHostname(input.desiredDomain || ''),
        planTier: planInfo.tier,
        billingCycle: input.billingCycle === 'annual' ? 'annual' : 'monthly',
        requestedSeats: clampNum(input.requestedSeats || planInfo.includedSeats, 1, 250),
        notes: clampStr(input.notes, 1200),
        status: 'pending',
        approvedTenantId: '',
        ownerNotes: '',
        createdAtLabel: new Date().toLocaleString(),
        createdAtMs: Date.now(),
      };

      const path = `subscriptionApplications/${id}`;
      try {
        await setDoc(doc(db, 'subscriptionApplications', id), {
          applicantUid: record.applicantUid,
          applicantEmail: record.applicantEmail,
          contactName: record.contactName,
          companyName: record.companyName,
          phone: record.phone,
          serviceArea: record.serviceArea,
          desiredDomain: record.desiredDomain,
          planTier: record.planTier,
          billingCycle: record.billingCycle,
          requestedSeats: record.requestedSeats,
          notes: record.notes,
          status: 'pending',
          approvedTenantId: '',
          ownerNotes: '',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, path);
      }
      return record;
    },
    [user]
  );

  const updateSubscriptionApplication = useCallback(
    async (
      appId: string,
      patch: Partial<
        Pick<
          SubscriptionApplicationRecord,
          | 'contactName'
          | 'companyName'
          | 'phone'
          | 'serviceArea'
          | 'desiredDomain'
          | 'planTier'
          | 'billingCycle'
          | 'requestedSeats'
          | 'notes'
          | 'ownerNotes'
        >
      >
    ) => {
      if (!user || !user.emailVerified) {
        throw new Error('Verified Google sign-in required.');
      }
      const path = `subscriptionApplications/${appId}`;
      try {
        const cleanPatch: Record<string, unknown> = { updatedAt: serverTimestamp() };
        if (patch.contactName !== undefined) {
          const val = clampStr(patch.contactName, 120);
          if (val.length >= 1) cleanPatch.contactName = val;
        }
        if (patch.companyName !== undefined) {
          const val = clampStr(patch.companyName, 140);
          if (val.length >= 2) cleanPatch.companyName = val;
        }
        if (patch.phone !== undefined) cleanPatch.phone = clampStr(patch.phone, 40);
        if (patch.serviceArea !== undefined) cleanPatch.serviceArea = clampStr(patch.serviceArea, 160);
        if (patch.desiredDomain !== undefined) {
          cleanPatch.desiredDomain = normalizeHostname(patch.desiredDomain);
        }
        if (patch.planTier !== undefined) cleanPatch.planTier = patch.planTier;
        if (patch.billingCycle !== undefined) cleanPatch.billingCycle = patch.billingCycle;
        if (patch.requestedSeats !== undefined) {
          cleanPatch.requestedSeats = clampNum(patch.requestedSeats, 1, 250);
        }
        if (patch.notes !== undefined) cleanPatch.notes = clampStr(patch.notes, 1200);
        if (isPlatformOwner && patch.ownerNotes !== undefined) {
          cleanPatch.ownerNotes = clampStr(patch.ownerNotes, 1000);
        }
        await updateDoc(doc(db, 'subscriptionApplications', appId), cleanPatch);
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [user, isPlatformOwner]
  );

  const approveSubscriptionApplication = useCallback(
    async (
      appId: string,
      overrides?: {
        planTier?: SubscriptionPlanTier;
        licenseStatus?: LicenseStatus;
        seatLimit?: number;
        templateId?: string;
        ownerNotes?: string;
      }
    ): Promise<TenantRecord> => {
      if (!isPlatformOwner || !user) {
        throw new Error('Platform Owner authorization required.');
      }
      const app = subscriptionApplications.find((a) => a.id === appId);
      if (!app) {
        throw new Error('Subscription application not found.');
      }

      const planTier: SubscriptionPlanTier = overrides?.planTier || app.planTier || 'pro';
      const licenseStatus: LicenseStatus = overrides?.licenseStatus || 'active';
      const seatLimit = clampNum(overrides?.seatLimit ?? app.requestedSeats ?? 5, 1, 500);
      const tpl =
        masterTemplates.find((t) => t.id === overrides?.templateId) ||
        masterTemplates[0] ||
        DEFAULT_MASTER_TEMPLATES[0];

      // Ensure unique slug that does not collide with an existing subscriber tenant
      let id = slugifyTenantId(app.companyName);
      if (tenants.some((t) => t.id === id) || id === FOUNDING_TENANT_ID) {
        const suffix = makeSafeDocId('s').slice(-4).toLowerCase();
        id = slugifyTenantId(`${id}-${suffix}`);
      }

      const primaryDomain = normalizeHostname(app.desiredDomain || '');
      const customDomains = primaryDomain
        ? Array.from(
            new Set([
              primaryDomain,
              primaryDomain.startsWith('www.') ? primaryDomain.slice(4) : `www.${primaryDomain}`,
            ])
          )
        : [];
      const applicantEmailLower = clampStr(app.applicantEmail, 180).toLowerCase();
      const ownerNotes = clampStr(
        overrides?.ownerNotes ??
          app.ownerNotes ??
          `Approved ${planTier.toUpperCase()} (${app.billingCycle}) subscription.`,
        1000
      );

      // Read any existing userMemberships doc so we preserve other workspaces if present
      const memRef = doc(db, 'userMemberships', app.applicantUid);
      let existingTenantIds: string[] = [];
      let existingRoles: Record<string, TenantMemberRole> = {};
      let existingDefaultTenantId = '';
      try {
        const memSnap = await getDoc(memRef);
        if (memSnap.exists()) {
          const mv = memSnap.data();
          if (Array.isArray(mv.tenantIds)) existingTenantIds = mv.tenantIds.map(String);
          if (mv.rolesByTenant && typeof mv.rolesByTenant === 'object') {
            existingRoles = mv.rolesByTenant as Record<string, TenantMemberRole>;
          }
          existingDefaultTenantId = String(mv.defaultTenantId ?? '');
        }
      } catch {
        // Proceed cleanly as a new membership doc
      }

      const record: TenantRecord = {
        id,
        slug: id,
        companyName: clampStr(app.companyName, 140),
        primaryDomain,
        customDomains,
        planTier,
        licenseStatus,
        seatLimit,
        customDomainEnabled: true,
        whiteLabelEnabled: true,
        templateId: tpl.id,
        renewalDate: '',
        ownerEmail: applicantEmailLower,
        notes: ownerNotes,
        createdAtLabel: new Date().toLocaleDateString(),
      };

      const batch = writeBatch(db);
      // 1. Provision isolated contractor tenant
      batch.set(doc(db, 'tenants', id), {
        slug: record.slug,
        companyName: record.companyName,
        primaryDomain: record.primaryDomain,
        customDomains: record.customDomains,
        planTier: record.planTier,
        licenseStatus: record.licenseStatus,
        seatLimit: record.seatLimit,
        customDomainEnabled: record.customDomainEnabled,
        whiteLabelEnabled: record.whiteLabelEnabled,
        templateId: record.templateId,
        renewalDate: record.renewalDate,
        ownerEmail: record.ownerEmail,
        notes: record.notes,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      // 2. Seed isolated white-label storefront profile
      batch.set(doc(db, 'tenants', id, 'public', 'storefront'), {
        companyName: record.companyName,
        tagline: 'Residential Remodeling & Precision Contracting',
        serviceArea: clampStr(app.serviceArea || 'Local Service Area', 160),
        phoneDisplay: clampStr(app.phone || '', 40),
        emailDisplay: applicantEmailLower,
        heroHeadline: `${record.companyName} — Transparent Home Project Estimates.`,
        heroSubheadline:
          'Select your interior or exterior project, enter your dimensions, and get an instant estimated price range.',
        squareEmblemUrl: '',
        wideLogoUrl: '',
        documentLogoUrl: '',
        heroPhotoUrl: '',
        heroFocusPosition: 'center',
        heroOverlayStrength: tpl.heroOverlayStrength,
        heroBackdropMode: tpl.heroBackdropMode,
        headerLogoMode: tpl.headerLogoMode,
        footerLogoMode: tpl.footerLogoMode,
        renovationLowPerSqFt: 85,
        renovationHighPerSqFt: 150,
        updatedAt: serverTimestamp(),
      });

      // 3. Bind requested custom domains if provided
      for (const host of customDomains) {
        batch.set(doc(db, 'domainBindings', hostnameToDocId(host)), {
          hostname: host,
          tenantId: id,
          companyName: record.companyName,
          active: record.licenseStatus !== 'suspended',
          updatedAt: serverTimestamp(),
        });
      }

      // 4. Directly grant active Contractor Admin membership to the Google-verified applicant
      batch.set(doc(db, 'tenants', id, 'members', app.applicantUid), {
        uid: app.applicantUid,
        tenantId: id,
        email: applicantEmailLower,
        displayName: clampStr(app.contactName || record.companyName, 120),
        role: 'contractor_admin',
        active: true,
        addedBy: user.email || PLATFORM_OWNER_EMAIL,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      // 5. Update global userMemberships directory
      const nextTenantIds = Array.from(new Set([...existingTenantIds, id])).slice(0, 25);
      const nextRoles: Record<string, TenantMemberRole> = {
        ...existingRoles,
        [id]: 'contractor_admin',
      };
      batch.set(memRef, {
        uid: app.applicantUid,
        email: applicantEmailLower,
        tenantIds: nextTenantIds,
        rolesByTenant: nextRoles,
        defaultTenantId: existingDefaultTenantId || id,
        updatedAt: serverTimestamp(),
      });

      // 6. Log welcome registration message in Owner <-> Subscriber comms
      const commId = makeSafeDocId('rcomm');
      batch.set(doc(db, 'registrationComms', commId), {
        tenantId: id,
        companyName: record.companyName,
        senderUid: user.uid,
        senderEmail: clampStr(user.email || PLATFORM_OWNER_EMAIL, 180).toLowerCase(),
        senderName: clampStr(user.displayName || 'Platform Owner', 120) || 'Platform Owner',
        senderRole: 'platform_owner',
        recipientEmail: applicantEmailLower,
        category: 'onboarding',
        subject: `Welcome to THDR — ${record.companyName} Subscription Approved`,
        body: clampStr(
          `Your ${planTier.toUpperCase()} subscription (${seatLimit} seats, ${licenseStatus}) has been approved and provisioned. Sign in with ${applicantEmailLower} to access your Admin Portal, Field App, and Branded Website.${ownerNotes ? ` Note: ${ownerNotes}` : ''}`,
          2000
        ),
        status: 'awaiting_subscriber',
        pinned: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      // 7. Mark subscription application as approved with linked tenantId
      batch.update(doc(db, 'subscriptionApplications', appId), {
        planTier,
        requestedSeats: clampNum(seatLimit, 1, 250),
        status: 'approved',
        approvedTenantId: id,
        ownerNotes,
        updatedAt: serverTimestamp(),
      });

      try {
        await batch.commit();
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, `subscriptionApplications/${appId}`);
      }
      return record;
    },
    [isPlatformOwner, user, subscriptionApplications, masterTemplates, tenants]
  );

  const rejectSubscriptionApplication = useCallback(
    async (appId: string, ownerNotes: string) => {
      if (!isPlatformOwner) throw new Error('Platform Owner authorization required.');
      const path = `subscriptionApplications/${appId}`;
      try {
        await updateDoc(doc(db, 'subscriptionApplications', appId), {
          status: 'rejected',
          ownerNotes: clampStr(ownerNotes, 1000),
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [isPlatformOwner]
  );

  const deleteSubscriptionApplication = useCallback(
    async (appId: string) => {
      if (!user || !user.emailVerified) {
        throw new Error('Verified Google sign-in required.');
      }
      const path = `subscriptionApplications/${appId}`;
      try {
        await deleteDoc(doc(db, 'subscriptionApplications', appId));
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, path);
      }
    },
    [user]
  );

  // ===========================================================================
  // OWNER <-> SUBSCRIBER REGISTRATION COMMUNICATIONS
  // ===========================================================================
  const sendRegistrationComm = useCallback(
    async (input: {
      tenantId: string;
      category: RegistrationCommCategory;
      subject: string;
      body: string;
      recipientEmail?: string;
      status?: RegistrationCommStatus;
    }): Promise<RegistrationCommRecord> => {
      if (!isContractorAdmin || !user) {
        throw new Error('Administrator authorization required.');
      }
      const targetTenant = tenants.find((t) => t.id === input.tenantId) || activeTenant;
      const id = makeSafeDocId('rcomm');
      const senderRole: 'platform_owner' | 'contractor_admin' = isPlatformOwner
        ? 'platform_owner'
        : 'contractor_admin';
      const status: RegistrationCommStatus = isPlatformOwner
        ? input.status || 'awaiting_subscriber'
        : 'open';
      const record: RegistrationCommRecord = {
        id,
        tenantId: targetTenant.id,
        companyName: clampStr(targetTenant.companyName, 140) || targetTenant.id,
        senderUid: user.uid,
        senderEmail: clampStr(user.email || PLATFORM_OWNER_EMAIL, 180).toLowerCase(),
        senderName:
          clampStr(user.displayName || (isPlatformOwner ? 'Platform Owner' : 'Subscriber Admin'), 120) ||
          'Platform User',
        senderRole,
        recipientEmail: clampStr(
          input.recipientEmail || (isPlatformOwner ? targetTenant.ownerEmail : PLATFORM_OWNER_EMAIL),
          180
        ).toLowerCase(),
        category: input.category,
        subject: clampStr(input.subject, 160) || 'Registration Update',
        body: clampStr(input.body, 2000),
        status,
        pinned: false,
        createdAtLabel: new Date().toLocaleString(),
        createdAtMs: Date.now(),
      };
      const path = `registrationComms/${id}`;
      try {
        await setDoc(doc(db, 'registrationComms', id), {
          tenantId: record.tenantId,
          companyName: record.companyName,
          senderUid: record.senderUid,
          senderEmail: record.senderEmail,
          senderName: record.senderName,
          senderRole: record.senderRole,
          recipientEmail: record.recipientEmail,
          category: record.category,
          subject: record.subject,
          body: record.body,
          status: record.status,
          pinned: false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, path);
      }
      return record;
    },
    [isContractorAdmin, isPlatformOwner, user, tenants, activeTenant]
  );

  const updateRegistrationCommStatus = useCallback(
    async (commId: string, status: RegistrationCommStatus) => {
      if (!isContractorAdmin) throw new Error('Administrator authorization required.');
      const path = `registrationComms/${commId}`;
      try {
        await updateDoc(doc(db, 'registrationComms', commId), {
          status,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [isContractorAdmin]
  );

  const toggleRegistrationCommPinned = useCallback(
    async (commId: string) => {
      if (!isPlatformOwner) throw new Error('Platform Owner authorization required.');
      const target = registrationComms.find((c) => c.id === commId);
      if (!target) return;
      const path = `registrationComms/${commId}`;
      try {
        await updateDoc(doc(db, 'registrationComms', commId), {
          pinned: !target.pinned,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [isPlatformOwner, registrationComms]
  );

  const deleteRegistrationComm = useCallback(
    async (commId: string) => {
      if (!isPlatformOwner) throw new Error('Platform Owner authorization required.');
      const path = `registrationComms/${commId}`;
      try {
        await deleteDoc(doc(db, 'registrationComms', commId));
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, path);
      }
    },
    [isPlatformOwner]
  );

  // ===========================================================================
  // LIVE 5-LAYER REGISTRATION ARCHITECTURE ANALYSIS (PLATFORM OWNER ONLY)
  // ===========================================================================
  const runRegistrationLayerAnalysis = useCallback(async (): Promise<RegistrationLayerReport> => {
    if (!isPlatformOwner) {
      throw new Error('Platform Owner authorization required to run registration layer analysis.');
    }

    const analyzedTenants = tenants.slice(0, 40);
    const tenantIdSet = new Set(analyzedTenants.map((t) => t.id));
    const orphanDomains = domainBindings.filter((b) => !tenantIdSet.has(b.tenantId));

    const perTenantResults = await Promise.all(
      analyzedTenants.map(async (tenant): Promise<TenantRegistrationAuditRow> => {
        const [membersSnap, invitesSnap, storefrontSnap] = await Promise.all([
          getDocs(query(collection(db, 'tenants', tenant.id, 'members'), limit(100))),
          getDocs(query(collection(db, 'tenants', tenant.id, 'invites'), limit(100))),
          getDoc(doc(db, 'tenants', tenant.id, 'public', 'storefront')),
        ]);

        let activeMembers = 0;
        let pausedMembers = 0;
        let adminCount = 0;
        let fieldCrewCount = 0;

        membersSnap.docs.forEach((d) => {
          const v = d.data();
          const isActive = Boolean(v.active ?? true);
          if (isActive) activeMembers++;
          else pausedMembers++;
          if (v.role === 'contractor_admin') adminCount++;
          else fieldCrewCount++;
        });

        let pendingInvites = 0;
        let claimedInvites = 0;
        invitesSnap.docs.forEach((d) => {
          const v = d.data();
          if (v.status === 'claimed') claimedInvites++;
          else pendingInvites++;
        });

        const tenantDomains = domainBindings.filter((b) => b.tenantId === tenant.id && b.active);
        const storefrontReady = storefrontSnap.exists();
        const openComms = registrationComms.filter(
          (c) => c.tenantId === tenant.id && c.status !== 'resolved'
        ).length;

        const issues: string[] = [];
        let score = 100;

        if (tenant.licenseStatus === 'suspended') {
          issues.push('License suspended');
          score -= 35;
        } else if (tenant.licenseStatus === 'trial') {
          issues.push('Trial license active');
          score -= 5;
        }
        if (!tenant.ownerEmail) {
          issues.push('Missing subscriber owner email');
          score -= 20;
        }
        if (tenant.id !== FOUNDING_TENANT_ID && adminCount === 0) {
          if (pendingInvites > 0) {
            issues.push('Admin invite still unclaimed');
            score -= 15;
          } else {
            issues.push('No Contractor Admin assigned or invited');
            score -= 25;
          }
        }
        if (activeMembers > tenant.seatLimit) {
          issues.push(`Over seat limit (${activeMembers}/${tenant.seatLimit})`);
          score -= 20;
        }
        if (tenant.primaryDomain && tenantDomains.length === 0) {
          issues.push('Primary domain not bound in /domainBindings');
          score -= 15;
        }
        if (!storefrontReady) {
          issues.push('Public storefront document missing');
          score -= 15;
        }

        return {
          tenantId: tenant.id,
          companyName: tenant.companyName,
          slug: tenant.slug,
          licenseStatus: tenant.licenseStatus,
          planTier: tenant.planTier,
          ownerEmail: tenant.ownerEmail,
          primaryDomain: tenant.primaryDomain,
          boundDomainsCount: tenantDomains.length,
          storefrontReady,
          activeMembers,
          pausedMembers,
          adminCount,
          fieldCrewCount,
          seatLimit: tenant.seatLimit,
          pendingInvites,
          claimedInvites,
          openComms,
          readinessScore: Math.max(0, Math.min(100, score)),
          issues,
        };
      })
    );

    const activeTenants = analyzedTenants.filter((t) => t.licenseStatus === 'active').length;
    const trialTenants = analyzedTenants.filter((t) => t.licenseStatus === 'trial').length;
    const suspendedTenants = analyzedTenants.filter((t) => t.licenseStatus === 'suspended').length;
    const totalActiveSeats = perTenantResults.reduce((s, r) => s + r.activeMembers, 0);
    const totalSeatCapacity = perTenantResults.reduce((s, r) => s + r.seatLimit, 0);
    const totalPendingInvites = perTenantResults.reduce((s, r) => s + r.pendingInvites, 0);
    const totalClaimedInvites = perTenantResults.reduce((s, r) => s + r.claimedInvites, 0);
    const totalInvites = totalPendingInvites + totalClaimedInvites;
    const inviteClaimRatePct =
      totalInvites > 0 ? Math.round((totalClaimedInvites / totalInvites) * 100) : 100;

    const healthFromScore = (score: number): RegistrationLayerHealth =>
      score >= 85 ? 'healthy' : score >= 60 ? 'warning' : 'critical';

    // Layer 1: Provisioning & Licensing
    const missingEmailCount = perTenantResults.filter((r) => !r.ownerEmail).length;
    const l1Score = Math.max(
      20,
      100 - missingEmailCount * 15 - suspendedTenants * 10
    );
    const l1Findings: string[] = [];
    if (missingEmailCount > 0) {
      l1Findings.push(`${missingEmailCount} subscriber(s) are missing an owner contact email.`);
    }
    if (suspendedTenants > 0) {
      l1Findings.push(`${suspendedTenants} subscriber workspace(s) are currently suspended.`);
    }
    if (trialTenants > 0) {
      l1Findings.push(`${trialTenants} subscriber(s) are on Trial status awaiting conversion.`);
    }
    if (l1Findings.length === 0) {
      l1Findings.push('All provisioned subscribers have valid license tiers and owner contact emails.');
    }

    // Layer 2: Domain & Host Routing
    const unboundPrimaryCount = perTenantResults.filter(
      (r) => r.primaryDomain && r.boundDomainsCount === 0
    ).length;
    const l2Score = Math.max(
      20,
      100 - orphanDomains.length * 20 - unboundPrimaryCount * 20
    );
    const l2Findings: string[] = [];
    if (orphanDomains.length > 0) {
      l2Findings.push(
        `${orphanDomains.length} orphan domain binding(s) point to missing/deleted tenants.`
      );
    }
    if (unboundPrimaryCount > 0) {
      l2Findings.push(
        `${unboundPrimaryCount} subscriber(s) have a primary domain listed without an active /domainBindings route.`
      );
    }
    if (l2Findings.length === 0) {
      l2Findings.push(
        `${domainBindings.length} active custom domain route(s) verified with zero orphan records.`
      );
    }

    // Layer 3: Verified-Email Invites & Claim Funnel
    const l3Score =
      totalInvites === 0
        ? 95
        : Math.max(30, Math.min(100, Math.round(50 + inviteClaimRatePct * 0.5)));
    const l3Findings: string[] = [];
    if (totalPendingInvites > 0) {
      l3Findings.push(
        `${totalPendingInvites} pending verified-email invite(s) waiting for Google Sign-In claim.`
      );
    }
    if (totalInvites === 0) {
      l3Findings.push('No pending invites bottlenecked; invite claim gate is ready for new crew/admins.');
    } else {
      l3Findings.push(
        `${totalClaimedInvites} of ${totalInvites} invite(s) claimed (${inviteClaimRatePct}% conversion).`
      );
    }

    // Layer 4: Master Gate Membership & RBAC Roles
    const noAdminTenants = perTenantResults.filter(
      (r) => r.tenantId !== FOUNDING_TENANT_ID && r.adminCount === 0
    ).length;
    const overSeatTenants = perTenantResults.filter((r) => r.activeMembers > r.seatLimit).length;
    const l4Score = Math.max(20, 100 - noAdminTenants * 18 - overSeatTenants * 25);
    const l4Findings: string[] = [];
    if (noAdminTenants > 0) {
      l4Findings.push(
        `${noAdminTenants} non-founding subscriber(s) have no claimed Contractor Admin member yet.`
      );
    }
    if (overSeatTenants > 0) {
      l4Findings.push(`${overSeatTenants} subscriber(s) exceed their allocated seat limit.`);
    }
    l4Findings.push(
      `${allUserMemberships.length} cross-tenant user profile(s) indexed in /userMemberships with verified-email Master Gate enforcement.`
    );

    // Layer 5: Storefront Readiness & Registration Comms
    const missingStorefronts = perTenantResults.filter((r) => !r.storefrontReady).length;
    const unresolvedComms = registrationComms.filter((c) => c.status !== 'resolved').length;
    const l5Score = Math.max(
      25,
      100 - missingStorefronts * 20 - Math.min(25, unresolvedComms * 5)
    );
    const l5Findings: string[] = [];
    if (missingStorefronts > 0) {
      l5Findings.push(`${missingStorefronts} subscriber(s) are missing a seeded public storefront document.`);
    }
    if (unresolvedComms > 0) {
      l5Findings.push(
        `${unresolvedComms} open registration communication thread(s) need Owner or Subscriber follow-up.`
      );
    }
    if (missingStorefronts === 0 && unresolvedComms === 0) {
      l5Findings.push('All subscriber storefronts are seeded and registration communications are clear.');
    }

    const layers: RegistrationLayerMetric[] = [
      {
        id: 'layer_provisioning',
        layerNumber: 1,
        title: 'Tenant Provisioning & Licensing',
        subtitle: '/tenants collection · Plan tiers, status & owner contact',
        health: healthFromScore(l1Score),
        score: l1Score,
        summary: `${activeTenants} active · ${trialTenants} trial · ${suspendedTenants} suspended`,
        findings: l1Findings,
      },
      {
        id: 'layer_domains',
        layerNumber: 2,
        title: 'Custom Domain & Host Routing',
        subtitle: '/domainBindings · DNS host-to-tenant resolution',
        health: healthFromScore(l2Score),
        score: l2Score,
        summary: `${domainBindings.length} bound host(s) · ${orphanDomains.length} orphan`,
        findings: l2Findings,
      },
      {
        id: 'layer_invites',
        layerNumber: 3,
        title: 'Verified-Email Invite Funnel',
        subtitle: '/tenants/{id}/invites · Auto-claim on Google Sign-In',
        health: healthFromScore(l3Score),
        score: l3Score,
        summary: `${totalPendingInvites} pending · ${totalClaimedInvites} claimed (${inviteClaimRatePct}%)`,
        findings: l3Findings,
      },
      {
        id: 'layer_rbac',
        layerNumber: 4,
        title: 'Master Gate RBAC & Seat Capacity',
        subtitle: '/members & /userMemberships · Admin vs Employee Light',
        health: healthFromScore(l4Score),
        score: l4Score,
        summary: `${totalActiveSeats} / ${totalSeatCapacity} active seats · ${allUserMemberships.length} indexed users`,
        findings: l4Findings,
      },
      {
        id: 'layer_storefront_comms',
        layerNumber: 5,
        title: 'Storefront Readiness & Comms',
        subtitle: '/public/storefront & /registrationComms · Go-live posture',
        health: healthFromScore(l5Score),
        score: l5Score,
        summary: `${analyzedTenants.length - missingStorefronts}/${analyzedTenants.length} storefronts live · ${unresolvedComms} open comms`,
        findings: l5Findings,
      },
    ];

    const overallScore = Math.round(
      layers.reduce((sum, l) => sum + l.score, 0) / layers.length
    );

    return {
      analyzedAt: new Date().toLocaleString(),
      overallScore,
      totalTenants: analyzedTenants.length,
      activeTenants,
      trialTenants,
      suspendedTenants,
      totalActiveSeats,
      totalSeatCapacity,
      totalPendingInvites,
      totalClaimedInvites,
      inviteClaimRatePct,
      totalUserMemberships: allUserMemberships.length,
      boundDomainsCount: domainBindings.length,
      orphanDomainsCount: orphanDomains.length,
      layers,
      tenantAudits: perTenantResults,
    };
  }, [isPlatformOwner, tenants, domainBindings, allUserMemberships, registrationComms]);

  // ===========================================================================
  // TENANT-SCOPED OPERATIONAL CRUD
  // ===========================================================================
  const addEmployee = useCallback(
    async (input: { name: string; role: string; hourlyRate: number; phone: string }) => {
      const id = makeSafeDocId('emp');
      const ownerId = user?.uid ?? 'local_contractor';
      const record: EmployeeRecord = {
        id,
        ownerId,
        name: clampStr(input.name, 120) || 'Crew Member',
        role: clampStr(input.role, 80) || 'Technician',
        hourlyRate: clampNum(input.hourlyRate, 0, 2000),
        phone: clampStr(input.phone, 40),
        active: true,
      };
      if (isContractorAdmin && user) {
        const path = `tenants/${activeTenantId}/employees/${id}`;
        try {
          await setDoc(doc(db, 'tenants', activeTenantId, 'employees', id), {
            ownerId: user.uid,
            name: record.name,
            role: record.role,
            hourlyRate: record.hourlyRate,
            phone: record.phone,
            active: true,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.CREATE, path);
        }
      } else {
        setEmployees((prev) => [...prev, record]);
      }
      return record;
    },
    [isContractorAdmin, user, activeTenantId]
  );

  const toggleEmployeeActive = useCallback(
    async (id: string) => {
      const target = employees.find((e) => e.id === id);
      if (!target) return;
      const nextActive = !target.active;
      if (isContractorAdmin && user) {
        const path = `tenants/${activeTenantId}/employees/${id}`;
        try {
          await updateDoc(doc(db, 'tenants', activeTenantId, 'employees', id), {
            active: nextActive,
            updatedAt: serverTimestamp(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.UPDATE, path);
        }
      } else {
        setEmployees((prev) =>
          prev.map((e) => (e.id === id ? { ...e, active: nextActive } : e))
        );
      }
    },
    [employees, isContractorAdmin, user, activeTenantId]
  );

  const deleteEmployee = useCallback(
    async (id: string) => {
      if (isContractorAdmin && user) {
        const path = `tenants/${activeTenantId}/employees/${id}`;
        try {
          await deleteDoc(doc(db, 'tenants', activeTenantId, 'employees', id));
        } catch (error) {
          handleFirestoreError(error, OperationType.DELETE, path);
        }
      } else {
        setEmployees((prev) => prev.filter((e) => e.id !== id));
      }
    },
    [isContractorAdmin, user, activeTenantId]
  );

  const addTimeEntry = useCallback(
    async (input: {
      employeeId: string;
      estimateNumericId?: number | null;
      projectName: string;
      workDate: string;
      hours: number;
      billable: boolean;
      notes: string;
    }) => {
      const emp = employees.find((e) => e.id === input.employeeId);
      const isSelfFallback = !emp && input.employeeId === '__self__';
      if (!emp && !isSelfFallback) throw new Error('Select a valid crew member first.');
      const id = makeSafeDocId('time');
      const hours = clampNum(input.hours, 0.25, 24);
      const hourlyRate = emp ? clampNum(emp.hourlyRate, 0, 2000) : 0;
      const laborCost = Math.round(hours * hourlyRate * 100) / 100;
      const record: TimeEntryRecord = {
        id,
        ownerId: user?.uid ?? 'local_contractor',
        employeeId: emp ? emp.id : user?.uid ?? makeSafeDocId('self'),
        employeeName: emp
          ? emp.name
          : clampStr(user?.displayName || user?.email || 'Field Crew Member', 120),
        estimateNumericId: input.estimateNumericId ?? null,
        projectName: clampStr(input.projectName, 200) || 'General Job Site',
        workDate: clampStr(input.workDate, 32) || new Date().toISOString().slice(0, 10),
        hours,
        hourlyRate,
        laborCost,
        billable: input.billable,
        approved: false,
        notes: clampStr(input.notes, 500),
      };
      if (isVerifiedContractor && user) {
        const path = `tenants/${activeTenantId}/timeEntries/${id}`;
        try {
          await setDoc(doc(db, 'tenants', activeTenantId, 'timeEntries', id), {
            ownerId: user.uid,
            employeeId: record.employeeId,
            employeeName: record.employeeName,
            estimateNumericId: record.estimateNumericId ?? null,
            projectName: record.projectName,
            workDate: record.workDate,
            hours: record.hours,
            hourlyRate: record.hourlyRate,
            laborCost: record.laborCost,
            billable: record.billable,
            approved: false,
            notes: record.notes,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.CREATE, path);
        }
      } else {
        setTimeEntries((prev) => [record, ...prev]);
      }
    },
    [employees, isVerifiedContractor, user, activeTenantId]
  );

  const toggleTimeEntryApproved = useCallback(
    async (id: string) => {
      if (!isContractorAdmin) return;
      const target = timeEntries.find((t) => t.id === id);
      if (!target) return;
      const nextApproved = !target.approved;
      if (user) {
        const path = `tenants/${activeTenantId}/timeEntries/${id}`;
        try {
          await updateDoc(doc(db, 'tenants', activeTenantId, 'timeEntries', id), {
            approved: nextApproved,
            updatedAt: serverTimestamp(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.UPDATE, path);
        }
      } else {
        setTimeEntries((prev) =>
          prev.map((t) => (t.id === id ? { ...t, approved: nextApproved } : t))
        );
      }
    },
    [timeEntries, isContractorAdmin, user, activeTenantId]
  );

  const deleteTimeEntry = useCallback(
    async (id: string) => {
      if (!isContractorAdmin) return;
      if (user) {
        const path = `tenants/${activeTenantId}/timeEntries/${id}`;
        try {
          await deleteDoc(doc(db, 'tenants', activeTenantId, 'timeEntries', id));
        } catch (error) {
          handleFirestoreError(error, OperationType.DELETE, path);
        }
      } else {
        setTimeEntries((prev) => prev.filter((t) => t.id !== id));
      }
    },
    [isContractorAdmin, user, activeTenantId]
  );

  const addExpense = useCallback(
    async (input: {
      estimateNumericId?: number | null;
      projectName: string;
      category: ExpenseCategory;
      vendor: string;
      description: string;
      amount: number;
      expenseDate: string;
    }) => {
      const id = makeSafeDocId('exp');
      const record: ExpenseRecord = {
        id,
        ownerId: user?.uid ?? 'local_contractor',
        estimateNumericId: input.estimateNumericId ?? null,
        projectName: clampStr(input.projectName, 200),
        category: input.category,
        vendor: clampStr(input.vendor, 140) || 'Supplier',
        description: clampStr(input.description, 400),
        amount: clampNum(input.amount, 0, 10000000),
        expenseDate: clampStr(input.expenseDate, 32) || new Date().toISOString().slice(0, 10),
      };
      if (isContractorAdmin && user) {
        const path = `tenants/${activeTenantId}/expenses/${id}`;
        try {
          await setDoc(doc(db, 'tenants', activeTenantId, 'expenses', id), {
            ownerId: user.uid,
            estimateNumericId: record.estimateNumericId ?? null,
            projectName: record.projectName,
            category: record.category,
            vendor: record.vendor,
            description: record.description,
            amount: record.amount,
            expenseDate: record.expenseDate,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.CREATE, path);
        }
      } else {
        setExpenses((prev) => [record, ...prev]);
      }
    },
    [isContractorAdmin, user, activeTenantId]
  );

  const deleteExpense = useCallback(
    async (id: string) => {
      if (isContractorAdmin && user) {
        const path = `tenants/${activeTenantId}/expenses/${id}`;
        try {
          await deleteDoc(doc(db, 'tenants', activeTenantId, 'expenses', id));
        } catch (error) {
          handleFirestoreError(error, OperationType.DELETE, path);
        }
      } else {
        setExpenses((prev) => prev.filter((e) => e.id !== id));
      }
    },
    [isContractorAdmin, user, activeTenantId]
  );

  // Public Quote Request routed directly into activeTenantId's isolated lead inbox
  const submitPublicQuoteRequest = useCallback(
    async (input: {
      name: string;
      email: string;
      phone: string;
      address: string;
      serviceType: string;
      timeline: string;
      estimatedSqFt?: number;
      ballparkLow?: number;
      ballparkHigh?: number;
      scopeDescription: string;
      measurementsSummary?: string;
      projectDescription?: string;
      additionalNotes?: string;
      projectCondition?: string;
      renovationProjectType?: string;
      isPreliminaryEstimate?: boolean;
      leadSource?: QuoteLeadSource;
      communicationOptIn?: boolean;
    }) => {
      const id = makeSafeDocId('lead');
      const payload: Record<string, unknown> = {
        name: clampStr(input.name, 120),
        email: clampStr(input.email, 180),
        phone: clampStr(input.phone, 40),
        address: clampStr(input.address, 240),
        serviceType: clampStr(input.serviceType, 100),
        timeline: clampStr(input.timeline, 60),
        scopeDescription: clampStr(input.scopeDescription, 2000),
        status: 'new',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (input.estimatedSqFt != null && input.estimatedSqFt > 0) {
        payload.estimatedSqFt = clampNum(input.estimatedSqFt, 0, 500000);
      }
      if (input.ballparkLow != null && input.ballparkLow >= 0) {
        payload.ballparkLow = clampNum(input.ballparkLow, 0, 10000000);
      }
      if (input.ballparkHigh != null && input.ballparkHigh >= 0) {
        payload.ballparkHigh = clampNum(input.ballparkHigh, 0, 10000000);
      }
      if (input.measurementsSummary?.trim()) {
        payload.measurementsSummary = clampStr(input.measurementsSummary, 1000);
      }
      if (input.projectDescription?.trim()) {
        payload.projectDescription = clampStr(input.projectDescription, 1000);
      }
      if (input.additionalNotes?.trim()) {
        payload.additionalNotes = clampStr(input.additionalNotes, 1000);
      }
      if (input.projectCondition?.trim()) {
        payload.projectCondition = clampStr(input.projectCondition, 200);
      }
      if (input.renovationProjectType?.trim()) {
        payload.renovationProjectType = clampStr(input.renovationProjectType, 120);
      }
      if (typeof input.isPreliminaryEstimate === 'boolean') {
        payload.isPreliminaryEstimate = input.isPreliminaryEstimate;
      }
      if (input.leadSource) {
        payload.leadSource = input.leadSource;
      }
      if (typeof input.communicationOptIn === 'boolean') {
        payload.communicationOptIn = input.communicationOptIn;
      }

      const path = `tenants/${activeTenantId}/quoteRequests/${id}`;
      try {
        await setDoc(doc(db, 'tenants', activeTenantId, 'quoteRequests', id), payload);
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, path);
      }

      if (!isContractorAdmin) {
        const localLead: QuoteRequestLead = {
          id,
          name: String(payload.name),
          email: String(payload.email),
          phone: String(payload.phone),
          address: String(payload.address),
          serviceType: String(payload.serviceType),
          timeline: String(payload.timeline),
          estimatedSqFt: input.estimatedSqFt,
          ballparkLow: input.ballparkLow,
          ballparkHigh: input.ballparkHigh,
          scopeDescription: String(payload.scopeDescription),
          measurementsSummary: input.measurementsSummary,
          projectDescription: input.projectDescription,
          additionalNotes: input.additionalNotes,
          projectCondition: input.projectCondition,
          renovationProjectType: input.renovationProjectType,
          isPreliminaryEstimate: input.isPreliminaryEstimate,
          leadSource: input.leadSource,
          communicationOptIn: input.communicationOptIn,
          status: 'new',
          convertedEstimateId: null,
          createdAtLabel: new Date().toLocaleDateString(),
        };
        setQuoteRequests((prev) => [localLead, ...prev]);
      }

      return id;
    },
    [activeTenantId, isContractorAdmin]
  );

  // Employee Communications & Job Checklists CRUD
  const createCrewChecklist = useCallback(
    async (input: {
      title: string;
      projectName: string;
      assignedTo: string;
      dueDate: string;
      priority: CrewChecklistPriority;
      itemLabels: string[];
      notes?: string;
    }): Promise<CrewChecklistRecord> => {
      const id = makeSafeDocId('chk');
      const items: CrewChecklistItem[] = input.itemLabels
        .map((label) => clampStr(label, 180))
        .filter(Boolean)
        .slice(0, 40)
        .map((label, idx) => ({
          id: `i_${idx + 1}_${Math.random().toString(36).slice(2, 6)}`,
          label,
          done: false,
          completedBy: '',
          completedAt: '',
        }));

      const record: CrewChecklistRecord = {
        id,
        ownerId: user?.uid ?? 'local_contractor',
        title: clampStr(input.title, 160) || 'Job-Site Checklist',
        projectName: clampStr(input.projectName, 200),
        assignedTo: clampStr(input.assignedTo, 120) || 'All Crew',
        dueDate: clampStr(input.dueDate, 32),
        priority: input.priority === 'urgent' ? 'urgent' : 'standard',
        status: 'open',
        items,
        notes: clampStr(input.notes, 1000),
        createdAtLabel: new Date().toLocaleDateString(),
      };

      if (isVerifiedContractor && user) {
        const path = `tenants/${activeTenantId}/crewChecklists/${id}`;
        try {
          await setDoc(doc(db, 'tenants', activeTenantId, 'crewChecklists', id), {
            ownerId: user.uid,
            title: record.title,
            projectName: record.projectName,
            assignedTo: record.assignedTo,
            dueDate: record.dueDate,
            priority: record.priority,
            status: record.status,
            items: record.items,
            notes: record.notes,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.CREATE, path);
        }
      } else {
        setCrewChecklists((prev) => [record, ...prev]);
      }

      return record;
    },
    [isVerifiedContractor, user, activeTenantId]
  );

  const toggleCrewChecklistItem = useCallback(
    async (checklistId: string, itemId: string) => {
      const target = crewChecklists.find((c) => c.id === checklistId);
      if (!target) return;
      const actorName = clampStr(user?.displayName || user?.email || 'Crew Member', 120);
      const stamp = new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
      const nextItems: CrewChecklistItem[] = target.items.map((it) =>
        it.id === itemId
          ? {
              ...it,
              done: !it.done,
              completedBy: !it.done ? actorName : '',
              completedAt: !it.done ? stamp : '',
            }
          : it
      );
      const doneCount = nextItems.filter((i) => i.done).length;
      const nextStatus: CrewChecklistStatus =
        nextItems.length > 0 && doneCount === nextItems.length
          ? 'completed'
          : doneCount > 0
            ? 'in_progress'
            : 'open';

      if (isVerifiedContractor && user) {
        const path = `tenants/${activeTenantId}/crewChecklists/${checklistId}`;
        try {
          await updateDoc(doc(db, 'tenants', activeTenantId, 'crewChecklists', checklistId), {
            items: nextItems,
            status: nextStatus,
            updatedAt: serverTimestamp(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.UPDATE, path);
        }
      } else {
        setCrewChecklists((prev) =>
          prev.map((c) =>
            c.id === checklistId ? { ...c, items: nextItems, status: nextStatus } : c
          )
        );
      }
    },
    [crewChecklists, isVerifiedContractor, user, activeTenantId]
  );

  const updateCrewChecklistNotes = useCallback(
    async (checklistId: string, notes: string) => {
      const cleanNotes = clampStr(notes, 1000);
      if (isVerifiedContractor && user) {
        const path = `tenants/${activeTenantId}/crewChecklists/${checklistId}`;
        try {
          await updateDoc(doc(db, 'tenants', activeTenantId, 'crewChecklists', checklistId), {
            notes: cleanNotes,
            updatedAt: serverTimestamp(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.UPDATE, path);
        }
      } else {
        setCrewChecklists((prev) =>
          prev.map((c) => (c.id === checklistId ? { ...c, notes: cleanNotes } : c))
        );
      }
    },
    [isVerifiedContractor, user, activeTenantId]
  );

  const deleteCrewChecklist = useCallback(
    async (checklistId: string) => {
      if (!isContractorAdmin) return;
      if (user) {
        const path = `tenants/${activeTenantId}/crewChecklists/${checklistId}`;
        try {
          await deleteDoc(doc(db, 'tenants', activeTenantId, 'crewChecklists', checklistId));
        } catch (error) {
          handleFirestoreError(error, OperationType.DELETE, path);
        }
      } else {
        setCrewChecklists((prev) => prev.filter((c) => c.id !== checklistId));
      }
    },
    [isContractorAdmin, user, activeTenantId]
  );

  const postCrewMessage = useCallback(
    async (input: {
      channel: CrewMessageChannel;
      projectName?: string;
      body: string;
      urgent?: boolean;
      pinned?: boolean;
    }) => {
      const cleanBody = clampStr(input.body, 1500);
      if (!cleanBody) return;
      const id = makeSafeDocId('msg');
      const authorName = clampStr(user?.displayName || user?.email || 'Team Member', 120);
      const authorRole: 'platform_owner' | 'contractor_admin' | 'contractor_field' =
        platformRole === 'platform_owner'
          ? 'platform_owner'
          : platformRole === 'contractor_admin'
            ? 'contractor_admin'
            : 'contractor_field';
      const pinned = isContractorAdmin ? Boolean(input.pinned) : false;
      const urgent = Boolean(input.urgent);
      const projectName = clampStr(input.projectName, 200);

      if (isVerifiedContractor && user) {
        const path = `tenants/${activeTenantId}/crewMessages/${id}`;
        try {
          await setDoc(doc(db, 'tenants', activeTenantId, 'crewMessages', id), {
            ownerId: user.uid,
            authorName,
            authorRole,
            channel: input.channel,
            projectName,
            body: cleanBody,
            urgent,
            pinned,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.CREATE, path);
        }
      } else {
        setCrewMessages((prev) => [
          {
            id,
            ownerId: user?.uid ?? 'local_contractor',
            authorName,
            authorRole,
            channel: input.channel,
            projectName,
            body: cleanBody,
            urgent,
            pinned,
            createdAtLabel: 'Just now',
            createdAtMs: Date.now(),
          },
          ...prev,
        ]);
      }
    },
    [isVerifiedContractor, isContractorAdmin, user, platformRole, activeTenantId]
  );

  const toggleCrewMessagePinned = useCallback(
    async (messageId: string) => {
      if (!isContractorAdmin) return;
      const target = crewMessages.find((m) => m.id === messageId);
      if (!target) return;
      if (user) {
        const path = `tenants/${activeTenantId}/crewMessages/${messageId}`;
        try {
          await updateDoc(doc(db, 'tenants', activeTenantId, 'crewMessages', messageId), {
            pinned: !target.pinned,
            updatedAt: serverTimestamp(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.UPDATE, path);
        }
      } else {
        setCrewMessages((prev) =>
          prev.map((m) => (m.id === messageId ? { ...m, pinned: !m.pinned } : m))
        );
      }
    },
    [isContractorAdmin, crewMessages, user, activeTenantId]
  );

  const deleteCrewMessage = useCallback(
    async (messageId: string) => {
      if (isVerifiedContractor && user) {
        const path = `tenants/${activeTenantId}/crewMessages/${messageId}`;
        try {
          await deleteDoc(doc(db, 'tenants', activeTenantId, 'crewMessages', messageId));
        } catch (error) {
          handleFirestoreError(error, OperationType.DELETE, path);
        }
      } else {
        setCrewMessages((prev) => prev.filter((m) => m.id !== messageId));
      }
    },
    [isVerifiedContractor, user, activeTenantId]
  );

  const updateLeadStatus = useCallback(
    async (leadId: string, status: QuoteRequestStatus, convertedEstimateId?: number | null) => {
      if (isContractorAdmin) {
        const path = `tenants/${activeTenantId}/quoteRequests/${leadId}`;
        try {
          const patch: Record<string, unknown> = {
            status,
            updatedAt: serverTimestamp(),
          };
          if (convertedEstimateId !== undefined) {
            patch.convertedEstimateId = convertedEstimateId;
          }
          await updateDoc(doc(db, 'tenants', activeTenantId, 'quoteRequests', leadId), patch);
        } catch (error) {
          handleFirestoreError(error, OperationType.UPDATE, path);
        }
      } else {
        setQuoteRequests((prev) =>
          prev.map((l) =>
            l.id === leadId
              ? {
                  ...l,
                  status,
                  convertedEstimateId:
                    convertedEstimateId !== undefined ? convertedEstimateId : l.convertedEstimateId,
                }
              : l
          )
        );
      }
    },
    [isContractorAdmin, activeTenantId]
  );

  const deleteLead = useCallback(
    async (leadId: string) => {
      if (isContractorAdmin) {
        const path = `tenants/${activeTenantId}/quoteRequests/${leadId}`;
        try {
          await deleteDoc(doc(db, 'tenants', activeTenantId, 'quoteRequests', leadId));
        } catch (error) {
          handleFirestoreError(error, OperationType.DELETE, path);
        }
      } else {
        setQuoteRequests((prev) => prev.filter((l) => l.id !== leadId));
      }
    },
    [isContractorAdmin, activeTenantId]
  );

  // Shared Client Proposals (tagged with tenantId)
  const publishSharedProposal = useCallback(
    async (input: {
      estimateNumericId: number;
      existingShareId?: string;
      companyName: string;
      companyLogoUrl?: string;
      companyTagline?: string;
      companyPhone?: string;
      companyEmail?: string;
      companyAddress?: string;
      customerName: string;
      projectName: string;
      docType: 'estimate' | 'proposal';
      date: string;
      validUntil: string;
      depositPercent: number;
      termsText: string;
      subtotal: number;
      discount: number;
      tax: number;
      grandTotal: number;
      currencySymbol: string;
      roomSummaries: SharedProposalRoomSummary[];
    }) => {
      const shareId =
        input.existingShareId && /^[a-zA-Z0-9_-]{4,128}$/.test(input.existingShareId)
          ? input.existingShareId
          : makeSafeDocId('prop');
      const ownerId = user?.uid ?? 'local_contractor';

      const snapshot: SharedProposalSnapshot = {
        shareId,
        ownerId,
        tenantId: activeTenantId,
        estimateNumericId: clampNum(input.estimateNumericId, 1, 999999999),
        companyName: clampStr(input.companyName, 160) || publicProfile.companyName,
        companyLogoUrl: clampStr(input.companyLogoUrl, 300000),
        companyTagline: clampStr(input.companyTagline, 180),
        companyPhone: clampStr(input.companyPhone, 40),
        companyEmail: clampStr(input.companyEmail, 180),
        companyAddress: clampStr(input.companyAddress, 240),
        customerName: clampStr(input.customerName, 160) || 'Valued Client',
        projectName: clampStr(input.projectName, 200) || 'Home Remodeling Project',
        docType: input.docType,
        date: clampStr(input.date, 32),
        validUntil: clampStr(input.validUntil, 32),
        depositPercent: clampNum(input.depositPercent, 0, 100),
        termsText: clampStr(input.termsText, 4000),
        subtotal: clampNum(input.subtotal, 0, 100000000),
        discount: clampNum(input.discount, 0, 100000000),
        tax: clampNum(input.tax, 0, 100000000),
        grandTotal: clampNum(input.grandTotal, 0, 100000000),
        currencySymbol: clampStr(input.currencySymbol, 8) || '$',
        roomSummaries: input.roomSummaries.slice(0, 50),
        clientStatus: 'pending',
        clientResponseNote: '',
      };

      if (isVerifiedContractor && user) {
        const path = `sharedProposals/${shareId}`;
        try {
          const ref = doc(db, 'sharedProposals', shareId);
          const existing = await getDoc(ref);
          const baseFields = {
            companyName: snapshot.companyName,
            companyLogoUrl: snapshot.companyLogoUrl ?? '',
            companyTagline: snapshot.companyTagline ?? '',
            companyPhone: snapshot.companyPhone ?? '',
            companyEmail: snapshot.companyEmail ?? '',
            companyAddress: snapshot.companyAddress ?? '',
            customerName: snapshot.customerName,
            projectName: snapshot.projectName,
            docType: snapshot.docType,
            date: snapshot.date,
            validUntil: snapshot.validUntil,
            depositPercent: snapshot.depositPercent,
            termsText: snapshot.termsText,
            subtotal: snapshot.subtotal,
            discount: snapshot.discount,
            tax: snapshot.tax,
            grandTotal: snapshot.grandTotal,
            currencySymbol: snapshot.currencySymbol,
            roomSummaries: snapshot.roomSummaries,
            updatedAt: serverTimestamp(),
          };
          if (existing.exists()) {
            await updateDoc(ref, {
              ...baseFields,
              clientStatus: 'pending',
              clientResponseNote: '',
            });
          } else {
            await setDoc(ref, {
              ownerId: user.uid,
              tenantId: activeTenantId,
              estimateNumericId: snapshot.estimateNumericId,
              ...baseFields,
              clientStatus: 'pending',
              clientResponseNote: '',
              createdAt: serverTimestamp(),
            });
          }
        } catch (error) {
          handleFirestoreError(error, OperationType.WRITE, path);
        }
      } else {
        setSharedProposals((prev) => {
          const exists = prev.some((p) => p.shareId === shareId);
          return exists ? prev.map((p) => (p.shareId === shareId ? snapshot : p)) : [snapshot, ...prev];
        });
      }

      return shareId;
    },
    [isVerifiedContractor, user, activeTenantId, publicProfile.companyName]
  );

  const fetchSharedProposal = useCallback(
    async (shareId: string): Promise<SharedProposalSnapshot | null> => {
      const localMatch = sharedProposals.find((s) => s.shareId === shareId);
      const path = `sharedProposals/${shareId}`;
      try {
        const snap = await getDoc(doc(db, 'sharedProposals', shareId));
        if (!snap.exists()) return localMatch ?? null;
        const v = snap.data();
        return {
          shareId: snap.id,
          ownerId: String(v.ownerId ?? ''),
          tenantId: v.tenantId ? String(v.tenantId) : undefined,
          estimateNumericId: Number(v.estimateNumericId ?? 0),
          companyName: String(v.companyName ?? ''),
          companyLogoUrl: v.companyLogoUrl ? String(v.companyLogoUrl) : '',
          companyTagline: v.companyTagline ? String(v.companyTagline) : '',
          companyPhone: v.companyPhone ? String(v.companyPhone) : '',
          companyEmail: v.companyEmail ? String(v.companyEmail) : '',
          companyAddress: v.companyAddress ? String(v.companyAddress) : '',
          customerName: String(v.customerName ?? ''),
          projectName: String(v.projectName ?? ''),
          docType: v.docType === 'proposal' ? 'proposal' : 'estimate',
          date: String(v.date ?? ''),
          validUntil: String(v.validUntil ?? ''),
          depositPercent: Number(v.depositPercent ?? 0),
          termsText: String(v.termsText ?? ''),
          subtotal: Number(v.subtotal ?? 0),
          discount: Number(v.discount ?? 0),
          tax: Number(v.tax ?? 0),
          grandTotal: Number(v.grandTotal ?? 0),
          currencySymbol: String(v.currencySymbol ?? '$'),
          roomSummaries: Array.isArray(v.roomSummaries) ? v.roomSummaries : [],
          clientStatus: (v.clientStatus as ClientProposalStatus) ?? 'pending',
          clientResponseNote: String(v.clientResponseNote ?? ''),
        };
      } catch (error) {
        if (localMatch) return localMatch;
        handleFirestoreError(error, OperationType.GET, path);
      }
    },
    [sharedProposals]
  );

  const submitClientProposalResponse = useCallback(
    async (
      shareId: string,
      status: Extract<ClientProposalStatus, 'approved' | 'revision_requested'>,
      note: string
    ) => {
      const cleanNote = clampStr(note, 1500);
      const path = `sharedProposals/${shareId}`;
      try {
        const ref = doc(db, 'sharedProposals', shareId);
        const snap = await getDoc(ref);
        if (snap.exists()) {
          await updateDoc(ref, {
            clientStatus: status,
            clientResponseNote: cleanNote,
            updatedAt: serverTimestamp(),
          });
        }
      } catch (error) {
        const isLocal = sharedProposals.some(
          (p) => p.shareId === shareId && p.ownerId === 'local_contractor'
        );
        if (!isLocal) {
          handleFirestoreError(error, OperationType.UPDATE, path);
        }
      }
      setSharedProposals((prev) =>
        prev.map((p) =>
          p.shareId === shareId
            ? { ...p, clientStatus: status, clientResponseNote: cleanNote }
            : p
        )
      );
    },
    [sharedProposals]
  );

  const savePublicProfile = useCallback(
    async (next: PublicProfileData) => {
      const clean: PublicProfileData = {
        companyName: clampStr(next.companyName, 140) || DEFAULT_PUBLIC_PROFILE.companyName,
        tagline: clampStr(next.tagline, 180),
        serviceArea: clampStr(next.serviceArea, 160),
        phoneDisplay: clampStr(next.phoneDisplay, 40),
        emailDisplay: clampStr(next.emailDisplay, 160),
        heroHeadline: clampStr(next.heroHeadline, 160) || DEFAULT_PUBLIC_PROFILE.heroHeadline,
        heroSubheadline:
          clampStr(next.heroSubheadline, 400) || DEFAULT_PUBLIC_PROFILE.heroSubheadline,
        squareEmblemUrl: clampStr(next.squareEmblemUrl, 300000),
        wideLogoUrl: clampStr(next.wideLogoUrl, 300000),
        documentLogoUrl: clampStr(next.documentLogoUrl, 300000),
        heroPhotoUrl: clampStr(next.heroPhotoUrl, 300000),
        heroFocusPosition:
          next.heroFocusPosition === 'top' || next.heroFocusPosition === 'bottom'
            ? next.heroFocusPosition
            : 'center',
        heroOverlayStrength: clampNum(
          next.heroOverlayStrength ?? DEFAULT_PUBLIC_PROFILE.heroOverlayStrength,
          40,
          85
        ),
        heroBackdropMode: next.heroBackdropMode === 'solid' ? 'solid' : 'photo',
        headerLogoMode:
          next.headerLogoMode === 'wide_logo' || next.headerLogoMode === 'text_only'
            ? next.headerLogoMode
            : 'emblem_and_text',
        footerLogoMode:
          next.footerLogoMode === 'emblem_and_text' || next.footerLogoMode === 'text_only'
            ? next.footerLogoMode
            : 'wide_logo',
        renovationLowPerSqFt: clampNum(
          next.renovationLowPerSqFt ?? DEFAULT_PUBLIC_PROFILE.renovationLowPerSqFt,
          0,
          5000
        ),
        renovationHighPerSqFt: clampNum(
          next.renovationHighPerSqFt ?? DEFAULT_PUBLIC_PROFILE.renovationHighPerSqFt,
          0,
          5000
        ),
      };
      if ((clean.renovationHighPerSqFt ?? 0) < (clean.renovationLowPerSqFt ?? 0)) {
        clean.renovationHighPerSqFt = clean.renovationLowPerSqFt;
      }
      const approxBytes = new Blob([JSON.stringify(clean)]).size;
      if (approxBytes > 920_000) {
        throw new Error(
          `Storefront artwork exceeds Firestore size limit (${Math.round(approxBytes / 1024)} KB / 920 KB). Please upload slightly smaller logos or hero photo.`
        );
      }
      setPublicProfile(clean);
      if (isContractorAdmin) {
        const path = `tenants/${activeTenantId}/public/storefront`;
        try {
          await setDoc(doc(db, 'tenants', activeTenantId, 'public', 'storefront'), {
            ...clean,
            updatedAt: serverTimestamp(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.WRITE, path);
        }
      }
    },
    [isContractorAdmin, activeTenantId]
  );

  const refreshPublicProfile = useCallback(async (): Promise<PublicProfileData | null> => {
    const storefrontRef = doc(db, 'tenants', activeTenantId, 'public', 'storefront');
    try {
      let snap;
      try {
        snap = await getDocFromServer(storefrontRef);
      } catch {
        snap = await getDoc(storefrontRef);
      }
      if (snap.exists()) {
        const mapped = mapPublicProfile(snap.data() as Record<string, unknown>);
        setPublicProfile(mapped);
        return mapped;
      }
    } catch {
      // Keep current profile if offline
    }
    return null;
  }, [activeTenantId]);

  const addGalleryPhoto = useCallback(
    async (input: {
      folderId: string;
      side: GalleryPhotoSide;
      title: string;
      caption: string;
      imageUrl: string;
    }): Promise<GalleryPhotoRecord> => {
      const photoId = makeSafeDocId('gal');
      const ownerId = user?.uid || 'local_admin';
      const cleanFolderId = input.folderId
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9_-]/g, '-')
        .slice(0, 64) || 'kitchens';
      const cleanSide: GalleryPhotoSide = input.side === 'exterior' ? 'exterior' : 'interior';
      const cleanTitle = clampStr(input.title, 120) || 'Project Showcase';
      const cleanCaption = clampStr(input.caption, 320);
      const cleanImageUrl = clampStr(input.imageUrl, 275000);
      if (!cleanImageUrl) {
        throw new Error('Please choose a valid photo to upload.');
      }

      const sortOrder = galleryPhotos.filter((p) => p.folderId === cleanFolderId).length;
      const record: GalleryPhotoRecord = {
        id: photoId,
        ownerId,
        folderId: cleanFolderId,
        side: cleanSide,
        title: cleanTitle,
        caption: cleanCaption,
        imageUrl: cleanImageUrl,
        sortOrder,
        published: true,
        createdAtLabel: new Date().toLocaleDateString(),
      };

      setGalleryPhotos((prev) => [record, ...prev]);

      if (isContractorAdmin && user) {
        const path = `tenants/${activeTenantId}/galleryPhotos/${photoId}`;
        try {
          await setDoc(doc(db, 'tenants', activeTenantId, 'galleryPhotos', photoId), {
            ownerId: user.uid,
            folderId: cleanFolderId,
            side: cleanSide,
            title: cleanTitle,
            caption: cleanCaption,
            imageUrl: cleanImageUrl,
            sortOrder,
            published: true,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.CREATE, path);
        }
      }

      return record;
    },
    [user, isContractorAdmin, activeTenantId, galleryPhotos]
  );

  const deleteGalleryPhoto = useCallback(
    async (photoId: string): Promise<void> => {
      setGalleryPhotos((prev) => prev.filter((p) => p.id !== photoId));
      if (isContractorAdmin && user) {
        const path = `tenants/${activeTenantId}/galleryPhotos/${photoId}`;
        try {
          await deleteDoc(doc(db, 'tenants', activeTenantId, 'galleryPhotos', photoId));
        } catch (error) {
          handleFirestoreError(error, OperationType.DELETE, path);
        }
      }
    },
    [user, isContractorAdmin, activeTenantId]
  );

  const value: CloudPlatformContextValue = {
    user,
    authReady,
    isVerifiedContractor,
    platformRole,
    isPlatformOwner,
    isContractorAdmin,
    isFieldUser,
    isAdmin,
    canEditPriceBook,
    canViewFinancials,
    canManageBranding,
    canManageTeam,
    authBusy,
    authError,
    signIn,
    signOut,
    activeTenantId,
    activeTenant,
    resolvedViaDomain,
    tenantResolving,
    tenants,
    domainBindings,
    masterTemplates,
    userMembership,
    allUserMemberships,
    tenantMembers,
    tenantInvites,
    registrationComms,
    subscriptionApplications,
    switchActiveTenant,
    createTenant,
    updateTenant,
    deleteTenant,
    bindDomainToTenant,
    unbindDomain,
    saveMasterTemplate,
    deleteMasterTemplate,
    applyMasterTemplateToTenant,
    migrateLegacyDataToFoundingTenant,
    runRegistrationLayerAnalysis,
    sendRegistrationComm,
    updateRegistrationCommStatus,
    toggleRegistrationCommPinned,
    deleteRegistrationComm,
    inviteTenantMember,
    updateTenantMember,
    updateTenantInvite,
    toggleTenantMemberActive,
    updateTenantMemberRole,
    revokeTenantMember,
    cancelTenantInvite,
    deleteUserAccountRecord,
    buildSubscribeMarketingUrl,
    submitSubscriptionApplication,
    updateSubscriptionApplication,
    approveSubscriptionApplication,
    rejectSubscriptionApplication,
    deleteSubscriptionApplication,
    mode,
    setMode,
    goBackMode,
    canGoBackMode,
    fieldAppVariant,
    setFieldAppVariant,
    fieldViewportMode,
    setFieldViewportMode,
    launchFieldAppVariant,
    isStandaloneFieldLaunch,
    isLockedStandaloneFieldHost,
    launchStandaloneFieldApp,
    exitStandaloneFieldMode,
    buildStandaloneFieldUrl,
    adminSection,
    setAdminSection,
    goBackAdminSection,
    canGoBackAdminSection,
    ownerSection,
    setOwnerSection,
    goBackOwnerSection,
    canGoBackOwnerSection,
    activeShareId,
    openClientProposal,
    employees,
    timeEntries,
    expenses,
    quoteRequests,
    sharedProposals,
    crewChecklists,
    crewMessages,
    galleryPhotos,
    publicProfile,
    loadingCloudData,
    addEmployee,
    toggleEmployeeActive,
    deleteEmployee,
    addTimeEntry,
    toggleTimeEntryApproved,
    deleteTimeEntry,
    createCrewChecklist,
    toggleCrewChecklistItem,
    updateCrewChecklistNotes,
    deleteCrewChecklist,
    postCrewMessage,
    toggleCrewMessagePinned,
    deleteCrewMessage,
    addExpense,
    deleteExpense,
    submitPublicQuoteRequest,
    updateLeadStatus,
    deleteLead,
    publishSharedProposal,
    fetchSharedProposal,
    submitClientProposalResponse,
    savePublicProfile,
    refreshPublicProfile,
    addGalleryPhoto,
    deleteGalleryPhoto,
  };

  return (
    <CloudPlatformContext.Provider value={value}>
      {children}
    </CloudPlatformContext.Provider>
  );
};

export function useCloudPlatform(): CloudPlatformContextValue {
  const ctx = useContext(CloudPlatformContext);
  if (!ctx) throw new Error('useCloudPlatform must be used inside CloudPlatformProvider');
  return ctx;
}
