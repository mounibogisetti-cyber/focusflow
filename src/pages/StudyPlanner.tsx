import { useMemo, useState } from 'react';
import {
  Check,
  Pencil,
  Trash2,
  Play,
  Search,
  Plus,
} from 'lucide-react';
import { useFocusFlow } from '../context/FocusFlowContext';
import type { StudyTask, TaskPriority } from '../types';
import { SUBJECTS, SUBJECT_COLORS } from '../data/initialData';
import {
  formatShortDate,
  formatTime12h,
  getLocalDateString,
  formatMinutesToHours,
} from '../utils/date';
import { TaskModal } from '../components/planner/TaskModal';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';

type FilterTab = 'all' | 'today' | 'upcoming' | 'completed';
type SortOption = 'date' | 'priority' | 'duration';

const PRIORITY_RANK: Record<TaskPriority, number> = {
  high: 0,
  medium: 1,
  low: 2,
};

export function StudyPlanner() {
  const {
    state,
    timer,
    setActivePage,
    addTask,
    updateTask,
    toggleTaskComplete,
    deleteTask,
  } = useFocusFlow();

  const [tab, setTab] = useState<FilterTab>('all');
  const [subjectFilter, setSubjectFilter] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('date');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<StudyTask | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<StudyTask | null>(null);

  const today = getLocalDateString();

  const filteredTasks = useMemo(() => {
    const query = search.trim().toLowerCase();
    return state.tasks
      .filter((t) => {
        if (tab === 'today') return t.dueDate === today;
        if (tab === 'upcoming') return t.dueDate > today && !t.completed;
        if (tab === 'completed') return t.completed;
        return true;
      })
      .filter((t) => (subjectFilter === 'all' ? true : t.subject === subjectFilter))
      .filter((t) =>
        query
          ? t.title.toLowerCase().includes(query) ||
            t.subject.toLowerCase().includes(query) ||
            (t.notes || '').toLowerCase().includes(query)
          : true
      )
      .sort((a, b) => {
        if (a.completed !== b.completed && tab !== 'completed') {
          return a.completed ? 1 : -1;
        }
        if (sortBy === 'priority') {
          return PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
        }
        if (sortBy === 'duration') {
          return b.estimatedMinutes - a.estimatedMinutes;
        }
        const dateCmp = a.dueDate.localeCompare(b.dueDate);
        if (dateCmp !== 0) return dateCmp;
        return (a.scheduledTime || '').localeCompare(b.scheduledTime || '');
      });
  }, [state.tasks, tab, subjectFilter, search, sortBy, today]);

  const pendingCount = state.tasks.filter((t) => !t.completed).length;
  const completedCount = state.tasks.filter((t) => t.completed).length;
  const plannedMinutesToday = state.tasks
    .filter((t) => t.dueDate === today && !t.completed)
    .reduce((acc, t) => acc + t.estimatedMinutes, 0);

  const handleSave = (
    data: Omit<StudyTask, 'id' | 'createdAt' | 'completed'>,
    editingId?: string
  ) => {
    if (editingId) {
      updateTask(editingId, data);
    } else {
      addTask(data);
    }
    setEditingTask(null);
  };

  return (
    <div className="space-y-6 animate-page-in">
      {/* Compact Summary Row */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-3xl ff-card p-5">
          <p className="text-xs text-[#645E7A] dark:text-[#9D95B5]">Pending tasks</p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#1E1B2E] dark:text-[#F5F3FB]">
            {pendingCount}
          </p>
        </div>
        <div className="rounded-3xl ff-card p-5">
          <p className="text-xs text-[#645E7A] dark:text-[#9D95B5]">Planned left today</p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#1E1B2E] dark:text-[#F5F3FB]">
            {formatMinutesToHours(plannedMinutesToday)}
          </p>
        </div>
        <div className="rounded-3xl ff-card p-5">
          <p className="text-xs text-[#645E7A] dark:text-[#9D95B5]">Completed total</p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#1E1B2E] dark:text-[#F5F3FB]">
            {completedCount}
          </p>
        </div>
      </section>

      {/* Main Planner Container */}
      <section className="rounded-3xl ff-card">
        {/* Toolbar */}
        <div className="p-5 border-b border-[#F1ECFA] dark:border-[#28223C] space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            {/* Segmented Filter Tabs */}
            <div
              role="tablist"
              aria-label="Task filter"
              className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#F3EFFB] dark:bg-[#252038] overflow-x-auto max-w-full"
            >
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'today', label: 'Today' },
                  { id: 'upcoming', label: 'Upcoming' },
                  { id: 'completed', label: 'Completed' },
                ] as { id: FilterTab; label: string }[]
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={tab === item.id}
                  onClick={() => setTab(item.id)}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                    tab === item.id
                      ? 'bg-white dark:bg-[#352C52] text-[#1E1B2E] dark:text-[#F5F3FB] shadow-sm'
                      : 'text-[#645E7A] dark:text-[#A49DBB] hover:text-[#1E1B2E] dark:hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => {
                setEditingTask(null);
                setModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-medium text-white bg-[#6D4AFF] hover:bg-[#5935EB] transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              New Task
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="sm:col-span-6 relative">
              <Search className="w-4 h-4 text-[#8E87A5] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search tasks, subjects, or notes..."
                aria-label="Search study tasks"
                className="w-full pl-10 pr-3.5 py-2 rounded-xl text-sm bg-[#FAF9FD] dark:bg-[#14111E] border border-[#E2DAEF] dark:border-[#322B4A] text-[#1E1B2E] dark:text-[#F5F3FB] placeholder:text-[#968FAD] focus:border-[#6D4AFF] outline-none"
              />
            </div>

            <select
              value={subjectFilter}
              onChange={(e) => setSubjectFilter(e.target.value)}
              aria-label="Filter by subject"
              className="sm:col-span-3 px-3 py-2 rounded-xl text-sm bg-[#FAF9FD] dark:bg-[#14111E] border border-[#E2DAEF] dark:border-[#322B4A] text-[#1E1B2E] dark:text-[#F5F3FB] focus:border-[#6D4AFF] outline-none"
            >
              <option value="all">All subjects</option>
              {SUBJECTS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              aria-label="Sort tasks"
              className="sm:col-span-3 px-3 py-2 rounded-xl text-sm bg-[#FAF9FD] dark:bg-[#14111E] border border-[#E2DAEF] dark:border-[#322B4A] text-[#1E1B2E] dark:text-[#F5F3FB] focus:border-[#6D4AFF] outline-none"
            >
              <option value="date">Sort by schedule</option>
              <option value="priority">Sort by priority</option>
              <option value="duration">Sort by duration</option>
            </select>
          </div>
        </div>

        {/* Task List */}
        {filteredTasks.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <p className="text-sm text-[#645E7A] dark:text-[#9D95B5]">
              No tasks match your current filter.
            </p>
            <button
              type="button"
              onClick={() => {
                setTab('all');
                setSubjectFilter('all');
                setSearch('');
              }}
              className="mt-3 px-4 py-2 text-xs font-medium rounded-xl text-[#5935EB] dark:text-[#C4B5FD] bg-[#F3EFFB] dark:bg-[#27213B] hover:bg-[#EAE2F8] transition-colors"
            >
              Reset filters
            </button>
          </div>
        ) : (
          <ul className="divide-y divide-[#F3EFFA] dark:divide-[#262039]">
            {filteredTasks.map((task) => (
              <li
                key={task.id}
                className="px-5 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4 hover:bg-[#FAF8FD] dark:hover:bg-[#1F1A2E] transition-colors"
              >
                <div className="flex items-start gap-3.5 min-w-0 flex-1">
                  <button
                    type="button"
                    onClick={() => toggleTaskComplete(task.id)}
                    aria-label={task.completed ? `Mark "${task.title}" incomplete` : `Complete "${task.title}"`}
                    className={`mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                      task.completed
                        ? 'bg-[#6D4AFF] border-[#6D4AFF] text-white'
                        : 'border-[#CFC5E6] dark:border-[#443B61] hover:border-[#6D4AFF]'
                    }`}
                  >
                    {task.completed && <Check className="w-3.5 h-3.5" strokeWidth={2.5} />}
                  </button>

                  <div className="min-w-0 flex-1">
                    <p
                      className={`text-sm font-medium ${
                        task.completed
                          ? 'line-through text-[#8E87A5] dark:text-[#6E6786]'
                          : 'text-[#1E1B2E] dark:text-[#F5F3FB]'
                      }`}
                    >
                      {task.title}
                    </p>
                    <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#645E7A] dark:text-[#9D95B5] tabular-nums">
                      <span
                        style={{
                          color: task.completed
                            ? undefined
                            : SUBJECT_COLORS[task.subject] || '#6D4AFF',
                        }}
                      >
                        {task.subject}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{formatShortDate(task.dueDate)}</span>
                      <span aria-hidden="true">·</span>
                      <span>{formatTime12h(task.scheduledTime) || 'Anytime'}</span>
                      <span aria-hidden="true">·</span>
                      <span>{task.estimatedMinutes} min</span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={
                          !task.completed && task.priority === 'high'
                            ? 'text-[#B45309] dark:text-[#FBBF24] font-medium'
                            : 'capitalize'
                        }
                      >
                        {task.priority === 'high' ? 'High priority' : `${task.priority} priority`}
                      </span>
                    </div>
                    {task.notes && (
                      <p className="mt-1.5 text-xs text-[#78718F] dark:text-[#8F88A8] leading-relaxed">
                        {task.notes}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1.5 pl-8 sm:pl-0 shrink-0">
                  {!task.completed && (
                    <button
                      type="button"
                      onClick={() => {
                        timer.setSelectedTaskId(task.id);
                        timer.setMode('focus');
                        setActivePage('timer');
                      }}
                      title="Start focus timer for this task"
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-[#5935EB] dark:text-[#C4B5FD] bg-[#F3EFFB] dark:bg-[#27213B] hover:bg-[#E7DFFA] transition-colors whitespace-nowrap"
                    >
                      <Play className="w-3 h-3" />
                      Focus
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setEditingTask(task);
                      setModalOpen(true);
                    }}
                    aria-label={`Edit "${task.title}"`}
                    className="p-2 rounded-lg text-[#645E7A] dark:text-[#9D95B5] hover:bg-[#F3EFFB] dark:hover:bg-[#2A2340] hover:text-[#1E1B2E] dark:hover:text-white transition-colors"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(task)}
                    aria-label={`Delete "${task.title}"`}
                    className="p-2 rounded-lg text-[#645E7A] dark:text-[#9D95B5] hover:bg-[#FEE2E2]/70 dark:hover:bg-[#3A1E26] hover:text-[#DC2626] transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <TaskModal
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditingTask(null);
        }}
        editingTask={editingTask}
        onSave={handleSave}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) deleteTask(deleteTarget.id);
        }}
        title="Delete study task?"
        description={
          deleteTarget
            ? `“${deleteTarget.title}” will be removed from your planner.`
            : ''
        }
        confirmLabel="Delete"
        destructive
      />
    </div>
  );
}
