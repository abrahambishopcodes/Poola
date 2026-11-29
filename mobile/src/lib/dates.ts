/**
 * Date display rules. Every date on screen goes through here so the app
 * speaks about time one way. Formats are fixed (not locale-driven) so they
 * read the same on every phone: day before month, 12-hour clock, no
 * leading zero on the day.
 *
 *   Today · Yesterday · Wed · 14 Nov · 14 Nov 2025   (formatDate)
 *   2:30 pm                                          (formatTime)
 *   Just now · 5 min ago · 2 hr ago · then formatDate (formatRelative)
 *   Due today · Due tomorrow · Due in 3 days · Due 21 Nov · Overdue by 2 days (formatDue)
 *
 * Every function takes an optional `now` so it can be tested and so a list
 * renders against one consistent clock.
 */

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTHS_LONG = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const WEEKDAYS_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const DAY_MS = 24 * 60 * 60 * 1000;

function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

/** Whole calendar days from `a` to `b` (positive when b is later). DST-safe. */
export function calendarDaysBetween(a: Date, b: Date): number {
  return Math.round((startOfDay(b).getTime() - startOfDay(a).getTime()) / DAY_MS);
}

/** "14 Nov", or "14 Nov 2025" when not in the current year. */
export function formatDay(date: Date, now: Date = new Date()): string {
  const base = `${date.getDate()} ${MONTHS[date.getMonth()]}`;
  return date.getFullYear() === now.getFullYear() ? base : `${base} ${date.getFullYear()}`;
}

/** List and detail dates: Today, Yesterday, a weekday within the last week, then the day. */
export function formatDate(date: Date, now: Date = new Date()): string {
  const diff = calendarDaysBetween(date, now);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Yesterday';
  if (diff > 1 && diff < 7) return WEEKDAYS[date.getDay()];
  return formatDay(date, now);
}

/** "2:30 pm", "12:05 am". */
export function formatTime(date: Date): string {
  const h = date.getHours();
  const m = date.getMinutes();
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`;
}

/** Activity timestamps: Just now, 5 min ago, 2 hr ago, then formatDate. */
export function formatRelative(date: Date, now: Date = new Date()): string {
  const seconds = Math.round((now.getTime() - date.getTime()) / 1000);
  if (seconds < 60 && seconds > -60) return 'Just now';
  if (seconds > 0 && seconds < 3600) return `${Math.floor(seconds / 60)} min ago`;
  if (seconds > 0 && seconds < 6 * 3600 && calendarDaysBetween(date, now) === 0) {
    return `${Math.floor(seconds / 3600)} hr ago`;
  }
  return formatDate(date, now);
}

/**
 * Inline age for device sessions: "just now", "5 min ago", "2 hr ago",
 * "yesterday", "2 days ago". Lowercase and never a calendar date, so it sits
 * inside a sentence like "Android · Last active 2 days ago".
 */
export function formatLastActive(date: Date, now: Date = new Date()): string {
  const seconds = Math.round((now.getTime() - date.getTime()) / 1000);
  if (seconds < 60 && seconds > -60) return 'just now';
  if (seconds > 0 && seconds < 3600) return `${Math.floor(seconds / 60)} min ago`;
  if (seconds > 0 && seconds < 6 * 3600 && calendarDaysBetween(date, now) === 0) {
    return `${Math.floor(seconds / 3600)} hr ago`;
  }
  const days = calendarDaysBetween(date, now);
  if (days <= 0) return 'today';
  if (days === 1) return 'yesterday';
  return `${days} days ago`;
}

/** Full, unambiguous form for screen readers and detail screens: "Friday 14 November 2025". */
export function formatDateLong(date: Date): string {
  return `${WEEKDAYS_LONG[date.getDay()]} ${date.getDate()} ${MONTHS_LONG[date.getMonth()]} ${date.getFullYear()}`;
}

export type DueTone = 'neutral' | 'soon' | 'overdue';

export type DueLabel = { label: string; tone: DueTone; spoken: string };

/**
 * Due dates. Factual and calm: it states the date, never scolds.
 * `soon` = today or tomorrow; `overdue` = past the due day.
 */
export function formatDue(due: Date, now: Date = new Date()): DueLabel {
  const days = calendarDaysBetween(now, due);
  const spoken = `Due ${formatDateLong(due)}`;
  if (days < 0) {
    const late = -days;
    return { label: `Overdue by ${late} ${late === 1 ? 'day' : 'days'}`, tone: 'overdue', spoken };
  }
  if (days === 0) return { label: 'Due today', tone: 'soon', spoken };
  if (days === 1) return { label: 'Due tomorrow', tone: 'soon', spoken };
  if (days < 7) return { label: `Due in ${days} days`, tone: 'neutral', spoken };
  return { label: `Due ${formatDay(due, now)}`, tone: 'neutral', spoken };
}
