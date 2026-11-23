import Ably from 'ably';
import type {
  ServerlessRequest,
  ServerlessResponse,
} from './_lib/authCore.js';

const ABLY_SOS_CHANNEL = 'safeway-sos';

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

export default async function handler(
  req: ServerlessRequest,
  res: ServerlessResponse
) {
  if (req.method !== 'GET') {
    sendJson(res, 405, { error: 'Method not allowed. Use GET.' });
    return;
  }

  const ablyApiKey = (process.env.ABLY_API_KEY ?? '').trim();
  if (!ablyApiKey) {
    sendJson(res, 503, {
      error: 'ABLY_API_KEY is not configured on the server.',
    });
    return;
  }

  try {
    const ably = new Ably.Rest({ key: ablyApiKey });
    // Issue a short-lived, subscribe-only token request restricted to the safeway-sos channel
    const tokenRequest = await ably.auth.createTokenRequest({
      clientId: 'safeway-web-listener',
      capability: { [ABLY_SOS_CHANNEL]: ['subscribe'] },
      ttl: 60 * 60 * 1000,
    });

    sendJson(res, 200, tokenRequest);
  } catch (err) {
    console.error(
      '[SAFEWAY Ably] Token request creation failed:',
      err instanceof Error ? err.message : 'Unknown error'
    );
    sendJson(res, 502, {
      error: 'Unable to create Ably token request. Check ABLY_API_KEY configuration.',
    });
  }
}
