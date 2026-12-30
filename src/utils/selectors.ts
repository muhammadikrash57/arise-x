/** Pure selectors that derive stats from persisted state. */

import { addDays, rangeKeys, startOfWeek, todayKey } from './dates';
import { bestStreak, currentStreak } from './streak';
import * as habitSchedule from './habitSchedule';
import { levelFromXp } from './xp';
import type {
  AppData,
  DateKey,
  DailyStats,
  Difficulty,
  FocusSession,
  Goal,
  Habit,
  HabitCompletion,
  Task,
} from '../types/models';

export interface StatsSummary {
  tasksCompletedTotal: number;
  tasksCompletedToday: number;
  tasksTotalToday: number;
  currentStreak: number;
  bestStreak: number;
  /** Current streak from task completions alone (NO EXCUSES track). */
  tasksStreak: number;
  habitCompletionsTotal: number;
  /** Distinct days with ≥1 habit check-in. */
  distinctHabitDays: number;
  focusMinutesTotal: number;
  /** Completed focus sessions. */
  focusSessionsTotal: number;
  goalsAchieved: number;
  level: number;
  /** Days (in history) with every scheduled task completed and ≥1 task done. */
  perfectDays: number;
  /** Distinct days with ≥1 completion. */
  activeDays: number;
  /** Days the daily mission was fully completed. */
  missionCompletions: number;
  /** Weighted 0–100 composite of overall discipline. */
  disciplineScore: number;
}

export const TASK_XP = 15;
export const HIGH_PRIORITY_BONUS_XP = 10;
export const CRITICAL_PRIORITY_BONUS_XP = 20;
export const HABIT_XP = 5;
export const FOCUS_XP_PER_MINUTE = 1;
export const GOAL_XP = 100;
export const MILESTONE_XP = 10;
export const ACHIEVEMENT_XP = 50;
export const MISSION_BONUS_XP = 100;

export const DIFFICULTY_XP: Record<Difficulty, number> = {
  easy: 10,
  medium: 15,
  hard: 25,
  extreme: 40,
};

/**
 * XP awarded for completing a task: a custom xpReward wins when set,
 * otherwise difficulty base + priority bonus.
 */
export function taskXp(task: Task): number {
  if (task.xpReward !== undefined && task.xpReward > 0) return task.xpReward;
  const base = DIFFICULTY_XP[task.difficulty] ?? DIFFICULTY_XP.medium;
  const bonus =
    task.priority === 'critical'
      ? CRITICAL_PRIORITY_BONUS_XP
      : task.priority === 'high'
        ? HIGH_PRIORITY_BONUS_XP
        : 0;
  return base + bonus;
}

/** XP awarded for completing a habit: custom override or difficulty base. */
export function habitXp(habit: Habit): number {
  if (habit.xpReward !== undefined && habit.xpReward > 0) return habit.xpReward;
  return DIFFICULTY_XP[habit.difficulty] ?? DIFFICULTY_XP.medium;
}

export function tasksDueOn(tasks: Task[], date: DateKey): Task[] {
  return tasks.filter((t) => t.dueDate === date);
}

export function tasksCompletedOn(tasks: Task[], date: DateKey): Task[] {
  return tasks.filter((t) => t.status === 'done' && t.completedAt === date);
}

export function habitCompletedOn(completions: HabitCompletion[], habitId: string, date: DateKey): boolean {
  return completions.some((c) => c.habitId === habitId && c.date === date);
}

/** Tasks that belong to "today": due today (any status) plus overdue, unfinished. */
export function todayTaskScope(tasks: Task[], today: DateKey): Task[] {
  const seen = new Set<string>();
  const out: Task[] = [];
  for (const t of tasks) {
    if (t.dueDate !== null && t.dueDate < today && t.status !== 'done') {
      if (!seen.has(t.id)) {
        seen.add(t.id);
        out.push(t);
      }
    }
  }
  for (const t of tasks) {
    if (t.dueDate === today && !seen.has(t.id)) {
      seen.add(t.id);
      out.push(t);
    }
  }
  return out;
}

export function computeStats(data: AppData): StatsSummary {
  const today = todayKey();
  const scope = todayTaskScope(data.tasks, today);
  const doneToday = data.tasks.filter((t) => t.status === 'done' && t.completedAt === today).length;

  const focusMinutesTotal = data.focusSessions
    .filter((s) => s.completed)
    .reduce((sum, s) => sum + s.durationMinutes, 0);

  const byDue = new Map<DateKey, { done: number; total: number }>();

  for (const t of data.tasks) {
    if (!t.dueDate) continue;
    const entry = byDue.get(t.dueDate) ?? { done: 0, total: 0 };
    entry.total += 1;
    if (t.status === 'done') entry.done += 1;
    byDue.set(t.dueDate, entry);
  }
  let perfectDays = 0;
  for (const entry of byDue.values()) {
    if (entry.total > 0 && entry.done === entry.total) perfectDays += 1;
  }

  const taskDays = new Set<DateKey>();
  for (const t of data.tasks) if (t.status === 'done' && t.completedAt) taskDays.add(t.completedAt);
  const habitDays = new Set<DateKey>();
  for (const c of data.habitCompletions) habitDays.add(c.date);
  const taskOnlyStreak = countRun(taskDays, today);

  const habitCompletionsTotal = data.habitCompletions.length;
  const tasksCompletedTotal = data.tasks.filter((t) => t.status === 'done').length;
  const focusSessionsTotal = data.focusSessions.filter((s) => s.completed).length;
  const goalsAchieved = data.goals.filter((g) => g.status === 'achieved').length;
  const missionCompletions = (data.missionBonusDates ?? []).length;

  // Discipline score: weighted, normalized to 0–100.
  const disciplineScore = Math.min(
    100,
    Math.round(
      tasksCompletedTotal * 1 +
        habitCompletionsTotal * 2 +
        focusSessionsTotal * 3 +
        goalsAchieved * 40 +
        perfectDays * 8 +
        missionCompletions * 10,
    ),
  );

  return {
    tasksCompletedTotal,
    tasksCompletedToday: doneToday,
    tasksTotalToday: scope.length,
    currentStreak: currentStreak(data.tasks, data.habitCompletions, today),
    bestStreak: bestStreak(data.tasks, data.habitCompletions),
    tasksStreak: taskOnlyStreak,
    habitCompletionsTotal,
    distinctHabitDays: habitDays.size,
    focusMinutesTotal,
    focusSessionsTotal,
    goalsAchieved,
    level: levelFromXp(data.user.xp).level,
    perfectDays,
    activeDays: completionDaysCount(data.tasks, data.habitCompletions),
    missionCompletions,
    disciplineScore,
  };
}

/** Length of the run of consecutive days ending at `today` in the set. */
function countRun(days: Set<DateKey>, today: DateKey): number {
  let cursor = days.has(today) ? today : addDays(today, -1);
  let run = 0;
  while (days.has(cursor)) {
    run += 1;
    cursor = addDays(cursor, -1);
  }
  return run;
}

function completionDaysCount(tasks: Task[], completions: HabitCompletion[]): number {
  const days = new Set<DateKey>();
  for (const t of tasks) if (t.status === 'done' && t.completedAt) days.add(t.completedAt);
  for (const c of completions) days.add(c.date);
  return days.size;
}

/** Completion fraction for the dashboard ring. */
export function todayCompletion(tasks: Task[], today: DateKey): { done: number; total: number; pct: number } {
  const scope = todayTaskScope(tasks, today);
  const done = tasks.filter((t) => t.status === 'done' && t.completedAt === today).length;
  const total = scope.length;
  return { done, total, pct: total > 0 ? (done / total) * 100 : 0 };
}

/** Daily completion percentages for the last `days` days. */
export function completionSeries(tasks: Task[], days: number): { date: DateKey; pct: number; done: number; total: number }[] {
  const today = todayKey();
  const start = addDays(today, -(days - 1));
  return rangeKeys(start, today).map((date) => {
    const due = tasksDueOn(tasks, date);
    const done = tasksCompletedOn(tasks, date).length;
    const total = due.length;
    return { date, done, total, pct: total > 0 ? (done / total) * 100 : 0 };
  });
}

/** Focus minutes per day for the last `days` days. */
export function focusSeries(sessions: FocusSession[], days: number): { date: DateKey; minutes: number }[] {
  const today = todayKey();
  const start = addDays(today, -(days - 1));
  const byDay = new Map<DateKey, number>();
  for (const s of sessions) {
    if (!s.completed) continue;
    const date = s.startedAt.slice(0, 10) as DateKey;
    byDay.set(date, (byDay.get(date) ?? 0) + s.durationMinutes);
  }
  return rangeKeys(start, today).map((date) => ({ date, minutes: byDay.get(date) ?? 0 }));
}

/**
 * Goal progress fraction 0–1. Target-based goals use current/target;
 * milestone-only goals use completed milestones.
 */
export function goalProgress(goal: Goal): number {
  if (goal.target !== null && goal.target > 0) {
    return Math.min(1, Math.max(0, goal.current / goal.target));
  }
  if (goal.milestones.length === 0) return goal.status === 'achieved' ? 1 : 0;
  const done = goal.milestones.filter((m) => m.done).length;
  return done / goal.milestones.length;
}

/** True when an active goal's deadline has passed. */
export function isGoalOverdue(goal: Goal, today: DateKey): boolean {
  return goal.status === 'active' && goal.targetDate !== null && goal.targetDate < today;
}

/** Weekly view (Mon–Sun of current week) for a habit. */
export function habitWeek(completions: HabitCompletion[], habitId: string): { date: DateKey; done: boolean }[] {
  const today = todayKey();
  const start = startOfWeek(today);
  return rangeKeys(start, addDays(start, 6)).map((date) => ({
    date,
    done: completions.some((c) => c.habitId === habitId && c.date === date),
  }));
}

/** Rebuild DailyStats for the last `span` days from raw collections. */
export function buildDailyStats(
  tasks: Task[],
  habits: Habit[],
  habitCompletions: HabitCompletion[],
  sessions: FocusSession[],
  userId: string,
  missionBonusDates: DateKey[] = [],
  achievementUnlocks: { unlockedAt: string }[] = [],
  span = 90,
): DailyStats[] {
  const today = todayKey();
  const start = addDays(today, -(span - 1));
  const completedByDay = new Map<DateKey, number>();
  const xpByDay = new Map<DateKey, number>();
  for (const t of tasks) {
    if (t.status === 'done' && t.completedAt) {
      completedByDay.set(t.completedAt, (completedByDay.get(t.completedAt) ?? 0) + 1);
      xpByDay.set(t.completedAt, (xpByDay.get(t.completedAt) ?? 0) + taskXp(t));
    }
  }
  const dueByDay = new Map<DateKey, number>();
  for (const t of tasks) if (t.dueDate) dueByDay.set(t.dueDate, (dueByDay.get(t.dueDate) ?? 0) + 1);
  const habitById = new Map(habits.map((h) => [h.id, h]));
  const habitsByDay = new Map<DateKey, number>();
  const habitXpByDay = new Map<DateKey, number>();
  for (const c of habitCompletions) {
    habitsByDay.set(c.date, (habitsByDay.get(c.date) ?? 0) + 1);
    const habit = habitById.get(c.habitId);
    habitXpByDay.set(c.date, (habitXpByDay.get(c.date) ?? 0) + (habit ? habitXp(habit) : HABIT_XP));
  }
  const focusByDay = new Map<DateKey, number>();
  for (const s of sessions) {
    if (!s.completed) continue;
    const date = s.startedAt.slice(0, 10) as DateKey;
    focusByDay.set(date, (focusByDay.get(date) ?? 0) + s.durationMinutes);
  }
  const bonusByDay = new Map<DateKey, number>();
  for (const d of missionBonusDates) {
    bonusByDay.set(d, (bonusByDay.get(d) ?? 0) + MISSION_BONUS_XP);
  }
  for (const a of achievementUnlocks) {
    const date = a.unlockedAt.slice(0, 10) as DateKey;
    bonusByDay.set(date, (bonusByDay.get(date) ?? 0) + ACHIEVEMENT_XP);
  }

  return rangeKeys(start, today).map((date) => {
    const tasksCompleted = completedByDay.get(date) ?? 0;
    const habitsCompleted = habitsByDay.get(date) ?? 0;
    const focusMinutes = focusByDay.get(date) ?? 0;
    return {
      id: `${userId}:${date}`,
      userId,
      date,
      tasksCompleted,
      tasksTotal: dueByDay.get(date) ?? 0,
      habitsCompleted,
      focusMinutes,
      xpEarned:
        (xpByDay.get(date) ?? 0) +
        (habitXpByDay.get(date) ?? 0) +
        focusMinutes * FOCUS_XP_PER_MINUTE +
        (bonusByDay.get(date) ?? 0),
    };
  });
}

export interface HabitActivity {
  habit: Habit;
  /** Mon–Sun of the current week with done state. */
  week: { date: DateKey; done: boolean }[];
  streak: number;
  bestStreak: number;
  completionPct: number;
  totalCompletions: number;
  weeklyConsistency: number;
  monthlyConsistency: number;
  todayDone: boolean;
  scheduledToday: boolean;
}

/** Habits joined with schedule-aware stats. Paused habits sort last. */
export function habitActivity(habits: Habit[], completions: HabitCompletion[]): HabitActivity[] {
  const today = todayKey();
  return habits
    .map((habit) => {
      const totalCompletions = completions.filter((c) => c.habitId === habit.id).length;
      const doneDates = new Set(completions.filter((c) => c.habitId === habit.id).map((c) => c.date));
      return {
        habit,
        week: habitWeek(completions, habit.id),
        streak: habitSchedule.currentStreak(habit, completions, today),
        bestStreak: habitSchedule.bestStreak(habit, completions),
        completionPct: habitSchedule.completionRate(habit, completions, today),
        totalCompletions,
        weeklyConsistency: habitSchedule.consistency(habit, completions, today, 7),
        monthlyConsistency: habitSchedule.consistency(habit, completions, today, 30),
        todayDone: doneDates.has(today),
        scheduledToday: habitSchedule.isScheduledOn(habit, today),
      };
    })
    .sort((a, b) => {
      if (a.habit.paused !== b.habit.paused) return a.habit.paused ? 1 : -1;
      return b.streak - a.streak;
    });
}
