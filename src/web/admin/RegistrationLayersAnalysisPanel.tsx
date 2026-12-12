import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  HardHat,
  MessageSquare,
  RefreshCw,
  ShieldAlert,
  Smartphone,
  UserCog,
} from 'lucide-react';
import { useCloudPlatform } from '../../context/CloudPlatformContext';
import { useEstimator } from '../../context/EstimatorContext';
import {
  PlatformOwnerSection,
  RegistrationLayerHealth,
  RegistrationLayerReport,
} from '../../types/cloudModels';

interface RegistrationLayersAnalysisPanelProps {
  onJumpToUsers: (tenantId: string) => void;
  onJumpToComms: (tenantId: string) => void;
  onLaunchField: (tenantId: string, variant: 'full' | 'employee_light') => void;
  onNavigateSection: (section: PlatformOwnerSection) => void;
}

const HEALTH_STYLE: Record<
  RegistrationLayerHealth,
  { badge: string; bar: string; label: string; icon: React.FC<{ className?: string }> }
> = {
  healthy: {
    badge: 'text-emerald-300 border-emerald-400/35 bg-emerald-950/50',
    bar: 'bg-emerald-400',
    label: 'Healthy',
    icon: CheckCircle2,
  },
  warning: {
    badge: 'text-amber-200 border-amber-400/35 bg-amber-950/50',
    bar: 'bg-amber-400',
    label: 'Needs Review',
    icon: AlertTriangle,
  },
  critical: {
    badge: 'text-red-200 border-red-400/40 bg-red-950/55',
    bar: 'bg-red-400',
    label: 'Action Required',
    icon: ShieldAlert,
  },
};

export const RegistrationLayersAnalysisPanel: React.FC<RegistrationLayersAnalysisPanelProps> = ({
  onJumpToUsers,
  onJumpToComms,
  onLaunchField,
  onNavigateSection,
}) => {
  const { runRegistrationLayerAnalysis } = useCloudPlatform();
  const { showSnackbar } = useEstimator();
  const [report, setReport] = useState<RegistrationLayerReport | null>(null);
  const [running, setRunning] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const initialRanRef = useRef(false);

  const handleRunAnalysis = async (silent = false) => {
    setRunning(true);
    setErrorMsg(null);
    try {
      const next = await runRegistrationLayerAnalysis();
      setReport(next);
      if (!silent) {
        showSnackbar(`Registration layer analysis complete (${next.overallScore}% overall score)`);
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to complete registration layer analysis.'
      );
    } finally {
      setRunning(false);
    }
  };

  useEffect(() => {
    if (initialRanRef.current) return;
    initialRanRef.current = true;
    void handleRunAnalysis(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const glassCardCls =
    'rounded-2xl bg-[#10243E]/72 backdrop-blur-md border border-sky-200/25 p-5 sm:p-6 shadow-lg';

  return (
    <div className="space-y-5">
      {/* Header & Run Trigger */}
      <div className={`${glassCardCls} flex flex-wrap items-start justify-between gap-4`}>
        <div className="space-y-1 max-w-2xl">
          <div className="flex items-center gap-2 text-orange-300 text-[11px] font-extrabold uppercase tracking-[0.18em]">
            <Activity className="h-3.5 w-3.5" />
            <span>Live Multi-Tenant Registration Diagnostics</span>
          </div>
          <h2 className="text-lg sm:text-xl font-black text-white">
            5-Layer Registration &amp; Onboarding Analysis
          </h2>
          <p className="text-xs text-sky-100/75 leading-relaxed">
            Scans live Firestore collections across Tenant Provisioning, Custom Domain Bindings,
            Verified-Email Invite Funnels, Master Gate RBAC Seats, and Storefront / Communications
            readiness to highlight registration bottlenecks.
          </p>
        </div>

        <div className="flex flex-col items-end gap-1.5 shrink-0">
          <button
            type="button"
            disabled={running}
            onClick={() => void handleRunAnalysis(false)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-orange-500 hover:bg-orange-600 disabled:opacity-50 text-white text-xs font-extrabold cursor-pointer"
          >
            <RefreshCw className={`h-4 w-4 ${running ? 'animate-spin' : ''}`} />
            {running ? 'Analyzing Layers...' : 'Run Layer Analysis'}
          </button>
          {report && (
            <span className="text-[11px] font-mono text-sky-200/70">
              Last scanned: {report.analyzedAt}
            </span>
          )}
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-red-400/40 bg-red-950/55 px-4 py-3 text-xs font-semibold text-red-200">
          {errorMsg}
        </div>
      )}

      {!report && running ? (
        <div className={`${glassCardCls} py-12 text-center text-xs font-bold text-sky-100/80`}>
          Scanning registration layers across all subscribers...
        </div>
      ) : null}

      {report && (
        <>
          {/* Headline Summary Metrics */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className={glassCardCls}>
              <div className="text-[10px] font-bold uppercase tracking-wider text-sky-200/75">
                Overall Stack Health
              </div>
              <div className="mt-1.5 text-3xl font-black font-mono tabular-nums text-white">
                {report.overallScore}%
              </div>
              <div className="mt-1 text-[11px] text-sky-100/70">
                Across all 5 registration layers
              </div>
            </div>

            <div className={glassCardCls}>
              <div className="text-[10px] font-bold uppercase tracking-wider text-sky-200/75">
                Active Seats / Capacity
              </div>
              <div className="mt-1.5 text-3xl font-black font-mono tabular-nums text-white">
                {report.totalActiveSeats} / {report.totalSeatCapacity}
              </div>
              <div className="mt-1 text-[11px] text-sky-100/70">
                {report.totalUserMemberships} indexed user account
                {report.totalUserMemberships === 1 ? '' : 's'}
              </div>
            </div>

            <div className={glassCardCls}>
              <div className="text-[10px] font-bold uppercase tracking-wider text-sky-200/75">
                Invite Claim Funnel
              </div>
              <div className="mt-1.5 text-3xl font-black font-mono tabular-nums text-white">
                {report.inviteClaimRatePct}%
              </div>
              <div className="mt-1 text-[11px] text-sky-100/70">
                {report.totalClaimedInvites} claimed · {report.totalPendingInvites} pending
              </div>
            </div>

            <div className={glassCardCls}>
              <div className="text-[10px] font-bold uppercase tracking-wider text-sky-200/75">
                Domain Routing Health
              </div>
              <div className="mt-1.5 text-3xl font-black font-mono tabular-nums text-white">
                {report.boundDomainsCount}
              </div>
              <div className="mt-1 text-[11px] text-sky-100/70">
                {report.orphanDomainsCount} orphan route
                {report.orphanDomainsCount === 1 ? '' : 's'}
              </div>
            </div>
          </div>

          {/* 5 Layer Diagnostic Cards */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {report.layers.map((layer) => {
              const style = HEALTH_STYLE[layer.health];
              const Icon = style.icon;
              return (
                <div key={layer.id} className={`${glassCardCls} space-y-3`}>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="text-[10px] font-extrabold uppercase tracking-widest text-orange-300">
                        Layer {layer.layerNumber}
                      </div>
                      <h3 className="text-sm sm:text-base font-extrabold text-white mt-0.5">
                        {layer.title}
                      </h3>
                      <div className="text-[11px] font-mono text-sky-200/70">{layer.subtitle}</div>
                    </div>

                    <div className="text-right shrink-0">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] font-bold ${style.badge}`}
                      >
                        <Icon className="h-3.5 w-3.5" />
                        {style.label}
                      </span>
                      <div className="mt-1 font-mono text-xs font-extrabold text-white tabular-nums">
                        {layer.score}%
                      </div>
                    </div>
                  </div>

                  {/* Progress Bar */}
                  <div className="h-2 rounded-full bg-[#0B1630] overflow-hidden border border-sky-200/15">
                    <div
                      className={`h-full rounded-full transition-all ${style.bar}`}
                      style={{ width: `${Math.max(4, layer.score)}%` }}
                    />
                  </div>

                  <div className="text-xs font-bold text-sky-100">{layer.summary}</div>

                  <ul className="space-y-1.5 text-xs text-sky-100/80">
                    {layer.findings.map((finding, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-orange-400 shrink-0" />
                        <span>{finding}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}

            {/* Quick Remediation Card to Keep Grid Balanced (6th tile on 2-col desktop) */}
            <div className={`${glassCardCls} flex flex-col justify-between gap-4`}>
              <div className="space-y-2">
                <div className="text-[10px] font-extrabold uppercase tracking-widest text-sky-300">
                  Owner Action Shortcuts
                </div>
                <h3 className="text-sm sm:text-base font-extrabold text-white">
                  Resolve Registration Bottlenecks
                </h3>
                <p className="text-xs text-sky-100/75 leading-relaxed">
                  Jump directly into Domain Bindings, Subscriber Settings, User Access, or
                  Registration Communications to clear any warnings flagged above.
                </p>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => onNavigateSection('contractors')}
                  className="px-3 py-2 rounded-xl border border-sky-200/25 bg-[#0B1C32]/60 hover:bg-white/10 text-xs font-bold text-white cursor-pointer"
                >
                  Subscribers
                </button>
                <button
                  type="button"
                  onClick={() => onNavigateSection('domains')}
                  className="px-3 py-2 rounded-xl border border-sky-200/25 bg-[#0B1C32]/60 hover:bg-white/10 text-xs font-bold text-white cursor-pointer"
                >
                  Custom Domains
                </button>
                <button
                  type="button"
                  onClick={() => onNavigateSection('users')}
                  className="px-3 py-2 rounded-xl border border-sky-200/25 bg-[#0B1C32]/60 hover:bg-white/10 text-xs font-bold text-white cursor-pointer"
                >
                  Edit Users
                </button>
                <button
                  type="button"
                  onClick={() => onNavigateSection('communications')}
                  className="px-3 py-2 rounded-xl bg-orange-500 hover:bg-orange-600 text-xs font-bold text-white cursor-pointer"
                >
                  Open Comms
                </button>
              </div>
            </div>
          </div>

          {/* Per-Subscriber Registration Audit Table */}
          <div className={`${glassCardCls} p-0 overflow-hidden`}>
            <div className="px-5 py-4 border-b border-sky-200/20 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-extrabold text-white">
                  Per-Subscriber Registration Audit ({report.tenantAudits.length})
                </h3>
                <p className="text-[11px] text-sky-200/70">
                  Live seat counts, invite claims, domain binding status, and direct workspace
                  launchers.
                </p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-sky-200/20 bg-[#0B1C32]/50 text-[10px] font-bold uppercase tracking-wider text-sky-200/75">
                    <th className="py-3 px-4">Subscriber</th>
                    <th className="py-3 px-3">Readiness</th>
                    <th className="py-3 px-3">Seats &amp; Roles</th>
                    <th className="py-3 px-3">Invites</th>
                    <th className="py-3 px-3">Flags</th>
                    <th className="py-3 px-4 text-right">Quick Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-sky-200/15">
                  {report.tenantAudits.map((row) => (
                    <tr key={row.tenantId} className="hover:bg-white/5">
                      <td className="py-3 px-4">
                        <div className="font-extrabold text-white">{row.companyName}</div>
                        <div className="text-[11px] font-mono text-sky-200/70">
                          {row.primaryDomain || row.slug} · {row.licenseStatus}
                        </div>
                      </td>
                      <td className="py-3 px-3 font-mono tabular-nums">
                        <span
                          className={`font-extrabold ${
                            row.readinessScore >= 85
                              ? 'text-emerald-300'
                              : row.readinessScore >= 60
                                ? 'text-amber-300'
                                : 'text-red-300'
                          }`}
                        >
                          {row.readinessScore}%
                        </span>
                        <div className="text-[10px] text-sky-200/65">
                          {row.storefrontReady ? 'Storefront OK' : 'No Storefront'}
                        </div>
                      </td>
                      <td className="py-3 px-3 font-mono tabular-nums text-white">
                        <div>
                          {row.activeMembers}/{row.seatLimit} active
                        </div>
                        <div className="text-[10px] text-sky-200/70">
                          {row.adminCount} admin · {row.fieldCrewCount} crew
                        </div>
                      </td>
                      <td className="py-3 px-3 font-mono tabular-nums">
                        <div className="text-white">{row.claimedInvites} claimed</div>
                        <div
                          className={`text-[10px] ${
                            row.pendingInvites > 0 ? 'text-amber-300 font-bold' : 'text-sky-200/65'
                          }`}
                        >
                          {row.pendingInvites} pending
                        </div>
                      </td>
                      <td className="py-3 px-3 max-w-[240px]">
                        {row.issues.length === 0 ? (
                          <span className="text-emerald-300 font-bold">All layers green</span>
                        ) : (
                          <div className="space-y-0.5 text-[11px] text-amber-200">
                            {row.issues.map((iss, idx) => (
                              <div key={idx}>· {iss}</div>
                            ))}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap space-x-1.5">
                        <button
                          type="button"
                          onClick={() => onJumpToUsers(row.tenantId)}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-sky-200/25 hover:bg-white/10 text-[11px] font-bold text-sky-100 cursor-pointer"
                          title="Edit users for this subscriber"
                        >
                          <UserCog className="h-3 w-3" />
                          Users
                        </button>
                        <button
                          type="button"
                          onClick={() => onJumpToComms(row.tenantId)}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-sky-200/25 hover:bg-white/10 text-[11px] font-bold text-sky-100 cursor-pointer"
                          title="Message this subscriber"
                        >
                          <MessageSquare className="h-3 w-3" />
                          Comms{row.openComms > 0 ? ` (${row.openComms})` : ''}
                        </button>
                        <button
                          type="button"
                          onClick={() => onLaunchField(row.tenantId, 'full')}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-orange-500/85 hover:bg-orange-500 text-[11px] font-bold text-white cursor-pointer"
                          title="Launch Full Field App"
                        >
                          <Smartphone className="h-3 w-3" />
                          Full
                        </button>
                        <button
                          type="button"
                          onClick={() => onLaunchField(row.tenantId, 'employee_light')}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-sky-300/35 bg-sky-900/50 hover:bg-sky-800/70 text-[11px] font-bold text-sky-100 cursor-pointer"
                          title="Launch Employee Light Version"
                        >
                          <HardHat className="h-3 w-3" />
                          Light
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
