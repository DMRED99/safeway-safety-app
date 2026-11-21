import 'dotenv/config';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import { createServer as createViteServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PRODUCTION = process.env.NODE_ENV === 'production';

// Security constants
const OTP_EXPIRY_MS = 5 * 60 * 1000; // 5 minutes
const RESEND_COOLDOWN_MS = 60 * 1000; // 60 seconds
const MAX_VERIFY_ATTEMPTS = 5;
const IP_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const MAX_OTP_REQUESTS_PER_IP = 12;
const SESSION_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

// Server-side session signing secret (process.env with in-memory random fallback)
const SESSION_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length >= 16
    ? process.env.SESSION_SECRET.trim()
    : crypto.randomBytes(32).toString('hex');

type CommuterRole =
  | 'College Student'
  | 'Working Professional'
  | 'Researcher / Postgraduate'
  | 'Other';

interface UserPreferences {
  preferWellLitArterials: boolean;
  prioritizeMetroCorridors: boolean;
  eveningAlertThreshold: string;
  shareTripDraftAutomatically: boolean;
}

interface StoredUser {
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
  isDemoAccount?: boolean;
  preferences: UserPreferences;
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
  pendingUser: Omit<StoredUser, 'emailVerified'>;
}

interface SessionRecord {
  tokenId: string;
  userId: string;
  email: string;
  expiresAt: number;
}

// In-memory server stores (never trusting client localStorage for auth or OTP verification)
const usersByEmail = new Map<string, StoredUser>();
const pendingOtpsByEmail = new Map<string, PendingOtpRecord>();
const activeSessions = new Map<string, SessionRecord>();
const ipRequestTimestamps = new Map<string, number[]>();

const ALLOWED_ROLES = new Set<CommuterRole>([
  'College Student',
  'Working Professional',
  'Researcher / Postgraduate',
  'Other',
]);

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

function toPublicUser(user: StoredUser) {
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
    isDemoAccount: Boolean(user.isDemoAccount),
    preferences: user.preferences,
  };
}

function createSignedSessionToken(user: StoredUser): string {
  const tokenId = crypto.randomBytes(24).toString('hex');
  const expiresAt = Date.now() + SESSION_TTL_MS;
  activeSessions.set(tokenId, {
    tokenId,
    userId: user.id,
    email: user.email,
    expiresAt,
  });
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(tokenId).digest('hex');
  return `${tokenId}.${sig}`;
}

function verifyBearerToken(authHeader: string | undefined): StoredUser | null {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const rawToken = authHeader.slice('Bearer '.length).trim();
  const parts = rawToken.split('.');
  if (parts.length !== 2) return null;

  const [tokenId, providedSig] = parts;
  if (!tokenId || !providedSig) return null;

  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(tokenId).digest('hex');
  if (!timingSafeHexEqual(providedSig, expectedSig)) return null;

  const session = activeSessions.get(tokenId);
  if (!session) return null;
  if (Date.now() > session.expiresAt) {
    activeSessions.delete(tokenId);
    return null;
  }

  return usersByEmail.get(session.email) ?? null;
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

function seedDemoUser() {
  const demoEmail = 'ananya.sen@safeway-demo.in';
  if (usersByEmail.has(demoEmail)) return;
  const salt = crypto.randomBytes(16).toString('hex');
  usersByEmail.set(demoEmail, {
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
  });
}

const VERIFIED_BREVO_SENDER_EMAIL = 'deepdyotakmondal94@gmail.com';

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

  // Correct mistyped verified sender address from EMAIL_FROM secret if present
  if (!email || email.toLowerCase() === 'deepdyotakmondal@94gmail.com') {
    email = VERIFIED_BREVO_SENDER_EMAIL;
  }

  return { email, name };
}

function getBrevoConfig(): { apiKey: string; senderEmail: string; senderName: string } | null {
  const apiKey = (process.env.BREVO_API_KEY ?? '').trim();
  const { email: senderEmail, name: senderName } = parseSenderEnv(
    process.env.EMAIL_FROM ?? '',
    process.env.EMAIL_FROM_NAME ?? 'SAFEWAY'
  );

  if (
    !apiKey ||
    apiKey === 'YOUR_BREVO_API_KEY' ||
    !senderEmail ||
    !isValidEmail(senderEmail)
  ) {
    return null;
  }

  return { apiKey, senderEmail, senderName };
}

async function sendBrevoOtpEmail(params: {
  toEmail: string;
  toName: string;
  otpCode: string;
}): Promise<{ ok: true; messageId?: string } | { ok: false; statusCode: number; errorMessage: string }> {
  const config = getBrevoConfig();
  if (!config) {
    return {
      ok: false,
      statusCode: 503,
      errorMessage:
        'Email verification service is not configured yet. Please add BREVO_API_KEY and a verified EMAIL_FROM address in Settings → Secrets.',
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
    `SAFEWAY — Your Safer Journey`,
    ``,
    `Hello ${params.toName || 'Commuter'},`,
    `Your SAFEWAY email verification code is: ${params.otpCode}`,
    ``,
    `This code expires in 5 minutes and can be tried up to 5 times.`,
    `If you did not request this code, please ignore this email.`,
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
      message?: string;
      code?: string;
    };

    if (!response.ok) {
      let friendly = 'Unable to send the verification email through Brevo. Please try again.';
      if (response.status === 401) {
        friendly =
          'Brevo rejected the API key. Check that BREVO_API_KEY in Settings → Secrets is a valid Brevo v3 API key.';
      } else if (response.status === 400) {
        friendly =
          'Brevo declined the email request. Verify that EMAIL_FROM is a verified sender in your Brevo account and the recipient address is valid.';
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

async function startServer() {
  seedDemoUser();

  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '32kb' }));

  // Health & email service configuration readiness (never reveals secrets)
  app.get('/api/auth/email-status', (_req: Request, res: Response) => {
    const configured = getBrevoConfig() !== null;
    res.json({
      provider: 'Brevo Transactional Email API',
      configured,
    });
  });

  // Step 1 of Registration: Validate details, generate cryptographic 6-digit OTP, send via Brevo
  app.post('/api/auth/request-otp', async (req: Request, res: Response) => {
    const clientIp = req.ip || 'unknown';
    if (!checkIpRateLimit(clientIp)) {
      res.status(429).json({
        error: 'Too many verification code requests from this connection. Please wait a few minutes.',
      });
      return;
    }

    const email = normalizeEmail(req.body?.email);
    const fullName = sanitizeString(req.body?.fullName, 100);
    const phone = sanitizeString(req.body?.phone, 24) || '+91 98300 00000';
    const rawRole = sanitizeString(req.body?.role, 40) as CommuterRole;
    const role: CommuterRole = ALLOWED_ROLES.has(rawRole) ? rawRole : 'College Student';
    const primaryHub = sanitizeString(req.body?.primaryHub, 80) || 'Salt Lake Sector V';
    const institutionOrWorkplace =
      sanitizeString(req.body?.institutionOrWorkplace, 120) || primaryHub;
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!fullName || fullName.length < 2) {
      res.status(400).json({ error: 'Please enter your full name (at least 2 characters).' });
      return;
    }
    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    if (password.length < 6 || password.length > 128) {
      res.status(400).json({ error: 'Password must be between 6 and 128 characters.' });
      return;
    }

    const existingUser = usersByEmail.get(email);
    if (existingUser && !existingUser.isDemoAccount) {
      res.status(409).json({
        error: 'An account with this email address is already registered. Please sign in instead.',
      });
      return;
    }

    // Enforce 60-second resend cooldown per email address
    const existingOtp = pendingOtpsByEmail.get(email);
    const now = Date.now();
    if (existingOtp && now - existingOtp.lastSentAt < RESEND_COOLDOWN_MS) {
      const waitSeconds = Math.ceil((RESEND_COOLDOWN_MS - (now - existingOtp.lastSentAt)) / 1000);
      res.status(429).json({
        error: `Please wait ${waitSeconds} seconds before requesting another verification code.`,
        retryAfterSeconds: waitSeconds,
      });
      return;
    }

    // Generate cryptographically secure 6-digit OTP (100000 - 999999)
    const otpCode = String(crypto.randomInt(100000, 1000000));
    const otpSalt = crypto.randomBytes(16).toString('hex');
    const otpHash = hashSecret(otpCode, otpSalt);

    const passwordSalt = crypto.randomBytes(16).toString('hex');
    const passwordHash = hashSecret(password, passwordSalt);

    // Send real email through Brevo BEFORE saving the pending OTP or claiming success
    const delivery = await sendBrevoOtpEmail({
      toEmail: email,
      toName: fullName,
      otpCode,
    });

    if (!delivery.ok) {
      res.status(delivery.statusCode).json({
        error: delivery.errorMessage,
        deliveryFailed: true,
      });
      return;
    }

    const joinedDate = new Date().toLocaleDateString('en-US', {
      month: 'long',
      year: 'numeric',
    });

    pendingOtpsByEmail.set(email, {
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
    });

    res.status(200).json({
      sent: true,
      email,
      expiresInSeconds: OTP_EXPIRY_MS / 1000,
      cooldownSeconds: RESEND_COOLDOWN_MS / 1000,
      maxAttempts: MAX_VERIFY_ATTEMPTS,
      message: `A 6-digit verification code has been sent to ${email}. It expires in 5 minutes.`,
    });
  });

  // Step 2 of Registration: Verify 6-digit OTP server-side, then finalize verified registration
  app.post('/api/auth/verify-otp', (req: Request, res: Response) => {
    const email = normalizeEmail(req.body?.email);
    const otp = typeof req.body?.otp === 'string' ? req.body.otp.trim() : '';

    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Invalid email address.' });
      return;
    }
    if (!/^\d{6}$/.test(otp)) {
      res.status(400).json({ error: 'Please enter the exact 6-digit numeric verification code.' });
      return;
    }

    const record = pendingOtpsByEmail.get(email);
    if (!record) {
      res.status(400).json({
        error: 'No active verification code found for this email. Please request a new code.',
      });
      return;
    }

    if (Date.now() > record.expiresAt) {
      pendingOtpsByEmail.delete(email);
      res.status(410).json({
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
        res.status(400).json({
          error:
            'Maximum 5 verification attempts exceeded. This code has been invalidated—please request a new code.',
          attemptsRemaining: 0,
          invalidated: true,
        });
        return;
      }

      res.status(400).json({
        error: `Incorrect verification code. ${record.attemptsRemaining} attempt${
          record.attemptsRemaining === 1 ? '' : 's'
        } remaining.`,
        attemptsRemaining: record.attemptsRemaining,
      });
      return;
    }

    // OTP verified! Complete account creation strictly on the server
    pendingOtpsByEmail.delete(email);

    const verifiedUser: StoredUser = {
      ...record.pendingUser,
      emailVerified: true,
      isDemoAccount: false,
    };
    usersByEmail.set(email, verifiedUser);

    const token = createSignedSessionToken(verifiedUser);

    res.status(201).json({
      verified: true,
      token,
      user: toPublicUser(verifiedUser),
      message: 'Email verified successfully. Your SAFEWAY account is ready.',
    });
  });

  // Server-side Sign In
  app.post('/api/auth/login', (req: Request, res: Response) => {
    const email = normalizeEmail(req.body?.email);
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!isValidEmail(email) || !password) {
      res.status(400).json({ error: 'Please enter both your email address and password.' });
      return;
    }

    const user = usersByEmail.get(email);
    if (!user) {
      res.status(401).json({
        error: 'Invalid email or password. Register and verify your email to create a new account.',
      });
      return;
    }

    const candidateHash = hashSecret(password, user.passwordSalt);
    if (!timingSafeHexEqual(candidateHash, user.passwordHash)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    if (!user.emailVerified && !user.isDemoAccount) {
      res.status(403).json({
        error: 'Please verify your email address with an OTP before signing in.',
      });
      return;
    }

    const token = createSignedSessionToken(user);
    res.json({
      token,
      user: toPublicUser(user),
    });
  });

  // Instant Demo Profile session (clearly marked isDemoAccount: true, emailVerified: false)
  app.post('/api/auth/demo', (_req: Request, res: Response) => {
    const demoUser = usersByEmail.get('ananya.sen@safeway-demo.in');
    if (!demoUser) {
      res.status(500).json({ error: 'Demo account unavailable.' });
      return;
    }
    const token = createSignedSessionToken(demoUser);
    res.json({
      token,
      user: toPublicUser(demoUser),
    });
  });

  // Verify active Bearer session on the server
  app.get('/api/auth/me', (req: Request, res: Response) => {
    const user = verifyBearerToken(req.headers.authorization);
    if (!user) {
      res.status(401).json({ error: 'Not authenticated.' });
      return;
    }
    res.json({ user: toPublicUser(user) });
  });

  // Update authenticated user profile on the server
  app.put('/api/auth/profile', (req: Request, res: Response) => {
    const user = verifyBearerToken(req.headers.authorization);
    if (!user) {
      res.status(401).json({ error: 'Authentication required to update profile.' });
      return;
    }

    const fullName = sanitizeString(req.body?.fullName, 100);
    const phone = sanitizeString(req.body?.phone, 24);
    const rawRole = sanitizeString(req.body?.role, 40) as CommuterRole;
    const institutionOrWorkplace = sanitizeString(req.body?.institutionOrWorkplace, 120);
    const primaryHub = sanitizeString(req.body?.primaryHub, 80);
    const homeNeighborhood = sanitizeString(req.body?.homeNeighborhood, 120);

    if (fullName.length >= 2) user.fullName = fullName;
    if (phone) user.phone = phone;
    if (ALLOWED_ROLES.has(rawRole)) user.role = rawRole;
    if (institutionOrWorkplace) user.institutionOrWorkplace = institutionOrWorkplace;
    if (primaryHub) user.primaryHub = primaryHub;
    if (homeNeighborhood) user.homeNeighborhood = homeNeighborhood;

    if (req.body?.preferences && typeof req.body.preferences === 'object') {
      const p = req.body.preferences as Partial<UserPreferences>;
      if (typeof p.preferWellLitArterials === 'boolean') {
        user.preferences.preferWellLitArterials = p.preferWellLitArterials;
      }
      if (typeof p.prioritizeMetroCorridors === 'boolean') {
        user.preferences.prioritizeMetroCorridors = p.prioritizeMetroCorridors;
      }
      if (typeof p.eveningAlertThreshold === 'string' && /^\d{2}:\d{2}$/.test(p.eveningAlertThreshold)) {
        user.preferences.eveningAlertThreshold = p.eveningAlertThreshold;
      }
      if (typeof p.shareTripDraftAutomatically === 'boolean') {
        user.preferences.shareTripDraftAutomatically = p.shareTripDraftAutomatically;
      }
    }

    res.json({ user: toPublicUser(user) });
  });

  // Sign out and revoke session token
  app.post('/api/auth/logout', (req: Request, res: Response) => {
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const tokenId = authHeader.slice('Bearer '.length).trim().split('.')[0];
      if (tokenId) {
        activeSessions.delete(tokenId);
      }
    }
    res.json({ ok: true });
  });

  // Unknown API routes return clean JSON 404
  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // Error boundary middleware
  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    console.error('[SAFEWAY Server] Unhandled error:', err.message);
    res.status(500).json({ error: 'Internal server error.' });
  });

  if (!IS_PRODUCTION) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SAFEWAY server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start SAFEWAY server:', err);
  process.exit(1);
});
