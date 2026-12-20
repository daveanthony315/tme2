import React, { useEffect, useMemo, useState } from 'react';
import {
  Copy,
  Globe,
  Images,
  Palette,
  Plus,
  RefreshCw,
  Save,
  Search,
  Settings,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import { useCloudPlatform } from '../../context/CloudPlatformContext';
import { useEstimator } from '../../context/EstimatorContext';
import { EstimatorEngine } from '../../domain/estimatorEngine';
import { PriceBookScreen } from '../../screens/PriceBookScreen';
import { SettingsScreen } from '../../screens/SettingsScreen';
import { PublicProfileData } from '../../types/cloudModels';
import { ColorHexCodec } from '../../types/models';
import { getElectricTabStyle } from '../../theme/palette';
import { BrandArtworkStudio } from './BrandArtworkStudio';
import { ServiceGalleryManager } from './ServiceGalleryManager';
import { TeamAccessPanel } from './TeamAccessPanel';

export const AdminPriceBookSection: React.FC = () => {
  return (
    <div className="space-y-4">
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-extrabold text-slate-900">
            Master Price Book (Cloud-Synced to Field App & Website)
          </h2>
          <p className="text-xs text-slate-500">
            Any item, category, or rate update saved here propagates immediately to your streamlined
            Field App and updates the public Self-Service Estimator ranges.
          </p>
        </div>
      </div>
      <div className="bg-slate-950 rounded-2xl border border-slate-800 overflow-x-clip">
        <PriceBookScreen />
      </div>
    </div>
  );
};

export const AdminCustomersSection: React.FC = () => {
  const { setAdminSection } = useCloudPlatform();
  const {
    customers,
    savedProposals,
    settings,
    saveCustomer,
    deleteCustomer,
    startNewProposal,
  } = useEstimator();

  const [search, setSearch] = useState('');
  const [name, setName] = useState('');
  const [company, setCompany] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [showForm, setShowForm] = useState(false);

  const cur = settings.currencySymbol || '$';

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        c.address.toLowerCase().includes(q)
    );
  }, [customers, search]);

  const handleCreateCustomer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    saveCustomer({ name, company, phone, email, address, notes });
    setName('');
    setCompany('');
    setPhone('');
    setEmail('');
    setAddress('');
    setNotes('');
    setShowForm(false);
  };

  return (
    <div className="space-y-4">
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search customers by name, phone, email, address..."
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 text-xs text-slate-900 focus:outline-none focus:border-slate-900"
          />
        </div>
        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0078FF] hover:bg-[#0078FF] text-white text-xs font-bold cursor-pointer"
        >
          <UserPlus className="h-3.5 w-3.5" />
          {showForm ? 'Cancel' : 'Add Customer'}
        </button>
      </div>

      {showForm && (
        <form
          onSubmit={handleCreateCustomer}
          className="bg-white border border-slate-200 rounded-xl p-5 space-y-3"
        >
          <h3 className="text-sm font-extrabold text-slate-900">New CRM Customer</h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Full name *"
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900"
            />
            <input
              type="text"
              value={company}
              onChange={(e) => setCompany(e.target.value)}
              placeholder="Company (optional)"
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900"
            />
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="Phone"
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email address"
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900"
            />
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Job site address"
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900"
            />
          </div>
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Internal notes (gate code, pet alert, preferred materials...)"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            Save Customer to Cloud
          </button>
        </form>
      )}

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-10 text-center text-xs text-slate-500">
            No customers found. Add a client above or convert a Website Quote Lead.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-500 font-bold uppercase tracking-wider">
                  <th className="py-2.5 px-4">Customer</th>
                  <th className="py-2.5 px-3">Contact</th>
                  <th className="py-2.5 px-3">Job Site Address</th>
                  <th className="py-2.5 px-3 text-right">Quoted Total</th>
                  <th className="py-2.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((cust) => {
                  const linkedDocs = savedProposals.filter(
                    (p) => p.customer.toLowerCase() === cust.name.toLowerCase()
                  );
                  const totalQuoted = linkedDocs.reduce((s, d) => s + (d.total || 0), 0);
                  return (
                    <tr key={cust.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-900">{cust.name}</div>
                        <div className="text-slate-500">
                          {cust.company ? `${cust.company} · ` : ''}Added {cust.createdAt}
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <div className="font-mono text-slate-800">{cust.phone || '—'}</div>
                        <div className="text-slate-500">{cust.email || '—'}</div>
                      </td>
                      <td className="py-3 px-3 text-slate-700">{cust.address || '—'}</td>
                      <td className="py-3 px-3 text-right font-mono font-bold text-slate-900 tabular-nums">
                        {EstimatorEngine.formatMoney(totalQuoted, cur)}
                        <div className="text-[11px] font-normal text-slate-500">
                          {linkedDocs.length} doc{linkedDocs.length === 1 ? '' : 's'}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap space-x-2">
                        <button
                          type="button"
                          onClick={() => {
                            startNewProposal(cust);
                            setAdminSection('proposal_builder');
                          }}
                          className="px-2.5 py-1.5 rounded bg-slate-900 hover:bg-slate-800 text-white font-bold cursor-pointer"
                        >
                          New Proposal
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteCustomer(cust.id)}
                          className="p-1.5 text-slate-400 hover:text-[#E6E6E6] cursor-pointer align-middle"
                        >
                          <Trash2 className="h-4 w-4 inline" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

type WebsiteSettingsTab = 'artwork' | 'galleries' | 'storefront' | 'team' | 'app_settings';

export const AdminSettingsSection: React.FC<{
  hideTeamAccess?: boolean;
  hideAppSettings?: boolean;
}> = ({ hideTeamAccess = false, hideAppSettings = false }) => {
  const { publicProfile, savePublicProfile, isAdmin, activeTenant } = useCloudPlatform();
  const { settings, palette, saveSettings, refreshAppState, showSnackbar } = useEstimator();
  const [activeTab, setActiveTab] = useState<WebsiteSettingsTab>(
    hideAppSettings ? 'artwork' : 'app_settings'
  );
  const [form, setForm] = useState<PublicProfileData>(publicProfile);
  const [savingPublic, setSavingPublic] = useState(false);
  const [refreshingPublic, setRefreshingPublic] = useState(false);

  useEffect(() => {
    setForm(publicProfile);
  }, [publicProfile]);

  const settingsTabs = useMemo(() => {
    const tabs: Array<{
      id: WebsiteSettingsTab;
      label: string;
      icon: React.ComponentType<{ className?: string }>;
    }> = [];
    if (!hideAppSettings) {
      tabs.push({ id: 'app_settings', label: 'Theme Studio', icon: Palette });
    }
    tabs.push(
      { id: 'artwork', label: 'Website Artwork', icon: Settings },
      { id: 'galleries', label: 'Photo Galleries', icon: Images },
      { id: 'storefront', label: 'Website Copy & Rates', icon: Globe }
    );
    if (!hideTeamAccess) {
      tabs.push({ id: 'team', label: 'Team Access', icon: Users });
    }
    return tabs;
  }, [hideTeamAccess, hideAppSettings]);

  const storefrontDomainLabel =
    activeTenant.primaryDomain || `${activeTenant.slug} (shareable link)`;

  const handleCopyShareLink = async () => {
    try {
      const shareUrl = `${window.location.origin}/?tenant=${encodeURIComponent(activeTenant.slug)}`;
      await navigator.clipboard.writeText(shareUrl);
      showSnackbar('Copied contractor storefront shareable link');
    } catch {
      showSnackbar('Could not copy storefront link');
    }
  };

  const handleRefreshAll = async () => {
    setRefreshingPublic(true);
    try {
      await refreshAppState();
    } finally {
      setRefreshingPublic(false);
    }
  };

  const handleSavePublic = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPublic(true);
    try {
      const lowPsf = Math.max(0, Number(form.renovationLowPerSqFt ?? 85));
      const highPsf = Math.max(lowPsf, Number(form.renovationHighPerSqFt ?? 150));
      await savePublicProfile({
        ...publicProfile,
        companyName: form.companyName,
        tagline: form.tagline,
        serviceArea: form.serviceArea,
        phoneDisplay: form.phoneDisplay,
        emailDisplay: form.emailDisplay,
        heroHeadline: form.heroHeadline,
        heroSubheadline: form.heroSubheadline,
        renovationLowPerSqFt: lowPsf,
        renovationHighPerSqFt: highPsf,
      });
      await saveSettings(
        {
          ...settings,
          companyName: form.companyName || settings.companyName,
          companyTagline: form.tagline || settings.companyTagline,
          companyPhone: form.phoneDisplay || settings.companyPhone,
          companyEmail: form.emailDisplay || settings.companyEmail,
          renovationLowPerSqFt: lowPsf,
          renovationHighPerSqFt: highPsf,
        },
        { silent: true }
      );
      showSnackbar(
        isAdmin
          ? 'Saved Public Website & synced company details to Cloud'
          : 'Updated Public Website settings locally'
      );
    } catch (err) {
      showSnackbar(
        err instanceof Error
          ? err.message
          : 'Could not save Public Website settings. Please try again.'
      );
    } finally {
      setSavingPublic(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Clean Sub-Navigation Bar for Website & Branding Controls */}
      <div
        className="lg:sticky lg:top-0 lg:z-20 rounded-2xl p-2 backdrop-blur-md shadow-md"
        style={{
          backgroundColor: ColorHexCodec.hexWithAlpha(palette.surface, 0.94),
          border: `1px solid ${palette.outlineSubtle}`,
        }}
      >
        <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-1.5">
          {settingsTabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className="inline-flex items-center justify-center sm:justify-start gap-2 rounded-xl border px-3.5 py-2 text-xs font-extrabold transition-all cursor-pointer"
                style={
                  active
                    ? getElectricTabStyle(palette)
                    : {
                        backgroundColor: ColorHexCodec.hexWithAlpha(palette.surfaceVariant, 0.7),
                        color: palette.textMuted,
                        borderColor: palette.outlineSubtle,
                      }
                }
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Contractor Team Access & Field User Permissions */}
      {!hideTeamAccess && activeTab === 'team' && <TeamAccessPanel variant="glass" />}

      {/* Unified Brand & Artwork Studio (Website, Admin, Field App, Proposals & PDFs) */}
      {activeTab === 'artwork' && <BrandArtworkStudio />}

      {/* Website Service Photo Gallery Folders Uploader */}
      {activeTab === 'galleries' && <ServiceGalleryManager />}

      {/* Public Website Storefront Copy & Customer Renovation Pricing Controls */}
      {activeTab === 'storefront' && (
      <form
        onSubmit={(e) => void handleSavePublic(e)}
        className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Globe className="h-4 w-4 text-[#4DA3FF]" />
            <h3 className="text-sm font-extrabold text-slate-900">
              Public Website Storefront Settings ({storefrontDomainLabel})
            </h3>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={refreshingPublic}
              onClick={() => void handleRefreshAll()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-100 disabled:opacity-60 cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${refreshingPublic ? 'animate-spin' : ''}`} />
              {refreshingPublic ? 'Refreshing...' : 'Refresh'}
            </button>
            <button
              type="button"
              onClick={() => void handleCopyShareLink()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
            >
              <Copy className="h-3.5 w-3.5" />
              Copy ?tenant={activeTenant.slug}
            </button>
            <button
              type="submit"
              disabled={savingPublic}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0078FF] hover:bg-[#0078FF] disabled:opacity-60 text-white text-xs font-bold cursor-pointer"
            >
              <Save className="h-3.5 w-3.5" />
              {savingPublic ? 'Saving...' : 'Save Website Settings'}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Brand Name</label>
            <input
              type="text"
              value={form.companyName}
              onChange={(e) => setForm({ ...form, companyName: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Service Area</label>
            <input
              type="text"
              value={form.serviceArea}
              onChange={(e) => setForm({ ...form, serviceArea: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Tagline</label>
            <input
              type="text"
              value={form.tagline}
              onChange={(e) => setForm({ ...form, tagline: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Public Phone</label>
            <input
              type="text"
              value={form.phoneDisplay}
              onChange={(e) => setForm({ ...form, phoneDisplay: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-slate-900"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Public Contact Email</label>
            <input
              type="email"
              value={form.emailDisplay}
              onChange={(e) => setForm({ ...form, emailDisplay: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900"
            />
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3">
          <div>
            <div className="text-xs font-extrabold text-slate-900">
              Customer Full Renovation / Remodel Price Range ($ per Square Foot)
            </div>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Contractor-controlled rates used by the customer-facing Full Renovation calculator.
              Customers see only the calculated Low–High range, never your $/SF rates.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Low Rate ($/SF)
              </label>
              <input
                type="number"
                min={0}
                step="1"
                value={form.renovationLowPerSqFt ?? 85}
                onChange={(e) =>
                  setForm({ ...form, renovationLowPerSqFt: Number(e.target.value) || 0 })
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-slate-900"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                High Rate ($/SF)
              </label>
              <input
                type="number"
                min={0}
                step="1"
                value={form.renovationHighPerSqFt ?? 150}
                onChange={(e) =>
                  setForm({ ...form, renovationHighPerSqFt: Number(e.target.value) || 0 })
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-slate-900"
              />
            </div>
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">Hero Headline</label>
          <input
            type="text"
            value={form.heroHeadline}
            onChange={(e) => setForm({ ...form, heroHeadline: e.target.value })}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-900"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">Hero Subheadline</label>
          <textarea
            rows={2}
            value={form.heroSubheadline}
            onChange={(e) => setForm({ ...form, heroSubheadline: e.target.value })}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900"
          />
        </div>
      </form>
      )}

      {/* Full Estimator & PDF Customizations */}
      {!hideAppSettings && activeTab === 'app_settings' && (
        <div
          className="rounded-2xl border"
          style={{
            borderColor: palette.outlineSubtle,
            backgroundColor: ColorHexCodec.hexWithAlpha(palette.bg, 0.42),
          }}
        >
          <SettingsScreen embedded />
        </div>
      )}
    </div>
  );
};
