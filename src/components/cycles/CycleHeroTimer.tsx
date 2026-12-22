import {
  Play,
  Pause,
  SkipForward,
  Square,
  Plus,
  Coffee,
  BookOpen,
  CalendarClock,
  CheckCircle2,
} from 'lucide-react';
import { useFocusFlow } from '../../context/FocusFlowContext';
import {
  formatCountdownHMS,
  formatDateTimeReadable,
  formatSecondsReadable,
  parseDateTimeLocalMs,
} from '../../utils/cycleEngine';
import { ProgressRing } from '../ui/ProgressRing';
import { BotanicalBranch, LavenderSprig, StarCluster } from '../ui/BotanicalDecor';

interface CycleHeroTimerProps {
  onEditConfig: () => void;
}

export function CycleHeroTimer({ onEditConfig }: CycleHeroTimerProps) {
  const { cycle } = useFocusFlow();
  const {
    selectedConfig,
    runtime,
    currentBlock,
    nextBlock,
    remainingSeconds,
    progress,
    startCycle,
    pauseCycle,
    resumeCycle,
    skipCurrentPhase,
    extendBreak,
    stopCycle,
  } = cycle;

  if (!selectedConfig) {
    return (
      <section className="rounded-[28px] ff-card-lavender p-10 text-center space-y-4">
        <p className="font-journal text-3xl font-semibold text-[#282136] dark:text-[#FAF7FE]">
          Design your first study rotation
        </p>
        <p className="text-sm text-[#6E6489] dark:text-[#A49DBB] max-w-md mx-auto">
          Line up your subjects, choose study and break durations in seconds, minutes, or hours,
          and let FocusFlow transition smoothly between every block.
        </p>
        <button
          type="button"
          onClick={onEditConfig}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl text-sm font-medium ff-btn-primary"
        >
          Create Study Cycle
        </button>
      </section>
    );
  }

  const status = runtime?.status ?? 'idle';
  const isBreak = currentBlock?.type === 'break' && status !== 'scheduled' && status !== 'idle';
  const isScheduled = status === 'scheduled';
  const isRunning = status === 'running';
  const isPaused = status === 'paused';
  const isCompleted = status === 'completed';

  const configuredStartMs = parseDateTimeLocalMs(selectedConfig.startDateTime);
  const hasFutureStart = configuredStartMs > Date.now() + 10_000;

  const currentSubjectLabel = isScheduled
    ? 'Scheduled to begin'
    : isCompleted
    ? 'Rotation complete'
    : isBreak
    ? 'Rest & Recharge'
    : currentBlock?.subject ?? selectedConfig.subjects[0]?.name ?? 'Study';

  const nextLabel = isScheduled
    ? currentBlock?.subject ?? selectedConfig.subjects[0]?.name ?? 'First session'
    : isCompleted
    ? 'All sessions finished'
    : nextBlock
    ? nextBlock.type === 'break'
      ? `Break (${formatSecondsReadable(nextBlock.durationSeconds)})`
      : `${nextBlock.subject} (${formatSecondsReadable(nextBlock.durationSeconds)})`
    : 'Final block of cycle';

  return (
    <section
      className={`relative overflow-hidden rounded-[28px] p-6 sm:p-8 flex flex-col items-center text-center transition-all duration-300 border ${
        isBreak
          ? 'bg-gradient-to-br from-[#EAF7F1] via-[#F7FCF9] to-[#E6F2F6] dark:from-[#162724] dark:via-[#172122] dark:to-[#19222C] border-[#CCE8DB] dark:border-[#2C4B42] shadow-[0_18px_46px_-22px_rgba(48,130,102,0.28)]'
          : 'ff-card-lavender border-[#E6DAF5] dark:border-[#392C58]'
      }`}
    >
      {isBreak ? (
        <BotanicalBranch className="pointer-events-none absolute -bottom-2 left-4 w-28 h-12 text-[#74B89E]/45 dark:text-[#4F8F78]/35" />
      ) : (
        <LavenderSprig className="pointer-events-none absolute -bottom-5 -left-2 w-20 h-32 text-[#C2ADEB]/40 dark:text-[#664EA3]/30 rotate-[10deg]" />
      )}
      <StarCluster
        className={`pointer-events-none absolute top-5 right-5 w-14 h-10 ${
          isBreak
            ? 'text-[#7BC4AB]/60 dark:text-[#4E9E82]/45'
            : 'text-[#BFA4EE]/60 dark:text-[#6E53A8]/45'
        }`}
      />

      {/* Mode Header */}
      <div className="relative z-10 w-full flex flex-wrap items-center justify-between gap-2 mb-4">
        <div className="inline-flex items-center gap-2 text-xs font-medium">
          {isBreak ? (
            <span className="inline-flex items-center gap-1.5 text-[#2E7A5F] dark:text-[#8AD4B9]">
              <Coffee className="w-3.5 h-3.5" />
              Break Mode
            </span>
          ) : isScheduled ? (
            <span className="inline-flex items-center gap-1.5 text-[#6645D8] dark:text-[#C5B4FF]">
              <CalendarClock className="w-3.5 h-3.5" />
              Scheduled Start
            </span>
          ) : isCompleted ? (
            <span className="inline-flex items-center gap-1.5 text-[#2E7A5F] dark:text-[#8AD4B9]">
              <CheckCircle2 className="w-3.5 h-3.5" />
              Completed
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-[#5D439E] dark:text-[#C8B7FF]">
              <BookOpen className="w-3.5 h-3.5" />
              Study Mode
            </span>
          )}
          <span className="text-[#B8AAD1] dark:text-[#4F436E]" aria-hidden="true">
            ·
          </span>
          <span className="text-[#72648F] dark:text-[#A99DC4] tabular-nums">
            Session {Math.min(selectedConfig.totalSessions, runtime ? (currentBlock?.studySessionNumber ?? 1) : 1)} of{' '}
            {selectedConfig.totalSessions}
          </span>
        </div>

        <button
          type="button"
          onClick={onEditConfig}
          className="text-xs font-medium text-[#6B51C7] dark:text-[#C5B4FF] hover:text-[#4E33B3] transition-colors"
        >
          Edit rotation
        </button>
      </div>

      {/* Title */}
      <h2 className="relative z-10 font-journal text-[32px] sm:text-[36px] leading-tight font-semibold text-[#282136] dark:text-[#FAF7FE]">
        {selectedConfig.name}
      </h2>

      {/* Large Circular Countdown Timer */}
      <div className="relative z-10 my-6">
        <ProgressRing
          progress={progress}
          size={268}
          strokeWidth={12}
          showOrbitRing
          progressColor={isBreak ? '#3E9A7A' : '#6645D8'}
          gradientMidColor={isBreak ? '#6EC3A5' : '#9B7BF2'}
          gradientEndColor={isBreak ? '#BFE8D8' : '#E9B9D8'}
        >
          <span
            className={`text-[11px] font-medium tracking-[0.08em] uppercase ${
              isBreak
                ? 'text-[#398268] dark:text-[#8AD4B9]'
                : 'text-[#7F6BA8] dark:text-[#B4A3DB]'
            }`}
          >
            {isScheduled
              ? 'Starts in'
              : isCompleted
              ? 'Done'
              : isBreak
              ? 'Break Time'
              : 'Studying'}
          </span>
          <span className="mt-1 font-mono text-[46px] sm:text-[50px] leading-none font-semibold tabular-nums tracking-tight text-[#282136] dark:text-[#FAF7FE]">
            {formatCountdownHMS(remainingSeconds)}
          </span>
          <span className="mt-2 font-journal italic text-[17px] text-[#6B5A91] dark:text-[#B8A7DC] max-w-[180px] truncate">
            {currentSubjectLabel}
          </span>
        </ProgressRing>
      </div>

      {/* Current & Next Subject Readout */}
      <div className="relative z-10 w-full max-w-[440px] grid grid-cols-1 sm:grid-cols-2 gap-3 mb-6 text-left">
        <div className="px-4 py-3 rounded-2xl bg-white/80 dark:bg-[#231B38]/80 border border-[#EAE0F7] dark:border-[#392E59]">
          <p className="text-[10.5px] font-medium uppercase tracking-[0.08em] text-[#8E7EAD] dark:text-[#A497C4]">
            Current
          </p>
          <p className="mt-0.5 text-sm font-semibold text-[#282136] dark:text-[#F6F4FB] truncate flex items-center gap-2">
            {!isBreak && !isScheduled && !isCompleted && currentBlock?.color && (
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{ backgroundColor: currentBlock.color }}
              />
            )}
            <span className="truncate">{currentSubjectLabel}</span>
          </p>
        </div>

        <div className="px-4 py-3 rounded-2xl bg-white/80 dark:bg-[#231B38]/80 border border-[#EAE0F7] dark:border-[#392E59]">
          <p className="text-[10.5px] font-medium uppercase tracking-[0.08em] text-[#8E7EAD] dark:text-[#A497C4]">
            Next up
          </p>
          <p className="mt-0.5 text-sm font-medium text-[#463761] dark:text-[#DFD6F2] truncate">
            {nextLabel}
          </p>
        </div>
      </div>

      {/* Primary Controls */}
      <div className="relative z-10 flex flex-wrap items-center justify-center gap-2.5">
        {status === 'idle' || status === 'completed' ? (
          <>
            <button
              type="button"
              onClick={() => startCycle(selectedConfig.id, true)}
              className="inline-flex items-center gap-2 h-11 px-7 rounded-2xl text-sm font-semibold ff-btn-primary"
            >
              <Play className="w-4 h-4 ml-0.5" />
              {status === 'completed' ? 'Restart Cycle' : 'Start Now'}
            </button>
            {hasFutureStart && (
              <button
                type="button"
                onClick={() => startCycle(selectedConfig.id, false)}
                className="inline-flex items-center gap-2 h-11 px-5 rounded-2xl text-xs font-medium ff-btn-soft"
              >
                <CalendarClock className="w-4 h-4" />
                Schedule for {formatDateTimeReadable(configuredStartMs)}
              </button>
            )}
          </>
        ) : (
          <>
            {isRunning && (
              <button
                type="button"
                onClick={pauseCycle}
                className="inline-flex items-center gap-2 h-11 px-6 rounded-2xl text-sm font-semibold ff-btn-primary"
              >
                <Pause className="w-4 h-4" />
                Pause Cycle
              </button>
            )}

            {isPaused && (
              <button
                type="button"
                onClick={resumeCycle}
                className="inline-flex items-center gap-2 h-11 px-6 rounded-2xl text-sm font-semibold ff-btn-primary"
              >
                <Play className="w-4 h-4 ml-0.5" />
                Resume Cycle
              </button>
            )}

            {isScheduled && (
              <button
                type="button"
                onClick={() => startCycle(selectedConfig.id, true)}
                className="inline-flex items-center gap-2 h-11 px-6 rounded-2xl text-sm font-semibold ff-btn-primary"
              >
                <Play className="w-4 h-4 ml-0.5" />
                Start Early
              </button>
            )}

            {!isScheduled && (
              <button
                type="button"
                onClick={skipCurrentPhase}
                className="inline-flex items-center gap-1.5 h-11 px-4 rounded-2xl text-xs font-medium ff-btn-soft"
              >
                <SkipForward className="w-4 h-4" />
                {isBreak ? 'Skip Break' : 'Skip Subject'}
              </button>
            )}

            {isBreak && (
              <button
                type="button"
                onClick={() => extendBreak(5)}
                className="inline-flex items-center gap-1.5 h-11 px-4 rounded-2xl text-xs font-medium bg-[#DCF3E9] dark:bg-[#223F37] text-[#266B53] dark:text-[#9BE0C7] hover:bg-[#CDECE0] transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                Extend 5m
              </button>
            )}

            <button
              type="button"
              onClick={stopCycle}
              aria-label="Stop entire study cycle"
              className="inline-flex items-center gap-1.5 h-11 px-4 rounded-2xl text-xs font-medium bg-white/80 dark:bg-[#2B2246] border border-[#E7DCF7] dark:border-[#3F3263] text-[#9A4058] dark:text-[#F4A6BA] hover:bg-[#FDF2F5] dark:hover:bg-[#3A2232] transition-colors"
            >
              <Square className="w-3.5 h-3.5" />
              Stop Cycle
            </button>
          </>
        )}
      </div>

      {/* Footer Live Stats */}
      <div className="relative z-10 mt-6 pt-4 border-t border-[#E9DEF6]/80 dark:border-[#342950] w-full max-w-[440px] flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs text-[#7B6D9A] dark:text-[#A699C5] tabular-nums">
        <span>
          Completed: <strong className="text-[#282136] dark:text-[#FAF7FE]">{runtime?.completedStudySessions ?? 0}</strong> /{' '}
          {selectedConfig.totalSessions}
        </span>
        <span aria-hidden="true">·</span>
        <span>
          Focused:{' '}
          <strong className="text-[#282136] dark:text-[#FAF7FE]">
            {formatSecondsReadable(runtime?.totalFocusedSeconds ?? 0)}
          </strong>
        </span>
        {runtime && runtime.extendedSeconds > 0 && (
          <>
            <span aria-hidden="true">·</span>
            <span className="text-[#2E7A5F] dark:text-[#8AD4B9]">
              +{formatSecondsReadable(runtime.extendedSeconds)} break added
            </span>
          </>
        )}
      </div>
    </section>
  );
}
