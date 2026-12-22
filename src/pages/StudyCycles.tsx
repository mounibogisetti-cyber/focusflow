import { useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useFocusFlow } from '../context/FocusFlowContext';
import type { StudyCycleConfig } from '../types';
import { formatDurationShort } from '../utils/cycleEngine';
import { CycleHeroTimer } from '../components/cycles/CycleHeroTimer';
import { CycleTimeline } from '../components/cycles/CycleTimeline';
import { CycleBuilderModal } from '../components/cycles/CycleBuilderModal';
import { ExtensionBridgeCard } from '../components/cycles/ExtensionBridgeCard';

export function StudyCycles() {
  const { cycle } = useFocusFlow();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<StudyCycleConfig | null>(null);

  const openNew = () => {
    setEditing(null);
    setModalOpen(true);
  };

  const openEdit = (cfg: StudyCycleConfig) => {
    setEditing(cfg);
    setModalOpen(true);
  };

  return (
    <div className="space-y-6 animate-page-in">
      {/* Header Row */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-journal italic text-lg text-[#7658D9] dark:text-[#C5B4FF] leading-none">
            Automatic rotation &amp; rest rhythm
          </p>
          <h2 className="font-journal text-3xl sm:text-[38px] leading-tight font-semibold text-[#282136] dark:text-[#FAF7FE]">
            Study Cycles
          </h2>
        </div>

        <button
          type="button"
          onClick={openNew}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-2xl text-xs font-medium ff-btn-primary whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          New Study Cycle
        </button>
      </div>

      {/* Main Asymmetric 2-Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-5">
          <CycleHeroTimer
            onEditConfig={() => {
              if (cycle.selectedConfig) openEdit(cycle.selectedConfig);
              else openNew();
            }}
          />

          {/* Saved Cycle Rotations List */}
          <article className="rounded-[28px] ff-card p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-journal text-[22px] leading-none font-semibold text-[#282136] dark:text-[#F6F4FB]">
                Saved Rotations
              </h3>
              <span className="text-xs text-[#84799C] dark:text-[#9D95B5] tabular-nums">
                {cycle.configs.length} {cycle.configs.length === 1 ? 'cycle' : 'cycles'}
              </span>
            </div>

            {cycle.configs.length === 0 ? (
              <p className="text-sm text-[#7D7296] dark:text-[#9D95B5] py-4 text-center">
                No study cycles yet. Create one to automate your subject rotation and breaks.
              </p>
            ) : (
              <ul className="space-y-2.5">
                {cycle.configs.map((cfg) => {
                  const isSelected = cycle.selectedConfig?.id === cfg.id;
                  const isRunningThis =
                    cycle.runtime?.cycleId === cfg.id && cycle.runtime.status === 'running';
                  return (
                    <li
                      key={cfg.id}
                      onClick={() => cycle.selectConfig(cfg.id)}
                      className={`group cursor-pointer rounded-2xl px-4 py-3.5 transition-all border ${
                        isSelected
                          ? 'bg-[#F5EEFD] dark:bg-[#292043] border-[#D8C6F5] dark:border-[#493872]'
                          : 'bg-[#FCFAFE] dark:bg-[#1B1628] border-[#EFE8F9] dark:border-[#2C2444] hover:border-[#D9CAF3]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-[#282136] dark:text-[#F5F2FB] truncate flex items-center gap-2">
                            <span className="truncate">{cfg.name}</span>
                            {isRunningThis && (
                              <span className="text-[10.5px] font-medium text-[#6645D8] dark:text-[#C8B7FF]">
                                Active
                              </span>
                            )}
                          </p>
                          <p className="mt-1 text-xs text-[#7B6D9A] dark:text-[#A49DBB] tabular-nums">
                            {cfg.subjects.length}{' '}
                            {cfg.subjects.length === 1 ? 'subject' : 'subjects'} ·{' '}
                            {formatDurationShort(cfg.studyDurationValue, cfg.studyDurationUnit)}{' '}
                            study ·{' '}
                            {formatDurationShort(cfg.breakDurationValue, cfg.breakDurationUnit)}{' '}
                            break every {cfg.breakFrequency} · {cfg.totalSessions} sessions
                          </p>
                          <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-[#6E6489] dark:text-[#B3A8CC]">
                            {cfg.subjects.map((sub) => (
                              <span key={sub.id} className="inline-flex items-center gap-1">
                                <span
                                  className="w-2 h-2 rounded-full"
                                  style={{ backgroundColor: sub.color }}
                                />
                                {sub.name}
                              </span>
                            ))}
                          </div>
                        </div>

                        <div
                          className="flex items-center gap-1 shrink-0"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            onClick={() => openEdit(cfg)}
                            aria-label={`Edit ${cfg.name}`}
                            className="p-1.5 rounded-xl text-[#7D7296] hover:bg-white dark:hover:bg-[#352C52] transition-colors"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => cycle.deleteConfig(cfg.id)}
                            aria-label={`Delete ${cfg.name}`}
                            className="p-1.5 rounded-xl text-[#8E7EAD] hover:text-[#C53054] transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </article>
        </div>

        {/* Right Column: Visual Timeline & Background Alert Bridge */}
        <div className="lg:col-span-5 space-y-5">
          <CycleTimeline />
          <ExtensionBridgeCard />
        </div>
      </div>

      <CycleBuilderModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        existing={editing}
        onSave={(draft, existingId) => {
          const saved = cycle.saveConfig(draft, existingId);
          cycle.selectConfig(saved.id);
        }}
      />
    </div>
  );
}
