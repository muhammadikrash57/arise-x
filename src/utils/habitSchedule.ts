/**
 * Schedule-aware habit math.
 *
 * Streaks are derived purely from real completion history, respecting the
 * habit's schedule. A missed scheduled day resets the streak naturally —
 * there is NO streak protection, shield, freeze, or recovery of any kind.
 */

import { addDays, daysBetween, fromDateKey, rangeKeys, startOfWeek, toDateKey } from './dates';
import type { DateKey, Habit, HabitCompletion } from '../types/models';

export const DEFAULT_WEEKDAYS = [1, 2, 3, 4, 5]; // Mon–Fri

/** Whether the habit has a due obligation on `date`. */
export function isScheduledOn(habit: Habit, date: DateKey): boolean {
  if (habit.paused) return false;
  if (date < habit.startDate) return false;
  if (habit.endDate && date > habit.endDate) return false;
  const rule = habit.schedule;
  switch (rule.type) {
    case 'daily':
      return true;
    case 'weekly':
      // Weekly habits have a per-week obligation, not a per-day one.
      return false;
    case 'weekdays': {
      const days = rule.days && rule.days.length > 0 ? rule.days : DEFAULT_WEEKDAYS;
      return days.includes(fromDateKey(date).getDay());
    }
    case 'custom': {
      const interval = Math.max(1, rule.interval ?? 1);
      return daysBetween(habit.startDate, date) % interval === 0;
    }
  }
}

/** All scheduled dates from `from` to `to` (inclusive). */
export function scheduledDates(habit: Habit, from: DateKey, to: DateKey): DateKey[] {
  return rangeKeys(from, to).filter((d) => isScheduledOn(habit, d));
}

/**
 * Weeks (Mon-start) with scheduled + completed counts.
 * Weekly habits expect `weeklyTarget` check-ins per week; other schedules
 * expect one check-in per scheduled day.
 */
export function weeklyBuckets(
  habit: Habit,
  completions: HabitCompletion[],
  from: DateKey,
  to: DateKey,
): { weekStart: DateKey; scheduled: number; completed: number }[] {
  const done = new Set(completions.filter((c) => c.habitId === habit.id).map((c) => c.date));
  const byWeek = new Map<DateKey, { scheduled: number; completed: number }>();
  const seed = (w: DateKey) => {
    if (!byWeek.has(w)) byWeek.set(w, { scheduled: 0, completed: 0 });
    return byWeek.get(w)!;
  };

  if (habit.schedule.type === 'weekly') {
    let cursor = startOfWeek(from);
    const toWeek = startOfWeek(to);
    while (cursor <= toWeek) {
      const entry = seed(cursor);
      entry.scheduled = habit.weeklyTarget;
      const weekEnd = addDays(cursor, 6);
      let day = cursor;
      while (day <= to && day <= weekEnd) {
        if (done.has(day)) entry.completed += 1;
        day = addDays(day, 1);
      }
      cursor = addDays(cursor, 7);
    }
  } else {
    for (const d of scheduledDates(habit, from, to)) {
      seed(startOfWeek(d)).scheduled += 1;
      if (done.has(d)) seed(startOfWeek(d)).completed += 1;
    }
  }

  return [...byWeek.entries()]
    .map(([weekStart, v]) => ({ weekStart, ...v }))
    .sort((a, b) => a.weekStart.localeCompare(b.weekStart));
}

/** Current streak in the habit's own schedule units (days or weeks). */
export function currentStreak(habit: Habit, completions: HabitCompletion[], today: DateKey): number {
  if (habit.paused) return 0;
  const done = new Set(completions.filter((c) => c.habitId === habit.id).map((c) => c.date));

  if (habit.schedule.type === 'weekly') {
    // Weekly habits: consecutive weeks meeting the weekly target.
    const from = startOfWeek(habit.startDate);
    const buckets = weeklyBuckets(habit, completions, from, today);
    if (buckets.length === 0) return 0;
    // The current week is still in progress — a missed obligation only breaks
    // the streak once the week is over.
    const currentWeek = startOfWeek(today);
    let streak = 0;
    for (let i = buckets.length - 1; i >= 0; i--) {
      const b = buckets[i]!;
      if (b.weekStart === currentWeek && b.completed < b.scheduled) {
        continue; // current week pending — doesn't break yet
      }
      if (b.completed < b.scheduled) break;
      streak += 1;
    }
    return streak;
  }

  // Day-based habits: consecutive scheduled days with a completion.
  const scheduled = scheduledDates(habit, habit.startDate, today);
  if (scheduled.length === 0) return 0;
  const last = scheduled[scheduled.length - 1]!;

  // A pending today (scheduled but not yet done) doesn't break the streak —
  // the day simply isn't over. Any past missed scheduled day resets it.
  if (last === today && !done.has(today)) {
    if (scheduled.length === 1) return 0;
    const prior = scheduled[scheduled.length - 2]!;
    return countRunBack(scheduled, scheduled.indexOf(prior), done);
  }

  if (!done.has(last)) return 0; // last scheduled day was missed → reset

  let streak = 0;
  for (let i = scheduled.length - 1; i >= 0; i--) {
    if (!done.has(scheduled[i]!)) break;
    streak += 1;
  }
  return streak;
}

function countRunBack(scheduled: DateKey[], startIdx: number, done: Set<DateKey>): number {
  let streak = 0;
  for (let i = startIdx; i >= 0; i--) {
    if (!done.has(scheduled[i]!)) break;
    streak += 1;
  }
  return streak;
}

/** Longest run of consecutive completed scheduled occurrences (days or weeks). */
export function bestStreak(habit: Habit, completions: HabitCompletion[]): number {
  const done = new Set(completions.filter((c) => c.habitId === habit.id).map((c) => c.date));

  if (habit.schedule.type === 'weekly') {
    const buckets = weeklyBuckets(habit, completions, startOfWeek(habit.startDate), toDateKey(new Date()));
    let best = 0;
    let run = 0;
    for (const b of buckets) {
      if (b.completed >= b.scheduled) run += 1;
      else run = 0;
      if (run > best) best = run;
    }
    return best;
  }

  const scheduled = scheduledDates(habit, habit.startDate, toDateKey(new Date()));
  let best = 0;
  let run = 0;
  for (const d of scheduled) {
    if (done.has(d)) run += 1;
    else run = 0;
    if (run > best) best = run;
  }
  return best;
}

/** Overall completion percentage (0–100) since startDate, up to today. */
export function completionRate(habit: Habit, completions: HabitCompletion[], today: DateKey): number {
  const done = new Set(completions.filter((c) => c.habitId === habit.id).map((c) => c.date));
  if (habit.schedule.type === 'weekly') {
    const buckets = weeklyBuckets(habit, completions, startOfWeek(habit.startDate), today);
    let completed = 0;
    let expected = 0;
    for (const b of buckets) {
      expected += b.scheduled;
      completed += b.completed;
    }
    return expected > 0 ? Math.min(100, (completed / expected) * 100) : 0;
  }
  const scheduled = scheduledDates(habit, habit.startDate, today);
  if (scheduled.length === 0) return 0;
  const completed = scheduled.filter((d) => done.has(d)).length;
  return (completed / scheduled.length) * 100;
}

/** Consistency ratio (0–100) over the last `days` days. */
export function consistency(habit: Habit, completions: HabitCompletion[], today: DateKey, days: number): number {
  if (habit.schedule.type === 'weekly') {
    const from = addDays(today, -(days - 1));
    const done = new Set(completions.filter((c) => c.habitId === habit.id).map((c) => c.date));
    let completed = 0;
    for (let i = 0; i < days; i++) {
      const d = addDays(from, i);
      if (done.has(d)) completed += 1;
    }
    const expected = (habit.weeklyTarget * days) / 7;
    return expected > 0 ? Math.min(100, (completed / expected) * 100) : 0;
  }
  const from = addDays(today, -(days - 1));
  const scheduled = scheduledDates(habit, from, today);
  if (scheduled.length === 0) return 0;
  const done = new Set(completions.filter((c) => c.habitId === habit.id).map((c) => c.date));
  const completed = scheduled.filter((d) => done.has(d)).length;
  return (completed / scheduled.length) * 100;
}

export interface HabitHeatCell {
  date: DateKey;
  state: 'done' | 'missed' | 'pending' | 'off' | 'future';
}

/** Month grid cells (Mon-first, null-padded) for the heatmap. */
export function heatmapMonth(
  habit: Habit,
  completions: HabitCompletion[],
  year: number,
  month: number, // 0–11
  today: DateKey,
): (HabitHeatCell | null)[] {
  const done = new Set(completions.filter((c) => c.habitId === habit.id).map((c) => c.date));
  const first = new Date(year, month, 1);
  const startOffset = (first.getDay() + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const totalCells = Math.ceil((startOffset + daysInMonth) / 7) * 7;

  const cells: (HabitHeatCell | null)[] = [];
  for (let i = 0; i < totalCells; i++) {
    const day = i - startOffset + 1;
    if (day < 1 || day > daysInMonth) {
      cells.push(null);
      continue;
    }
    const date = toDateKey(new Date(year, month, day));
    let state: HabitHeatCell['state'];
    if (date > today) state = 'future';
    else if (done.has(date)) state = 'done';
    else if (isScheduledOn(habit, date)) state = date === today ? 'pending' : 'missed';
    else state = 'off';
    cells.push({ date, state });
  }
  return cells;
}

export function scheduleLabel(habit: Habit): string {
  const rule = habit.schedule;
  switch (rule.type) {
    case 'daily':
      return 'Daily';
    case 'weekly':
      return `${habit.weeklyTarget}× / week`;
    case 'weekdays': {
      const days = rule.days && rule.days.length > 0 ? rule.days : DEFAULT_WEEKDAYS;
      if (days.length === 7) return 'Every day';
      if (days.length === 5 && days.every((d) => DEFAULT_WEEKDAYS.includes(d))) return 'Weekdays';
      const labels = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
      return days.map((d) => labels[d] ?? '').filter(Boolean).join('·');
    }
    case 'custom':
      return `Every ${Math.max(1, rule.interval ?? 1)} days`;
  }
}
