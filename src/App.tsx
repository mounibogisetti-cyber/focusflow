/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { FocusFlowProvider, useFocusFlow } from './context/FocusFlowContext';
import { ErrorBoundary } from './components/ui/ErrorBoundary';
import { ToastContainer } from './components/ui/Toast';
import { AppShell } from './components/layout/AppShell';
import { AuthPage, type AuthMode } from './pages/AuthPage';
import { Dashboard } from './pages/Dashboard';
import { FocusTimer } from './pages/FocusTimer';
import { StudyCycles } from './pages/StudyCycles';
import { AlarmManager } from './pages/AlarmManager';
import { DistractionControl } from './pages/DistractionControl';
import { StudyPlanner } from './pages/StudyPlanner';
import { Motivation } from './pages/Motivation';
import { ProgressAnalytics } from './pages/ProgressAnalytics';
import { Settings } from './pages/Settings';
import { GettingStarted } from './pages/GettingStarted';
import { PrivacyPolicy } from './pages/PrivacyPolicy';
import {
  normalizePathname,
  pageToPath,
  pathToPage,
  resolveAuthGateDecision,
} from './utils/authValidation';
import type { PageId } from './types';

function ActivePageRouter() {
  const { activePage } = useFocusFlow();

  switch (activePage) {
    case 'timer':
      return <FocusTimer />;
    case 'cycles':
      return <StudyCycles />;
    case 'alarms':
      return <AlarmManager />;
    case 'planner':
      return <StudyPlanner />;
    case 'distractions':
      return <DistractionControl />;
    case 'motivation':
      return <Motivation />;
    case 'analytics':
      return <ProgressAnalytics />;
    case 'settings':
      return <Settings />;
    case 'getting-started':
      return <GettingStarted />;
    case 'privacy':
      return <PrivacyPolicy />;
    case 'dashboard':
    default:
      return <Dashboard />;
  }
}

function AuthLoadingScreen() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="min-h-screen flex flex-col items-center justify-center px-4 text-[#282136] dark:text-[#F4F2FA]"
    >
      <div className="flex flex-col items-center gap-4">
        <span className="w-14 h-14 rounded-2xl bg-gradient-to-br from-[#8869F0] via-[#6F4FD9] to-[#B792D8] flex items-center justify-center text-white shadow-[0_12px_28px_-8px_rgba(102,69,216,0.5)]">
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path
              d="M12 3.5C12 8.2 15.8 12 20.5 12C15.8 12 12 15.8 12 20.5C12 15.8 8.2 12 3.5 12C8.2 12 12 8.2 12 3.5Z"
              stroke="currentColor"
              strokeWidth="1.75"
              strokeLinejoin="round"
            />
            <circle cx="12" cy="12" r="1.6" fill="currentColor" />
          </svg>
        </span>
        <div className="text-center space-y-1">
          <p className="font-journal text-[28px] font-semibold tracking-tight leading-none">
            FocusFlow
          </p>
          <p className="inline-flex items-center gap-2 text-[12.5px] text-[#7D7296] dark:text-[#A49DBB] pt-1">
            <Loader2 className="w-3.5 h-3.5 animate-spin text-[#6F4FD9] dark:text-[#C4B5FD]" />
            <span>Checking your session…</span>
          </p>
        </div>
      </div>
    </div>
  );
}

function getInitialAuthMode(): AuthMode {
  if (typeof window === 'undefined') return 'login';
  const norm = normalizePathname(window.location.pathname);
  if (norm === '/signup') return 'signup';
  if (norm === '/forgot-password') return 'forgot';
  return 'login';
}

function AuthGate() {
  const { firebaseAuth, setActivePage } = useFocusFlow();
  const intendedPageRef = useRef<PageId | null>(null);
  const [authMode, setAuthMode] = useState<AuthMode>(() => getInitialAuthMode());

  const currentPath = typeof window !== 'undefined' ? window.location.pathname : '/';
  const decision = resolveAuthGateDecision({
    authReady: firebaseAuth.authReady,
    isAuthenticated: Boolean(firebaseAuth.user),
    pathname: currentPath,
    storedIntendedPage: intendedPageRef.current,
  });

  useEffect(() => {
    if (!firebaseAuth.authReady || typeof window === 'undefined') return;

    if (!firebaseAuth.user) {
      intendedPageRef.current = decision.intendedPage;
      if (decision.redirectPath && window.location.pathname !== decision.redirectPath) {
        window.history.replaceState(null, '', decision.redirectPath);
        setAuthMode('login');
      }
      return;
    }

    // Authenticated: redirect from /login, /signup, or / to remembered target page or Dashboard
    if (decision.redirectPath) {
      const targetPage = pathToPage(decision.redirectPath) ?? 'dashboard';
      intendedPageRef.current = null;
      setActivePage(targetPage);
      if (window.location.pathname !== pageToPath(targetPage)) {
        window.history.replaceState({ page: targetPage }, '', pageToPath(targetPage));
      }
    }
  }, [
    decision.intendedPage,
    decision.redirectPath,
    firebaseAuth.authReady,
    firebaseAuth.user,
    setActivePage,
  ]);

  if (decision.view === 'loading') {
    return <AuthLoadingScreen />;
  }

  if (decision.view === 'auth') {
    return (
      <>
        <AuthPage
          initialMode={authMode}
          onModeChange={(nextMode) => {
            setAuthMode(nextMode);
            if (typeof window !== 'undefined') {
              const target =
                nextMode === 'signup'
                  ? '/signup'
                  : nextMode === 'forgot'
                  ? '/forgot-password'
                  : '/login';
              if (window.location.pathname !== target) {
                window.history.replaceState(null, '', target);
              }
            }
          }}
          onAuthSuccess={() => {
            const target = intendedPageRef.current ?? 'dashboard';
            intendedPageRef.current = null;
            setActivePage(target);
            if (typeof window !== 'undefined') {
              window.history.replaceState({ page: target }, '', pageToPath(target));
            }
          }}
        />
        <ToastContainer />
      </>
    );
  }

  return (
    <AppShell>
      <ActivePageRouter />
    </AppShell>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <FocusFlowProvider>
        <AuthGate />
      </FocusFlowProvider>
    </ErrorBoundary>
  );
}
