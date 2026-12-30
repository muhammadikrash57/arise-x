import {
  CalendarDays,
  Check,
  Circle,
  Clock,
  Copy,
  Pencil,
  Repeat,
  Trash2,
  Zap,
} from 'lucide-react';
import { Badge } from '../ui/Badge';
import type { BadgeTone } from '../ui/Badge';
import { IconButton } from '../ui/IconButton';
import { XpBurst } from '../ui/XpBurst';
import type { XpBurstData } from '../ui/XpBurst';
import { formatShort, todayKey } from '../../utils/dates';
import { recurrenceLabel } from '../../utils/recurrence';
import { taskXp } from '../../utils/selectors';
import type { Difficulty, Priority, Task } from '../../types/models';

interface TaskCardProps {
  task: Task;
  onToggle: (id: string) => void;
  onEdit: (task: Task) => void;
  onDelete: (task: Task) => void;
  onDuplicate: (task: Task) => void;
  compact?: boolean;
  /** Floating +XP animation trigger. */
  burst?: XpBurstData | null;
}

const PRIORITY_TONE: Record<Priority, BadgeTone> = {
  low: 'dim',
  medium: 'cyan',
  high: 'amber',
  critical: 'critical',
};

const DIFFICULTY_TONE: Record<Difficulty, BadgeTone> = {
  easy: 'green',
  medium: 'cyan',
  hard: 'amber',
  extreme: 'critical',
};

export function TaskCard({ task, onToggle, onEdit, onDelete, onDuplicate, compact = false, burst = null }: TaskCardProps) {
  const done = task.status === 'done';
  const today = todayKey();
  const overdue = !done && task.dueDate !== null && task.dueDate < today;
  const recurring = recurrenceLabel(task);

  return (
    <div className={`task-card${done ? ' task-card--done' : ''}${compact ? ' task-card--compact' : ''}`}>
      <button
        type="button"
        className={`task-check${done ? ' task-check--done' : ''}`}
        onClick={() => onToggle(task.id)}
        aria-label={done ? `Mark "${task.title}" as not done` : `Mark "${task.title}" as done`}
      >
        {done ? <Check size={16} strokeWidth={2.5} /> : <Circle size={16} strokeWidth={1.6} />}
      </button>

      <div className="task-main">
        <span className="task-title">{task.title}</span>
        {task.description && !compact && <span className="task-desc">{task.description}</span>}
        <div className="task-meta">
          <Badge tone="violet">{task.category}</Badge>
          <Badge tone={PRIORITY_TONE[task.priority]}>{task.priority}</Badge>
          <Badge tone={DIFFICULTY_TONE[task.difficulty]}>{task.difficulty}</Badge>
          <span className="task-xp">
            <Zap size={12} /> {taskXp(task)} XP
          </span>
          {task.dueDate && (
            <span className={`task-due${overdue ? ' task-due--overdue' : ''}`}>
              <CalendarDays size={12} />
              {overdue ? 'Overdue' : formatShort(task.dueDate)}
            </span>
          )}
          {task.dueTime && (
            <span className="task-time">
              <Clock size={12} /> {task.dueTime}
            </span>
          )}
          {recurring && (
            <span className="task-recurring" title={recurring}>
              <Repeat size={12} /> {recurring}
            </span>
          )}
        </div>
      </div>

      <XpBurst burst={burst} />

      {!compact && (
        <div className="task-actions">
          <IconButton label={`Edit task: ${task.title}`} size="sm" onClick={() => onEdit(task)}>
            <Pencil size={15} />
          </IconButton>
          <IconButton label={`Duplicate task: ${task.title}`} size="sm" onClick={() => onDuplicate(task)}>
            <Copy size={15} />
          </IconButton>
          <IconButton
            label={`Delete task: ${task.title}`}
            size="sm"
            variant="danger"
            onClick={() => onDelete(task)}
          >
            <Trash2 size={15} />
          </IconButton>
        </div>
      )}
    </div>
  );
}
