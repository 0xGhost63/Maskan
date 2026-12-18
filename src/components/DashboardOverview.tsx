import React, { useMemo } from 'react';
import {
  ArrowRight,
  Banknote,
  BedDouble,
  Box,
  ClipboardList,
  MessageSquare,
  ShieldCheck,
  Sparkles,
  UserCheck,
  Utensils,
  Wallet,
} from 'lucide-react';
import { LiquidButton } from '@/components/ui/liquid-glass-button';
import { usePhase1Firebase } from '../hooks/usePhase1Firebase';
import { usePhase3Housing } from '../hooks/usePhase3Housing';
import { usePhase4Billing } from '../hooks/usePhase4Billing';
import { usePhase5Mess } from '../hooks/usePhase5Mess';
import { usePhase6Requests } from '../hooks/usePhase6Requests';
import { usePhase7Finance } from '../hooks/usePhase7Finance';
import { getTodayKarachiIso, isInvoiceOverdue } from '../utils/billingMath';
import { computeFinanceReportFromLedger } from '../utils/financeMath';
import { formatPkrFromMinor } from '../utils/format';
import { reconcileDailyMessCounts } from '../utils/messMath';
import { Hostel3DModel } from './Hostel3DModel';
import { CommandResult } from '../hooks/useMaskanStore';

export type AppSection =
  | 'overview'
  | 'setup'
  | 'residents'
  | 'rooms'
  | 'billing'
  | 'mess'
  | 'requests'
  | 'finance'
  | 'ai_finance'
  | 'chat'
  | 'property'
  | 'safety'
  | 'platform'
  | 'docs';

interface DashboardOverviewProps {
  fb: ReturnType<typeof usePhase1Firebase>;
  housing: ReturnType<typeof usePhase3Housing>;
  billing: ReturnType<typeof usePhase4Billing>;
  mess: ReturnType<typeof usePhase5Mess>;
  reqStore: ReturnType<typeof usePhase6Requests>;
  finance: ReturnType<typeof usePhase7Finance>;
  onNavigate: (section: AppSection) => void;
  isDark?: boolean;
  devTesting?: boolean;
  onNotify?: (res: CommandResult) => void;
}

export const DashboardOverview: React.FC<DashboardOverviewProps> = ({
  fb,
  housing,
  billing,
  mess,
  reqStore,
  finance,
  onNavigate,
  isDark = false,
  devTesting = false,
  onNotify,
}) => {
  const todayIso = useMemo(() => getTodayKarachiIso(), []);

  const occupancy = useMemo(() => {
    const total = housing.beds.length;
    const occupied = housing.beds.filter((b) => b.status === 'occupied').length;
    const available = housing.beds.filter((b) => b.status === 'available').length;
    return { total, occupied, available };
  }, [housing.beds]);

  const billingKpis = useMemo(() => {
    let receivable = 0;
    let overdue = 0;
    for (const inv of billing.invoices) {
      if (inv.state === 'void') continue;
      receivable += Math.max(0, inv.totalMinor - inv.paidMinor);
      if (isInvoiceOverdue(inv, todayIso)) overdue += 1;
    }
    const pendingProofs = billing.payments.filter(
      (p) => p.state === 'submitted' || p.state === 'under_review',
    ).length;
    const depositHeld = billing.deposits.reduce((acc, d) => acc + d.heldMinor, 0);
    return { receivable, overdue, pendingProofs, depositHeld };
  }, [billing.invoices, billing.payments, billing.deposits, todayIso]);

  const messToday = useMemo(
    () => reconcileDailyMessCounts(mess.mealOrders, mess.todayDate),
    [mess.mealOrders, mess.todayDate],
  );

  const openRequestsCount = useMemo(
    () =>
      reqStore.requests.filter(
        (r) => r.status === 'submitted' || r.status === 'in_review' || r.status === 'assigned',
      ).length,
    [reqStore.requests],
  );

  const financeMetrics = useMemo(
    () => computeFinanceReportFromLedger(billing.ledger, 'all'),
    [billing.ledger],
  );

  const pendingRegistrations = useMemo(
    () => fb.registrations.filter((r) => r.state === 'pending' || r.state === 'needs_correction').length,
    [fb.registrations],
  );

  if (!fb.activeHostel) {
    return (
      <div className="mx-auto max-w-3xl rounded-2xl border border-border bg-card p-8 space-y-5">
        <div className="space-y-2">
          <h2 className="text-2xl font-bold tracking-tight">
            Welcome, {fb.user?.displayName || 'User'}
          </h2>
          <p className="text-sm text-muted-foreground">
            You are signed in, and your workspace is ready. Provision a new hostel as Owner or redeem an
            invitation code from your hostel administrator to get started.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <LiquidButton size="default" onClick={() => onNavigate('setup')} className="text-foreground">
            Set Up or Join Hostel <ArrowRight className="size-4" />
          </LiquidButton>
        </div>
      </div>
    );
  }

  const isStaffOnly = !fb.canReviewActiveHostel && fb.ownMemberRole === 'staff';
  const isStudent = !billing.canManageFinance && !mess.canScanMess && !reqStore.isReviewer;

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-card p-6">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-2xl font-bold tracking-tight">{fb.activeHostel.name}</h2>
            <span className="rounded-full bg-secondary px-2.5 py-0.5 text-xs font-medium text-secondary-foreground capitalize">
              {fb.ownMemberRole || 'member'} · {fb.ownMemberStatus || 'active'}
            </span>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            {fb.activeHostel.city} · {fb.activeHostel.currency} · {fb.activeHostel.timezone}
          </p>
          <p className="mt-2 max-w-2xl text-xs leading-relaxed text-muted-foreground">
            Live multi-tenant workspace unifying verified resident onboarding, bed occupancy locks, Safepay PKR billing,
            and interactive 3D maintenance tracking.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {fb.canReviewActiveHostel && (
            <LiquidButton size="sm" onClick={() => onNavigate('rooms')} className="text-foreground">
              Manage Rooms &amp; Beds <ArrowRight className="size-3.5" />
            </LiquidButton>
          )}
          {isStudent && (
            <LiquidButton size="sm" onClick={() => onNavigate('mess')} className="text-foreground">
              <Utensils className="size-3.5" /> Mess &amp; Dining
            </LiquidButton>
          )}
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {!isStaffOnly && (
          <button
            onClick={() => onNavigate('rooms')}
            className="group rounded-2xl border border-border bg-card p-5 text-left transition-all hover:shadow-md"
          >
            <div className="flex items-center justify-between text-muted-foreground">
              <span className="text-xs font-medium">Occupancy</span>
              <BedDouble className="size-4" />
            </div>
            <div className="mt-2 font-mono text-2xl font-bold tabular-nums">
              {occupancy.occupied} / {occupancy.total}
            </div>
            <div className="mt-1 text-xs text-muted-foreground">
              {occupancy.available} available bed(s)
            </div>
          </button>
        )}

        {!isStaffOnly && (
          <button
            onClick={() => onNavigate('billing')}
            className="group rounded-2xl border border-border bg-card p-5 text-left transition-all hover:shadow-md"
          >
            <div className="flex items-center justify-between text-muted-foreground">
              <span className="text-xs font-medium">
                {billing.canManageFinance ? 'Rent Receivable' : 'My Balance Due'}
              </span>
              <Banknote className="size-4" />
            </div>
            <div className="mt-2 font-mono text-2xl font-bold tabular-nums">
              {formatPkrFromMinor(billingKpis.receivable)}
            </div>
            <div className="mt-1 text-xs text-muted-foreground">
              {billing.canManageFinance
                ? `${billingKpis.pendingProofs} proof(s) to verify · ${billingKpis.overdue} overdue`
                : `Deposit held: ${formatPkrFromMinor(billingKpis.depositHeld)}`}
            </div>
          </button>
        )}

        <button
          onClick={() => onNavigate('mess')}
          className="group rounded-2xl border border-border bg-card p-5 text-left transition-all hover:shadow-md"
        >
          <div className="flex items-center justify-between text-muted-foreground">
            <span className="text-xs font-medium">Today&apos;s Mess</span>
            <Utensils className="size-4" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold tabular-nums">
            {messToday.readyUnserved} ready
          </div>
          <div className="mt-1 text-xs text-muted-foreground">
            {messToday.servedRedeemed} served · {messToday.awaitingPayment} unpaid
          </div>
        </button>

        <button
          onClick={() => onNavigate('requests')}
          className="group rounded-2xl border border-border bg-card p-5 text-left transition-all hover:shadow-md"
        >
          <div className="flex items-center justify-between text-muted-foreground">
            <span className="text-xs font-medium">
              {reqStore.isStaff ? 'Assigned Tasks' : 'Open Requests'}
            </span>
            <ClipboardList className="size-4" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold tabular-nums">{openRequestsCount}</div>
          <div className="mt-1 text-xs text-muted-foreground">
            {reqStore.notifications.filter((n) => !n.read).length} unread inbox notice(s)
          </div>
        </button>
      </div>

      {/* Role-Specific Quick Action Cards */}
      {fb.canReviewActiveHostel && (
        <div className="rounded-2xl border border-border bg-card/85 p-5 backdrop-blur-md">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-bold tracking-tight text-foreground">
                3D Hostel Blueprint &amp; Live Room Badges
              </h3>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Orbit across floors, inspect active room requests, resolve tickets, or customize building geometry.
              </p>
            </div>
            <button
              onClick={() => onNavigate('property')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-foreground hover:underline"
            >
              Full Property Controls <ArrowRight className="size-3.5" />
            </button>
          </div>
          <Hostel3DModel
            isDark={isDark}
            hostelName={fb.activeHostel.name}
            rooms={housing.rooms.map((rm) => {
              const roomBeds = housing.beds.filter((b) => b.roomId === rm.id);
              const occ = roomBeds.filter((b) => b.status === 'occupied').length;
              return {
                id: rm.id,
                number: rm.number,
                floor: rm.floor,
                summary: `${occ}/${roomBeds.length} beds occupied · ${formatPkrFromMinor(rm.baseRateMinor)}/mo`,
              };
            })}
            requests={reqStore.requests.map((r) => ({
              id: r.id,
              roomId: r.roomId,
              title: r.title,
              status: r.status,
              confidential: r.confidential,
            }))}
            allowSimulation={devTesting}
            onResolveLiveRequest={(reqId) => {
              const targetReq = reqStore.requests.find((r) => r.id === reqId);
              void reqStore
                .transitionRequest({
                  requestId: reqId,
                  expectedVersion: targetReq?.version ?? 1,
                  toStatus: 'resolved',
                  reason: 'Resolved from 3D Admin Inspector',
                })
                .then((res) => onNotify?.(res));
            }}
          />
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {fb.canReviewActiveHostel && (
          <div className="rounded-2xl border border-border bg-card p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <UserCheck className="size-5" />
              </div>
              <span className="font-mono text-xs text-muted-foreground">
                {pendingRegistrations} pending
              </span>
            </div>
            <h3 className="text-base font-bold">Resident Verification Queue</h3>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Review student onboarding submissions, CNIC format checks, and guardian profiles before room
              assignment.
            </p>
            <button
              onClick={() => onNavigate('residents')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-foreground hover:underline"
            >
              Open Residents &amp; Verification <ArrowRight className="size-3.5" />
            </button>
          </div>
        )}

        {finance.isFinance && (
          <div className="rounded-2xl border border-border bg-card p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <Wallet className="size-5" />
              </div>
              <span className="font-mono text-xs text-muted-foreground">
                {finance.staffList.filter((s) => s.status === 'active').length} active staff
              </span>
            </div>
            <h3 className="text-base font-bold">Accrual Profit &amp; Payroll</h3>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Operating Profit: <strong className="font-mono">{formatPkrFromMinor(financeMetrics.operatingProfitMinor)}</strong>{' '}
              · Cash Net Flow: <strong className="font-mono">{formatPkrFromMinor(financeMetrics.cashNetFlowMinor)}</strong>.
            </p>
            <button
              onClick={() => onNavigate('finance')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-foreground hover:underline"
            >
              Open Staff &amp; Finance <ArrowRight className="size-3.5" />
            </button>
          </div>
        )}

        {isStudent && (
          <div className="rounded-2xl border border-border bg-card p-5 space-y-3">
            <div className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <ShieldCheck className="size-5" />
            </div>
            <h3 className="text-base font-bold">Onboarding &amp; Profile</h3>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Manage your verification status, consent records, and roommate directory opt-in preference.
            </p>
            <button
              onClick={() => onNavigate('residents')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-foreground hover:underline"
            >
              View Onboarding Profile <ArrowRight className="size-3.5" />
            </button>
          </div>
        )}

        <div className="rounded-2xl border border-border bg-card p-5 space-y-3">
          <div className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <ClipboardList className="size-5" />
          </div>
          <h3 className="text-base font-bold">Requests, Rules &amp; Notices</h3>
          <p className="text-xs leading-relaxed text-muted-foreground">
            Submit or review leave, guest, cleaning, and confidential requests, plus acknowledge hostel rules.
          </p>
          <button
            onClick={() => onNavigate('requests')}
            className="inline-flex items-center gap-1 text-xs font-semibold text-foreground hover:underline"
          >
            Open Requests &amp; Notices <ArrowRight className="size-3.5" />
          </button>
        </div>

        {(finance.isFinance || fb.isPlatformAdmin) && (
          <div className="rounded-2xl border border-border bg-card p-5 space-y-3">
            <div className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Sparkles className="size-5" />
            </div>
            <h3 className="text-base font-bold">AI Financial Advisor</h3>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Opt-in, ledger-verified financial observations &amp; cost-saving suggestions without PII or ledger mutation.
            </p>
            <button
              onClick={() => onNavigate('ai_finance')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-foreground hover:underline"
            >
              Open AI Advisor <ArrowRight className="size-3.5" />
            </button>
          </div>
        )}

        {fb.ownMemberStatus === 'active' && (
          <div className="rounded-2xl border border-border bg-card p-5 space-y-3">
            <div className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <MessageSquare className="size-5" />
            </div>
            <h3 className="text-base font-bold">Hostel Community Chat</h3>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Opt-in 1:1 and group conversations scoped within your hostel with block &amp; report protections.
            </p>
            <button
              onClick={() => onNavigate('chat')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-foreground hover:underline"
            >
              Open Hostel Chat <ArrowRight className="size-3.5" />
            </button>
          </div>
        )}

        {fb.ownMemberStatus === 'active' && (
          <div className="rounded-2xl border border-border bg-card p-5 space-y-3">
            <div className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Box className="size-5" />
            </div>
            <h3 className="text-base font-bold">3D Hostel Property Map</h3>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Interactive whole-hostel 3D floor &amp; room view with 2D fallback and role-scoped room alert indicators.
            </p>
            <button
              onClick={() => onNavigate('property')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-foreground hover:underline"
            >
              Open 3D Property View <ArrowRight className="size-3.5" />
            </button>
          </div>
        )}

        {fb.ownMemberStatus === 'active' && (
          <div className="rounded-2xl border border-border bg-card p-5 space-y-3">
            <div className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <ShieldCheck className="size-5" />
            </div>
            <h3 className="text-base font-bold">Voluntary Safety Check-In</h3>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Opt-in curfew return confirmation with leave suppression and zero continuous GPS tracking.
            </p>
            <button
              onClick={() => onNavigate('safety')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-foreground hover:underline"
            >
              Open Safety Check-Ins <ArrowRight className="size-3.5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
