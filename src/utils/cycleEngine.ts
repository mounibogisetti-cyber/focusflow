import type {
  ActiveCycleRuntime,
  CycleBlock,
  DurationUnit,
  StudyCycleConfig,
} from '../types';

export function durationToSeconds(value: number, unit: DurationUnit): number {
  const safeVal = Math.max(1, Math.round(Number(value) || 1));
  if (unit === 'hours') return safeVal * 3600;
  if (unit === 'minutes') return safeVal * 60;
  return safeVal;
}

export function formatDurationShort(value: number, unit: DurationUnit): string {
  const v = Math.max(1, Math.round(value));
  if (unit === 'hours') return `${v}h`;
  if (unit === 'minutes') return `${v}m`;
  return `${v}s`;
}

export function formatSecondsReadable(totalSeconds: number): string {
  const s = Math.max(0, Math.round(totalSeconds));
  if (s < 60) return `${s}s`;
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const remS = s % 60;
  if (h > 0 && m === 0 && remS === 0) return `${h}h`;
  if (h > 0 && remS === 0) return `${h}h ${m}m`;
  if (h > 0) return `${h}h ${m}m ${remS}s`;
  if (remS === 0) return `${m}m`;
  return `${m}m ${remS}s`;
}

export function formatCountdownHMS(totalSeconds: number): string {
  const clamped = Math.max(0, Math.ceil(totalSeconds));
  const h = Math.floor(clamped / 3600);
  const m = Math.floor((clamped % 3600) / 60);
  const s = clamped % 60;
  if (h > 0) {
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function toDateTimeLocalValue(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${y}-${m}-${d}T${hh}:${mm}`;
}

export function parseDateTimeLocalMs(value: string): number {
  if (!value || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) {
    return Date.now();
  }
  const [datePart, timePart] = value.split('T');
  const [y, mo, d] = datePart.split('-').map(Number);
  const [hh, mm] = timePart.split(':').map(Number);
  const dt = new Date(y, (mo || 1) - 1, d || 1, hh || 0, mm || 0, 0, 0);
  return dt.getTime();
}

export function formatClockMs(ms: number): string {
  return new Date(ms).toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function formatDateTimeReadable(ms: number): string {
  return new Date(ms).toLocaleString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

/**
 * Generates the ordered sequence of study & break blocks for a given StudyCycleConfig.
 * Subjects rotate in the user-defined order across `totalSessions`.
 * Breaks are inserted after every `breakFrequency` study sessions (never after the final block).
 */
export function buildCycleSchedule(
  config: StudyCycleConfig,
  baseStartMs?: number,
  activeBlockIndex?: number,
  extendedSecondsOnActiveBreak = 0
): CycleBlock[] {
  const subjects =
    config.subjects.length > 0
      ? config.subjects
      : [{ id: 'fallback', name: 'Study', color: '#7658D9' }];
  const studySec = durationToSeconds(config.studyDurationValue, config.studyDurationUnit);
  const breakSec = durationToSeconds(config.breakDurationValue, config.breakDurationUnit);
  const totalSessions = Math.max(1, Math.min(60, Math.round(config.totalSessions || 1)));
  const freq = Math.max(1, Math.min(10, Math.round(config.breakFrequency || 1)));

  let cursorMs =
    typeof baseStartMs === 'number' && baseStartMs > 0
      ? baseStartMs
      : parseDateTimeLocalMs(config.startDateTime);

  const blocks: CycleBlock[] = [];
  let blockIndex = 0;

  for (let s = 1; s <= totalSessions; s++) {
    const subj = subjects[(s - 1) % subjects.length];
    const startMs = cursorMs;
    const endMs = startMs + studySec * 1000;
    blocks.push({
      index: blockIndex,
      type: 'study',
      subject: subj.name,
      color: subj.color,
      durationSeconds: studySec,
      plannedStartMs: startMs,
      plannedEndMs: endMs,
      studySessionNumber: s,
    });
    cursorMs = endMs;
    blockIndex += 1;

    const shouldAddBreak = s < totalSessions && s % freq === 0;
    if (shouldAddBreak) {
      const extra =
        activeBlockIndex !== undefined && blockIndex === activeBlockIndex
          ? Math.max(0, extendedSecondsOnActiveBreak)
          : 0;
      const bDur = breakSec + extra;
      const bStart = cursorMs;
      const bEnd = bStart + bDur * 1000;
      blocks.push({
        index: blockIndex,
        type: 'break',
        durationSeconds: bDur,
        plannedStartMs: bStart,
        plannedEndMs: bEnd,
        studySessionNumber: s,
      });
      cursorMs = bEnd;
      blockIndex += 1;
    }
  }

  return blocks;
}

export function getCycleSummary(config: StudyCycleConfig) {
  const schedule = buildCycleSchedule(config);
  const studyBlocks = schedule.filter((b) => b.type === 'study');
  const breakBlocks = schedule.filter((b) => b.type === 'break');
  const totalStudySeconds = studyBlocks.reduce((acc, b) => acc + b.durationSeconds, 0);
  const totalBreakSeconds = breakBlocks.reduce((acc, b) => acc + b.durationSeconds, 0);
  const lastEnd = schedule[schedule.length - 1]?.plannedEndMs ?? Date.now();
  return {
    schedule,
    totalStudySeconds,
    totalBreakSeconds,
    totalSeconds: totalStudySeconds + totalBreakSeconds,
    breakCount: breakBlocks.length,
    projectedEndMs: lastEnd,
  };
}

export interface CatchUpResolution {
  nextRuntime: ActiveCycleRuntime;
  completedStudyBlocks: CycleBlock[];
  missedTransitionsCount: number;
  triggeredEvent: {
    kind: 'cycleStart' | 'studyEnd' | 'breakEnd' | 'cycleComplete' | 'missed';
    title: string;
    body: string;
    key: string;
  } | null;
  didMutate: boolean;
}

/**
 * Pure timestamp-based state resolver.
 * Never relies solely on setInterval — given the persisted ActiveCycleRuntime and current `nowMs`,
 * it advances cleanly across elapsed blocks, handles missed alarms / browser refreshes, and guarantees
 * completed study sessions are never double-counted (tracked via `loggedBlockKeys`).
 */
export function resolveCycleAtTime(
  config: StudyCycleConfig,
  runtime: ActiveCycleRuntime,
  nowMs: number
): CatchUpResolution {
  const schedule = buildCycleSchedule(
    config,
    runtime.scheduledStartMs > 0 ? runtime.scheduledStartMs : undefined,
    runtime.blockIndex,
    runtime.extendedSeconds
  );

  if (schedule.length === 0) {
    return {
      nextRuntime: { ...runtime, status: 'idle', updatedAtMs: nowMs },
      completedStudyBlocks: [],
      missedTransitionsCount: 0,
      triggeredEvent: null,
      didMutate: true,
    };
  }

  // Scheduled future cycle whose start time has arrived
  if (runtime.status === 'scheduled') {
    if (nowMs < runtime.scheduledStartMs) {
      return {
        nextRuntime: runtime,
        completedStudyBlocks: [],
        missedTransitionsCount: 0,
        triggeredEvent: null,
        didMutate: false,
      };
    }

    const firstBlock = schedule[0];
    const startedRuntime: ActiveCycleRuntime = {
      ...runtime,
      status: 'running',
      blockIndex: 0,
      phase: firstBlock.type,
      phaseStartedAtMs: runtime.scheduledStartMs,
      phaseEndAtMs: runtime.scheduledStartMs + firstBlock.durationSeconds * 1000,
      pausedRemainingMs: 0,
      extendedSeconds: 0,
      updatedAtMs: nowMs,
    };

    // Check if the start time was long enough ago that blocks already elapsed
    const cascaded = resolveCycleAtTime(config, startedRuntime, nowMs);
    if (!cascaded.didMutate) {
      return {
        nextRuntime: startedRuntime,
        completedStudyBlocks: [],
        missedTransitionsCount: 0,
        triggeredEvent: {
          kind: 'cycleStart',
          title: `Study cycle started: ${config.name}`,
          body: `First up: ${firstBlock.subject ?? 'Study'} (${formatSecondsReadable(
            firstBlock.durationSeconds
          )}).`,
          key: `${config.id}_start_${runtime.scheduledStartMs}`,
        },
        didMutate: true,
      };
    }
    return cascaded;
  }

  if (runtime.status !== 'running') {
    return {
      nextRuntime: runtime,
      completedStudyBlocks: [],
      missedTransitionsCount: 0,
      triggeredEvent: null,
      didMutate: false,
    };
  }

  // Still inside current running block
  if (nowMs < runtime.phaseEndAtMs) {
    return {
      nextRuntime: runtime,
      completedStudyBlocks: [],
      missedTransitionsCount: 0,
      triggeredEvent: null,
      didMutate: false,
    };
  }

  // Current block has ended (and possibly multiple blocks elapsed while tab was closed)
  const nextLogged = new Set(runtime.loggedBlockKeys);
  const completedStudyBlocks: CycleBlock[] = [];
  let cursorIdx = runtime.blockIndex;
  let blockEndMs = runtime.phaseEndAtMs;
  let completedStudySessions = runtime.completedStudySessions;
  let totalFocusedSeconds = runtime.totalFocusedSeconds;
  let transitions = 0;

  while (cursorIdx < schedule.length && nowMs >= blockEndMs) {
    const finished = schedule[cursorIdx];
    const logKey = `${config.id}_${finished.index}`;
    transitions += 1;

    if (finished.type === 'study' && !nextLogged.has(logKey)) {
      nextLogged.add(logKey);
      completedStudyBlocks.push(finished);
      completedStudySessions += 1;
      totalFocusedSeconds += finished.durationSeconds;
    }

    const nextIdx = cursorIdx + 1;
    if (nextIdx >= schedule.length) {
      // Entire study cycle completed!
      return {
        nextRuntime: {
          ...runtime,
          status: 'completed',
          blockIndex: schedule.length - 1,
          phase: finished.type,
          phaseEndAtMs: blockEndMs,
          pausedRemainingMs: 0,
          extendedSeconds: 0,
          completedStudySessions,
          totalFocusedSeconds,
          loggedBlockKeys: Array.from(nextLogged).slice(-80),
          snoozeUntilMs: 0,
          pendingSnoozeLabel: '',
          updatedAtMs: nowMs,
        },
        completedStudyBlocks,
        missedTransitionsCount: Math.max(0, transitions - 1),
        triggeredEvent: {
          kind: transitions > 1 ? 'missed' : 'cycleComplete',
          title: `Study cycle complete: ${config.name}`,
          body:
            transitions > 1
              ? `Caught up across ${transitions} finished blocks. Total focused: ${formatSecondsReadable(
                  totalFocusedSeconds
                )}.`
              : `You finished all ${config.totalSessions} study sessions (${formatSecondsReadable(
                  totalFocusedSeconds
                )} focused).`,
          key: `${config.id}_complete_${schedule.length}`,
        },
        didMutate: true,
      };
    }

    const nextBlock = schedule[nextIdx];
    const shouldAutoStart =
      nextBlock.type === 'break' ? config.autoStartBreak : config.autoStartNextStudy;

    // If auto-start is off for the upcoming block, pause right at its start cleanly
    if (!shouldAutoStart) {
      const notifKey = `${config.id}_end_${finished.index}_${finished.type}`;
      return {
        nextRuntime: {
          ...runtime,
          status: 'paused',
          blockIndex: nextIdx,
          phase: nextBlock.type,
          phaseStartedAtMs: nowMs,
          phaseEndAtMs: nowMs + nextBlock.durationSeconds * 1000,
          pausedRemainingMs: nextBlock.durationSeconds * 1000,
          extendedSeconds: 0,
          completedStudySessions,
          totalFocusedSeconds,
          loggedBlockKeys: Array.from(nextLogged).slice(-80),
          updatedAtMs: nowMs,
        },
        completedStudyBlocks,
        missedTransitionsCount: Math.max(0, transitions - 1),
        triggeredEvent: {
          kind: finished.type === 'study' ? 'studyEnd' : 'breakEnd',
          title:
            finished.type === 'study'
              ? `${finished.subject ?? 'Study'} session complete`
              : 'Break time finished',
          body:
            finished.type === 'study'
              ? `Ready to begin your ${formatSecondsReadable(nextBlock.durationSeconds)} break?`
              : `Ready to start ${nextBlock.subject ?? 'your next subject'}?`,
          key: notifKey,
        },
        didMutate: true,
      };
    }

    // Advance into the next block automatically
    cursorIdx = nextIdx;
    const blockStartMs = blockEndMs;
    blockEndMs = blockStartMs + nextBlock.durationSeconds * 1000;

    if (nowMs < blockEndMs) {
      const isCatchUp = transitions > 1;
      const notifKey = `${config.id}_end_${finished.index}_${finished.type}`;
      return {
        nextRuntime: {
          ...runtime,
          status: 'running',
          blockIndex: cursorIdx,
          phase: nextBlock.type,
          phaseStartedAtMs: blockStartMs,
          phaseEndAtMs: blockEndMs,
          pausedRemainingMs: 0,
          extendedSeconds: 0,
          completedStudySessions,
          totalFocusedSeconds,
          loggedBlockKeys: Array.from(nextLogged).slice(-80),
          updatedAtMs: nowMs,
        },
        completedStudyBlocks,
        missedTransitionsCount: isCatchUp ? transitions - 1 : 0,
        triggeredEvent: isCatchUp
          ? {
              kind: 'missed',
              title: `Caught up while you were away`,
              body: `Now in ${
                nextBlock.type === 'break'
                  ? `Break (${formatSecondsReadable(Math.ceil((blockEndMs - nowMs) / 1000))} left)`
                  : `${nextBlock.subject ?? 'Study'} (${formatSecondsReadable(
                      Math.ceil((blockEndMs - nowMs) / 1000)
                    )} left)`
              }.`,
              key: `${config.id}_catchup_${cursorIdx}_${Math.floor(blockStartMs / 1000)}`,
            }
          : {
              kind: finished.type === 'study' ? 'studyEnd' : 'breakEnd',
              title:
                finished.type === 'study'
                  ? `${finished.subject ?? 'Study'} complete — Break started`
                  : `Break over — Now studying ${nextBlock.subject ?? 'Next Subject'}`,
              body:
                finished.type === 'study'
                  ? `Enjoy a ${formatSecondsReadable(
                      nextBlock.durationSeconds
                    )} break. Next up: ${schedule[nextIdx + 1]?.subject ?? 'Finish'}.`
                  : `${formatSecondsReadable(nextBlock.durationSeconds)} focused session has begun.`,
              key: notifKey,
            },
        didMutate: true,
      };
    }
  }

  // Safety fallback if loop exits at end
  return {
    nextRuntime: {
      ...runtime,
      status: 'completed',
      completedStudySessions,
      totalFocusedSeconds,
      loggedBlockKeys: Array.from(nextLogged).slice(-80),
      updatedAtMs: nowMs,
    },
    completedStudyBlocks,
    missedTransitionsCount: Math.max(0, transitions - 1),
    triggeredEvent: {
      kind: 'cycleComplete',
      title: `Study cycle complete: ${config.name}`,
      body: `Total focused: ${formatSecondsReadable(totalFocusedSeconds)}.`,
      key: `${config.id}_complete_end`,
    },
    didMutate: true,
  };
}
