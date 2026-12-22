import React, { useMemo, useState } from 'react';
import { Download, Plus, Trash2 } from 'lucide-react';
import { useFocusFlow } from '../context/FocusFlowContext';
import { SUBJECTS, SUBJECT_COLORS } from '../data/initialData';
import {
  formatMinutesToHours,
  formatShortDate,
  formatWeekdayShort,
  getLocalDateString,
  getOffsetDateString,
} from '../utils/date';
import {
  calculateCompletionStreak,
  calculatePeriodProgress,
  getQualifyingStudyDates,
  resolveSessionLocalDate,
} from '../utils/progressEngine';
import { exportFile } from '../utils/storage';
import { Modal } from '../components/ui/Modal';

type RangeOption = '7d' | '14d' | 'all';

export function ProgressAnalytics() {
  const { state, firebaseAuth, logManualSession, deleteSession, showToast } = useFocusFlow();
  const [range, setRange] = useState<RangeOption>('7d');
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [logOpen, setLogOpen] = useState(false);
  const [logSubject, setLogSubject] = useState(SUBJECTS[0]);
  const [logMinutes, setLogMinutes] = useState(30);
  const [logTitle, setLogTitle] = useState('');

  const ownerId = firebaseAuth.user?.uid || '';
  const today = getLocalDateString();

  const focusSessions = useMemo(
    () => state.sessions.filter((s) => s.mode === 'focus' && s.durationMinutes > 0),
    [state.sessions]
  );

  const rangeStart = useMemo(() => {
    if (range === '7d') return getOffsetDateString(-6);
    if (range === '14d') return getOffsetDateString(-13);
    return '0000-01-01';
  }, [range]);

  const filteredSessions = useMemo(
    () =>
      focusSessions.filter((s) => {
        const localDate = resolveSessionLocalDate(s);
        return Boolean(localDate && localDate >= rangeStart);
      }),
    [focusSessions, rangeStart]
  );

  const totalMinutes = filteredSessions.reduce((acc, s) => acc + s.durationMinutes, 0);
  const avgMinutes =
    filteredSessions.length > 0 ? Math.round(totalMinutes / filteredSessions.length) : 0;

  const periodProgress = useMemo(
    () =>
      range === 'all'
        ? null
        : calculatePeriodProgress(
            state.completionEvents,
            state.sessions,
            state.tasks,
            range === '14d' ? 14 : 7,
            today,
            ownerId
          ),
    [ownerId, range, state.completionEvents, state.sessions, state.tasks, today]
  );

  const completedTasks =
    range === 'all'
      ? state.tasks.filter((t) => t.completed).length
      : periodProgress?.tasksCompletedInPeriod ?? 0;

  const { current: currentStreak, best: bestStreak } = useMemo(() => {
    const studyDates = getQualifyingStudyDates(
      state.completionEvents,
      state.sessions,
      state.tasks,
      ownerId
    );
    return calculateCompletionStreak(studyDates, today);
  }, [ownerId, state.completionEvents, state.sessions, state.tasks, today]);

  // Build daily bars
  const chartDays = useMemo(() => {
    const numDays = range === '14d' ? 14 : 7;
    return Array.from({ length: numDays }, (_, i) => {
      const date = getOffsetDateString(i - (numDays - 1));
      const daySessions = focusSessions.filter((s) => resolveSessionLocalDate(s) === date);
      const minutes = daySessions.reduce((acc, s) => acc + s.durationMinutes, 0);
      return {
        date,
        label: range === '14d' ? date.slice(8) : formatWeekdayShort(date),
        minutes,
        count: daySessions.length,
      };
    });
  }, [focusSessions, range]);

  const maxMinutes = Math.max(60, ...chartDays.map((d) => d.minutes));

  // Subject breakdown
  const subjectBreakdown = useMemo(() => {
    const map = new Map<string, number>();
    for (const s of filteredSessions) {
      map.set(s.subject, (map.get(s.subject) || 0) + s.durationMinutes);
    }
    return Array.from(map.entries())
      .map(([subject, minutes]) => ({
        subject,
        minutes,
        share: totalMinutes > 0 ? Math.round((minutes / totalMinutes) * 100) : 0,
      }))
      .sort((a, b) => b.minutes - a.minutes);
  }, [filteredSessions, totalMinutes]);

  const handleExportCsv = () => {
    if (filteredSessions.length === 0) {
      showToast('No sessions to export for this range.', 'warning');
      return;
    }
    const header = 'Date,Subject,Task,Duration (min),Distractions Caught';
    const rows = filteredSessions.map(
      (s) =>
        `${s.date},"${(s.subject || '').replace(/"/g, '""')}","${(s.taskTitle || '').replace(/"/g, '""')}",${s.durationMinutes},${s.distractionsCaught}`
    );
    exportFile([header, ...rows].join('\n'), `focusflow-sessions-${range}.csv`, 'text/csv;charset=utf-8');
    showToast('Analytics exported as CSV.', 'success');
  };

  const handleLogSession = (e: React.FormEvent) => {
    e.preventDefault();
    const mins = Math.max(5, Math.min(360, Number(logMinutes) || 25));
    logManualSession(logSubject, mins, logTitle.trim() || undefined);
    setLogTitle('');
    setLogMinutes(30);
    setLogOpen(false);
  };

  const displayedHistory = selectedDay
    ? filteredSessions.filter((s) => s.date === selectedDay)
    : filteredSessions.slice(0, 12);

  return (
    <div className="space-y-6 animate-page-in">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Analytics time range"
          className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#EFEAF9] dark:bg-[#231D34]"
        >
          {(
            [
              { id: '7d', label: 'Last 7 days' },
              { id: '14d', label: 'Last 14 days' },
              { id: 'all', label: 'All time' },
            ] as { id: RangeOption; label: string }[]
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={range === item.id}
              onClick={() => {
                setRange(item.id);
                setSelectedDay(null);
              }}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                range === item.id
                  ? 'bg-white dark:bg-[#352C52] text-[#1E1B2E] dark:text-[#F5F3FB] shadow-sm'
                  : 'text-[#645E7A] dark:text-[#A49DBB] hover:text-[#1E1B2E] dark:hover:text-white'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setLogOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium text-[#5935EB] dark:text-[#C4B5FD] bg-[#F3EFFB] dark:bg-[#27213B] hover:bg-[#EAE2F8] transition-colors whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            Log Session
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium text-white bg-[#6D4AFF] hover:bg-[#5935EB] transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
        </div>
      </div>

      {/* KPI Summary Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-3xl ff-card p-5">
          <p className="text-xs text-[#645E7A] dark:text-[#9D95B5]">Total focus time</p>
          <p className="mt-1.5 font-mono text-2xl sm:text-3xl font-semibold tabular-nums text-[#1E1B2E] dark:text-[#F5F3FB]">
            {formatMinutesToHours(totalMinutes)}
          </p>
        </div>
        <div className="rounded-3xl ff-card p-5">
          <p className="text-xs text-[#645E7A] dark:text-[#9D95B5]">Sessions completed</p>
          <p className="mt-1.5 font-mono text-2xl sm:text-3xl font-semibold tabular-nums text-[#1E1B2E] dark:text-[#F5F3FB]">
            {filteredSessions.length}
          </p>
        </div>
        <div className="rounded-3xl ff-card p-5">
          <p className="text-xs text-[#645E7A] dark:text-[#9D95B5]">Average session</p>
          <p className="mt-1.5 font-mono text-2xl sm:text-3xl font-semibold tabular-nums text-[#1E1B2E] dark:text-[#F5F3FB]">
            {avgMinutes} min
          </p>
        </div>
        <div className="rounded-3xl ff-card p-5">
          <p className="text-xs text-[#645E7A] dark:text-[#9D95B5]">Streak / tasks done</p>
          <p className="mt-1.5 font-mono text-2xl sm:text-3xl font-semibold tabular-nums text-[#1E1B2E] dark:text-[#F5F3FB]">
            {currentStreak}d
            <span className="text-sm font-normal text-[#645E7A] dark:text-[#9D95B5] ml-2">
              / {completedTasks} done
            </span>
          </p>
          <p className="mt-0.5 text-[11px] text-[#645E7A] dark:text-[#9D95B5] tabular-nums">
            Best streak: {bestStreak} days
          </p>
        </div>
      </section>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Daily Focus Bar Chart */}
        <section className="lg:col-span-7 rounded-3xl ff-card p-6 flex flex-col">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="font-display text-base font-semibold text-[#1E1B2E] dark:text-[#F5F3FB]">
                Daily focus activity
              </h2>
              <p className="text-xs text-[#645E7A] dark:text-[#9D95B5] mt-0.5">
                {selectedDay
                  ? `Showing sessions for ${formatShortDate(selectedDay)}`
                  : 'Click a bar to filter the session log below'}
              </p>
            </div>
            {selectedDay && (
              <button
                type="button"
                onClick={() => setSelectedDay(null)}
                className="text-xs font-medium text-[#6D4AFF] dark:text-[#A78BFA]"
              >
                Show all days
              </button>
            )}
          </div>

          <div className="flex-1 flex items-end gap-2 sm:gap-3 min-h-[220px] pt-4">
            {chartDays.map((day) => {
              const heightPct = day.minutes > 0 ? Math.max(8, Math.round((day.minutes / maxMinutes) * 100)) : 3;
              const isSelected = selectedDay === day.date;
              return (
                <button
                  key={day.date}
                  type="button"
                  onClick={() => setSelectedDay(isSelected ? null : day.date)}
                  title={`${formatShortDate(day.date)}: ${day.minutes} min (${day.count} sessions)`}
                  className="flex-1 h-full flex flex-col items-center justify-end gap-2 group"
                >
                  <span className="font-mono text-[10px] sm:text-[11px] tabular-nums text-[#645E7A] dark:text-[#9D95B5] opacity-0 group-hover:opacity-100 transition-opacity">
                    {day.minutes > 0 ? `${day.minutes}m` : '0m'}
                  </span>
                  <div className="w-full flex items-end justify-center h-[160px]">
                    <div
                      className={`w-full max-w-[38px] rounded-t-lg transition-all duration-300 ${
                        day.minutes === 0
                          ? 'bg-[#F0EBF8] dark:bg-[#27213B]'
                          : isSelected
                          ? 'bg-[#4828C9] dark:bg-[#A78BFA]'
                          : 'bg-[#6D4AFF] group-hover:bg-[#5935EB] dark:bg-[#7D5DFF]'
                      }`}
                      style={{ height: `${heightPct}%` }}
                    />
                  </div>
                  <span
                    className={`text-[11px] tabular-nums ${
                      isSelected
                        ? 'font-semibold text-[#5935EB] dark:text-[#C4B5FD]'
                        : 'text-[#645E7A] dark:text-[#9D95B5]'
                    }`}
                  >
                    {day.label}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Subject Distribution */}
        <section className="lg:col-span-5 rounded-3xl ff-card p-6">
          <h2 className="font-display text-base font-semibold text-[#1E1B2E] dark:text-[#F5F3FB] mb-1">
            Time by subject
          </h2>
          <p className="text-xs text-[#645E7A] dark:text-[#9D95B5] mb-5">
            Share of focus minutes across courses
          </p>

          {subjectBreakdown.length === 0 ? (
            <p className="text-sm text-[#645E7A] dark:text-[#9D95B5] py-10 text-center">
              No study sessions recorded in this period.
            </p>
          ) : (
            <ul className="space-y-4">
              {subjectBreakdown.map((item) => (
                <li key={item.subject} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs sm:text-sm">
                    <span className="font-medium text-[#1E1B2E] dark:text-[#F5F3FB]">
                      {item.subject}
                    </span>
                    <span className="font-mono text-xs tabular-nums text-[#645E7A] dark:text-[#A49DBB]">
                      {formatMinutesToHours(item.minutes)}
                      <span className="mx-1.5" aria-hidden="true">·</span>
                      {item.share}%
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-[#F1ECFA] dark:bg-[#27213B] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${Math.max(4, item.share)}%`,
                        backgroundColor: SUBJECT_COLORS[item.subject] || '#6D4AFF',
                      }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Recent Session History Table */}
      <section className="rounded-3xl ff-card overflow-hidden">
        <div className="px-6 py-5 border-b border-[#F1ECFA] dark:border-[#28223C]">
          <h2 className="font-display text-base font-semibold text-[#1E1B2E] dark:text-[#F5F3FB]">
            Session history
          </h2>
        </div>

        {displayedHistory.length === 0 ? (
          <div className="px-6 py-10 text-center text-sm text-[#645E7A] dark:text-[#9D95B5]">
            No focus sessions match this selection.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#F1ECFA] dark:border-[#28223C] text-xs font-medium text-[#645E7A] dark:text-[#9D95B5]">
                  <th className="py-3 px-6">Session</th>
                  <th className="py-3 px-4">Subject</th>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4 text-right">Duration</th>
                  <th className="py-3 px-4 text-right">Switches</th>
                  <th className="py-3 px-6 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F3EFFA] dark:divide-[#262039] text-sm">
                {displayedHistory.map((s) => (
                  <tr
                    key={s.id}
                    className="hover:bg-[#FAF8FD] dark:hover:bg-[#1F1A2E] transition-colors"
                  >
                    <td className="py-3.5 px-6 text-[#1E1B2E] dark:text-[#F5F3FB] max-w-[260px] truncate">
                      {s.taskTitle || `${s.subject} study block`}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[#645E7A] dark:text-[#A49DBB] whitespace-nowrap">
                      {s.subject}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[#645E7A] dark:text-[#A49DBB] whitespace-nowrap tabular-nums">
                      {formatShortDate(s.date)}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono text-xs font-medium tabular-nums text-[#1E1B2E] dark:text-[#F5F3FB] whitespace-nowrap">
                      {s.durationMinutes} min
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono text-xs tabular-nums text-[#645E7A] dark:text-[#A49DBB]">
                      {s.distractionsCaught}
                    </td>
                    <td className="py-3.5 px-6 text-right">
                      <button
                        type="button"
                        onClick={() => deleteSession(s.id)}
                        aria-label="Delete session record"
                        className="p-1.5 rounded-lg text-[#8E87A5] hover:text-[#DC2626] transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Log Manual Session Modal */}
      <Modal
        open={logOpen}
        onClose={() => setLogOpen(false)}
        title="Log offline study session"
        description="Record reading or desk time completed away from the timer."
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleLogSession} className="space-y-4">
          <div>
            <label htmlFor="log-subject" className="block text-xs font-medium text-[#423C58] dark:text-[#CFC8E3] mb-1.5">
              Subject
            </label>
            <select
              id="log-subject"
              value={logSubject}
              onChange={(e) => setLogSubject(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-[#FAF9FD] dark:bg-[#14111E] border border-[#E2DAEF] dark:border-[#322B4A] text-[#1E1B2E] dark:text-[#F5F3FB] outline-none"
            >
              {SUBJECTS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="log-title" className="block text-xs font-medium text-[#423C58] dark:text-[#CFC8E3] mb-1.5">
              Description (optional)
            </label>
            <input
              id="log-title"
              type="text"
              value={logTitle}
              onChange={(e) => setLogTitle(e.target.value)}
              placeholder="e.g., Library textbook review"
              className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-[#FAF9FD] dark:bg-[#14111E] border border-[#E2DAEF] dark:border-[#322B4A] text-[#1E1B2E] dark:text-[#F5F3FB] outline-none"
            />
          </div>
          <div>
            <label htmlFor="log-minutes" className="block text-xs font-medium text-[#423C58] dark:text-[#CFC8E3] mb-1.5">
              Duration (minutes)
            </label>
            <input
              id="log-minutes"
              type="number"
              min={5}
              max={360}
              step={5}
              value={logMinutes}
              onChange={(e) => setLogMinutes(Number(e.target.value))}
              className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-[#FAF9FD] dark:bg-[#14111E] border border-[#E2DAEF] dark:border-[#322B4A] text-[#1E1B2E] dark:text-[#F5F3FB] outline-none tabular-nums"
            />
          </div>
          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setLogOpen(false)}
              className="px-4 py-2 text-sm font-medium rounded-xl text-[#423C58] dark:text-[#D1CBE3] bg-[#F3EFFB] dark:bg-[#2A243F]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-sm font-medium rounded-xl text-white bg-[#6D4AFF] hover:bg-[#5935EB]"
            >
              Save Session
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
