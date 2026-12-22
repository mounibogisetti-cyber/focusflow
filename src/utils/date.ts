export function getLocalDateString(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getOffsetDateString(daysOffset: number): string {
  const date = new Date();
  date.setDate(date.getDate() + daysOffset);
  return getLocalDateString(date);
}

export function formatFullDate(date: Date = new Date()): string {
  return date.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatShortDate(dateStr: string): string {
  const today = getLocalDateString();
  const tomorrow = getOffsetDateString(1);
  const yesterday = getOffsetDateString(-1);

  if (dateStr === today) return 'Today';
  if (dateStr === tomorrow) return 'Tomorrow';
  if (dateStr === yesterday) return 'Yesterday';

  const [y, m, d] = dateStr.split('-').map(Number);
  const date = new Date(y, (m || 1) - 1, d || 1);
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function formatWeekdayShort(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const date = new Date(y, (m || 1) - 1, d || 1);
  return date.toLocaleDateString('en-US', { weekday: 'short' });
}

export function formatTimeDisplay(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatMinutesToHours(minutes: number): string {
  if (minutes < 60) return `${minutes}m`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}

export function formatTime12h(time24: string): string {
  if (!time24 || !time24.includes(':')) return '';
  const [hStr, mStr] = time24.split(':');
  let h = parseInt(hStr, 10);
  if (Number.isNaN(h)) return time24;
  const suffix = h >= 12 ? 'PM' : 'AM';
  h = h % 12 || 12;
  return `${h}:${mStr} ${suffix}`;
}

export function getGreeting(name: string): string {
  const hour = new Date().getHours();
  const firstName = name.trim().split(' ')[0] || 'Student';
  if (hour < 12) return `Good morning, ${firstName}`;
  if (hour < 17) return `Good afternoon, ${firstName}`;
  return `Good evening, ${firstName}`;
}

export function calculateStreak(sessionDates: string[]): { current: number; best: number } {
  if (sessionDates.length === 0) return { current: 0, best: 0 };

  const uniqueDates = Array.from(new Set(sessionDates)).sort();
  const today = getLocalDateString();
  const yesterday = getOffsetDateString(-1);

  // Calculate best streak
  let best = 0;
  let running = 0;
  let prevMs: number | null = null;

  for (const ds of uniqueDates) {
    const [y, m, d] = ds.split('-').map(Number);
    const ms = new Date(y, m - 1, d).getTime();
    if (prevMs !== null) {
      const diffDays = Math.round((ms - prevMs) / 86400000);
      running = diffDays === 1 ? running + 1 : 1;
    } else {
      running = 1;
    }
    if (running > best) best = running;
    prevMs = ms;
  }

  // Calculate current streak anchored at today or yesterday
  const dateSet = new Set(uniqueDates);
  let anchor = dateSet.has(today) ? today : dateSet.has(yesterday) ? yesterday : null;
  let current = 0;

  if (anchor) {
    const [y, m, d] = anchor.split('-').map(Number);
    const cursor = new Date(y, m - 1, d);
    while (dateSet.has(getLocalDateString(cursor))) {
      current += 1;
      cursor.setDate(cursor.getDate() - 1);
    }
  }

  return { current, best };
}
