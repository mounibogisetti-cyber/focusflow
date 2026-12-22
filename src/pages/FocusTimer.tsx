import {
  Play,
  Pause,
  RotateCcw,
  SkipForward,
  Volume2,
  VolumeX,
  CheckCircle2,
  ShieldAlert,
} from 'lucide-react';
import { useFocusFlow } from '../context/FocusFlowContext';
import type { AmbientSound, TimerMode } from '../types';
import { FOCUS_CHECKLIST_ITEMS, SUBJECTS } from '../data/initialData';
import { formatTimeDisplay, getLocalDateString } from '../utils/date';
import { ProgressRing } from '../components/ui/ProgressRing';
import { LavenderSprig, StarCluster } from '../components/ui/BotanicalDecor';

const MODE_OPTIONS: { id: TimerMode; label: string }[] = [
  { id: 'focus', label: 'Focus' },
  { id: 'shortBreak', label: 'Short Break' },
  { id: 'longBreak', label: 'Long Break' },
];

const SOUND_OPTIONS: { id: AmbientSound; label: string }[] = [
  { id: 'off', label: 'Quiet' },
  { id: 'rain', label: 'Soft Rain' },
  { id: 'brown', label: 'Deep Noise' },
  { id: 'breeze', label: 'Gentle Breeze' },
];

export function FocusTimer() {
  const { state, timer, setActivePage } = useFocusFlow();

  const today = getLocalDateString();
  const activeTasks = state.tasks.filter((t) => !t.completed);
  const todaySessions = state.sessions
    .filter((s) => s.date === today && s.mode === 'focus')
    .slice(0, 6);

  const progress =
    timer.totalSeconds > 0 ? 1 - timer.secondsLeft / timer.totalSeconds : 0;

  const readinessRule = state.rules.find((r) => r.id === 'r4')?.enabled;
  const checklistCount = state.checklistDoneIds.length;

  return (
    <div className="space-y-6 animate-page-in">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Main Timer Canvas */}
        <section className="lg:col-span-7 relative overflow-hidden rounded-[28px] ff-card-lavender p-6 sm:p-10 flex flex-col items-center">
          <LavenderSprig
            className="pointer-events-none absolute -left-3 bottom-6 w-20 h-32 text-[#8E71DC]/40 dark:text-[#A991F2]/25 -rotate-12"
          />
          <StarCluster
            className="pointer-events-none absolute right-5 top-5 w-14 h-14 text-[#A888EC]/60 dark:text-[#B9A4F5]/40"
          />

          {/* Mode Switcher */}
          <div
            role="tablist"
            aria-label="Timer mode"
            className="relative z-10 inline-flex items-center gap-1 p-1 rounded-2xl bg-white/80 dark:bg-[#252038]/85 shadow-sm shadow-[#7658D9]/5"
          >
            {MODE_OPTIONS.map((opt) => {
              const active = timer.mode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => timer.setMode(opt.id)}
                  className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-medium transition-all duration-150 whitespace-nowrap ${
                    active
                      ? 'bg-[#7658D9] text-white shadow-sm shadow-[#7658D9]/25'
                      : 'text-[#6E6685] dark:text-[#A49DBB] hover:text-[#221D35] dark:hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          {/* Large Progress Ring */}
          <div className="relative z-10 my-9">
            <ProgressRing
              progress={progress}
              size={280}
              strokeWidth={12}
              showOrbitRing
              progressColor={timer.mode === 'focus' ? '#6645D8' : '#4E9E82'}
              gradientMidColor={timer.mode === 'focus' ? '#9B7BF2' : '#7BC4AB'}
              gradientEndColor={timer.mode === 'focus' ? '#E9B9D8' : '#C2E8DA'}
            >
              <span className="font-mono text-5xl sm:text-[54px] font-semibold tabular-nums tracking-tight text-[#251D3D] dark:text-[#F6F4FB]">
                {formatTimeDisplay(timer.secondsLeft)}
              </span>
              <span className="font-journal italic mt-1.5 text-lg text-[#6A5E8A] dark:text-[#B4A8D1]">
                {timer.isRunning
                  ? timer.mode === 'focus'
                    ? 'Stay gently focused'
                    : 'Rest your mind'
                  : timer.secondsLeft === timer.totalSeconds
                  ? 'Ready to begin'
                  : 'Paused'}
              </span>
            </ProgressRing>
          </div>

          {/* Primary Controls */}
          <div className="relative z-10 flex items-center gap-3">
            <button
              type="button"
              onClick={timer.resetTimer}
              aria-label="Reset timer"
              className="w-12 h-12 rounded-2xl ff-btn-soft flex items-center justify-center"
            >
              <RotateCcw className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={timer.toggleTimer}
              className="inline-flex items-center justify-center gap-2.5 px-8 h-12 rounded-2xl text-sm font-semibold ff-btn-primary min-w-[168px]"
            >
              {timer.isRunning ? (
                <>
                  <Pause className="w-4 h-4" />
                  Pause
                </>
              ) : (
                <>
                  <Play className="w-4 h-4" />
                  {timer.secondsLeft === timer.totalSeconds ? 'Begin Focus' : 'Resume'}
                </>
              )}
            </button>

            <button
              type="button"
              onClick={timer.skipTimer}
              aria-label="Finish and switch mode"
              title="Complete & switch mode"
              className="w-12 h-12 rounded-2xl ff-btn-soft flex items-center justify-center"
            >
              <SkipForward className="w-5 h-5" />
            </button>
          </div>

          {/* Cycle Indicator Dots */}
          <div className="relative z-10 mt-8 flex items-center gap-3 text-xs text-[#6E6489] dark:text-[#9D95B5]">
            <div className="flex items-center gap-1.5" aria-hidden="true">
              {Array.from({ length: Math.max(2, state.settings.longBreakInterval) }, (_, idx) => {
                const filled =
                  idx < timer.completedCyclesToday % Math.max(2, state.settings.longBreakInterval);
                return (
                  <span
                    key={idx}
                    className={`w-2.5 h-2.5 rounded-full transition-colors ${
                      filled ? 'bg-[#7658D9]' : 'bg-[#E2D6F5] dark:bg-[#2F2845]'
                    }`}
                  />
                );
              })}
            </div>
            <span className="tabular-nums">
              {timer.completedCyclesToday} completed today
            </span>
          </div>
        </section>

        {/* Side Controls Column */}
        <div className="lg:col-span-5 space-y-5">
          {/* Task & Subject Focus Binding */}
          <section className="rounded-[26px] ff-card p-6 space-y-4">
            <h3 className="font-journal text-[22px] font-semibold leading-tight text-[#251D3D] dark:text-[#F5F3FB]">
              Current focus target
            </h3>

            <div>
              <label htmlFor="focus-task" className="block text-xs font-medium text-[#645E7A] dark:text-[#9D95B5] mb-1.5">
                Linked study task
              </label>
              <select
                id="focus-task"
                value={timer.selectedTaskId}
                onChange={(e) => timer.setSelectedTaskId(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-[#FAF9FD] dark:bg-[#14111E] border border-[#E2DAEF] dark:border-[#322B4A] text-[#1E1B2E] dark:text-[#F5F3FB] focus:border-[#6D4AFF] outline-none"
              >
                <option value="">Free study session (no specific task)</option>
                {activeTasks.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.title} ({t.subject})
                  </option>
                ))}
              </select>
            </div>

            {!timer.selectedTaskId && (
              <div>
                <label htmlFor="focus-subject" className="block text-xs font-medium text-[#645E7A] dark:text-[#9D95B5] mb-1.5">
                  Subject
                </label>
                <select
                  id="focus-subject"
                  value={timer.selectedSubject}
                  onChange={(e) => timer.setSelectedSubject(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-[#FAF9FD] dark:bg-[#14111E] border border-[#E2DAEF] dark:border-[#322B4A] text-[#1E1B2E] dark:text-[#F5F3FB] focus:border-[#6D4AFF] outline-none"
                >
                  {SUBJECTS.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="pt-2 flex items-center justify-between text-xs text-[#645E7A] dark:text-[#9D95B5]">
              <span>Distractions caught this session</span>
              <span className="font-mono font-semibold tabular-nums text-[#1E1B2E] dark:text-[#F5F3FB]">
                {timer.sessionDistractions}
              </span>
            </div>

            {readinessRule && (
              <button
                type="button"
                onClick={() => setActivePage('distractions')}
                className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-[#F3EFFB] dark:bg-[#252038] text-xs text-[#423C58] dark:text-[#D1CBE3] hover:bg-[#EAE2F8] transition-colors"
              >
                <span className="inline-flex items-center gap-2">
                  <ShieldAlert className="w-3.5 h-3.5 text-[#6D4AFF]" />
                  Environment checklist
                </span>
                <span className="font-mono tabular-nums font-medium">
                  {checklistCount}/{FOCUS_CHECKLIST_ITEMS.length}
                </span>
              </button>
            )}
          </section>

          {/* Ambient Sound Mixer (Web Audio API) */}
          <section className="rounded-[26px] ff-card p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-journal text-[22px] font-semibold leading-tight text-[#251D3D] dark:text-[#F5F3FB]">
                Ambient sound
              </h3>
              {timer.ambientSound === 'off' ? (
                <VolumeX className="w-4 h-4 text-[#8E87A5]" />
              ) : (
                <Volume2 className="w-4 h-4 text-[#6D4AFF] dark:text-[#A78BFA]" />
              )}
            </div>

            <div className="grid grid-cols-2 gap-2">
              {SOUND_OPTIONS.map((opt) => {
                const active = timer.ambientSound === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => timer.setAmbientSound(opt.id)}
                    className={`px-3 py-2 rounded-xl text-xs font-medium transition-colors ${
                      active
                        ? 'bg-[#6D4AFF] text-white'
                        : 'bg-[#F3EFFB] dark:bg-[#262039] text-[#423C58] dark:text-[#CFC8E3] hover:bg-[#EAE2F8] dark:hover:bg-[#31294A]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            {timer.ambientSound !== 'off' && (
              <div className="pt-1">
                <div className="flex items-center justify-between text-xs text-[#645E7A] dark:text-[#9D95B5] mb-1.5">
                  <span>Volume</span>
                  <span className="font-mono tabular-nums">
                    {Math.round((timer.ambientVolume / 0.6) * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0.02}
                  max={0.6}
                  step={0.02}
                  value={timer.ambientVolume}
                  onChange={(e) => timer.setAmbientVolume(Number(e.target.value))}
                  aria-label="Ambient sound volume"
                  className="w-full accent-[#6D4AFF]"
                />
              </div>
            )}
          </section>

          {/* Today's Completed Focus Sessions */}
          <section className="rounded-[26px] ff-card p-6">
            <h3 className="font-journal text-[22px] font-semibold leading-tight text-[#251D3D] dark:text-[#F5F3FB] mb-3">
              Completed today
            </h3>
            {todaySessions.length === 0 ? (
              <p className="text-xs text-[#645E7A] dark:text-[#9D95B5]">
                Finished focus blocks will appear here automatically.
              </p>
            ) : (
              <ul className="divide-y divide-[#F3EFFA] dark:divide-[#262039]">
                {todaySessions.map((session) => (
                  <li key={session.id} className="py-2.5 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <CheckCircle2 className="w-4 h-4 text-[#6D4AFF] dark:text-[#A78BFA] shrink-0" />
                      <div className="min-w-0">
                        <p className="text-sm text-[#1E1B2E] dark:text-[#F5F3FB] truncate">
                          {session.taskTitle || session.subject}
                        </p>
                        <p className="text-xs text-[#645E7A] dark:text-[#9D95B5]">
                          {session.subject}
                        </p>
                      </div>
                    </div>
                    <span className="font-mono text-xs font-medium tabular-nums text-[#423C58] dark:text-[#CFC8E3] shrink-0">
                      {session.durationMinutes} min
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
