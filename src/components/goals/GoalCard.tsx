import { CalendarDays, Check, Circle, Link2, Minus, Pencil, Plus, Trash2, Trophy, Zap } from 'lucide-react';
import { Badge } from '../ui/Badge';
import { IconButton } from '../ui/IconButton';
import { ProgressBar } from '../ui/ProgressBar';
import { formatShort, todayKey } from '../../utils/dates';
import { goalProgress } from '../../utils/selectors';
import type { BadgeTone } from '../ui/Badge';
import type { Goal, Habit, Task } from '../../types/models';

interface GoalCardProps {
  goal: Goal;
  habits: Habit[];
  tasks: Task[];
  onToggleMilestone: (goalId: string, milestoneId: string) => void;
  onAdjustProgress: (goal: Goal, delta: number) => void;
  onMarkAchieved: (goal: Goal) => void;
  onEdit: (goal: Goal) => void;
  onDelete: (goal: Goal) => void;
}

const PRIORITY_TONE: Record<string, BadgeTone> = {
  low: 'dim',
  medium: 'cyan',
  high: 'amber',
  critical: 'critical',
};

export function GoalCard({
  goal,
  habits,
  tasks,
  onToggleMilestone,
  onAdjustProgress,
  onMarkAchieved,
  onEdit,
  onDelete,
}: GoalCardProps) {
  const today = todayKey();
  const progress = goalProgress(goal);
  const pct = Math.round(progress * 100);
  const achieved = goal.status === 'achieved';
  const overdue = goal.status === 'active' && goal.targetDate !== null && goal.targetDate < today;
  const hasTarget = goal.target !== null && goal.target > 0;

  const linkedHabits = habits.filter((h) => goal.linkedHabitIds.includes(h.id));
  const linkedTasks = tasks.filter((t) => goal.linkedTaskIds.includes(t.id));

  return (
    <div
      className={`goal-card${achieved ? ' goal-card--achieved' : ''}${overdue ? ' goal-card--overdue' : ''}`}
      style={{ ['--goal-color' as string]: goal.color }}
    >
      <div className="goal-head">
        <div className="goal-title-wrap">
          <span className="goal-title">{goal.title}</span>
          {goal.description && <span className="goal-desc">{goal.description}</span>}
          <div className="goal-meta">
            <Badge tone="violet">{goal.category}</Badge>
            <Badge tone={PRIORITY_TONE[goal.priority] ?? 'dim'}>{goal.priority}</Badge>
            {hasTarget && (
              <span className="goal-xp">
                <Zap size={12} /> {goal.current}/{goal.target} {goal.unit}
              </span>
            )}
          </div>
        </div>
        {achieved ? (
          <Badge tone="green">
            <Trophy size={11} /> Achieved
          </Badge>
        ) : (
          <Badge tone={overdue ? 'critical' : 'cyan'}>{overdue ? 'Overdue' : 'Active'}</Badge>
        )}
      </div>

      <div className="goal-progress-row">
        <ProgressBar value={progress * 100} showLabel color={goal.color} />
        {hasTarget && !achieved && (
          <div className="goal-step" aria-label="Adjust progress">
            <IconButton
              label="Decrease progress"
              size="sm"
              onClick={() => onAdjustProgress(goal, -1)}
              disabled={goal.current <= 0}
            >
              <Minus size={14} />
            </IconButton>
            <IconButton label="Increase progress" size="sm" onClick={() => onAdjustProgress(goal, 1)}>
              <Plus size={14} />
            </IconButton>
          </div>
        )}
      </div>

      {goal.targetDate && (
        <span className={`goal-date${overdue ? ' goal-date--overdue' : ''}`}>
          <CalendarDays size={12} /> Deadline: {formatShort(goal.targetDate)}
        </span>
      )}

      {(linkedHabits.length > 0 || linkedTasks.length > 0) && (
        <div className="goal-links">
          <span className="goal-links-title">
            <Link2 size={11} /> Linked
          </span>
          <div className="goal-link-chips">
            {linkedHabits.map((h) => (
              <span key={h.id} className="goal-link-chip goal-link-chip--habit" title="Habit">
                {h.name}
              </span>
            ))}
            {linkedTasks.map((t) => (
              <span key={t.id} className="goal-link-chip goal-link-chip--task" title="Task">
                {t.title}
              </span>
            ))}
          </div>
        </div>
      )}

      <div className="goal-milestones">
        {goal.milestones.map((m) => (
          <button
            key={m.id}
            type="button"
            className={`goal-milestone${m.done ? ' goal-milestone--done' : ''}`}
            onClick={() => onToggleMilestone(goal.id, m.id)}
            aria-pressed={m.done}
          >
            {m.done ? <Check size={13} strokeWidth={2.5} /> : <Circle size={13} strokeWidth={1.6} />}
            <span>{m.title}</span>
          </button>
        ))}
        {goal.milestones.length === 0 && <span className="goal-no-milestones">No milestones yet.</span>}
      </div>

      <div className="goal-actions">
        {!achieved && pct >= 100 && (
          <button type="button" className="btn btn--secondary btn--sm" onClick={() => onMarkAchieved(goal)}>
            <Trophy size={14} /> Mark achieved
          </button>
        )}
        <div className="goal-actions-right">
          <IconButton label={`Edit goal: ${goal.title}`} size="sm" onClick={() => onEdit(goal)}>
            <Pencil size={15} />
          </IconButton>
          <IconButton label={`Delete goal: ${goal.title}`} size="sm" variant="danger" onClick={() => onDelete(goal)}>
            <Trash2 size={15} />
          </IconButton>
        </div>
      </div>
    </div>
  );
}
