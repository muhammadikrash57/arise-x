import { useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { useApp } from '../../data/AppStore';
import { Modal } from '../ui/Modal';
import { Field, Input, Select, TextArea } from '../ui/Form';
import { NeonButton } from '../ui/NeonButton';
import { Toggle } from '../ui/Toggle';
import { DIFFICULTY_XP, HIGH_PRIORITY_BONUS_XP, CRITICAL_PRIORITY_BONUS_XP } from '../../utils/selectors';
import type { Difficulty, Priority, RecurrenceType, RecurringRule, Task, TimeKey } from '../../types/models';

export interface TaskFormValue {
  title: string;
  description?: string;
  notes?: string;
  category: string;
  priority: Priority;
  difficulty: Difficulty;
  xpReward?: number;
  dueDate: string | null;
  dueTime: TimeKey | null;
  reminderEnabled: boolean;
  reminderMinutesBefore: number;
  recurring: RecurringRule | null;
}

interface TaskFormProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (input: TaskFormValue) => void;
  categories: string[];
  /** Pre-filled due date (e.g. selected calendar day). */
  defaultDueDate?: string | null;
  /** When provided, the form edits this task instead of creating one. */
  editing?: Task | null;
}

interface TaskFormInnerProps extends TaskFormProps {
  /** XP override from settings used as the default for new tasks. */
  defaultXp?: number | null;
}

const WEEKDAY_LABELS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

const REMINDER_OPTIONS = [
  { value: 15, label: '15 min before' },
  { value: 30, label: '30 min before' },
  { value: 60, label: '1 hour before' },
  { value: 120, label: '2 hours before' },
  { value: 1440, label: '1 day before' },
];

const PRIORITIES: Priority[] = ['low', 'medium', 'high', 'critical'];
const DIFFICULTIES: Difficulty[] = ['easy', 'medium', 'hard', 'extreme'];

export function TaskForm({
  open,
  onClose,
  onSubmit,
  categories,
  defaultDueDate = null,
  editing = null,
}: TaskFormProps) {
  const { data } = useApp();
  const defaultTaskXp = data.settings.defaultTaskXp;
  return (
    <TaskFormInner
      open={open}
      onClose={onClose}
      onSubmit={onSubmit}
      categories={categories}
      defaultDueDate={defaultDueDate}
      editing={editing}
      defaultXp={defaultTaskXp}
    />
  );
}

function TaskFormInner({
  open,
  onClose,
  onSubmit,
  categories,
  defaultDueDate = null,
  editing = null,
  defaultXp = null,
}: TaskFormInnerProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [notes, setNotes] = useState('');
  const [category, setCategory] = useState('Other');
  const [newCategory, setNewCategory] = useState('');
  const [priority, setPriority] = useState<Priority>('medium');
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');
  const [xpReward, setXpReward] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [dueTime, setDueTime] = useState('');
  const [reminderEnabled, setReminderEnabled] = useState(false);
  const [reminderMinutes, setReminderMinutes] = useState(30);
  const [recurrence, setRecurrence] = useState<RecurrenceType | 'none'>('none');
  const [weekdays, setWeekdays] = useState<number[]>([1, 2, 3, 4, 5]);
  const [customInterval, setCustomInterval] = useState('3');

  useEffect(() => {
    if (!open) return;
    setTitle(editing?.title ?? '');
    setDescription(editing?.description ?? '');
    setNotes(editing?.notes ?? '');
    setCategory(editing?.category ?? categories[0] ?? 'Other');
    setNewCategory('');
    setPriority(editing?.priority ?? 'medium');
    setDifficulty(editing?.difficulty ?? 'medium');
    setXpReward(editing?.xpReward ? String(editing.xpReward) : defaultXp ? String(defaultXp) : '');
    setDueDate(editing?.dueDate ?? defaultDueDate ?? '');
    setDueTime(editing?.dueTime ?? '');
    setReminderEnabled(editing?.reminderEnabled ?? false);
    setReminderMinutes(editing?.reminderMinutesBefore ?? 30);
    setRecurrence(editing?.recurring?.type ?? 'none');
    setWeekdays(editing?.recurring?.days?.length ? editing.recurring.days : [1, 2, 3, 4, 5]);
    setCustomInterval(editing?.recurring?.interval ? String(editing.recurring.interval) : '3');
  }, [open, editing, defaultDueDate, categories, defaultXp]);

  const autoXp = useMemo(() => {
    const base = DIFFICULTY_XP[difficulty] ?? DIFFICULTY_XP.medium;
    const bonus = priority === 'critical' ? CRITICAL_PRIORITY_BONUS_XP : priority === 'high' ? HIGH_PRIORITY_BONUS_XP : 0;
    return base + bonus;
  }, [difficulty, priority]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const selectedCategory = category === '__new__' ? newCategory.trim() : category;
    const recurring: RecurringRule | null =
      recurrence === 'none'
        ? null
        : recurrence === 'custom'
          ? { type: 'custom', interval: Math.max(1, Number(customInterval) || 1) }
          : recurrence === 'weekdays'
            ? { type: 'weekdays', days: weekdays.length > 0 ? weekdays : [1, 2, 3, 4, 5] }
            : { type: recurrence };

    onSubmit({
      title: title.trim(),
      description: description.trim() || undefined,
      notes: notes.trim() || undefined,
      category: selectedCategory || 'Other',
      priority,
      difficulty,
      xpReward: Number(xpReward) > 0 ? Number(xpReward) : undefined,
      dueDate: dueDate || null,
      dueTime: (dueTime as TimeKey) || null,
      reminderEnabled,
      reminderMinutesBefore: reminderMinutes,
      recurring,
    });
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editing ? 'Edit task' : 'New task'}
      size="lg"
      footer={
        <>
          <NeonButton variant="ghost" onClick={onClose}>
            Cancel
          </NeonButton>
          <NeonButton type="submit" form="task-form" disabled={!title.trim()}>
            {editing ? 'Save changes' : 'Create task'}
          </NeonButton>
        </>
      }
    >
      <form id="task-form" className="form" onSubmit={handleSubmit}>
        <Field label="Title" required>
          <Input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="What needs to get done?"
            autoFocus
            maxLength={120}
          />
        </Field>
        <Field label="Description">
          <TextArea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Optional description…"
            rows={2}
            maxLength={300}
          />
        </Field>

        <div className="form-row form-row--3">
          <Field label="Category">
            <Select value={category} onChange={(e) => setCategory(e.target.value)}>
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
              <option value="__new__">＋ New category…</option>
            </Select>
          </Field>
          {category === '__new__' && (
            <Field label="New category name" required>
              <Input
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value)}
                placeholder="e.g. Side Project"
                maxLength={30}
              />
            </Field>
          )}
          <Field label="Priority">
            <Select value={priority} onChange={(e) => setPriority(e.target.value as Priority)}>
              {PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {p[0]!.toUpperCase() + p.slice(1)}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Difficulty">
            <Select value={difficulty} onChange={(e) => setDifficulty(e.target.value as Difficulty)}>
              {DIFFICULTIES.map((p) => (
                <option key={p} value={p}>
                  {p[0]!.toUpperCase() + p.slice(1)}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        <div className="form-row form-row--3">
          <Field label="Due date">
            <Input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
          </Field>
          <Field label="Due time">
            <Input type="time" value={dueTime} onChange={(e) => setDueTime(e.target.value)} />
          </Field>
          <Field label={`XP reward — auto: ${autoXp} XP`} hint="Leave empty to use the automatic value.">
            <Input
              type="number"
              min={0}
              max={999}
              value={xpReward}
              onChange={(e) => setXpReward(e.target.value)}
              placeholder={`${autoXp}`}
            />
          </Field>
        </div>

        <div className="form-section">
          <div className="form-section-title">Recurrence</div>
          <div className="recurrence-picker">
            {(['none', 'daily', 'weekly', 'weekdays', 'custom'] as const).map((r) => (
              <button
                key={r}
                type="button"
                className={`recurrence-option${recurrence === r ? ' recurrence-option--active' : ''}`}
                onClick={() => setRecurrence(r)}
              >
                {r === 'none' ? 'Never' : r[0]!.toUpperCase() + r.slice(1)}
              </button>
            ))}
          </div>
          {recurrence === 'weekdays' && (
            <div className="weekday-picker" role="group" aria-label="Repeat on weekdays">
              {WEEKDAY_LABELS.map((label, idx) => (
                <button
                  key={label}
                  type="button"
                  className={`weekday-chip${weekdays.includes(idx) ? ' weekday-chip--active' : ''}`}
                  onClick={() =>
                    setWeekdays((prev) =>
                      prev.includes(idx) ? prev.filter((w) => w !== idx) : [...prev, idx],
                    )
                  }
                  aria-pressed={weekdays.includes(idx)}
                >
                  {label}
                </button>
              ))}
            </div>
          )}
          {recurrence === 'custom' && (
            <div className="form-row">
              <Field label="Repeat every">
                <div className="input-with-suffix">
                  <Input
                    type="number"
                    min={1}
                    max={90}
                    value={customInterval}
                    onChange={(e) => setCustomInterval(e.target.value)}
                    aria-label="Repeat interval in days"
                  />
                  <span className="input-suffix">days</span>
                </div>
              </Field>
            </div>
          )}
        </div>

        <div className="form-section">
          <div className="form-section-title">Reminder</div>
          <div className="form-row">
            <div className="form-inline">
              <Toggle
                checked={reminderEnabled}
                onChange={setReminderEnabled}
                label="Remind me before the due time"
              />
            </div>
            {reminderEnabled && (
              <Field label="When">
                <Select value={reminderMinutes} onChange={(e) => setReminderMinutes(Number(e.target.value))}>
                  {REMINDER_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </Select>
              </Field>
            )}
          </div>
        </div>

        <Field label="Notes">
          <TextArea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Optional private notes…"
            rows={2}
            maxLength={500}
          />
        </Field>
      </form>
    </Modal>
  );
}
