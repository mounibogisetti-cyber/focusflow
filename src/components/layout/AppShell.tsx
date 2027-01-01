import React, { useState } from 'react';
import { BellRing } from 'lucide-react';
import { Sidebar } from './Sidebar';
import { TopBar } from './TopBar';
import { ToastContainer } from '../ui/Toast';
import { OfflineIndicator } from '../pwa/OfflineIndicator';
import { TaskModal } from '../planner/TaskModal';
import { useFocusFlow } from '../../context/FocusFlowContext';
import type { StudyTask } from '../../types';
import { formatTime12h } from '../../utils/date';

interface AppShellProps {
  children: React.ReactNode;
}

export function AppShell({ children }: AppShellProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [quickTaskOpen, setQuickTaskOpen] = useState(false);
  const {
    firebaseAuth,
    addTask,
    ringingAlarm,
    dismissRingingAlarm,
    snoozeRingingAlarm,
    cycle,
  } = useFocusFlow();

  if (!firebaseAuth.authReady || !firebaseAuth.user) {
    return null;
  }

  const handleSaveTask = (data: Omit<StudyTask, 'id' | 'createdAt' | 'completed'>) => {
    if (!firebaseAuth.user) return;
    addTask(data);
  };

  return (
    <div className="min-h-screen flex text-[#282136] dark:text-[#F4F2FA] transition-colors duration-200">
      <Sidebar mobileOpen={mobileOpen} onCloseMobile={() => setMobileOpen(false)} />

      <div className="flex-1 min-w-0 flex flex-col">
        <TopBar
          onOpenMobileMenu={() => setMobileOpen(true)}
          onQuickAddTask={() => {
            if (firebaseAuth.user) setQuickTaskOpen(true);
          }}
        />

        {/* Active Study Cycle Transition Alert Banner */}
        {cycle.alert && (
          <div className="bg-gradient-to-r from-[#5538B8] via-[#7658D9] to-[#4E9E82] text-white px-4 sm:px-6 lg:px-8 py-3 shadow-md">
            <div className="max-w-[1280px] mx-auto flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-8 h-8 rounded-xl bg-white/18 flex items-center justify-center shrink-0">
                  <BellRing className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-semibold truncate">{cycle.alert.title}</p>
                  <p className="text-xs text-white/85 truncate">{cycle.alert.body}</p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => cycle.snoozeAlert(5)}
                  className="px-3.5 py-1.5 rounded-xl text-xs font-medium bg-white/18 hover:bg-white/28 text-white transition-colors"
                >
                  Snooze 5m
                </button>
                <button
                  type="button"
                  onClick={() => {
                    cycle.dismissAlert();
                  }}
                  className="px-3.5 py-1.5 rounded-xl text-xs font-medium bg-white text-[#5538B8] hover:bg-[#F3EFFB] transition-colors"
                >
                  Dismiss
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Active Ringing Alarm Banner */}
        {ringingAlarm && (
          <div className="bg-gradient-to-r from-[#7658D9] via-[#6645D8] to-[#9868C8] text-white px-4 sm:px-6 lg:px-8 py-3 shadow-md">
            <div className="max-w-[1280px] mx-auto flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-8 h-8 rounded-xl bg-white/18 flex items-center justify-center shrink-0">
                  <BellRing className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-semibold truncate">
                    {ringingAlarm.label} · {formatTime12h(ringingAlarm.time)}
                  </p>
                  {ringingAlarm.note && (
                    <p className="text-xs text-white/85 truncate">{ringingAlarm.note}</p>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={snoozeRingingAlarm}
                  className="px-3.5 py-1.5 rounded-xl text-xs font-medium bg-white/18 hover:bg-white/28 text-white transition-colors"
                >
                  Snooze 5m
                </button>
                <button
                  type="button"
                  onClick={dismissRingingAlarm}
                  className="px-3.5 py-1.5 rounded-xl text-xs font-medium bg-white text-[#5538B8] hover:bg-[#F3EFFB] transition-colors"
                >
                  Dismiss
                </button>
              </div>
            </div>
          </div>
        )}

        <main className="flex-1 w-full max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-7 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
          {children}
        </main>
      </div>

      <TaskModal
        open={quickTaskOpen}
        onClose={() => setQuickTaskOpen(false)}
        onSave={handleSaveTask}
      />
      <OfflineIndicator />
      <ToastContainer />
    </div>
  );
}
