import type { ActiveTimerSession, FocusFlowState } from '../types';
import { isValidActiveTimerSession } from './timerEngine';

const STORAGE_PREFIX = 'focusflow_state_v1';
const LEGACY_STORAGE_KEY = 'focusflow_state_v1';
const ACTIVE_TIMER_PREFIX = 'focusflow_active_timer_v1';

function normalizeAuthScope(scope?: string): string | null {
  const safe = String(scope ?? '').trim().replace(/[^a-zA-Z0-9_-]/g, '_');
  if (!safe || safe === 'guest') return null;
  return safe;
}

function keyForScope(scope: string): string {
  return `${STORAGE_PREFIX}_${scope}`;
}

function timerKeyForScope(scope: string): string {
  return `${ACTIVE_TIMER_PREFIX}_${scope}`;
}

export function clearLegacyPreviewStorage(): void {
  try {
    window.localStorage.removeItem(LEGACY_STORAGE_KEY);
    window.localStorage.removeItem(`${STORAGE_PREFIX}_guest`);
    window.localStorage.removeItem(`${ACTIVE_TIMER_PREFIX}_guest`);
  } catch {
    // Ignore storage errors
  }
}

export function loadActiveTimer(scope?: string): ActiveTimerSession | null {
  const safe = normalizeAuthScope(scope);
  if (!safe) return null;
  try {
    const raw = window.localStorage.getItem(timerKeyForScope(safe));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as unknown;
    return isValidActiveTimerSession(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function saveActiveTimer(session: ActiveTimerSession | null, scope?: string): void {
  const safe = normalizeAuthScope(scope);
  if (!safe) return;
  try {
    const key = timerKeyForScope(safe);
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
      const safe = String(scope).trim().replace(/[^a-zA-Z0-9_-]/g, '_');
      if (safe) window.localStorage.removeItem(timerKeyForScope(safe));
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

export function loadState(scope?: string): FocusFlowState | null {
  const safe = normalizeAuthScope(scope);
  if (!safe) return null;
  try {
    const raw = window.localStorage.getItem(keyForScope(safe));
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

export function saveState(state: FocusFlowState, scope?: string): void {
  const safe = normalizeAuthScope(scope);
  if (!safe) return;
  try {
    window.localStorage.setItem(keyForScope(safe), JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearStoredState(scope?: string): void {
  try {
    if (scope) {
      const safe = String(scope).trim().replace(/[^a-zA-Z0-9_-]/g, '_');
      if (safe) {
        window.localStorage.removeItem(keyForScope(safe));
        window.localStorage.removeItem(timerKeyForScope(safe));
      }
      if (safe === 'guest') {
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
