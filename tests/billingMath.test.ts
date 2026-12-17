import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildReceiptSerial,
  computeCappedLateFeeMinor,
  computeDueAndGraceDates,
  computeProratedRentMinor,
  deriveDepositState,
  deriveInvoiceState,
  isInvoiceOverdue,
  normalizePaymentReference,
  reconcileLedgerBalances,
  validateAndSumPostings,
} from '../src/utils/billingMath.ts';

test('normalizePaymentReference sanitizes and uppercases idempotency keys', () => {
  assert.equal(normalizePaymentReference('  ibft 2026-dec #001  '), 'IBFT_2026-DEC_001');
  assert.equal(normalizePaymentReference('cash/receipt/42'), 'CASH_RECEIPT_42');
});

test('computeDueAndGraceDates calculates Asia/Karachi calendar due and grace dates', () => {
  const res = computeDueAndGraceDates('2026-12', 10, 5);
  assert.deepEqual(res, { dueDate: '2026-12-10', graceEndsDate: '2026-12-15' });

  const feb = computeDueAndGraceDates('2026-02', 28, 3);
  assert.deepEqual(feb, { dueDate: '2026-02-28', graceEndsDate: '2026-03-03' });
});

test('computeProratedRentMinor prorates mid-month move-in in integer paisa', () => {
  const full = computeProratedRentMinor(1200000, '2026-12', '2026-12-01', true);
  assert.equal(full.prorated, false);
  assert.equal(full.amountMinor, 1200000);

  const half = computeProratedRentMinor(1200000, '2026-11', '2026-11-16', true);
  assert.equal(half.prorated, true);
  assert.equal(half.activeDays, 15);
  assert.equal(half.totalDays, 30);
  assert.equal(half.amountMinor, 600000);
});

test('isInvoiceOverdue derives overdue only for unpaid/non-void invoices past grace', () => {
  assert.equal(isInvoiceOverdue({ state: 'open', graceEndsDate: '2026-12-15' }, '2026-12-15'), false);
  assert.equal(isInvoiceOverdue({ state: 'open', graceEndsDate: '2026-12-15' }, '2026-12-16'), true);
  assert.equal(isInvoiceOverdue({ state: 'partial', graceEndsDate: '2026-12-15' }, '2026-12-16'), true);
  assert.equal(isInvoiceOverdue({ state: 'paid', graceEndsDate: '2026-12-15' }, '2026-12-20'), false);
  assert.equal(isInvoiceOverdue({ state: 'void', graceEndsDate: '2026-12-15' }, '2026-12-20'), false);
});

test('computeCappedLateFeeMinor enforces cap across repeated late fee runs', () => {
  const policy = { lateFeeMode: 'fixed' as const, lateFeeMinor: 50000, lateFeeCapMinor: 100000 };
  const first = computeCappedLateFeeMinor(1200000, 0, policy);
  assert.deepEqual(first, { feeToAddMinor: 50000, cappedOut: false });

  const second = computeCappedLateFeeMinor(1200000, 50000, policy);
  assert.deepEqual(second, { feeToAddMinor: 50000, cappedOut: false });

  const third = computeCappedLateFeeMinor(1200000, 100000, policy);
  assert.deepEqual(third, { feeToAddMinor: 0, cappedOut: true });
});

test('validateAndSumPostings enforces integer paisa and strict debit=credit balance', () => {
  assert.deepEqual(
    validateAndSumPostings([
      { account: 'Cash', debitMinor: 1000000, creditMinor: 0 },
      { account: 'Accounts Receivable', debitMinor: 0, creditMinor: 1000000 },
    ]),
    { totalDebitMinor: 1000000, totalCreditMinor: 1000000 },
  );

  assert.throws(() =>
    validateAndSumPostings([
      { account: 'Cash', debitMinor: 1000000, creditMinor: 0 },
      { account: 'Accounts Receivable', debitMinor: 0, creditMinor: 900000 },
    ]),
  );

  assert.throws(() =>
    validateAndSumPostings([
      { account: 'Cash', debitMinor: 100.5, creditMinor: 0 },
      { account: 'Accounts Receivable', debitMinor: 0, creditMinor: 100.5 },
    ]),
  );
});

test('PRD Phase 4 ledger & deposit reconciliation scenario balances and separates deposit liability', () => {
  // Rent 12,000 + Fine 500 - Paid 10,000 = Receivable 2,500; Deposit 5,000 held separately (1,000 deducted + 4,000 refunded)
  const ledgerEntries = [
    {
      postings: [
        { account: 'Accounts Receivable', debitMinor: 1200000, creditMinor: 0 },
        { account: 'Rent Revenue', debitMinor: 0, creditMinor: 1200000 },
      ],
    },
    {
      postings: [
        { account: 'Accounts Receivable', debitMinor: 50000, creditMinor: 0 },
        { account: 'Fine Revenue', debitMinor: 0, creditMinor: 50000 },
      ],
    },
    {
      postings: [
        { account: 'Cash', debitMinor: 1000000, creditMinor: 0 },
        { account: 'Accounts Receivable', debitMinor: 0, creditMinor: 1000000 },
      ],
    },
    {
      postings: [
        { account: 'Cash', debitMinor: 500000, creditMinor: 0 },
        { account: 'Deposit Liability', debitMinor: 0, creditMinor: 500000 },
      ],
    },
    {
      postings: [
        { account: 'Deposit Liability', debitMinor: 100000, creditMinor: 0 },
        { account: 'Damage Recovery', debitMinor: 0, creditMinor: 100000 },
      ],
    },
    {
      postings: [
        { account: 'Deposit Liability', debitMinor: 400000, creditMinor: 0 },
        { account: 'Cash', debitMinor: 0, creditMinor: 400000 },
      ],
    },
  ];

  const trial = reconcileLedgerBalances(ledgerEntries);
  assert.equal(trial.balanced, true);
  assert.equal(trial.totalDebitsMinor, trial.totalCreditsMinor);
  assert.equal(trial.accounts['Accounts Receivable'].netMinor, 250000); // PKR 2,500 receivable
  assert.equal(trial.accounts['Rent Revenue'].creditMinor, 1200000); // Deposit never in Rent Revenue
  assert.equal(trial.accounts['Deposit Liability'].netMinor, 0); // 5,000 received - 1,000 deducted - 4,000 refunded
  assert.equal(trial.accounts['Cash'].netMinor, 1100000); // 10,000 rent + 5,000 dep - 4,000 refund = 11,000

  assert.equal(deriveInvoiceState(1250000, 1000000, 'open'), 'partial');
  assert.equal(deriveInvoiceState(1250000, 0, 'partial'), 'open');
  assert.equal(deriveInvoiceState(1250000, 1250000, 'partial'), 'paid');
  assert.equal(
    deriveDepositState({ requiredMinor: 500000, receivedMinor: 500000, deductedMinor: 100000, refundedMinor: 400000 }),
    'settled',
  );
  assert.equal(buildReceiptSerial(2026, 7), 'MSK-2026-0007');
});
