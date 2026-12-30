import { describe, expect, it } from 'vitest';
import { addDays } from './dates';
import { bestStreak, currentStreak, habitStreak } from './streak';
import type { HabitCompletion, Task } from '../types/models';

const TODAY = '2026-08-13';

function task(id: string, completedAt: string | null): Task {
  return {
    id,
    userId: 'u1',
    title: id,
    category: 'Work',
    priority: 'medium',
    difficulty: 'medium',
    status: completedAt ? 'done' : 'todo',
    dueDate: completedAt,
    dueTime: null,
    reminderEnabled: false,
    reminderMinutesBefore: 15,
    recurring: null,
    completedAt,
    createdAt: '',
    updatedAt: '',
  };
}

function completion(habitId: string, date: string): HabitCompletion {
  return { id: `${habitId}:${date}`, habitId, date, createdAt: '' };
}

describe('currentStreak', () => {
  it('counts consecutive days ending today', () => {
    const tasks = [task('a', TODAY), task('b', addDays(TODAY, -1)), task('c', addDays(TODAY, -2))];
    expect(currentStreak(tasks, [], TODAY)).toBe(3);
  });

  it('treats a pending today as still in progress (streak ends yesterday)', () => {
    const tasks = [task('a', addDays(TODAY, -1)), task('b', addDays(TODAY, -2))];
    expect(currentStreak(tasks, [], TODAY)).toBe(2);
  });

  it('returns 0 when yesterday was missed', () => {
    const tasks = [task('a', addDays(TODAY, -2))];
    expect(currentStreak(tasks, [], TODAY)).toBe(0);
  });

  it('combines task completions and habit check-ins', () => {
    const tasks = [task('a', addDays(TODAY, -1))];
    const completions = [completion('h1', TODAY), completion('h1', addDays(TODAY, -2))];
    expect(currentStreak(tasks, completions, TODAY)).toBe(3);
  });

  it('returns 0 with no history at all', () => {
    expect(currentStreak([], [], TODAY)).toBe(0);
  });
});

describe('bestStreak', () => {
  it('finds the longest run even when the current streak is short', () => {
    const days = [addDays(TODAY, -6), addDays(TODAY, -5), addDays(TODAY, -4), addDays(TODAY, -1), TODAY];
    const tasks = days.map((d) => task(d, d));
    expect(bestStreak(tasks, [])).toBe(3);
  });

  it('returns 1 for a single completed day', () => {
    expect(bestStreak([task('a', TODAY)], [])).toBe(1);
  });

  it('returns 0 with no completions', () => {
    expect(bestStreak([task('a', null)], [])).toBe(0);
  });
});

describe('habitStreak', () => {
  it('counts consecutive completion days for one habit', () => {
    const completions = [
      completion('h1', TODAY),
      completion('h1', addDays(TODAY, -1)),
      completion('h1', addDays(TODAY, -2)),
      completion('h2', TODAY), // other habit — ignored
    ];
    expect(habitStreak(completions, 'h1', TODAY)).toBe(3);
    expect(habitStreak(completions, 'h2', TODAY)).toBe(1);
  });

  it('treats a pending today as still in progress', () => {
    const completions = [completion('h1', addDays(TODAY, -1))];
    expect(habitStreak(completions, 'h1', TODAY)).toBe(1);
  });

  it('returns 0 when a scheduled day was missed', () => {
    const completions = [completion('h1', addDays(TODAY, -2))];
    expect(habitStreak(completions, 'h1', TODAY)).toBe(0);
  });

  it('returns 0 for an unknown habit', () => {
    expect(habitStreak([completion('h1', TODAY)], 'nope', TODAY)).toBe(0);
  });
});
