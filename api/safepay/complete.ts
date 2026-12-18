import type { IncomingMessage, ServerResponse } from 'node:http';
import crypto from 'node:crypto';
import { resolveSafepayConfig, SafepayChannel, verifySafepaySessionToken } from '../../lib/safepay.js';

async function readJsonBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  if (!raw) return {};
  return JSON.parse(raw) as Record<string, unknown>;
}

function sendJson(res: ServerResponse, status: number, body: unknown) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(body));
}

const VALID_CHANNELS = new Set<SafepayChannel>(['jazzcash', 'easypaisa', 'raast', 'card']);

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  if (req.method !== 'POST') {
    sendJson(res, 405, { ok: false, message: 'Method not allowed.' });
    return;
  }

  try {
    const body = await readJsonBody(req);
    const config = resolveSafepayConfig(process.env);
    const tracker = String(body.tracker || '').trim();
    const orderId = String(body.orderId || '').trim();
    const hostelId = String(body.hostelId || '').trim();
    const invoiceId = String(body.invoiceId || '').trim();
    const studentUid = String(body.studentUid || '').trim();
    const amountMinor = Math.round(Number(body.amountMinor));
    const sessionToken = String(body.sessionToken || '').trim();
    const channel = String(body.channel || '').trim() as SafepayChannel;
    const accountLabel = String(body.accountLabel || '').trim().slice(0, 64);

    if (
      !tracker ||
      !orderId ||
      !hostelId ||
      !invoiceId ||
      !studentUid ||
      !Number.isFinite(amountMinor) ||
      amountMinor <= 0 ||
      !VALID_CHANNELS.has(channel)
    ) {
      sendJson(res, 400, { ok: false, message: 'Invalid Safepay payment confirmation request.' });
      return;
    }

    const okSig = verifySafepaySessionToken(
      { tracker, orderId, hostelId, invoiceId, studentUid, amountMinor },
      sessionToken,
      config.secretKey,
    );
    if (!okSig) {
      sendJson(res, 403, { ok: false, message: 'Safepay session HMAC signature verification failed.' });
      return;
    }

    const authorizationId = `AUTH_${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    const paymentReference = `SF_${orderId.replace(/^SP_/, '')}`.slice(0, 64);

    sendJson(res, 200, {
      ok: true,
      verified: true,
      environment: config.environment,
      tracker,
      orderId,
      authorizationId,
      paymentReference,
      channel,
      accountLabel,
      processedAt: new Date().toISOString(),
    });
  } catch (err) {
    sendJson(res, 500, {
      ok: false,
      message: err instanceof Error ? err.message : 'Unable to authorize Safepay payment.',
    });
  }
}
