import React, { useEffect, useState } from 'react';
import { Bell, Plus, Pencil, Trash2, Volume2, Clock } from 'lucide-react';
import { useFocusFlow } from '../context/FocusFlowContext';
import type { AlarmSound, StudyAlarm } from '../types';
import { formatTime12h } from '../utils/date';
import { audioEngine } from '../utils/audio';
import { Modal } from '../components/ui/Modal';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const SOUND_OPTIONS: { id: AlarmSound; label: string }[] = [
  { id: 'chime', label: 'Lavender Chime' },
  { id: 'soft', label: 'Soft Harmony' },
  { id: 'bell', label: 'Clear Bell' },
];

export function AlarmManager() {
  const { state, addAlarm, updateAlarm, toggleAlarm, deleteAlarm, showToast } =
    useFocusFlow();

  const [now, setNow] = useState(() => new Date());
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<StudyAlarm | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<StudyAlarm | null>(null);

  // Form fields
  const [label, setLabel] = useState('');
  const [time, setTime] = useState('08:30');
  const [repeatDays, setRepeatDays] = useState<string[]>(['Mon', 'Tue', 'Wed', 'Thu', 'Fri']);
  const [sound, setSound] = useState<AlarmSound>('chime');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const openCreateModal = () => {
    setEditing(null);
    setLabel('');
    setTime('09:00');
    setRepeatDays(['Mon', 'Tue', 'Wed', 'Thu', 'Fri']);
    setSound('chime');
    setNote('');
    setError('');
    setModalOpen(true);
  };

  const openEditModal = (alarm: StudyAlarm) => {
    setEditing(alarm);
    setLabel(alarm.label);
    setTime(alarm.time);
    setRepeatDays(alarm.repeatDays);
    setSound(alarm.sound);
    setNote(alarm.note || '');
    setError('');
    setModalOpen(true);
  };

  const toggleDay = (day: string) => {
    setRepeatDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!label.trim()) {
      setError('Enter a label for this alarm.');
      return;
    }
    if (!/^\d{2}:\d{2}$/.test(time)) {
      setError('Pick a valid time.');
      return;
    }

    if (editing) {
      updateAlarm(editing.id, {
        label: label.trim(),
        time,
        repeatDays,
        sound,
        note: note.trim(),
      });
    } else {
      addAlarm({
        label: label.trim(),
        time,
        repeatDays,
        enabled: true,
        sound,
        note: note.trim(),
      });
    }
    setModalOpen(false);
    setEditing(null);
  };

  const sortedAlarms = [...state.alarms].sort((a, b) => a.time.localeCompare(b.time));
  const enabledCount = sortedAlarms.filter((a) => a.enabled).length;

  const formatRepeat = (days: string[]) => {
    if (days.length === 0) return 'Once';
    if (days.length === 7) return 'Every day';
    if (
      days.length === 5 &&
      ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'].every((d) => days.includes(d))
    ) {
      return 'Weekdays';
    }
    if (days.length === 2 && days.includes('Sat') && days.includes('Sun')) {
      return 'Weekends';
    }
    return days.join(', ');
  };

  return (
    <div className="space-y-6 animate-page-in">
      {/* Live Clock Banner */}
      <section className="rounded-3xl ff-card p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
        <div className="space-y-1">
          <p className="text-xs text-[#645E7A] dark:text-[#9D95B5] inline-flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-[#6D4AFF]" />
            Current local time
          </p>
          <p className="font-mono text-4xl sm:text-5xl font-semibold tabular-nums tracking-tight text-[#1E1B2E] dark:text-[#F6F4FB]">
            {now.toLocaleTimeString('en-US', {
              hour: '2-digit',
              minute: '2-digit',
              second: '2-digit',
            })}
          </p>
          <p className="text-xs text-[#645E7A] dark:text-[#9D95B5]">
            {enabledCount} active {enabledCount === 1 ? 'alarm' : 'alarms'}
            <span className="mx-1.5" aria-hidden="true">·</span>
            Plays gentle Web Audio chime while FocusFlow is open
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-sm font-medium text-white bg-[#6D4AFF] hover:bg-[#5935EB] transition-colors shadow-sm shadow-[#6D4AFF]/20 whitespace-nowrap shrink-0 self-start sm:self-center"
        >
          <Plus className="w-4 h-4" />
          New Alarm
        </button>
      </section>

      {/* Alarms List */}
      <section className="rounded-3xl ff-card">
        <div className="px-6 py-5 border-b border-[#F1ECFA] dark:border-[#28223C]">
          <h2 className="font-display text-base font-semibold text-[#1E1B2E] dark:text-[#F5F3FB]">
            Scheduled study alarms
          </h2>
          <p className="text-xs text-[#645E7A] dark:text-[#9D95B5] mt-0.5">
            Set gentle reminders for study blocks, reviews, and evening wind-downs.
          </p>
        </div>

        {sortedAlarms.length === 0 ? (
          <div className="px-6 py-14 text-center space-y-3">
            <Bell className="w-8 h-8 text-[#C5B9E6] dark:text-[#4F456D] mx-auto" />
            <p className="text-sm text-[#645E7A] dark:text-[#9D95B5]">
              No study alarms yet. Create your first daily study cue.
            </p>
            <button
              type="button"
              onClick={openCreateModal}
              className="px-4 py-2 text-xs font-medium rounded-xl text-[#5935EB] dark:text-[#C4B5FD] bg-[#F3EFFB] dark:bg-[#27213B] hover:bg-[#EAE2F8] transition-colors"
            >
              Add Alarm
            </button>
          </div>
        ) : (
          <ul className="divide-y divide-[#F3EFFA] dark:divide-[#262039]">
            {sortedAlarms.map((alarm) => (
              <li
                key={alarm.id}
                className="px-6 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-[#FAF8FD] dark:hover:bg-[#1F1A2E] transition-colors"
              >
                <div className="flex items-start sm:items-center gap-5 min-w-0 flex-1">
                  <span
                    className={`font-mono text-2xl sm:text-3xl font-semibold tabular-nums shrink-0 ${
                      alarm.enabled
                        ? 'text-[#1E1B2E] dark:text-[#F5F3FB]'
                        : 'text-[#9A93B2] dark:text-[#5F5877]'
                    }`}
                  >
                    {formatTime12h(alarm.time)}
                  </span>

                  <div className="min-w-0 flex-1">
                    <p
                      className={`text-sm font-medium truncate ${
                        alarm.enabled
                          ? 'text-[#1E1B2E] dark:text-[#F5F3FB]'
                          : 'text-[#8E87A5] dark:text-[#6E6786]'
                      }`}
                    >
                      {alarm.label}
                    </p>
                    <p className="mt-0.5 text-xs text-[#645E7A] dark:text-[#9D95B5]">
                      {formatRepeat(alarm.repeatDays)}
                      <span className="mx-1.5" aria-hidden="true">·</span>
                      {SOUND_OPTIONS.find((s) => s.id === alarm.sound)?.label || 'Lavender Chime'}
                    </p>
                    {alarm.note && (
                      <p className="mt-1 text-xs text-[#7B7494] dark:text-[#8A83A4] truncate">
                        {alarm.note}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 sm:gap-3 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      audioEngine.playAlarmSound(alarm.sound);
                      showToast(`Previewing ${alarm.sound} alarm tone.`, 'default');
                    }}
                    title="Preview alarm sound"
                    aria-label={`Preview sound for ${alarm.label}`}
                    className="p-2 rounded-lg text-[#645E7A] dark:text-[#9D95B5] hover:bg-[#F3EFFB] dark:hover:bg-[#2A2340] transition-colors"
                  >
                    <Volume2 className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => openEditModal(alarm)}
                    aria-label={`Edit ${alarm.label}`}
                    className="p-2 rounded-lg text-[#645E7A] dark:text-[#9D95B5] hover:bg-[#F3EFFB] dark:hover:bg-[#2A2340] transition-colors"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setDeleteTarget(alarm)}
                    aria-label={`Delete ${alarm.label}`}
                    className="p-2 rounded-lg text-[#645E7A] dark:text-[#9D95B5] hover:bg-[#FEE2E2]/70 dark:hover:bg-[#3A1E26] hover:text-[#DC2626] transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    role="switch"
                    aria-checked={alarm.enabled}
                    aria-label={`Toggle ${alarm.label}`}
                    onClick={() => toggleAlarm(alarm.id)}
                    className={`relative ml-1 w-11 h-6 rounded-full transition-colors duration-150 ${
                      alarm.enabled ? 'bg-[#6D4AFF]' : 'bg-[#DED7EE] dark:bg-[#31294A]'
                    }`}
                  >
                    <span
                      className={`block w-4 h-4 rounded-full bg-white shadow-sm transition-transform duration-150 ${
                        alarm.enabled ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Add / Edit Alarm Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit study alarm' : 'Create study alarm'}
        description="Choose a time, repeat schedule, and gentle chime tone."
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="alarm-time" className="block text-xs font-medium text-[#423C58] dark:text-[#CFC8E3] mb-1.5">
                Time
              </label>
              <input
                id="alarm-time"
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl text-sm font-mono tabular-nums bg-[#FAF9FD] dark:bg-[#14111E] border border-[#E2DAEF] dark:border-[#322B4A] text-[#1E1B2E] dark:text-[#F5F3FB] focus:border-[#6D4AFF] outline-none"
              />
            </div>

            <div>
              <label htmlFor="alarm-sound" className="block text-xs font-medium text-[#423C58] dark:text-[#CFC8E3] mb-1.5">
                Tone
              </label>
              <select
                id="alarm-sound"
                value={sound}
                onChange={(e) => setSound(e.target.value as AlarmSound)}
                className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-[#FAF9FD] dark:bg-[#14111E] border border-[#E2DAEF] dark:border-[#322B4A] text-[#1E1B2E] dark:text-[#F5F3FB] focus:border-[#6D4AFF] outline-none"
              >
                {SOUND_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="alarm-label" className="block text-xs font-medium text-[#423C58] dark:text-[#CFC8E3] mb-1.5">
              Label
            </label>
            <input
              id="alarm-label"
              type="text"
              value={label}
              onChange={(e) => {
                setLabel(e.target.value);
                if (error) setError('');
              }}
              placeholder="e.g., Morning Calculus Warmup"
              autoFocus
              className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-[#FAF9FD] dark:bg-[#14111E] border border-[#E2DAEF] dark:border-[#322B4A] text-[#1E1B2E] dark:text-[#F5F3FB] focus:border-[#6D4AFF] outline-none"
            />
            {error && <p className="mt-1 text-xs text-[#DC2626]">{error}</p>}
          </div>

          <div>
            <span className="block text-xs font-medium text-[#423C58] dark:text-[#CFC8E3] mb-1.5">
              Repeat days
            </span>
            <div className="flex flex-wrap gap-1.5">
              {WEEKDAYS.map((day) => {
                const selected = repeatDays.includes(day);
                return (
                  <button
                    key={day}
                    type="button"
                    onClick={() => toggleDay(day)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                      selected
                        ? 'bg-[#6D4AFF] text-white'
                        : 'bg-[#F3EFFB] dark:bg-[#262039] text-[#423C58] dark:text-[#CFC8E3] hover:bg-[#E7DFFA]'
                    }`}
                  >
                    {day}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label htmlFor="alarm-note" className="block text-xs font-medium text-[#423C58] dark:text-[#CFC8E3] mb-1.5">
              Reminder note (optional)
            </label>
            <input
              id="alarm-note"
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Short cue shown when alarm rings"
              className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-[#FAF9FD] dark:bg-[#14111E] border border-[#E2DAEF] dark:border-[#322B4A] text-[#1E1B2E] dark:text-[#F5F3FB] focus:border-[#6D4AFF] outline-none"
            />
          </div>

          <div className="flex items-center justify-between pt-2">
            <button
              type="button"
              onClick={() => audioEngine.playAlarmSound(sound)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6D4AFF] dark:text-[#A78BFA] hover:text-[#5935EB]"
            >
              <Volume2 className="w-3.5 h-3.5" />
              Test tone
            </button>
            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="px-4 py-2 text-sm font-medium rounded-xl text-[#423C58] dark:text-[#D1CBE3] bg-[#F3EFFB] dark:bg-[#2A243F]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-sm font-medium rounded-xl text-white bg-[#6D4AFF] hover:bg-[#5935EB]"
              >
                {editing ? 'Save Alarm' : 'Create Alarm'}
              </button>
            </div>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) deleteAlarm(deleteTarget.id);
        }}
        title="Delete study alarm?"
        description={
          deleteTarget ? `“${deleteTarget.label}” will be removed.` : ''
        }
        confirmLabel="Delete"
        destructive
      />
    </div>
  );
}
