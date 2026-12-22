import React, { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, Plus, Trash2, Volume2 } from 'lucide-react';
import type { AlarmSound, CycleSubjectItem, DurationUnit, StudyCycleConfig } from '../../types';
import { Modal } from '../ui/Modal';
import { SUBJECT_COLORS } from '../../data/initialData';
import {
  formatClockMs,
  formatSecondsReadable,
  getCycleSummary,
  toDateTimeLocalValue,
} from '../../utils/cycleEngine';
import { audioEngine } from '../../utils/audio';

const COLOR_SWATCHES = Object.values(SUBJECT_COLORS);

interface CycleBuilderModalProps {
  open: boolean;
  onClose: () => void;
  existing?: StudyCycleConfig | null;
  onSave: (
    draft: Omit<StudyCycleConfig, 'id' | 'createdAt' | 'isActive'>,
    existingId?: string
  ) => void;
}

export function CycleBuilderModal({
  open,
  onClose,
  existing,
  onSave,
}: CycleBuilderModalProps) {
  const [name, setName] = useState('Evening Study Rotation');
  const [subjects, setSubjects] = useState<CycleSubjectItem[]>([
    { id: 's_1', name: 'Mathematics', color: '#6D4AFF' },
    { id: 's_2', name: 'Computer Science', color: '#8B6CF6' },
  ]);
  const [newSubjectName, setNewSubjectName] = useState('');
  const [startDateTime, setStartDateTime] = useState(() => toDateTimeLocalValue());
  const [studyDurationValue, setStudyDurationValue] = useState(25);
  const [studyDurationUnit, setStudyDurationUnit] = useState<DurationUnit>('minutes');
  const [breakDurationValue, setBreakDurationValue] = useState(5);
  const [breakDurationUnit, setBreakDurationUnit] = useState<DurationUnit>('minutes');
  const [breakFrequency, setBreakFrequency] = useState(1);
  const [totalSessions, setTotalSessions] = useState(4);
  const [autoStartBreak, setAutoStartBreak] = useState(true);
  const [autoStartNextStudy, setAutoStartNextStudy] = useState(true);
  const [alarmSound, setAlarmSound] = useState<AlarmSound>('chime');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    if (existing) {
      setName(existing.name);
      setSubjects(existing.subjects.map((s) => ({ ...s })));
      setStartDateTime(existing.startDateTime || toDateTimeLocalValue());
      setStudyDurationValue(existing.studyDurationValue);
      setStudyDurationUnit(existing.studyDurationUnit);
      setBreakDurationValue(existing.breakDurationValue);
      setBreakDurationUnit(existing.breakDurationUnit);
      setBreakFrequency(existing.breakFrequency);
      setTotalSessions(existing.totalSessions);
      setAutoStartBreak(existing.autoStartBreak);
      setAutoStartNextStudy(existing.autoStartNextStudy);
      setAlarmSound(existing.alarmSound);
    } else {
      setName('Balanced Deep Study Rotation');
      setSubjects([
        { id: `sub_${Date.now()}_1`, name: 'Mathematics', color: '#6D4AFF' },
        { id: `sub_${Date.now()}_2`, name: 'Computer Science', color: '#8B6CF6' },
        { id: `sub_${Date.now()}_3`, name: 'Literature', color: '#C779A2' },
      ]);
      setStartDateTime(toDateTimeLocalValue());
      setStudyDurationValue(25);
      setStudyDurationUnit('minutes');
      setBreakDurationValue(5);
      setBreakDurationUnit('minutes');
      setBreakFrequency(1);
      setTotalSessions(6);
      setAutoStartBreak(true);
      setAutoStartNextStudy(true);
      setAlarmSound('chime');
    }
    setError('');
    setNewSubjectName('');
  }, [open, existing]);

  const handleAddSubject = () => {
    const trimmed = newSubjectName.trim();
    if (!trimmed) return;
    const color =
      SUBJECT_COLORS[trimmed] || COLOR_SWATCHES[subjects.length % COLOR_SWATCHES.length];
    setSubjects((prev) => [
      ...prev,
      { id: `sub_${Date.now()}_${prev.length}`, name: trimmed, color },
    ]);
    setNewSubjectName('');
    setError('');
  };

  const moveSubject = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= subjects.length) return;
    setSubjects((prev) => {
      const copy = [...prev];
      const [item] = copy.splice(index, 1);
      copy.splice(target, 0, item);
      return copy;
    });
  };

  const previewConfig: StudyCycleConfig = {
    id: 'preview',
    name,
    subjects,
    startDateTime,
    studyDurationValue: Math.max(1, studyDurationValue),
    studyDurationUnit,
    breakDurationValue: Math.max(1, breakDurationValue),
    breakDurationUnit,
    breakFrequency: Math.max(1, breakFrequency),
    totalSessions: Math.max(1, Math.min(60, totalSessions)),
    autoStartBreak,
    autoStartNextStudy,
    alarmSound,
    isActive: true,
    createdAt: '',
  };

  const summary = getCycleSummary(previewConfig);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Please enter a name for this study cycle.');
      return;
    }
    if (subjects.length === 0) {
      setError('Add at least one subject to build your rotation.');
      return;
    }
    onSave(
      {
        name: name.trim(),
        subjects,
        startDateTime: startDateTime || toDateTimeLocalValue(),
        studyDurationValue: Math.max(1, Math.min(3600, Math.round(studyDurationValue))),
        studyDurationUnit,
        breakDurationValue: Math.max(1, Math.min(3600, Math.round(breakDurationValue))),
        breakDurationUnit,
        breakFrequency: Math.max(1, Math.min(10, Math.round(breakFrequency))),
        totalSessions: Math.max(1, Math.min(60, Math.round(totalSessions))),
        autoStartBreak,
        autoStartNextStudy,
        alarmSound,
      },
      existing?.id
    );
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={existing ? 'Edit Study Cycle' : 'Create Study Cycle'}
      description="Order your subjects, set study and break intervals in any unit, and configure automatic transitions."
      maxWidthClass="max-w-xl"
    >
      <form onSubmit={handleSubmit} className="space-y-5 max-h-[75vh] overflow-y-auto pr-1">
        {/* Cycle Name */}
        <div>
          <label htmlFor="cycle-name" className="block text-xs font-medium text-[#463761] dark:text-[#CFC8E3] mb-1.5">
            Cycle name
          </label>
          <input
            id="cycle-name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g., Midterm Prep Rotation"
            className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-[#FAF7FD] dark:bg-[#14111E] border border-[#E2DAEF] dark:border-[#322B4A] text-[#282136] dark:text-[#F5F3FB] focus:border-[#7658D9] outline-none"
          />
        </div>

        {/* Ordered Subjects Rotation */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <label className="text-xs font-medium text-[#463761] dark:text-[#CFC8E3]">
              Subject rotation order ({subjects.length})
            </label>
            <span className="text-[11px] text-[#84799C]">Use arrows to reorder</span>
          </div>

          <div className="flex gap-2">
            <input
              type="text"
              value={newSubjectName}
              onChange={(e) => setNewSubjectName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddSubject();
                }
              }}
              placeholder="Add subject (e.g., Biology, Physics)"
              className="flex-1 min-w-0 px-3.5 py-2 rounded-xl text-sm bg-[#FAF7FD] dark:bg-[#14111E] border border-[#E2DAEF] dark:border-[#322B4A] text-[#282136] dark:text-[#F5F3FB] focus:border-[#7658D9] outline-none"
            />
            <button
              type="button"
              onClick={handleAddSubject}
              className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl text-xs font-medium ff-btn-soft shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              Add
            </button>
          </div>

          <ul className="space-y-1.5">
            {subjects.map((sub, idx) => (
              <li
                key={sub.id}
                className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#FAF7FD] dark:bg-[#1A1527] border border-[#ECE4F7] dark:border-[#2E2547]"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="font-mono text-[11px] text-[#8E7EAD] w-4 text-right">
                    {idx + 1}.
                  </span>
                  <input
                    type="color"
                    aria-label={`Color for ${sub.name}`}
                    value={sub.color}
                    onChange={(e) =>
                      setSubjects((prev) =>
                        prev.map((item) =>
                          item.id === sub.id ? { ...item, color: e.target.value } : item
                        )
                      )
                    }
                    className="w-5 h-5 rounded-md cursor-pointer border-0 bg-transparent p-0"
                  />
                  <span className="text-sm text-[#282136] dark:text-[#F5F3FB] truncate">
                    {sub.name}
                  </span>
                </div>
                <div className="flex items-center gap-0.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => moveSubject(idx, -1)}
                    disabled={idx === 0}
                    aria-label={`Move ${sub.name} up`}
                    className="p-1.5 rounded-lg text-[#7D7296] hover:bg-[#EFE8FC] disabled:opacity-30"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveSubject(idx, 1)}
                    disabled={idx === subjects.length - 1}
                    aria-label={`Move ${sub.name} down`}
                    className="p-1.5 rounded-lg text-[#7D7296] hover:bg-[#EFE8FC] disabled:opacity-30"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setSubjects((prev) => prev.filter((item) => item.id !== sub.id))
                    }
                    aria-label={`Remove ${sub.name}`}
                    className="p-1.5 rounded-lg text-[#8E7EAD] hover:text-[#C53054]"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </div>

        {/* First Start Date & Time */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label htmlFor="cycle-start" className="text-xs font-medium text-[#463761] dark:text-[#CFC8E3]">
              First start date &amp; time
            </label>
            <button
              type="button"
              onClick={() => setStartDateTime(toDateTimeLocalValue())}
              className="text-[11px] font-medium text-[#6B51C7] dark:text-[#C5B4FF]"
            >
              Set to now
            </button>
          </div>
          <input
            id="cycle-start"
            type="datetime-local"
            value={startDateTime}
            onChange={(e) => setStartDateTime(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-[#FAF7FD] dark:bg-[#14111E] border border-[#E2DAEF] dark:border-[#322B4A] text-[#282136] dark:text-[#F5F3FB] focus:border-[#7658D9] outline-none"
          />
        </div>

        {/* Durations in Seconds, Minutes, or Hours */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-[#463761] dark:text-[#CFC8E3] mb-1.5">
              Study duration
            </label>
            <div className="flex gap-2">
              <input
                type="number"
                min={1}
                max={3600}
                value={studyDurationValue}
                onChange={(e) => setStudyDurationValue(Number(e.target.value))}
                className="w-24 px-3 py-2 rounded-xl text-sm font-mono bg-[#FAF7FD] dark:bg-[#14111E] border border-[#E2DAEF] dark:border-[#322B4A] text-[#282136] dark:text-[#F5F3FB] outline-none"
              />
              <select
                value={studyDurationUnit}
                onChange={(e) => setStudyDurationUnit(e.target.value as DurationUnit)}
                className="flex-1 px-3 py-2 rounded-xl text-sm bg-[#FAF7FD] dark:bg-[#14111E] border border-[#E2DAEF] dark:border-[#322B4A] text-[#282136] dark:text-[#F5F3FB] outline-none"
              >
                <option value="seconds">Seconds</option>
                <option value="minutes">Minutes</option>
                <option value="hours">Hours</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#463761] dark:text-[#CFC8E3] mb-1.5">
              Break duration
            </label>
            <div className="flex gap-2">
              <input
                type="number"
                min={1}
                max={3600}
                value={breakDurationValue}
                onChange={(e) => setBreakDurationValue(Number(e.target.value))}
                className="w-24 px-3 py-2 rounded-xl text-sm font-mono bg-[#FAF7FD] dark:bg-[#14111E] border border-[#E2DAEF] dark:border-[#322B4A] text-[#282136] dark:text-[#F5F3FB] outline-none"
              />
              <select
                value={breakDurationUnit}
                onChange={(e) => setBreakDurationUnit(e.target.value as DurationUnit)}
                className="flex-1 px-3 py-2 rounded-xl text-sm bg-[#FAF7FD] dark:bg-[#14111E] border border-[#E2DAEF] dark:border-[#322B4A] text-[#282136] dark:text-[#F5F3FB] outline-none"
              >
                <option value="seconds">Seconds</option>
                <option value="minutes">Minutes</option>
                <option value="hours">Hours</option>
              </select>
            </div>
          </div>
        </div>

        {/* Sessions & Break Frequency */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="total-sessions" className="block text-xs font-medium text-[#463761] dark:text-[#CFC8E3] mb-1.5">
              Total study sessions
            </label>
            <input
              id="total-sessions"
              type="number"
              min={1}
              max={60}
              value={totalSessions}
              onChange={(e) => setTotalSessions(Number(e.target.value))}
              className="w-full px-3.5 py-2 rounded-xl text-sm font-mono bg-[#FAF7FD] dark:bg-[#14111E] border border-[#E2DAEF] dark:border-[#322B4A] text-[#282136] dark:text-[#F5F3FB] outline-none"
            />
          </div>

          <div>
            <label htmlFor="break-freq" className="block text-xs font-medium text-[#463761] dark:text-[#CFC8E3] mb-1.5">
              Take a break after every
            </label>
            <select
              id="break-freq"
              value={breakFrequency}
              onChange={(e) => setBreakFrequency(Number(e.target.value))}
              className="w-full px-3.5 py-2 rounded-xl text-sm bg-[#FAF7FD] dark:bg-[#14111E] border border-[#E2DAEF] dark:border-[#322B4A] text-[#282136] dark:text-[#F5F3FB] outline-none"
            >
              <option value={1}>Every subject (1 session)</option>
              <option value={2}>Every 2 subjects</option>
              <option value={3}>Every 3 subjects</option>
              <option value={4}>Every 4 subjects</option>
            </select>
          </div>
        </div>

        {/* Alarm Sound & Auto-start Toggles */}
        <div className="space-y-3 pt-1">
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs font-medium text-[#463761] dark:text-[#CFC8E3]">
              Transition alarm sound
            </span>
            <div className="flex items-center gap-2">
              <select
                value={alarmSound}
                onChange={(e) => setAlarmSound(e.target.value as AlarmSound)}
                className="px-3 py-1.5 rounded-xl text-xs bg-[#FAF7FD] dark:bg-[#14111E] border border-[#E2DAEF] dark:border-[#322B4A] text-[#282136] dark:text-[#F5F3FB]"
              >
                <option value="chime">Gentle Chime</option>
                <option value="soft">Soft Chord</option>
                <option value="bell">Clear Bell</option>
              </select>
              <button
                type="button"
                onClick={() => audioEngine.playAlarmSound(alarmSound)}
                className="p-2 rounded-xl ff-btn-soft"
                aria-label="Preview alarm sound"
              >
                <Volume2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <label className="flex items-center justify-between gap-3 cursor-pointer">
            <span className="text-xs text-[#463761] dark:text-[#CFC8E3]">
              Automatically start breaks when study ends
            </span>
            <input
              type="checkbox"
              checked={autoStartBreak}
              onChange={(e) => setAutoStartBreak(e.target.checked)}
              className="accent-[#7658D9] w-4 h-4 rounded"
            />
          </label>

          <label className="flex items-center justify-between gap-3 cursor-pointer">
            <span className="text-xs text-[#463761] dark:text-[#CFC8E3]">
              Automatically start next subject when break ends
            </span>
            <input
              type="checkbox"
              checked={autoStartNextStudy}
              onChange={(e) => setAutoStartNextStudy(e.target.checked)}
              className="accent-[#7658D9] w-4 h-4 rounded"
            />
          </label>
        </div>

        {/* Live Summary Strip */}
        <div className="p-3.5 rounded-2xl bg-[#F4EEFC] dark:bg-[#231B38] text-xs text-[#4C3D6E] dark:text-[#CFC4EA] flex flex-wrap items-center justify-between gap-2 tabular-nums">
          <span>
            Study: <strong>{formatSecondsReadable(summary.totalStudySeconds)}</strong> · Breaks:{' '}
            <strong>{formatSecondsReadable(summary.totalBreakSeconds)}</strong> ({summary.breakCount})
          </span>
          <span>
            Ends around <strong>{formatClockMs(summary.projectedEndMs)}</strong>
          </span>
        </div>

        {error && <p className="text-xs text-[#C53054]">{error}</p>}

        <div className="flex justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium rounded-xl ff-btn-soft"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="px-5 py-2 text-sm font-medium rounded-xl ff-btn-primary"
          >
            {existing ? 'Save Changes' : 'Save Cycle'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
