import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { useApp } from '../../data/AppStore';
import { Modal } from '../ui/Modal';
import { Field, Input, Select, TextArea } from '../ui/Form';
import { NeonButton } from '../ui/NeonButton';
import { Toggle } from '../ui/Toggle';
import { HABIT_COLORS, HABIT_ICON_KEYS, habitIcon } from './habitMeta';
import { todayKey } from '../../utils/dates';
import { DIFFICULTY_XP } from '../../utils/selectors';
import type {
  Difficulty,
  Habit,
  HabitFrequencyType,
  RecurringRule,
  TimeKey,
} from '../../types/models';

export interface HabitFormValue {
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
  reminderTime: string | null;
  reminderEnabled: boolean;
  startDate: string;
  endDate: string | null;
}

interface HabitFormProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (input: HabitFormValue) => void;
  categories: string[];
  editing?: Habit | null;
}

interface HabitFormInnerProps extends HabitFormProps {
  /** XP override from settings used as the default for new habits. */
  defaultXp?: number | null;
}

const WEEKDAY_LABELS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const FREQUENCIES: { value: HabitFrequencyType; label: string }[] = [
  { value: 'daily', label: 'Daily' },
  { value: 'weekly', label: 'Weekly' },
  { value: 'weekdays', label: 'Specific weekdays' },
  { value: 'custom', label: 'Custom schedule' },
];
const DIFFICULTIES: Difficulty[] = ['easy', 'medium', 'hard', 'extreme'];

export function HabitForm({ open, onClose, onSubmit, categories, editing = null }: HabitFormProps) {
  const { data } = useApp();
  return (
    <HabitFormInner
      open={open}
      onClose={onClose}
      onSubmit={onSubmit}
      categories={categories}
      editing={editing}
      defaultXp={data.settings.defaultHabitXp}
    />
  );
}

function HabitFormInner({ open, onClose, onSubmit, categories, editing = null, defaultXp = null }: HabitFormInnerProps) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [icon, setIcon] = useState('Sparkles');
  const [color, setColor] = useState('#FF0011');
  const [category, setCategory] = useState('Health');
  const [frequency, setFrequency] = useState<HabitFrequencyType>('daily');
  const [weekdays, setWeekdays] = useState<number[]>([1, 2, 3, 4, 5]);
  const [intervalDays, setIntervalDays] = useState('3');
  const [weeklyTarget, setWeeklyTarget] = useState('3');
  const [target, setTarget] = useState('1');
  const [unit, setUnit] = useState('×');
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');
  const [xpReward, setXpReward] = useState('');
  const [reminderEnabled, setReminderEnabled] = useState(false);
  const [reminderTime, setReminderTime] = useState('09:00');
  const [startDate, setStartDate] = useState(todayKey());
  const [endDate, setEndDate] = useState('');

  useEffect(() => {
    if (!open) return;
    setName(editing?.name ?? '');
    setDescription(editing?.description ?? '');
    setIcon(editing?.icon ?? 'Sparkles');
    setColor(editing?.color ?? '#FF0011');
    setCategory(editing?.category ?? categories[0] ?? 'Health');
    setFrequency(editing?.schedule?.type ?? 'daily');
    setWeekdays(editing?.schedule?.days?.length ? editing.schedule.days : [1, 2, 3, 4, 5]);
    setIntervalDays(editing?.schedule?.interval ? String(editing.schedule.interval) : '3');
    setWeeklyTarget(editing ? String(editing.weeklyTarget) : '3');
    setTarget(editing ? String(editing.target) : '1');
    setUnit(editing?.unit ?? '×');
    setDifficulty(editing?.difficulty ?? 'medium');
    setXpReward(editing?.xpReward ? String(editing.xpReward) : defaultXp ? String(defaultXp) : '');
    setReminderEnabled(editing?.reminderEnabled ?? false);
    setReminderTime(editing?.reminderTime ?? '09:00');
    setStartDate(editing?.startDate ?? todayKey());
    setEndDate(editing?.endDate ?? '');
  }, [open, editing, categories, defaultXp]);

  const autoXp = DIFFICULTY_XP[difficulty] ?? DIFFICULTY_XP.medium;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const schedule: RecurringRule =
      frequency === 'weekdays'
        ? { type: 'weekdays', days: weekdays.length > 0 ? weekdays : [1, 2, 3, 4, 5] }
        : frequency === 'custom'
          ? { type: 'custom', interval: Math.max(1, Number(intervalDays) || 1) }
          : { type: frequency };

    onSubmit({
      name: name.trim(),
      description: description.trim() || undefined,
      icon,
      color,
      category: category || 'Health',
      schedule,
      weeklyTarget: Math.max(1, Number(weeklyTarget) || 1),
      target: Math.max(1, Number(target) || 1),
      unit: unit.trim() || '×',
      difficulty,
      xpReward: Number(xpReward) > 0 ? Number(xpReward) : undefined,
      reminderTime: (reminderTime as TimeKey) || null,
      reminderEnabled,
      startDate: startDate || todayKey(),
      endDate: endDate || null,
    });
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editing ? 'Edit habit' : 'New habit'}
      size="lg"
      footer={
        <>
          <NeonButton variant="ghost" onClick={onClose}>
            Cancel
          </NeonButton>
          <NeonButton type="submit" form="habit-form" disabled={!name.trim()}>
            {editing ? 'Save changes' : 'Create habit'}
          </NeonButton>
        </>
      }
    >
      <form id="habit-form" className="form" onSubmit={handleSubmit}>
        <Field label="Habit name" required>
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Morning Run" autoFocus maxLength={60} />
        </Field>
        <Field label="Description">
          <TextArea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Why does this habit matter?" rows={2} maxLength={200} />
        </Field>

        <div className="form-row form-row--3">
          <Field label="Category">
            <Select value={category} onChange={(e) => setCategory(e.target.value)}>
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c}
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
          <div className="form-section-title">Target</div>
          <div className="form-row">
            <Field label="Amount">
              <Input
                type="number"
                min={1}
                value={target}
                onChange={(e) => setTarget(e.target.value)}
                placeholder="e.g. 30, 20, 5000"
              />
            </Field>
            <Field label="Unit">
              <Input value={unit} onChange={(e) => setUnit(e.target.value)} placeholder="minutes, pages, steps…" maxLength={20} />
            </Field>
          </div>
          <p className="field-hint">Example: target 30 · unit “minutes” → “30 minutes per day”.</p>
        </div>

        <div className="form-section">
          <div className="form-section-title">Schedule</div>
          <div className="recurrence-picker">
            {FREQUENCIES.map((f) => (
              <button
                key={f.value}
                type="button"
                className={`recurrence-option${frequency === f.value ? ' recurrence-option--active' : ''}`}
                onClick={() => setFrequency(f.value)}
              >
                {f.label}
              </button>
            ))}
          </div>
          {frequency === 'weekdays' && (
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
          {frequency === 'custom' && (
            <div className="form-row">
              <Field label="Every">
                <div className="input-with-suffix">
                  <Input
                    type="number"
                    min={1}
                    max={90}
                    value={intervalDays}
                    onChange={(e) => setIntervalDays(e.target.value)}
                    aria-label="Repeat interval in days"
                  />
                  <span className="input-suffix">days</span>
                </div>
              </Field>
            </div>
          )}
          {frequency === 'weekly' && (
            <div className="form-row">
              <Field label="Times per week" hint="Weekly habits are scored against this target.">
                <Input
                  type="number"
                  min={1}
                  max={7}
                  value={weeklyTarget}
                  onChange={(e) => setWeeklyTarget(e.target.value)}
                />
              </Field>
            </div>
          )}
        </div>

        <div className="form-section">
          <div className="form-section-title">Reminder</div>
          <div className="form-row">
            <div className="form-inline">
              <Toggle checked={reminderEnabled} onChange={setReminderEnabled} label="Remind me at a set time" />
            </div>
            {reminderEnabled && (
              <Field label="Time">
                <Input type="time" value={reminderTime} onChange={(e) => setReminderTime(e.target.value)} />
              </Field>
            )}
          </div>
        </div>

        <div className="form-section">
          <div className="form-section-title">Active window</div>
          <div className="form-row">
            <Field label="Start date" required>
              <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
            </Field>
            <Field label="End date (optional)">
              <Input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} min={startDate} />
            </Field>
          </div>
        </div>

        <Field label="Icon">
          <div className="icon-picker" role="radiogroup" aria-label="Habit icon">
            {HABIT_ICON_KEYS.map((key) => {
              const Ico = habitIcon(key);
              return (
                <button
                  key={key}
                  type="button"
                  className={`icon-option${icon === key ? ' icon-option--active' : ''}`}
                  onClick={() => setIcon(key)}
                  aria-pressed={icon === key}
                  aria-label={key}
                  title={key}
                >
                  <Ico size={18} />
                </button>
              );
            })}
          </div>
        </Field>

        <Field label="Color">
          <div className="color-picker" role="radiogroup" aria-label="Habit color">
            {HABIT_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                className={`color-option${color === c ? ' color-option--active' : ''}`}
                style={{ background: c }}
                onClick={() => setColor(c)}
                aria-pressed={color === c}
                aria-label={c}
              />
            ))}
          </div>
        </Field>
      </form>
    </Modal>
  );
}
