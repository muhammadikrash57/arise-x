import { useMemo, useState } from 'react';
import { CheckCircle2, ListTodo, Plus, Search, Sparkles } from 'lucide-react';
import { useApp } from '../data/AppStore';
import type { TaskInput } from '../data/AppStore';
import { useRewardToast } from '../hooks/useRewardToast';
import { useToast } from '../components/ui/Toast';
import { PageHeader } from '../components/layout/PageHeader';
import { NeonButton } from '../components/ui/NeonButton';
import { GlassCard } from '../components/ui/GlassCard';
import { ProgressRing } from '../components/ui/ProgressRing';
import { ProgressBar } from '../components/ui/ProgressBar';
import { EmptyState } from '../components/ui/EmptyState';
import { Input, Select } from '../components/ui/Form';
import { TaskCard } from '../components/tasks/TaskCard';
import { TaskForm } from '../components/tasks/TaskForm';
import type { TaskFormValue } from '../components/tasks/TaskForm';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { formatLong, todayKey } from '../utils/dates';
import { computeMission } from '../utils/mission';
import { taskXp, todayTaskScope } from '../utils/selectors';
import type { Priority, Task } from '../types/models';

type Tab = 'today' | 'upcoming' | 'all' | 'completed';
type SortKey = 'due' | 'priority' | 'difficulty' | 'xp' | 'created';

const PRIORITY_WEIGHT: Record<Priority, number> = { low: 1, medium: 2, high: 3, critical: 4 };
const DIFFICULTY_WEIGHT = { easy: 1, medium: 2, hard: 3, extreme: 4 } as const;

export function Tasks() {
  const {
    data,
    addTask,
    updateTask,
    deleteTask,
    duplicateTask,
    toggleTask,
    addCategory,
  } = useApp();
  const toast = useToast();
  const rewardToast = useRewardToast();

  const [tab, setTab] = useState<Tab>('today');
  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [sort, setSort] = useState<SortKey>('due');

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Task | null>(null);
  const [deleting, setDeleting] = useState<Task | null>(null);
  const [bursts, setBursts] = useState<Record<string, { xp: number; key: number }>>({});

  const today = todayKey();
  const tasks = data.tasks;

  const mission = useMemo(() => {
    const stats = computeMission({
      tasks,
      habits: data.habits,
      habitCompletions: data.habitCompletions,
      includeTasks: data.settings.missionIncludeTasks,
      includeHabits: data.settings.missionIncludeHabits,
      today,
    });
    return {
      ...stats,
      xpToday: data.dailyStats.find((s) => s.date === today)?.xpEarned ?? 0,
    };
  }, [tasks, data.habits, data.habitCompletions, data.dailyStats, data.settings, today]);

  const visible = useMemo(() => {
    let list: Task[];
    if (tab === 'today') {
      list = todayTaskScope(tasks, today);
    } else if (tab === 'upcoming') {
      list = tasks.filter((t) => t.dueDate !== null && t.dueDate > today && t.status !== 'done');
    } else if (tab === 'completed') {
      list = tasks.filter((t) => t.status === 'done');
    } else {
      list = tasks.filter((t) => t.status !== 'done');
    }

    const q = query.trim().toLowerCase();
    if (q) {
      list = list.filter((t) =>
        [t.title, t.description ?? '', t.notes ?? '', t.category].join(' ').toLowerCase().includes(q),
      );
    }
    if (categoryFilter !== 'all') list = list.filter((t) => t.category === categoryFilter);
    if (priorityFilter !== 'all') list = list.filter((t) => t.priority === priorityFilter);

    const sorted = [...list].sort((a, b) => {
      switch (sort) {
        case 'priority':
          return PRIORITY_WEIGHT[b.priority] - PRIORITY_WEIGHT[a.priority];
        case 'difficulty':
          return DIFFICULTY_WEIGHT[b.difficulty] - DIFFICULTY_WEIGHT[a.difficulty];
        case 'xp':
          return taskXp(b) - taskXp(a);
        case 'created':
          return b.createdAt.localeCompare(a.createdAt);
        default: {
          const da = a.dueDate ?? '9999-12-31';
          const db = b.dueDate ?? '9999-12-31';
          if (da !== db) return da.localeCompare(db);
          return (a.dueTime ?? '').localeCompare(b.dueTime ?? '');
        }
      }
    });

    if (tab === 'today') {
      // Unfinished first, then completed.
      return [...sorted.filter((t) => t.status !== 'done'), ...sorted.filter((t) => t.status === 'done')];
    }
    return sorted;
  }, [tasks, tab, query, categoryFilter, priorityFilter, sort, today]);

  const handleToggle = (id: string) => {
    const task = tasks.find((t) => t.id === id);
    const reward = toggleTask(id);
    if (task && task.status !== 'done' && reward) {
      setBursts((prev) => ({ ...prev, [id]: { xp: reward.xp, key: (prev[id]?.key ?? 0) + 1 } }));
      rewardToast(reward, 'Task completed');
      toast.success(`"${task.title}" is done`, `+${reward.xp} XP earned.`);
    } else {
      toast.info('Task reopened');
    }
  };

  const handleDuplicate = (task: Task) => {
    duplicateTask(task.id);
    toast.success('Task duplicated', `"${task.title}" copied as a new task.`);
  };

  const handleDelete = () => {
    if (!deleting) return;
    deleteTask(deleting.id);
    toast.success('Task deleted', `"${deleting.title}" was removed.`);
    setDeleting(null);
  };

  const handleSubmit = (v: TaskFormValue) => {
    const input: TaskInput = v;
    if (editing) {
      updateTask(editing.id, input);
      toast.success('Task updated', `"${input.title}" saved.`);
    } else {
      if (!data.categories.includes(v.category)) addCategory(v.category);
      addTask(input);
      toast.success('Task created', `"${input.title}" added to your missions.`);
    }
    setEditing(null);
  };

  const openCreate = () => {
    setEditing(null);
    setFormOpen(true);
  };

  const openEdit = (task: Task) => {
    setEditing(task);
    setFormOpen(true);
  };

  const tabs: { key: Tab; label: string }[] = [
    { key: 'today', label: 'Today' },
    { key: 'upcoming', label: 'Upcoming' },
    { key: 'all', label: 'All' },
    { key: 'completed', label: 'Completed' },
  ];

  const emptyCopy =
    tab === 'today'
      ? { title: 'No missions assigned.', desc: 'Your day is clear. Add a mission to get moving.' }
      : tab === 'upcoming'
        ? { title: 'Nothing scheduled.', desc: 'No upcoming missions on the horizon.' }
        : tab === 'completed'
          ? { title: 'No completed missions yet.', desc: 'Finish a task and it will show up here.' }
          : { title: 'No missions assigned.', desc: 'Create your first mission to start earning XP.' };

  return (
    <>
      <PageHeader
        title="Today's Tasks"
        subtitle={formatLong(today)}
        actions={
          <NeonButton onClick={openCreate}>
            <Plus size={16} /> New task
          </NeonButton>
        }
      />

      <GlassCard className={`mission-card${mission.pct >= 100 && mission.total > 0 ? ' mission-card--complete' : ''}`}>
        <div className="mission-main">
          <div className="mission-ring">
            <ProgressRing value={mission.pct} size={132} stroke={11}>
              <span className="mission-ring-value">{Math.round(mission.pct)}%</span>
              <span className="mission-ring-label">Complete</span>
            </ProgressRing>
          </div>
          <div className="mission-copy">
            <h2 className="mission-title">
              <Sparkles size={18} /> Today's Mission
            </h2>
            <p className="mission-subtitle">Progress is built one mission at a time.</p>
            <div className="mission-stats">
              <div className="mission-stat">
                <span className="mission-stat-value">
                  {mission.completed} / {mission.total}
                </span>
                <span className="mission-stat-label">Completed</span>
              </div>
              <div className="mission-stat">
                <span className="mission-stat-value">{mission.taskDone}/{mission.taskTotal}</span>
                <span className="mission-stat-label">Tasks</span>
              </div>
              <div className="mission-stat">
                <span className="mission-stat-value">{mission.habitDone}/{mission.habitTotal}</span>
                <span className="mission-stat-label">Habits</span>
              </div>
              <div className="mission-stat">
                <span className="mission-stat-value">+{mission.xpToday}</span>
                <span className="mission-stat-label">XP today</span>
              </div>
            </div>
          </div>
        </div>
        <div className="mission-progress">
          <ProgressBar value={mission.pct} showLabel />
        </div>
      </GlassCard>

      <div className="task-toolbar">
        <div className="tabs" role="tablist" aria-label="Task views">
          {tabs.map((t) => (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={tab === t.key}
              className={`tab${tab === t.key ? ' tab--active' : ''}`}
              onClick={() => setTab(t.key)}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="task-filters">
          <div className="search-box">
            <Search size={15} />
            <Input
              type="search"
              placeholder="Search missions…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Search tasks"
            />
          </div>
          <Select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} aria-label="Filter by category">
            <option value="all">All categories</option>
            {data.categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </Select>
          <Select value={priorityFilter} onChange={(e) => setPriorityFilter(e.target.value)} aria-label="Filter by priority">
            <option value="all">All priorities</option>
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
            <option value="critical">Critical</option>
          </Select>
          <Select value={sort} onChange={(e) => setSort(e.target.value as SortKey)} aria-label="Sort tasks">
            <option value="due">Sort: due date</option>
            <option value="priority">Sort: priority</option>
            <option value="difficulty">Sort: difficulty</option>
            <option value="xp">Sort: XP reward</option>
            <option value="created">Sort: newest</option>
          </Select>
        </div>
      </div>

      {visible.length === 0 ? (
        <GlassCard>
          <EmptyState
            icon={ListTodo}
            title={emptyCopy.title}
            description={emptyCopy.desc}
            action={
              <NeonButton onClick={openCreate}>
                <Plus size={16} /> Create task
              </NeonButton>
            }
          />
        </GlassCard>
      ) : (
        <div className="task-list">
          {visible.map((task) => (
            <TaskCard
              key={task.id}
              task={task}
              onToggle={handleToggle}
              onEdit={openEdit}
              onDelete={setDeleting}
              onDuplicate={handleDuplicate}
              burst={bursts[task.id] ?? null}
            />
          ))}
        </div>
      )}

      {visible.length > 0 && tab !== 'completed' && (
        <div className="task-list-foot">
          <span className="task-list-count">
            <CheckCircle2 size={14} /> {visible.filter((t) => t.status === 'done').length} of{' '}
            {visible.length} completed
          </span>
        </div>
      )}

      <TaskForm
        open={formOpen}
        onClose={() => {
          setFormOpen(false);
          setEditing(null);
        }}
        onSubmit={handleSubmit}
        categories={data.categories}
        editing={editing}
        defaultDueDate={today}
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
