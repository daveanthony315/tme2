import React, { useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Copy,
  Mail,
  Shield,
  ShieldAlert,
  Smartphone,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import { useCloudPlatform } from '../../context/CloudPlatformContext';
import { useEstimator } from '../../context/EstimatorContext';
import { EmailDeliveryStatus, TenantMemberRole } from '../../types/cloudModels';

interface TeamAccessPanelProps {
  /** Optional tenant override (used inside Platform Owner Console when inspecting another tenant) */
  tenantIdOverride?: string;
  companyNameOverride?: string;
  tenantSlugOverride?: string;
  seatLimitOverride?: number;
  variant?: 'glass' | 'admin';
}

export const TeamAccessPanel: React.FC<TeamAccessPanelProps> = ({
  tenantIdOverride,
  companyNameOverride,
  tenantSlugOverride,
  seatLimitOverride,
  variant = 'glass',
}) => {
  const {
    activeTenant,
    tenantMembers,
    tenantInvites,
    canManageTeam,
    inviteTenantMember,
    toggleTenantMemberActive,
    updateTenantMemberRole,
    revokeTenantMember,
    cancelTenantInvite,
    launchStandaloneFieldApp,
    buildStandaloneFieldUrl,
  } = useCloudPlatform();
  const { showSnackbar } = useEstimator();

  const targetTenantId = tenantIdOverride || activeTenant.id;
  const targetCompanyName = companyNameOverride || activeTenant.companyName;
  const targetSlug = tenantSlugOverride || activeTenant.slug;
  const seatLimit = seatLimitOverride ?? activeTenant.seatLimit ?? 10;

  const [email, setEmail] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [role, setRole] = useState<TenantMemberRole>('contractor_field');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lastInviteResult, setLastInviteResult] = useState<{
    email: string;
    role: TenantMemberRole;
    emailDeliveryStatus: EmailDeliveryStatus;
    inviteUrl: string;
    mailtoUrl: string;
  } | null>(null);

  const pendingInvites = tenantInvites.filter((inv) => inv.status === 'pending');
  const activeSeatsCount = tenantMembers.filter((m) => m.active).length;

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const cleanEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setErrorMsg('Enter a valid Google email address.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await inviteTenantMember(targetTenantId, {
        email: cleanEmail,
        displayName: displayName.trim() || cleanEmail.split('@')[0],
        role,
      });
      setLastInviteResult({
        email: cleanEmail,
        role,
        emailDeliveryStatus: res.emailDeliveryStatus,
        inviteUrl: res.inviteUrl,
        mailtoUrl: res.mailtoUrl,
      });
      setEmail('');
      setDisplayName('');
      showSnackbar(
        res.emailDeliveryStatus === 'sent'
          ? `Invitation & registration email sent to ${cleanEmail}`
          : `Invited ${cleanEmail} as ${
              role === 'contractor_admin' ? 'Contractor Admin' : 'Employee Light Field User'
            }`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to send invite right now.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyInviteLink = async (inviteRole: TenantMemberRole) => {
    try {
      const origin = window.location.origin;
      const url =
        inviteRole === 'contractor_field'
          ? buildStandaloneFieldUrl(targetSlug)
          : `${origin}/?tenant=${encodeURIComponent(targetSlug)}&mode=admin`;
      await navigator.clipboard.writeText(url);
      showSnackbar(
        inviteRole === 'contractor_field'
          ? 'Copied standalone Field App install & sign-in link'
          : 'Copied Contractor Admin sign-in link to clipboard'
      );
    } catch {
      showSnackbar('Could not copy sign-in link');
    }
  };

  const containerCls =
    variant === 'glass'
      ? 'rounded-2xl bg-[#10284B]/68 backdrop-blur-md border border-sky-200/25 p-5 sm:p-6 space-y-5 text-white shadow-lg'
      : 'bg-white border border-slate-200 rounded-xl p-6 space-y-5';

  const inputCls =
    'w-full rounded-xl border border-sky-200/30 bg-[#08172E]/55 px-3 py-2 text-xs text-white placeholder:text-sky-100/50 focus:outline-none focus:border-[#0078FF]/55';

  return (
    <section className={containerCls}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-[#4DA3FF] shrink-0" />
            <h3 className="text-sm sm:text-base font-extrabold text-white">
              Team Access &amp; Field User Permissions
            </h3>
          </div>
          <p className="mt-1 text-xs text-sky-100/75">
            {targetCompanyName} ·{' '}
            <span className="font-mono tabular-nums font-bold text-white">
              {activeSeatsCount} / {seatLimit}
            </span>{' '}
            active seats · {pendingInvites.length} pending invite
            {pendingInvites.length === 1 ? '' : 's'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => launchStandaloneFieldApp(targetSlug)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0078FF] hover:bg-[#0078FF] text-white text-xs font-bold cursor-pointer"
          >
            <Smartphone className="h-3.5 w-3.5" />
            Launch Standalone Field App
          </button>
          <button
            type="button"
            onClick={() => void handleCopyInviteLink('contractor_field')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-sky-200/25 bg-[#08172E]/55 hover:bg-[#10284B]/75 text-sky-100 text-xs font-bold cursor-pointer"
          >
            <Copy className="h-3.5 w-3.5 text-[#4DA3FF]" />
            Copy Crew Install Link
          </button>
        </div>
      </div>

      {/* Standalone Field App Launch & Subdomain Ready Strip */}
      <div className="rounded-xl border border-sky-200/20 bg-[#08172E]/50 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="space-y-0.5 min-w-0">
          <div className="font-extrabold text-sky-100 flex items-center gap-1.5">
            <Smartphone className="h-3.5 w-3.5 text-[#4DA3FF] shrink-0" />
            Standalone Field App Launch Ready
          </div>
          <p className="text-[11px] text-sky-100/75 leading-relaxed">
            Text the Crew Install Link to Android or iPhone devices — installing to the home screen
            or visiting{' '}
            <span className="font-mono text-white">
              tme.{(activeTenant.primaryDomain || 'thehousedrcny.com').replace(/^www\./i, '')}
            </span>{' '}
            opens directly into the Field App without showing the customer website.
          </p>
        </div>
      </div>

      {/* Role Capability Legend */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
        <div className="rounded-xl border border-sky-200/20 bg-[#08172E]/45 p-3.5">
          <div className="font-extrabold text-[#4DA3FF] flex items-center gap-1.5">
            <Shield className="h-3.5 w-3.5" />
            Contractor Admin
          </div>
          <p className="mt-1 text-[11px] text-sky-100/80 leading-relaxed">
            Full Web Admin Portal &amp; Field App access: Price Book pricing, storefront branding,
            leads, proposals, financials, expenses, time approvals, and team invites.
          </p>
        </div>
        <div className="rounded-xl border border-sky-200/20 bg-[#08172E]/45 p-3.5">
          <div className="font-extrabold text-sky-300 flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5" />
            Contractor Field User
          </div>
          <p className="mt-1 text-[11px] text-sky-100/80 leading-relaxed">
            Field App only: room/area measurements, estimates, material calculators, and own shift
            time logging. No Price Book edits, financials, profit margins, or Admin Portal.
          </p>
        </div>
      </div>

      {/* Invite Form */}
      {canManageTeam ? (
        <form
          onSubmit={(e) => void handleInvite(e)}
          className="rounded-xl border border-sky-200/20 bg-[#08172E]/40 p-4 space-y-3"
        >
          <div className="text-xs font-extrabold text-white">
            Invite Team Member by Google Account Email
          </div>
          {errorMsg && (
            <div className="rounded-lg border border-[#4DA3FF]/40 bg-[#08172E]/90 px-3 py-2 text-xs text-[#E6E6E6] font-semibold">
              {errorMsg}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
            <div className="sm:col-span-4">
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="teammate@gmail.com *"
                className={inputCls}
              />
            </div>
            <div className="sm:col-span-3">
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Full name (optional)"
                className={inputCls}
              />
            </div>
            <div className="sm:col-span-3">
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as TenantMemberRole)}
                className={inputCls}
              >
                <option value="contractor_field" className="bg-[#08172E] text-white">
                  Contractor Field User
                </option>
                <option value="contractor_admin" className="bg-[#08172E] text-white">
                  Contractor Admin
                </option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <button
                type="submit"
                disabled={submitting}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#0078FF] hover:bg-[#0078FF] disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
              >
                <UserPlus className="h-3.5 w-3.5" />
                {submitting ? 'Adding...' : 'Invite'}
              </button>
            </div>
          </div>
          <p className="text-[11px] text-sky-100/65">
            When the invited user signs in with that verified Google email on your workspace link,
            their role activates automatically and Employees stay locked to Employee Light Field App.
          </p>
          {lastInviteResult && (
            <div className="rounded-xl border border-emerald-400/40 bg-emerald-950/35 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <div className="space-y-0.5 min-w-0">
                <div className="font-extrabold text-emerald-200">
                  {lastInviteResult.emailDeliveryStatus === 'sent'
                    ? `Registration email delivered to ${lastInviteResult.email}`
                    : `Invite queued & logged for ${lastInviteResult.email}`}
                </div>
                <div className="text-sky-100/80 font-mono truncate">
                  {lastInviteResult.inviteUrl}
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={async () => {
                    await navigator.clipboard.writeText(lastInviteResult.inviteUrl);
                    showSnackbar('Copied direct onboarding link');
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#0078FF] text-white font-bold cursor-pointer"
                >
                  <Copy className="h-3 w-3" />
                  Copy Link
                </button>
                {lastInviteResult.emailDeliveryStatus !== 'sent' && (
                  <a
                    href={lastInviteResult.mailtoUrl}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-sky-200/30 text-sky-100 font-bold"
                  >
                    <Mail className="h-3 w-3" />
                    Email App
                  </a>
                )}
              </div>
            </div>
          )}
        </form>
      ) : (
        <div className="rounded-xl border border-[#0078FF]/30 bg-[#08172E]/85 p-3.5 text-xs text-[#4DA3FF] flex items-center gap-2">
          <ShieldAlert className="h-4 w-4 shrink-0" />
          Sign in as a Contractor Admin or Platform Owner to manage team access.
        </div>
      )}

      {/* Active Members Table */}
      <div className="space-y-2">
        <div className="text-[11px] font-bold uppercase tracking-wider text-sky-200/75">
          Active Workspace Members ({tenantMembers.length})
        </div>
        {tenantMembers.length === 0 ? (
          <div className="rounded-xl border border-sky-200/20 bg-[#08172E]/35 p-5 text-center text-xs text-sky-100/70">
            No additional contractor members have claimed access yet. Invite your first crew member
            or office admin above.
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-sky-200/20 bg-[#08172E]/35">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-sky-200/20 text-[10px] font-bold uppercase tracking-wider text-sky-200/75">
                  <th className="py-2.5 px-3.5">Member</th>
                  <th className="py-2.5 px-3">Role</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sky-200/15">
                {tenantMembers.map((m) => (
                  <tr key={m.uid} className="hover:bg-white/5">
                    <td className="py-2.5 px-3.5">
                      <div className="font-bold text-white">{m.displayName || m.email}</div>
                      <div className="text-[11px] text-sky-200/70 font-mono">{m.email}</div>
                    </td>
                    <td className="py-2.5 px-3">
                      <select
                        value={m.role}
                        disabled={!canManageTeam}
                        onChange={(e) =>
                          void updateTenantMemberRole(
                            targetTenantId,
                            m.uid,
                            e.target.value as TenantMemberRole
                          )
                        }
                        className="rounded-lg border border-sky-200/25 bg-[#08172E]/70 px-2.5 py-1 text-xs font-semibold text-white cursor-pointer"
                      >
                        <option value="contractor_field" className="bg-[#08172E]">
                          Field User
                        </option>
                        <option value="contractor_admin" className="bg-[#08172E]">
                          Contractor Admin
                        </option>
                      </select>
                    </td>
                    <td className="py-2.5 px-3">
                      <span
                        className={`text-xs font-bold ${
                          m.active ? 'text-[#4DA3FF]' : 'text-[#4DA3FF]'
                        }`}
                      >
                        {m.active ? 'Active' : 'Paused'}
                      </span>
                      {m.createdAtLabel && (
                        <span className="text-[11px] text-sky-200/60 tabular-nums">
                          {' '}
                          · {m.createdAtLabel}
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-3.5 text-right whitespace-nowrap space-x-2">
                      {canManageTeam && (
                        <>
                          <button
                            type="button"
                            onClick={() => void toggleTenantMemberActive(targetTenantId, m.uid)}
                            className="px-2.5 py-1 rounded-lg border border-sky-200/25 hover:bg-white/10 text-[11px] font-bold text-sky-100 cursor-pointer"
                          >
                            {m.active ? 'Pause' : 'Reactivate'}
                          </button>
                          <button
                            type="button"
                            onClick={() => void revokeTenantMember(targetTenantId, m.uid)}
                            title="Revoke access"
                            className="p-1.5 rounded-lg text-sky-200/70 hover:text-[#E6E6E6] hover:bg-[#08172E]/90 cursor-pointer align-middle"
                          >
                            <Trash2 className="h-3.5 w-3.5 inline" />
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Pending Invites */}
      {tenantInvites.length > 0 && (
        <div className="space-y-2">
          <div className="text-[11px] font-bold uppercase tracking-wider text-sky-200/75">
            Invitations ({pendingInvites.length} pending)
          </div>
          <div className="divide-y divide-sky-200/15 rounded-xl border border-sky-200/20 bg-[#08172E]/35">
            {tenantInvites.map((inv) => (
              <div
                key={inv.id}
                className="px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <Mail className="h-3.5 w-3.5 text-sky-300 shrink-0" />
                    <span className="font-bold text-white truncate">{inv.email}</span>
                    {inv.displayName && (
                      <span className="text-sky-200/70">· {inv.displayName}</span>
                    )}
                  </div>
                  <div className="mt-0.5 text-[11px] text-sky-200/70">
                    {inv.role === 'contractor_admin' ? 'Contractor Admin' : 'Field User'} ·{' '}
                    {inv.status === 'claimed' ? (
                      <span className="text-[#4DA3FF] font-bold inline-flex items-center gap-1">
                        <CheckCircle2 className="h-3 w-3" /> Claimed
                      </span>
                    ) : (
                      <span className="text-[#4DA3FF] font-bold">Pending Google Sign-In</span>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {inv.status === 'pending' && (
                    <button
                      type="button"
                      onClick={() => void handleCopyInviteLink(inv.role)}
                      className="px-2.5 py-1 rounded-lg border border-sky-200/25 hover:bg-white/10 text-[11px] font-bold text-sky-100 cursor-pointer"
                    >
                      Copy Link
                    </button>
                  )}
                  {canManageTeam && (
                    <button
                      type="button"
                      onClick={() => void cancelTenantInvite(targetTenantId, inv.id)}
                      className="p-1.5 rounded-lg text-sky-200/70 hover:text-[#E6E6E6] hover:bg-[#08172E]/90 cursor-pointer"
                      title="Remove invite"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
};
