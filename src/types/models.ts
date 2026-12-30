/**
 * Arise X — domain models.
 *
 * Every entity carries an id and timestamps so the application can be moved
 * to a persistent backend (REST / SQL / NoSQL) with minimal friction.
 * IDs are globally unique strings (UUID) so they are safe to sync.
 */

export type ID = string;

/** Calendar day, local timezone, formatted as YYYY-MM-DD. */
export type DateKey = string;

/** 24h clock time "HH:MM". */
export type TimeKey = string;

export type Priority = 'low' | 'medium' | 'high' | 'critical';
export type Difficulty = 'easy' | 'medium' | 'hard' | 'extreme';
export type TaskStatus = 'todo' | 'in_progress' | 'done';

export type RecurrenceType = 'daily' | 'weekly' | 'weekdays' | 'custom';

export interface RecurringRule {
  type: RecurrenceType;
  /** Weekdays (0 = Sunday … 6 = Saturday) when type === 'weekdays'. */
  days?: number[];
  /** Every N days when type === 'custom'. */
  interval?: number;
}

export interface Task {
  id: ID;
  userId: ID;
  title: string;
  /** Longer description shown on the task card. */
  description?: string;
  notes?: string;
  /** Category label (built-in or user-created). */
  category: string;
  priority: Priority;
  difficulty: Difficulty;
  /** Custom XP override; when unset XP is derived from difficulty + priority. */
  xpReward?: number;
  status: TaskStatus;
  /** Local calendar day the task is due (YYYY-MM-DD) or null for "anytime". */
  dueDate: DateKey | null;
  /** Optional time-of-day (HH:MM) for the due date. */
  dueTime: TimeKey | null;
  reminderEnabled: boolean;
  /** Minutes before due time the reminder should fire. */
  reminderMinutesBefore: number;
  /** The last day a reminder was fired for this task (prevents duplicates). */
  remindedOn?: DateKey | null;
  recurring: RecurringRule | null;
  /** Shared id across rolled-forward instances of a recurring task. */
  seriesId?: string | null;
  /** Local calendar day the task was completed (YYYY-MM-DD) or null. */
  completedAt: DateKey | null;
  createdAt: string;
  updatedAt: string;
}

export type HabitFrequencyType = 'daily' | 'weekly' | 'weekdays' | 'custom';

export interface Habit {
  id: ID;
  userId: ID;
  name: string;
  description?: string;
  /** Lucide icon key resolved by the UI. */
  icon: string;
  color: string;
  /** Category label (shared with task categories). */
  category: string;
  /** When the habit is due. */
  schedule: RecurringRule;
  /** Required check-ins per week when schedule.type === 'weekly'. */
  weeklyTarget: number;
  /** Goal amount per occurrence, e.g. 30 (minutes), 20 (pages), 5000 (steps). */
  target: number;
  /** Unit label for the target, e.g. 'minutes', 'pages', 'steps'. */
  unit: string;
  difficulty: Difficulty;
  /** Custom XP override; when unset XP is derived from difficulty. */
  xpReward?: number;
  /** Time of day (HH:MM) for the reminder. */
  reminderTime: TimeKey | null;
  reminderEnabled: boolean;
  /** Last day a reminder fired (prevents duplicates). */
  remindedOn?: DateKey | null;
  /** First day the habit is active. */
  startDate: DateKey;
  /** Optional last day the habit is active. */
  endDate: DateKey | null;
  /** Paused habits are not due and never reset their data. */
  paused: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface HabitCompletion {
  id: ID;
  habitId: ID;
  /** Local calendar day the habit was completed. */
  date: DateKey;
  createdAt: string;
}

export type GoalStatus = 'active' | 'achieved' | 'archived';

export interface GoalMilestone {
  id: ID;
  title: string;
  done: boolean;
}

export interface Goal {
  id: ID;
  userId: ID;
  title: string;
  description?: string;
  /** Category label (shared with task categories). */
  category: string;
  /** Progress target amount (e.g. 100 hours, 20 lessons). Null = milestone-only goal. */
  target: number | null;
  /** Current progress toward the target. */
  current: number;
  /** Unit for the target, e.g. 'hours', 'lessons', 'books'. */
  unit: string;
  /** Deadline. */
  targetDate: DateKey | null;
  /** Fire a reminder this many days before the deadline (0 = on the day). */
  reminderDaysBefore: number;
  /** Master toggle for the deadline reminder. */
  reminderEnabled: boolean;
  /** Day the goal reminder last fired (at most once per day). */
  remindedOn: DateKey | null;
  priority: Priority;
  color: string;
  /** Habits whose check-ins count toward progress (+1 each). */
  linkedHabitIds: string[];
  /** Tasks whose completions count toward progress (+1 each). */
  linkedTaskIds: string[];
  status: GoalStatus;
  milestones: GoalMilestone[];
  createdAt: string;
  updatedAt: string;
}

export interface FocusSession {
  id: ID;
  userId: ID;
  /** Optional task the session was focused on. */
  taskId: ID | null;
  /** Human label of the activity focused on (task / habit / goal / custom). */
  label?: string | null;
  startedAt: string;
  endedAt: string | null;
  plannedMinutes: number;
  /** Actual minutes spent (completed sessions only). */
  durationMinutes: number;
  completed: boolean;
  createdAt: string;
}

export type NotificationType = 'info' | 'success' | 'achievement' | 'reminder';

/** What an in-app notification refers to, for quick navigation. */
export type NotificationRelatedType = 'task' | 'habit' | 'goal' | 'achievement' | 'focus';

export interface AppNotification {
  id: ID;
  userId: ID;
  type: NotificationType;
  title: string;
  body?: string;
  read: boolean;
  createdAt: string;
  /** Related entity, surfaced as a navigation chip in the notification center. */
  relatedId?: string | null;
  relatedType?: NotificationRelatedType | null;
}

export interface DailyStats {
  id: ID;
  userId: ID;
  /** Local calendar day these stats describe. */
  date: DateKey;
  tasksCompleted: number;
  /** Tasks that were scheduled (due) on that day. */
  tasksTotal: number;
  habitsCompleted: number;
  focusMinutes: number;
  /** XP earned from activities logged on that day (reconstructed). */
  xpEarned: number;
}

export interface AchievementState {
  code: string;
  unlockedAt: string;
}

export type AccentIntensity = 'low' | 'medium' | 'high';
export type Density = 'comfortable' | 'compact';

export interface AppSettings {
  /** Personal daily task goal. */
  dailyTaskGoal: number;
  /** Weekly habit check-in target. */
  weeklyHabitTarget: number;
  /** Master switch for in-app notifications. */
  notificationsEnabled: boolean;
  /** Default focus session length in minutes. */
  defaultFocusMinutes: number;
  /** Default XP override for new tasks (null = auto from difficulty). */
  defaultTaskXp: number | null;
  /** Default XP override for new habits (null = auto from difficulty). */
  defaultHabitXp: number | null;
  /** 0 = Sunday, 1 = Monday. */
  weekStartsOn: 0 | 1;
  /** UI density. */
  density: Density;
  /** Disable transitions/animations for reduced motion / preference. */
  animationsEnabled: boolean;
  /** Subtle UI sound effects (completion ticks, focus chime). */
  soundEnabled: boolean;
  /** Alternative accent glow strength. The default theme stays Neon Cyber Red. */
  accentIntensity: AccentIntensity;
  /** Daily mission preferences — which obligation kinds count toward it. */
  missionIncludeTasks: boolean;
  missionIncludeHabits: boolean;
  /** Per-type in-app notification toggles. */
  notifyTaskReminders: boolean;
  notifyHabitReminders: boolean;
  notifyGoalReminders: boolean;
  notifyAchievements: boolean;
  notifyActivity: boolean;
  /** Mirror reminders/updates to the platform notification API. */
  browserNotifications: boolean;
  /** AI assistant master switch (optional feature). */
  aiEnabled: boolean;
  /** User-supplied API key (overrides VITE_AI_API_KEY). Stored locally. */
  aiApiKey: string;
  /** OpenAI-compatible base URL (overrides VITE_AI_BASE_URL). */
  aiBaseUrl: string;
  /** Model name (overrides VITE_AI_MODEL). */
  aiModel: string;
}

export interface User {
  id: ID;
  name: string;
  email: string;
  avatarColor: string;
  /** Total lifetime XP. Level is derived from XP via the level curve. */
  xp: number;
  createdAt: string;
  updatedAt: string;
}

/** A weekly journal entry, keyed to the start of its week. */
export interface WeeklyJournal {
  id: ID;
  /** Start-of-week key (respects the configured week start). */
  weekStart: DateKey;
  text: string;
  createdAt: string;
  updatedAt: string;
}

/** Root persisted state. Version enables future migrations. */
export interface AppData {
  version: number;
  user: User;
  tasks: Task[];
  habits: Habit[];
  habitCompletions: HabitCompletion[];
  goals: Goal[];
  focusSessions: FocusSession[];
  achievements: AchievementState[];
  notifications: AppNotification[];
  dailyStats: DailyStats[];
  settings: AppSettings;
  /** All task categories — built-in defaults plus user-created ones. */
  categories: string[];
  /** Days on which the daily mission was fully completed (one +100 XP bonus each). */
  missionBonusDates: DateKey[];
  /** Weekly review journal entries. */
  journals: WeeklyJournal[];
}

/** Payload returned by state-mutating actions that award rewards. */
export interface Reward {
  /** XP from the action itself (task, habit, session, …). */
  xp: number;
  /** Total XP gained including achievement unlocks and the daily-mission bonus. */
  totalXp: number;
  unlockedCodes: string[];
  /** Levels crossed by this reward (e.g. 12 → 14 yields [13, 14]). */
  newLevels: number[];
}
