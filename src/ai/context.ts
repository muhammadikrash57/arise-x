/**
 * Builds a *sanitized* snapshot of user activity for AI requests.
 *
 * PRIVACY BOUNDARY: this is the only thing the AI provider ever sees. It is a
 * strict whitelist — task/habit/goal titles and aggregate metrics only. Email
 * addresses, notes, descriptions, notification contents, IDs and timestamps
 * are deliberately excluded. Keep new fields out of this file unless they are
 * genuinely required for planning or analysis.
 */

import { todayKey } from '../utils/dates';
import { completionSeries, computeStats, habitActivity, taskXp, todayCompletion } from '../utils/selectors';
import { disciplineBreakdown } from '../utils/analytics';
import { levelFromXp, levelTitle } from '../utils/xp';
import type { AppData } from '../types/models';

export interface AiContext {
  today: string;
  userName: string;
  level: number;
  levelTitle: string;
  totalXp: number;
  disciplineScore: number;
  currentStreak: number;
  bestStreak: number;
  tasks: {
    title: string;
    category: string;
    priority: string;
    difficulty: string;
    xp: number;
    dueDate: string | null;
    dueTime: string | null;
    status: string;
    recurring: string | null;
  }[];
  habits: {
    name: string;
    category: string;
    frequency: string;
    target: number;
    unit: string;
    streak: number;
    bestStreak: number;
    weeklyConsistency: number;
    paused: boolean;
  }[];
  goals: {
    title: string;
    category: string;
    progressPercent: number;
    current: number;
    target: number | null;
    unit: string;
    deadline: string | null;
    status: string;
  }[];
  focus: {
    sessionsCompleted: number;
    totalMinutes: number;
    averageMinutes: number;
    longestMinutes: number;
  };
  todayCompletion: { done: number; total: number; percent: number };
  weeklyCompletion: { label: string; percent: number }[];
  last7Days: { date: string; tasksDone: number; tasksTotal: number; habitsDone: number; focusMinutes: number; xpEarned: number }[];
}

/** Strips a task's title to a minimal safe form (no change — titles are
 *  required for planning; everything else in the object is whitelisted). */
export function buildAiContext(data: AppData): AiContext {
  const stats = computeStats(data);
  const discipline = disciplineBreakdown(data);
  const level = levelFromXp(data.user.xp);
  const today = todayKey();
  const completion = todayCompletion(data.tasks, today);

  const habitStats = new Map(habitActivity(data.habits, data.habitCompletions).map((h) => [h.habit.id, h]));

  const start = new Date();
  start.setDate(start.getDate() - 6);
  const last7Days = data.dailyStats
    .filter((s) => s.date >= `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, '0')}-${String(start.getDate()).padStart(2, '0')}` && s.date <= today)
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((s) => ({
      date: s.date,
      tasksDone: s.tasksCompleted,
      tasksTotal: s.tasksTotal,
      habitsDone: s.habitsCompleted,
      focusMinutes: s.focusMinutes,
      xpEarned: s.xpEarned,
    }));

  const completedSessions = data.focusSessions.filter((s) => s.completed);
  const totalMinutes = completedSessions.reduce((sum, s) => sum + s.durationMinutes, 0);

  const pctOf = (list: { pct: number }[]) =>
    list.length > 0 ? Math.round(list.reduce((s, d) => s + d.pct, 0) / list.length) : 0;
  const weeklyCompletion = [
    { label: 'Last 7d', percent: pctOf(completionSeries(data.tasks, 7)) },
    { label: 'Last 30d', percent: pctOf(completionSeries(data.tasks, 30)) },
  ];

  return {
    today,
    userName: data.user.name.split(' ')[0] ?? data.user.name,
    level: level.level,
    levelTitle: levelTitle(level.level).title,
    totalXp: data.user.xp,
    disciplineScore: discipline.score,
    currentStreak: stats.currentStreak,
    bestStreak: stats.bestStreak,
    tasks: data.tasks.map((t) => ({
      title: t.title,
      category: t.category,
      priority: t.priority,
      difficulty: t.difficulty,
      xp: taskXp(t),
      dueDate: t.dueDate,
      dueTime: t.dueTime,
      status: t.status,
      recurring: t.recurring?.type ?? null,
    })),
    habits: data.habits.map((h) => {
      const hs = habitStats.get(h.id);
      return {
        name: h.name,
        category: h.category,
        frequency: h.schedule.type,
        target: h.target,
        unit: h.unit,
        streak: hs?.streak ?? 0,
        bestStreak: hs?.bestStreak ?? 0,
        weeklyConsistency: Math.round(hs?.weeklyConsistency ?? 0),
        paused: h.paused,
      };
    }),
    goals: data.goals.map((g) => ({
      title: g.title,
      category: g.category,
      progressPercent: Math.round(
        g.target && g.target > 0 ? Math.min(100, (g.current / g.target) * 100) : 0,
      ),
      current: g.current,
      target: g.target,
      unit: g.unit,
      deadline: g.targetDate,
      status: g.status,
    })),
    focus: {
      sessionsCompleted: completedSessions.length,
      totalMinutes,
      averageMinutes: completedSessions.length > 0 ? Math.round(totalMinutes / completedSessions.length) : 0,
      longestMinutes: completedSessions.reduce((m, s) => Math.max(m, s.durationMinutes), 0),
    },
    todayCompletion: { done: completion.done, total: completion.total, percent: Math.round(completion.pct) },
    weeklyCompletion,
    last7Days,
  };
}

/** Number of items actually included — used for debugging only. */
export function aiContextSize(ctx: AiContext): { tasks: number; habits: number; goals: number; days: number } {
  return { tasks: ctx.tasks.length, habits: ctx.habits.length, goals: ctx.goals.length, days: ctx.last7Days.length };
}
