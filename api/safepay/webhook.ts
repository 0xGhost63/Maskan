import type { IncomingMessage, ServerResponse } from 'node:http';
import { resolveSafepayConfig, verifySafepayWebhookSignature } from '../../lib/safepay.js';

async function readRawBody(req: IncomingMessage): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
  }
  return Buffer.concat(chunks).toString('utf8');
}

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  if (req.method !== 'POST') {
    res.statusCode = 405;
    res.end('Method Not Allowed');
    return;
  }

  try {
    const raw = await readRawBody(req);
    const config = resolveSafepayConfig(process.env);
    const sig = String(req.headers['x-sfpy-signature'] || '');
    if (!verifySafepayWebhookSignature(raw, sig, config.secretKey)) {
      res.statusCode = 401;
      res.end('Invalid Safepay webhook signature');
      return;
    }

    res.statusCode = 200;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify({ ok: true, received: true }));
  } catch (err) {
    res.statusCode = 500;
    res.end(err instanceof Error ? err.message : 'Webhook error');
  }
}
