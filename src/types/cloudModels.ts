export type WorkspaceMode =
  | 'public_site'
  | 'web_admin'
  | 'field_app'
  | 'client_proposal'
  | 'platform_owner'
  | 'privacy_policy'
  | 'subscribe';

export type PlatformRole =
  | 'platform_owner'
  | 'contractor_admin'
  | 'contractor_field'
  | 'public';

export type TenantMemberRole = 'contractor_admin' | 'contractor_field';

export type LicensePlanTier = 'founder' | 'starter' | 'pro' | 'enterprise';

export type SubscriptionPlanTier = Exclude<LicensePlanTier, 'founder'>;

export type LicenseStatus = 'active' | 'trial' | 'suspended';

export type SubscriptionApplicationStatus = 'pending' | 'approved' | 'rejected';

export type SubscriptionBillingCycle = 'monthly' | 'annual';

export interface SubscriptionApplicationRecord {
  id: string;
  applicantUid: string;
  applicantEmail: string;
  contactName: string;
  companyName: string;
  phone: string;
  serviceArea: string;
  desiredDomain: string;
  planTier: SubscriptionPlanTier;
  billingCycle: SubscriptionBillingCycle;
  requestedSeats: number;
  notes: string;
  status: SubscriptionApplicationStatus;
  approvedTenantId: string;
  ownerNotes: string;
  createdAtLabel?: string;
  createdAtMs?: number;
}

export interface SubscriptionPlanOption {
  tier: SubscriptionPlanTier;
  name: string;
  tagline: string;
  monthlyPrice: number;
  annualMonthlyPrice: number;
  includedSeats: number;
  recommended?: boolean;
  highlights: string[];
}

export const SUBSCRIPTION_PLAN_CATALOG: SubscriptionPlanOption[] = [
  {
    tier: 'starter',
    name: 'Starter Contractor',
    tagline: 'Solo remodelers & small crews ready to digitize estimating and client proposals.',
    monthlyPrice: 99,
    annualMonthlyPrice: 79,
    includedSeats: 3,
    highlights: [
      'Up to 3 verified Google team seats (Admin + Field)',
      'Dedicated Contractor Website & Customer Self-Estimator',
      'Full Mobile Field Estimator + Printable Proposals',
      'Custom Price Book, Customers & Lead Inbox',
    ],
  },
  {
    tier: 'pro',
    name: 'Pro Remodeler',
    tagline: 'Growing contracting teams running active job sites, crews, and branded proposals.',
    monthlyPrice: 199,
    annualMonthlyPrice: 159,
    includedSeats: 10,
    recommended: true,
    highlights: [
      'Up to 10 verified Google team seats (Admins + Field Crew)',
      'Employee Light Crew App (Time Logs, Checklists & Messaging)',
      'Custom Domain White-Label Website & Project Galleries',
      'Job Costing, Expenses, Profit Reports & Google Workspace Sync',
    ],
  },
  {
    tier: 'enterprise',
    name: 'Enterprise Fleet',
    tagline: 'Multi-crew contracting operations requiring high seat capacity and priority onboarding.',
    monthlyPrice: 349,
    annualMonthlyPrice: 279,
    includedSeats: 35,
    highlights: [
      'Up to 35 verified Google team seats with role-based access',
      'Full White-Label Brand Templates & Priority Domain Setup',
      'Unlimited Estimates, Shared Proposals & Client Approvals',
      'Direct Owner Support Channel & Dedicated Onboarding',
    ],
  },
];

export type PlatformOwnerSection =
  | 'overview'
  | 'notifications'
  | 'live_website'
  | 'field_full'
  | 'field_light'
  | 'ops_dashboard'
  | 'ops_estimating'
  | 'ops_estimate_builder'
  | 'ops_saved_estimates'
  | 'ops_proposals'
  | 'ops_proposal_builder'
  | 'ops_leads'
  | 'ops_price_book'
  | 'ops_customers'
  | 'ops_time_management'
  | 'ops_crew_hub'
  | 'ops_reports'
  | 'ops_google_workspace'
  | 'ops_settings'
  | 'contractors'
  | 'analysis'
  | 'communications'
  | 'users'
  | 'domains'
  | 'templates'
  | 'infrastructure';

export type FieldAppLaunchVariant = 'full' | 'employee_light';
export type FieldViewportMode = 'mobile' | 'desktop';

export type RegistrationCommCategory =
  | 'onboarding'
  | 'registration'
  | 'billing_license'
  | 'domain_setup'
  | 'support'
  | 'announcement';

export type RegistrationCommStatus = 'open' | 'awaiting_subscriber' | 'resolved';

export type EmailDeliveryStatus = 'sent' | 'logged_fallback' | 'not_sent';

export interface RegistrationCommRecord {
  id: string;
  tenantId: string;
  companyName: string;
  senderUid: string;
  senderEmail: string;
  senderName: string;
  senderRole: 'platform_owner' | 'contractor_admin';
  recipientEmail: string;
  category: RegistrationCommCategory;
  subject: string;
  body: string;
  status: RegistrationCommStatus;
  pinned: boolean;
  applicationId?: string;
  applicantUid?: string;
  emailDeliveryStatus?: EmailDeliveryStatus;
  emailRecipient?: string;
  createdAtLabel?: string;
  createdAtMs?: number;
}

export type NotificationSourceSurface =
  | 'customer_website'
  | 'client_proposal'
  | 'potential_subscriber'
  | 'field_app'
  | 'subscriber_admin'
  | 'system_owner';

export type NotificationCategory =
  | 'quote_lead'
  | 'preliminary_estimate'
  | 'proposal_response'
  | 'subscription_application'
  | 'subscriber_update'
  | 'registration_email'
  | 'crew_message'
  | 'crew_checklist'
  | 'time_entry'
  | 'invite_claimed';

export type NotificationPriority = 'normal' | 'high' | 'urgent';
export type NotificationStatus = 'unread' | 'read' | 'resolved';
export type NotificationAudience = 'owner_only' | 'tenant_admins' | 'all_staff';
export type NotificationActorRole =
  | 'public'
  | 'client'
  | 'applicant'
  | 'contractor_field'
  | 'contractor_admin'
  | 'platform_owner';

export interface PlatformNotificationRecord {
  id: string;
  tenantId: string;
  companyName: string;
  sourceSurface: NotificationSourceSurface;
  category: NotificationCategory;
  priority: NotificationPriority;
  status: NotificationStatus;
  audience: NotificationAudience;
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
  createdAtLabel?: string;
  createdAtMs?: number;
}

export type UserWorkflowLockState =
  | 'platform_owner'
  | 'contractor_admin_active'
  | 'subscriber_pending'
  | 'subscriber_rejected'
  | 'subscriber_suspended'
  | 'employee_field_locked'
  | 'public_visitor';

export type PendingOnboardingTenantSentinel = 'pending_onboarding';
export const PENDING_ONBOARDING_TENANT_ID: PendingOnboardingTenantSentinel = 'pending_onboarding';

export type RegistrationLayerHealth = 'healthy' | 'warning' | 'critical';

export interface RegistrationLayerMetric {
  id: string;
  layerNumber: number;
  title: string;
  subtitle: string;
  health: RegistrationLayerHealth;
  score: number;
  summary: string;
  findings: string[];
}

export interface TenantRegistrationAuditRow {
  tenantId: string;
  companyName: string;
  slug: string;
  licenseStatus: LicenseStatus;
  planTier: LicensePlanTier;
  ownerEmail: string;
  primaryDomain: string;
  boundDomainsCount: number;
  storefrontReady: boolean;
  activeMembers: number;
  pausedMembers: number;
  adminCount: number;
  fieldCrewCount: number;
  seatLimit: number;
  pendingInvites: number;
  claimedInvites: number;
  openComms: number;
  readinessScore: number;
  issues: string[];
}

export interface RegistrationLayerReport {
  analyzedAt: string;
  overallScore: number;
  totalTenants: number;
  activeTenants: number;
  trialTenants: number;
  suspendedTenants: number;
  totalActiveSeats: number;
  totalSeatCapacity: number;
  totalPendingInvites: number;
  totalClaimedInvites: number;
  inviteClaimRatePct: number;
  totalUserMemberships: number;
  boundDomainsCount: number;
  orphanDomainsCount: number;
  layers: RegistrationLayerMetric[];
  tenantAudits: TenantRegistrationAuditRow[];
}

export type WebAdminSection =
  | 'dashboard'
  | 'notifications'
  | 'estimating'
  | 'estimate_builder'
  | 'saved_estimates'
  | 'proposals'
  | 'proposal_builder'
  | 'google_workspace'
  | 'leads'
  | 'price_book'
  | 'customers'
  | 'time_management'
  | 'crew_hub'
  | 'reports'
  | 'owner_comms'
  | 'settings';

export const PLATFORM_OWNER_EMAIL = 'daveanthony315@gmail.com';
export const FOUNDING_TENANT_ID = 'the-house-dr-cny';
export const FOUNDING_TENANT_DOMAIN = 'thehousedrcny.com';
export const FOUNDING_APP_DOMAIN = `tme.${FOUNDING_TENANT_DOMAIN}`;

export interface TenantRecord {
  id: string;
  slug: string;
  companyName: string;
  primaryDomain: string;
  customDomains: string[];
  planTier: LicensePlanTier;
  licenseStatus: LicenseStatus;
  seatLimit: number;
  customDomainEnabled: boolean;
  whiteLabelEnabled: boolean;
  templateId: string;
  renewalDate: string;
  ownerEmail: string;
  notes: string;
  createdAtLabel?: string;
}

export interface DomainBindingRecord {
  hostname: string;
  tenantId: string;
  companyName: string;
  active: boolean;
}

export interface TenantMemberRecord {
  uid: string;
  tenantId: string;
  email: string;
  displayName: string;
  role: TenantMemberRole;
  active: boolean;
  addedBy: string;
  createdAtLabel?: string;
}

export interface TenantInviteRecord {
  id: string; // normalized safe email key
  tenantId: string;
  email: string;
  displayName: string;
  role: TenantMemberRole;
  status: 'pending' | 'claimed';
  invitedBy: string;
  claimedByUid?: string;
  createdAtLabel?: string;
}

export interface UserMembershipSummary {
  uid: string;
  email: string;
  tenantIds: string[];
  rolesByTenant: Record<string, TenantMemberRole>;
  defaultTenantId: string;
}

export interface MasterBrandingTemplate {
  id: string;
  name: string;
  description: string;
  accentHex: string;
  surfaceHex: string;
  bgHex: string;
  glassOpacity: number;
  headerLogoMode: WebsiteLogoDisplayMode;
  footerLogoMode: WebsiteLogoDisplayMode;
  heroBackdropMode: HeroBackdropMode;
  heroOverlayStrength: number;
}

export const DEFAULT_MASTER_TEMPLATES: MasterBrandingTemplate[] = [
  {
    id: 'blueprint_nightfall',
    name: 'THDR Blueprint Master',
    description: 'Midnight Navy architectural blueprint surfaces, brushed-steel panels, and Electric Blue illumination.',
    accentHex: '#0078FF',
    surfaceHex: '#10284B',
    bgHex: '#0B1F3B',
    glassOpacity: 82,
    headerLogoMode: 'emblem_and_text',
    footerLogoMode: 'wide_logo',
    heroBackdropMode: 'photo',
    heroOverlayStrength: 54,
  },
  {
    id: 'slate_workshop',
    name: 'THDR Deep Steel Drafting',
    description: 'Deep recessed Midnight Navy panels with high-contrast Electric Blue drafting accents.',
    accentHex: '#4DA3FF',
    surfaceHex: '#162E52',
    bgHex: '#08172E',
    glassOpacity: 86,
    headerLogoMode: 'wide_logo',
    footerLogoMode: 'wide_logo',
    heroBackdropMode: 'photo',
    heroOverlayStrength: 60,
  },
  {
    id: 'craftsman_pine',
    name: 'THDR Brushed Steel Studio',
    description: 'High-contrast Light Steel Gray accents paired with Midnight Navy brushed-steel surfaces.',
    accentHex: '#0052B8',
    surfaceHex: '#1C3B66',
    bgHex: '#0B1F3B',
    glassOpacity: 80,
    headerLogoMode: 'emblem_and_text',
    footerLogoMode: 'emblem_and_text',
    heroBackdropMode: 'photo',
    heroOverlayStrength: 56,
  },
];

export const DEFAULT_FOUNDING_TENANT: TenantRecord = {
  id: FOUNDING_TENANT_ID,
  slug: FOUNDING_TENANT_ID,
  companyName: 'The House DR CNY',
  primaryDomain: FOUNDING_TENANT_DOMAIN,
  customDomains: [
    FOUNDING_TENANT_DOMAIN,
    `www.${FOUNDING_TENANT_DOMAIN}`,
    FOUNDING_APP_DOMAIN,
  ],
  planTier: 'founder',
  licenseStatus: 'active',
  seatLimit: 25,
  customDomainEnabled: true,
  whiteLabelEnabled: true,
  templateId: 'blueprint_nightfall',
  renewalDate: '',
  ownerEmail: PLATFORM_OWNER_EMAIL,
  notes: 'Founding contractor business on The Mindless Estimator platform.',
};

export interface EmployeeRecord {
  id: string;
  ownerId: string;
  name: string;
  role: string;
  hourlyRate: number;
  phone: string;
  active: boolean;
}

export interface TimeEntryRecord {
  id: string;
  ownerId: string;
  employeeId: string;
  employeeName: string;
  estimateNumericId?: number | null;
  projectName: string;
  workDate: string; // YYYY-MM-DD
  hours: number;
  hourlyRate: number;
  laborCost: number;
  billable: boolean;
  approved: boolean;
  notes: string;
}

export type ExpenseCategory =
  | 'materials'
  | 'subcontractor'
  | 'equipment'
  | 'permits'
  | 'fuel'
  | 'overhead'
  | 'other';

export const EXPENSE_CATEGORY_LABELS: Record<ExpenseCategory, string> = {
  materials: 'Materials & Supplies',
  subcontractor: 'Subcontractor',
  equipment: 'Equipment Rental',
  permits: 'Permits & Fees',
  fuel: 'Fuel & Vehicle',
  overhead: 'Overhead & Insurance',
  other: 'Other Expense',
};

export interface ExpenseRecord {
  id: string;
  ownerId: string;
  estimateNumericId?: number | null;
  projectName: string;
  category: ExpenseCategory;
  vendor: string;
  description: string;
  amount: number;
  expenseDate: string; // YYYY-MM-DD
}

export type QuoteRequestStatus = 'new' | 'contacted' | 'converted' | 'archived';

export type QuoteLeadSource = 'quote_form' | 'save_pdf' | 'print_pdf' | 'forward_estimate';

export interface QuoteRequestLead {
  id: string;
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
  status: QuoteRequestStatus;
  convertedEstimateId?: number | null;
  createdAtLabel?: string;
}

export type CrewChecklistStatus = 'open' | 'in_progress' | 'completed';
export type CrewChecklistPriority = 'standard' | 'urgent';

export interface CrewChecklistItem {
  id: string;
  label: string;
  done: boolean;
  completedBy?: string;
  completedAt?: string;
}

export interface CrewChecklistRecord {
  id: string;
  ownerId: string;
  title: string;
  projectName: string;
  assignedTo: string;
  dueDate: string;
  priority: CrewChecklistPriority;
  status: CrewChecklistStatus;
  items: CrewChecklistItem[];
  notes: string;
  createdAtLabel?: string;
}

export type CrewMessageChannel = 'general' | 'job_update' | 'materials' | 'safety';

export const CREW_MESSAGE_CHANNEL_LABELS: Record<CrewMessageChannel, string> = {
  general: 'General',
  job_update: 'Job Update',
  materials: 'Materials & Runs',
  safety: 'Site Safety',
};

export interface CrewMessageRecord {
  id: string;
  ownerId: string;
  authorName: string;
  authorRole: 'platform_owner' | 'contractor_admin' | 'contractor_field';
  channel: CrewMessageChannel;
  projectName: string;
  body: string;
  urgent: boolean;
  pinned: boolean;
  createdAtLabel?: string;
  createdAtMs?: number;
}

export const CREW_CHECKLIST_TEMPLATES: {
  id: string;
  title: string;
  items: string[];
}[] = [
  {
    id: 'site_opening',
    title: 'Daily Job-Site Opening & Protection',
    items: [
      'Confirm homeowner access & lockbox code',
      'Lay floor protection / drop cloths on walkways',
      'Verify material delivery matches job takeoff',
      'Check power, water shutoffs, and work-zone safety',
      'Review daily scope priorities with lead',
    ],
  },
  {
    id: 'interior_punch',
    title: 'Interior Finish & Walkthrough Punch List',
    items: [
      'Inspect drywall seams, corners, and paint cut lines',
      'Check trim miter joints, caulking, and nail holes',
      'Verify doors, hardware, and transitions operate smoothly',
      'Vacuum work area and wipe finished surfaces',
      'Capture completion photos for office records',
    ],
  },
  {
    id: 'eod_lockup',
    title: 'End-of-Day Cleanup & Lockup',
    items: [
      'Sweep debris and bag trash for haul-off',
      'Stage tools and secure cords out of traffic paths',
      'Log daily crew hours in Field Time Log',
      'Post material needs or next-day blockers in Crew Messages',
      'Confirm doors, windows, and gates are locked',
    ],
  },
];

export interface SharedProposalServiceDetail {
  serviceId: string;
  serviceName: string;
  itemName: string;
  description: string;
  pdfDescriptionEnabled: boolean;
  quantity: number;
  unit: string;
  rate: number;
  lineTotal: number;
}

export interface SharedProposalRoomSummary {
  name: string;
  side: 'interior' | 'exterior';
  dimensions: string;
  services: string[];
  serviceDetails?: SharedProposalServiceDetail[];
  roomTotal: number;
}

export type ClientProposalStatus = 'pending' | 'approved' | 'revision_requested';

export interface SharedProposalSnapshot {
  shareId: string;
  ownerId: string;
  tenantId?: string;
  estimateNumericId: number;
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
  clientStatus: ClientProposalStatus;
  clientResponseNote: string;
}

export type HeroFocusPosition = 'top' | 'center' | 'bottom';
export type HeroBackdropMode = 'photo' | 'solid';
export type WebsiteLogoDisplayMode = 'emblem_and_text' | 'wide_logo' | 'text_only';

export interface PublicProfileData {
  companyName: string;
  tagline: string;
  serviceArea: string;
  phoneDisplay: string;
  emailDisplay: string;
  heroHeadline: string;
  heroSubheadline: string;
  squareEmblemUrl?: string;
  wideLogoUrl?: string;
  documentLogoUrl?: string;
  heroPhotoUrl?: string;
  heroFocusPosition?: HeroFocusPosition;
  heroOverlayStrength?: number;
  heroBackdropMode?: HeroBackdropMode;
  headerLogoMode?: WebsiteLogoDisplayMode;
  footerLogoMode?: WebsiteLogoDisplayMode;
  renovationLowPerSqFt?: number;
  renovationHighPerSqFt?: number;
}

export type GalleryPhotoSide = 'interior' | 'exterior';

export interface GalleryPhotoRecord {
  id: string;
  ownerId: string;
  folderId: string;
  side: GalleryPhotoSide;
  title: string;
  caption: string;
  imageUrl: string;
  sortOrder: number;
  published: boolean;
  createdAtLabel?: string;
}

export const DEFAULT_PUBLIC_PROFILE: PublicProfileData = {
  companyName: 'The House DR CNY',
  tagline: 'Residential Remodeling & Precision Contracting',
  serviceArea: 'Utica, New York and surrounding areas',
  phoneDisplay: '315-794-1702',
  emailDisplay: 'estimates@thehousedrcny.com',
  heroHeadline: 'Transparent home remodeling backed by room-by-room estimates.',
  heroSubheadline:
    'Interior renovations, kitchens, baths, flooring, decks, and exterior upgrades across Central New York—scoped accurately on site and delivered as clear, itemized proposals.',
  squareEmblemUrl: '',
  wideLogoUrl: '',
  documentLogoUrl: '',
  heroPhotoUrl: '',
  heroFocusPosition: 'center',
  heroOverlayStrength: 54,
  heroBackdropMode: 'photo',
  headerLogoMode: 'emblem_and_text',
  footerLogoMode: 'wide_logo',
  renovationLowPerSqFt: 85,
  renovationHighPerSqFt: 150,
};

export interface LegacyMigrationReport {
  estimatesCopied: number;
  customersCopied: number;
  priceBookOverridesCopied: number;
  workspaceSettingsCopied: number;
  employeesCopied: number;
  timeEntriesCopied: number;
  expensesCopied: number;
  quoteRequestsCopied: number;
  storefrontCopied: number;
  completedAt: string;
}

// Blueprint-synchronized string clamping & ID sanitization
export function clampStr(val: string | undefined | null, maxLen: number): string {
  const s = (val ?? '').trim();
  return s.length > maxLen ? s.slice(0, maxLen) : s;
}

export function clampNum(val: number | undefined | null, min: number, max: number): number {
  const n = Number(val);
  if (!Number.isFinite(n)) return min;
  return Math.max(min, Math.min(max, n));
}

export function makeSafeDocId(prefix: string): string {
  const cleanPrefix = prefix.replace(/[^a-zA-Z0-9_-]/g, '') || 'doc';
  let token = '';
  if (typeof globalThis !== 'undefined' && globalThis.crypto?.getRandomValues) {
    const bytes = new Uint8Array(16);
    globalThis.crypto.getRandomValues(bytes);
    token = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  } else {
    token = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`;
  }
  return `${cleanPrefix}_${token}`.slice(0, 120);
}

export function slugifyTenantId(raw: string): string {
  const slug = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  return slug || makeSafeDocId('tenant').toLowerCase();
}

export function normalizeHostname(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/\/.*$/, '')
    .replace(/:\d+$/, '')
    .replace(/\.+$/, '')
    .slice(0, 128);
}

export function hostnameToDocId(raw: string): string {
  const norm = normalizeHostname(raw);
  return norm.replace(/[^a-z0-9.-]/g, '').replace(/\./g, '__').slice(0, 128);
}

export function emailToInviteKey(rawEmail: string): string {
  const clean = rawEmail.trim().toLowerCase();
  // Deterministic safe key matching ^[a-zA-Z0-9_-]+$
  return `inv_${clean.replace(/[^a-z0-9]/g, '_')}`.slice(0, 120);
}
