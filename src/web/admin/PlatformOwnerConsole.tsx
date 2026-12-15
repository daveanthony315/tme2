import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Building2,
  Check,
  CheckCircle2,
  Copy,
  Database,
  ExternalLink,
  Globe,
  HardHat,
  Layers,
  LayoutDashboard,
  Lock,
  LogIn,
  LogOut,
  Menu,
  MessageSquare,
  Palette,
  Plus,
  RefreshCw,
  Search,
  Server,
  Shield,
  Smartphone,
  Trash2,
  UserCog,
  X,
} from 'lucide-react';
import { useCloudPlatform } from '../../context/CloudPlatformContext';
import { useEstimator } from '../../context/EstimatorContext';
import { DEFAULT_BRAND_BACKGROUND, DEFAULT_BRAND_EMBLEM } from '../../domain/brandDefaults';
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
import { ConfirmActionDialog, SnackbarToast } from '../../components/CommonComponents';
import { OwnerOpeningDashboard } from './OwnerOpeningDashboard';
import { RegistrationLayersAnalysisPanel } from './RegistrationLayersAnalysisPanel';
import { RegistrationCommsPanel } from './RegistrationCommsPanel';
import { OwnerUserEditPanel } from './OwnerUserEditPanel';

const OWNER_NAV_ITEMS: {
  id: PlatformOwnerSection;
  label: string;
  icon: React.FC<{ className?: string }>;
}[] = [
  { id: 'overview', label: 'Owner Dashboard', icon: LayoutDashboard },
  { id: 'contractors', label: 'Subscribers', icon: Building2 },
  { id: 'analysis', label: 'Registration Analysis', icon: Activity },
  { id: 'communications', label: 'Communications', icon: MessageSquare },
  { id: 'users', label: 'User Edit', icon: UserCog },
  { id: 'domains', label: 'Custom Domains', icon: Globe },
  { id: 'templates', label: 'Master Templates', icon: Palette },
  { id: 'infrastructure', label: 'Infrastructure', icon: Server },
];

const PLAN_LABELS: Record<LicensePlanTier, string> = {
  founder: 'Founder',
  starter: 'Starter',
  pro: 'Pro',
  enterprise: 'Enterprise',
};

const STATUS_COLORS: Record<LicenseStatus, string> = {
  active: 'text-emerald-300',
  trial: 'text-sky-300',
  suspended: 'text-red-300',
};

export const PlatformOwnerConsole: React.FC = () => {
  const {
    user,
    authReady,
    authBusy,
    isPlatformOwner,
    signIn,
    signOut,
    setMode,
    setAdminSection,
    ownerSection,
    setOwnerSection,
    activeTenantId,
    activeTenant,
    tenants,
    domainBindings,
    masterTemplates,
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
    launchFieldAppVariant,
    registrationComms,
    publicProfile,
  } = useCloudPlatform();
  const { showSnackbar } = useEstimator();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const ownerMainRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    ownerMainRef.current?.scrollTo({ top: 0, behavior: 'auto' });
  }, [ownerSection]);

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
  const [tplAccent, setTplAccent] = useState('#F5832B');
  const [tplSurface, setTplSurface] = useState('#1C395B');
  const [tplBg, setTplBg] = useState('#0B1630');
  const [tplOverlay, setTplOverlay] = useState(54);
  const [applyTargetTenantId, setApplyTargetTenantId] = useState<string>(activeTenantId);
  const [templateBusy, setTemplateBusy] = useState(false);

  // Infrastructure / Migration State
  const [migrating, setMigrating] = useState(false);
  const [migrationReport, setMigrationReport] = useState<LegacyMigrationReport | null>(null);
  const [migrationError, setMigrationError] = useState<string | null>(null);

  const backdropSrc = publicProfile.heroPhotoUrl || DEFAULT_BRAND_BACKGROUND;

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

  const openTenantSurface = (tenantId: string, surface: 'web_admin' | 'field_app' | 'public_site') => {
    switchActiveTenant(tenantId);
    if (surface === 'web_admin') {
      setAdminSection('dashboard');
      setMode('web_admin');
    } else if (surface === 'field_app') {
      launchFieldAppVariant('full', tenantId, false);
    } else {
      setMode('public_site');
    }
  };

  const launchTenantFieldVariant = (tenantId: string, variant: 'full' | 'employee_light') => {
    switchActiveTenant(tenantId);
    launchFieldAppVariant(variant, tenantId, false);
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

  // Strict Platform Owner Gate
  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#0B1630] text-white flex items-center justify-center p-6">
        <div className="rounded-2xl bg-[#10243E]/70 backdrop-blur-md border border-sky-200/25 px-6 py-5 text-sm font-bold text-sky-100">
          Verifying Platform Owner credentials...
        </div>
      </div>
    );
  }

  if (!isPlatformOwner) {
    return (
      <div className="relative min-h-screen bg-[#0B1630] text-white flex items-center justify-center p-5">
        <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
          <img src={backdropSrc} alt="" className="w-full h-full object-cover object-center" />
          <div className="absolute inset-0 bg-[#0B1630]/60" />
        </div>
        <div className="relative z-10 w-full max-w-md rounded-3xl bg-[#10243E]/78 backdrop-blur-md border border-sky-200/30 p-7 space-y-5 shadow-2xl">
          <div className="flex items-center gap-3">
            <div className="h-11 w-11 rounded-2xl bg-orange-500/20 border border-orange-400/40 flex items-center justify-center text-orange-300">
              <Lock className="h-5 w-5" />
            </div>
            <div>
              <div className="text-[11px] font-bold uppercase tracking-widest text-orange-300">
                TME-ARCH-001 · Platform Governance
              </div>
              <h1 className="text-lg font-extrabold text-white">Platform Owner Console</h1>
            </div>
          </div>

          <p className="text-xs text-sky-100/80 leading-relaxed">
            Centralized multi-contractor administration, domain routing, master branding templates,
            and licensing controls are restricted to the verified Platform Owner account.
          </p>

          {user ? (
            <div className="rounded-xl border border-amber-400/35 bg-amber-950/45 p-3.5 text-xs text-amber-200">
              Signed in as <span className="font-mono font-bold">{user.email}</span>, which does
              not hold Platform Owner privileges.
            </div>
          ) : null}

          <div className="flex flex-wrap gap-2.5">
            {!user ? (
              <button
                type="button"
                disabled={authBusy}
                onClick={() => void signIn()}
                className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs font-bold cursor-pointer"
              >
                <LogIn className="h-4 w-4" />
                {authBusy ? 'Signing In...' : 'Platform Owner Google Sign-In'}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void signOut()}
                className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-sky-200/30 bg-[#0B1C32]/60 hover:bg-white/10 text-white text-xs font-bold cursor-pointer"
              >
                <LogOut className="h-4 w-4" />
                Switch Google Account
              </button>
            )}
            <button
              type="button"
              onClick={() => setMode('public_site')}
              className="px-4 py-2.5 rounded-xl border border-sky-200/25 hover:bg-white/10 text-sky-100 text-xs font-bold cursor-pointer"
            >
              Back to Website
            </button>
          </div>
        </div>
      </div>
    );
  }

  const inputCls =
    'w-full rounded-xl border border-sky-200/30 bg-[#0B1C32]/55 px-3 py-2 text-xs text-white placeholder:text-sky-100/50 focus:outline-none focus:border-orange-400';

  const glassCardCls =
    'rounded-2xl bg-[#10243E]/68 backdrop-blur-md border border-sky-200/25 p-5 sm:p-6 shadow-lg';

  const renderSidebar = () => (
    <div className="flex flex-col h-full">
      <div className="h-16 px-5 flex items-center justify-between border-b border-sky-200/20 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <img
            src={DEFAULT_BRAND_EMBLEM}
            alt="The Mindless Estimator"
            className="h-8 w-8 object-contain shrink-0"
          />
          <div className="min-w-0">
            <div className="text-sm font-extrabold text-white truncate">Platform Owner</div>
            <div className="text-[10px] font-semibold text-orange-300 truncate">
              TME-ARCH-001 Master Hub
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="lg:hidden p-1 text-sky-200 hover:text-white cursor-pointer"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        <div className="px-3 mb-2 text-[10px] font-bold uppercase tracking-widest text-sky-200/60">
          Central Administration
        </div>
        {OWNER_NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = ownerSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setOwnerSection(item.id);
                setMobileMenuOpen(false);
              }}
              className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                active
                  ? 'bg-orange-500 text-white shadow-sm'
                  : 'text-sky-100/80 hover:bg-white/10 hover:text-white'
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </span>
              {item.id === 'communications' && openCommsCount > 0 && (
                <span
                  className={`px-1.5 py-0.5 rounded-md font-mono text-[10px] font-extrabold ${
                    active ? 'bg-white/25 text-white' : 'bg-orange-500/25 text-orange-200'
                  }`}
                >
                  {openCommsCount}
                </span>
              )}
            </button>
          );
        })}

        {/* Active Contractor Switcher */}
        <div className="pt-5 mt-5 border-t border-sky-200/15 px-1 space-y-2">
          <div className="px-2 text-[10px] font-bold uppercase tracking-widest text-sky-200/60">
            Launch Workspace
          </div>
          <select
            value={activeTenantId}
            onChange={(e) => {
              switchActiveTenant(e.target.value);
              setApplyTargetTenantId(e.target.value);
            }}
            className="w-full rounded-xl border border-sky-200/25 bg-[#0B1C32]/70 px-2.5 py-2 text-xs font-bold text-white cursor-pointer"
          >
            {tenants.map((t) => (
              <option key={t.id} value={t.id} className="bg-[#0B1630]">
                {t.companyName}
              </option>
            ))}
          </select>
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => launchTenantFieldVariant(activeTenantId, 'full')}
              className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg bg-[#0B1C32]/65 border border-sky-200/20 hover:bg-white/10 text-[11px] font-bold text-white cursor-pointer"
              title="Launch Full Field App"
            >
              <Smartphone className="h-3.5 w-3.5 text-orange-400" />
              Full Field
            </button>
            <button
              type="button"
              onClick={() => launchTenantFieldVariant(activeTenantId, 'employee_light')}
              className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg bg-[#0B1C32]/65 border border-sky-200/20 hover:bg-white/10 text-[11px] font-bold text-white cursor-pointer"
              title="Launch Employee Light Field App"
            >
              <HardHat className="h-3.5 w-3.5 text-sky-300" />
              Light App
            </button>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => openTenantSurface(activeTenantId, 'public_site')}
              className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg border border-sky-200/20 hover:bg-white/10 text-[11px] font-semibold text-sky-100 cursor-pointer"
            >
              <Globe className="h-3.5 w-3.5 text-sky-300" />
              Live Site
            </button>
            <button
              type="button"
              onClick={() => openTenantSurface(activeTenantId, 'web_admin')}
              className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg border border-sky-200/20 hover:bg-white/10 text-[11px] font-semibold text-sky-100 cursor-pointer"
            >
              <LayoutDashboard className="h-3.5 w-3.5 text-orange-300" />
              Web Admin
            </button>
          </div>
        </div>
      </nav>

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
            onClick={() => void signOut()}
            className="p-1.5 rounded-lg text-sky-200/75 hover:text-white hover:bg-white/10 cursor-pointer"
            title="Sign Out"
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
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-sky-200/25 bg-[#0B1C32]/55 text-xs text-white placeholder:text-sky-100/50 focus:outline-none focus:border-orange-400"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | LicenseStatus)}
            className="rounded-xl border border-sky-200/25 bg-[#0B1C32]/55 px-3 py-2 text-xs font-bold text-white cursor-pointer"
          >
            <option value="all" className="bg-[#0B1630]">All Statuses</option>
            <option value="active" className="bg-[#0B1630]">Active</option>
            <option value="trial" className="bg-[#0B1630]">Trial</option>
            <option value="suspended" className="bg-[#0B1630]">Suspended</option>
          </select>
        </div>

        <button
          type="button"
          onClick={() => setShowCreateForm((v) => !v)}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs font-bold cursor-pointer"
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
                <option value="starter" className="bg-[#0B1630]">Starter</option>
                <option value="pro" className="bg-[#0B1630]">Pro</option>
                <option value="enterprise" className="bg-[#0B1630]">Enterprise</option>
                <option value="founder" className="bg-[#0B1630]">Founder</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold text-sky-100 mb-1">License Status</label>
              <select
                value={newStatus}
                onChange={(e) => setNewStatus(e.target.value as LicenseStatus)}
                className={inputCls}
              >
                <option value="active" className="bg-[#0B1630]">Active</option>
                <option value="trial" className="bg-[#0B1630]">Trial</option>
                <option value="suspended" className="bg-[#0B1630]">Suspended</option>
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
                  <option key={tpl.id} value={tpl.id} className="bg-[#0B1630]">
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
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-orange-500 hover:bg-orange-600 disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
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
                <tr className="border-b border-sky-200/20 bg-[#0B1C32]/50 text-[10px] font-bold uppercase tracking-wider text-sky-200/75">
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
                              <span className="text-[10px] font-bold uppercase tracking-wider text-orange-300">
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
                            className="px-2.5 py-1.5 rounded-lg bg-orange-500/85 hover:bg-orange-500 text-white font-bold cursor-pointer"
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
                            <button
                              type="button"
                              onClick={() => setPendingDeleteTenant(tenant)}
                              className="p-1.5 rounded-lg text-sky-200/70 hover:text-red-300 hover:bg-red-950/45 cursor-pointer align-middle"
                              title={`Delete subscriber ${tenant.companyName}`}
                            >
                              <Trash2 className="h-3.5 w-3.5 inline" />
                            </button>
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
    const selectedDomain = FOUNDING_TENANT_DOMAIN;
    return (
      <div className="space-y-5">
        {/* IONOS + Firebase Launch Checklist for thehousedrcny.com */}
        <div className={`${glassCardCls} space-y-4`}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-widest text-orange-300">
                Founding Domain Cutover · IONOS DNS
              </div>
              <h2 className="text-base font-extrabold text-white mt-0.5">
                Connecting {selectedDomain} to Your Live Customer Webpage
              </h2>
            </div>
            <button
              type="button"
              onClick={() => void copyText(`https://${selectedDomain}/`, 'domain URL')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-sky-200/25 bg-[#0B1C32]/55 hover:bg-white/10 text-xs font-bold text-sky-100 cursor-pointer"
            >
              <Copy className="h-3.5 w-3.5 text-orange-400" />
              https://{selectedDomain}/
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            <div className="rounded-xl border border-sky-200/20 bg-[#0B1C32]/45 p-4 space-y-1.5">
              <div className="font-extrabold text-white">1. Map Custom Domain in Host</div>
              <p className="text-sky-100/80 leading-relaxed">
                In your live deployment host (Google Cloud Run Domain Mappings or Firebase Hosting),
                add <span className="font-mono text-white">{selectedDomain}</span> and{' '}
                <span className="font-mono text-white">www.{selectedDomain}</span> to receive your
                exact A/AAAA and CNAME records.
              </p>
            </div>
            <div className="rounded-xl border border-sky-200/20 bg-[#0B1C32]/45 p-4 space-y-1.5">
              <div className="font-extrabold text-white">2. Update IONOS DNS Records</div>
              <p className="text-sky-100/80 leading-relaxed">
                In IONOS Domains &amp; SSL → DNS, add the TXT verification record, set apex{' '}
                <span className="font-mono text-white">@</span> A/AAAA records, and point{' '}
                <span className="font-mono text-white">www</span> CNAME to your host target. SSL
                provisions automatically once DNS propagates.
              </p>
            </div>
            <div className="rounded-xl border border-sky-200/20 bg-[#0B1C32]/45 p-4 space-y-1.5">
              <div className="font-extrabold text-white">3. Authorize Firebase Auth</div>
              <p className="text-sky-100/80 leading-relaxed">
                In Firebase Console → Authentication → Settings → Authorized Domains, add{' '}
                <span className="font-mono text-white">{selectedDomain}</span> and{' '}
                <span className="font-mono text-white">www.{selectedDomain}</span> so Google Sign-In
                works seamlessly on your custom domain.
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
                  <option key={t.id} value={t.id} className="bg-[#0B1630]">
                    {t.companyName} ({t.slug})
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <button
                type="submit"
                disabled={bindingBusy}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-orange-500 hover:bg-orange-600 disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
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
                  <tr className="border-b border-sky-200/20 bg-[#0B1C32]/50 text-[10px] font-bold uppercase tracking-wider text-sky-200/75">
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
                        <span className="text-emerald-300 font-bold">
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
                          className="p-1.5 rounded-lg text-sky-200/70 hover:text-red-300 hover:bg-red-950/40 cursor-pointer align-middle"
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
            className="rounded-xl border border-sky-200/25 bg-[#0B1C32]/65 px-3 py-2 text-xs font-bold text-white cursor-pointer"
          >
            {tenants.map((t) => (
              <option key={t.id} value={t.id} className="bg-[#0B1630]">
                Target: {t.companyName}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => setShowTemplateForm((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs font-bold cursor-pointer"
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
                className="mt-3 block w-full accent-orange-500"
              />
            </label>
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={templateBusy}
              className="px-4 py-2 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs font-bold cursor-pointer"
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
                className="flex-1 px-3 py-2 rounded-xl bg-orange-500/85 hover:bg-orange-500 text-white text-xs font-bold cursor-pointer"
              >
                Apply to Selected Tenant
              </button>
              {masterTemplates.length > 1 && (
                <button
                  type="button"
                  onClick={() => void deleteMasterTemplate(tpl.id)}
                  className="p-2 rounded-xl border border-sky-200/20 text-sky-200/70 hover:text-red-300 hover:bg-red-950/40 cursor-pointer"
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
                <Database className="h-4 w-4 text-orange-400" />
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
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-orange-500 hover:bg-orange-600 disabled:opacity-50 text-white text-xs font-bold cursor-pointer shrink-0"
            >
              <RefreshCw className={`h-4 w-4 ${migrating ? 'animate-spin' : ''}`} />
              {migrating ? 'Migrating Data...' : 'Run Safe Legacy Migration'}
            </button>
          </div>

          {migrationError && (
            <div className="rounded-xl border border-red-400/40 bg-red-950/55 px-4 py-3 text-xs text-red-200 font-semibold">
              {migrationError}
            </div>
          )}

          {migrationReport && (
            <div className="rounded-xl border border-emerald-400/35 bg-emerald-950/45 p-4 space-y-2">
              <div className="flex items-center gap-2 text-xs font-extrabold text-emerald-300">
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
            <div className="rounded-xl border border-sky-200/20 bg-[#0B1C32]/45 p-4 space-y-2">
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

            <div className="rounded-xl border border-sky-200/20 bg-[#0B1C32]/45 p-4 space-y-2.5">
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
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1C395B]/70 border border-sky-200/25 hover:bg-white/10 text-[11px] font-mono text-white cursor-pointer"
                >
                  <Copy className="h-3.5 w-3.5 text-orange-400" />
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

  return (
    <div className="relative h-dvh overflow-hidden bg-[#0B1630] text-white flex">
      {/* Fixed Blueprint Background */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
        <img src={backdropSrc} alt="" className="w-full h-full object-cover object-center" />
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(180deg, rgba(11,22,48,0.28) 0%, rgba(11,22,48,0.18) 50%, rgba(11,22,48,0.36) 100%)',
          }}
        />
      </div>

      {/* Locked Desktop Sidebar */}
      <aside className="relative z-20 hidden lg:flex w-64 shrink-0 h-full bg-[#0E1F38]/82 backdrop-blur-md text-white flex-col border-r border-sky-200/20">
        {renderSidebar()}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 w-64 max-w-[85vw] bg-[#0E1F38]/92 backdrop-blur-md text-white h-full flex flex-col border-r border-sky-200/20">
            {renderSidebar()}
          </aside>
        </div>
      )}

      {/* Main Workspace (Locked Header + Independent Scrolling Cards Pane) */}
      <div className="relative z-10 flex-1 min-w-0 flex flex-col h-full overflow-hidden">
        <header className="shrink-0 z-30 h-16 bg-[#142C4A]/85 backdrop-blur-md border-b border-sky-200/20 px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-2 rounded-lg text-sky-100 hover:bg-white/10 cursor-pointer"
              aria-label="Open Platform Owner Navigation"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 text-xs sm:text-sm min-w-0">
              <span className="text-orange-300 font-bold hidden sm:inline">Platform Owner</span>
              <span className="text-sky-200/50 hidden sm:inline">/</span>
              <h1 className="font-extrabold text-white truncate">
                {OWNER_NAV_ITEMS.find((i) => i.id === ownerSection)?.label || 'Contractors'}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => openTenantSurface(activeTenantId, 'public_site')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-sky-200/25 bg-[#0B1E36]/70 hover:bg-[#1C395B]/80 text-sky-100 text-xs font-bold cursor-pointer"
            >
              <Globe className="h-3.5 w-3.5 text-sky-300" />
              <span className="hidden md:inline">Live Website</span>
              <span className="md:hidden">Site</span>
            </button>
            <button
              type="button"
              onClick={() => launchTenantFieldVariant(activeTenantId, 'full')}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-orange-500 hover:bg-orange-600 text-white text-xs font-bold cursor-pointer"
            >
              <Smartphone className="h-3.5 w-3.5" />
              <span>Full Field</span>
            </button>
            <button
              type="button"
              onClick={() => launchTenantFieldVariant(activeTenantId, 'employee_light')}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-sky-300/35 bg-sky-900/60 hover:bg-sky-800/80 text-sky-100 text-xs font-bold cursor-pointer"
            >
              <HardHat className="h-3.5 w-3.5" />
              <span>Employee Light</span>
            </button>
          </div>
        </header>

        <main
          ref={ownerMainRef}
          className="flex-1 min-h-0 overflow-y-auto overscroll-contain"
        >
          <div className="p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
            {ownerSection === 'overview' && (
              <OwnerOpeningDashboard
                onNavigateSection={(sec) => setOwnerSection(sec)}
                onOpenWebsite={(tid) => openTenantSurface(tid, 'public_site')}
                onOpenWebAdmin={(tid) => openTenantSurface(tid, 'web_admin')}
                onLaunchFullField={(tid) => launchTenantFieldVariant(tid, 'full')}
                onLaunchEmployeeLight={(tid) => launchTenantFieldVariant(tid, 'employee_light')}
              />
            )}
            {ownerSection === 'contractors' && renderContractorsTab()}
            {ownerSection === 'analysis' && (
              <RegistrationLayersAnalysisPanel
                onJumpToUsers={(tid) => {
                  switchActiveTenant(tid);
                  setOwnerSection('users');
                }}
                onJumpToComms={(tid) => {
                  setCommsTenantFilter(tid);
                  setOwnerSection('communications');
                }}
                onLaunchField={(tid, variant) => launchTenantFieldVariant(tid, variant)}
                onNavigateSection={(sec) => setOwnerSection(sec)}
              />
            )}
            {ownerSection === 'communications' && (
              <RegistrationCommsPanel initialTenantFilter={commsTenantFilter} />
            )}
            {ownerSection === 'users' && renderUsersTab()}
            {ownerSection === 'domains' && renderDomainsTab()}
            {ownerSection === 'templates' && renderTemplatesTab()}
            {ownerSection === 'infrastructure' && renderInfrastructureTab()}
          </div>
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
    'w-full rounded-lg border border-sky-200/25 bg-[#0B1C32]/70 px-2.5 py-1.5 text-xs text-white';

  return (
    <tr className="bg-[#0B1C32]/55">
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
              <option value="founder" className="bg-[#0B1630]">Founder</option>
              <option value="starter" className="bg-[#0B1630]">Starter</option>
              <option value="pro" className="bg-[#0B1630]">Pro</option>
              <option value="enterprise" className="bg-[#0B1630]">Enterprise</option>
            </select>
          </div>
          <div>
            <label className="block text-[10px] font-bold text-sky-200/80 mb-1">Status</label>
            <select
              value={licenseStatus}
              onChange={(e) => setLicenseStatus(e.target.value as LicenseStatus)}
              className={cls}
            >
              <option value="active" className="bg-[#0B1630]">Active</option>
              <option value="trial" className="bg-[#0B1630]">Trial</option>
              <option value="suspended" className="bg-[#0B1630]">Suspended</option>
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
            className="px-4 py-1.5 rounded-lg bg-orange-500 hover:bg-orange-600 text-white text-xs font-bold cursor-pointer"
          >
            {saving ? 'Saving...' : 'Save Subscriber Changes'}
          </button>
        </div>
      </td>
    </tr>
  );
};
