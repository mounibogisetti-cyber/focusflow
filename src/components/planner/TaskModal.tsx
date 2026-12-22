import React, { useState, useEffect } from 'react';
import type { StudyTask, TaskPriority } from '../../types';
import { SUBJECTS } from '../../data/initialData';
import { getLocalDateString } from '../../utils/date';
import { Modal } from '../ui/Modal';
import { useFocusFlow } from '../../context/FocusFlowContext';

interface TaskModalProps {
  open: boolean;
  onClose: () => void;
  editingTask?: StudyTask | null;
  onSave: (data: Omit<StudyTask, 'id' | 'createdAt' | 'completed'>, editingId?: string) => void;
}

export function TaskModal({ open, onClose, editingTask, onSave }: TaskModalProps) {
  const { firebaseAuth } = useFocusFlow();
  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState(SUBJECTS[1]);
  const [dueDate, setDueDate] = useState(getLocalDateString());
  const [scheduledTime, setScheduledTime] = useState('14:00');
  const [estimatedMinutes, setEstimatedMinutes] = useState(30);
  const [priority, setPriority] = useState<TaskPriority>('medium');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    if (editingTask) {
      setTitle(editingTask.title);
      setSubject(editingTask.subject);
      setDueDate(editingTask.dueDate);
      setScheduledTime(editingTask.scheduledTime);
      setEstimatedMinutes(editingTask.estimatedMinutes);
      setPriority(editingTask.priority);
      setNotes(editingTask.notes || '');
    } else {
      setTitle('');
      setSubject(SUBJECTS[1]);
      setDueDate(getLocalDateString());
      setScheduledTime('14:00');
      setEstimatedMinutes(30);
      setPriority('medium');
      setNotes('');
    }
    setError('');
  }, [open, editingTask]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseAuth.user) {
      setError('Please sign in before creating or editing study tasks.');
      return;
    }
    if (!title.trim()) {
      setError('Please enter a study task title.');
      return;
    }
    onSave(
      {
        title: title.trim(),
        subject,
        dueDate,
        scheduledTime,
        estimatedMinutes: Math.max(5, Math.min(360, Number(estimatedMinutes) || 25)),
        priority,
        notes: notes.trim(),
      },
      editingTask?.id
    );
    onClose();
  };

  if (!firebaseAuth.authReady || !firebaseAuth.user) {
    return null;
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editingTask ? 'Edit study task' : 'New study task'}
      description="Plan a focused block with a subject, scheduled time, and duration."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="task-title" className="block text-xs font-medium text-[#423C58] dark:text-[#CFC8E3] mb-1.5">
            Task title
          </label>
          <input
            id="task-title"
            type="text"
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              if (error) setError('');
            }}
            placeholder="e.g., Summarize Chapter 4 lecture notes"
            autoFocus
            className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-[#FAF9FD] dark:bg-[#14111E] border border-[#E2DAEF] dark:border-[#322B4A] text-[#1E1B2E] dark:text-[#F5F3FB] placeholder:text-[#968FAD] focus:border-[#6D4AFF] focus:ring-2 focus:ring-[#6D4AFF]/15 outline-none transition-colors"
          />
          {error && <p className="mt-1 text-xs text-[#DC2626]">{error}</p>}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="task-subject" className="block text-xs font-medium text-[#423C58] dark:text-[#CFC8E3] mb-1.5">
              Subject
            </label>
            <select
              id="task-subject"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-[#FAF9FD] dark:bg-[#14111E] border border-[#E2DAEF] dark:border-[#322B4A] text-[#1E1B2E] dark:text-[#F5F3FB] focus:border-[#6D4AFF] outline-none"
            >
              {SUBJECTS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="task-priority" className="block text-xs font-medium text-[#423C58] dark:text-[#CFC8E3] mb-1.5">
              Priority
            </label>
            <select
              id="task-priority"
              value={priority}
              onChange={(e) => setPriority(e.target.value as TaskPriority)}
              className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-[#FAF9FD] dark:bg-[#14111E] border border-[#E2DAEF] dark:border-[#322B4A] text-[#1E1B2E] dark:text-[#F5F3FB] focus:border-[#6D4AFF] outline-none"
            >
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label htmlFor="task-date" className="block text-xs font-medium text-[#423C58] dark:text-[#CFC8E3] mb-1.5">
              Due date
            </label>
            <input
              id="task-date"
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl text-sm bg-[#FAF9FD] dark:bg-[#14111E] border border-[#E2DAEF] dark:border-[#322B4A] text-[#1E1B2E] dark:text-[#F5F3FB] focus:border-[#6D4AFF] outline-none tabular-nums"
            />
          </div>

          <div>
            <label htmlFor="task-time" className="block text-xs font-medium text-[#423C58] dark:text-[#CFC8E3] mb-1.5">
              Start time
            </label>
            <input
              id="task-time"
              type="time"
              value={scheduledTime}
              onChange={(e) => setScheduledTime(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl text-sm bg-[#FAF9FD] dark:bg-[#14111E] border border-[#E2DAEF] dark:border-[#322B4A] text-[#1E1B2E] dark:text-[#F5F3FB] focus:border-[#6D4AFF] outline-none tabular-nums"
            />
          </div>

          <div>
            <label htmlFor="task-minutes" className="block text-xs font-medium text-[#423C58] dark:text-[#CFC8E3] mb-1.5">
              Est. minutes
            </label>
            <input
              id="task-minutes"
              type="number"
              min={5}
              max={360}
              step={5}
              value={estimatedMinutes}
              onChange={(e) => setEstimatedMinutes(Number(e.target.value))}
              className="w-full px-3 py-2.5 rounded-xl text-sm bg-[#FAF9FD] dark:bg-[#14111E] border border-[#E2DAEF] dark:border-[#322B4A] text-[#1E1B2E] dark:text-[#F5F3FB] focus:border-[#6D4AFF] outline-none tabular-nums"
            />
          </div>
        </div>

        <div>
          <label htmlFor="task-notes" className="block text-xs font-medium text-[#423C58] dark:text-[#CFC8E3] mb-1.5">
            Notes (optional)
          </label>
          <textarea
            id="task-notes"
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Key chapters, page numbers, or goals for this session..."
            className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-[#FAF9FD] dark:bg-[#14111E] border border-[#E2DAEF] dark:border-[#322B4A] text-[#1E1B2E] dark:text-[#F5F3FB] placeholder:text-[#968FAD] focus:border-[#6D4AFF] outline-none resize-none"
          />
        </div>

        <div className="flex items-center justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium rounded-xl text-[#423C58] dark:text-[#D1CBE3] bg-[#F3EFFB] dark:bg-[#2A243F] hover:bg-[#E8E1F7] dark:hover:bg-[#352E4F] transition-colors"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="px-5 py-2 text-sm font-medium rounded-xl text-white bg-[#6D4AFF] hover:bg-[#5935EB] transition-colors shadow-sm shadow-[#6D4AFF]/20"
          >
            {editingTask ? 'Save Changes' : 'Create Task'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
