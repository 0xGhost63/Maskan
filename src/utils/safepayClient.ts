export type SafepayChannel = 'jazzcash' | 'easypaisa' | 'raast' | 'card';

export interface SafepayGatewayTarget {
  mode: 'demo' | 'live';
  kind?: 'invoice' | 'mess_order' | 'mess_plan';
  messSlot?: 'breakfast' | 'lunch' | 'dinner';
  hostelId: string;
  hostelName: string;
  invoiceId: string;
  period: string;
  studentUid: string;
  studentName: string;
  studentEmail?: string;
  remainingMinor: number;
}

export interface SafepaySessionInfo {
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

export interface SafepayAuthorizedResult {
  ok: boolean;
  verified: boolean;
  environment: 'sandbox' | 'production';
  tracker: string;
  orderId: string;
  authorizationId: string;
  paymentReference: string;
  channel: SafepayChannel;
  accountLabel: string;
  amountMinor: number;
  processedAt: string;
}

const SESSION_KEY = 'maskan_safepay_gateway_target';

export function saveSafepayGatewayTarget(target: SafepayGatewayTarget | null): void {
  try {
    if (!target) localStorage.removeItem(SESSION_KEY);
    else localStorage.setItem(SESSION_KEY, JSON.stringify(target));
  } catch {
    // ignore storage errors
  }
}

export function loadSafepayGatewayTarget(): SafepayGatewayTarget | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as SafepayGatewayTarget) : null;
  } catch {
    return null;
  }
}

export async function initSafepayCheckout(payload: {
  hostelId: string;
  hostelName?: string;
  invoiceId: string;
  studentUid: string;
  studentName?: string;
  studentEmail?: string;
  amountPkr: number;
  period?: string;
}): Promise<SafepaySessionInfo> {
  const res = await fetch('/api/safepay/init', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      ...payload,
      origin: window.location.origin,
    }),
  });
  const data = (await res.json()) as { ok?: boolean; session?: SafepaySessionInfo; message?: string };
  if (!res.ok || !data.ok || !data.session) {
    throw new Error(data.message || 'Unable to initialize Safepay checkout session.');
  }
  return data.session;
}

export async function completeSafepayCheckout(payload: {
  tracker: string;
  orderId: string;
  hostelId: string;
  invoiceId: string;
  studentUid: string;
  amountMinor: number;
  sessionToken: string;
  channel: SafepayChannel;
  accountLabel: string;
}): Promise<SafepayAuthorizedResult> {
  const res = await fetch('/api/safepay/complete', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = (await res.json()) as Partial<SafepayAuthorizedResult> & { message?: string };
  if (!res.ok || !data.ok || !data.verified || !data.paymentReference) {
    throw new Error(data.message || 'Safepay payment authorization failed.');
  }
  return {
    ...(data as SafepayAuthorizedResult),
    amountMinor: payload.amountMinor,
  };
}
