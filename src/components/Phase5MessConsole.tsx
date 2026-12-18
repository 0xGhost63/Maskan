import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Clock,
  CreditCard,
  LogIn,
  RefreshCw,
  ScanLine,
  Settings2,
  ShieldAlert,
  Trash2,
  Utensils,
  XCircle,
} from 'lucide-react';
import { signInWithGoogle } from '../firebase';
import { CommandResult } from '../hooks/useMaskanStore';
import { usePhase1Firebase } from '../hooks/usePhase1Firebase';
import { usePhase5Mess } from '../hooks/usePhase5Mess';
import { formatPkrFromMinor } from '../utils/format';
import {
  MealSlot,
  reconcileDailyMessCounts,
  SLOT_WINDOWS_KARACHI,
} from '../utils/messMath';
import { SafepayGatewayTarget } from '../utils/safepayClient';
import { QrCodeBadge } from './QrCodeBadge';
import { LiquidButton } from '@/components/ui/liquid-glass-button';

interface Phase5MessConsoleProps {
  fb: ReturnType<typeof usePhase1Firebase>;
  mess: ReturnType<typeof usePhase5Mess>;
  onNotify: (res: CommandResult) => void;
  onGoToPhase1: () => void;
  onGoToPhase2: () => void;
  onGoToPhase4: () => void;
  onOpenSafepay?: (target: SafepayGatewayTarget) => void;
}

const ALL_SLOTS: MealSlot[] = ['breakfast', 'lunch', 'dinner'];

export const Phase5MessConsole: React.FC<Phase5MessConsoleProps> = ({
  fb,
  mess,
  onNotify,
  onGoToPhase1,
  onGoToPhase2,
  onGoToPhase4,
  onOpenSafepay,
}) => {
  const [submitting, setSubmitting] = useState(false);

  // Date selection
  const [selectedDate, setSelectedDate] = useState(mess.todayDate);

  // Plan editor state
  const [showPlanForm, setShowPlanForm] = useState(false);
  const [planId, setPlanId] = useState('plan_monthly_full');
  const [planName, setPlanName] = useState('Full 3-Meal Monthly Mess');
  const [planType, setPlanType] = useState<'monthly' | 'daily'>('monthly');
  const [planRatePkr, setPlanRatePkr] = useState('6500');
  const [planSlots, setPlanSlots] = useState<MealSlot[]>(['breakfast', 'lunch', 'dinner']);
  const [planCutoffMin, setPlanCutoffMin] = useState('60');
  const [planCapacity, setPlanCapacity] = useState('150');
  const [menuBreakfast, setMenuBreakfast] = useState('Paratha, Omelette, Chai');
  const [menuLunch, setMenuLunch] = useState('Dal Chawal / Seasonal Sabzi');
  const [menuDinner, setMenuDinner] = useState('Chicken Karahi / Roti / Raita');
  const [planCancelRule, setPlanCancelRule] = useState(
    'Cancel before cutoff for full refund/credit; no refund after cutoff.',
  );

  // Subscription request dates (Student)
  const [subStartDate, setSubStartDate] = useState(mess.todayDate);
  const [subEndDate, setSubEndDate] = useState(() => {
    const d = new Date();
    d.setUTCDate(d.getUTCDate() + 30);
    return d.toISOString().slice(0, 10);
  });

  // QR Scanner & Fallback
  const [qrInput, setQrInput] = useState('');
  const [fallbackOrderId, setFallbackOrderId] = useState<string | null>(null);
  const [fallbackNote, setFallbackNote] = useState('');

  const runAction = async (fn: () => Promise<CommandResult>, onSuccess?: () => void) => {
    setSubmitting(true);
    try {
      const res = await fn();
      onNotify(res);
      if (res.ok && onSuccess) onSuccess();
    } catch (err) {
      onNotify({
        ok: false,
        message: err instanceof Error ? err.message : 'Mess command failed.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const monthlyPlans = useMemo(
    () => mess.plans.filter((p) => p.type === 'monthly' && p.active),
    [mess.plans],
  );
  const dailyPlan = useMemo(
    () => mess.plans.find((p) => p.type === 'daily' && p.active) ?? null,
    [mess.plans],
  );

  const dailyStats = useMemo(
    () => reconcileDailyMessCounts(mess.mealOrders, selectedDate),
    [mess.mealOrders, selectedDate],
  );

  const dateOrders = useMemo(
    () => mess.mealOrders.filter((o) => o.localDate === selectedDate),
    [mess.mealOrders, selectedDate],
  );

  const activeSubscribersCount = useMemo(
    () => mess.subscriptions.filter((s) => s.state === 'active').length,
    [mess.subscriptions],
  );

  const toggleSlot = (slot: MealSlot) => {
    setPlanSlots((prev) =>
      prev.includes(slot) ? (prev.length > 1 ? prev.filter((s) => s !== slot) : prev) : [...prev, slot],
    );
  };

  const loadPresetPlan = (kind: 'monthly' | 'daily') => {
    if (kind === 'monthly') {
      setPlanId('plan_monthly_full');
      setPlanName('Full 3-Meal Monthly Mess');
      setPlanType('monthly');
      setPlanRatePkr('6500');
      setPlanSlots(['breakfast', 'lunch', 'dinner']);
    } else {
      setPlanId('plan_daily_standard');
      setPlanName('Standard Single Meal');
      setPlanType('daily');
      setPlanRatePkr('350');
      setPlanSlots(['breakfast', 'lunch', 'dinner']);
    }
  };

  // 1. Auth Gate
  if (!fb.authReady || !fb.user) {
    return (
      <div className="mx-auto max-w-2xl rounded-2xl border border-border bg-card/90 p-8 text-center space-y-4">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-700">
          <Utensils className="h-6 w-6" />
        </div>
        <h2 className="text-lg font-bold text-foreground">Mess Management &amp; One-Use QR</h2>
        <p className="text-sm text-muted-foreground">
          Sign in with your verified Google account to configure mess plans, subscribe monthly, order daily
          meals, issue short-lived hashed QR passes, and scan redemptions.
        </p>
        <button
          onClick={() => void signInWithGoogle()}
          className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800"
        >
          <LogIn className="h-4 w-4" /> Sign in with Google
        </button>
      </div>
    );
  }

  // 2. No Hostel Gate
  if (!fb.activeHostel) {
    return (
      <div className="mx-auto max-w-2xl rounded-2xl border border-amber-200 bg-amber-500/10 p-7 space-y-4">
        <div className="flex items-center gap-2 text-amber-700 dark:text-amber-300 font-bold text-base">
          <AlertTriangle className="h-5 w-5 text-amber-700" />
          No Hostel Selected Yet
        </div>
        <p className="text-sm text-amber-700 dark:text-amber-300/80">
          Provision a hostel or redeem an invite in Hostel Setup before managing Mess plans or QR meal orders.
        </p>
        <button
          onClick={onGoToPhase1}
          className="rounded-lg bg-amber-800 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-900"
        >
          Go to Hostel Setup
        </button>
      </div>
    );
  }

  // 3. Pending Gate
  if (!mess.canScanMess && fb.ownMemberStatus !== 'active') {
    return (
      <div className="mx-auto max-w-2xl rounded-2xl border border-amber-300 bg-amber-500/10 p-7 space-y-4">
        <div className="flex items-center gap-2 text-amber-700 dark:text-amber-300 font-bold text-base">
          <ShieldAlert className="h-5 w-5 text-amber-700" />
          Mess Access Locked Until Onboarding Approval
        </div>
        <p className="text-sm text-amber-700 dark:text-amber-300/85">
          Your membership for <strong>{fb.activeHostel.name}</strong> is currently{' '}
          <span className="font-mono font-bold uppercase">{fb.ownMemberStatus || 'pending'}</span>. Wait for
          identity verification before subscribing to mess or ordering daily meals.
        </p>
        <button
          onClick={onGoToPhase2}
          className="rounded-lg bg-amber-800 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-900"
        >
          Go to Resident Onboarding
        </button>
      </div>
    );
  }

  // 4. Student View
  if (!mess.canScanMess) {
    const ownSub = mess.subscriptions[0] ?? null;
    const isSubActive = ownSub?.state === 'active';

    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card/90 p-5">
          <div>
            <div className="flex items-center gap-2">
              <span className="rounded bg-emerald-500/15 px-2 py-0.5 text-[11px] font-bold uppercase text-emerald-700 dark:text-emerald-300">
                Resident Mess &amp; QR
              </span>
              <h2 className="text-base font-bold text-foreground">{fb.activeHostel.name}</h2>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              Subscribe to a monthly mess plan or order daily meals. Covered meals incur no double charge;
              daily meals unlock a one-use QR pass after payment verification.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="rounded-lg border border-border px-2.5 py-1.5 text-xs"
            />
            <button
              onClick={() => void mess.loadMessData()}
              disabled={mess.loadingMess}
              className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-foreground/90 hover:bg-muted/45"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${mess.loadingMess ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          {/* Monthly Subscription & Daily Ordering */}
          <div className="space-y-6">
            <section className="rounded-xl border border-border bg-card/90 p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-foreground">My Monthly Mess Subscription</h3>
                {ownSub && (
                  <span
                    className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                      isSubActive
                        ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                        : ownSub.state === 'pending_approval'
                          ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                          : 'bg-secondary text-foreground/90'
                    }`}
                  >
                    {ownSub.state.replace('_', ' ')}
                  </span>
                )}
              </div>

              {ownSub && ownSub.state !== 'cancelled' ? (
                <div className="rounded-lg bg-muted/45 p-3.5 text-xs space-y-1.5">
                  <div className="font-bold text-foreground">
                    {ownSub.planName} · {formatPkrFromMinor(ownSub.rateSnapshotMinor)}/mo
                  </div>
                  <div className="text-muted-foreground">
                    Slots: {ownSub.includedSlots.join(', ')} · Period: {ownSub.startDate} to {ownSub.endDate}
                  </div>
                  <div className="text-[11px] text-muted-foreground">
                    Active monthly subscriptions are billed once on your monthly rent &amp; mess invoice.
                  </div>
                </div>
              ) : monthlyPlans.length === 0 ? (
                <p className="text-xs text-muted-foreground">No active monthly mess plans published by owner yet.</p>
              ) : (
                <div className="space-y-3 text-xs">
                  <div className="grid grid-cols-2 gap-2">
                    <label className="space-y-1">
                      <span className="text-muted-foreground">Start Date</span>
                      <input
                        type="date"
                        value={subStartDate}
                        onChange={(e) => setSubStartDate(e.target.value)}
                        className="w-full rounded border border-border px-2.5 py-1.5"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-muted-foreground">End Date</span>
                      <input
                        type="date"
                        value={subEndDate}
                        onChange={(e) => setSubEndDate(e.target.value)}
                        className="w-full rounded border border-border px-2.5 py-1.5"
                      />
                    </label>
                  </div>
                  {monthlyPlans.map((plan) => (
                    <div
                      key={plan.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border p-3"
                    >
                      <div>
                        <div className="font-bold text-foreground">
                          {plan.name} · {formatPkrFromMinor(plan.rateMinor)}/mo
                        </div>
                        <div className="text-muted-foreground">
                          Includes: {plan.includedSlots.join(', ')} · {plan.cancellationRule}
                        </div>
                      </div>
                      <button
                        disabled={submitting}
                        onClick={() =>
                          void runAction(() => mess.subscribeMess(plan.id, subStartDate, subEndDate))
                        }
                        className="rounded-lg bg-emerald-700 px-3 py-1.5 font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
                      >
                        Request Plan
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="rounded-xl border border-border bg-card/90 p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-foreground">Order Meal for {selectedDate}</h3>
                <span className="text-xs text-muted-foreground">
                  Daily rate: {formatPkrFromMinor(dailyPlan?.rateMinor ?? 35000)}
                </span>
              </div>
              {dailyPlan && (
                <div className="rounded-lg bg-muted/45 p-3 text-[11px] text-muted-foreground space-y-1">
                  <div>
                    <strong>Today&apos;s Menus:</strong> B: {dailyPlan.menus.breakfast} · L:{' '}
                    {dailyPlan.menus.lunch} · D: {dailyPlan.menus.dinner}
                  </div>
                  <div>
                    Cutoff: {dailyPlan.cutoffMinutesBefore} min before slot end · {dailyPlan.cancellationRule}
                  </div>
                </div>
              )}

              <div className="grid gap-3 sm:grid-cols-3">
                {ALL_SLOTS.map((slot) => {
                  const covered = Boolean(
                    isSubActive &&
                      ownSub?.includedSlots.includes(slot) &&
                      selectedDate >= ownSub.startDate &&
                      selectedDate <= ownSub.endDate,
                  );
                  const slotRateMinor = covered ? 0 : (dailyPlan?.rateMinor ?? 35000);
                  const openSafepayForSlot = async (): Promise<CommandResult> => {
                    const orderId = `meal_${fb.user!.uid}_${selectedDate}_${slot}`;
                    const res = await mess.orderDailyMeal(selectedDate, slot);
                    if (res.ok && !covered && onOpenSafepay) {
                      onOpenSafepay({
                        mode: 'live',
                        kind: 'mess_order',
                        messSlot: slot,
                        hostelId: fb.activeHostel!.id,
                        hostelName: fb.activeHostel!.name,
                        invoiceId: orderId,
                        period: `Daily Mess · ${slot.toUpperCase()} (${selectedDate})`,
                        studentUid: fb.user!.uid,
                        studentName: fb.user!.displayName || 'Resident',
                        remainingMinor: slotRateMinor,
                      });
                    }
                    return res;
                  };
                  return (
                    <div
                      key={slot}
                      className="flex flex-col justify-between gap-2.5 rounded-xl border border-border bg-muted/35 p-3.5 text-xs"
                    >
                      <div>
                        <div className="font-bold capitalize text-foreground">{slot}</div>
                        <div className="mt-0.5 text-[10px] text-muted-foreground">
                          {SLOT_WINDOWS_KARACHI[slot].label}
                        </div>
                        <div className="mt-1 font-mono text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                          {covered ? 'Covered (PKR 0)' : formatPkrFromMinor(slotRateMinor)}
                        </div>
                      </div>
                      <LiquidButton
                        size="sm"
                        disabled={submitting}
                        onClick={() => void runAction(openSafepayForSlot)}
                        className="w-full text-foreground"
                      >
                        <CreditCard className="h-3.5 w-3.5" /> {covered ? 'Book Slot' : 'Pay'}
                      </LiquidButton>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>

          {/* Generated Mess Payments & Orders */}
          <section className="rounded-xl border border-border bg-card/90 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Utensils className="h-4 w-4 text-emerald-700" />
                <h3 className="text-sm font-bold text-foreground">Generated Mess Payments &amp; Orders</h3>
              </div>
              <span className="font-mono text-xs text-muted-foreground">{mess.mealOrders.length} order(s)</span>
            </div>

            {mess.mealOrders.length === 0 ? (
              <p className="rounded-lg bg-muted/45 p-4 text-xs text-muted-foreground">
                No meal orders generated yet. Click Pay on breakfast, lunch, or dinner on the left.
              </p>
            ) : (
              <div className="space-y-3 max-h-[36rem] overflow-y-auto pr-1">
                {mess.mealOrders.map((ord) => (
                  <div key={ord.id} className="rounded-lg border border-border p-3.5 text-xs space-y-2.5">
                    <div className="flex items-center justify-between">
                      <div>
                        <span className="font-bold capitalize text-foreground">{ord.slot}</span>
                        <span className="ml-2 font-mono text-muted-foreground">{ord.localDate}</span>
                      </div>
                      <span
                        className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                          ord.state === 'redeemed'
                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                            : ord.state === 'ready'
                              ? 'bg-sky-500/15 text-sky-700 dark:text-sky-300'
                              : ord.state === 'cancelled'
                                ? 'bg-secondary text-muted-foreground'
                                : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                        }`}
                      >
                        {ord.state.replace('_', ' ')}
                      </span>
                    </div>

                    <div className="text-muted-foreground">
                      Entitlement:{' '}
                      <strong>
                        {ord.entitlementSource === 'subscription'
                          ? 'Monthly Subscription (PKR 0)'
                          : `Daily Paid (${formatPkrFromMinor(ord.amountMinor)})`}
                      </strong>
                    </div>

                    {ord.state === 'awaiting_payment' && (
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded bg-amber-500/10 p-2.5 text-amber-700 dark:text-amber-300">
                        <span>Complete checkout via Safepay to settle this meal order.</span>
                        <LiquidButton
                          size="sm"
                          onClick={() =>
                            onOpenSafepay
                              ? onOpenSafepay({
                                  mode: 'live',
                                  kind: 'mess_order',
                                  messSlot: ord.slot,
                                  hostelId: fb.activeHostel!.id,
                                  hostelName: fb.activeHostel!.name,
                                  invoiceId: ord.invoiceId || ord.id,
                                  period: `Daily Mess · ${ord.slot.toUpperCase()} (${ord.localDate})`,
                                  studentUid: fb.user!.uid,
                                  studentName: fb.user!.displayName || 'Resident',
                                  remainingMinor: ord.amountMinor,
                                })
                              : onGoToPhase4()
                          }
                          className="text-foreground"
                        >
                          <CreditCard className="h-3.5 w-3.5" /> Pay
                        </LiquidButton>
                      </div>
                    )}

                    <div className="flex flex-wrap gap-2">
                      {(ord.state === 'ready' || ord.state === 'awaiting_payment') && (
                        <LiquidButton
                          variant="outline"
                          size="sm"
                          disabled={submitting}
                          onClick={() => void runAction(() => mess.cancelMeal(ord.id))}
                          className="text-foreground"
                        >
                          <XCircle className="h-3.5 w-3.5" /> Cancel Meal
                        </LiquidButton>
                      )}
                      {(ord.state === 'awaiting_payment' || ord.state === 'cancelled') && (
                        <LiquidButton
                          variant="destructive"
                          size="sm"
                          disabled={submitting}
                          onClick={() => void runAction(() => mess.deleteMealOrder(ord.id))}
                        >
                          <Trash2 className="h-3.5 w-3.5" /> Delete
                        </LiquidButton>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    );
  }

  // 5. Owner / Manager / Mess Staff View
  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border bg-card/90 p-5">
        <div>
          <div className="flex items-center gap-2">
            <span className="rounded bg-emerald-500/15 px-2 py-0.5 text-[11px] font-bold uppercase text-emerald-700 dark:text-emerald-300">
              Mess &amp; Meal QR
            </span>
            <h2 className="text-base font-bold text-foreground">
              {fb.activeHostel.name}: Mess Management &amp; One-Use QR
            </h2>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            Configure monthly/daily mess plans, approve subscriptions (billed with monthly rent), scan atomic
            hashed QR passes, and reconcile daily meal counts.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {mess.canManageMessPlans && (
            <button
              onClick={() => setShowPlanForm((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3.5 py-2 text-xs font-semibold text-primary-foreground hover:bg-primary/90"
            >
              <Settings2 className="h-3.5 w-3.5" /> Configure Mess Plans
            </button>
          )}
          <div className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card/90 px-2.5 py-1.5 text-xs">
            <Calendar className="h-3.5 w-3.5 text-muted-foreground" />
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="outline-none"
            />
          </div>
          <button
            onClick={() => void mess.loadMessData()}
            disabled={mess.loadingMess}
            className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-xs font-medium text-foreground/90 hover:bg-muted/45"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${mess.loadingMess ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Daily Reconciliation KPIs */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <div className="rounded-xl border border-border bg-card/90 p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            Monthly Subscribers
          </div>
          <div className="mt-1 font-mono text-xl font-bold text-foreground tabular-nums">
            {activeSubscribersCount}
          </div>
          <div className="mt-0.5 text-[11px] text-muted-foreground">
            {mess.subscriptions.filter((s) => s.state === 'pending_approval').length} pending approval
          </div>
        </div>
        <div className="rounded-xl border border-border bg-card/90 p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            Orders ({selectedDate})
          </div>
          <div className="mt-1 font-mono text-xl font-bold text-foreground tabular-nums">
            {dailyStats.totalActiveOrders}
          </div>
          <div className="mt-0.5 text-[11px] text-muted-foreground">
            {dailyStats.subscriptionCovered} sub · {dailyStats.dailyPaidVerified} paid
          </div>
        </div>
        <div className="rounded-xl border border-border bg-card/90 p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Ready / Unserved</div>
          <div className="mt-1 font-mono text-xl font-bold text-sky-700 tabular-nums">
            {dailyStats.readyUnserved}
          </div>
        </div>
        <div className="rounded-xl border border-border bg-card/90 p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Served (Redeemed)</div>
          <div className="mt-1 font-mono text-xl font-bold text-emerald-700 tabular-nums">
            {dailyStats.servedRedeemed}
          </div>
        </div>
        <div className="rounded-xl border border-border bg-card/90 p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Awaiting Payment</div>
          <div className="mt-1 font-mono text-xl font-bold text-amber-700 tabular-nums">
            {dailyStats.awaitingPayment}
          </div>
        </div>
      </div>

      {/* Mess Plan Configurator */}
      {showPlanForm && mess.canManageMessPlans && (
        <section className="rounded-xl border border-border bg-card/90 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-foreground">Configure Mess Plan, Menus &amp; Cutoffs</h3>
            <div className="flex gap-2">
              <button
                onClick={() => loadPresetPlan('monthly')}
                className="rounded border border-border px-2.5 py-1 text-xs font-medium hover:bg-muted/45"
              >
                Monthly Plan Preset
              </button>
              <button
                onClick={() => loadPresetPlan('daily')}
                className="rounded border border-border px-2.5 py-1 text-xs font-medium hover:bg-muted/45"
              >
                Daily Plan Preset
              </button>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 text-xs">
            <label className="space-y-1">
              <span className="font-medium text-foreground/90">Plan ID</span>
              <input
                value={planId}
                onChange={(e) => setPlanId(e.target.value)}
                className="w-full rounded-lg border border-border px-3 py-1.5 font-mono"
              />
            </label>
            <label className="space-y-1">
              <span className="font-medium text-foreground/90">Plan Name</span>
              <input
                value={planName}
                onChange={(e) => setPlanName(e.target.value)}
                className="w-full rounded-lg border border-border px-3 py-1.5"
              />
            </label>
            <label className="space-y-1">
              <span className="font-medium text-foreground/90">Type</span>
              <select
                value={planType}
                onChange={(e) => setPlanType(e.target.value as 'monthly' | 'daily')}
                className="w-full rounded-lg border border-border px-3 py-1.5"
              >
                <option value="monthly">Monthly Subscription</option>
                <option value="daily">Daily Single Meal</option>
              </select>
            </label>
            <label className="space-y-1">
              <span className="font-medium text-foreground/90">Rate (PKR)</span>
              <input
                type="number"
                value={planRatePkr}
                onChange={(e) => setPlanRatePkr(e.target.value)}
                className="w-full rounded-lg border border-border px-3 py-1.5"
              />
            </label>
            <label className="space-y-1">
              <span className="font-medium text-foreground/90">Cutoff (min before slot end)</span>
              <input
                type="number"
                value={planCutoffMin}
                onChange={(e) => setPlanCutoffMin(e.target.value)}
                className="w-full rounded-lg border border-border px-3 py-1.5"
              />
            </label>
            <label className="space-y-1">
              <span className="font-medium text-foreground/90">Slot Capacity</span>
              <input
                type="number"
                value={planCapacity}
                onChange={(e) => setPlanCapacity(e.target.value)}
                className="w-full rounded-lg border border-border px-3 py-1.5"
              />
            </label>
            <div className="space-y-1 sm:col-span-2">
              <span className="font-medium text-foreground/90">Included Slots</span>
              <div className="flex gap-2 pt-1">
                {ALL_SLOTS.map((slot) => (
                  <button
                    key={slot}
                    type="button"
                    onClick={() => toggleSlot(slot)}
                    className={`rounded-lg px-3 py-1 capitalize font-semibold ${
                      planSlots.includes(slot)
                        ? 'bg-emerald-700 text-white'
                        : 'bg-secondary text-muted-foreground'
                    }`}
                  >
                    {slot}
                  </button>
                ))}
              </div>
            </div>
            <label className="space-y-1">
              <span className="font-medium text-foreground/90">Breakfast Menu</span>
              <input
                value={menuBreakfast}
                onChange={(e) => setMenuBreakfast(e.target.value)}
                className="w-full rounded-lg border border-border px-3 py-1.5"
              />
            </label>
            <label className="space-y-1">
              <span className="font-medium text-foreground/90">Lunch Menu</span>
              <input
                value={menuLunch}
                onChange={(e) => setMenuLunch(e.target.value)}
                className="w-full rounded-lg border border-border px-3 py-1.5"
              />
            </label>
            <label className="space-y-1">
              <span className="font-medium text-foreground/90">Dinner Menu</span>
              <input
                value={menuDinner}
                onChange={(e) => setMenuDinner(e.target.value)}
                className="w-full rounded-lg border border-border px-3 py-1.5"
              />
            </label>
            <label className="space-y-1">
              <span className="font-medium text-foreground/90">Cancellation Rule</span>
              <input
                value={planCancelRule}
                onChange={(e) => setPlanCancelRule(e.target.value)}
                className="w-full rounded-lg border border-border px-3 py-1.5"
              />
            </label>
          </div>
          <div className="flex gap-2">
            <button
              disabled={submitting}
              onClick={() =>
                void runAction(
                  () =>
                    mess.setMessPlan({
                      planId,
                      name: planName,
                      type: planType,
                      ratePkr: Number(planRatePkr),
                      includedSlots: planSlots,
                      cutoffMinutesBefore: Number(planCutoffMin),
                      slotCapacity: Number(planCapacity),
                      menus: { breakfast: menuBreakfast, lunch: menuLunch, dinner: menuDinner },
                      cancellationRule: planCancelRule,
                      active: true,
                    }),
                  () => setShowPlanForm(false),
                )
              }
              className="rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
            >
              Save Mess Plan
            </button>
            <button
              onClick={() => setShowPlanForm(false)}
              className="rounded-lg border border-border px-4 py-2 text-xs text-foreground/90"
            >
              Cancel
            </button>
          </div>
        </section>
      )}

      {/* Active Plans Summary + Subscription Approvals */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-border bg-card/90 p-5 space-y-3">
          <h3 className="text-sm font-bold text-foreground">Published Mess Plans ({mess.plans.length})</h3>
          {mess.plans.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              No mess plans configured yet. Click <strong>Configure Mess Plans</strong> above to create
              monthly and daily plans.
            </p>
          ) : (
            <div className="space-y-2">
              {mess.plans.map((p) => (
                <div key={p.id} className="rounded-lg border border-border p-3 text-xs space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-foreground">
                      {p.name} ({p.type})
                    </span>
                    <span className="font-mono font-semibold text-emerald-700">
                      {formatPkrFromMinor(p.rateMinor)}
                    </span>
                  </div>
                  <div className="text-muted-foreground">
                    Slots: {p.includedSlots.join(', ')} · Capacity: {p.slotCapacity} · Cutoff:{' '}
                    {p.cutoffMinutesBefore}m · v{p.policyVersion}
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="border-t border-border pt-3 space-y-2">
            <h4 className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
              Monthly Subscription Queue ({mess.subscriptions.length})
            </h4>
            {mess.subscriptions.length === 0 ? (
              <p className="text-xs text-muted-foreground">No student subscriptions requested yet.</p>
            ) : (
              mess.subscriptions.map((sub) => (
                <div
                  key={sub.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border p-3 text-xs"
                >
                  <div>
                    <div className="font-bold text-foreground">
                      {sub.studentDisplayName} · {sub.planName}
                    </div>
                    <div className="text-muted-foreground">
                      {formatPkrFromMinor(sub.rateSnapshotMinor)}/mo · {sub.startDate} → {sub.endDate} ·{' '}
                      <strong className="uppercase">{sub.state}</strong>
                    </div>
                  </div>
                  {mess.canManageMessPlans && (
                    <div className="flex gap-1.5">
                      {sub.state !== 'active' && (
                        <button
                          disabled={submitting}
                          onClick={() => void runAction(() => mess.reviewSubscription(sub.studentUid, 'active'))}
                          className="rounded bg-emerald-700 px-2.5 py-1 font-semibold text-white hover:bg-emerald-800"
                        >
                          Approve
                        </button>
                      )}
                      {sub.state === 'active' && (
                        <button
                          disabled={submitting}
                          onClick={() => void runAction(() => mess.reviewSubscription(sub.studentUid, 'paused'))}
                          className="rounded border border-amber-300 bg-amber-500/10 px-2.5 py-1 font-semibold text-amber-700 dark:text-amber-300"
                        >
                          Pause
                        </button>
                      )}
                      {sub.state !== 'cancelled' && (
                        <button
                          disabled={submitting}
                          onClick={() =>
                            void runAction(() => mess.reviewSubscription(sub.studentUid, 'cancelled'))
                          }
                          className="rounded border border-rose-200 bg-rose-500/10 px-2.5 py-1 font-semibold text-rose-700 dark:text-rose-300"
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </section>

        {/* Atomic QR Scanner Desk */}
        <section className="rounded-xl border border-border bg-card/90 p-5 space-y-4">
          <div className="flex items-center gap-2">
            <ScanLine className="h-4 w-4 text-emerald-700" />
            <h3 className="text-sm font-bold text-foreground">Atomic One-Use QR Scanner Desk</h3>
          </div>
          <p className="text-xs text-muted-foreground">
            Tokens are hashed (SHA-256) in Firestore. Scanning validates tenant, paid/covered status, expiry,
            and consumes the pass atomically in one transaction. Concurrent or replay scans fail cleanly.
          </p>
          <div className="flex gap-2">
            <input
              value={qrInput}
              onChange={(e) => setQrInput(e.target.value)}
              placeholder="Scan or paste token (e.g. MSK-QR-A1B2C3D4-L)"
              className="flex-1 rounded-lg border border-border px-3 py-2 text-xs font-mono"
            />
            <button
              disabled={submitting}
              onClick={() =>
                void runAction(
                  () => mess.redeemMealToken(qrInput),
                  () => setQrInput(''),
                )
              }
              className="rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
            >
              Scan &amp; Redeem
            </button>
          </div>

          <div className="border-t border-border pt-3 space-y-2">
            <h4 className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
              Slot Reconciliation ({selectedDate})
            </h4>
            <div className="grid grid-cols-3 gap-2 text-xs">
              {ALL_SLOTS.map((slot) => (
                <div key={slot} className="rounded-lg bg-muted/45 p-2.5">
                  <div className="font-bold capitalize text-foreground">{slot}</div>
                  <div className="font-mono text-muted-foreground">
                    Served {dailyStats.bySlot[slot].served} / {dailyStats.bySlot[slot].total}
                  </div>
                  <div className="text-[11px] text-sky-700">Ready: {dailyStats.bySlot[slot].ready}</div>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>

      {/* Daily Orders & QR Passes Table */}
      <section className="rounded-xl border border-border bg-card/90 p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-foreground">
            Meal Orders &amp; QR Redemption Log ({selectedDate})
          </h3>
          <span className="font-mono text-xs text-muted-foreground">{dateOrders.length} order(s)</span>
        </div>

        {dateOrders.length === 0 ? (
          <p className="text-xs text-muted-foreground">No meal orders recorded for {selectedDate}.</p>
        ) : (
          <div className="space-y-2.5">
            {dateOrders.map((ord) => (
              <div
                key={ord.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border p-3 text-xs"
              >
                <div className="flex items-center gap-3">
                  {ord.tokenCodePreview ? (
                    <QrCodeBadge value={ord.tokenCodePreview} size={52} />
                  ) : (
                    <div className="flex h-[52px] w-[52px] items-center justify-center rounded border border-border bg-muted/45 text-muted-foreground">
                      <Clock className="h-4 w-4" />
                    </div>
                  )}
                  <div>
                    <div className="font-bold text-foreground">
                      {ord.studentDisplayName} · <span className="capitalize">{ord.slot}</span>
                    </div>
                    <div className="text-muted-foreground">
                      {ord.entitlementSource === 'subscription'
                        ? 'Subscription (PKR 0)'
                        : `Daily Paid (${formatPkrFromMinor(ord.amountMinor)})`}{' '}
                      · {ord.tokenCodePreview ? <code>{ord.tokenCodePreview}</code> : 'No QR issued yet'}
                    </div>
                    {ord.fallbackNote && (
                      <div className="text-amber-700 dark:text-amber-300">Manual fallback: {ord.fallbackNote}</div>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                      ord.state === 'redeemed'
                        ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                        : ord.state === 'ready'
                          ? 'bg-sky-500/15 text-sky-700 dark:text-sky-300'
                          : ord.state === 'cancelled'
                            ? 'bg-secondary text-muted-foreground'
                            : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                    }`}
                  >
                    {ord.state.replace('_', ' ')}
                  </span>

                  {ord.tokenCodePreview && (ord.state === 'ready' || ord.state === 'redeemed') && (
                    <button
                      disabled={submitting}
                      onClick={() => {
                        setQrInput(ord.tokenCodePreview!);
                        void runAction(() => mess.redeemMealToken(ord.tokenCodePreview!));
                      }}
                      className={`inline-flex items-center gap-1 rounded px-2.5 py-1 font-semibold ${
                        ord.state === 'redeemed'
                          ? 'border border-border bg-secondary text-muted-foreground'
                          : 'bg-emerald-700 text-white hover:bg-emerald-800'
                      }`}
                    >
                      <CheckCircle2 className="h-3 w-3" />
                      {ord.state === 'redeemed' ? 'Test Replay' : 'Redeem'}
                    </button>
                  )}

                  {(ord.state === 'awaiting_payment' || ord.state === 'cancelled') && (
                    <LiquidButton
                      variant="destructive"
                      size="sm"
                      disabled={submitting}
                      onClick={() => void runAction(() => mess.deleteMealOrder(ord.id))}
                    >
                      <Trash2 className="h-3 w-3" /> Delete
                    </LiquidButton>
                  )}

                  {ord.state === 'ready' && ord.paymentVerified && (
                    <button
                      disabled={submitting}
                      onClick={() => {
                        setFallbackOrderId(ord.id);
                        setFallbackNote('Scanner unavailable: staff verified resident ID');
                      }}
                      className="rounded border border-amber-300 bg-amber-500/10 px-2.5 py-1 font-semibold text-amber-700 dark:text-amber-300 hover:bg-amber-500/15"
                    >
                      Manual Fallback
                    </button>
                  )}
                </div>

                {fallbackOrderId === ord.id && (
                  <div className="flex w-full gap-2 pt-1">
                    <input
                      value={fallbackNote}
                      onChange={(e) => setFallbackNote(e.target.value)}
                      placeholder="Audited manual fallback reason"
                      className="flex-1 rounded border border-border px-2.5 py-1"
                    />
                    <button
                      disabled={submitting}
                      onClick={() =>
                        void runAction(
                          () => mess.manualFallbackRedeem(ord.id, fallbackNote),
                          () => setFallbackOrderId(null),
                        )
                      }
                      className="rounded bg-amber-800 px-3 py-1 font-semibold text-white"
                    >
                      Confirm Fallback
                    </button>
                    <button
                      onClick={() => setFallbackOrderId(null)}
                      className="rounded border border-border px-2.5 py-1"
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
