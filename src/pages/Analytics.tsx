import { useMemo, useState } from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  Clock,
  Flame,
  Repeat,
  Target,
  Timer,
  TrendingUp,
  Trophy,
  Zap,
} from 'lucide-react';
import { useApp } from '../data/AppStore';
import { useToast } from '../components/ui/Toast';
import { PageHeader } from '../components/layout/PageHeader';
import { GlassCard } from '../components/ui/GlassCard';
import { NeonButton } from '../components/ui/NeonButton';
import { StatCard } from '../components/ui/StatCard';
import { ProgressRing } from '../components/ui/ProgressRing';
import { ProgressBar } from '../components/ui/ProgressBar';
import { BarChart } from '../components/charts/BarChart';
import { AreaChart } from '../components/charts/AreaChart';
import { EmptyState } from '../components/ui/EmptyState';
import {
  computeStats,
  completionSeries,
  focusSeries,
  goalProgress,
  habitActivity,
} from '../utils/selectors';
import {
  disciplineBreakdown,
  habitRanks,
  monthlyCompletionSeries,
  productiveHours,
  productiveWeekdays,
  streakSeries,
  weeklyCompletionSeries,
  xpGrowthSeries,
} from '../utils/analytics';
import { formatShort, startOfWeek, todayKey, weekdayLetter } from '../utils/dates';

type Range = 7 | 30 | 90 | 0;

export function Analytics() {
  const { data, saveJournal } = useApp();
  const toast = useToast();
  const [range, setRange] = useState<Range>(7);

  // Weekly review — this week's headline numbers + a journal entry.
  const weekStart = useMemo(() => startOfWeek(todayKey(), data.settings.weekStartsOn), [data.settings.weekStartsOn]);
  const weekEnd = todayKey();
  const [journal, setJournal] = useState(
    () => data.journals.find((j) => j.weekStart === weekStart)?.text ?? '',
  );
  const weekSummary = useMemo(() => {
    const inWeek = (d: string) => d >= weekStart && d <= weekEnd;
    const tasksDone = data.tasks.filter((t) => t.status === 'done' && t.completedAt !== null && inWeek(t.completedAt)).length;
    const habitsDone = data.habitCompletions.filter((c) => inWeek(c.date)).length;
    const focusMinutes = data.focusSessions
      .filter((s) => s.completed && inWeek(s.startedAt.slice(0, 10)))
      .reduce((sum, s) => sum + s.durationMinutes, 0);
    const xpEarned = data.dailyStats.filter((s) => inWeek(s.date)).reduce((sum, s) => sum + s.xpEarned, 0);
    return { tasksDone, habitsDone, focusMinutes, xpEarned };
  }, [data, weekStart, weekEnd]);

  const stats = useMemo(() => computeStats(data), [data]);
  const discipline = useMemo(() => disciplineBreakdown(data), [data]);

  const series = useMemo(() => {
    const daily = completionSeries(data.tasks, range === 0 ? 90 : range);
    const focus = focusSeries(data.focusSessions, range === 0 ? 90 : range);
    const dailyStats = [...data.dailyStats]
      .filter((s) => (range === 0 ? true : daily[0] ? s.date >= daily[0].date : true))
      .sort((a, b) => a.date.localeCompare(b.date));

    const tasksDoneTotal = data.tasks.filter((t) => t.status === 'done').length;
    const habitsDoneTotal = data.habitCompletions.length;
    const focusMinutesTotal = data.focusSessions
      .filter((s) => s.completed)
      .reduce((sum, s) => sum + s.durationMinutes, 0);
    const activeGoals = data.goals.filter((g) => g.status === 'active');

    return {
      daily,
      focus,
      dailyStats,
      weekly: weeklyCompletionSeries(data.tasks, 8, undefined, data.settings.weekStartsOn),
      monthly: monthlyCompletionSeries(data.tasks, 6),
      xpGrowth: xpGrowthSeries(dailyStats, range === 0 ? Math.max(30, dailyStats.length) : range),
      streaks: streakSeries(data.tasks, data.habitCompletions, range === 0 ? 90 : range),
      tasksDoneTotal,
      habitsDoneTotal,
      focusMinutesTotal,
      activeGoals,
    };
  }, [data, range]);

  const habitRank = useMemo(() => habitRanks(data.habits, data.habitCompletions, 30), [data.habits, data.habitCompletions]);
  const topHabits = habitRank.filter((r) => r.scheduled > 0).slice(0, 4);
  const missedHabits = [...habitRank]
    .filter((r) => r.missed > 0)
    .sort((a, b) => b.missed - a.missed)
    .slice(0, 4);

  const weekdays = useMemo(() => productiveWeekdays(data.tasks, data.habitCompletions), [data.tasks, data.habitCompletions]);
  const hours = useMemo(() => productiveHours(data.focusSessions), [data.focusSessions]);

  const habits = useMemo(() => habitActivity(data.habits, data.habitCompletions), [data.habits, data.habitCompletions]);
  const avgHabitConsistency = habits.length > 0 ? habits.reduce((s, h) => s + h.weeklyConsistency, 0) / habits.length : 0;

  // Daily / weekly / monthly completion headline numbers.
  const today = series.daily[series.daily.length - 1];
  const thisWeek = series.weekly[series.weekly.length - 1];
  const thisMonth = series.monthly[series.monthly.length - 1];

  const goalChart = series.activeGoals
    .map((g) => ({ label: g.title.length > 16 ? `${g.title.slice(0, 15)}…` : g.title, value: Math.round(goalProgress(g) * 100) }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 6);

  const bestWeekday = [...weekdays].sort((a, b) => b.value - a.value)[0];
  const bestHour = [...hours].sort((a, b) => b.value - a.value)[0];

  const rangeDays = range === 0 ? 90 : range;

  return (
    <>
      <PageHeader
        title="Analytics"
        subtitle="Measure the system. What gets tracked improves."
        actions={
          <div className="segmented" role="tablist" aria-label="Analytics range">
            {([7, 30, 90, 0] as Range[]).map((r) => (
              <button
                key={r}
                type="button"
                role="tab"
                aria-selected={range === r}
                className={`segment${range === r ? ' segment--active' : ''}`}
                onClick={() => setRange(r)}
              >
                {r === 0 ? 'All' : `${r}d`}
              </button>
            ))}
          </div>
        }
      />

      <div className="stat-grid">
        <StatCard icon={CheckCircle2} label="Daily completion" value={today ? `${Math.round(today.pct)}%` : '—'} sub={`${today?.done ?? 0} of ${today?.total ?? 0} tasks`} color="var(--accent-soft)" />
        <StatCard icon={CalendarDays} label="Weekly completion" value={thisWeek ? `${Math.round(thisWeek.pct)}%` : '—'} sub={thisWeek?.sub ?? 'No data'} color="var(--cyan)" />
        <StatCard icon={CalendarDays} label="Monthly completion" value={thisMonth ? `${Math.round(thisMonth.pct)}%` : '—'} sub={thisMonth?.sub ?? 'No data'} color="var(--violet-soft)" />
        <StatCard icon={Repeat} label="Habit consistency" value={`${Math.round(avgHabitConsistency)}%`} sub="7-day average" color="var(--cyan)" />
        <StatCard icon={Timer} label="Focus time" value={`${series.focusMinutesTotal} min`} sub={`${Math.floor(series.focusMinutesTotal / 60)}h lifetime`} color="var(--violet-soft)" />
        <StatCard icon={Zap} label="Discipline score" value={`${discipline.score}/100`} sub={`${discipline.delta >= 0 ? '+' : ''}${discipline.delta} vs last week`} color={discipline.delta >= 0 ? 'var(--success)' : 'var(--warning)'} />
      </div>

      {/* Discipline score breakdown */}
      <GlassCard hover className="analytics-panel analytics-panel--wide discipline-panel">
        <div className="discipline-head">
          <div className="discipline-ring">
            <ProgressRing value={discipline.score} size={120} stroke={10} color={discipline.delta >= 0 ? 'var(--success)' : 'var(--warning)'}>
              <span className="mission-ring-value">{discipline.score}</span>
              <span className="mission-ring-label">/ 100</span>
            </ProgressRing>
          </div>
          <div className="discipline-copy">
            <h2 className="panel-title">Discipline Score</h2>
            <p className="discipline-delta">
              {discipline.delta > 0 ? (
                <ArrowUpRight size={14} /> 
              ) : discipline.delta < 0 ? (
                <ArrowDownRight size={14} />
              ) : null}
              {discipline.delta > 0
                ? `Up ${discipline.delta} points this week — ${reasonFor(discipline, 'up')}`
                : discipline.delta < 0
                  ? `Down ${Math.abs(discipline.delta)} points this week — ${reasonFor(discipline, 'down')}`
                  : 'Holding steady this week.'}
            </p>
            <div className="discipline-parts">
              {discipline.parts.map((p) => (
                <div key={p.key} className="discipline-part">
                  <div className="discipline-part-head">
                    <span className="discipline-part-label">{p.label}</span>
                    <span className="discipline-part-points">
                      {Math.round(p.points)}/{p.max}
                      {p.pointsTrend !== 0 && (
                        <em className={`discipline-part-trend${p.pointsTrend > 0 ? ' discipline-part-trend--up' : ' discipline-part-trend--down'}`}>
                          {p.pointsTrend > 0 ? '+' : ''}{Math.round(p.pointsTrend)}
                        </em>
                      )}
                    </span>
                  </div>
                  <ProgressBar value={(p.points / p.max) * 100} size="sm" color="var(--accent)" />
                  <span className="discipline-part-detail">{p.detail}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </GlassCard>

      <div className="analytics-grid">
        <GlassCard hover className="analytics-panel">
          <div className="panel-head">
            <h2 className="panel-title"><BarChart3 size={16} /> Weekly completion</h2>
            <span className="panel-sub">% of scheduled tasks done</span>
          </div>
          <BarChart data={series.weekly.map((w) => ({ label: w.label, value: Math.round(w.pct), sub: w.sub }))} color="var(--accent)" height={160} />
        </GlassCard>

        <GlassCard hover className="analytics-panel">
          <div className="panel-head">
            <h2 className="panel-title"><BarChart3 size={16} /> Monthly completion</h2>
            <span className="panel-sub">Last 6 months</span>
          </div>
          <BarChart data={series.monthly.map((m) => ({ label: m.label, value: Math.round(m.pct), sub: m.sub }))} color="var(--violet)" height={160} />
        </GlassCard>

        <GlassCard hover className="analytics-panel">
          <div className="panel-head">
            <h2 className="panel-title"><TrendingUp size={16} /> XP progression</h2>
            <span className="panel-sub">Cumulative XP · level {stats.level}</span>
          </div>
          <AreaChart data={series.xpGrowth} color="var(--violet)" height={170} />
        </GlassCard>

        <GlassCard hover className="analytics-panel">
          <div className="panel-head">
            <h2 className="panel-title"><Timer size={16} /> Focus time</h2>
            <span className="panel-sub">Minutes per day</span>
          </div>
          <AreaChart data={series.focus.map((s) => ({ label: weekdayLetter(s.date), value: s.minutes }))} color="var(--cyan)" height={170} />
        </GlassCard>

        <GlassCard hover className="analytics-panel">
          <div className="panel-head">
            <h2 className="panel-title"><CheckCircle2 size={16} /> Tasks completed</h2>
            <span className="panel-sub">Per day · {series.tasksDoneTotal} total</span>
          </div>
          <BarChart data={series.daily.map((d) => ({ label: weekdayLetter(d.date), value: d.done, sub: d.total > 0 ? `${d.done}/${d.total}` : undefined }))} color="var(--accent)" height={160} showValues={rangeDays <= 7} />
        </GlassCard>

        <GlassCard hover className="analytics-panel">
          <div className="panel-head">
            <h2 className="panel-title"><Flame size={16} /> Streak history</h2>
            <span className="panel-sub">Current: {stats.currentStreak} days</span>
          </div>
          <AreaChart data={series.streaks} color="var(--accent)" height={170} />
        </GlassCard>
      </div>

      {/* Habit consistency */}
      <GlassCard hover className="analytics-panel analytics-panel--wide">
        <div className="panel-head">
          <h2 className="panel-title"><Repeat size={16} /> Habit consistency</h2>
          <span className="panel-sub">30-day schedule-aware check-in rate</span>
        </div>
        {habitRank.filter((r) => r.scheduled > 0).length === 0 ? (
          <EmptyState icon={Repeat} title="No habit data yet" description="Log habit check-ins to see consistency trends." />
        ) : (
          <div className="habit-consistency-list">
            {habitRank.map((r) => (
              <div key={r.habit.id} className="h-row">
                <span className="h-row-label">{r.habit.name}</span>
                <ProgressBar value={r.consistency} color="var(--cyan)" />
                <span className="h-row-value">{Math.round(r.consistency)}%</span>
              </div>
            ))}
          </div>
        )}
      </GlassCard>

      {/* Goals */}
      <GlassCard hover className="analytics-panel analytics-panel--wide">
        <div className="panel-head">
          <h2 className="panel-title"><Target size={16} /> Goal progress</h2>
          <span className="panel-sub">Active goals · % complete</span>
        </div>
        {goalChart.length === 0 ? (
          <EmptyState icon={Target} title="No active goals" description="Set a goal to track progress here." />
        ) : (
          <BarChart data={goalChart} color="var(--violet)" height={150} showValues max={100} />
        )}
      </GlassCard>

      <div className="analytics-grid">
        {/* Best / worst habits */}
        <GlassCard hover className="analytics-panel">
          <div className="panel-head">
            <h2 className="panel-title"><Trophy size={16} /> Top habits</h2>
            <span className="panel-sub">Best 30-day consistency</span>
          </div>
          {topHabits.length === 0 ? (
            <p className="day-empty">No habit data yet.</p>
          ) : (
            <div className="h-row-list">
              {topHabits.map((r, i) => (
                <div key={r.habit.id} className="h-row">
                  <span className="h-row-rank">{i + 1}</span>
                  <span className="h-row-label">{r.habit.name}</span>
                  <span className="h-row-value">{Math.round(r.consistency)}%</span>
                </div>
              ))}
            </div>
          )}
        </GlassCard>

        <GlassCard hover className="analytics-panel">
          <div className="panel-head">
            <h2 className="panel-title"><Flame size={16} /> Most missed</h2>
            <span className="panel-sub">Scheduled but skipped · 30 days</span>
          </div>
          {missedHabits.length === 0 ? (
            <p className="day-empty">Nothing missed — flawless.</p>
          ) : (
            <div className="h-row-list">
              {missedHabits.map((r) => (
                <div key={r.habit.id} className="h-row">
                  <span className="h-row-label">{r.habit.name}</span>
                  <span className="h-row-value h-row-value--warn">{r.missed} missed</span>
                </div>
              ))}
            </div>
          )}
        </GlassCard>

        {/* Productivity patterns */}
        <GlassCard hover className="analytics-panel">
          <div className="panel-head">
            <h2 className="panel-title"><CalendarDays size={16} /> Most productive days</h2>
            <span className="panel-sub">
              {bestWeekday && bestWeekday.value > 0 ? `Peak: ${bestWeekday.label}` : 'Completions by weekday'}
            </span>
          </div>
          <BarChart data={weekdays} color="var(--cyan)" height={150} showValues={weekdays.some((w) => w.value > 0)} />
        </GlassCard>

        <GlassCard hover className="analytics-panel">
          <div className="panel-head">
            <h2 className="panel-title"><Clock size={16} /> Most productive hours</h2>
            <span className="panel-sub">
              {bestHour && bestHour.value > 0 ? `Peak: ${bestHour.label}:00` : 'Focus minutes by hour'}
            </span>
          </div>
          {hours.every((h) => h.value === 0) ? (
            <EmptyState icon={Clock} title="No focus sessions" description="Complete a focus session to see your peak hours." />
          ) : (
            <BarChart data={hours} color="var(--violet)" height={150} showValues />
          )}
        </GlassCard>
      </div>

      {/* Weekly review + journal */}
      <GlassCard hover className="analytics-panel analytics-panel--wide">
        <div className="panel-head">
          <h2 className="panel-title">
            <BookOpen size={16} /> Weekly review
          </h2>
          <span className="panel-sub">Week of {formatShort(weekStart)}</span>
        </div>
        <div className="day-summary-grid">
          <div className="day-summary-stat">
            <span className="day-summary-value">{weekSummary.tasksDone}</span>
            <span className="day-summary-label">Tasks done</span>
          </div>
          <div className="day-summary-stat">
            <span className="day-summary-value">{weekSummary.habitsDone}</span>
            <span className="day-summary-label">Habit check-ins</span>
          </div>
          <div className="day-summary-stat">
            <span className="day-summary-value">{weekSummary.focusMinutes}m</span>
            <span className="day-summary-label">Focus time</span>
          </div>
          <div className="day-summary-stat">
            <span className="day-summary-value">+{weekSummary.xpEarned}</span>
            <span className="day-summary-label">XP earned</span>
          </div>
        </div>
        <div className="field" style={{ marginTop: 14 }}>
          <label className="field-label" htmlFor="week-journal">Journal</label>
          <textarea
            id="week-journal"
            className="textarea"
            rows={5}
            value={journal}
            onChange={(e) => setJournal(e.target.value)}
            placeholder="How did this week go? Wins, lessons, and what to focus on next week…"
          />
        </div>
        <div className="form-actions" style={{ marginTop: 12 }}>
          <NeonButton
            size="sm"
            onClick={() => {
              saveJournal(journal);
              toast.success('Journal saved', 'Your weekly review is stored locally.');
            }}
          >
            Save journal
          </NeonButton>
        </div>
      </GlassCard>
    </>
  );
}

function reasonFor(d: { parts: { label: string; pointsTrend: number; detail: string }[] }, dir: 'up' | 'down'): string {
  const movers = d.parts
    .filter((p) => (dir === 'up' ? p.pointsTrend > 0 : p.pointsTrend < 0))
    .sort((a, b) => Math.abs(b.pointsTrend) - Math.abs(a.pointsTrend));
  if (movers.length === 0) return 'consistency across the board';
  const top = movers[0]!;
  return `${top.label.toLowerCase()} ${dir === 'up' ? 'improved' : 'dipped'} (${top.pointsTrend > 0 ? '+' : ''}${Math.round(top.pointsTrend)} pts)`;
}
