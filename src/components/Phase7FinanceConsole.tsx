import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Banknote,
  Briefcase,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Lock,
  LogIn,
  Plus,
  ReceiptText,
  RefreshCw,
  RotateCcw,
  Scale,
  ShieldAlert,
  Terminal,
  UserX,
  Wallet,
} from 'lucide-react';
import { signInWithGoogle } from '../firebase';
import { CommandResult } from '../hooks/useMaskanStore';
import { usePhase1Firebase } from '../hooks/usePhase1Firebase';
import { usePhase3Housing } from '../hooks/usePhase3Housing';
import { usePhase4Billing } from '../hooks/usePhase4Billing';
import {
  ExpenseCategory,
  StaffJobRole,
  usePhase7Finance,
} from '../hooks/usePhase7Finance';
import { getCurrentKarachiPeriod, getTodayKarachiIso } from '../utils/billingMath';
import {
  computeFinanceReportFromLedger,
  reconcileRegisterVsLedger,
} from '../utils/financeMath';
import { formatPkrFromMinor } from '../utils/format';

interface Phase7FinanceConsoleProps {
  fb: ReturnType<typeof usePhase1Firebase>;
  housing: ReturnType<typeof usePhase3Housing>;
  billing: ReturnType<typeof usePhase4Billing>;
  finance: ReturnType<typeof usePhase7Finance>;
  onNotify: (res: CommandResult) => void;
  onGoToPhase1: () => void;
  onGoToPhase2: () => void;
}

const JOB_ROLES: StaffJobRole[] = [
  'manager',
  'accountant',
  'gate_staff',
  'mess_staff',
  'cleaning_staff',
  'maintenance',
];

const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  'utilities',
  'maintenance',
  'mess_supplies',
  'cleaning',
  'security',
  'other',
];

export const Phase7FinanceConsole: React.FC<Phase7FinanceConsoleProps> = ({
  fb,
  housing,
  billing,
  finance,
  onNotify,
  onGoToPhase1,
  onGoToPhase2,
}) => {
  const [submitting, setSubmitting] = useState(false);

  // Report Period & Register Reconciliation
  const [reportPeriod, setReportPeriod] = useState<'all' | string>('all');
  const [payrollPeriod, setPayrollPeriod] = useState(getCurrentKarachiPeriod());
  const [registerCashPkr, setRegisterCashPkr] = useState('');

  // Create Staff Form
  const [showStaffForm, setShowStaffForm] = useState(false);
  const [stName, setStName] = useState('');
  const [stRole, setStRole] = useState<StaffJobRole>('mess_staff');
  const [stSalaryPkr, setStSalaryPkr] = useState('30000');
  const [stSchedule, setStSchedule] = useState<'monthly' | 'biweekly'>('monthly');
  const [stUid, setStUid] = useState('');
  const [stPhone, setStPhone] = useState('+923001112233');
  const [stCnic, setStCnic] = useState('35202-XXXXXXX-1');
  const [stIban, setStIban] = useState('');

  // Payout inline form
  const [payoutTargetId, setPayoutTargetId] = useState<string | null>(null);
  const [payoutMethod, setPayoutMethod] = useState<'cash' | 'bank_transfer_manual'>('cash');
  const [payoutRef, setPayoutRef] = useState('');

  // Expense Form
  const [expCat, setExpCat] = useState<ExpenseCategory>('utilities');
  const [expVendor, setExpVendor] = useState('');
  const [expDesc, setExpDesc] = useState('');
  const [expDate, setExpDate] = useState(getTodayKarachiIso());
  const [expAmountPkr, setExpAmountPkr] = useState('');
  const [expRef, setExpRef] = useState('');
  const [expProof, setExpProof] = useState('Physical bill / voucher verified');
  const [revTargetId, setRevTargetId] = useState<string | null>(null);
  const [revReason, setRevReason] = useState('');

  // F15 Support Grant Form
  const [grantCaseId, setGrantCaseId] = useState('SUP-2026-01');
  const [grantHostelId, setGrantHostelId] = useState(fb.activeHostel?.id || '');
  const [grantPurpose, setGrantPurpose] = useState('');

  const runAction = async (fn: () => Promise<CommandResult>, onSuccess?: () => void) => {
    setSubmitting(true);
    try {
      const res = await fn();
      onNotify(res);
      if (res.ok && onSuccess) onSuccess();
    } catch (err) {
      onNotify({
        ok: false,
        message: err instanceof Error ? err.message : 'Finance operation failed.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const metrics = useMemo(
    () => computeFinanceReportFromLedger(billing.ledger, reportPeriod),
    [billing.ledger, reportPeriod],
  );

  const liveRecon = useMemo(() => {
    const regMinor =
      registerCashPkr.trim() === ''
        ? metrics.cashNetFlowMinor
        : Math.round(Number(registerCashPkr) * 100);
    return reconcileRegisterVsLedger(metrics.cashNetFlowMinor, regMinor);
  }, [metrics.cashNetFlowMinor, registerCashPkr]);

  const occupiedBedCount = useMemo(
    () => housing.beds.filter((b) => b.status === 'occupied').length,
    [housing.beds],
  );

  const handleCsvDownload = async () => {
    setSubmitting(true);
    try {
      const { res, csv } = await finance.exportFinanceCsv(reportPeriod);
      onNotify(res);
      if (res.ok && csv) {
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `maskan-finance-${reportPeriod}.csv`;
        a.click();
        URL.revokeObjectURL(url);
      }
    } finally {
      setSubmitting(false);
    }
  };

  // 1. Auth Gate
  if (!fb.authReady || !fb.user) {
    return (
      <div className="mx-auto max-w-2xl rounded-2xl border border-border bg-card/90 p-8 text-center space-y-4">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-700">
          <Wallet className="h-6 w-6" />
        </div>
        <h2 className="text-lg font-bold text-foreground">Staff, Payroll &amp; Finance Dashboard</h2>
        <p className="text-sm text-muted-foreground">
          Sign in with your verified Google account to manage hostel staff, monthly payroll runs, operating
          expenses, accrual vs. cash reporting, and scoped platform support grants.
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

  // 2. No Hostel Gate (allow F15 platform admin panel if platform admin)
  if (!fb.activeHostel && !fb.isPlatformAdmin) {
    return (
      <div className="mx-auto max-w-2xl rounded-2xl border border-amber-200 bg-amber-500/10 p-7 space-y-4">
        <div className="flex items-center gap-2 text-amber-700 dark:text-amber-300 font-bold text-base">
          <AlertTriangle className="h-5 w-5 text-amber-700" />
          No Hostel Selected Yet
        </div>
        <p className="text-sm text-amber-700 dark:text-amber-300/80">
          Provision a hostel or redeem an invite in Hostel Setup before opening Staff &amp; Finance.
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

  // 3. Non-finance member / Staff own-payslip view
  if (fb.activeHostel && !finance.isFinance && !fb.isPlatformAdmin) {
    if (fb.ownMemberStatus !== 'active') {
      return (
        <div className="mx-auto max-w-2xl rounded-2xl border border-amber-300 bg-amber-500/10 p-7 space-y-4">
          <div className="flex items-center gap-2 text-amber-700 dark:text-amber-300 font-bold text-base">
            <ShieldAlert className="h-5 w-5 text-amber-700" />
            Staff &amp; Finance Locked
          </div>
          <p className="text-sm text-amber-700 dark:text-amber-300/85">
            Active membership required. Complete resident onboarding or ask the hostel owner for role assignment.
          </p>
          <button
            onClick={onGoToPhase2}
            className="rounded-lg bg-amber-800 px-4 py-2 text-xs font-semibold text-white"
          >
            Go to Resident Onboarding
          </button>
        </div>
      );
    }

    return (
      <div className="space-y-6">
        <div className="rounded-xl border border-border bg-card/90 p-5">
          <h2 className="text-base font-bold text-foreground">
            My Staff Profile &amp; Payslips ({fb.activeHostel.name})
          </h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Scoped staff access: you can only view your own salary schedule and payslips. Other employees&apos;
            salaries and hostel finance ledgers are denied by Firestore Rules.
          </p>
        </div>

        <div className="rounded-xl border border-border bg-card/90 p-5 space-y-3">
          <h3 className="text-sm font-bold text-foreground">My Payslips ({finance.payrollRuns.length})</h3>
          {finance.payrollRuns.length === 0 ? (
            <p className="text-xs text-muted-foreground">No payslips issued for your linked UID yet.</p>
          ) : (
            <div className="space-y-2">
              {finance.payrollRuns.map((pr) => (
                <div
                  key={pr.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border p-3 text-xs"
                >
                  <div>
                    <div className="font-bold text-foreground">
                      Period {pr.period} · {pr.jobRole}
                    </div>
                    {pr.payoutRef && (
                      <div className="text-muted-foreground">
                        Payout Ref: <code>{pr.payoutRef}</code> ({pr.payoutMethod})
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-foreground">
                      {formatPkrFromMinor(pr.salaryMinor)}
                    </span>
                    <span className="rounded bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold uppercase text-emerald-700 dark:text-emerald-300">
                      {pr.state}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  // 4. Owner / Manager / Accountant + Optional F15 Platform Ops Console
  return (
    <div className="space-y-6">
      {fb.activeHostel && finance.isFinance && (
        <>
          {/* Header */}
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border bg-card/90 p-5">
            <div>
              <div className="flex items-center gap-2">
                <span className="rounded bg-emerald-500/15 px-2 py-0.5 text-[11px] font-bold uppercase text-emerald-700 dark:text-emerald-300">
                  Staff &amp; Finance
                </span>
                <h2 className="text-base font-bold text-foreground">
                  {fb.activeHostel.name}: Staff, Payroll &amp; Finance Dashboard
                </h2>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                Ledger-backed Accrual Profit vs. Cash Flow, 1-per-employee-period payroll, operating expenses,
                register reconciliation, and formula-safe CSV export.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={reportPeriod}
                onChange={(e) => setReportPeriod(e.target.value)}
                className="rounded-lg border border-border bg-card/90 px-2.5 py-1.5 text-xs font-medium"
              >
                <option value="all">All Periods</option>
                <option value={payrollPeriod}>{payrollPeriod}</option>
              </select>
              <button
                disabled={submitting}
                onClick={() => void handleCsvDownload()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card/90 px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-muted/45"
              >
                <Download className="h-3.5 w-3.5" /> Export Scoped CSV
              </button>
              <button
                onClick={() => void finance.loadPhase7Data()}
                disabled={finance.loadingPhase7}
                className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-foreground/90 hover:bg-muted/45"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${finance.loadingPhase7 ? 'animate-spin' : ''}`} />
              </button>
            </div>
          </div>

          {/* Accrual vs Cash Dashboard */}
          <div className="grid gap-4 lg:grid-cols-3">
            {/* Accrual Basis Card */}
            <div className="rounded-xl border border-border bg-card/90 p-5 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wide text-emerald-700 dark:text-emerald-300">
                  Accrual Operating Basis
                </span>
                <Scale className="h-4 w-4 text-emerald-700" />
              </div>
              <div className="space-y-1 text-xs">
                <div className="flex justify-between text-muted-foreground">
                  <span>Rent + Mess + Fines + Recovery</span>
                  <span className="font-mono font-semibold text-foreground">
                    {formatPkrFromMinor(metrics.accrualRevenueMinor)}
                  </span>
                </div>
                <div className="flex justify-between text-muted-foreground">
                  <span>Salary Expense (Approved)</span>
                  <span className="font-mono text-rose-700">
                    -{formatPkrFromMinor(metrics.salaryExpenseMinor)}
                  </span>
                </div>
                <div className="flex justify-between text-muted-foreground">
                  <span>Operating Expenses</span>
                  <span className="font-mono text-rose-700">
                    -{formatPkrFromMinor(metrics.operatingExpenseMinor)}
                  </span>
                </div>
              </div>
              <div className="border-t border-border pt-2 flex items-center justify-between">
                <span className="text-xs font-bold text-foreground">Accrual Operating Profit</span>
                <span
                  className={`font-mono text-lg font-bold tabular-nums ${
                    metrics.operatingProfitMinor >= 0 ? 'text-emerald-700' : 'text-rose-700'
                  }`}
                >
                  {formatPkrFromMinor(metrics.operatingProfitMinor)}
                </span>
              </div>
            </div>

            {/* Cash Basis Card */}
            <div className="rounded-xl border border-border bg-card/90 p-5 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wide text-sky-700 dark:text-sky-300">
                  Cash Flow Basis (Not Profit)
                </span>
                <Banknote className="h-4 w-4 text-sky-700" />
              </div>
              <div className="space-y-1 text-xs">
                <div className="flex justify-between text-muted-foreground">
                  <span>Total Cash Inflow (Receipts + Deposits)</span>
                  <span className="font-mono font-semibold text-emerald-700">
                    +{formatPkrFromMinor(metrics.cashInflowMinor)}
                  </span>
                </div>
                <div className="flex justify-between text-muted-foreground">
                  <span>Cash Outflow (Payroll + Exp + Refunds)</span>
                  <span className="font-mono text-rose-700">
                    -{formatPkrFromMinor(metrics.cashOutflowMinor)}
                  </span>
                </div>
                <div className="flex justify-between text-muted-foreground">
                  <span>Occupied Beds</span>
                  <span className="font-mono">
                    {occupiedBedCount} / {housing.beds.length}
                  </span>
                </div>
              </div>
              <div className="border-t border-border pt-2 flex items-center justify-between">
                <span className="text-xs font-bold text-foreground">Cash Net Flow</span>
                <span className="font-mono text-lg font-bold text-sky-700 dark:text-sky-300 tabular-nums">
                  {formatPkrFromMinor(metrics.cashNetFlowMinor)}
                </span>
              </div>
            </div>

            {/* Balance Sheet & Register Reconciliation */}
            <div className="rounded-xl border border-border bg-card/90 p-5 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wide text-indigo-600 dark:text-indigo-400 dark:text-indigo-300">
                  Liabilities &amp; Reconciliation
                </span>
                <FileSpreadsheet className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
              </div>
              <div className="space-y-1 text-xs">
                <div className="flex justify-between text-muted-foreground">
                  <span>Accounts Receivable</span>
                  <span className="font-mono font-semibold">{formatPkrFromMinor(metrics.receivableMinor)}</span>
                </div>
                <div className="flex justify-between text-muted-foreground">
                  <span>Payroll Payable (Unpaid Approved)</span>
                  <span className="font-mono font-semibold">
                    {formatPkrFromMinor(metrics.payrollPayableMinor)}
                  </span>
                </div>
                <div className="flex justify-between text-indigo-600 dark:text-indigo-400 dark:text-indigo-300 font-semibold">
                  <span>Deposit Liability (Excluded from Profit)</span>
                  <span className="font-mono">{formatPkrFromMinor(metrics.depositLiabilityMinor)}</span>
                </div>
              </div>
              <div className="border-t border-border pt-2 flex items-center gap-2 text-xs">
                <input
                  type="number"
                  value={registerCashPkr}
                  onChange={(e) => setRegisterCashPkr(e.target.value)}
                  placeholder={`Register PKR (${Math.round(metrics.cashNetFlowMinor / 100)})`}
                  className="flex-1 rounded border border-border px-2 py-1"
                />
                <button
                  disabled={submitting}
                  onClick={() =>
                    void runAction(() =>
                      finance.saveFinanceReportSnapshot(
                        reportPeriod,
                        registerCashPkr.trim() === ''
                          ? Math.round(metrics.cashNetFlowMinor / 100)
                          : Number(registerCashPkr),
                      ),
                    )
                  }
                  className="rounded bg-primary px-2.5 py-1 font-semibold text-primary-foreground"
                >
                  Reconcile
                </button>
              </div>
              <div className="text-[11px]">
                {liveRecon.reconciliationState === 'matched' ? (
                  <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Ledger &amp; Register Matched (PKR 0 variance)
                  </span>
                ) : (
                  <span className="font-semibold text-rose-700">
                    Discrepancy: {formatPkrFromMinor(liveRecon.discrepancyMinor)}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Staff Management + Payroll Runs */}
          <div className="grid gap-6 lg:grid-cols-2">
            {/* Staff Roster */}
            <section className="rounded-xl border border-border bg-card/90 p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Briefcase className="h-4 w-4 text-emerald-700" />
                  <h3 className="text-sm font-bold text-foreground">
                    Staff Directory &amp; Restricted Identity ({finance.staffList.length})
                  </h3>
                </div>
                {finance.isOwnerOrReviewer && (
                  <button
                    onClick={() => setShowStaffForm((v) => !v)}
                    className="inline-flex items-center gap-1 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground"
                  >
                    <Plus className="h-3.5 w-3.5" /> Add Staff
                  </button>
                )}
              </div>

              {showStaffForm && finance.isOwnerOrReviewer && (
                <div className="grid gap-2 rounded-lg bg-muted/45 p-3 sm:grid-cols-2 text-xs">
                  <input
                    value={stName}
                    onChange={(e) => setStName(e.target.value)}
                    placeholder="Full Name"
                    className="rounded border border-border bg-card/90 px-2.5 py-1.5"
                  />
                  <select
                    value={stRole}
                    onChange={(e) => setStRole(e.target.value as StaffJobRole)}
                    className="rounded border border-border bg-card/90 px-2.5 py-1.5"
                  >
                    {JOB_ROLES.map((r) => (
                      <option key={r} value={r}>
                        {r.replace('_', ' ')}
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    value={stSalaryPkr}
                    onChange={(e) => setStSalaryPkr(e.target.value)}
                    placeholder="Monthly Salary (PKR)"
                    className="rounded border border-border bg-card/90 px-2.5 py-1.5"
                  />
                  <select
                    value={stSchedule}
                    onChange={(e) => setStSchedule(e.target.value as 'monthly' | 'biweekly')}
                    className="rounded border border-border bg-card/90 px-2.5 py-1.5"
                  >
                    <option value="monthly">Monthly Schedule</option>
                    <option value="biweekly">Biweekly Schedule</option>
                  </select>
                  <input
                    value={stPhone}
                    onChange={(e) => setStPhone(e.target.value)}
                    placeholder="Private Phone"
                    className="rounded border border-border bg-card/90 px-2.5 py-1.5"
                  />
                  <input
                    value={stCnic}
                    onChange={(e) => setStCnic(e.target.value)}
                    placeholder="Private Masked CNIC"
                    className="rounded border border-border bg-card/90 px-2.5 py-1.5"
                  />
                  <input
                    value={stIban}
                    onChange={(e) => setStIban(e.target.value)}
                    placeholder="Private Masked Bank/Wallet (optional)"
                    className="rounded border border-border bg-card/90 px-2.5 py-1.5"
                  />
                  <input
                    value={stUid}
                    onChange={(e) => setStUid(e.target.value)}
                    placeholder="Linked Auth UID (optional)"
                    className="rounded border border-border bg-card/90 px-2.5 py-1.5 font-mono"
                  />
                  <button
                    disabled={submitting}
                    onClick={() =>
                      void runAction(
                        () =>
                          finance.createStaff({
                            displayName: stName,
                            jobRole: stRole,
                            salaryPkr: Number(stSalaryPkr),
                            schedule: stSchedule,
                            delegatedPermissions: [stRole],
                            startDate: getTodayKarachiIso(),
                            uid: stUid || undefined,
                            phone: stPhone,
                            cnicMasked: stCnic,
                            bankIbanMasked: stIban || undefined,
                          }),
                        () => {
                          setStName('');
                          setStUid('');
                          setShowStaffForm(false);
                        },
                      )
                    }
                    className="rounded bg-emerald-700 py-1.5 font-semibold text-white sm:col-span-2"
                  >
                    Save Staff &amp; Private Record
                  </button>
                </div>
              )}

              {finance.staffList.length === 0 ? (
                <p className="text-xs text-muted-foreground">No staff employees added yet.</p>
              ) : (
                <div className="space-y-2">
                  {finance.staffList.map((st) => {
                    const priv = finance.staffPrivateMap[st.id];
                    return (
                      <div
                        key={st.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border p-3 text-xs"
                      >
                        <div>
                          <div className="font-bold text-foreground">
                            {st.displayName}{' '}
                            <span className="ml-1 rounded bg-secondary px-1.5 py-0.5 text-[10px] uppercase text-muted-foreground">
                              {st.jobRole.replace('_', ' ')}
                            </span>
                          </div>
                          <div className="text-muted-foreground font-mono">
                            Salary: {formatPkrFromMinor(st.salaryMinor)} ({st.schedule}) · Start {st.startDate}
                            {st.endDate ? ` · Ended ${st.endDate}` : ''}
                          </div>
                          {priv ? (
                            <div className="text-[11px] text-muted-foreground">
                              Private: {priv.phone} · CNIC {priv.cnicMasked}
                            </div>
                          ) : (
                            <div className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                              <Lock className="h-3 w-3" /> Private contact restricted to owner/manager
                            </div>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          <span
                            className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                              st.status === 'active'
                                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                : 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                            }`}
                          >
                            {st.status}
                          </span>
                          {st.status === 'active' && finance.isOwnerOrReviewer && (
                            <button
                              disabled={submitting}
                              onClick={() => void runAction(() => finance.terminateStaff(st.id))}
                              className="inline-flex items-center gap-1 rounded border border-rose-200 bg-rose-500/10 px-2 py-1 font-semibold text-rose-700 dark:text-rose-300 hover:bg-rose-500/15"
                            >
                              <UserX className="h-3 w-3" /> Terminate
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Payroll Runs & Manual Payouts */}
            <section className="rounded-xl border border-border bg-card/90 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-foreground">
                  Payroll Obligations (1 per Employee-Period)
                </h3>
                <div className="flex items-center gap-2">
                  <input
                    type="month"
                    value={payrollPeriod}
                    onChange={(e) => setPayrollPeriod(e.target.value)}
                    className="rounded border border-border px-2 py-1 text-xs"
                  />
                  <button
                    disabled={submitting}
                    onClick={() => void runAction(() => finance.createPayrollRun(payrollPeriod))}
                    className="rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800"
                  >
                    Create Payroll Run
                  </button>
                </div>
              </div>

              {finance.payrollRuns.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  No payroll runs generated yet. Add active staff and click <strong>Create Payroll Run</strong>.
                </p>
              ) : (
                <div className="space-y-2.5 max-h-96 overflow-y-auto pr-1">
                  {finance.payrollRuns.map((pr) => (
                    <div key={pr.id} className="rounded-lg border border-border p-3 text-xs space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-foreground">
                          {pr.staffName} · {pr.period}
                        </span>
                        <span
                          className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                            pr.state === 'paid'
                              ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                              : pr.state === 'approved'
                                ? 'bg-sky-500/15 text-sky-700 dark:text-sky-300'
                                : pr.state === 'rejected'
                                  ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                                  : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                          }`}
                        >
                          {pr.state}
                        </span>
                      </div>
                      <div className="text-muted-foreground font-mono">
                        {formatPkrFromMinor(pr.salaryMinor)} · {pr.jobRole}
                        {pr.payoutRef && ` · Paid Ref: ${pr.payoutRef}`}
                      </div>

                      {pr.state === 'draft' && finance.isOwnerOrReviewer && (
                        <div className="flex gap-2">
                          <button
                            disabled={submitting}
                            onClick={() => void runAction(() => finance.approvePayroll(pr.id, 'approved'))}
                            className="rounded bg-emerald-700 px-2.5 py-1 font-semibold text-white"
                          >
                            Approve (Post Expense)
                          </button>
                          <button
                            disabled={submitting}
                            onClick={() =>
                              void runAction(() =>
                                finance.approvePayroll(pr.id, 'rejected', 'Rejected by owner'),
                              )
                            }
                            className="rounded border border-rose-200 bg-rose-500/10 px-2.5 py-1 font-semibold text-rose-700 dark:text-rose-300"
                          >
                            Reject
                          </button>
                        </div>
                      )}

                      {pr.state === 'approved' && (
                        <div className="space-y-2">
                          {payoutTargetId === pr.id ? (
                            <div className="flex flex-wrap gap-2">
                              <select
                                value={payoutMethod}
                                onChange={(e) =>
                                  setPayoutMethod(e.target.value as 'cash' | 'bank_transfer_manual')
                                }
                                className="rounded border border-border px-2 py-1"
                              >
                                <option value="cash">Cash</option>
                                <option value="bank_transfer_manual">Manual Bank Transfer</option>
                              </select>
                              <input
                                value={payoutRef}
                                onChange={(e) => setPayoutRef(e.target.value)}
                                placeholder="Unique Payout Ref (e.g. SAL-DEC-01)"
                                className="flex-1 rounded border border-border px-2 py-1"
                              />
                              <button
                                disabled={submitting}
                                onClick={() =>
                                  void runAction(
                                    () => finance.recordSalaryPayout(pr.id, payoutMethod, payoutRef),
                                    () => {
                                      setPayoutTargetId(null);
                                      setPayoutRef('');
                                    },
                                  )
                                }
                                className="rounded bg-primary px-2.5 py-1 font-semibold text-primary-foreground"
                              >
                                Confirm Payout
                              </button>
                            </div>
                          ) : (
                            <button
                              onClick={() => {
                                setPayoutTargetId(pr.id);
                                setPayoutRef(`SAL-${pr.period}-${pr.staffId.slice(-4).toUpperCase()}`);
                              }}
                              className="rounded bg-primary px-2.5 py-1 font-semibold text-primary-foreground"
                            >
                              Record Manual Payout
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* Operating Expenses & Reversals */}
          <section className="rounded-xl border border-border bg-card/90 p-5 space-y-4">
            <div className="flex items-center gap-2">
              <ReceiptText className="h-4 w-4 text-emerald-700" />
              <h3 className="text-sm font-bold text-foreground">
                Operating Expenses &amp; Compensating Reversals ({finance.expenses.length})
              </h3>
            </div>

            <div className="grid gap-2 rounded-lg bg-muted/45 p-3 sm:grid-cols-2 lg:grid-cols-6 text-xs">
              <select
                value={expCat}
                onChange={(e) => setExpCat(e.target.value as ExpenseCategory)}
                className="rounded border border-border bg-card/90 px-2.5 py-2"
              >
                {EXPENSE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c.replace('_', ' ')}
                  </option>
                ))}
              </select>
              <input
                value={expVendor}
                onChange={(e) => setExpVendor(e.target.value)}
                placeholder="Vendor (e.g. LESCO)"
                className="rounded border border-border bg-card/90 px-2.5 py-2"
              />
              <input
                value={expDesc}
                onChange={(e) => setExpDesc(e.target.value)}
                placeholder="Description"
                className="rounded border border-border bg-card/90 px-2.5 py-2"
              />
              <input
                type="number"
                value={expAmountPkr}
                onChange={(e) => setExpAmountPkr(e.target.value)}
                placeholder="Amount (PKR)"
                className="rounded border border-border bg-card/90 px-2.5 py-2"
              />
              <input
                value={expRef}
                onChange={(e) => setExpRef(e.target.value)}
                placeholder="Unique Bill Ref"
                className="rounded border border-border bg-card/90 px-2.5 py-2"
              />
              <input
                type="date"
                value={expDate}
                onChange={(e) => setExpDate(e.target.value)}
                className="rounded border border-border bg-card/90 px-2.5 py-2"
              />
              <input
                value={expProof}
                onChange={(e) => setExpProof(e.target.value)}
                placeholder="Proof / Voucher note"
                className="rounded border border-border bg-card/90 px-2.5 py-2 sm:col-span-2 lg:col-span-4"
              />
              <button
                disabled={submitting}
                onClick={() =>
                  void runAction(
                    () =>
                      finance.recordExpense({
                        category: expCat,
                        vendor: expVendor,
                        description: expDesc,
                        incurredDate: expDate,
                        amountPkr: Number(expAmountPkr),
                        proofNote: expProof,
                        referenceKey: expRef,
                      }),
                    () => {
                      setExpVendor('');
                      setExpDesc('');
                      setExpAmountPkr('');
                      setExpRef('');
                    },
                  )
                }
                className="rounded-lg bg-primary px-3 py-2 font-semibold text-primary-foreground hover:bg-primary/90"
              >
                Record Expense
              </button>
            </div>

            {finance.expenses.length > 0 && (
              <div className="space-y-2">
                {finance.expenses.map((exp) => (
                  <div
                    key={exp.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border p-3 text-xs"
                  >
                    <div>
                      <div className="font-bold text-foreground">
                        {exp.vendor}: {exp.description}{' '}
                        <span className="ml-1 rounded bg-secondary px-1.5 py-0.5 text-[10px] uppercase text-muted-foreground">
                          {exp.category}
                        </span>
                      </div>
                      <div className="text-muted-foreground font-mono">
                        {exp.incurredDate} · Ref: {exp.referenceKey}
                      </div>
                      {exp.reversalReason && (
                        <div className="text-rose-700">Reversed: {exp.reversalReason}</div>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-foreground">
                        {formatPkrFromMinor(exp.amountMinor)}
                      </span>
                      <span
                        className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                          exp.state === 'approved'
                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                            : 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                        }`}
                      >
                        {exp.state}
                      </span>
                      {exp.state === 'approved' && (
                        <>
                          {revTargetId === exp.id ? (
                            <div className="flex gap-1">
                              <input
                                value={revReason}
                                onChange={(e) => setRevReason(e.target.value)}
                                placeholder="Reason"
                                className="rounded border border-border px-2 py-1"
                              />
                              <button
                                disabled={submitting}
                                onClick={() =>
                                  void runAction(
                                    () => finance.reverseExpense(exp.id, revReason),
                                    () => setRevTargetId(null),
                                  )
                                }
                                className="rounded bg-rose-700 px-2 py-1 font-semibold text-white"
                              >
                                Post
                              </button>
                            </div>
                          ) : (
                            <button
                              onClick={() => {
                                setRevTargetId(exp.id);
                                setRevReason('');
                              }}
                              className="inline-flex items-center gap-1 rounded border border-rose-200 bg-rose-500/10 px-2 py-1 font-semibold text-rose-700 dark:text-rose-300"
                            >
                              <RotateCcw className="h-3 w-3" /> Reverse
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </>
      )}

      {/* Phase 7 Operational Extension (F15): Platform Ops Control Plane */}
      {fb.isPlatformAdmin && (
        <section className="rounded-xl border border-indigo-200 bg-indigo-500/10 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Terminal className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
              <h3 className="text-sm font-bold text-indigo-950">
                Platform Operations &amp; Support Grants
              </h3>
            </div>
            <span className="font-mono text-xs text-indigo-600 dark:text-indigo-400">
              {fb.allPlatformHostels.length} tenant(s) · {fb.platformAudit.length} platform audit event(s)
            </span>
          </div>
          <p className="text-xs text-indigo-900/80">
            Platform staff view redacted health and grant controls only. Support grants require an independent
            approver (requester cannot self-approve).
          </p>

          <div className="grid gap-2 sm:grid-cols-4 text-xs">
            <input
              value={grantHostelId || fb.activeHostel?.id || ''}
              onChange={(e) => setGrantHostelId(e.target.value)}
              placeholder="Target Hostel ID"
              className="rounded border border-indigo-200 bg-card/90 px-2.5 py-1.5 font-mono"
            />
            <input
              value={grantCaseId}
              onChange={(e) => setGrantCaseId(e.target.value)}
              placeholder="Support Case ID"
              className="rounded border border-indigo-200 bg-card/90 px-2.5 py-1.5 font-mono"
            />
            <input
              value={grantPurpose}
              onChange={(e) => setGrantPurpose(e.target.value)}
              placeholder="Scoped diagnostic purpose"
              className="rounded border border-indigo-200 bg-card/90 px-2.5 py-1.5"
            />
            <button
              disabled={submitting}
              onClick={() =>
                void runAction(
                  () =>
                    finance.requestSupportGrant(
                      grantHostelId || fb.activeHostel?.id || '',
                      grantCaseId,
                      grantPurpose,
                    ),
                  () => setGrantPurpose(''),
                )
              }
              className="rounded-lg bg-indigo-700 px-3 py-1.5 font-semibold text-white hover:bg-indigo-800"
            >
              Request Support Grant
            </button>
          </div>

          {finance.platformGrants.length > 0 && (
            <div className="space-y-2">
              {finance.platformGrants.map((g) => (
                <div
                  key={g.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-indigo-200 bg-card/90 p-3 text-xs"
                >
                  <div>
                    <div className="font-bold text-foreground">
                      {g.caseId} · Hostel <code>{g.targetHostelId}</code>
                    </div>
                    <div className="text-muted-foreground">{g.purpose}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="rounded bg-indigo-500/15 px-2 py-0.5 text-[10px] font-bold uppercase text-indigo-600 dark:text-indigo-400 dark:text-indigo-300">
                      {g.status}
                    </span>
                    {g.status === 'pending_approval' && (
                      <button
                        disabled={submitting}
                        onClick={() => void runAction(() => finance.approveOrRevokeGrant(g.id, 'active'))}
                        className="rounded bg-emerald-700 px-2.5 py-1 font-semibold text-white"
                      >
                        Approve
                      </button>
                    )}
                    {g.status !== 'revoked' && (
                      <button
                        disabled={submitting}
                        onClick={() => void runAction(() => finance.approveOrRevokeGrant(g.id, 'revoked'))}
                        className="rounded border border-rose-200 bg-rose-500/10 px-2.5 py-1 font-semibold text-rose-700 dark:text-rose-300"
                      >
                        Revoke
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
};
