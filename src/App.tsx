/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { FocusFlowProvider, useFocusFlow } from './context/FocusFlowContext';
import { ErrorBoundary } from './components/ui/ErrorBoundary';
import { ProtectedRoute } from './components/auth/ProtectedRoute';
import { AppShell } from './components/layout/AppShell';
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

export default function App() {
  return (
    <ErrorBoundary>
      <FocusFlowProvider>
        <ProtectedRoute>
          <AppShell>
            <ActivePageRouter />
          </AppShell>
        </ProtectedRoute>
      </FocusFlowProvider>
    </ErrorBoundary>
  );
}
