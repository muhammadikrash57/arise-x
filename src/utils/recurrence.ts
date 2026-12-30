/** Recurrence helpers for recurring tasks. */

import { addDays } from './dates';
import type { DateKey, Task } from '../types/models';

export const DEFAULT_WEEKDAYS = [1, 2, 3, 4, 5]; // Mon–Fri

/** Next due date after completing a recurring task. */
export function nextRecurrenceDate(task: Task, from: DateKey): DateKey {
  const rule = task.recurring;
  if (!rule) return from;
  const days = rule.days && rule.days.length > 0 ? rule.days : DEFAULT_WEEKDAYS;

  switch (rule.type) {
    case 'daily':
      return addDays(from, 1);
    case 'weekly':
      return addDays(from, 7);
    case 'weekdays': {
      let candidate = addDays(from, 1);
      // Guard against infinite loops for invalid day sets.
      for (let i = 0; i < 14; i++) {
        if (days.includes(new Date(`${candidate}T00:00:00`).getDay())) return candidate;
        candidate = addDays(candidate, 1);
      }
      return addDays(from, 1);
    }
    case 'custom':
      return addDays(from, Math.max(1, rule.interval ?? 1));
  }
}

export function recurrenceLabel(task: Task): string {
  const rule = task.recurring;
  if (!rule) return '';
  switch (rule.type) {
    case 'daily':
      return 'Daily';
    case 'weekly':
      return 'Weekly';
    case 'weekdays':
      return 'Weekdays';
    case 'custom':
      return `Every ${Math.max(1, rule.interval ?? 1)} days`;
  }
}

export function isDueToday(task: Task, today: DateKey): boolean {
  return task.dueDate === today;
}
