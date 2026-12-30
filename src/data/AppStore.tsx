/**
 * Global store. Owns the persisted AppData and exposes actions.
 *
 * Actions return a Reward (XP gained, achievements unlocked) so the UI can
 * show toast feedback without the store knowing anything about toasts.
 */

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { ReactNode } from 'react';
import { ACHIEVEMENTS } from './achievements';
import { createSeedData } from './seed';
import { loadAppData, parseImport, saveAppData } from './storage';
import { uid } from '../utils/id';
import { daysBetween, nowIso, startOfWeek, todayKey } from '../utils/dates';
import { nextRecurrenceDate } from '../utils/recurrence';
import { sendBrowserNotification } from '../utils/browserNotify';
import {
  ACHIEVEMENT_XP,
  buildDailyStats,
  computeStats,
  GOAL_XP,
  HABIT_XP,
  habitXp,
  MISSION_BONUS_XP,
  MILESTONE_XP,
  taskXp,
  FOCUS_XP_PER_MINUTE,
} from '../utils/selectors';
import { isScheduledOn } from '../utils/habitSchedule';
import { levelsGained } from '../utils/xp';
import { api } from '../api/client';
import type { AuthUser } from '../api/client';
import type {
  AppData,
  AppNotification,
  AppSettings,
  DateKey,
  Difficulty,
  Goal,
  GoalStatus,
  NotificationRelatedType,
  Habit,
  Priority,
  RecurringRule,
  Reward,
  Task,
  TaskStatus,
  TimeKey,
  User,
} from '../types/models';

export interface TaskInput {
  title: string;
  description?: string;
  notes?: string;
  category: string;
  priority: Priority;
  difficulty: Difficulty;
  /** Optional custom XP override. */
  xpReward?: number;
  dueDate: DateKey | null;
  dueTime: TimeKey | null;
  reminderEnabled: boolean;
  reminderMinutesBefore: number;
  recurring: RecurringRule | null;
}

export interface HabitInput {
  name: string;
  description?: string;
  icon: string;
  color: string;
  category: string;
  schedule: RecurringRule;
  weeklyTarget: number;
  target: number;
  unit: string;
  difficulty: Difficulty;
  xpReward?: number;
  reminderTime: TimeKey | null;
  reminderEnabled: boolean;
  startDate: DateKey;
  endDate: DateKey | null;
}

export interface GoalInput {
  title: string;
  description?: string;
  category: string;
  target: number | null;
  current: number;
  unit: string;
  targetDate: DateKey | null;
  reminderEnabled: boolean;
  reminderDaysBefore: number;
  priority: Priority;
  color: string;
  linkedHabitIds: string[];
  linkedTaskIds: string[];
  milestones: { title: string }[];
}

interface AppContextValue {
  data: AppData;
  hydrated: boolean;
  error: string | null;
  retry: () => void;
  updateUser: (patch: Partial<Pick<User, 'name' | 'email' | 'avatarColor'>>) => void;
  addTask: (input: TaskInput) => void;
  updateTask: (id: string, patch: Partial<Omit<Task, 'id' | 'userId' | 'createdAt'>>) => void;
  deleteTask: (id: string) => void;
  duplicateTask: (id: string) => void;
  toggleTask: (id: string) => Reward | null;
  addCategory: (name: string) => void;
  removeCategory: (name: string) => void;
  addHabit: (input: HabitInput) => void;
  updateHabit: (id: string, patch: Partial<Omit<Habit, 'id' | 'userId' | 'createdAt'>>) => void;
  deleteHabit: (id: string) => void;
  pauseHabit: (id: string) => void;
  resumeHabit: (id: string) => void;
  toggleHabitCompletion: (habitId: string, date: DateKey) => Reward | null;
  addGoal: (input: GoalInput) => void;
  updateGoal: (id: string, patch: Partial<Omit<Goal, 'id' | 'userId' | 'createdAt'>>) => void;
  deleteGoal: (id: string) => void;
  toggleMilestone: (goalId: string, milestoneId: string) => Reward | null;
  /** Manually set a target-based goal's progress; auto-achieves at 100%. */
  updateGoalProgress: (goalId: string, current: number) => Reward | null;
  markGoalAchieved: (goalId: string) => Reward | null;
  recordFocusSession: (minutes: number, taskId?: string | null, label?: string | null) => Reward;
  /** Latest level-up (set when a reward crosses a level boundary). */
  levelUp: { level: number } | null;
  dismissLevelUp: () => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  deleteNotification: (id: string) => void;
  clearNotifications: () => void;
  updateSettings: (patch: Partial<AppSettings>) => void;
  resetAll: () => void;
  /** Wipes all activity and stats, keeping the profile and settings — a true zero start. */
  startFresh: () => void;
  /** Upserts this week's journal entry (empty text removes it). */
  saveJournal: (text: string) => void;
  importData: (json: string) => void;
  // Auth & Cloud Sync
  authUser: AuthUser | null;
  syncStatus: 'idle' | 'syncing' | 'synced' | 'offline' | 'error';
  login: (email: string, pass: string) => Promise<void>;
  register: (name: string, email: string, pass: string, uploadLocal?: boolean) => Promise<void>;
  logout: () => void;
  syncNow: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

const MAX_NOTIFICATIONS = 40;

function pushNotification(
  list: AppNotification[],
  userId: string,
  type: AppNotification['type'],
  title: string,
  body?: string,
  related?: { id: string | null; type: NotificationRelatedType | null },
): AppNotification[] {
  const next: AppNotification = {
    id: uid(),
    userId,
    type,
    title,
    body,
    read: false,
    createdAt: nowIso(),
    relatedId: related?.id ?? null,
    relatedType: related?.type ?? null,
  };
  return [next, ...list].slice(0, MAX_NOTIFICATIONS);
}

/**
 * Fires due reminders for tasks, habits and goals. Each reminder fires at
 * most once per entity per day. Gated by the per-type notification toggles.
 */
function fireDueReminders(data: AppData): AppData {
  if (!data.settings.notificationsEnabled) return data;
  const s = data.settings;
  const today = todayKey();
  const now = new Date();
  let notifications = data.notifications;
  let changed = false;

  // --- Task reminders: fire inside the lead-time window before the due time.
  let tasks = data.tasks;
  if (s.notifyTaskReminders) {
    tasks = data.tasks.map((t) => {
      if (t.status === 'done' || !t.reminderEnabled || !t.dueDate || !t.dueTime) return t;
      if (t.dueDate !== today || t.remindedOn === today) return t;
      const [h, m] = t.dueTime.split(':').map(Number);
      const due = new Date(now.getFullYear(), now.getMonth(), now.getDate(), h ?? 0, m ?? 0);
      const windowStart = new Date(due.getTime() - (t.reminderMinutesBefore || 0) * 60_000);
      if (now >= windowStart && now <= due) {
        changed = true;
        notifications = pushNotification(
          notifications,
          data.user.id,
          'reminder',
          `Reminder — ${t.title}`,
          `Due today at ${t.dueTime}.`,
          { id: t.id, type: 'task' },
        );
        return { ...t, remindedOn: today };
      }
      return t;
    });
  }

  // --- Habit reminders: fire once per habit per day at the reminder time.
  const habitDoneToday = new Set(
    data.habitCompletions.filter((c) => c.date === today).map((c) => c.habitId),
  );
  let habits = data.habits;
  if (s.notifyHabitReminders) {
    habits = data.habits.map((h) => {
      if (h.paused || !h.reminderEnabled || !h.reminderTime) return h;
      if (!isScheduledOn(h, today) || h.remindedOn === today || habitDoneToday.has(h.id)) return h;
      const [hr, min] = h.reminderTime.split(':').map(Number);
      const at = new Date(now.getFullYear(), now.getMonth(), now.getDate(), hr ?? 0, min ?? 0);
      if (now >= at && now < new Date(at.getTime() + 60 * 60_000)) {
        changed = true;
        notifications = pushNotification(
          notifications,
          data.user.id,
          'reminder',
          `Habit reminder — ${h.name}`,
          `${h.target} ${h.unit} is waiting for you today.`,
          { id: h.id, type: 'habit' },
        );
        return { ...h, remindedOn: today };
      }
      return h;
    });
  }

  // --- Goal deadline reminders: fire once per day once the deadline is
  // `reminderDaysBefore` days away (or overdue).
  if (s.notifyGoalReminders) {
    const goals = data.goals.map((g) => {
      if (g.status !== 'active' || !g.reminderEnabled || !g.targetDate || g.remindedOn === today) return g;
      const daysLeft = daysBetween(today, g.targetDate);
      if (daysLeft >= 0 && daysLeft <= (g.reminderDaysBefore ?? 1)) {
        changed = true;
        notifications = pushNotification(
          notifications,
          data.user.id,
          'reminder',
          `Deadline approaching — ${g.title}`,
          daysLeft === 0
            ? `Due today. ${g.current}${g.unit ? ` ${g.unit}` : ''} of ${g.target ?? '?'} complete.`
            : `${daysLeft} day${daysLeft === 1 ? '' : 's'} left. Keep pushing.`,
          { id: g.id, type: 'goal' },
        );
        return { ...g, remindedOn: today };
      }
      return g;
    });
    if (changed) return { ...data, tasks, habits, goals, notifications };
  }

  return changed ? { ...data, tasks, habits, notifications } : data;
}

/**
 * Applies +1 / −1 progress to every active target-based goal linked to the
 * entity. Returns the updated goals and any goals that crossed 100% (they are
 * marked achieved and award GOAL_XP).
 */
function applyLinkedGoalProgress(
  goals: Goal[],
  entityId: string,
  delta: 1 | -1,
): { goals: Goal[]; achievedIds: string[] } {
  const achievedIds: string[] = [];
  const next = goals.map((g) => {
    if (g.status !== 'active' || g.target === null || g.target <= 0) return g;
    const linked = g.linkedHabitIds.includes(entityId) || g.linkedTaskIds.includes(entityId);
    if (!linked) return g;
    const current = Math.max(0, Math.min(g.target, g.current + delta));
    if (current >= g.target && g.current < g.target) achievedIds.push(g.id);
    return {
      ...g,
      current,
      status: current >= g.target ? ('achieved' as GoalStatus) : g.status,
      updatedAt: nowIso(),
    };
  });
  return { goals: next, achievedIds };
}

/** Whether every scheduled obligation for today is done (tasks + habits).
 *  Respects the daily-mission preferences in settings. */
function isMissionComplete(d: AppData, today: DateKey): boolean {
  const s = d.settings;
  const tasksDue = s.missionIncludeTasks ? d.tasks.filter((t) => t.dueDate === today) : [];
  const tasksDone = tasksDue.filter((t) => t.status === 'done').length;
  const habitsScheduled = s.missionIncludeHabits
    ? d.habits.filter((h) => !h.paused && h.schedule.type !== 'weekly' && isScheduledOn(h, today))
    : [];
  const habitsDone = habitsScheduled.filter((h) =>
    d.habitCompletions.some((c) => c.habitId === h.id && c.date === today),
  ).length;
  return (
    tasksDue.length + habitsScheduled.length > 0 &&
    tasksDone === tasksDue.length &&
    habitsDone === habitsScheduled.length
  );
}

/**
 * Applies XP, unlocks achievements, grants the daily-mission bonus and
 * detects level-ups. `xp` is the XP from the triggering action itself;
 * the returned reward reports the full total including bonuses.
 */
function withReward(data: AppData, xp: number): { data: AppData; reward: Reward } {
  const now = nowIso();
  // Apply the action XP first so level-based achievements evaluate against the
  // NEW level and unlock at the exact moment of the level-up.
  const stats = computeStats({ ...data, user: { ...data.user, xp: data.user.xp + xp } });
  const before = new Set(data.achievements.map((a) => a.code));
  const newlyUnlocked = ACHIEVEMENTS.filter((a) => !before.has(a.code) && a.compute(stats) >= a.max);

  let notifications = data.notifications;
  let achievements = data.achievements;
  const achievementXp = newlyUnlocked.length * ACHIEVEMENT_XP;
  if (newlyUnlocked.length > 0) {
    achievements = [
      ...achievements,
      ...newlyUnlocked.map((a) => ({ code: a.code, unlockedAt: now })),
    ];
    for (const a of newlyUnlocked) {
      if (data.settings.notifyAchievements) {
        notifications = pushNotification(
          notifications,
          data.user.id,
          'achievement',
          `Achievement unlocked — ${a.title}`,
          `+${ACHIEVEMENT_XP} XP · ${a.requirement}`,
          { id: a.code, type: 'achievement' },
        );
      }
    }
  }

  // Daily-mission bonus: +100 XP once per day when every obligation is done.
  const today = todayKey();
  const bonusDates = data.missionBonusDates ?? [];
  let missionXp = 0;
  if (xp > 0 && !bonusDates.includes(today) && isMissionComplete(data, today)) {
    missionXp = MISSION_BONUS_XP;
    bonusDates.push(today);
    if (data.settings.notifyActivity) {
      notifications = pushNotification(
        notifications,
        data.user.id,
        'success',
        'Daily mission complete',
        `All obligations cleared — +${MISSION_BONUS_XP} XP bonus.`,
      );
    }
  }

  const totalXp = xp + achievementXp + missionXp;
  const leveled = totalXp > 0 ? levelsGained(data.user.xp, data.user.xp + totalXp) : [];

  return {
    data: {
      ...data,
      user: { ...data.user, xp: data.user.xp + totalXp, updatedAt: now },
      achievements,
      notifications,
      missionBonusDates: bonusDates,
    },
    reward: {
      xp,
      totalXp,
      unlockedCodes: newlyUnlocked.map((a) => a.code),
      newLevels: leveled,
    },
  };
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<AppData>(() => createSeedData());
  const [hydrated, setHydrated] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [levelUp, setLevelUp] = useState<{ level: number } | null>(null);

  // Auth & Sync State
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [syncStatus, setSyncStatus] = useState<'idle' | 'syncing' | 'synced' | 'offline' | 'error'>('idle');
  const syncTimeoutRef = useRef<number | null>(null);

  const dataRef = useRef(data);
  useEffect(() => {
    dataRef.current = data;
  }, [data]);

  /** Applies finalized state and mirrors it to the ref so sequential
   *  commits in the same tick (e.g. addCategory + addTask) don't clobber. */
  const applyData = useCallback((next: AppData) => {
    const finalized = { ...next, dailyStats: buildDailyStatsLocal(next) };
    dataRef.current = finalized;
    setData(finalized);
  }, []);

  const hydrate = useCallback(() => {
    setError(null);
    setHydrated(false);
    loadAppData()
      .then(async (loaded) => {
        const initial = fireDueReminders(loaded);
        setData(initial);
        setHydrated(true);

        // Check if user has an active cloud session
        try {
          const me = await api.getMe();
          if (me && me.user) {
            setAuthUser(me.user);
            setSyncStatus('syncing');
            const cloud = await api.pullData();
            if (cloud.hasData && cloud.data) {
              applyData(cloud.data);
              setSyncStatus('synced');
            } else {
              await api.pushData(initial);
              setSyncStatus('synced');
            }
          }
        } catch {
          setSyncStatus('offline');
        }
      })
      .catch((e: unknown) => {
        setError(e instanceof Error ? e.message : 'Failed to load your data.');
        setHydrated(true);
      });
  }, [applyData]);

  useEffect(() => {
    hydrate();
  }, [hydrate]);

  useEffect(() => {
    if (hydrated) {
      saveAppData(data);
      // Auto-sync debounced to cloud if authenticated
      if (authUser) {
        if (syncTimeoutRef.current) window.clearTimeout(syncTimeoutRef.current);
        setSyncStatus('syncing');
        syncTimeoutRef.current = window.setTimeout(async () => {
          try {
            await api.pushData(data);
            setSyncStatus('synced');
          } catch {
            setSyncStatus('offline');
          }
        }, 1500);
      }
    }
  }, [data, hydrated, authUser]);

  /** Applies a reward (XP + achievements + mission bonus) and records level-ups. */
  const award = useCallback(
    (next: AppData, xp: number): Reward => {
      const applied = withReward(next, xp);
      if (applied.reward.newLevels.length > 0) {
        setLevelUp({ level: applied.reward.newLevels[applied.reward.newLevels.length - 1]! });
      }
      applyData(applied.data);
      return applied.reward;
    },
    [applyData],
  );

  const dismissLevelUp = useCallback(() => setLevelUp(null), []);

  const commit = useCallback((updater: (d: AppData) => AppData) => {
    const next = updater(dataRef.current);
    if (next === dataRef.current) return;
    applyData(next);
  }, [applyData]);

  // In-app reminders: check once a minute while the app is open.
  useEffect(() => {
    const iv = window.setInterval(() => {
      commit((d) => fireDueReminders(d));
    }, 60_000);
    return () => window.clearInterval(iv);
  }, [commit]);

  // ---------- Tasks ----------
  const addTask = useCallback((input: TaskInput) => {
    const now = nowIso();
    commit((d) => ({
      ...d,
      tasks: [
        {
          id: uid(),
          userId: d.user.id,
          title: input.title.trim(),
          description: input.description?.trim() || undefined,
          notes: input.notes?.trim() || undefined,
          category: input.category || 'Other',
          priority: input.priority,
          difficulty: input.difficulty,
          xpReward: input.xpReward && input.xpReward > 0 ? input.xpReward : undefined,
          status: 'todo' as TaskStatus,
          dueDate: input.dueDate,
          dueTime: input.dueTime,
          reminderEnabled: input.reminderEnabled,
          reminderMinutesBefore: input.reminderMinutesBefore,
          remindedOn: null,
          recurring: input.recurring,
          seriesId: null,
          completedAt: null,
          createdAt: now,
          updatedAt: now,
        },
        ...d.tasks,
      ],
    }));
  }, [commit]);

  const updateTask = useCallback((id: string, patch: Partial<Omit<Task, 'id' | 'userId' | 'createdAt'>>) => {
    commit((d) => ({
      ...d,
      tasks: d.tasks.map((t) => (t.id === id ? { ...t, ...patch, updatedAt: nowIso() } : t)),
    }));
  }, [commit]);

  const deleteTask = useCallback((id: string) => {
    commit((d) => ({ ...d, tasks: d.tasks.filter((t) => t.id !== id) }));
  }, [commit]);

  const duplicateTask = useCallback((id: string) => {
    const d = dataRef.current;
    const task = d.tasks.find((t) => t.id === id);
    if (!task) return;
    const now = nowIso();
    const copy: Task = {
      ...task,
      id: uid(),
      seriesId: null,
      status: 'todo' as TaskStatus,
      completedAt: null,
      remindedOn: null,
      createdAt: now,
      updatedAt: now,
    };
    commit((dd) => ({ ...dd, tasks: [copy, ...dd.tasks] }));
  }, [commit]);

  const toggleTask = useCallback((id: string): Reward | null => {
    const d = dataRef.current;
    const task = d.tasks.find((t) => t.id === id);
    if (!task) return null;
    const now = nowIso();
    const today = todayKey();
    const wasDone = task.status === 'done';

    let tasks = d.tasks.map((t) =>
      t.id === id
        ? wasDone
          ? { ...t, status: 'todo' as TaskStatus, completedAt: null, updatedAt: now }
          : { ...t, status: 'done' as TaskStatus, completedAt: today, updatedAt: now }
        : t,
    );

    // Recurring tasks roll forward: completing one creates the next instance.
    if (!wasDone && task.recurring) {
      tasks = [
        ...tasks,
        {
          ...task,
          id: uid(),
          seriesId: task.seriesId ?? task.id,
          status: 'todo' as TaskStatus,
          dueDate: nextRecurrenceDate(task, today),
          completedAt: null,
          remindedOn: null,
          createdAt: now,
          updatedAt: now,
        },
      ];
    }

    // Linked goals gain +1 progress per completion (and lose it on reopen).
    let goals = d.goals;
    let goalBonus = 0;
    let notifications = d.notifications;
    if (!wasDone) {
      const linked = applyLinkedGoalProgress(d.goals, id, 1);
      goals = linked.goals;
      for (const gid of linked.achievedIds) {
        const g = goals.find((x) => x.id === gid);
        if (g) {
          goalBonus += GOAL_XP;
          notifications = pushNotification(
            notifications,
            d.user.id,
            'success',
            `Goal achieved — ${g.title}`,
            `Auto-completed via linked tasks — +${GOAL_XP} XP bonus.`,
          );
        }
      }
    } else {
      goals = applyLinkedGoalProgress(d.goals, id, -1).goals;
    }

    if (!wasDone) {
      const next: AppData = { ...d, tasks, goals, notifications };
      const reward = award(next, taskXp(task) + goalBonus);
      return { ...reward, xp: taskXp(task) };
    }
    applyData({ ...d, tasks, goals });
    return null;
  }, [award]);

  // ---------- Categories ----------
  const addCategory = useCallback((name: string) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    commit((d) =>
      d.categories.some((c) => c.toLowerCase() === trimmed.toLowerCase())
        ? d
        : { ...d, categories: [...d.categories, trimmed] },
    );
  }, [commit]);

  const removeCategory = useCallback((name: string) => {
    commit((d) => ({ ...d, categories: d.categories.filter((c) => c !== name) }));
  }, [commit]);

  // ---------- Habits ----------
  const addHabit = useCallback((input: HabitInput) => {
    const now = nowIso();
    commit((d) => ({
      ...d,
      habits: [
        {
          id: uid(),
          userId: d.user.id,
          name: input.name.trim(),
          description: input.description?.trim() || undefined,
          icon: input.icon,
          color: input.color,
          category: input.category || 'Health',
          schedule: input.schedule,
          weeklyTarget: input.weeklyTarget,
          target: Math.max(1, input.target || 1),
          unit: input.unit.trim() || '×',
          difficulty: input.difficulty,
          xpReward: input.xpReward && input.xpReward > 0 ? input.xpReward : undefined,
          reminderTime: input.reminderTime,
          reminderEnabled: input.reminderEnabled,
          remindedOn: null,
          startDate: input.startDate,
          endDate: input.endDate,
          paused: false,
          createdAt: now,
          updatedAt: now,
        },
        ...d.habits,
      ],
    }));
  }, [commit]);

  const updateHabit = useCallback((id: string, patch: Partial<Omit<Habit, 'id' | 'userId' | 'createdAt'>>) => {
    commit((d) => ({
      ...d,
      habits: d.habits.map((h) => (h.id === id ? { ...h, ...patch, updatedAt: nowIso() } : h)),
    }));
  }, [commit]);

  const deleteHabit = useCallback((id: string) => {
    commit((d) => ({
      ...d,
      habits: d.habits.filter((h) => h.id !== id),
      habitCompletions: d.habitCompletions.filter((c) => c.habitId !== id),
    }));
  }, [commit]);

  const pauseHabit = useCallback((id: string) => {
    commit((d) => ({
      ...d,
      habits: d.habits.map((h) => (h.id === id ? { ...h, paused: true, updatedAt: nowIso() } : h)),
    }));
  }, [commit]);

  const resumeHabit = useCallback((id: string) => {
    commit((d) => ({
      ...d,
      habits: d.habits.map((h) => (h.id === id ? { ...h, paused: false, updatedAt: nowIso() } : h)),
    }));
  }, [commit]);

  const toggleHabitCompletion = useCallback((habitId: string, date: DateKey): Reward | null => {
    const d = dataRef.current;
    const existing = d.habitCompletions.find((c) => c.habitId === habitId && c.date === date);
    if (existing) {
      // Removing a check-in also removes its linked-goal progress contribution.
      const linked = applyLinkedGoalProgress(d.goals, habitId, -1);
      applyData({
        ...d,
        habitCompletions: d.habitCompletions.filter((c) => c.id !== existing.id),
        goals: linked.goals,
      });
      return null;
    }
    const next: AppData = {
      ...d,
      habitCompletions: [
        ...d.habitCompletions,
        { id: uid(), habitId, date, createdAt: nowIso() },
      ],
    };
    const habit = d.habits.find((h) => h.id === habitId);
    const xp = habit ? habitXp(habit) : HABIT_XP;
    // Linked goals gain +1 progress per check-in (and lose it on removal).
    const linked = applyLinkedGoalProgress(d.goals, habitId, 1);
    let goalBonus = 0;
    let notifications = d.notifications;
    for (const gid of linked.achievedIds) {
      const g = linked.goals.find((x) => x.id === gid);
      if (g) {
        goalBonus += GOAL_XP;
        notifications = pushNotification(
          notifications,
          d.user.id,
          'success',
          `Goal achieved — ${g.title}`,
          `Auto-completed via linked habits — +${GOAL_XP} XP bonus.`,
        );
      }
    }
    const withGoals: AppData = { ...next, goals: linked.goals, notifications };
    const reward = award(withGoals, xp + goalBonus);
    return { ...reward, xp };
  }, [award]);

  // ---------- Goals ----------
  const addGoal = useCallback((input: GoalInput) => {
    const now = nowIso();
    commit((d) => ({
      ...d,
      goals: [
        {
          id: uid(),
          userId: d.user.id,
          title: input.title.trim(),
          description: input.description?.trim() || undefined,
          category: input.category || 'Other',
          target: input.target && input.target > 0 ? input.target : null,
          current: Math.max(0, Math.min(input.target ?? 0, input.current || 0)),
          unit: input.unit.trim() || '',
          targetDate: input.targetDate,
          reminderEnabled: input.reminderEnabled,
          reminderDaysBefore: input.reminderDaysBefore,
          remindedOn: null,
          priority: input.priority,
          color: input.color,
          linkedHabitIds: input.linkedHabitIds,
          linkedTaskIds: input.linkedTaskIds,
          status: 'active' as GoalStatus,
          milestones: input.milestones
            .filter((m) => m.title.trim().length > 0)
            .map((m) => ({ id: uid(), title: m.title.trim(), done: false })),
          createdAt: now,
          updatedAt: now,
        },
        ...d.goals,
      ],
    }));
  }, [commit]);

  const updateGoal = useCallback((id: string, patch: Partial<Omit<Goal, 'id' | 'userId' | 'createdAt'>>) => {
    commit((d) => ({
      ...d,
      goals: d.goals.map((g) => (g.id === id ? { ...g, ...patch, updatedAt: nowIso() } : g)),
    }));
  }, [commit]);

  const deleteGoal = useCallback((id: string) => {
    commit((d) => ({ ...d, goals: d.goals.filter((g) => g.id !== id) }));
  }, [commit]);

  const updateGoalProgress = useCallback((goalId: string, current: number): Reward | null => {
    const d = dataRef.current;
    const goal = d.goals.find((g) => g.id === goalId);
    if (!goal || goal.target === null || goal.target <= 0) return null;
    const clamped = Math.max(0, Math.min(goal.target, Math.floor(current)));
    const done = clamped >= goal.target && goal.status === 'active';
    const nextGoal: Goal = {
      ...goal,
      current: clamped,
      status: done ? 'achieved' : goal.status,
      updatedAt: nowIso(),
    };
    const next: AppData = { ...d, goals: d.goals.map((g) => (g.id === goalId ? nextGoal : g)) };
    if (!done) {
      applyData(next);
      return null;
    }
    const reward = award(next, GOAL_XP);
    commit((dd) =>
      dd.settings.notifyActivity
        ? {
            ...dd,
            notifications: pushNotification(
              dd.notifications,
              dd.user.id,
              'success',
              `Goal achieved — ${goal.title}`,
              `+${GOAL_XP} XP bonus.`,
              { id: goalId, type: 'goal' },
            ),
          }
        : dd,
    );
    return reward;
  }, [award, commit]);

  const toggleMilestone = useCallback((goalId: string, milestoneId: string): Reward | null => {
    const d = dataRef.current;
    const goal = d.goals.find((g) => g.id === goalId);
    if (!goal) return null;
    const milestone = goal.milestones.find((m) => m.id === milestoneId);
    if (!milestone) return null;
    const markingDone = !milestone.done;
    const nextGoal: Goal = {
      ...goal,
      milestones: goal.milestones.map((m) =>
        m.id === milestoneId ? { ...m, done: markingDone } : m,
      ),
      updatedAt: nowIso(),
    };
    let next: AppData = {
      ...d,
      goals: d.goals.map((g) => (g.id === goalId ? nextGoal : g)),
    };
    if (!markingDone) {
      applyData(next);
      return null;
    }
    return award(next, MILESTONE_XP);
  }, [award]);

  const markGoalAchieved = useCallback((goalId: string): Reward | null => {
    const d = dataRef.current;
    const goal = d.goals.find((g) => g.id === goalId);
    if (!goal || goal.status === 'achieved') return null;
    let next: AppData = {
      ...d,
      goals: d.goals.map((g) =>
        g.id === goalId ? { ...g, status: 'achieved' as GoalStatus, updatedAt: nowIso() } : g,
      ),
    };
    const reward = award(next, GOAL_XP);
    commit((dd) =>
      dd.settings.notifyActivity
        ? {
            ...dd,
            notifications: pushNotification(
              dd.notifications,
              dd.user.id,
              'success',
              `Goal achieved — ${goal.title}`,
              undefined,
              { id: goalId, type: 'goal' },
            ),
          }
        : dd,
    );
    return reward;
  }, [award, commit]);

  // ---------- Focus ----------
  const recordFocusSession = useCallback((minutes: number, taskId?: string | null, label?: string | null): Reward => {
    const d = dataRef.current;
    const startedAt = nowIso();
    let next: AppData = {
      ...d,
      focusSessions: [
        ...d.focusSessions,
        {
          id: uid(),
          userId: d.user.id,
          taskId: taskId || null,
          label: label || null,
          startedAt,
          endedAt: startedAt,
          plannedMinutes: minutes,
          durationMinutes: minutes,
          completed: true,
          createdAt: startedAt,
        },
      ],
    };
    if (d.settings.notificationsEnabled && d.settings.notifyActivity) {
      next = {
        ...next,
        notifications: pushNotification(
          next.notifications,
          next.user.id,
          'success',
          'Focus session complete',
          `${minutes} minutes of deep work logged.`,
          { id: taskId ?? null, type: taskId ? 'task' : 'focus' },
        ),
      };
    }
    return award(next, minutes * FOCUS_XP_PER_MINUTE);
  }, [award]);

  // ---------- User / settings / notifications ----------
  const updateUser = useCallback((patch: Partial<Pick<User, 'name' | 'email' | 'avatarColor'>>) => {
    commit((d) => ({
      ...d,
      user: { ...d.user, ...patch, updatedAt: nowIso() },
    }));
  }, [commit]);

  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    commit((d) => ({ ...d, settings: { ...d.settings, ...patch } }));
  }, [commit]);


  const markNotificationRead = useCallback((id: string) => {
    commit((d) => ({
      ...d,
      notifications: d.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)),
    }));
  }, [commit]);

  const markAllNotificationsRead = useCallback(() => {
    commit((d) => ({
      ...d,
      notifications: d.notifications.map((n) => ({ ...n, read: true })),
    }));
  }, [commit]);

  const deleteNotification = useCallback((id: string) => {
    commit((d) => ({ ...d, notifications: d.notifications.filter((n) => n.id !== id) }));
  }, [commit]);

  const clearNotifications = useCallback(() => {
    commit((d) => ({ ...d, notifications: [] }));
  }, [commit]);

  // Mirror new in-app notifications to the platform API when the user has
  // opted in and granted permission. Existing notifications are seeded on the
  // first run so old items never spam the OS. Silent no-op otherwise.
  const seenBrowserIds = useRef<Set<string> | null>(null);
  useEffect(() => {
    if (!hydrated) return;
    if (seenBrowserIds.current === null) {
      seenBrowserIds.current = new Set(data.notifications.map((n) => n.id));
      return;
    }
    const s = data.settings;
    if (!s.notificationsEnabled || !s.browserNotifications) return;
    for (const n of data.notifications) {
      if (seenBrowserIds.current.has(n.id)) continue;
      seenBrowserIds.current.add(n.id);
      const gate =
        n.type === 'reminder'
          ? n.relatedType === 'task'
            ? s.notifyTaskReminders
            : n.relatedType === 'habit'
              ? s.notifyHabitReminders
              : n.relatedType === 'goal'
                ? s.notifyGoalReminders
                : true
          : n.type === 'achievement'
            ? s.notifyAchievements
            : s.notifyActivity;
      if (gate) sendBrowserNotification(n.title, n.body);
    }
  }, [data.notifications, data.settings, hydrated]);

  const resetAll = useCallback(() => {
    const seeded = createSeedData();
    setData(seeded);
    setLevelUp(null);
  }, []);

  /** Wipes every task, habit, goal, session, achievement, notification and
   *  stat — keeping the profile and settings — so the user can truly start
   *  from zero instead of the sample data. */
  const startFresh = useCallback(() => {
    const d = dataRef.current;
    const now = nowIso();
    setData({
      ...d,
      user: { ...d.user, xp: 0, updatedAt: now },
      tasks: [],
      habits: [],
      habitCompletions: [],
      goals: [],
      focusSessions: [],
      achievements: [],
      notifications: [],
      dailyStats: [],
      journals: [],
      missionBonusDates: [],
    });
    setLevelUp(null);
  }, []);

  /** Upserts this week's journal entry (keyed to the configured week start). */
  const saveJournal = useCallback((text: string) => {
    commit((d) => {
      const weekStart = startOfWeek(todayKey(), d.settings.weekStartsOn);
      const trimmed = text.trim();
      const journals =
        trimmed === ''
          ? d.journals.filter((j) => j.weekStart !== weekStart)
          : (() => {
              const now = nowIso();
              const existing = d.journals.find((j) => j.weekStart === weekStart);
              return existing
                ? d.journals.map((j) => (j.weekStart === weekStart ? { ...j, text: trimmed, updatedAt: now } : j))
                : [{ id: uid(), weekStart, text: trimmed, createdAt: now, updatedAt: now }, ...d.journals];
            })();
      return { ...d, journals };
    });
  }, [commit]);

  const importData = useCallback((json: string) => {
    const imported = parseImport(json);
    setData(imported);
    setLevelUp(null);
  }, []);

  // ---------- Auth & Cloud Sync ----------
  const login = useCallback(async (email: string, pass: string) => {
    setSyncStatus('syncing');
    try {
      const res = await api.login(email, pass);
      setAuthUser(res.user);
      const cloud = await api.pullData();
      if (cloud.hasData && cloud.data) {
        applyData(cloud.data);
      } else {
        await api.pushData(dataRef.current);
      }
      setSyncStatus('synced');
    } catch (err: unknown) {
      setSyncStatus('error');
      throw err;
    }
  }, [applyData]);

  const register = useCallback(async (name: string, email: string, pass: string, uploadLocal = true) => {
    setSyncStatus('syncing');
    try {
      const res = await api.register(name, email, pass);
      setAuthUser(res.user);
      if (uploadLocal) {
        await api.pushData(dataRef.current);
      }
      setSyncStatus('synced');
    } catch (err: unknown) {
      setSyncStatus('error');
      throw err;
    }
  }, []);

  const logout = useCallback(() => {
    api.logout();
    setAuthUser(null);
    setSyncStatus('idle');
  }, []);

  const syncNow = useCallback(async () => {
    if (!authUser) return;
    setSyncStatus('syncing');
    try {
      await api.pushData(dataRef.current);
      setSyncStatus('synced');
    } catch (err: unknown) {
      setSyncStatus('error');
      throw err;
    }
  }, [authUser]);

  const value = useMemo<AppContextValue>(
    () => ({
      data,
      hydrated,
      error,
      retry: hydrate,
      updateUser,
      addTask,
      updateTask,
      deleteTask,
      duplicateTask,
      toggleTask,
      addCategory,
      removeCategory,
      addHabit,
      updateHabit,
      deleteHabit,
      pauseHabit,
      resumeHabit,
      toggleHabitCompletion,
      addGoal,
      updateGoal,
      deleteGoal,
      toggleMilestone,
      updateGoalProgress,
      markGoalAchieved,
      recordFocusSession,
      levelUp,
      dismissLevelUp,
      markNotificationRead,
      markAllNotificationsRead,
      deleteNotification,
      clearNotifications,
      updateSettings,
      resetAll,
      startFresh,
      saveJournal,
      importData,
      authUser,
      syncStatus,
      login,
      register,
      logout,
      syncNow,
    }),
    [
      data,
      hydrated,
      error,
      hydrate,
      levelUp,
      dismissLevelUp,
      updateUser,
      addTask,
      updateTask,
      deleteTask,
      duplicateTask,
      toggleTask,
      addCategory,
      removeCategory,
      addHabit,
      updateHabit,
      deleteHabit,
      pauseHabit,
      resumeHabit,
      toggleHabitCompletion,
      addGoal,
      updateGoal,
      deleteGoal,
      toggleMilestone,
      updateGoalProgress,
      markGoalAchieved,
      recordFocusSession,
      markNotificationRead,
      markAllNotificationsRead,
      deleteNotification,
      clearNotifications,
      updateSettings,
      resetAll,
      startFresh,
      saveJournal,
      importData,
      authUser,
      syncStatus,
      login,
      register,
      logout,
      syncNow,
    ],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

function buildDailyStatsLocal(data: AppData) {
  return buildDailyStats(
    data.tasks,
    data.habits,
    data.habitCompletions,
    data.focusSessions,
    data.user.id,
    data.missionBonusDates,
    data.achievements,
  );
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}
