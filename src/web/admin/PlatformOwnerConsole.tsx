import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  BarChart3,
  Bell,
  BookOpen,
  Building2,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ClipboardCheck,
  Clock,
  Copy,
  Database,
  ExternalLink,
  FileCheck2,
  FileText,
  Globe,
  HardHat,
  Inbox,
  Layers,
  LayoutDashboard,
  Lock,
  LogIn,
  LogOut,
  Menu,
  MessageSquare,
  Monitor,
  Palette,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  RefreshCw,
  Search,
  Server,
  Settings,
  Smartphone,
  Trash2,
  UserCog,
  Users,
  X,
} from 'lucide-react';
import { useCloudPlatform } from '../../context/CloudPlatformContext';
import { useEstimator } from '../../context/EstimatorContext';
import { useBackHandler } from '../../hooks/useBackNavigation';
import {
  DEFAULT_BRAND_AUTH_LOADING_BG,
  DEFAULT_BRAND_BACKGROUND,
  DEFAULT_BRAND_EMBLEM,
  resolveSafeBrandAssetUrl,
} from '../../domain/brandDefaults';
import {
  FOUNDING_TENANT_DOMAIN,
  FOUNDING_TENANT_ID,
  LegacyMigrationReport,
  LicensePlanTier,
  LicenseStatus,
  MasterBrandingTemplate,
  normalizeHostname,
  PLATFORM_OWNER_EMAIL,
  PlatformOwnerSection,
  TenantRecord,
} from '../../types/cloudModels';
import { ColorHexCodec, DocumentType, HeroBackdropChoice } from '../../types/models';
import {
  ConfirmActionDialog,
  PdfPreviewModal,
  SnackbarToast,
  resolveBackdropSrc,
} from '../../components/CommonComponents';
import { FieldAppLoadingScreen } from '../../components/FieldAppLoadingScreen';
import { OwnerOpeningDashboard } from './OwnerOpeningDashboard';
import { RegistrationLayersAnalysisPanel } from './RegistrationLayersAnalysisPanel';
import { RegistrationCommsPanel } from './RegistrationCommsPanel';
import { OwnerUserEditPanel } from './OwnerUserEditPanel';
import { SubscriptionApprovalsQueue } from './SubscriptionApprovalsQueue';
import { AdminDashboardSection } from './AdminDashboardSection';
import {
  AdminDocumentsTableSection,
  AdminEstimateBuilderSection,
  AdminLeadsSection,
} from './AdminEstimatingViews';
import {
  AdminCustomersSection,
  AdminPriceBookSection,
  AdminSettingsSection,
} from './AdminPriceBookCustomersSettings';
import { AdminTimeManagementSection } from './AdminTimeManagementSection';
import { AdminCrewHubSection } from './AdminCrewHubSection';
import { NotificationCenterPanel } from './NotificationCenterPanel';
import { lazyWithRetry } from '../../utils/lazyWithRetry';

const PublicWebsiteView = lazyWithRetry(
  () => import('../PublicWebsiteView').then((m) => ({ default: m.PublicWebsiteView })),
  'PublicWebsiteView'
);
const FieldAppWorkspace = lazyWithRetry(
  () =>
    import('../../components/FieldAppWorkspace').then((m) => ({ default: m.FieldAppWorkspace })),
  'FieldAppWorkspace'
);
const GoogleWorkspaceHub = lazyWithRetry(
  () =>
    import('../../components/GoogleWorkspaceHub').then((m) => ({ default: m.GoogleWorkspaceHub })),
  'GoogleWorkspaceHub'
);
const AdminReportsSection = lazyWithRetry(
  () => import('./AdminReportsSection').then((m) => ({ default: m.AdminReportsSection })),
  'AdminReportsSection'
);

type OwnerNavGroupKey = 'platform' | 'operations' | 'governance';

interface OwnerNavItem {
  id: PlatformOwnerSection;
  label: string;
  icon: React.FC<{ className?: string }>;
}

const OWNER_NAV_GROUPS: {
  key: OwnerNavGroupKey;
  label: string;
  items: OwnerNavItem[];
}[] = [
  {
    key: 'platform',
    label: 'Owner Platform & Apps',
    items: [
      { id: 'overview', label: 'Owner Dashboard', icon: LayoutDashboard },
      { id: 'notifications', label: 'Notification Center', icon: Bell },
      { id: 'live_website', label: 'Live Customer Website', icon: Globe },
      { id: 'field_full', label: 'Field App (Full)', icon: Smartphone },
      { id: 'field_light', label: 'Field App (Employee Light)', icon: HardHat },
    ],
  },
  {
    key: 'operations',
    label: 'Operations & Estimating',
    items: [
      { id: 'ops_dashboard', label: 'Business Dashboard', icon: LayoutDashboard },
      { id: 'ops_proposals', label: 'Estimates & Proposals', icon: FileCheck2 },
      { id: 'ops_leads', label: 'Website Leads', icon: Inbox },
      { id: 'ops_price_book', label: 'Price Book', icon: BookOpen },
      { id: 'ops_customers', label: 'Customers CRM', icon: Users },
      { id: 'ops_time_management', label: 'Time Management', icon: Clock },
      { id: 'ops_crew_hub', label: 'Crew Comms & Checklists', icon: ClipboardCheck },
      { id: 'ops_reports', label: 'Financial Reports', icon: BarChart3 },
      { id: 'ops_google_workspace', label: 'Google Forms & Docs', icon: FileText },
      { id: 'ops_settings', label: 'Storefront & Settings', icon: Settings },
    ],
  },
  {
    key: 'governance',
    label: 'Owner Settings & Subscribers',
    items: [
      { id: 'contractors', label: 'Subscribers', icon: Building2 },
      { id: 'analysis', label: 'Registration Analysis', icon: Activity },
      { id: 'communications', label: 'Communications', icon: MessageSquare },
      { id: 'users', label: 'User Edit', icon: UserCog },
      { id: 'domains', label: 'Custom Domains', icon: Globe },
      { id: 'templates', label: 'Master Templates', icon: Palette },
      { id: 'infrastructure', label: 'Infrastructure', icon: Server },
    ],
  },
];

const SECTION_LABELS: Record<PlatformOwnerSection, string> = {
  overview: 'Owner Dashboard',
  notifications: 'Live Notification Center',
  live_website: 'Live Customer Website',
  field_full: 'Field App (Full Edition)',
  field_light: 'Field App (Employee Light)',
  ops_dashboard: 'Business Dashboard',
  ops_estimating: 'Estimates & Proposals',
  ops_estimate_builder: 'Proposal & Estimate Builder',
  ops_saved_estimates: 'Estimates & Proposals',
  ops_proposals: 'Estimates & Proposals',
  ops_proposal_builder: 'Proposal & Estimate Builder',
  ops_leads: 'Website Leads',
  ops_price_book: 'Price Book',
  ops_customers: 'Customers CRM',
  ops_time_management: 'Time Management',
  ops_crew_hub: 'Crew Comms & Checklists',
  ops_reports: 'Financial Reports',
  ops_google_workspace: 'Google Forms & Docs',
  ops_settings: 'Storefront & Settings',
  contractors: 'Subscribers',
  analysis: 'Registration Analysis',
  communications: 'Registration Communications',
  users: 'User Edit & Access',
  domains: 'Custom Domains',
  templates: 'Master Templates',
  infrastructure: 'Infrastructure',
};

const PLAN_LABELS: Record<LicensePlanTier, string> = {
  founder: 'Founder',
  starter: 'Starter',
  pro: 'Pro',
  enterprise: 'Enterprise',
};

const STATUS_COLORS: Record<LicenseStatus, string> = {
  active: 'text-[#4DA3FF]',
  trial: 'text-[#E6E6E6]',
  suspended: 'text-[#9BB4D4]',
};

export const PlatformOwnerConsole: React.FC = () => {
  const {
    user,
    authReady,
    authBusy,
    authError,
    isPlatformOwner,
    signIn,
    signOut,
    setMode,
    ownerSection,
    setOwnerSection,
    goBackOwnerSection,
    canGoBackOwnerSection,
    fieldViewportMode,
    setFieldViewportMode,
    activeTenantId,
    activeTenant,
    tenants,
    domainBindings,
    masterTemplates,
    quoteRequests,
    crewChecklists,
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
    registrationComms,
    subscriptionApplications,
    publicProfile,
    unreadNotificationCount,
    latestLiveAlert,
    dismissLatestLiveAlert,
    markNotificationStatus,
    navigationLockNotice,
    clearNavigationLockNotice,
  } = useCloudPlatform();
  const { showSnackbar, liveSettings, palette } = useEstimator();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [confirmSignOut, setConfirmSignOut] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const ownerMainRef = useRef<HTMLElement | null>(null);

  useBackHandler(mobileMenuOpen, () => setMobileMenuOpen(false), 80);
  useBackHandler(canGoBackOwnerSection, () => goBackOwnerSection(), 30);

  useEffect(() => {
    ownerMainRef.current?.scrollTo({ top: 0, behavior: 'auto' });
  }, [ownerSection]);
  const [openGroups, setOpenGroups] = useState<Record<OwnerNavGroupKey, boolean>>({
    platform: true,
    operations: false,
    governance: true,
  });

  // Contractors Tab State
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | LicenseStatus>('all');
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [editingTenantId, setEditingTenantId] = useState<string | null>(null);
  const [pendingDeleteTenant, setPendingDeleteTenant] = useState<TenantRecord | null>(null);
  const [commsTenantFilter, setCommsTenantFilter] = useState<string>('all');

  // Provision Contractor Form State
  const [newCompany, setNewCompany] = useState('');
  const [newSlug, setNewSlug] = useState('');
  const [newDomain, setNewDomain] = useState('');
  const [newPlan, setNewPlan] = useState<LicensePlanTier>('pro');
  const [newStatus, setNewStatus] = useState<LicenseStatus>('active');
  const [newSeatLimit, setNewSeatLimit] = useState<number>(10);
  const [newTemplateId, setNewTemplateId] = useState<string>('blueprint_nightfall');
  const [newOwnerEmail, setNewOwnerEmail] = useState('');
  const [newServiceArea, setNewServiceArea] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newNotes, setNewNotes] = useState('');
  const [creatingTenant, setCreatingTenant] = useState(false);

  // Domain Binding Form State
  const [bindHost, setBindHost] = useState('');
  const [bindTenantId, setBindTenantId] = useState<string>(FOUNDING_TENANT_ID);
  const [bindingBusy, setBindingBusy] = useState(false);

  // Master Template Form State
  const [showTemplateForm, setShowTemplateForm] = useState(false);
  const [tplName, setTplName] = useState('');
  const [tplDesc, setTplDesc] = useState('');
  const [tplAccent, setTplAccent] = useState('#0078FF');
  const [tplSurface, setTplSurface] = useState('#10284B');
  const [tplBg, setTplBg] = useState('#0B1F3B');
  const [tplOverlay, setTplOverlay] = useState(54);
  const [applyTargetTenantId, setApplyTargetTenantId] = useState<string>(activeTenantId);
  const [templateBusy, setTemplateBusy] = useState(false);

  // Infrastructure / Migration State
  const [migrating, setMigrating] = useState(false);
  const [migrationReport, setMigrationReport] = useState<LegacyMigrationReport | null>(null);
  const [migrationError, setMigrationError] = useState<string | null>(null);

  const activeThemeBackdrop = resolveBackdropSrc(liveSettings);
  const backdropSrc =
    !liveSettings.showBlueprintBackdrop ||
    liveSettings.heroBackdropChoice === HeroBackdropChoice.GRADIENT_ONLY
      ? null
      : activeThemeBackdrop &&
          liveSettings.heroBackdropChoice !== HeroBackdropChoice.DEFAULT_BLUEPRINT
        ? activeThemeBackdrop
        : resolveSafeBrandAssetUrl(
            publicProfile.heroPhotoUrl,
            activeThemeBackdrop || DEFAULT_BRAND_BACKGROUND
          );
  const ownerBackdropOpacity = Math.max(
    0.16,
    Math.min(0.95, liveSettings.backdropOpacityPct / 100 + (palette.isDark ? 0.52 : 0.28))
  );

  const filteredTenants = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return tenants.filter((t) => {
      if (statusFilter !== 'all' && t.licenseStatus !== statusFilter) return false;
      if (!q) return true;
      return (
        t.companyName.toLowerCase().includes(q) ||
        t.slug.toLowerCase().includes(q) ||
        t.primaryDomain.toLowerCase().includes(q) ||
        t.ownerEmail.toLowerCase().includes(q)
      );
    });
  }, [tenants, searchQuery, statusFilter]);

  const activeLicensesCount = useMemo(
    () => tenants.filter((t) => t.licenseStatus === 'active').length,
    [tenants]
  );

  const copyText = async (value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      showSnackbar(`Copied ${label}`);
    } catch {
      showSnackbar(`Could not copy ${label}`);
    }
  };

  const handleProvisionContractor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCompany.trim()) return;
    setCreatingTenant(true);
    try {
      const created = await createTenant({
        companyName: newCompany.trim(),
        slug: newSlug.trim() || undefined,
        primaryDomain: newDomain.trim() || undefined,
        planTier: newPlan,
        licenseStatus: newStatus,
        seatLimit: Math.max(1, Number(newSeatLimit) || 10),
        templateId: newTemplateId,
        ownerEmail: newOwnerEmail.trim() || undefined,
        serviceArea: newServiceArea.trim() || undefined,
        phoneDisplay: newPhone.trim() || undefined,
        notes: newNotes.trim() || undefined,
      });
      setNewCompany('');
      setNewSlug('');
      setNewDomain('');
      setNewOwnerEmail('');
      setNewServiceArea('');
      setNewPhone('');
      setNewNotes('');
      setShowCreateForm(false);
      showSnackbar(`Provisioned isolated environment for ${created.companyName}`);
    } catch (err) {
      showSnackbar(err instanceof Error ? err.message : 'Failed to provision contractor.');
    } finally {
      setCreatingTenant(false);
    }
  };

  const handleBindDomain = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = normalizeHostname(bindHost);
    if (!clean || !clean.includes('.')) {
      showSnackbar('Enter a valid hostname such as contractorbrand.com');
      return;
    }
    setBindingBusy(true);
    try {
      await bindDomainToTenant(clean, bindTenantId);
      setBindHost('');
      showSnackbar(`Bound ${clean} to tenant workspace`);
    } catch (err) {
      showSnackbar(err instanceof Error ? err.message : 'Unable to bind domain.');
    } finally {
      setBindingBusy(false);
    }
  };

  const handleCreateTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tplName.trim()) return;
    setTemplateBusy(true);
    try {
      const next: MasterBrandingTemplate = {
        id: tplName
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '_'),
        name: tplName.trim(),
        description: tplDesc.trim() || 'Reusable white-label contractor branding configuration.',
        accentHex: tplAccent,
        surfaceHex: tplSurface,
        bgHex: tplBg,
        glassOpacity: 64,
        headerLogoMode: 'emblem_and_text',
        footerLogoMode: 'wide_logo',
        heroBackdropMode: 'photo',
        heroOverlayStrength: tplOverlay,
      };
      await saveMasterTemplate(next);
      setTplName('');
      setTplDesc('');
      setShowTemplateForm(false);
      showSnackbar(`Saved master template "${next.name}"`);
    } catch (err) {
      showSnackbar(err instanceof Error ? err.message : 'Could not save template.');
    } finally {
      setTemplateBusy(false);
    }
  };

  const handleRunMigration = async () => {
    setMigrating(true);
    setMigrationError(null);
    try {
      const report = await migrateLegacyDataToFoundingTenant();
      setMigrationReport(report);
      showSnackbar('Legacy data migration into Founding Tenant completed safely');
    } catch (err) {
      setMigrationError(
        err instanceof Error ? err.message : 'Migration could not be completed.'
      );
    } finally {
      setMigrating(false);
    }
  };

  const selectOwnerSection = (section: PlatformOwnerSection) => {
    if (section.startsWith('ops_')) {
      setOpenGroups((prev) => ({ ...prev, operations: true }));
    }
    setOwnerSection(section);
    setMobileMenuOpen(false);
  };

  const openTenantSurface = (tenantId: string, surface: 'web_admin' | 'field_app' | 'public_site') => {
    switchActiveTenant(tenantId);
    setApplyTargetTenantId(tenantId);
    if (surface === 'web_admin') {
      selectOwnerSection('ops_dashboard');
    } else if (surface === 'field_app') {
      selectOwnerSection('field_full');
    } else {
      selectOwnerSection('live_website');
    }
  };

  const launchTenantFieldVariant = (tenantId: string, variant: 'full' | 'employee_light') => {
    switchActiveTenant(tenantId);
    setApplyTargetTenantId(tenantId);
    selectOwnerSection(variant === 'employee_light' ? 'field_light' : 'field_full');
  };

  const handleConfirmDeleteTenant = async () => {
    if (!pendingDeleteTenant) return;
    const target = pendingDeleteTenant;
    setPendingDeleteTenant(null);
    try {
      await deleteTenant(target.id);
      if (editingTenantId === target.id) setEditingTenantId(null);
      showSnackbar(`Deleted subscriber "${target.companyName}" and removed its domain bindings`);
    } catch (err) {
      showSnackbar(err instanceof Error ? err.message : 'Unable to delete subscriber.');
    }
  };

  const openCommsCount = useMemo(
    () => registrationComms.filter((c) => c.status !== 'resolved').length,
    [registrationComms]
  );
  const unreadLeadsCount = useMemo(
    () => quoteRequests.filter((q) => q.status === 'new').length,
    [quoteRequests]
  );
  const openChecklistsCount = useMemo(
    () => crewChecklists.filter((c) => c.status !== 'completed').length,
    [crewChecklists]
  );

  // Strict Platform Owner Gate
  if (!authReady) {
    return (
      <FieldAppLoadingScreen
        variant="loading"
        companyName={activeTenant.companyName}
        statusLabel="Verifying Platform Owner credentials..."
      />
    );
  }

  if (!isPlatformOwner) {
    return (
      <div className="relative min-h-screen bg-[#0B1F3B] text-white flex items-center justify-center p-5 overflow-hidden">
        <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
          <img
            src={DEFAULT_BRAND_AUTH_LOADING_BG}
            alt=""
            className="w-full h-full object-cover object-center opacity-60"
          />
          <div className="absolute inset-0 bg-[#0B1F3B]/72 thdr-blueprint-grid" />
        </div>
        <div className="relative z-10 w-full max-w-md thdr-top-card rounded-[10px] p-7 space-y-5 shadow-2xl">
          <div className="flex items-center gap-3">
            <img
              src={DEFAULT_BRAND_EMBLEM}
              alt="The Mindless Estimator"
              className="h-11 w-11 object-contain shrink-0"
            />
            <div>
              <div className="text-[11px] font-nav-thdr font-bold uppercase tracking-widest text-[#4DA3FF]">
                Owner-Only Entry · Unified Platform
              </div>
              <h1 className="text-lg font-display-thdr font-bold uppercase tracking-wide text-white">
                Owner Command Dashboard
              </h1>
            </div>
          </div>

          <p className="text-sm text-[#E6E6E6] leading-relaxed">
            Sign in with your verified Owner Google account to access your unified Owner Platform,
            live storefront, Full &amp; Employee Light Field Apps, estimating operations, and
            subscriber governance.
          </p>

          {user ? (
            <div className="rounded-[8px] border border-[#0078FF]/45 bg-[#08172E]/85 p-3.5 text-xs text-[#E6E6E6] flex items-start gap-2.5">
              <Lock className="h-4 w-4 shrink-0 mt-0.5 text-[#4DA3FF]" />
              <span>
                Signed in as <span className="font-mono font-bold text-white">{user.email}</span>,
                which does not hold Owner Dashboard access.
              </span>
            </div>
          ) : null}

          {authError ? (
            <div className="rounded-[8px] border border-[#4DA3FF]/50 bg-[#08172E]/90 px-3.5 py-2.5 text-xs text-white font-semibold">
              {authError}
            </div>
          ) : null}

          <div className="flex flex-wrap gap-2.5">
            {!user ? (
              <button
                type="button"
                disabled={authBusy}
                onClick={() => void signIn()}
                className="w-full thdr-btn-electric inline-flex items-center justify-center gap-2 px-4 py-3 text-xs font-extrabold cursor-pointer disabled:opacity-50"
              >
                <LogIn className="h-4 w-4" />
                {authBusy ? 'Signing In...' : 'Sign In to Owner Dashboard'}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void signOut()}
                className="w-full thdr-btn-electric inline-flex items-center justify-center gap-2 px-4 py-3 text-xs font-extrabold cursor-pointer"
              >
                <LogOut className="h-4 w-4" />
                Switch Google Account
              </button>
            )}
            <button
              type="button"
              onClick={() => setMode('subscribe')}
              className="w-full thdr-btn-steel inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-bold cursor-pointer"
            >
              <Building2 className="h-4 w-4" />
              Looking to Subscribe? View Contractor Plans
            </button>
          </div>
        </div>
      </div>
    );
  }

  const inputCls =
    'w-full rounded-[8px] border border-[#2A4E7D] bg-[#08172E]/85 px-3 py-2 text-xs text-white placeholder:text-[#9BB4D4] focus:outline-none focus:border-[#0078FF]';

  const glassCardCls =
    'thdr-top-card rounded-[10px] p-5 sm:p-6 shadow-lg';

  const toggleNavGroup = (key: OwnerNavGroupKey) => {
    setOpenGroups((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const renderSidebar = () => (
    <div className="flex flex-col h-full">
      {/* Brand Header */}
      <div className="h-16 px-4 flex items-center justify-between border-b border-sky-200/20 shrink-0">
        <button
          type="button"
          onClick={() => selectOwnerSection('overview')}
          className="flex items-center gap-2.5 min-w-0 text-left cursor-pointer"
        >
          <img
            src={DEFAULT_BRAND_EMBLEM}
            alt="The Mindless Estimator"
            className="h-8 w-8 object-contain shrink-0"
          />
          <div className="min-w-0">
            <div className="font-display-thdr text-sm font-bold uppercase tracking-wide text-white truncate">
              Owner Platform
            </div>
            <div className="font-nav-thdr text-[10px] font-semibold uppercase tracking-wider text-[#4DA3FF] truncate">
              Unified Master Hub
            </div>
          </div>
        </button>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="lg:hidden p-1 text-sky-200 hover:text-white cursor-pointer"
          aria-label="Close Owner Navigation"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Left Drop-Down Platform & Subscriber Selector */}
      <div className="px-3 py-3 border-b border-sky-200/20 bg-[#08172E]/55 space-y-2.5 shrink-0">
        <div>
          <label
            htmlFor="owner-platform-selector"
            className="block px-1 mb-1 text-[10px] font-bold uppercase tracking-widest text-[#4DA3FF]"
          >
            Owner Platform Selection
          </label>
          <select
            id="owner-platform-selector"
            value={
              ownerSection === 'ops_proposal_builder' ||
              ownerSection === 'ops_estimate_builder' ||
              ownerSection === 'ops_saved_estimates' ||
              ownerSection === 'ops_estimating'
                ? 'ops_proposals'
                : ownerSection
            }
            onChange={(e) => selectOwnerSection(e.target.value as PlatformOwnerSection)}
            className="w-full rounded-xl border border-[#0078FF]/45 bg-[#08172E] px-2.5 py-2 text-xs font-extrabold text-white cursor-pointer focus:outline-none focus:border-[#0078FF]/55"
          >
            {OWNER_NAV_GROUPS.map((group) => (
              <optgroup
                key={group.key}
                label={group.label}
                className="bg-[#08172E] text-sky-200 font-bold"
              >
                {group.items.map((item) => (
                  <option
                    key={item.id}
                    value={item.id}
                    className="bg-[#08172E] text-white font-semibold"
                  >
                    {item.label}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="owner-subscriber-selector"
            className="block px-1 mb-1 text-[10px] font-bold uppercase tracking-widest text-sky-200/70"
          >
            Active Subscriber Workspace
          </label>
          <select
            id="owner-subscriber-selector"
            value={activeTenantId}
            onChange={(e) => {
              switchActiveTenant(e.target.value);
              setApplyTargetTenantId(e.target.value);
            }}
            className="w-full rounded-xl border border-sky-200/25 bg-[#08172E] px-2.5 py-2 text-xs font-bold text-white cursor-pointer focus:outline-none focus:border-[#0078FF]/55"
          >
            {tenants.map((t) => (
              <option key={t.id} value={t.id} className="bg-[#08172E] text-white">
                {t.companyName}
                {t.id === FOUNDING_TENANT_ID ? ' (Founding)' : ''}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Collapsible Drop-Down Navigation Groups */}
      <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-2.5">
        {OWNER_NAV_GROUPS.map((group) => {
          const isOpen = openGroups[group.key];
          const hasActiveItem = group.items.some(
            (i) =>
              ownerSection === i.id ||
              (i.id === 'ops_proposals' &&
                (ownerSection === 'ops_proposal_builder' ||
                  ownerSection === 'ops_estimate_builder' ||
                  ownerSection === 'ops_saved_estimates' ||
                  ownerSection === 'ops_estimating'))
          );

          return (
            <div
              key={group.key}
              className="rounded-xl border border-sky-200/15 bg-[#08172E]/35 overflow-hidden"
            >
              <button
                type="button"
                onClick={() => toggleNavGroup(group.key)}
                className="w-full flex items-center justify-between gap-2 px-3 py-2.5 text-left hover:bg-white/5 transition-colors cursor-pointer"
                aria-expanded={isOpen}
              >
                <span
                  className={`text-[10px] font-extrabold uppercase tracking-widest ${
                    hasActiveItem ? 'text-[#4DA3FF]' : 'text-sky-200/80'
                  }`}
                >
                  {group.label}
                </span>
                {isOpen ? (
                  <ChevronDown className="h-3.5 w-3.5 text-sky-200/70 shrink-0" />
                ) : (
                  <ChevronRight className="h-3.5 w-3.5 text-sky-200/70 shrink-0" />
                )}
              </button>

              {isOpen && (
                <div className="px-1.5 pb-1.5 space-y-0.5 border-t border-sky-200/10 pt-1.5">
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    const active =
                      ownerSection === item.id ||
                      (item.id === 'ops_proposals' &&
                        (ownerSection === 'ops_proposal_builder' ||
                          ownerSection === 'ops_estimate_builder' ||
                          ownerSection === 'ops_saved_estimates' ||
                          ownerSection === 'ops_estimating'));
                    const pendingAppsCount = subscriptionApplications.filter(
                      (a) => a.status === 'pending'
                    ).length;
                    const badgeCount =
                      item.id === 'notifications'
                        ? unreadNotificationCount
                        : item.id === 'contractors'
                          ? pendingAppsCount
                          : item.id === 'communications'
                            ? openCommsCount
                            : item.id === 'ops_leads'
                              ? unreadLeadsCount
                              : item.id === 'ops_crew_hub'
                                ? openChecklistsCount
                                : 0;

                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => selectOwnerSection(item.id)}
                        className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#0078FF] text-white shadow-sm'
                            : 'text-sky-100/80 hover:bg-white/10 hover:text-white'
                        }`}
                      >
                        <span className="flex items-center gap-2.5 min-w-0">
                          <Icon className="h-3.5 w-3.5 shrink-0" />
                          <span className="truncate">{item.label}</span>
                        </span>
                        {badgeCount > 0 && (
                          <span
                            className={`px-1.5 py-0.5 rounded-md font-mono text-[10px] font-extrabold shrink-0 ${
                              active
                                ? 'bg-white/25 text-white'
                                : 'bg-[#0078FF]/25 text-[#4DA3FF]'
                            }`}
                          >
                            {badgeCount}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </nav>

      {/* Owner Account Footer */}
      <div className="p-3 border-t border-sky-200/20 shrink-0">
        <div className="flex items-center justify-between gap-2 px-1">
          <div className="min-w-0">
            <div className="text-[11px] font-bold text-white truncate">
              {user?.displayName || 'Platform Owner'}
            </div>
            <div className="text-[10px] text-sky-200/70 truncate font-mono">
              {PLATFORM_OWNER_EMAIL}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setConfirmSignOut(true)}
            className="p-1.5 rounded-lg text-sky-200/75 hover:text-white hover:bg-white/10 cursor-pointer"
            title="Sign Out"
            aria-label="Sign Out"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );

  const renderContractorsTab = () => (
    <div className="space-y-5">
      {/* KPI Strip (clean tabular numbers, no stacked icon/card clutter) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: 'Contractor Tenants', value: String(tenants.length), sub: 'Isolated environments' },
          { label: 'Active Licenses', value: String(activeLicensesCount), sub: 'Ready for field & web' },
          { label: 'Domains Bound', value: String(domainBindings.length), sub: 'Custom host routing' },
          { label: 'Master Templates', value: String(masterTemplates.length), sub: 'White-label presets' },
        ].map((kpi) => (
          <div key={kpi.label} className={glassCardCls}>
            <div className="text-[11px] font-bold uppercase tracking-wider text-sky-200/75">
              {kpi.label}
            </div>
            <div className="mt-1.5 text-2xl sm:text-3xl font-extrabold font-mono tabular-nums text-white">
              {kpi.value}
            </div>
            <div className="mt-1 text-[11px] text-sky-100/70">{kpi.sub}</div>
          </div>
        ))}
      </div>

      {/* Marketing Link + Google-Authenticated Subscription Approvals Queue */}
      <SubscriptionApprovalsQueue onOpenTenantSurface={openTenantSurface} />

      {/* Filter Toolbar */}
      <div className={`${glassCardCls} flex flex-wrap items-center justify-between gap-3`}>
        <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[240px]">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search className="h-4 w-4 text-sky-200/60 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search contractor name, slug, domain, or email..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-sky-200/25 bg-[#08172E]/55 text-xs text-white placeholder:text-sky-100/50 focus:outline-none focus:border-[#0078FF]/55"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | LicenseStatus)}
            className="rounded-xl border border-sky-200/25 bg-[#08172E]/55 px-3 py-2 text-xs font-bold text-white cursor-pointer"
          >
            <option value="all" className="bg-[#08172E]">All Statuses</option>
            <option value="active" className="bg-[#08172E]">Active</option>
            <option value="trial" className="bg-[#08172E]">Trial</option>
            <option value="suspended" className="bg-[#08172E]">Suspended</option>
          </select>
        </div>

        <button
          type="button"
          onClick={() => setShowCreateForm((v) => !v)}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0078FF] hover:bg-[#0078FF] text-white text-xs font-bold cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          {showCreateForm ? 'Close Form' : 'Provision Contractor'}
        </button>
      </div>

      {/* Provision New Contractor Form */}
      {showCreateForm && (
        <form onSubmit={(e) => void handleProvisionContractor(e)} className={`${glassCardCls} space-y-4`}>
          <div>
            <h2 className="text-sm font-extrabold text-white">
              Provision New Independent Contractor Environment
            </h2>
            <p className="text-xs text-sky-100/75 mt-0.5">
              Creates an isolated Firestore workspace, white-label storefront profile, optional
              custom domain routing, and initial Contractor Admin invite—without duplicating code.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-sky-100 mb-1">
                Company Name *
              </label>
              <input
                type="text"
                required
                value={newCompany}
                onChange={(e) => setNewCompany(e.target.value)}
                placeholder="Summit Valley Remodeling LLC"
                className={inputCls}
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-sky-100 mb-1">
                Workspace Slug (auto if blank)
              </label>
              <input
                type="text"
                value={newSlug}
                onChange={(e) => setNewSlug(e.target.value)}
                placeholder="summit-valley-remodeling"
                className={`${inputCls} font-mono`}
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-sky-100 mb-1">
                Custom Domain (optional)
              </label>
              <input
                type="text"
                value={newDomain}
                onChange={(e) => setNewDomain(e.target.value)}
                placeholder="summitvalleyremodeling.com"
                className={`${inputCls} font-mono`}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-sky-100 mb-1">License Tier</label>
              <select
                value={newPlan}
                onChange={(e) => setNewPlan(e.target.value as LicensePlanTier)}
                className={inputCls}
              >
                <option value="starter" className="bg-[#08172E]">Starter</option>
                <option value="pro" className="bg-[#08172E]">Pro</option>
                <option value="enterprise" className="bg-[#08172E]">Enterprise</option>
                <option value="founder" className="bg-[#08172E]">Founder</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold text-sky-100 mb-1">License Status</label>
              <select
                value={newStatus}
                onChange={(e) => setNewStatus(e.target.value as LicenseStatus)}
                className={inputCls}
              >
                <option value="active" className="bg-[#08172E]">Active</option>
                <option value="trial" className="bg-[#08172E]">Trial</option>
                <option value="suspended" className="bg-[#08172E]">Suspended</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold text-sky-100 mb-1">Seat Limit</label>
              <input
                type="number"
                min={1}
                max={250}
                value={newSeatLimit}
                onChange={(e) => setNewSeatLimit(Number(e.target.value) || 10)}
                className={`${inputCls} font-mono`}
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-sky-100 mb-1">
                Master Branding Template
              </label>
              <select
                value={newTemplateId}
                onChange={(e) => setNewTemplateId(e.target.value)}
                className={inputCls}
              >
                {masterTemplates.map((tpl) => (
                  <option key={tpl.id} value={tpl.id} className="bg-[#08172E]">
                    {tpl.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-sky-100 mb-1">
                Initial Contractor Admin Email (auto-invited)
              </label>
              <input
                type="email"
                value={newOwnerEmail}
                onChange={(e) => setNewOwnerEmail(e.target.value)}
                placeholder="owner@contractorcompany.com"
                className={inputCls}
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-sky-100 mb-1">Service Area</label>
              <input
                type="text"
                value={newServiceArea}
                onChange={(e) => setNewServiceArea(e.target.value)}
                placeholder="Rochester & Finger Lakes, NY"
                className={inputCls}
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-sky-100 mb-1">Public Phone</label>
              <input
                type="text"
                value={newPhone}
                onChange={(e) => setNewPhone(e.target.value)}
                placeholder="(585) 555-0199"
                className={`${inputCls} font-mono`}
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-sky-100 mb-1">Internal Notes</label>
            <input
              type="text"
              value={newNotes}
              onChange={(e) => setNewNotes(e.target.value)}
              placeholder="Onboarding notes, licensing terms, custom requests..."
              className={inputCls}
            />
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowCreateForm(false)}
              className="px-4 py-2 rounded-xl border border-sky-200/25 hover:bg-white/10 text-xs font-bold text-sky-100 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={creatingTenant}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[#0078FF] hover:bg-[#0078FF] disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
            >
              <Check className="h-4 w-4" />
              {creatingTenant ? 'Provisioning...' : 'Create Contractor Environment'}
            </button>
          </div>
        </form>
      )}

      {/* Contractors Table */}
      <div className={`${glassCardCls} p-0 overflow-hidden`}>
        {filteredTenants.length === 0 ? (
          <div className="p-10 text-center text-xs text-sky-100/75">
            No contractor businesses match your search filter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-sky-200/20 bg-[#08172E]/50 text-[10px] font-bold uppercase tracking-wider text-sky-200/75">
                  <th className="py-3 px-4">Contractor Business</th>
                  <th className="py-3 px-3">Domain &amp; Share Link</th>
                  <th className="py-3 px-3">License &amp; Seats</th>
                  <th className="py-3 px-4 text-right">Workspace Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sky-200/15">
                {filteredTenants.map((tenant) => {
                  const isEditing = editingTenantId === tenant.id;
                  const shareUrl = `${window.location.origin}/?tenant=${encodeURIComponent(
                    tenant.slug
                  )}`;
                  return (
                    <React.Fragment key={tenant.id}>
                      <tr className="hover:bg-white/5">
                        <td className="py-3.5 px-4">
                          <div className="font-extrabold text-white flex items-center gap-2">
                            <span>{tenant.companyName}</span>
                            {tenant.id === FOUNDING_TENANT_ID && (
                              <span className="text-[10px] font-bold uppercase tracking-wider text-[#4DA3FF]">
                                · Founding
                              </span>
                            )}
                          </div>
                          <div className="mt-0.5 text-[11px] text-sky-200/70 font-mono">
                            {tenant.slug}
                            {tenant.ownerEmail ? ` · ${tenant.ownerEmail}` : ''}
                          </div>
                        </td>
                        <td className="py-3.5 px-3">
                          <div className="font-mono font-bold text-white">
                            {tenant.primaryDomain || 'No custom domain'}
                          </div>
                          <button
                            type="button"
                            onClick={() => void copyText(shareUrl, 'shareable link')}
                            className="mt-0.5 inline-flex items-center gap-1 text-[11px] text-sky-300 hover:underline cursor-pointer"
                          >
                            <Copy className="h-3 w-3" />
                            ?tenant={tenant.slug}
                          </button>
                        </td>
                        <td className="py-3.5 px-3 tabular-nums">
                          <div className="font-bold text-white">
                            {PLAN_LABELS[tenant.planTier]} ·{' '}
                            <span className={STATUS_COLORS[tenant.licenseStatus]}>
                              {tenant.licenseStatus}
                            </span>
                          </div>
                          <div className="text-[11px] text-sky-200/70">
                            {tenant.seatLimit} seats · {tenant.templateId}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-right whitespace-nowrap space-x-1.5">
                          <button
                            type="button"
                            onClick={() => openTenantSurface(tenant.id, 'public_site')}
                            className="px-2.5 py-1.5 rounded-lg border border-sky-200/25 hover:bg-white/10 text-sky-100 font-semibold cursor-pointer"
                            title="Open live customer-facing website"
                          >
                            Site
                          </button>
                          <button
                            type="button"
                            onClick={() => openTenantSurface(tenant.id, 'web_admin')}
                            className="px-2.5 py-1.5 rounded-lg border border-sky-200/25 hover:bg-white/10 text-sky-100 font-bold cursor-pointer"
                            title="Open Contractor Web Admin"
                          >
                            Admin
                          </button>
                          <button
                            type="button"
                            onClick={() => launchTenantFieldVariant(tenant.id, 'full')}
                            className="px-2.5 py-1.5 rounded-lg bg-[#0078FF]/85 hover:bg-[#0078FF] text-white font-bold cursor-pointer"
                            title="Launch Full Field App"
                          >
                            Full Field
                          </button>
                          <button
                            type="button"
                            onClick={() => launchTenantFieldVariant(tenant.id, 'employee_light')}
                            className="px-2.5 py-1.5 rounded-lg border border-sky-300/35 bg-sky-900/55 hover:bg-sky-800/75 text-sky-100 font-bold cursor-pointer"
                            title="Launch Employee Light Field App"
                          >
                            Light
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setEditingTenantId(isEditing ? null : tenant.id)
                            }
                            className="px-2.5 py-1.5 rounded-lg border border-sky-200/25 hover:bg-white/10 text-sky-200 font-semibold cursor-pointer"
                          >
                            {isEditing ? 'Done' : 'Edit'}
                          </button>
                          {tenant.id !== FOUNDING_TENANT_ID && (
                            <>
                              <button
                                type="button"
                                onClick={async () => {
                                  const nextStatus: LicenseStatus =
                                    tenant.licenseStatus === 'suspended' ? 'active' : 'suspended';
                                  await updateTenant(tenant.id, { licenseStatus: nextStatus });
                                  showSnackbar(
                                    `${tenant.companyName} is now ${nextStatus.toUpperCase()}`
                                  );
                                }}
                                className="px-2.5 py-1.5 rounded-lg border border-sky-200/25 hover:bg-white/10 text-sky-100 font-semibold cursor-pointer"
                                title={
                                  tenant.licenseStatus === 'suspended'
                                    ? 'Approve & reactivate subscriber license'
                                    : 'Suspend subscriber license'
                                }
                              >
                                {tenant.licenseStatus === 'suspended' ? 'Activate' : 'Suspend'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setPendingDeleteTenant(tenant)}
                                className="p-1.5 rounded-lg text-sky-200/70 hover:text-[#E6E6E6] hover:bg-[#08172E]/90 cursor-pointer align-middle"
                                title={`Delete subscriber ${tenant.companyName}`}
                              >
                                <Trash2 className="h-3.5 w-3.5 inline" />
                              </button>
                            </>
                          )}
                        </td>
                      </tr>
                      {isEditing && (
                        <TenantInlineEditorRow
                          tenant={tenant}
                          onSave={async (patch) => {
                            await updateTenant(tenant.id, patch);
                            setEditingTenantId(null);
                            showSnackbar(`Updated ${tenant.companyName} subscriber settings`);
                          }}
                        />
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );

  const renderDomainsTab = () => {
    const apexDomain = FOUNDING_TENANT_DOMAIN;
    const wwwDomain = `www.${FOUNDING_TENANT_DOMAIN}`;
    const fieldDomain = `field.${FOUNDING_TENANT_DOMAIN}`;
    const hasApexBinding = domainBindings.some((b) => b.hostname === apexDomain && b.active);
    const hasWwwBinding = domainBindings.some((b) => b.hostname === wwwDomain && b.active);
    const hasFieldBinding = domainBindings.some((b) => b.hostname === fieldDomain && b.active);

    const handleSyncFoundingDomains = async () => {
      setBindingBusy(true);
      try {
        for (const host of [apexDomain, wwwDomain, fieldDomain]) {
          await bindDomainToTenant(host, FOUNDING_TENANT_ID);
        }
        showSnackbar('Synced apex, www storefront, and field subdomain bindings.');
      } catch (err) {
        showSnackbar(err instanceof Error ? err.message : 'Unable to sync domain bindings.');
      } finally {
        setBindingBusy(false);
      }
    };

    return (
      <div className="space-y-5">
        {/* Strict Subdomain Split Architecture & IONOS DNS Cutover */}
        <div className={`${glassCardCls} space-y-4`}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-widest text-[#4DA3FF]">
                Subdomain Separation &amp; IONOS DNS Cutover
              </div>
              <h2 className="text-base font-extrabold text-white mt-0.5">
                {wwwDomain} (Website) &amp; {fieldDomain} (Field App)
              </h2>
              <p className="text-xs text-sky-100/80 mt-1">
                Bare apex <span className="font-mono text-white">{apexDomain}</span> automatically
                redirects (<span className="font-mono text-white">301</span>) to{' '}
                <span className="font-mono text-white">https://{wwwDomain}/</span>. Both sites
                share your single live Cloud Firestore database while hiding all staff UI and PWA
                prompts from website visitors.
              </p>
            </div>
            <button
              type="button"
              disabled={bindingBusy}
              onClick={() => void handleSyncFoundingDomains()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0078FF] hover:bg-[#0066DB] disabled:opacity-50 text-xs font-bold text-white cursor-pointer shrink-0"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>{bindingBusy ? 'Syncing...' : 'Sync All 3 Host Bindings'}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            <div className="rounded-xl border border-sky-200/20 bg-[#08172E]/55 p-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-extrabold text-white">Apex Redirect (@)</span>
                <span className="font-mono text-[11px] font-bold text-[#4DA3FF]">
                  {hasApexBinding ? 'Bound' : 'Needs Sync'}
                </span>
              </div>
              <div className="font-mono text-xs text-sky-100">{apexDomain}</div>
              <p className="text-sky-100/75 leading-relaxed">
                301 redirects permanently to{' '}
                <span className="font-mono text-white">https://{wwwDomain}/</span>. Point IONOS `@`
                A/AAAA records to Cloud Run (or enable IONOS domain forward to{' '}
                <span className="font-mono text-white">www</span>).
              </p>
            </div>

            <div className="rounded-xl border border-sky-200/20 bg-[#08172E]/55 p-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-extrabold text-white">Customer Website</span>
                <span className="font-mono text-[11px] font-bold text-[#4DA3FF]">
                  {hasWwwBinding ? 'Bound' : 'Needs Sync'}
                </span>
              </div>
              <div className="font-mono text-xs text-sky-100">{wwwDomain}</div>
              <p className="text-sky-100/75 leading-relaxed">
                Locked to customer storefront, Quick Calc, gallery &amp; shared proposals. Zero
                staff login links or Field PWA install prompts. IONOS CNAME{' '}
                <span className="font-mono text-white">www</span> → Cloud Run target.
              </p>
              <button
                type="button"
                onClick={() => void copyText(`https://${wwwDomain}/`, 'customer website URL')}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-sky-200/25 bg-[#10284B]/80 hover:bg-white/10 text-[11px] font-bold text-white cursor-pointer"
              >
                <Copy className="h-3 w-3 text-[#4DA3FF]" />
                <span>Copy https://{wwwDomain}/</span>
              </button>
            </div>

            <div className="rounded-xl border border-sky-200/20 bg-[#08172E]/55 p-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-extrabold text-white">Field App &amp; Admin PWA</span>
                <span className="font-mono text-[11px] font-bold text-[#4DA3FF]">
                  {hasFieldBinding ? 'Bound' : 'Needs Sync'}
                </span>
              </div>
              <div className="font-mono text-xs text-sky-100">{fieldDomain}</div>
              <p className="text-sky-100/75 leading-relaxed">
                Installable mobile Field App PWA &amp; Google Auth Admin portal. IONOS CNAME{' '}
                <span className="font-mono text-white">field</span> → Cloud Run target (e.g.{' '}
                <span className="font-mono text-white">ghs.googlehosted.com</span>).
              </p>
              <button
                type="button"
                onClick={() => void copyText(`https://${fieldDomain}/`, 'Field App URL')}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-sky-200/25 bg-[#10284B]/80 hover:bg-white/10 text-[11px] font-bold text-white cursor-pointer"
              >
                <Copy className="h-3 w-3 text-[#4DA3FF]" />
                <span>Copy https://{fieldDomain}/</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            <div className="rounded-xl border border-sky-200/20 bg-[#08172E]/45 p-4 space-y-1.5">
              <div className="font-extrabold text-white">1. Deploy &amp; Map Domains in Cloud Run</div>
              <p className="text-sky-100/80 leading-relaxed">
                Publish your app to Cloud Run, then open Domain Mappings and add all 3 hosts:{' '}
                <span className="font-mono text-white">{apexDomain}</span>,{' '}
                <span className="font-mono text-white">{wwwDomain}</span>, and{' '}
                <span className="font-mono text-white">{fieldDomain}</span>.
              </p>
            </div>
            <div className="rounded-xl border border-sky-200/20 bg-[#08172E]/45 p-4 space-y-1.5">
              <div className="font-extrabold text-white">2. Set IONOS DNS Records</div>
              <p className="text-sky-100/80 leading-relaxed">
                In IONOS Domains &amp; SSL → DNS, add the `@` A/AAAA records (or set apex forwarding
                to <span className="font-mono text-white">https://{wwwDomain}</span>), set{' '}
                <span className="font-mono text-white">www</span> CNAME →{' '}
                <span className="font-mono text-white">ghs.googlehosted.com</span>, and set{' '}
                <span className="font-mono text-white">field</span> CNAME →{' '}
                <span className="font-mono text-white">ghs.googlehosted.com</span>.
              </p>
            </div>
            <div className="rounded-xl border border-sky-200/20 bg-[#08172E]/45 p-4 space-y-1.5">
              <div className="font-extrabold text-white">3. Authorize Firebase Google Sign-In</div>
              <p className="text-sky-100/80 leading-relaxed">
                In Firebase Console → Authentication → Settings → Authorized Domains, add{' '}
                <span className="font-mono text-white">{apexDomain}</span>,{' '}
                <span className="font-mono text-white">{wwwDomain}</span>, and{' '}
                <span className="font-mono text-white">{fieldDomain}</span> so crew &amp; owner
                login works on <span className="font-mono text-white">{fieldDomain}</span>.
              </p>
            </div>
          </div>
        </div>

        {/* Bind New Custom Domain Form */}
        <form onSubmit={(e) => void handleBindDomain(e)} className={`${glassCardCls} space-y-3`}>
          <div className="text-sm font-extrabold text-white">Bind Custom Domain to Contractor</div>
          <p className="text-xs text-sky-100/75">
            When visitors open any bound hostname, the platform reads{' '}
            <span className="font-mono">/domainBindings/</span> and loads that contractor&apos;s
            white-label storefront, pricing ranges, and lead inbox automatically.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
            <div className="sm:col-span-5">
              <input
                type="text"
                required
                value={bindHost}
                onChange={(e) => setBindHost(e.target.value)}
                placeholder="contractorwebsite.com or www.contractorwebsite.com"
                className={`${inputCls} font-mono`}
              />
            </div>
            <div className="sm:col-span-5">
              <select
                value={bindTenantId}
                onChange={(e) => setBindTenantId(e.target.value)}
                className={inputCls}
              >
                {tenants.map((t) => (
                  <option key={t.id} value={t.id} className="bg-[#08172E]">
                    {t.companyName} ({t.slug})
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <button
                type="submit"
                disabled={bindingBusy}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#0078FF] hover:bg-[#0078FF] disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                {bindingBusy ? 'Saving...' : 'Bind'}
              </button>
            </div>
          </div>
        </form>

        {/* Active Domain Bindings Table */}
        <div className={`${glassCardCls} p-0 overflow-hidden`}>
          <div className="px-5 py-3.5 border-b border-sky-200/20 text-xs font-extrabold text-white">
            Active Custom Domain Bindings ({domainBindings.length})
          </div>
          {domainBindings.length === 0 ? (
            <div className="p-8 text-center text-xs text-sky-100/70">
              No custom domains bound yet. Add one above to map a contractor domain.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-sky-200/20 bg-[#08172E]/50 text-[10px] font-bold uppercase tracking-wider text-sky-200/75">
                    <th className="py-2.5 px-4">Hostname</th>
                    <th className="py-2.5 px-3">Routed Contractor</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-sky-200/15">
                  {domainBindings.map((b) => (
                    <tr key={b.hostname} className="hover:bg-white/5">
                      <td className="py-3 px-4 font-mono font-bold text-white">{b.hostname}</td>
                      <td className="py-3 px-3">
                        <span className="font-bold text-white">{b.companyName || b.tenantId}</span>
                        <span className="text-sky-200/65 font-mono"> · {b.tenantId}</span>
                      </td>
                      <td className="py-3 px-3">
                        <span className="text-[#4DA3FF] font-bold">
                          {b.active ? 'Active Route' : 'Inactive'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap space-x-2">
                        <button
                          type="button"
                          onClick={() => openTenantSurface(b.tenantId, 'public_site')}
                          className="px-2.5 py-1 rounded-lg border border-sky-200/25 hover:bg-white/10 text-[11px] font-bold text-sky-100 cursor-pointer"
                        >
                          Preview
                        </button>
                        <button
                          type="button"
                          onClick={() => void unbindDomain(b.hostname)}
                          className="p-1.5 rounded-lg text-sky-200/70 hover:text-[#E6E6E6] hover:bg-[#08172E]/90 cursor-pointer align-middle"
                          title="Remove domain binding"
                        >
                          <Trash2 className="h-3.5 w-3.5 inline" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    );
  };

  const renderTemplatesTab = () => (
    <div className="space-y-5">
      <div className={`${glassCardCls} flex flex-wrap items-center justify-between gap-3`}>
        <div>
          <h2 className="text-sm sm:text-base font-extrabold text-white">
            Master White-Label Branding Templates
          </h2>
          <p className="text-xs text-sky-100/75 mt-0.5">
            Swap storefront header/footer lockups, glass intensity, and hero scrims across any
            contractor without rebuilding code.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={applyTargetTenantId}
            onChange={(e) => setApplyTargetTenantId(e.target.value)}
            className="rounded-xl border border-sky-200/25 bg-[#08172E]/65 px-3 py-2 text-xs font-bold text-white cursor-pointer"
          >
            {tenants.map((t) => (
              <option key={t.id} value={t.id} className="bg-[#08172E]">
                Target: {t.companyName}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => setShowTemplateForm((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0078FF] hover:bg-[#0078FF] text-white text-xs font-bold cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            {showTemplateForm ? 'Close' : 'New Template'}
          </button>
        </div>
      </div>

      {showTemplateForm && (
        <form onSubmit={(e) => void handleCreateTemplate(e)} className={`${glassCardCls} space-y-3`}>
          <div className="text-xs font-extrabold text-white">Create Reusable Master Template</div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              required
              value={tplName}
              onChange={(e) => setTplName(e.target.value)}
              placeholder="Template name (e.g., Coastal Architectural Blue)"
              className={inputCls}
            />
            <input
              type="text"
              value={tplDesc}
              onChange={(e) => setTplDesc(e.target.value)}
              placeholder="Short description of visual style"
              className={inputCls}
            />
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <label className="text-[11px] font-bold text-sky-100 block">
              Accent Hex
              <input
                type="color"
                value={tplAccent}
                onChange={(e) => setTplAccent(e.target.value)}
                className="mt-1 block w-full h-9 rounded-lg bg-transparent border border-sky-200/30 cursor-pointer"
              />
            </label>
            <label className="text-[11px] font-bold text-sky-100 block">
              Glass Surface Hex
              <input
                type="color"
                value={tplSurface}
                onChange={(e) => setTplSurface(e.target.value)}
                className="mt-1 block w-full h-9 rounded-lg bg-transparent border border-sky-200/30 cursor-pointer"
              />
            </label>
            <label className="text-[11px] font-bold text-sky-100 block">
              Canvas Hex
              <input
                type="color"
                value={tplBg}
                onChange={(e) => setTplBg(e.target.value)}
                className="mt-1 block w-full h-9 rounded-lg bg-transparent border border-sky-200/30 cursor-pointer"
              />
            </label>
            <label className="text-[11px] font-bold text-sky-100 block">
              Hero Scrim ({tplOverlay}%)
              <input
                type="range"
                min={40}
                max={85}
                value={tplOverlay}
                onChange={(e) => setTplOverlay(Number(e.target.value))}
                className="mt-3 block w-full accent-[#0078FF]"
              />
            </label>
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={templateBusy}
              className="px-4 py-2 rounded-xl bg-[#0078FF] hover:bg-[#0078FF] text-white text-xs font-bold cursor-pointer"
            >
              {templateBusy ? 'Saving...' : 'Save Master Template'}
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {masterTemplates.map((tpl) => (
          <div key={tpl.id} className={`${glassCardCls} flex flex-col justify-between gap-4`}>
            <div className="space-y-3">
              {/* Swatch Preview Bar */}
              <div
                className="h-16 rounded-xl border border-white/15 p-3 flex items-end justify-between"
                style={{
                  background: `linear-gradient(135deg, ${tpl.bgHex} 0%, ${tpl.surfaceHex} 100%)`,
                }}
              >
                <span className="text-[11px] font-extrabold text-white drop-shadow">
                  {tpl.name}
                </span>
                <span
                  className="h-5 w-5 rounded-full border border-white/40 shrink-0"
                  style={{ backgroundColor: tpl.accentHex }}
                />
              </div>

              <div>
                <div className="text-sm font-extrabold text-white">{tpl.name}</div>
                <p className="mt-1 text-xs text-sky-100/75 leading-relaxed">{tpl.description}</p>
              </div>

              <div className="text-[11px] text-sky-200/70 font-mono">
                Overlay {tpl.heroOverlayStrength}% · Glass {tpl.glassOpacity}% · {tpl.headerLogoMode}
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 pt-2 border-t border-sky-200/15">
              <button
                type="button"
                onClick={async () => {
                  try {
                    await applyMasterTemplateToTenant(tpl.id, applyTargetTenantId);
                    const targetName =
                      tenants.find((t) => t.id === applyTargetTenantId)?.companyName ||
                      applyTargetTenantId;
                    showSnackbar(`Applied "${tpl.name}" to ${targetName}`);
                  } catch (err) {
                    showSnackbar(
                      err instanceof Error ? err.message : 'Unable to apply template.'
                    );
                  }
                }}
                className="flex-1 px-3 py-2 rounded-xl bg-[#0078FF]/85 hover:bg-[#0078FF] text-white text-xs font-bold cursor-pointer"
              >
                Apply to Selected Tenant
              </button>
              {masterTemplates.length > 1 && (
                <button
                  type="button"
                  onClick={() => void deleteMasterTemplate(tpl.id)}
                  className="p-2 rounded-xl border border-sky-200/20 text-sky-200/70 hover:text-[#E6E6E6] hover:bg-[#08172E]/90 cursor-pointer"
                  title="Delete template"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );

  const renderUsersTab = () => <OwnerUserEditPanel />;

  const renderInfrastructureTab = () => {
    const privacyUrl = `${window.location.origin}/?privacy=1`;
    const foundingPrivacyUrl = `https://${FOUNDING_TENANT_DOMAIN}/?privacy=1`;

    return (
      <div className="space-y-5">
        {/* Legacy Data Migration Card */}
        <div className={`${glassCardCls} space-y-4`}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <Database className="h-4 w-4 text-[#4DA3FF]" />
                <h2 className="text-sm sm:text-base font-extrabold text-white">
                  Legacy Single-Tenant → Founding Tenant Data Migration
                </h2>
              </div>
              <p className="mt-1 text-xs text-sky-100/80 max-w-2xl leading-relaxed">
                Safely copies any pre-existing estimates, customers, Price Book overrides,
                employees, time logs, expenses, leads, settings, and storefront branding into{' '}
                <span className="font-mono text-white">/tenants/{FOUNDING_TENANT_ID}/</span>.
                Non-destructive and idempotent—existing tenant documents are never overwritten.
              </p>
            </div>
            <button
              type="button"
              disabled={migrating}
              onClick={() => void handleRunMigration()}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0078FF] hover:bg-[#0078FF] disabled:opacity-50 text-white text-xs font-bold cursor-pointer shrink-0"
            >
              <RefreshCw className={`h-4 w-4 ${migrating ? 'animate-spin' : ''}`} />
              {migrating ? 'Migrating Data...' : 'Run Safe Legacy Migration'}
            </button>
          </div>

          {migrationError && (
            <div className="rounded-xl border border-[#4DA3FF]/40 bg-[#08172E]/90 px-4 py-3 text-xs text-[#E6E6E6] font-semibold">
              {migrationError}
            </div>
          )}

          {migrationReport && (
            <div className="rounded-xl border border-[#0078FF]/35 bg-[#08172E]/85 p-4 space-y-2">
              <div className="flex items-center gap-2 text-xs font-extrabold text-[#4DA3FF]">
                <CheckCircle2 className="h-4 w-4" />
                Migration Completed · {migrationReport.completedAt}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2 text-[11px] font-mono tabular-nums text-sky-100">
                <div>Estimates: {migrationReport.estimatesCopied}</div>
                <div>Customers: {migrationReport.customersCopied}</div>
                <div>Price Book: {migrationReport.priceBookOverridesCopied}</div>
                <div>Employees: {migrationReport.employeesCopied}</div>
                <div>Time Logs: {migrationReport.timeEntriesCopied}</div>
                <div>Expenses: {migrationReport.expensesCopied}</div>
                <div>Quote Leads: {migrationReport.quoteRequestsCopied}</div>
                <div>Settings: {migrationReport.workspaceSettingsCopied}</div>
                <div>Storefront: {migrationReport.storefrontCopied}</div>
              </div>
            </div>
          )}
        </div>

        {/* Reusable Frontend & Android Play Store Readiness */}
        <div className={`${glassCardCls} space-y-4`}>
          <div className="flex items-center gap-2">
            <Layers className="h-4 w-4 text-sky-300" />
            <h2 className="text-sm sm:text-base font-extrabold text-white">
              Shared Cloud Services &amp; Android Play Store Readiness
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            <div className="rounded-xl border border-sky-200/20 bg-[#08172E]/45 p-4 space-y-2">
              <div className="font-extrabold text-white">Isolated Multi-Tenant Firestore Paths</div>
              <div className="font-mono text-[11px] text-sky-200/85 space-y-1">
                <div>/tenants/{'{tenantId}'}/estimates</div>
                <div>/tenants/{'{tenantId}'}/customers</div>
                <div>/tenants/{'{tenantId}'}/priceBookOverrides</div>
                <div>/tenants/{'{tenantId}'}/timeEntries</div>
                <div>/tenants/{'{tenantId}'}/expenses</div>
                <div>/tenants/{'{tenantId}'}/quoteRequests</div>
                <div>/tenants/{'{tenantId}'}/members &amp; /invites</div>
              </div>
            </div>

            <div className="rounded-xl border border-sky-200/20 bg-[#08172E]/45 p-4 space-y-2.5">
              <div className="font-extrabold text-white">
                Google Play Store Privacy Policy Endpoint
              </div>
              <p className="text-sky-100/80 leading-relaxed">
                Your standalone HTTPS Privacy Policy route is live for Google Play Console
                submission and native Android Field App linking:
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => void copyText(foundingPrivacyUrl, 'Play Store Privacy URL')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#10284B]/70 border border-sky-200/25 hover:bg-white/10 text-[11px] font-mono text-white cursor-pointer"
                >
                  <Copy className="h-3.5 w-3.5 text-[#4DA3FF]" />
                  {foundingPrivacyUrl}
                </button>
                <button
                  type="button"
                  onClick={() => setMode('privacy_policy')}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-sky-200/25 hover:bg-white/10 text-[11px] font-bold text-sky-100 cursor-pointer"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  Open Preview ({privacyUrl.split('?')[1]})
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  };

  const isFieldSection = ownerSection === 'field_full' || ownerSection === 'field_light';
  const isFullBleedSurface = ownerSection === 'live_website' || isFieldSection;
  const isOpsSection = ownerSection.startsWith('ops_');

  const renderMainContent = () => {
    switch (ownerSection) {
      case 'overview':
        return (
          <OwnerOpeningDashboard
            onNavigateSection={(sec) => selectOwnerSection(sec)}
            onOpenWebsite={(tid) => openTenantSurface(tid, 'public_site')}
            onOpenWebAdmin={(tid) => openTenantSurface(tid, 'web_admin')}
            onLaunchFullField={(tid) => launchTenantFieldVariant(tid, 'full')}
            onLaunchEmployeeLight={(tid) => launchTenantFieldVariant(tid, 'employee_light')}
          />
        );
      case 'notifications':
        return (
          <NotificationCenterPanel
            viewerRole="owner"
            onNavigateOwnerSection={(sec) => selectOwnerSection(sec)}
          />
        );
      case 'live_website':
        return <PublicWebsiteView embedded />;
      case 'field_full':
      case 'field_light':
        return <FieldAppWorkspace embeddedInOwner />;
      case 'ops_dashboard':
        return <AdminDashboardSection />;
      case 'ops_estimating':
      case 'ops_saved_estimates':
      case 'ops_proposals':
        return <AdminDocumentsTableSection docType="ALL" />;
      case 'ops_estimate_builder':
      case 'ops_proposal_builder':
        return <AdminEstimateBuilderSection />;
      case 'ops_leads':
        return <AdminLeadsSection />;
      case 'ops_price_book':
        return <AdminPriceBookSection />;
      case 'ops_customers':
        return <AdminCustomersSection />;
      case 'ops_time_management':
        return <AdminTimeManagementSection />;
      case 'ops_crew_hub':
        return <AdminCrewHubSection />;
      case 'ops_reports':
        return <AdminReportsSection />;
      case 'ops_google_workspace':
        return <GoogleWorkspaceHub variant="admin" />;
      case 'ops_settings':
        return <AdminSettingsSection />;
      case 'contractors':
        return renderContractorsTab();
      case 'analysis':
        return (
          <RegistrationLayersAnalysisPanel
            onJumpToUsers={(tid) => {
              switchActiveTenant(tid);
              selectOwnerSection('users');
            }}
            onJumpToComms={(tid) => {
              setCommsTenantFilter(tid);
              selectOwnerSection('communications');
            }}
            onLaunchField={(tid, variant) => launchTenantFieldVariant(tid, variant)}
            onNavigateSection={(sec) => selectOwnerSection(sec)}
          />
        );
      case 'communications':
        return <RegistrationCommsPanel initialTenantFilter={commsTenantFilter} />;
      case 'users':
        return renderUsersTab();
      case 'domains':
        return renderDomainsTab();
      case 'templates':
        return renderTemplatesTab();
      case 'infrastructure':
        return renderInfrastructureTab();
      default:
        return (
          <OwnerOpeningDashboard
            onNavigateSection={(sec) => selectOwnerSection(sec)}
            onOpenWebsite={(tid) => openTenantSurface(tid, 'public_site')}
            onOpenWebAdmin={(tid) => openTenantSurface(tid, 'web_admin')}
            onLaunchFullField={(tid) => launchTenantFieldVariant(tid, 'full')}
            onLaunchEmployeeLight={(tid) => launchTenantFieldVariant(tid, 'employee_light')}
          />
        );
    }
  };

  return (
    <div
      className="relative h-dvh overflow-hidden flex transition-colors duration-200"
      style={{ backgroundColor: palette.bg, color: palette.textPrimary }}
    >
      {/* Fixed Live Theme Blueprint Background */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
        {backdropSrc && (
          <img
            src={backdropSrc}
            alt=""
            className="w-full h-full object-cover object-center transition-opacity duration-300"
            style={{ opacity: ownerBackdropOpacity }}
          />
        )}
        <div
          className="absolute inset-0 thdr-blueprint-grid"
          style={{
            background: palette.backdropGradientCss,
          }}
        />
      </div>

      {/* Locked Desktop Left Drop-Down Panel */}
      {!sidebarCollapsed && (
        <aside
          className="relative z-20 hidden lg:flex w-72 shrink-0 h-full backdrop-blur-md text-white flex-col"
          style={{
            background: palette.headerGradientCss,
            borderRight: `1px solid ${ColorHexCodec.hexWithAlpha(palette.outline, 0.55)}`,
          }}
        >
          {renderSidebar()}
        </aside>
      )}

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside
            className="relative z-10 w-72 max-w-[88vw] backdrop-blur-md text-white h-full flex flex-col"
            style={{
              background: palette.headerGradientCss,
              borderRight: `1px solid ${ColorHexCodec.hexWithAlpha(palette.outline, 0.55)}`,
            }}
          >
            {renderSidebar()}
          </aside>
        </div>
      )}

      {/* Main Unified Owner Workspace (Locked Header + Independent Scrolling Cards Pane) */}
      <div className="relative z-10 flex-1 min-w-0 flex flex-col h-full overflow-hidden">
        <header
          className="shrink-0 z-30 h-16 backdrop-blur-md px-3 sm:px-5 flex items-center justify-between gap-3 text-white"
          style={{
            background: palette.headerGradientCss,
            borderBottom: `1px solid ${ColorHexCodec.hexWithAlpha(palette.outline, 0.55)}`,
          }}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-1 rounded-lg text-sky-100 hover:bg-white/10 cursor-pointer shrink-0"
              aria-label="Open Owner Platform Menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            {canGoBackOwnerSection && (
              <button
                type="button"
                onClick={() => goBackOwnerSection()}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[8px] border border-[#2A4E7D] bg-[#08172E]/85 hover:bg-[#10284B] text-white text-xs font-bold cursor-pointer shrink-0 transition-colors"
                title="Go Back"
                aria-label="Go Back"
              >
                <ArrowLeft className="h-3.5 w-3.5 text-[#4DA3FF]" />
                <span className="hidden sm:inline">Back</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setSidebarCollapsed((v) => !v)}
              className="hidden lg:inline-flex p-2 -ml-1 rounded-lg text-sky-100 hover:bg-white/10 cursor-pointer"
              title={sidebarCollapsed ? 'Expand Left Owner Panel' : 'Collapse Left Owner Panel'}
              aria-label={sidebarCollapsed ? 'Expand Left Owner Panel' : 'Collapse Left Owner Panel'}
            >
              {sidebarCollapsed ? (
                <PanelLeftOpen className="h-4 w-4 text-[#4DA3FF]" />
              ) : (
                <PanelLeftClose className="h-4 w-4" />
              )}
            </button>
            <div className="flex items-center gap-2 text-xs sm:text-sm min-w-0">
              <span className="font-nav-thdr text-[#4DA3FF] font-bold uppercase tracking-wider hidden sm:inline shrink-0">
                Owner Platform
              </span>
              <span className="text-[#E6E6E6]/45 hidden sm:inline">/</span>
              <h1 className="font-display-thdr font-bold uppercase tracking-wide text-white truncate">
                {SECTION_LABELS[ownerSection] || 'Owner Dashboard'}
              </h1>
              <span className="hidden xl:inline text-xs font-semibold text-[#E6E6E6]/75 truncate">
                · {activeTenant.companyName}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Field App Phone <-> Desktop Quick Toggle in Owner Header */}
            {isFieldSection && (
              <div
                className="inline-flex items-center rounded-lg border border-sky-200/25 bg-[#08172E]/80 p-0.5"
                role="group"
                aria-label="Field App Viewport Toggle"
              >
                <button
                  type="button"
                  onClick={() => setFieldViewportMode('mobile')}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-extrabold transition-colors cursor-pointer ${
                    fieldViewportMode === 'mobile'
                      ? 'bg-[#0078FF] text-white shadow-xs'
                      : 'text-sky-100/80 hover:text-white'
                  }`}
                >
                  <Smartphone className="h-3 w-3" />
                  <span>Phone</span>
                </button>
                <button
                  type="button"
                  onClick={() => setFieldViewportMode('desktop')}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-extrabold transition-colors cursor-pointer ${
                    fieldViewportMode === 'desktop'
                      ? 'bg-[#0078FF] text-white shadow-xs'
                      : 'text-sky-100/80 hover:text-white'
                  }`}
                >
                  <Monitor className="h-3 w-3" />
                  <span>Desktop</span>
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => selectOwnerSection('notifications')}
              className={`relative inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-bold cursor-pointer transition-colors ${
                ownerSection === 'notifications'
                  ? 'border-[#0078FF]/65 bg-[#0078FF] text-white'
                  : 'border-sky-200/25 bg-[#08172E]/70 hover:bg-[#10284B]/80 text-sky-100'
              }`}
              title="Open Live Notification Center"
              aria-label="Open Live Notification Center"
            >
              <Bell className="h-3.5 w-3.5" />
              <span className="hidden lg:inline">Alerts</span>
              {unreadNotificationCount > 0 && (
                <span className="px-1.5 py-0.2 rounded-full bg-rose-500 text-white font-mono text-[10px] font-extrabold leading-tight">
                  {unreadNotificationCount > 99 ? '99+' : unreadNotificationCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => selectOwnerSection('live_website')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-bold cursor-pointer transition-colors ${
                ownerSection === 'live_website'
                  ? 'border-[#0078FF]/55 bg-[#0078FF] text-white'
                  : 'border-sky-200/25 bg-[#08172E]/70 hover:bg-[#10284B]/80 text-sky-100'
              }`}
            >
              <Globe className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Live Website</span>
              <span className="md:hidden">Site</span>
            </button>
            <button
              type="button"
              onClick={() => selectOwnerSection('field_full')}
              className={`hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                ownerSection === 'field_full'
                  ? 'bg-[#0078FF] text-white ring-1 ring-[#0078FF]/60'
                  : 'bg-[#0078FF]/85 hover:bg-[#0078FF] text-white'
              }`}
            >
              <Smartphone className="h-3.5 w-3.5" />
              <span>Full Field</span>
            </button>
            <button
              type="button"
              onClick={() => selectOwnerSection('field_light')}
              className={`hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-bold cursor-pointer transition-colors ${
                ownerSection === 'field_light'
                  ? 'border-sky-300 bg-sky-600 text-white'
                  : 'border-sky-300/35 bg-sky-900/60 hover:bg-sky-800/80 text-sky-100'
              }`}
            >
              <HardHat className="h-3.5 w-3.5" />
              <span>Employee Light</span>
            </button>
          </div>
        </header>

        {(latestLiveAlert || navigationLockNotice) && (
          <div className="shrink-0 z-20 px-3 sm:px-5 pt-2.5 space-y-2">
            {latestLiveAlert && (
              <div className="rounded-xl border border-[#0078FF]/65 bg-[#08172E]/95 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 shadow-lg">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[#0078FF] text-white shrink-0">
                    <Bell className="h-3.5 w-3.5" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-[11px] font-extrabold text-white truncate">
                      {latestLiveAlert.title} ·{' '}
                      <span className="text-[#4DA3FF]">{latestLiveAlert.companyName}</span>
                    </div>
                    <div className="text-[11px] text-sky-100/80 truncate">
                      {latestLiveAlert.message}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      void markNotificationStatus(
                        latestLiveAlert.id,
                        'read',
                        'platform',
                        latestLiveAlert.tenantId
                      );
                      dismissLatestLiveAlert();
                      selectOwnerSection('notifications');
                    }}
                    className="px-2.5 py-1 rounded-lg bg-[#0078FF] hover:bg-[#0066DB] text-white text-[11px] font-bold cursor-pointer"
                  >
                    Review in Center
                  </button>
                  <button
                    type="button"
                    onClick={dismissLatestLiveAlert}
                    className="p-1 rounded-lg text-sky-200/70 hover:text-white cursor-pointer"
                    aria-label="Dismiss live alert"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            )}
            {navigationLockNotice && (
              <div className="rounded-xl border border-amber-300/45 bg-amber-950/60 px-3.5 py-2 flex items-center justify-between gap-2 text-xs text-amber-100">
                <span>{navigationLockNotice}</span>
                <button
                  type="button"
                  onClick={clearNavigationLockNotice}
                  className="p-1 text-amber-200 hover:text-white cursor-pointer"
                  aria-label="Dismiss notice"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>
        )}

        <main
          ref={ownerMainRef}
          className={
            isFullBleedSurface
              ? 'flex-1 min-h-0 w-full overflow-hidden p-2 sm:p-3 flex flex-col'
              : `${isOpsSection ? 'admin-translucent-canvas ' : ''}flex-1 min-h-0 overflow-y-auto overscroll-contain`
          }
        >
          <Suspense
            fallback={
              <FieldAppLoadingScreen
                variant="loading"
                contained
                companyName={activeTenant.companyName}
                statusLabel="Loading workspace module..."
              />
            }
          >
            {isFullBleedSurface ? (
              renderMainContent()
            ) : (
              <div className="p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
                {renderMainContent()}
              </div>
            )}
          </Suspense>
        </main>
      </div>

      {pendingDeleteTenant && (
        <ConfirmActionDialog
          title={`Delete Subscriber "${pendingDeleteTenant.companyName}"?`}
          message={`This permanently removes the subscriber record (${pendingDeleteTenant.slug}), its storefront document, and any custom domain bindings routed to it. This cannot be undone.`}
          confirmText="Delete Subscriber"
          danger
          onConfirm={() => void handleConfirmDeleteTenant()}
          onDismiss={() => setPendingDeleteTenant(null)}
        />
      )}

      {confirmSignOut && (
        <ConfirmActionDialog
          title="Sign Out of Owner Platform?"
          message={`You are signed in as ${user?.email || PLATFORM_OWNER_EMAIL}. Are you sure you want to sign out?`}
          confirmText="Sign Out"
          danger
          onConfirm={() => void signOut()}
          onDismiss={() => setConfirmSignOut(false)}
        />
      )}

      <PdfPreviewModal />
      <SnackbarToast />
    </div>
  );
};

const TenantInlineEditorRow: React.FC<{
  tenant: TenantRecord;
  onSave: (
    patch: Partial<
      Pick<
        TenantRecord,
        | 'companyName'
        | 'ownerEmail'
        | 'primaryDomain'
        | 'planTier'
        | 'licenseStatus'
        | 'seatLimit'
        | 'renewalDate'
        | 'notes'
      >
    >
  ) => Promise<void>;
}> = ({ tenant, onSave }) => {
  const [companyName, setCompanyName] = useState(tenant.companyName);
  const [ownerEmail, setOwnerEmail] = useState(tenant.ownerEmail);
  const [primaryDomain, setPrimaryDomain] = useState(tenant.primaryDomain);
  const [planTier, setPlanTier] = useState<LicensePlanTier>(tenant.planTier);
  const [licenseStatus, setLicenseStatus] = useState<LicenseStatus>(tenant.licenseStatus);
  const [seatLimit, setSeatLimit] = useState(tenant.seatLimit);
  const [renewalDate, setRenewalDate] = useState(tenant.renewalDate);
  const [notes, setNotes] = useState(tenant.notes);
  const [saving, setSaving] = useState(false);

  const cls =
    'w-full rounded-lg border border-sky-200/25 bg-[#08172E]/70 px-2.5 py-1.5 text-xs text-white';

  return (
    <tr className="bg-[#08172E]/55">
      <td colSpan={4} className="p-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 items-end">
          <div>
            <label className="block text-[10px] font-bold text-sky-200/80 mb-1">Company Name</label>
            <input
              type="text"
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              className={cls}
            />
          </div>
          <div>
            <label className="block text-[10px] font-bold text-sky-200/80 mb-1">Owner Email</label>
            <input
              type="email"
              value={ownerEmail}
              onChange={(e) => setOwnerEmail(e.target.value)}
              placeholder="owner@company.com"
              className={`${cls} font-mono`}
            />
          </div>
          <div>
            <label className="block text-[10px] font-bold text-sky-200/80 mb-1">Primary Domain</label>
            <input
              type="text"
              value={primaryDomain}
              onChange={(e) => setPrimaryDomain(e.target.value)}
              placeholder="company.com"
              className={`${cls} font-mono`}
            />
          </div>
          <div>
            <label className="block text-[10px] font-bold text-sky-200/80 mb-1">Plan Tier</label>
            <select
              value={planTier}
              onChange={(e) => setPlanTier(e.target.value as LicensePlanTier)}
              className={cls}
            >
              <option value="founder" className="bg-[#08172E]">Founder</option>
              <option value="starter" className="bg-[#08172E]">Starter</option>
              <option value="pro" className="bg-[#08172E]">Pro</option>
              <option value="enterprise" className="bg-[#08172E]">Enterprise</option>
            </select>
          </div>
          <div>
            <label className="block text-[10px] font-bold text-sky-200/80 mb-1">Status</label>
            <select
              value={licenseStatus}
              onChange={(e) => setLicenseStatus(e.target.value as LicenseStatus)}
              className={cls}
            >
              <option value="active" className="bg-[#08172E]">Active</option>
              <option value="trial" className="bg-[#08172E]">Trial</option>
              <option value="suspended" className="bg-[#08172E]">Suspended</option>
            </select>
          </div>
          <div>
            <label className="block text-[10px] font-bold text-sky-200/80 mb-1">Seat Limit</label>
            <input
              type="number"
              min={1}
              max={250}
              value={seatLimit}
              onChange={(e) => setSeatLimit(Number(e.target.value) || 1)}
              className={`${cls} font-mono`}
            />
          </div>
        </div>
        <div className="mt-2.5 flex flex-wrap items-center gap-2.5">
          <div className="w-40">
            <input
              type="date"
              value={renewalDate}
              onChange={(e) => setRenewalDate(e.target.value)}
              aria-label="Renewal Date"
              className={cls}
            />
          </div>
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Internal platform notes..."
            className={`${cls} flex-1 min-w-[200px]`}
          />
          <button
            type="button"
            disabled={saving}
            onClick={async () => {
              setSaving(true);
              try {
                await onSave({
                  companyName: companyName.trim() || tenant.companyName,
                  ownerEmail: ownerEmail.trim().toLowerCase(),
                  primaryDomain: normalizeHostname(primaryDomain),
                  planTier,
                  licenseStatus,
                  seatLimit,
                  renewalDate,
                  notes,
                });
              } finally {
                setSaving(false);
              }
            }}
            className="px-4 py-1.5 rounded-lg bg-[#0078FF] hover:bg-[#0078FF] text-white text-xs font-bold cursor-pointer"
          >
            {saving ? 'Saving...' : 'Save Subscriber Changes'}
          </button>
        </div>
      </td>
    </tr>
  );
};
