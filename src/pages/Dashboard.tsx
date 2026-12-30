import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CalendarDays,
  Flame,
  ListTodo,
  Repeat,
  Target,
  TrendingUp,
  Zap,
} from 'lucide-react';
import { addDays } from '../utils/dates';
import { useApp } from '../data/AppStore';
import { useRewardToast } from '../hooks/useRewardToast';
import { useToast } from '../components/ui/Toast';
import { GlassCard } from '../components/ui/GlassCard';
import { StatCard } from '../components/ui/StatCard';
import { ProgressRing } from '../components/ui/ProgressRing';
import { ProgressBar } from '../components/ui/ProgressBar';
import { EmptyState } from '../components/ui/EmptyState';
import { TaskCard } from '../components/tasks/TaskCard';
import { BarChart } from '../components/charts/BarChart';
import { habitColor, habitIcon } from '../components/habits/habitMeta';
import { formatLong, greeting, todayKey, weekdayLetter } from '../utils/dates';
import { levelFromXp, levelTitle } from '../utils/xp';
import { isScheduledOn } from '../utils/habitSchedule';
import {
  computeStats,
  goalProgress,
  habitActivity,
  todayCompletion,
  completionSeries,
} from '../utils/selectors';
import type { Task } from '../types/models';

export function Dashboard() {
  const { data, toggleTask, toggleHabitCompletion } = useApp();
  const toast = useToast();
  const rewardToast = useRewardToast();

  const today = todayKey();
  const stats = computeStats(data);
  const level = levelFromXp(data.user.xp);
  const completion = todayCompletion(
    data.settings.missionIncludeTasks ? data.tasks : [],
    today,
  );
  const weekly = completionSeries(data.tasks, 7);

  // Habit progress: last 7 days of scheduled habits vs completed.
  const habitWeek = (() => {
    const doneByDay = new Map<string, Set<string>>();
    for (const c of data.habitCompletions) {
      if (!doneByDay.has(c.date)) doneByDay.set(c.date, new Set());
      doneByDay.get(c.date)!.add(c.habitId);
    }
    const days: { date: string; pct: number; done: number; total: number }[] = [];
    for (let i = 6; i >= 0; i--) {
      const date = addDays(today, -i);
      const scheduled = data.habits.filter((h) => !h.paused && h.schedule.type !== 'weekly' && isScheduledOn(h, date));
      const done = scheduled.filter((h) => doneByDay.get(date)?.has(h.id)).length;
      days.push({ date, done, total: scheduled.length, pct: scheduled.length > 0 ? (done / scheduled.length) * 100 : 0 });
    }
    return days;
  })();
  const todayHabitDone = data.habitCompletions.filter((c) => {
    if (c.date !== today) return false;
    const h = data.habits.find((x) => x.id === c.habitId);
    return !!h && !h.paused && h.schedule.type !== 'weekly' && isScheduledOn(h, today);
  }).length;
  const todayHabitTotal = data.habits.filter((h) => !h.paused && h.schedule.type !== 'weekly' && isScheduledOn(h, today)).length;

  const firstName = data.user.name.trim() || 'operative';
  const scoped = data.tasks
    .filter((t) => t.dueDate === today || (t.dueDate !== null && t.dueDate < today && t.status !== 'done'))
    .sort((a, b) => (a.status === 'done' ? 1 : 0) - (b.status === 'done' ? 1 : 0) || (a.dueTime ?? '').localeCompare(b.dueTime ?? ''))
    .slice(0, 5);
  const habits = habitActivity(data.habits, data.habitCompletions).slice(0, 4);
  const goals = data.goals
    .filter((g) => g.status === 'active')
    .sort((a, b) => (a.targetDate ?? '9999-12-31').localeCompare(b.targetDate ?? '9999-12-31'))
    .slice(0, 3);

  const handleTaskToggle = (id: string) => {
    const task = data.tasks.find((t) => t.id === id);
    const reward = toggleTask(id);
    if (task && task.status !== 'done' && reward) {
      rewardToast(reward, 'Task completed');
    } else if (task) {
      toast.info('Task reopened');
    }
  };

  const handleHabitToggle = (habitId: string, date: string) => {
    const reward = toggleHabitCompletion(habitId, date);
    if (reward) rewardToast(reward, 'Habit logged');
    else toast.info('Check-in removed');
  };

  return (
    <>
      <header className="hero">
        <div>
          <h1 className="hero-greeting">
            {greeting()}, {firstName}
          </h1>
          <p className="hero-date">
            <CalendarDays size={14} /> {formatLong(today)}
          </p>
        </div>
        <div className="hero-chips">
          <span className={`chip${stats.currentStreak > 0 ? ' chip--hot' : ''}`}>
            <Flame size={15} /> {stats.currentStreak}-day streak
          </span>
          <span className="chip chip--violet">
            <Zap size={15} /> {levelTitle(level.level).title} · Level {level.level}
          </span>
        </div>
      </header>

      <div className="stat-grid">
        <StatCard
          icon={Flame}
          label="Current streak"
          value={`${stats.currentStreak} days`}
          sub={`Best: ${stats.bestStreak}`}
          color="var(--accent-soft)"
        />
        <StatCard
          icon={TrendingUp}
          label="Daily completion"
          value={`${Math.round(completion.pct)}%`}
          sub={`${completion.done} of ${completion.total} tasks`}
          color="var(--cyan)"
        />
        <StatCard icon={Zap} label="Total XP" value={data.user.xp.toLocaleString()} sub="Lifetime earnings" color="var(--violet-soft)" />
        <div className="stat-card stat-card--level">
          <div className="stat-level-head">
            <span className="stat-label">Level {level.level}</span>
            <span className="stat-sub">
              {level.current}/{level.needed} XP to level {level.level + 1}
            </span>
          </div>
          <ProgressBar value={(level.current / level.needed) * 100} color="var(--cyan)" />
        </div>
      </div>

      <div className="dash-grid">
        <GlassCard hover className="dash-panel">
          <div className="panel-head">
            <h2 className="panel-title">
              <ListTodo size={16} /> Today's Tasks
            </h2>
            <Link to="/tasks" className="panel-link">
              View all <ArrowRight size={13} />
            </Link>
          </div>
          {scoped.length === 0 ? (
            <EmptyState
              icon={ListTodo}
              title="No missions assigned."
              description="Your day is wide open."
            />
          ) : (
            <div className="dash-task-list">
              {scoped.map((task: Task) => (
                <TaskCard
                  key={task.id}
                  task={task}
                  compact
                  onToggle={handleTaskToggle}
                  onEdit={() => undefined}
                  onDelete={() => undefined}
                  onDuplicate={() => undefined}
                />
              ))}
            </div>
          )}
        </GlassCard>

        <GlassCard hover className="dash-panel">
          <div className="panel-head">
            <h2 className="panel-title">
              <Repeat size={16} /> Today's Habits
            </h2>
            <Link to="/habits" className="panel-link">
              View all <ArrowRight size={13} />
            </Link>
          </div>
          <div className="dash-habit-summary">
            <span className="dash-habit-summary-count">
              {todayHabitDone}/{todayHabitTotal} today
            </span>
            <span className={`chip${todayHabitTotal > 0 && todayHabitDone >= todayHabitTotal ? ' chip--hot' : ''}`}>
              <Repeat size={13} />
              {todayHabitTotal > 0 && todayHabitDone >= todayHabitTotal
                ? 'All habits done'
                : `${todayHabitTotal - todayHabitDone} habit${todayHabitTotal - todayHabitDone === 1 ? '' : 's'} left`}
            </span>
          </div>
          <div className="dash-habit-chart">
            <BarChart
              data={habitWeek.map((d) => ({ label: weekdayLetter(d.date), value: Math.round(d.pct), sub: `${d.done}/${d.total}` }))}
              color="var(--cyan)"
              height={110}
            />
          </div>
          {habits.length === 0 ? (
            <EmptyState icon={Repeat} title="No habits yet" description="Small daily rituals compound." />
          ) : (
            <div className="dash-habit-list">
              {habits.map(({ habit, week }) => {
                const Icon = habitIcon(habit.icon);
                const color = habitColor(habit.color);
                return (
                  <button
                    key={habit.id}
                    type="button"
                    className={`dash-habit-row${habit.paused ? ' dash-habit-row--paused' : ''}`}
                    onClick={() => handleHabitToggle(habit.id, today)}
                  >
                    <span className="dash-habit-icon" style={{ color, borderColor: `${color}55` }}>
                      <Icon size={15} />
                    </span>
                    <span className="dash-habit-name">{habit.name}</span>
                    <span className="dash-habit-week">
                      {week.map((d, i) => (
                        <span
                          key={i}
                          className={`dash-week-dot${d.done ? ' dash-week-dot--done' : ''}`}
                          title={`${weekdayLetter(d.date)} — ${d.done ? 'done' : 'missed'}`}
                        />
                      ))}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </GlassCard>

        <GlassCard hover className="dash-panel">
          <div className="panel-head">
            <h2 className="panel-title">
              <TrendingUp size={16} /> Weekly Progress
            </h2>
            <span className="panel-sub">Task completion</span>
          </div>
          <BarChart
            data={weekly.map((d) => ({ label: weekdayLetter(d.date), value: Math.round(d.pct), sub: `${d.done}/${d.total}` }))}
            color="var(--accent)"
            height={150}
          />
        </GlassCard>

        <GlassCard hover className="dash-panel">
          <div className="panel-head">
            <h2 className="panel-title">
              <Target size={16} /> Goals
            </h2>
            <Link to="/goals" className="panel-link">
              View all <ArrowRight size={13} />
            </Link>
          </div>
          {goals.length === 0 ? (
            <EmptyState icon={Target} title="No active goals" description="Set a goal to chase something big." />
          ) : (
            <div className="dash-goal-list">
              {goals.map((goal) => {
                const pct = goalProgress(goal) * 100;
                return (
                  <div key={goal.id} className="dash-goal-row">
                    <div className="dash-goal-title-row">
                      <span className="dash-goal-title">{goal.title}</span>
                      <span className="dash-goal-pct">{Math.round(pct)}%</span>
                    </div>
                    <ProgressBar value={pct} size="sm" color="var(--violet)" />
                  </div>
                );
              })}
            </div>
          )}
        </GlassCard>
      </div>

      <GlassCard className="dash-ring-panel">
        <ProgressRing value={completion.pct} size={140} stroke={12}>
          <span className="mission-ring-value">{Math.round(completion.pct)}%</span>
          <span className="mission-ring-label">Today</span>
        </ProgressRing>
        <div className="dash-ring-copy">
          <h2 className="panel-title">Daily Completion</h2>
          <p className="dash-ring-text">
            {completion.done} of {completion.total} scheduled tasks completed today.
            {stats.tasksTotalToday === 0
              ? ' Add a mission to start building momentum.'
              : completion.pct >= 100
                ? ' Flawless execution — the mission is complete.'
                : ' Keep going — every task compounds.'}
          </p>
          <Link to="/tasks" className="btn btn--primary btn--sm">
            Open Today's Tasks <ArrowRight size={14} />
          </Link>
        </div>
      </GlassCard>
    </>
  );
}
