/**
 * Streak utilities.
 *
 * Streaks are derived purely from real completion history — consecutive days
 * with at least one completion (a finished task or a habit check-in).
 *
 * IMPORTANT: Arise X intentionally implements NO streak protection, streak
 * shield, streak freeze, or any mechanic that preserves a streak after a
 * missed day. A missed day breaks the streak, period.
 */

import { addDays } from './dates';
import type { DateKey, HabitCompletion, Task } from '../types/models';

/** Days that had any real completion. */
export function completionDays(tasks: Task[], completions: HabitCompletion[]): Set<DateKey> {
  const days = new Set<DateKey>();
  for (const t of tasks) {
    if (t.status === 'done' && t.completedAt) days.add(t.completedAt);
  }
  for (const c of completions) days.add(c.date);
  return days;
}

/**
 * Current streak: consecutive days ending today (or yesterday, if today has
 * no completion yet — the day is still in progress) with ≥1 completion.
 */
export function currentStreak(tasks: Task[], completions: HabitCompletion[], today: DateKey): number {
  const days = completionDays(tasks, completions);
  let cursor = days.has(today) ? today : addDays(today, -1);
  let streak = 0;
  while (days.has(cursor)) {
    streak += 1;
    cursor = addDays(cursor, -1);
  }
  return streak;
}

/** Longest run of consecutive completion days ever recorded. */
export function bestStreak(tasks: Task[], completions: HabitCompletion[]): number {
  const days = [...completionDays(tasks, completions)].sort();
  if (days.length === 0) return 0;
  let best = 1;
  let run = 1;
  for (let i = 1; i < days.length; i++) {
    if (addDays(days[i - 1] ?? days[0], 1) === days[i]) {
      run += 1;
    } else {
      run = 1;
    }
    if (run > best) best = run;
  }
  return best;
}

/** Consecutive completion days for a single habit, ending at `today`. */
export function habitStreak(completions: HabitCompletion[], habitId: string, today: DateKey): number {
  const dates = completions
    .filter((c) => c.habitId === habitId)
    .map((c) => c.date)
    .sort();
  const set = new Set(dates);
  let cursor = set.has(today) ? today : addDays(today, -1);
  let streak = 0;
  while (set.has(cursor)) {
    streak += 1;
    cursor = addDays(cursor, -1);
  }
  return streak;
}
