export type BillingInvoiceState = 'open' | 'partial' | 'paid' | 'void';
export type BillingPaymentMethod =
  | 'bank_transfer'
  | 'cash'
  | 'easypaisa_manual'
  | 'jazzcash_manual'
  | 'safepay_sandbox';
export type BillingPaymentState = 'submitted' | 'under_review' | 'verified' | 'rejected' | 'reversed';
export type BillingLedgerSourceType = 'invoice' | 'fine' | 'waiver' | 'payment' | 'deposit' | 'reversal';

export interface BillingPosting {
  account: string;
  debitMinor: number;
  creditMinor: number;
}

export interface BillingPolicyShape {
  lateFeeMode: 'fixed' | 'capped_percent';
  lateFeeMinor: number;
  lateFeeCapMinor: number;
  prorationEnabled: boolean;
  billingDay: number;
  dueDay: number;
  graceDays: number;
  defaultDepositMinor: number;
}

export function normalizePaymentReference(raw: string): string {
  return raw
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_\-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 64);
}

export function isValidPeriod(period: string): boolean {
  return /^[0-9]{4}-(0[1-9]|1[0-2])$/.test(period);
}

export function getCurrentKarachiPeriod(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Karachi',
    year: 'numeric',
    month: '2-digit',
  }).formatToParts(now);
  const year = parts.find((p) => p.type === 'year')?.value ?? '2026';
  const month = parts.find((p) => p.type === 'month')?.value ?? '01';
  return `${year}-${month}`;
}

export function getTodayKarachiIso(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Karachi',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

export function daysInMonth(year: number, month1To12: number): number {
  return new Date(Date.UTC(year, month1To12, 0)).getUTCDate();
}

export function computeDueAndGraceDates(
  period: string,
  dueDay: number,
  graceDays: number,
): { dueDate: string; graceEndsDate: string } {
  const [yStr, mStr] = period.split('-');
  const year = Number(yStr);
  const month = Number(mStr);
  const maxDay = Math.min(28, daysInMonth(year, month));
  const clampedDue = Math.min(maxDay, Math.max(1, Math.trunc(dueDay)));
  const dueUtc = new Date(Date.UTC(year, month - 1, clampedDue));
  const graceUtc = new Date(dueUtc.getTime() + Math.max(0, Math.trunc(graceDays)) * 86400000);
  return {
    dueDate: dueUtc.toISOString().slice(0, 10),
    graceEndsDate: graceUtc.toISOString().slice(0, 10),
  };
}

export function computeProratedRentMinor(
  monthlyRateMinor: number,
  period: string,
  moveInIsoDate?: string,
  prorationEnabled = true,
): { amountMinor: number; prorated: boolean; activeDays: number; totalDays: number } {
  const [yStr, mStr] = period.split('-');
  const totalDays = daysInMonth(Number(yStr), Number(mStr));
  if (!prorationEnabled || !moveInIsoDate || !moveInIsoDate.startsWith(`${period}-`)) {
    return { amountMinor: monthlyRateMinor, prorated: false, activeDays: totalDays, totalDays };
  }
  const day = Math.trunc(Number(moveInIsoDate.slice(8, 10)));
  if (!Number.isInteger(day) || day <= 1 || day > totalDays) {
    return { amountMinor: monthlyRateMinor, prorated: false, activeDays: totalDays, totalDays };
  }
  const activeDays = totalDays - day + 1;
  const amountMinor = Math.round((monthlyRateMinor * activeDays) / totalDays);
  return { amountMinor, prorated: true, activeDays, totalDays };
}

export function isInvoiceOverdue(
  invoice: { state: BillingInvoiceState; graceEndsDate: string },
  todayIso: string = getTodayKarachiIso(),
): boolean {
  if (invoice.state === 'paid' || invoice.state === 'void') return false;
  return todayIso > invoice.graceEndsDate;
}

export function computeCappedLateFeeMinor(
  rentMinor: number,
  existingFineMinor: number,
  policy: Pick<BillingPolicyShape, 'lateFeeMode' | 'lateFeeMinor' | 'lateFeeCapMinor'>,
): { feeToAddMinor: number; cappedOut: boolean } {
  const cap = Math.max(0, Math.trunc(policy.lateFeeCapMinor));
  const remainingRoom = Math.max(0, cap - Math.max(0, Math.trunc(existingFineMinor)));
  if (remainingRoom === 0) {
    return { feeToAddMinor: 0, cappedOut: true };
  }
  const rawFee =
    policy.lateFeeMode === 'capped_percent'
      ? Math.round((rentMinor * 5) / 100)
      : Math.max(0, Math.trunc(policy.lateFeeMinor));
  const feeToAddMinor = Math.min(remainingRoom, rawFee);
  return { feeToAddMinor, cappedOut: feeToAddMinor === 0 };
}

export function deriveInvoiceState(
  totalMinor: number,
  paidMinor: number,
  currentState: BillingInvoiceState = 'open',
): BillingInvoiceState {
  if (currentState === 'void') return 'void';
  if (paidMinor >= totalMinor) return 'paid';
  if (paidMinor > 0) return 'partial';
  return 'open';
}

export function validateAndSumPostings(postings: BillingPosting[]): {
  totalDebitMinor: number;
  totalCreditMinor: number;
} {
  if (postings.length < 2 || postings.length > 4) {
    throw new Error('Ledger entry must contain between 2 and 4 postings.');
  }
  let totalDebitMinor = 0;
  let totalCreditMinor = 0;
  for (const p of postings) {
    if (!Number.isInteger(p.debitMinor) || !Number.isInteger(p.creditMinor)) {
      throw new Error('Ledger posting amounts must be integers in minor units (paisa).');
    }
    if (p.debitMinor < 0 || p.creditMinor < 0) {
      throw new Error('Ledger posting amounts must be non-negative.');
    }
    if ((p.debitMinor > 0 && p.creditMinor > 0) || (p.debitMinor === 0 && p.creditMinor === 0)) {
      throw new Error('Each ledger posting must have exactly one positive side.');
    }
    totalDebitMinor += p.debitMinor;
    totalCreditMinor += p.creditMinor;
  }
  if (totalDebitMinor <= 0 || totalDebitMinor !== totalCreditMinor) {
    throw new Error(`Unbalanced ledger entry: debits (${totalDebitMinor}) != credits (${totalCreditMinor}).`);
  }
  return { totalDebitMinor, totalCreditMinor };
}

export function buildReceiptSerial(year: number, seq: number): string {
  return `MSK-${year}-${String(Math.max(1, Math.trunc(seq))).padStart(4, '0')}`;
}

export function deriveDepositState(input: {
  requiredMinor: number;
  receivedMinor: number;
  deductedMinor: number;
  refundedMinor: number;
  disputed?: boolean;
}): 'unpaid' | 'partial' | 'held' | 'disputed' | 'settled' {
  const heldMinor = input.receivedMinor - input.deductedMinor - input.refundedMinor;
  if (heldMinor < 0) {
    throw new Error('Deposit held balance cannot be negative.');
  }
  if (input.disputed && input.deductedMinor > 0) return 'disputed';
  if (input.receivedMinor === 0) return 'unpaid';
  if (heldMinor === 0 && (input.refundedMinor > 0 || input.deductedMinor > 0)) return 'settled';
  if (input.receivedMinor < input.requiredMinor) return 'partial';
  return 'held';
}

export function reconcileLedgerBalances(
  entries: { postings: BillingPosting[] }[],
): {
  balanced: boolean;
  totalDebitsMinor: number;
  totalCreditsMinor: number;
  accounts: Record<string, { debitMinor: number; creditMinor: number; netMinor: number }>;
} {
  let totalDebitsMinor = 0;
  let totalCreditsMinor = 0;
  const accounts: Record<string, { debitMinor: number; creditMinor: number; netMinor: number }> = {};

  for (const entry of entries) {
    for (const p of entry.postings) {
      totalDebitsMinor += p.debitMinor;
      totalCreditsMinor += p.creditMinor;
      if (!accounts[p.account]) {
        accounts[p.account] = { debitMinor: 0, creditMinor: 0, netMinor: 0 };
      }
      accounts[p.account].debitMinor += p.debitMinor;
      accounts[p.account].creditMinor += p.creditMinor;
      accounts[p.account].netMinor = accounts[p.account].debitMinor - accounts[p.account].creditMinor;
    }
  }

  return {
    balanced: totalDebitsMinor === totalCreditsMinor,
    totalDebitsMinor,
    totalCreditsMinor,
    accounts,
  };
}
