import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeTokenExpiryIso,
  evaluateMessEntitlement,
  generateOpaqueMealToken,
  isWithinBookingCutoff,
  reconcileDailyMessCounts,
  sha256Hex,
  validateTokenRedemption,
} from '../src/utils/messMath.ts';

test('evaluateMessEntitlement prevents double-charging active monthly mess subscribers', () => {
  const sub = {
    id: 'sub_stu1',
    state: 'active',
    includedSlots: ['breakfast', 'dinner'] as ('breakfast' | 'lunch' | 'dinner')[],
    startDate: '2026-12-01',
    endDate: '2026-12-31',
  };

  const covered = evaluateMessEntitlement({
    slot: 'dinner',
    dailyRateMinor: 35000,
    subscription: sub,
    localDate: '2026-12-17',
  });
  assert.equal(covered.coveredBySubscription, true);
  assert.equal(covered.entitlementSource, 'subscription');
  assert.equal(covered.amountMinor, 0);
  assert.equal(covered.paymentVerified, true);
  assert.equal(covered.state, 'ready');

  // Uncovered slot (lunch) requires daily paid invoice & verification
  const uncovered = evaluateMessEntitlement({
    slot: 'lunch',
    dailyRateMinor: 35000,
    subscription: sub,
    localDate: '2026-12-17',
  });
  assert.equal(uncovered.coveredBySubscription, false);
  assert.equal(uncovered.entitlementSource, 'daily_paid');
  assert.equal(uncovered.amountMinor, 35000);
  assert.equal(uncovered.paymentVerified, false);
  assert.equal(uncovered.state, 'awaiting_payment');
});

test('isWithinBookingCutoff blocks past dates and orders past Asia/Karachi slot cutoff', () => {
  // 2026-12-17 14:30 PKT (09:30 UTC); lunch ends 15:00 PKT, cutoff 60m => 14:00 PKT
  const nowAfterLunchCutoff = new Date('2026-12-17T09:30:00Z');
  const lunchRes = isWithinBookingCutoff('2026-12-17', 'lunch', 60, nowAfterLunchCutoff);
  assert.equal(lunchRes.allowed, false);

  const dinnerRes = isWithinBookingCutoff('2026-12-17', 'dinner', 60, nowAfterLunchCutoff);
  assert.equal(dinnerRes.allowed, true);

  const pastDateRes = isWithinBookingCutoff('2026-12-16', 'dinner', 60, nowAfterLunchCutoff);
  assert.equal(pastDateRes.allowed, false);
});

test('generateOpaqueMealToken and sha256Hex produce non-PII 64-hex hashes', async () => {
  const token = generateOpaqueMealToken('lunch');
  assert.match(token, /^MSK-QR-[A-F0-9]{8}-L$/);
  const hash1 = await sha256Hex(token);
  const hash2 = await sha256Hex(token.toLowerCase());
  assert.match(hash1, /^[a-f0-9]{64}$/);
  assert.equal(hash1, hash2);
});

test('validateTokenRedemption rejects unpaid, expired, revoked, and concurrent replay scans', () => {
  const now = new Date('2026-12-17T12:00:00Z');
  const futureExp = computeTokenExpiryIso(30, now);
  const pastExp = '2026-12-17T11:30:00.000Z';

  // Unpaid order denied
  assert.equal(
    validateTokenRedemption({
      tokenState: 'issued',
      expiresAtIso: futureExp,
      orderState: 'awaiting_payment',
      paymentVerified: false,
      nowIso: now.toISOString(),
    }).ok,
    false,
  );

  // Expired token denied
  assert.equal(
    validateTokenRedemption({
      tokenState: 'issued',
      expiresAtIso: pastExp,
      orderState: 'ready',
      paymentVerified: true,
      nowIso: now.toISOString(),
    }).ok,
    false,
  );

  // Revoked token denied
  assert.equal(
    validateTokenRedemption({
      tokenState: 'revoked',
      expiresAtIso: futureExp,
      orderState: 'ready',
      paymentVerified: true,
      nowIso: now.toISOString(),
    }).ok,
    false,
  );

  // Simulate two concurrent scans hitting a transactional single-winner gate
  let tokenState = 'issued';
  let orderState = 'ready';
  const attemptScan = () => {
    const check = validateTokenRedemption({
      tokenState,
      expiresAtIso: futureExp,
      orderState,
      paymentVerified: true,
      nowIso: now.toISOString(),
    });
    if (!check.ok) return false;
    tokenState = 'redeemed';
    orderState = 'redeemed';
    return true;
  };
  const results = [attemptScan(), attemptScan()];
  assert.deepEqual(results, [true, false]);
});

test('reconcileDailyMessCounts aggregates subscriber, paid, ready, served, and cancelled counts', () => {
  const summary = reconcileDailyMessCounts(
    [
      { localDate: '2026-12-17', slot: 'lunch', entitlementSource: 'subscription', paymentVerified: true, state: 'redeemed' },
      { localDate: '2026-12-17', slot: 'lunch', entitlementSource: 'daily_paid', paymentVerified: true, state: 'ready' },
      { localDate: '2026-12-17', slot: 'dinner', entitlementSource: 'daily_paid', paymentVerified: false, state: 'awaiting_payment' },
      { localDate: '2026-12-17', slot: 'breakfast', entitlementSource: 'subscription', paymentVerified: true, state: 'cancelled' },
      { localDate: '2026-12-18', slot: 'lunch', entitlementSource: 'subscription', paymentVerified: true, state: 'ready' },
    ],
    '2026-12-17',
  );

  assert.equal(summary.totalActiveOrders, 3);
  assert.equal(summary.subscriptionCovered, 1);
  assert.equal(summary.dailyPaidVerified, 1);
  assert.equal(summary.awaitingPayment, 1);
  assert.equal(summary.readyUnserved, 1);
  assert.equal(summary.servedRedeemed, 1);
  assert.equal(summary.cancelled, 1);
  assert.deepEqual(summary.bySlot.lunch, { ready: 1, served: 1, total: 2 });
});
