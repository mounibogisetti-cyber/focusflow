import React, { useState, useEffect } from 'react';
import {
  Mail,
  Lock,
  User,
  Eye,
  EyeOff,
  ArrowRight,
  ArrowLeft,
  AlertCircle,
  CheckCircle2,
  Loader2,
  ShieldCheck,
  Timer,
  CalendarCheck2,
  Sparkles,
} from 'lucide-react';
import { useFocusFlow } from '../context/FocusFlowContext';
import {
  validateEmail,
  validateLoginForm,
  validateSignUpForm,
} from '../utils/authValidation';
import { FlowerBlossom, StarCluster } from '../components/ui/BotanicalDecor';
import { PWAInstallButton } from '../components/pwa/PWAInstallButton';
import { OfflineIndicator } from '../components/pwa/OfflineIndicator';

export type AuthMode = 'login' | 'signup' | 'forgot';

interface AuthPageProps {
  initialMode?: AuthMode;
  onModeChange?: (mode: AuthMode) => void;
  onAuthSuccess?: () => void;
}

function GoogleIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  );
}

const HIGHLIGHTS = [
  {
    icon: Timer,
    title: 'Timestamp-accurate focus timer',
    description: 'Sessions keep exact time across sleep, refreshes, and switching devices.',
  },
  {
    icon: CalendarCheck2,
    title: 'Private study planner & streaks',
    description: 'Every task, completed session, and streak is isolated securely to your account.',
  },
  {
    icon: ShieldCheck,
    title: 'Calm distraction control',
    description: 'Sync your focus sessions with the FocusFlow Chrome extension when you need deep focus.',
  },
];

export function AuthPage({ initialMode = 'login', onModeChange, onAuthSuccess }: AuthPageProps) {
  const { firebaseAuth } = useFocusFlow();
  const [mode, setMode] = useState<AuthMode>(initialMode);

  // Form values
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // UI state
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [googleSubmitting, setGoogleSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  const switchMode = (nextMode: AuthMode) => {
    setMode(nextMode);
    setFieldErrors({});
    setFormError('');
    setSuccessMessage('');
    setPassword('');
    setConfirmPassword('');
    onModeChange?.(nextMode);
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    setSuccessMessage('');

    const validation = validateLoginForm({ email, password });
    if (!validation.valid) {
      setFieldErrors(validation.errors as Record<string, string>);
      return;
    }

    setFieldErrors({});
    setSubmitting(true);
    const result = await firebaseAuth.signInWithEmail(email, password);
    setSubmitting(false);

    if (!result.ok) {
      setFormError(result.error || 'Invalid email or password. Please try again.');
      return;
    }
    onAuthSuccess?.();
  };

  const handleSignUpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    setSuccessMessage('');

    const validation = validateSignUpForm({ name, email, password, confirmPassword });
    if (!validation.valid) {
      setFieldErrors(validation.errors as Record<string, string>);
      return;
    }

    setFieldErrors({});
    setSubmitting(true);
    const result = await firebaseAuth.signUpWithEmail(name, email, password);
    setSubmitting(false);

    if (!result.ok) {
      setFormError(result.error || 'Could not create your account. Please try again.');
      return;
    }
    onAuthSuccess?.();
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    setSuccessMessage('');

    const emailErr = validateEmail(email);
    if (emailErr) {
      setFieldErrors({ email: emailErr });
      return;
    }

    setFieldErrors({});
    setSubmitting(true);
    const result = await firebaseAuth.sendPasswordReset(email);
    setSubmitting(false);

    if (!result.ok) {
      setFormError(result.error || 'Could not send reset email. Please try again.');
      return;
    }
    setSuccessMessage(
      `Password reset link sent to ${email.trim()}. Check your inbox (and spam folder) to choose a new password.`
    );
  };

  const handleGoogleClick = async () => {
    setFormError('');
    setSuccessMessage('');
    setFieldErrors({});
    setGoogleSubmitting(true);
    const result = await firebaseAuth.signInWithGoogle();
    setGoogleSubmitting(false);
    if (!result.ok) {
      if (result.error) setFormError(result.error);
      return;
    }
    onAuthSuccess?.();
  };

  const isBusy = submitting || googleSubmitting;

  const heading =
    mode === 'signup'
      ? 'Create your study space'
      : mode === 'forgot'
      ? 'Reset your password'
      : 'Welcome back';

  const subtitle =
    mode === 'signup'
      ? 'Set up your private FocusFlow account to plan tasks, track streaks, and focus deeply.'
      : mode === 'forgot'
      ? 'Enter the email address for your FocusFlow account and we will send a reset link.'
      : 'Sign in to access your Dashboard, Study Planner, Focus Timer, and saved progress.';

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-8 sm:py-12 relative overflow-hidden text-[#282136] dark:text-[#F4F2FA]">
      {/* Subtle botanical background accents matching the journal aesthetic */}
      <FlowerBlossom className="pointer-events-none fixed -top-16 -left-16 w-64 h-64 text-[#E4D8F8]/55 dark:text-[#332752]/40" />
      <FlowerBlossom className="pointer-events-none fixed -bottom-20 -right-14 w-72 h-72 text-[#F3DDEA]/55 dark:text-[#3E2448]/35" />

      <div className="relative w-full max-w-[1000px] grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch animate-page-in">
        {/* Left brand & value panel */}
        <section className="lg:col-span-5 rounded-[32px] ff-card-lavender p-7 sm:p-9 flex flex-col justify-between relative overflow-hidden">
          <StarCluster className="pointer-events-none absolute top-4 right-4 w-20 h-14 text-[#BBA3DE]/60 dark:text-[#6D55A0]/55" />

          <div className="relative space-y-6">
            {/* FocusFlow Brand Mark */}
            <div className="flex items-center gap-3">
              <span className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#8869F0] via-[#6F4FD9] to-[#B792D8] flex items-center justify-center text-white shadow-[0_10px_24px_-6px_rgba(102,69,216,0.5)] shrink-0">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path
                    d="M12 3.5C12 8.2 15.8 12 20.5 12C15.8 12 12 15.8 12 20.5C12 15.8 8.2 12 3.5 12C8.2 12 12 8.2 12 3.5Z"
                    stroke="currentColor"
                    strokeWidth="1.75"
                    strokeLinejoin="round"
                  />
                  <circle cx="12" cy="12" r="1.6" fill="currentColor" />
                </svg>
              </span>
              <div className="flex flex-col leading-none">
                <span className="font-journal text-[28px] font-semibold tracking-tight text-[#282136] dark:text-[#F8F5FD]">
                  FocusFlow
                </span>
                <span className="text-[10.5px] tracking-[0.14em] uppercase text-[#7E6FA1] dark:text-[#A99DC6] mt-1">
                  Study Journal
                </span>
              </div>
            </div>

            <div className="space-y-2.5 pt-2">
              <h1 className="font-journal text-[34px] sm:text-[38px] leading-[1.12] font-semibold text-[#282136] dark:text-[#F8F5FD]">
                A quiet place to keep your study rhythm.
              </h1>
              <p className="text-[13.5px] leading-relaxed text-[#5C5273] dark:text-[#C1B7D9]">
                Sign in to unlock your personal study dashboard, persistent focus sessions,
                alarms, and completion-based streaks.
              </p>
            </div>

            <ul className="space-y-4 pt-2">
              {HIGHLIGHTS.map(({ icon: Icon, title, description }) => (
                <li key={title} className="flex items-start gap-3">
                  <span className="w-9 h-9 rounded-xl bg-white/85 dark:bg-[#2F254E] text-[#6D4BD6] dark:text-[#C8BAFF] flex items-center justify-center shrink-0 shadow-sm shadow-[#6D4BD6]/10 mt-0.5">
                    <Icon className="w-[17px] h-[17px]" strokeWidth={1.9} />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[13px] font-semibold text-[#2D2440] dark:text-[#F3EFFA]">
                      {title}
                    </p>
                    <p className="text-[12px] leading-relaxed text-[#685E80] dark:text-[#ADA3C7]">
                      {description}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          </div>

          <div className="relative pt-7 mt-7 border-t border-[#E1D4F5]/75 dark:border-[#392E5C] flex items-start gap-2.5">
            <Sparkles className="w-4 h-4 text-[#8060DE] dark:text-[#C0AEFF] shrink-0 mt-0.5" />
            <p className="font-journal italic text-[15px] leading-snug text-[#463A5E] dark:text-[#E5DCF5]">
              “You do not need to finish the whole semester today. You only need to begin the next
              twenty-five minutes.”
            </p>
          </div>
        </section>

        {/* Right authentication form card */}
        <section className="lg:col-span-7 rounded-[32px] ff-card p-6 sm:p-9 flex flex-col justify-center">
          <div className="w-full max-w-[440px] mx-auto space-y-6">
            {/* Mode Switcher Tabs (hidden on Forgot Password view) */}
            {mode !== 'forgot' ? (
              <div
                role="tablist"
                aria-label="Authentication mode"
                className="grid grid-cols-2 p-1 rounded-2xl bg-[#F3EFFB] dark:bg-[#241D37]"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'login'}
                  onClick={() => switchMode('login')}
                  disabled={isBusy}
                  className={`py-2.5 px-4 rounded-xl text-[13px] font-semibold transition-all duration-150 ${
                    mode === 'login'
                      ? 'bg-white dark:bg-[#352B53] text-[#5538B8] dark:text-[#DFD4FF] shadow-sm shadow-[#6D4BD6]/12'
                      : 'text-[#6A6082] dark:text-[#A49DBB] hover:text-[#282136] dark:hover:text-[#F4F2FA]'
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'signup'}
                  onClick={() => switchMode('signup')}
                  disabled={isBusy}
                  className={`py-2.5 px-4 rounded-xl text-[13px] font-semibold transition-all duration-150 ${
                    mode === 'signup'
                      ? 'bg-white dark:bg-[#352B53] text-[#5538B8] dark:text-[#DFD4FF] shadow-sm shadow-[#6D4BD6]/12'
                      : 'text-[#6A6082] dark:text-[#A49DBB] hover:text-[#282136] dark:hover:text-[#F4F2FA]'
                  }`}
                >
                  Create Account
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => switchMode('login')}
                disabled={isBusy}
                className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[#6645D8] dark:text-[#C4B5FD] hover:underline"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Back to Sign In
              </button>
            )}

            {/* Heading */}
            <div className="space-y-1.5">
              <h2 className="font-journal text-[30px] leading-tight font-semibold text-[#282136] dark:text-[#F8F5FD]">
                {heading}
              </h2>
              <p className="text-[13px] leading-relaxed text-[#6C6282] dark:text-[#ABA3C3]">
                {subtitle}
              </p>
            </div>

            {/* Feedback alerts */}
            {formError && (
              <div
                role="alert"
                aria-live="polite"
                className="flex items-start gap-2.5 px-3.5 py-3 rounded-2xl bg-[#FEF2F2] dark:bg-[#341A23] border border-[#FECACA] dark:border-[#632D3D] text-[12.5px] leading-relaxed text-[#991B1B] dark:text-[#FECACA]"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#DC2626] dark:text-[#F87171]" />
                <span>{formError}</span>
              </div>
            )}

            {successMessage && (
              <div
                role="status"
                aria-live="polite"
                className="flex items-start gap-2.5 px-3.5 py-3 rounded-2xl bg-[#EFFAF5] dark:bg-[#173028] border border-[#BFE8D4] dark:border-[#2C5C4A] text-[12.5px] leading-relaxed text-[#1F6A4F] dark:text-[#B8F0D8]"
              >
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-[#2E8B6A] dark:text-[#6EE7B7]" />
                <span>{successMessage}</span>
              </div>
            )}

            {/* LOGIN FORM */}
            {mode === 'login' && (
              <form onSubmit={handleLoginSubmit} noValidate className="space-y-4">
                <div>
                  <label
                    htmlFor="auth-login-email"
                    className="block text-[12px] font-medium text-[#473E5C] dark:text-[#CFC8E3] mb-1.5"
                  >
                    Email address
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-[#958AAD] dark:text-[#847BA0] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="auth-login-email"
                      type="email"
                      autoComplete="email"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        if (fieldErrors.email) setFieldErrors((p) => ({ ...p, email: '' }));
                      }}
                      placeholder="you@example.com"
                      disabled={isBusy}
                      aria-invalid={Boolean(fieldErrors.email)}
                      className={`w-full pl-10 pr-3.5 py-2.5 rounded-2xl text-[13.5px] bg-[#FAF8FD] dark:bg-[#171224] border text-[#282136] dark:text-[#F5F3FB] placeholder:text-[#A398BA] dark:placeholder:text-[#6E6588] outline-none transition-colors ${
                        fieldErrors.email
                          ? 'border-[#DC2626] focus:border-[#DC2626]'
                          : 'border-[#E2D8F2] dark:border-[#342B4F] focus:border-[#7658D9]'
                      }`}
                    />
                  </div>
                  {fieldErrors.email && (
                    <p className="text-[11.5px] text-[#DC2626] dark:text-[#FCA5A5] mt-1">
                      {fieldErrors.email}
                    </p>
                  )}
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label
                      htmlFor="auth-login-password"
                      className="block text-[12px] font-medium text-[#473E5C] dark:text-[#CFC8E3]"
                    >
                      Password
                    </label>
                    <button
                      type="button"
                      onClick={() => switchMode('forgot')}
                      disabled={isBusy}
                      className="text-[11.5px] font-medium text-[#6645D8] dark:text-[#C4B5FD] hover:underline"
                    >
                      Forgot password?
                    </button>
                  </div>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-[#958AAD] dark:text-[#847BA0] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="auth-login-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        if (fieldErrors.password) setFieldErrors((p) => ({ ...p, password: '' }));
                      }}
                      placeholder="Enter your password"
                      disabled={isBusy}
                      aria-invalid={Boolean(fieldErrors.password)}
                      className={`w-full pl-10 pr-10 py-2.5 rounded-2xl text-[13.5px] bg-[#FAF8FD] dark:bg-[#171224] border text-[#282136] dark:text-[#F5F3FB] placeholder:text-[#A398BA] dark:placeholder:text-[#6E6588] outline-none transition-colors ${
                        fieldErrors.password
                          ? 'border-[#DC2626] focus:border-[#DC2626]'
                          : 'border-[#E2D8F2] dark:border-[#342B4F] focus:border-[#7658D9]'
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="p-1.5 text-[#8E83A8] hover:text-[#5538B8] dark:hover:text-[#D7C9FF] absolute right-2 top-1/2 -translate-y-1/2 rounded-lg"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  {fieldErrors.password && (
                    <p className="text-[11.5px] text-[#DC2626] dark:text-[#FCA5A5] mt-1">
                      {fieldErrors.password}
                    </p>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={isBusy}
                  className="w-full py-2.5 px-4 rounded-2xl text-[13.5px] font-semibold ff-btn-primary inline-flex items-center justify-center gap-2 disabled:opacity-60"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Signing in…
                    </>
                  ) : (
                    <>
                      Sign In
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </form>
            )}

            {/* SIGN UP FORM */}
            {mode === 'signup' && (
              <form onSubmit={handleSignUpSubmit} noValidate className="space-y-3.5">
                <div>
                  <label
                    htmlFor="auth-signup-name"
                    className="block text-[12px] font-medium text-[#473E5C] dark:text-[#CFC8E3] mb-1.5"
                  >
                    Full name
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-[#958AAD] dark:text-[#847BA0] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="auth-signup-name"
                      type="text"
                      autoComplete="name"
                      value={name}
                      onChange={(e) => {
                        setName(e.target.value);
                        if (fieldErrors.name) setFieldErrors((p) => ({ ...p, name: '' }));
                      }}
                      placeholder="Your full name"
                      disabled={isBusy}
                      aria-invalid={Boolean(fieldErrors.name)}
                      className={`w-full pl-10 pr-3.5 py-2.5 rounded-2xl text-[13.5px] bg-[#FAF8FD] dark:bg-[#171224] border text-[#282136] dark:text-[#F5F3FB] placeholder:text-[#A398BA] dark:placeholder:text-[#6E6588] outline-none transition-colors ${
                        fieldErrors.name
                          ? 'border-[#DC2626] focus:border-[#DC2626]'
                          : 'border-[#E2D8F2] dark:border-[#342B4F] focus:border-[#7658D9]'
                      }`}
                    />
                  </div>
                  {fieldErrors.name && (
                    <p className="text-[11.5px] text-[#DC2626] dark:text-[#FCA5A5] mt-1">
                      {fieldErrors.name}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="auth-signup-email"
                    className="block text-[12px] font-medium text-[#473E5C] dark:text-[#CFC8E3] mb-1.5"
                  >
                    Email address
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-[#958AAD] dark:text-[#847BA0] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="auth-signup-email"
                      type="email"
                      autoComplete="email"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        if (fieldErrors.email) setFieldErrors((p) => ({ ...p, email: '' }));
                      }}
                      placeholder="you@example.com"
                      disabled={isBusy}
                      aria-invalid={Boolean(fieldErrors.email)}
                      className={`w-full pl-10 pr-3.5 py-2.5 rounded-2xl text-[13.5px] bg-[#FAF8FD] dark:bg-[#171224] border text-[#282136] dark:text-[#F5F3FB] placeholder:text-[#A398BA] dark:placeholder:text-[#6E6588] outline-none transition-colors ${
                        fieldErrors.email
                          ? 'border-[#DC2626] focus:border-[#DC2626]'
                          : 'border-[#E2D8F2] dark:border-[#342B4F] focus:border-[#7658D9]'
                      }`}
                    />
                  </div>
                  {fieldErrors.email && (
                    <p className="text-[11.5px] text-[#DC2626] dark:text-[#FCA5A5] mt-1">
                      {fieldErrors.email}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="auth-signup-password"
                    className="block text-[12px] font-medium text-[#473E5C] dark:text-[#CFC8E3] mb-1.5"
                  >
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-[#958AAD] dark:text-[#847BA0] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="auth-signup-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        if (fieldErrors.password) setFieldErrors((p) => ({ ...p, password: '' }));
                      }}
                      placeholder="At least 6 characters with a number"
                      disabled={isBusy}
                      aria-invalid={Boolean(fieldErrors.password)}
                      className={`w-full pl-10 pr-10 py-2.5 rounded-2xl text-[13.5px] bg-[#FAF8FD] dark:bg-[#171224] border text-[#282136] dark:text-[#F5F3FB] placeholder:text-[#A398BA] dark:placeholder:text-[#6E6588] outline-none transition-colors ${
                        fieldErrors.password
                          ? 'border-[#DC2626] focus:border-[#DC2626]'
                          : 'border-[#E2D8F2] dark:border-[#342B4F] focus:border-[#7658D9]'
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="p-1.5 text-[#8E83A8] hover:text-[#5538B8] dark:hover:text-[#D7C9FF] absolute right-2 top-1/2 -translate-y-1/2 rounded-lg"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  {fieldErrors.password && (
                    <p className="text-[11.5px] text-[#DC2626] dark:text-[#FCA5A5] mt-1">
                      {fieldErrors.password}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="auth-signup-confirm"
                    className="block text-[12px] font-medium text-[#473E5C] dark:text-[#CFC8E3] mb-1.5"
                  >
                    Confirm password
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-[#958AAD] dark:text-[#847BA0] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="auth-signup-confirm"
                      type={showConfirmPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(e) => {
                        setConfirmPassword(e.target.value);
                        if (fieldErrors.confirmPassword) {
                          setFieldErrors((p) => ({ ...p, confirmPassword: '' }));
                        }
                      }}
                      placeholder="Re-enter your password"
                      disabled={isBusy}
                      aria-invalid={Boolean(fieldErrors.confirmPassword)}
                      className={`w-full pl-10 pr-10 py-2.5 rounded-2xl text-[13.5px] bg-[#FAF8FD] dark:bg-[#171224] border text-[#282136] dark:text-[#F5F3FB] placeholder:text-[#A398BA] dark:placeholder:text-[#6E6588] outline-none transition-colors ${
                        fieldErrors.confirmPassword
                          ? 'border-[#DC2626] focus:border-[#DC2626]'
                          : 'border-[#E2D8F2] dark:border-[#342B4F] focus:border-[#7658D9]'
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword((v) => !v)}
                      aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                      className="p-1.5 text-[#8E83A8] hover:text-[#5538B8] dark:hover:text-[#D7C9FF] absolute right-2 top-1/2 -translate-y-1/2 rounded-lg"
                    >
                      {showConfirmPassword ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                  {fieldErrors.confirmPassword && (
                    <p className="text-[11.5px] text-[#DC2626] dark:text-[#FCA5A5] mt-1">
                      {fieldErrors.confirmPassword}
                    </p>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={isBusy}
                  className="w-full py-2.5 px-4 rounded-2xl text-[13.5px] font-semibold ff-btn-primary inline-flex items-center justify-center gap-2 disabled:opacity-60 mt-1"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Creating account…
                    </>
                  ) : (
                    <>
                      Create Account
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </form>
            )}

            {/* FORGOT PASSWORD FORM */}
            {mode === 'forgot' && (
              <form onSubmit={handleForgotSubmit} noValidate className="space-y-4">
                <div>
                  <label
                    htmlFor="auth-forgot-email"
                    className="block text-[12px] font-medium text-[#473E5C] dark:text-[#CFC8E3] mb-1.5"
                  >
                    Email address
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-[#958AAD] dark:text-[#847BA0] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="auth-forgot-email"
                      type="email"
                      autoComplete="email"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        if (fieldErrors.email) setFieldErrors((p) => ({ ...p, email: '' }));
                      }}
                      placeholder="you@example.com"
                      disabled={isBusy}
                      aria-invalid={Boolean(fieldErrors.email)}
                      className={`w-full pl-10 pr-3.5 py-2.5 rounded-2xl text-[13.5px] bg-[#FAF8FD] dark:bg-[#171224] border text-[#282136] dark:text-[#F5F3FB] placeholder:text-[#A398BA] dark:placeholder:text-[#6E6588] outline-none transition-colors ${
                        fieldErrors.email
                          ? 'border-[#DC2626] focus:border-[#DC2626]'
                          : 'border-[#E2D8F2] dark:border-[#342B4F] focus:border-[#7658D9]'
                      }`}
                    />
                  </div>
                  {fieldErrors.email && (
                    <p className="text-[11.5px] text-[#DC2626] dark:text-[#FCA5A5] mt-1">
                      {fieldErrors.email}
                    </p>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={isBusy}
                  className="w-full py-2.5 px-4 rounded-2xl text-[13.5px] font-semibold ff-btn-primary inline-flex items-center justify-center gap-2 disabled:opacity-60"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Sending reset link…
                    </>
                  ) : (
                    <>
                      Send Reset Link
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </form>
            )}

            {/* Divider + Google Sign-In */}
            {mode !== 'forgot' && (
              <>
                <div className="relative flex items-center gap-3">
                  <div className="h-px flex-1 bg-[#EAE0F6] dark:bg-[#31284B]" />
                  <span className="text-[11px] uppercase tracking-[0.08em] text-[#8E83A8] dark:text-[#8E85A8]">
                    or continue with
                  </span>
                  <div className="h-px flex-1 bg-[#EAE0F6] dark:bg-[#31284B]" />
                </div>

                <button
                  type="button"
                  onClick={handleGoogleClick}
                  disabled={isBusy}
                  className="w-full py-2.5 px-4 rounded-2xl text-[13.5px] font-medium bg-white dark:bg-[#231B36] hover:bg-[#FAF6FE] dark:hover:bg-[#2C2344] border border-[#E2D8F2] dark:border-[#372D54] text-[#2D2440] dark:text-[#F3EFFA] inline-flex items-center justify-center gap-2.5 transition-colors shadow-sm shadow-[#6D4BD6]/6 disabled:opacity-60"
                >
                  {googleSubmitting ? (
                    <Loader2 className="w-4 h-4 animate-spin text-[#6645D8]" />
                  ) : (
                    <GoogleIcon />
                  )}
                  <span>Continue with Google</span>
                </button>
              </>
            )}

            <p className="text-center text-[11.5px] text-[#7D7296] dark:text-[#968DB0]">
              Your study tasks, focus sessions, and progress stay private to your account.
            </p>
            <PWAInstallButton variant="compact" />
          </div>
        </section>
      </div>
      <OfflineIndicator />
    </div>
  );
}
