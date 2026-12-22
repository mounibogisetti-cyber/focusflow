import type { PageId } from '../types';

export interface LoginFormValues {
  email: string;
  password: string;
}

export interface SignUpFormValues {
  name: string;
  email: string;
  password: string;
  confirmPassword: string;
}

export interface ValidationResult<T extends string = string> {
  valid: boolean;
  errors: Partial<Record<T, string>>;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateEmail(email: string): string | null {
  const trimmed = email.trim();
  if (!trimmed) return 'Please enter your email address.';
  if (trimmed.length > 254 || !EMAIL_REGEX.test(trimmed)) {
    return 'Please enter a valid email address.';
  }
  return null;
}

export function validatePassword(password: string, requireStrength = false): string | null {
  if (!password) return 'Please enter your password.';
  if (password.length < 6) return 'Password must be at least 6 characters long.';
  if (password.length > 128) return 'Password must be 128 characters or fewer.';
  if (requireStrength) {
    const hasLetter = /[a-zA-Z]/.test(password);
    const hasNumber = /\d/.test(password);
    if (!hasLetter || !hasNumber) {
      return 'Use at least one letter and one number for a stronger password.';
    }
  }
  return null;
}

export function validateLoginForm(values: LoginFormValues): ValidationResult<'email' | 'password'> {
  const errors: Partial<Record<'email' | 'password', string>> = {};
  const emailErr = validateEmail(values.email);
  if (emailErr) errors.email = emailErr;
  if (!values.password) {
    errors.password = 'Please enter your password.';
  }
  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function validateSignUpForm(
  values: SignUpFormValues
): ValidationResult<'name' | 'email' | 'password' | 'confirmPassword'> {
  const errors: Partial<Record<'name' | 'email' | 'password' | 'confirmPassword', string>> = {};
  const trimmedName = values.name.trim();
  if (!trimmedName) {
    errors.name = 'Please enter your full name.';
  } else if (trimmedName.length < 2) {
    errors.name = 'Name must be at least 2 characters long.';
  } else if (trimmedName.length > 80) {
    errors.name = 'Name must be 80 characters or fewer.';
  }

  const emailErr = validateEmail(values.email);
  if (emailErr) errors.email = emailErr;

  const passwordErr = validatePassword(values.password, true);
  if (passwordErr) errors.password = passwordErr;

  if (!values.confirmPassword) {
    errors.confirmPassword = 'Please confirm your password.';
  } else if (values.password !== values.confirmPassword) {
    errors.confirmPassword = 'Passwords do not match.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function extractAuthErrorCode(error: unknown): string {
  if (typeof error === 'object' && error !== null && 'code' in error) {
    return String((error as { code?: unknown }).code ?? '');
  }
  return '';
}

export function mapFirebaseAuthError(error: unknown): string {
  const code = extractAuthErrorCode(error);
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Invalid email or password. Please check your credentials and try again.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Try signing in instead.';
    case 'auth/weak-password':
      return 'Please choose a stronger password (at least 6 characters).';
    case 'auth/user-disabled':
      return 'This account has been disabled. Please contact support.';
    case 'auth/too-many-requests':
      return 'Too many unsuccessful attempts. Please wait a moment and try again.';
    case 'auth/network-request-failed':
      return 'Network error. Please check your internet connection and try again.';
    case 'auth/operation-not-allowed':
      return 'Email/password sign-in is not enabled yet in the Firebase project. Enable it under Authentication → Sign-in method in the Firebase Console.';
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return 'Sign-in popup was closed before completing.';
    case 'auth/popup-blocked':
      return 'Your browser blocked the sign-in popup. Please allow popups for this site and try again.';
    case 'auth/account-exists-with-different-credential':
      return 'An account already exists with this email using a different sign-in method.';
    case 'auth/missing-email':
      return 'Please enter your email address first.';
    default: {
      const raw = error instanceof Error ? error.message : '';
      if (raw && !raw.startsWith('Firebase:')) return raw;
      return 'Authentication could not be completed. Please try again.';
    }
  }
}

export const PAGE_TO_PATH: Record<PageId, string> = {
  dashboard: '/dashboard',
  timer: '/timer',
  cycles: '/cycles',
  alarms: '/alarms',
  planner: '/planner',
  distractions: '/distractions',
  motivation: '/motivation',
  analytics: '/analytics',
  settings: '/settings',
  'getting-started': '/getting-started',
  privacy: '/privacy',
};

const PATH_TO_PAGE: Record<string, PageId> = Object.entries(PAGE_TO_PATH).reduce(
  (acc, [page, path]) => {
    acc[path] = page as PageId;
    return acc;
  },
  {} as Record<string, PageId>
);

export function normalizePathname(pathname: string): string {
  const clean = (pathname || '/').trim().split('?')[0].split('#')[0];
  if (clean === '/' || clean === '') return '/';
  return clean.endsWith('/') ? clean.slice(0, -1).toLowerCase() : clean.toLowerCase();
}

export function isAuthPath(pathname: string): boolean {
  const norm = normalizePathname(pathname);
  return norm === '/login' || norm === '/signup' || norm === '/forgot-password';
}

export function pathToPage(pathname: string): PageId | null {
  const norm = normalizePathname(pathname);
  if (norm === '/') return 'dashboard';
  return PATH_TO_PAGE[norm] ?? null;
}

export function pageToPath(page: PageId): string {
  return PAGE_TO_PATH[page] ?? '/dashboard';
}

export function isProtectedPath(pathname: string): boolean {
  const norm = normalizePathname(pathname);
  if (isAuthPath(norm)) return false;
  return true;
}

export interface AuthGateDecision {
  view: 'loading' | 'auth' | 'app';
  redirectPath: string | null;
  intendedPage: PageId | null;
}

export function resolveAuthGateDecision(params: {
  authReady: boolean;
  isAuthenticated: boolean;
  pathname: string;
  storedIntendedPage: PageId | null;
}): AuthGateDecision {
  const { authReady, isAuthenticated, pathname, storedIntendedPage } = params;
  const norm = normalizePathname(pathname);

  if (!authReady) {
    return { view: 'loading', redirectPath: null, intendedPage: storedIntendedPage };
  }

  if (!isAuthenticated) {
    const requestedPage = pathToPage(norm);
    const intendedPage =
      requestedPage && norm !== '/' ? requestedPage : storedIntendedPage ?? 'dashboard';
    const redirectPath = isAuthPath(norm) ? null : '/login';
    return {
      view: 'auth',
      redirectPath,
      intendedPage,
    };
  }

  if (isAuthPath(norm) || norm === '/') {
    const targetPage = storedIntendedPage ?? 'dashboard';
    const targetPath = pageToPath(targetPage);
    return {
      view: 'app',
      redirectPath: norm === targetPath ? null : targetPath,
      intendedPage: null,
    };
  }

  return {
    view: 'app',
    redirectPath: null,
    intendedPage: null,
  };
}
