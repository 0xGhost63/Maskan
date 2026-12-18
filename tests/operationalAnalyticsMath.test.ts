import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildOperationalAnalytics,
  categorizeExpense,
  detectBillingSpikes,
  extractLedgerExpenses,
  forecastNextMonth,
  type MonthlyExpenseRow,
} from '../src/utils/operationalAnalyticsMath.ts';

const row = (period: string, values: Partial<MonthlyExpenseRow['byCategory']>, revenueMinor = 0): MonthlyExpenseRow => {
  const byCategory = { electricity: 0, water: 0, gas: 0, payroll: 0, maintenance: 0, other: 0, ...values };
  return { period, byCategory, totalMinor: Object.values(byCategory).reduce((a, b) => a + b, 0), revenueMinor };
};

test('expense descriptions are categorized into recurring cost buckets', () => {
  assert.equal(categorizeExpense('LESCO / Generator Diesel Expense'), 'electricity');
  assert.equal(categorizeExpense('SNGPL bill December'), 'gas');
  assert.equal(categorizeExpense('Water tanker x3'), 'water');
  assert.equal(categorizeExpense('Water pump repair'), 'maintenance');
  assert.equal(categorizeExpense('Staff salary advance'), 'payroll');
  assert.equal(categorizeExpense('Stationery'), 'other');
  assert.equal(categorizeExpense('Gas · geyser line repair'), 'gas');
});

test('ledger salary and operating postings become categorized expense records', () => {
  const records = extractLedgerExpenses([
    {
      sourceType: 'payroll',
      description: 'Salary Aslam',
      effectiveAt: '2026-12-02',
      postings: [
        { account: 'Salary Expense', debitMinor: 3200000, creditMinor: 0 },
        { account: 'Cash', debitMinor: 0, creditMinor: 3200000 },
      ],
    },
    {
      sourceType: 'expense',
      description: 'WASA water bill',
      effectiveAt: '2026-12-05',
      postings: [
        { account: 'Operating Expense', debitMinor: 150000, creditMinor: 0 },
        { account: 'Cash', debitMinor: 0, creditMinor: 150000 },
      ],
    },
  ]);
  assert.deepEqual(
    records.map((r) => [r.period, r.category, r.amountMinor]),
    [
      ['2026-12', 'payroll', 3200000],
      ['2026-12', 'water', 150000],
    ],
  );
});

test('a bill far above its trailing baseline is flagged as a spike', () => {
  const rows = [
    row('2026-07', { gas: 1000, water: 2000 }),
    row('2026-08', { gas: 1100, water: 2100 }),
    row('2026-09', { gas: 950, water: 1900 }),
    row('2026-10', { gas: 1050, water: 2050 }),
    row('2026-11', { gas: 3000, water: 2080 }),
  ];
  const spikes = detectBillingSpikes(rows);
  assert.equal(spikes.length, 1);
  assert.equal(spikes[0].category, 'gas');
  assert.equal(spikes[0].period, '2026-11');
  assert.equal(spikes[0].severity, 'critical');
});

test('forecast targets the next month and stays near a flat series', () => {
  const rows = ['2026-08', '2026-09', '2026-10', '2026-11'].map((p) => row(p, { payroll: 100000 }, 500000));
  const f = forecastNextMonth(rows);
  assert.ok(f);
  assert.equal(f.period, '2026-12');
  assert.equal(f.totalMinor, 100000);
  assert.equal(f.netCashFlowMinor, 400000);
});

test('full report merges history with live ledger and tops up committed payroll', () => {
  const report = buildOperationalAnalytics({
    history: [
      { period: '2026-10', electricityMinor: 100, waterMinor: 50, gasMinor: 10, maintenanceMinor: 20, payrollMinor: 500, revenueMinor: 2000 },
      { period: '2026-11', electricityMinor: 110, waterMinor: 50, gasMinor: 12, maintenanceMinor: 20, payrollMinor: 500, revenueMinor: 2000 },
    ],
    ledger: [
      {
        sourceType: 'expense',
        description: 'LESCO bill',
        effectiveAt: '2026-12-03',
        postings: [
          { account: 'Operating Expense', debitMinor: 120, creditMinor: 0 },
          { account: 'Cash', debitMinor: 0, creditMinor: 120 },
        ],
      },
    ],
    committedPayrollMinor: 600,
  });
  assert.equal(report.currentPeriod, '2026-12');
  assert.deepEqual(report.periods, ['2026-10', '2026-11', '2026-12']);
  const dec = report.rows[2];
  assert.equal(dec.byCategory.electricity, 120);
  assert.equal(dec.byCategory.payroll, 600);
  assert.equal(report.forecast?.period, '2027-01');
});
