import React, { useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  HardHat,
  Mail,
  Pencil,
  Search,
  Shield,
  Smartphone,
  Trash2,
  UserCog,
  UserPlus,
  X,
} from 'lucide-react';
import { useCloudPlatform } from '../../context/CloudPlatformContext';
import { useEstimator } from '../../context/EstimatorContext';
import {
  EmailDeliveryStatus,
  TenantInviteRecord,
  TenantMemberRecord,
  TenantMemberRole,
  UserMembershipSummary,
} from '../../types/cloudModels';
import { ConfirmActionDialog } from '../../components/CommonComponents';

export const OwnerUserEditPanel: React.FC = () => {
  const {
    user,
    isPlatformOwner,
    tenants,
    activeTenantId,
    activeTenant,
    switchActiveTenant,
    tenantMembers,
    tenantInvites,
    allUserMemberships,
    inviteTenantMember,
    updateTenantMember,
    updateTenantInvite,
    toggleTenantMemberActive,
    revokeTenantMember,
    cancelTenantInvite,
    deleteUserAccountRecord,
    launchFieldAppVariant,
    buildStandaloneFieldUrl,
  } = useCloudPlatform();
  const { showSnackbar } = useEstimator();

  // Add / Invite New User Form
  const [newEmail, setNewEmail] = useState('');
  const [newName, setNewName] = useState('');
  const [newRole, setNewRole] = useState<TenantMemberRole>('contractor_field');
  const [inviting, setInviting] = useState(false);
  const [lastInviteResult, setLastInviteResult] = useState<{
    email: string;
    emailDeliveryStatus: EmailDeliveryStatus;
    inviteUrl: string;
    mailtoUrl: string;
  } | null>(null);

  // Inline Member Edit State
  const [editingMemberUid, setEditingMemberUid] = useState<string | null>(null);
  const [editMemberName, setEditMemberName] = useState('');
  const [editMemberRole, setEditMemberRole] = useState<TenantMemberRole>('contractor_field');
  const [editMemberActive, setEditMemberActive] = useState(true);
  const [savingMember, setSavingMember] = useState(false);

  // Inline Invite Edit State
  const [editingInviteId, setEditingInviteId] = useState<string | null>(null);
  const [editInviteName, setEditInviteName] = useState('');
  const [editInviteRole, setEditInviteRole] = useState<TenantMemberRole>('contractor_field');
  const [savingInvite, setSavingInvite] = useState(false);

  // Platform-wide Directory Search & Deletion Confirmation States
  const [directorySearch, setDirectorySearch] = useState('');
  const [pendingRevokeMember, setPendingRevokeMember] = useState<TenantMemberRecord | null>(null);
  const [pendingDeleteInvite, setPendingDeleteInvite] = useState<TenantInviteRecord | null>(null);
  const [pendingDeleteGlobalUser, setPendingDeleteGlobalUser] =
    useState<UserMembershipSummary | null>(null);

  const pendingInvites = tenantInvites.filter((inv) => inv.status === 'pending');
  const activeSeatsCount = tenantMembers.filter((m) => m.active).length;

  const filteredDirectory = useMemo(() => {
    const q = directorySearch.trim().toLowerCase();
    if (!q) return allUserMemberships;
    return allUserMemberships.filter(
      (u) =>
        u.email.toLowerCase().includes(q) ||
        u.uid.toLowerCase().includes(q) ||
        u.tenantIds.some((tid) => tid.toLowerCase().includes(q))
    );
  }, [allUserMemberships, directorySearch]);

  const startEditMember = (m: TenantMemberRecord) => {
    setEditingMemberUid(m.uid);
    setEditMemberName(m.displayName || '');
    setEditMemberRole(m.role);
    setEditMemberActive(m.active);
  };

  const handleSaveMember = async (memberUid: string) => {
    setSavingMember(true);
    try {
      await updateTenantMember(activeTenantId, memberUid, {
        displayName: editMemberName.trim() || 'Team Member',
        role: editMemberRole,
        active: editMemberActive,
      });
      setEditingMemberUid(null);
      showSnackbar('Updated user profile and role permissions');
    } catch (err) {
      showSnackbar(err instanceof Error ? err.message : 'Unable to update user.');
    } finally {
      setSavingMember(false);
    }
  };

  const startEditInvite = (inv: TenantInviteRecord) => {
    setEditingInviteId(inv.id);
    setEditInviteName(inv.displayName || '');
    setEditInviteRole(inv.role);
  };

  const handleSaveInvite = async (inviteId: string) => {
    setSavingInvite(true);
    try {
      await updateTenantInvite(activeTenantId, inviteId, {
        displayName: editInviteName.trim(),
        role: editInviteRole,
      });
      setEditingInviteId(null);
      showSnackbar('Updated pending invitation');
    } catch (err) {
      showSnackbar(err instanceof Error ? err.message : 'Unable to update invitation.');
    } finally {
      setSavingInvite(false);
    }
  };

  const handleInviteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = newEmail.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      showSnackbar('Enter a valid Google account email address.');
      return;
    }
    setInviting(true);
    try {
      const res = await inviteTenantMember(activeTenantId, {
        email: cleanEmail,
        displayName: newName.trim() || cleanEmail.split('@')[0],
        role: newRole,
      });
      setLastInviteResult({
        email: cleanEmail,
        emailDeliveryStatus: res.emailDeliveryStatus,
        inviteUrl: res.inviteUrl,
        mailtoUrl: res.mailtoUrl,
      });
      setNewEmail('');
      setNewName('');
      showSnackbar(
        res.emailDeliveryStatus === 'sent'
          ? `Invited ${cleanEmail} & dispatched registration email`
          : `Invited ${cleanEmail} to ${activeTenant.companyName} as ${
              newRole === 'contractor_admin' ? 'Contractor Admin' : 'Employee Light (Field Crew)'
            }`
      );
    } catch (err) {
      showSnackbar(err instanceof Error ? err.message : 'Unable to add user invite.');
    } finally {
      setInviting(false);
    }
  };

  const copyInstallLink = async (role: TenantMemberRole) => {
    try {
      const url =
        role === 'contractor_field'
          ? buildStandaloneFieldUrl(activeTenant.slug)
          : `${window.location.origin}/?tenant=${encodeURIComponent(activeTenant.slug)}&mode=admin`;
      await navigator.clipboard.writeText(url);
      showSnackbar(
        role === 'contractor_field'
          ? 'Copied Employee Light Field App install link'
          : 'Copied Contractor Admin login link'
      );
    } catch {
      showSnackbar('Could not copy link');
    }
  };

  const glassCardCls =
    'rounded-2xl bg-[#10284B]/72 backdrop-blur-md border border-sky-200/25 p-5 sm:p-6 shadow-lg';
  const inputCls =
    'w-full rounded-xl border border-sky-200/30 bg-[#08172E]/60 px-3 py-2 text-xs text-white placeholder:text-sky-100/50 focus:outline-none focus:border-[#0078FF]/55';

  return (
    <div className="space-y-5">
      {/* Subscriber Selector + Field App Preview Buttons */}
      <div className={`${glassCardCls} flex flex-wrap items-center justify-between gap-4`}>
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-[#4DA3FF] text-[11px] font-extrabold uppercase tracking-[0.18em]">
            <UserCog className="h-3.5 w-3.5" />
            <span>User Edit &amp; Role Governance</span>
          </div>
          <h2 className="text-base sm:text-lg font-black text-white">
            Editing Users for {activeTenant.companyName}
          </h2>
          <p className="text-xs text-sky-100/75 font-mono">
            {activeSeatsCount} / {activeTenant.seatLimit} active seats · {pendingInvites.length}{' '}
            pending invite{pendingInvites.length === 1 ? '' : 's'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={activeTenantId}
            onChange={(e) => {
              switchActiveTenant(e.target.value);
              setEditingMemberUid(null);
              setEditingInviteId(null);
            }}
            className="rounded-xl border border-sky-200/25 bg-[#08172E]/75 px-3.5 py-2 text-xs font-extrabold text-white cursor-pointer"
          >
            {tenants.map((t) => (
              <option key={t.id} value={t.id} className="bg-[#08172E]">
                {t.companyName} ({t.slug})
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => launchFieldAppVariant('full', activeTenant.slug, false)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#0078FF] hover:bg-[#0078FF] text-white text-xs font-bold cursor-pointer"
          >
            <Smartphone className="h-3.5 w-3.5" />
            Full Field App
          </button>

          <button
            type="button"
            onClick={() => launchFieldAppVariant('employee_light', activeTenant.slug, false)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-sky-300/35 bg-sky-900/50 hover:bg-sky-800/70 text-sky-100 text-xs font-bold cursor-pointer"
          >
            <HardHat className="h-3.5 w-3.5" />
            Employee Light
          </button>
        </div>
      </div>

      {/* Add / Invite User Form */}
      <form onSubmit={(e) => void handleInviteSubmit(e)} className={`${glassCardCls} space-y-3`}>
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-extrabold text-white">
            Add / Invite User to {activeTenant.companyName}
          </h3>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => void copyInstallLink('contractor_field')}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-sky-200/25 hover:bg-white/10 text-[11px] font-bold text-sky-100 cursor-pointer"
            >
              <Copy className="h-3 w-3 text-[#4DA3FF]" />
              Crew Link
            </button>
            <button
              type="button"
              onClick={() => void copyInstallLink('contractor_admin')}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-sky-200/25 hover:bg-white/10 text-[11px] font-bold text-sky-100 cursor-pointer"
            >
              <Copy className="h-3 w-3 text-sky-300" />
              Admin Link
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
          <div className="sm:col-span-4">
            <input
              type="email"
              required
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              placeholder="user@gmail.com *"
              className={inputCls}
            />
          </div>
          <div className="sm:col-span-3">
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Display Name"
              className={inputCls}
            />
          </div>
          <div className="sm:col-span-3">
            <select
              value={newRole}
              onChange={(e) => setNewRole(e.target.value as TenantMemberRole)}
              className={inputCls}
            >
              <option value="contractor_field" className="bg-[#08172E]">
                Employee Light (Field Crew)
              </option>
              <option value="contractor_admin" className="bg-[#08172E]">
                Contractor Admin (Full)
              </option>
            </select>
          </div>
          <div className="sm:col-span-2">
            <button
              type="submit"
              disabled={inviting}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#0078FF] hover:bg-[#0078FF] disabled:opacity-50 text-white text-xs font-extrabold cursor-pointer"
            >
              <UserPlus className="h-3.5 w-3.5" />
              {inviting ? 'Adding...' : 'Add User'}
            </button>
          </div>
        </div>
        {lastInviteResult && (
          <div className="rounded-xl border border-emerald-400/40 bg-emerald-950/35 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <div className="space-y-0.5 min-w-0">
              <div className="font-extrabold text-emerald-200">
                {lastInviteResult.emailDeliveryStatus === 'sent'
                  ? `Registration email dispatched to ${lastInviteResult.email}`
                  : `Invite logged in-app for ${lastInviteResult.email}`}
              </div>
              <div className="text-sky-100/80 font-mono truncate">{lastInviteResult.inviteUrl}</div>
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

      {/* Active Workspace Members — Inline User Edit Section */}
      <div className={`${glassCardCls} p-0 overflow-hidden`}>
        <div className="px-5 py-3.5 border-b border-sky-200/20 flex items-center justify-between">
          <h3 className="text-xs font-extrabold uppercase tracking-wider text-sky-100">
            Workspace Users ({tenantMembers.length})
          </h3>
          <span className="text-[11px] text-sky-200/70">
            Click Edit on any user to update name, role tier, or active seat status
          </span>
        </div>

        {tenantMembers.length === 0 ? (
          <div className="p-8 text-center text-xs text-sky-100/75">
            No claimed member accounts yet for {activeTenant.companyName}. Add a user above; their
            profile activates automatically when they sign in with Google.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-sky-200/20 bg-[#08172E]/50 text-[10px] font-bold uppercase tracking-wider text-sky-200/75">
                  <th className="py-2.5 px-4">User &amp; Email</th>
                  <th className="py-2.5 px-3">Role / App Version</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-4 text-right">Edit &amp; Access</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sky-200/15">
                {tenantMembers.map((m) => {
                  const isEditing = editingMemberUid === m.uid;
                  return (
                    <tr key={m.uid} className="hover:bg-white/5">
                      <td className="py-3 px-4">
                        {isEditing ? (
                          <div className="space-y-1">
                            <input
                              type="text"
                              value={editMemberName}
                              onChange={(e) => setEditMemberName(e.target.value)}
                              className="w-full max-w-[220px] rounded-lg border border-[#0078FF]/60 bg-[#08172E] px-2.5 py-1 text-xs font-bold text-white"
                              placeholder="Display name"
                            />
                            <div className="text-[11px] font-mono text-sky-200/70">{m.email}</div>
                          </div>
                        ) : (
                          <>
                            <div className="font-extrabold text-white">
                              {m.displayName || m.email}
                            </div>
                            <div className="text-[11px] font-mono text-sky-200/70">{m.email}</div>
                          </>
                        )}
                      </td>

                      <td className="py-3 px-3">
                        {isEditing ? (
                          <select
                            value={editMemberRole}
                            onChange={(e) => setEditMemberRole(e.target.value as TenantMemberRole)}
                            className="rounded-lg border border-[#0078FF]/60 bg-[#08172E] px-2.5 py-1 text-xs font-bold text-white cursor-pointer"
                          >
                            <option value="contractor_field" className="bg-[#08172E]">
                              Employee Light (Field Crew)
                            </option>
                            <option value="contractor_admin" className="bg-[#08172E]">
                              Contractor Admin (Full)
                            </option>
                          </select>
                        ) : (
                          <span
                            className={`inline-flex items-center gap-1 font-bold ${
                              m.role === 'contractor_admin' ? 'text-[#4DA3FF]' : 'text-sky-300'
                            }`}
                          >
                            {m.role === 'contractor_admin' ? (
                              <>
                                <Shield className="h-3.5 w-3.5" /> Contractor Admin (Full)
                              </>
                            ) : (
                              <>
                                <HardHat className="h-3.5 w-3.5" /> Employee Light (Crew)
                              </>
                            )}
                          </span>
                        )}
                      </td>

                      <td className="py-3 px-3">
                        {isEditing ? (
                          <label className="inline-flex items-center gap-2 text-xs font-bold text-white cursor-pointer">
                            <input
                              type="checkbox"
                              checked={editMemberActive}
                              onChange={(e) => setEditMemberActive(e.target.checked)}
                              className="accent-[#0078FF] h-4 w-4"
                            />
                            {editMemberActive ? 'Active' : 'Paused'}
                          </label>
                        ) : (
                          <span
                            className={`font-bold ${
                              m.active ? 'text-[#4DA3FF]' : 'text-[#4DA3FF]'
                            }`}
                          >
                            {m.active ? 'Active' : 'Paused'}
                          </span>
                        )}
                      </td>

                      <td className="py-3 px-4 text-right whitespace-nowrap space-x-1.5">
                        {isEditing ? (
                          <>
                            <button
                              type="button"
                              disabled={savingMember}
                              onClick={() => void handleSaveMember(m.uid)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#0078FF] hover:bg-[#0078FF] text-white text-[11px] font-bold cursor-pointer"
                            >
                              <Check className="h-3 w-3" />
                              {savingMember ? 'Saving...' : 'Save'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingMemberUid(null)}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-sky-200/25 hover:bg-white/10 text-sky-100 text-[11px] font-bold cursor-pointer"
                            >
                              <X className="h-3 w-3" />
                              Cancel
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => startEditMember(m)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-sky-200/25 hover:bg-white/10 text-[11px] font-bold text-white cursor-pointer"
                            >
                              <Pencil className="h-3 w-3 text-[#4DA3FF]" />
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => void toggleTenantMemberActive(activeTenantId, m.uid)}
                              className="px-2.5 py-1 rounded-lg border border-sky-200/25 hover:bg-white/10 text-[11px] font-bold text-sky-100 cursor-pointer"
                            >
                              {m.active ? 'Pause' : 'Approve / Activate'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setPendingRevokeMember(m)}
                              className="p-1.5 rounded-lg text-sky-200/70 hover:text-[#E6E6E6] hover:bg-[#08172E]/90 cursor-pointer align-middle"
                              title="Delete user from this workspace"
                            >
                              <Trash2 className="h-3.5 w-3.5 inline" />
                            </button>
                          </>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Pending & Claimed Invitations (Editable before claim) */}
      {tenantInvites.length > 0 && (
        <div className={`${glassCardCls} p-0 overflow-hidden`}>
          <div className="px-5 py-3.5 border-b border-sky-200/20 text-xs font-extrabold uppercase tracking-wider text-sky-100">
            Workspace Invitations ({pendingInvites.length} pending · {tenantInvites.length} total)
          </div>
          <div className="divide-y divide-sky-200/15">
            {tenantInvites.map((inv) => {
              const isEditing = editingInviteId === inv.id;
              return (
                <div
                  key={inv.id}
                  className="px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Mail className="h-3.5 w-3.5 text-sky-300 shrink-0" />
                      <span className="font-mono font-bold text-white">{inv.email}</span>
                      {!isEditing && inv.displayName && (
                        <span className="text-sky-200/75">· {inv.displayName}</span>
                      )}
                    </div>

                    {isEditing ? (
                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        <input
                          type="text"
                          value={editInviteName}
                          onChange={(e) => setEditInviteName(e.target.value)}
                          placeholder="Display name"
                          className="rounded-lg border border-[#0078FF]/60 bg-[#08172E] px-2.5 py-1 text-xs text-white"
                        />
                        <select
                          value={editInviteRole}
                          onChange={(e) => setEditInviteRole(e.target.value as TenantMemberRole)}
                          className="rounded-lg border border-[#0078FF]/60 bg-[#08172E] px-2.5 py-1 text-xs font-bold text-white cursor-pointer"
                        >
                          <option value="contractor_field" className="bg-[#08172E]">
                            Employee Light (Field Crew)
                          </option>
                          <option value="contractor_admin" className="bg-[#08172E]">
                            Contractor Admin (Full)
                          </option>
                        </select>
                      </div>
                    ) : (
                      <div className="mt-0.5 text-[11px] text-sky-200/75">
                        {inv.role === 'contractor_admin'
                          ? 'Contractor Admin (Full)'
                          : 'Employee Light (Field Crew)'}{' '}
                        ·{' '}
                        {inv.status === 'claimed' ? (
                          <span className="text-[#4DA3FF] font-bold inline-flex items-center gap-1">
                            <CheckCircle2 className="h-3 w-3" /> Claimed
                          </span>
                        ) : (
                          <span className="text-[#4DA3FF] font-bold">Pending Google Sign-In</span>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {isEditing ? (
                      <>
                        <button
                          type="button"
                          disabled={savingInvite}
                          onClick={() => void handleSaveInvite(inv.id)}
                          className="px-2.5 py-1 rounded-lg bg-[#0078FF] hover:bg-[#0078FF] text-white text-[11px] font-bold cursor-pointer"
                        >
                          {savingInvite ? 'Saving...' : 'Save'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingInviteId(null)}
                          className="px-2 py-1 rounded-lg border border-sky-200/25 hover:bg-white/10 text-sky-100 text-[11px] font-bold cursor-pointer"
                        >
                          Cancel
                        </button>
                      </>
                    ) : (
                      <>
                        {inv.status === 'pending' && (
                          <>
                            <button
                              type="button"
                              onClick={() => startEditInvite(inv)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-sky-200/25 hover:bg-white/10 text-[11px] font-bold text-white cursor-pointer"
                            >
                              <Pencil className="h-3 w-3 text-[#4DA3FF]" />
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => void copyInstallLink(inv.role)}
                              className="px-2.5 py-1 rounded-lg border border-sky-200/25 hover:bg-white/10 text-[11px] font-bold text-sky-100 cursor-pointer"
                            >
                              Copy Link
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          onClick={() => setPendingDeleteInvite(inv)}
                          className="p-1.5 rounded-lg text-sky-200/70 hover:text-[#E6E6E6] hover:bg-[#08172E]/90 cursor-pointer"
                          title="Delete invite"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Platform-Wide Registered Users Directory */}
      <div className={`${glassCardCls} p-0 overflow-hidden`}>
        <div className="px-5 py-3.5 border-b border-sky-200/20 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-sky-100">
              Platform-Wide Registered User Directory ({allUserMemberships.length})
            </h3>
            <p className="text-[11px] text-sky-200/70">
              Every verified user across all subscribers. Click any workspace badge to switch and
              edit that user.
            </p>
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="h-3.5 w-3.5 text-sky-200/60 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={directorySearch}
              onChange={(e) => setDirectorySearch(e.target.value)}
              placeholder="Search email or tenant..."
              className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-sky-200/25 bg-[#08172E]/65 text-xs text-white placeholder:text-sky-100/50 focus:outline-none focus:border-[#0078FF]/55"
            />
          </div>
        </div>

        {filteredDirectory.length === 0 ? (
          <div className="p-7 text-center text-xs text-sky-100/70">
            No registered cross-tenant users found matching your search.
          </div>
        ) : (
          <div className="divide-y divide-sky-200/15">
            {filteredDirectory.map((u) => (
              <div
                key={u.uid}
                className="px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs hover:bg-white/5"
              >
                <div className="min-w-0">
                  <div className="font-mono font-bold text-white truncate">{u.email}</div>
                  <div className="text-[10px] font-mono text-sky-200/60">UID: {u.uid}</div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {u.tenantIds.map((tid) => {
                    const tName = tenants.find((t) => t.id === tid)?.companyName || tid;
                    const role = u.rolesByTenant[tid];
                    return (
                      <button
                        key={tid}
                        type="button"
                        onClick={() => switchActiveTenant(tid)}
                        className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold cursor-pointer ${
                          tid === activeTenantId
                            ? 'border-[#0078FF]/55 bg-[#0078FF]/25 text-[#4DA3FF]'
                            : 'border-sky-200/25 bg-[#08172E]/65 text-sky-100 hover:bg-white/10'
                        }`}
                      >
                        {tName} · {role === 'contractor_admin' ? 'Admin' : 'Light Crew'}
                      </button>
                    );
                  })}
                  {isPlatformOwner && u.uid !== user?.uid && (
                    <button
                      type="button"
                      onClick={() => setPendingDeleteGlobalUser(u)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-sky-200/25 bg-[#08172E]/85 hover:bg-[#10284B] text-[11px] font-bold text-[#E6E6E6] cursor-pointer"
                      title="Delete user across all workspaces"
                    >
                      <Trash2 className="h-3 w-3" />
                      Delete User
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {pendingRevokeMember && (
        <ConfirmActionDialog
          title={`Remove "${pendingRevokeMember.displayName || pendingRevokeMember.email}"?`}
          message={`Revoke ${pendingRevokeMember.email}'s access to ${activeTenant.companyName}? You can re-invite them anytime.`}
          confirmText="Remove User"
          danger
          onConfirm={async () => {
            const target = pendingRevokeMember;
            setPendingRevokeMember(null);
            try {
              await revokeTenantMember(activeTenantId, target.uid);
              showSnackbar(`Removed ${target.email} from ${activeTenant.companyName}`);
            } catch (err) {
              showSnackbar(err instanceof Error ? err.message : 'Unable to remove user.');
            }
          }}
          onDismiss={() => setPendingRevokeMember(null)}
        />
      )}

      {pendingDeleteInvite && (
        <ConfirmActionDialog
          title={`Delete Invitation for "${pendingDeleteInvite.email}"?`}
          message={`Cancel the invitation for ${pendingDeleteInvite.email} in ${activeTenant.companyName}?`}
          confirmText="Delete Invite"
          danger
          onConfirm={async () => {
            const target = pendingDeleteInvite;
            setPendingDeleteInvite(null);
            try {
              await cancelTenantInvite(activeTenantId, target.id);
              showSnackbar(`Deleted invite for ${target.email}`);
            } catch (err) {
              showSnackbar(err instanceof Error ? err.message : 'Unable to delete invite.');
            }
          }}
          onDismiss={() => setPendingDeleteInvite(null)}
        />
      )}

      {pendingDeleteGlobalUser && (
        <ConfirmActionDialog
          title={`Permanently Delete User "${pendingDeleteGlobalUser.email}"?`}
          message={`This immediately removes ${pendingDeleteGlobalUser.email} from all ${pendingDeleteGlobalUser.tenantIds.length} contractor workspace(s) and deletes their platform membership record.`}
          confirmText="Delete User Permanently"
          danger
          onConfirm={async () => {
            const target = pendingDeleteGlobalUser;
            setPendingDeleteGlobalUser(null);
            try {
              await deleteUserAccountRecord(target.uid);
              showSnackbar(`Permanently deleted user ${target.email} from all workspaces`);
            } catch (err) {
              showSnackbar(err instanceof Error ? err.message : 'Unable to delete user.');
            }
          }}
          onDismiss={() => setPendingDeleteGlobalUser(null)}
        />
      )}
    </div>
  );
};
