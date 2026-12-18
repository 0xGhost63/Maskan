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
import { LiquidButton } from '@/components/ui/liquid-glass-button';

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
  const [hostelCity, setHostelCity] = useState('Lahore');
  const [hostelAddress, setHostelAddress] = useState('');
  const [hostelCategory, setHostelCategory] = useState<'boys' | 'girls' | 'coed'>('boys');
  const [floorsCount, setFloorsCount] = useState(3);
  const [roomsPerFloor, setRoomsPerFloor] = useState(4);
  const [monthlyRentPkr, setMonthlyRentPkr] = useState(15000);
  const [depositPkr, setDepositPkr] = useState(10000);
  const [monthlyMessPkr, setMonthlyMessPkr] = useState(6500);
  const [dailyMessPkr, setDailyMessPkr] = useState(300);
  const [curfewTime, setCurfewTime] = useState('23:00');
  const [adminName, setAdminName] = useState(fb.user?.displayName || '');
  const [adminEmail, setAdminEmail] = useState(fb.user?.email || '');
  const [adminPhone, setAdminPhone] = useState('+923');
  const [payoutAccount, setPayoutAccount] = useState('');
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
      <div className="rounded-xl border border-border bg-card/90 p-8 text-center text-sm text-muted-foreground">
        Initializing Firebase Authentication...
      </div>
    );
  }

  if (!fb.user) {
    return (
      <div className="mx-auto max-w-2xl rounded-2xl border border-border bg-card/90 p-8 text-center shadow-sm">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-700">
          <Shield className="h-6 w-6" />
        </div>
        <h2 className="mt-4 text-xl font-bold text-foreground">Hostel Setup &amp; Access</h2>
        <p className="mt-2 text-sm text-muted-foreground">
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
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border bg-card/90 p-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-500/15 font-semibold text-emerald-700 dark:text-emerald-300">
            {(fb.user.displayName || 'U').slice(0, 1).toUpperCase()}
          </div>
          <div>
            <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
              <span>{fb.user.displayName || 'Authenticated User'}</span>
              {fb.isPlatformAdmin && (
                <span className="rounded-full bg-indigo-500/15 px-2 py-0.5 text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 dark:text-indigo-300">
                  Platform Admin
                </span>
              )}
            </div>
            <div className="text-xs text-muted-foreground">
              {fb.user.email} · UID: <code>{fb.user.uid}</code>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-3">
          {fb.hostelRefs.length > 0 && (
            <select
              value={fb.selectedHostelId}
              onChange={(e) => fb.setSelectedHostelId(e.target.value)}
              className="rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-foreground"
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
            className="inline-flex items-center gap-1.5 rounded-lg bg-secondary px-3 py-1.5 text-xs font-medium text-foreground/90 hover:bg-secondary"
          >
            <LogOut className="h-3.5 w-3.5" /> Sign Out
          </button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-border bg-card/90 p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Building2 className="h-4 w-4 text-emerald-700" />
            <h3 className="text-base font-semibold text-foreground">Admin &amp; Hostel Registration Form</h3>
          </div>
          <p className="text-xs text-muted-foreground">
            Provide administrator and hostel profile details to provision a live multi-tenant hostel in Firestore.
          </p>
          <div className="grid gap-2.5 sm:grid-cols-2">
            <input
              value={adminName}
              onChange={(e) => setAdminName(e.target.value)}
              placeholder="Admin Full Name"
              className="rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground"
            />
            <input
              type="email"
              value={adminEmail}
              onChange={(e) => setAdminEmail(e.target.value)}
              placeholder="Admin Email"
              className="rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground"
            />
            <input
              value={adminPhone}
              onChange={(e) => setAdminPhone(e.target.value)}
              placeholder="Admin Phone (+923...)"
              className="rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground"
            />
            <input
              value={payoutAccount}
              onChange={(e) => setPayoutAccount(e.target.value)}
              placeholder="Payout IBAN / Wallet"
              className="rounded-lg border border-border bg-background px-3 py-2 font-mono text-xs text-foreground"
            />
            <input
              value={hostelName}
              onChange={(e) => setHostelName(e.target.value)}
              placeholder="Hostel Name *"
              className="rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground"
            />
            <input
              value={hostelCity}
              onChange={(e) => setHostelCity(e.target.value)}
              placeholder="City (e.g. Lahore) *"
              className="rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground"
            />
            <input
              value={hostelAddress}
              onChange={(e) => setHostelAddress(e.target.value)}
              placeholder="Full Street Address"
              className="rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground sm:col-span-2"
            />
            <select
              value={hostelCategory}
              onChange={(e) => setHostelCategory(e.target.value as 'boys' | 'girls' | 'coed')}
              className="rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground"
            >
              <option value="boys">Boys Hostel</option>
              <option value="girls">Girls Hostel</option>
              <option value="coed">Co-ed Hostel</option>
            </select>
            <input
              type="time"
              value={curfewTime}
              onChange={(e) => setCurfewTime(e.target.value)}
              aria-label="Curfew time"
              className="rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground"
            />
            <label className="space-y-1 text-[11px] text-muted-foreground">
              <span>Floors ({floorsCount})</span>
              <input
                type="number"
                min={1}
                max={6}
                value={floorsCount}
                onChange={(e) => setFloorsCount(Math.max(1, Math.min(6, Number(e.target.value) || 1)))}
                className="w-full rounded-lg border border-border bg-background px-3 py-1.5 font-mono text-xs text-foreground"
              />
            </label>
            <label className="space-y-1 text-[11px] text-muted-foreground">
              <span>Rooms / Floor ({roomsPerFloor})</span>
              <input
                type="number"
                min={1}
                max={10}
                value={roomsPerFloor}
                onChange={(e) => setRoomsPerFloor(Math.max(1, Math.min(10, Number(e.target.value) || 1)))}
                className="w-full rounded-lg border border-border bg-background px-3 py-1.5 font-mono text-xs text-foreground"
              />
            </label>
            <label className="space-y-1 text-[11px] text-muted-foreground">
              <span>Base Monthly Rent (PKR)</span>
              <input
                type="number"
                min={1000}
                value={monthlyRentPkr}
                onChange={(e) => setMonthlyRentPkr(Number(e.target.value) || 0)}
                className="w-full rounded-lg border border-border bg-background px-3 py-1.5 font-mono text-xs text-foreground"
              />
            </label>
            <label className="space-y-1 text-[11px] text-muted-foreground">
              <span>Security Deposit (PKR)</span>
              <input
                type="number"
                min={0}
                value={depositPkr}
                onChange={(e) => setDepositPkr(Number(e.target.value) || 0)}
                className="w-full rounded-lg border border-border bg-background px-3 py-1.5 font-mono text-xs text-foreground"
              />
            </label>
            <label className="space-y-1 text-[11px] text-muted-foreground">
              <span>Monthly Mess Plan (PKR)</span>
              <input
                type="number"
                min={0}
                value={monthlyMessPkr}
                onChange={(e) => setMonthlyMessPkr(Number(e.target.value) || 0)}
                className="w-full rounded-lg border border-border bg-background px-3 py-1.5 font-mono text-xs text-foreground"
              />
            </label>
            <label className="space-y-1 text-[11px] text-muted-foreground">
              <span>Daily Meal Rate (PKR)</span>
              <input
                type="number"
                min={0}
                value={dailyMessPkr}
                onChange={(e) => setDailyMessPkr(Number(e.target.value) || 0)}
                className="w-full rounded-lg border border-border bg-background px-3 py-1.5 font-mono text-xs text-foreground"
              />
            </label>
          </div>
          <LiquidButton
            size="sm"
            onClick={async () => {
              const res = await fb.provisionHostel(hostelName, hostelCity, {
                address: hostelAddress,
                category: hostelCategory,
                floorsCount,
                totalRoomsCapacity: floorsCount * roomsPerFloor,
                monthlyRentRateMinor: monthlyRentPkr * 100,
                securityDepositMinor: depositPkr * 100,
                monthlyMessRateMinor: monthlyMessPkr * 100,
                dailyMessRateMinor: dailyMessPkr * 100,
                curfewTime,
                adminName,
                adminEmail,
                adminPhone,
                payoutAccount,
              });
              onNotify(res);
              if (res.ok) {
                setHostelName('');
                setHostelAddress('');
              }
            }}
            className="text-foreground"
          >
            Register Hostel &amp; Admin
          </LiquidButton>
        </div>

        <div className="rounded-xl border border-border bg-card/90 p-5 space-y-4">
          <div className="flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-foreground/90" />
            <h3 className="text-base font-semibold text-foreground">Redeem Hostel Invite</h3>
          </div>
          <p className="text-xs text-muted-foreground">
            Users invited by email redeem their one-time token to create a pending student membership.
          </p>
          <div className="grid gap-2 sm:grid-cols-3">
            <input
              value={joinHostelId}
              onChange={(e) => setJoinHostelId(e.target.value)}
              placeholder="Hostel ID (hst_...)"
              className="rounded-lg border border-border px-3 py-2 text-xs font-mono"
            />
            <input
              value={joinInviteId}
              onChange={(e) => setJoinInviteId(e.target.value)}
              placeholder="Invite ID (inv_...)"
              className="rounded-lg border border-border px-3 py-2 text-xs font-mono"
            />
            <LiquidButton
              size="sm"
              onClick={async () => {
                const res = await fb.redeemInvite(joinHostelId, joinInviteId);
                onNotify(res);
              }}
              className="text-foreground"
            >
              Redeem Invite
            </LiquidButton>
          </div>
        </div>
      </div>

      {fb.activeHostel && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-500/10 p-4">
            <div>
              <div className="text-sm font-bold text-foreground">
                Active Tenant: {fb.activeHostel.name} ({fb.activeHostel.city})
              </div>
              <div className="text-xs font-mono text-muted-foreground">
                ID: {fb.activeHostel.id} · Status: {fb.activeHostel.status.toUpperCase()} · {fb.activeHostel.currency} /{' '}
                {fb.activeHostel.timezone}
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                onClick={onGoToPhase2}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-emerald-800"
              >
                <UserCheck className="h-3.5 w-3.5" /> Open Resident Onboarding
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
            <div className="rounded-xl border border-border bg-card/90 p-5 space-y-4">
              <div className="flex items-center gap-2">
                <UserPlus className="h-4 w-4 text-emerald-700" />
                <h3 className="text-base font-semibold text-foreground">Invites &amp; Memberships</h3>
              </div>
              <div className="flex flex-wrap gap-2">
                <input
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  placeholder="Recipient Gmail address"
                  className="flex-1 rounded-lg border border-border px-3 py-1.5 text-xs"
                />
                <select
                  value={inviteRole}
                  onChange={(e) => setInviteRole(e.target.value as 'student' | 'manager' | 'accountant' | 'staff')}
                  className="rounded-lg border border-border px-2.5 py-1.5 text-xs"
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
                <div className="font-semibold text-foreground/90">Members ({fb.members.length})</div>
                {fb.members.map((m) => (
                  <div key={m.uid} className="flex justify-between rounded bg-muted/45 px-3 py-2">
                    <span>
                      {m.displayName} ({m.role})
                    </span>
                    <span className="font-medium text-emerald-700">{m.status}</span>
                  </div>
                ))}
                {fb.invites.length > 0 && (
                  <>
                    <div className="pt-2 font-semibold text-foreground/90">Invites ({fb.invites.length})</div>
                    {fb.invites.map((inv) => (
                      <div key={inv.id} className="flex justify-between rounded bg-muted/45 px-3 py-2">
                        <span>
                          <code>{inv.id}</code> → {inv.intendedEmail} ({inv.role})
                        </span>
                        <span className="font-medium text-foreground/90">{inv.status}</span>
                      </div>
                    ))}
                  </>
                )}
              </div>
            </div>

            <div className="rounded-xl border border-border bg-card/90 p-5 space-y-4">
              <div className="flex items-center gap-2">
                <FileUp className="h-4 w-4 text-foreground/90" />
                <h3 className="text-base font-semibold text-foreground">Private Document Upload Intents</h3>
              </div>
              <div className="flex flex-wrap gap-2">
                <select
                  value={uploadPurpose}
                  onChange={(e) =>
                    setUploadPurpose(
                      e.target.value as 'avatar' | 'cnic_review' | 'payment_proof' | 'property_photo',
                    )
                  }
                  className="rounded-lg border border-border px-2.5 py-1.5 text-xs"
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
                  className="rounded-lg border border-border px-2.5 py-1.5 text-xs"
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
                  className="rounded-lg bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground"
                >
                  Create Intent
                </button>
              </div>
              <div className="space-y-1.5 text-xs">
                {fb.uploadIntents.map((u) => (
                  <div key={u.id} className="rounded bg-muted/45 px-3 py-2 font-mono text-[11px] text-foreground/90">
                    {u.purpose} · {u.contentType} · {u.expectedPath} ({u.status})
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-border bg-card/90 p-5 space-y-3">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-foreground/90" />
              <h3 className="text-base font-semibold text-foreground">Immutable Tenant Audit Trail</h3>
            </div>
            {fb.tenantAudit.length === 0 ? (
              <p className="text-xs text-muted-foreground">No tenant audit events visible for your role.</p>
            ) : (
              <div className="space-y-1.5 text-xs">
                {fb.tenantAudit.map((a) => (
                  <div key={a.id} className="flex justify-between rounded bg-muted/45 px-3 py-2 font-mono">
                    <span>{a.action}</span>
                    <span className="text-emerald-700">{a.outcome}</span>
                  </div>
                ))}
              </div>
            )}

            {fb.isPlatformAdmin && (
              <div className="border-t border-border pt-4 space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-indigo-600 dark:text-indigo-400 dark:text-indigo-300">
                  <ShieldAlert className="h-3.5 w-3.5" /> Platform Audit &amp; Tenants ({fb.allPlatformHostels.length})
                </div>
                {fb.platformAudit.map((pa) => (
                  <div key={pa.id} className="flex justify-between rounded bg-indigo-500/10 px-3 py-1.5 font-mono text-[11px]">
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
