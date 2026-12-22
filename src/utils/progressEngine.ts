import type { CompletionEvent, StudySession, StudyTask } from '../types';
import { formatWeekdayShort, getLocalDateString } from './date';

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function isValidLocalDateString(val: unknown): val is string {
  return typeof val === 'string' && DATE_RE.test(val);
}

/** Shifts a local YYYY-MM-DD string by daysOffset using local calendar math. */
export function getOffsetDateStringFrom(baseDateStr: string, daysOffset: number): string {
  const [y, m, d] = baseDateStr.split('-').map(Number);
  const date = new Date(y, (m || 1) - 1, d || 1);
  date.setDate(date.getDate() + daysOffset);
  return getLocalDateString(date);
}

/** Converts an ISO timestamp to the user's local calendar YYYY-MM-DD date string. */
export function toLocalDateFromIso(iso: string | undefined, fallbackDate?: string): string {
  if (iso) {
    const parsed = new Date(iso);
    if (!Number.isNaN(parsed.getTime())) {
      return getLocalDateString(parsed);
    }
  }
  return isValidLocalDateString(fallbackDate) ? fallbackDate : '';
}

export function resolveSessionLocalDate(session: StudySession): string {
  if (session.completedAt) {
    const localFromIso = toLocalDateFromIso(session.completedAt, session.date);
    if (localFromIso) return localFromIso;
  }
  return isValidLocalDateString(session.date) ? session.date : '';
}

export function resolveTaskCompletionLocalDate(task: StudyTask): string {
  if (!task.completed) return '';
  if (isValidLocalDateString(task.completedDate)) return task.completedDate;
  if (task.completedAt) return toLocalDateFromIso(task.completedAt);
  return '';
}

export function createFocusCompletionEvent(
  session: StudySession,
  ownerId = 'guest'
): CompletionEvent {
  const localDate = resolveSessionLocalDate(session) || getLocalDateString();
  const completedAt = session.completedAt || new Date().toISOString();
  return {
    id: `focus_${session.id}`,
    ownerId: ownerId || 'guest',
    activityType: 'focus_session',
    completedAt,
    localDate,
    durationMinutes: Math.min(480, Math.max(1, Math.round(session.durationMinutes))),
    sessionId: session.id,
    taskId: session.taskId || undefined,
  };
}

export function createTaskCompletionEvent(
  task: StudyTask,
  ownerId = 'guest',
  completedAtIso?: string,
  localDateOverride?: string
): CompletionEvent {
  const completedAt = completedAtIso || task.completedAt || new Date().toISOString();
  const localDate =
    localDateOverride ||
    (isValidLocalDateString(task.completedDate)
      ? task.completedDate
      : toLocalDateFromIso(completedAt)) ||
    getLocalDateString();
  return {
    id: `task_${task.id}`,
    ownerId: ownerId || 'guest',
    activityType: 'task_completed',
    completedAt,
    localDate,
    taskId: task.id,
  };
}

/**
 * Rebuilds a deduplicated list of qualifying completion events from authoritative
 * persisted records (completed focus sessions, completed tasks, and saved events).
 * Guarantees user isolation and prevents duplicate events from inflating stats.
 */
export function buildQualifyingCompletionEvents(
  storedEvents: CompletionEvent[] | undefined,
  sessions: StudySession[],
  tasks: StudyTask[],
  ownerId = ''
): CompletionEvent[] {
  const byId = new Map<string, CompletionEvent>();
  const taskById = new Map(tasks.map((t) => [t.id, t]));
  const sessionById = new Map(sessions.map((s) => [s.id, s]));

  // 1. Seed from persisted completionEvents when owned by the active user (or guest)
  if (Array.isArray(storedEvents)) {
    for (const ev of storedEvents) {
      if (!ev || typeof ev.id !== 'string' || !ev.id) continue;
      if (ownerId && ev.ownerId && ev.ownerId !== ownerId) continue;
      if (!isValidLocalDateString(ev.localDate) && !ev.completedAt) continue;

      if (ev.activityType === 'task_completed' && ev.taskId) {
        const task = taskById.get(ev.taskId);
        // Never count a task that was later unchecked
        if (task && !task.completed) continue;
      }

      if (ev.activityType === 'focus_session' && ev.sessionId) {
        const session = sessionById.get(ev.sessionId);
        if (session && (session.mode !== 'focus' || session.durationMinutes <= 0)) continue;
      }

      const normalizedDate =
        toLocalDateFromIso(ev.completedAt, ev.localDate) ||
        (isValidLocalDateString(ev.localDate) ? ev.localDate : '');
      if (!normalizedDate) continue;

      byId.set(ev.id, {
        ...ev,
        localDate: normalizedDate,
      });
    }
  }

  // 2. Include all completed focus sessions (authoritative source for focus time)
  for (const s of sessions) {
    if (s.mode !== 'focus' || !Number.isFinite(s.durationMinutes) || s.durationMinutes <= 0) {
      continue;
    }
    const localDate = resolveSessionLocalDate(s);
    if (!localDate) continue;
    const ev = createFocusCompletionEvent(s, ownerId || 'guest');
    ev.localDate = localDate;
    byId.set(ev.id, ev);
  }

  // 3. Include all completed tasks that have a real completion timestamp/date
  for (const t of tasks) {
    if (!t.completed) continue;
    const localDate = resolveTaskCompletionLocalDate(t);
    if (!localDate) continue;
    const ev = createTaskCompletionEvent(t, ownerId || 'guest', t.completedAt, localDate);
    byId.set(ev.id, ev);
  }

  return Array.from(byId.values()).sort((a, b) => b.completedAt.localeCompare(a.completedAt));
}

export function getQualifyingStudyDates(
  storedEvents: CompletionEvent[] | undefined,
  sessions: StudySession[],
  tasks: StudyTask[],
  ownerId = ''
): string[] {
  const events = buildQualifyingCompletionEvents(storedEvents, sessions, tasks, ownerId);
  const dateSet = new Set<string>();
  for (const ev of events) {
    if (isValidLocalDateString(ev.localDate)) {
      dateSet.add(ev.localDate);
    }
  }
  return Array.from(dateSet).sort();
}

/**
 * Calculates current and best consecutive-day study streaks using local calendar dates.
 * - Multiple qualifying completions on the same day count as ONE study day.
 * - Preserves current streak through today if yesterday was a study day.
 * - Resets current streak to 0 if a full calendar day passes with no qualifying completion.
 */
export function calculateCompletionStreak(
  studyDates: string[],
  todayOverride?: string
): { current: number; best: number } {
  const validDates = Array.from(
    new Set(studyDates.filter((d) => isValidLocalDateString(d)))
  ).sort();
  if (validDates.length === 0) return { current: 0, best: 0 };

  const today = isValidLocalDateString(todayOverride) ? todayOverride : getLocalDateString();
  const yesterday = getOffsetDateStringFrom(today, -1);

  // Best streak across complete history (ignore any future dates relative to today)
  const historyDates = validDates.filter((d) => d <= today);
  if (historyDates.length === 0) return { current: 0, best: 0 };

  let best = 0;
  let running = 0;
  let prevUtcDay: number | null = null;

  for (const ds of historyDates) {
    const [y, m, d] = ds.split('-').map(Number);
    // Use UTC midnight of the local Y/M/D triple so DST transitions never shift diffDays
    const utcDay = Math.floor(Date.UTC(y, m - 1, d) / 86400000);
    if (prevUtcDay !== null) {
      running = utcDay - prevUtcDay === 1 ? running + 1 : 1;
    } else {
      running = 1;
    }
    if (running > best) best = running;
    prevUtcDay = utcDay;
  }

  const dateSet = new Set(historyDates);
  const anchor = dateSet.has(today) ? today : dateSet.has(yesterday) ? yesterday : null;
  let current = 0;

  if (anchor) {
    let cursorDate = anchor;
    while (dateSet.has(cursorDate)) {
      current += 1;
      cursorDate = getOffsetDateStringFrom(cursorDate, -1);
    }
  }

  return { current, best };
}

export interface DailyProgressPoint {
  date: string;
  weekday: string;
  short: string;
  minutes: number;
  sessionCount: number;
  tasksCompletedCount: number;
  hasQualifyingActivity: boolean;
  isToday: boolean;
}

export interface PeriodProgressSummary {
  days: DailyProgressPoint[];
  startDate: string;
  endDate: string;
  totalFocusMinutes: number;
  totalSessionsInPeriod: number;
  tasksCompletedInPeriod: number;
  totalTasksInPeriod: number;
  taskCompletionPct: number;
  activeStudyDaysInPeriod: number;
}

/**
 * Calculates real progress metrics for the trailing N local calendar days (default 7).
 * - Focus minutes include ONLY completed focus sessions.
 * - Task completion % uses tasks due in OR completed in the selected period.
 */
export function calculatePeriodProgress(
  storedEvents: CompletionEvent[] | undefined,
  sessions: StudySession[],
  tasks: StudyTask[],
  numDays = 7,
  todayOverride?: string,
  ownerId = ''
): PeriodProgressSummary {
  const safeDays = Math.max(1, Math.round(numDays));
  const today = isValidLocalDateString(todayOverride) ? todayOverride : getLocalDateString();
  const startDate = getOffsetDateStringFrom(today, -(safeDays - 1));

  const focusMinutesByDate = new Map<string, number>();
  const sessionCountByDate = new Map<string, number>();
  const seenSessionIds = new Set<string>();

  for (const s of sessions) {
    if (s.mode !== 'focus' || !Number.isFinite(s.durationMinutes) || s.durationMinutes <= 0) {
      continue;
    }
    if (seenSessionIds.has(s.id)) continue;
    seenSessionIds.add(s.id);
    const localDate = resolveSessionLocalDate(s);
    if (!localDate || localDate < startDate || localDate > today) continue;
    focusMinutesByDate.set(
      localDate,
      (focusMinutesByDate.get(localDate) || 0) + s.durationMinutes
    );
    sessionCountByDate.set(localDate, (sessionCountByDate.get(localDate) || 0) + 1);
  }

  // Count completed tasks per local completion date (from events + task metadata, deduplicated)
  const completedTasksByDate = new Map<string, Set<string>>();
  const completedTaskIdsInPeriod = new Set<string>();
  const taskCompletionEvents = buildQualifyingCompletionEvents(
    storedEvents,
    [],
    tasks,
    ownerId
  ).filter((ev) => ev.activityType === 'task_completed');

  for (const ev of taskCompletionEvents) {
    if (!ev.localDate || ev.localDate < startDate || ev.localDate > today) continue;
    const taskKey = ev.taskId || ev.id;
    let bucket = completedTasksByDate.get(ev.localDate);
    if (!bucket) {
      bucket = new Set<string>();
      completedTasksByDate.set(ev.localDate, bucket);
    }
    bucket.add(taskKey);
    completedTaskIdsInPeriod.add(taskKey);
  }

  // Total tasks included in period: due within [startDate, today] OR completed within [startDate, today]
  const periodTaskIds = new Set<string>();
  for (const t of tasks) {
    const dueInRange =
      isValidLocalDateString(t.dueDate) && t.dueDate >= startDate && t.dueDate <= today;
    const completedDate = resolveTaskCompletionLocalDate(t);
    const completedInRange = Boolean(
      completedDate && completedDate >= startDate && completedDate <= today
    );
    if (dueInRange || completedInRange) {
      periodTaskIds.add(t.id);
    }
  }
  for (const id of completedTaskIdsInPeriod) {
    periodTaskIds.add(id);
  }

  const days: DailyProgressPoint[] = Array.from({ length: safeDays }, (_, i) => {
    const date = getOffsetDateStringFrom(today, i - (safeDays - 1));
    const minutes = focusMinutesByDate.get(date) || 0;
    const sessionCount = sessionCountByDate.get(date) || 0;
    const tasksCompletedCount = completedTasksByDate.get(date)?.size || 0;
    const weekday = formatWeekdayShort(date);
    return {
      date,
      weekday,
      short: weekday.slice(0, 1),
      minutes,
      sessionCount,
      tasksCompletedCount,
      hasQualifyingActivity: sessionCount > 0 || tasksCompletedCount > 0,
      isToday: date === today,
    };
  });

  const totalFocusMinutes = days.reduce((acc, d) => acc + d.minutes, 0);
  const totalSessionsInPeriod = days.reduce((acc, d) => acc + d.sessionCount, 0);
  const tasksCompletedInPeriod = completedTaskIdsInPeriod.size;
  const totalTasksInPeriod = periodTaskIds.size;
  const taskCompletionPct =
    totalTasksInPeriod > 0
      ? Math.min(100, Math.round((tasksCompletedInPeriod / totalTasksInPeriod) * 100))
      : 0;
  const activeStudyDaysInPeriod = days.filter((d) => d.hasQualifyingActivity).length;

  return {
    days,
    startDate,
    endDate: today,
    totalFocusMinutes,
    totalSessionsInPeriod,
    tasksCompletedInPeriod,
    totalTasksInPeriod,
    taskCompletionPct,
    activeStudyDaysInPeriod,
  };
}
