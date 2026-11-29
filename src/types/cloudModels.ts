export type WorkspaceMode =
  | 'public_site'
  | 'web_admin'
  | 'field_app'
  | 'client_proposal';

export type WebAdminSection =
  | 'dashboard'
  | 'estimating'
  | 'estimate_builder'
  | 'saved_estimates'
  | 'proposals'
  | 'leads'
  | 'price_book'
  | 'customers'
  | 'time_management'
  | 'reports'
  | 'settings';

export type ExpenseCategory =
  | 'materials'
  | 'subcontractor'
  | 'equipment'
  | 'permits'
  | 'fuel'
  | 'overhead'
  | 'other';

export type QuoteRequestStatus = 'new' | 'contacted' | 'converted' | 'archived';

export type ClientProposalStatus = 'pending' | 'approved' | 'revision_requested';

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
  workDate: string;
  hours: number;
  hourlyRate: number;
  laborCost: number;
  billable: boolean;
  approved: boolean;
  notes: string;
}

export interface ExpenseRecord {
  id: string;
  ownerId: string;
  estimateNumericId?: number | null;
  projectName: string;
  category: ExpenseCategory;
  vendor: string;
  description: string;
  amount: number;
  expenseDate: string;
}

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
  status: QuoteRequestStatus;
  convertedEstimateId?: number | null;
  createdAtLabel: string;
}

export interface SharedProposalRoomSummary {
  name: string;
  side: string;
  dimensions: string;
  services: string[];
  roomTotal: number;
}

export interface SharedProposalSnapshot {
  shareId: string;
  ownerId: string;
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

export type WebsiteLogoDisplayMode = 'emblem_and_text' | 'wide_logo' | 'text_only';
export type HeroFocusPosition = 'top' | 'center' | 'bottom';
export type HeroBackdropMode = 'photo' | 'solid';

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

export const DEFAULT_PUBLIC_PROFILE: PublicProfileData = {
  companyName: 'The House DR CNY',
  tagline: 'Residential Remodeling & Precision Contracting',
  serviceArea: 'Syracuse & Central New York',
  phoneDisplay: '(315) 555-0194',
  emailDisplay: 'estimates@thehousedrsny.com',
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
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 120);
}
