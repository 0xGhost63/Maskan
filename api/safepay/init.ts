import type { IncomingMessage, ServerResponse } from 'node:http';
import { initializeSafepayOrder, resolveSafepayConfig } from '../../lib/safepay.js';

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

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  if (req.method !== 'POST') {
    sendJson(res, 405, { ok: false, message: 'Method not allowed.' });
    return;
  }

  try {
    const body = await readJsonBody(req);
    const config = resolveSafepayConfig(process.env);
    const proto = String(req.headers['x-forwarded-proto'] || 'https').split(',')[0].trim();
    const host = String(req.headers['x-forwarded-host'] || req.headers.host || 'maskan-pk.vercel.app')
      .split(',')[0]
      .trim();
    const fallbackOrigin = `${proto}://${host}`;
    const origin = typeof body.origin === 'string' && body.origin.trim() ? body.origin.trim() : fallbackOrigin;

    const hostelId = String(body.hostelId || '').trim();
    const invoiceId = String(body.invoiceId || '').trim();
    const studentUid = String(body.studentUid || '').trim();
    const amountPkr = Number(body.amountPkr);

    if (!hostelId || !invoiceId || !studentUid || !Number.isFinite(amountPkr) || amountPkr <= 0) {
      sendJson(res, 400, { ok: false, message: 'Invalid invoice or PKR amount.' });
      return;
    }

    const session = await initializeSafepayOrder(
      {
        hostelId,
        hostelName: typeof body.hostelName === 'string' ? body.hostelName : undefined,
        invoiceId,
        studentUid,
        studentName: typeof body.studentName === 'string' ? body.studentName : undefined,
        studentEmail: typeof body.studentEmail === 'string' ? body.studentEmail : undefined,
        amountPkr,
        period: typeof body.period === 'string' ? body.period : undefined,
        origin,
      },
      config,
    );

    sendJson(res, 200, { ok: true, session });
  } catch (err) {
    sendJson(res, 500, {
      ok: false,
      message: err instanceof Error ? err.message : 'Unable to initialize Safepay order.',
    });
  }
}
