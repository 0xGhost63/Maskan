import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildFinanceExportCsv,
  computeFinanceReportFromLedger,
  reconcileRegisterVsLedger,
  sanitizeCsvCell,
} from '../src/utils/financeMath.ts';

test('Architecture §8 accrual vs cash vs deposit reconciliation produces exact expected figures', () => {
  const entries = [
    // Rent invoice 12,000
    {
      effectiveDate: '2026-12-01',
      postings: [
        { account: 'Accounts Receivable', debitMinor: 1200000, creditMinor: 0 },
        { account: 'Rent Revenue', debitMinor: 0, creditMinor: 1200000 },
      ],
    },
    // Verified partial rent 10,000
    {
      effectiveDate: '2026-12-05',
      postings: [
        { account: 'Cash', debitMinor: 1000000, creditMinor: 0 },
        { account: 'Accounts Receivable', debitMinor: 0, creditMinor: 1000000 },
      ],
    },
    // Security deposit 5,000
    {
      effectiveDate: '2026-12-05',
      postings: [
        { account: 'Cash', debitMinor: 500000, creditMinor: 0 },
        { account: 'Deposit Liability', debitMinor: 0, creditMinor: 500000 },
      ],
    },
    // Salary earned 3,000
    {
      effectiveDate: '2026-12-10',
      postings: [
        { account: 'Salary Expense', debitMinor: 300000, creditMinor: 0 },
        { account: 'Payroll Payable', debitMinor: 0, creditMinor: 300000 },
      ],
    },
    // Salary paid 3,000 (must NOT double-count salary expense)
    {
      effectiveDate: '2026-12-11',
      postings: [
        { account: 'Payroll Payable', debitMinor: 300000, creditMinor: 0 },
        { account: 'Cash', debitMinor: 0, creditMinor: 300000 },
      ],
    },
    // Expense paid 2,000
    {
      effectiveDate: '2026-12-12',
      postings: [
        { account: 'Operating Expense', debitMinor: 200000, creditMinor: 0 },
        { account: 'Cash', debitMinor: 0, creditMinor: 200000 },
      ],
    },
    // Deposit refunded 5,000
    {
      effectiveDate: '2026-12-15',
      postings: [
        { account: 'Deposit Liability', debitMinor: 500000, creditMinor: 0 },
        { account: 'Cash', debitMinor: 0, creditMinor: 500000 },
      ],
    },
  ];

  const report = computeFinanceReportFromLedger(entries, '2026-12');
  assert.equal(report.ledgerBalanced, true);
  assert.equal(report.accrualRevenueMinor, 1200000);
  assert.equal(report.salaryExpenseMinor, 300000); // Not 600000!
  assert.equal(report.operatingExpenseMinor, 200000);
  assert.equal(report.operatingProfitMinor, 700000); // PKR 7,000
  assert.equal(report.receivableMinor, 200000); // PKR 2,000
  assert.equal(report.payrollPayableMinor, 0);
  assert.equal(report.depositLiabilityMinor, 0);
  assert.equal(report.cashNetFlowMinor, 500000); // PKR 5,000 (differs from profit)
});

test('held security deposit is excluded from accrual operating profit', () => {
  const report = computeFinanceReportFromLedger([
    {
      effectiveDate: '2026-12-01',
      postings: [
        { account: 'Cash', debitMinor: 500000, creditMinor: 0 },
        { account: 'Deposit Liability', debitMinor: 0, creditMinor: 500000 },
      ],
    },
  ]);
  assert.equal(report.accrualRevenueMinor, 0);
  assert.equal(report.operatingProfitMinor, 0);
  assert.equal(report.depositLiabilityMinor, 500000);
  assert.equal(report.cashNetFlowMinor, 500000);
});

test('reconcileRegisterVsLedger highlights exact zero match and discrepancies', () => {
  assert.deepEqual(reconcileRegisterVsLedger(500000, 500000), {
    discrepancyMinor: 0,
    reconciliationState: 'matched',
  });
  assert.deepEqual(reconcileRegisterVsLedger(500000, 480000), {
    discrepancyMinor: -20000,
    reconciliationState: 'discrepancy',
  });
});

test('sanitizeCsvCell and buildFinanceExportCsv protect against spreadsheet formula injection', () => {
  assert.equal(sanitizeCsvCell('=CMD("calc")'), '"\'=CMD(""calc"")"');
  assert.equal(sanitizeCsvCell('+1+1'), '"\'+1+1"');
  assert.equal(sanitizeCsvCell('-500'), '"\'-500"');
  assert.equal(sanitizeCsvCell('@SUM(A1:A2)'), '"\'@SUM(A1:A2)"');
  assert.equal(sanitizeCsvCell('  =HYPERLINK()'), '"\'  =HYPERLINK()"');
  assert.equal(sanitizeCsvCell('Safe Vendor'), '"Safe Vendor"');

  const metrics = computeFinanceReportFromLedger([]);
  const csv = buildFinanceExportCsv({
    hostelName: '=EVIL',
    period: '2026-12',
    metrics,
    entries: [
      {
        effectiveDate: '2026-12-17',
        sourceType: 'expense',
        sourceId: 'exp_1',
        description: '@malicious',
        totalDebitMinor: 10000,
      },
    ],
  });
  assert.ok(csv.includes('"\'=EVIL"'));
  assert.ok(csv.includes('"\'@malicious"'));
});
