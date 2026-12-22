export type PageId =
  | 'dashboard'
  | 'timer'
  | 'cycles'
  | 'alarms'
  | 'planner'
  | 'distractions'
  | 'motivation'
  | 'analytics'
  | 'settings'
  | 'getting-started'
  | 'privacy';

export type TaskPriority = 'low' | 'medium' | 'high';

export type TimerMode = 'focus' | 'shortBreak' | 'longBreak';

export type AmbientSound = 'off' | 'rain' | 'brown' | 'breeze';

export type AlarmSound = 'chime' | 'soft' | 'bell';

export type DurationUnit = 'seconds' | 'minutes' | 'hours';

export interface CycleSubjectItem {
  id: string;
  name: string;
  color: string;
}

export interface CycleBlock {
  index: number;
  type: 'study' | 'break';
  subject?: string;
  color?: string;
  durationSeconds: number;
  plannedStartMs: number;
  plannedEndMs: number;
  studySessionNumber: number; // 1-based for study blocks, or preceding study block count for breaks
}

export interface StudyCycleConfig {
  id: string;
  name: string;
  subjects: CycleSubjectItem[];
  startDateTime: string; // YYYY-MM-DDTHH:MM (local time)
  studyDurationValue: number;
  studyDurationUnit: DurationUnit;
  breakDurationValue: number;
  breakDurationUnit: DurationUnit;
  breakFrequency: number; // break after every N study sessions (1..10)
  totalSessions: number; // total study sessions (1..60)
  autoStartBreak: boolean;
  autoStartNextStudy: boolean;
  alarmSound: AlarmSound;
  isActive: boolean;
  createdAt: string;
}

export type CycleStatus = 'idle' | 'scheduled' | 'running' | 'paused' | 'completed';

export interface ActiveCycleRuntime {
  cycleId: string;
  status: CycleStatus;
  blockIndex: number;
  phase: 'study' | 'break';
  phaseStartedAtMs: number;
  phaseEndAtMs: number;
  pausedRemainingMs: number;
  extendedSeconds: number;
  scheduledStartMs: number;
  completedStudySessions: number;
  totalFocusedSeconds: number;
  lastNotifiedKey: string;
  loggedBlockKeys: string[]; // tracks `${cycleId}_${blockIndex}` to avoid duplicate session logs
  snoozeUntilMs: number;
  pendingSnoozeLabel: string;
  updatedAtMs: number;
}

export interface CycleAlert {
  id: string;
  key: string;
  title: string;
  body: string;
  kind: 'studyEnd' | 'breakEnd' | 'cycleStart' | 'cycleComplete' | 'missed' | 'snooze';
  sound: AlarmSound;
  timestamp: number;
}

export interface StudyAlarm {
  id: string;
  label: string;
  time: string; // HH:MM
  repeatDays: string[]; // ['Mon', 'Tue', ...]
  enabled: boolean;
  sound: AlarmSound;
  note?: string;
}

export interface StudyTask {
  id: string;
  title: string;
  subject: string;
  dueDate: string; // YYYY-MM-DD
  scheduledTime: string; // HH:MM
  estimatedMinutes: number;
  priority: TaskPriority;
  completed: boolean;
  completedAt?: string; // ISO timestamp when marked completed
  completedDate?: string; // Local YYYY-MM-DD when marked completed
  notes?: string;
  createdAt: string;
}

export type CompletionActivityType = 'focus_session' | 'task_completed';

export interface CompletionEvent {
  id: string; // Deterministic ID: `focus_${sessionId}` or `task_${taskId}`
  ownerId: string;
  activityType: CompletionActivityType;
  completedAt: string; // ISO timestamp
  localDate: string; // Local YYYY-MM-DD
  durationMinutes?: number;
  taskId?: string;
  sessionId?: string;
}

export interface StudySession {
  id: string;
  date: string; // YYYY-MM-DD
  completedAt: string; // ISO string
  subject: string;
  taskId?: string;
  taskTitle?: string;
  durationMinutes: number;
  mode: TimerMode;
  distractionsCaught: number;
}

export interface DistractionItem {
  id: string;
  name: string;
  domain: string;
  category: 'Social Media' | 'Video & Streaming' | 'Gaming' | 'Messaging' | 'News & Forums';
  enabled: boolean;
}

export interface FocusRule {
  id: string;
  title: string;
  description: string;
  enabled: boolean;
}

export interface DistractionEvent {
  id: string;
  timestamp: string;
  durationSeconds: number;
  sessionTask: string;
}

export interface QuoteItem {
  id: string;
  text: string;
  author: string;
  category: 'Focus' | 'Consistency' | 'Calm' | 'Growth';
}

export interface PersonalGoal {
  id: string;
  title: string;
  target: string;
  progress: number; // 0 to 100
  note?: string;
  createdAt: string;
}

export interface UserSettings {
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
}

export interface ToastMessage {
  id: string;
  message: string;
  tone: 'default' | 'success' | 'warning';
}

export type ActiveTimerStatus = 'idle' | 'running' | 'paused' | 'completed';

export interface ActiveTimerSession {
  sessionId: string;
  startTime: number; // ms epoch when session started
  plannedDuration: number; // planned duration in seconds
  endTime: number; // ms epoch when session ends (0 when idle)
  sessionType: TimerMode;
  currentSubject: string;
  sessionStatus: ActiveTimerStatus;
  pausedRemainingMs: number; // exact remaining ms preserved while paused
  taskId: string;
  distractionsCaught: number;
  completedLogged: boolean; // guards against duplicate completion/logging
  updatedAtMs: number; // ms epoch for offline/online conflict resolution
}

export interface FocusFlowState {
  tasks: StudyTask[];
  alarms: StudyAlarm[];
  sessions: StudySession[];
  distractions: DistractionItem[];
  rules: FocusRule[];
  distractionEvents: DistractionEvent[];
  savedQuoteIds: string[];
  dailyQuoteId: string;
  goals: PersonalGoal[];
  settings: UserSettings;
  checklistDoneIds: string[];
  studyCycles: StudyCycleConfig[];
  activeCycle: ActiveCycleRuntime | null;
  activeTimer?: ActiveTimerSession | null;
  completionEvents?: CompletionEvent[];
}
