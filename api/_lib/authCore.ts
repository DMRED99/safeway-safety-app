import crypto from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';

// Security & OTP configuration constants
const OTP_EXPIRY_MS = 5 * 60 * 1000; // 5 minutes
const RESEND_COOLDOWN_MS = 60 * 1000; // 60 seconds
const MAX_VERIFY_ATTEMPTS = 5;
const IP_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const MAX_OTP_REQUESTS_PER_IP = 12;
const SESSION_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

const OTP_COOKIE_NAME = 'safeway_otp_challenge';
const VERIFIED_BREVO_SENDER_EMAIL = 'deepdyotakmondal94@gmail.com';

// Fallback in-memory secret only if no server env secret is present in local dev
const FALLBACK_DEV_SECRET = crypto.randomBytes(32).toString('hex');

export type CommuterRole =
  | 'College Student'
  | 'Working Professional'
  | 'Researcher / Postgraduate'
  | 'Other';

export interface UserPreferences {
  preferWellLitArterials: boolean;
  prioritizeMetroCorridors: boolean;
  eveningAlertThreshold: string;
  shareTripDraftAutomatically: boolean;
}

export interface PublicUser {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  role: CommuterRole;
  institutionOrWorkplace: string;
  primaryHub: string;
  homeNeighborhood: string;
  avatarUrl?: string;
  joinedDate: string;
  emailVerified: boolean;
  isDemoAccount: boolean;
  preferences: UserPreferences;
}

interface StoredUser extends PublicUser {
  passwordSalt: string;
  passwordHash: string;
}

interface PendingOtpRecord {
  email: string;
  otpSalt: string;
  otpHash: string;
  expiresAt: number;
  lastSentAt: number;
  attemptsRemaining: number;
  pendingUser: Omit<StoredUser, 'emailVerified' | 'isDemoAccount'>;
}

interface SignedSessionPayload {
  user: PublicUser;
  exp: number;
}

export interface ServerlessRequest extends IncomingMessage {
  body?: unknown;
  ip?: string;
}

export interface ServerlessResponse extends ServerResponse {
  status?: (code: number) => ServerlessResponse;
  json?: (body: unknown) => void;
}

const ALLOWED_ROLES = new Set<CommuterRole>([
  'College Student',
  'Working Professional',
  'Researcher / Postgraduate',
  'Other',
]);

// Process-local caches (supplement stateless encrypted cookies/tokens for same-instance requests)
const usersByEmail = new Map<string, StoredUser>();
const pendingOtpsByEmail = new Map<string, PendingOtpRecord>();
const revokedTokenHashes = new Set<string>();
const ipRequestTimestamps = new Map<string, number[]>();

function getDerivedKey(purpose: string): Buffer {
  // Derive a consistent 32-byte key across Vercel serverless instances from server-only env vars
  const rootSecret =
    (process.env.SESSION_SECRET ?? '').trim() ||
    (process.env.AUTH_SECRET ?? '').trim() ||
    (process.env.BREVO_API_KEY ?? '').trim() ||
    FALLBACK_DEV_SECRET;

  return crypto.createHmac('sha256', rootSecret).update(`safeway:${purpose}:v1`).digest();
}

function encryptEnvelope<T>(payload: T, purpose: string): string {
  const key = getDerivedKey(purpose);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const plaintext = Buffer.from(JSON.stringify(payload), 'utf8');
  const encrypted = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('base64url')}.${tag.toString('base64url')}.${encrypted.toString('base64url')}`;
}

function decryptEnvelope<T>(token: string, purpose: string): T | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const [ivB64, tagB64, dataB64] = parts;
    const key = getDerivedKey(purpose);
    const iv = Buffer.from(ivB64, 'base64url');
    const tag = Buffer.from(tagB64, 'base64url');
    const data = Buffer.from(dataB64, 'base64url');
    if (iv.length !== 12 || tag.length !== 16) return null;

    const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAuthTag(tag);
    const decrypted = Buffer.concat([decipher.update(data), decipher.final()]);
    return JSON.parse(decrypted.toString('utf8')) as T;
  } catch {
    return null;
  }
}

function hashSecret(value: string, salt: string): string {
  return crypto.scryptSync(value, salt, 32).toString('hex');
}

function timingSafeHexEqual(aHex: string, bHex: string): boolean {
  const aBuf = Buffer.from(aHex, 'hex');
  const bBuf = Buffer.from(bHex, 'hex');
  if (aBuf.length !== bBuf.length) return false;
  return crypto.timingSafeEqual(aBuf, bBuf);
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function normalizeEmail(raw: unknown): string {
  return typeof raw === 'string' ? raw.trim().toLowerCase() : '';
}

function isValidEmail(email: string): boolean {
  if (email.length < 5 || email.length > 254) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function sanitizeString(raw: unknown, maxLen: number): string {
  if (typeof raw !== 'string') return '';
  return raw.trim().slice(0, maxLen);
}

function toPublicUser(user: StoredUser): PublicUser {
  return {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    phone: user.phone,
    role: user.role,
    institutionOrWorkplace: user.institutionOrWorkplace,
    primaryHub: user.primaryHub,
    homeNeighborhood: user.homeNeighborhood,
    avatarUrl: user.avatarUrl,
    joinedDate: user.joinedDate,
    emailVerified: user.emailVerified,
    isDemoAccount: user.isDemoAccount,
    preferences: user.preferences,
  };
}

function ensureDemoUserSeeded(): StoredUser {
  const demoEmail = 'ananya.sen@safeway-demo.in';
  const existing = usersByEmail.get(demoEmail);
  if (existing) return existing;

  const salt = crypto.randomBytes(16).toString('hex');
  const seeded: StoredUser = {
    id: 'usr_ananya_kolkata',
    fullName: 'Ananya Sen',
    email: demoEmail,
    phone: '+91 98301 44210',
    role: 'Working Professional',
    institutionOrWorkplace: 'Salt Lake Sector V IT Park',
    primaryHub: 'Salt Lake Sector V',
    homeNeighborhood: 'Ballygunge, South Kolkata',
    avatarUrl: '/src/assets/images/avatar_ananya_1795245068891.jpg',
    joinedDate: 'October 2026',
    emailVerified: false,
    isDemoAccount: true,
    preferences: {
      preferWellLitArterials: true,
      prioritizeMetroCorridors: true,
      eveningAlertThreshold: '19:30',
      shareTripDraftAutomatically: true,
    },
    passwordSalt: salt,
    passwordHash: hashSecret('safeway2026', salt),
  };
  usersByEmail.set(demoEmail, seeded);
  return seeded;
}

function sendJson(res: ServerlessResponse, statusCode: number, body: unknown): void {
  res.setHeader('Cache-Control', 'no-store');
  if (typeof res.status === 'function' && typeof res.json === 'function') {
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
      if (totalBytes <= 32 * 1024) {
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

function parseCookies(req: ServerlessRequest): Record<string, string> {
  const header = req.headers.cookie;
  if (!header) return {};
  const result: Record<string, string> = {};
  for (const part of header.split(';')) {
    const eqIndex = part.indexOf('=');
    if (eqIndex <= 0) continue;
    const key = part.slice(0, eqIndex).trim();
    const val = part.slice(eqIndex + 1).trim();
    result[key] = decodeURIComponent(val);
  }
  return result;
}

function isSecureRequest(req: ServerlessRequest): boolean {
  const forwardedProto = req.headers['x-forwarded-proto'];
  if (typeof forwardedProto === 'string' && forwardedProto.split(',')[0].trim() === 'https') {
    return true;
  }
  return process.env.VERCEL === '1' || process.env.NODE_ENV === 'production';
}

function buildCookieString(
  req: ServerlessRequest,
  name: string,
  value: string,
  maxAgeSeconds: number
): string {
  const secure = isSecureRequest(req);
  const parts = [
    `${name}=${encodeURIComponent(value)}`,
    'Path=/api',
    `Max-Age=${maxAgeSeconds}`,
    'HttpOnly',
  ];
  if (secure) {
    parts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  return parts.join('; ');
}

function setOtpCookie(req: ServerlessRequest, res: ServerlessResponse, record: PendingOtpRecord) {
  const encrypted = encryptEnvelope(record, 'otp-challenge');
  const ttlSec = Math.max(1, Math.ceil((record.expiresAt - Date.now()) / 1000));
  res.setHeader('Set-Cookie', buildCookieString(req, OTP_COOKIE_NAME, encrypted, ttlSec));
}

function clearOtpCookie(req: ServerlessRequest, res: ServerlessResponse) {
  res.setHeader('Set-Cookie', buildCookieString(req, OTP_COOKIE_NAME, '', 0));
}

function readPendingOtp(req: ServerlessRequest, email: string): PendingOtpRecord | null {
  const cookies = parseCookies(req);
  const rawCookie = cookies[OTP_COOKIE_NAME];
  if (rawCookie) {
    const decrypted = decryptEnvelope<PendingOtpRecord>(rawCookie, 'otp-challenge');
    if (decrypted && decrypted.email === email) {
      return decrypted;
    }
  }
  return pendingOtpsByEmail.get(email) ?? null;
}

function verifyOriginOrHeader(req: ServerlessRequest): boolean {
  const requestedWith = req.headers['x-requested-with'];
  if (typeof requestedWith === 'string' && requestedWith.trim().length > 0) {
    return true;
  }
  const origin = req.headers.origin;
  if (!origin) return true; // Same-origin or non-browser client
  const host = (req.headers['x-forwarded-host'] || req.headers.host || '').toString().split(',')[0].trim();
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

function getClientIp(req: ServerlessRequest): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  return req.ip || req.socket?.remoteAddress || 'unknown';
}

function checkIpRateLimit(ip: string): boolean {
  const now = Date.now();
  const recent = (ipRequestTimestamps.get(ip) ?? []).filter((ts) => now - ts < IP_WINDOW_MS);
  if (recent.length >= MAX_OTP_REQUESTS_PER_IP) {
    ipRequestTimestamps.set(ip, recent);
    return false;
  }
  recent.push(now);
  ipRequestTimestamps.set(ip, recent);
  return true;
}

function createSignedSessionToken(user: PublicUser): string {
  const payload: SignedSessionPayload = {
    user,
    exp: Date.now() + SESSION_TTL_MS,
  };
  return encryptEnvelope(payload, 'auth-session');
}

function verifyBearerSession(authHeader: string | undefined): PublicUser | null {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const rawToken = authHeader.slice('Bearer '.length).trim();
  if (!rawToken) return null;

  const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
  if (revokedTokenHashes.has(tokenHash)) return null;

  const payload = decryptEnvelope<SignedSessionPayload>(rawToken, 'auth-session');
  if (!payload || !payload.user || typeof payload.exp !== 'number') return null;
  if (Date.now() > payload.exp) return null;

  const freshStored = usersByEmail.get(payload.user.email);
  return freshStored ? toPublicUser(freshStored) : payload.user;
}

function parseSenderEnv(rawFrom: string, rawName: string): { email: string; name: string } {
  let email = rawFrom.trim();
  let name = rawName.trim() || 'SAFEWAY';

  // Support "SAFEWAY <deepdyotakmondal94@gmail.com>" format if entered in EMAIL_FROM
  const angleMatch = email.match(/^(.*?)<\s*([^<>\s]+)\s*>$/);
  if (angleMatch) {
    const parsedName = angleMatch[1].trim().replace(/^["']|["']$/g, '');
    if (parsedName) name = parsedName;
    email = angleMatch[2].trim();
  }

  // Correct mistyped verified sender address if present
  if (email.toLowerCase() === 'deepdyotakmondal@94gmail.com') {
    email = VERIFIED_BREVO_SENDER_EMAIL;
  }

  return { email, name };
}

export function getBrevoConfig(): { apiKey: string; senderEmail: string; senderName: string } | null {
  const apiKey = (process.env.BREVO_API_KEY ?? '').trim();
  const rawFrom = (process.env.EMAIL_FROM ?? '').trim();
  const rawName = (process.env.EMAIL_FROM_NAME ?? 'SAFEWAY').trim();

  if (!apiKey || apiKey === 'YOUR_BREVO_API_KEY') {
    return null;
  }

  const { email: senderEmail, name: senderName } = parseSenderEnv(
    rawFrom || VERIFIED_BREVO_SENDER_EMAIL,
    rawName
  );

  if (!senderEmail || !isValidEmail(senderEmail)) {
    return null;
  }

  return { apiKey, senderEmail, senderName };
}

async function sendBrevoOtpEmail(params: {
  toEmail: string;
  toName: string;
  otpCode: string;
}): Promise<
  { ok: true; messageId?: string } | { ok: false; statusCode: number; errorMessage: string }
> {
  const config = getBrevoConfig();
  if (!config) {
    return {
      ok: false,
      statusCode: 503,
      errorMessage:
        'Email verification service is not configured yet on the server. Add BREVO_API_KEY and EMAIL_FROM in your deployment environment variables.',
    };
  }

  const safeName = escapeHtml(params.toName || 'Commuter');
  const safeOtp = escapeHtml(params.otpCode);

  const htmlContent = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 520px; margin: 0 auto; padding: 28px 24px; color: #0F172A; background: #FFFFFF; border: 1px solid #E2E8F0; border-radius: 12px;">
      <div style="font-size: 18px; font-weight: 800; color: #111936; letter-spacing: -0.02em;">SAFEWAY</div>
      <div style="font-size: 12px; color: #6D28D9; margin-top: 2px;">Your Safer Journey · Kolkata</div>
      <h1 style="font-size: 20px; font-weight: 700; color: #111936; margin: 22px 0 10px 0;">Verify your email address</h1>
      <p style="font-size: 14px; line-height: 1.6; color: #475569; margin: 0 0 18px 0;">
        Hello ${safeName}, use the 6-digit verification code below to complete your SAFEWAY registration.
      </p>
      <div style="background: #F8FAFC; border: 1px solid #CBD5E1; border-radius: 10px; padding: 18px; text-align: center; margin: 20px 0;">
        <div style="font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 32px; font-weight: 700; letter-spacing: 8px; color: #111936;">${safeOtp}</div>
      </div>
      <p style="font-size: 13px; line-height: 1.5; color: #64748B; margin: 0;">
        This verification code expires in <strong>5 minutes</strong> and allows up to 5 attempts. If you did not request a SAFEWAY account, you can safely ignore this email.
      </p>
    </div>
  `;

  const textContent = [
    'SAFEWAY — Your Safer Journey',
    '',
    `Hello ${params.toName || 'Commuter'},`,
    `Your SAFEWAY email verification code is: ${params.otpCode}`,
    '',
    'This code expires in 5 minutes and can be tried up to 5 times.',
    'If you did not request this code, please ignore this email.',
  ].join('\n');

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);

  try {
    const response = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        accept: 'application/json',
        'content-type': 'application/json',
        'api-key': config.apiKey,
      },
      body: JSON.stringify({
        sender: {
          name: config.senderName,
          email: config.senderEmail,
        },
        to: [
          {
            email: params.toEmail,
            name: params.toName || 'SAFEWAY Commuter',
          },
        ],
        subject: 'Your SAFEWAY verification code',
        htmlContent,
        textContent,
      }),
      signal: controller.signal,
    });

    const data = (await response.json().catch(() => ({}))) as {
      messageId?: string;
      code?: string;
    };

    if (!response.ok) {
      let friendly = 'Unable to send the verification email through Brevo. Please try again.';
      if (response.status === 401) {
        friendly =
          'Brevo rejected the API key. Check that BREVO_API_KEY in environment variables is a valid Brevo v3 API key.';
      } else if (response.status === 400) {
        friendly =
          'Brevo declined the email request. Verify that EMAIL_FROM matches a verified sender in your Brevo account and the recipient address is valid.';
      } else if (response.status === 429) {
        friendly =
          'Brevo daily or rate limit was reached. Please wait before requesting another verification email.';
      }
      console.error('[SAFEWAY Email] Brevo API rejected request:', response.status, data.code ?? '');
      return { ok: false, statusCode: 502, errorMessage: friendly };
    }

    return { ok: true, messageId: data.messageId };
  } catch (err) {
    const isAbort = err instanceof Error && err.name === 'AbortError';
    console.error('[SAFEWAY Email] Brevo request failed:', isAbort ? 'timeout' : 'network error');
    return {
      ok: false,
      statusCode: 502,
      errorMessage: isAbort
        ? 'Email delivery request to Brevo timed out. Please try again.'
        : 'Network error while contacting Brevo to deliver your verification code. Please try again.',
    };
  } finally {
    clearTimeout(timeout);
  }
}

/* =========================================================================
 * Shared Route Handlers (Used by both Vercel /api/* Functions & server.ts)
 * ========================================================================= */

export function handleEmailStatus(req: ServerlessRequest, res: ServerlessResponse): void {
  if (req.method !== 'GET') {
    sendJson(res, 405, { error: 'Method not allowed.' });
    return;
  }

  const configured = getBrevoConfig() !== null;
  sendJson(res, 200, {
    provider: 'Brevo Transactional Email API',
    configured,
  });
}

export async function handleRequestOtp(
  req: ServerlessRequest,
  res: ServerlessResponse
): Promise<void> {
  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Method not allowed.' });
    return;
  }

  if (!verifyOriginOrHeader(req)) {
    sendJson(res, 403, { error: 'Cross-origin request rejected.' });
    return;
  }

  ensureDemoUserSeeded();

  const clientIp = getClientIp(req);
  if (!checkIpRateLimit(clientIp)) {
    sendJson(res, 429, {
      error: 'Too many verification code requests from this connection. Please wait a few minutes.',
    });
    return;
  }

  const body = await readJsonBody(req);
  const email = normalizeEmail(body.email);
  const fullName = sanitizeString(body.fullName, 100);
  const phone = sanitizeString(body.phone, 24) || '+91 98300 00000';
  const rawRole = sanitizeString(body.role, 40) as CommuterRole;
  const role: CommuterRole = ALLOWED_ROLES.has(rawRole) ? rawRole : 'College Student';
  const primaryHub = sanitizeString(body.primaryHub, 80) || 'Salt Lake Sector V';
  const institutionOrWorkplace =
    sanitizeString(body.institutionOrWorkplace, 120) || primaryHub;
  const password = typeof body.password === 'string' ? body.password : '';

  if (!fullName || fullName.length < 2) {
    sendJson(res, 400, { error: 'Please enter your full name (at least 2 characters).' });
    return;
  }
  if (!isValidEmail(email)) {
    sendJson(res, 400, { error: 'Please enter a valid email address.' });
    return;
  }
  if (password.length < 6 || password.length > 128) {
    sendJson(res, 400, { error: 'Password must be between 6 and 128 characters.' });
    return;
  }

  const existingUser = usersByEmail.get(email);
  if (existingUser && !existingUser.isDemoAccount) {
    sendJson(res, 409, {
      error: 'An account with this email address is already registered. Please sign in instead.',
    });
    return;
  }

  // Enforce 60-second resend cooldown across stateless Vercel invocations via signed cookie
  const existingOtp = readPendingOtp(req, email);
  const now = Date.now();
  if (existingOtp && now - existingOtp.lastSentAt < RESEND_COOLDOWN_MS) {
    const waitSeconds = Math.ceil((RESEND_COOLDOWN_MS - (now - existingOtp.lastSentAt)) / 1000);
    sendJson(res, 429, {
      error: `Please wait ${waitSeconds} seconds before requesting another verification code.`,
      retryAfterSeconds: waitSeconds,
    });
    return;
  }

  const otpCode = String(crypto.randomInt(100000, 1000000));
  const otpSalt = crypto.randomBytes(16).toString('hex');
  const otpHash = hashSecret(otpCode, otpSalt);

  const passwordSalt = crypto.randomBytes(16).toString('hex');
  const passwordHash = hashSecret(password, passwordSalt);

  // Deliver via Brevo BEFORE issuing OTP state or claiming success
  const delivery = await sendBrevoOtpEmail({
    toEmail: email,
    toName: fullName,
    otpCode,
  });

  if (!delivery.ok) {
    sendJson(res, delivery.statusCode, {
      error: delivery.errorMessage,
      deliveryFailed: true,
    });
    return;
  }

  const joinedDate = new Date().toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });

  const record: PendingOtpRecord = {
    email,
    otpSalt,
    otpHash,
    expiresAt: now + OTP_EXPIRY_MS,
    lastSentAt: now,
    attemptsRemaining: MAX_VERIFY_ATTEMPTS,
    pendingUser: {
      id: `usr_${crypto.randomBytes(8).toString('hex')}`,
      fullName,
      email,
      phone,
      role,
      institutionOrWorkplace,
      primaryHub,
      homeNeighborhood: 'Kolkata, West Bengal',
      joinedDate,
      preferences: {
        preferWellLitArterials: true,
        prioritizeMetroCorridors: true,
        eveningAlertThreshold: '19:30',
        shareTripDraftAutomatically: true,
      },
      passwordSalt,
      passwordHash,
    },
  };

  pendingOtpsByEmail.set(email, record);
  setOtpCookie(req, res, record);

  sendJson(res, 200, {
    sent: true,
    email,
    expiresInSeconds: OTP_EXPIRY_MS / 1000,
    cooldownSeconds: RESEND_COOLDOWN_MS / 1000,
    maxAttempts: MAX_VERIFY_ATTEMPTS,
    message: `A 6-digit verification code has been sent to ${email}. It expires in 5 minutes.`,
  });
}

export async function handleVerifyOtp(
  req: ServerlessRequest,
  res: ServerlessResponse
): Promise<void> {
  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Method not allowed.' });
    return;
  }

  if (!verifyOriginOrHeader(req)) {
    sendJson(res, 403, { error: 'Cross-origin request rejected.' });
    return;
  }

  const body = await readJsonBody(req);
  const email = normalizeEmail(body.email);
  const otp = typeof body.otp === 'string' ? body.otp.trim() : '';

  if (!isValidEmail(email)) {
    sendJson(res, 400, { error: 'Invalid email address.' });
    return;
  }
  if (!/^\d{6}$/.test(otp)) {
    sendJson(res, 400, { error: 'Please enter the exact 6-digit numeric verification code.' });
    return;
  }

  const record = readPendingOtp(req, email);
  if (!record) {
    sendJson(res, 400, {
      error: 'No active verification code found for this email. Please request a new code.',
    });
    return;
  }

  if (Date.now() > record.expiresAt) {
    pendingOtpsByEmail.delete(email);
    clearOtpCookie(req, res);
    sendJson(res, 410, {
      error: 'This verification code has expired after 5 minutes. Please request a new code.',
      expired: true,
    });
    return;
  }

  const candidateHash = hashSecret(otp, record.otpSalt);
  const isMatch = timingSafeHexEqual(candidateHash, record.otpHash);

  if (!isMatch) {
    record.attemptsRemaining -= 1;
    if (record.attemptsRemaining <= 0) {
      pendingOtpsByEmail.delete(email);
      clearOtpCookie(req, res);
      sendJson(res, 400, {
        error:
          'Maximum 5 verification attempts exceeded. This code has been invalidated—please request a new code.',
        attemptsRemaining: 0,
        invalidated: true,
      });
      return;
    }

    pendingOtpsByEmail.set(email, record);
    setOtpCookie(req, res, record);
    sendJson(res, 400, {
      error: `Incorrect verification code. ${record.attemptsRemaining} attempt${
        record.attemptsRemaining === 1 ? '' : 's'
      } remaining.`,
      attemptsRemaining: record.attemptsRemaining,
    });
    return;
  }

  // OTP verified! Clear pending challenge and issue server-signed session
  pendingOtpsByEmail.delete(email);
  clearOtpCookie(req, res);

  const verifiedUser: StoredUser = {
    ...record.pendingUser,
    emailVerified: true,
    isDemoAccount: false,
  };
  usersByEmail.set(email, verifiedUser);

  const publicUser = toPublicUser(verifiedUser);
  const token = createSignedSessionToken(publicUser);

  sendJson(res, 201, {
    verified: true,
    token,
    user: publicUser,
    message: 'Email verified successfully. Your SAFEWAY account is ready.',
  });
}

export async function handleLogin(req: ServerlessRequest, res: ServerlessResponse): Promise<void> {
  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Method not allowed.' });
    return;
  }

  ensureDemoUserSeeded();

  const body = await readJsonBody(req);
  const email = normalizeEmail(body.email);
  const password = typeof body.password === 'string' ? body.password : '';

  if (!isValidEmail(email) || !password) {
    sendJson(res, 400, { error: 'Please enter both your email address and password.' });
    return;
  }

  const user = usersByEmail.get(email);
  if (!user) {
    sendJson(res, 401, {
      error: 'Invalid email or password. Register and verify your email to create a new account.',
    });
    return;
  }

  const candidateHash = hashSecret(password, user.passwordSalt);
  if (!timingSafeHexEqual(candidateHash, user.passwordHash)) {
    sendJson(res, 401, { error: 'Invalid email or password.' });
    return;
  }

  if (!user.emailVerified && !user.isDemoAccount) {
    sendJson(res, 403, {
      error: 'Please verify your email address with an OTP before signing in.',
    });
    return;
  }

  const publicUser = toPublicUser(user);
  const token = createSignedSessionToken(publicUser);
  sendJson(res, 200, { token, user: publicUser });
}

export function handleDemoLogin(req: ServerlessRequest, res: ServerlessResponse): void {
  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Method not allowed.' });
    return;
  }

  const demoUser = ensureDemoUserSeeded();
  const publicUser = toPublicUser(demoUser);
  const token = createSignedSessionToken(publicUser);
  sendJson(res, 200, { token, user: publicUser });
}

export function handleMe(req: ServerlessRequest, res: ServerlessResponse): void {
  if (req.method !== 'GET') {
    sendJson(res, 405, { error: 'Method not allowed.' });
    return;
  }

  const user = verifyBearerSession(req.headers.authorization);
  if (!user) {
    sendJson(res, 401, { error: 'Not authenticated.' });
    return;
  }
  sendJson(res, 200, { user });
}

export async function handleUpdateProfile(
  req: ServerlessRequest,
  res: ServerlessResponse
): Promise<void> {
  if (req.method !== 'PUT') {
    sendJson(res, 405, { error: 'Method not allowed.' });
    return;
  }

  const currentUser = verifyBearerSession(req.headers.authorization);
  if (!currentUser) {
    sendJson(res, 401, { error: 'Authentication required to update profile.' });
    return;
  }

  const body = await readJsonBody(req);
  const fullName = sanitizeString(body.fullName, 100);
  const phone = sanitizeString(body.phone, 24);
  const rawRole = sanitizeString(body.role, 40) as CommuterRole;
  const institutionOrWorkplace = sanitizeString(body.institutionOrWorkplace, 120);
  const primaryHub = sanitizeString(body.primaryHub, 80);
  const homeNeighborhood = sanitizeString(body.homeNeighborhood, 120);

  const updatedUser: PublicUser = {
    ...currentUser,
    fullName: fullName.length >= 2 ? fullName : currentUser.fullName,
    phone: phone || currentUser.phone,
    role: ALLOWED_ROLES.has(rawRole) ? rawRole : currentUser.role,
    institutionOrWorkplace: institutionOrWorkplace || currentUser.institutionOrWorkplace,
    primaryHub: primaryHub || currentUser.primaryHub,
    homeNeighborhood: homeNeighborhood || currentUser.homeNeighborhood,
    preferences: { ...currentUser.preferences },
  };

  if (body.preferences && typeof body.preferences === 'object') {
    const p = body.preferences as Partial<UserPreferences>;
    if (typeof p.preferWellLitArterials === 'boolean') {
      updatedUser.preferences.preferWellLitArterials = p.preferWellLitArterials;
    }
    if (typeof p.prioritizeMetroCorridors === 'boolean') {
      updatedUser.preferences.prioritizeMetroCorridors = p.prioritizeMetroCorridors;
    }
    if (
      typeof p.eveningAlertThreshold === 'string' &&
      /^\d{2}:\d{2}$/.test(p.eveningAlertThreshold)
    ) {
      updatedUser.preferences.eveningAlertThreshold = p.eveningAlertThreshold;
    }
    if (typeof p.shareTripDraftAutomatically === 'boolean') {
      updatedUser.preferences.shareTripDraftAutomatically = p.shareTripDraftAutomatically;
    }
  }

  const stored = usersByEmail.get(currentUser.email);
  if (stored) {
    Object.assign(stored, updatedUser);
  }

  const refreshedToken = createSignedSessionToken(updatedUser);
  sendJson(res, 200, { user: updatedUser, token: refreshedToken });
}

export function handleLogout(req: ServerlessRequest, res: ServerlessResponse): void {
  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Method not allowed.' });
    return;
  }

  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const rawToken = authHeader.slice('Bearer '.length).trim();
    if (rawToken) {
      const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
      revokedTokenHashes.add(tokenHash);
    }
  }
  clearOtpCookie(req, res);
  sendJson(res, 200, { ok: true });
}
