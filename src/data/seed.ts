/** Seed data — realistic sample state so every screen is alive on first run. */

import { addDays, nowIso, todayKey } from '../utils/dates';
import { uid } from '../utils/id';
import { buildDailyStats } from '../utils/selectors';
import type { AppData, Difficulty, RecurringRule, Task } from '../types/models';

export const STORAGE_VERSION = 2;

export const DEFAULT_CATEGORIES = [
  'Health',
  'Fitness',
  'Learning',
  'Work',
  'Personal',
  'Finance',
  'Reading',
  'Other',
];

export function createSeedData(): AppData {
  const today = todayKey();
  const d = (n: number) => addDays(today, -n);
  const userId = uid();
  const now = nowIso();

  const base = (partial: Partial<Task> & Pick<Task, 'title'>): Task => ({
    id: uid(),
    userId,
    description: undefined,
    notes: undefined,
    category: 'Other',
    priority: 'medium',
    difficulty: 'medium',
    xpReward: undefined,
    status: 'todo',
    dueDate: null,
    dueTime: null,
    reminderEnabled: false,
    reminderMinutesBefore: 30,
    remindedOn: null,
    recurring: null,
    seriesId: null,
    completedAt: null,
    createdAt: now,
    updatedAt: now,
    ...partial,
  });

  const tasks: Task[] = [
    base({
      title: 'Ship the Arise X foundation',
      description: 'Core pages, design system and data layer for step one.',
      category: 'Work',
      priority: 'high',
      difficulty: 'extreme',
      status: 'done',
      dueDate: today,
      dueTime: '09:00',
      completedAt: today,
    }),
    base({
      title: 'Morning workout — 30 min',
      category: 'Fitness',
      priority: 'medium',
      difficulty: 'medium',
      status: 'done',
      dueDate: today,
      dueTime: '07:30',
      reminderEnabled: true,
      reminderMinutesBefore: 15,
      completedAt: today,
    }),
    base({
      title: 'Deep work: design system tokens',
      category: 'Work',
      priority: 'critical',
      difficulty: 'hard',
      status: 'todo',
      dueDate: today,
      dueTime: '10:00',
      reminderEnabled: true,
      reminderMinutesBefore: 30,
    }),
    base({
      title: 'Review weekly analytics',
      category: 'Personal',
      priority: 'low',
      difficulty: 'easy',
      status: 'todo',
      dueDate: today,
      dueTime: '18:30',
    }),
    base({
      title: 'Read 20 pages — Atomic Habits',
      category: 'Reading',
      priority: 'medium',
      difficulty: 'easy',
      status: 'todo',
      dueDate: today,
      dueTime: '21:00',
      reminderEnabled: true,
      reminderMinutesBefore: 60,
      recurring: { type: 'daily' },
    }),
    base({
      title: 'Plan tomorrow’s priorities',
      category: 'Personal',
      priority: 'medium',
      difficulty: 'easy',
      status: 'todo',
      dueDate: d(1),
      dueTime: '20:00',
    }),
    base({
      title: 'Reply to project feedback',
      category: 'Work',
      priority: 'high',
      difficulty: 'medium',
      status: 'todo',
      dueDate: d(1),
    }),
    base({
      title: 'Send investor update',
      category: 'Work',
      priority: 'high',
      difficulty: 'medium',
      status: 'done',
      dueDate: d(1),
      completedAt: d(1),
    }),
    base({
      title: 'Prototype calendar interactions',
      category: 'Learning',
      priority: 'medium',
      difficulty: 'hard',
      status: 'todo',
      dueDate: d(-1),
      dueTime: '14:00',
    }),
    base({
      title: 'Prepare focus mode pitch',
      category: 'Work',
      priority: 'low',
      difficulty: 'medium',
      status: 'todo',
      dueDate: d(-3),
    }),
    base({
      title: 'Weekly review + retro',
      category: 'Work',
      priority: 'high',
      difficulty: 'medium',
      status: 'done',
      dueDate: d(4),
      completedAt: d(4),
      recurring: { type: 'weekly' },
    }),
    base({
      title: 'Track monthly budget',
      category: 'Finance',
      priority: 'medium',
      difficulty: 'medium',
      status: 'done',
      dueDate: d(2),
      completedAt: d(2),
      recurring: { type: 'custom', interval: 7 },
    }),
    base({
      title: 'Publish devlog post',
      category: 'Learning',
      priority: 'medium',
      difficulty: 'hard',
      status: 'done',
      dueDate: d(6),
      completedAt: d(6),
    }),
    base({
      title: 'Customer interviews — round 2',
      category: 'Work',
      priority: 'critical',
      difficulty: 'hard',
      status: 'done',
      dueDate: d(8),
      dueTime: '11:00',
      completedAt: d(8),
    }),
  ];

  const habitSeed: {
    name: string;
    description: string;
    icon: string;
    color: string;
    category: string;
    schedule: RecurringRule;
    weeklyTarget: number;
    target: number;
    unit: string;
    difficulty: Difficulty;
    reminderTime: string | null;
    reminderEnabled: boolean;
    startDate: string;
  }[] = [
    {
      name: 'Morning Run',
      description: '30-minute run before breakfast.',
      icon: 'Dumbbell',
      color: '#FF0011',
      category: 'Fitness',
      schedule: { type: 'daily' },
      weeklyTarget: 4,
      target: 30,
      unit: 'minutes',
      difficulty: 'medium',
      reminderTime: '07:00',
      reminderEnabled: true,
      startDate: d(20),
    },
    {
      name: 'Read 20 Pages',
      description: 'Any book, any topic — 20 pages minimum.',
      icon: 'BookOpen',
      color: '#00EEFF',
      category: 'Reading',
      schedule: { type: 'daily' },
      weeklyTarget: 5,
      target: 20,
      unit: 'pages',
      difficulty: 'easy',
      reminderTime: '21:00',
      reminderEnabled: true,
      startDate: d(20),
    },
    {
      name: 'Meditate',
      description: '10 minutes of mindfulness.',
      icon: 'Brain',
      color: '#8B5CF6',
      category: 'Health',
      schedule: { type: 'daily' },
      weeklyTarget: 5,
      target: 10,
      unit: 'minutes',
      difficulty: 'easy',
      reminderTime: '20:30',
      reminderEnabled: false,
      startDate: d(14),
    },
    {
      name: 'Code Practice',
      description: 'Deliberate practice on a side project.',
      icon: 'Code2',
      color: '#2EE6A8',
      category: 'Learning',
      schedule: { type: 'weekly' },
      weeklyTarget: 3,
      target: 60,
      unit: 'minutes',
      difficulty: 'hard',
      reminderTime: null,
      reminderEnabled: false,
      startDate: d(21),
    },
    {
      name: 'Evening Walk',
      description: '5,000 steps after dinner.',
      icon: 'Activity',
      color: '#FFB020',
      category: 'Health',
      schedule: { type: 'weekdays', days: [1, 2, 3, 4, 5] },
      weeklyTarget: 5,
      target: 5000,
      unit: 'steps',
      difficulty: 'medium',
      reminderTime: '19:00',
      reminderEnabled: true,
      startDate: d(14),
    },
  ];

  const habits = habitSeed.map((h) => ({
    id: uid(),
    userId,
    xpReward: undefined as number | undefined,
    endDate: null as string | null,
    paused: false,
    createdAt: now,
    updatedAt: now,
    ...h,
  }));

  const habitCompletions: AppData['habitCompletions'] = [];
  const addCompletion = (habitId: string, daysAgo: number) => {
    habitCompletions.push({
      id: uid(),
      habitId,
      date: d(daysAgo),
      createdAt: now,
    });
  };

  // Morning Run: 6-day streak + a few earlier days.
  [0, 1, 2, 3, 4, 5, 7, 9, 12].forEach((n) => addCompletion(habits[0]!.id, n));
  // Read 20 Pages: 12-day streak.
  for (let n = 0; n <= 11; n++) addCompletion(habits[1]!.id, n);
  // Meditate: 3-day streak + spotty earlier days.
  [0, 1, 2, 5, 9, 14].forEach((n) => addCompletion(habits[2]!.id, n));
  // Code Practice (weekly, 3×/week): this week + last week both meet target.
  [0, 1, 3, 7, 8, 9].forEach((n) => addCompletion(habits[3]!.id, n));
  // Evening Walk (weekdays): Mon–Fri for the last two weeks.
  [0, 1, 2, 3, 6, 7, 8, 9, 10].forEach((n) => addCompletion(habits[4]!.id, n));

  const goals = [
    {
      id: uid(),
      userId,
      title: 'Learn Python',
      description: 'Go from zero to building real scripts with Python.',
      category: 'Learning',
      target: 100,
      current: 68,
      unit: 'hours',
      targetDate: addDays(today, 45),
      reminderEnabled: true,
      reminderDaysBefore: 2,
      remindedOn: null,
      priority: 'high' as const,
      color: '#2EE6A8',
      linkedHabitIds: [habits[3]!.id], // Code Practice
      linkedTaskIds: [tasks[8]!.id], // Prototype calendar interactions
      status: 'active' as const,
      milestones: [
        { id: uid(), title: 'Finish Python basics course', done: true },
        { id: uid(), title: 'Build a CLI tool', done: false },
        { id: uid(), title: 'Automate one workflow', done: false },
      ],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: uid(),
      userId,
      title: 'Launch Arise X to the world',
      description: 'Ship the MVP, onboard 100 users, publish the launch post.',
      category: 'Work',
      target: 100,
      current: 62,
      unit: 'points',
      targetDate: addDays(today, 21),
      reminderEnabled: true,
      reminderDaysBefore: 3,
      remindedOn: null,
      priority: 'critical' as const,
      color: '#FF0011',
      linkedHabitIds: [],
      linkedTaskIds: [tasks[0]!.id, tasks[2]!.id],
      status: 'active' as const,
      milestones: [
        { id: uid(), title: 'Design system complete', done: true },
        { id: uid(), title: 'Core pages live', done: true },
        { id: uid(), title: 'Auth + cloud sync', done: false },
        { id: uid(), title: 'Public launch', done: false },
      ],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: uid(),
      userId,
      title: 'Read 12 books this year',
      description: 'One book per month, alternating fiction and non-fiction.',
      category: 'Reading',
      target: 12,
      current: 4,
      unit: 'books',
      targetDate: null,
      reminderEnabled: true,
      reminderDaysBefore: 1,
      remindedOn: null,
      priority: 'medium' as const,
      color: '#00EEFF',
      linkedHabitIds: [habits[1]!.id], // Read 20 Pages
      linkedTaskIds: [tasks[4]!.id], // Read 20 pages — Atomic Habits
      status: 'active' as const,
      milestones: [
        { id: uid(), title: 'Atomic Habits', done: true },
        { id: uid(), title: 'Deep Work', done: true },
        { id: uid(), title: 'Project Hail Mary', done: true },
        { id: uid(), title: 'The Score Takes Care of Itself', done: true },
        { id: uid(), title: 'Book 5 — pick from the reading list', done: false },
      ],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: uid(),
      userId,
      title: 'Run a 5K under 30 minutes',
      description: 'Follow the running plan and beat the target time.',
      category: 'Fitness',
      target: 1,
      current: 1,
      unit: 'race',
      targetDate: d(-5),
      reminderEnabled: true,
      reminderDaysBefore: 1,
      remindedOn: null,
      priority: 'medium' as const,
      color: '#FFB020',
      linkedHabitIds: [habits[0]!.id], // Morning Run
      linkedTaskIds: [],
      status: 'achieved' as const,
      milestones: [
        { id: uid(), title: 'Run 3× per week for a month', done: true },
        { id: uid(), title: '5K at 31:00', done: true },
        { id: uid(), title: '5K under 30:00', done: true },
      ],
      createdAt: now,
      updatedAt: now,
    },
  ];

  const sessionPlan: { daysAgo: number; minutes: number }[] = [
    { daysAgo: 0, minutes: 25 },
    { daysAgo: 0, minutes: 25 },
    { daysAgo: 0, minutes: 50 },
    { daysAgo: 1, minutes: 25 },
    { daysAgo: 1, minutes: 25 },
    { daysAgo: 2, minutes: 50 },
    { daysAgo: 3, minutes: 25 },
    { daysAgo: 4, minutes: 25 },
    { daysAgo: 4, minutes: 50 },
    { daysAgo: 5, minutes: 25 },
    { daysAgo: 6, minutes: 50 },
    { daysAgo: 7, minutes: 25 },
    { daysAgo: 7, minutes: 25 },
    { daysAgo: 8, minutes: 25 },
  ];

  const focusSessions = sessionPlan.map((s) => {
    const startedAt = `${d(s.daysAgo)}T${(9 + (s.minutes % 3) * 3).toString().padStart(2, '0')}:00:00`;
    return {
      id: uid(),
      userId,
      taskId: null as string | null,
      startedAt,
      endedAt: startedAt,
      plannedMinutes: s.minutes,
      durationMinutes: s.minutes,
      completed: true,
      createdAt: now,
    };
  });

  const data: AppData = {
    version: STORAGE_VERSION,
    user: {
      id: userId,
      name: 'Muhammad Ikrash',
      email: 'muhammadikrash@arisex.app',
      avatarColor: '#FF0011',
      xp: 640,
      createdAt: now,
      updatedAt: now,
    },
    tasks,
    habits,
    habitCompletions,
    goals,
    focusSessions,
    achievements: [
      { code: 'first_step', unlockedAt: d(14) },
      { code: 'streak_3', unlockedAt: d(5) },
      { code: 'streak_7', unlockedAt: d(2) },
      { code: 'habit_1', unlockedAt: d(14) },
      { code: 'habit_14', unlockedAt: d(3) },
      { code: 'focus_1', unlockedAt: d(9) },
      { code: 'focus_10', unlockedAt: d(4) },
      { code: 'focus_60', unlockedAt: d(2) },
      { code: 'goal_1', unlockedAt: d(6) },
      { code: 'mission_1', unlockedAt: d(6) },
      { code: 'week_warrior', unlockedAt: d(3) },
      { code: 'perfect_day', unlockedAt: d(4) },
    ],
    notifications: [
      {
        id: uid(),
        userId,
        type: 'achievement',
        title: 'Achievement unlocked — Perfect Day',
        body: 'You completed every scheduled task. Exceptional.',
        read: false,
        createdAt: now,
      },
      {
        id: uid(),
        userId,
        type: 'reminder',
        title: 'Deep work: design system tokens is due at 10:00',
        body: 'Reminder set 30 minutes before the deadline.',
        read: false,
        createdAt: now,
      },
      {
        id: uid(),
        userId,
        type: 'info',
        title: 'Welcome to Arise X',
        body: 'Plan your day, build your habits, chase your goals.',
        read: true,
        createdAt: now,
      },
    ],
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
    categories: [...DEFAULT_CATEGORIES],
    missionBonusDates: [d(3), d(6)],
    journals: [],
  };

  data.dailyStats = buildDailyStats(
    data.tasks,
    data.habits,
    data.habitCompletions,
    data.focusSessions,
    userId,
    data.missionBonusDates,
    data.achievements,
  );
  return data;
}
