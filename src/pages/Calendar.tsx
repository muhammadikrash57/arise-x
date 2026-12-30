import { useMemo, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { useApp } from '../data/AppStore';
import { useRewardToast } from '../hooks/useRewardToast';
import { useToast } from '../components/ui/Toast';
import { PageHeader } from '../components/layout/PageHeader';
import { GlassCard } from '../components/ui/GlassCard';
import { NeonButton } from '../components/ui/NeonButton';
import { TaskCard } from '../components/tasks/TaskCard';
import { TaskForm } from '../components/tasks/TaskForm';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { CalendarGrid, addMonth, dayStatus, monthRange } from '../components/calendar/CalendarGrid';
import { addDays, formatLong, todayKey } from '../utils/dates';
import { isScheduledOn } from '../utils/habitSchedule';
import type { Task } from '../types/models';

export function Calendar() {
  const { data, toggleTask, updateTask, deleteTask, duplicateTask, addTask, addCategory } = useApp();
  const toast = useToast();
  const rewardToast = useRewardToast();

  const today = todayKey();
  const [year, setYear] = useState(() => new Date().getFullYear());
  const [month, setMonth] = useState(() => new Date().getMonth());
  const [selected, setSelected] = useState<string>(today);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Task | null>(null);
  const [deleting, setDeleting] = useState<Task | null>(null);

  const info = useMemo(() => {
    const map: Record<
      string,
      { date: string; taskCount: number; tasksDone: number; habitsDone: number; habitsScheduled: number; focusMinutes: number }
    > = {};
    const entryFor = (date: string) =>
      (map[date] ??= { date, taskCount: 0, tasksDone: 0, habitsDone: 0, habitsScheduled: 0, focusMinutes: 0 });
    for (const t of data.tasks) {
      if (!t.dueDate) continue;
      const entry = entryFor(t.dueDate);
      entry.taskCount += 1;
      if (t.status === 'done') entry.tasksDone += 1;
    }
    for (const h of data.habits) {
      if (h.paused || h.schedule.type === 'weekly') continue;
      for (let i = -90; i <= 0; i++) {
        const date = addDays(today, i);
        if (isScheduledOn(h, date)) entryFor(date).habitsScheduled += 1;
      }
    }
    for (const c of data.habitCompletions) {
      entryFor(c.date).habitsDone += 1;
    }
    for (const s of data.focusSessions) {
      if (!s.completed) continue;
      const date = s.startedAt.slice(0, 10);
      entryFor(date).focusMinutes += s.durationMinutes;
    }
    return map;
  }, [data.tasks, data.habits, data.habitCompletions, data.focusSessions, today]);

  const dayTasks = useMemo(
    () =>
      data.tasks
        .filter((t) => t.dueDate === selected)
        .sort((a, b) => (a.status === 'done' ? 1 : 0) - (b.status === 'done' ? 1 : 0) || (a.dueTime ?? '').localeCompare(b.dueTime ?? '')),
    [data.tasks, selected],
  );

  const dayHabits = useMemo(() => {
    const doneSet = new Set(data.habitCompletions.filter((c) => c.date === selected).map((c) => c.habitId));
    return data.habits.filter((h) => !h.paused).map((h) => ({ habit: h, done: doneSet.has(h.id) }));
  }, [data.habits, data.habitCompletions, selected]);

  const dayFocus = data.focusSessions
    .filter((s) => s.completed && s.startedAt.slice(0, 10) === selected)
    .reduce((sum, s) => sum + s.durationMinutes, 0);

  // Scheduled habits for the selected date — computed directly so future dates
  // (outside the bounded info map) still count their obligations.
  const habitScheduledCount = data.habits.filter(
    (h) => !h.paused && h.schedule.type !== 'weekly' && isScheduledOn(h, selected),
  ).length;

  const daySummary = useMemo(() => {
    const d = info[selected];
    const expected = (d?.taskCount ?? 0) + habitScheduledCount;
    const habitDone = Math.min(habitScheduledCount, d?.habitsDone ?? 0);
    const done = Math.min(expected, (d?.tasksDone ?? 0) + habitDone);
    return {
      status: dayStatus(d, selected),
      taskDone: d?.tasksDone ?? 0,
      taskTotal: d?.taskCount ?? 0,
      habitDone,
      habitScheduled: habitScheduledCount,
      pct: expected > 0 ? Math.round((done / expected) * 100) : 0,
      xp: data.dailyStats.find((s) => s.date === selected)?.xpEarned ?? 0,
      focus: dayFocus,
    };
  }, [info, selected, data.dailyStats, dayFocus, habitScheduledCount]);

  const range = monthRange(year, month);
  const isSelectedInMonth = selected >= range.start && selected <= range.end;

  const handleToggle = (id: string) => {
    const task = data.tasks.find((t) => t.id === id);
    const reward = toggleTask(id);
    if (task && task.status !== 'done' && reward) rewardToast(reward, 'Task completed');
    else if (task) toast.info('Task reopened');
  };

  const handleDelete = () => {
    if (!deleting) return;
    deleteTask(deleting.id);
    toast.success('Task deleted', `"${deleting.title}" was removed.`);
    setDeleting(null);
  };

  return (
    <>
      <PageHeader
        title="Calendar"
        subtitle="Every mission, ritual and session on the timeline."
        actions={
          <div className="page-actions-inline">
            <NeonButton variant="ghost" onClick={() => setSelected(today)}>
              Today
            </NeonButton>
            <NeonButton onClick={() => setFormOpen(true)}>
              <Plus size={16} /> New task
            </NeonButton>
          </div>
        }
      />

      <div className="calendar-layout">
        <GlassCard className="calendar-panel">
          <div className="calendar-head">
            <button
              type="button"
              className="icon-btn icon-btn--ghost icon-btn--md"
              onClick={() => {
                const { year: y, month: m } = addMonth(year, month, -1);
                setYear(y);
                setMonth(m);
              }}
              aria-label="Previous month"
            >
              <ChevronLeft size={18} />
            </button>
            <h2 className="calendar-month">
              {new Date(year, month, 1).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}
            </h2>
            <button
              type="button"
              className="icon-btn icon-btn--ghost icon-btn--md"
              onClick={() => {
                const { year: y, month: m } = addMonth(year, month, 1);
                setYear(y);
                setMonth(m);
              }}
              aria-label="Next month"
            >
              <ChevronRight size={18} />
            </button>
          </div>

          <CalendarGrid year={year} month={month} info={info} selected={selected} onSelect={setSelected} weekStartsOn={data.settings.weekStartsOn} />

          <div className="calendar-legend">
            <span className="legend-item">
              <span className="legend-swatch legend-swatch--completed" /> Completed
            </span>
            <span className="legend-item">
              <span className="legend-swatch legend-swatch--partial" /> Partial
            </span>
            <span className="legend-item">
              <span className="legend-swatch legend-swatch--missed" /> Missed
            </span>
            <span className="legend-item">
              <span className="legend-swatch legend-swatch--none" /> No data
            </span>
          </div>
        </GlassCard>

        <GlassCard className="calendar-day-panel">
          <div className="day-panel-head">
            <h3 className="day-panel-title">
              <CalendarDays size={15} /> {formatLong(selected)}
            </h3>
            <NeonButton size="sm" variant="ghost" onClick={() => setFormOpen(true)}>
              <Plus size={14} /> Add task
            </NeonButton>
          </div>

          <div className={`day-status-banner day-status-banner--${daySummary.status}`}>
            <span className="day-status-label">
              {daySummary.status === 'completed'
                ? 'Completed'
                : daySummary.status === 'partial'
                  ? 'Partially completed'
                  : daySummary.status === 'missed'
                    ? 'Missed'
                    : 'No data'}
            </span>
            <span className="day-status-pct">{daySummary.pct}%</span>
          </div>
          <div className="day-summary-grid">
            <div className="day-summary-stat">
              <span className="day-summary-value">
                {daySummary.taskDone}/{daySummary.taskTotal}
              </span>
              <span className="day-summary-label">Tasks</span>
            </div>
            <div className="day-summary-stat">
              <span className="day-summary-value">
                {Math.min(daySummary.habitScheduled, daySummary.habitDone)}/{daySummary.habitScheduled}
              </span>
              <span className="day-summary-label">Habits</span>
            </div>
            <div className="day-summary-stat">
              <span className="day-summary-value">+{daySummary.xp}</span>
              <span className="day-summary-label">XP</span>
            </div>
            <div className="day-summary-stat">
              <span className="day-summary-value">{daySummary.focus}m</span>
              <span className="day-summary-label">Focus</span>
            </div>
          </div>

          <div className="day-section">
            <h4 className="day-section-title">Missions ({dayTasks.length})</h4>
            {dayTasks.length === 0 ? (
              <p className="day-empty">No missions scheduled for this day.</p>
            ) : (
              <div className="day-task-list">
                {dayTasks.map((task) => (
                  <TaskCard
                    key={task.id}
                    task={task}
                    compact
                    onToggle={handleToggle}
                    onEdit={setEditing}
                    onDelete={setDeleting}
                    onDuplicate={(t) => {
                      duplicateTask(t.id);
                      toast.success('Task duplicated');
                    }}
                  />
                ))}
              </div>
            )}
          </div>

          <div className="day-section">
            <h4 className="day-section-title">
              Habits ({daySummary.habitDone}/{daySummary.habitScheduled} scheduled)
            </h4>
            {dayHabits.length === 0 ? (
              <p className="day-empty">No habits tracked.</p>
            ) : (
              <div className="day-habit-list">
                {dayHabits.map(({ habit, done }) => (
                  <span key={habit.id} className={`day-habit-chip${done ? ' day-habit-chip--done' : ''}`}>
                    {habit.name} {done ? '✓' : '—'}
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="day-section">
            <h4 className="day-section-title">Focus</h4>
            <p className="day-focus">
              {dayFocus > 0 ? `${dayFocus} minutes of deep focus logged.` : 'No focus sessions on this day.'}
            </p>
          </div>
        </GlassCard>
      </div>

      <TaskForm
        open={formOpen}
        onClose={() => {
          setFormOpen(false);
          setEditing(null);
        }}
        onSubmit={(v) => {
          if (editing) {
            updateTask(editing.id, v);
            toast.success('Task updated', `"${v.title}" saved.`);
          } else {
            if (!data.categories.includes(v.category)) addCategory(v.category);
            addTask(v);
            toast.success('Task created', `"${v.title}" scheduled for ${formatLong(v.dueDate ?? today)}.`);
          }
          setEditing(null);
        }}
        categories={data.categories}
        editing={editing}
        defaultDueDate={isSelectedInMonth ? selected : today}
      />

      <ConfirmDialog
        open={deleting !== null}
        title="Delete task"
        message={`Delete "${deleting?.title}"? This cannot be undone.`}
        confirmLabel="Delete"
        onConfirm={handleDelete}
        onCancel={() => setDeleting(null)}
      />
    </>
  );
}
