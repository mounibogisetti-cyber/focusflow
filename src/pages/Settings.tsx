import { useState } from 'react';
import {
  Download,
  RotateCcw,
  Trash2,
  Moon,
  Sun,
  LogIn,
  LogOut,
  Cloud,
  ShieldCheck,
  BookOpen,
  AlertTriangle,
} from 'lucide-react';
import { useFocusFlow } from '../context/FocusFlowContext';
import { STUDENT_AVATAR_URL } from '../data/initialData';
import { exportFile } from '../utils/storage';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';

export function Settings() {
  const {
    state,
    firebaseAuth,
    setActivePage,
    updateSettings,
    resetToSampleData,
    clearAllData,
    showToast,
  } = useFocusFlow();

  const [avatarError, setAvatarError] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [confirmDeleteAccount, setConfirmDeleteAccount] = useState(false);
  const [deletePhrase, setDeletePhrase] = useState('');
  const [deletingAccount, setDeletingAccount] = useState(false);

  const initials = state.settings.name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((n) => n[0]?.toUpperCase() || '')
    .join('') || 'S';

  const handleExportJson = () => {
    exportFile(
      JSON.stringify(state, null, 2),
      'focusflow-backup.json',
      'application/json'
    );
    showToast('Backup saved as focusflow-backup.json.', 'success');
  };

  return (
    <div className="max-w-3xl space-y-6 animate-page-in">
      {/* Firebase Account & Cloud Sync */}
      <section className="rounded-3xl ff-card p-6 space-y-4">
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1">
            <h2 className="font-display text-base font-semibold text-[#1E1B2E] dark:text-[#F5F3FB] flex items-center gap-2">
              <Cloud className="w-4 h-4 text-[#6D4AFF] dark:text-[#A78BFA]" />
              Account &amp; Cloud Sync
            </h2>
            <p className="text-xs text-[#645E7A] dark:text-[#9D95B5]">
              Signed in as {firebaseAuth.user?.email || firebaseAuth.user?.displayName || 'your account'}. Your tasks, alarms, sessions, goals, and blocklist sync privately to Cloud Firestore.
            </p>
          </div>
        </div>

        {firebaseAuth.syncError && (
          <p className="text-xs text-[#DC2626] bg-[#FEE2E2]/60 dark:bg-[#3A1E26] px-3.5 py-2.5 rounded-xl">
            {firebaseAuth.syncError}
          </p>
        )}

        <div className="flex flex-wrap gap-3">
          {firebaseAuth.user ? (
            <>
              <button
                type="button"
                disabled={firebaseAuth.syncing}
                onClick={() => void firebaseAuth.seedStarterDataToCloud()}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-medium text-[#5935EB] dark:text-[#C4B5FD] bg-[#F3EFFB] dark:bg-[#27213B] hover:bg-[#EAE2F8] disabled:opacity-60 transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Load Starter Data to Cloud
              </button>
              <button
                type="button"
                onClick={() => void firebaseAuth.signOutUser()}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-medium text-[#423C58] dark:text-[#CFC8E3] bg-[#F3EFFB] dark:bg-[#27213B] hover:bg-[#EAE2F8] transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign Out
              </button>
              <button
                type="button"
                disabled={firebaseAuth.syncing || deletingAccount}
                onClick={() => {
                  setDeletePhrase('');
                  setConfirmDeleteAccount(true);
                }}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-medium text-[#DC2626] bg-[#FEE2E2]/70 dark:bg-[#3A1E26] hover:bg-[#FECACA] dark:hover:bg-[#4C2631] disabled:opacity-60 transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Delete Account
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => void firebaseAuth.signInWithGoogle()}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-medium text-white bg-[#6D4AFF] hover:bg-[#5935EB] transition-colors shadow-sm shadow-[#6D4AFF]/20"
            >
              <LogIn className="w-3.5 h-3.5" />
              Sign in with Google
            </button>
          )}

          <button
            type="button"
            onClick={() => setActivePage('getting-started')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium text-[#5C5372] dark:text-[#CFC8E3] bg-[#FAF8FD] dark:bg-[#211B33] hover:bg-[#EFE9FA] transition-colors"
          >
            <BookOpen className="w-3.5 h-3.5" />
            Getting Started
          </button>
          <button
            type="button"
            onClick={() => setActivePage('privacy')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium text-[#5C5372] dark:text-[#CFC8E3] bg-[#FAF8FD] dark:bg-[#211B33] hover:bg-[#EFE9FA] transition-colors"
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            Privacy Policy
          </button>
        </div>

        {/* Inline type-to-confirm account deletion panel */}
        {confirmDeleteAccount && firebaseAuth.user && (
          <div className="mt-2 p-4 rounded-2xl bg-[#FEF2F2] dark:bg-[#2E181F] border border-[#FECACA] dark:border-[#5D2A37] space-y-3">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-[#B42318] dark:text-[#FCA5A5] mt-0.5 shrink-0" />
              <div className="space-y-1 text-xs leading-relaxed text-[#7A271A] dark:text-[#FECACA]">
                <p className="font-semibold">
                  Permanently delete your FocusFlow account and all cloud data?
                </p>
                <p>
                  This erases your profile, tasks, alarms, study cycles, focus history, goals,
                  and blocked website list from Firestore, removes your Firebase login, and
                  clears local browser and extension state. This cannot be undone.
                </p>
              </div>
            </div>
            <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
              <input
                type="text"
                value={deletePhrase}
                onChange={(e) => setDeletePhrase(e.target.value)}
                placeholder="Type DELETE to confirm"
                aria-label="Type DELETE to confirm account deletion"
                className="flex-1 px-3 py-2 rounded-xl text-xs bg-white dark:bg-[#1B1217] border border-[#F5B7B1] dark:border-[#6A3240] text-[#1E1B2E] dark:text-[#F5F3FB] outline-none focus:border-[#DC2626]"
              />
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={deletingAccount}
                  onClick={() => {
                    setConfirmDeleteAccount(false);
                    setDeletePhrase('');
                  }}
                  className="px-3.5 py-2 rounded-xl text-xs font-medium bg-white dark:bg-[#281E27] text-[#4B4263] dark:text-[#D9CFE5]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={deletePhrase.trim().toUpperCase() !== 'DELETE' || deletingAccount}
                  onClick={async () => {
                    setDeletingAccount(true);
                    const ok = await firebaseAuth.deleteAccount();
                    setDeletingAccount(false);
                    if (ok) {
                      setConfirmDeleteAccount(false);
                      setDeletePhrase('');
                    }
                  }}
                  className="px-3.5 py-2 rounded-xl text-xs font-medium bg-[#B42318] hover:bg-[#912018] text-white disabled:opacity-45"
                >
                  {deletingAccount ? 'Deleting...' : 'Confirm Delete'}
                </button>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Profile Settings */}
      <section className="rounded-3xl ff-card p-6 space-y-5">
        <div>
          <h2 className="font-display text-base font-semibold text-[#1E1B2E] dark:text-[#F5F3FB]">
            Student profile
          </h2>
          <p className="text-xs text-[#645E7A] dark:text-[#9D95B5] mt-0.5">
            Personalize your greeting and daily study goal.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4 pb-2">
          {state.settings.useAvatarImage && !avatarError ? (
            <img
              src={STUDENT_AVATAR_URL}
              alt={state.settings.name}
              referrerPolicy="no-referrer"
              onError={() => setAvatarError(true)}
              className="w-16 h-16 rounded-full object-cover bg-[#ECE6FF]"
            />
          ) : (
            <div className="w-16 h-16 rounded-full bg-[#ECE6FF] dark:bg-[#2D2548] text-[#5935EB] dark:text-[#C4B5FD] text-lg font-semibold flex items-center justify-center">
              {initials}
            </div>
          )}

          <button
            type="button"
            onClick={() => updateSettings({ useAvatarImage: !state.settings.useAvatarImage })}
            className="px-3.5 py-2 rounded-xl text-xs font-medium text-[#5935EB] dark:text-[#C4B5FD] bg-[#F3EFFB] dark:bg-[#27213B] hover:bg-[#EAE2F8] transition-colors"
          >
            {state.settings.useAvatarImage ? 'Switch to initials' : 'Use portrait avatar'}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="profile-name" className="block text-xs font-medium text-[#423C58] dark:text-[#CFC8E3] mb-1.5">
              Display name
            </label>
            <input
              id="profile-name"
              type="text"
              value={state.settings.name}
              onChange={(e) => updateSettings({ name: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-[#FAF9FD] dark:bg-[#14111E] border border-[#E2DAEF] dark:border-[#322B4A] text-[#1E1B2E] dark:text-[#F5F3FB] focus:border-[#6D4AFF] outline-none"
            />
          </div>
          <div>
            <label htmlFor="profile-major" className="block text-xs font-medium text-[#423C58] dark:text-[#CFC8E3] mb-1.5">
              Major / field of study
            </label>
            <input
              id="profile-major"
              type="text"
              value={state.settings.major}
              onChange={(e) => updateSettings({ major: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-[#FAF9FD] dark:bg-[#14111E] border border-[#E2DAEF] dark:border-[#322B4A] text-[#1E1B2E] dark:text-[#F5F3FB] focus:border-[#6D4AFF] outline-none"
            />
          </div>
        </div>

        <div>
          <label htmlFor="daily-goal" className="block text-xs font-medium text-[#423C58] dark:text-[#CFC8E3] mb-1.5">
            Daily focus goal (minutes)
          </label>
          <div className="flex items-center gap-4">
            <input
              id="daily-goal"
              type="range"
              min={30}
              max={480}
              step={15}
              value={state.settings.dailyGoalMinutes}
              onChange={(e) => updateSettings({ dailyGoalMinutes: Number(e.target.value) })}
              className="flex-1 accent-[#6D4AFF]"
            />
            <span className="font-mono text-sm font-medium tabular-nums text-[#1E1B2E] dark:text-[#F5F3FB] w-20 text-right">
              {state.settings.dailyGoalMinutes} min
            </span>
          </div>
        </div>
      </section>

      {/* Timer Preferences */}
      <section className="rounded-3xl ff-card p-6 space-y-5">
        <div>
          <h2 className="font-display text-base font-semibold text-[#1E1B2E] dark:text-[#F5F3FB]">
            Timer preferences
          </h2>
          <p className="text-xs text-[#645E7A] dark:text-[#9D95B5] mt-0.5">
            Changes apply immediately when the timer is paused or reset.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div>
            <label htmlFor="dur-focus" className="block text-xs font-medium text-[#423C58] dark:text-[#CFC8E3] mb-1.5">
              Focus (min)
            </label>
            <input
              id="dur-focus"
              type="number"
              min={5}
              max={120}
              value={state.settings.focusDuration}
              onChange={(e) =>
                updateSettings({ focusDuration: Math.max(5, Math.min(120, Number(e.target.value) || 25)) })
              }
              className="w-full px-3 py-2.5 rounded-xl text-sm bg-[#FAF9FD] dark:bg-[#14111E] border border-[#E2DAEF] dark:border-[#322B4A] text-[#1E1B2E] dark:text-[#F5F3FB] tabular-nums outline-none focus:border-[#6D4AFF]"
            />
          </div>
          <div>
            <label htmlFor="dur-short" className="block text-xs font-medium text-[#423C58] dark:text-[#CFC8E3] mb-1.5">
              Short break
            </label>
            <input
              id="dur-short"
              type="number"
              min={1}
              max={30}
              value={state.settings.shortBreakDuration}
              onChange={(e) =>
                updateSettings({
                  shortBreakDuration: Math.max(1, Math.min(30, Number(e.target.value) || 5)),
                })
              }
              className="w-full px-3 py-2.5 rounded-xl text-sm bg-[#FAF9FD] dark:bg-[#14111E] border border-[#E2DAEF] dark:border-[#322B4A] text-[#1E1B2E] dark:text-[#F5F3FB] tabular-nums outline-none focus:border-[#6D4AFF]"
            />
          </div>
          <div>
            <label htmlFor="dur-long" className="block text-xs font-medium text-[#423C58] dark:text-[#CFC8E3] mb-1.5">
              Long break
            </label>
            <input
              id="dur-long"
              type="number"
              min={5}
              max={60}
              value={state.settings.longBreakDuration}
              onChange={(e) =>
                updateSettings({
                  longBreakDuration: Math.max(5, Math.min(60, Number(e.target.value) || 15)),
                })
              }
              className="w-full px-3 py-2.5 rounded-xl text-sm bg-[#FAF9FD] dark:bg-[#14111E] border border-[#E2DAEF] dark:border-[#322B4A] text-[#1E1B2E] dark:text-[#F5F3FB] tabular-nums outline-none focus:border-[#6D4AFF]"
            />
          </div>
          <div>
            <label htmlFor="dur-cycles" className="block text-xs font-medium text-[#423C58] dark:text-[#CFC8E3] mb-1.5">
              Cycles before long
            </label>
            <input
              id="dur-cycles"
              type="number"
              min={2}
              max={8}
              value={state.settings.longBreakInterval}
              onChange={(e) =>
                updateSettings({
                  longBreakInterval: Math.max(2, Math.min(8, Number(e.target.value) || 4)),
                })
              }
              className="w-full px-3 py-2.5 rounded-xl text-sm bg-[#FAF9FD] dark:bg-[#14111E] border border-[#E2DAEF] dark:border-[#322B4A] text-[#1E1B2E] dark:text-[#F5F3FB] tabular-nums outline-none focus:border-[#6D4AFF]"
            />
          </div>
        </div>

        <div className="divide-y divide-[#F3EFFA] dark:divide-[#262039]">
          <div className="py-3 flex items-center justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-[#1E1B2E] dark:text-[#F5F3FB]">
                Auto-start breaks
              </p>
              <p className="text-xs text-[#645E7A] dark:text-[#9D95B5]">
                Begin your break timer automatically when a focus block ends.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={state.settings.autoStartBreaks}
              aria-label="Auto-start breaks"
              onClick={() => updateSettings({ autoStartBreaks: !state.settings.autoStartBreaks })}
              className={`relative w-10 h-6 rounded-full transition-colors shrink-0 ${
                state.settings.autoStartBreaks ? 'bg-[#6D4AFF]' : 'bg-[#DED7EE] dark:bg-[#31294A]'
              }`}
            >
              <span
                className={`block w-4 h-4 rounded-full bg-white shadow-sm transition-transform ${
                  state.settings.autoStartBreaks ? 'translate-x-5' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          <div className="py-3 flex items-center justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-[#1E1B2E] dark:text-[#F5F3FB]">
                Completion chime
              </p>
              <p className="text-xs text-[#645E7A] dark:text-[#9D95B5]">
                Play a gentle synthesized chord when a session completes.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={state.settings.soundEnabled}
              aria-label="Completion chime"
              onClick={() => updateSettings({ soundEnabled: !state.settings.soundEnabled })}
              className={`relative w-10 h-6 rounded-full transition-colors shrink-0 ${
                state.settings.soundEnabled ? 'bg-[#6D4AFF]' : 'bg-[#DED7EE] dark:bg-[#31294A]'
              }`}
            >
              <span
                className={`block w-4 h-4 rounded-full bg-white shadow-sm transition-transform ${
                  state.settings.soundEnabled ? 'translate-x-5' : 'translate-x-1'
                }`}
              />
            </button>
          </div>
        </div>
      </section>

      {/* Appearance */}
      <section className="rounded-3xl ff-card p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-base font-semibold text-[#1E1B2E] dark:text-[#F5F3FB]">
              Appearance
            </h2>
            <p className="text-xs text-[#645E7A] dark:text-[#9D95B5] mt-0.5">
              Choose soft daylight lavender or calm evening violet.
            </p>
          </div>
          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#F3EFFB] dark:bg-[#252038]">
            <button
              type="button"
              onClick={() => updateSettings({ darkMode: false })}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                !state.settings.darkMode
                  ? 'bg-white text-[#1E1B2E] shadow-sm'
                  : 'text-[#A49DBB] hover:text-white'
              }`}
            >
              <Sun className="w-3.5 h-3.5" />
              Light
            </button>
            <button
              type="button"
              onClick={() => updateSettings({ darkMode: true })}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                state.settings.darkMode
                  ? 'bg-[#352C52] text-[#F5F3FB] shadow-sm'
                  : 'text-[#645E7A] hover:text-[#1E1B2E]'
              }`}
            >
              <Moon className="w-3.5 h-3.5" />
              Dark
            </button>
          </div>
        </div>
      </section>

      {/* Data Management */}
      <section className="rounded-3xl ff-card p-6 space-y-4">
        <div>
          <h2 className="font-display text-base font-semibold text-[#1E1B2E] dark:text-[#F5F3FB]">
            Data management
          </h2>
          <p className="text-xs text-[#645E7A] dark:text-[#9D95B5] mt-0.5">
            Your account data syncs privately to Cloud Firestore with a scoped local cache in this browser. Export anytime before clearing or deleting.
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={handleExportJson}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-medium text-[#5935EB] dark:text-[#C4B5FD] bg-[#F3EFFB] dark:bg-[#27213B] hover:bg-[#EAE2F8] transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            Export JSON Backup
          </button>
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-medium text-[#423C58] dark:text-[#CFC8E3] bg-[#F3EFFB] dark:bg-[#27213B] hover:bg-[#EAE2F8] transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Restore Sample Data
          </button>
          <button
            type="button"
            onClick={() => setConfirmClear(true)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-medium text-[#DC2626] bg-[#FEE2E2]/70 dark:bg-[#3A1E26] hover:bg-[#FECACA] dark:hover:bg-[#4C2631] transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Clear Study Records
          </button>
        </div>
      </section>

      <ConfirmDialog
        open={confirmReset}
        onClose={() => setConfirmReset(false)}
        onConfirm={resetToSampleData}
        title="Restore sample data?"
        description="This will replace your current tasks, sessions, and goals with the initial FocusFlow sample dataset."
        confirmLabel="Restore Samples"
      />

      <ConfirmDialog
        open={confirmClear}
        onClose={() => setConfirmClear(false)}
        onConfirm={clearAllData}
        title="Clear all study records?"
        description="All tasks, completed focus sessions, distraction logs, and personal goals will be permanently removed from this browser."
        confirmLabel="Clear Everything"
        destructive
      />
    </div>
  );
}
