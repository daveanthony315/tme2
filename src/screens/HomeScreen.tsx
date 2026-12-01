import React from 'react';
import {
  BookOpen,
  Calculator,
  ClipboardCheck,
  Clock,
  FileCheck2,
  FilePlus2,
  FileText,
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
import { DEFAULT_BRAND_HERO_HEADER } from '../domain/brandDefaults';
import { EstimatorEngine } from '../domain/estimatorEngine';

export const HomeScreen: React.FC = () => {
  const {
    palette,
    liveSettings: settings,
    savedProposals,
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
      {/* Supplied House DR Illuminated Hero Banner + Live Personalized Suite Strip */}
      {settings.showHomeHeroBanner && (
        <div
          className="thdr-top-card relative overflow-hidden rounded-2xl shadow-xl"
          style={{
            border: `1.5px solid ${palette.outline}`,
            boxShadow: `0 0 0 1px ${ColorHexCodec.hexWithAlpha(palette.brandHighlight, 0.25)}, 0 14px 32px rgba(3, 10, 24, 0.45)`,
          }}
        >
          {/* Full-Bleed Supplied Header Artwork */}
          <div className="relative w-full overflow-hidden bg-[#071329]/65">
            <img
              src={DEFAULT_BRAND_HERO_HEADER}
              alt={`${settings.companyName.trim() || 'The House DR Home Improvement'} Hero`}
              className="block w-full h-auto max-h-[260px] sm:max-h-[320px] object-cover object-center"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-0 h-14 sm:h-16"
              style={{
                background: `linear-gradient(180deg, rgba(11,31,69,0) 0%, ${ColorHexCodec.hexWithAlpha(palette.surfaceVariant, 0.65)} 100%)`,
              }}
            />
          </div>

          {/* Clean Suite Identity, Personalized Logo & Mascot Strip Below Banner */}
          <div
            className={`relative z-10 px-4 py-4 sm:px-6 sm:py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
              mascotLeft ? 'sm:flex-row-reverse' : ''
            }`}
          >
            <div className="flex flex-col sm:flex-row items-center gap-4 min-w-0 text-center sm:text-left">
              {brandLogoSrc && (
                <img
                  src={brandLogoSrc}
                  alt={settings.companyName}
                  className="h-12 sm:h-14 w-auto max-w-[190px] object-contain bg-transparent shrink-0 drop-shadow-[0_4px_12px_rgba(22,168,255,0.3)]"
                />
              )}
              <div className="min-w-0">
                <div
                  className="text-[11px] font-extrabold uppercase tracking-[0.2em]"
                  style={{ color: palette.accent }}
                >
                  THDR EZ Estimator · Contractor Estimating Suite
                </div>
                <h1
                  className="mt-0.5 text-xl sm:text-2xl font-extrabold tracking-tight font-display-thdr truncate"
                  style={{ color: palette.headerText }}
                >
                  {settings.companyName.trim() || 'The House DR Home Improvement'}
                </h1>
                <p
                  className="mt-0.5 text-xs sm:text-sm font-semibold"
                  style={{ color: palette.headerMuted }}
                >
                  {settings.companyTagline.trim() || 'The Right Prescription for Your Home.'}
                </p>
              </div>
            </div>

            {showMascot && mascotSrc && (
              <div className="shrink-0 flex justify-center">
                <img
                  src={mascotSrc}
                  alt="House DR Mascot"
                  className="h-20 w-20 sm:h-24 sm:w-24 object-contain bg-transparent drop-shadow-[0_8px_18px_rgba(7,91,255,0.35)]"
                />
              </div>
            )}
          </div>
        </div>
      )}

      {/* Resume Active Draft Banner */}
      {hasActiveDraft && (
        <ThdrCard accentBorder className="thdr-top-card">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="min-w-0">
              <div
                className="text-xs font-extrabold uppercase tracking-wider"
                style={{ color: palette.brandHighlight }}
              >
                Active {documentTypeTitle(draft.docType)} Draft
              </div>
              <div className="mt-0.5 truncate text-base font-extrabold">
                {draft.project.trim() || 'Untitled Project'}{' '}
                {draft.customer.trim() ? `— ${draft.customer.trim()}` : ''}
              </div>
              <div className="mt-0.5 text-xs font-mono-num" style={{ color: palette.textMuted }}>
                {draft.rooms.length} room{draft.rooms.length === 1 ? '' : 's'} · Total{' '}
                <span className="font-extrabold" style={{ color: palette.accent }}>
                  {EstimatorEngine.formatMoney(takeoff.grandTotal, settings.currencySymbol)}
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

      {/* Primary Workflows: Estimates (Electric Blue) & Proposals (Construction Orange) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <ThdrCard className="thdr-top-card">
          <div className="flex items-start gap-3">
            <div
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-white"
              style={{
                backgroundColor: ColorHexCodec.hexWithAlpha(palette.primary, 0.25),
                border: `1.5px solid ${palette.brandHighlight}`,
              }}
            >
              <FilePlus2 className="h-6 w-6" style={{ color: palette.brandHighlight }} />
            </div>
            <div className="min-w-0 flex-1">
              <h2 className="text-lg font-extrabold font-display-thdr">Estimates</h2>
              <p className="mt-0.5 text-xs leading-relaxed" style={{ color: palette.textMuted }}>
                Build room-by-room Interior or Exterior estimates with automatic area
                takeoffs, Price Book rates, and instant printable PDFs.
              </p>
            </div>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2.5">
            <ThdrPrimaryButton onClick={() => startNewEstimate(null)}>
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
          <ThdrCard className="thdr-top-card">
            <div className="flex items-start gap-3">
              <div
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-white"
                style={{
                  backgroundColor: ColorHexCodec.hexWithAlpha(palette.accent, 0.22),
                  border: `1.5px solid ${palette.accent}`,
                }}
              >
                <Clock className="h-6 w-6" style={{ color: palette.accent }} />
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="text-lg font-extrabold font-display-thdr">Field Time Log</h2>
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
          <ThdrCard className="thdr-top-card">
            <div className="flex items-start gap-3">
              <div
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-white"
                style={{
                  backgroundColor: ColorHexCodec.hexWithAlpha(palette.accent, 0.22),
                  border: `1.5px solid ${palette.accent}`,
                }}
              >
                <FileCheck2 className="h-6 w-6" style={{ color: palette.accent }} />
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="text-lg font-extrabold font-display-thdr">Proposals</h2>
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
          <h2 className="text-base font-extrabold font-display-thdr">Workspace &amp; Field Tools</h2>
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
                  title: 'Google Forms & Docs',
                  subtitle:
                    'Create intake forms, convert form responses into estimates, and export estimates or proposals to Google Docs.',
                  icon: FileText,
                  route: 'google_workspace' as const,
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
                className="group flex items-start gap-3 rounded-xl border p-3.5 text-left transition-all hover:border-[#16A8FF] active:scale-[0.99] cursor-pointer"
                style={{
                  backgroundColor: ColorHexCodec.hexWithAlpha(palette.surfaceVariant, 0.86),
                  borderColor: palette.outline,
                }}
              >
                <div
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border transition-colors group-hover:border-[#16A8FF]"
                  style={{
                    backgroundColor: ColorHexCodec.hexWithAlpha(palette.primary, 0.22),
                    borderColor: palette.outline,
                    color: palette.brandHighlight,
                  }}
                >
                  <Icon className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-extrabold text-white">{tool.title}</div>
                  <div
                    className="mt-0.5 text-xs leading-relaxed"
                    style={{ color: palette.textMuted }}
                  >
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
