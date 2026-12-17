export type MealSlot = 'breakfast' | 'lunch' | 'dinner';

export interface SlotWindowConfig {
  label: string;
  startHourKarachi: number;
  endHourKarachi: number;
}

export const SLOT_WINDOWS_KARACHI: Record<MealSlot, SlotWindowConfig> = {
  breakfast: { label: 'Breakfast (07:30–10:00)', startHourKarachi: 7, endHourKarachi: 10 },
  lunch: { label: 'Lunch (12:30–15:00)', startHourKarachi: 12, endHourKarachi: 15 },
  dinner: { label: 'Dinner (19:30–22:00)', startHourKarachi: 19, endHourKarachi: 22 },
};

export interface EntitlementEvaluation {
  entitlementSource: 'subscription' | 'daily_paid';
  amountMinor: number;
  paymentVerified: boolean;
  state: 'ready' | 'awaiting_payment';
  coveredBySubscription: boolean;
  subscriptionId?: string;
}

export function evaluateMessEntitlement(input: {
  slot: MealSlot;
  dailyRateMinor: number;
  subscription?: {
    id: string;
    state: string;
    includedSlots: MealSlot[];
    startDate: string;
    endDate: string;
  } | null;
  localDate: string;
}): EntitlementEvaluation {
  const sub = input.subscription;
  const subActiveForDate = Boolean(
    sub &&
      sub.state === 'active' &&
      sub.includedSlots.includes(input.slot) &&
      input.localDate >= sub.startDate &&
      input.localDate <= sub.endDate,
  );

  if (subActiveForDate && sub) {
    return {
      entitlementSource: 'subscription',
      amountMinor: 0,
      paymentVerified: true,
      state: 'ready',
      coveredBySubscription: true,
      subscriptionId: sub.id,
    };
  }

  return {
    entitlementSource: 'daily_paid',
    amountMinor: Math.max(0, Math.trunc(input.dailyRateMinor)),
    paymentVerified: false,
    state: 'awaiting_payment',
    coveredBySubscription: false,
  };
}

export function getKarachiDateTimeParts(now: Date = new Date()): {
  dateIso: string;
  minutesSinceMidnight: number;
} {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Karachi',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(now);

  const year = parts.find((p) => p.type === 'year')?.value ?? '2026';
  const month = parts.find((p) => p.type === 'month')?.value ?? '01';
  const day = parts.find((p) => p.type === 'day')?.value ?? '01';
  const hour = Number(parts.find((p) => p.type === 'hour')?.value ?? '0') % 24;
  const minute = Number(parts.find((p) => p.type === 'minute')?.value ?? '0');

  return {
    dateIso: `${year}-${month}-${day}`,
    minutesSinceMidnight: hour * 60 + minute,
  };
}

export function isWithinBookingCutoff(
  localDate: string,
  slot: MealSlot,
  cutoffMinutesBefore: number,
  now: Date = new Date(),
): { allowed: boolean; reason?: string } {
  const current = getKarachiDateTimeParts(now);
  if (localDate < current.dateIso) {
    return { allowed: false, reason: 'Cannot order or cancel a meal for a past date.' };
  }
  if (localDate > current.dateIso) {
    return { allowed: true };
  }
  const slotEndMinutes = SLOT_WINDOWS_KARACHI[slot].endHourKarachi * 60;
  const cutoffMinutes = Math.max(0, slotEndMinutes - Math.max(0, Math.trunc(cutoffMinutesBefore)));
  if (current.minutesSinceMidnight > cutoffMinutes) {
    return {
      allowed: false,
      reason: `${slot} cutoff has passed for today (${localDate}). Order for tomorrow or adjust plan cutoff.`,
    };
  }
  return { allowed: true };
}

export function generateOpaqueMealToken(slot: MealSlot): string {
  const bytes = new Uint8Array(4);
  globalThis.crypto.getRandomValues(bytes);
  const hex = Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase();
  return `MSK-QR-${hex}-${slot[0].toUpperCase()}`;
}

export async function sha256Hex(raw: string): Promise<string> {
  const encoded = new TextEncoder().encode(raw.trim().toUpperCase());
  const digest = await globalThis.crypto.subtle.digest('SHA-256', encoded);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function computeTokenExpiryIso(ttlMinutes = 30, now: Date = new Date()): string {
  return new Date(now.getTime() + Math.max(5, Math.trunc(ttlMinutes)) * 60000).toISOString();
}

export function validateTokenRedemption(input: {
  tokenState: string;
  expiresAtIso: string;
  orderState: string;
  paymentVerified: boolean;
  nowIso?: string;
}): { ok: boolean; reason?: string } {
  const nowIso = input.nowIso ?? new Date().toISOString();
  if (input.tokenState === 'redeemed') {
    return { ok: false, reason: 'REJECTED: Meal QR token has already been redeemed (one-use lock).' };
  }
  if (input.tokenState === 'revoked') {
    return { ok: false, reason: 'REJECTED: Meal QR token was revoked after regeneration or cancellation.' };
  }
  if (input.tokenState !== 'issued') {
    return { ok: false, reason: `REJECTED: Token state is ${input.tokenState}.` };
  }
  if (nowIso > input.expiresAtIso) {
    return { ok: false, reason: 'REJECTED: Meal QR token has expired. Regenerate token if order is unused.' };
  }
  if (!input.paymentVerified || input.orderState !== 'ready') {
    return { ok: false, reason: `REJECTED: Meal order is ${input.orderState} (unpaid or cancelled).` };
  }
  return { ok: true };
}

export function reconcileDailyMessCounts(
  orders: {
    localDate: string;
    slot: MealSlot;
    entitlementSource: 'subscription' | 'daily_paid';
    paymentVerified: boolean;
    state: string;
  }[],
  targetDate: string,
): {
  totalActiveOrders: number;
  subscriptionCovered: number;
  dailyPaidVerified: number;
  awaitingPayment: number;
  readyUnserved: number;
  servedRedeemed: number;
  cancelled: number;
  bySlot: Record<MealSlot, { ready: number; served: number; total: number }>;
} {
  let subscriptionCovered = 0;
  let dailyPaidVerified = 0;
  let awaitingPayment = 0;
  let readyUnserved = 0;
  let servedRedeemed = 0;
  let cancelled = 0;
  const bySlot: Record<MealSlot, { ready: number; served: number; total: number }> = {
    breakfast: { ready: 0, served: 0, total: 0 },
    lunch: { ready: 0, served: 0, total: 0 },
    dinner: { ready: 0, served: 0, total: 0 },
  };

  for (const o of orders) {
    if (o.localDate !== targetDate) continue;
    if (o.state === 'cancelled') {
      cancelled += 1;
      continue;
    }
    bySlot[o.slot].total += 1;
    if (o.entitlementSource === 'subscription') subscriptionCovered += 1;
    else if (o.paymentVerified) dailyPaidVerified += 1;

    if (o.state === 'awaiting_payment') awaitingPayment += 1;
    else if (o.state === 'ready') {
      readyUnserved += 1;
      bySlot[o.slot].ready += 1;
    } else if (o.state === 'redeemed') {
      servedRedeemed += 1;
      bySlot[o.slot].served += 1;
    }
  }

  return {
    totalActiveOrders: awaitingPayment + readyUnserved + servedRedeemed,
    subscriptionCovered,
    dailyPaidVerified,
    awaitingPayment,
    readyUnserved,
    servedRedeemed,
    cancelled,
    bySlot,
  };
}
