import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  Loader2,
  Mail,
  RefreshCw,
  Shield,
} from 'lucide-react';
import { ASSETS, DEFAULT_DEMO_USER } from '../data/kolkataData';
import {
  ApiRequestError,
  getEmailServiceStatus,
  loginAsDemoUser,
  loginWithPassword,
  requestRegistrationOtp,
  verifyRegistrationOtp,
} from '../services/authApi';
import { CommuterRole, UserProfile } from '../types';
import { BrandLogo } from './BrandLogo';

interface AuthViewProps {
  initialMode: 'login' | 'register';
  onAuthSuccess: (user: UserProfile, token: string) => void;
  onBackHome: () => void;
}

const KOLKATA_HUBS = [
  'Salt Lake Sector V',
  'Jadavpur / South Kolkata',
  'Park Street / Central Kolkata',
  'College Street / North-Central',
  'New Town Action Area I',
  'Ballygunge / Gariahat',
  'Tollygunge / Rashbehari',
  'Howrah / Sealdah Transit',
];

function formatCountdown(seconds: number): string {
  const clamped = Math.max(0, seconds);
  const m = Math.floor(clamped / 60);
  const s = clamped % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export const AuthView: React.FC<AuthViewProps> = ({
  initialMode,
  onAuthSuccess,
  onBackHome,
}) => {
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [regStep, setRegStep] = useState<'details' | 'verify-otp'>('details');
  const [error, setError] = useState<string | null>(null);
  const [successNotice, setSuccessNotice] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [emailConfigured, setEmailConfigured] = useState<boolean | null>(null);

  // Login fields
  const [loginEmail, setLoginEmail] = useState(DEFAULT_DEMO_USER.email);
  const [loginPassword, setLoginPassword] = useState('safeway2026');

  // Register fields
  const [fullName, setFullName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [role, setRole] = useState<CommuterRole>('College Student');
  const [institution, setInstitution] = useState('');
  const [primaryHub, setPrimaryHub] = useState(KOLKATA_HUBS[0]);
  const [regPassword, setRegPassword] = useState('');

  // OTP verification state
  const [otpInput, setOtpInput] = useState('');
  const [expirySeconds, setExpirySeconds] = useState(0);
  const [cooldownSeconds, setCooldownSeconds] = useState(0);
  const [attemptsRemaining, setAttemptsRemaining] = useState(5);

  useEffect(() => {
    let active = true;
    getEmailServiceStatus()
      .then((status) => {
        if (active) setEmailConfigured(status.configured);
      })
      .catch(() => {
        if (active) setEmailConfigured(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // Live countdown timers for OTP expiry & resend cooldown
  useEffect(() => {
    if (regStep !== 'verify-otp') return;
    const timer = window.setInterval(() => {
      setExpirySeconds((prev) => (prev > 0 ? prev - 1 : 0));
      setCooldownSeconds((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [regStep]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessNotice(null);

    if (!loginEmail.trim() || !loginPassword.trim()) {
      setError('Please enter both your email address and password.');
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await loginWithPassword(loginEmail.trim(), loginPassword);
      onAuthSuccess(result.user, result.token);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign in failed. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRequestOtp = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setError(null);
    setSuccessNotice(null);

    if (!fullName.trim() || !regEmail.trim() || !regPassword.trim()) {
      setError('Please complete your name, email address, and password.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(regEmail.trim())) {
      setError('Please enter a valid email address.');
      return;
    }
    if (regPassword.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await requestRegistrationOtp({
        fullName: fullName.trim(),
        email: regEmail.trim(),
        phone: phone.trim(),
        role,
        institutionOrWorkplace: institution.trim() || primaryHub,
        primaryHub,
        password: regPassword,
      });

      setRegStep('verify-otp');
      setOtpInput('');
      setExpirySeconds(result.expiresInSeconds);
      setCooldownSeconds(result.cooldownSeconds);
      setAttemptsRemaining(result.maxAttempts);
      setSuccessNotice(result.message);
    } catch (err) {
      if (err instanceof ApiRequestError && err.retryAfterSeconds) {
        setCooldownSeconds(err.retryAfterSeconds);
      }
      setError(
        err instanceof Error
          ? err.message
          : 'Could not deliver the verification email. Please try again.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessNotice(null);

    const cleanedOtp = otpInput.replace(/\D/g, '');
    if (cleanedOtp.length !== 6) {
      setError('Enter the 6-digit numeric code sent to your email.');
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await verifyRegistrationOtp(regEmail.trim(), cleanedOtp);
      setSuccessNotice(result.message);
      window.setTimeout(() => {
        onAuthSuccess(result.user, result.token);
      }, 650);
    } catch (err) {
      if (err instanceof ApiRequestError) {
        if (typeof err.attemptsRemaining === 'number') {
          setAttemptsRemaining(err.attemptsRemaining);
        }
        if (err.expired) {
          setExpirySeconds(0);
        }
      }
      setError(err instanceof Error ? err.message : 'OTP verification failed. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDemoLogin = async () => {
    setError(null);
    setSuccessNotice(null);
    setIsSubmitting(true);
    try {
      const result = await loginAsDemoUser();
      onAuthSuccess(result.user, result.token);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to start demo session.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-white grid grid-cols-1 lg:grid-cols-12">
      {/* Left Brand / Editorial Panel */}
      <div className="hidden lg:flex lg:col-span-5 bg-[#111936] text-white p-12 flex-col justify-between relative overflow-hidden">
        <div>
          <BrandLogo inverted onClick={onBackHome} />
          <p className="mt-10 text-sm font-medium text-violet-300">Your Safer Journey.</p>
          <h1 className="mt-3 font-display text-3xl font-bold leading-tight tracking-tight">
            Built for everyday commutes across Kolkata.
          </h1>
          <p className="mt-4 text-sm text-slate-300 leading-relaxed max-w-md">
            Create your commuter profile with verified email sign-up to save frequent campus and
            workplace routes, organize trusted emergency contacts, and contribute local street
            lighting observations.
          </p>

          <ul className="mt-8 space-y-3.5 text-sm text-slate-200">
            <li className="flex items-start gap-3">
              <CheckCircle2 className="w-4 h-4 text-violet-400 shrink-0 mt-0.5" />
              <span>6-digit time-limited email OTP verified on the server</span>
            </li>
            <li className="flex items-start gap-3">
              <CheckCircle2 className="w-4 h-4 text-violet-400 shrink-0 mt-0.5" />
              <span>Compare direct shortcuts against well-lit arterial corridors</span>
            </li>
            <li className="flex items-start gap-3">
              <CheckCircle2 className="w-4 h-4 text-violet-400 shrink-0 mt-0.5" />
              <span>Keep trusted family &amp; colleague numbers organized in one place</span>
            </li>
          </ul>
        </div>

        <div className="pt-8 border-t border-white/15 flex items-center gap-3.5">
          <img
            src={ASSETS.avatarAnanya}
            alt="Demo commuter profile Ananya Sen"
            referrerPolicy="no-referrer"
            className="w-11 h-11 rounded-full object-cover border border-white/25"
          />
          <div>
            <p className="text-sm font-semibold text-white">Instant Demo Workspace Available</p>
            <p className="text-xs text-slate-300">
              Explore as Ananya Sen (Salt Lake Sector V · Ballygunge)
            </p>
          </div>
        </div>
      </div>

      {/* Right Form Panel */}
      <div className="lg:col-span-7 flex flex-col justify-center px-6 py-10 sm:px-12 lg:px-16">
        <div className="w-full max-w-md mx-auto">
          <div className="flex items-center justify-between mb-8">
            <button
              type="button"
              onClick={onBackHome}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-[#111936] transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              Back to Home
            </button>
            <div className="lg:hidden">
              <BrandLogo size="sm" onClick={onBackHome} />
            </div>
          </div>

          {/* Mode Segmented Control */}
          <div className="grid grid-cols-2 p-1 bg-slate-100 rounded-lg mb-7">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError(null);
                setSuccessNotice(null);
              }}
              className={`py-2 text-sm font-semibold rounded-md transition-colors cursor-pointer ${
                mode === 'login'
                  ? 'bg-white text-[#111936] shadow-xs'
                  : 'text-slate-600 hover:text-[#111936]'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError(null);
                setSuccessNotice(null);
              }}
              className={`py-2 text-sm font-semibold rounded-md transition-colors cursor-pointer ${
                mode === 'register'
                  ? 'bg-white text-[#111936] shadow-xs'
                  : 'text-slate-600 hover:text-[#111936]'
              }`}
            >
              Create Account
            </button>
          </div>

          <h2 className="font-display text-2xl font-bold text-[#111936] tracking-tight">
            {mode === 'login'
              ? 'Welcome back to SAFEWAY'
              : regStep === 'details'
                ? 'Create your commuter profile'
                : 'Verify your email address'}
          </h2>
          <p className="mt-1.5 text-sm text-slate-600">
            {mode === 'login'
              ? 'Access your Kolkata dashboard, saved routes, and trusted contacts.'
              : regStep === 'details'
                ? 'We will send a genuine 6-digit verification code to your email before creating your account.'
                : `Enter the 6-digit code sent to ${regEmail}.`}
          </p>

          {mode === 'register' && emailConfigured === false && (
            <div className="mt-4 p-3.5 rounded-lg border border-amber-200 bg-amber-50 text-xs text-amber-950 flex items-start gap-2.5 leading-relaxed">
              <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <span>
                Email delivery is not configured yet on the server. Add{' '}
                <code className="font-mono font-semibold">BREVO_API_KEY</code> and{' '}
                <code className="font-mono font-semibold">EMAIL_FROM</code> in Settings → Secrets
                before registering a new email account.
              </span>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="mt-5 p-3.5 rounded-lg border border-rose-200 bg-rose-50 text-sm text-rose-800 flex items-start gap-2.5"
            >
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {successNotice && (
            <div
              role="status"
              className="mt-5 p-3.5 rounded-lg border border-teal-200 bg-teal-50 text-sm text-teal-900 flex items-start gap-2.5"
            >
              <CheckCircle2 className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" />
              <span>{successNotice}</span>
            </div>
          )}

          {mode === 'login' ? (
            <form onSubmit={handleLogin} className="mt-6 space-y-4">
              <div>
                <label
                  htmlFor="login-email"
                  className="block text-sm font-medium text-slate-700 mb-1.5"
                >
                  Email Address
                </label>
                <input
                  id="login-email"
                  type="email"
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm text-slate-900 focus:border-violet-600 focus:ring-2 focus:ring-violet-600/15 focus:outline-none"
                  placeholder="you@gmail.com"
                  required
                />
              </div>

              <div>
                <label
                  htmlFor="login-password"
                  className="block text-sm font-medium text-slate-700 mb-1.5"
                >
                  Password
                </label>
                <input
                  id="login-password"
                  type="password"
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm text-slate-900 focus:border-violet-600 focus:ring-2 focus:ring-violet-600/15 focus:outline-none"
                  placeholder="Enter password"
                  required
                />
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full mt-2 inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold text-white bg-violet-700 hover:bg-violet-800 disabled:opacity-60 transition-colors cursor-pointer"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Signing In...
                  </>
                ) : (
                  <>
                    Sign In to Dashboard
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>
          ) : regStep === 'details' ? (
            <form onSubmit={handleRequestOtp} className="mt-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="reg-name"
                    className="block text-sm font-medium text-slate-700 mb-1.5"
                  >
                    Full Name
                  </label>
                  <input
                    id="reg-name"
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm text-slate-900 focus:border-violet-600 focus:ring-2 focus:ring-violet-600/15 focus:outline-none"
                    placeholder="e.g. Riya Banerjee"
                    required
                  />
                </div>
                <div>
                  <label
                    htmlFor="reg-phone"
                    className="block text-sm font-medium text-slate-700 mb-1.5"
                  >
                    Mobile Number
                  </label>
                  <input
                    id="reg-phone"
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm text-slate-900 focus:border-violet-600 focus:ring-2 focus:ring-violet-600/15 focus:outline-none"
                    placeholder="+91 98300 12345"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="reg-email"
                  className="block text-sm font-medium text-slate-700 mb-1.5"
                >
                  Gmail / Email Address
                </label>
                <input
                  id="reg-email"
                  type="email"
                  value={regEmail}
                  onChange={(e) => setRegEmail(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm text-slate-900 focus:border-violet-600 focus:ring-2 focus:ring-violet-600/15 focus:outline-none"
                  placeholder="yourname@gmail.com"
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="reg-role"
                    className="block text-sm font-medium text-slate-700 mb-1.5"
                  >
                    Commuter Profile
                  </label>
                  <select
                    id="reg-role"
                    value={role}
                    onChange={(e) => setRole(e.target.value as CommuterRole)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm text-slate-900 bg-white focus:border-violet-600 focus:ring-2 focus:ring-violet-600/15 focus:outline-none"
                  >
                    <option value="College Student">College Student</option>
                    <option value="Working Professional">Working Professional</option>
                    <option value="Researcher / Postgraduate">Researcher / Postgraduate</option>
                    <option value="Other">Other</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="reg-hub"
                    className="block text-sm font-medium text-slate-700 mb-1.5"
                  >
                    Primary Kolkata Hub
                  </label>
                  <select
                    id="reg-hub"
                    value={primaryHub}
                    onChange={(e) => setPrimaryHub(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm text-slate-900 bg-white focus:border-violet-600 focus:ring-2 focus:ring-violet-600/15 focus:outline-none"
                  >
                    {KOLKATA_HUBS.map((hub) => (
                      <option key={hub} value={hub}>
                        {hub}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label
                  htmlFor="reg-inst"
                  className="block text-sm font-medium text-slate-700 mb-1.5"
                >
                  College or Workplace (Optional)
                </label>
                <input
                  id="reg-inst"
                  type="text"
                  value={institution}
                  onChange={(e) => setInstitution(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm text-slate-900 focus:border-violet-600 focus:ring-2 focus:ring-violet-600/15 focus:outline-none"
                  placeholder="e.g. Jadavpur University / TCS Gitanjali Park"
                />
              </div>

              <div>
                <label
                  htmlFor="reg-password"
                  className="block text-sm font-medium text-slate-700 mb-1.5"
                >
                  Password
                </label>
                <input
                  id="reg-password"
                  type="password"
                  value={regPassword}
                  onChange={(e) => setRegPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm text-slate-900 focus:border-violet-600 focus:ring-2 focus:ring-violet-600/15 focus:outline-none"
                  placeholder="Minimum 6 characters"
                  required
                />
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full mt-2 inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold text-white bg-violet-700 hover:bg-violet-800 disabled:opacity-60 transition-colors cursor-pointer"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Sending Verification Code...
                  </>
                ) : (
                  <>
                    <Mail className="w-4 h-4" />
                    Send Verification Code
                  </>
                )}
              </button>
            </form>
          ) : (
            <form onSubmit={handleVerifyOtp} className="mt-6 space-y-5">
              <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-2">
                <div className="flex items-center justify-between text-xs text-slate-600">
                  <span className="inline-flex items-center gap-1.5 font-medium text-[#111936]">
                    <Clock className="w-3.5 h-3.5 text-violet-700" />
                    {expirySeconds > 0 ? (
                      <>
                        Code expires in{' '}
                        <span className="font-mono tabular-nums font-semibold">
                          {formatCountdown(expirySeconds)}
                        </span>
                      </>
                    ) : (
                      <span className="text-rose-700 font-semibold">Code expired</span>
                    )}
                  </span>
                  <span className="font-mono tabular-nums text-slate-500">
                    {attemptsRemaining}/5 attempts left
                  </span>
                </div>
                <p className="text-xs text-slate-500">
                  Check your Gmail inbox (and Spam/Promotions folder) for a message from SAFEWAY.
                </p>
              </div>

              <div>
                <label
                  htmlFor="otp-code"
                  className="block text-sm font-medium text-slate-700 mb-1.5"
                >
                  6-Digit Verification Code
                </label>
                <input
                  id="otp-code"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  value={otpInput}
                  onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  className="w-full px-4 py-3 rounded-lg border border-slate-300 font-mono tabular-nums text-center text-xl font-semibold tracking-[0.4em] text-[#111936] focus:border-violet-600 focus:ring-2 focus:ring-violet-600/15 focus:outline-none"
                  placeholder="000000"
                  required
                />
              </div>

              <button
                type="submit"
                disabled={isSubmitting || otpInput.length !== 6 || expirySeconds === 0}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold text-white bg-violet-700 hover:bg-violet-800 disabled:opacity-50 transition-colors cursor-pointer"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Verifying Code...
                  </>
                ) : (
                  <>
                    Verify &amp; Complete Registration
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>

              <div className="flex items-center justify-between gap-3 pt-1 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setRegStep('details');
                    setError(null);
                    setSuccessNotice(null);
                  }}
                  className="text-slate-600 hover:text-[#111936] font-medium cursor-pointer"
                >
                  ← Edit email or details
                </button>

                <button
                  type="button"
                  disabled={isSubmitting || cooldownSeconds > 0}
                  onClick={() => handleRequestOtp()}
                  className="inline-flex items-center gap-1.5 font-semibold text-violet-700 hover:text-violet-900 disabled:text-slate-400 cursor-pointer disabled:cursor-not-allowed"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  {cooldownSeconds > 0
                    ? `Resend in ${cooldownSeconds}s`
                    : 'Resend Code'}
                </button>
              </div>
            </form>
          )}

          {/* Quick Demo Access */}
          <div className="mt-7 pt-6 border-t border-slate-200">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={handleDemoLogin}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold text-[#111936] bg-slate-50 border border-slate-200 hover:bg-slate-100 disabled:opacity-60 transition-colors cursor-pointer"
            >
              <Shield className="w-4 h-4 text-violet-700" />
              Continue with Demo Profile (Ananya Sen)
            </button>
            <p className="mt-3 text-xs text-slate-500 text-center">
              New accounts require real server-verified email OTP delivery via Brevo before
              registration completes.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
