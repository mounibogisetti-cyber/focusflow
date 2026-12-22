import { Menu, Play, Plus } from 'lucide-react';
import type { PageId } from '../../types';
import { useFocusFlow } from '../../context/FocusFlowContext';
import { formatFullDate } from '../../utils/date';

interface TopBarProps {
  onOpenMobileMenu: () => void;
  onQuickAddTask: () => void;
}

const PAGE_TITLES: Record<PageId, string> = {
  dashboard: 'Dashboard',
  timer: 'Focus Timer',
  cycles: 'Study Cycles',
  alarms: 'Alarm Manager',
  planner: 'Study Planner',
  distractions: 'Distraction Control',
  motivation: 'Motivational Quotes',
  analytics: 'Progress Tracker',
  settings: 'Settings',
  'getting-started': 'Getting Started',
  privacy: 'Privacy Policy',
};

export function TopBar({ onOpenMobileMenu, onQuickAddTask }: TopBarProps) {
  const { activePage, setActivePage } = useFocusFlow();

  // On desktop dashboard, hide bulky SaaS top bar so the magazine welcome hero sits right at the top.
  const isDashboard = activePage === 'dashboard';

  return (
    <header
      className={`sticky top-0 z-20 h-14 bg-[#FCF9F7]/75 dark:bg-[#15111F]/80 backdrop-blur-xl border-b border-[#ECE2F6]/80 dark:border-[#2A2340]/75 ${
        isDashboard ? 'md:hidden' : ''
      }`}
    >
      <div className="h-full max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Open navigation menu"
            className="md:hidden p-2 -ml-2 rounded-xl text-[#4C4261] dark:text-[#D1CBE3] hover:bg-[#F0E9FC] dark:hover:bg-[#241F36] transition-colors shrink-0"
          >
            <Menu className="w-5 h-5" />
          </button>
          <div className="min-w-0 flex items-baseline gap-3">
            <h1 className="font-journal text-2xl font-semibold tracking-tight text-[#282136] dark:text-[#F6F4FB] truncate">
              {PAGE_TITLES[activePage]}
            </h1>
            <span className="hidden lg:inline text-xs text-[#857A9E] dark:text-[#9D95B5] whitespace-nowrap shrink-0">
              {formatFullDate()}
            </span>
          </div>
        </div>

        <div className="flex items-center shrink-0">
          {activePage === 'planner' || activePage === 'dashboard' ? (
            <button
              type="button"
              onClick={onQuickAddTask}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-2xl text-xs font-medium ff-btn-primary whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Task</span>
            </button>
          ) : activePage !== 'timer' && activePage !== 'alarms' ? (
            <button
              type="button"
              onClick={() => setActivePage('timer')}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-2xl text-xs font-medium ff-btn-primary whitespace-nowrap shrink-0"
            >
              <Play className="w-3 h-3" />
              <span>Start Focus</span>
            </button>
          ) : null}
        </div>
      </div>
    </header>
  );
}
