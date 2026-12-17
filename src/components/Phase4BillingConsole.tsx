import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BadgeCheck,
  Banknote,
  Ban,
  BookCheck,
  CheckCircle2,
  Clock,
  FileCheck2,
  Gavel,
  LogIn,
  Plus,
  Receipt,
  RefreshCw,
  RotateCcw,
  Scale,
  Search,
  Settings2,
  ShieldAlert,
  ShieldCheck,
  Vault,
} from 'lucide-react';
import { signInWithGoogle } from '../firebase';
import { CommandResult } from '../hooks/useMaskanStore';
import { usePhase1Firebase } from '../hooks/usePhase1Firebase';
import { usePhase3Housing } from '../hooks/usePhase3Housing';
import { usePhase4Billing } from '../hooks/usePhase4Billing';
import {
  BillingPaymentMethod,
  getCurrentKarachiPeriod,
  getTodayKarachiIso,
  isInvoiceOverdue,
  reconcileLedgerBalances,
} from '../utils/billingMath';
import { formatPkrFromMinor } from '../utils/format';

interface Phase4BillingConsoleProps {
  fb: ReturnType<typeof usePhase1Firebase>;
  housing: ReturnType<typeof usePhase3Housing>;
  billing: ReturnType<typeof usePhase4Billing>;
  onNotify: (res: CommandResult) => void;
  onGoToPhase1: () => void;
  onGoToPhase2: () => void;
}

type InvoiceFilter = 'all' | 'open' | 'partial' | 'paid' | 'overdue' | 'void';

function formatKarachiTimestamp(ts?: { toDate?: () => Date }): string {
  if (!ts || typeof ts.toDate !== 'function') return 'Just now';
  return ts.toDate().toLocaleString('en-PK', {
    timeZone: 'Asia/Karachi',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export const Phase4BillingConsole: React.FC<Phase4BillingConsoleProps> = ({
  fb,
  housing,
  billing,
  onNotify,
  onGoToPhase1,
  onGoToPhase2,
}) => {
  const [submitting, setSubmitting] = useState(false);

  // Policy Form
  const [showPolicyForm, setShowPolicyForm] = useState(false);
  const [polBillingDay, setPolBillingDay] = useState(String(billing.policy?.billingDay ?? 1));
  const [polDueDay, setPolDueDay] = useState(String(billing.policy?.dueDay ?? 10));
  const [polGraceDays, setPolGraceDays] = useState(String(billing.policy?.graceDays ?? 5));
  const [polLateMode, setPolLateMode] = useState<'fixed' | 'capped_percent'>(
    billing.policy?.lateFeeMode ?? 'fixed',
  );
  const [polLateFeePkr, setPolLateFeePkr] = useState(
    String(Math.round((billing.policy?.lateFeeMinor ?? 50000) / 100)),
  );
  const [polLateCapPkr, setPolLateCapPkr] = useState(
    String(Math.round((billing.policy?.lateFeeCapMinor ?? 150000) / 100)),
  );
  const [polProration, setPolProration] = useState(billing.policy?.prorationEnabled ?? true);
  const [polDepositPkr, setPolDepositPkr] = useState(
    String(Math.round((billing.policy?.defaultDepositMinor ?? 500000) / 100)),
  );

  // Monthly Run & Filters
  const [period, setPeriod] = useState(getCurrentKarachiPeriod());
  const [invFilter, setInvFilter] = useState<InvoiceFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Fine / Waiver / Void inline state
  const [fineTargetInvId, setFineTargetInvId] = useState<string | null>(null);
  const [fineAmountPkr, setFineAmountPkr] = useState('500');
  const [fineReason, setFineReason] = useState('Late rent or hostel rule fine');
  const [waiveTargetInvId, setWaiveTargetInvId] = useState<string | null>(null);
  const [waiveAmountPkr, setWaiveAmountPkr] = useState('500');
  const [waiveReason, setWaiveReason] = useState('Approved first-time waiver');
  const [voidTargetInvId, setVoidTargetInvId] = useState<string | null>(null);
  const [voidReason, setVoidReason] = useState('');

  // Direct Payment Form (Owner/Accountant)
  const [directInvId, setDirectInvId] = useState('');
  const [directMethod, setDirectMethod] = useState<BillingPaymentMethod>('cash');
  const [directAmountPkr, setDirectAmountPkr] = useState('');
  const [directRef, setDirectRef] = useState('');
  const [directNote, setDirectNote] = useState('Received in cash at hostel office');

  // Payment Reject / Reverse state
  const [rejectPayId, setRejectPayId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [reversePayId, setReversePayId] = useState<string | null>(null);
  const [reverseReason, setReverseReason] = useState('');

  // Student Payment Proof Form
  const [proofInvId, setProofInvId] = useState<string | null>(null);
  const [proofMethod, setProofMethod] = useState<BillingPaymentMethod>('bank_transfer');
  const [proofAmountPkr, setProofAmountPkr] = useState('');
  const [proofRef, setProofRef] = useState('');
  const [proofNote, setProofNote] = useState('');

  // Deposit Forms
  const [depStudentUid, setDepStudentUid] = useState('');
  const [depAmountPkr, setDepAmountPkr] = useState('5000');
  const [depReqPkr, setDepReqPkr] = useState('5000');
  const [depReason, setDepReason] = useState('Move-in security deposit');
  const [settleTargetUid, setSettleTargetUid] = useState<string | null>(null);
  const [settleKind, setSettleKind] = useState<'refund' | 'deduction'>('refund');
  const [settleAmountPkr, setSettleAmountPkr] = useState('');
  const [settleReason, setSettleReason] = useState('');
  const [settleEvidence, setSettleEvidence] = useState('');
  const [disputeNote, setDisputeNote] = useState('');

  const todayIso = useMemo(() => getTodayKarachiIso(), []);

  const runAction = async (fn: () => Promise<CommandResult>, onSuccess?: () => void) => {
    setSubmitting(true);
    try {
      const res = await fn();
      onNotify(res);
      if (res.ok && onSuccess) onSuccess();
    } catch (err) {
      onNotify({
        ok: false,
        message: err instanceof Error ? err.message : 'Billing command failed.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const trialBalance = useMemo(() => reconcileLedgerBalances(billing.ledger), [billing.ledger]);

  const financeStats = useMemo(() => {
    let invoicedMinor = 0;
    let collectedMinor = 0;
    let receivableMinor = 0;
    let overdueCount = 0;
    for (const inv of billing.invoices) {
      if (inv.state === 'void') continue;
      invoicedMinor += inv.totalMinor;
      collectedMinor += inv.paidMinor;
      receivableMinor += Math.max(0, inv.totalMinor - inv.paidMinor);
      if (isInvoiceOverdue(inv, todayIso)) overdueCount += 1;
    }
    const depositHeldMinor = billing.deposits.reduce((acc, d) => acc + d.heldMinor, 0);
    const pendingPayments = billing.payments.filter(
      (p) => p.state === 'submitted' || p.state === 'under_review',
    ).length;
    return {
      invoicedMinor,
      collectedMinor,
      receivableMinor,
      overdueCount,
      depositHeldMinor,
      pendingPayments,
    };
  }, [billing.invoices, billing.deposits, billing.payments, todayIso]);

  const filteredInvoices = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return billing.invoices.filter((inv) => {
      const overdue = isInvoiceOverdue(inv, todayIso);
      if (invFilter === 'overdue' && !overdue) return false;
      if (invFilter !== 'all' && invFilter !== 'overdue' && inv.state !== invFilter) return false;
      if (!q) return true;
      return (
        inv.studentDisplayName.toLowerCase().includes(q) ||
        inv.period.toLowerCase().includes(q) ||
        (inv.roomNumber || '').toLowerCase().includes(q) ||
        inv.id.toLowerCase().includes(q)
      );
    });
  }, [billing.invoices, invFilter, searchQuery, todayIso]);

  const openInvoices = useMemo(
    () => billing.invoices.filter((i) => i.state === 'open' || i.state === 'partial'),
    [billing.invoices],
  );

  const residentOptions = useMemo(() => {
    const byUid = new Map<string, string>();
    for (const b of housing.beds) {
      if (b.status === 'occupied' && b.occupantUid) {
        byUid.set(b.occupantUid, b.occupantDisplayName || b.occupantUid);
      }
    }
    for (const r of fb.registrations) {
      if (r.state === 'verified' && !byUid.has(r.uid)) {
        byUid.set(r.uid, r.displayName);
      }
    }
    return Array.from(byUid.entries()).map(([uid, name]) => ({ uid, name }));
  }, [housing.beds, fb.registrations]);

  // 1. Unauthenticated Gate
  if (!fb.authReady || !fb.user) {
    return (
      <div className="mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white p-8 text-center space-y-4">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
          <Banknote className="h-6 w-6" />
        </div>
        <h2 className="text-lg font-bold text-slate-900">Phase 4: Rent, Receipts &amp; Security Deposits</h2>
        <p className="text-sm text-slate-600">
          Sign in with your verified Google account to manage monthly rent invoices, verify payment proofs,
          issue unique receipts, track security deposit liability, and inspect the balanced double-entry ledger.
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

  // 2. No Active Hostel Gate
  if (!fb.activeHostel) {
    return (
      <div className="mx-auto max-w-2xl rounded-2xl border border-amber-200 bg-amber-50/70 p-7 space-y-4">
        <div className="flex items-center gap-2 text-amber-900 font-bold text-base">
          <AlertTriangle className="h-5 w-5 text-amber-700" />
          No Hostel Selected Yet
        </div>
        <p className="text-sm text-amber-900/80">
          Provision a hostel as Owner or redeem an invite as a Student in Phase 1 before opening Phase 4 Billing.
        </p>
        <button
          onClick={onGoToPhase1}
          className="rounded-lg bg-amber-800 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-900"
        >
          Go to Phase 1 (Firebase Setup)
        </button>
      </div>
    );
  }

  // 3. Pending Student Gate
  if (!billing.canManageFinance && fb.ownMemberStatus !== 'active') {
    return (
      <div className="mx-auto max-w-2xl rounded-2xl border border-amber-300 bg-amber-50 p-7 space-y-4">
        <div className="flex items-center gap-2 text-amber-900 font-bold text-base">
          <ShieldAlert className="h-5 w-5 text-amber-700" />
          Billing Locked Until Onboarding Approval
        </div>
        <p className="text-sm text-amber-900/85">
          Your membership for <strong>{fb.activeHostel.name}</strong> is currently{' '}
          <span className="font-mono font-bold uppercase">{fb.ownMemberStatus || 'pending'}</span>. Complete
          Phase 2 onboarding and wait for owner verification before accessing invoices, payments, and receipts.
        </p>
        <button
          onClick={onGoToPhase2}
          className="rounded-lg bg-amber-800 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-900"
        >
          Go to Phase 2 (Identity &amp; Onboarding)
        </button>
      </div>
    );
  }

  // 4. Student View
  if (!billing.canManageFinance) {
    const ownDeposit = billing.deposits[0];
    const studentOutstanding = billing.invoices
      .filter((i) => i.state !== 'void')
      .reduce((acc, i) => acc + Math.max(0, i.totalMinor - i.paidMinor), 0);
    const studentPaid = billing.invoices
      .filter((i) => i.state !== 'void')
      .reduce((acc, i) => acc + i.paidMinor, 0);

    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-5">
          <div>
            <div className="flex items-center gap-2">
              <span className="rounded bg-emerald-100 px-2 py-0.5 text-[11px] font-bold uppercase text-emerald-800">
                Resident Billing
              </span>
              <h2 className="text-base font-bold text-slate-900">{fb.activeHostel.name}</h2>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              View rent invoices, submit manual payment proofs, download serialized receipts, and track your
              security deposit liability.
            </p>
          </div>
          <button
            onClick={() => void billing.loadBillingData()}
            disabled={billing.loadingBilling}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${billing.loadingBilling ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Outstanding Rent</div>
            <div className="mt-1 font-mono text-xl font-bold text-amber-700 tabular-nums">
              {formatPkrFromMinor(studentOutstanding)}
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Verified Paid</div>
            <div className="mt-1 font-mono text-xl font-bold text-emerald-700 tabular-nums">
              {formatPkrFromMinor(studentPaid)}
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              Security Deposit Held
            </div>
            <div className="mt-1 font-mono text-xl font-bold text-indigo-700 tabular-nums">
              {formatPkrFromMinor(ownDeposit?.heldMinor ?? 0)}
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Issued Receipts</div>
            <div className="mt-1 font-mono text-xl font-bold text-slate-900 tabular-nums">
              {billing.receipts.length}
            </div>
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          {/* Student Invoices + Proof Submission */}
          <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">My Monthly Invoices</h3>
              <span className="text-[11px] text-slate-500">Proof upload does not mark paid</span>
            </div>
            {billing.invoices.length === 0 ? (
              <p className="rounded-lg bg-slate-50 p-4 text-xs text-slate-500">
                No invoices generated for your account yet.
              </p>
            ) : (
              <div className="space-y-3">
                {billing.invoices.map((inv) => {
                  const remaining = Math.max(0, inv.totalMinor - inv.paidMinor);
                  const overdue = isInvoiceOverdue(inv, todayIso);
                  return (
                    <div key={inv.id} className="rounded-lg border border-slate-200 p-4 space-y-2.5 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="font-bold text-slate-900">Period {inv.period}</span>
                          {inv.roomNumber && (
                            <span className="ml-2 text-slate-500">
                              Rm {inv.roomNumber} · {inv.bedLabel}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5">
                          {overdue && (
                            <span className="rounded bg-rose-100 px-2 py-0.5 text-[10px] font-bold uppercase text-rose-800">
                              Overdue
                            </span>
                          )}
                          <span
                            className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                              inv.state === 'paid'
                                ? 'bg-emerald-100 text-emerald-800'
                                : inv.state === 'partial'
                                  ? 'bg-sky-100 text-sky-800'
                                  : inv.state === 'void'
                                    ? 'bg-slate-200 text-slate-600'
                                    : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {inv.state}
                          </span>
                        </div>
                      </div>
                      <div className="space-y-1 rounded bg-slate-50 p-2.5">
                        {inv.lines.map((ln) => (
                          <div key={ln.id} className="flex justify-between text-slate-700">
                            <span>{ln.label}</span>
                            <span className="font-mono tabular-nums">{formatPkrFromMinor(ln.amountMinor)}</span>
                          </div>
                        ))}
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-slate-600">
                        <span>
                          Due: <strong className="font-mono">{inv.dueDate}</strong> (Grace: {inv.graceEndsDate})
                        </span>
                        <span className="font-mono tabular-nums">
                          Paid {formatPkrFromMinor(inv.paidMinor)} · Balance{' '}
                          <strong className="text-slate-900">{formatPkrFromMinor(remaining)}</strong>
                        </span>
                      </div>

                      {(inv.state === 'open' || inv.state === 'partial') && (
                        <div className="pt-1">
                          {proofInvId === inv.id ? (
                            <div className="space-y-2 rounded-lg border border-emerald-200 bg-emerald-50/50 p-3">
                              <div className="grid gap-2 sm:grid-cols-2">
                                <select
                                  value={proofMethod}
                                  onChange={(e) => setProofMethod(e.target.value as BillingPaymentMethod)}
                                  className="rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                                >
                                  <option value="bank_transfer">Bank Transfer (IBFT/Raast)</option>
                                  <option value="easypaisa_manual">Easypaisa Manual</option>
                                  <option value="jazzcash_manual">JazzCash Manual</option>
                                </select>
                                <input
                                  type="number"
                                  value={proofAmountPkr}
                                  onChange={(e) => setProofAmountPkr(e.target.value)}
                                  placeholder="Amount (PKR)"
                                  className="rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                                />
                                <input
                                  value={proofRef}
                                  onChange={(e) => setProofRef(e.target.value)}
                                  placeholder="Unique Bank/Wallet Txn Reference"
                                  className="rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                                />
                                <input
                                  value={proofNote}
                                  onChange={(e) => setProofNote(e.target.value)}
                                  placeholder="Sender account / proof note"
                                  className="rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                                />
                              </div>
                              <div className="flex gap-2">
                                <button
                                  disabled={submitting}
                                  onClick={() =>
                                    void runAction(
                                      () =>
                                        billing.submitPaymentProof({
                                          invoiceId: inv.id,
                                          method: proofMethod,
                                          amountPkr: Number(proofAmountPkr),
                                          referenceKey: proofRef,
                                          proofNote,
                                        }),
                                      () => {
                                        setProofInvId(null);
                                        setProofRef('');
                                        setProofNote('');
                                      },
                                    )
                                  }
                                  className="rounded bg-emerald-700 px-3 py-1.5 font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
                                >
                                  Submit Proof for Review
                                </button>
                                <button
                                  onClick={() => setProofInvId(null)}
                                  className="rounded border border-slate-300 bg-white px-3 py-1.5 text-slate-600"
                                >
                                  Cancel
                                </button>
                              </div>
                            </div>
                          ) : (
                            <button
                              onClick={() => {
                                setProofInvId(inv.id);
                                setProofAmountPkr(String(Math.round(remaining / 100)));
                              }}
                              className="rounded-lg bg-slate-900 px-3 py-1.5 font-semibold text-white hover:bg-slate-800"
                            >
                              Submit Payment Proof
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Student Receipts, Payments & Security Deposit */}
          <div className="space-y-6">
            <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
              <div className="flex items-center gap-2">
                <Receipt className="h-4 w-4 text-emerald-700" />
                <h3 className="text-sm font-bold text-slate-900">My Payments &amp; Serialized Receipts</h3>
              </div>
              {billing.payments.length === 0 ? (
                <p className="text-xs text-slate-500">No payment records submitted yet.</p>
              ) : (
                <div className="space-y-2">
                  {billing.payments.map((p) => (
                    <div key={p.id} className="rounded-lg border border-slate-200 p-3 text-xs space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="font-mono font-bold text-slate-900">
                          {formatPkrFromMinor(p.amountMinor)} · {p.referenceKey}
                        </span>
                        <span
                          className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                            p.state === 'verified'
                              ? 'bg-emerald-100 text-emerald-800'
                              : p.state === 'reversed' || p.state === 'rejected'
                                ? 'bg-rose-100 text-rose-800'
                                : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {p.state}
                        </span>
                      </div>
                      <div className="text-slate-600">
                        {p.method} · {p.proofNote}
                      </div>
                      {p.receiptSerial && (
                        <div className="font-mono font-semibold text-emerald-700">
                          Receipt Serial: {p.receiptSerial}
                        </div>
                      )}
                      {p.rejectionReason && (
                        <div className="text-rose-700">Rejected: {p.rejectionReason}</div>
                      )}
                      {p.reversalReason && (
                        <div className="text-rose-700">Reversed: {p.reversalReason}</div>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {billing.receipts.length > 0 && (
                <div className="border-t border-slate-200 pt-3 space-y-2">
                  <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    Receipt Register
                  </div>
                  {billing.receipts.map((r) => (
                    <div
                      key={r.id}
                      className="flex items-center justify-between rounded bg-slate-50 px-3 py-2 text-xs"
                    >
                      <div>
                        <span className="font-mono font-bold text-slate-900">{r.serial}</span>
                        <span className="ml-2 text-slate-500">
                          ({r.kind === 'correction_receipt' ? 'Correction' : 'Payment'} · {r.documentState})
                        </span>
                      </div>
                      <span className="font-mono font-semibold text-slate-900 tabular-nums">
                        {formatPkrFromMinor(r.amountMinor)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
              <div className="flex items-center gap-2">
                <Vault className="h-4 w-4 text-indigo-700" />
                <h3 className="text-sm font-bold text-slate-900">My Security Deposit Account</h3>
              </div>
              {!ownDeposit ? (
                <p className="text-xs text-slate-500">No security deposit posted yet.</p>
              ) : (
                <div className="space-y-3 text-xs">
                  <div className="grid grid-cols-2 gap-2 rounded-lg bg-slate-50 p-3">
                    <div>Required: {formatPkrFromMinor(ownDeposit.requiredMinor)}</div>
                    <div>Received: {formatPkrFromMinor(ownDeposit.receivedMinor)}</div>
                    <div className="font-semibold text-indigo-800">
                      Held: {formatPkrFromMinor(ownDeposit.heldMinor)}
                    </div>
                    <div>Deducted: {formatPkrFromMinor(ownDeposit.deductedMinor)}</div>
                    <div>Refunded: {formatPkrFromMinor(ownDeposit.refundedMinor)}</div>
                    <div>
                      Status: <strong className="uppercase">{ownDeposit.state}</strong>
                    </div>
                  </div>
                  {ownDeposit.deductedMinor > 0 && (
                    <div className="space-y-2 rounded-lg border border-amber-200 bg-amber-50/60 p-3">
                      <div className="font-semibold text-amber-900">Dispute Damage Deduction</div>
                      {ownDeposit.disputeNote && (
                        <div className="text-amber-800">Submitted note: {ownDeposit.disputeNote}</div>
                      )}
                      <div className="flex gap-2">
                        <input
                          value={disputeNote}
                          onChange={(e) => setDisputeNote(e.target.value)}
                          placeholder="Explain why deduction is disputed"
                          className="flex-1 rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                        />
                        <button
                          disabled={submitting}
                          onClick={() =>
                            void runAction(
                              () => billing.disputeDeposit(disputeNote),
                              () => setDisputeNote(''),
                            )
                          }
                          className="rounded bg-amber-800 px-3 py-1.5 font-semibold text-white hover:bg-amber-900 disabled:opacity-50"
                        >
                          Submit Dispute
                        </button>
                      </div>
                    </div>
                  )}
                  {billing.depositEvents.length > 0 && (
                    <div className="space-y-1.5">
                      {billing.depositEvents.map((ev) => (
                        <div key={ev.id} className="flex justify-between text-slate-600">
                          <span>
                            <strong className="uppercase">{ev.kind}</strong>: {ev.reason}
                          </span>
                          <span className="font-mono">{formatPkrFromMinor(ev.amountMinor)}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </section>
          </div>
        </div>
      </div>
    );
  }

  // 5. Owner / Manager / Accountant Finance Workspace
  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5">
        <div>
          <div className="flex items-center gap-2">
            <span className="rounded bg-emerald-100 px-2 py-0.5 text-[11px] font-bold uppercase text-emerald-800">
              Phase 4 · Live Firestore
            </span>
            <h2 className="text-base font-bold text-slate-900">
              {fb.activeHostel.name} — Billing, Receipts &amp; Deposits
            </h2>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Integer PKR paisa ledger, deterministic monthly invoices, manual verification, serial receipts,
            compensating reversals, and separate deposit liability.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setShowPolicyForm((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Settings2 className="h-3.5 w-3.5" />
            Billing Policy {billing.policy ? `(v${billing.policy.version})` : '(Default)'}
          </button>
          <input
            type="month"
            value={period}
            onChange={(e) => setPeriod(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800"
          />
          <button
            disabled={submitting}
            onClick={() => void runAction(() => billing.generateMonthlyInvoices(period))}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
          >
            <Plus className="h-3.5 w-3.5" /> Generate Monthly Invoices
          </button>
          <button
            onClick={() => void billing.loadBillingData()}
            disabled={billing.loadingBilling}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${billing.loadingBilling ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Total Invoiced</div>
          <div className="mt-1 font-mono text-lg font-bold text-slate-900 tabular-nums">
            {formatPkrFromMinor(financeStats.invoicedMinor)}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500">{billing.invoices.length} invoice(s)</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Collected Cash/Bank</div>
          <div className="mt-1 font-mono text-lg font-bold text-emerald-700 tabular-nums">
            {formatPkrFromMinor(financeStats.collectedMinor)}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500">
            {financeStats.pendingPayments} proof(s) awaiting review
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Receivable Balance</div>
          <div className="mt-1 font-mono text-lg font-bold text-amber-700 tabular-nums">
            {formatPkrFromMinor(financeStats.receivableMinor)}
          </div>
          <div className="mt-0.5 text-[11px] text-rose-700">
            {financeStats.overdueCount} overdue past grace
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            Deposit Liability (Held)
          </div>
          <div className="mt-1 font-mono text-lg font-bold text-indigo-700 tabular-nums">
            {formatPkrFromMinor(financeStats.depositHeldMinor)}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500">Excluded from rent revenue</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Ledger Trial Balance</div>
          <div className="mt-1 flex items-center gap-1.5 text-base font-bold">
            {trialBalance.balanced ? (
              <>
                <CheckCircle2 className="h-4 w-4 text-emerald-700" />
                <span className="text-emerald-700">Balanced</span>
              </>
            ) : (
              <>
                <AlertTriangle className="h-4 w-4 text-rose-700" />
                <span className="text-rose-700">Mismatch</span>
              </>
            )}
          </div>
          <div className="mt-0.5 font-mono text-[11px] text-slate-500 tabular-nums">
            {billing.ledger.length} immutable posting(s)
          </div>
        </div>
      </div>

      {/* Billing Policy Configurator */}
      {showPolicyForm && (
        <section className="rounded-xl border border-slate-300 bg-white p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">
              Hostel Billing &amp; Late Fee Policy (Snapshots onto Invoices)
            </h3>
            <span className="text-xs text-slate-500">Timezone: Asia/Karachi · Currency: PKR</span>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 text-xs">
            <label className="space-y-1">
              <span className="font-medium text-slate-700">Billing Day (1–28)</span>
              <input
                type="number"
                value={polBillingDay}
                onChange={(e) => setPolBillingDay(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5"
              />
            </label>
            <label className="space-y-1">
              <span className="font-medium text-slate-700">Due Day (1–28)</span>
              <input
                type="number"
                value={polDueDay}
                onChange={(e) => setPolDueDay(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5"
              />
            </label>
            <label className="space-y-1">
              <span className="font-medium text-slate-700">Grace Days (0–30)</span>
              <input
                type="number"
                value={polGraceDays}
                onChange={(e) => setPolGraceDays(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5"
              />
            </label>
            <label className="space-y-1">
              <span className="font-medium text-slate-700">Late Fee Mode</span>
              <select
                value={polLateMode}
                onChange={(e) => setPolLateMode(e.target.value as 'fixed' | 'capped_percent')}
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5"
              >
                <option value="fixed">Fixed PKR Fee</option>
                <option value="capped_percent">5% Capped Fee</option>
              </select>
            </label>
            <label className="space-y-1">
              <span className="font-medium text-slate-700">Fixed Late Fee (PKR)</span>
              <input
                type="number"
                value={polLateFeePkr}
                onChange={(e) => setPolLateFeePkr(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5"
              />
            </label>
            <label className="space-y-1">
              <span className="font-medium text-slate-700">Late Fee Cap (PKR)</span>
              <input
                type="number"
                value={polLateCapPkr}
                onChange={(e) => setPolLateCapPkr(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5"
              />
            </label>
            <label className="space-y-1">
              <span className="font-medium text-slate-700">Default Deposit (PKR)</span>
              <input
                type="number"
                value={polDepositPkr}
                onChange={(e) => setPolDepositPkr(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5"
              />
            </label>
            <label className="flex items-center gap-2 pt-5">
              <input
                type="checkbox"
                checked={polProration}
                onChange={(e) => setPolProration(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-emerald-700"
              />
              <span className="font-medium text-slate-700">Enable move-in proration</span>
            </label>
          </div>
          <div className="flex gap-2">
            <button
              disabled={submitting}
              onClick={() =>
                void runAction(
                  () =>
                    billing.saveBillingPolicy({
                      billingDay: Number(polBillingDay),
                      dueDay: Number(polDueDay),
                      graceDays: Number(polGraceDays),
                      lateFeeMode: polLateMode,
                      lateFeePkr: Number(polLateFeePkr),
                      lateFeeCapPkr: Number(polLateCapPkr),
                      prorationEnabled: polProration,
                      defaultDepositPkr: Number(polDepositPkr),
                    }),
                  () => setShowPolicyForm(false),
                )
              }
              className="rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
            >
              Save Policy Version
            </button>
            <button
              onClick={() => setShowPolicyForm(false)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-medium text-slate-700"
            >
              Cancel
            </button>
          </div>
        </section>
      )}

      {/* Main 2-Column Workspace: Payments & Invoices */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Left: Payment Verification Queue & Direct Cash Entry */}
        <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-5">
          <div>
            <h3 className="text-sm font-bold text-slate-900">Record Direct Cash / Verified Bank Payment</h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Creates a verified payment, unique reference lock, serialized receipt, and balanced ledger entry
              atomically.
            </p>
            <div className="mt-3 grid gap-2 sm:grid-cols-2 text-xs">
              <select
                value={directInvId}
                onChange={(e) => {
                  const id = e.target.value;
                  setDirectInvId(id);
                  const found = openInvoices.find((i) => i.id === id);
                  if (found) {
                    setDirectAmountPkr(String(Math.round((found.totalMinor - found.paidMinor) / 100)));
                  }
                }}
                className="rounded-lg border border-slate-300 px-2.5 py-2 sm:col-span-2"
              >
                <option value="">Select open / partial invoice...</option>
                {openInvoices.map((inv) => (
                  <option key={inv.id} value={inv.id}>
                    {inv.studentDisplayName} · {inv.period} · Due{' '}
                    {formatPkrFromMinor(inv.totalMinor - inv.paidMinor)}
                  </option>
                ))}
              </select>
              <select
                value={directMethod}
                onChange={(e) => setDirectMethod(e.target.value as BillingPaymentMethod)}
                className="rounded-lg border border-slate-300 px-2.5 py-2"
              >
                <option value="cash">Cash at Hostel Office</option>
                <option value="bank_transfer">Bank Transfer (Verified)</option>
                <option value="easypaisa_manual">Easypaisa Manual</option>
                <option value="jazzcash_manual">JazzCash Manual</option>
              </select>
              <input
                type="number"
                value={directAmountPkr}
                onChange={(e) => setDirectAmountPkr(e.target.value)}
                placeholder="Amount (PKR)"
                className="rounded-lg border border-slate-300 px-2.5 py-2"
              />
              <input
                value={directRef}
                onChange={(e) => setDirectRef(e.target.value)}
                placeholder="Unique Receipt/Ref Key (e.g. CASH-DEC-01)"
                className="rounded-lg border border-slate-300 px-2.5 py-2"
              />
              <input
                value={directNote}
                onChange={(e) => setDirectNote(e.target.value)}
                placeholder="Verification note"
                className="rounded-lg border border-slate-300 px-2.5 py-2"
              />
            </div>
            <button
              disabled={submitting || !directInvId}
              onClick={() =>
                void runAction(
                  () =>
                    billing.recordDirectPayment({
                      invoiceId: directInvId,
                      method: directMethod,
                      amountPkr: Number(directAmountPkr),
                      referenceKey: directRef,
                      proofNote: directNote,
                    }),
                  () => {
                    setDirectInvId('');
                    setDirectAmountPkr('');
                    setDirectRef('');
                  },
                )
              }
              className="mt-2.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-40"
            >
              Record Verified Payment &amp; Issue Receipt
            </button>
          </div>

          <div className="border-t border-slate-200 pt-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">Payment Verification Queue &amp; Reversals</h3>
              <span className="font-mono text-xs text-slate-500">{billing.payments.length} record(s)</span>
            </div>
            {billing.payments.length === 0 ? (
              <p className="text-xs text-slate-500">No payments submitted or recorded yet.</p>
            ) : (
              <div className="space-y-2.5 max-h-[34rem] overflow-y-auto pr-1">
                {billing.payments.map((p) => (
                  <div key={p.id} className="rounded-lg border border-slate-200 p-3 text-xs space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-slate-900">
                        {p.studentDisplayName} · {formatPkrFromMinor(p.amountMinor)}
                      </span>
                      <span
                        className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                          p.state === 'verified'
                            ? 'bg-emerald-100 text-emerald-800'
                            : p.state === 'submitted' || p.state === 'under_review'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-rose-100 text-rose-800'
                        }`}
                      >
                        {p.state}
                      </span>
                    </div>
                    <div className="text-slate-600">
                      Ref: <code className="font-mono font-semibold">{p.referenceKey}</code> · {p.method} ·{' '}
                      {p.proofNote}
                    </div>
                    {p.receiptSerial && (
                      <div className="inline-flex items-center gap-1 font-mono font-semibold text-emerald-700">
                        <BadgeCheck className="h-3.5 w-3.5" /> Receipt: {p.receiptSerial}
                      </div>
                    )}
                    {p.rejectionReason && (
                      <div className="text-rose-700">Rejection reason: {p.rejectionReason}</div>
                    )}
                    {p.reversalReason && (
                      <div className="text-rose-700">Reversal reason: {p.reversalReason}</div>
                    )}

                    {(p.state === 'submitted' || p.state === 'under_review') && (
                      <div className="pt-1 space-y-2">
                        <div className="flex flex-wrap gap-2">
                          <button
                            disabled={submitting}
                            onClick={() => void runAction(() => billing.verifyPayment(p.id))}
                            className="rounded bg-emerald-700 px-2.5 py-1 font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
                          >
                            Verify &amp; Issue Receipt
                          </button>
                          <button
                            disabled={submitting}
                            onClick={() => {
                              setRejectPayId(p.id);
                              setRejectReason('');
                            }}
                            className="rounded border border-rose-200 bg-rose-50 px-2.5 py-1 font-semibold text-rose-800 hover:bg-rose-100"
                          >
                            Reject Proof
                          </button>
                        </div>
                        {rejectPayId === p.id && (
                          <div className="flex gap-2">
                            <input
                              value={rejectReason}
                              onChange={(e) => setRejectReason(e.target.value)}
                              placeholder="Reason (e.g. Unmatched bank ref)"
                              className="flex-1 rounded border border-slate-300 px-2 py-1"
                            />
                            <button
                              disabled={submitting}
                              onClick={() =>
                                void runAction(
                                  () => billing.rejectPayment(p.id, rejectReason),
                                  () => setRejectPayId(null),
                                )
                              }
                              className="rounded bg-rose-700 px-2.5 py-1 font-semibold text-white"
                            >
                              Confirm Reject
                            </button>
                          </div>
                        )}
                      </div>
                    )}

                    {p.state === 'verified' && (
                      <div className="pt-1 space-y-2">
                        {reversePayId === p.id ? (
                          <div className="flex gap-2">
                            <input
                              value={reverseReason}
                              onChange={(e) => setReverseReason(e.target.value)}
                              placeholder="Reversal reason (e.g. Bounced cheque)"
                              className="flex-1 rounded border border-slate-300 px-2 py-1"
                            />
                            <button
                              disabled={submitting}
                              onClick={() =>
                                void runAction(
                                  () => billing.reversePayment(p.id, reverseReason),
                                  () => setReversePayId(null),
                                )
                              }
                              className="rounded bg-rose-700 px-2.5 py-1 font-semibold text-white"
                            >
                              Post Reversal
                            </button>
                            <button
                              onClick={() => setReversePayId(null)}
                              className="rounded border border-slate-300 px-2 py-1 text-slate-600"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            onClick={() => {
                              setReversePayId(p.id);
                              setReverseReason('');
                            }}
                            className="inline-flex items-center gap-1 rounded border border-rose-200 bg-rose-50 px-2.5 py-1 font-semibold text-rose-800 hover:bg-rose-100"
                          >
                            <RotateCcw className="h-3 w-3" /> Reverse Payment
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Right: Invoices + Fines / Waivers / Void */}
        <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-slate-900">Invoices, Fines &amp; Waivers</h3>
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search resident / period..."
                className="rounded-lg border border-slate-300 pl-8 pr-3 py-1 text-xs"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {(['all', 'open', 'partial', 'overdue', 'paid', 'void'] as InvoiceFilter[]).map((f) => (
              <button
                key={f}
                onClick={() => setInvFilter(f)}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold uppercase ${
                  invFilter === f
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {f}
              </button>
            ))}
          </div>

          {filteredInvoices.length === 0 ? (
            <p className="rounded-lg bg-slate-50 p-4 text-xs text-slate-500">
              No invoices match the selected filter. Click <strong>Generate Monthly Invoices</strong> above to
              bill all occupied Phase 3 beds.
            </p>
          ) : (
            <div className="space-y-3 max-h-[42rem] overflow-y-auto pr-1">
              {filteredInvoices.map((inv) => {
                const remaining = Math.max(0, inv.totalMinor - inv.paidMinor);
                const overdue = isInvoiceOverdue(inv, todayIso);
                const unwaivedFines = inv.fineMinor - inv.waivedMinor;
                return (
                  <div key={inv.id} className="rounded-lg border border-slate-200 p-3.5 text-xs space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-bold text-slate-900">{inv.studentDisplayName}</span>
                        <span className="ml-2 font-mono text-slate-500">
                          {inv.period}
                          {inv.roomNumber ? ` · Rm ${inv.roomNumber}` : ''}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        {overdue && (
                          <span className="inline-flex items-center gap-1 rounded bg-rose-100 px-2 py-0.5 text-[10px] font-bold uppercase text-rose-800">
                            <Clock className="h-3 w-3" /> Overdue
                          </span>
                        )}
                        <span
                          className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                            inv.state === 'paid'
                              ? 'bg-emerald-100 text-emerald-800'
                              : inv.state === 'partial'
                                ? 'bg-sky-100 text-sky-800'
                                : inv.state === 'void'
                                  ? 'bg-slate-200 text-slate-600'
                                  : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {inv.state}
                        </span>
                      </div>
                    </div>

                    <div className="space-y-0.5 rounded bg-slate-50 p-2">
                      {inv.lines.map((ln) => (
                        <div key={ln.id} className="flex justify-between text-slate-700">
                          <span>{ln.label}</span>
                          <span className="font-mono tabular-nums">{formatPkrFromMinor(ln.amountMinor)}</span>
                        </div>
                      ))}
                    </div>

                    <div className="flex flex-wrap justify-between gap-2 text-slate-600">
                      <span>
                        Due {inv.dueDate} · Grace {inv.graceEndsDate}
                      </span>
                      <span className="font-mono tabular-nums">
                        Total {formatPkrFromMinor(inv.totalMinor)} · Paid {formatPkrFromMinor(inv.paidMinor)} ·{' '}
                        <strong className="text-slate-900">Due {formatPkrFromMinor(remaining)}</strong>
                      </span>
                    </div>

                    {inv.voidReason && <div className="text-slate-500">Voided: {inv.voidReason}</div>}

                    {inv.state !== 'void' && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        <button
                          disabled={submitting}
                          onClick={() =>
                            void runAction(() => billing.applyFineToInvoice(inv.id, { mode: 'late_fee' }))
                          }
                          className="rounded border border-amber-200 bg-amber-50 px-2 py-1 font-semibold text-amber-900 hover:bg-amber-100"
                        >
                          + Policy Late Fee
                        </button>
                        <button
                          disabled={submitting}
                          onClick={() => {
                            setFineTargetInvId(inv.id);
                            setWaiveTargetInvId(null);
                            setVoidTargetInvId(null);
                          }}
                          className="rounded border border-slate-200 bg-white px-2 py-1 font-medium text-slate-700 hover:bg-slate-50"
                        >
                          + Custom Fine
                        </button>
                        {unwaivedFines > 0 && fb.canReviewActiveHostel && (
                          <button
                            disabled={submitting}
                            onClick={() => {
                              setWaiveTargetInvId(inv.id);
                              setWaiveAmountPkr(String(Math.round(unwaivedFines / 100)));
                              setFineTargetInvId(null);
                              setVoidTargetInvId(null);
                            }}
                            className="rounded border border-sky-200 bg-sky-50 px-2 py-1 font-semibold text-sky-800 hover:bg-sky-100"
                          >
                            Waive Fine
                          </button>
                        )}
                        {inv.paidMinor === 0 && fb.canReviewActiveHostel && (
                          <button
                            disabled={submitting}
                            onClick={() => {
                              setVoidTargetInvId(inv.id);
                              setVoidReason('');
                              setFineTargetInvId(null);
                              setWaiveTargetInvId(null);
                            }}
                            className="inline-flex items-center gap-1 rounded border border-rose-200 bg-rose-50 px-2 py-1 font-semibold text-rose-800 hover:bg-rose-100"
                          >
                            <Ban className="h-3 w-3" /> Void
                          </button>
                        )}
                      </div>
                    )}

                    {fineTargetInvId === inv.id && (
                      <div className="flex flex-wrap gap-2 rounded bg-amber-50/70 p-2">
                        <input
                          type="number"
                          value={fineAmountPkr}
                          onChange={(e) => setFineAmountPkr(e.target.value)}
                          placeholder="PKR"
                          className="w-24 rounded border border-slate-300 bg-white px-2 py-1"
                        />
                        <input
                          value={fineReason}
                          onChange={(e) => setFineReason(e.target.value)}
                          placeholder="Fine reason"
                          className="flex-1 rounded border border-slate-300 bg-white px-2 py-1"
                        />
                        <button
                          disabled={submitting}
                          onClick={() =>
                            void runAction(
                              () =>
                                billing.applyFineToInvoice(inv.id, {
                                  mode: 'custom_fine',
                                  amountPkr: Number(fineAmountPkr),
                                  reason: fineReason,
                                }),
                              () => setFineTargetInvId(null),
                            )
                          }
                          className="rounded bg-amber-800 px-2.5 py-1 font-semibold text-white"
                        >
                          Apply
                        </button>
                        <button
                          onClick={() => setFineTargetInvId(null)}
                          className="rounded border border-slate-300 bg-white px-2 py-1"
                        >
                          Cancel
                        </button>
                      </div>
                    )}

                    {waiveTargetInvId === inv.id && (
                      <div className="flex flex-wrap gap-2 rounded bg-sky-50/70 p-2">
                        <input
                          type="number"
                          value={waiveAmountPkr}
                          onChange={(e) => setWaiveAmountPkr(e.target.value)}
                          placeholder="PKR"
                          className="w-24 rounded border border-slate-300 bg-white px-2 py-1"
                        />
                        <input
                          value={waiveReason}
                          onChange={(e) => setWaiveReason(e.target.value)}
                          placeholder="Waiver reason"
                          className="flex-1 rounded border border-slate-300 bg-white px-2 py-1"
                        />
                        <button
                          disabled={submitting}
                          onClick={() =>
                            void runAction(
                              () => billing.waiveInvoiceFine(inv.id, Number(waiveAmountPkr), waiveReason),
                              () => setWaiveTargetInvId(null),
                            )
                          }
                          className="rounded bg-sky-700 px-2.5 py-1 font-semibold text-white"
                        >
                          Confirm Waiver
                        </button>
                        <button
                          onClick={() => setWaiveTargetInvId(null)}
                          className="rounded border border-slate-300 bg-white px-2 py-1"
                        >
                          Cancel
                        </button>
                      </div>
                    )}

                    {voidTargetInvId === inv.id && (
                      <div className="flex flex-wrap gap-2 rounded bg-rose-50/70 p-2">
                        <input
                          value={voidReason}
                          onChange={(e) => setVoidReason(e.target.value)}
                          placeholder="Reason to void unpaid invoice"
                          className="flex-1 rounded border border-slate-300 bg-white px-2 py-1"
                        />
                        <button
                          disabled={submitting}
                          onClick={() =>
                            void runAction(
                              () => billing.voidInvoice(inv.id, voidReason),
                              () => setVoidTargetInvId(null),
                            )
                          }
                          className="rounded bg-rose-700 px-2.5 py-1 font-semibold text-white"
                        >
                          Confirm Void
                        </button>
                        <button
                          onClick={() => setVoidTargetInvId(null)}
                          className="rounded border border-slate-300 bg-white px-2 py-1"
                        >
                          Cancel
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Security Deposits Section (Separate Liability Account) */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Vault className="h-4 w-4 text-indigo-700" />
            <h3 className="text-sm font-bold text-slate-900">
              Security Deposits — Separate Liability Account (Not Rent Revenue)
            </h3>
          </div>
          <span className="text-xs text-slate-500">
            Held liability: <strong className="font-mono">{formatPkrFromMinor(financeStats.depositHeldMinor)}</strong>
          </span>
        </div>

        <div className="grid gap-3 rounded-lg bg-slate-50 p-3 sm:grid-cols-2 lg:grid-cols-5 text-xs">
          <select
            value={depStudentUid}
            onChange={(e) => setDepStudentUid(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-2"
          >
            <option value="">Select verified resident...</option>
            {residentOptions.map((r) => (
              <option key={r.uid} value={r.uid}>
                {r.name}
              </option>
            ))}
          </select>
          <input
            type="number"
            value={depReqPkr}
            onChange={(e) => setDepReqPkr(e.target.value)}
            placeholder="Required (PKR)"
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-2"
          />
          <input
            type="number"
            value={depAmountPkr}
            onChange={(e) => setDepAmountPkr(e.target.value)}
            placeholder="Received (PKR)"
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-2"
          />
          <input
            value={depReason}
            onChange={(e) => setDepReason(e.target.value)}
            placeholder="Receipt note"
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-2"
          />
          <button
            disabled={submitting || !depStudentUid}
            onClick={() => {
              const resObj = residentOptions.find((r) => r.uid === depStudentUid);
              if (!resObj) return;
              void runAction(() =>
                billing.recordDepositReceipt({
                  studentUid: resObj.uid,
                  studentDisplayName: resObj.name,
                  requiredPkr: Number(depReqPkr),
                  amountPkr: Number(depAmountPkr),
                  reason: depReason,
                }),
              );
            }}
            className="rounded-lg bg-indigo-700 px-3 py-2 font-semibold text-white hover:bg-indigo-800 disabled:opacity-40"
          >
            Record Deposit Held
          </button>
        </div>

        {billing.deposits.length === 0 ? (
          <p className="text-xs text-slate-500">No security deposits recorded yet.</p>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {billing.deposits.map((dep) => (
              <div key={dep.uid} className="rounded-lg border border-slate-200 p-3.5 text-xs space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-900">{dep.studentDisplayName}</span>
                  <span
                    className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                      dep.state === 'disputed'
                        ? 'bg-rose-100 text-rose-800'
                        : dep.state === 'held'
                          ? 'bg-indigo-100 text-indigo-800'
                          : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {dep.state}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-1 text-slate-600 font-mono tabular-nums">
                  <span>Required: {formatPkrFromMinor(dep.requiredMinor)}</span>
                  <span>Received: {formatPkrFromMinor(dep.receivedMinor)}</span>
                  <span className="font-bold text-indigo-800">Held: {formatPkrFromMinor(dep.heldMinor)}</span>
                  <span>Deducted: {formatPkrFromMinor(dep.deductedMinor)}</span>
                  <span>Refunded: {formatPkrFromMinor(dep.refundedMinor)}</span>
                </div>
                {dep.disputeNote && (
                  <div className="rounded bg-rose-50 p-2 text-rose-800">
                    <strong>Student Dispute:</strong> {dep.disputeNote}
                  </div>
                )}

                {dep.heldMinor > 0 && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      onClick={() => {
                        setSettleTargetUid(dep.uid);
                        setSettleKind('refund');
                        setSettleAmountPkr(String(Math.round(dep.heldMinor / 100)));
                        setSettleReason('Move-out deposit refund');
                        setSettleEvidence('');
                      }}
                      className="rounded bg-emerald-700 px-2.5 py-1 font-semibold text-white hover:bg-emerald-800"
                    >
                      Refund Deposit
                    </button>
                    {fb.canReviewActiveHostel && (
                      <button
                        onClick={() => {
                          setSettleTargetUid(dep.uid);
                          setSettleKind('deduction');
                          setSettleAmountPkr('1000');
                          setSettleReason('Room damage recovery');
                          setSettleEvidence('Checkout inspection photo / repair bill');
                        }}
                        className="inline-flex items-center gap-1 rounded border border-amber-300 bg-amber-50 px-2.5 py-1 font-semibold text-amber-900 hover:bg-amber-100"
                      >
                        <Gavel className="h-3 w-3" /> Damage Deduction
                      </button>
                    )}
                  </div>
                )}

                {settleTargetUid === dep.uid && (
                  <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-2.5">
                    <div className="font-semibold text-slate-900">
                      {settleKind === 'refund' ? 'Refund Deposit Liability' : 'Approve Damage Deduction'}
                    </div>
                    <div className="grid gap-2 sm:grid-cols-2">
                      <input
                        type="number"
                        value={settleAmountPkr}
                        onChange={(e) => setSettleAmountPkr(e.target.value)}
                        placeholder="Amount (PKR)"
                        className="rounded border border-slate-300 bg-white px-2 py-1"
                      />
                      <input
                        value={settleReason}
                        onChange={(e) => setSettleReason(e.target.value)}
                        placeholder="Reason"
                        className="rounded border border-slate-300 bg-white px-2 py-1"
                      />
                      {settleKind === 'deduction' && (
                        <input
                          value={settleEvidence}
                          onChange={(e) => setSettleEvidence(e.target.value)}
                          placeholder="Required evidence reference"
                          className="rounded border border-slate-300 bg-white px-2 py-1 sm:col-span-2"
                        />
                      )}
                    </div>
                    <div className="flex gap-2">
                      <button
                        disabled={submitting}
                        onClick={() =>
                          void runAction(
                            () =>
                              billing.settleDeposit({
                                studentUid: dep.uid,
                                kind: settleKind,
                                amountPkr: Number(settleAmountPkr),
                                reason: settleReason,
                                evidenceRef: settleEvidence,
                              }),
                            () => setSettleTargetUid(null),
                          )
                        }
                        className="rounded bg-slate-900 px-3 py-1 font-semibold text-white"
                      >
                        Confirm {settleKind === 'refund' ? 'Refund' : 'Deduction'}
                      </button>
                      <button
                        onClick={() => setSettleTargetUid(null)}
                        className="rounded border border-slate-300 bg-white px-2.5 py-1"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Receipts + Double-Entry Trial Balance & Immutable Ledger */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <FileCheck2 className="h-4 w-4 text-emerald-700" />
              <h3 className="text-sm font-bold text-slate-900">Serialized Receipt Register</h3>
            </div>
            <span className="font-mono text-xs text-slate-500">{billing.receipts.length} receipt(s)</span>
          </div>
          {billing.receipts.length === 0 ? (
            <p className="text-xs text-slate-500">Receipts are issued only after payment verification.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 text-[11px] uppercase text-slate-500">
                  <tr>
                    <th className="py-2 pr-3">Serial</th>
                    <th className="py-2 pr-3">Resident</th>
                    <th className="py-2 pr-3">Type</th>
                    <th className="py-2 pr-3">Issued</th>
                    <th className="py-2 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {billing.receipts.slice(0, 25).map((r) => (
                    <tr key={r.id} className="h-9">
                      <td className="pr-3 font-mono font-bold text-slate-900">{r.serial}</td>
                      <td className="pr-3 text-slate-700">{r.studentDisplayName}</td>
                      <td className="pr-3">
                        <span
                          className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                            r.kind === 'correction_receipt'
                              ? 'bg-rose-50 text-rose-800'
                              : r.documentState === 'superseded'
                                ? 'bg-slate-100 text-slate-500 line-through'
                                : 'bg-emerald-50 text-emerald-800'
                          }`}
                        >
                          {r.kind === 'correction_receipt' ? 'correction' : r.documentState}
                        </span>
                      </td>
                      <td className="pr-3 text-slate-500 tabular-nums">{formatKarachiTimestamp(r.issuedAt)}</td>
                      <td className="text-right font-mono font-semibold text-slate-900 tabular-nums">
                        {formatPkrFromMinor(r.amountMinor)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Scale className="h-4 w-4 text-slate-800" />
              <h3 className="text-sm font-bold text-slate-900">Trial Balance &amp; Outbox</h3>
            </div>
            <span className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-emerald-700">
              <ShieldCheck className="h-3.5 w-3.5" />
              Debits {formatPkrFromMinor(trialBalance.totalDebitsMinor)} = Credits{' '}
              {formatPkrFromMinor(trialBalance.totalCreditsMinor)}
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 text-[11px] uppercase text-slate-500">
                <tr>
                  <th className="py-2 pr-3">Account</th>
                  <th className="py-2 pr-3 text-right">Debits</th>
                  <th className="py-2 text-right">Credits</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {Object.entries(trialBalance.accounts).map(([account, row]) => (
                  <tr key={account} className="h-8">
                    <td className="pr-3 font-medium text-slate-800">{account}</td>
                    <td className="pr-3 text-right font-mono tabular-nums text-slate-700">
                      {formatPkrFromMinor(row.debitMinor)}
                    </td>
                    <td className="text-right font-mono tabular-nums text-slate-700">
                      {formatPkrFromMinor(row.creditMinor)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {billing.outbox.length > 0 && (
            <div className="border-t border-slate-200 pt-3">
              <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                Async Outbox Events ({billing.outbox.length})
              </div>
              <div className="space-y-1 max-h-32 overflow-y-auto text-[11px]">
                {billing.outbox.slice(0, 8).map((o) => (
                  <div key={o.id} className="flex justify-between text-slate-600">
                    <span className="font-mono">
                      {o.type} · {o.resourceRef}
                    </span>
                    <span className="uppercase text-amber-700">{o.state}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Immutable Ledger Entries */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <BookCheck className="h-4 w-4 text-slate-700" />
            <h3 className="text-sm font-bold text-slate-900">
              Append-Only Double-Entry Ledger (Immutable in Firestore Rules)
            </h3>
          </div>
          <span className="font-mono text-xs text-slate-500">{billing.ledger.length} entries</span>
        </div>
        {billing.ledger.length === 0 ? (
          <p className="text-xs text-slate-500">No ledger postings yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 text-[11px] uppercase text-slate-500">
                <tr>
                  <th className="py-2 pr-3">Date</th>
                  <th className="py-2 pr-3">Source</th>
                  <th className="py-2 pr-3">Description</th>
                  <th className="py-2 pr-3">Postings</th>
                  <th className="py-2 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {billing.ledger.slice(0, 25).map((entry) => (
                  <tr key={entry.id} className="h-9">
                    <td className="pr-3 font-mono text-slate-500 tabular-nums">{entry.effectiveDate}</td>
                    <td className="pr-3">
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase text-slate-700">
                        {entry.sourceType}
                      </span>
                    </td>
                    <td className="pr-3 text-slate-800">{entry.description}</td>
                    <td className="pr-3 font-mono text-[11px] text-slate-600">
                      {entry.postings
                        .map((p) =>
                          p.debitMinor > 0
                            ? `DR ${p.account} (${formatPkrFromMinor(p.debitMinor)})`
                            : `CR ${p.account} (${formatPkrFromMinor(p.creditMinor)})`,
                        )
                        .join(' / ')}
                    </td>
                    <td className="text-right font-mono font-semibold text-slate-900 tabular-nums">
                      {formatPkrFromMinor(entry.totalDebitMinor)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
