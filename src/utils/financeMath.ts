import type { BillingPosting } from './billingMath';

export interface FinanceReportMetrics {
  rentRevenueMinor: number;
  messRevenueMinor: number;
  fineRevenueMinor: number;
  damageRecoveryMinor: number;
  accrualRevenueMinor: number;
  salaryExpenseMinor: number;
  operatingExpenseMinor: number;
  accrualExpenseMinor: number;
  operatingProfitMinor: number;
  cashInflowMinor: number;
  cashOutflowMinor: number;
  cashNetFlowMinor: number;
  receivableMinor: number;
  payrollPayableMinor: number;
  depositLiabilityMinor: number;
  ledgerTotalDebitsMinor: number;
  ledgerTotalCreditsMinor: number;
  ledgerBalanced: boolean;
}

export function computeFinanceReportFromLedger(
  entries: { effectiveDate?: string; postings: BillingPosting[] }[],
  periodFilter?: string,
): FinanceReportMetrics {
  const acc: Record<string, { debit: number; credit: number }> = {};
  let totalDebits = 0;
  let totalCredits = 0;

  for (const entry of entries) {
    if (periodFilter && periodFilter !== 'all' && entry.effectiveDate && !entry.effectiveDate.startsWith(periodFilter)) {
      continue;
    }
    for (const p of entry.postings) {
      totalDebits += p.debitMinor;
      totalCredits += p.creditMinor;
      if (!acc[p.account]) acc[p.account] = { debit: 0, credit: 0 };
      acc[p.account].debit += p.debitMinor;
      acc[p.account].credit += p.creditMinor;
    }
  }

  const creditNet = (name: string) => (acc[name]?.credit ?? 0) - (acc[name]?.debit ?? 0);
  const debitNet = (name: string) => (acc[name]?.debit ?? 0) - (acc[name]?.credit ?? 0);

  const rentRevenueMinor = creditNet('Rent Revenue');
  const messRevenueMinor = creditNet('Mess Revenue');
  const fineRevenueMinor = creditNet('Fine Revenue');
  const damageRecoveryMinor = creditNet('Damage Recovery');
  const accrualRevenueMinor =
    rentRevenueMinor + messRevenueMinor + fineRevenueMinor + damageRecoveryMinor;

  const salaryExpenseMinor = debitNet('Salary Expense');
  const operatingExpenseMinor = debitNet('Operating Expense');
  const accrualExpenseMinor = salaryExpenseMinor + operatingExpenseMinor;
  const operatingProfitMinor = accrualRevenueMinor - accrualExpenseMinor;

  const cashInflowMinor = acc['Cash']?.debit ?? 0;
  const cashOutflowMinor = acc['Cash']?.credit ?? 0;
  const cashNetFlowMinor = cashInflowMinor - cashOutflowMinor;

  const receivableMinor = debitNet('Accounts Receivable');
  const payrollPayableMinor = creditNet('Payroll Payable');
  const depositLiabilityMinor = creditNet('Deposit Liability');

  return {
    rentRevenueMinor,
    messRevenueMinor,
    fineRevenueMinor,
    damageRecoveryMinor,
    accrualRevenueMinor,
    salaryExpenseMinor,
    operatingExpenseMinor,
    accrualExpenseMinor,
    operatingProfitMinor,
    cashInflowMinor,
    cashOutflowMinor,
    cashNetFlowMinor,
    receivableMinor,
    payrollPayableMinor,
    depositLiabilityMinor,
    ledgerTotalDebitsMinor: totalDebits,
    ledgerTotalCreditsMinor: totalCredits,
    ledgerBalanced: totalDebits === totalCredits,
  };
}

export function reconcileRegisterVsLedger(
  ledgerCashNetMinor: number,
  registerCashMinor: number,
): { discrepancyMinor: number; reconciliationState: 'matched' | 'discrepancy' } {
  const discrepancyMinor = Math.round(registerCashMinor) - Math.round(ledgerCashNetMinor);
  return {
    discrepancyMinor,
    reconciliationState: discrepancyMinor === 0 ? 'matched' : 'discrepancy',
  };
}

export function sanitizeCsvCell(raw: string | number | boolean | null | undefined): string {
  const str = String(raw ?? '');
  const trimmedLeading = str.replace(/^[\s]+/, '');
  const dangerous =
    /^[=+\-@\t\r]/.test(str) || /^[=+\-@]/.test(trimmedLeading);
  const safe = dangerous ? `'${str}` : str;
  const escaped = safe.replace(/"/g, '""');
  return `"${escaped}"`;
}

export function buildFinanceExportCsv(input: {
  hostelName: string;
  period: string;
  metrics: FinanceReportMetrics;
  entries: {
    effectiveDate: string;
    sourceType: string;
    sourceId: string;
    description: string;
    totalDebitMinor: number;
  }[];
}): string {
  const lines: string[] = [];
  lines.push(['Hostel', 'Period', 'Basis', 'Metric', 'Amount (PKR)'].map(sanitizeCsvCell).join(','));
  const toPkr = (minor: number) => (minor / 100).toFixed(2);
  const rows: [string, string, string][] = [
    ['Accrual', 'Operating Revenue (Rent+Mess+Fines+Recovery)', toPkr(input.metrics.accrualRevenueMinor)],
    ['Accrual', 'Operating Expenses (Salary+Operating)', toPkr(input.metrics.accrualExpenseMinor)],
    ['Accrual', 'Operating Profit', toPkr(input.metrics.operatingProfitMinor)],
    ['Cash', 'Cash Inflow', toPkr(input.metrics.cashInflowMinor)],
    ['Cash', 'Cash Outflow', toPkr(input.metrics.cashOutflowMinor)],
    ['Cash', 'Cash Net Flow', toPkr(input.metrics.cashNetFlowMinor)],
    ['Balance Sheet', 'Accounts Receivable', toPkr(input.metrics.receivableMinor)],
    ['Balance Sheet', 'Payroll Payable', toPkr(input.metrics.payrollPayableMinor)],
    ['Balance Sheet', 'Security Deposit Liability (Excluded from Profit)', toPkr(input.metrics.depositLiabilityMinor)],
  ];
  for (const [basis, metric, amt] of rows) {
    lines.push([input.hostelName, input.period, basis, metric, amt].map(sanitizeCsvCell).join(','));
  }
  lines.push('');
  lines.push(['Date', 'Source Type', 'Source ID', 'Description', 'Amount (PKR)'].map(sanitizeCsvCell).join(','));
  for (const e of input.entries) {
    lines.push(
      [e.effectiveDate, e.sourceType, e.sourceId, e.description, toPkr(e.totalDebitMinor)]
        .map(sanitizeCsvCell)
        .join(','),
    );
  }
  return lines.join('\n');
}
