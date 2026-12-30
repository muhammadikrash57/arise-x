import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Link2, Plus, Trash2 } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { Field, Input, Select, TextArea } from '../ui/Form';
import { NeonButton } from '../ui/NeonButton';
import { IconButton } from '../ui/IconButton';
import { uid } from '../../utils/id';
import type { Goal, Habit, Priority, Task } from '../../types/models';

export interface GoalFormValue {
  title: string;
  description?: string;
  category: string;
  target: number | null;
  current: number;
  unit: string;
  targetDate: string | null;
  reminderEnabled: boolean;
  reminderDaysBefore: number;
  priority: Priority;
  color: string;
  linkedHabitIds: string[];
  linkedTaskIds: string[];
  milestones: { id: string; title: string }[];
}

interface GoalFormProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (input: GoalFormValue) => void;
  categories: string[];
  habits: Habit[];
  tasks: Task[];
  editing?: Goal | null;
}

export const GOAL_COLORS = ['#FF0011', '#FF1624', '#FF2F3C', '#00EEFF', '#8B5CF6', '#E83E8C'];

const PRIORITIES: Priority[] = ['low', 'medium', 'high', 'critical'];

export function GoalForm({ open, onClose, onSubmit, categories, habits, tasks, editing = null }: GoalFormProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Other');
  const [target, setTarget] = useState('');
  const [current, setCurrent] = useState('0');
  const [unit, setUnit] = useState('');
  const [targetDate, setTargetDate] = useState('');
  const [reminderEnabled, setReminderEnabled] = useState(true);
  const [reminderDaysBefore, setReminderDaysBefore] = useState(1);
  const [priority, setPriority] = useState<Priority>('medium');
  const [color, setColor] = useState('#8B5CF6');
  const [linkedHabitIds, setLinkedHabitIds] = useState<string[]>([]);
  const [linkedTaskIds, setLinkedTaskIds] = useState<string[]>([]);
  const [milestones, setMilestones] = useState<{ id: string; title: string }[]>([]);

  useEffect(() => {
    if (!open) return;
    setTitle(editing?.title ?? '');
    setDescription(editing?.description ?? '');
    setCategory(editing?.category ?? categories[0] ?? 'Other');
    setTarget(editing?.target !== null && editing?.target !== undefined && editing.target > 0 ? String(editing.target) : '');
    setCurrent(editing ? String(editing.current ?? 0) : '0');
    setUnit(editing?.unit ?? '');
    setTargetDate(editing?.targetDate ?? '');
    setReminderEnabled(editing?.reminderEnabled ?? true);
    setReminderDaysBefore(editing?.reminderDaysBefore ?? 1);
    setPriority(editing?.priority ?? 'medium');
    setColor(editing?.color ?? '#8B5CF6');
    setLinkedHabitIds(editing?.linkedHabitIds ?? []);
    setLinkedTaskIds(editing?.linkedTaskIds ?? []);
    setMilestones(
      editing ? editing.milestones.map((m) => ({ id: m.id, title: m.title })) : [{ id: uid(), title: '' }],
    );
  }, [open, editing, categories]);

  const toggleHabit = (id: string) =>
    setLinkedHabitIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  const toggleTask = (id: string) =>
    setLinkedTaskIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  const updateMilestone = (id: string, value: string) => {
    setMilestones((prev) => prev.map((m) => (m.id === id ? { ...m, title: value } : m)));
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const targetNum = Number(target);
    const hasTarget = target.trim().length > 0 && targetNum > 0;
    onSubmit({
      title: title.trim(),
      description: description.trim() || undefined,
      category: category || 'Other',
      target: hasTarget ? Math.floor(targetNum) : null,
      current: hasTarget ? Math.max(0, Math.min(Math.floor(targetNum), Number(current) || 0)) : 0,
      unit: unit.trim(),
      targetDate: targetDate || null,
      reminderEnabled,
      reminderDaysBefore,
      priority,
      color,
      linkedHabitIds,
      linkedTaskIds,
      milestones: milestones.filter((m) => m.title.trim().length > 0),
    });
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editing ? 'Edit goal' : 'New goal'}
      size="lg"
      footer={
        <>
          <NeonButton variant="ghost" onClick={onClose}>
            Cancel
          </NeonButton>
          <NeonButton type="submit" form="goal-form" disabled={!title.trim()}>
            {editing ? 'Save changes' : 'Create goal'}
          </NeonButton>
        </>
      }
    >
      <form id="goal-form" className="form" onSubmit={handleSubmit}>
        <Field label="Title" required>
          <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Learn Python" autoFocus maxLength={80} />
        </Field>
        <Field label="Description">
          <TextArea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Why does this goal matter?" rows={2} maxLength={300} />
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
          <Field label="Priority">
            <Select value={priority} onChange={(e) => setPriority(e.target.value as Priority)}>
              {PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {p[0]!.toUpperCase() + p.slice(1)}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Color">
            <div className="color-picker color-picker--sm" role="radiogroup" aria-label="Goal color">
              {GOAL_COLORS.map((c) => (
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
        </div>

        <div className="form-section">
          <div className="form-section-title">Progress target</div>
          <div className="form-row form-row--3">
            <Field label="Target amount" hint="Optional — leave empty for milestone-only goals.">
              <Input type="number" min={0} value={target} onChange={(e) => setTarget(e.target.value)} placeholder="e.g. 100" />
            </Field>
            <Field label="Unit">
              <Input value={unit} onChange={(e) => setUnit(e.target.value)} placeholder="hours, lessons, books…" maxLength={20} />
            </Field>
            <Field label="Current progress" hint="Automatically +1 per linked completion.">
              <Input type="number" min={0} value={current} onChange={(e) => setCurrent(e.target.value)} placeholder="0" />
            </Field>
          </div>
          <p className="field-hint">Example: target 100 · unit “hours” → “68 / 100 hours”. Completing linked habits and tasks adds +1 each.</p>
        </div>

        <div className="form-row">
          <Field label="Deadline">
            <Input type="date" value={targetDate} onChange={(e) => setTargetDate(e.target.value)} />
          </Field>
          <Field label="Deadline reminder">
            <Select
              value={reminderEnabled ? String(reminderDaysBefore) : 'off'}
              onChange={(e) => {
                const v = e.target.value;
                if (v === 'off') {
                  setReminderEnabled(false);
                } else {
                  setReminderEnabled(true);
                  setReminderDaysBefore(Number(v));
                }
              }}
            >
              <option value="off">No reminder</option>
              <option value="0">On the deadline day</option>
              <option value="1">1 day before</option>
              <option value="2">2 days before</option>
              <option value="3">3 days before</option>
              <option value="7">7 days before</option>
            </Select>
          </Field>
        </div>

        <div className="form-section">
          <div className="form-section-title">
            <Link2 size={13} /> Linked habits
          </div>
          {habits.length === 0 ? (
            <p className="field-hint">No habits yet — create one to link it here.</p>
          ) : (
            <div className="link-picker">
              {habits.map((h) => (
                <button
                  key={h.id}
                  type="button"
                  className={`link-chip${linkedHabitIds.includes(h.id) ? ' link-chip--active' : ''}`}
                  onClick={() => toggleHabit(h.id)}
                  aria-pressed={linkedHabitIds.includes(h.id)}
                >
                  {h.name}
                </button>
              ))}
            </div>
          )}
          <p className="field-hint">Each linked habit check-in adds +1 to goal progress.</p>
        </div>

        <div className="form-section">
          <div className="form-section-title">
            <Link2 size={13} /> Linked tasks
          </div>
          {tasks.length === 0 ? (
            <p className="field-hint">No tasks yet — create one to link it here.</p>
          ) : (
            <div className="link-picker">
              {tasks
                .filter((t) => t.status !== 'done')
                .slice(0, 40)
                .map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    className={`link-chip${linkedTaskIds.includes(t.id) ? ' link-chip--active' : ''}`}
                    onClick={() => toggleTask(t.id)}
                    aria-pressed={linkedTaskIds.includes(t.id)}
                  >
                    {t.title}
                  </button>
                ))}
            </div>
          )}
          <p className="field-hint">Each linked task completion adds +1 to goal progress.</p>
        </div>

        <div className="form-section">
          <div className="form-section-title">Milestones</div>
          {milestones.map((m) => (
            <div key={m.id} className="milestone-input-row">
              <Input
                value={m.title}
                onChange={(e) => updateMilestone(m.id, e.target.value)}
                placeholder="Milestone…"
                maxLength={120}
                aria-label="Milestone"
              />
              <IconButton
                label="Remove milestone"
                variant="danger"
                size="sm"
                onClick={() => setMilestones((prev) => prev.filter((x) => x.id !== m.id))}
                disabled={milestones.length <= 1}
              >
                <Trash2 size={15} />
              </IconButton>
            </div>
          ))}
          <NeonButton
            variant="ghost"
            size="sm"
            onClick={() => setMilestones((prev) => [...prev, { id: uid(), title: '' }])}
          >
            <Plus size={15} /> Add milestone
          </NeonButton>
        </div>
      </form>
    </Modal>
  );
}
