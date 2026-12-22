import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import {
  createUserWithEmailAndPassword,
  deleteUser,
  onAuthStateChanged,
  reauthenticateWithPopup,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import type {
  ActiveCycleRuntime,
  ActiveTimerSession,
  AmbientSound,
  CompletionEvent,
  CycleAlert,
  CycleBlock,
  DistractionItem,
  FocusFlowState,
  PageId,
  PersonalGoal,
  StudyAlarm,
  StudyCycleConfig,
  StudySession,
  StudyTask,
  TimerMode,
  ToastMessage,
  UserSettings,
} from '../types';
import { createInitialState, QUOTES_LIBRARY } from '../data/initialData';
import {
  clearActiveTimer,
  clearLegacyPreviewStorage,
  clearStoredState,
  loadActiveTimer,
  loadState,
  saveActiveTimer,
  saveState,
} from '../utils/storage';
import { getLocalDateString } from '../utils/date';
import { audioEngine } from '../utils/audio';
import {
  buildCycleSchedule,
  parseDateTimeLocalMs,
  resolveCycleAtTime,
} from '../utils/cycleEngine';
import {
  computeRemainingSeconds,
  createIdleTimerSession,
  createTimerSessionId,
  getDurationSecondsForMode,
  isTimerExpired,
  markTimerSessionCompleted,
  pauseTimerSession,
  pickNewerCycleRuntime,
  pickNewerTimerSession,
  resumeTimerSession,
  startTimerSession,
} from '../utils/timerEngine';
import {
  createFocusCompletionEvent,
  createTaskCompletionEvent,
} from '../utils/progressEngine';
import {
  clearNotifiedKeys,
  getNotificationPermission,
  pingExtension,
  pingExtensionDirect,
  postToExtension,
  requestNotificationPermission,
  resetExtensionAccountState,
  sendDeduplicatedBrowserNotification,
  syncCycleAlarmToExtension,
  syncStrictBlockingToExtension,
  type BrowserNotificationPermission,
} from '../utils/notifications';
import { CHROME_EXTENSION_ID } from '../config/extension';
import {
  isAuthPath,
  mapFirebaseAuthError,
  pageToPath,
  pathToPage,
} from '../utils/authValidation';
import { enableNetwork } from 'firebase/firestore';
import { auth, db, googleProvider, isOfflineFirestoreError } from '../firebase/config';
import {
  clearActiveCycleRemote,
  clearActiveTimerRemote,
  createUserProfile,
  deleteAlarmRemote,
  deleteCompletionEventRemote,
  deleteCycleConfigRemote,
  deleteDistractionRemote,
  deleteGoalRemote,
  deleteSessionRemote,
  deleteTaskRemote,
  deleteUserWorkspace,
  fetchUserWorkspace,
  saveActiveCycleRemote,
  saveActiveTimerRemote,
  saveAlarmRemote,
  saveCompletionEventRemote,
  saveCycleConfigRemote,
  saveDistractionRemote,
  saveGoalRemote,
  saveSessionRemote,
  saveTaskRemote,
  seedStarterWorkspace,
  toggleAlarmRemote,
  toggleDistractionRemote,
  toggleTaskCompleteRemote,
  updateUserProfileFields,
} from '../firebase/firestoreService';

interface TimerContextValue {
  mode: TimerMode;
  secondsLeft: number;
  totalSeconds: number;
  isRunning: boolean;
  selectedTaskId: string;
  selectedSubject: string;
  completedCyclesToday: number;
  sessionDistractions: number;
  ambientSound: AmbientSound;
  ambientVolume: number;
  setMode: (mode: TimerMode) => void;
  toggleTimer: () => void;
  resetTimer: () => void;
  skipTimer: () => void;
  setSelectedTaskId: (taskId: string) => void;
  setSelectedSubject: (subject: string) => void;
  setAmbientSound: (sound: AmbientSound) => void;
  setAmbientVolume: (vol: number) => void;
}

interface AuthActionResult {
  ok: boolean;
  error?: string;
}

interface AuthContextValue {
  user: User | null;
  authReady: boolean;
  syncing: boolean;
  syncError: string | null;
  signInWithGoogle: () => Promise<AuthActionResult>;
  signUpWithEmail: (name: string, email: string, password: string) => Promise<AuthActionResult>;
  signInWithEmail: (email: string, password: string) => Promise<AuthActionResult>;
  sendPasswordReset: (email: string) => Promise<AuthActionResult>;
  signOutUser: () => Promise<void>;
  deleteAccount: () => Promise<boolean>;
  seedStarterDataToCloud: () => Promise<void>;
}

interface CycleContextValue {
  configs: StudyCycleConfig[];
  selectedConfig: StudyCycleConfig | null;
  runtime: ActiveCycleRuntime | null;
  schedule: CycleBlock[];
  currentBlock: CycleBlock | null;
  nextBlock: CycleBlock | null;
  remainingSeconds: number;
  progress: number;
  alert: CycleAlert | null;
  extensionConnected: boolean;
  notificationPermission: BrowserNotificationPermission;
  saveConfig: (config: Omit<StudyCycleConfig, 'id' | 'createdAt' | 'isActive'>, existingId?: string) => StudyCycleConfig;
  deleteConfig: (id: string) => void;
  selectConfig: (id: string) => void;
  startCycle: (cycleId: string, startImmediately?: boolean) => void;
  pauseCycle: () => void;
  resumeCycle: () => void;
  skipCurrentPhase: () => void;
  extendBreak: (minutes?: number) => void;
  stopCycle: () => void;
  dismissAlert: () => void;
  snoozeAlert: (minutes?: number) => void;
  enableNotifications: () => Promise<BrowserNotificationPermission>;
  checkExtension: () => void;
}

interface StrictFocusContextValue {
  isActive: boolean;
  manualActive: boolean;
  reasonLabel: string;
  activeDomains: string[];
  extensionConnected: boolean;
  extensionConnecting: boolean;
  extensionVersion: string;
  extensionStrictActive: boolean;
  extensionRuleCount: number;
  extensionError: string;
  toggleManualStrict: (enable?: boolean) => void;
  syncNow: () => void;
}

interface FocusFlowContextValue {
  state: FocusFlowState;
  activePage: PageId;
  setActivePage: (page: PageId) => void;
  timer: TimerContextValue;
  cycle: CycleContextValue;
  strictFocus: StrictFocusContextValue;
  firebaseAuth: AuthContextValue;
  ringingAlarm: StudyAlarm | null;
  dismissRingingAlarm: () => void;
  snoozeRingingAlarm: () => void;
  toasts: ToastMessage[];
  showToast: (message: string, tone?: ToastMessage['tone']) => void;
  dismissToast: (id: string) => void;

  // Task actions
  addTask: (task: Omit<StudyTask, 'id' | 'createdAt' | 'completed'>) => void;
  updateTask: (id: string, updates: Partial<StudyTask>) => void;
  toggleTaskComplete: (id: string) => void;
  deleteTask: (id: string) => void;

  // Alarm actions
  addAlarm: (alarm: Omit<StudyAlarm, 'id'>) => void;
  updateAlarm: (id: string, updates: Partial<StudyAlarm>) => void;
  toggleAlarm: (id: string) => void;
  deleteAlarm: (id: string) => void;

  // Session actions
  logManualSession: (subject: string, durationMinutes: number, taskTitle?: string) => void;
  deleteSession: (id: string) => void;

  // Distraction actions
  addDistraction: (item: Omit<DistractionItem, 'id'>) => void;
  toggleDistraction: (id: string) => void;
  deleteDistraction: (id: string) => void;
  toggleRule: (id: string) => void;
  toggleChecklistItem: (id: string) => void;
  clearDistractionEvents: () => void;

  // Motivation actions
  toggleSaveQuote: (quoteId: string) => void;
  refreshDailyQuote: () => void;
  addGoal: (goal: Omit<PersonalGoal, 'id' | 'createdAt'>) => void;
  updateGoal: (id: string, updates: Partial<PersonalGoal>) => void;
  deleteGoal: (id: string) => void;

  // Settings & Data actions
  updateSettings: (updates: Partial<UserSettings>) => void;
  resetToSampleData: () => void;
  clearAllData: () => void;
}

const FocusFlowContext = createContext<FocusFlowContextValue | null>(null);

function makeId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

function createEmptyWorkspaceState(displayName = 'Student'): FocusFlowState {
  const defaults = createInitialState();
  return {
    settings: {
      ...defaults.settings,
      name: displayName.trim() || 'Student',
      major: '',
    },
    tasks: [],
    alarms: [],
    sessions: [],
    distractions: [],
    rules: defaults.rules,
    distractionEvents: [],
    dailyQuoteId: defaults.dailyQuoteId,
    savedQuoteIds: [],
    checklistDoneIds: [],
    goals: [],
    studyCycles: [],
    activeCycle: null,
    activeTimer: null,
    completionEvents: [],
  };
}

function getInitialTimerSession(initialState: FocusFlowState): ActiveTimerSession {
  return createIdleTimerSession(
    'focus',
    getDurationSecondsForMode('focus', initialState.settings),
    'General',
    ''
  );
}

function getInitialPageFromUrl(): PageId {
  if (typeof window === 'undefined') return 'dashboard';
  const parsed = pathToPage(window.location.pathname);
  return parsed ?? 'dashboard';
}

export function FocusFlowProvider({ children }: { children: React.ReactNode }) {
  const initialStateRef = useRef<FocusFlowState | null>(null);
  if (!initialStateRef.current) {
    initialStateRef.current = createEmptyWorkspaceState();
  }

  const [state, setState] = useState<FocusFlowState>(() => initialStateRef.current as FocusFlowState);
  const [activePage, setActivePageState] = useState<PageId>(() => getInitialPageFromUrl());
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [ringingAlarm, setRingingAlarm] = useState<StudyAlarm | null>(null);

  // Firebase Auth state
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);

  // Timestamp-based persistent Focus Timer state
  const [activeTimer, setActiveTimerState] = useState<ActiveTimerSession>(() =>
    getInitialTimerSession(initialStateRef.current as FocusFlowState)
  );
  const [timerNowMs, setTimerNowMs] = useState<number>(() => Date.now());
  const [ambientSound, setAmbientSoundState] = useState<AmbientSound>('off');
  const [ambientVolume, setAmbientVolumeState] = useState(0.25);

  // Study Cycle & Break Management state
  const [cycleNowMs, setCycleNowMs] = useState<number>(() => Date.now());
  const [cycleAlert, setCycleAlert] = useState<CycleAlert | null>(null);
  const [extensionConnected, setExtensionConnected] = useState(false);
  const [extensionConnecting, setExtensionConnecting] = useState(true);
  const [extensionVersion, setExtensionVersion] = useState('');
  const [extensionStrictActive, setExtensionStrictActive] = useState(false);
  const [extensionRuleCount, setExtensionRuleCount] = useState(0);
  const [extensionError, setExtensionError] = useState('');
  const [manualStrictActive, setManualStrictActive] = useState(false);
  const [notificationPermission, setNotificationPermission] =
    useState<BrowserNotificationPermission>(() => getNotificationPermission());

  const activeTimerRef = useRef<ActiveTimerSession>(activeTimer);
  activeTimerRef.current = activeTimer;
  const completedTimerIdsRef = useRef<Set<string>>(new Set());
  const lastStrictSigRef = useRef<string>('');
  const extensionConnectedRef = useRef(false);
  extensionConnectedRef.current = extensionConnected;
  const handshakeTimersRef = useRef<number[]>([]);
  const handshakeTimeoutRef = useRef<number | null>(null);
  const hiddenAtRef = useRef<number | null>(null);
  const lastAlarmKeyRef = useRef<string>('');
  const settingsDebounceRef = useRef<number | null>(null);
  const goalDebounceRef = useRef<Record<string, number>>({});
  const stateRef = useRef(state);
  stateRef.current = state;

  const userRef = useRef<User | null>(user);
  userRef.current = user;
  const pendingDisplayNameRef = useRef<string>('');

  const showToast = useCallback((message: string, tone: ToastMessage['tone'] = 'default') => {
    const id = makeId('toast');
    setToasts((prev) => [...prev.slice(-2), { id, message, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const setActivePage = useCallback((page: PageId) => {
    if (!userRef.current && !auth.currentUser) {
      return;
    }
    setActivePageState(page);
    if (typeof window !== 'undefined') {
      const targetPath = pageToPath(page);
      if (window.location.pathname !== targetPath) {
        window.history.pushState({ page }, '', targetPath);
      }
    }
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onPopState = () => {
      if (!userRef.current) return;
      const next = pathToPage(window.location.pathname);
      if (next) {
        setActivePageState(next);
      } else if (!isAuthPath(window.location.pathname)) {
        setActivePageState('dashboard');
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const requireAuth = useCallback((): User | null => {
    const current = userRef.current ?? auth.currentUser;
    if (!current) {
      showToast('Please sign in to access FocusFlow features.', 'warning');
      return null;
    }
    return current;
  }, [showToast]);

  const commitActiveTimer = useCallback(
    (next: ActiveTimerSession, syncRemote = true, explicitScope?: string) => {
      const uid = explicitScope ?? userRef.current?.uid ?? '';
      activeTimerRef.current = next;
      setActiveTimerState(next);
      setTimerNowMs(Date.now());
      if (uid) {
        saveActiveTimer(next, uid);
      }
      setState((prev) => (prev.activeTimer === next ? prev : { ...prev, activeTimer: next }));
      if (syncRemote && userRef.current && uid === userRef.current.uid) {
        saveActiveTimerRemote(userRef.current.uid, next).catch(() => {});
      }
    },
    []
  );

  // Save locally ONLY for authenticated users (never store workspace data under a guest key)
  useEffect(() => {
    if (!user?.uid) return;
    saveState(state, user.uid);
  }, [state, user?.uid]);

  // Sync dark mode class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (state.settings.darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [state.settings.darkMode]);

  // Cleanup audio on unmount
  useEffect(() => {
    return () => {
      audioEngine.stopAmbient();
    };
  }, []);

  // Listen to Firebase Auth state and hydrate workspace from Firestore
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      const previousUid = userRef.current?.uid || '';
      setUser(currentUser);
      setSyncError(null);

      // Always wipe legacy unauthenticated preview storage so old guest profiles never linger
      clearLegacyPreviewStorage();

      if (!currentUser) {
        if (previousUid) {
          clearStoredState(previousUid);
          clearActiveTimer(previousUid);
        }
        clearNotifiedKeys();
        completedTimerIdsRef.current.clear();
        resetExtensionAccountState('');
        lastStrictSigRef.current = '';
        setManualStrictActive(false);
        setRingingAlarm(null);
        setCycleAlert(null);
        audioEngine.stopAmbient();
        setAmbientSoundState('off');
        const empty = createEmptyWorkspaceState();
        setState(empty);
        commitActiveTimer(
          createIdleTimerSession('focus', getDurationSecondsForMode('focus', empty.settings)),
          false,
          ''
        );
        setAuthReady(true);
        return;
      }

      // Immediately restore any scoped local timer so offline/slow reloads never blink or reset
      const localUserState = loadState(currentUser.uid);
      const localUserTimer = loadActiveTimer(currentUser.uid) ?? localUserState?.activeTimer ?? null;
      if (localUserTimer) {
        activeTimerRef.current = localUserTimer;
        setActiveTimerState(localUserTimer);
        setTimerNowMs(Date.now());
      }

      // Isolate Chrome extension & deduplicated notification memory when switching accounts
      if (previousUid && previousUid !== currentUser.uid) {
        clearNotifiedKeys();
        resetExtensionAccountState(currentUser.uid);
        completedTimerIdsRef.current.clear();
        setManualStrictActive(false);
        setRingingAlarm(null);
        setCycleAlert(null);
        setExtensionError('');
        lastStrictSigRef.current = '';
        if (!localUserTimer) {
          commitActiveTimer(
            createIdleTimerSession(
              'focus',
              getDurationSecondsForMode('focus', stateRef.current.settings)
            ),
            false,
            currentUser.uid
          );
        }
      }

      setSyncing(true);
      try {
        const remote = await fetchUserWorkspace(currentUser.uid);
        const reconciledCycle = pickNewerCycleRuntime(
          localUserState?.activeCycle ?? null,
          remote.activeCycle
        );
        const reconciledTimer = pickNewerTimerSession(localUserTimer, remote.activeTimer);

        if (!remote.profileExists) {
          const freshEmpty = createEmptyWorkspaceState(
            pendingDisplayNameRef.current || currentUser.displayName?.trim() || 'Student'
          );
          const initialSettings: UserSettings = {
            ...freshEmpty.settings,
            name:
              pendingDisplayNameRef.current ||
              currentUser.displayName?.trim() ||
              currentUser.email?.split('@')[0] ||
              'Student',
          };
          pendingDisplayNameRef.current = '';
          await createUserProfile(
            currentUser.uid,
            initialSettings,
            freshEmpty.dailyQuoteId,
            [],
            []
          );
          const resolvedTimer =
            reconciledTimer.chosen ??
            createIdleTimerSession(
              'focus',
              getDurationSecondsForMode('focus', initialSettings)
            );
          setState({
            ...freshEmpty,
            settings: initialSettings,
            tasks: remote.tasks,
            alarms: remote.alarms,
            sessions: remote.sessions,
            distractions: remote.distractions,
            goals: remote.goals,
            studyCycles: remote.studyCycles,
            activeCycle: reconciledCycle.chosen,
            activeTimer: resolvedTimer,
            completionEvents: remote.completionEvents,
            distractionEvents: [],
            savedQuoteIds: [],
            checklistDoneIds: [],
          });
          commitActiveTimer(
            resolvedTimer,
            reconciledTimer.source === 'local',
            currentUser.uid
          );
          if (reconciledCycle.source === 'local' && reconciledCycle.chosen) {
            saveActiveCycleRemote(currentUser.uid, reconciledCycle.chosen).catch(() => {});
          }
        } else {
          pendingDisplayNameRef.current = '';
          const freshEmpty = createEmptyWorkspaceState();
          const mergedSettings = { ...freshEmpty.settings, ...(remote.settings ?? {}) };
          const resolvedTimer =
            reconciledTimer.chosen ??
            createIdleTimerSession(
              'focus',
              getDurationSecondsForMode('focus', mergedSettings)
            );
          const finalTimer =
            resolvedTimer.sessionStatus === 'idle' &&
            !reconciledTimer.chosen &&
            remote.settings?.focusDuration
              ? createIdleTimerSession(
                  'focus',
                  getDurationSecondsForMode('focus', mergedSettings)
                )
              : resolvedTimer;

          setState({
            ...freshEmpty,
            settings: mergedSettings,
            dailyQuoteId: remote.dailyQuoteId ?? freshEmpty.dailyQuoteId,
            savedQuoteIds: remote.savedQuoteIds ?? [],
            checklistDoneIds: remote.checklistDoneIds ?? [],
            tasks: remote.tasks,
            alarms: remote.alarms,
            sessions: remote.sessions,
            distractions: remote.distractions,
            goals: remote.goals,
            studyCycles: remote.studyCycles,
            activeCycle: reconciledCycle.chosen,
            activeTimer: finalTimer,
            completionEvents: remote.completionEvents,
            distractionEvents: [],
          });
          commitActiveTimer(
            finalTimer,
            reconciledTimer.source === 'local',
            currentUser.uid
          );
          if (reconciledCycle.source === 'local' && reconciledCycle.chosen) {
            saveActiveCycleRemote(currentUser.uid, reconciledCycle.chosen).catch(() => {});
          }
        }
      } catch (err) {
        if (isOfflineFirestoreError(err)) {
          setSyncError(
            'Unable to reach Cloud Firestore right now. Using your locally saved workspace until you reconnect.'
          );
          showToast('Cloud sync paused while offline — local changes are saved.', 'warning');
        } else {
          const msg = err instanceof Error ? err.message : 'Could not sync with Firestore.';
          setSyncError(
            msg.startsWith('{') ? 'Could not sync with Cloud Firestore. Please try again.' : msg
          );
          showToast('Signed in, but cloud sync encountered an error.', 'warning');
        }
      } finally {
        setSyncing(false);
        setAuthReady(true);
      }
    });

    return unsubscribe;
  }, [commitActiveTimer, showToast]);

  // Automatically re-enable Firestore networking & reconcile when connectivity returns
  useEffect(() => {
    const handleOnline = async () => {
      const current = userRef.current;
      try {
        await enableNetwork(db);
      } catch {
        // Ignore network re-enable errors
      }
      if (!current) return;
      setSyncing(true);
      try {
        const localUserState = loadState(current.uid);
        const localUserTimer = loadActiveTimer(current.uid) ?? localUserState?.activeTimer ?? null;
        const remote = await fetchUserWorkspace(current.uid);
        const reconciledCycle = pickNewerCycleRuntime(
          localUserState?.activeCycle ?? stateRef.current.activeCycle ?? null,
          remote.activeCycle
        );
        const reconciledTimer = pickNewerTimerSession(localUserTimer, remote.activeTimer);

        if (remote.profileExists) {
          const freshEmpty = createEmptyWorkspaceState();
          const mergedSettings = { ...freshEmpty.settings, ...(remote.settings ?? {}) };
          setState({
            ...freshEmpty,
            settings: mergedSettings,
            dailyQuoteId: remote.dailyQuoteId ?? freshEmpty.dailyQuoteId,
            savedQuoteIds: remote.savedQuoteIds ?? [],
            checklistDoneIds: remote.checklistDoneIds ?? [],
            tasks: remote.tasks,
            alarms: remote.alarms,
            sessions: remote.sessions,
            distractions: remote.distractions,
            goals: remote.goals,
            studyCycles: remote.studyCycles,
            activeCycle: reconciledCycle.chosen,
            activeTimer: reconciledTimer.chosen ?? activeTimerRef.current,
            completionEvents: remote.completionEvents,
            distractionEvents: [],
          });
        }
        if (reconciledCycle.source === 'local' && reconciledCycle.chosen) {
          saveActiveCycleRemote(current.uid, reconciledCycle.chosen).catch(() => {});
        }
        if (reconciledTimer.chosen) {
          commitActiveTimer(
            reconciledTimer.chosen,
            reconciledTimer.source === 'local',
            current.uid
          );
        }
        if (syncError) {
          setSyncError(null);
          showToast('Reconnected to Cloud Firestore.', 'success');
        }
      } catch {
        // Keep friendly offline state until next reconnect
      } finally {
        setSyncing(false);
      }
    };

    window.addEventListener('online', handleOnline);
    return () => window.removeEventListener('online', handleOnline);
  }, [commitActiveTimer, showToast, syncError]);

  const signInWithGoogle = useCallback(async (): Promise<AuthActionResult> => {
    setSyncError(null);
    try {
      await signInWithPopup(auth, googleProvider);
      showToast('Signed in with Google. Cloud sync is active.', 'success');
      return { ok: true };
    } catch (err) {
      const error = mapFirebaseAuthError(err);
      setSyncError(error);
      return { ok: false, error };
    }
  }, [showToast]);

  const signUpWithEmail = useCallback(
    async (name: string, email: string, password: string): Promise<AuthActionResult> => {
      setSyncError(null);
      const trimmedName = name.trim();
      const trimmedEmail = email.trim();
      pendingDisplayNameRef.current = trimmedName;
      try {
        const cred = await createUserWithEmailAndPassword(auth, trimmedEmail, password);
        await updateProfile(cred.user, { displayName: trimmedName }).catch(() => {});
        // Non-blocking verification email so newly registered users can verify later
        void sendEmailVerification(cred.user).catch(() => {});
        setState((prev) => ({
          ...prev,
          settings: { ...prev.settings, name: trimmedName },
        }));
        showToast(`Welcome to FocusFlow, ${trimmedName}.`, 'success');
        return { ok: true };
      } catch (err) {
        pendingDisplayNameRef.current = '';
        const error = mapFirebaseAuthError(err);
        setSyncError(error);
        return { ok: false, error };
      }
    },
    [showToast]
  );

  const signInWithEmail = useCallback(
    async (email: string, password: string): Promise<AuthActionResult> => {
      setSyncError(null);
      try {
        await signInWithEmailAndPassword(auth, email.trim(), password);
        showToast('Welcome back! Your study workspace is ready.', 'success');
        return { ok: true };
      } catch (err) {
        const error = mapFirebaseAuthError(err);
        setSyncError(error);
        return { ok: false, error };
      }
    },
    [showToast]
  );

  const sendPasswordReset = useCallback(async (email: string): Promise<AuthActionResult> => {
    setSyncError(null);
    try {
      await sendPasswordResetEmail(auth, email.trim());
      return { ok: true };
    } catch (err) {
      const error = mapFirebaseAuthError(err);
      return { ok: false, error };
    }
  }, []);

  const signOutUser = useCallback(async () => {
    const signingOutUid = userRef.current?.uid;
    try {
      await signOut(auth);
      if (signingOutUid) {
        clearStoredState(signingOutUid);
        clearActiveTimer(signingOutUid);
      }
      clearNotifiedKeys();
      completedTimerIdsRef.current.clear();
      resetExtensionAccountState('');
      lastStrictSigRef.current = '';
      setManualStrictActive(false);
      setRingingAlarm(null);
      setCycleAlert(null);
      audioEngine.stopAmbient();
      setAmbientSoundState('off');
      const empty = createEmptyWorkspaceState();
      setState(empty);
      commitActiveTimer(
        createIdleTimerSession('focus', getDurationSecondsForMode('focus', empty.settings)),
        false,
        ''
      );
      setActivePageState('dashboard');
      if (typeof window !== 'undefined') {
        window.history.replaceState(null, '', '/login');
      }
      showToast('Signed out. Your private session has been cleared.', 'default');
    } catch {
      showToast('Could not sign out right now.', 'warning');
    }
  }, [commitActiveTimer, showToast]);

  const deleteAccount = useCallback(async (): Promise<boolean> => {
    const currentUser = auth.currentUser;
    if (!currentUser) {
      showToast('Sign in first to delete your account.', 'warning');
      return false;
    }

    const uid = currentUser.uid;
    setSyncing(true);
    setSyncError(null);

    try {
      try {
        await deleteUserWorkspace(uid);
        await deleteUser(currentUser);
      } catch (err) {
        const code =
          typeof err === 'object' && err && 'code' in err
            ? String((err as { code: unknown }).code)
            : '';
        if (code === 'auth/requires-recent-login') {
          const usesGoogle = currentUser.providerData.some((p) => p.providerId === 'google.com');
          if (usesGoogle) {
            await reauthenticateWithPopup(currentUser, googleProvider);
            await deleteUserWorkspace(uid);
            await deleteUser(currentUser);
          } else {
            throw new Error(
              'For security, please sign out, sign back in with your email and password, and try deleting your account again.'
            );
          }
        } else {
          throw err;
        }
      }

      clearStoredState(uid);
      clearStoredState('guest');
      clearActiveTimer(uid);
      clearActiveTimer('guest');
      clearNotifiedKeys();
      completedTimerIdsRef.current.clear();
      resetExtensionAccountState('');
      lastStrictSigRef.current = '';
      setManualStrictActive(false);
      setRingingAlarm(null);
      setCycleAlert(null);
      audioEngine.stopAmbient();
      setAmbientSoundState('off');
      const empty = createEmptyWorkspaceState();
      setState(empty);
      commitActiveTimer(
        createIdleTimerSession('focus', getDurationSecondsForMode('focus', empty.settings)),
        false,
        ''
      );
      setActivePageState('dashboard');
      if (typeof window !== 'undefined') {
        window.history.replaceState(null, '', '/login');
      }
      showToast('Your account and all cloud study records were permanently deleted.', 'success');
      return true;
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Could not delete your account right now. Please try again.';
      setSyncError(msg);
      showToast('Account deletion did not complete.', 'warning');
      return false;
    } finally {
      setSyncing(false);
    }
  }, [commitActiveTimer, showToast]);

  const seedStarterDataToCloud = useCallback(async () => {
    const currentUser = requireAuth();
    if (!currentUser) return;
    setSyncing(true);
    try {
      const starter = createInitialState();
      await seedStarterWorkspace(currentUser.uid, starter);
      const remote = await fetchUserWorkspace(currentUser.uid);
      setState((prev) => ({
        ...prev,
        tasks: remote.tasks,
        alarms: remote.alarms,
        sessions: remote.sessions,
        distractions: remote.distractions,
        goals: remote.goals,
      }));
      showToast('Starter tasks, alarms, and sessions saved to Firestore.', 'success');
    } catch {
      showToast('Could not save starter data to Firestore.', 'warning');
    } finally {
      setSyncing(false);
    }
  }, [requireAuth, showToast]);

  // Real Alarm clock checker (checks once every 10 seconds against current HH:MM and weekday)
  useEffect(() => {
    const checkAlarms = () => {
      if (!userRef.current) return;
      const now = new Date();
      const hh = String(now.getHours()).padStart(2, '0');
      const mm = String(now.getMinutes()).padStart(2, '0');
      const currentHHMM = `${hh}:${mm}`;
      const dayName = now.toLocaleDateString('en-US', { weekday: 'short' });
      const triggerKey = `${getLocalDateString(now)}_${currentHHMM}`;

      if (lastAlarmKeyRef.current === triggerKey) return;

      const matched = stateRef.current.alarms.find((a) => {
        if (!a.enabled || a.time !== currentHHMM) return false;
        if (a.repeatDays.length === 0) return true;
        return a.repeatDays.includes(dayName);
      });

      if (matched) {
        lastAlarmKeyRef.current = triggerKey;
        setRingingAlarm(matched);
        if (stateRef.current.settings.soundEnabled) {
          audioEngine.playAlarmSound(matched.sound);
        }
        showToast(`Alarm: ${matched.label}`, 'warning');
      }
    };

    const interval = window.setInterval(checkAlarms, 10000);
    checkAlarms();
    return () => window.clearInterval(interval);
  }, [showToast]);

  const dismissRingingAlarm = useCallback(() => {
    setRingingAlarm(null);
  }, []);

  const snoozeRingingAlarm = useCallback(() => {
    const currentUser = requireAuth();
    if (!currentUser || !ringingAlarm) return;
    const snoozeTarget = new Date(Date.now() + 5 * 60 * 1000);
    const nextHHMM = `${String(snoozeTarget.getHours()).padStart(2, '0')}:${String(
      snoozeTarget.getMinutes()
    ).padStart(2, '0')}`;
    const snoozed: StudyAlarm = {
      ...ringingAlarm,
      id: makeId('a_snooze'),
      label: `${ringingAlarm.label} (Snoozed)`,
      time: nextHHMM,
      repeatDays: [],
      enabled: true,
    };
    setState((prev) => ({ ...prev, alarms: [snoozed, ...prev.alarms] }));
    saveAlarmRemote(currentUser.uid, snoozed, true).catch(() => {});
    setRingingAlarm(null);
    showToast(`Snoozed for 5 minutes (${nextHHMM}).`, 'default');
  }, [requireAuth, ringingAlarm, showToast]);

  // ---- Study Cycle & Break Management Engine ----
  const syncExtensionForCycle = useCallback(
    (config: StudyCycleConfig | null, runtime: ActiveCycleRuntime | null) => {
      if (!config || !runtime || (runtime.status !== 'running' && runtime.status !== 'scheduled')) {
        syncCycleAlarmToExtension(null);
        return;
      }
      const schedule = buildCycleSchedule(
        config,
        runtime.scheduledStartMs > 0 ? runtime.scheduledStartMs : undefined,
        runtime.blockIndex,
        runtime.extendedSeconds
      );
      if (runtime.status === 'scheduled') {
        const first = schedule[0];
        syncCycleAlarmToExtension({
          cycleId: config.id,
          cycleName: config.name,
          phase: 'study',
          subject: first?.subject ?? 'Study',
          nextLabel: first ? `${first.subject} starts` : '',
          alarmTimeMs: runtime.scheduledStartMs,
          alarmKey: `${config.id}_start_${runtime.scheduledStartMs}`,
          sound: config.alarmSound,
          accountUid: userRef.current?.uid || '',
        });
        return;
      }
      const current = schedule[runtime.blockIndex];
      const next = schedule[runtime.blockIndex + 1];
      syncCycleAlarmToExtension({
        cycleId: config.id,
        cycleName: config.name,
        phase: runtime.phase,
        subject: current?.subject ?? 'Study',
        nextLabel: next
          ? next.type === 'break'
            ? `Break`
            : next.subject ?? 'Next Subject'
          : 'Cycle Complete',
        alarmTimeMs: runtime.phaseEndAtMs,
        alarmKey: `${config.id}_end_${runtime.blockIndex}_${runtime.phase}`,
        sound: config.alarmSound,
        accountUid: userRef.current?.uid || '',
      });
    },
    []
  );

  const clearHandshakeTimers = useCallback(() => {
    for (const id of handshakeTimersRef.current) {
      window.clearTimeout(id);
    }
    handshakeTimersRef.current = [];
    if (handshakeTimeoutRef.current !== null) {
      window.clearTimeout(handshakeTimeoutRef.current);
      handshakeTimeoutRef.current = null;
    }
  }, []);

  const runExtensionHandshake = useCallback(
    (source: 'boot' | 'auth' | 'visibility' | 'manual') => {
      if (typeof window === 'undefined') return;
      clearHandshakeTimers();
      if (!extensionConnectedRef.current) {
        setExtensionConnecting(true);
      }

      const currentOrigin = window.location.origin;
      if (source === 'manual') {
        setExtensionError('');
      }
      console.log('[FocusFlow] Checking extension handshake:', { source, origin: currentOrigin });

      pingExtension();

      // Retry wave accommodates slow production HTTPS loads & MV3 service worker cold wake-ups
      const retryDelays = [500, 1500, 3000];
      handshakeTimersRef.current = retryDelays.map((delay) =>
        window.setTimeout(() => {
          if (!extensionConnectedRef.current || source === 'manual') {
            pingExtension();
          }
        }, delay)
      );

      if (CHROME_EXTENSION_ID) {
        void pingExtensionDirect(CHROME_EXTENSION_ID).then((res) => {
          if (!res) return;
          if (res.ok) {
            clearHandshakeTimers();
            const err = res.error || '';
            setExtensionConnected(true);
            setExtensionConnecting(false);
            setExtensionVersion(res.version || '');
            setExtensionStrictActive(Boolean(res.strictActive) && !err);
            setExtensionRuleCount(Number(res.ruleCount ?? 0));
            setExtensionError(err);
            console.log('[FocusFlow] Direct extension handshake succeeded:', {
              version: res.version || undefined,
              ruleCount: Number(res.ruleCount ?? 0),
            });
          } else if (source === 'manual' && !extensionConnectedRef.current && res.error) {
            setExtensionError(res.error);
            console.warn('[FocusFlow] Direct extension handshake failed:', res.error);
          }
        });
      }

      handshakeTimeoutRef.current = window.setTimeout(() => {
        setExtensionConnecting(false);
        if (!extensionConnectedRef.current) {
          console.warn('[FocusFlow] Extension handshake timed out on origin:', currentOrigin);
          setExtensionError((prev) =>
            prev
              ? prev
              : `No response from the FocusFlow extension on ${currentOrigin}. Confirm the extension is enabled, updated to the latest version, and refresh this tab.`
          );
        }
      }, 4500);
    },
    [clearHandshakeTimers]
  );

  // Listen for Chrome Extension bridge responses (ready status + real rule ACKs)
  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.source !== window || !event.data) return;
      const expectedOrigin = window.location.origin;
      if (expectedOrigin && expectedOrigin !== 'null' && event.origin !== expectedOrigin) {
        return;
      }
      if (event.data.source !== 'FOCUSFLOW_EXT') return;
      const { type, payload } = event.data as {
        type?: string;
        payload?: Record<string, unknown>;
      };

      if (type === 'EXTENSION_READY') {
        clearHandshakeTimers();
        const err = typeof payload?.error === 'string' ? payload.error : '';
        setExtensionConnected(true);
        setExtensionConnecting(false);
        setExtensionVersion(String(payload?.version ?? ''));
        setExtensionStrictActive(Boolean(payload?.strictActive) && !err);
        setExtensionRuleCount(Number(payload?.ruleCount ?? 0));
        setExtensionError(err);
        console.log('[FocusFlow] Extension ready:', {
          version: payload?.version,
          origin: payload?.origin || expectedOrigin,
          strictActive: Boolean(payload?.strictActive),
          ruleCount: Number(payload?.ruleCount ?? 0),
          hasError: Boolean(err),
        });
      } else if (type === 'EXTENSION_ERROR') {
        const err = String(
          payload?.error ?? 'Unable to communicate with extension background worker.'
        );
        setExtensionConnecting(false);
        setExtensionError(err);
        setExtensionStrictActive(false);
        setExtensionRuleCount(0);
        console.error('[FocusFlow] Extension error:', err);
      } else if (
        type === 'SYNC_STRICT_BLOCKING_ACK' ||
        type === 'UPDATE_BLOCKLIST_ACK'
      ) {
        clearHandshakeTimers();
        setExtensionConnected(true);
        setExtensionConnecting(false);
        if (payload && payload.ok === false) {
          const err = String(payload.error ?? 'Failed to register blocking rules in Chrome.');
          setExtensionError(err);
          setExtensionStrictActive(false);
          setExtensionRuleCount(0);
          console.error('[FocusFlow] Blocking rule registration failed:', err);
          return;
        }
        setExtensionError('');
        if (payload && typeof payload.active === 'boolean') {
          setExtensionStrictActive(payload.active);
        }
        if (payload && typeof payload.ruleCount === 'number') {
          setExtensionRuleCount(payload.ruleCount);
        }
        console.log('[FocusFlow] Active blocking rules confirmed:', {
          active: Boolean(payload?.active),
          ruleCount: Number(payload?.ruleCount ?? 0),
        });
      }
    };
    window.addEventListener('message', onMessage);
    runExtensionHandshake('boot');

    const onReturnToTab = () => {
      if (document.visibilityState === 'visible') {
        runExtensionHandshake('visibility');
      }
    };
    window.addEventListener('focus', onReturnToTab);
    document.addEventListener('visibilitychange', onReturnToTab);

    return () => {
      window.removeEventListener('message', onMessage);
      window.removeEventListener('focus', onReturnToTab);
      document.removeEventListener('visibilitychange', onReturnToTab);
      clearHandshakeTimers();
    };
  }, [clearHandshakeTimers, runExtensionHandshake]);

  // Re-verify extension connection after Firebase Auth settles without interrupting communication
  useEffect(() => {
    if (!authReady) return;
    runExtensionHandshake('auth');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authReady, user?.uid]);

  // Derived Focus Timer display fields (computed purely from timestamps)
  const mode = activeTimer.sessionType;
  const isRunning = activeTimer.sessionStatus === 'running';
  const totalSeconds = activeTimer.plannedDuration;
  const secondsLeft = computeRemainingSeconds(activeTimer, timerNowMs);
  const selectedTaskId = activeTimer.taskId;
  const selectedSubject = activeTimer.currentSubject;
  const sessionDistractions = activeTimer.distractionsCaught;

  // Compute authoritative Strict Focus Mode status & sync to Chrome Extension
  const activeBlockedDomains = state.distractions
    .filter((d) => d.enabled)
    .map((d) => d.domain.trim().toLowerCase())
    .filter(Boolean);

  const cycleIsStudying = Boolean(
    state.activeCycle?.status === 'running' && state.activeCycle.phase === 'study'
  );
  const timerIsFocusing = activeTimer.sessionStatus === 'running' && activeTimer.sessionType === 'focus';
  const strictIsActive = manualStrictActive || cycleIsStudying || timerIsFocusing;
  const strictReasonLabel = cycleIsStudying
    ? 'Study Cycle'
    : timerIsFocusing
    ? 'Focus Timer'
    : manualStrictActive
    ? 'Manual Strict Focus'
    : '';

  const strictSessionLabel = (() => {
    if (cycleIsStudying && state.activeCycle) {
      const cfg = state.studyCycles.find((c) => c.id === state.activeCycle?.cycleId);
      const subj =
        cfg?.subjects[
          Math.max(0, state.activeCycle.completedStudySessions) %
            Math.max(1, cfg.subjects.length)
        ]?.name;
      return subj ? `Study Cycle · ${subj}` : cfg?.name || 'Study Cycle';
    }
    if (timerIsFocusing) {
      const task = state.tasks.find((t) => t.id === selectedTaskId);
      return task?.title || `${selectedSubject} Focus`;
    }
    if (manualStrictActive) {
      return 'Strict Focus Mode';
    }
    return '';
  })();

  const pushStrictSync = useCallback(
    (force = false) => {
      const currentUid = user?.uid || '';
      const effectiveActive = currentUid ? strictIsActive : false;
      const endAtMs = !currentUid
        ? 0
        : cycleIsStudying
        ? state.activeCycle?.phaseEndAtMs ?? 0
        : timerIsFocusing
        ? activeTimer.endTime
        : 0;

      const sig = JSON.stringify({
        accountUid: currentUid,
        strictIsActive: effectiveActive,
        domains: currentUid ? activeBlockedDomains : [],
        strictSessionLabel: currentUid ? strictSessionLabel : '',
        endBucket: Math.floor(endAtMs / 5000),
      });

      if (!force && lastStrictSigRef.current === sig) return;
      lastStrictSigRef.current = sig;

      if (strictIsActive) {
        console.log('[FocusFlow] Focus session started — syncing strict blocking:', {
          sessionLabel: strictSessionLabel,
          domains: activeBlockedDomains,
          endAtMs,
        });
      } else {
        console.log('[FocusFlow] Focus session ended — clearing strict blocking.');
      }

      syncStrictBlockingToExtension({
        active: effectiveActive,
        domains: currentUid ? activeBlockedDomains : [],
        sessionLabel: currentUid ? strictSessionLabel : '',
        endAtMs,
        accountUid: currentUid,
      });
    },
    [
      activeBlockedDomains,
      activeTimer.endTime,
      cycleIsStudying,
      state.activeCycle?.phaseEndAtMs,
      strictIsActive,
      strictSessionLabel,
      timerIsFocusing,
      user?.uid,
    ]
  );

  // Auto-sync whenever Strict Focus Mode starts/stops or blocklist changes
  useEffect(() => {
    pushStrictSync(false);
  }, [pushStrictSync]);

  // Push full authoritative state once when extension connects late (single call avoids races)
  useEffect(() => {
    if (extensionConnected) {
      pushStrictSync(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [extensionConnected]);

  const toggleManualStrict = useCallback(
    (enable?: boolean) => {
      if (!requireAuth()) return;
      const next = enable !== undefined ? enable : !manualStrictActive;
      setManualStrictActive(next);
      if (next && activeBlockedDomains.length === 0) {
        showToast('Add and enable at least one website to block.', 'warning');
        return;
      }
      if (next) {
        showToast(
          extensionConnected
            ? `Strict Focus Mode active — blocking ${activeBlockedDomains.length} sites.`
            : 'Strict Focus Mode toggled on. Load the Chrome extension to enforce blocking.',
          extensionConnected ? 'success' : 'warning'
        );
      } else {
        showToast('Manual Strict Focus turned off.', 'default');
      }
    },
    [activeBlockedDomains.length, extensionConnected, manualStrictActive, requireAuth, showToast]
  );

  const checkExtension = useCallback(() => {
    runExtensionHandshake('manual');
    if (extensionConnectedRef.current) {
      pushStrictSync(true);
      showToast(
        `Checking extension (v${extensionVersion || 'latest'}) and syncing rules…`,
        'default'
      );
    } else {
      showToast('Checking for the FocusFlow Chrome extension…', 'default');
    }
  }, [extensionVersion, pushStrictSync, runExtensionHandshake, showToast]);

  const enableNotifications = useCallback(async () => {
    const res = await requestNotificationPermission();
    setNotificationPermission(res);
    if (res === 'granted') {
      showToast('Desktop notifications enabled for study & break transitions.', 'success');
    } else if (res === 'denied') {
      showToast('Notifications blocked in browser settings. In-app alerts still work.', 'warning');
    }
    return res;
  }, [showToast]);

  const logCompletedCycleBlocks = useCallback((blocks: CycleBlock[]) => {
    const ownerId = userRef.current?.uid;
    if (blocks.length === 0 || !ownerId) return;
    const newSessions: StudySession[] = blocks.map((b) => ({
      id: `sc_${b.plannedStartMs}_${b.index}`,
      date: getLocalDateString(new Date(b.plannedEndMs)),
      completedAt: new Date(b.plannedEndMs).toISOString(),
      subject: b.subject || 'Study',
      taskTitle: `Study Cycle · ${b.subject || 'Study'}`,
      durationMinutes: Math.min(480, Math.max(1, Math.round(b.durationSeconds / 60))),
      mode: 'focus',
      distractionsCaught: 0,
    }));
    const newEvents: CompletionEvent[] = newSessions.map((s) =>
      createFocusCompletionEvent(s, ownerId)
    );

    setState((prev) => {
      const existingSessionIds = new Set(prev.sessions.map((s) => s.id));
      const uniqueSessions = newSessions.filter((s) => !existingSessionIds.has(s.id));
      const existingEvents = prev.completionEvents ?? [];
      const existingEventIds = new Set(existingEvents.map((e) => e.id));
      const uniqueEvents = newEvents.filter((e) => !existingEventIds.has(e.id));
      if (uniqueSessions.length === 0 && uniqueEvents.length === 0) return prev;
      return {
        ...prev,
        sessions: [...uniqueSessions, ...prev.sessions],
        completionEvents: [...uniqueEvents, ...existingEvents],
      };
    });

    if (userRef.current) {
      const uid = userRef.current.uid;
      newSessions.forEach((s, idx) => {
        saveSessionRemote(uid, s).catch(() => {});
        saveCompletionEventRemote(uid, newEvents[idx]).catch(() => {});
      });
    }
  }, []);

  const dispatchCycleAlert = useCallback(
    (
      key: string,
      title: string,
      body: string,
      kind: CycleAlert['kind'],
      sound: StudyCycleConfig['alarmSound']
    ) => {
      const dispatched = sendDeduplicatedBrowserNotification(key, title, body);
      if (!dispatched) return;

      setCycleAlert({
        id: makeId('calert'),
        key,
        title,
        body,
        kind,
        sound,
        timestamp: Date.now(),
      });
      if (stateRef.current.settings.soundEnabled) {
        audioEngine.playAlarmSound(sound);
      }
      showToast(title, kind === 'studyEnd' || kind === 'cycleComplete' ? 'success' : 'default');
    },
    [showToast]
  );

  // Authoritative timestamp-based evaluator (runs on mount, refresh, visibility restore, and 1s tick)
  const evaluateCycleTimestamp = useCallback(() => {
    if (!userRef.current) return;
    const now = Date.now();
    setCycleNowMs(now);

    const runtime = stateRef.current.activeCycle;
    if (!runtime) return;

    const config = stateRef.current.studyCycles.find((c) => c.id === runtime.cycleId);
    if (!config) return;

    // 1. Check pending snooze timestamp first
    if (runtime.snoozeUntilMs > 0 && now >= runtime.snoozeUntilMs) {
      const snoozeKey = `snooze_${runtime.cycleId}_${runtime.snoozeUntilMs}`;
      const label = runtime.pendingSnoozeLabel || 'Study cycle reminder';
      const cleared: ActiveCycleRuntime = {
        ...runtime,
        snoozeUntilMs: 0,
        pendingSnoozeLabel: '',
        updatedAtMs: now,
      };
      setState((prev) => ({ ...prev, activeCycle: cleared }));
      if (userRef.current) {
        saveActiveCycleRemote(userRef.current.uid, cleared).catch(() => {});
      }
      dispatchCycleAlert(
        snoozeKey,
        'Snooze finished',
        `${label} — ready when you are.`,
        'snooze',
        config.alarmSound
      );
      return;
    }

    // 2. Check scheduled start or active phase completion / missed alarms catch-up
    const resolution = resolveCycleAtTime(config, runtime, now);
    if (!resolution.didMutate) return;

    setState((prev) => ({
      ...prev,
      activeCycle: {
        ...resolution.nextRuntime,
        lastNotifiedKey: resolution.triggeredEvent?.key || resolution.nextRuntime.lastNotifiedKey,
      },
    }));

    if (resolution.completedStudyBlocks.length > 0) {
      logCompletedCycleBlocks(resolution.completedStudyBlocks);
    }

    if (userRef.current) {
      saveActiveCycleRemote(userRef.current.uid, resolution.nextRuntime).catch(() => {});
    }

    syncExtensionForCycle(config, resolution.nextRuntime);

    if (resolution.triggeredEvent) {
      dispatchCycleAlert(
        resolution.triggeredEvent.key,
        resolution.triggeredEvent.title,
        resolution.triggeredEvent.body,
        resolution.triggeredEvent.kind,
        config.alarmSound
      );
    }
  }, [dispatchCycleAlert, logCompletedCycleBlocks, syncExtensionForCycle]);

  useEffect(() => {
    evaluateCycleTimestamp();
    const tick = window.setInterval(evaluateCycleTimestamp, 1000);
    const onWake = () => {
      evaluateCycleTimestamp();
    };
    const onVisible = () => {
      if (!document.hidden) evaluateCycleTimestamp();
    };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', onWake);
    window.addEventListener('pageshow', onWake);
    window.addEventListener('online', onWake);
    return () => {
      window.clearInterval(tick);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', onWake);
      window.removeEventListener('pageshow', onWake);
      window.removeEventListener('online', onWake);
    };
  }, [evaluateCycleTimestamp]);

  const saveCycleConfig = useCallback(
    (
      draft: Omit<StudyCycleConfig, 'id' | 'createdAt' | 'isActive'>,
      existingId?: string
    ): StudyCycleConfig => {
      const currentUser = requireAuth();
      const id = existingId || makeId('cyc');
      const isNew = !existingId;
      const existing = stateRef.current.studyCycles.find((c) => c.id === existingId);
      const nextConfig: StudyCycleConfig = {
        ...draft,
        id,
        isActive: existing ? existing.isActive : true,
        createdAt: existing?.createdAt || getLocalDateString(),
      };
      if (!currentUser) return nextConfig;

      setState((prev) => {
        const list = isNew
          ? [nextConfig, ...prev.studyCycles.map((c) => ({ ...c, isActive: false }))]
          : prev.studyCycles.map((c) =>
              c.id === id ? nextConfig : { ...c, isActive: false }
            );
        return { ...prev, studyCycles: list };
      });

      if (userRef.current) {
        saveCycleConfigRemote(userRef.current.uid, nextConfig, isNew).catch(() => {
          showToast('Cycle saved locally, but cloud sync failed.', 'warning');
        });
      }
      showToast(isNew ? 'Study cycle created.' : 'Study cycle updated.', 'success');
      return nextConfig;
    },
    [requireAuth, showToast]
  );

  const deleteCycleConfig = useCallback(
    (id: string) => {
      const currentUser = requireAuth();
      if (!currentUser) return;
      setState((prev) => {
        const remaining = prev.studyCycles.filter((c) => c.id !== id);
        if (remaining.length > 0 && !remaining.some((c) => c.isActive)) {
          remaining[0] = { ...remaining[0], isActive: true };
        }
        const clearActive = prev.activeCycle?.cycleId === id ? null : prev.activeCycle;
        if (prev.activeCycle?.cycleId === id) {
          syncCycleAlarmToExtension(null);
        }
        return { ...prev, studyCycles: remaining, activeCycle: clearActive };
      });
      deleteCycleConfigRemote(currentUser.uid, id).catch(() => {});
      if (stateRef.current.activeCycle?.cycleId === id) {
        clearActiveCycleRemote(currentUser.uid).catch(() => {});
      }
      showToast('Study cycle deleted.', 'default');
    },
    [requireAuth, showToast]
  );

  const selectCycleConfig = useCallback(
    (id: string) => {
      if (!requireAuth()) return;
      setState((prev) => ({
        ...prev,
        studyCycles: prev.studyCycles.map((c) => ({ ...c, isActive: c.id === id })),
      }));
    },
    [requireAuth]
  );

  const startCycle = useCallback(
    (cycleId: string, startImmediately = true) => {
      if (!requireAuth()) return;
      const config = stateRef.current.studyCycles.find((c) => c.id === cycleId);
      if (!config) return;

      const now = Date.now();
      const configuredStartMs = parseDateTimeLocalMs(config.startDateTime);
      const isFutureScheduled = !startImmediately && configuredStartMs > now + 5000;
      const baseStartMs = isFutureScheduled ? configuredStartMs : now;

      const schedule = buildCycleSchedule(config, baseStartMs);
      const firstBlock = schedule[0];
      if (!firstBlock) return;

      const nextRuntime: ActiveCycleRuntime = {
        cycleId: config.id,
        status: isFutureScheduled ? 'scheduled' : 'running',
        blockIndex: 0,
        phase: firstBlock.type,
        phaseStartedAtMs: baseStartMs,
        phaseEndAtMs: baseStartMs + firstBlock.durationSeconds * 1000,
        pausedRemainingMs: 0,
        extendedSeconds: 0,
        scheduledStartMs: baseStartMs,
        completedStudySessions: 0,
        totalFocusedSeconds: 0,
        lastNotifiedKey: '',
        loggedBlockKeys: [],
        snoozeUntilMs: 0,
        pendingSnoozeLabel: '',
        updatedAtMs: now,
      };

      setState((prev) => ({
        ...prev,
        studyCycles: prev.studyCycles.map((c) => ({ ...c, isActive: c.id === cycleId })),
        activeCycle: nextRuntime,
      }));
      setCycleAlert(null);

      if (userRef.current) {
        saveActiveCycleRemote(userRef.current.uid, nextRuntime).catch(() => {});
      }
      syncExtensionForCycle(config, nextRuntime);

      if (isFutureScheduled) {
        showToast(`Cycle scheduled to start automatically.`, 'success');
      } else {
        showToast(`Started: ${firstBlock.subject || 'Study'} session 1.`, 'success');
      }
    },
    [requireAuth, showToast, syncExtensionForCycle]
  );

  const pauseCycle = useCallback(() => {
    if (!requireAuth()) return;
    const runtime = stateRef.current.activeCycle;
    if (!runtime || runtime.status !== 'running') return;
    const now = Date.now();
    const remaining = Math.max(0, runtime.phaseEndAtMs - now);
    const nextRuntime: ActiveCycleRuntime = {
      ...runtime,
      status: 'paused',
      pausedRemainingMs: remaining,
      updatedAtMs: now,
    };
    setState((prev) => ({ ...prev, activeCycle: nextRuntime }));
    syncCycleAlarmToExtension(null);
    if (userRef.current) {
      saveActiveCycleRemote(userRef.current.uid, nextRuntime).catch(() => {});
    }
    showToast('Study cycle paused.', 'default');
  }, [requireAuth, showToast]);

  const resumeCycle = useCallback(() => {
    if (!requireAuth()) return;
    const runtime = stateRef.current.activeCycle;
    if (!runtime || runtime.status !== 'paused') return;
    const config = stateRef.current.studyCycles.find((c) => c.id === runtime.cycleId);
    if (!config) return;

    const now = Date.now();
    const rem = Math.max(1000, runtime.pausedRemainingMs);
    const nextRuntime: ActiveCycleRuntime = {
      ...runtime,
      status: 'running',
      phaseStartedAtMs: now,
      phaseEndAtMs: now + rem,
      pausedRemainingMs: 0,
      updatedAtMs: now,
    };
    setState((prev) => ({ ...prev, activeCycle: nextRuntime }));
    if (userRef.current) {
      saveActiveCycleRemote(userRef.current.uid, nextRuntime).catch(() => {});
    }
    syncExtensionForCycle(config, nextRuntime);
    showToast('Study cycle resumed.', 'success');
  }, [requireAuth, showToast, syncExtensionForCycle]);

  const skipCurrentPhase = useCallback(() => {
    if (!requireAuth()) return;
    const runtime = stateRef.current.activeCycle;
    if (!runtime || (runtime.status !== 'running' && runtime.status !== 'paused')) return;
    const config = stateRef.current.studyCycles.find((c) => c.id === runtime.cycleId);
    if (!config) return;

    const now = Date.now();
    const schedule = buildCycleSchedule(
      config,
      runtime.scheduledStartMs > 0 ? runtime.scheduledStartMs : undefined,
      runtime.blockIndex,
      runtime.extendedSeconds
    );
    const nextIdx = runtime.blockIndex + 1;

    if (nextIdx >= schedule.length) {
      const finishedRuntime: ActiveCycleRuntime = {
        ...runtime,
        status: 'completed',
        extendedSeconds: 0,
        pausedRemainingMs: 0,
        snoozeUntilMs: 0,
        pendingSnoozeLabel: '',
        updatedAtMs: now,
      };
      setState((prev) => ({ ...prev, activeCycle: finishedRuntime }));
      syncCycleAlarmToExtension(null);
      if (userRef.current) {
        saveActiveCycleRemote(userRef.current.uid, finishedRuntime).catch(() => {});
      }
      showToast('Study cycle finished.', 'success');
      return;
    }

    const skippedBlock = schedule[runtime.blockIndex];
    const nextBlock = schedule[nextIdx];
    const nextRuntime: ActiveCycleRuntime = {
      ...runtime,
      status: 'running',
      blockIndex: nextIdx,
      phase: nextBlock.type,
      phaseStartedAtMs: now,
      phaseEndAtMs: now + nextBlock.durationSeconds * 1000,
      pausedRemainingMs: 0,
      extendedSeconds: 0,
      snoozeUntilMs: 0,
      pendingSnoozeLabel: '',
      updatedAtMs: now,
    };

    setState((prev) => ({ ...prev, activeCycle: nextRuntime }));
    setCycleAlert(null);
    if (userRef.current) {
      saveActiveCycleRemote(userRef.current.uid, nextRuntime).catch(() => {});
    }
    syncExtensionForCycle(config, nextRuntime);
    showToast(
      skippedBlock.type === 'break'
        ? `Break skipped — starting ${nextBlock.subject || 'next subject'}.`
        : `Skipped ${skippedBlock.subject || 'subject'} — moved to ${
            nextBlock.type === 'break' ? 'break' : nextBlock.subject || 'next subject'
          }.`,
      'default'
    );
  }, [requireAuth, showToast, syncExtensionForCycle]);

  const extendBreak = useCallback(
    (minutes = 5) => {
      if (!requireAuth()) return;
      const runtime = stateRef.current.activeCycle;
      if (!runtime || runtime.phase !== 'break') return;
      if (runtime.status !== 'running' && runtime.status !== 'paused') return;
      const config = stateRef.current.studyCycles.find((c) => c.id === runtime.cycleId);
      if (!config) return;

      const addSec = Math.max(60, Math.round(minutes * 60));
      const addMs = addSec * 1000;
      const now = Date.now();
      const nextRuntime: ActiveCycleRuntime = {
        ...runtime,
        phaseEndAtMs: runtime.status === 'running' ? runtime.phaseEndAtMs + addMs : runtime.phaseEndAtMs,
        pausedRemainingMs:
          runtime.status === 'paused' ? runtime.pausedRemainingMs + addMs : runtime.pausedRemainingMs,
        extendedSeconds: Math.min(14400, runtime.extendedSeconds + addSec),
        updatedAtMs: now,
      };
      setState((prev) => ({ ...prev, activeCycle: nextRuntime }));
      if (userRef.current) {
        saveActiveCycleRemote(userRef.current.uid, nextRuntime).catch(() => {});
      }
      if (nextRuntime.status === 'running') {
        syncExtensionForCycle(config, nextRuntime);
      }
      showToast(`Break extended by ${minutes} minutes.`, 'success');
    },
    [requireAuth, showToast, syncExtensionForCycle]
  );

  const stopCycle = useCallback(() => {
    if (!requireAuth()) return;
    setState((prev) => ({ ...prev, activeCycle: null }));
    setCycleAlert(null);
    syncCycleAlarmToExtension(null);
    if (userRef.current) {
      clearActiveCycleRemote(userRef.current.uid).catch(() => {});
    }
    showToast('Study cycle stopped.', 'default');
  }, [requireAuth, showToast]);

  const dismissCycleAlert = useCallback(() => {
    setCycleAlert(null);
  }, []);

  const snoozeCycleAlert = useCallback(
    (minutes = 5) => {
      if (!requireAuth()) return;
      const runtime = stateRef.current.activeCycle;
      const currentAlert = cycleAlert;
      const snoozeUntil = Date.now() + minutes * 60 * 1000;
      if (runtime) {
        const nextRuntime: ActiveCycleRuntime = {
          ...runtime,
          snoozeUntilMs: snoozeUntil,
          pendingSnoozeLabel: currentAlert?.title || 'Study cycle reminder',
          updatedAtMs: Date.now(),
        };
        setState((prev) => ({ ...prev, activeCycle: nextRuntime }));
        if (userRef.current) {
          saveActiveCycleRemote(userRef.current.uid, nextRuntime).catch(() => {});
        }
      }
      postToExtension('SNOOZE_CYCLE_ALARM');
      setCycleAlert(null);
      showToast(`Reminder snoozed for ${minutes} minutes.`, 'default');
    },
    [cycleAlert, requireAuth, showToast]
  );

  // Timestamp-based Focus Timer actions
  const setMode = useCallback(
    (nextMode: TimerMode) => {
      if (!requireAuth()) return;
      const cur = activeTimerRef.current;
      const next = createIdleTimerSession(
        nextMode,
        getDurationSecondsForMode(nextMode, stateRef.current.settings),
        cur.currentSubject,
        cur.taskId
      );
      commitActiveTimer(next, true);
    },
    [commitActiveTimer, requireAuth]
  );

  const completeCurrentTimer = useCallback(
    (skipped = false) => {
      const now = Date.now();
      const session = activeTimerRef.current;
      const currentSettings = stateRef.current.settings;

      // Guard against duplicate recording or notifications for the same session
      if (!skipped && (session.completedLogged || completedTimerIdsRef.current.has(session.sessionId))) {
        return;
      }

      if (session.sessionStatus === 'completed' && !skipped) {
        return;
      }

      if (!userRef.current) return;

      if (!skipped) {
        completedTimerIdsRef.current.add(session.sessionId);
        // Immediately persist completedLogged so reloads/tabs never re-log it
        const completedSnapshot = markTimerSessionCompleted(session, now);
        activeTimerRef.current = completedSnapshot;
        saveActiveTimer(completedSnapshot, userRef.current.uid);
      }

      if (currentSettings.soundEnabled && !skipped) {
        audioEngine.playChime();
      }

      if (session.sessionType === 'focus') {
        const duration = Math.max(1, Math.round(session.plannedDuration / 60));

        const completionTimestamp =
          !skipped && session.endTime > 0 && now >= session.endTime ? session.endTime : now;
        const deterministicId = `s_${session.sessionId}`;
        const alreadyRecorded = stateRef.current.sessions.some((s) => s.id === deterministicId);

        // Only genuinely completed focus sessions count toward focus minutes, streaks, or progress.
        // Skipped/cancelled/partial sessions must never be recorded as completed.
        if (!skipped && !alreadyRecorded) {
          const linkedTask = stateRef.current.tasks.find((t) => t.id === session.taskId);
          const completedDate = new Date(completionTimestamp);
          const ownerId = userRef.current.uid;
          const newSession: StudySession = {
            id: deterministicId,
            date: getLocalDateString(completedDate),
            completedAt: completedDate.toISOString(),
            subject: linkedTask?.subject ?? session.currentSubject,
            taskId: linkedTask?.id,
            taskTitle: linkedTask?.title,
            durationMinutes: duration,
            mode: 'focus',
            distractionsCaught: session.distractionsCaught,
          };
          const completionEvent = createFocusCompletionEvent(newSession, ownerId);

          setState((prev) => {
            const existingEvents = prev.completionEvents ?? [];
            return {
              ...prev,
              sessions: prev.sessions.some((s) => s.id === deterministicId)
                ? prev.sessions
                : [newSession, ...prev.sessions],
              completionEvents: existingEvents.some((e) => e.id === completionEvent.id)
                ? existingEvents
                : [completionEvent, ...existingEvents],
            };
          });

          if (userRef.current) {
            saveSessionRemote(userRef.current.uid, newSession).catch(() => {
              showToast('Session saved locally, but cloud sync failed.', 'warning');
            });
            saveCompletionEventRemote(userRef.current.uid, completionEvent).catch(() => {});
          }

          sendDeduplicatedBrowserNotification(
            `timer_done_${session.sessionId}`,
            'Focus session complete',
            `${duration} min of ${linkedTask?.subject ?? session.currentSubject} logged. Time for a break.`
          );

          showToast(`Focus session saved (${duration} min). Great work.`, 'success');
        } else if (skipped) {
          showToast('Incomplete focus session skipped — not counted toward your streak.', 'default');
        }

        const todaySessions =
          stateRef.current.sessions.filter(
            (s) => s.date === getLocalDateString() && s.mode === 'focus'
          ).length + (!skipped && !alreadyRecorded ? 1 : 0);
        const nextMode: TimerMode =
          todaySessions % Math.max(2, currentSettings.longBreakInterval) === 0
            ? 'longBreak'
            : 'shortBreak';
        const nextDurationSec = getDurationSecondsForMode(nextMode, currentSettings);

        const breakRuleEnabled = stateRef.current.rules.find((r) => r.id === 'r3')?.enabled;
        if (breakRuleEnabled && !skipped) {
          window.setTimeout(() => {
            showToast('Time to stretch, sip water, and rest your eyes.', 'default');
          }, 900);
        }

        // Never auto-start a break that would already be expired after a long sleep
        if (currentSettings.autoStartBreaks && !skipped) {
          const breakStartMs =
            session.endTime > 0 && now >= session.endTime ? session.endTime : now;
          const breakEndMs = breakStartMs + nextDurationSec * 1000;
          if (now < breakEndMs) {
            const startedBreak: ActiveTimerSession = {
              sessionId: createTimerSessionId(now),
              startTime: breakStartMs,
              plannedDuration: nextDurationSec,
              endTime: breakEndMs,
              sessionType: nextMode,
              currentSubject: session.currentSubject,
              sessionStatus: 'running',
              pausedRemainingMs: 0,
              taskId: session.taskId,
              distractionsCaught: 0,
              completedLogged: false,
              updatedAtMs: now,
            };
            commitActiveTimer(startedBreak, true);
            return;
          }
        }

        commitActiveTimer(
          createIdleTimerSession(
            nextMode,
            nextDurationSec,
            session.currentSubject,
            session.taskId,
            now
          ),
          true
        );
      } else {
        if (!skipped) {
          sendDeduplicatedBrowserNotification(
            `timer_done_${session.sessionId}`,
            'Break complete',
            'Ready for your next focus block.'
          );
          showToast('Break complete. Ready for your next focus block.', 'default');
        }
        commitActiveTimer(
          createIdleTimerSession(
            'focus',
            getDurationSecondsForMode('focus', currentSettings),
            session.currentSubject,
            session.taskId,
            now
          ),
          true
        );
      }
    },
    [commitActiveTimer, showToast]
  );

  // Authoritative timestamp evaluator for Focus Timer (display refresh + sleep/wake/reload catch-up)
  const evaluateTimerTimestamp = useCallback(() => {
    if (!userRef.current) return;
    const now = Date.now();
    setTimerNowMs(now);
    const session = activeTimerRef.current;
    if (isTimerExpired(session, now)) {
      completeCurrentTimer(false);
    }
  }, [completeCurrentTimer]);

  useEffect(() => {
    evaluateTimerTimestamp();
    const isActive = activeTimer.sessionStatus === 'running';
    const interval = isActive ? window.setInterval(evaluateTimerTimestamp, 250) : null;

    const onWake = () => {
      evaluateTimerTimestamp();
    };
    const onVisible = () => {
      if (!document.hidden) evaluateTimerTimestamp();
    };

    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', onWake);
    window.addEventListener('pageshow', onWake);
    window.addEventListener('online', onWake);

    return () => {
      if (interval !== null) window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', onWake);
      window.removeEventListener('pageshow', onWake);
      window.removeEventListener('online', onWake);
    };
  }, [
    activeTimer.endTime,
    activeTimer.sessionId,
    activeTimer.sessionStatus,
    evaluateTimerTimestamp,
  ]);

  // Real tab-switch distraction detector
  useEffect(() => {
    const onVisibilityChange = () => {
      if (!userRef.current) return;
      const detectorEnabled = stateRef.current.rules.find((r) => r.id === 'r1')?.enabled;
      const cur = activeTimerRef.current;
      if (!detectorEnabled || cur.sessionStatus !== 'running' || cur.sessionType !== 'focus') return;

      if (document.hidden) {
        hiddenAtRef.current = Date.now();
      } else if (hiddenAtRef.current !== null) {
        const awaySec = Math.max(1, Math.round((Date.now() - hiddenAtRef.current) / 1000));
        hiddenAtRef.current = null;
        if (awaySec >= 3) {
          const linkedTask = stateRef.current.tasks.find((t) => t.id === cur.taskId);
          commitActiveTimer(
            {
              ...cur,
              distractionsCaught: cur.distractionsCaught + 1,
              updatedAtMs: Date.now(),
            },
            true
          );
          setState((prev) => ({
            ...prev,
            distractionEvents: [
              {
                id: makeId('de'),
                timestamp: new Date().toISOString(),
                durationSeconds: awaySec,
                sessionTask: linkedTask?.title ?? `${cur.currentSubject} focus block`,
              },
              ...prev.distractionEvents.slice(0, 29),
            ],
          }));
          showToast(`Welcome back — you left this tab for ${awaySec}s.`, 'warning');
        }
      }
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => document.removeEventListener('visibilitychange', onVisibilityChange);
  }, [commitActiveTimer, showToast]);

  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      const exitWarnEnabled = stateRef.current.rules.find((r) => r.id === 'r2')?.enabled;
      const cur = activeTimerRef.current;
      if (exitWarnEnabled && cur.sessionStatus === 'running' && cur.sessionType === 'focus') {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, []);

  const toggleTimer = useCallback(() => {
    if (!requireAuth()) return;
    const now = Date.now();
    const cur = activeTimerRef.current;
    if (cur.sessionStatus === 'running') {
      commitActiveTimer(pauseTimerSession(cur, now), true);
    } else if (cur.sessionStatus === 'paused') {
      commitActiveTimer(resumeTimerSession(cur, now), true);
    } else {
      commitActiveTimer(startTimerSession(cur, now), true);
    }
  }, [commitActiveTimer, requireAuth]);

  const resetTimer = useCallback(() => {
    if (!requireAuth()) return;
    const cur = activeTimerRef.current;
    const next = createIdleTimerSession(
      cur.sessionType,
      getDurationSecondsForMode(cur.sessionType, stateRef.current.settings),
      cur.currentSubject,
      cur.taskId
    );
    commitActiveTimer(next, true);
  }, [commitActiveTimer, requireAuth]);

  const skipTimer = useCallback(() => {
    if (!requireAuth()) return;
    completeCurrentTimer(true);
  }, [completeCurrentTimer, requireAuth]);

  const setSelectedTaskId = useCallback(
    (taskId: string) => {
      if (!requireAuth()) return;
      const cur = activeTimerRef.current;
      const task = stateRef.current.tasks.find((t) => t.id === taskId);
      commitActiveTimer(
        {
          ...cur,
          taskId,
          currentSubject: task ? task.subject : cur.currentSubject,
          updatedAtMs: Date.now(),
        },
        true
      );
    },
    [commitActiveTimer, requireAuth]
  );

  const setSelectedSubject = useCallback(
    (subject: string) => {
      if (!requireAuth()) return;
      const cur = activeTimerRef.current;
      commitActiveTimer(
        {
          ...cur,
          currentSubject: subject.trim().slice(0, 80) || 'General',
          updatedAtMs: Date.now(),
        },
        true
      );
    },
    [commitActiveTimer, requireAuth]
  );

  const setAmbientSound = useCallback(
    (sound: AmbientSound) => {
      setAmbientSoundState(sound);
      if (sound === 'off') {
        audioEngine.stopAmbient();
      } else {
        audioEngine.startAmbient(sound, ambientVolume);
      }
    },
    [ambientVolume]
  );

  const setAmbientVolume = useCallback((vol: number) => {
    setAmbientVolumeState(vol);
    audioEngine.setVolume(vol);
  }, []);

  // Task actions
  const addTask = useCallback(
    (task: Omit<StudyTask, 'id' | 'createdAt' | 'completed'>) => {
      const currentUser = requireAuth();
      if (!currentUser) return;
      const newTask: StudyTask = {
        ...task,
        id: makeId('t'),
        completed: false,
        createdAt: getLocalDateString(),
      };
      setState((prev) => ({ ...prev, tasks: [newTask, ...prev.tasks] }));
      saveTaskRemote(currentUser.uid, newTask, true).catch(() => {
        showToast('Saved locally, but could not sync task to cloud.', 'warning');
      });
      showToast('Study task added.', 'success');
    },
    [requireAuth, showToast]
  );

  const updateTask = useCallback(
    (id: string, updates: Partial<StudyTask>) => {
      if (!requireAuth()) return;
      const target = stateRef.current.tasks.find((t) => t.id === id);
      if (!target) return;

      const completionChanged =
        updates.completed !== undefined && updates.completed !== target.completed;
      const now = new Date();
      const completedAt = completionChanged
        ? updates.completed
          ? now.toISOString()
          : undefined
        : target.completedAt;
      const completedDate = completionChanged
        ? updates.completed
          ? getLocalDateString(now)
          : undefined
        : target.completedDate;

      const updatedTask: StudyTask = {
        ...target,
        ...updates,
        completedAt,
        completedDate,
      };
      const eventId = `task_${id}`;
      const ownerId = userRef.current?.uid ?? '';
      if (!ownerId) return;
      const completionEvent =
        completionChanged && updatedTask.completed
          ? createTaskCompletionEvent(updatedTask, ownerId, completedAt, completedDate)
          : null;

      setState((prev) => {
        const existingEvents = prev.completionEvents ?? [];
        const nextEvents = completionChanged
          ? completionEvent
            ? [completionEvent, ...existingEvents.filter((e) => e.id !== eventId)]
            : existingEvents.filter((e) => e.id !== eventId)
          : existingEvents;
        return {
          ...prev,
          tasks: prev.tasks.map((t) => (t.id === id ? updatedTask : t)),
          completionEvents: nextEvents,
        };
      });

      if (userRef.current) {
        const uid = userRef.current.uid;
        saveTaskRemote(uid, updatedTask, false).catch(() => {
          showToast('Updated locally, but cloud sync failed.', 'warning');
        });
        if (completionChanged) {
          if (completionEvent) {
            saveCompletionEventRemote(uid, completionEvent).catch(() => {});
          } else {
            deleteCompletionEventRemote(uid, eventId).catch(() => {});
          }
        }
      }
      showToast('Task updated.', 'success');
    },
    [requireAuth, showToast]
  );

  const toggleTaskComplete = useCallback(
    (id: string) => {
      if (!requireAuth()) return;
      const target = stateRef.current.tasks.find((t) => t.id === id);
      if (!target) return;
      const nextCompleted = !target.completed;
      const now = new Date();
      const completedAt = nextCompleted ? now.toISOString() : undefined;
      const completedDate = nextCompleted ? getLocalDateString(now) : undefined;
      const updatedTask: StudyTask = {
        ...target,
        completed: nextCompleted,
        completedAt,
        completedDate,
      };
      const eventId = `task_${id}`;
      const ownerId = userRef.current?.uid ?? '';
      if (!ownerId) return;
      const completionEvent = nextCompleted
        ? createTaskCompletionEvent(updatedTask, ownerId, completedAt, completedDate)
        : null;

      setState((prev) => {
        const existingEvents = prev.completionEvents ?? [];
        const nextEvents = completionEvent
          ? [completionEvent, ...existingEvents.filter((e) => e.id !== eventId)]
          : existingEvents.filter((e) => e.id !== eventId);
        return {
          ...prev,
          tasks: prev.tasks.map((t) => (t.id === id ? updatedTask : t)),
          completionEvents: nextEvents,
        };
      });

      if (userRef.current) {
        const uid = userRef.current.uid;
        toggleTaskCompleteRemote(
          uid,
          id,
          nextCompleted,
          completedAt || '',
          completedDate || ''
        ).catch(() => {
          showToast('Cloud sync failed while updating task.', 'warning');
        });
        if (completionEvent) {
          saveCompletionEventRemote(uid, completionEvent).catch(() => {});
        } else {
          deleteCompletionEventRemote(uid, eventId).catch(() => {});
        }
      }
    },
    [requireAuth, showToast]
  );

  const deleteTask = useCallback(
    (id: string) => {
      if (!requireAuth()) return;
      const eventId = `task_${id}`;
      setState((prev) => ({
        ...prev,
        tasks: prev.tasks.filter((t) => t.id !== id),
        completionEvents: (prev.completionEvents ?? []).filter((e) => e.id !== eventId),
      }));
      if (activeTimerRef.current.taskId === id) {
        commitActiveTimer(
          { ...activeTimerRef.current, taskId: '', updatedAtMs: Date.now() },
          true
        );
      }
      if (userRef.current) {
        const uid = userRef.current.uid;
        deleteTaskRemote(uid, id).catch(() => {
          showToast('Cloud sync failed while deleting task.', 'warning');
        });
        deleteCompletionEventRemote(uid, eventId).catch(() => {});
      }
      showToast('Task deleted.', 'default');
    },
    [commitActiveTimer, requireAuth, showToast]
  );

  // Alarm actions
  const addAlarm = useCallback(
    (alarm: Omit<StudyAlarm, 'id'>) => {
      const currentUser = requireAuth();
      if (!currentUser) return;
      const newAlarm: StudyAlarm = { ...alarm, id: makeId('a') };
      setState((prev) => ({ ...prev, alarms: [...prev.alarms, newAlarm] }));
      saveAlarmRemote(currentUser.uid, newAlarm, true).catch(() => {
        showToast('Alarm saved locally, but cloud sync failed.', 'warning');
      });
      showToast(`Alarm set for ${alarm.time}.`, 'success');
    },
    [requireAuth, showToast]
  );

  const updateAlarm = useCallback(
    (id: string, updates: Partial<StudyAlarm>) => {
      if (!requireAuth()) return;
      let updated: StudyAlarm | null = null;
      setState((prev) => ({
        ...prev,
        alarms: prev.alarms.map((a) => {
          if (a.id === id) {
            updated = { ...a, ...updates };
            return updated;
          }
          return a;
        }),
      }));
      if (userRef.current && updated) {
        saveAlarmRemote(userRef.current.uid, updated, false).catch(() => {
          showToast('Alarm updated locally, but cloud sync failed.', 'warning');
        });
      }
      showToast('Alarm updated.', 'success');
    },
    [requireAuth, showToast]
  );

  const toggleAlarm = useCallback(
    (id: string) => {
      if (!requireAuth()) return;
      const target = stateRef.current.alarms.find((a) => a.id === id);
      if (!target) return;
      const nextEnabled = !target.enabled;
      setState((prev) => ({
        ...prev,
        alarms: prev.alarms.map((a) => (a.id === id ? { ...a, enabled: nextEnabled } : a)),
      }));
      if (userRef.current) {
        toggleAlarmRemote(userRef.current.uid, id, nextEnabled).catch(() => {
          showToast('Cloud sync failed while toggling alarm.', 'warning');
        });
      }
    },
    [requireAuth, showToast]
  );

  const deleteAlarm = useCallback(
    (id: string) => {
      if (!requireAuth()) return;
      setState((prev) => ({ ...prev, alarms: prev.alarms.filter((a) => a.id !== id) }));
      if (userRef.current) {
        deleteAlarmRemote(userRef.current.uid, id).catch(() => {
          showToast('Cloud sync failed while deleting alarm.', 'warning');
        });
      }
      showToast('Alarm deleted.', 'default');
    },
    [requireAuth, showToast]
  );

  // Session actions
  const logManualSession = useCallback(
    (subject: string, durationMinutes: number, taskTitle?: string) => {
      const currentUser = requireAuth();
      if (!currentUser) return;
      const now = new Date();
      const ownerId = currentUser.uid;
      const newSession: StudySession = {
        id: makeId('s'),
        date: getLocalDateString(now),
        completedAt: now.toISOString(),
        subject,
        taskTitle: taskTitle || `${subject} study session`,
        durationMinutes,
        mode: 'focus',
        distractionsCaught: 0,
      };
      const completionEvent = createFocusCompletionEvent(newSession, ownerId);

      setState((prev) => {
        const existingEvents = prev.completionEvents ?? [];
        return {
          ...prev,
          sessions: [newSession, ...prev.sessions],
          completionEvents: existingEvents.some((e) => e.id === completionEvent.id)
            ? existingEvents
            : [completionEvent, ...existingEvents],
        };
      });
      if (userRef.current) {
        const uid = userRef.current.uid;
        saveSessionRemote(uid, newSession).catch(() => {
          showToast('Logged locally, but cloud sync failed.', 'warning');
        });
        saveCompletionEventRemote(uid, completionEvent).catch(() => {});
      }
      showToast(`Logged ${durationMinutes} min for ${subject}.`, 'success');
    },
    [requireAuth, showToast]
  );

  const deleteSession = useCallback(
    (id: string) => {
      if (!requireAuth()) return;
      const eventId = `focus_${id}`;
      setState((prev) => ({
        ...prev,
        sessions: prev.sessions.filter((s) => s.id !== id),
        completionEvents: (prev.completionEvents ?? []).filter((e) => e.id !== eventId),
      }));
      if (userRef.current) {
        const uid = userRef.current.uid;
        deleteSessionRemote(uid, id).catch(() => {
          showToast('Cloud sync failed while deleting session.', 'warning');
        });
        deleteCompletionEventRemote(uid, eventId).catch(() => {});
      }
      showToast('Session removed.', 'default');
    },
    [requireAuth, showToast]
  );

  // Distraction actions
  const addDistraction = useCallback(
    (item: Omit<DistractionItem, 'id'>) => {
      const currentUser = requireAuth();
      if (!currentUser) return;
      const newItem: DistractionItem = { ...item, id: makeId('d') };
      setState((prev) => ({
        ...prev,
        distractions: [newItem, ...prev.distractions],
      }));
      saveDistractionRemote(currentUser.uid, newItem).catch(() => {
        showToast('Saved locally, but cloud sync failed.', 'warning');
      });
      showToast(`${item.name} added to your focus blocklist.`, 'success');
    },
    [requireAuth, showToast]
  );

  const toggleDistraction = useCallback(
    (id: string) => {
      if (!requireAuth()) return;
      const target = stateRef.current.distractions.find((d) => d.id === id);
      if (!target) return;
      const nextEnabled = !target.enabled;
      setState((prev) => ({
        ...prev,
        distractions: prev.distractions.map((d) =>
          d.id === id ? { ...d, enabled: nextEnabled } : d
        ),
      }));
      if (userRef.current) {
        toggleDistractionRemote(userRef.current.uid, id, nextEnabled).catch(() => {});
      }
    },
    [requireAuth]
  );

  const deleteDistraction = useCallback(
    (id: string) => {
      if (!requireAuth()) return;
      setState((prev) => ({
        ...prev,
        distractions: prev.distractions.filter((d) => d.id !== id),
      }));
      if (userRef.current) {
        deleteDistractionRemote(userRef.current.uid, id).catch(() => {});
      }
      showToast('Removed from blocklist.', 'default');
    },
    [requireAuth, showToast]
  );

  const toggleRule = useCallback(
    (id: string) => {
      if (!requireAuth()) return;
      setState((prev) => ({
        ...prev,
        rules: prev.rules.map((r) => (r.id === id ? { ...r, enabled: !r.enabled } : r)),
      }));
    },
    [requireAuth]
  );

  const toggleChecklistItem = useCallback(
    (id: string) => {
      if (!requireAuth()) return;
      setState((prev) => {
        const exists = prev.checklistDoneIds.includes(id);
        const nextIds = exists
          ? prev.checklistDoneIds.filter((i) => i !== id)
          : [...prev.checklistDoneIds, id];
        if (userRef.current) {
          updateUserProfileFields(userRef.current.uid, { checklistDoneIds: nextIds }).catch(() => {});
        }
        return { ...prev, checklistDoneIds: nextIds };
      });
    },
    [requireAuth]
  );

  const clearDistractionEvents = useCallback(() => {
    if (!requireAuth()) return;
    setState((prev) => ({ ...prev, distractionEvents: [] }));
    showToast('Tab-switch log cleared.', 'default');
  }, [requireAuth, showToast]);

  // Motivation actions
  const toggleSaveQuote = useCallback(
    (quoteId: string) => {
      if (!requireAuth()) return;
      setState((prev) => {
        const isSaved = prev.savedQuoteIds.includes(quoteId);
        const nextIds = isSaved
          ? prev.savedQuoteIds.filter((id) => id !== quoteId)
          : [...prev.savedQuoteIds, quoteId];
        if (userRef.current) {
          updateUserProfileFields(userRef.current.uid, { savedQuoteIds: nextIds }).catch(() => {});
        }
        return { ...prev, savedQuoteIds: nextIds };
      });
    },
    [requireAuth]
  );

  const refreshDailyQuote = useCallback(() => {
    if (!requireAuth()) return;
    setState((prev) => {
      const currentIdx = QUOTES_LIBRARY.findIndex((q) => q.id === prev.dailyQuoteId);
      const nextId = QUOTES_LIBRARY[(currentIdx + 1) % QUOTES_LIBRARY.length].id;
      if (userRef.current) {
        updateUserProfileFields(userRef.current.uid, { dailyQuoteId: nextId }).catch(() => {});
      }
      return { ...prev, dailyQuoteId: nextId };
    });
  }, [requireAuth]);

  const addGoal = useCallback(
    (goal: Omit<PersonalGoal, 'id' | 'createdAt'>) => {
      const currentUser = requireAuth();
      if (!currentUser) return;
      const newGoal: PersonalGoal = {
        ...goal,
        id: makeId('g'),
        createdAt: getLocalDateString(),
      };
      setState((prev) => ({ ...prev, goals: [newGoal, ...prev.goals] }));
      saveGoalRemote(currentUser.uid, newGoal, true).catch(() => {
        showToast('Goal saved locally, but cloud sync failed.', 'warning');
      });
      showToast('Personal goal added.', 'success');
    },
    [requireAuth, showToast]
  );

  const updateGoal = useCallback(
    (id: string, updates: Partial<PersonalGoal>) => {
      if (!requireAuth()) return;
      let nextGoal: PersonalGoal | null = null;
      setState((prev) => ({
        ...prev,
        goals: prev.goals.map((g) => {
          if (g.id === id) {
            nextGoal = { ...g, ...updates };
            return nextGoal;
          }
          return g;
        }),
      }));
      if (userRef.current && nextGoal) {
        const snapshot = nextGoal;
        const uid = userRef.current.uid;
        if (goalDebounceRef.current[id]) {
          window.clearTimeout(goalDebounceRef.current[id]);
        }
        goalDebounceRef.current[id] = window.setTimeout(() => {
          saveGoalRemote(uid, snapshot, false).catch(() => {});
        }, 1000);
      }
    },
    [requireAuth]
  );

  const deleteGoal = useCallback(
    (id: string) => {
      if (!requireAuth()) return;
      setState((prev) => ({ ...prev, goals: prev.goals.filter((g) => g.id !== id) }));
      if (userRef.current) {
        deleteGoalRemote(userRef.current.uid, id).catch(() => {});
      }
      showToast('Goal deleted.', 'default');
    },
    [requireAuth, showToast]
  );

  // Settings actions (debounced Firestore writes for sliders/text inputs)
  const updateSettings = useCallback(
    (updates: Partial<UserSettings>) => {
      if (!requireAuth()) return;
      const nextSettings = { ...stateRef.current.settings, ...updates };
      setState((prev) => ({ ...prev, settings: { ...prev.settings, ...updates } }));

      const curTimer = activeTimerRef.current;
      if (curTimer.sessionStatus === 'idle') {
        if (
          (curTimer.sessionType === 'focus' && updates.focusDuration !== undefined) ||
          (curTimer.sessionType === 'shortBreak' && updates.shortBreakDuration !== undefined) ||
          (curTimer.sessionType === 'longBreak' && updates.longBreakDuration !== undefined)
        ) {
          const nextSec = getDurationSecondsForMode(curTimer.sessionType, nextSettings);
          commitActiveTimer(
            {
              ...curTimer,
              plannedDuration: nextSec,
              pausedRemainingMs: nextSec * 1000,
              updatedAtMs: Date.now(),
            },
            true
          );
        }
      }

      if (userRef.current) {
        const uid = userRef.current.uid;
        if (settingsDebounceRef.current) {
          window.clearTimeout(settingsDebounceRef.current);
        }
        settingsDebounceRef.current = window.setTimeout(() => {
          updateUserProfileFields(uid, updates).catch(() => {});
        }, 1000);
      }
    },
    [commitActiveTimer, requireAuth]
  );

  const resetToSampleData = useCallback(() => {
    const currentUser = requireAuth();
    if (!currentUser) return;
    const fresh = createInitialState();
    const preservedSettings: UserSettings = {
      ...fresh.settings,
      name:
        stateRef.current.settings.name ||
        currentUser.displayName?.trim() ||
        'Student',
      major: stateRef.current.settings.major || '',
    };
    setState({ ...fresh, settings: preservedSettings });
    commitActiveTimer(
      createIdleTimerSession('focus', getDurationSecondsForMode('focus', preservedSettings)),
      true
    );
    audioEngine.stopAmbient();
    setAmbientSoundState('off');
    showToast('Sample study data loaded.', 'success');
  }, [commitActiveTimer, requireAuth, showToast]);

  const clearAllData = useCallback(() => {
    const currentUser = requireAuth();
    if (!currentUser) return;
    const scope = currentUser.uid;
    clearStoredState(scope);
    clearActiveTimer(scope);
    const blank = createEmptyWorkspaceState(stateRef.current.settings.name);
    setState(blank);
    commitActiveTimer(
      createIdleTimerSession('focus', getDurationSecondsForMode('focus', blank.settings)),
      false,
      scope
    );
    clearActiveTimerRemote(currentUser.uid).catch(() => {});
    showToast('Study records cleared.', 'default');
  }, [commitActiveTimer, requireAuth, showToast]);

  const today = getLocalDateString();
  const completedCyclesToday = state.sessions.filter(
    (s) => s.date === today && s.mode === 'focus'
  ).length;

  // Derived snapshot for Study Cycle UI
  const activeRuntime = state.activeCycle;
  const selectedCycleConfig =
    (activeRuntime
      ? state.studyCycles.find((c) => c.id === activeRuntime.cycleId)
      : undefined) ||
    state.studyCycles.find((c) => c.isActive) ||
    state.studyCycles[0] ||
    null;

  const cycleSchedule = selectedCycleConfig
    ? buildCycleSchedule(
        selectedCycleConfig,
        activeRuntime && activeRuntime.cycleId === selectedCycleConfig.id && activeRuntime.scheduledStartMs > 0
          ? activeRuntime.scheduledStartMs
          : undefined,
        activeRuntime && activeRuntime.cycleId === selectedCycleConfig.id
          ? activeRuntime.blockIndex
          : undefined,
        activeRuntime && activeRuntime.cycleId === selectedCycleConfig.id
          ? activeRuntime.extendedSeconds
          : 0
      )
    : [];

  const isSelectedRunning =
    Boolean(activeRuntime && selectedCycleConfig && activeRuntime.cycleId === selectedCycleConfig.id);
  const currentCycleBlock =
    isSelectedRunning && activeRuntime ? cycleSchedule[activeRuntime.blockIndex] ?? null : cycleSchedule[0] ?? null;
  const nextCycleBlock =
    isSelectedRunning && activeRuntime ? cycleSchedule[activeRuntime.blockIndex + 1] ?? null : cycleSchedule[1] ?? null;

  let cycleRemainingSeconds = currentCycleBlock?.durationSeconds ?? 0;
  let cycleProgress = 0;

  if (isSelectedRunning && activeRuntime && currentCycleBlock) {
    if (activeRuntime.status === 'scheduled') {
      cycleRemainingSeconds = Math.max(0, Math.ceil((activeRuntime.scheduledStartMs - cycleNowMs) / 1000));
      cycleProgress = 0;
    } else if (activeRuntime.status === 'paused') {
      cycleRemainingSeconds = Math.max(0, Math.ceil(activeRuntime.pausedRemainingMs / 1000));
      const total = currentCycleBlock.durationSeconds;
      cycleProgress = total > 0 ? Math.min(1, Math.max(0, 1 - cycleRemainingSeconds / total)) : 0;
    } else if (activeRuntime.status === 'completed') {
      cycleRemainingSeconds = 0;
      cycleProgress = 1;
    } else if (activeRuntime.status === 'running') {
      cycleRemainingSeconds = Math.max(0, Math.ceil((activeRuntime.phaseEndAtMs - cycleNowMs) / 1000));
      const total = currentCycleBlock.durationSeconds;
      cycleProgress = total > 0 ? Math.min(1, Math.max(0, 1 - cycleRemainingSeconds / total)) : 0;
    }
  }

  return (
    <FocusFlowContext.Provider
      value={{
        state,
        activePage,
        setActivePage,
        timer: {
          mode,
          secondsLeft,
          totalSeconds,
          isRunning,
          selectedTaskId,
          selectedSubject,
          completedCyclesToday,
          sessionDistractions,
          ambientSound,
          ambientVolume,
          setMode,
          toggleTimer,
          resetTimer,
          skipTimer,
          setSelectedTaskId,
          setSelectedSubject,
          setAmbientSound,
          setAmbientVolume,
        },
        cycle: {
          configs: state.studyCycles,
          selectedConfig: selectedCycleConfig,
          runtime: isSelectedRunning ? activeRuntime : null,
          schedule: cycleSchedule,
          currentBlock: currentCycleBlock,
          nextBlock: nextCycleBlock,
          remainingSeconds: cycleRemainingSeconds,
          progress: cycleProgress,
          alert: cycleAlert,
          extensionConnected,
          notificationPermission,
          saveConfig: saveCycleConfig,
          deleteConfig: deleteCycleConfig,
          selectConfig: selectCycleConfig,
          startCycle,
          pauseCycle,
          resumeCycle,
          skipCurrentPhase,
          extendBreak,
          stopCycle,
          dismissAlert: dismissCycleAlert,
          snoozeAlert: snoozeCycleAlert,
          enableNotifications,
          checkExtension,
        },
        strictFocus: {
          isActive: strictIsActive,
          manualActive: manualStrictActive,
          reasonLabel: strictReasonLabel,
          activeDomains: activeBlockedDomains,
          extensionConnected,
          extensionConnecting,
          extensionVersion,
          extensionStrictActive,
          extensionRuleCount,
          extensionError,
          toggleManualStrict,
          syncNow: () => pushStrictSync(true),
        },
        firebaseAuth: {
          user,
          authReady,
          syncing,
          syncError,
          signInWithGoogle,
          signUpWithEmail,
          signInWithEmail,
          sendPasswordReset,
          signOutUser,
          deleteAccount,
          seedStarterDataToCloud,
        },
        ringingAlarm,
        dismissRingingAlarm,
        snoozeRingingAlarm,
        toasts,
        showToast,
        dismissToast,
        addTask,
        updateTask,
        toggleTaskComplete,
        deleteTask,
        addAlarm,
        updateAlarm,
        toggleAlarm,
        deleteAlarm,
        logManualSession,
        deleteSession,
        addDistraction,
        toggleDistraction,
        deleteDistraction,
        toggleRule,
        toggleChecklistItem,
        clearDistractionEvents,
        toggleSaveQuote,
        refreshDailyQuote,
        addGoal,
        updateGoal,
        deleteGoal,
        updateSettings,
        resetToSampleData,
        clearAllData,
      }}
    >
      {children}
    </FocusFlowContext.Provider>
  );
}

export function useFocusFlow() {
  const ctx = useContext(FocusFlowContext);
  if (!ctx) throw new Error('useFocusFlow must be used within FocusFlowProvider');
  return ctx;
}
