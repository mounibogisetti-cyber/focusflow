import { useEffect, useState } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  SkipForward,
  ArrowRight,
  RefreshCw,
  Bookmark,
  Bell,
  Plus,
  Flame,
  Pencil,
  Repeat,
} from 'lucide-react';
import { useFocusFlow } from '../context/FocusFlowContext';
import { formatCountdownHMS, formatDurationShort } from '../utils/cycleEngine';
import {
  JOURNAL_FLATLAY_URL,
  QUOTES_LIBRARY,
  SUBJECT_COLORS,
} from '../data/initialData';
import type { TimerMode } from '../types';
import {
  formatMinutesToHours,
  formatTime12h,
  formatTimeDisplay,
  getGreeting,
  getLocalDateString,
} from '../utils/date';
import {
  calculateCompletionStreak,
  calculatePeriodProgress,
  getQualifyingStudyDates,
} from '../utils/progressEngine';
import { ProgressRing } from '../components/ui/ProgressRing';
import {
  BotanicalBranch,
  LavenderSprig,
  StarCluster,
} from '../components/ui/BotanicalDecor';
import { TaskModal } from '../components/planner/TaskModal';

const MODE_TABS: { id: TimerMode; label: string }[] = [
  { id: 'focus', label: 'Focus' },
  { id: 'shortBreak', label: 'Short Break' },
  { id: 'longBreak', label: 'Long Break' },
];

export function Dashboard() {
  const {
    state,
    timer,
    cycle,
    firebaseAuth,
    setActivePage,
    addTask,
    toggleTaskComplete,
    toggleAlarm,
    refreshDailyQuote,
    toggleSaveQuote,
    addGoal,
    updateGoal,
  } = useFocusFlow();

  const [now, setNow] = useState(() => new Date());
  const [heroImgError, setHeroImgError] = useState(false);
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [editingIntention, setEditingIntention] = useState(false);
  const [intentionDraft, setIntentionDraft] = useState('');
  const [hoveredPoint, setHoveredPoint] = useState<number | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const today = getLocalDateString();
  const todayTasks = state.tasks
    .filter((t) => t.dueDate === today)
    .sort((a, b) => (a.scheduledTime || '').localeCompare(b.scheduledTime || ''));
  const incompleteTodayTasks = todayTasks.filter((t) => !t.completed);

  const activeTasks = state.tasks.filter((t) => !t.completed);
  const completedTodayTasks = todayTasks.filter((t) => t.completed).length;
  const taskCompletionPct =
    todayTasks.length > 0 ? Math.round((completedTodayTasks / todayTasks.length) * 100) : 0;

  const minutesToday = state.sessions
    .filter((s) => s.date === today && s.mode === 'focus')
    .reduce((acc, s) => acc + s.durationMinutes, 0);

  const dailyGoal = Math.max(15, state.settings.dailyGoalMinutes);
  const ownerId = firebaseAuth.user?.uid || '';
  const studyDates = getQualifyingStudyDates(
    state.completionEvents,
    state.sessions,
    state.tasks,
    ownerId
  );
  const { current: currentStreak, best: bestStreak } = calculateCompletionStreak(
    studyDates,
    today
  );

  // Upcoming alarms sorted cleanly
  const currentHHMM = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  const upcomingAlarms = [...state.alarms]
    .filter((a) => a.enabled)
    .sort((a, b) => {
      const aLater = a.time >= currentHHMM ? 0 : 1;
      const bLater = b.time >= currentHHMM ? 0 : 1;
      if (aLater !== bLater) return aLater - bLater;
      return a.time.localeCompare(b.time);
    })
    .slice(0, 3);

  // Weekly progress curve data (real trailing 7 local calendar days)
  const weekly = calculatePeriodProgress(
    state.completionEvents,
    state.sessions,
    state.tasks,
    7,
    today,
    ownerId
  );
  const last7Days = weekly.days;
  const totalWeekMinutes = weekly.totalFocusMinutes;
  const maxWeekMinutes = Math.max(60, ...last7Days.map((d) => d.minutes));

  // Build smooth quadratic SVG path for Weekly Progress card
  const chartW = 240;
  const chartH = 74;
  const padX = 10;
  const padY = 10;
  const chartPoints = last7Days.map((d, i) => {
    const x = padX + (i / (last7Days.length - 1)) * (chartW - padX * 2);
    const y = chartH - padY - (d.minutes / maxWeekMinutes) * (chartH - padY * 2);
    return { x, y, ...d };
  });

  const linePath = chartPoints.reduce((acc, pt, i, arr) => {
    if (i === 0) return `M ${pt.x} ${pt.y}`;
    const prev = arr[i - 1];
    const cx = (prev.x + pt.x) / 2;
    return `${acc} C ${cx} ${prev.y}, ${cx} ${pt.y}, ${pt.x} ${pt.y}`;
  }, '');

  const areaPath = `${linePath} L ${chartPoints[chartPoints.length - 1].x} ${chartH} L ${chartPoints[0].x} ${chartH} Z`;

  // Daily Quote
  const dailyQuote =
    QUOTES_LIBRARY.find((q) => q.id === state.dailyQuoteId) ?? QUOTES_LIBRARY[0];
  const isQuoteSaved = state.savedQuoteIds.includes(dailyQuote.id);

  // Daily Intention backed by first personal goal
  const primaryGoal = state.goals[0];
  const handleStartIntentionEdit = () => {
    setIntentionDraft(primaryGoal?.title ?? '');
    setEditingIntention(true);
  };
  const handleSaveIntention = () => {
    const trimmed = intentionDraft.trim();
    if (trimmed) {
      if (primaryGoal) {
        updateGoal(primaryGoal.id, { title: trimmed });
      } else {
        addGoal({
          title: trimmed,
          target: 'Today',
          progress: 0,
          note: 'Daily intention',
        });
      }
    }
    setEditingIntention(false);
  };

  // Focus Timer centerpiece
  const linkedTask = state.tasks.find((t) => t.id === timer.selectedTaskId);
  const timerProgress =
    timer.totalSeconds > 0 ? 1 - timer.secondsLeft / timer.totalSeconds : 0;

  const weekdayLong = now.toLocaleDateString('en-US', { weekday: 'long' });
  const monthDay = now.toLocaleDateString('en-US', { month: 'long', day: 'numeric' });
  const activePoint = hoveredPoint !== null ? chartPoints[hoveredPoint] : null;

  return (
    <div className="space-y-6 animate-page-in">
      {/* 1. Editorial Study Journal Welcome Hero */}
      <section className="relative rounded-[28px] ff-card overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-5 relative">
          <StarCluster className="pointer-events-none absolute top-4 right-5 w-14 h-10 text-[#C2ADEB]/70 dark:text-[#6E56A8]/55 hidden sm:block" />

          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-medium text-[#80709E] dark:text-[#A99DC4]">
              <span className="font-journal italic text-[17px] text-[#6D4BD6] dark:text-[#C7B6FF] leading-none">
                {weekdayLong}
              </span>
              <span aria-hidden="true">·</span>
              <span>{monthDay}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums text-[#5C468F] dark:text-[#C3B6DF]">
                {now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}
              </span>
            </div>

            <h2 className="font-journal text-4xl sm:text-[50px] leading-[1.03] font-semibold tracking-tight text-[#282136] dark:text-[#FAF7FE]">
              {getGreeting(firebaseAuth.user?.displayName || state.settings.name)}
            </h2>
          </div>

          {/* Daily Intention — live editable & synced */}
          <div className="pt-3 border-t border-[#F0E8F9] dark:border-[#2F2647] flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-medium tracking-[0.06em] uppercase text-[#9483B0] dark:text-[#A194BC] mb-1">
                Today’s intention
              </p>

              {editingIntention ? (
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={intentionDraft}
                    onChange={(e) => setIntentionDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleSaveIntention();
                      if (e.key === 'Escape') setEditingIntention(false);
                    }}
                    placeholder="Write a gentle intention for today..."
                    autoFocus
                    className="flex-1 min-w-0 px-3 py-1.5 rounded-xl text-sm bg-[#FAF7FD] dark:bg-[#171224] border border-[#D8C9F2] dark:border-[#493B6E] text-[#282136] dark:text-[#F6F4FB] outline-none focus:border-[#7658D9]"
                  />
                  <button
                    type="button"
                    onClick={handleSaveIntention}
                    className="px-3 py-1.5 rounded-xl text-xs font-medium ff-btn-primary shrink-0"
                  >
                    Save
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={handleStartIntentionEdit}
                  className="group inline-flex items-center gap-2 text-left max-w-full"
                >
                  <span className="font-journal italic text-[20px] sm:text-[22px] leading-snug text-[#463761] dark:text-[#E8E0F8] truncate">
                    {primaryGoal?.title || 'Move gently through one focused chapter at a time.'}
                  </span>
                  <Pencil className="w-3.5 h-3.5 text-[#9B8DB8] opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <BotanicalBranch className="w-20 h-8 text-[#C8B4EE]/80 dark:text-[#5B478B] hidden xl:block" />
              <button
                type="button"
                onClick={() => setTaskModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-2xl text-xs font-medium ff-btn-primary whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                New Study Task
              </button>
            </div>
          </div>
        </div>

        {/* Right Pinterest Editorial Flat-Lay Vignette */}
        <div className="lg:col-span-5 relative min-h-[168px] lg:min-h-[210px] overflow-hidden bg-gradient-to-br from-[#EDE4FB] via-[#F7EAF1] to-[#E6DCF8]">
          {!heroImgError && (
            <img
              src={JOURNAL_FLATLAY_URL}
              alt="Minimal lilac hardcover notebook and dried lavender bouquet tied with a soft blush ribbon"
              referrerPolicy="no-referrer"
              onError={() => setHeroImgError(true)}
              className="absolute inset-0 w-full h-full object-cover"
            />
          )}
          <div
            className="absolute inset-0 bg-gradient-to-t from-[#2B1F42]/50 via-transparent to-transparent lg:bg-gradient-to-r lg:from-[#FFFDFC]/60 lg:via-transparent lg:to-transparent"
            aria-hidden="true"
          />
          <div className="relative z-10 h-full p-5 flex flex-col justify-end items-end">
            <div className="px-3.5 py-2 rounded-2xl bg-white/82 dark:bg-[#1D172E]/82 backdrop-blur-md border border-white/70 dark:border-[#3D315C] shadow-sm text-right">
              <p className="text-[10.5px] font-medium text-[#7B6E96] dark:text-[#B4A6D6]">
                Daily focus goal
              </p>
              <p className="font-mono text-sm font-semibold tabular-nums text-[#282136] dark:text-[#FAF7FE]">
                {formatMinutesToHours(minutesToday)}{' '}
                <span className="font-normal text-[#80739A]">
                  / {formatMinutesToHours(dailyGoal)}
                </span>
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Asymmetric 3-Column Magazine Dashboard Grid */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Column A (5 cols): LARGE CENTERPIECE FOCUS TIMER */}
        <article className="lg:col-span-6 xl:col-span-5 relative overflow-hidden rounded-[28px] ff-card-lavender p-6 sm:p-8 flex flex-col items-center text-center">
          <LavenderSprig className="pointer-events-none absolute -bottom-5 -left-3 w-20 h-28 text-[#C5AFE9]/38 dark:text-[#664EA3]/30 rotate-[12deg]" />
          <StarCluster className="pointer-events-none absolute top-5 right-5 w-12 h-9 text-[#BE9FE8]/55 dark:text-[#6B50A3]/45" />

          {/* Header & Mode Switcher */}
          <div className="relative z-10 w-full flex flex-col items-center gap-4">
            <div className="w-full flex items-center justify-between">
              <span className="font-journal italic text-[19px] text-[#5D439E] dark:text-[#D2C2FF]">
                Focus Sanctuary
              </span>
              <button
                type="button"
                onClick={() => setActivePage('timer')}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#6B51C7] dark:text-[#C5B4FF] hover:text-[#4E33B3] transition-colors"
              >
                Full view
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div
              role="tablist"
              aria-label="Timer mode"
              className="inline-flex items-center gap-1 p-1 rounded-2xl bg-white/75 dark:bg-[#241C3A]/85 border border-[#E8DDF8] dark:border-[#392D5C] shadow-sm"
            >
              {MODE_TABS.map((tab) => {
                const active = timer.mode === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => timer.setMode(tab.id)}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-medium transition-all duration-150 whitespace-nowrap ${
                      active
                        ? 'bg-gradient-to-r from-[#7B5BE3] to-[#6545CE] text-white shadow-sm shadow-[#6B4BD6]/30'
                        : 'text-[#6F638A] dark:text-[#ABA0C9] hover:text-[#282136] dark:hover:text-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Large Centerpiece Animated Gradient Ring */}
          <div className="relative z-10 my-7">
            <ProgressRing
              progress={timerProgress}
              size={248}
              strokeWidth={11}
              showOrbitRing
              progressColor={timer.mode === 'focus' ? '#6645D8' : '#4E9E82'}
              gradientMidColor={timer.mode === 'focus' ? '#9B7BF2' : '#7BC4AB'}
              gradientEndColor={timer.mode === 'focus' ? '#E9B9D8' : '#C2E8DA'}
            >
              <span className="text-[11px] font-medium tracking-[0.08em] uppercase text-[#8A7AA8] dark:text-[#A89AC7]">
                {timer.mode === 'focus'
                  ? 'Deep Focus'
                  : timer.mode === 'shortBreak'
                  ? 'Short Break'
                  : 'Long Break'}
              </span>
              <span className="mt-1 font-mono text-[50px] leading-none font-semibold tabular-nums tracking-tight text-[#282136] dark:text-[#FAF7FE]">
                {formatTimeDisplay(timer.secondsLeft)}
              </span>
              <span className="mt-2 font-journal italic text-[16px] text-[#736196] dark:text-[#B9A9DA]">
                {timer.isRunning
                  ? 'Breathe & stay present'
                  : timer.secondsLeft === timer.totalSeconds
                  ? 'Ready when you are'
                  : 'Session paused'}
              </span>
            </ProgressRing>
          </div>

          {/* Prominent Current Task Display + Selector */}
          <div className="relative z-10 w-full max-w-[320px] mb-5 px-4 py-3 rounded-2xl bg-white/75 dark:bg-[#231B38]/80 border border-[#EAE0F7] dark:border-[#392E59]">
            <p className="text-[10.5px] font-medium uppercase tracking-[0.08em] text-[#8E7EAD] dark:text-[#A497C4]">
              Current task
            </p>
            <select
              aria-label="Choose active study task"
              value={timer.selectedTaskId}
              onChange={(e) => timer.setSelectedTaskId(e.target.value)}
              className="mt-1 w-full text-center bg-transparent text-[13.5px] font-medium text-[#282136] dark:text-[#F6F4FB] outline-none truncate cursor-pointer"
            >
              <option value="" className="text-[#282136]">
                {timer.selectedSubject} — Open study session
              </option>
              {activeTasks.map((t) => (
                <option key={t.id} value={t.id} className="text-[#282136]">
                  {t.title}
                </option>
              ))}
            </select>
            {linkedTask && (
              <p className="mt-0.5 text-[11px] text-[#7D6E9B] dark:text-[#A598C4] tabular-nums">
                {linkedTask.subject} · {linkedTask.estimatedMinutes} min planned
              </p>
            )}
          </div>

          {/* Elegant Controls */}
          <div className="relative z-10 flex items-center gap-3">
            <button
              type="button"
              onClick={timer.resetTimer}
              aria-label="Reset timer"
              className="w-11 h-11 rounded-2xl bg-white/85 dark:bg-[#2B2246] border border-[#E7DCF7] dark:border-[#3F3263] text-[#5C4E7A] dark:text-[#CFC4EA] hover:bg-white hover:scale-105 flex items-center justify-center transition-all"
            >
              <RotateCcw className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={timer.toggleTimer}
              className="inline-flex items-center justify-center gap-2.5 h-12 px-8 rounded-2xl text-sm font-medium ff-btn-primary min-w-[152px]"
            >
              {timer.isRunning ? (
                <>
                  <Pause className="w-4 h-4" />
                  Pause
                </>
              ) : (
                <>
                  <Play className="w-4 h-4 ml-0.5" />
                  {timer.secondsLeft === timer.totalSeconds ? 'Begin Focus' : 'Resume'}
                </>
              )}
            </button>

            <button
              type="button"
              onClick={timer.skipTimer}
              aria-label="Skip to next mode"
              title="Complete & switch mode"
              className="w-11 h-11 rounded-2xl bg-white/85 dark:bg-[#2B2246] border border-[#E7DCF7] dark:border-[#3F3263] text-[#5C4E7A] dark:text-[#CFC4EA] hover:bg-white hover:scale-105 flex items-center justify-center transition-all"
            >
              <SkipForward className="w-4 h-4" />
            </button>
          </div>

          <p className="relative z-10 mt-5 text-xs text-[#7D6F9B] dark:text-[#A497C4] tabular-nums">
            {timer.completedCyclesToday}{' '}
            {timer.completedCyclesToday === 1 ? 'cycle' : 'cycles'} completed today
            <span className="mx-1.5" aria-hidden="true">·</span>
            {state.settings.focusDuration}m blocks
          </p>
        </article>

        {/* Column B (4 cols): EDITORIAL QUOTE + VERTICAL TIMELINE SCHEDULE */}
        <div className="lg:col-span-6 xl:col-span-4 space-y-5">
          {/* Editorial Quote Card */}
          <article className="relative overflow-hidden rounded-[28px] ff-card-blush p-6">
            <LavenderSprig className="pointer-events-none absolute -bottom-3 -right-1 w-20 h-28 text-[#C7A6CF]/45 dark:text-[#8E65A3]/35" />

            <div className="relative z-10 flex items-center justify-between mb-3">
              <span className="text-[11px] font-medium tracking-[0.08em] uppercase text-[#9B7BA3] dark:text-[#CFAFDB]">
                Daily Quote
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => toggleSaveQuote(dailyQuote.id)}
                  aria-label={isQuoteSaved ? 'Remove bookmark' : 'Bookmark quote'}
                  className={`p-1.5 rounded-xl transition-colors ${
                    isQuoteSaved
                      ? 'bg-white/90 dark:bg-[#3A2850] text-[#7658D9] dark:text-[#D1C0FF]'
                      : 'text-[#8E769A] dark:text-[#BFAAC9] hover:bg-white/70 dark:hover:bg-[#352647]'
                  }`}
                >
                  <Bookmark className="w-3.5 h-3.5" fill={isQuoteSaved ? 'currentColor' : 'none'} />
                </button>
                <button
                  type="button"
                  onClick={refreshDailyQuote}
                  aria-label="Next quote"
                  className="p-1.5 rounded-xl text-[#8E769A] dark:text-[#BFAAC9] hover:bg-white/70 dark:hover:bg-[#352647] transition-colors"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <blockquote className="relative z-10 pr-8 font-journal italic text-[23px] leading-[1.34] font-medium text-[#2F243D] dark:text-[#F6EFFC]">
              “{dailyQuote.text}”
            </blockquote>

            <p className="relative z-10 mt-3.5 text-xs text-[#7E6B8A] dark:text-[#B9A6C4]">
              — {dailyQuote.author}
              <span className="mx-1.5" aria-hidden="true">·</span>
              {dailyQuote.category}
            </p>
          </article>

          {/* Compact Daily Study Schedule — Vertical Color-Coded Timeline */}
          <article className="rounded-[28px] ff-card p-6">
            <div className="flex items-center justify-between gap-2 pb-4 border-b border-[#F2EBF9] dark:border-[#2C2444]">
              <div>
                <h3 className="font-journal text-[24px] leading-none font-semibold text-[#282136] dark:text-[#F7F4FD]">
                  Study Schedule
                </h3>
                <p className="text-[11.5px] text-[#7D7296] dark:text-[#9D95B5] mt-1 tabular-nums">
                  {completedTodayTasks} of {todayTasks.length} complete ({taskCompletionPct}%)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActivePage('planner')}
                className="text-xs font-medium text-[#6B51C7] dark:text-[#C5B4FF] hover:text-[#4E33B3] whitespace-nowrap"
              >
                Planner
              </button>
            </div>

            {todayTasks.length === 0 ? (
              <div className="py-10 text-center space-y-2.5">
                <p className="font-journal italic text-lg text-[#7D7296] dark:text-[#A49DBB]">
                  A quiet, open page today.
                </p>
                <button
                  type="button"
                  onClick={() => setTaskModalOpen(true)}
                  className="px-4 py-1.5 rounded-xl text-xs font-medium ff-btn-soft"
                >
                  Add study block
                </button>
              </div>
            ) : incompleteTodayTasks.length === 0 ? (
              <div className="py-10 text-center space-y-2.5">
                <p className="font-journal italic text-lg text-[#7D7296] dark:text-[#A49DBB]">
                  You&apos;re all caught up! Today&apos;s schedule is complete.
                </p>
                <button
                  type="button"
                  onClick={() => setActivePage('planner')}
                  className="px-4 py-1.5 rounded-xl text-xs font-medium ff-btn-soft"
                >
                  View in Planner
                </button>
              </div>
            ) : (
              <ol className="mt-4 space-y-0">
                {incompleteTodayTasks.slice(0, 5).map((task, idx, list) => {
                  const color = SUBJECT_COLORS[task.subject] || '#7658D9';
                  const isLast = idx === list.length - 1;
                  const isNext = idx === 0;

                  return (
                    <li key={task.id} className="relative flex gap-3 pb-4 last:pb-0 group">
                      {/* Time */}
                      <div className="w-[54px] pt-1 text-right shrink-0">
                        <span className="font-mono text-[10.5px] tabular-nums text-[#84799C] dark:text-[#9D95B5]">
                          {task.scheduledTime ? formatTime12h(task.scheduledTime).replace(' ', '') : 'Flex'}
                        </span>
                      </div>

                      {/* Stem + Color-coded status node */}
                      <div className="relative flex flex-col items-center shrink-0 pt-1">
                        <button
                          type="button"
                          onClick={() => toggleTaskComplete(task.id)}
                          aria-label={`Complete ${task.title}`}
                          className="relative z-10 w-[18px] h-[18px] rounded-full flex items-center justify-center transition-transform duration-150 hover:scale-110"
                          style={{
                            backgroundColor: 'transparent',
                            border: `1.75px solid ${color}`,
                          }}
                        />
                        {!isLast && (
                          <span
                            aria-hidden="true"
                            className="w-[1.25px] flex-1 mt-1 bg-[#E7DDF5] dark:bg-[#352C52]"
                          />
                        )}
                      </div>

                      {/* Details */}
                      <div className="flex-1 min-w-0 pb-1">
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-[13px] font-medium leading-snug text-[#282136] dark:text-[#F5F2FB]">
                            {task.title}
                          </p>
                          <button
                            type="button"
                            onClick={() => {
                              timer.setSelectedTaskId(task.id);
                              timer.setMode('focus');
                            }}
                            title="Load into Focus Timer"
                            className="opacity-0 group-hover:opacity-100 focus:opacity-100 p-1 -mt-0.5 rounded-lg text-[#6D4BD6] dark:text-[#C5B4FF] hover:bg-[#EFE8FC] dark:hover:bg-[#312650] transition-all shrink-0"
                          >
                            <Play className="w-3 h-3" />
                          </button>
                        </div>
                        <p className="mt-0.5 text-[11px] text-[#7D7296] dark:text-[#9A91B4] tabular-nums">
                          <span style={{ color }}>{task.subject}</span>
                          <span className="mx-1.5" aria-hidden="true">·</span>
                          <span>{task.estimatedMinutes}m</span>
                          <span className="mx-1.5" aria-hidden="true">·</span>
                          <span>{isNext ? 'Up next' : 'Scheduled'}</span>
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
          </article>
        </div>

        {/* Column C (3 cols): STREAK JEWEL + WEEKLY CURVE + UPCOMING ALARMS */}
        <div className="lg:col-span-12 xl:col-span-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-1 gap-5">
          {/* Study Streak — Muted Violet Accent Card */}
          <article className="relative overflow-hidden rounded-[28px] ff-card-violet p-6">
            <StarCluster className="pointer-events-none absolute top-3 right-3 w-12 h-9 text-white/35" />
            <div className="flex items-center gap-2 text-white/80 text-xs font-medium">
              <Flame className="w-3.5 h-3.5" />
              Study Streak
            </div>

            <div className="mt-3 flex items-baseline gap-2">
              <span className="font-journal text-6xl leading-none font-semibold tabular-nums text-white">
                {currentStreak}
              </span>
              <span className="font-journal italic text-xl text-white/85">
                {currentStreak === 1 ? 'day' : 'days'}
              </span>
            </div>
            <p className="mt-1 text-xs text-white/75 tabular-nums">
              Best streak: {bestStreak} {bestStreak === 1 ? 'day' : 'days'}
            </p>

            <div className="mt-5 grid grid-cols-7 gap-1.5">
              {last7Days.map((day) => {
                const taskLabel =
                  day.tasksCompletedCount === 1
                    ? '1 task'
                    : `${day.tasksCompletedCount} tasks`;
                const tooltip = day.hasQualifyingActivity
                  ? `${day.weekday}: ${day.minutes} min · ${taskLabel} completed`
                  : `${day.weekday}: No completed activity`;
                return (
                  <div key={day.date} className="flex flex-col items-center gap-1">
                    <span
                      title={tooltip}
                      aria-label={tooltip}
                      className={`w-full aspect-square rounded-full transition-colors ${
                        day.hasQualifyingActivity ? 'bg-white' : 'bg-white/20'
                      } ${day.isToday ? 'ring-2 ring-[#F2D5EA] ring-offset-1 ring-offset-[#6446C8]' : ''}`}
                    />
                    <span className="text-[9.5px] text-white/75 tabular-nums">{day.short}</span>
                  </div>
                );
              })}
            </div>
          </article>

          {/* Weekly Progress — Smooth Area/Curve Chart */}
          <article className="rounded-[28px] ff-card p-5">
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="font-journal text-[22px] leading-none font-semibold text-[#282136] dark:text-[#F6F4FB]">
                Weekly Progress
              </h3>
              <button
                type="button"
                onClick={() => setActivePage('analytics')}
                className="text-[11px] font-medium text-[#6B51C7] dark:text-[#C5B4FF] hover:text-[#4E33B3] whitespace-nowrap"
              >
                Tracker
              </button>
            </div>

            <div className="mt-2 flex items-baseline justify-between gap-2">
              <span className="font-mono text-lg font-semibold tabular-nums text-[#282136] dark:text-[#F6F4FB]">
                {activePoint ? `${activePoint.minutes} min` : formatMinutesToHours(totalWeekMinutes)}
              </span>
              <span className="text-[11px] text-[#84799C] dark:text-[#9D95B5]">
                {activePoint
                  ? activePoint.tasksCompletedCount > 0
                    ? `${activePoint.weekday} · ${activePoint.tasksCompletedCount} task${activePoint.tasksCompletedCount === 1 ? '' : 's'}`
                    : activePoint.weekday
                  : totalWeekMinutes === 0 && weekly.tasksCompletedInPeriod === 0
                  ? 'no activity yet'
                  : 'last 7 days'}
              </span>
            </div>

            <div className="mt-2">
              <svg
                viewBox={`0 0 ${chartW} ${chartH}`}
                className="w-full h-[78px] overflow-visible"
                role="img"
                aria-label="Weekly focus minutes trend chart"
              >
                <defs>
                  <linearGradient id="journalAreaGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                    <stop offset="0%" stopColor="#9A7AF0" stopOpacity="0.34" />
                    <stop offset="100%" stopColor="#F4D8EC" stopOpacity="0.02" />
                  </linearGradient>
                </defs>
                <path d={areaPath} fill="url(#journalAreaGrad)" />
                <path
                  d={linePath}
                  fill="none"
                  stroke="#7658D9"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                />
                {chartPoints.map((pt, i) => (
                  <g
                    key={pt.date}
                    onMouseEnter={() => setHoveredPoint(i)}
                    onMouseLeave={() => setHoveredPoint(null)}
                    className="cursor-pointer"
                  >
                    <circle cx={pt.x} cy={pt.y} r="10" fill="transparent" />
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={hoveredPoint === i || pt.isToday ? 4.2 : 2.6}
                      fill={pt.isToday ? '#6645D8' : '#FFFFFF'}
                      stroke="#7658D9"
                      strokeWidth="2"
                    />
                  </g>
                ))}
              </svg>
              <div className="mt-1 flex justify-between px-1 text-[10px] text-[#8E83A6] dark:text-[#8E85A8] tabular-nums">
                {last7Days.map((d) => (
                  <span key={d.date} className={d.isToday ? 'font-semibold text-[#6645D8] dark:text-[#C5B4FF]' : ''}>
                    {d.short}
                  </span>
                ))}
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-[#F2EBF9] dark:border-[#2C2444] flex items-center justify-between text-xs">
              <span
                className="text-[#7B7094] dark:text-[#9D95B5]"
                title={`${weekly.tasksCompletedInPeriod} of ${weekly.totalTasksInPeriod} tasks completed in the last 7 days`}
              >
                Tasks completed
              </span>
              <span
                className="font-mono font-semibold tabular-nums text-[#5538B8] dark:text-[#C8B7FF]"
                title={`${weekly.tasksCompletedInPeriod} of ${weekly.totalTasksInPeriod} tasks`}
              >
                {weekly.taskCompletionPct}%
              </span>
            </div>
          </article>

          {/* Upcoming Alarms */}
          <article className="rounded-[28px] ff-card p-5">
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2">
                <Bell className="w-3.5 h-3.5 text-[#7658D9] dark:text-[#C5B4FF]" />
                <h3 className="font-journal text-[22px] leading-none font-semibold text-[#282136] dark:text-[#F6F4FB]">
                  Alarms
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActivePage('alarms')}
                className="text-[11px] font-medium text-[#6B51C7] dark:text-[#C5B4FF] hover:text-[#4E33B3]"
              >
                Manage
              </button>
            </div>

            {upcomingAlarms.length === 0 ? (
              <p className="py-4 text-xs text-[#7D7296] dark:text-[#9D95B5] text-center">
                No active alarms set.
              </p>
            ) : (
              <ul className="divide-y divide-[#F3ECFB] dark:divide-[#2B2242]">
                {upcomingAlarms.map((alarm) => (
                  <li
                    key={alarm.id}
                    className="py-2.5 flex items-center justify-between gap-2.5 first:pt-0 last:pb-0"
                  >
                    <div className="min-w-0">
                      <p className="font-mono text-[14.5px] font-semibold tabular-nums text-[#282136] dark:text-[#F6F4FB]">
                        {formatTime12h(alarm.time)}
                      </p>
                      <p className="text-[11px] text-[#7D7296] dark:text-[#A49DBB] truncate">
                        {alarm.label}
                      </p>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={alarm.enabled}
                      aria-label={`Toggle ${alarm.label}`}
                      onClick={() => toggleAlarm(alarm.id)}
                      className={`relative w-9 h-5 rounded-full shrink-0 transition-colors ${
                        alarm.enabled
                          ? 'bg-gradient-to-r from-[#8564F0] to-[#6545CE]'
                          : 'bg-[#E2D8F2] dark:bg-[#31294A]'
                      }`}
                    >
                      <span
                        className={`block w-3.5 h-3.5 rounded-full bg-white shadow-sm transition-transform ${
                          alarm.enabled ? 'translate-x-4.5' : 'translate-x-0.5'
                        }`}
                      />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </article>
        </div>
      </section>

      {/* 3. Compact Study Cycle Rotation Strip */}
      {cycle.selectedConfig && (
        <section className="rounded-[26px] ff-card px-6 py-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <span className="w-10 h-10 rounded-2xl bg-[#F3ECFC] dark:bg-[#2A2244] text-[#6D4BD6] dark:text-[#C5B4FF] flex items-center justify-center shrink-0">
              <Repeat className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <p className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#8E7EAD] dark:text-[#A497C4]">
                Study Cycle ·{' '}
                {cycle.runtime?.status === 'running'
                  ? cycle.currentBlock?.type === 'break'
                    ? 'Break in progress'
                    : 'Active rotation'
                  : cycle.runtime?.status === 'paused'
                  ? 'Paused'
                  : cycle.runtime?.status === 'scheduled'
                  ? 'Scheduled'
                  : 'Ready to start'}
              </p>
              <p className="text-sm font-semibold text-[#282136] dark:text-[#F6F4FB] truncate">
                {cycle.runtime?.status === 'running' || cycle.runtime?.status === 'paused'
                  ? `${
                      cycle.currentBlock?.type === 'break'
                        ? 'Scheduled Break'
                        : cycle.currentBlock?.subject || cycle.selectedConfig.name
                    } · ${formatCountdownHMS(cycle.remainingSeconds)} left`
                  : `${cycle.selectedConfig.name} · ${formatDurationShort(
                      cycle.selectedConfig.studyDurationValue,
                      cycle.selectedConfig.studyDurationUnit
                    )} study / ${formatDurationShort(
                      cycle.selectedConfig.breakDurationValue,
                      cycle.selectedConfig.breakDurationUnit
                    )} break`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {(!cycle.runtime ||
              cycle.runtime.status === 'idle' ||
              cycle.runtime.status === 'completed') && (
              <button
                type="button"
                onClick={() => {
                  if (cycle.selectedConfig) cycle.startCycle(cycle.selectedConfig.id, true);
                  setActivePage('cycles');
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-medium ff-btn-primary whitespace-nowrap"
              >
                <Play className="w-3.5 h-3.5" />
                Start Cycle
              </button>
            )}
            <button
              type="button"
              onClick={() => setActivePage('cycles')}
              className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl text-xs font-medium ff-btn-soft whitespace-nowrap"
            >
              Open Cycles
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </section>
      )}

      <TaskModal
        open={taskModalOpen}
        onClose={() => setTaskModalOpen(false)}
        onSave={(data) => addTask(data)}
      />
    </div>
  );
}
