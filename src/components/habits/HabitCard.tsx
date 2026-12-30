import {
  Check,
  Circle,
  Crown,
  Flame,
  Pause,
  Pencil,
  Play,
  Trash2,
  Zap,
} from 'lucide-react';
import { habitColor, habitIcon } from './habitMeta';
import { IconButton } from '../ui/IconButton';
import { Badge } from '../ui/Badge';
import { ProgressBar } from '../ui/ProgressBar';
import { XpBurst } from '../ui/XpBurst';
import type { XpBurstData } from '../ui/XpBurst';
import { todayKey, weekdayLetter } from '../../utils/dates';
import { scheduleLabel } from '../../utils/habitSchedule';
import { habitXp } from '../../utils/selectors';
import type { HabitActivity } from '../../utils/selectors';
import type { Habit } from '../../types/models';

interface HabitCardProps {
  activity: HabitActivity;
  onQuickComplete: (habit: Habit, date?: string) => void;
  onOpen: (habit: Habit) => void;
  onEdit: (habit: Habit) => void;
  onPauseToggle: (habit: Habit) => void;
  onDelete: (habit: Habit) => void;
  /** Floating +XP animation trigger. */
  burst?: XpBurstData | null;
}

export function HabitCard({ activity, onQuickComplete, onOpen, onEdit, onPauseToggle, onDelete, burst = null }: HabitCardProps) {
  const { habit, week, streak, bestStreak, completionPct, todayDone, scheduledToday } = activity;
  const Icon = habitIcon(habit.icon);
  const color = habitColor(habit.color);
  const today = todayKey();
  const weekDone = week.filter((d) => d.done).length;

  const statusLabel = habit.paused
    ? 'Paused'
    : todayDone
      ? 'Done'
      : scheduledToday
        ? 'Open'
        : 'Not due';

  const unit = habit.schedule.type === 'weekly' ? 'w' : 'd';

  return (
    <div
      className={`habit-card${habit.paused ? ' habit-card--paused' : ''}`}
      style={{ ['--habit-color' as string]: color }}
    >
      <button type="button" className="habit-card-main" onClick={() => onOpen(habit)} aria-label={`Open ${habit.name} details`}>
        <div className="habit-head">
          <div className="habit-icon" style={{ color, borderColor: `${color}66`, boxShadow: `0 0 18px ${color}33` }}>
            <Icon size={20} strokeWidth={1.8} />
          </div>
          <div className="habit-head-main">
            <span className="habit-name">{habit.name}</span>
            <span className="habit-desc">{habit.description}</span>
            <div className="habit-meta">
              <Badge tone="violet">{habit.category}</Badge>
              <span className="habit-target">
                {habit.target.toLocaleString()} {habit.unit}
              </span>
              <span className="habit-schedule">{scheduleLabel(habit)}</span>
              <span className="habit-xp">
                <Zap size={12} /> {habitXp(habit)} XP
              </span>
            </div>
          </div>
        </div>

        <div className="habit-stats">
          <span className={`habit-stat habit-stat--streak${streak > 0 ? ' habit-stat--hot' : ''}`}>
            <Flame size={14} /> {streak}{unit}
            <em className="habit-stat-label">current</em>
          </span>
          <span className="habit-stat">
            <Crown size={14} /> {bestStreak}{unit}
            <em className="habit-stat-label">best</em>
          </span>
          <span className="habit-stat habit-stat--pct">
            {Math.round(completionPct)}%
            <em className="habit-stat-label">complete</em>
          </span>
          <span className={`habit-status habit-status--${habit.paused ? 'paused' : todayDone ? 'done' : scheduledToday ? 'open' : 'off'}`}>
            {todayDone && <Check size={11} />}
            {statusLabel}
          </span>
        </div>
      </button>

      <XpBurst burst={burst} />

      <div className="habit-week">
        {week.map((d) => {
          const isToday = d.date === today;
          return (
            <button
              key={d.date}
              type="button"
              className={`habit-day${d.done ? ' habit-day--done' : ''}${isToday ? ' habit-day--today' : ''}`}
              onClick={() => onQuickComplete(habit, d.date)}
              aria-label={`${d.done ? 'Undo' : 'Log'} ${habit.name} for ${weekdayLetter(d.date)}`}
              title={`${weekdayLetter(d.date)} — ${d.done ? 'completed' : 'missed'}`}
            >
              <span className="habit-day-letter">{weekdayLetter(d.date)}</span>
              <span className="habit-day-dot" />
            </button>
          );
        })}
      </div>

      <div className="habit-progress-row">
        <ProgressBar value={completionPct} size="sm" />
        <span className="habit-week-count">
          {habit.schedule.type === 'weekly' ? `${weekDone}/${habit.weeklyTarget} this week` : `${weekDone}/${week.length} days`}
        </span>
      </div>

      <div className="habit-foot">
        <button
          type="button"
          className={`btn ${todayDone ? 'btn--ghost' : 'btn--primary'} btn--sm habit-quick`}
          onClick={() => onQuickComplete(habit)}
          disabled={habit.paused}
        >
          {todayDone ? (
            <>
              <Check size={14} /> Completed
            </>
          ) : (
            <>
              <Circle size={13} /> Complete today
            </>
          )}
        </button>
        <div className="habit-actions">
          <IconButton label={`Pause/resume ${habit.name}`} size="sm" onClick={() => onPauseToggle(habit)}>
            {habit.paused ? <Play size={14} /> : <Pause size={14} />}
          </IconButton>
          <IconButton label={`Edit habit: ${habit.name}`} size="sm" onClick={() => onEdit(habit)}>
            <Pencil size={14} />
          </IconButton>
          <IconButton label={`Delete habit: ${habit.name}`} size="sm" variant="danger" onClick={() => onDelete(habit)}>
            <Trash2 size={14} />
          </IconButton>
        </div>
      </div>
    </div>
  );
}
