/** Daily-mission math. */

import { isScheduledOn } from './habitSchedule';
import type { DateKey, Habit, HabitCompletion, Task } from '../types/models';

export interface MissionStats {
  taskDone: number;
  taskTotal: number;
  habitDone: number;
  habitTotal: number;
  completed: number;
  total: number;
  /** 0–100; 0 when nothing is scheduled. */
  pct: number;
}

export interface MissionInput {
  tasks: Task[];
  habits: Habit[];
  habitCompletions: HabitCompletion[];
  /** Whether due-today tasks count toward the mission (settings). */
  includeTasks: boolean;
  /** Whether scheduled habits count toward the mission (settings). */
  includeHabits: boolean;
  today: DateKey;
}

/**
 * The mission = today's scheduled obligations (due-today tasks + scheduled
 * habits), matching the store's +100 mission-bonus condition (and its mission
 * preferences). Overdue tasks appear in the list but don't drag the ring
 * below 100%. Weekly habits are excluded — they carry a per-week obligation,
 * not a per-day one.
 */
export function computeMission(input: MissionInput): MissionStats {
  const dueToday = input.includeTasks ? input.tasks.filter((t) => t.dueDate === input.today) : [];
  const taskDone = dueToday.filter((t) => t.status === 'done').length;
  const taskTotal = dueToday.length;

  const dailyHabits = input.includeHabits
    ? input.habits.filter((h) => !h.paused && h.schedule.type !== 'weekly' && isScheduledOn(h, input.today))
    : [];
  const dailyHabitIds = new Set(dailyHabits.map((h) => h.id));
  const habitDone = input.habitCompletions.filter(
    (c) => c.date === input.today && dailyHabitIds.has(c.habitId),
  ).length;
  const habitTotal = dailyHabits.length;

  const total = taskTotal + habitTotal;
  const completed = taskDone + habitDone;
  return {
    taskDone,
    taskTotal,
    habitDone,
    habitTotal,
    completed,
    total,
    pct: total > 0 ? (completed / total) * 100 : 0,
  };
}
