/**
 * Persistence layer.
 *
 * Currently backed by localStorage. The API surface (loadAppData / saveAppData)
 * is deliberately async so the store can later be pointed at a real backend
 * (REST + database or an API client) without changing any consumer code.
 */

import { createSeedData, DEFAULT_CATEGORIES } from './seed';
import { buildDailyStats } from '../utils/selectors';
import { todayKey } from '../utils/dates';
import type {
  AccentIntensity,
  AppData,
  AppNotification,
  AppSettings,
  DateKey,
  Density,
  Goal,
  Habit,
  NotificationRelatedType,
  RecurringRule,
  Task,
} from '../types/models';

const STORAGE_KEY = 'arisex:data:v6';
const LEGACY_STORAGE_KEYS = ['arisex:data:v5', 'arisex:data:v4', 'arisex:data:v3', 'arisex:data:v2', 'arisex:data:v1'];

/**
 * Legacy accent colors persisted by earlier builds. The palette has since
 * moved to Obsidian & Crimson — remap any stale pink/magenta/old-red values
 * so stored data always renders in the current crimson family.
 */
const LEGACY_COLOR_MAP: Record<string, string> = {
  '#FF0055': '#FF0011',
  '#ff0055': '#FF0011',
  '#FF003C': '#FF0011',
  '#ff003c': '#FF0011',
  '#FF6FB5': '#FF0011',
  '#ff6fb5': '#FF0011',
  '#FF2D95': '#FF0011',
  '#ff2d95': '#FF0011',
  '#FF3B5C': '#FF0011',
  '#ff3b5c': '#FF0011',
  '#E60026': '#FF0011',
  '#e60026': '#FF0011',
  '#FF0022': '#FF1624',
  '#ff0022': '#FF1624',
  '#CC001F': '#FF1624',
  '#cc001f': '#FF1624',
  '#00F0FF': '#00EEFF',
  '#00f0ff': '#00EEFF',
  '#8B5CFF': '#8B5CF6',
  '#8b5cff': '#8B5CF6',
  '#A78BFF': '#A78BFF',
  '#a78bff': '#A78BFF',
};

function migrateColor(color: string | undefined | null): string | undefined | null {
  if (!color) return color;
  return LEGACY_COLOR_MAP[color] ?? color;
}

function readStored(): string | null {
  const current = localStorage.getItem(STORAGE_KEY);
  if (current) return current;
  for (const key of LEGACY_STORAGE_KEYS) {
    const raw = localStorage.getItem(key);
    if (raw) {
      localStorage.removeItem(key);
      return raw;
    }
  }
  return null;
}

const delay = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Backfill fields introduced by the Daily Tasks System on older records. */
function migrateTask(task: Task): Task {
  return {
    ...task,
    category: task.category ?? 'Other',
    priority: task.priority ?? 'medium',
    difficulty: task.difficulty ?? 'medium',
    dueTime: task.dueTime ?? null,
    reminderEnabled: task.reminderEnabled ?? false,
    reminderMinutesBefore: task.reminderMinutesBefore ?? 30,
    remindedOn: task.remindedOn ?? null,
    recurring: task.recurring ?? null,
    seriesId: task.seriesId ?? null,
  };
}

/** Backfill the Habit Tracking System fields on older habit records. */
function migrateHabit(habit: Partial<Habit> & { frequency?: string; archived?: boolean }): Habit {
  const schedule: RecurringRule =
    habit.schedule ??
    (habit.frequency === 'weekly'
      ? { type: 'weekly' }
      : habit.frequency === 'weekdays'
        ? { type: 'weekdays', days: [1, 2, 3, 4, 5] }
        : habit.frequency === 'custom'
          ? { type: 'custom', interval: 3 }
          : { type: 'daily' });
  return {
    id: habit.id!,
    userId: habit.userId!,
    name: habit.name!,
    description: habit.description,
    icon: habit.icon ?? 'Sparkles',
    color: migrateColor(habit.color) ?? '#FF0011',
    category: habit.category ?? 'Health',
    schedule,
    weeklyTarget: habit.weeklyTarget ?? 4,
    target: habit.target ?? 1,
    unit: habit.unit ?? '×',
    difficulty: habit.difficulty ?? 'medium',
    xpReward: habit.xpReward,
    reminderTime: habit.reminderTime ?? null,
    reminderEnabled: habit.reminderEnabled ?? false,
    remindedOn: habit.remindedOn ?? null,
    startDate: habit.startDate ?? (habit.createdAt?.slice(0, 10) ?? todayKey()),
    endDate: habit.endDate ?? null,
    paused: habit.paused ?? Boolean(habit.archived),
    createdAt: habit.createdAt!,
    updatedAt: habit.updatedAt!,
  };
}

/** Backfill the Goals + Focus fields on older goal records. */
function migrateGoal(goal: Partial<Goal> & { targetDate?: DateKey | null }): Goal {
  return {
    id: goal.id!,
    userId: goal.userId!,
    title: goal.title!,
    description: goal.description,
    category: goal.category ?? 'Other',
    target: goal.target ?? null,
    current: goal.current ?? 0,
    unit: goal.unit ?? '',
    targetDate: goal.targetDate ?? null,
    reminderDaysBefore: goal.reminderDaysBefore ?? 1,
    reminderEnabled: goal.reminderEnabled ?? true,
    remindedOn: goal.remindedOn ?? null,
    priority: goal.priority ?? 'medium',
    color: migrateColor(goal.color) ?? '#8B5CF6',
    linkedHabitIds: Array.isArray(goal.linkedHabitIds) ? goal.linkedHabitIds : [],
    linkedTaskIds: Array.isArray(goal.linkedTaskIds) ? goal.linkedTaskIds : [],
    status: goal.status ?? 'active',
    milestones: Array.isArray(goal.milestones) ? goal.milestones : [],
    createdAt: goal.createdAt!,
    updatedAt: goal.updatedAt!,
  };
}

/** Default settings — new fields merge in so older exports never break. */
const DEFAULT_SETTINGS: AppSettings = {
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
};

function migrateSettings(settings: Partial<AppSettings> | undefined): AppSettings {
  return {
    ...DEFAULT_SETTINGS,
    ...(settings ?? {}),
    density: (settings?.density as Density | undefined) ?? 'comfortable',
    accentIntensity: (settings?.accentIntensity as AccentIntensity | undefined) ?? 'medium',
    weekStartsOn: settings?.weekStartsOn === 0 ? 0 : 1,
    defaultTaskXp: settings?.defaultTaskXp ?? null,
    defaultHabitXp: settings?.defaultHabitXp ?? null,
    animationsEnabled: settings?.animationsEnabled ?? true,
    soundEnabled: settings?.soundEnabled ?? true,
    aiEnabled: settings?.aiEnabled ?? false,
    aiApiKey: settings?.aiApiKey ?? '',
    aiBaseUrl: settings?.aiBaseUrl ?? '',
    aiModel: settings?.aiModel ?? '',
  };
}

function migrateNotification(n: Partial<AppNotification>): AppNotification {
  return {
    id: n.id!,
    userId: n.userId!,
    type: n.type ?? 'info',
    title: n.title!,
    body: n.body,
    read: n.read ?? false,
    createdAt: n.createdAt!,
    relatedId: n.relatedId ?? null,
    relatedType: (n.relatedType as NotificationRelatedType | null | undefined) ?? null,
  };
}

/** Recompute derived state and migrate records so persisted data can never drift. */
function normalize(data: AppData): AppData {
  const categories = Array.from(
    new Set([...DEFAULT_CATEGORIES, ...(Array.isArray(data.categories) ? data.categories : [])]),
  );
  const habits = (Array.isArray(data.habits) ? data.habits : []).map((h) =>
    migrateHabit(h as Partial<Habit> & { frequency?: string; archived?: boolean }),
  );
  const goals = (Array.isArray(data.goals) ? data.goals : []).map((g) =>
    migrateGoal(g as Partial<Goal>),
  );
  return {
    ...data,
    version: 6,
    user: {
      ...data.user,
      avatarColor: migrateColor(data.user?.avatarColor) ?? '#FF0011',
    },
    categories,
    tasks: data.tasks.map(migrateTask),
    habits,
    goals,
    settings: migrateSettings(data.settings as Partial<AppSettings> | undefined),
    notifications: (Array.isArray(data.notifications) ? data.notifications : []).map(migrateNotification),
    missionBonusDates: Array.isArray(data.missionBonusDates) ? data.missionBonusDates : [],
    journals: Array.isArray(data.journals) ? data.journals : [],
    dailyStats: buildDailyStats(
      data.tasks,
      habits,
      data.habitCompletions,
      data.focusSessions,
      data.user.id,
      Array.isArray(data.missionBonusDates) ? data.missionBonusDates : [],
      Array.isArray(data.achievements) ? data.achievements : [],
    ),
  };
}

export async function loadAppData(): Promise<AppData> {
  // Small delay so the loading state is genuinely exercised and the async
  // contract (mirroring a future backend) is honored.
  await delay(350);
  try {
    const raw = readStored();
    if (raw) {
      const parsed = JSON.parse(raw) as AppData;
      return normalize(parsed);
    }
  } catch {
    // Corrupted storage — fall through to a fresh seed.
  }
  const seeded = createSeedData();
  saveAppData(seeded);
  return seeded;
}

export function saveAppData(data: AppData): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(normalize(data)));
  } catch {
    // Storage unavailable (private mode / quota) — the app keeps working in memory.
  }
}

export function buildExport(data: AppData): string {
  return JSON.stringify(
    {
      app: 'arise-x',
      exportedAt: new Date().toISOString(),
      version: data.version,
      data,
    },
    null,
    2,
  );
}

export function parseImport(jsonText: string): AppData {
  const parsed = JSON.parse(jsonText) as { data?: AppData; version?: number } | AppData;
  const candidate: AppData | undefined =
    parsed && typeof parsed === 'object' && 'data' in parsed && parsed.data
      ? (parsed as { data: AppData }).data
      : (parsed as AppData);

  if (!candidate || typeof candidate !== 'object' || !candidate.user || !Array.isArray(candidate.tasks)) {
    throw new Error('This file does not look like an Arise X export.');
  }
  return normalize(candidate);
}
