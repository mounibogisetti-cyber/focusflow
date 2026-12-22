import { Check, Coffee, BookOpen } from 'lucide-react';
import { useFocusFlow } from '../../context/FocusFlowContext';
import { formatClockMs, formatSecondsReadable } from '../../utils/cycleEngine';

export function CycleTimeline() {
  const { cycle } = useFocusFlow();
  const { selectedConfig, runtime, schedule } = cycle;

  if (!selectedConfig || schedule.length === 0) {
    return null;
  }

  const activeIdx = runtime?.blockIndex ?? -1;
  const status = runtime?.status ?? 'idle';

  return (
    <article className="rounded-[28px] ff-card p-6">
      <div className="flex items-baseline justify-between gap-2 pb-4 border-b border-[#F2EBF9] dark:border-[#2C2444]">
        <div>
          <h3 className="font-journal text-[24px] leading-none font-semibold text-[#282136] dark:text-[#F7F4FD]">
            Session Timeline
          </h3>
          <p className="text-xs text-[#7D7296] dark:text-[#9D95B5] mt-1 tabular-nums">
            {schedule.length} scheduled blocks · projected finish{' '}
            {formatClockMs(schedule[schedule.length - 1].plannedEndMs)}
          </p>
        </div>
      </div>

      <ol className="mt-4 max-h-[520px] overflow-y-auto pr-1 space-y-0">
        {schedule.map((block, idx) => {
          const isLast = idx === schedule.length - 1;
          const isCompleted =
            status === 'completed' || (runtime !== null && idx < activeIdx && status !== 'scheduled');
          const isActive =
            runtime !== null &&
            (status === 'running' || status === 'paused') &&
            idx === activeIdx;
          const isNext =
            runtime !== null &&
            (status === 'running' || status === 'paused') &&
            idx === activeIdx + 1;
          const isBreak = block.type === 'break';
          const nodeColor = isBreak ? '#4E9E82' : block.color || '#7658D9';

          return (
            <li key={block.index} className="relative flex gap-3 pb-4 last:pb-0">
              {/* Time Range */}
              <div className="w-[62px] pt-1 text-right shrink-0">
                <span className="font-mono text-[10.5px] tabular-nums text-[#84799C] dark:text-[#9D95B5] block leading-tight">
                  {formatClockMs(block.plannedStartMs)}
                </span>
                <span className="font-mono text-[9.5px] tabular-nums text-[#AEA3C4] dark:text-[#746C8C] block leading-tight mt-0.5">
                  {formatClockMs(block.plannedEndMs)}
                </span>
              </div>

              {/* Timeline Node + Stem */}
              <div className="relative flex flex-col items-center shrink-0 pt-1">
                <span
                  className={`relative z-10 w-[22px] h-[22px] rounded-full flex items-center justify-center transition-all ${
                    isActive ? 'ring-4 ring-[#EAE0FA] dark:ring-[#3A2D5C] scale-105' : ''
                  }`}
                  style={{
                    backgroundColor: isCompleted || isActive ? nodeColor : 'transparent',
                    border: `1.8px solid ${nodeColor}`,
                    color: isCompleted || isActive ? '#FFFFFF' : nodeColor,
                  }}
                >
                  {isCompleted ? (
                    <Check className="w-3 h-3" strokeWidth={2.8} />
                  ) : isBreak ? (
                    <Coffee className="w-2.5 h-2.5" />
                  ) : (
                    <BookOpen className="w-2.5 h-2.5" />
                  )}
                </span>
                {!isLast && (
                  <span
                    aria-hidden="true"
                    className={`w-[1.5px] flex-1 mt-1 ${
                      isCompleted
                        ? 'bg-[#BBA6E8] dark:bg-[#5F4C8E]'
                        : 'bg-[#EBE2F6] dark:bg-[#31284B]'
                    }`}
                  />
                )}
              </div>

              {/* Block Details */}
              <div
                className={`flex-1 min-w-0 rounded-2xl px-3.5 py-2.5 transition-colors ${
                  isActive
                    ? isBreak
                      ? 'bg-[#EBF7F2] dark:bg-[#1B312B] border border-[#C6E6D8] dark:border-[#2C5247]'
                      : 'bg-[#F3ECFC] dark:bg-[#292043] border border-[#DFD2F6] dark:border-[#41326A]'
                    : 'bg-transparent'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <p
                    className={`text-[13.5px] font-medium truncate ${
                      isCompleted
                        ? 'line-through text-[#9A90B0] dark:text-[#6E6786]'
                        : isBreak
                        ? 'text-[#2E7A5F] dark:text-[#8AD4B9]'
                        : 'text-[#282136] dark:text-[#F5F2FB]'
                    }`}
                  >
                    {isBreak ? 'Scheduled Break' : block.subject}
                  </p>
                  <span className="font-mono text-[11px] font-medium tabular-nums text-[#6E6489] dark:text-[#A49DBB] shrink-0">
                    {formatSecondsReadable(block.durationSeconds)}
                  </span>
                </div>
                <p className="mt-0.5 text-[11px] text-[#84799C] dark:text-[#9A91B4]">
                  {isBreak ? 'Rest & stretch' : `Study session ${block.studySessionNumber}`}
                  <span className="mx-1.5" aria-hidden="true">
                    ·
                  </span>
                  <span
                    className={
                      isActive
                        ? 'font-medium text-[#5538B8] dark:text-[#C8B7FF]'
                        : ''
                    }
                  >
                    {isCompleted
                      ? 'Completed'
                      : isActive
                      ? status === 'paused'
                        ? 'Paused'
                        : 'In progress'
                      : isNext
                      ? 'Next up'
                      : 'Upcoming'}
                  </span>
                </p>
              </div>
            </li>
          );
        })}
      </ol>
    </article>
  );
}
