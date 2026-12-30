import { describe, expect, it } from 'vitest';
import { addDays } from './dates';
import {
  disciplineBreakdown,
  habitRanks,
  monthlyCompletionSeries,
  productiveHours,
  productiveWeekdays,
  weeklyCompletionSeries,
  xpGrowthSeries,
} from './analytics';
import type {
  AppData,
  FocusSession,
  Habit,
  HabitCompletion,
  Task,
} from '../types/models';

const TODAY = '2026-08-13';

function task(id: string, done = false, completedAt: string | null = null, dueDate: string | null = null): Task {
  return {
    id,
    userId: 'u1',
    title: id,
    category: 'Work',
    priority: 'medium',
    difficulty: 'medium',
    status: done ? 'done' : 'todo',
    dueDate,
    dueTime: null,
    reminderEnabled: false,
    reminderMinutesBefore: 15,
    recurring: null,
    completedAt: done ? (completedAt ?? dueDate) : null,
    createdAt: '',
    updatedAt: '',
  };
}

function habit(id: string, schedule: Habit['schedule'] = { type: 'daily' }, paused = false): Habit {
  return {
    id,
    userId: 'u1',
    name: id,
    icon: 'x',
    color: '#FF0011',
    category: 'Health',
    schedule,
    weeklyTarget: 4,
    target: 1,
    unit: 'x',
    difficulty: 'medium',
    reminderTime: null,
    reminderEnabled: false,
    startDate: '2026-01-01',
    endDate: null,
    paused,
    createdAt: '',
    updatedAt: '',
  };
}

function completion(habitId: string, date: string): HabitCompletion {
  return { id: `${habitId}:${date}`, habitId, date, createdAt: '' };
}

function session(id: string, startedAt: string, durationMinutes: number, completed = true): FocusSession {
  return {
    id,
    userId: 'u1',
    taskId: null,
    label: null,
    startedAt,
    endedAt: completed ? startedAt : null,
    plannedMinutes: durationMinutes,
    durationMinutes,
    completed,
    createdAt: '',
  };
}

function makeData(overrides: Partial<AppData> = {}): AppData {
  return {
    version: 6,
    user: { id: 'u1', name: 'Test', email: '', avatarColor: '#FF0011', xp: 0, createdAt: '', updatedAt: '' },
    tasks: [],
    habits: [],
    habitCompletions: [],
    goals: [],
    focusSessions: [],
    achievements: [],
    notifications: [],
    dailyStats: [],
    settings: {
      dailyTaskGoal: 3,
      weeklyHabitTarget: 5,
      notificationsEnabled: true,
      defaultFocusMinutes: 25,
      defaultTaskXp: null,
      defaultHabitXp: null,
      weekStartsOn: 1,
      density: 'comfortable',
      animationsEnabled: true,
      soundEnabled: true,
      accentIntensity: 'medium',
      missionIncludeTasks: true,
      missionIncludeHabits: true,
      notifyTaskReminders: true,
      notifyHabitReminders: true,
      notifyGoalReminders: true,
      notifyAchievements: true,
      notifyActivity: true,
      browserNotifications: false,
      aiEnabled: false,
      aiApiKey: '',
      aiBaseUrl: '',
      aiModel: '',
    },
    categories: ['Work', 'Health'],
    missionBonusDates: [],
    journals: [],
    ...overrides,
  };
}

describe('weeklyCompletionSeries', () => {
  it('buckets due and completed tasks per week', () => {
    const series = weeklyCompletionSeries(
      [task('a', true, TODAY, TODAY), task('b', false, null, TODAY), task('c', false, null, '2026-08-05')],
      4,
      TODAY,
      1,
    );
    const last = series[series.length - 1]!;
    expect(last.total).toBe(2);
    expect(last.done).toBe(1);
    expect(last.pct).toBe(50);
  });

  it('reports zero for empty weeks', () => {
    const series = weeklyCompletionSeries([], 3, TODAY, 1);
    expect(series).toHaveLength(3);
    for (const w of series) expect(w.pct).toBe(0);
  });
});

describe('monthlyCompletionSeries', () => {
  it('buckets completions into the current month', () => {
    const series = monthlyCompletionSeries([task('a', true, TODAY, TODAY)], 2, TODAY);
    const last = series[series.length - 1]!;
    expect(last.done).toBe(1);
    expect(last.total).toBe(1);
  });
});

describe('habitRanks', () => {
  it('scores daily habits by scheduled occurrences', () => {
    const ranks = habitRanks(
      [habit('h1')],
      [completion('h1', TODAY), completion('h1', addDays(TODAY, -1))],
      3,
      TODAY,
    );
    const r = ranks.find((x) => x.habit.id === 'h1')!;
    expect(r.scheduled).toBe(3);
    expect(r.done).toBe(2);
    expect(r.consistency).toBeCloseTo(66.67, 0);
    expect(r.missed).toBe(1);
  });

  it('sorts by consistency descending', () => {
    const ranks = habitRanks(
      [habit('h1'), habit('h2')],
      [completion('h1', TODAY)],
      2,
      TODAY,
    );
    expect(ranks[0]!.habit.id).toBe('h1');
    expect(ranks[0]!.consistency).toBeGreaterThan(ranks[1]!.consistency);
  });

  it('treats weekly habits against their weekly target', () => {
    const ranks = habitRanks([habit('w', { type: 'weekly' })], [completion('w', TODAY)], 7, TODAY);
    const r = ranks.find((x) => x.habit.id === 'w')!;
    expect(r.scheduled).toBe(4); // weeklyTarget × 1 week
    expect(r.done).toBe(1);
  });
});

describe('xpGrowthSeries', () => {
  it('accumulates XP monotonically', () => {
    const series = xpGrowthSeries(
      [
        { date: addDays(TODAY, -1), xpEarned: 10 },
        { date: TODAY, xpEarned: 20 },
      ],
      2,
      TODAY,
    );
    expect(series).toHaveLength(2);
    expect(series[0]!.value).toBe(10);
    expect(series[1]!.value).toBe(30);
  });

  it('fills missing days with the running total', () => {
    const series = xpGrowthSeries([{ date: TODAY, xpEarned: 5 }], 3, TODAY);
    expect(series.map((s) => s.value)).toEqual([0, 0, 5]);
  });
});

describe('productiveWeekdays / productiveHours', () => {
  it('counts completions per weekday', () => {
    const days = productiveWeekdays([task('a', true, '2026-08-13')], [completion('h1', '2026-08-12')]);
    // 2026-08-13 is a Thursday (4), 2026-08-12 is Wednesday (3).
    expect(days[4]!.value).toBe(1);
    expect(days[3]!.value).toBe(1);
    expect(days[0]!.value).toBe(0);
  });

  it('accumulates focus minutes by hour', () => {
    const hours = productiveHours([session('s1', `${TODAY}T09:30:00`, 25), session('s2', `${TODAY}T09:00:00`, 50)]);
    expect(hours[9]!.value).toBe(75);
    expect(hours[8]!.value).toBe(0);
  });

  it('ignores cancelled sessions', () => {
    const hours = productiveHours([session('s1', `${TODAY}T09:00:00`, 25, false)]);
    expect(hours[9]!.value).toBe(0);
  });
});

describe('disciplineBreakdown', () => {
  it('scores zero with no activity', () => {
    const { score, delta, parts } = disciplineBreakdown(makeData(), TODAY);
    expect(score).toBe(0);
    expect(delta).toBe(0);
    expect(parts).toHaveLength(5);
  });

  it('awards task points for completions in the window', () => {
    const data = makeData({
      tasks: [task('a', true, TODAY, TODAY), task('b', true, addDays(TODAY, -1), addDays(TODAY, -1))],
    });
    const { parts, score } = disciplineBreakdown(data, TODAY);
    const tasks = parts.find((p) => p.key === 'tasks')!;
    expect(tasks.points).toBe(1); // 2 tasks × 0.5
    expect(score).toBeGreaterThan(0);
  });

  it('caps each part at its maximum', () => {
    const manyTasks = Array.from({ length: 100 }, (_, i) =>
      task(`t${i}`, true, addDays(TODAY, -(i % 7)), addDays(TODAY, -(i % 7))),
    );
    const { parts } = disciplineBreakdown(makeData({ tasks: manyTasks }), TODAY);
    const tasks = parts.find((p) => p.key === 'tasks')!;
    expect(tasks.points).toBeLessThanOrEqual(tasks.max);
  });

  it('scores habit consistency from scheduled completions', () => {
    const data = makeData({
      habits: [habit('h1')],
      habitCompletions: [
        completion('h1', TODAY),
        completion('h1', addDays(TODAY, -1)),
        completion('h1', addDays(TODAY, -2)),
        completion('h1', addDays(TODAY, -3)),
        completion('h1', addDays(TODAY, -4)),
        completion('h1', addDays(TODAY, -5)),
        completion('h1', addDays(TODAY, -6)),
      ],
    });
    const { parts } = disciplineBreakdown(data, TODAY);
    const habits = parts.find((p) => p.key === 'habits')!;
    expect(habits.points).toBeCloseTo(25, 0); // 100% consistency × 0.25
  });
});
