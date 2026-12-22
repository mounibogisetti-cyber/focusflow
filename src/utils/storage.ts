import type { ActiveTimerSession, FocusFlowState } from '../types';
import { isValidActiveTimerSession } from './timerEngine';

const STORAGE_PREFIX = 'focusflow_state_v1';
const LEGACY_STORAGE_KEY = 'focusflow_state_v1';
const ACTIVE_TIMER_PREFIX = 'focusflow_active_timer_v1';

function keyForScope(scope: string): string {
  const safe = scope.trim().replace(/[^a-zA-Z0-9_-]/g, '_') || 'guest';
  return `${STORAGE_PREFIX}_${safe}`;
}

function timerKeyForScope(scope: string): string {
  const safe = scope.trim().replace(/[^a-zA-Z0-9_-]/g, '_') || 'guest';
  return `${ACTIVE_TIMER_PREFIX}_${safe}`;
}

export function loadActiveTimer(scope = 'guest'): ActiveTimerSession | null {
  try {
    const raw = window.localStorage.getItem(timerKeyForScope(scope));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as unknown;
    return isValidActiveTimerSession(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function saveActiveTimer(session: ActiveTimerSession | null, scope = 'guest'): void {
  try {
    const key = timerKeyForScope(scope);
    if (!session) {
      window.localStorage.removeItem(key);
      return;
    }
    window.localStorage.setItem(key, JSON.stringify(session));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearActiveTimer(scope?: string): void {
  try {
    if (scope) {
      window.localStorage.removeItem(timerKeyForScope(scope));
      return;
    }
    const toRemove: string[] = [];
    for (let i = 0; i < window.localStorage.length; i++) {
      const key = window.localStorage.key(i);
      if (key && key.startsWith(`${ACTIVE_TIMER_PREFIX}_`)) {
        toRemove.push(key);
      }
    }
    for (const key of toRemove) {
      window.localStorage.removeItem(key);
    }
  } catch {
    // Ignore
  }
}

export function loadState(scope = 'guest'): FocusFlowState | null {
  try {
    const scopedKey = keyForScope(scope);
    const raw =
      window.localStorage.getItem(scopedKey) ??
      (scope === 'guest' ? window.localStorage.getItem(LEGACY_STORAGE_KEY) : null);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as FocusFlowState;
    if (!parsed || typeof parsed !== 'object' || !parsed.settings || !Array.isArray(parsed.tasks)) {
      return null;
    }
    return {
      ...parsed,
      alarms: Array.isArray(parsed.alarms) ? parsed.alarms : [],
      studyCycles: Array.isArray(parsed.studyCycles) ? parsed.studyCycles : [],
      activeCycle: parsed.activeCycle ?? null,
      activeTimer: isValidActiveTimerSession(parsed.activeTimer) ? parsed.activeTimer : null,
      completionEvents: Array.isArray(parsed.completionEvents) ? parsed.completionEvents : [],
    };
  } catch {
    return null;
  }
}

export function saveState(state: FocusFlowState, scope = 'guest'): void {
  try {
    window.localStorage.setItem(keyForScope(scope), JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearStoredState(scope?: string): void {
  try {
    if (scope) {
      window.localStorage.removeItem(keyForScope(scope));
      window.localStorage.removeItem(timerKeyForScope(scope));
      if (scope === 'guest') {
        window.localStorage.removeItem(LEGACY_STORAGE_KEY);
      }
      return;
    }
    window.localStorage.removeItem(LEGACY_STORAGE_KEY);
    const toRemove: string[] = [];
    for (let i = 0; i < window.localStorage.length; i++) {
      const key = window.localStorage.key(i);
      if (
        key &&
        (key.startsWith(`${STORAGE_PREFIX}_`) || key.startsWith(`${ACTIVE_TIMER_PREFIX}_`))
      ) {
        toRemove.push(key);
      }
    }
    for (const key of toRemove) {
      window.localStorage.removeItem(key);
    }
  } catch {
    // Ignore
  }
}

export function exportFile(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);
}
