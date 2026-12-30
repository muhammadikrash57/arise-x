/** Achievement definitions and unlock computation. */

import {
  Award,
  CalendarCheck2,
  CalendarDays,
  CheckCircle2,
  Crown,
  Flame,
  Medal,
  Milestone,
  Repeat,
  Rocket,
  Shield,
  Star,
  Target,
  Timer,
  TrendingUp,
  Trophy,
  Zap,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { StatsSummary } from '../utils/selectors';

export interface AchievementDef {
  code: string;
  title: string;
  description: string;
  /** The concrete condition, e.g. "Complete 100 tasks." */
  requirement: string;
  icon: LucideIcon;
  /** Progress needed to unlock. */
  max: number;
  /** Current progress given the stats summary. */
  compute: (s: StatsSummary) => number;
}

export const ACHIEVEMENTS: AchievementDef[] = [
  // --- First steps ---
  {
    code: 'first_step',
    title: 'First Step',
    description: 'Complete your first task.',
    requirement: '1 task completed',
    icon: Rocket,
    max: 1,
    compute: (s) => s.tasksCompletedTotal,
  },
  {
    code: 'task_10',
    title: 'Rising Star',
    description: 'Ten missions, ten wins.',
    requirement: '10 tasks completed',
    icon: Star,
    max: 10,
    compute: (s) => s.tasksCompletedTotal,
  },
  {
    code: 'task_50',
    title: 'Workhorse',
    description: 'Fifty missions executed.',
    requirement: '50 tasks completed',
    icon: Zap,
    max: 50,
    compute: (s) => s.tasksCompletedTotal,
  },
  {
    code: 'task_100',
    title: 'Centurion',
    description: 'One hundred missions, zero excuses.',
    requirement: '100 tasks completed',
    icon: Award,
    max: 100,
    compute: (s) => s.tasksCompletedTotal,
  },
  {
    code: 'task_250',
    title: 'Iron Will',
    description: 'A quarter of a thousand missions.',
    requirement: '250 tasks completed',
    icon: Shield,
    max: 250,
    compute: (s) => s.tasksCompletedTotal,
  },

  // --- Streaks ---
  {
    code: 'streak_3',
    title: 'Spark',
    description: 'Three days of momentum.',
    requirement: '3-day streak',
    icon: Flame,
    max: 3,
    compute: (s) => s.currentStreak,
  },
  {
    code: 'streak_7',
    title: '7-Day Warrior',
    description: 'Maintain a 7-day streak.',
    requirement: '7-day streak',
    icon: Flame,
    max: 7,
    compute: (s) => s.currentStreak,
  },
  {
    code: 'streak_14',
    title: 'Fortnight',
    description: 'Two weeks without breaking stride.',
    requirement: '14-day streak',
    icon: Flame,
    max: 14,
    compute: (s) => s.currentStreak,
  },
  {
    code: 'streak_30',
    title: 'No Excuses',
    description: 'Complete tasks for 30 consecutive days.',
    requirement: '30-day task streak',
    icon: Crown,
    max: 30,
    compute: (s) => s.tasksStreak,
  },

  // --- Habits ---
  {
    code: 'habit_1',
    title: 'First Ritual',
    description: 'Log your first habit check-in.',
    requirement: '1 habit check-in',
    icon: Repeat,
    max: 1,
    compute: (s) => s.habitCompletionsTotal,
  },
  {
    code: 'habit_14',
    title: 'Consistency',
    description: 'Complete habits for 14 days.',
    requirement: '14 distinct habit days',
    icon: CalendarCheck2,
    max: 14,
    compute: (s) => s.distinctHabitDays,
  },
  {
    code: 'habit_30',
    title: 'Discipline',
    description: 'Complete habits for 30 days.',
    requirement: '30 distinct habit days',
    icon: Repeat,
    max: 30,
    compute: (s) => s.distinctHabitDays,
  },
  {
    code: 'habit_100',
    title: 'Ritual Master',
    description: 'One hundred check-ins across your rituals.',
    requirement: '100 habit check-ins',
    icon: Medal,
    max: 100,
    compute: (s) => s.habitCompletionsTotal,
  },

  // --- Focus ---
  {
    code: 'focus_1',
    title: 'Focused',
    description: 'Complete your first focus session.',
    requirement: '1 focus session',
    icon: Timer,
    max: 1,
    compute: (s) => s.focusSessionsTotal,
  },
  {
    code: 'focus_10',
    title: 'Deep Focus',
    description: 'Complete 10 focus sessions.',
    requirement: '10 focus sessions',
    icon: Timer,
    max: 10,
    compute: (s) => s.focusSessionsTotal,
  },
  {
    code: 'focus_60',
    title: 'Flow Hour',
    description: 'Log 60 minutes of deep work.',
    requirement: '60 focus minutes',
    icon: Timer,
    max: 60,
    compute: (s) => s.focusMinutesTotal,
  },
  {
    code: 'focus_600',
    title: 'Flow State',
    description: 'Log 10 hours of focus.',
    requirement: '600 focus minutes',
    icon: Timer,
    max: 600,
    compute: (s) => s.focusMinutesTotal,
  },

  // --- Goals ---
  {
    code: 'goal_1',
    title: 'Visionary',
    description: 'Achieve your first goal.',
    requirement: '1 goal achieved',
    icon: Target,
    max: 1,
    compute: (s) => s.goalsAchieved,
  },
  {
    code: 'goal_5',
    title: 'Architect',
    description: 'Achieve 5 goals.',
    requirement: '5 goals achieved',
    icon: Trophy,
    max: 5,
    compute: (s) => s.goalsAchieved,
  },
  {
    code: 'goal_10',
    title: 'Grand Architect',
    description: 'Achieve 10 goals.',
    requirement: '10 goals achieved',
    icon: Milestone,
    max: 10,
    compute: (s) => s.goalsAchieved,
  },

  // --- Daily mission ---
  {
    code: 'mission_1',
    title: 'Mission Complete',
    description: 'Finish your first daily mission.',
    requirement: '1 daily mission completed',
    icon: CheckCircle2,
    max: 1,
    compute: (s) => s.missionCompletions,
  },
  {
    code: 'mission_10',
    title: 'Operator',
    description: 'Complete the daily mission 10 times.',
    requirement: '10 daily missions completed',
    icon: CheckCircle2,
    max: 10,
    compute: (s) => s.missionCompletions,
  },

  // --- Perfect days ---
  {
    code: 'perfect_day',
    title: 'Perfect Day',
    description: 'Complete every scheduled task in a single day.',
    requirement: '1 perfect day',
    icon: CalendarDays,
    max: 1,
    compute: (s) => (s.perfectDays >= 1 ? 1 : 0),
  },
  {
    code: 'perfect_7',
    title: 'Perfect Week',
    description: 'Complete every scheduled task on 7 days.',
    requirement: '7 perfect days',
    icon: CalendarDays,
    max: 7,
    compute: (s) => s.perfectDays,
  },

  // --- Activity spread ---
  {
    code: 'week_warrior',
    title: 'Week Warrior',
    description: 'Complete tasks on 5 different days.',
    requirement: '5 active task days',
    icon: CalendarDays,
    max: 5,
    compute: (s) => s.activeDays,
  },
  {
    code: 'month_warrior',
    title: 'Marathon',
    description: 'Complete tasks on 30 different days.',
    requirement: '30 active task days',
    icon: Trophy,
    max: 30,
    compute: (s) => s.activeDays,
  },

  // --- Levels ---
  {
    code: 'level_5',
    title: 'Ascendant',
    description: 'Reach level 5.',
    requirement: 'Level 5',
    icon: TrendingUp,
    max: 5,
    compute: (s) => s.level,
  },
  {
    code: 'level_10',
    title: 'Disciplined',
    description: 'Reach level 10.',
    requirement: 'Level 10',
    icon: TrendingUp,
    max: 10,
    compute: (s) => s.level,
  },
  {
    code: 'level_20',
    title: 'Focused Mind',
    description: 'Reach level 20.',
    requirement: 'Level 20',
    icon: Zap,
    max: 20,
    compute: (s) => s.level,
  },
  {
    code: 'level_50',
    title: 'Legendary',
    description: 'Reach level 50.',
    requirement: 'Level 50',
    icon: Crown,
    max: 50,
    compute: (s) => s.level,
  },
];

export function achievementByCode(code: string): AchievementDef | undefined {
  return ACHIEVEMENTS.find((a) => a.code === code);
}
