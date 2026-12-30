import { describe, expect, it } from 'vitest';
import { computeMission } from './mission';
import type { Habit, HabitCompletion, Task } from '../types/models';

const TODAY = '2026-08-13';

function task(id: string, dueDate: string | null, done = false): Task {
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
    completedAt: done ? dueDate : null,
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
    weeklyTarget: 3,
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

const base = {
  tasks: [] as Task[],
  habits: [] as Habit[],
  habitCompletions: [] as HabitCompletion[],
  includeTasks: true,
  includeHabits: true,
  today: TODAY,
};

describe('computeMission', () => {
  it('reports 0 when nothing is scheduled', () => {
    expect(computeMission(base)).toEqual({
      taskDone: 0,
      taskTotal: 0,
      habitDone: 0,
      habitTotal: 0,
      completed: 0,
      total: 0,
      pct: 0,
    });
  });

  it('counts due-today tasks and completion percentage', () => {
    const result = computeMission({
      ...base,
      tasks: [task('a', TODAY, true), task('b', TODAY), task('c', '2026-08-10', true)],
    });
    expect(result.taskTotal).toBe(2);
    expect(result.taskDone).toBe(1);
    expect(result.total).toBe(2);
    expect(result.pct).toBe(50);
  });

  it('counts habit check-ins made today', () => {
    const result = computeMission({
      ...base,
      habits: [habit('h1')],
      habitCompletions: [completion('h1', TODAY)],
    });
    expect(result.habitTotal).toBe(1);
    expect(result.habitDone).toBe(1);
    expect(result.pct).toBe(100);
  });

  it('reaches 100% only when every obligation is done', () => {
    const result = computeMission({
      ...base,
      tasks: [task('a', TODAY, true), task('b', TODAY, true)],
      habits: [habit('h1')],
      habitCompletions: [completion('h1', TODAY)],
    });
    expect(result.completed).toBe(3);
    expect(result.total).toBe(3);
    expect(result.pct).toBe(100);
  });

  it('respects the includeTasks preference', () => {
    const result = computeMission({
      ...base,
      includeTasks: false,
      tasks: [task('a', TODAY), task('b', TODAY, true)],
    });
    expect(result.taskTotal).toBe(0);
    expect(result.total).toBe(0);
  });

  it('respects the includeHabits preference', () => {
    const result = computeMission({
      ...base,
      includeHabits: false,
      habits: [habit('h1')],
      habitCompletions: [completion('h1', TODAY)],
    });
    expect(result.habitTotal).toBe(0);
    expect(result.total).toBe(0);
  });

  it('excludes weekly habits from the mission', () => {
    const result = computeMission({
      ...base,
      habits: [habit('weekly', { type: 'weekly' })],
    });
    expect(result.habitTotal).toBe(0);
  });

  it('excludes paused habits from the mission', () => {
    const result = computeMission({
      ...base,
      habits: [habit('paused', { type: 'daily' }, true)],
    });
    expect(result.habitTotal).toBe(0);
  });

  it('ignores check-ins on other days', () => {
    const result = computeMission({
      ...base,
      habits: [habit('h1')],
      habitCompletions: [completion('h1', '2026-08-12')],
    });
    expect(result.habitDone).toBe(0);
  });
});
