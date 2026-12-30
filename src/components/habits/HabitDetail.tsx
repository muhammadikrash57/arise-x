import { useMemo } from 'react';
import {
  CalendarCheck2,
  Check,
  Crown,
  Flame,
  Repeat,
  Target as TargetIcon,
  TrendingUp,
  Zap,
} from 'lucide-react';
import { Modal } from '../ui/Modal';
import { StatCard } from '../ui/StatCard';
import { BarChart } from '../charts/BarChart';
import { habitColor, habitIcon } from './habitMeta';
import { Badge } from '../ui/Badge';
import { addDays, startOfWeek, todayKey } from '../../utils/dates';
import {
  bestStreak,
  completionRate,
  consistency,
  currentStreak,
  heatmapMonth,
  isScheduledOn,
  scheduledDates,
  scheduleLabel,
} from '../../utils/habitSchedule';
import { habitXp } from '../../utils/selectors';
import type { Habit, HabitCompletion } from '../../types/models';

interface HabitDetailProps {
  habit: Habit;
  completions: HabitCompletion[];
  onClose: () => void;
}

const MONTH_LABELS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function HabitDetail({ habit, completions, onClose }: HabitDetailProps) {
  const today = todayKey();
  const Icon = habitIcon(habit.icon);
  const color = habitColor(habit.color);
  const doneDates = useMemo(
    () => new Set(completions.filter((c) => c.habitId === habit.id).map((c) => c.date)),
    [completions, habit.id],
  );

  const stats = useMemo(
    () => ({
      streak: currentStreak(habit, completions, today),
      best: bestStreak(habit, completions),
      total: completions.filter((c) => c.habitId === habit.id).length,
      rate: completionRate(habit, completions, today),
      weekly: consistency(habit, completions, today, 7),
      monthly: consistency(habit, completions, today, 30),
    }),
    [habit, completions, today],
  );

  const weeklyChart = useMemo(() => {
    const start = startOfWeek(addDays(today, -(7 * 7)));
    const buckets: { label: string; value: number; sub: string }[] = [];
    let cursor = start;
    while (cursor <= today) {
      const end = addDays(cursor, 6);
      const scheduled = scheduledDates(habit, cursor, end);
      const done = scheduled.filter((d) => doneDates.has(d)).length;
      const target = habit.schedule.type === 'weekly' ? habit.weeklyTarget : scheduled.length;
      buckets.push({
        label: `${cursor.slice(8)}/${cursor.slice(5, 7)}`,
        value: done,
        sub: `${target}`,
      });
      cursor = addDays(cursor, 7);
    }
    return buckets;
  }, [habit, doneDates, today]);

  const monthlyChart = useMemo(() => {
    const now = new Date();
    const buckets: { label: string; value: number; sub: string }[] = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const y = d.getFullYear();
      const m = d.getMonth();
      const from = `${y}-${String(m + 1).padStart(2, '0')}-01`;
      const lastDay = new Date(y, m + 1, 0).getDate();
      const to = `${y}-${String(m + 1).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
      const scheduled = scheduledDates(habit, from, to);
      const done = scheduled.filter((dd) => doneDates.has(dd)).length;
      buckets.push({ label: MONTH_LABELS[m] ?? '', value: done, sub: `${scheduled.length}` });
    }
    return buckets;
  }, [habit, doneDates]);

  const now = new Date();
  const heatmap = useMemo(
    () => heatmapMonth(habit, completions, now.getFullYear(), now.getMonth(), today),
    [habit, completions, today, now.getFullYear(), now.getMonth()],
  );
  const scheduledThisMonth = heatmap.filter((c) => c && c.state !== 'future' && c.state !== 'off').length;
  const doneThisMonth = heatmap.filter((c) => c && c.state === 'done').length;
  const missedThisMonth = heatmap.filter((c) => c && c.state === 'missed').length;

  return (
    <Modal open onClose={onClose} title={habit.name} size="lg">
      <div className="habit-detail">
        <div className="habit-detail-head">
          <div className="habit-icon" style={{ color, borderColor: `${color}66`, boxShadow: `0 0 22px ${color}44` }}>
            <Icon size={24} strokeWidth={1.8} />
          </div>
          <div className="habit-detail-head-main">
            <div className="habit-detail-title-row">
              <span className="habit-detail-title">{habit.name}</span>
              <Badge tone={habit.paused ? 'dim' : 'green'}>{habit.paused ? 'Paused' : 'Active'}</Badge>
            </div>
            {habit.description && <span className="habit-detail-desc">{habit.description}</span>}
            <div className="habit-meta">
              <Badge tone="violet">{habit.category}</Badge>
              <span className="habit-target">
                <TargetIcon size={12} /> {habit.target.toLocaleString()} {habit.unit}
              </span>
              <span className="habit-schedule">
                <Repeat size={12} /> {scheduleLabel(habit)}
              </span>
              <span className="habit-xp">
                <Zap size={12} /> {habitXp(habit)} XP
              </span>
            </div>
          </div>
        </div>

        <div className="stat-grid habit-detail-stats">
          <StatCard icon={Flame} label="Current streak" value={`${stats.streak}${habit.schedule.type === 'weekly' ? 'w' : 'd'}`} sub={habit.schedule.type === 'weekly' ? 'Weeks' : 'Days'} color="var(--accent-soft)" />
          <StatCard icon={Crown} label="Best streak" value={`${stats.best}${habit.schedule.type === 'weekly' ? 'w' : 'd'}`} sub="All time" color="var(--warning)" />
          <StatCard icon={CalendarCheck2} label="Total completions" value={stats.total} sub="Check-ins" color="var(--cyan)" />
          <StatCard icon={TrendingUp} label="Completion rate" value={`${Math.round(stats.rate)}%`} sub="Since start" color="var(--violet-soft)" />
          <StatCard icon={TrendingUp} label="7-day consistency" value={`${Math.round(stats.weekly)}%`} sub="Last week" color="var(--cyan)" />
          <StatCard icon={TrendingUp} label="30-day consistency" value={`${Math.round(stats.monthly)}%`} sub="Last month" color="var(--violet-soft)" />
        </div>

        <div className="habit-detail-charts">
          <div className="habit-detail-chart">
            <div className="panel-head">
              <h3 className="panel-title">Weekly</h3>
              <span className="panel-sub">Completed / scheduled</span>
            </div>
            <BarChart data={weeklyChart} color="var(--accent)" height={140} showValues />
          </div>
          <div className="habit-detail-chart">
            <div className="panel-head">
              <h3 className="panel-title">Monthly</h3>
              <span className="panel-sub">Completed / scheduled</span>
            </div>
            <BarChart data={monthlyChart} color="var(--violet)" height={140} showValues />
          </div>
        </div>

        <div className="habit-heatmap">
          <div className="panel-head">
            <h3 className="panel-title">Calendar heatmap</h3>
            <span className="panel-sub">
              {doneThisMonth} done · {missedThisMonth} missed · {scheduledThisMonth} scheduled
            </span>
          </div>
          <div className="heatmap-grid">
            {['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map((w) => (
              <span key={w} className="heatmap-weekday">
                {w}
              </span>
            ))}
            {heatmap.map((cell, i) => {
              if (!cell) return <span key={i} className="heatmap-cell heatmap-cell--off" />;
              return (
                <span
                  key={i}
                  className={`heatmap-cell heatmap-cell--${cell.state}${cell.date === today ? ' heatmap-cell--today' : ''}`}
                  title={`${cell.date} — ${cell.state}`}
                />
              );
            })}
          </div>
          <div className="heatmap-legend">
            <span className="legend-item">
              <span className="heatmap-cell heatmap-cell--done" /> Done
            </span>
            <span className="legend-item">
              <span className="heatmap-cell heatmap-cell--missed" /> Missed
            </span>
            <span className="legend-item">
              <span className="heatmap-cell heatmap-cell--pending" /> Pending
            </span>
            <span className="legend-item">
              <span className="heatmap-cell heatmap-cell--off" /> Not scheduled
            </span>
          </div>
        </div>

        {!habit.paused && isScheduledOn(habit, today) && (
          <p className="habit-detail-today">
            <Check size={14} />
            {doneDates.has(today)
              ? `Completed today — ${habit.target.toLocaleString()} ${habit.unit}.`
              : `Due today — ${habit.target.toLocaleString()} ${habit.unit} remaining.`}
          </p>
        )}
      </div>
    </Modal>
  );
}
