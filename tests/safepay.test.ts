import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {
  buildHostedSafepayUrl,
  buildOrderReference,
  signSafepaySessionToken,
  verifySafepaySessionToken,
  verifySafepayWebhookSignature,
} from '../lib/safepay.ts';

const TEST_CFG = {
  publicKey: 'sec_85c8c75a-1be8-4a5b-97d8-7ac21f7d2a6a',
  secretKey: '2b099b271e61dddbf14277ad7e6df0331b5b70b1f69c4456071d2b558cdf3230',
  environment: 'sandbox' as const,
};

test('buildOrderReference emits Firestore-safe SF_ payment references', () => {
  const { orderId, paymentReference } = buildOrderReference('inv_dec_01');
  assert.match(orderId, /^SP_INVDEC01_/);
  assert.match(paymentReference, /^SF_[A-Z0-9_]+$/);
});

test('signSafepaySessionToken and verifySafepaySessionToken enforce HMAC tamper protection', () => {
  const payload = {
    tracker: 'track_12345',
    orderId: 'SP_INVDEC01_TEST',
    hostelId: 'hst_alnoor_lhr',
    invoiceId: 'inv_dec_01',
    studentUid: 'stu_hamza',
    amountMinor: 150000,
  };
  const tok = signSafepaySessionToken(payload, TEST_CFG.secretKey);
  assert.equal(verifySafepaySessionToken(payload, tok, TEST_CFG.secretKey), true);
  assert.equal(
    verifySafepaySessionToken({ ...payload, amountMinor: 100 }, tok, TEST_CFG.secretKey),
    false,
  );
});

test('buildHostedSafepayUrl points to Safepay sandbox components with tracker beacon', () => {
  const url = buildHostedSafepayUrl('track_abc', 'SP_ORD1', TEST_CFG, 'https://maskan-pk.vercel.app');
  assert.ok(url.startsWith('https://sandbox.api.getsafepay.com/components?'));
  assert.ok(url.includes('beacon=track_abc'));
  assert.ok(url.includes('env=sandbox'));
});

test('verifySafepayWebhookSignature validates X-SFPY-SIGNATURE HMAC-SHA256 digests', () => {
  const rawBody = JSON.stringify({ tracker: 'track_abc', state: 'TRACKER_ENDED', amount: 1500 });
  const sig = crypto.createHmac('sha256', TEST_CFG.secretKey).update(rawBody).digest('hex');
  assert.equal(verifySafepayWebhookSignature(rawBody, sig, TEST_CFG.secretKey), true);
  assert.equal(verifySafepayWebhookSignature(`${rawBody} `, sig, TEST_CFG.secretKey), false);
});
