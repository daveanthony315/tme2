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
  EmailDeliveryStatus,
  EmployeeRecord,
  ExpenseCategory,
  ExpenseRecord,
  FOUNDING_APP_DOMAIN,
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
  NotificationActorRole,
  NotificationAudience,
  NotificationCategory,
  NotificationPriority,
  NotificationSourceSurface,
  NotificationStatus,
  PENDING_ONBOARDING_TENANT_ID,
  PLATFORM_OWNER_EMAIL,
  PlatformNotificationRecord,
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
  UserWorkflowLockState,
  WebAdminSection,
  WorkspaceMode,
} from '../types/cloudModels';
import {
  isDedicatedFieldHost,
  isFieldPwaAllowedContext,
  isPreviewOrLocalHost,
  isPublicStorefrontHost,
  resolveFieldAppOrigin,
} from '../utils/hostRouting';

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
  lockedToPublicStorefront: boolean;
  fieldPwaEnabled: boolean;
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
    const publicHost = isPublicStorefrontHost(host);
    const nativeApp = isCapacitorNativePlatform();
    const installedStandalone = isStandaloneDisplayMode();
    const lockedToFieldHost = !publicHost && (dedicatedHost || installedStandalone || nativeApp);
    const fieldPwaEnabled = isFieldPwaAllowedContext(host, window.location.search, pathname);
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
        lockedToPublicStorefront: publicHost,
        fieldPwaEnabled,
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
        lockedToPublicStorefront: publicHost,
        fieldPwaEnabled,
        hasExplicitRoute: true,
        fieldVariant: 'full',
      };
    }

    // Strict customer-only lockdown on public website hosts (e.g., www.thehousedrcny.com)
    if (publicHost) {
      return {
        mode: 'public_site',
        shareId: null,
        tenantSlug,
        standaloneField: false,
        lockedToFieldHost: false,
        lockedToPublicStorefront: true,
        fieldPwaEnabled: false,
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
        lockedToPublicStorefront: false,
        fieldPwaEnabled,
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
        lockedToPublicStorefront: false,
        fieldPwaEnabled,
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
        lockedToPublicStorefront: false,
        fieldPwaEnabled,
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
        lockedToPublicStorefront: false,
        fieldPwaEnabled,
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
        lockedToPublicStorefront: false,
        fieldPwaEnabled,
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
        lockedToPublicStorefront: false,
        fieldPwaEnabled,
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
    lockedToPublicStorefront: false,
    fieldPwaEnabled: false,
    hasExplicitRoute: false,
    fieldVariant: 'full',
  };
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
  platformNotifications: PlatformNotificationRecord[];
  tenantNotifications: PlatformNotificationRecord[];
  notifications: PlatformNotificationRecord[];
  unreadNotificationCount: number;
  latestLiveAlert: PlatformNotificationRecord | null;
  dismissLatestLiveAlert: () => void;
  markNotificationStatus: (
    notifId: string,
    status: NotificationStatus,
    scope?: 'platform' | 'tenant',
    tenantIdOverride?: string
  ) => Promise<void>;
  markAllNotificationsRead: (scope?: 'platform' | 'tenant') => Promise<void>;
  deleteNotification: (
    notifId: string,
    scope?: 'platform' | 'tenant',
    tenantIdOverride?: string
  ) => Promise<void>;
  switchActiveTenant: (tenantId: string) => void;

  // Navigation Locks & Automatic Role Flows
  workflowLock: UserWorkflowLockState;
  allowedModes: WorkspaceMode[];
  canSwitchTenants: boolean;
  navigationLockNotice: string | null;
  clearNavigationLockNotice: () => void;
  buildEmployeeFieldUrl: (tenantSlugOverride?: string) => string;
  buildContractorAdminUrl: (tenantSlugOverride?: string) => string;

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

  // Owner <-> Subscriber & Pre-Approval Registration Email Communications
  sendRegistrationEmail: (input: {
    to: string;
    recipientName?: string;
    subject: string;
    body: string;
    category?: string;
    companyName?: string;
    actionUrl?: string;
    actionLabel?: string;
  }) => Promise<{
    ok: boolean;
    delivered: boolean;
    deliveryStatus: EmailDeliveryStatus;
    provider: string;
    mailtoUrl: string;
    messageId?: string;
    reason?: string;
  }>;
  sendRegistrationComm: (input: {
    tenantId: string;
    category: RegistrationCommCategory;
    subject: string;
    body: string;
    recipientEmail?: string;
    status?: RegistrationCommStatus;
    applicationId?: string;
    applicantUid?: string;
    sendEmailCopy?: boolean;
    actionUrl?: string;
    actionLabel?: string;
  }) => Promise<RegistrationCommRecord>;
  updateRegistrationCommStatus: (commId: string, status: RegistrationCommStatus) => Promise<void>;
  toggleRegistrationCommPinned: (commId: string) => Promise<void>;
  deleteRegistrationComm: (commId: string) => Promise<void>;

  // Tenant Team & Invite Management (Platform Owner + Contractor Admin)
  inviteTenantMember: (
    tenantId: string,
    input: { email: string; displayName: string; role: TenantMemberRole }
  ) => Promise<{
    emailDeliveryStatus: EmailDeliveryStatus;
    inviteUrl: string;
    mailtoUrl: string;
  }>;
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
  isLockedPublicStorefrontHost: boolean;
  isFieldPwaEnabled: boolean;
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
  const isLockedPublicStorefrontHost = initial.lockedToPublicStorefront;
  const isFieldPwaEnabled = initial.fieldPwaEnabled;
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
    {
      hostname: `tme.${FOUNDING_TENANT_DOMAIN}`,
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
  const [platformNotifications, setPlatformNotifications] = useState<PlatformNotificationRecord[]>([]);
  const [tenantNotifications, setTenantNotifications] = useState<PlatformNotificationRecord[]>([]);
  const [latestLiveAlert, setLatestLiveAlert] = useState<PlatformNotificationRecord | null>(null);
  const [navigationLockNotice, setNavigationLockNotice] = useState<string | null>(null);
  const hydratedPlatformNotifsRef = useRef<Set<string> | null>(null);
  const hydratedTenantNotifsRef = useRef<Set<string> | null>(null);
  const liveAlertTimerRef = useRef<number | null>(null);

  // User membership & active tenant member role (Master Gate)
  const [userMembership, setUserMembership] = useState<UserMembershipSummary | null>(null);
  const [activeMemberRole, setActiveMemberRole] = useState<TenantMemberRole | null>(null);
  const [membershipResolved, setMembershipResolved] = useState(false);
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

  const ownApplications = useMemo(() => {
    if (!user?.uid) return [];
    return subscriptionApplications.filter((a) => a.applicantUid === user.uid);
  }, [subscriptionApplications, user?.uid]);

  const pendingOwnApp = useMemo(
    () => ownApplications.find((a) => a.status === 'pending') || null,
    [ownApplications]
  );

  const approvedOwnApp = useMemo(
    () => ownApplications.find((a) => a.status === 'approved' && Boolean(a.approvedTenantId)) || null,
    [ownApplications]
  );

  const rejectedOwnApp = useMemo(
    () => ownApplications.find((a) => a.status === 'rejected') || null,
    [ownApplications]
  );

  const workflowLock: UserWorkflowLockState = useMemo(() => {
    if (isPlatformOwner) return 'platform_owner';
    if (user && user.emailVerified) {
      if (activeMemberRole === 'contractor_field') return 'employee_field_locked';
      if (activeMemberRole === 'contractor_admin') {
        if (activeTenant.licenseStatus === 'suspended') return 'subscriber_suspended';
        return 'contractor_admin_active';
      }
      if (pendingOwnApp) return 'subscriber_pending';
      if (rejectedOwnApp && !approvedOwnApp) return 'subscriber_rejected';
    }
    return 'public_visitor';
  }, [
    isPlatformOwner,
    user,
    activeMemberRole,
    activeTenant.licenseStatus,
    pendingOwnApp,
    rejectedOwnApp,
    approvedOwnApp,
  ]);

  const allowedModes: WorkspaceMode[] = useMemo(() => {
    if (isLockedPublicStorefrontHost) {
      return ['public_site', 'client_proposal', 'privacy_policy'];
    }
    if (workflowLock === 'platform_owner') {
      return [
        'platform_owner',
        'public_site',
        'web_admin',
        'field_app',
        'client_proposal',
        'privacy_policy',
        'subscribe',
      ];
    }
    if (workflowLock === 'employee_field_locked') {
      return ['field_app', 'privacy_policy'];
    }
    if (workflowLock === 'subscriber_suspended') {
      return ['web_admin', 'subscribe', 'privacy_policy'];
    }
    if (workflowLock === 'contractor_admin_active') {
      if (isLockedStandaloneFieldHost) {
        return ['field_app', 'web_admin', 'privacy_policy'];
      }
      return ['web_admin', 'field_app', 'public_site', 'client_proposal', 'privacy_policy', 'subscribe'];
    }
    if (workflowLock === 'subscriber_pending' || workflowLock === 'subscriber_rejected') {
      return ['subscribe', 'public_site', 'client_proposal', 'privacy_policy'];
    }
    if (isLockedStandaloneFieldHost) {
      return ['field_app', 'web_admin', 'privacy_policy'];
    }
    return ['public_site', 'subscribe', 'client_proposal', 'privacy_policy', 'web_admin', 'field_app'];
  }, [workflowLock, isLockedStandaloneFieldHost, isLockedPublicStorefrontHost]);

  const canSwitchTenants = useMemo(() => {
    if (isPlatformOwner) return true;
    if (workflowLock === 'contractor_admin_active' && (userMembership?.tenantIds.length ?? 0) > 1) {
      return true;
    }
    return false;
  }, [isPlatformOwner, workflowLock, userMembership]);

  const buildEmployeeFieldUrl = useCallback(
    (tenantSlugOverride?: string) => {
      const slug = tenantSlugOverride ? slugifyTenantId(tenantSlugOverride) : activeTenant.slug;
      const origin = resolveFieldAppOrigin();
      return slug === FOUNDING_TENANT_ID
        ? `${origin}/?mode=field&variant=light`
        : `${origin}/?tenant=${encodeURIComponent(slug)}&mode=field&variant=light`;
    },
    [activeTenant.slug]
  );

  const buildContractorAdminUrl = useCallback(
    (tenantSlugOverride?: string) => {
      const slug = tenantSlugOverride ? slugifyTenantId(tenantSlugOverride) : activeTenant.slug;
      const origin = resolveFieldAppOrigin();
      return slug === FOUNDING_TENANT_ID
        ? `${origin}/?mode=admin`
        : `${origin}/?tenant=${encodeURIComponent(slug)}&mode=admin`;
    },
    [activeTenant.slug]
  );

  const triggerLiveAlert = useCallback((record: PlatformNotificationRecord) => {
    setLatestLiveAlert(record);
    if (liveAlertTimerRef.current !== null && typeof window !== 'undefined') {
      window.clearTimeout(liveAlertTimerRef.current);
    }
    if (typeof window !== 'undefined') {
      liveAlertTimerRef.current = window.setTimeout(() => {
        setLatestLiveAlert(null);
      }, 9000);
    }
  }, []);

  const dismissLatestLiveAlert = useCallback(() => {
    setLatestLiveAlert(null);
    if (liveAlertTimerRef.current !== null && typeof window !== 'undefined') {
      window.clearTimeout(liveAlertTimerRef.current);
      liveAlertTimerRef.current = null;
    }
  }, []);

  const clearNavigationLockNotice = useCallback(() => {
    setNavigationLockNotice(null);
  }, []);

  const sendRegistrationEmail = useCallback(
    async (input: {
      to: string;
      recipientName?: string;
      subject: string;
      body: string;
      category?: string;
      companyName?: string;
      actionUrl?: string;
      actionLabel?: string;
    }): Promise<{
      ok: boolean;
      delivered: boolean;
      deliveryStatus: EmailDeliveryStatus;
      provider: string;
      mailtoUrl: string;
      messageId?: string;
      reason?: string;
    }> => {
      const cleanTo = clampStr(input.to, 180).toLowerCase();
      const subject = clampStr(input.subject, 160) || 'THDR Notification';
      const body = clampStr(input.body, 3000) || '';
      const mailtoUrl = `mailto:${encodeURIComponent(cleanTo)}?subject=${encodeURIComponent(
        subject
      )}&body=${encodeURIComponent(body)}`;
      if (!cleanTo || !cleanTo.includes('@')) {
        return {
          ok: false,
          delivered: false,
          deliveryStatus: 'not_sent',
          provider: 'none',
          mailtoUrl,
          reason: 'No valid recipient email provided.',
        };
      }
      try {
        const res = await fetch('/api/emails/registration', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            to: cleanTo,
            recipientName: input.recipientName,
            subject,
            body,
            category: input.category,
            companyName: input.companyName || activeTenant.companyName,
            actionUrl: input.actionUrl,
            actionLabel: input.actionLabel,
          }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          delivered?: boolean;
          deliveryStatus?: EmailDeliveryStatus;
          provider?: string;
          mailtoUrl?: string;
          messageId?: string;
          reason?: string;
          error?: string;
        };
        if (!res.ok) {
          return {
            ok: false,
            delivered: false,
            deliveryStatus: 'logged_fallback',
            provider: 'in_app_logged',
            mailtoUrl,
            reason: data.error || `HTTP ${res.status}`,
          };
        }
        return {
          ok: Boolean(data.ok ?? true),
          delivered: Boolean(data.delivered),
          deliveryStatus:
            data.deliveryStatus === 'sent'
              ? 'sent'
              : data.deliveryStatus === 'not_sent'
                ? 'not_sent'
                : 'logged_fallback',
          provider: data.provider || 'in_app_logged',
          mailtoUrl: data.mailtoUrl || mailtoUrl,
          messageId: data.messageId,
          reason: data.reason,
        };
      } catch (err) {
        return {
          ok: false,
          delivered: false,
          deliveryStatus: 'logged_fallback',
          provider: 'in_app_logged',
          mailtoUrl,
          reason: err instanceof Error ? err.message : 'Email endpoint unavailable',
        };
      }
    },
    [activeTenant.companyName]
  );

  const emitLiveNotifications = useCallback(
    async (input: {
      targets: ('platform' | 'tenant')[];
      tenantId: string;
      companyName: string;
      sourceSurface: NotificationSourceSurface;
      category: NotificationCategory;
      priority?: NotificationPriority;
      audience?: NotificationAudience;
      title: string;
      message: string;
      actorUid: string;
      actorName: string;
      actorEmail: string;
      actorRole: NotificationActorRole;
      applicationId?: string;
      commId?: string;
      leadId?: string;
      shareId?: string;
      checklistId?: string;
      messageId?: string;
      timeEntryId?: string;
      emailDispatched?: boolean;
      emailDeliveryStatus?: EmailDeliveryStatus;
      emailRecipient?: string;
      targetSection?: string;
    }) => {
      const safeTenantId = input.tenantId || FOUNDING_TENANT_ID;
      const safeActorUid = (input.actorUid || 'public_visitor').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120) || 'public_visitor';
      const safeActorName = clampStr(input.actorName, 120) || 'Platform User';
      const safeActorEmail = clampStr(input.actorEmail, 180).toLowerCase();
      const safeTitle = clampStr(input.title, 180) || 'Platform Notification';
      const safeMessage = clampStr(input.message, 1500) || safeTitle;
      const safeCompanyName = clampStr(input.companyName, 140) || 'The Mindless Estimator';

      const baseDoc: Record<string, unknown> = {
        tenantId: safeTenantId,
        companyName: safeCompanyName,
        sourceSurface: input.sourceSurface,
        category: input.category,
        priority: input.priority || 'normal',
        status: 'unread',
        audience: input.audience || 'tenant_admins',
        title: safeTitle,
        message: safeMessage,
        actorUid: safeActorUid,
        actorName: safeActorName,
        actorEmail: safeActorEmail,
        actorRole: input.actorRole,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (input.applicationId) baseDoc.applicationId = clampStr(input.applicationId, 128);
      if (input.commId) baseDoc.commId = clampStr(input.commId, 128);
      if (input.leadId) baseDoc.leadId = clampStr(input.leadId, 128);
      if (input.shareId) baseDoc.shareId = clampStr(input.shareId, 128);
      if (input.checklistId) baseDoc.checklistId = clampStr(input.checklistId, 128);
      if (input.messageId) baseDoc.messageId = clampStr(input.messageId, 128);
      if (input.timeEntryId) baseDoc.timeEntryId = clampStr(input.timeEntryId, 128);
      if (typeof input.emailDispatched === 'boolean') {
        baseDoc.emailDispatched = input.emailDispatched;
      }
      if (input.emailDeliveryStatus) {
        baseDoc.emailDeliveryStatus = input.emailDeliveryStatus;
      }
      if (input.emailRecipient) {
        baseDoc.emailRecipient = clampStr(input.emailRecipient, 180).toLowerCase();
      }
      if (input.targetSection) {
        baseDoc.targetSection = clampStr(input.targetSection, 80);
      }

      if (input.targets.includes('platform')) {
        const platId = makeSafeDocId('pnot');
        try {
          await setDoc(doc(db, 'platformNotifications', platId), {
            ...baseDoc,
            audience: 'owner_only',
          });
        } catch (err) {
          console.warn('Platform notification dispatch skipped:', err);
        }
      }

      if (input.targets.includes('tenant') && safeTenantId !== PENDING_ONBOARDING_TENANT_ID) {
        const tenId = makeSafeDocId('tnot');
        try {
          await setDoc(doc(db, 'tenants', safeTenantId, 'notifications', tenId), baseDoc);
        } catch (err) {
          console.warn(`Tenant (${safeTenantId}) notification dispatch skipped:`, err);
        }
      }
    },
    []
  );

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
          normalized.startsWith('tme.') ||
          normalized.startsWith('app.') ||
          normalized.startsWith('field.') ||
          normalized.startsWith('crew.')
        ) {
          const rootDomain = normalized.replace(/^(tme|app|field|crew)\./, '');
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
            primaryDomain: `www.${FOUNDING_TENANT_DOMAIN}`,
            customDomains: [
              FOUNDING_TENANT_DOMAIN,
              `www.${FOUNDING_TENANT_DOMAIN}`,
              FOUNDING_APP_DOMAIN,
              `field.${FOUNDING_TENANT_DOMAIN}`,
            ],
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

        // Seed customer and contractor app domains for the founding tenant.
        for (const host of [
          FOUNDING_TENANT_DOMAIN,
          `www.${FOUNDING_TENANT_DOMAIN}`,
          FOUNDING_APP_DOMAIN,
        ]) {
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

  // 4b. Registration Communications live feed (Owner sees all; Contractor Admin sees tenant + own applicant comms; Pending/Rejected Applicant sees own thread)
  useEffect(() => {
    if (!authReady || !user || !user.emailVerified) {
      setRegistrationComms([]);
      return;
    }

    const mapCommDoc = (d: { id: string; data: () => Record<string, unknown> }): RegistrationCommRecord => {
      const v = d.data();
      const createdTs = (v.createdAt as { toDate?: () => Date } | null)?.toDate?.() || null;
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
        applicationId: v.applicationId ? String(v.applicationId) : undefined,
        applicantUid: v.applicantUid ? String(v.applicantUid) : undefined,
        emailDeliveryStatus:
          v.emailDeliveryStatus === 'sent' ||
          v.emailDeliveryStatus === 'logged_fallback' ||
          v.emailDeliveryStatus === 'not_sent'
            ? (v.emailDeliveryStatus as EmailDeliveryStatus)
            : undefined,
        emailRecipient: v.emailRecipient ? String(v.emailRecipient) : undefined,
        createdAtLabel: createdTs ? createdTs.toLocaleString() : '',
        createdAtMs: createdTs ? createdTs.getTime() : Date.now(),
      };
    };

    const mergeAndSet = (tenantRows: RegistrationCommRecord[], applicantRows: RegistrationCommRecord[]) => {
      const byId = new Map<string, RegistrationCommRecord>();
      [...tenantRows, ...applicantRows].forEach((row) => byId.set(row.id, row));
      const merged = Array.from(byId.values()).sort(
        (a, b) => Number(b.pinned) - Number(a.pinned) || (b.createdAtMs || 0) - (a.createdAtMs || 0)
      );
      setRegistrationComms(merged);
    };

    if (isPlatformOwner) {
      const unsub = onSnapshot(
        query(collection(db, 'registrationComms'), limit(150)),
        (snap) => {
          mergeAndSet(snap.docs.map(mapCommDoc), []);
        },
        (error) => handleFirestoreError(error, OperationType.LIST, 'registrationComms')
      );
      return () => unsub();
    }

    let tenantRows: RegistrationCommRecord[] = [];
    let applicantRows: RegistrationCommRecord[] = [];
    const unsubs: (() => void)[] = [];

    if (isContractorAdmin && activeTenantId && activeTenantId !== PENDING_ONBOARDING_TENANT_ID) {
      unsubs.push(
        onSnapshot(
          query(
            collection(db, 'registrationComms'),
            where('tenantId', '==', activeTenantId),
            limit(100)
          ),
          (snap) => {
            tenantRows = snap.docs.map(mapCommDoc);
            mergeAndSet(tenantRows, applicantRows);
          },
          (error) => handleFirestoreError(error, OperationType.LIST, 'registrationComms')
        )
      );
    }

    // Also subscribe to pre-approval / applicantUid-tagged comms for this signed-in user
    unsubs.push(
      onSnapshot(
        query(
          collection(db, 'registrationComms'),
          where('applicantUid', '==', user.uid),
          limit(50)
        ),
        (snap) => {
          applicantRows = snap.docs.map(mapCommDoc);
          mergeAndSet(tenantRows, applicantRows);
        },
        () => {
          // Ignore if no applicant comms exist yet
        }
      )
    );

    return () => {
      unsubs.forEach((u) => u());
    };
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

  // 4d. Live Notifications Listeners (Platform Owner global feed + Tenant Admin/Staff isolated feeds + Non-owner active tenant doc sync)
  useEffect(() => {
    if (!authReady || !user || !user.emailVerified) {
      setPlatformNotifications([]);
      setTenantNotifications([]);
      hydratedPlatformNotifsRef.current = null;
      hydratedTenantNotifsRef.current = null;
      return;
    }

    const mapNotifDoc = (d: { id: string; data: () => Record<string, unknown> }): PlatformNotificationRecord => {
      const v = d.data();
      const createdTs = (v.createdAt as { toDate?: () => Date } | null)?.toDate?.() || null;
      return {
        id: d.id,
        tenantId: String(v.tenantId ?? FOUNDING_TENANT_ID),
        companyName: String(v.companyName ?? 'Contractor'),
        sourceSurface: (v.sourceSurface as NotificationSourceSurface) || 'customer_website',
        category: (v.category as NotificationCategory) || 'quote_lead',
        priority: (v.priority as NotificationPriority) || 'normal',
        status: (v.status as NotificationStatus) || 'unread',
        audience: (v.audience as NotificationAudience) || 'tenant_admins',
        title: String(v.title ?? 'Notification'),
        message: String(v.message ?? ''),
        actorUid: String(v.actorUid ?? ''),
        actorName: String(v.actorName ?? ''),
        actorEmail: String(v.actorEmail ?? ''),
        actorRole: (v.actorRole as NotificationActorRole) || 'public',
        applicationId: v.applicationId ? String(v.applicationId) : undefined,
        commId: v.commId ? String(v.commId) : undefined,
        leadId: v.leadId ? String(v.leadId) : undefined,
        shareId: v.shareId ? String(v.shareId) : undefined,
        checklistId: v.checklistId ? String(v.checklistId) : undefined,
        messageId: v.messageId ? String(v.messageId) : undefined,
        timeEntryId: v.timeEntryId ? String(v.timeEntryId) : undefined,
        emailDispatched: typeof v.emailDispatched === 'boolean' ? v.emailDispatched : undefined,
        emailDeliveryStatus:
          v.emailDeliveryStatus === 'sent' ||
          v.emailDeliveryStatus === 'logged_fallback' ||
          v.emailDeliveryStatus === 'not_sent'
            ? (v.emailDeliveryStatus as EmailDeliveryStatus)
            : undefined,
        emailRecipient: v.emailRecipient ? String(v.emailRecipient) : undefined,
        targetSection: v.targetSection ? String(v.targetSection) : undefined,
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
    };

    const unsubs: (() => void)[] = [];

    if (isPlatformOwner) {
      unsubs.push(
        onSnapshot(
          query(collection(db, 'platformNotifications'), limit(150)),
          (snap) => {
            const rows = snap.docs
              .map(mapNotifDoc)
              .sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
            const seen = hydratedPlatformNotifsRef.current;
            if (seen === null) {
              hydratedPlatformNotifsRef.current = new Set(rows.map((r) => r.id));
            } else {
              const incomingNew = rows.find(
                (r) => !seen.has(r.id) && r.status === 'unread'
              );
              rows.forEach((r) => seen.add(r.id));
              if (incomingNew) triggerLiveAlert(incomingNew);
            }
            setPlatformNotifications(rows);
          },
          (error) => handleFirestoreError(error, OperationType.LIST, 'platformNotifications')
        )
      );
    } else {
      setPlatformNotifications([]);
      hydratedPlatformNotifsRef.current = null;
    }

    if (isVerifiedContractor && activeTenantId && activeTenantId !== PENDING_ONBOARDING_TENANT_ID) {
      const tenantNotifQ = isContractorAdmin
        ? query(collection(db, 'tenants', activeTenantId, 'notifications'), limit(100))
        : query(
            collection(db, 'tenants', activeTenantId, 'notifications'),
            where('audience', '==', 'all_staff'),
            limit(80)
          );

      unsubs.push(
        onSnapshot(
          tenantNotifQ,
          (snap) => {
            const rows = snap.docs
              .map(mapNotifDoc)
              .sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
            const seen = hydratedTenantNotifsRef.current;
            if (seen === null) {
              hydratedTenantNotifsRef.current = new Set(rows.map((r) => r.id));
            } else {
              const incomingNew = rows.find(
                (r) =>
                  !seen.has(r.id) &&
                  r.status === 'unread' &&
                  r.actorUid !== user.uid
              );
              rows.forEach((r) => seen.add(r.id));
              if (incomingNew && !isPlatformOwner) triggerLiveAlert(incomingNew);
            }
            setTenantNotifications(rows);
          },
          (error) =>
            handleFirestoreError(
              error,
              OperationType.LIST,
              `tenants/${activeTenantId}/notifications`
            )
        )
      );

      if (!isPlatformOwner) {
        unsubs.push(
          onSnapshot(
            doc(db, 'tenants', activeTenantId),
            (snap) => {
              if (!snap.exists()) return;
              const v = snap.data();
              const createdTs = v.createdAt?.toDate ? v.createdAt.toDate() : null;
              const rec: TenantRecord = {
                id: snap.id,
                slug: String(v.slug ?? snap.id),
                companyName: String(v.companyName ?? snap.id),
                primaryDomain: String(v.primaryDomain ?? ''),
                customDomains: Array.isArray(v.customDomains) ? v.customDomains.map(String) : [],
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
              setTenants((prev) => {
                const exists = prev.some((t) => t.id === rec.id);
                return exists ? prev.map((t) => (t.id === rec.id ? rec : t)) : [...prev, rec];
              });
            },
            () => {
              // ignore offline tenant doc fetch
            }
          )
        );
      }
    } else {
      setTenantNotifications([]);
      hydratedTenantNotifsRef.current = null;
    }

    return () => {
      unsubs.forEach((u) => u());
    };
  }, [
    authReady,
    user,
    isPlatformOwner,
    isVerifiedContractor,
    isContractorAdmin,
    activeTenantId,
    triggerLiveAlert,
  ]);

  // 5. Non-Owner Verified User: Live listener on userMemberships + auto-claim pending invite & resolve Master Gate role
  useEffect(() => {
    if (!authReady) return;
    if (!user || !user.emailVerified) {
      setMembershipResolved(true);
      setActiveMemberRole(null);
      return;
    }
    if (isPlatformOwner) {
      setActiveMemberRole('contractor_admin');
      setMembershipResolved(true);
      return;
    }

    let active = true;
    const uid = user.uid;
    const userEmail = (user.email || '').trim().toLowerCase();
    const memSummaryRef = doc(db, 'userMemberships', uid);

    const resolveMemberAndInvites = async (summary: UserMembershipSummary | null) => {
      try {
        const memberRef = doc(db, 'tenants', activeTenantId, 'members', uid);
        const memberSnap = await getDoc(memberRef);
        if (memberSnap.exists()) {
          const mv = memberSnap.data();
          if (mv.active && (mv.role === 'contractor_admin' || mv.role === 'contractor_field')) {
            if (active) {
              setActiveMemberRole(mv.role);
              setMembershipResolved(true);
            }
            return;
          }
        }

        // Check for a pending verified-email invite on activeTenantId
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
                setMembershipResolved(true);
              }
              void emitLiveNotifications({
                targets: ['platform', 'tenant'],
                tenantId: activeTenantId,
                companyName: activeTenant.companyName || activeTenantId,
                sourceSurface: role === 'contractor_field' ? 'field_app' : 'subscriber_admin',
                category: 'invite_claimed',
                priority: 'high',
                audience: 'tenant_admins',
                title: `${role === 'contractor_field' ? 'Employee' : 'Contractor Admin'} Claimed Invite`,
                message: `${user.displayName || userEmail} verified their Google account and entered ${
                  role === 'contractor_field' ? 'Field Crew Light' : 'Subscriber Admin Portal'
                }.`,
                actorUid: uid,
                actorName: clampStr(user.displayName || userEmail, 120),
                actorEmail: userEmail,
                actorRole: role,
                targetSection: 'settings',
              });
              return;
            }
          }
        }

        // If user has a default tenant assigned elsewhere (e.g. newly approved subscriber or invited crew), switch cleanly
        if (
          summary &&
          summary.defaultTenantId &&
          summary.defaultTenantId !== activeTenantId &&
          (initial.mode === 'subscribe' || (!initial.tenantSlug && !resolvedViaDomain))
        ) {
          if (active) setActiveTenantId(summary.defaultTenantId);
          return;
        }

        if (active) {
          setActiveMemberRole(null);
          setMembershipResolved(true);
        }
      } catch {
        if (active) {
          setActiveMemberRole(null);
          setMembershipResolved(true);
        }
      }
    };

    setMembershipResolved(false);
    const unsubMem = onSnapshot(
      memSummaryRef,
      (memSummarySnap) => {
        if (!active) return;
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
          setUserMembership(summary);
        } else {
          setUserMembership(null);
        }
        void resolveMemberAndInvites(summary);
      },
      () => {
        if (active) {
          void resolveMemberAndInvites(null);
        }
      }
    );

    return () => {
      active = false;
      unsubMem();
    };
  }, [
    authReady,
    user,
    isPlatformOwner,
    activeTenantId,
    initial.tenantSlug,
    initial.mode,
    resolvedViaDomain,
    emitLiveNotifications,
    activeTenant.companyName,
  ]);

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
          notifications: 'notifications',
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
    (next: WorkspaceMode, keepStandalone: boolean, variantOverride?: FieldAppLaunchVariant) => {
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
          if (variantOverride === 'employee_light') {
            url.searchParams.set('variant', 'light');
          }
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
          if (isLockedPublicStorefrontHost) {
            url.searchParams.delete('mode');
          } else {
            url.searchParams.set('mode', 'site');
          }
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
    [isLockedPublicStorefrontHost]
  );

  // Automatic Role-Based Flow & Strict Navigation Lock Enforcer
  useEffect(() => {
    if (!authReady || !membershipResolved) return;

    // Customer-facing storefront hostwords (www.thehousedrcny.com) stay strictly on public routes
    if (isLockedPublicStorefrontHost) {
      if (mode !== 'public_site' && mode !== 'client_proposal' && mode !== 'privacy_policy') {
        setModeHistory(['public_site']);
      }
      return;
    }

    if (!ownerAutoLandedRef.current) {
      ownerAutoLandedRef.current = true;
      if (isPlatformOwner && !initial.hasExplicitRoute) {
        setOwnerSectionState('overview');
        setModeState('platform_owner');
        return;
      }
    }

    if (workflowLock === 'employee_field_locked') {
      if (
        userMembership?.defaultTenantId &&
        !userMembership.tenantIds.includes(activeTenantId) &&
        activeTenantId !== userMembership.defaultTenantId
      ) {
        setActiveTenantId(userMembership.defaultTenantId);
      }
      if (fieldAppVariant !== 'employee_light') {
        setFieldAppVariant('employee_light');
      }
      setFieldViewportMode('mobile');
      if (mode !== 'field_app' && mode !== 'privacy_policy') {
        setModeHistory(['field_app']);
        syncModeToUrl('field_app', isStandaloneFieldLaunch || isLockedStandaloneFieldHost, 'employee_light');
        setNavigationLockNotice(
          'Employee Field Crew flow active: locked inside your assigned mobile Field Crew App.'
        );
      }
      return;
    }

    if (workflowLock === 'contractor_admin_active') {
      if (mode === 'platform_owner') {
        setModeHistory(['web_admin']);
        syncModeToUrl('web_admin', false);
        return;
      }
      if (mode === 'subscribe' && approvedOwnApp?.approvedTenantId) {
        if (activeTenantId !== approvedOwnApp.approvedTenantId) {
          setActiveTenantId(approvedOwnApp.approvedTenantId);
        }
        setModeHistory(['web_admin']);
        setAdminSectionState('dashboard');
        syncModeToUrl('web_admin', false);
        setNavigationLockNotice(
          `Your ${approvedOwnApp.companyName} subscription is approved! Entered your Contractor Admin Portal.`
        );
      }
      return;
    }

    if (workflowLock === 'subscriber_pending' || workflowLock === 'subscriber_rejected') {
      if (mode === 'platform_owner' || mode === 'web_admin' || mode === 'field_app') {
        setModeHistory(['subscribe']);
        syncModeToUrl('subscribe', false);
        setNavigationLockNotice(
          workflowLock === 'subscriber_pending'
            ? 'Your subscriber application is under review. Portal access unlocks automatically upon Owner approval.'
            : 'Your application needs updates or Owner follow-up before portal access can unlock.'
        );
      }
      return;
    }

    if (workflowLock === 'subscriber_suspended') {
      if (mode === 'platform_owner' || mode === 'field_app' || mode === 'public_site') {
        setModeHistory(['web_admin']);
        syncModeToUrl('web_admin', false);
        setNavigationLockNotice(
          'Subscription workspace is currently suspended. Contact Platform Owner below to restore access.'
        );
      }
    }
  }, [
    authReady,
    membershipResolved,
    isPlatformOwner,
    workflowLock,
    mode,
    activeTenantId,
    fieldAppVariant,
    userMembership,
    approvedOwnApp,
    initial.hasExplicitRoute,
    isStandaloneFieldLaunch,
    isLockedStandaloneFieldHost,
    isLockedPublicStorefrontHost,
    setModeState,
    setOwnerSectionState,
    setAdminSectionState,
    syncModeToUrl,
  ]);

  const setMode = useCallback(
    (next: WorkspaceMode) => {
      if (!allowedModes.includes(next)) {
        if (workflowLock === 'employee_field_locked') {
          setNavigationLockNotice('Employee accounts stay locked inside Field Crew Light.');
        } else if (workflowLock === 'subscriber_pending' || workflowLock === 'subscriber_rejected') {
          setNavigationLockNotice(
            'Access to Admin & Field portals unlocks automatically once the Platform Owner approves your subscription.'
          );
        } else if (workflowLock === 'subscriber_suspended') {
          setNavigationLockNotice('Suspended workspace locked until reactivated by Platform Owner.');
        } else {
          setNavigationLockNotice('This section is restricted for your current role.');
        }
        return;
      }

      if (
        next === 'public_site' &&
        activeTenantId === FOUNDING_TENANT_ID &&
        window.location.hostname.toLowerCase() === FOUNDING_APP_DOMAIN
      ) {
        window.location.assign(`https://${FOUNDING_TENANT_DOMAIN}/`);
        return;
      }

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
        if (workflowLock === 'employee_field_locked') {
          setFieldAppVariant('employee_light');
        }
      }

      setModeState(next);
      const keepStandalone = next === 'field_app' && (isStandaloneFieldLaunch || isLockedStandaloneFieldHost);
      if (next !== 'field_app') {
        setIsStandaloneFieldLaunch(false);
        if (workflowLock !== 'employee_field_locked') {
          setFieldAppVariant('full');
        }
      }
      syncModeToUrl(
        next,
        keepStandalone,
        workflowLock === 'employee_field_locked' ? 'employee_light' : undefined
      );
    },
    [
      allowedModes,
      workflowLock,
      isPlatformOwner,
      mode,
      activeTenantId,
      isStandaloneFieldLaunch,
      isLockedStandaloneFieldHost,
      setModeState,
      setOwnerSectionState,
      syncModeToUrl,
    ]
  );

  const goBackMode = useCallback((): boolean => {
    const validPrevStack = modeHistory.slice(0, -1).filter((m) => allowedModes.includes(m));
    if (validPrevStack.length >= 1) {
      const prevMode = validPrevStack[validPrevStack.length - 1];
      if (!prevMode) return false;
      setModeHistory(validPrevStack);
      const keepStandalone =
        prevMode === 'field_app' && (isStandaloneFieldLaunch || isLockedStandaloneFieldHost);
      if (prevMode !== 'field_app') {
        setIsStandaloneFieldLaunch(false);
        if (workflowLock !== 'employee_field_locked') {
          setFieldAppVariant('full');
        }
      }
      syncModeToUrl(
        prevMode,
        keepStandalone,
        workflowLock === 'employee_field_locked' ? 'employee_light' : undefined
      );
      return true;
    }
    if (mode === 'privacy_policy' || mode === 'client_proposal' || mode === 'subscribe') {
      const fallback: WorkspaceMode = isPlatformOwner
        ? 'platform_owner'
        : workflowLock === 'employee_field_locked'
          ? 'field_app'
          : isContractorAdmin
            ? 'web_admin'
            : 'public_site';
      if (allowedModes.includes(fallback)) {
        setModeHistory([fallback]);
        syncModeToUrl(fallback, false);
        return true;
      }
    }
    return false;
  }, [
    modeHistory,
    allowedModes,
    mode,
    isPlatformOwner,
    workflowLock,
    isContractorAdmin,
    isStandaloneFieldLaunch,
    isLockedStandaloneFieldHost,
    syncModeToUrl,
  ]);

  const canGoBackMode = useMemo(() => {
    const validPrev = modeHistory.slice(0, -1).filter((m) => allowedModes.includes(m));
    if (validPrev.length >= 1) return true;
    if (
      (mode === 'privacy_policy' || mode === 'client_proposal' || mode === 'subscribe') &&
      workflowLock !== 'subscriber_pending' &&
      workflowLock !== 'subscriber_rejected'
    ) {
      return true;
    }
    return false;
  }, [modeHistory, allowedModes, mode, workflowLock]);

  const launchFieldAppVariant = useCallback(
    (
      variant: FieldAppLaunchVariant,
      tenantSlugOverride?: string,
      standalone: boolean = false
    ) => {
      if (!allowedModes.includes('field_app')) {
        setNavigationLockNotice('Field App access is locked for your current account status.');
        return;
      }
      const enforcedVariant: FieldAppLaunchVariant =
        workflowLock === 'employee_field_locked' ? 'employee_light' : variant;
      const targetSlug =
        tenantSlugOverride && canSwitchTenants ? slugifyTenantId(tenantSlugOverride) : activeTenantId;
      if (targetSlug !== activeTenantId && canSwitchTenants) {
        setActiveTenantId(targetSlug);
      }
      setFieldAppVariant(enforcedVariant);
      setFieldViewportMode('mobile');

      // When Platform Owner launches Field App without explicit standalone mode, open seamlessly inside ONE Owner Platform
      if (isPlatformOwner && !standalone) {
        setModeState('platform_owner');
        setOwnerSectionState(enforcedVariant === 'employee_light' ? 'field_light' : 'field_full');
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
        if (enforcedVariant === 'employee_light') url.searchParams.set('variant', 'light');
        else url.searchParams.delete('variant');
        if (targetSlug === FOUNDING_TENANT_ID) url.searchParams.delete('tenant');
        else url.searchParams.set('tenant', targetSlug);
        window.history.replaceState(window.history.state || { __thdrGuard: true }, '', url.toString());
      } catch {
        // ignore
      }
    },
    [
      allowedModes,
      workflowLock,
      canSwitchTenants,
      activeTenantId,
      isPlatformOwner,
      setModeState,
      setOwnerSectionState,
    ]
  );

  const launchStandaloneFieldApp = useCallback(
    (tenantSlugOverride?: string) => {
      launchFieldAppVariant(
        workflowLock === 'employee_field_locked' ? 'employee_light' : 'full',
        tenantSlugOverride,
        !isPlatformOwner
      );
    },
    [launchFieldAppVariant, isPlatformOwner, workflowLock]
  );

  const exitStandaloneFieldMode = useCallback(
    (targetMode: WorkspaceMode = 'platform_owner') => {
      if (workflowLock === 'employee_field_locked') {
        setNavigationLockNotice('Employee Field Crew accounts remain inside the Field App.');
        return;
      }
      const resolvedTarget: WorkspaceMode = allowedModes.includes(targetMode)
        ? targetMode
        : isPlatformOwner
          ? 'platform_owner'
          : isContractorAdmin
            ? 'web_admin'
            : 'public_site';
      if (
        resolvedTarget === 'public_site' &&
        activeTenantId === FOUNDING_TENANT_ID &&
        window.location.hostname.toLowerCase() === FOUNDING_APP_DOMAIN
      ) {
        window.location.assign(`https://${FOUNDING_TENANT_DOMAIN}/`);
        return;
      }
      setIsStandaloneFieldLaunch(false);
      setFieldAppVariant('full');
      setFieldViewportMode('mobile');
      setModeState(resolvedTarget);
      syncModeToUrl(resolvedTarget, false);
    },
    [workflowLock, allowedModes, isPlatformOwner, isContractorAdmin, activeTenantId, setModeState, syncModeToUrl]
  );

  const buildStandaloneFieldUrl = useCallback(
    (tenantSlugOverride?: string) => {
      const slug = tenantSlugOverride ? slugifyTenantId(tenantSlugOverride) : activeTenant.slug;
      const origin = resolveFieldAppOrigin();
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

  const switchActiveTenant = useCallback(
    (tenantId: string) => {
      const cleanId = slugifyTenantId(tenantId);
      if (
        !isPlatformOwner &&
        user &&
        user.emailVerified &&
        userMembership &&
        !userMembership.tenantIds.includes(cleanId) &&
        cleanId !== activeTenantId
      ) {
        setNavigationLockNotice('Subscriber and employee workspaces are isolated to your assigned organization.');
        return;
      }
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
    },
    [isPlatformOwner, user, userMembership, activeTenantId]
  );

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
        const existingTenant = tenants.find((t) => t.id === tenantId);
        const updatedName = String(cleanPatch.companyName || existingTenant?.companyName || tenantId);
        if (user) {
          void emitLiveNotifications({
            targets: ['platform', 'tenant'],
            tenantId,
            companyName: updatedName,
            sourceSurface: 'system_owner',
            category: 'subscriber_update',
            priority: cleanPatch.licenseStatus === 'suspended' ? 'urgent' : 'normal',
            audience: 'tenant_admins',
            title:
              cleanPatch.licenseStatus === 'suspended'
                ? `Workspace Suspended — ${updatedName}`
                : `Subscriber Settings Updated — ${updatedName}`,
            message: `Updated ${Object.keys(patch).join(', ')} for ${updatedName}.`,
            actorUid: user.uid,
            actorName: clampStr(user.displayName || 'Platform Owner', 120),
            actorEmail: (user.email || PLATFORM_OWNER_EMAIL).toLowerCase(),
            actorRole: 'platform_owner',
            targetSection: 'contractors',
          });
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [isPlatformOwner, tenants, user, emitLiveNotifications]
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
    ): Promise<{
      emailDeliveryStatus: EmailDeliveryStatus;
      inviteUrl: string;
      mailtoUrl: string;
    }> => {
      if (!isContractorAdmin || !user) throw new Error('Administrator authorization required.');
      if (!isPlatformOwner && input.role === 'contractor_admin') {
        throw new Error('Only the Platform Owner can assign Contractor Administrators.');
      }
      const cleanEmail = input.email.trim().toLowerCase();
      if (!cleanEmail || !cleanEmail.includes('@')) {
        throw new Error('Enter a valid email address.');
      }
      const targetTenant = tenants.find((t) => t.id === tenantId) || activeTenant;
      const cleanName = clampStr(input.displayName || cleanEmail.split('@')[0], 120);
      const invKey = emailToInviteKey(cleanEmail);
      const path = `tenants/${tenantId}/invites/${invKey}`;
      try {
        await setDoc(doc(db, 'tenants', tenantId, 'invites', invKey), {
          tenantId,
          email: cleanEmail,
          displayName: cleanName,
          role: input.role,
          status: 'pending',
          invitedBy: user.email || user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, path);
      }

      const inviteUrl =
        input.role === 'contractor_field'
          ? buildEmployeeFieldUrl(tenantId)
          : buildContractorAdminUrl(tenantId);
      const roleLabel =
        input.role === 'contractor_field'
          ? 'Field Crew Employee (Employee Light App)'
          : 'Contractor Administrator (Admin Portal)';
      const emailRes = await sendRegistrationEmail({
        to: cleanEmail,
        recipientName: cleanName,
        companyName: targetTenant.companyName,
        category: 'onboarding',
        subject: `You're invited to ${targetTenant.companyName} (${roleLabel})`,
        body: `Hello ${cleanName},\n\nYou have been invited by ${
          user.displayName || user.email || targetTenant.companyName
        } to join ${targetTenant.companyName} as a ${roleLabel}.\n\nOpen the onboarding link below and sign in with your verified Google account (${cleanEmail}) to automatically enter your dedicated workspace:\n${inviteUrl}`,
        actionUrl: inviteUrl,
        actionLabel:
          input.role === 'contractor_field' ? 'Open Employee Field App' : 'Open Admin Portal',
      });

      void emitLiveNotifications({
        targets: ['platform', 'tenant'],
        tenantId,
        companyName: targetTenant.companyName,
        sourceSurface: isPlatformOwner ? 'system_owner' : 'subscriber_admin',
        category: 'registration_email',
        priority: 'normal',
        audience: 'tenant_admins',
        title: `Team Invite Dispatched — ${cleanName}`,
        message: `${roleLabel} invitation sent to ${cleanEmail} (${emailRes.deliveryStatus === 'sent' ? 'emailed' : 'logged + link ready'}).`,
        actorUid: user.uid,
        actorName: clampStr(user.displayName || user.email || 'Admin', 120),
        actorEmail: (user.email || '').toLowerCase(),
        actorRole: isPlatformOwner ? 'platform_owner' : 'contractor_admin',
        emailDispatched: emailRes.delivered,
        emailDeliveryStatus: emailRes.deliveryStatus,
        emailRecipient: cleanEmail,
        targetSection: 'settings',
      });

      return {
        emailDeliveryStatus: emailRes.deliveryStatus,
        inviteUrl,
        mailtoUrl: emailRes.mailtoUrl,
      };
    },
    [
      isContractorAdmin,
      isPlatformOwner,
      user,
      tenants,
      activeTenant,
      buildEmployeeFieldUrl,
      buildContractorAdminUrl,
      sendRegistrationEmail,
      emitLiveNotifications,
    ]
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

      const subscribeUrl = buildSubscribeMarketingUrl();
      const emailRes = await sendRegistrationEmail({
        to: verifiedEmail,
        recipientName: contactName,
        companyName,
        category: 'registration',
        subject: `Subscription Application Received — ${companyName}`,
        body: `Hello ${contactName},\n\nWe received your ${planInfo.name} (${record.billingCycle}, ${record.requestedSeats} seats) subscription application for ${companyName}.\n\nThe Platform Owner has been notified live and will review your application shortly. Once approved, your Google account (${verifiedEmail}) will automatically unlock your Contractor Admin Portal and Employee Field Crew workflows.`,
        actionUrl: subscribeUrl,
        actionLabel: 'Check Application Status',
      });

      const confirmCommId = makeSafeDocId('rcomm');
      try {
        await setDoc(doc(db, 'registrationComms', confirmCommId), {
          tenantId: PENDING_ONBOARDING_TENANT_ID,
          companyName,
          senderUid: user.uid,
          senderEmail: verifiedEmail.toLowerCase(),
          senderName: contactName,
          senderRole: 'contractor_admin',
          recipientEmail: PLATFORM_OWNER_EMAIL,
          category: 'registration',
          subject: `New Subscription Application — ${companyName} (${planInfo.name})`,
          body: clampStr(
            `${contactName} (${verifiedEmail}) applied for ${planInfo.name} (${record.billingCycle}, ${record.requestedSeats} seats). Area: ${record.serviceArea || 'Not listed'}. Domain: ${record.desiredDomain || 'Auto-assigned'}.${record.notes ? ` Notes: ${record.notes}` : ''}`,
            2000
          ),
          status: 'open',
          pinned: false,
          applicationId: id,
          applicantUid: user.uid,
          emailDeliveryStatus: emailRes.deliveryStatus,
          emailRecipient: verifiedEmail.toLowerCase(),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        console.warn('Pre-approval registration comm creation skipped:', err);
      }

      void emitLiveNotifications({
        targets: ['platform'],
        tenantId: PENDING_ONBOARDING_TENANT_ID,
        companyName,
        sourceSurface: 'potential_subscriber',
        category: 'subscription_application',
        priority: 'high',
        audience: 'owner_only',
        title: `New Subscriber Application — ${companyName}`,
        message: `${contactName} (${verifiedEmail}) applied for ${planInfo.name} (${record.billingCycle}, ${record.requestedSeats} seats). Review, edit, approve, or email directly from Notifications.`,
        actorUid: user.uid,
        actorName: contactName,
        actorEmail: verifiedEmail.toLowerCase(),
        actorRole: 'applicant',
        applicationId: id,
        commId: confirmCommId,
        emailDispatched: emailRes.delivered,
        emailDeliveryStatus: emailRes.deliveryStatus,
        emailRecipient: verifiedEmail.toLowerCase(),
        targetSection: 'notifications',
      });

      return record;
    },
    [user, buildSubscribeMarketingUrl, sendRegistrationEmail, emitLiveNotifications]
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
      const existingApp = subscriptionApplications.find((a) => a.id === appId);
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

        if (existingApp) {
          void emitLiveNotifications({
            targets: ['platform'],
            tenantId: existingApp.approvedTenantId || PENDING_ONBOARDING_TENANT_ID,
            companyName: String(cleanPatch.companyName || existingApp.companyName),
            sourceSurface: isPlatformOwner ? 'system_owner' : 'potential_subscriber',
            category: 'subscriber_update',
            priority: 'normal',
            audience: 'owner_only',
            title: isPlatformOwner
              ? `Application Edited — ${String(cleanPatch.companyName || existingApp.companyName)}`
              : `Applicant Updated Application — ${String(cleanPatch.companyName || existingApp.companyName)}`,
            message: `${isPlatformOwner ? 'Platform Owner' : existingApp.contactName} updated subscription details (${Object.keys(patch).join(', ')}).`,
            actorUid: user.uid,
            actorName: clampStr(user.displayName || existingApp.contactName, 120),
            actorEmail: (user.email || existingApp.applicantEmail).toLowerCase(),
            actorRole: isPlatformOwner ? 'platform_owner' : 'applicant',
            applicationId: appId,
            targetSection: 'notifications',
          });
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [user, isPlatformOwner, subscriptionApplications, emitLiveNotifications]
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

      const adminPortalUrl = buildContractorAdminUrl(id);
      const employeeInviteUrl = buildEmployeeFieldUrl(id);
      const welcomeSubject = `Welcome to THDR — ${record.companyName} Subscription Approved`;
      const welcomeBody = clampStr(
        `Your ${planTier.toUpperCase()} subscription (${seatLimit} seats, ${licenseStatus}) for ${record.companyName} has been approved and provisioned.\n\nSign in with ${applicantEmailLower} to enter your Contractor Admin Portal:\n${adminPortalUrl}\n\nYour field employees can join with their invite link via:\n${employeeInviteUrl}${ownerNotes ? `\n\nOwner Note: ${ownerNotes}` : ''}`,
        2000
      );

      const emailRes = await sendRegistrationEmail({
        to: applicantEmailLower,
        recipientName: app.contactName,
        companyName: record.companyName,
        category: 'onboarding',
        subject: welcomeSubject,
        body: welcomeBody,
        actionUrl: adminPortalUrl,
        actionLabel: 'Enter Contractor Admin Portal',
      });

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

      // 6. Log welcome registration message in Owner <-> Subscriber comms (tagged with applicantUid + email status)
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
        subject: welcomeSubject,
        body: welcomeBody,
        status: 'awaiting_subscriber',
        pinned: true,
        applicationId: appId,
        applicantUid: app.applicantUid,
        emailDeliveryStatus: emailRes.deliveryStatus,
        emailRecipient: applicantEmailLower,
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

      void emitLiveNotifications({
        targets: ['platform', 'tenant'],
        tenantId: id,
        companyName: record.companyName,
        sourceSurface: 'system_owner',
        category: 'registration_email',
        priority: 'high',
        audience: 'tenant_admins',
        title: `Subscriber Approved & Welcome Sent — ${record.companyName}`,
        message: `Provisioned ${planTier.toUpperCase()} workspace (${seatLimit} seats) for ${applicantEmailLower}. Portal unlocked automatically.`,
        actorUid: user.uid,
        actorName: clampStr(user.displayName || 'Platform Owner', 120),
        actorEmail: (user.email || PLATFORM_OWNER_EMAIL).toLowerCase(),
        actorRole: 'platform_owner',
        applicationId: appId,
        commId,
        emailDispatched: emailRes.delivered,
        emailDeliveryStatus: emailRes.deliveryStatus,
        emailRecipient: applicantEmailLower,
        targetSection: 'dashboard',
      });

      return record;
    },
    [
      isPlatformOwner,
      user,
      subscriptionApplications,
      masterTemplates,
      tenants,
      buildContractorAdminUrl,
      buildEmployeeFieldUrl,
      sendRegistrationEmail,
      emitLiveNotifications,
    ]
  );

  const rejectSubscriptionApplication = useCallback(
    async (appId: string, ownerNotes: string) => {
      if (!isPlatformOwner || !user) throw new Error('Platform Owner authorization required.');
      const app = subscriptionApplications.find((a) => a.id === appId);
      const cleanNotes = clampStr(ownerNotes, 1000);
      const path = `subscriptionApplications/${appId}`;
      try {
        await updateDoc(doc(db, 'subscriptionApplications', appId), {
          status: 'rejected',
          ownerNotes: cleanNotes,
          updatedAt: serverTimestamp(),
        });

        if (app) {
          const emailRes = await sendRegistrationEmail({
            to: app.applicantEmail,
            recipientName: app.contactName,
            companyName: app.companyName,
            category: 'registration',
            subject: `Update on Your Subscription Application — ${app.companyName}`,
            body: `Hello ${app.contactName},\n\nThank you for applying for ${app.companyName}. At this time your application requires attention or was declined.${cleanNotes ? `\n\nReviewer Notes: ${cleanNotes}` : ''}\n\nReply inside your application portal or reply to this email for further assistance.`,
            actionUrl: buildSubscribeMarketingUrl(),
            actionLabel: 'View Application Portal',
          });

          const commId = makeSafeDocId('rcomm');
          await setDoc(doc(db, 'registrationComms', commId), {
            tenantId: PENDING_ONBOARDING_TENANT_ID,
            companyName: app.companyName,
            senderUid: user.uid,
            senderEmail: clampStr(user.email || PLATFORM_OWNER_EMAIL, 180).toLowerCase(),
            senderName: clampStr(user.displayName || 'Platform Owner', 120) || 'Platform Owner',
            senderRole: 'platform_owner',
            recipientEmail: app.applicantEmail.toLowerCase(),
            category: 'registration',
            subject: `Application Status Update — ${app.companyName}`,
            body: clampStr(
              cleanNotes || 'Your application was declined or requires additional verification.',
              2000
            ),
            status: 'awaiting_subscriber',
            pinned: false,
            applicationId: appId,
            applicantUid: app.applicantUid,
            emailDeliveryStatus: emailRes.deliveryStatus,
            emailRecipient: app.applicantEmail.toLowerCase(),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });

          void emitLiveNotifications({
            targets: ['platform'],
            tenantId: PENDING_ONBOARDING_TENANT_ID,
            companyName: app.companyName,
            sourceSurface: 'system_owner',
            category: 'subscriber_update',
            priority: 'normal',
            audience: 'owner_only',
            title: `Application Declined & Applicant Notified — ${app.companyName}`,
            message: `${app.applicantEmail} notified (${emailRes.deliveryStatus}). ${cleanNotes}`,
            actorUid: user.uid,
            actorName: clampStr(user.displayName || 'Platform Owner', 120),
            actorEmail: (user.email || PLATFORM_OWNER_EMAIL).toLowerCase(),
            actorRole: 'platform_owner',
            applicationId: appId,
            commId,
            emailDispatched: emailRes.delivered,
            emailDeliveryStatus: emailRes.deliveryStatus,
            emailRecipient: app.applicantEmail.toLowerCase(),
            targetSection: 'notifications',
          });
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [
      isPlatformOwner,
      user,
      subscriptionApplications,
      sendRegistrationEmail,
      buildSubscribeMarketingUrl,
      emitLiveNotifications,
    ]
  );

  const deleteSubscriptionApplication = useCallback(
    async (appId: string) => {
      if (!user || !user.emailVerified) {
        throw new Error('Verified Google sign-in required.');
      }
      const existingApp = subscriptionApplications.find((a) => a.id === appId);
      const path = `subscriptionApplications/${appId}`;
      try {
        await deleteDoc(doc(db, 'subscriptionApplications', appId));
        if (existingApp && !isPlatformOwner) {
          void emitLiveNotifications({
            targets: ['platform'],
            tenantId: PENDING_ONBOARDING_TENANT_ID,
            companyName: existingApp.companyName,
            sourceSurface: 'potential_subscriber',
            category: 'subscriber_update',
            priority: 'normal',
            audience: 'owner_only',
            title: `Application Withdrawn — ${existingApp.companyName}`,
            message: `${existingApp.contactName} (${existingApp.applicantEmail}) withdrew their pending application.`,
            actorUid: user.uid,
            actorName: clampStr(existingApp.contactName || user.displayName || existingApp.applicantEmail, 120),
            actorEmail: (user.email || existingApp.applicantEmail).toLowerCase(),
            actorRole: 'applicant',
            applicationId: appId,
            targetSection: 'notifications',
          });
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, path);
      }
    },
    [user, subscriptionApplications, isPlatformOwner, emitLiveNotifications]
  );

  // ===========================================================================
  // OWNER <-> SUBSCRIBER & PRE-APPROVAL REGISTRATION COMMUNICATIONS
  // ===========================================================================
  const sendRegistrationComm = useCallback(
    async (input: {
      tenantId: string;
      category: RegistrationCommCategory;
      subject: string;
      body: string;
      recipientEmail?: string;
      status?: RegistrationCommStatus;
      applicationId?: string;
      applicantUid?: string;
      sendEmailCopy?: boolean;
      actionUrl?: string;
      actionLabel?: string;
    }): Promise<RegistrationCommRecord> => {
      if (!user || !user.emailVerified) {
        throw new Error('Verified Google sign-in required.');
      }
      const isPendingThread = input.tenantId === PENDING_ONBOARDING_TENANT_ID;
      if (!isContractorAdmin && !isPendingThread) {
        throw new Error('Administrator or verified applicant authorization required.');
      }

      const appMatch = input.applicationId
        ? subscriptionApplications.find((a) => a.id === input.applicationId)
        : undefined;
      const targetTenant = isPendingThread
        ? null
        : tenants.find((t) => t.id === input.tenantId) || activeTenant;

      const companyName = isPendingThread
        ? clampStr(appMatch?.companyName || 'Pending Applicant', 140)
        : clampStr(targetTenant?.companyName || input.tenantId, 140);

      const id = makeSafeDocId('rcomm');
      const senderRole: 'platform_owner' | 'contractor_admin' = isPlatformOwner
        ? 'platform_owner'
        : 'contractor_admin';
      const status: RegistrationCommStatus = isPlatformOwner
        ? input.status || 'awaiting_subscriber'
        : 'open';
      const recipientEmail = clampStr(
        input.recipientEmail ||
          (isPlatformOwner
            ? appMatch?.applicantEmail || targetTenant?.ownerEmail || ''
            : PLATFORM_OWNER_EMAIL),
        180
      ).toLowerCase();
      const subject = clampStr(input.subject, 160) || 'Registration Update';
      const body = clampStr(input.body, 2000);
      const applicantUid = isPendingThread
        ? input.applicantUid || appMatch?.applicantUid || (isPlatformOwner ? '' : user.uid)
        : input.applicantUid || appMatch?.applicantUid || undefined;

      let emailDeliveryStatus: EmailDeliveryStatus = 'not_sent';
      let emailDelivered = false;
      if (input.sendEmailCopy !== false && recipientEmail && recipientEmail.includes('@')) {
        const defaultActionUrl = isPlatformOwner
          ? isPendingThread
            ? buildSubscribeMarketingUrl()
            : buildContractorAdminUrl(targetTenant?.id)
          : buildSubscribeMarketingUrl();
        const emailRes = await sendRegistrationEmail({
          to: recipientEmail,
          recipientName: isPlatformOwner
            ? appMatch?.contactName || companyName
            : 'Platform Owner',
          companyName,
          category: input.category,
          subject,
          body,
          actionUrl: input.actionUrl || defaultActionUrl,
          actionLabel: input.actionLabel || (isPlatformOwner ? 'Open Portal' : 'Review in Console'),
        });
        emailDeliveryStatus = emailRes.deliveryStatus;
        emailDelivered = emailRes.delivered;
      }

      const record: RegistrationCommRecord = {
        id,
        tenantId: input.tenantId || targetTenant?.id || PENDING_ONBOARDING_TENANT_ID,
        companyName,
        senderUid: user.uid,
        senderEmail: clampStr(user.email || PLATFORM_OWNER_EMAIL, 180).toLowerCase(),
        senderName:
          clampStr(user.displayName || (isPlatformOwner ? 'Platform Owner' : 'Subscriber Admin'), 120) ||
          'Platform User',
        senderRole,
        recipientEmail,
        category: input.category,
        subject,
        body,
        status,
        pinned: false,
        applicationId: input.applicationId,
        applicantUid,
        emailDeliveryStatus,
        emailRecipient: recipientEmail || undefined,
        createdAtLabel: new Date().toLocaleString(),
        createdAtMs: Date.now(),
      };
      const path = `registrationComms/${id}`;
      try {
        const payload: Record<string, unknown> = {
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
          emailDeliveryStatus: record.emailDeliveryStatus,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        if (record.applicationId) payload.applicationId = record.applicationId;
        if (record.applicantUid) payload.applicantUid = record.applicantUid;
        if (record.emailRecipient) payload.emailRecipient = record.emailRecipient;
        await setDoc(doc(db, 'registrationComms', id), payload);
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, path);
      }

      void emitLiveNotifications({
        targets: isPendingThread ? ['platform'] : ['platform', 'tenant'],
        tenantId: record.tenantId,
        companyName: record.companyName,
        sourceSurface: isPlatformOwner
          ? 'system_owner'
          : isPendingThread
            ? 'potential_subscriber'
            : 'subscriber_admin',
        category: 'registration_email',
        priority: input.category === 'billing_license' ? 'high' : 'normal',
        audience: 'tenant_admins',
        title: `${isPlatformOwner ? 'Owner Message/Email' : 'Subscriber Message'} — ${subject}`,
        message: `${record.senderName}: ${clampStr(body, 220)}`,
        actorUid: user.uid,
        actorName: record.senderName,
        actorEmail: record.senderEmail,
        actorRole: isPlatformOwner
          ? 'platform_owner'
          : isPendingThread
            ? 'applicant'
            : 'contractor_admin',
        applicationId: record.applicationId,
        commId: id,
        emailDispatched: emailDelivered,
        emailDeliveryStatus,
        emailRecipient: record.emailRecipient,
        targetSection: isPlatformOwner ? 'notifications' : 'owner_comms',
      });

      return record;
    },
    [
      user,
      isContractorAdmin,
      isPlatformOwner,
      subscriptionApplications,
      tenants,
      activeTenant,
      buildSubscribeMarketingUrl,
      buildContractorAdminUrl,
      sendRegistrationEmail,
      emitLiveNotifications,
    ]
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
  // LIVE NOTIFICATION CENTER ACTIONS (READ / RESOLVE / DELETE)
  // ===========================================================================
  const markNotificationStatus = useCallback(
    async (
      notifId: string,
      status: NotificationStatus,
      scope?: 'platform' | 'tenant',
      tenantIdOverride?: string
    ) => {
      if (!user || !user.emailVerified) return;
      const effectiveScope = scope || (isPlatformOwner ? 'platform' : 'tenant');
      const targetTenantId = tenantIdOverride || activeTenantId;
      if (effectiveScope === 'platform') {
        if (!isPlatformOwner) return;
        setPlatformNotifications((prev) =>
          prev.map((n) => (n.id === notifId ? { ...n, status } : n))
        );
        try {
          await updateDoc(doc(db, 'platformNotifications', notifId), {
            status,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `platformNotifications/${notifId}`);
        }
      } else {
        setTenantNotifications((prev) =>
          prev.map((n) => (n.id === notifId ? { ...n, status } : n))
        );
        try {
          await updateDoc(doc(db, 'tenants', targetTenantId, 'notifications', notifId), {
            status,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(
            err,
            OperationType.UPDATE,
            `tenants/${targetTenantId}/notifications/${notifId}`
          );
        }
      }
    },
    [user, isPlatformOwner, activeTenantId]
  );

  const markAllNotificationsRead = useCallback(
    async (scope?: 'platform' | 'tenant') => {
      if (!user || !user.emailVerified) return;
      const effectiveScope = scope || (isPlatformOwner ? 'platform' : 'tenant');
      const list = effectiveScope === 'platform' ? platformNotifications : tenantNotifications;
      const unread = list.filter((n) => n.status === 'unread').slice(0, 60);
      if (unread.length === 0) return;

      if (effectiveScope === 'platform') {
        if (!isPlatformOwner) return;
        setPlatformNotifications((prev) =>
          prev.map((n) => (n.status === 'unread' ? { ...n, status: 'read' } : n))
        );
        const batch = writeBatch(db);
        unread.forEach((n) => {
          batch.update(doc(db, 'platformNotifications', n.id), {
            status: 'read',
            updatedAt: serverTimestamp(),
          });
        });
        await batch.commit();
      } else {
        setTenantNotifications((prev) =>
          prev.map((n) => (n.status === 'unread' ? { ...n, status: 'read' } : n))
        );
        const batch = writeBatch(db);
        unread.forEach((n) => {
          batch.update(doc(db, 'tenants', activeTenantId, 'notifications', n.id), {
            status: 'read',
            updatedAt: serverTimestamp(),
          });
        });
        await batch.commit();
      }
    },
    [user, isPlatformOwner, platformNotifications, tenantNotifications, activeTenantId]
  );

  const deleteNotification = useCallback(
    async (notifId: string, scope?: 'platform' | 'tenant', tenantIdOverride?: string) => {
      if (!user || !user.emailVerified) return;
      const effectiveScope = scope || (isPlatformOwner ? 'platform' : 'tenant');
      const targetTenantId = tenantIdOverride || activeTenantId;
      if (effectiveScope === 'platform') {
        if (!isPlatformOwner) return;
        setPlatformNotifications((prev) => prev.filter((n) => n.id !== notifId));
        try {
          await deleteDoc(doc(db, 'platformNotifications', notifId));
        } catch (err) {
          handleFirestoreError(err, OperationType.DELETE, `platformNotifications/${notifId}`);
        }
      } else {
        if (!isContractorAdmin) return;
        setTenantNotifications((prev) => prev.filter((n) => n.id !== notifId));
        try {
          await deleteDoc(doc(db, 'tenants', targetTenantId, 'notifications', notifId));
        } catch (err) {
          handleFirestoreError(
            err,
            OperationType.DELETE,
            `tenants/${targetTenantId}/notifications/${notifId}`
          );
        }
      }
    },
    [user, isPlatformOwner, isContractorAdmin, activeTenantId]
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
          void emitLiveNotifications({
            targets: ['platform', 'tenant'],
            tenantId: activeTenantId,
            companyName: activeTenant.companyName,
            sourceSurface: isFieldUser ? 'field_app' : isPlatformOwner ? 'system_owner' : 'subscriber_admin',
            category: 'time_entry',
            priority: 'normal',
            audience: 'tenant_admins',
            title: `Time Logged (${record.hours} hrs) — ${record.employeeName}`,
            message: `${record.employeeName} logged ${record.hours} hrs on ${record.projectName} (${record.workDate}).${record.notes ? ` Note: ${record.notes}` : ''}`,
            actorUid: user.uid,
            actorName: clampStr(user.displayName || record.employeeName, 120),
            actorEmail: (user.email || '').toLowerCase(),
            actorRole:
              platformRole === 'platform_owner'
                ? 'platform_owner'
                : platformRole === 'contractor_field'
                  ? 'contractor_field'
                  : 'contractor_admin',
            timeEntryId: id,
            targetSection: 'time_management',
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.CREATE, path);
        }
      } else {
        setTimeEntries((prev) => [record, ...prev]);
      }
    },
    [employees, isVerifiedContractor, user, activeTenantId, activeTenant.companyName, isFieldUser, isPlatformOwner, platformRole, emitLiveNotifications]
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

      const isPrelim = Boolean(input.isPreliminaryEstimate);
      const ballparkSnippet =
        input.ballparkLow != null && input.ballparkHigh != null
          ? ` Est. range: $${Math.round(input.ballparkLow).toLocaleString()}–$${Math.round(input.ballparkHigh).toLocaleString()}.`
          : '';
      void emitLiveNotifications({
        targets: ['platform', 'tenant'],
        tenantId: activeTenantId,
        companyName: activeTenant.companyName || publicProfile.companyName || activeTenantId,
        sourceSurface: 'customer_website',
        category: isPrelim ? 'preliminary_estimate' : 'quote_lead',
        priority: 'high',
        audience: 'tenant_admins',
        title: isPrelim
          ? `Customer Preliminary Estimate — ${String(payload.name)}`
          : `New Website Quote Request — ${String(payload.name)}`,
        message: `${String(payload.name)} (${String(payload.serviceType)}) requested an estimate.${ballparkSnippet} ${clampStr(String(payload.scopeDescription), 220)}`,
        actorUid: 'public_visitor',
        actorName: clampStr(String(payload.name), 120) || 'Homeowner Visitor',
        actorEmail: clampStr(String(payload.email), 180).toLowerCase(),
        actorRole: 'public',
        leadId: id,
        targetSection: 'leads',
      });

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
    [activeTenantId, activeTenant.companyName, publicProfile.companyName, isContractorAdmin, emitLiveNotifications]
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
          void emitLiveNotifications({
            targets: ['platform', 'tenant'],
            tenantId: activeTenantId,
            companyName: activeTenant.companyName,
            sourceSurface: isFieldUser ? 'field_app' : isPlatformOwner ? 'system_owner' : 'subscriber_admin',
            category: 'crew_checklist',
            priority: record.priority === 'urgent' ? 'urgent' : 'normal',
            audience: 'all_staff',
            title: `Checklist Created — ${record.title}`,
            message: `${record.assignedTo} · ${record.projectName || 'General Job Site'} (${record.items.length} tasks).`,
            actorUid: user.uid,
            actorName: clampStr(user.displayName || user.email || 'Team Member', 120),
            actorEmail: (user.email || '').toLowerCase(),
            actorRole:
              platformRole === 'platform_owner'
                ? 'platform_owner'
                : platformRole === 'contractor_field'
                  ? 'contractor_field'
                  : 'contractor_admin',
            checklistId: id,
            targetSection: 'crew_hub',
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.CREATE, path);
        }
      } else {
        setCrewChecklists((prev) => [record, ...prev]);
      }

      return record;
    },
    [isVerifiedContractor, user, activeTenantId, activeTenant.companyName, isFieldUser, isPlatformOwner, platformRole, emitLiveNotifications]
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
          if (nextStatus === 'completed' || isFieldUser) {
            void emitLiveNotifications({
              targets: ['platform', 'tenant'],
              tenantId: activeTenantId,
              companyName: activeTenant.companyName,
              sourceSurface: isFieldUser ? 'field_app' : isPlatformOwner ? 'system_owner' : 'subscriber_admin',
              category: 'crew_checklist',
              priority: nextStatus === 'completed' ? 'high' : 'normal',
              audience: 'all_staff',
              title:
                nextStatus === 'completed'
                  ? `Checklist Completed — ${target.title}`
                  : `Checklist Progress (${doneCount}/${nextItems.length}) — ${target.title}`,
              message: `${actorName} updated ${target.title} (${doneCount} of ${nextItems.length} complete).`,
              actorUid: user.uid,
              actorName,
              actorEmail: (user.email || '').toLowerCase(),
              actorRole:
                platformRole === 'platform_owner'
                  ? 'platform_owner'
                  : platformRole === 'contractor_field'
                    ? 'contractor_field'
                    : 'contractor_admin',
              checklistId,
              targetSection: 'crew_hub',
            });
          }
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
    [crewChecklists, isVerifiedContractor, user, activeTenantId, activeTenant.companyName, isFieldUser, isPlatformOwner, platformRole, emitLiveNotifications]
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
          void emitLiveNotifications({
            targets: ['platform', 'tenant'],
            tenantId: activeTenantId,
            companyName: activeTenant.companyName,
            sourceSurface: isFieldUser ? 'field_app' : isPlatformOwner ? 'system_owner' : 'subscriber_admin',
            category: 'crew_message',
            priority: urgent ? 'urgent' : 'normal',
            audience: 'all_staff',
            title: `${urgent ? 'URGENT ' : ''}Crew Message (${input.channel}) — ${authorName}`,
            message: `${projectName ? `[${projectName}] ` : ''}${clampStr(cleanBody, 240)}`,
            actorUid: user.uid,
            actorName: authorName,
            actorEmail: (user.email || '').toLowerCase(),
            actorRole: authorRole,
            messageId: id,
            targetSection: 'crew_hub',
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
    [isVerifiedContractor, isContractorAdmin, user, platformRole, activeTenantId, activeTenant.companyName, isFieldUser, isPlatformOwner, emitLiveNotifications]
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
      let propTenantId = activeTenantId;
      let propCompanyName = activeTenant.companyName || publicProfile.companyName || 'Contractor';
      let customerName = 'Homeowner Client';
      let projectName = 'Project Proposal';
      try {
        const ref = doc(db, 'sharedProposals', shareId);
        const snap = await getDoc(ref);
        if (snap.exists()) {
          const d = snap.data();
          propTenantId = d.tenantId ? String(d.tenantId) : activeTenantId;
          propCompanyName = d.companyName ? String(d.companyName) : propCompanyName;
          customerName = d.customerName ? String(d.customerName) : customerName;
          projectName = d.projectName ? String(d.projectName) : projectName;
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

      void emitLiveNotifications({
        targets: ['platform', 'tenant'],
        tenantId: propTenantId,
        companyName: propCompanyName,
        sourceSurface: 'client_proposal',
        category: 'proposal_response',
        priority: 'urgent',
        audience: 'tenant_admins',
        title:
          status === 'approved'
            ? `Proposal Approved — ${customerName}`
            : `Revision Requested — ${customerName}`,
        message: `${customerName} ${
          status === 'approved' ? 'APPROVED' : 'requested revisions on'
        } "${projectName}".${cleanNote ? ` Note: ${cleanNote}` : ''}`,
        actorUid: 'client_proposal',
        actorName: customerName,
        actorEmail: '',
        actorRole: 'client',
        shareId,
        targetSection: 'proposals',
      });

      setSharedProposals((prev) =>
        prev.map((p) =>
          p.shareId === shareId
            ? { ...p, clientStatus: status, clientResponseNote: cleanNote }
            : p
        )
      );
    },
    [sharedProposals, activeTenantId, activeTenant.companyName, publicProfile.companyName, emitLiveNotifications]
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

  const notifications = useMemo(
    () => (isPlatformOwner ? platformNotifications : tenantNotifications),
    [isPlatformOwner, platformNotifications, tenantNotifications]
  );

  const unreadNotificationCount = useMemo(
    () => notifications.filter((n) => n.status === 'unread').length,
    [notifications]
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
    platformNotifications,
    tenantNotifications,
    notifications,
    unreadNotificationCount,
    latestLiveAlert,
    dismissLatestLiveAlert,
    markNotificationStatus,
    markAllNotificationsRead,
    deleteNotification,
    switchActiveTenant,
    workflowLock,
    allowedModes,
    canSwitchTenants,
    navigationLockNotice,
    clearNavigationLockNotice,
    buildEmployeeFieldUrl,
    buildContractorAdminUrl,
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
    sendRegistrationEmail,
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
    isLockedPublicStorefrontHost,
    isFieldPwaEnabled,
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
