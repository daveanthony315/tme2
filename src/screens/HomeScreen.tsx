import React from 'react';
import {
  BookOpen,
  Calculator,
  ClipboardCheck,
  Clock,
  FileCheck2,
  FilePlus2,
  FolderOpen,
  Settings,
  Users,
  ArrowRight,
  Layers,
} from 'lucide-react';
import { useCloudPlatform } from '../context/CloudPlatformContext';
import { useEstimator } from '../context/EstimatorContext';
import {
  ThdrCard,
  ThdrPrimaryButton,
  ThdrSecondaryButton,
  resolveBrandLogoSrc,
  resolveMascotSrc,
} from '../components/CommonComponents';
import {
  ColorHexCodec,
  DocumentType,
  HeroMascotPosition,
  documentTypeTitle,
} from '../types/models';
import { EstimatorEngine } from '../domain/estimatorEngine';

export const HomeScreen: React.FC = () => {
  const {
    palette,
    settings,
    savedProposals,
    customers,
    priceBook,
    draft,
    takeoff,
    setRoute,
    startNewEstimate,
    startNewProposal,
  } = useEstimator();
  const { isFieldUser, timeEntries, crewChecklists, crewMessages } = useCloudPlatform();

  const savedEstimatesCount = savedProposals.filter(
    (p) => p.docType === DocumentType.ESTIMATE
  ).length;
  const savedProposalsCount = savedProposals.filter(
    (p) => p.docType === DocumentType.PROPOSAL
  ).length;
  const loggedHoursTotal = timeEntries.reduce((sum, t) => sum + (t.hours || 0), 0);
  const openChecklistsCount = crewChecklists.filter((c) => c.status !== 'completed').length;

  const brandLogoSrc = resolveBrandLogoSrc(settings);
  const mascotSrc = resolveMascotSrc(settings);
  const showMascot =
    mascotSrc != null && settings.homeMascotPosition !== HeroMascotPosition.HIDDEN;
  const mascotLeft = settings.homeMascotPosition === HeroMascotPosition.LEFT;

  const hasActiveDraft =
    draft.rooms.length > 0 || draft.customer.trim() !== '' || draft.project.trim() !== '';

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-4 px-3 py-4 sm:px-5 pb-24 md:pb-8">
      {/* Hero Banner */}
      {settings.showHomeHeroBanner && (
        <div
          className="relative overflow-hidden rounded-2xl p-5 sm:p-6 shadow-md"
          style={{
            background: palette.headerGradientCss,
            border: `1.5px solid ${palette.accent}`,
          }}
        >
          <div
            className={`relative z-10 flex flex-col sm:flex-row items-center gap-5 ${
              mascotLeft ? 'sm:flex-row-reverse' : ''
            }`}
          >
            <div className="flex-1 text-center sm:text-left">
              {brandLogoSrc && (
                <img
                  src={brandLogoSrc}
                  alt={settings.companyName}
                  className="mx-auto sm:mx-0 mb-3 h-16 sm:h-20 w-auto max-w-[290px] object-contain object-bottom bg-transparent"
                />
              )}
              <h1
                className="text-2xl sm:text-3xl font-extrabold tracking-tight"
                style={{ color: palette.headerText }}
              >
                {settings.companyName.trim() || 'The Mindless Estimator'}
              </h1>
              <p
                className="mt-1 text-sm font-semibold"
                style={{ color: palette.headerMuted }}
              >
                {settings.companyTagline.trim() || 'HOUSE DR · INTERIOR / EXTERIOR'}
              </p>
              <p
                className="mt-2.5 max-w-xl text-xs sm:text-sm leading-relaxed opacity-90"
                style={{ color: palette.headerText }}
              >
                Room-by-room estimating, client proposals, customizable Price Book rates,
                timeframe benchmarks, and construction material calculators — offline-first on
                your device.
              </p>
            </div>

            {showMascot && mascotSrc && (
              <div className="shrink-0">
                <img
                  src={mascotSrc}
                  alt="House DR Mascot"
                  className="h-32 w-32 sm:h-36 sm:w-36 object-contain drop-shadow-lg"
                />
              </div>
            )}
          </div>
        </div>
      )}

      {/* 4 Live Stat Tiles */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {(isFieldUser
          ? [
              {
                label: 'Saved Estimates',
                value: savedEstimatesCount,
                route: 'saved_estimates' as const,
                accent: '#FFFFFF',
              },
              {
                label: 'Logged Hours',
                value: Number(loggedHoursTotal.toFixed(1)),
                route: 'field_time_log' as const,
                accent: palette.accent,
              },
              {
                label: 'Open Checklists',
                value: openChecklistsCount,
                route: 'crew_hub' as const,
                accent: palette.success,
              },
              {
                label: 'Crew Messages',
                value: crewMessages.length,
                route: 'crew_hub' as const,
                accent: palette.brandHighlight,
              },
            ]
          : [
              {
                label: 'Saved Estimates',
                value: savedEstimatesCount,
                route: 'saved_estimates' as const,
                accent: '#FFFFFF',
              },
              {
                label: 'Proposals',
                value: savedProposalsCount,
                route: 'proposals' as const,
                accent: palette.accent,
              },
              {
                label: 'Customers',
                value: customers.length,
                route: 'customers' as const,
                accent: palette.success,
              },
              {
                label: 'Price Book Items',
                value: priceBook.length,
                route: 'price_book' as const,
                accent: palette.brandHighlight,
              },
            ]
        ).map((stat) => (
          <button
            key={stat.label}
            type="button"
            onClick={() => setRoute(stat.route)}
            className="rounded-2xl p-3.5 text-left backdrop-blur-[4px] transition-all active:scale-[0.98] cursor-pointer hover:brightness-110"
            style={{
              background: palette.cardGradientCss,
              border: `1.5px solid ${palette.outline}`,
            }}
          >
            <div
              className="text-2xl font-extrabold font-mono-num"
              style={{ color: stat.accent }}
            >
              {stat.value}
            </div>
            <div className="mt-0.5 text-xs font-bold" style={{ color: palette.textMuted }}>
              {stat.label}
            </div>
          </button>
        ))}
      </div>

      {/* Resume Active Draft Banner */}
      {hasActiveDraft && (
        <ThdrCard accentBorder>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="min-w-0">
              <div
                className="text-xs font-extrabold uppercase tracking-wider"
                style={{ color: palette.accent }}
              >
                Active {documentTypeTitle(draft.docType)} Draft
              </div>
              <div className="mt-0.5 truncate text-base font-extrabold">
                {draft.project.trim() || 'Untitled Project'}{' '}
                {draft.customer.trim() ? `— ${draft.customer.trim()}` : ''}
              </div>
              <div className="mt-0.5 text-xs font-mono-num" style={{ color: palette.textMuted }}>
                {draft.rooms.length} room{draft.rooms.length === 1 ? '' : 's'} · Total{' '}
                {EstimatorEngine.formatMoney(takeoff.grandTotal, settings.currencySymbol)}
              </div>
            </div>
            <ThdrPrimaryButton orangeAccent onClick={() => setRoute('estimator')}>
              <span>Resume {documentTypeTitle(draft.docType)}</span>
              <ArrowRight className="h-4 w-4" />
            </ThdrPrimaryButton>
          </div>
        </ThdrCard>
      )}

      {/* Primary Workflows: Estimates & Proposals */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <ThdrCard>
          <div className="flex items-start gap-3">
            <div
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-white backdrop-blur-[3px]"
              style={{
                backgroundColor: ColorHexCodec.hexWithAlpha(palette.accent, 0.34),
                border: `1.5px solid ${palette.outline}`,
              }}
            >
              <FilePlus2 className="h-6 w-6" />
            </div>
            <div className="min-w-0 flex-1">
              <h2 className="text-lg font-extrabold">Estimates</h2>
              <p className="mt-0.5 text-xs leading-relaxed" style={{ color: palette.textMuted }}>
                Build room-by-room Interior or Exterior estimates with automatic area
                takeoffs, Price Book rates, and instant printable PDFs.
              </p>
            </div>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2.5">
            <ThdrPrimaryButton orangeAccent onClick={() => startNewEstimate(null)}>
              <FilePlus2 className="h-4 w-4" />
              <span>Create Estimate</span>
            </ThdrPrimaryButton>
            <ThdrSecondaryButton onClick={() => setRoute('saved_estimates')}>
              <FolderOpen className="h-4 w-4" />
              <span>Saved ({savedEstimatesCount})</span>
            </ThdrSecondaryButton>
          </div>
        </ThdrCard>

        {isFieldUser ? (
          <ThdrCard>
            <div className="flex items-start gap-3">
              <div
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-white backdrop-blur-[3px]"
                style={{
                  backgroundColor: ColorHexCodec.hexWithAlpha(palette.accent, 0.34),
                  border: `1.5px solid ${palette.outline}`,
                }}
              >
                <Clock className="h-6 w-6" />
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="text-lg font-extrabold">Field Time Log</h2>
                <p className="mt-0.5 text-xs leading-relaxed" style={{ color: palette.textMuted }}>
                  Log your daily job-site hours by project and review approval status synced to
                  your contractor office.
                </p>
              </div>
            </div>
            <div className="mt-4">
              <ThdrPrimaryButton
                orangeAccent
                className="w-full"
                onClick={() => setRoute('field_time_log')}
              >
                <Clock className="h-4 w-4" />
                <span>Log Shift Hours ({loggedHoursTotal.toFixed(1)} hrs)</span>
              </ThdrPrimaryButton>
            </div>
          </ThdrCard>
        ) : (
          <ThdrCard>
            <div className="flex items-start gap-3">
              <div
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-white backdrop-blur-[3px]"
                style={{
                  backgroundColor: ColorHexCodec.hexWithAlpha(palette.accent, 0.34),
                  border: `1.5px solid ${palette.outline}`,
                }}
              >
                <FileCheck2 className="h-6 w-6" />
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="text-lg font-extrabold">Proposals</h2>
                <p className="mt-0.5 text-xs leading-relaxed" style={{ color: palette.textMuted }}>
                  Create formal client proposals with deposit percentages, valid-until dates,
                  terms, status tracking, and signature blocks.
                </p>
              </div>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2.5">
              <ThdrPrimaryButton orangeAccent onClick={() => startNewProposal(null)}>
                <FileCheck2 className="h-4 w-4" />
                <span>Create Proposal</span>
              </ThdrPrimaryButton>
              <ThdrSecondaryButton onClick={() => setRoute('proposals')}>
                <FolderOpen className="h-4 w-4" />
                <span>Proposals ({savedProposalsCount})</span>
              </ThdrSecondaryButton>
            </div>
          </ThdrCard>
        )}
      </div>

      {/* Workspace & Tools Grid */}
      <ThdrCard>
        <div className="mb-3 flex items-center gap-2">
          <Layers className="h-5 w-5" style={{ color: palette.brandHighlight }} />
          <h2 className="text-base font-extrabold">Workspace &amp; Field Tools</h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {(isFieldUser
            ? [
                {
                  title: 'Crew Comms & Checklists',
                  subtitle: `${openChecklistsCount} open job checklist${openChecklistsCount === 1 ? '' : 's'} · ${crewMessages.length} crew feed message${crewMessages.length === 1 ? '' : 's'} synced live with office.`,
                  icon: ClipboardCheck,
                  route: 'crew_hub' as const,
                },
                {
                  title: 'Material Calculators',
                  subtitle:
                    'Consolidated project takeoff plus 9 standalone calculators (Flooring, Paint, Roofing, Drywall, Framing, Concrete, CMU, Siding, Excavation).',
                  icon: Calculator,
                  route: 'materials' as const,
                },
                {
                  title: 'Field Time Log',
                  subtitle:
                    'Submit daily shift hours linked to job sites and track office approval status.',
                  icon: Clock,
                  route: 'field_time_log' as const,
                },
                {
                  title: 'Customers Directory',
                  subtitle:
                    'Look up client contacts and job-site addresses when creating field estimates.',
                  icon: Users,
                  route: 'customers' as const,
                },
              ]
            : [
                {
                  title: 'Crew Comms & Checklists',
                  subtitle: `${openChecklistsCount} active checklist${openChecklistsCount === 1 ? '' : 's'} · ${crewMessages.length} team message${crewMessages.length === 1 ? '' : 's'} for field employees.`,
                  icon: ClipboardCheck,
                  route: 'crew_hub' as const,
                },
                {
                  title: 'Price Book & Timeframes',
                  subtitle: `${priceBook.length} editable items, bulk category updates, JSON backup & project duration benchmarks.`,
                  icon: BookOpen,
                  route: 'price_book' as const,
                },
                {
                  title: 'Material Calculators',
                  subtitle:
                    'Consolidated project takeoff plus standalone trade calculators for job-site takeoffs.',
                  icon: Calculator,
                  route: 'materials' as const,
                },
                {
                  title: 'Field Time Log',
                  subtitle:
                    'Log crew shift hours on site with instant cloud sync to Admin Time Management.',
                  icon: Clock,
                  route: 'field_time_log' as const,
                },
                {
                  title: 'Customers Directory',
                  subtitle:
                    'Manage client contacts, job addresses, notes, and launch prefilled estimates or proposals.',
                  icon: Users,
                  route: 'customers' as const,
                },
                {
                  title: 'Settings & PDF Studio',
                  subtitle:
                    'Customize company info, logos, mascot placement, custom color schemes, waste defaults, and PDF layout.',
                  icon: Settings,
                  route: 'settings' as const,
                },
              ]
          ).map((tool) => {
            const Icon = tool.icon;
            return (
              <button
                key={tool.title}
                type="button"
                onClick={() => setRoute(tool.route)}
                className="flex items-start gap-3 rounded-xl border p-3.5 text-left backdrop-blur-[3px] transition-all hover:brightness-115 active:scale-[0.99] cursor-pointer"
                style={{
                  backgroundColor: ColorHexCodec.hexWithAlpha(palette.accent, 0.24),
                  borderColor: palette.outline,
                }}
              >
                <div
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border"
                  style={{
                    backgroundColor: ColorHexCodec.hexWithAlpha(palette.accent, 0.34),
                    borderColor: palette.outline,
                    color: '#FFFFFF',
                  }}
                >
                  <Icon className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-extrabold text-white">{tool.title}</div>
                  <div className="mt-0.5 text-xs leading-relaxed text-white/85">
                    {tool.subtitle}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </ThdrCard>
    </div>
  );
};
