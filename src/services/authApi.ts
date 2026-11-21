import { CommuterRole, UserProfile } from '../types';

export interface RequestOtpPayload {
  fullName: string;
  email: string;
  phone: string;
  role: CommuterRole;
  institutionOrWorkplace: string;
  primaryHub: string;
  password: string;
}

export interface RequestOtpResult {
  sent: boolean;
  email: string;
  expiresInSeconds: number;
  cooldownSeconds: number;
  maxAttempts: number;
  message: string;
}

export interface VerifyOtpResult {
  verified: boolean;
  token: string;
  user: UserProfile;
  message: string;
}

export interface AuthSessionResult {
  token: string;
  user: UserProfile;
}

export interface EmailServiceStatus {
  provider: string;
  configured: boolean;
}

export class ApiRequestError extends Error {
  status: number;
  retryAfterSeconds?: number;
  attemptsRemaining?: number;
  expired?: boolean;
  invalidated?: boolean;
  deliveryFailed?: boolean;

  constructor(
    message: string,
    status: number,
    details?: {
      retryAfterSeconds?: number;
      attemptsRemaining?: number;
      expired?: boolean;
      invalidated?: boolean;
      deliveryFailed?: boolean;
    }
  ) {
    super(message);
    this.name = 'ApiRequestError';
    this.status = status;
    this.retryAfterSeconds = details?.retryAfterSeconds;
    this.attemptsRemaining = details?.attemptsRemaining;
    this.expired = details?.expired;
    this.invalidated = details?.invalidated;
    this.deliveryFailed = details?.deliveryFailed;
  }
}

const DEFAULT_HEADERS = {
  'Content-Type': 'application/json',
  'X-Requested-With': 'safeway-app',
};

async function parseJsonResponse<T>(res: Response): Promise<T> {
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    throw new ApiRequestError(
      typeof data.error === 'string'
        ? data.error
        : 'Unable to complete the request. Please try again.',
      res.status,
      {
        retryAfterSeconds:
          typeof data.retryAfterSeconds === 'number' ? data.retryAfterSeconds : undefined,
        attemptsRemaining:
          typeof data.attemptsRemaining === 'number' ? data.attemptsRemaining : undefined,
        expired: typeof data.expired === 'boolean' ? data.expired : undefined,
        invalidated: typeof data.invalidated === 'boolean' ? data.invalidated : undefined,
        deliveryFailed:
          typeof data.deliveryFailed === 'boolean' ? data.deliveryFailed : undefined,
      }
    );
  }
  return data as unknown as T;
}

export async function getEmailServiceStatus(): Promise<EmailServiceStatus> {
  const res = await fetch('/api/auth/email-status', {
    credentials: 'same-origin',
  });
  return parseJsonResponse<EmailServiceStatus>(res);
}

export async function requestRegistrationOtp(
  payload: RequestOtpPayload
): Promise<RequestOtpResult> {
  const res = await fetch('/api/send-otp', {
    method: 'POST',
    credentials: 'same-origin',
    headers: DEFAULT_HEADERS,
    body: JSON.stringify(payload),
  });
  return parseJsonResponse<RequestOtpResult>(res);
}

export async function verifyRegistrationOtp(
  email: string,
  otp: string
): Promise<VerifyOtpResult> {
  const res = await fetch('/api/auth/verify-otp', {
    method: 'POST',
    credentials: 'same-origin',
    headers: DEFAULT_HEADERS,
    body: JSON.stringify({ email, otp }),
  });
  return parseJsonResponse<VerifyOtpResult>(res);
}

export async function loginWithPassword(
  email: string,
  password: string
): Promise<AuthSessionResult> {
  const res = await fetch('/api/auth/login', {
    method: 'POST',
    credentials: 'same-origin',
    headers: DEFAULT_HEADERS,
    body: JSON.stringify({ email, password }),
  });
  return parseJsonResponse<AuthSessionResult>(res);
}

export async function loginAsDemoUser(): Promise<AuthSessionResult> {
  const res = await fetch('/api/auth/demo', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'X-Requested-With': 'safeway-app' },
  });
  return parseJsonResponse<AuthSessionResult>(res);
}

export async function updateServerProfile(
  token: string,
  profile: UserProfile
): Promise<{ user: UserProfile; token?: string }> {
  const res = await fetch('/api/auth/profile', {
    method: 'PUT',
    credentials: 'same-origin',
    headers: {
      ...DEFAULT_HEADERS,
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      fullName: profile.fullName,
      phone: profile.phone,
      role: profile.role,
      institutionOrWorkplace: profile.institutionOrWorkplace,
      primaryHub: profile.primaryHub,
      homeNeighborhood: profile.homeNeighborhood,
      preferences: profile.preferences,
    }),
  });
  return parseJsonResponse<{ user: UserProfile; token?: string }>(res);
}

export async function logoutSession(token: string): Promise<void> {
  await fetch('/api/auth/logout', {
    method: 'POST',
    credentials: 'same-origin',
    headers: {
      'X-Requested-With': 'safeway-app',
      Authorization: `Bearer ${token}`,
    },
  }).catch(() => {
    // Ignore network error on logout cleanup
  });
}
