import React, { useState } from 'react';
import {
  Building2,
  CheckCircle2,
  FileUp,
  KeyRound,
  LogIn,
  LogOut,
  Shield,
  ShieldAlert,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import { signInWithGoogle, signOutUser } from '../firebase';
import { CommandResult } from '../hooks/useMaskanStore';
import { usePhase1Firebase } from '../hooks/usePhase1Firebase';

interface Phase1FirebaseConsoleProps {
  fb: ReturnType<typeof usePhase1Firebase>;
  onNotify: (res: CommandResult) => void;
  onGoToPhase2: () => void;
}

export const Phase1FirebaseConsole: React.FC<Phase1FirebaseConsoleProps> = ({
  fb,
  onNotify,
  onGoToPhase2,
}) => {
  const [hostelName, setHostelName] = useState('');
  const [hostelCity, setHostelCity] = useState('');
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<'student' | 'manager' | 'accountant' | 'staff'>('student');
  const [joinHostelId, setJoinHostelId] = useState('');
  const [joinInviteId, setJoinInviteId] = useState('');

  const [uploadPurpose, setUploadPurpose] = useState<'avatar' | 'cnic_review' | 'payment_proof' | 'property_photo'>('cnic_review');
  const [uploadType, setUploadType] = useState<'image/jpeg' | 'image/png' | 'application/pdf'>('image/jpeg');

  const handleAuth = async () => {
    try {
      await signInWithGoogle();
      onNotify({ ok: true, message: 'Signed in with Google.' });
    } catch (err) {
      onNotify({
        ok: false,
        message: err instanceof Error ? err.message : 'Google Sign-In failed.',
      });
    }
  };

  if (!fb.authReady) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
        Initializing Firebase Authentication...
      </div>
    );
  }

  if (!fb.user) {
    return (
      <div className="mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
          <Shield className="h-6 w-6" />
        </div>
        <h2 className="mt-4 text-xl font-bold text-slate-900">Phase 1 — Firebase Foundation</h2>
        <p className="mt-2 text-sm text-slate-600">
          Sign in with Google to interact with Maskan&apos;s live Firestore database and hardened multi-tenant security
          rules (tenant provisioning, memberships, expiring invites, file upload intents, and platform audit).
        </p>
        <button
          onClick={() => void handleAuth()}
          className="mt-6 inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-emerald-800"
        >
          <LogIn className="h-4 w-4" />
          Sign in with Google
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-100 font-semibold text-emerald-800">
            {(fb.user.displayName || 'U').slice(0, 1).toUpperCase()}
          </div>
          <div>
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <span>{fb.user.displayName || 'Authenticated User'}</span>
              {fb.isPlatformAdmin && (
                <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-[11px] font-semibold text-indigo-800">
                  Platform Admin
                </span>
              )}
            </div>
            <div className="text-xs text-slate-500">
              {fb.user.email} · UID: <code>{fb.user.uid}</code>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-3">
          {fb.hostelRefs.length > 0 && (
            <select
              value={fb.selectedHostelId}
              onChange={(e) => fb.setSelectedHostelId(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-900"
            >
              {fb.hostelRefs.map((ref) => (
                <option key={ref.hostelId} value={ref.hostelId}>
                  {ref.hostelName} ({ref.role} · {ref.status})
                </option>
              ))}
            </select>
          )}
          <button
            onClick={() => void signOutUser()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-200"
          >
            <LogOut className="h-3.5 w-3.5" /> Sign Out
          </button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Building2 className="h-4 w-4 text-emerald-700" />
            <h3 className="text-base font-semibold text-slate-900">Provision Hostel Tenant (Firestore Batch)</h3>
          </div>
          <p className="text-xs text-slate-500">
            Atomically writes <code>hostels/&#123;hid&#125;</code>, owner <code>members/&#123;uid&#125;</code>,{' '}
            <code>userHostels/&#123;uid&#125;/refs/&#123;hid&#125;</code>, and audit log.
          </p>
          <div className="grid gap-2 sm:grid-cols-3">
            <input
              value={hostelName}
              onChange={(e) => setHostelName(e.target.value)}
              placeholder="Hostel Name"
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
            <input
              value={hostelCity}
              onChange={(e) => setHostelCity(e.target.value)}
              placeholder="City (e.g. Lahore)"
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
            <button
              onClick={async () => {
                const res = await fb.provisionHostel(hostelName, hostelCity);
                onNotify(res);
                if (res.ok) {
                  setHostelName('');
                  setHostelCity('');
                }
              }}
              className="rounded-lg bg-emerald-700 px-3 py-2 text-xs font-medium text-white hover:bg-emerald-800"
            >
              Create Hostel
            </button>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
          <div className="flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-slate-700" />
            <h3 className="text-base font-semibold text-slate-900">Redeem Hostel Invite</h3>
          </div>
          <p className="text-xs text-slate-500">
            Users invited by email redeem their one-time token to create a pending student membership.
          </p>
          <div className="grid gap-2 sm:grid-cols-3">
            <input
              value={joinHostelId}
              onChange={(e) => setJoinHostelId(e.target.value)}
              placeholder="Hostel ID (hst_...)"
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono"
            />
            <input
              value={joinInviteId}
              onChange={(e) => setJoinInviteId(e.target.value)}
              placeholder="Invite ID (inv_...)"
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono"
            />
            <button
              onClick={async () => {
                const res = await fb.redeemInvite(joinHostelId, joinInviteId);
                onNotify(res);
              }}
              className="rounded-lg bg-slate-900 px-3 py-2 text-xs font-medium text-white hover:bg-slate-800"
            >
              Redeem Invite
            </button>
          </div>
        </div>
      </div>

      {fb.activeHostel && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50/40 p-4">
            <div>
              <div className="text-sm font-bold text-slate-900">
                Active Tenant: {fb.activeHostel.name} ({fb.activeHostel.city})
              </div>
              <div className="text-xs font-mono text-slate-600">
                ID: {fb.activeHostel.id} · Status: {fb.activeHostel.status.toUpperCase()} · {fb.activeHostel.currency} /{' '}
                {fb.activeHostel.timezone}
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                onClick={onGoToPhase2}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-emerald-800"
              >
                <UserCheck className="h-3.5 w-3.5" /> Open Phase 2 Onboarding
              </button>
              {fb.isPlatformAdmin && (
                <button
                  onClick={async () => {
                    const next = fb.activeHostel?.status === 'active' ? 'suspended' : 'active';
                    const res = await fb.toggleLiveHostelStatus(
                      fb.activeHostel!.id,
                      next,
                      next === 'suspended' ? 'COMPLIANCE_HOLD' : 'RESOLVED',
                    );
                    onNotify(res);
                  }}
                  className="rounded-lg bg-indigo-700 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-indigo-800"
                >
                  {fb.activeHostel.status === 'active' ? 'Platform: Suspend Tenant' : 'Platform: Resume Tenant'}
                </button>
              )}
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
              <div className="flex items-center gap-2">
                <UserPlus className="h-4 w-4 text-emerald-700" />
                <h3 className="text-base font-semibold text-slate-900">Invites &amp; Memberships</h3>
              </div>
              <div className="flex flex-wrap gap-2">
                <input
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  placeholder="Recipient Gmail address"
                  className="flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                />
                <select
                  value={inviteRole}
                  onChange={(e) => setInviteRole(e.target.value as 'student' | 'manager' | 'accountant' | 'staff')}
                  className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                >
                  <option value="student">Student</option>
                  <option value="manager">Manager</option>
                  <option value="accountant">Accountant</option>
                  <option value="staff">Staff</option>
                </select>
                <button
                  onClick={async () => {
                    const res = await fb.createInvite(fb.activeHostel!.id, inviteEmail, inviteRole);
                    onNotify(res);
                    if (res.ok) setInviteEmail('');
                  }}
                  className="rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-medium text-white"
                >
                  Send Invite
                </button>
              </div>
              <div className="space-y-2 text-xs">
                <div className="font-semibold text-slate-700">Members ({fb.members.length})</div>
                {fb.members.map((m) => (
                  <div key={m.uid} className="flex justify-between rounded bg-slate-50 px-3 py-2">
                    <span>
                      {m.displayName} ({m.role})
                    </span>
                    <span className="font-medium text-emerald-700">{m.status}</span>
                  </div>
                ))}
                {fb.invites.length > 0 && (
                  <>
                    <div className="pt-2 font-semibold text-slate-700">Invites ({fb.invites.length})</div>
                    {fb.invites.map((inv) => (
                      <div key={inv.id} className="flex justify-between rounded bg-slate-50 px-3 py-2">
                        <span>
                          <code>{inv.id}</code> → {inv.intendedEmail} ({inv.role})
                        </span>
                        <span className="font-medium text-slate-700">{inv.status}</span>
                      </div>
                    ))}
                  </>
                )}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
              <div className="flex items-center gap-2">
                <FileUp className="h-4 w-4 text-slate-700" />
                <h3 className="text-base font-semibold text-slate-900">Private Upload Intents (Phase 1F)</h3>
              </div>
              <div className="flex flex-wrap gap-2">
                <select
                  value={uploadPurpose}
                  onChange={(e) =>
                    setUploadPurpose(
                      e.target.value as 'avatar' | 'cnic_review' | 'payment_proof' | 'property_photo',
                    )
                  }
                  className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                >
                  <option value="cnic_review">CNIC Review</option>
                  <option value="avatar">Avatar</option>
                  <option value="payment_proof">Payment Proof</option>
                  <option value="property_photo">Property Photo</option>
                </select>
                <select
                  value={uploadType}
                  onChange={(e) =>
                    setUploadType(e.target.value as 'image/jpeg' | 'image/png' | 'application/pdf')
                  }
                  className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                >
                  <option value="image/jpeg">image/jpeg (5 MB max)</option>
                  <option value="image/png">image/png (5 MB max)</option>
                  <option value="application/pdf">application/pdf (10 MB max)</option>
                </select>
                <button
                  onClick={async () => {
                    const res = await fb.createUploadIntent(
                      fb.activeHostel!.id,
                      uploadPurpose,
                      uploadType,
                    );
                    onNotify(res);
                  }}
                  className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white"
                >
                  Create Intent
                </button>
              </div>
              <div className="space-y-1.5 text-xs">
                {fb.uploadIntents.map((u) => (
                  <div key={u.id} className="rounded bg-slate-50 px-3 py-2 font-mono text-[11px] text-slate-700">
                    {u.purpose} · {u.contentType} · {u.expectedPath} ({u.status})
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-slate-700" />
              <h3 className="text-base font-semibold text-slate-900">Immutable Tenant Audit Trail</h3>
            </div>
            {fb.tenantAudit.length === 0 ? (
              <p className="text-xs text-slate-500">No tenant audit events visible for your role.</p>
            ) : (
              <div className="space-y-1.5 text-xs">
                {fb.tenantAudit.map((a) => (
                  <div key={a.id} className="flex justify-between rounded bg-slate-50 px-3 py-2 font-mono">
                    <span>{a.action}</span>
                    <span className="text-emerald-700">{a.outcome}</span>
                  </div>
                ))}
              </div>
            )}

            {fb.isPlatformAdmin && (
              <div className="border-t border-slate-200 pt-4 space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-indigo-800">
                  <ShieldAlert className="h-3.5 w-3.5" /> Platform Audit &amp; Tenants ({fb.allPlatformHostels.length})
                </div>
                {fb.platformAudit.map((pa) => (
                  <div key={pa.id} className="flex justify-between rounded bg-indigo-50 px-3 py-1.5 font-mono text-[11px]">
                    <span>
                      {pa.action} ({pa.targetHostelId ?? 'global'})
                    </span>
                    <span>{pa.outcome}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
