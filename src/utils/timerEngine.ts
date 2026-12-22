import type { ActiveCycleRuntime, ActiveTimerSession, TimerMode, UserSettings } from '../types';

export function getDurationSecondsForMode(mode: TimerMode, settings: UserSettings): number {
  if (mode === 'shortBreak') return Math.max(60, Math.round(settings.shortBreakDuration * 60));
  if (mode === 'longBreak') return Math.max(60, Math.round(settings.longBreakDuration * 60));
  return Math.max(60, Math.round(settings.focusDuration * 60));
}

export function createTimerSessionId(nowMs = Date.now()): string {
  return `tmr_${nowMs}_${Math.random().toString(36).slice(2, 8)}`;
}

export function createIdleTimerSession(
  sessionType: TimerMode,
  plannedDurationSeconds: number,
  currentSubject = 'Biology',
  taskId = '',
  nowMs = Date.now()
): ActiveTimerSession {
  const safeDuration = Math.max(1, Math.min(14400, Math.round(plannedDurationSeconds)));
  return {
    sessionId: createTimerSessionId(nowMs),
    startTime: 0,
    plannedDuration: safeDuration,
    endTime: 0,
    sessionType,
    currentSubject: currentSubject.trim().slice(0, 80) || 'General',
    sessionStatus: 'idle',
    pausedRemainingMs: safeDuration * 1000,
    taskId: taskId.trim().slice(0, 128),
    distractionsCaught: 0,
    completedLogged: false,
    updatedAtMs: nowMs,
  };
}

/**
 * Computes authoritative remaining milliseconds from wall-clock timestamps.
 * Never depends on setInterval ticks decrementing a counter.
 */
export function computeRemainingMs(
  session: ActiveTimerSession | null | undefined,
  nowMs = Date.now()
): number {
  if (!session) return 0;
  if (session.sessionStatus === 'running') {
    if (!session.endTime || session.endTime <= 0) return 0;
    return Math.max(0, session.endTime - nowMs);
  }
  if (session.sessionStatus === 'paused') {
    return Math.max(0, session.pausedRemainingMs);
  }
  if (session.sessionStatus === 'completed') {
    return 0;
  }
  return Math.max(0, session.plannedDuration * 1000);
}

export function computeRemainingSeconds(
  session: ActiveTimerSession | null | undefined,
  nowMs = Date.now()
): number {
  const ms = computeRemainingMs(session, nowMs);
  return ms <= 0 ? 0 : Math.ceil(ms / 1000);
}

export function isTimerExpired(
  session: ActiveTimerSession | null | undefined,
  nowMs = Date.now()
): boolean {
  if (!session || session.sessionStatus !== 'running') return false;
  return session.endTime > 0 && nowMs >= session.endTime;
}

export function startTimerSession(
  prev: ActiveTimerSession,
  nowMs = Date.now()
): ActiveTimerSession {
  const durationSec = Math.max(1, Math.min(14400, Math.round(prev.plannedDuration)));
  const isFresh =
    prev.sessionStatus === 'idle' ||
    prev.sessionStatus === 'completed' ||
    prev.completedLogged ||
    prev.endTime === 0;
  const remainingMs = isFresh
    ? durationSec * 1000
    : Math.max(1000, prev.pausedRemainingMs || durationSec * 1000);

  return {
    ...prev,
    sessionId: isFresh ? createTimerSessionId(nowMs) : prev.sessionId,
    startTime: isFresh ? nowMs : prev.startTime || nowMs,
    plannedDuration: durationSec,
    endTime: nowMs + remainingMs,
    sessionStatus: 'running',
    pausedRemainingMs: 0,
    distractionsCaught: isFresh ? 0 : prev.distractionsCaught,
    completedLogged: false,
    updatedAtMs: nowMs,
  };
}

export function pauseTimerSession(
  session: ActiveTimerSession,
  nowMs = Date.now()
): ActiveTimerSession {
  if (session.sessionStatus !== 'running') return session;
  const remainingMs = Math.max(0, session.endTime - nowMs);
  return {
    ...session,
    sessionStatus: 'paused',
    pausedRemainingMs: remainingMs,
    updatedAtMs: nowMs,
  };
}

export function resumeTimerSession(
  session: ActiveTimerSession,
  nowMs = Date.now()
): ActiveTimerSession {
  if (session.sessionStatus !== 'paused') return session;
  const remainingMs = Math.max(1000, session.pausedRemainingMs);
  return {
    ...session,
    sessionStatus: 'running',
    endTime: nowMs + remainingMs,
    pausedRemainingMs: 0,
    updatedAtMs: nowMs,
  };
}

export function markTimerSessionCompleted(
  session: ActiveTimerSession,
  nowMs = Date.now()
): ActiveTimerSession {
  if (session.sessionStatus === 'completed' && session.completedLogged) {
    return session;
  }
  return {
    ...session,
    sessionStatus: 'completed',
    pausedRemainingMs: 0,
    completedLogged: true,
    updatedAtMs: nowMs,
  };
}

export function isValidActiveTimerSession(raw: unknown): raw is ActiveTimerSession {
  if (!raw || typeof raw !== 'object') return false;
  const obj = raw as Record<string, unknown>;
  const validTypes = ['focus', 'shortBreak', 'longBreak'];
  const validStatuses = ['idle', 'running', 'paused', 'completed'];
  return (
    typeof obj.sessionId === 'string' &&
    obj.sessionId.length > 0 &&
    typeof obj.startTime === 'number' &&
    Number.isFinite(obj.startTime) &&
    typeof obj.plannedDuration === 'number' &&
    Number.isFinite(obj.plannedDuration) &&
    obj.plannedDuration >= 1 &&
    typeof obj.endTime === 'number' &&
    Number.isFinite(obj.endTime) &&
    typeof obj.sessionType === 'string' &&
    validTypes.includes(obj.sessionType) &&
    typeof obj.sessionStatus === 'string' &&
    validStatuses.includes(obj.sessionStatus) &&
    typeof obj.pausedRemainingMs === 'number' &&
    Number.isFinite(obj.pausedRemainingMs) &&
    obj.pausedRemainingMs >= 0 &&
    typeof obj.updatedAtMs === 'number' &&
    Number.isFinite(obj.updatedAtMs)
  );
}

/** Resolves offline/online conflicts by keeping the more recently mutated session. */
export function pickNewerTimerSession(
  local: ActiveTimerSession | null | undefined,
  remote: ActiveTimerSession | null | undefined
): { chosen: ActiveTimerSession | null; source: 'local' | 'remote' | 'none' } {
  const validLocal = isValidActiveTimerSession(local) ? local : null;
  const validRemote = isValidActiveTimerSession(remote) ? remote : null;

  if (!validLocal && !validRemote) return { chosen: null, source: 'none' };
  if (validLocal && !validRemote) return { chosen: validLocal, source: 'local' };
  if (!validLocal && validRemote) return { chosen: validRemote, source: 'remote' };

  if ((validLocal as ActiveTimerSession).updatedAtMs >= (validRemote as ActiveTimerSession).updatedAtMs) {
    return { chosen: validLocal, source: 'local' };
  }
  return { chosen: validRemote, source: 'remote' };
}

export function pickNewerCycleRuntime(
  local: ActiveCycleRuntime | null | undefined,
  remote: ActiveCycleRuntime | null | undefined
): { chosen: ActiveCycleRuntime | null; source: 'local' | 'remote' | 'none' } {
  if (!local && !remote) return { chosen: null, source: 'none' };
  if (local && !remote) return { chosen: local, source: 'local' };
  if (!local && remote) return { chosen: remote, source: 'remote' };

  if ((local?.updatedAtMs ?? 0) >= (remote?.updatedAtMs ?? 0)) {
    return { chosen: local ?? null, source: 'local' };
  }
  return { chosen: remote ?? null, source: 'remote' };
}
