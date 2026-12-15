import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  BookOpen,
  Calculator,
  ClipboardCheck,
  Clock,
  Cloud,
  DollarSign,
  FileCheck2,
  FilePlus2,
  FileText,
  Globe,
  Inbox,
  LayoutGrid,
  Plus,
  Ruler,
  Settings,
  TrendingUp,
  UserCheck,
  Users,
} from 'lucide-react';
import { useCloudPlatform } from '../context/CloudPlatformContext';
import { useEstimator } from '../context/EstimatorContext';
import {
  ThdrCard,
  ThdrPrimaryButton,
} from '../components/CommonComponents';
import {
  AppThemePreset,
  ColorHexCodec,
  DocumentType,
  ProposalStatus,
  documentTypeTitle,
} from '../types/models';
import {
  ARCHITECT_REDLINE_BACKDROP,
  ARCHITECT_REDLINE_MASCOT,
  DEFAULT_BRAND_HERO_HEADER,
} from '../domain/brandDefaults';
import { EstimatorEngine } from '../domain/estimatorEngine';
import { CustomersScreen } from './CustomersScreen';
import { TeamAccessPanel } from '../web/admin/TeamAccessPanel';
import { AdminTimeManagementSection } from '../web/admin/AdminTimeManagementSection';
import { AdminSettingsSection } from '../web/admin/AdminPriceBookCustomersSettings';
import { AdminLeadsSection } from '../web/admin/AdminEstimatingViews';
import { AdminReportsSection } from '../web/admin/AdminReportsSection';

type FieldDashboardView =
  | 'tiles'
  | 'overview'
  | 'employees'
  | 'customers'
  | 'website_settings'
  | 'leads_reports';

interface DashboardTileItem {
  id: string;
  title: string;
  subtitle: string;
  icon: React.FC<{ className?: string }>;
  accent?: 'orange' | 'cyan' | 'emerald' | 'blue';
  action: () => void;
}

export const HomeScreen: React.FC = () => {
  const {
    palette,
    liveSettings: settings,
    savedProposals,
    customers,
    priceBook,
    draft,
    takeoff,
    setRoute,
    openEstimateWorkspace,
    startNewEstimate,
    startNewProposal,
    loadSavedProposal,
    openPdfPreview,
    printSavedProposal,
    cloudSyncState,
    syncLocalDataToCloud,
  } = useEstimator();
  const {
    user,
    isFieldUser,
    fieldAppVariant,
    fieldViewportMode,
    employees,
    tenantMembers,
    timeEntries,
    expenses,
    quoteRequests,
    sharedProposals,
    crewChecklists,
    crewMessages,
    galleryPhotos,
  } = useCloudPlatform();

  const isCrewLight = isFieldUser || fieldAppVariant === 'employee_light';
  const isMobileViewport = fieldViewportMode === 'mobile';

  const [activeView, setActiveView] = useState<FieldDashboardView>('tiles');
  const [businessSubView, setBusinessSubView] = useState<'leads' | 'reports'>('leads');

  const cur = settings.currencySymbol || '$';

  const metrics = useMemo(() => {
    const approvedRevenue = savedProposals
      .filter((p) => p.status === ProposalStatus.APPROVED)
      .reduce((sum, p) => sum + (p.total || 0), 0);

    const openPipeline = savedProposals
      .filter((p) => p.status === ProposalStatus.DRAFT || p.status === ProposalStatus.SENT)
      .reduce((sum, p) => sum + (p.total || 0), 0);

    const directExpenses = expenses.reduce((sum, e) => sum + (e.amount || 0), 0);
    const laborCost = timeEntries.reduce((sum, t) => sum + (t.laborCost || 0), 0);
    const totalCosts = directExpenses + laborCost;
    const netProfit = approvedRevenue - totalCosts;
    const marginPct = approvedRevenue > 0 ? Math.round((netProfit / approvedRevenue) * 100) : 0;

    const totalHours = timeEntries.reduce((sum, t) => sum + (t.hours || 0), 0);
    const newLeadsCount = quoteRequests.filter((l) => l.status === 'new').length;
    const activeEmployeesCount =
      employees.filter((e) => e.active).length ||
      tenantMembers.filter((m) => m.active).length;

    const decided = savedProposals.filter(
      (p) => p.status === ProposalStatus.APPROVED || p.status === ProposalStatus.DECLINED
    );
    const winRate =
      decided.length > 0
        ? Math.round(
            (decided.filter((p) => p.status === ProposalStatus.APPROVED).length / decided.length) *
              100
          )
        : 0;

    return {
      approvedRevenue,
      openPipeline,
      totalCosts,
      netProfit,
      marginPct,
      totalHours,
      newLeadsCount,
      activeEmployeesCount,
      winRate,
    };
  }, [savedProposals, expenses, timeEntries, quoteRequests, employees, tenantMembers]);

  const savedEstimatesCount = savedProposals.filter(
    (p) => p.docType === DocumentType.ESTIMATE
  ).length;
  const savedProposalsCount = savedProposals.filter(
    (p) => p.docType === DocumentType.PROPOSAL
  ).length;
  const openChecklistsCount = crewChecklists.filter((c) => c.status !== 'completed').length;
  const recentDocs = savedProposals.slice(0, 6);
  const recentLeads = quoteRequests.slice(0, 4);

  const hasActiveDraft =
    draft.rooms.length > 0 || draft.customer.trim() !== '' || draft.project.trim() !== '';

  const dashboardTabs: {
    id: FieldDashboardView;
    label: string;
    icon: React.FC<{ className?: string }>;
    count?: number;
  }[] = isCrewLight
    ? [
        { id: 'tiles', label: 'Dashboard', icon: LayoutGrid },
        { id: 'overview', label: 'Overview', icon: TrendingUp },
        { id: 'customers', label: 'Customers', icon: Users, count: customers.length },
      ]
    : [
        { id: 'tiles', label: 'Dashboard', icon: LayoutGrid },
        { id: 'overview', label: 'Overview', icon: TrendingUp },
        {
          id: 'employees',
          label: 'Employees',
          icon: UserCheck,
          count: metrics.activeEmployeesCount,
        },
        { id: 'customers', label: 'Customers', icon: Users, count: customers.length },
        { id: 'website_settings', label: 'Website', icon: Globe },
        {
          id: 'leads_reports',
          label: 'Leads & Reports',
          icon: BarChart3,
          count: metrics.newLeadsCount > 0 ? metrics.newLeadsCount : undefined,
        },
      ];

  const effectiveView: FieldDashboardView =
    isCrewLight &&
    activeView !== 'tiles' &&
    activeView !== 'overview' &&
    activeView !== 'customers'
      ? 'tiles'
      : activeView;

  const adminTiles: DashboardTileItem[] = [
    {
      id: 'estimates',
      title: hasActiveDraft ? 'Resume Estimate' : 'Estimates',
      subtitle: hasActiveDraft
        ? `${draft.rooms.length} room draft active`
        : `${savedEstimatesCount} saved · New takeoff`,
      icon: Ruler,
      accent: 'orange',
      action: () => openEstimateWorkspace(),
    },
    {
      id: 'proposals',
      title: 'Proposals & PDFs',
      subtitle: `${savedProposalsCount} formal proposals`,
      icon: FileCheck2,
      accent: 'cyan',
      action: () => setRoute('proposals'),
    },
    {
      id: 'overview',
      title: 'Business Overview',
      subtitle: `${EstimatorEngine.formatMoney(metrics.approvedRevenue, cur)} approved`,
      icon: TrendingUp,
      accent: 'emerald',
      action: () => setActiveView('overview'),
    },
    {
      id: 'customers',
      title: 'Customers',
      subtitle: `${customers.length} client records`,
      icon: Users,
      accent: 'blue',
      action: () => setActiveView('customers'),
    },
    {
      id: 'employees',
      title: 'Employees',
      subtitle: `${metrics.activeEmployeesCount} crew · ${metrics.totalHours.toFixed(1)} hrs`,
      icon: UserCheck,
      accent: 'cyan',
      action: () => setActiveView('employees'),
    },
    {
      id: 'website_settings',
      title: 'Website & Gallery',
      subtitle: `${galleryPhotos.length} uploaded photos`,
      icon: Globe,
      accent: 'orange',
      action: () => setActiveView('website_settings'),
    },
    {
      id: 'leads_reports',
      title: 'Leads & Reports',
      subtitle:
        metrics.newLeadsCount > 0
          ? `${metrics.newLeadsCount} new website leads`
          : `${quoteRequests.length} leads · Profit`,
      icon: BarChart3,
      accent: 'emerald',
      action: () => setActiveView('leads_reports'),
    },
    {
      id: 'price_book',
      title: 'Price Book',
      subtitle: `${priceBook.length} editable rates`,
      icon: BookOpen,
      accent: 'blue',
      action: () => setRoute('price_book'),
    },
    {
      id: 'crew_hub',
      title: 'Crew Hub',
      subtitle: `${openChecklistsCount} checklists · ${crewMessages.length} msgs`,
      icon: ClipboardCheck,
      accent: 'cyan',
      action: () => setRoute('crew_hub'),
    },
    {
      id: 'materials',
      title: 'Materials',
      subtitle: '9 trade calculators',
      icon: Calculator,
      accent: 'blue',
      action: () => setRoute('materials'),
    },
    {
      id: 'google_workspace',
      title: 'Forms & Docs',
      subtitle: 'Google Workspace sync',
      icon: FileText,
      accent: 'emerald',
      action: () => setRoute('google_workspace'),
    },
    {
      id: 'settings',
      title: 'App & PDF Settings',
      subtitle: 'Theme, logos & terms',
      icon: Settings,
      accent: 'orange',
      action: () => setRoute('settings'),
    },
  ];

  const fieldCrewTiles: DashboardTileItem[] = [
    {
      id: 'estimates',
      title: hasActiveDraft ? 'Resume Estimate' : 'Estimate',
      subtitle: hasActiveDraft
        ? `${draft.rooms.length} room draft`
        : `${savedEstimatesCount} field estimates`,
      icon: Ruler,
      accent: 'orange',
      action: () => openEstimateWorkspace(),
    },
    {
      id: 'crew_hub',
      title: 'Crew Hub',
      subtitle: `${openChecklistsCount} open checklists`,
      icon: ClipboardCheck,
      accent: 'cyan',
      action: () => setRoute('crew_hub'),
    },
    {
      id: 'time_log',
      title: 'Time Log',
      subtitle: `${metrics.totalHours.toFixed(1)} hrs logged`,
      icon: Clock,
      accent: 'emerald',
      action: () => setRoute('field_time_log'),
    },
    {
      id: 'materials',
      title: 'Materials',
      subtitle: 'Takeoff & calculators',
      icon: Calculator,
      accent: 'blue',
      action: () => setRoute('materials'),
    },
    {
      id: 'customers',
      title: 'Customers',
      subtitle: `${customers.length} job addresses`,
      icon: Users,
      accent: 'cyan',
      action: () => setActiveView('customers'),
    },
    {
      id: 'overview',
      title: 'Shift Overview',
      subtitle: 'Checklists & drafts',
      icon: TrendingUp,
      accent: 'orange',
      action: () => setActiveView('overview'),
    },
  ];

  const tiles = isCrewLight ? fieldCrewTiles : adminTiles;

  const isArchitectRedlineTheme =
    !settings.activeCustomSchemeId && settings.themePreset === AppThemePreset.ARCHITECT_REDLINE;

  const getAccentHex = (accent?: DashboardTileItem['accent']) => {
    if (!palette.isDark) {
      switch (accent) {
        case 'orange':
          return palette.accent;
        case 'emerald':
          return '#1D8A56';
        case 'cyan':
          return '#1B365D';
        default:
          return '#3B6998';
      }
    }
    switch (accent) {
      case 'orange':
        return '#FF8A24';
      case 'emerald':
        return '#26B765';
      case 'cyan':
        return '#16A8FF';
      default:
        return '#8CCBFF';
    }
  };

  return (
    <div
      className={
        isMobileViewport
          ? 'mx-auto flex w-full flex-col gap-3 px-3 py-3 pb-6'
          : 'mx-auto flex w-full max-w-6xl flex-col gap-4 px-5 py-4 pb-10'
      }
    >
      {/* Dashboard Hero Banner — switches cleanly to bespoke Architect Redline Sketch showcase when that theme is active */}
      {effectiveView === 'tiles' && settings.showHomeHeroBanner && (
        isArchitectRedlineTheme ? (
          <div
            className="relative overflow-hidden rounded-2xl shadow-lg"
            style={{
              backgroundColor: '#FFFFFF',
              border: `1.5px solid ${palette.outline}`,
              boxShadow: '0 12px 30px rgba(15, 34, 61, 0.14)',
            }}
          >
            {/* Redline architectural drafting top accent rule */}
            <div className="h-1 w-full" style={{ backgroundColor: palette.accent }} />
            <div className="relative overflow-hidden">
              <img
                src={ARCHITECT_REDLINE_BACKDROP}
                alt="Architect Redline Craftsman House Blueprint"
                className={`block w-full object-cover object-center ${
                  isMobileViewport ? 'h-44' : 'h-56 sm:h-64'
                }`}
              />
              <div
                className="pointer-events-none absolute inset-0"
                style={{
                  background:
                    'linear-gradient(90deg, rgba(16, 35, 62, 0.88) 0%, rgba(27, 54, 93, 0.62) 48%, rgba(255, 255, 255, 0.12) 100%)',
                }}
              />
              <div
                className={`absolute inset-0 flex items-center justify-between gap-3 ${
                  isMobileViewport ? 'p-3.5' : 'p-5 sm:p-6'
                }`}
              >
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div
                    className="inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-white shadow-sm"
                    data-on-dark="true"
                    style={{ backgroundColor: palette.accent }}
                  >
                    Architect Redline Series
                  </div>
                  <h2
                    className={`font-display-thdr font-extrabold tracking-tight text-white leading-tight drop-shadow-sm ${
                      isMobileViewport ? 'text-lg' : 'text-xl sm:text-2xl'
                    }`}
                    data-on-dark="true"
                  >
                    {settings.companyName.trim() || 'The House DR Home Improvement'}
                  </h2>
                  <p
                    className="text-xs font-semibold text-[#E4ECF5] max-w-md leading-snug"
                    data-on-dark="true"
                  >
                    {settings.companyTagline.trim() || 'The Right Prescription for Your Home.'}
                  </p>
                </div>
                <div
                  className={`shrink-0 overflow-hidden rounded-xl bg-white shadow-xl border-2 ${
                    isMobileViewport ? 'h-32 w-24' : 'h-44 w-32 sm:h-52 sm:w-40'
                  }`}
                  style={{ borderColor: palette.accent }}
                >
                  <img
                    src={ARCHITECT_REDLINE_MASCOT}
                    alt="House DR Architectural Drafting Mascot"
                    className="h-full w-full object-cover object-top"
                  />
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div
            className="thdr-top-card relative overflow-hidden rounded-2xl shadow-xl"
            style={{
              border: `1.5px solid ${palette.outline}`,
              boxShadow: `0 0 0 1px ${ColorHexCodec.hexWithAlpha(palette.brandHighlight, 0.25)}, 0 14px 32px rgba(3, 10, 24, 0.45)`,
            }}
          >
            <div className="relative w-full bg-[#071329]/70">
              <img
                src={DEFAULT_BRAND_HERO_HEADER}
                alt={`${settings.companyName.trim() || 'The House DR Home Improvement'} Hero`}
                className="block w-full h-auto object-contain"
              />
            </div>
          </div>
        )
      )}

      {/* Sub-Page Navigation Tabs — Shown ONLY when inside a section, never duplicated on homepage */}
      {effectiveView !== 'tiles' && (
        <div
          className="thdr-top-card rounded-2xl p-1.5 flex items-center gap-1.5 overflow-x-auto"
          role="tablist"
          aria-label="Field App Section Navigation"
        >
          {dashboardTabs.map((tab) => {
            const Icon = tab.id === 'tiles' ? ArrowLeft : tab.icon;
            const active = effectiveView === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveView(tab.id)}
                className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl px-3.5 py-2 text-xs sm:text-sm font-extrabold whitespace-nowrap shrink-0 transition-all cursor-pointer"
                style={{
                  background: active
                    ? `linear-gradient(90deg, ${palette.primary} 0%, ${ColorHexCodec.hexWithAlpha(palette.brandHighlight, 0.92)} 100%)`
                    : tab.id === 'tiles'
                      ? ColorHexCodec.hexWithAlpha(palette.bg, 0.65)
                      : 'transparent',
                  border: `1.5px solid ${
                    active
                      ? palette.brandHighlight
                      : tab.id === 'tiles'
                        ? palette.outline
                        : 'transparent'
                  }`,
                  boxShadow: active
                    ? `0 4px 14px ${ColorHexCodec.hexWithAlpha(palette.primary, 0.4)}`
                    : undefined,
                  color: active || tab.id === 'tiles' ? '#FFFFFF' : palette.textMuted,
                }}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 ${tab.id === 'tiles' ? 'text-[#16A8FF]' : ''}`}
                />
                <span>{tab.label}</span>
                {typeof tab.count === 'number' && tab.count > 0 && (
                  <span
                    className="font-mono-num text-[11px] font-bold opacity-85"
                    style={{ color: active ? '#FFFFFF' : palette.accent }}
                  >
                    · {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}

      {/* VIEW 1: PURE SYMMETRICAL TILE DASHBOARD (2-COLUMN IN PHONE VIEW, FULL MULTI-COLUMN IN DESKTOP VIEW) */}
      {effectiveView === 'tiles' && (
        <div
          className={
            isMobileViewport
              ? 'grid grid-cols-2 gap-3'
              : 'grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-4'
          }
        >
          {tiles.map((tile) => {
            const Icon = tile.icon;
            const accentColor = getAccentHex(tile.accent);
            return (
              <button
                key={tile.id}
                type="button"
                onClick={tile.action}
                className={`group thdr-top-card thdr-surface-card-hover rounded-2xl flex flex-col items-center justify-center text-center active:scale-[0.98] transition-all cursor-pointer ${
                  isMobileViewport
                    ? 'p-3.5 min-h-[118px] gap-2'
                    : 'p-4 sm:p-5 min-h-[134px] gap-2.5'
                }`}
              >
                <div
                  className={`flex items-center justify-center rounded-2xl border transition-transform duration-200 group-hover:scale-105 shrink-0 ${
                    isMobileViewport ? 'h-11 w-11' : 'h-12 w-12'
                  }`}
                  style={{
                    backgroundColor: ColorHexCodec.hexWithAlpha(accentColor, 0.16),
                    borderColor: ColorHexCodec.hexWithAlpha(accentColor, 0.45),
                    color: accentColor,
                  }}
                >
                  <Icon className={isMobileViewport ? 'h-5 w-5' : 'h-6 w-6'} />
                </div>
                <div className="w-full space-y-1 px-0.5">
                  <div
                    className={`font-display-thdr font-extrabold leading-snug line-clamp-2 ${
                      isMobileViewport ? 'text-[13px]' : 'text-xs sm:text-sm'
                    }`}
                    style={{ color: palette.textPrimary }}
                  >
                    {tile.title}
                  </div>
                  <div
                    className="text-[11px] font-medium leading-snug line-clamp-2"
                    style={{ color: palette.textMuted }}
                  >
                    {tile.subtitle}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* VIEW 2: DEDICATED BUSINESS OVERVIEW PAGE (KPIs, Active Draft, Recent Docs & Leads) */}
      {effectiveView === 'overview' && (
        <div className="flex flex-col gap-4">
          {!isCrewLight ? (
            <div
              className={
                isMobileViewport
                  ? 'grid grid-cols-2 gap-2.5'
                  : 'grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4'
              }
            >
              <div className="thdr-top-card rounded-2xl p-3.5 sm:p-5 flex flex-col justify-between">
                <div
                  className="flex items-center justify-between text-xs font-bold"
                  style={{ color: palette.textMuted }}
                >
                  <span>Approved</span>
                  <DollarSign className="h-4 w-4 text-[#26B765]" />
                </div>
                <div className="font-mono-num text-lg sm:text-2xl font-extrabold text-white mt-2">
                  {EstimatorEngine.formatMoney(metrics.approvedRevenue, cur)}
                </div>
                <div className="mt-1.5 text-[11px]" style={{ color: palette.textMuted }}>
                  Win rate{' '}
                  <span className="font-mono-num font-bold text-[#26B765]">
                    {metrics.winRate}%
                  </span>
                </div>
              </div>

              <div className="thdr-top-card rounded-2xl p-4 sm:p-5 flex flex-col justify-between">
                <div
                  className="flex items-center justify-between text-xs font-bold"
                  style={{ color: palette.textMuted }}
                >
                  <span>Net Profit</span>
                  <TrendingUp className="h-4 w-4 text-[#FF8A24]" />
                </div>
                <div
                  className={`font-mono-num text-lg sm:text-2xl font-extrabold mt-2 ${
                    metrics.netProfit >= 0 ? 'text-[#26B765]' : 'text-[#EF4444]'
                  }`}
                >
                  {EstimatorEngine.formatMoney(metrics.netProfit, cur)}
                </div>
                <div className="mt-1.5 text-[11px]" style={{ color: palette.textMuted }}>
                  Margin {metrics.marginPct}%
                </div>
              </div>

              <div className="thdr-top-card rounded-2xl p-4 sm:p-5 flex flex-col justify-between">
                <div
                  className="flex items-center justify-between text-xs font-bold"
                  style={{ color: palette.textMuted }}
                >
                  <span>Pipeline</span>
                  <FileCheck2 className="h-4 w-4 text-[#16A8FF]" />
                </div>
                <div className="font-mono-num text-lg sm:text-2xl font-extrabold text-white mt-2">
                  {EstimatorEngine.formatMoney(metrics.openPipeline, cur)}
                </div>
                <div className="mt-1.5 text-[11px]" style={{ color: palette.textMuted }}>
                  {savedProposals.length} docs · {sharedProposals.length} shared
                </div>
              </div>

              <div className="thdr-top-card rounded-2xl p-4 sm:p-5 flex flex-col justify-between">
                <div
                  className="flex items-center justify-between text-xs font-bold"
                  style={{ color: palette.textMuted }}
                >
                  <span>Hours &amp; Leads</span>
                  <Clock className="h-4 w-4 text-[#8CCBFF]" />
                </div>
                <div className="font-mono-num text-lg sm:text-2xl font-extrabold text-white mt-2">
                  {metrics.totalHours.toFixed(1)} hrs
                </div>
                <div className="mt-1.5 text-[11px]" style={{ color: palette.textMuted }}>
                  <span className="font-mono-num font-bold text-[#FF8A24]">
                    {metrics.newLeadsCount} new
                  </span>{' '}
                  · {metrics.activeEmployeesCount} crew
                </div>
              </div>
            </div>
          ) : (
            <div
              className={
                isMobileViewport ? 'grid grid-cols-2 gap-2.5' : 'grid grid-cols-2 sm:grid-cols-3 gap-3'
              }
            >
              <div className="thdr-top-card rounded-2xl p-4">
                <div className="text-xs font-bold" style={{ color: palette.textMuted }}>
                  Shift Hours
                </div>
                <div className="font-mono-num text-xl font-extrabold text-white mt-1.5">
                  {metrics.totalHours.toFixed(1)} hrs
                </div>
              </div>
              <div className="thdr-top-card rounded-2xl p-4">
                <div className="text-xs font-bold" style={{ color: palette.textMuted }}>
                  Open Checklists
                </div>
                <div className="font-mono-num text-xl font-extrabold text-white mt-1.5">
                  {openChecklistsCount}
                </div>
              </div>
              <div
                className={`thdr-top-card rounded-2xl p-4 ${
                  isMobileViewport ? 'col-span-2' : 'col-span-2 sm:col-span-1'
                }`}
              >
                <div className="text-xs font-bold" style={{ color: palette.textMuted }}>
                  Field Estimates
                </div>
                <div className="font-mono-num text-xl font-extrabold text-white mt-1.5">
                  {savedEstimatesCount}
                </div>
              </div>
            </div>
          )}

          {/* Quick Actions */}
          <div
            className={
              isMobileViewport
                ? 'grid grid-cols-2 gap-2.5'
                : 'grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2.5'
            }
          >
            <ThdrPrimaryButton orangeAccent onClick={() => startNewEstimate(null)}>
              <Plus className="h-4 w-4" />
              <span>New Estimate</span>
            </ThdrPrimaryButton>
            {!isCrewLight && (
              <ThdrPrimaryButton onClick={() => startNewProposal(null)}>
                <FileCheck2 className="h-4 w-4" />
                <span>New Proposal</span>
              </ThdrPrimaryButton>
            )}
            {user && !isCrewLight && (
              <button
                type="button"
                onClick={() => void syncLocalDataToCloud()}
                className={`${
                  isMobileViewport ? 'col-span-2' : 'col-span-2 sm:col-span-1'
                } inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-4 py-2 text-xs font-bold whitespace-nowrap transition-colors hover:border-[#16A8FF] cursor-pointer`}
                style={{
                  backgroundColor: ColorHexCodec.hexWithAlpha(palette.bg, 0.65),
                  borderColor: palette.outline,
                  color: palette.textPrimary,
                }}
              >
                <Cloud className="h-4 w-4 text-[#26B765]" />
                <span>
                  {cloudSyncState === 'syncing' ? 'Syncing Cloud...' : 'Push Local to Cloud'}
                </span>
              </button>
            )}
          </div>

          {hasActiveDraft && (
            <ThdrCard accentBorder>
              <div
                className={
                  isMobileViewport
                    ? 'flex flex-col gap-3'
                    : 'flex flex-col sm:flex-row sm:items-center justify-between gap-3'
                }
              >
                <div className="min-w-0">
                  <div
                    className="text-xs font-extrabold tracking-wide"
                    style={{ color: palette.brandHighlight }}
                  >
                    Active {documentTypeTitle(draft.docType)} Draft
                  </div>
                  <div className="mt-0.5 truncate text-base font-extrabold text-white">
                    {draft.project.trim() || 'Untitled Project'}
                    {draft.customer.trim() ? ` — ${draft.customer.trim()}` : ''}
                  </div>
                  <div
                    className="mt-0.5 text-xs font-mono-num"
                    style={{ color: palette.textMuted }}
                  >
                    {draft.rooms.length} room{draft.rooms.length === 1 ? '' : 's'} · Total{' '}
                    <span className="font-extrabold" style={{ color: palette.accent }}>
                      {EstimatorEngine.formatMoney(takeoff.grandTotal, cur)}
                    </span>
                  </div>
                </div>
                <ThdrPrimaryButton orangeAccent onClick={() => setRoute('estimator')}>
                  <span>Resume {documentTypeTitle(draft.docType)}</span>
                  <ArrowRight className="h-4 w-4" />
                </ThdrPrimaryButton>
              </div>
            </ThdrCard>
          )}

          {/* Recent Estimates & Proposals + Leads */}
          <div
            className={
              isMobileViewport ? 'grid grid-cols-1 gap-3.5' : 'grid grid-cols-1 xl:grid-cols-12 gap-4'
            }
          >
            <ThdrCard
              className={`${
                isMobileViewport ? '' : 'xl:col-span-8'
              } p-0! overflow-hidden flex flex-col`}
            >
              <div
                className="px-5 py-4 border-b flex items-center justify-between gap-3"
                style={{ borderColor: palette.outlineSubtle }}
              >
                <div>
                  <h3 className="text-sm sm:text-base font-extrabold text-white font-display-thdr">
                    Recent Estimates &amp; Proposals
                  </h3>
                  <p className="text-xs mt-0.5" style={{ color: palette.textMuted }}>
                    {savedEstimatesCount} saved estimates · {savedProposalsCount} formal proposals
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setRoute('saved_estimates')}
                  className="inline-flex items-center gap-1 text-xs font-extrabold whitespace-nowrap hover:underline cursor-pointer"
                  style={{ color: palette.accent }}
                >
                  <span>View All</span>
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </button>
              </div>

              {recentDocs.length === 0 ? (
                <div className="p-8 text-center space-y-3">
                  <Ruler
                    className="h-8 w-8 mx-auto opacity-65"
                    style={{ color: palette.brandHighlight }}
                  />
                  <div className="text-sm font-extrabold text-white">No estimates saved yet</div>
                  <div className="pt-1">
                    <ThdrPrimaryButton orangeAccent onClick={() => startNewEstimate(null)}>
                      <FilePlus2 className="h-4 w-4" />
                      <span>Create First Estimate</span>
                    </ThdrPrimaryButton>
                  </div>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr
                        className="border-b font-bold"
                        style={{
                          borderColor: palette.outlineSubtle,
                          backgroundColor: ColorHexCodec.hexWithAlpha(palette.bg, 0.45),
                          color: palette.textMuted,
                        }}
                      >
                        <th className="py-2.5 px-4">Project / Client</th>
                        <th className="py-2.5 px-3">Status</th>
                        <th className="py-2.5 px-3 text-right">Total</th>
                        <th className="py-2.5 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y" style={{ borderColor: palette.outlineSubtle }}>
                      {recentDocs.map((doc) => {
                        const statusColor =
                          doc.status === ProposalStatus.APPROVED
                            ? '#26B765'
                            : doc.status === ProposalStatus.SENT
                              ? '#FF8A24'
                              : doc.status === ProposalStatus.DECLINED
                                ? '#EF4444'
                                : '#8CCBFF';
                        return (
                          <tr
                            key={doc.id}
                            className="transition-colors hover:bg-[#16A8FF]/10"
                            style={{ borderColor: palette.outlineSubtle }}
                          >
                            <td className="py-3 px-4">
                              <div className="font-bold text-white">{doc.project}</div>
                              <div className="text-[11px]" style={{ color: palette.textMuted }}>
                                {doc.customer} · {doc.date}
                              </div>
                            </td>
                            <td
                              className="py-3 px-3 font-bold capitalize"
                              style={{ color: statusColor }}
                            >
                              {doc.status}
                            </td>
                            <td className="py-3 px-3 text-right font-mono-num font-extrabold text-white">
                              {EstimatorEngine.formatMoney(doc.total, cur)}
                            </td>
                            <td className="py-3 px-4 text-right whitespace-nowrap space-x-3">
                              <button
                                type="button"
                                onClick={() => loadSavedProposal(doc, true)}
                                className="font-extrabold hover:underline cursor-pointer"
                                style={{ color: palette.accent }}
                              >
                                Open
                              </button>
                              <button
                                type="button"
                                onClick={() => printSavedProposal(doc)}
                                className="font-bold text-[#8CCBFF] hover:text-white cursor-pointer"
                              >
                                PDF
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </ThdrCard>

            {!isCrewLight && (
              <ThdrCard
                className={`${
                  isMobileViewport ? '' : 'xl:col-span-4'
                } p-0! overflow-hidden flex flex-col`}
              >
                <div
                  className="px-5 py-4 border-b flex items-center justify-between gap-2"
                  style={{ borderColor: palette.outlineSubtle }}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <Inbox className="h-4 w-4 text-[#FF8A24] shrink-0" />
                    <h3 className="text-sm sm:text-base font-extrabold text-white font-display-thdr truncate">
                      Website Quote Leads
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setBusinessSubView('leads');
                      setActiveView('leads_reports');
                    }}
                    className="text-xs font-extrabold whitespace-nowrap hover:underline cursor-pointer"
                    style={{ color: palette.accent }}
                  >
                    Manage
                  </button>
                </div>

                <div className="divide-y flex-1" style={{ borderColor: palette.outlineSubtle }}>
                  {recentLeads.length === 0 ? (
                    <div className="p-6 text-center space-y-2">
                      <p className="text-xs font-bold text-white">No website quote leads yet</p>
                      <p className="text-xs" style={{ color: palette.textMuted }}>
                        Homeowner inquiries appear here immediately.
                      </p>
                    </div>
                  ) : (
                    recentLeads.map((lead) => (
                      <button
                        key={lead.id}
                        type="button"
                        onClick={() => {
                          setBusinessSubView('leads');
                          setActiveView('leads_reports');
                        }}
                        className="w-full text-left p-4 space-y-1 transition-colors hover:bg-[#16A8FF]/10 cursor-pointer"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-extrabold text-white truncate">
                            {lead.name}
                          </span>
                          <span className="text-[11px] font-bold capitalize text-[#FF8A24] shrink-0">
                            {lead.status}
                          </span>
                        </div>
                        <div className="text-xs font-semibold text-[#8CCBFF]">
                          {lead.serviceType}
                        </div>
                      </button>
                    ))
                  )}
                </div>

                <div
                  className="p-3 border-t"
                  style={{
                    borderColor: palette.outlineSubtle,
                    backgroundColor: ColorHexCodec.hexWithAlpha(palette.bg, 0.35),
                  }}
                >
                  <button
                    type="button"
                    onClick={() => openPdfPreview()}
                    className="w-full min-h-[40px] rounded-xl border px-3 py-2 text-xs font-extrabold text-white hover:border-[#16A8FF] transition-colors cursor-pointer"
                    style={{
                      backgroundColor: ColorHexCodec.hexWithAlpha(palette.surfaceVariant, 0.72),
                      borderColor: palette.outline,
                    }}
                  >
                    Preview Active Draft PDF
                  </button>
                </div>
              </ThdrCard>
            )}
          </div>
        </div>
      )}

      {/* VIEW 3: EMPLOYEES, TEAM ACCESS & SHIFT TIME MANAGEMENT */}
      {effectiveView === 'employees' && !isCrewLight && (
        <div className="admin-translucent-canvas flex flex-col gap-5">
          <TeamAccessPanel variant="glass" />
          <AdminTimeManagementSection />
        </div>
      )}

      {/* VIEW 4: CUSTOMERS DIRECTORY */}
      {effectiveView === 'customers' && <CustomersScreen embedded />}

      {/* VIEW 5: WEBSITE SETTINGS, BRAND STUDIO & SERVICE GALLERY FOLDERS */}
      {effectiveView === 'website_settings' && !isCrewLight && (
        <div className="admin-translucent-canvas flex flex-col gap-5">
          <AdminSettingsSection hideTeamAccess hideAppSettings />
        </div>
      )}

      {/* VIEW 6: WEBSITE LEADS & FINANCIAL REPORTS */}
      {effectiveView === 'leads_reports' && !isCrewLight && (
        <div className="admin-translucent-canvas flex flex-col gap-4">
          <div
            className={
              isMobileViewport ? 'grid grid-cols-2 gap-2' : 'grid grid-cols-2 sm:flex sm:items-center gap-2'
            }
          >
              <button
                type="button"
                onClick={() => setBusinessSubView('leads')}
                className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl px-4 py-2 text-xs font-extrabold cursor-pointer transition-all"
                style={{
                  background:
                    businessSubView === 'leads'
                      ? palette.primary
                      : ColorHexCodec.hexWithAlpha(palette.surface, 0.72),
                  border: `1.5px solid ${
                    businessSubView === 'leads' ? palette.brandHighlight : palette.outline
                  }`,
                  color: '#FFFFFF',
                }}
              >
                <Inbox className="h-4 w-4" />
                <span>Leads ({quoteRequests.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setBusinessSubView('reports')}
                className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl px-4 py-2 text-xs font-extrabold cursor-pointer transition-all"
                style={{
                  background:
                    businessSubView === 'reports'
                      ? palette.primary
                      : ColorHexCodec.hexWithAlpha(palette.surface, 0.72),
                  border: `1.5px solid ${
                    businessSubView === 'reports' ? palette.brandHighlight : palette.outline
                  }`,
                  color: '#FFFFFF',
                }}
              >
                <BarChart3 className="h-4 w-4" />
                <span>Reports &amp; Expenses</span>
              </button>
            </div>

          {businessSubView === 'leads' ? (
            <AdminLeadsSection onConvertNavigate={() => setRoute('estimator')} />
          ) : (
            <AdminReportsSection />
          )}
        </div>
      )}
    </div>
  );
};
