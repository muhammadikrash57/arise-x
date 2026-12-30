/**
 * Analytics selectors — everything derives from real persisted activity.
 */

import { addDays, rangeKeys, startOfWeek, todayKey } from './dates';
import { currentStreak } from './streak';
import { isScheduledOn } from './habitSchedule';
import type {
  AppData,
  DateKey,
  FocusSession,
  Habit,
  HabitCompletion,
  Task,
} from '../types/models';

// ---------------------------------------------------------------- completion

/** Completion per week. `weeks` = number of weeks back from today. */
export function weeklyCompletionSeries(
  tasks: Task[],
  weeks: number,
  today: DateKey = todayKey(),
  startDay: 0 | 1 = 1,
): { label: string; sub: string; done: number; total: number; pct: number }[] {
  const out: { label: string; sub: string; done: number; total: number; pct: number }[] = [];
  for (let w = weeks - 1; w >= 0; w--) {
    const start = addDays(startOfWeek(today, startDay), -7 * w);
    const end = addDays(start, 6);
    const due = tasks.filter((t) => t.dueDate !== null && t.dueDate >= start && t.dueDate <= end);
    const done = tasks.filter(
      (t) => t.status === 'done' && t.completedAt !== null && t.completedAt >= start && t.completedAt <= end,
    ).length;
    const total = due.length;
    out.push({
      label: `${start.slice(8)}/${start.slice(5, 7)}`,
      sub: total > 0 ? `${done}/${total}` : '—',
      done,
      total,
      pct: total > 0 ? (done / total) * 100 : 0,
    });
  }
  return out;
}

/** Completion per month. `months` = number of months back from the current one. */
export function monthlyCompletionSeries(
  tasks: Task[],
  months: number,
  today: DateKey = todayKey(),
): { label: string; sub: string; done: number; total: number; pct: number }[] {
  const [year, month] = today.split('-').map(Number);
  const out: { label: string; sub: string; done: number; total: number; pct: number }[] = [];
  for (let i = months - 1; i >= 0; i--) {
    const d = new Date(year!, month! - 1 - i, 1);
    const from = todayKeyAt(d);
    const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    const to = addDays(from, last - 1);
    const due = tasks.filter((t) => t.dueDate !== null && t.dueDate >= from && t.dueDate <= to);
    const done = tasks.filter(
      (t) => t.status === 'done' && t.completedAt !== null && t.completedAt >= from && t.completedAt <= to,
    ).length;
    const total = due.length;
    out.push({
      label: d.toLocaleDateString(undefined, { month: 'short' }),
      sub: total > 0 ? `${done}/${total}` : '—',
      done,
      total,
      pct: total > 0 ? (done / total) * 100 : 0,
    });
  }
  return out;
}

function todayKeyAt(d: Date): DateKey {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`;
}

// ---------------------------------------------------------------- xp / streak

/** Cumulative XP per day (monotonic growth curve). */
export function xpGrowthSeries(
  dailyStats: { date: DateKey; xpEarned: number }[],
  days: number,
  today: DateKey = todayKey(),
): { label: string; value: number }[] {
  const start = addDays(today, -(days - 1));
  const byDay = new Map(dailyStats.map((s) => [s.date, s.xpEarned]));
  let acc = 0;
  return rangeKeys(start, today).map((date) => {
    acc += byDay.get(date) ?? 0;
    return { label: `${date.slice(8)}/${date.slice(5, 7)}`, value: acc };
  });
}

/** Streak length as it stood at the end of each of the last `days` days. */
export function streakSeries(
  tasks: Task[],
  completions: HabitCompletion[],
  days: number,
  today: DateKey = todayKey(),
): { label: string; value: number }[] {
  const start = addDays(today, -(days - 1));
  return rangeKeys(start, today).map((date) => ({
    label: `${date.slice(8)}/${date.slice(5, 7)}`,
    value: currentStreak(tasks, completions, date),
  }));
}

// ---------------------------------------------------------------- habits

export interface HabitRank {
  habit: Habit;
  /** 7-day consistency %. */
  consistency: number;
  /** Scheduled occurrences missed in the tracked window. */
  missed: number;
  /** Scheduled occurrences completed. */
  done: number;
  scheduled: number;
}

/** Per-habit schedule-aware ranking over the last `days` days. */
export function habitRanks(
  habits: Habit[],
  completions: HabitCompletion[],
  days: number,
  today: DateKey = todayKey(),
): HabitRank[] {
  const from = addDays(today, -(days - 1));
  const doneSet = new Set(
    completions.filter((c) => c.date >= from && c.date <= today).map((c) => `${c.habitId}:${c.date}`),
  );
  return habits
    .map((habit) => {
      if (habit.paused || habit.schedule.type === 'weekly') {
        // Weekly habits score against their weekly target over the window.
        const weeks = Math.max(1, Math.ceil(days / 7));
        const target = habit.weeklyTarget * weeks;
        const done = completions.filter((c) => c.habitId === habit.id && c.date >= from && c.date <= today).length;
        const consistency = target > 0 ? Math.min(100, (done / target) * 100) : 0;
        return { habit, consistency, missed: Math.max(0, target - done), done, scheduled: target };
      }
      const scheduled: DateKey[] = [];
      for (let i = 0; i < days; i++) {
        const d = addDays(from, i);
        if (isScheduledOn(habit, d)) scheduled.push(d);
      }
      const done = scheduled.filter((d) => doneSet.has(`${habit.id}:${d}`)).length;
      return {
        habit,
        consistency: scheduled.length > 0 ? (done / scheduled.length) * 100 : 0,
        missed: scheduled.length - done,
        done,
        scheduled: scheduled.length,
      };
    })
    .sort((a, b) => b.consistency - a.consistency);
}

// ---------------------------------------------------------------- productivity

/** Task completions (and habit check-ins) per weekday, 0 = Sunday. */
export function productiveWeekdays(
  tasks: Task[],
  completions: HabitCompletion[],
): { label: string; value: number }[] {
  const counts = [0, 0, 0, 0, 0, 0, 0];
  for (const t of tasks) {
    if (t.status === 'done' && t.completedAt) counts[new Date(`${t.completedAt}T00:00:00`).getDay()] += 1;
  }
  for (const c of completions) counts[new Date(`${c.date}T00:00:00`).getDay()] += 1;
  const labels = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  return labels.map((label, i) => ({ label, value: counts[i] ?? 0 }));
}

/** Focus minutes per hour of day (0–23) from session start times. */
export function productiveHours(sessions: FocusSession[]): { label: string; value: number }[] {
  const counts = new Array<number>(24).fill(0);
  for (const s of sessions) {
    if (!s.completed) continue;
    const h = Number(s.startedAt.slice(11, 13));
    if (Number.isFinite(h)) counts[h] += s.durationMinutes;
  }
  return counts.map((value, h) => ({ label: `${String(h).padStart(2, '0')}`, value }));
}

// ---------------------------------------------------------------- discipline

export interface DisciplinePart {
  key: string;
  label: string;
  points: number;
  max: number;
  detail: string;
  /** Change in the underlying metric vs the previous 7-day window. */
  trend: number;
  /** The trend converted to score points (what the score actually moved by). */
  pointsTrend: number;
}

export interface DisciplineBreakdown {
  score: number;
  /** Net change vs the previous 7-day window. */
  delta: number;
  parts: DisciplinePart[];
}

/**
 * Dynamic 0–100 discipline score with per-component breakdown. Every part is
 * computed from real activity in the current and previous 7-day windows, so
 * the deltas explain exactly why the score moved.
 */
export function disciplineBreakdown(
  data: AppData,
  today: DateKey = todayKey(),
): DisciplineBreakdown {
  const weekAgo = addDays(today, -7);
  const twoWeeksAgo = addDays(today, -14);

  // 1. Task completion — last 7 days vs the 7 before.
  const tasksDoneIn = (from: DateKey, to: DateKey) =>
    data.tasks.filter((t) => t.status === 'done' && t.completedAt !== null && t.completedAt >= from && t.completedAt <= to).length;
  const tasksNow = tasksDoneIn(weekAgo, today);
  const tasksPrev = tasksDoneIn(twoWeeksAgo, addDays(weekAgo, -1));
  const taskPoints = Math.min(25, tasksNow * 0.5);

  // 2. Habit consistency — average 7-day consistency across habits.
  const habitConsistencyFor = (anchor: DateKey) => {
    const doneSet = new Set(
      data.habitCompletions.filter((c) => c.date >= addDays(anchor, -6) && c.date <= anchor).map((c) => `${c.habitId}:${c.date}`),
    );
    const scores = data.habits
      .filter((h) => !h.paused && h.schedule.type !== 'weekly')
      .map((h) => {
        const scheduled: DateKey[] = [];
        for (let i = 6; i >= 0; i--) {
          const d = addDays(anchor, -i);
          if (isScheduledOn(h, d)) scheduled.push(d);
        }
        if (scheduled.length === 0) return null;
        const done = scheduled.filter((d) => doneSet.has(`${h.id}:${d}`)).length;
        return done / scheduled.length;
      })
      .filter((x): x is number => x !== null);
    return scores.length > 0 ? (scores.reduce((a, b) => a + b, 0) / scores.length) * 100 : 0;
  };
  const habitNow = habitConsistencyFor(today);
  const habitPrev = habitConsistencyFor(weekAgo);
  const habitPoints = Math.min(25, habitNow * 0.25);

  // 3. Goal progress — average progress of active goals, gained points this week.
  const activeGoals = data.goals.filter((g) => g.status === 'active');
  let goalNow = 0;
  let goalPrev = 0;
  if (activeGoals.length > 0) {
    const habitLinks = new Set(activeGoals.flatMap((g) => g.linkedHabitIds));
    const taskLinks = new Set(activeGoals.flatMap((g) => g.linkedTaskIds));
    const habitDoneInWindow = new Set(
      data.habitCompletions.filter((c) => c.date >= weekAgo && c.date <= today).map((c) => c.habitId),
    );
    const tasksDoneInWindow = new Set(
      data.tasks.filter(
        (t) => t.status === 'done' && t.completedAt !== null && t.completedAt >= weekAgo && t.completedAt <= today,
      ).map((t) => t.id),
    );
    const totals = activeGoals.reduce(
      (acc, g) => {
        const pct = g.target && g.target > 0 ? Math.min(100, (g.current / g.target) * 100) : 0;
        const gained = g.target && g.target > 0
          ? g.linkedHabitIds.filter((id) => habitLinks.has(id) && habitDoneInWindow.has(id)).length +
            g.linkedTaskIds.filter((id) => taskLinks.has(id) && tasksDoneInWindow.has(id)).length
          : 0;
        const pctGained = g.target && g.target > 0 ? Math.min(pct, (gained / g.target) * 100) : 0;
        acc.sumNow += pct;
        acc.sumPrev += Math.max(0, pct - pctGained);
        return acc;
      },
      { sumNow: 0, sumPrev: 0 },
    );
    goalNow = totals.sumNow / activeGoals.length;
    goalPrev = totals.sumPrev / activeGoals.length;
  }
  const goalPoints = Math.min(20, goalNow * 0.2);
  const goalTrend = goalNow - goalPrev;

  // 4. Focus — completed sessions, last 7 days vs previous 7.
  const sessionsIn = (from: DateKey, to: DateKey) =>
    data.focusSessions.filter((s) => s.completed && s.startedAt.slice(0, 10) >= from && s.startedAt.slice(0, 10) <= to).length;
  const focusNow = sessionsIn(weekAgo, today);
  const focusPrev = sessionsIn(twoWeeksAgo, addDays(weekAgo, -1));
  const focusPoints = Math.min(20, focusNow * 2);

  // 5. Streak consistency — current streak vs streak a week ago.
  const streakNow = currentStreak(data.tasks, data.habitCompletions, today);
  const streakPrev = currentStreak(data.tasks, data.habitCompletions, weekAgo);
  const streakPoints = Math.min(10, (streakNow / 30) * 10);

  const parts: DisciplinePart[] = [
    {
      key: 'tasks',
      label: 'Task completion',
      points: taskPoints,
      max: 25,
      detail: `${tasksNow} task${tasksNow === 1 ? '' : 's'} done this week (×0.5)`,
      trend: tasksNow - tasksPrev,
      pointsTrend: Math.max(-25, Math.min(25, (tasksNow - tasksPrev) * 0.5)),
    },
    {
      key: 'habits',
      label: 'Habit consistency',
      points: habitPoints,
      max: 25,
      detail: `${Math.round(habitNow)}% 7-day consistency (×0.25)`,
      trend: Math.round(habitNow - habitPrev),
      pointsTrend: Math.max(-25, Math.min(25, (habitNow - habitPrev) * 0.25)),
    },
    {
      key: 'goals',
      label: 'Goal progress',
      points: goalPoints,
      max: 20,
      detail: activeGoals.length > 0 ? `${Math.round(goalNow)}% avg across ${activeGoals.length} goal${activeGoals.length === 1 ? '' : 's'}` : 'No active goals',
      trend: Math.round(goalTrend),
      pointsTrend: Math.max(-20, Math.min(20, goalTrend * 0.2)),
    },
    {
      key: 'focus',
      label: 'Focus sessions',
      points: focusPoints,
      max: 20,
      detail: `${focusNow} session${focusNow === 1 ? '' : 's'} this week (×2)`,
      trend: focusNow - focusPrev,
      pointsTrend: Math.max(-20, Math.min(20, (focusNow - focusPrev) * 2)),
    },
    {
      key: 'streak',
      label: 'Streak consistency',
      points: streakPoints,
      max: 10,
      detail: `${streakNow}-day streak (÷30 ×10)`,
      trend: streakNow - streakPrev,
      pointsTrend: Math.max(-10, Math.min(10, (streakNow - streakPrev) * (10 / 30))),
    },
  ];

  const score = Math.round(parts.reduce((sum, p) => sum + p.points, 0));
  // Delta = sum of the *displayed* (rounded) per-part trends, so the headline
  // number always matches what the breakdown shows.
  const delta = parts.reduce((sum, p) => sum + Math.round(p.pointsTrend), 0);
  return { score, delta, parts };
}
