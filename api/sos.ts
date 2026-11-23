import crypto from 'node:crypto';
import Ably from 'ably';
import type {
  ServerlessRequest,
  ServerlessResponse,
} from './_lib/authCore.js';

const ABLY_SOS_CHANNEL = 'safeway-sos';
const ABLY_SOS_EVENT = 'sos-triggered';
const EXPECTED_DEVICE_ID = 'SAFEWAY-ESP32';
const EXPECTED_EVENT = 'SOS';

function sendJson(res: ServerlessResponse, statusCode: number, body: unknown): void {
  res.setHeader('Cache-Control', 'no-store');
  if (typeof res.status === 'function') {
    const chained = res.status(statusCode);
    if (typeof chained.json === 'function') {
      chained.json(body);
      return;
    }
  }
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(body));
}

function timingSafeStringEqual(a: string, b: string): boolean {
  const aBuf = Buffer.from(a, 'utf8');
  const bBuf = Buffer.from(b, 'utf8');
  if (aBuf.length !== bBuf.length) return false;
  return crypto.timingSafeEqual(aBuf, bBuf);
}

async function readJsonBody(req: ServerlessRequest): Promise<Record<string, unknown>> {
  if (req.body && typeof req.body === 'object') {
    return req.body as Record<string, unknown>;
  }
  if (typeof req.body === 'string') {
    try {
      const parsed = JSON.parse(req.body);
      return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {};
    } catch {
      return {};
    }
  }

  return new Promise((resolve) => {
    const chunks: Buffer[] = [];
    let totalBytes = 0;
    req.on('data', (chunk: Buffer) => {
      totalBytes += chunk.length;
      if (totalBytes <= 16 * 1024) {
        chunks.push(chunk);
      }
    });
    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf8');
        if (!raw) {
          resolve({});
          return;
        }
        const parsed = JSON.parse(raw);
        resolve(parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {});
      } catch {
        resolve({});
      }
    });
    req.on('error', () => resolve({}));
  });
}

export default async function handler(
  req: ServerlessRequest,
  res: ServerlessResponse
) {
  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Method not allowed. Use POST.' });
    return;
  }

  const deviceToken = (process.env.SAFEWAY_DEVICE_TOKEN ?? '').trim();
  if (!deviceToken) {
    sendJson(res, 503, {
      error: 'SAFEWAY_DEVICE_TOKEN is not configured on the server.',
    });
    return;
  }

  const suppliedToken =
    typeof req.headers.authorization === 'string'
      ? req.headers.authorization.trim()
      : '';

  if (!timingSafeStringEqual(suppliedToken, `Bearer ${deviceToken}`)) {
    sendJson(res, 401, { error: 'Unauthorized device.' });
    return;
  }

  const body = await readJsonBody(req);
  const deviceId = typeof body.device_id === 'string' ? body.device_id.trim() : '';
  const event = typeof body.event === 'string' ? body.event.trim() : '';

  if (deviceId !== EXPECTED_DEVICE_ID || event !== EXPECTED_EVENT) {
    sendJson(res, 400, {
      error: `Invalid payload. Expected {"device_id":"${EXPECTED_DEVICE_ID}","event":"${EXPECTED_EVENT}"}.`,
    });
    return;
  }

  const ablyApiKey = (process.env.ABLY_API_KEY ?? '').trim();
  if (!ablyApiKey) {
    sendJson(res, 503, {
      error: 'ABLY_API_KEY is not configured on the server. Real-time SOS delivery is unavailable.',
    });
    return;
  }

  const eventId = `sos_${crypto.randomBytes(8).toString('hex')}`;
  const receivedAt = new Date().toISOString();

  try {
    const ably = new Ably.Rest({ key: ablyApiKey });
    const channel = ably.channels.get(ABLY_SOS_CHANNEL);
    await channel.publish(ABLY_SOS_EVENT, {
      eventId,
      device_id: EXPECTED_DEVICE_ID,
      event: EXPECTED_EVENT,
      source: 'esp32-c6',
      receivedAt,
    });

    sendJson(res, 200, {
      success: true,
      published: true,
      channel: ABLY_SOS_CHANNEL,
      eventId,
      device_id: EXPECTED_DEVICE_ID,
      event: EXPECTED_EVENT,
      receivedAt,
      message: 'SOS event validated and published to Ably real-time channel.',
    });
  } catch (err) {
    console.error(
      '[SAFEWAY SOS] Ably publish failed:',
      err instanceof Error ? err.message : 'Unknown error'
    );
    sendJson(res, 502, {
      error: 'Failed to publish SOS event to Ably. Verify ABLY_API_KEY permissions and retry.',
    });
  }
}
