import { useState } from 'react';
import {
  LayoutDashboard,
  Timer,
  Bell,
  CalendarCheck2,
  ShieldAlert,
  Sparkles,
  BarChart3,
  Settings,
  X,
  Play,
  Pause,
  LogOut,
  Repeat,
} from 'lucide-react';
import type { PageId } from '../../types';
import { useFocusFlow } from '../../context/FocusFlowContext';
import { QUOTES_LIBRARY, STUDENT_AVATAR_URL } from '../../data/initialData';
import { formatTimeDisplay } from '../../utils/date';
import { formatCountdownHMS } from '../../utils/cycleEngine';
import { FlowerBlossom, StarCluster } from '../ui/BotanicalDecor';
import { PWAInstallButton } from '../pwa/PWAInstallButton';

interface SidebarProps {
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: { id: PageId; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'timer', label: 'Focus Timer', icon: Timer },
  { id: 'cycles', label: 'Study Cycles', icon: Repeat },
  { id: 'alarms', label: 'Alarm Manager', icon: Bell },
  { id: 'planner', label: 'Study Planner', icon: CalendarCheck2 },
  { id: 'distractions', label: 'Distraction Control', icon: ShieldAlert },
  { id: 'motivation', label: 'Motivational Quotes', icon: Sparkles },
  { id: 'analytics', label: 'Progress Tracker', icon: BarChart3 },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export function Sidebar({ mobileOpen, onCloseMobile }: SidebarProps) {
  const { activePage, setActivePage, state, timer, cycle, firebaseAuth } = useFocusFlow();
  const [imgError, setImgError] = useState(false);

  const initials =
    state.settings.name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((n) => n[0]?.toUpperCase() || '')
      .join('') || 'S';

  const handleNav = (id: PageId) => {
    setActivePage(id);
    onCloseMobile();
  };

  const dailyQuote =
    QUOTES_LIBRARY.find((q) => q.id === state.dailyQuoteId) ?? QUOTES_LIBRARY[0];

  const sidebarContent = (
    <div className="relative flex flex-col h-full bg-[#FEFCFB]/88 dark:bg-[#191426]/90 backdrop-blur-xl border-r border-[#EAE0F6] dark:border-[#2E2547] overflow-hidden">
      {/* Subtle botanical blossom watermark in corner */}
      <FlowerBlossom className="pointer-events-none absolute -top-7 -right-7 w-28 h-28 text-[#E0D2F7]/55 dark:text-[#3A2E5C]/35" />

      {/* Bespoke FocusFlow Brand Logo */}
      <div className="relative flex items-center justify-between px-5 pt-6 pb-5 shrink-0">
        <button
          type="button"
          onClick={() => handleNav('dashboard')}
          className="flex items-center gap-3 text-left group whitespace-nowrap shrink-0"
        >
          <span className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[#8869F0] via-[#6F4FD9] to-[#B792D8] flex items-center justify-center text-white shadow-[0_8px_20px_-6px_rgba(102,69,216,0.5)] transition-transform duration-200 group-hover:scale-105">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path
                d="M12 3.5C12 8.2 15.8 12 20.5 12C15.8 12 12 15.8 12 20.5C12 15.8 8.2 12 3.5 12C8.2 12 12 8.2 12 3.5Z"
                stroke="currentColor"
                strokeWidth="1.75"
                strokeLinejoin="round"
              />
              <circle cx="12" cy="12" r="1.6" fill="currentColor" />
            </svg>
          </span>
          <div className="flex flex-col leading-none">
            <span className="font-journal text-[25px] font-semibold tracking-tight text-[#282136] dark:text-[#F8F5FD]">
              FocusFlow
            </span>
            <span className="text-[10.5px] tracking-[0.12em] uppercase text-[#8B7FA5] dark:text-[#9D92B8] mt-1">
              Study Journal
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="md:hidden p-2 -mr-1 rounded-xl text-[#726888] dark:text-[#A49DBB] hover:bg-[#F3ECFC] dark:hover:bg-[#2A243F] transition-colors"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Navigation links */}
      <nav aria-label="Primary navigation" className="relative flex-1 px-3 py-1 space-y-1 overflow-y-auto">
        {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
          const isActive = activePage === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => handleNav(id)}
              aria-current={isActive ? 'page' : undefined}
              className={`group w-full flex items-center gap-3 px-2.5 py-2 rounded-2xl text-[13.5px] font-medium transition-all duration-150 whitespace-nowrap ${
                isActive
                  ? 'bg-gradient-to-r from-[#EFE7FC] via-[#F5EFFC] to-[#FAF0F5] dark:from-[#2E2350] dark:to-[#2B1F3F] text-[#5538B8] dark:text-[#D7C9FF] shadow-[0_4px_14px_-8px_rgba(102,69,216,0.3)]'
                  : 'text-[#5C5372] dark:text-[#AFA7C7] hover:bg-[#F6F1FC]/90 dark:hover:bg-[#231D36] hover:text-[#282136] dark:hover:text-[#F6F4FB]'
              }`}
            >
              <span
                className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 transition-all duration-150 ${
                  isActive
                    ? 'bg-white dark:bg-[#3B2E64] text-[#6D4BD6] dark:text-[#CCBFFF] shadow-sm shadow-[#6D4BD6]/15'
                    : 'text-[#9085AA] dark:text-[#847BA0] group-hover:bg-white/80 dark:group-hover:bg-[#2C2446] group-hover:text-[#6645D8] dark:group-hover:text-[#BBA7FF]'
                }`}
              >
                <Icon className="w-[16px] h-[16px]" strokeWidth={isActive ? 2.1 : 1.75} />
              </span>
              <span className="truncate flex-1 text-left">{label}</span>
              {isActive && (
                <span
                  aria-hidden="true"
                  className="w-1.5 h-1.5 rounded-full bg-[#7658D9] dark:bg-[#C1AEFF] mr-1 shrink-0"
                />
              )}
            </button>
          );
        })}
      </nav>

      {/* Live running study cycle mini-strip */}
      {activePage !== 'cycles' &&
        cycle.runtime &&
        (cycle.runtime.status === 'running' ||
          cycle.runtime.status === 'paused' ||
          cycle.runtime.status === 'scheduled') && (
          <div className="mx-3 mb-2.5 p-3 rounded-2xl ff-card-lavender flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => handleNav('cycles')}
              className="flex flex-col items-start min-w-0 flex-1 text-left"
            >
              <span className="text-[11px] font-medium text-[#726888] dark:text-[#A49DBB] truncate w-full">
                {cycle.runtime.status === 'scheduled'
                  ? 'Cycle scheduled'
                  : cycle.currentBlock?.type === 'break'
                  ? 'Cycle break'
                  : cycle.currentBlock?.subject || 'Study cycle'}
              </span>
              <span className="font-mono text-base font-semibold tabular-nums text-[#5538B8] dark:text-[#CEBFFF]">
                {formatCountdownHMS(cycle.remainingSeconds)}
              </span>
            </button>
            {cycle.runtime.status !== 'scheduled' && (
              <button
                type="button"
                onClick={cycle.runtime.status === 'running' ? cycle.pauseCycle : cycle.resumeCycle}
                aria-label={cycle.runtime.status === 'running' ? 'Pause cycle' : 'Resume cycle'}
                className="w-9 h-9 rounded-xl ff-btn-primary flex items-center justify-center shrink-0"
              >
                {cycle.runtime.status === 'running' ? (
                  <Pause className="w-4 h-4" />
                ) : (
                  <Play className="w-4 h-4 ml-0.5" />
                )}
              </button>
            )}
          </div>
        )}

      {/* Live running timer mini-strip when browsing other pages */}
      {activePage !== 'timer' && (timer.isRunning || timer.secondsLeft !== timer.totalSeconds) && (
        <div className="mx-3 mb-2.5 p-3 rounded-2xl ff-card-lavender flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => handleNav('timer')}
            className="flex flex-col items-start min-w-0 flex-1 text-left"
          >
            <span className="text-[11px] font-medium text-[#726888] dark:text-[#A49DBB] truncate">
              {timer.mode === 'focus'
                ? 'Focusing now'
                : timer.mode === 'shortBreak'
                ? 'Short break'
                : 'Long break'}
            </span>
            <span className="font-mono text-base font-semibold tabular-nums text-[#5538B8] dark:text-[#CEBFFF]">
              {formatTimeDisplay(timer.secondsLeft)}
            </span>
          </button>
          <button
            type="button"
            onClick={timer.toggleTimer}
            aria-label={timer.isRunning ? 'Pause timer' : 'Resume timer'}
            className="w-9 h-9 rounded-xl ff-btn-primary flex items-center justify-center shrink-0"
          >
            {timer.isRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
          </button>
        </div>
      )}

      {/* Small cozy motivational note in sidebar */}
      <button
        type="button"
        onClick={() => handleNav('motivation')}
        className="mx-3 mb-3 p-3.5 rounded-2xl ff-card-blush text-left relative overflow-hidden group transition-transform duration-200 hover:-translate-y-0.5 shrink-0"
      >
        <StarCluster className="pointer-events-none absolute -top-1 right-0 w-12 h-9 text-[#C4A6DC]/65 dark:text-[#7D5AA6]/55" />
        <p className="text-[10.5px] font-medium tracking-wide text-[#8A6D9C] dark:text-[#CFAFDE] mb-1">
          Quiet reminder
        </p>
        <p className="font-journal italic text-[14.5px] leading-snug text-[#392C4A] dark:text-[#EFE8FA] line-clamp-2 pr-3">
          “{dailyQuote.text}”
        </p>
      </button>

      {/* Account / Profile footer */}
      <div className="relative p-3 border-t border-[#EFE7F8] dark:border-[#2C2444] shrink-0 space-y-2">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => handleNav('settings')}
            className="flex-1 min-w-0 flex items-center gap-3 p-1.5 rounded-2xl hover:bg-[#F6F1FC] dark:hover:bg-[#231D36] transition-colors text-left"
          >
            {firebaseAuth.user?.photoURL && !imgError ? (
              <img
                src={firebaseAuth.user.photoURL}
                alt={firebaseAuth.user.displayName || state.settings.name}
                referrerPolicy="no-referrer"
                onError={() => setImgError(true)}
                className="w-9 h-9 rounded-full object-cover shrink-0 ring-2 ring-[#E8DCF8] dark:ring-[#3A2F5A]"
              />
            ) : state.settings.useAvatarImage && !imgError ? (
              <img
                src={STUDENT_AVATAR_URL}
                alt={state.settings.name}
                referrerPolicy="no-referrer"
                onError={() => setImgError(true)}
                className="w-9 h-9 rounded-full object-cover shrink-0 ring-2 ring-[#E8DCF8] dark:ring-[#3A2F5A]"
              />
            ) : (
              <div className="w-9 h-9 rounded-full bg-[#EFE7FC] dark:bg-[#2D2548] text-[#5538B8] dark:text-[#C4B5FD] text-xs font-semibold flex items-center justify-center shrink-0">
                {initials}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <p className="text-[13px] font-medium text-[#282136] dark:text-[#F5F3FB] truncate">
                {firebaseAuth.user?.displayName || state.settings.name || 'Student'}
              </p>
              <p className="text-[11.5px] text-[#726888] dark:text-[#9D95B5] truncate">
                {firebaseAuth.syncing
                  ? 'Syncing to cloud…'
                  : firebaseAuth.user?.email || 'Cloud synced'}
              </p>
            </div>
          </button>
          <button
            type="button"
            onClick={() => {
              void firebaseAuth.signOutUser();
              onCloseMobile();
            }}
            aria-label="Sign out"
            title="Sign out"
            className="p-2 rounded-xl text-[#7D7296] dark:text-[#9D95B5] hover:bg-[#FEE2E2]/70 dark:hover:bg-[#3A1E26] hover:text-[#DC2626] dark:hover:text-[#FCA5A5] transition-colors shrink-0"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>

        <PWAInstallButton variant="sidebar" />

        <div className="flex items-center justify-center gap-3 pt-0.5 text-[11px] text-[#7D7296] dark:text-[#9D95B5]">
          <button
            type="button"
            onClick={() => handleNav('getting-started')}
            className={`hover:text-[#5538B8] dark:hover:text-[#D5C9FF] transition-colors ${
              activePage === 'getting-started' ? 'text-[#5538B8] dark:text-[#D5C9FF] font-medium' : ''
            }`}
          >
            Getting Started
          </button>
          <span aria-hidden="true">·</span>
          <button
            type="button"
            onClick={() => handleNav('privacy')}
            className={`hover:text-[#5538B8] dark:hover:text-[#D5C9FF] transition-colors ${
              activePage === 'privacy' ? 'text-[#5538B8] dark:text-[#D5C9FF] font-medium' : ''
            }`}
          >
            Privacy
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Permanent left sidebar on tablet & desktop (md+) */}
      <aside className="hidden md:block w-[256px] shrink-0 h-screen sticky top-0 z-30">
        {sidebarContent}
      </aside>

      {/* Slide-over drawer on narrow mobile screens only */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div
            className="fixed inset-0 bg-[#282136]/35 backdrop-blur-[3px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative w-72 max-w-[85vw] h-full shadow-2xl animate-page-in">
            {sidebarContent}
          </aside>
        </div>
      )}
    </>
  );
}
