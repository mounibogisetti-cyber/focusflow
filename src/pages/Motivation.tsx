import React, { useState } from 'react';
import {
  Bookmark,
  Copy,
  RefreshCw,
  Plus,
  Trash2,
  Award,
  Check,
} from 'lucide-react';
import { useFocusFlow } from '../context/FocusFlowContext';
import { MOTIVATION_BANNER_URL, QUOTES_LIBRARY } from '../data/initialData';
import {
  calculateCompletionStreak,
  getQualifyingStudyDates,
} from '../utils/progressEngine';
import { Modal } from '../components/ui/Modal';

type QuoteFilter = 'All' | 'Saved' | 'Focus' | 'Consistency' | 'Calm' | 'Growth';

export function Motivation() {
  const {
    state,
    firebaseAuth,
    toggleSaveQuote,
    refreshDailyQuote,
    addGoal,
    updateGoal,
    deleteGoal,
    showToast,
  } = useFocusFlow();

  const [quoteFilter, setQuoteFilter] = useState<QuoteFilter>('All');
  const [bannerError, setBannerError] = useState(false);
  const [goalModalOpen, setGoalModalOpen] = useState(false);
  const [goalTitle, setGoalTitle] = useState('');
  const [goalTarget, setGoalTarget] = useState('This Week');
  const [goalNote, setGoalNote] = useState('');
  const [goalError, setGoalError] = useState('');

  const featuredQuote =
    QUOTES_LIBRARY.find((q) => q.id === state.dailyQuoteId) ?? QUOTES_LIBRARY[0];
  const isFeaturedSaved = state.savedQuoteIds.includes(featuredQuote.id);

  const visibleQuotes = QUOTES_LIBRARY.filter((q) => {
    if (quoteFilter === 'All') return true;
    if (quoteFilter === 'Saved') return state.savedQuoteIds.includes(q.id);
    return q.category === quoteFilter;
  });

  const ownerId = firebaseAuth.user?.uid || '';
  const focusSessions = state.sessions.filter((s) => s.mode === 'focus' && s.durationMinutes > 0);
  const totalMinutes = focusSessions.reduce((acc, s) => acc + s.durationMinutes, 0);
  const completedTasks = state.tasks.filter((t) => t.completed).length;
  const { best: bestStreak } = calculateCompletionStreak(
    getQualifyingStudyDates(state.completionEvents, state.sessions, state.tasks, ownerId)
  );

  const milestones = [
    {
      id: 'm1',
      title: 'First Focus Block',
      detail: 'Complete 1 focus session',
      unlocked: focusSessions.length >= 1,
      progress: `${Math.min(1, focusSessions.length)}/1`,
    },
    {
      id: 'm2',
      title: 'Steady Seven',
      detail: 'Reach a 7-day study streak',
      unlocked: bestStreak >= 7,
      progress: `${Math.min(7, bestStreak)}/7 days`,
    },
    {
      id: 'm3',
      title: 'Ten Deep Hours',
      detail: 'Log 600 minutes of focused study',
      unlocked: totalMinutes >= 600,
      progress: `${Math.min(600, totalMinutes)}/600 min`,
    },
    {
      id: 'm4',
      title: 'Task Finisher',
      detail: 'Complete 5 planned study tasks',
      unlocked: completedTasks >= 5,
      progress: `${Math.min(5, completedTasks)}/5 tasks`,
    },
  ];

  const handleCopyQuote = (text: string, author: string) => {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(`"${text}" — ${author}`).then(
        () => showToast('Quote copied to clipboard.', 'success'),
        () => showToast('Unable to copy in this browser context.', 'warning')
      );
    } else {
      showToast('Clipboard not available.', 'warning');
    }
  };

  const handleCreateGoal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!goalTitle.trim()) {
      setGoalError('Enter a short goal title.');
      return;
    }
    addGoal({
      title: goalTitle.trim(),
      target: goalTarget.trim() || 'Ongoing',
      progress: 0,
      note: goalNote.trim(),
    });
    setGoalTitle('');
    setGoalTarget('This Week');
    setGoalNote('');
    setGoalError('');
    setGoalModalOpen(false);
  };

  return (
    <div className="space-y-6 animate-page-in">
      {/* Calm Editorial Hero Banner */}
      <section className="relative rounded-3xl overflow-hidden min-h-[236px] flex items-end bg-gradient-to-br from-[#473378] via-[#5F45A6] to-[#8765F6] shadow-[0_14px_38px_-14px_rgba(114,81,240,0.3)]">
        {!bannerError && (
          <img
            src={MOTIVATION_BANNER_URL}
            alt="Minimal sunlit study desk with notebook and dried lavender"
            referrerPolicy="no-referrer"
            onError={() => setBannerError(true)}
            className="absolute inset-0 w-full h-full object-cover"
          />
        )}
        <div
          className="absolute inset-0 bg-gradient-to-t from-[#1A142B]/85 via-[#1A142B]/45 to-[#1A142B]/15"
          aria-hidden="true"
        />

        <div className="relative z-10 w-full p-6 sm:p-8 flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div className="max-w-2xl">
            <p className="text-xs font-medium text-[#EFE6FF] mb-2">Daily reflection</p>
            <blockquote className="font-journal italic text-2xl sm:text-[32px] font-medium text-white leading-snug">
              “{featuredQuote.text}”
            </blockquote>
            <p className="mt-2.5 text-sm text-white/80">
              {featuredQuote.author}
              <span className="mx-1.5" aria-hidden="true">·</span>
              {featuredQuote.category}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => toggleSaveQuote(featuredQuote.id)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium bg-white/15 hover:bg-white/25 text-white backdrop-blur-sm transition-colors whitespace-nowrap"
            >
              <Bookmark className="w-3.5 h-3.5" fill={isFeaturedSaved ? 'currentColor' : 'none'} />
              {isFeaturedSaved ? 'Saved' : 'Save'}
            </button>
            <button
              type="button"
              onClick={refreshDailyQuote}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium bg-white text-[#241D3B] hover:bg-[#F3EFFB] transition-colors whitespace-nowrap"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Next Quote
            </button>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Personal Goals Board */}
        <section className="lg:col-span-5 space-y-5">
          <div className="rounded-3xl ff-card p-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="font-journal text-[22px] font-semibold leading-tight text-[#251D3D] dark:text-[#F5F3FB]">
                  Personal study goals
                </h2>
                <p className="text-xs text-[#645E7A] dark:text-[#9D95B5] mt-0.5">
                  Slide progress as you move forward.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setGoalModalOpen(true)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-medium text-white bg-[#6D4AFF] hover:bg-[#5935EB] transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                Add
              </button>
            </div>

            {state.goals.length === 0 ? (
              <p className="text-sm text-[#645E7A] dark:text-[#9D95B5] py-6 text-center">
                Add a meaningful study intention to stay grounded.
              </p>
            ) : (
              <ul className="space-y-5">
                {state.goals.map((goal) => (
                  <li key={goal.id} className="space-y-2 pb-4 border-b border-[#F3EFFA] dark:border-[#262039] last:border-0 last:pb-0">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[#1E1B2E] dark:text-[#F5F3FB]">
                          {goal.title}
                        </p>
                        <p className="text-xs text-[#645E7A] dark:text-[#9D95B5] mt-0.5">
                          {goal.target}
                          {goal.note ? ` · ${goal.note}` : ''}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => deleteGoal(goal.id)}
                        aria-label={`Delete goal "${goal.title}"`}
                        className="p-1.5 rounded-lg text-[#8E87A5] hover:text-[#DC2626] transition-colors shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="flex items-center gap-3">
                      <input
                        type="range"
                        min={0}
                        max={100}
                        step={5}
                        value={goal.progress}
                        onChange={(e) =>
                          updateGoal(goal.id, { progress: Number(e.target.value) })
                        }
                        aria-label={`Progress for ${goal.title}`}
                        className="flex-1 accent-[#6D4AFF]"
                      />
                      <span className="font-mono text-xs font-medium tabular-nums text-[#5935EB] dark:text-[#C4B5FD] w-9 text-right">
                        {goal.progress}%
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Study Milestones */}
          <div className="rounded-3xl ff-card p-6">
            <div className="flex items-center gap-2 mb-4">
              <Award className="w-4 h-4 text-[#7658D9] dark:text-[#A78BFA]" />
              <h2 className="font-journal text-[22px] font-semibold leading-tight text-[#251D3D] dark:text-[#F5F3FB]">
                Study milestones
              </h2>
            </div>

            <ul className="space-y-3">
              {milestones.map((m) => (
                <li
                  key={m.id}
                  className="flex items-center justify-between gap-3 py-2 border-b border-[#F3EFFA] dark:border-[#262039] last:border-0"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                        m.unlocked
                          ? 'bg-[#ECE6FF] dark:bg-[#2F2550] text-[#5935EB] dark:text-[#C4B5FD]'
                          : 'bg-[#F5F3FA] dark:bg-[#231E34] text-[#9D95B5]'
                      }`}
                    >
                      <Check className="w-3.5 h-3.5" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[#1E1B2E] dark:text-[#F5F3FB] truncate">
                        {m.title}
                      </p>
                      <p className="text-xs text-[#645E7A] dark:text-[#9D95B5] truncate">
                        {m.detail}
                      </p>
                    </div>
                  </div>
                  <span className="font-mono text-xs tabular-nums text-[#645E7A] dark:text-[#A49DBB] shrink-0">
                    {m.unlocked ? 'Unlocked' : m.progress}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Right: Curated Quotes Library */}
        <section className="lg:col-span-7 rounded-3xl ff-card">
          <div className="p-6 border-b border-[#F1ECFA] dark:border-[#28223C] space-y-4">
            <h2 className="font-journal text-[22px] font-semibold leading-tight text-[#251D3D] dark:text-[#F5F3FB]">
              Quotes library
            </h2>
            <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#F3EFFB] dark:bg-[#252038] w-fit">
              {(['All', 'Saved', 'Focus', 'Consistency', 'Calm', 'Growth'] as QuoteFilter[]).map(
                (f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setQuoteFilter(f)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                      quoteFilter === f
                        ? 'bg-white dark:bg-[#352C52] text-[#1E1B2E] dark:text-[#F5F3FB] shadow-sm'
                        : 'text-[#645E7A] dark:text-[#A49DBB] hover:text-[#1E1B2E] dark:hover:text-white'
                    }`}
                  >
                    {f}
                  </button>
                )
              )}
            </div>
          </div>

          {visibleQuotes.length === 0 ? (
            <div className="p-12 text-center text-sm text-[#645E7A] dark:text-[#9D95B5]">
              No saved quotes yet. Bookmark quotes you want to return to.
            </div>
          ) : (
            <ul className="divide-y divide-[#F3EFFA] dark:divide-[#262039]">
              {visibleQuotes.map((quote) => {
                const saved = state.savedQuoteIds.includes(quote.id);
                return (
                  <li key={quote.id} className="px-6 py-5 flex items-start justify-between gap-4">
                    <div className="min-w-0 flex-1">
                      <p className="font-journal italic text-lg sm:text-[19px] leading-relaxed text-[#2D2246] dark:text-[#EDE9F9]">
                        “{quote.text}”
                      </p>
                      <p className="mt-2 text-xs text-[#645E7A] dark:text-[#9D95B5]">
                        {quote.author}
                        <span className="mx-1.5" aria-hidden="true">·</span>
                        {quote.category}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleCopyQuote(quote.text, quote.author)}
                        aria-label="Copy quote"
                        className="p-2 rounded-lg text-[#645E7A] dark:text-[#9D95B5] hover:bg-[#F3EFFB] dark:hover:bg-[#2A2340] transition-colors"
                      >
                        <Copy className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleSaveQuote(quote.id)}
                        aria-label={saved ? 'Remove bookmark' : 'Bookmark quote'}
                        className={`p-2 rounded-lg transition-colors ${
                          saved
                            ? 'text-[#6D4AFF] dark:text-[#A78BFA] bg-[#F3EFFB] dark:bg-[#2B2344]'
                            : 'text-[#645E7A] dark:text-[#9D95B5] hover:bg-[#F3EFFB] dark:hover:bg-[#2A2340]'
                        }`}
                      >
                        <Bookmark className="w-4 h-4" fill={saved ? 'currentColor' : 'none'} />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      <Modal
        open={goalModalOpen}
        onClose={() => setGoalModalOpen(false)}
        title="Add personal study goal"
        description="Write a concrete milestone or intention to keep yourself centered."
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleCreateGoal} className="space-y-4">
          <div>
            <label htmlFor="goal-title" className="block text-xs font-medium text-[#423C58] dark:text-[#CFC8E3] mb-1.5">
              Goal title
            </label>
            <input
              id="goal-title"
              type="text"
              value={goalTitle}
              onChange={(e) => {
                setGoalTitle(e.target.value);
                if (goalError) setGoalError('');
              }}
              placeholder="e.g., Finish calculus practice exams calmly"
              autoFocus
              className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-[#FAF9FD] dark:bg-[#14111E] border border-[#E2DAEF] dark:border-[#322B4A] text-[#1E1B2E] dark:text-[#F5F3FB] focus:border-[#6D4AFF] outline-none"
            />
            {goalError && <p className="mt-1 text-xs text-[#DC2626]">{goalError}</p>}
          </div>

          <div>
            <label htmlFor="goal-target" className="block text-xs font-medium text-[#423C58] dark:text-[#CFC8E3] mb-1.5">
              Timeframe
            </label>
            <input
              id="goal-target"
              type="text"
              value={goalTarget}
              onChange={(e) => setGoalTarget(e.target.value)}
              placeholder="e.g., This Week, End of Month"
              className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-[#FAF9FD] dark:bg-[#14111E] border border-[#E2DAEF] dark:border-[#322B4A] text-[#1E1B2E] dark:text-[#F5F3FB] focus:border-[#6D4AFF] outline-none"
            />
          </div>

          <div>
            <label htmlFor="goal-note" className="block text-xs font-medium text-[#423C58] dark:text-[#CFC8E3] mb-1.5">
              Why it matters (optional)
            </label>
            <input
              id="goal-note"
              type="text"
              value={goalNote}
              onChange={(e) => setGoalNote(e.target.value)}
              placeholder="A brief reminder to yourself"
              className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-[#FAF9FD] dark:bg-[#14111E] border border-[#E2DAEF] dark:border-[#322B4A] text-[#1E1B2E] dark:text-[#F5F3FB] focus:border-[#6D4AFF] outline-none"
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setGoalModalOpen(false)}
              className="px-4 py-2 text-sm font-medium rounded-xl text-[#423C58] dark:text-[#D1CBE3] bg-[#F3EFFB] dark:bg-[#2A243F]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-sm font-medium rounded-xl text-white bg-[#6D4AFF] hover:bg-[#5935EB]"
            >
              Save Goal
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
