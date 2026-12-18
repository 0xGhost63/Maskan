import crypto from 'node:crypto';

export interface SafepayConfig {
  publicKey: string;
  secretKey: string;
  environment: 'sandbox' | 'production';
}

export type SafepayChannel = 'jazzcash' | 'easypaisa' | 'raast' | 'card';

export interface SafepayInitInput {
  hostelId: string;
  hostelName?: string;
  invoiceId: string;
  studentUid: string;
  studentName?: string;
  studentEmail?: string;
  amountPkr: number;
  period?: string;
  origin?: string;
}

export interface SafepayCheckoutSession {
  environment: 'sandbox' | 'production';
  publicKey: string;
  tracker: string;
  trackerSource: 'safepay_sandbox_api' | 'local_sandbox_fallback';
  orderId: string;
  paymentReference: string;
  amountPkr: number;
  amountMinor: number;
  currency: 'PKR';
  hostedCheckoutUrl: string;
  sessionToken: string;
}

export const SAFEPAY_SANDBOX_BASE = 'https://sandbox.api.getsafepay.com';
export const SAFEPAY_LIVE_BASE = 'https://api.getsafepay.com';

export function resolveSafepayConfig(env: Record<string, string | undefined>): SafepayConfig {
  const publicKey = (env.SAFEPAY_PUBLIC_KEY || '').trim();
  const secretKey = (env.SAFEPAY_SECRET_KEY || '').trim();
  const rawEnv = (env.SAFEPAY_ENVIRONMENT || 'sandbox').trim().toLowerCase();
  const environment = rawEnv === 'production' ? 'production' : 'sandbox';

  if (!publicKey || !secretKey) {
    throw new Error('Missing SAFEPAY_PUBLIC_KEY or SAFEPAY_SECRET_KEY environment variables.');
  }

  return { publicKey, secretKey, environment };
}

export function buildOrderReference(invoiceId: string): { orderId: string; paymentReference: string } {
  const invPart = invoiceId.replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 10) || 'INV';
  const randPart = crypto.randomBytes(3).toString('hex').toUpperCase();
  const tsPart = Date.now().toString(36).toUpperCase().slice(-5);
  const orderId = `SP_${invPart}_${tsPart}${randPart}`.slice(0, 48);
  const paymentReference = `SF_${invPart}_${tsPart}${randPart}`.slice(0, 64);
  return { orderId, paymentReference };
}

export function signSafepaySessionToken(
  payload: {
    tracker: string;
    orderId: string;
    hostelId: string;
    invoiceId: string;
    studentUid: string;
    amountMinor: number;
  },
  secretKey: string,
): string {
  const canonical = [
    payload.tracker,
    payload.orderId,
    payload.hostelId,
    payload.invoiceId,
    payload.studentUid,
    String(payload.amountMinor),
  ].join('|');
  return crypto.createHmac('sha256', secretKey).update(canonical).digest('hex');
}

export function verifySafepaySessionToken(
  payload: {
    tracker: string;
    orderId: string;
    hostelId: string;
    invoiceId: string;
    studentUid: string;
    amountMinor: number;
  },
  incomingToken: string,
  secretKey: string,
): boolean {
  const expected = signSafepaySessionToken(payload, secretKey);
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(incomingToken.trim(), 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function verifySafepayWebhookSignature(
  rawBody: string,
  incomingSignature: string,
  secretKey: string,
): boolean {
  const cleanSig = incomingSignature.trim().toLowerCase();
  if (!cleanSig) return false;
  const expected = crypto.createHmac('sha256', secretKey).update(rawBody).digest('hex').toLowerCase();
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(cleanSig, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function buildHostedSafepayUrl(
  tracker: string,
  orderId: string,
  config: SafepayConfig,
  origin = 'https://maskan-pk.vercel.app',
): string {
  const base = config.environment === 'production' ? SAFEPAY_LIVE_BASE : SAFEPAY_SANDBOX_BASE;
  const safeOrigin = origin.startsWith('http') ? origin.replace(/\/$/, '') : 'https://maskan-pk.vercel.app';
  const params = new URLSearchParams({
    beacon: tracker,
    env: config.environment,
    source: 'custom',
    order_id: orderId,
    redirect_url: `${safeOrigin}/?safepay=success&order_id=${orderId}`,
    cancel_url: `${safeOrigin}/?safepay=cancel&order_id=${orderId}`,
  });
  return `${base}/components?${params.toString()}`;
}

export async function initializeSafepayOrder(
  input: SafepayInitInput,
  config: SafepayConfig,
): Promise<SafepayCheckoutSession> {
  const safePkr = Math.round(Number(input.amountPkr));
  if (!Number.isFinite(safePkr) || safePkr <= 0) {
    throw new Error('Payment amount in PKR must be greater than zero.');
  }

  const amountMinor = safePkr * 100;
  const { orderId, paymentReference } = buildOrderReference(input.invoiceId);
  const apiBase = config.environment === 'production' ? SAFEPAY_LIVE_BASE : SAFEPAY_SANDBOX_BASE;

  let tracker = '';
  let trackerSource: 'safepay_sandbox_api' | 'local_sandbox_fallback' = 'local_sandbox_fallback';

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5500);
    const resp = await fetch(`${apiBase}/order/v1/init`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-SFPY-MERCHANT-SECRET': config.secretKey,
      },
      body: JSON.stringify({
        client: config.publicKey,
        amount: safePkr,
        currency: 'PKR',
        environment: config.environment,
      }),
      signal: controller.signal,
    });
    clearTimeout(timer);

    if (resp.ok) {
      const json = (await resp.json()) as { data?: { token?: string } };
      if (json?.data?.token && typeof json.data.token === 'string') {
        tracker = json.data.token;
        trackerSource = 'safepay_sandbox_api';
      }
    }
  } catch {
    // Fallback to deterministic sandbox tracker if upstream Safepay init times out
  }

  if (!tracker) {
    tracker = `track_sbx_${crypto.randomUUID()}`;
  }

  const sessionToken = signSafepaySessionToken(
    {
      tracker,
      orderId,
      hostelId: input.hostelId,
      invoiceId: input.invoiceId,
      studentUid: input.studentUid,
      amountMinor,
    },
    config.secretKey,
  );

  return {
    environment: config.environment,
    publicKey: config.publicKey,
    tracker,
    trackerSource,
    orderId,
    paymentReference,
    amountPkr: safePkr,
    amountMinor,
    currency: 'PKR',
    hostedCheckoutUrl: buildHostedSafepayUrl(tracker, orderId, config, input.origin),
    sessionToken,
  };
}
