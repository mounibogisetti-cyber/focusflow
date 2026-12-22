import {
  collection,
  deleteDoc,
  doc,
  enableNetwork,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, isOfflineFirestoreError } from './config';
import { handleFirestoreError, OperationType } from './errors';
import type {
  ActiveCycleRuntime,
  ActiveTimerSession,
  CompletionEvent,
  CycleSubjectItem,
  DistractionItem,
  DurationUnit,
  FocusFlowState,
  PersonalGoal,
  StudyAlarm,
  StudyCycleConfig,
  StudySession,
  StudyTask,
  TimerMode,
  UserSettings,
} from '../types';

function clampString(val: string, maxLen: number): string {
  return String(val ?? '').trim().slice(0, maxLen);
}

function clampInt(val: number, min: number, max: number): number {
  const n = Math.round(Number(val));
  if (Number.isNaN(n)) return min;
  return Math.max(min, Math.min(max, n));
}

function sanitizeTime(val: string, required: boolean): string {
  const trimmed = String(val ?? '').trim();
  if (/^\d{2}:\d{2}$/.test(trimmed)) return trimmed;
  return required ? '09:00' : '';
}

function sanitizeDate(val: string): string {
  const trimmed = String(val ?? '').trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

function sanitizeDateTimeLocal(val: string): string {
  const trimmed = String(val ?? '').trim();
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(trimmed)) return trimmed;
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate()
  ).padStart(2, '0')}T${String(now.getHours()).padStart(2, '0')}:${String(
    now.getMinutes()
  ).padStart(2, '0')}`;
}

function safeParseSubjects(raw: unknown): CycleSubjectItem[] {
  if (typeof raw !== 'string') return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .slice(0, 20)
      .filter((s) => s && typeof s.name === 'string')
      .map((s, idx) => ({
        id: clampString(String(s.id || `sub_${idx}`), 64) || `sub_${idx}`,
        name: clampString(String(s.name), 60) || 'Study',
        color: /^#[0-9a-fA-F]{6}$/.test(String(s.color || '')) ? String(s.color) : '#7658D9',
      }));
  } catch {
    return [];
  }
}

export interface RemoteUserData {
  profileExists: boolean;
  settings?: Partial<UserSettings>;
  dailyQuoteId?: string;
  savedQuoteIds?: string[];
  checklistDoneIds?: string[];
  tasks: StudyTask[];
  alarms: StudyAlarm[];
  sessions: StudySession[];
  distractions: DistractionItem[];
  goals: PersonalGoal[];
  studyCycles: StudyCycleConfig[];
  activeCycle: ActiveCycleRuntime | null;
  activeTimer: ActiveTimerSession | null;
  completionEvents: CompletionEvent[];
}

export async function fetchUserWorkspace(uid: string): Promise<RemoteUserData> {
  const userDocPath = `users/${uid}`;
  let profileSnap;
  try {
    profileSnap = await getDoc(doc(db, 'users', uid));
  } catch (error) {
    if (isOfflineFirestoreError(error)) {
      try {
        await enableNetwork(db);
        await new Promise((resolve) => setTimeout(resolve, 1000));
        profileSnap = await getDoc(doc(db, 'users', uid));
      } catch (retryError) {
        handleFirestoreError(retryError, OperationType.GET, userDocPath);
      }
    } else {
      handleFirestoreError(error, OperationType.GET, userDocPath);
    }
  }

  const tasksPath = `users/${uid}/tasks`;
  const alarmsPath = `users/${uid}/alarms`;
  const sessionsPath = `users/${uid}/sessions`;
  const distractionsPath = `users/${uid}/distractions`;
  const goalsPath = `users/${uid}/goals`;
  const cyclesPath = `users/${uid}/cycles`;
  const cycleStatePath = `users/${uid}/cycleState/current`;
  const timerStatePath = `users/${uid}/timerState/current`;
  const completionEventsPath = `users/${uid}/completionEvents`;

  const [
    tasksRes,
    alarmsRes,
    sessionsRes,
    distractionsRes,
    goalsRes,
    cyclesRes,
    cycleStateSnap,
    timerStateSnap,
    completionEventsRes,
  ] = await Promise.all([
    getDocs(
      query(collection(db, tasksPath), where('ownerId', '==', uid), limit(100))
    ).catch((err) => handleFirestoreError(err, OperationType.LIST, tasksPath)),
    getDocs(
      query(collection(db, alarmsPath), where('ownerId', '==', uid), limit(50))
    ).catch((err) => handleFirestoreError(err, OperationType.LIST, alarmsPath)),
    getDocs(
      query(collection(db, sessionsPath), where('ownerId', '==', uid), limit(150))
    ).catch((err) => handleFirestoreError(err, OperationType.LIST, sessionsPath)),
    getDocs(
      query(collection(db, distractionsPath), where('ownerId', '==', uid), limit(50))
    ).catch((err) => handleFirestoreError(err, OperationType.LIST, distractionsPath)),
    getDocs(
      query(collection(db, goalsPath), where('ownerId', '==', uid), limit(40))
    ).catch((err) => handleFirestoreError(err, OperationType.LIST, goalsPath)),
    getDocs(
      query(collection(db, cyclesPath), where('ownerId', '==', uid), limit(25))
    ).catch((err) => handleFirestoreError(err, OperationType.LIST, cyclesPath)),
    getDoc(doc(db, 'users', uid, 'cycleState', 'current')).catch((err) =>
      handleFirestoreError(err, OperationType.GET, cycleStatePath)
    ),
    getDoc(doc(db, 'users', uid, 'timerState', 'current')).catch((err) =>
      handleFirestoreError(err, OperationType.GET, timerStatePath)
    ),
    getDocs(
      query(collection(db, completionEventsPath), where('ownerId', '==', uid), limit(300))
    ).catch(() => null),
  ]);

  const tasks: StudyTask[] = tasksRes.docs.map((d) => {
    const data = d.data();
    const rawCompletedDate = typeof data.completedDate === 'string' ? data.completedDate.trim() : '';
    const rawCompletedAt = typeof data.completedAt === 'string' ? data.completedAt.trim() : '';
    return {
      id: d.id,
      title: String(data.title ?? ''),
      subject: String(data.subject ?? 'General'),
      dueDate: String(data.dueDate ?? ''),
      scheduledTime: String(data.scheduledTime ?? ''),
      estimatedMinutes: Number(data.estimatedMinutes ?? 25),
      priority: (data.priority as StudyTask['priority']) || 'medium',
      completed: Boolean(data.completed),
      completedAt: rawCompletedAt || undefined,
      completedDate: /^\d{4}-\d{2}-\d{2}$/.test(rawCompletedDate) ? rawCompletedDate : undefined,
      notes: String(data.notes ?? ''),
      createdAt: sanitizeDate(String(data.dueDate ?? '')),
    };
  });

  const completionEvents: CompletionEvent[] = completionEventsRes
    ? completionEventsRes.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          ownerId: String(data.ownerId ?? uid),
          activityType:
            data.activityType === 'task_completed' ? 'task_completed' : 'focus_session',
          completedAt: String(data.completedAt ?? ''),
          localDate: String(data.localDate ?? ''),
          durationMinutes:
            typeof data.durationMinutes === 'number' ? data.durationMinutes : undefined,
          taskId: data.taskId ? String(data.taskId) : undefined,
          sessionId: data.sessionId ? String(data.sessionId) : undefined,
        };
      })
    : [];

  const alarms: StudyAlarm[] = alarmsRes.docs.map((d) => {
    const data = d.data();
    return {
      id: d.id,
      label: String(data.label ?? ''),
      time: sanitizeTime(String(data.time ?? '09:00'), true),
      repeatDays: Array.isArray(data.repeatDays) ? data.repeatDays.map(String).slice(0, 7) : [],
      enabled: Boolean(data.enabled),
      sound: (data.sound as StudyAlarm['sound']) || 'chime',
      note: String(data.note ?? ''),
    };
  });

  const sessions: StudySession[] = sessionsRes.docs.map((d) => {
    const data = d.data();
    return {
      id: d.id,
      date: String(data.date ?? ''),
      completedAt: String(data.completedAt ?? ''),
      subject: String(data.subject ?? 'General'),
      taskId: data.taskId ? String(data.taskId) : undefined,
      taskTitle: data.taskTitle ? String(data.taskTitle) : undefined,
      durationMinutes: Number(data.durationMinutes ?? 25),
      mode: (data.mode as StudySession['mode']) || 'focus',
      distractionsCaught: Number(data.distractionsCaught ?? 0),
    };
  });

  const distractions: DistractionItem[] = distractionsRes.docs.map((d) => {
    const data = d.data();
    return {
      id: d.id,
      name: String(data.name ?? ''),
      domain: String(data.domain ?? ''),
      category: (data.category as DistractionItem['category']) || 'Social Media',
      enabled: Boolean(data.enabled),
    };
  });

  const goals: PersonalGoal[] = goalsRes.docs.map((d) => {
    const data = d.data();
    return {
      id: d.id,
      title: String(data.title ?? ''),
      target: String(data.target ?? ''),
      progress: Number(data.progress ?? 0),
      note: String(data.note ?? ''),
      createdAt: sanitizeDate(''),
    };
  });

  const studyCycles: StudyCycleConfig[] = cyclesRes.docs.map((d) => {
    const data = d.data();
    const subjects = safeParseSubjects(data.subjectsJson);
    return {
      id: d.id,
      name: String(data.name ?? 'Study Cycle'),
      subjects: subjects.length > 0 ? subjects : [{ id: 'sub_1', name: 'Study', color: '#7658D9' }],
      startDateTime: sanitizeDateTimeLocal(String(data.startDateTime ?? '')),
      studyDurationValue: clampInt(Number(data.studyDurationValue ?? 25), 1, 3600),
      studyDurationUnit: (data.studyDurationUnit as DurationUnit) || 'minutes',
      breakDurationValue: clampInt(Number(data.breakDurationValue ?? 5), 1, 3600),
      breakDurationUnit: (data.breakDurationUnit as DurationUnit) || 'minutes',
      breakFrequency: clampInt(Number(data.breakFrequency ?? 1), 1, 10),
      totalSessions: clampInt(Number(data.totalSessions ?? 4), 1, 60),
      autoStartBreak: Boolean(data.autoStartBreak ?? true),
      autoStartNextStudy: Boolean(data.autoStartNextStudy ?? true),
      alarmSound: (data.alarmSound as StudyCycleConfig['alarmSound']) || 'chime',
      isActive: Boolean(data.isActive),
      createdAt: sanitizeDate(''),
    };
  });

  let activeCycle: ActiveCycleRuntime | null = null;
  if (cycleStateSnap && cycleStateSnap.exists()) {
    const c = cycleStateSnap.data();
    activeCycle = {
      cycleId: String(c.cycleId ?? ''),
      status: (c.status as ActiveCycleRuntime['status']) || 'idle',
      blockIndex: clampInt(Number(c.blockIndex ?? 0), 0, 200),
      phase: c.phase === 'break' ? 'break' : 'study',
      phaseStartedAtMs: Math.max(0, Math.round(Number(c.phaseStartedAtMs ?? 0))),
      phaseEndAtMs: Math.max(0, Math.round(Number(c.phaseEndAtMs ?? 0))),
      pausedRemainingMs: Math.max(0, Math.round(Number(c.pausedRemainingMs ?? 0))),
      extendedSeconds: clampInt(Number(c.extendedSeconds ?? 0), 0, 14400),
      scheduledStartMs: Math.max(0, Math.round(Number(c.scheduledStartMs ?? 0))),
      completedStudySessions: clampInt(Number(c.completedStudySessions ?? 0), 0, 100),
      totalFocusedSeconds: clampInt(Number(c.totalFocusedSeconds ?? 0), 0, 864000),
      lastNotifiedKey: String(c.lastNotifiedKey ?? ''),
      loggedBlockKeys: Array.isArray(c.loggedBlockKeys)
        ? c.loggedBlockKeys.map(String).slice(0, 80)
        : [],
      snoozeUntilMs: Math.max(0, Math.round(Number(c.snoozeUntilMs ?? 0))),
      pendingSnoozeLabel: String(c.pendingSnoozeLabel ?? ''),
      updatedAtMs:
        c.updatedAt && typeof c.updatedAt.toMillis === 'function'
          ? Math.max(0, Math.round(c.updatedAt.toMillis()))
          : 0,
    };
  }

  let activeTimer: ActiveTimerSession | null = null;
  if (timerStateSnap && timerStateSnap.exists()) {
    const t = timerStateSnap.data();
    const rawType = String(t.sessionType ?? 'focus');
    const sessionType: TimerMode =
      rawType === 'shortBreak' || rawType === 'longBreak' ? rawType : 'focus';
    const rawStatus = String(t.sessionStatus ?? 'idle');
    const sessionStatus: ActiveTimerSession['sessionStatus'] =
      rawStatus === 'running' || rawStatus === 'paused' || rawStatus === 'completed'
        ? rawStatus
        : 'idle';
    const remoteUpdatedMs = Number(t.updatedAtMs ?? 0);
    const serverUpdatedMs =
      t.updatedAt && typeof t.updatedAt.toMillis === 'function'
        ? Math.max(0, Math.round(t.updatedAt.toMillis()))
        : 0;
    activeTimer = {
      sessionId: String(t.sessionId ?? ''),
      startTime: Math.max(0, Math.round(Number(t.startTime ?? 0))),
      plannedDuration: clampInt(Number(t.plannedDuration ?? 1500), 1, 14400),
      endTime: Math.max(0, Math.round(Number(t.endTime ?? 0))),
      sessionType,
      currentSubject: clampString(String(t.currentSubject ?? 'General'), 80) || 'General',
      sessionStatus,
      pausedRemainingMs: Math.max(0, Math.round(Number(t.pausedRemainingMs ?? 0))),
      taskId: clampString(String(t.taskId ?? ''), 128),
      distractionsCaught: clampInt(Number(t.distractionsCaught ?? 0), 0, 1000),
      completedLogged: Boolean(t.completedLogged),
      updatedAtMs: Math.max(0, Math.round(remoteUpdatedMs || serverUpdatedMs)),
    };
  }

  if (profileSnap.exists()) {
    const p = profileSnap.data();
    return {
      profileExists: true,
      settings: {
        name: String(p.name ?? 'Student'),
        major: String(p.major ?? ''),
        dailyGoalMinutes: Number(p.dailyGoalMinutes ?? 180),
        focusDuration: Number(p.focusDuration ?? 25),
        shortBreakDuration: Number(p.shortBreakDuration ?? 5),
        longBreakDuration: Number(p.longBreakDuration ?? 15),
        longBreakInterval: Number(p.longBreakInterval ?? 4),
        autoStartBreaks: Boolean(p.autoStartBreaks),
        soundEnabled: Boolean(p.soundEnabled ?? true),
        darkMode: Boolean(p.darkMode),
        useAvatarImage: Boolean(p.useAvatarImage ?? true),
      },
      dailyQuoteId: String(p.dailyQuoteId ?? 'q2'),
      savedQuoteIds: Array.isArray(p.savedQuoteIds) ? p.savedQuoteIds.map(String).slice(0, 50) : [],
      checklistDoneIds: Array.isArray(p.checklistDoneIds)
        ? p.checklistDoneIds.map(String).slice(0, 20)
        : [],
      tasks,
      alarms,
      sessions,
      distractions,
      goals,
      studyCycles,
      activeCycle,
      activeTimer,
      completionEvents,
    };
  }

  return {
    profileExists: false,
    tasks,
    alarms,
    sessions,
    distractions,
    goals,
    studyCycles,
    activeCycle,
    activeTimer,
    completionEvents,
  };
}

export async function createUserProfile(
  uid: string,
  settings: UserSettings,
  dailyQuoteId: string,
  savedQuoteIds: string[],
  checklistDoneIds: string[]
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await setDoc(doc(db, 'users', uid), {
      ownerId: uid,
      name: clampString(settings.name || 'Student', 80) || 'Student',
      major: clampString(settings.major, 120),
      dailyGoalMinutes: clampInt(settings.dailyGoalMinutes, 15, 720),
      focusDuration: clampInt(settings.focusDuration, 5, 120),
      shortBreakDuration: clampInt(settings.shortBreakDuration, 1, 30),
      longBreakDuration: clampInt(settings.longBreakDuration, 5, 60),
      longBreakInterval: clampInt(settings.longBreakInterval, 2, 8),
      autoStartBreaks: Boolean(settings.autoStartBreaks),
      soundEnabled: Boolean(settings.soundEnabled),
      darkMode: Boolean(settings.darkMode),
      useAvatarImage: Boolean(settings.useAvatarImage),
      dailyQuoteId: clampString(dailyQuoteId || 'q2', 32) || 'q2',
      savedQuoteIds: savedQuoteIds.slice(0, 50),
      checklistDoneIds: checklistDoneIds.slice(0, 20),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateUserProfileFields(
  uid: string,
  updates: Partial<{
    name: string;
    major: string;
    dailyGoalMinutes: number;
    focusDuration: number;
    shortBreakDuration: number;
    longBreakDuration: number;
    longBreakInterval: number;
    autoStartBreaks: boolean;
    soundEnabled: boolean;
    darkMode: boolean;
    useAvatarImage: boolean;
    dailyQuoteId: string;
    savedQuoteIds: string[];
    checklistDoneIds: string[];
  }>
): Promise<void> {
  const path = `users/${uid}`;
  const clean: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (updates.name !== undefined) clean.name = clampString(updates.name || 'Student', 80) || 'Student';
  if (updates.major !== undefined) clean.major = clampString(updates.major, 120);
  if (updates.dailyGoalMinutes !== undefined)
    clean.dailyGoalMinutes = clampInt(updates.dailyGoalMinutes, 15, 720);
  if (updates.focusDuration !== undefined)
    clean.focusDuration = clampInt(updates.focusDuration, 5, 120);
  if (updates.shortBreakDuration !== undefined)
    clean.shortBreakDuration = clampInt(updates.shortBreakDuration, 1, 30);
  if (updates.longBreakDuration !== undefined)
    clean.longBreakDuration = clampInt(updates.longBreakDuration, 5, 60);
  if (updates.longBreakInterval !== undefined)
    clean.longBreakInterval = clampInt(updates.longBreakInterval, 2, 8);
  if (updates.autoStartBreaks !== undefined) clean.autoStartBreaks = Boolean(updates.autoStartBreaks);
  if (updates.soundEnabled !== undefined) clean.soundEnabled = Boolean(updates.soundEnabled);
  if (updates.darkMode !== undefined) clean.darkMode = Boolean(updates.darkMode);
  if (updates.useAvatarImage !== undefined) clean.useAvatarImage = Boolean(updates.useAvatarImage);
  if (updates.dailyQuoteId !== undefined)
    clean.dailyQuoteId = clampString(updates.dailyQuoteId, 32) || 'q2';
  if (updates.savedQuoteIds !== undefined) clean.savedQuoteIds = updates.savedQuoteIds.slice(0, 50);
  if (updates.checklistDoneIds !== undefined)
    clean.checklistDoneIds = updates.checklistDoneIds.slice(0, 20);

  try {
    await updateDoc(doc(db, 'users', uid), clean);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveTaskRemote(uid: string, task: StudyTask, isNew: boolean): Promise<void> {
  const path = `users/${uid}/tasks/${task.id}`;
  const completedAt = task.completed ? clampString(task.completedAt || '', 40) : '';
  const completedDate =
    task.completed && task.completedDate && /^\d{4}-\d{2}-\d{2}$/.test(task.completedDate)
      ? task.completedDate
      : '';
  try {
    if (isNew) {
      await setDoc(doc(db, 'users', uid, 'tasks', task.id), {
        ownerId: uid,
        title: clampString(task.title, 160),
        subject: clampString(task.subject, 60),
        dueDate: sanitizeDate(task.dueDate),
        scheduledTime: sanitizeTime(task.scheduledTime, false),
        estimatedMinutes: clampInt(task.estimatedMinutes, 5, 360),
        priority: task.priority,
        completed: Boolean(task.completed),
        completedAt,
        completedDate,
        notes: clampString(task.notes || '', 1000),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'users', uid, 'tasks', task.id), {
        title: clampString(task.title, 160),
        subject: clampString(task.subject, 60),
        dueDate: sanitizeDate(task.dueDate),
        scheduledTime: sanitizeTime(task.scheduledTime, false),
        estimatedMinutes: clampInt(task.estimatedMinutes, 5, 360),
        priority: task.priority,
        completed: Boolean(task.completed),
        completedAt,
        completedDate,
        notes: clampString(task.notes || '', 1000),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function toggleTaskCompleteRemote(
  uid: string,
  taskId: string,
  completed: boolean,
  completedAt = '',
  completedDate = ''
): Promise<void> {
  const path = `users/${uid}/tasks/${taskId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'tasks', taskId), {
      completed: Boolean(completed),
      completedAt: completed ? clampString(completedAt, 40) : '',
      completedDate:
        completed && /^\d{4}-\d{2}-\d{2}$/.test(completedDate) ? completedDate : '',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveCompletionEventRemote(
  uid: string,
  event: CompletionEvent
): Promise<void> {
  const path = `users/${uid}/completionEvents/${event.id}`;
  const payload: Record<string, unknown> = {
    ownerId: uid,
    activityType: event.activityType,
    completedAt: clampString(event.completedAt || new Date().toISOString(), 40),
    localDate: sanitizeDate(event.localDate),
    createdAt: serverTimestamp(),
  };
  if (typeof event.durationMinutes === 'number' && event.durationMinutes >= 1) {
    payload.durationMinutes = clampInt(event.durationMinutes, 1, 480);
  }
  if (event.taskId) payload.taskId = clampString(event.taskId, 128);
  if (event.sessionId) payload.sessionId = clampString(event.sessionId, 128);

  try {
    await setDoc(doc(db, 'users', uid, 'completionEvents', event.id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteCompletionEventRemote(
  uid: string,
  eventId: string
): Promise<void> {
  const path = `users/${uid}/completionEvents/${eventId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'completionEvents', eventId));
  } catch (error) {
    const msg = error instanceof Error ? error.message.toLowerCase() : '';
    if (!msg.includes('not found') && !msg.includes('no document')) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  }
}

export async function deleteTaskRemote(uid: string, taskId: string): Promise<void> {
  const path = `users/${uid}/tasks/${taskId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'tasks', taskId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveAlarmRemote(uid: string, alarm: StudyAlarm, isNew: boolean): Promise<void> {
  const path = `users/${uid}/alarms/${alarm.id}`;
  try {
    if (isNew) {
      await setDoc(doc(db, 'users', uid, 'alarms', alarm.id), {
        ownerId: uid,
        label: clampString(alarm.label, 100),
        time: sanitizeTime(alarm.time, true),
        repeatDays: alarm.repeatDays.slice(0, 7),
        enabled: Boolean(alarm.enabled),
        sound: alarm.sound,
        note: clampString(alarm.note || '', 240),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'users', uid, 'alarms', alarm.id), {
        label: clampString(alarm.label, 100),
        time: sanitizeTime(alarm.time, true),
        repeatDays: alarm.repeatDays.slice(0, 7),
        enabled: Boolean(alarm.enabled),
        sound: alarm.sound,
        note: clampString(alarm.note || '', 240),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function toggleAlarmRemote(uid: string, alarmId: string, enabled: boolean): Promise<void> {
  const path = `users/${uid}/alarms/${alarmId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'alarms', alarmId), {
      enabled: Boolean(enabled),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteAlarmRemote(uid: string, alarmId: string): Promise<void> {
  const path = `users/${uid}/alarms/${alarmId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'alarms', alarmId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveSessionRemote(uid: string, session: StudySession): Promise<void> {
  const path = `users/${uid}/sessions/${session.id}`;
  const payload: Record<string, unknown> = {
    ownerId: uid,
    date: sanitizeDate(session.date),
    completedAt: clampString(session.completedAt, 40),
    subject: clampString(session.subject, 60),
    durationMinutes: clampInt(session.durationMinutes, 1, 480),
    mode: session.mode,
    distractionsCaught: clampInt(session.distractionsCaught, 0, 500),
    createdAt: serverTimestamp(),
  };
  if (session.taskId) payload.taskId = clampString(session.taskId, 128);
  if (session.taskTitle) payload.taskTitle = clampString(session.taskTitle, 160);

  try {
    await setDoc(doc(db, 'users', uid, 'sessions', session.id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteSessionRemote(uid: string, sessionId: string): Promise<void> {
  const path = `users/${uid}/sessions/${sessionId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'sessions', sessionId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveDistractionRemote(uid: string, item: DistractionItem): Promise<void> {
  const path = `users/${uid}/distractions/${item.id}`;
  try {
    await setDoc(doc(db, 'users', uid, 'distractions', item.id), {
      ownerId: uid,
      name: clampString(item.name, 80),
      domain: clampString(item.domain, 120),
      category: item.category,
      enabled: Boolean(item.enabled),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function toggleDistractionRemote(uid: string, id: string, enabled: boolean): Promise<void> {
  const path = `users/${uid}/distractions/${id}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'distractions', id), {
      enabled: Boolean(enabled),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteDistractionRemote(uid: string, id: string): Promise<void> {
  const path = `users/${uid}/distractions/${id}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'distractions', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveGoalRemote(uid: string, goal: PersonalGoal, isNew: boolean): Promise<void> {
  const path = `users/${uid}/goals/${goal.id}`;
  try {
    if (isNew) {
      await setDoc(doc(db, 'users', uid, 'goals', goal.id), {
        ownerId: uid,
        title: clampString(goal.title, 140),
        target: clampString(goal.target, 60),
        progress: clampInt(goal.progress, 0, 100),
        note: clampString(goal.note || '', 240),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'users', uid, 'goals', goal.id), {
        title: clampString(goal.title, 140),
        target: clampString(goal.target, 60),
        progress: clampInt(goal.progress, 0, 100),
        note: clampString(goal.note || '', 240),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteGoalRemote(uid: string, id: string): Promise<void> {
  const path = `users/${uid}/goals/${id}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'goals', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveCycleConfigRemote(
  uid: string,
  cycle: StudyCycleConfig,
  isNew: boolean
): Promise<void> {
  const path = `users/${uid}/cycles/${cycle.id}`;
  const cleanSubjects = cycle.subjects.slice(0, 20).map((s, idx) => ({
    id: clampString(s.id || `sub_${idx}`, 48) || `sub_${idx}`,
    name: clampString(s.name || 'Study', 60) || 'Study',
    color: /^#[0-9a-fA-F]{6}$/.test(s.color) ? s.color : '#7658D9',
  }));
  let subjectsJson = JSON.stringify(cleanSubjects);
  if (subjectsJson.length > 4000) {
    subjectsJson = JSON.stringify(cleanSubjects.slice(0, 12));
  }

  const fields = {
    name: clampString(cycle.name || 'Study Rotation', 120) || 'Study Rotation',
    subjectsJson,
    startDateTime: sanitizeDateTimeLocal(cycle.startDateTime),
    studyDurationValue: clampInt(cycle.studyDurationValue, 1, 3600),
    studyDurationUnit: cycle.studyDurationUnit,
    breakDurationValue: clampInt(cycle.breakDurationValue, 1, 3600),
    breakDurationUnit: cycle.breakDurationUnit,
    breakFrequency: clampInt(cycle.breakFrequency, 1, 10),
    totalSessions: clampInt(cycle.totalSessions, 1, 60),
    autoStartBreak: Boolean(cycle.autoStartBreak),
    autoStartNextStudy: Boolean(cycle.autoStartNextStudy),
    alarmSound: cycle.alarmSound,
    isActive: Boolean(cycle.isActive),
    updatedAt: serverTimestamp(),
  };

  try {
    if (isNew) {
      await setDoc(doc(db, 'users', uid, 'cycles', cycle.id), {
        ownerId: uid,
        ...fields,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'users', uid, 'cycles', cycle.id), fields);
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteCycleConfigRemote(uid: string, id: string): Promise<void> {
  const path = `users/${uid}/cycles/${id}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'cycles', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveActiveCycleRemote(
  uid: string,
  runtime: ActiveCycleRuntime
): Promise<void> {
  const path = `users/${uid}/cycleState/current`;
  const safeCycleId = clampString(runtime.cycleId, 128).replace(/[^a-zA-Z0-9_-]/g, '_') || 'default';
  const payload = {
    ownerId: uid,
    cycleId: safeCycleId,
    status: runtime.status,
    blockIndex: clampInt(runtime.blockIndex, 0, 200),
    phase: runtime.phase === 'break' ? 'break' : 'study',
    phaseStartedAtMs: Math.max(0, Math.round(runtime.phaseStartedAtMs)),
    phaseEndAtMs: Math.max(0, Math.round(runtime.phaseEndAtMs)),
    pausedRemainingMs: Math.max(0, Math.round(runtime.pausedRemainingMs)),
    extendedSeconds: clampInt(runtime.extendedSeconds, 0, 14400),
    scheduledStartMs: Math.max(0, Math.round(runtime.scheduledStartMs)),
    completedStudySessions: clampInt(runtime.completedStudySessions, 0, 100),
    totalFocusedSeconds: clampInt(runtime.totalFocusedSeconds, 0, 864000),
    lastNotifiedKey: clampString(runtime.lastNotifiedKey, 160),
    loggedBlockKeys: runtime.loggedBlockKeys.slice(-80).map((k) => clampString(k, 160)),
    snoozeUntilMs: Math.max(0, Math.round(runtime.snoozeUntilMs)),
    pendingSnoozeLabel: clampString(runtime.pendingSnoozeLabel, 160),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'users', uid, 'cycleState', 'current'), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function clearActiveCycleRemote(uid: string): Promise<void> {
  const path = `users/${uid}/cycleState/current`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'cycleState', 'current'));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveActiveTimerRemote(
  uid: string,
  session: ActiveTimerSession
): Promise<void> {
  const path = `users/${uid}/timerState/current`;
  const safeSessionId =
    clampString(session.sessionId, 128).replace(/[^a-zA-Z0-9_-]/g, '_') || 'default';
  const payload = {
    ownerId: uid,
    sessionId: safeSessionId,
    startTime: Math.max(0, Math.round(session.startTime)),
    plannedDuration: clampInt(session.plannedDuration, 1, 14400),
    endTime: Math.max(0, Math.round(session.endTime)),
    sessionType:
      session.sessionType === 'shortBreak' || session.sessionType === 'longBreak'
        ? session.sessionType
        : 'focus',
    currentSubject: clampString(session.currentSubject, 80) || 'General',
    sessionStatus:
      session.sessionStatus === 'running' ||
      session.sessionStatus === 'paused' ||
      session.sessionStatus === 'completed'
        ? session.sessionStatus
        : 'idle',
    pausedRemainingMs: Math.max(0, Math.round(session.pausedRemainingMs)),
    taskId: clampString(session.taskId, 128),
    distractionsCaught: clampInt(session.distractionsCaught, 0, 1000),
    completedLogged: Boolean(session.completedLogged),
    updatedAtMs: Math.max(0, Math.round(session.updatedAtMs || Date.now())),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'users', uid, 'timerState', 'current'), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function clearActiveTimerRemote(uid: string): Promise<void> {
  const path = `users/${uid}/timerState/current`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'timerState', 'current'));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

/** Explicitly triggered starter sync (bounded <= 10 docs for quota efficiency). */
export async function seedStarterWorkspace(uid: string, state: FocusFlowState): Promise<void> {
  const batch = writeBatch(db);
  for (const task of state.tasks.slice(0, 3)) {
    batch.set(doc(db, 'users', uid, 'tasks', task.id), {
      ownerId: uid,
      title: clampString(task.title, 160),
      subject: clampString(task.subject, 60),
      dueDate: sanitizeDate(task.dueDate),
      scheduledTime: sanitizeTime(task.scheduledTime, false),
      estimatedMinutes: clampInt(task.estimatedMinutes, 5, 360),
      priority: task.priority,
      completed: Boolean(task.completed),
      notes: clampString(task.notes || '', 1000),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
  for (const alarm of state.alarms.slice(0, 2)) {
    batch.set(doc(db, 'users', uid, 'alarms', alarm.id), {
      ownerId: uid,
      label: clampString(alarm.label, 100),
      time: sanitizeTime(alarm.time, true),
      repeatDays: alarm.repeatDays.slice(0, 7),
      enabled: Boolean(alarm.enabled),
      sound: alarm.sound,
      note: clampString(alarm.note || '', 240),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
  for (const session of state.sessions.slice(0, 3)) {
    batch.set(doc(db, 'users', uid, 'sessions', session.id), {
      ownerId: uid,
      date: sanitizeDate(session.date),
      completedAt: clampString(session.completedAt, 40),
      subject: clampString(session.subject, 60),
      taskTitle: clampString(session.taskTitle || `${session.subject} session`, 160),
      durationMinutes: clampInt(session.durationMinutes, 1, 480),
      mode: session.mode,
      distractionsCaught: clampInt(session.distractionsCaught, 0, 500),
      createdAt: serverTimestamp(),
    });
  }
  for (const goal of state.goals.slice(0, 2)) {
    batch.set(doc(db, 'users', uid, 'goals', goal.id), {
      ownerId: uid,
      title: clampString(goal.title, 140),
      target: clampString(goal.target, 60),
      progress: clampInt(goal.progress, 0, 100),
      note: clampString(goal.note || '', 240),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
  }
}

const USER_SUBCOLLECTIONS = [
  'tasks',
  'alarms',
  'sessions',
  'distractions',
  'goals',
  'cycles',
  'completionEvents',
] as const;

/** Permanently deletes all Firestore records owned by the authenticated user. */
export async function deleteUserWorkspace(uid: string): Promise<void> {
  if (!uid || !/^[a-zA-Z0-9_-]{1,128}$/.test(uid)) {
    throw new Error('Invalid user ID for account deletion.');
  }

  for (const sub of USER_SUBCOLLECTIONS) {
    const colPath = `users/${uid}/${sub}`;
    // Drain in bounded pages so accounts with large histories delete cleanly.
    while (true) {
      let snap;
      try {
        snap = await getDocs(
          query(collection(db, colPath), where('ownerId', '==', uid), limit(100))
        );
      } catch (error) {
        handleFirestoreError(error, OperationType.LIST, colPath);
      }

      if (snap.empty) break;

      const batch = writeBatch(db);
      for (const item of snap.docs) {
        batch.delete(item.ref);
      }

      try {
        await batch.commit();
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, colPath);
      }

      if (snap.size < 100) break;
    }
  }

  const cycleStatePath = `users/${uid}/cycleState/current`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'cycleState', 'current'));
  } catch (error) {
    // Missing document is expected if no active cycle exists.
    const msg = error instanceof Error ? error.message.toLowerCase() : '';
    if (!msg.includes('not found') && !msg.includes('no document')) {
      handleFirestoreError(error, OperationType.DELETE, cycleStatePath);
    }
  }

  const timerStatePath = `users/${uid}/timerState/current`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'timerState', 'current'));
  } catch (error) {
    const msg = error instanceof Error ? error.message.toLowerCase() : '';
    if (!msg.includes('not found') && !msg.includes('no document')) {
      handleFirestoreError(error, OperationType.DELETE, timerStatePath);
    }
  }

  const profilePath = `users/${uid}`;
  try {
    await deleteDoc(doc(db, 'users', uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, profilePath);
  }
}
