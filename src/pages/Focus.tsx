import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Timer as TimerIcon } from 'lucide-react';
import { useApp } from '../data/AppStore';
import { useRewardToast } from '../hooks/useRewardToast';
import { useToast } from '../components/ui/Toast';
import { PageHeader } from '../components/layout/PageHeader';
import { GlassCard } from '../components/ui/GlassCard';
import { NeonButton } from '../components/ui/NeonButton';
import { StatCard } from '../components/ui/StatCard';
import { Input, Select } from '../components/ui/Form';
import { BarChart } from '../components/charts/BarChart';
import { XpBurst } from '../components/ui/XpBurst';
import type { XpBurstData } from '../components/ui/XpBurst';
import { FocusOverlay } from '../components/focus/FocusOverlay';
import { focusSeries } from '../utils/selectors';
import { todayKey, weekdayLetter } from '../utils/dates';

type SessionKind = 'task' | 'habit' | 'goal' | 'custom';
type FocusPhase = 'idle' | 'running' | 'paused' | 'done';

const TIMER_PRESETS = [15, 25, 45, 60];

export function Focus() {
  const { data, recordFocusSession } = useApp();
  const toast = useToast();
  const rewardToast = useRewardToast();

  const [kind, setKind] = useState<SessionKind>('task');
  const [taskId, setTaskId] = useState('');
  const [habitId, setHabitId] = useState('');
  const [goalId, setGoalId] = useState('');
  const [customName, setCustomName] = useState('');

  const [minutes, setMinutes] = useState(data.settings.defaultFocusMinutes);
  const [customMinutes, setCustomMinutes] = useState(String(data.settings.defaultFocusMinutes));

  // Timestamp-based timer: endAt holds the absolute deadline, so throttled
  // background ticks (tab switches, minimized windows) self-correct instead of
  // drifting or freezing the countdown.
  const [phase, setPhase] = useState<FocusPhase>('idle');
  const [secondsLeft, setSecondsLeft] = useState(minutes * 60);
  const endAtRef = useRef(0);
  const remainingRef = useRef(minutes * 60_000);
  const burstKeyRef = useRef(0);
  const [burst, setBurst] = useState<XpBurstData | null>(null);

  const activityLabel = useMemo(() => {
    switch (kind) {
      case 'task':
        return data.tasks.find((t) => t.id === taskId)?.title ?? (taskId ? 'Linked task' : '');
      case 'habit':
        return data.habits.find((h) => h.id === habitId)?.name ?? (habitId ? 'Linked habit' : '');
      case 'goal':
        return data.goals.find((g) => g.id === goalId)?.title ?? (goalId ? 'Linked goal' : '');
      case 'custom':
        return customName.trim() || 'Custom session';
    }
  }, [kind, taskId, habitId, goalId, customName, data.tasks, data.habits, data.goals]);

  const canStart = kind === 'custom' ? true : kind === 'task' ? taskId !== '' : kind === 'habit' ? habitId !== '' : goalId !== '';
  const label = kind === 'custom' ? activityLabel : kind === 'task' ? activityLabel : activityLabel;

  useEffect(() => {
    if (phase === 'idle') setSecondsLeft(minutes * 60);
  }, [minutes, phase]);

  const complete = (elapsedMinutes: number) => {
    burstKeyRef.current += 1;
    const reward = recordFocusSession(elapsedMinutes, kind === 'task' ? taskId || null : null, activityLabel || 'Custom session');
    setBurst({ xp: reward.totalXp, key: burstKeyRef.current });
    rewardToast(reward, 'Focus session complete');
    toast.success('Session complete', `${elapsedMinutes} minutes of deep work logged.`);
    setPhase('done');
    window.setTimeout(() => {
      setPhase('idle');
      setSecondsLeft(minutes * 60);
      remainingRef.current = minutes * 60_000;
    }, 1800);
  };

  // Robust countdown: compute remaining from Date.now() on every tick.
  useEffect(() => {
    if (phase !== 'running') return;
    const tick = () => {
      const remain = Math.max(0, endAtRef.current - Date.now());
      setSecondsLeft(Math.ceil(remain / 1000));
      if (remain <= 0) {
        setPhase('idle');
        complete(minutes);
      }
    };
    tick();
    const iv = window.setInterval(tick, 250);
    const onVisibility = () => {
      if (!document.hidden) tick();
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('focus', tick);
    return () => {
      window.clearInterval(iv);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('focus', tick);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  const start = () => {
    remainingRef.current = minutes * 60_000;
    endAtRef.current = Date.now() + remainingRef.current;
    setSecondsLeft(minutes * 60);
    setPhase('running');
  };

  const pause = () => {
    remainingRef.current = Math.max(0, endAtRef.current - Date.now());
    setPhase('paused');
  };

  const resume = () => {
    endAtRef.current = Date.now() + Math.max(1, remainingRef.current);
    setPhase('running');
  };

  const finish = () => {
    const elapsedMs = Math.max(0, minutes * 60_000 - remainingRef.current);
    const elapsedMin = Math.max(1, Math.round(elapsedMs / 60_000));
    setPhase('idle');
    complete(Math.min(minutes, elapsedMin));
  };

  const cancel = () => {
    setPhase('idle');
    setSecondsLeft(minutes * 60);
    remainingRef.current = minutes * 60_000;
    toast.info('Session cancelled');
  };

  const today = useMemo(() => {
    const t = todayKey();
    const sessions = data.focusSessions.filter((s) => s.completed && s.startedAt.slice(0, 10) === t);
    return {
      count: sessions.length,
      minutes: sessions.reduce((sum, s) => sum + s.durationMinutes, 0),
    };
  }, [data.focusSessions]);

  const week = useMemo(() => {
    const series = focusSeries(data.focusSessions, 7);
    const total = series.reduce((sum, s) => sum + s.minutes, 0);
    return { series, total };
  }, [data.focusSessions]);

  const lifetime = useMemo(() => {
    const sessions = data.focusSessions.filter((s) => s.completed);
    const total = sessions.reduce((sum, s) => sum + s.durationMinutes, 0);
    const longest = sessions.reduce((max, s) => Math.max(max, s.durationMinutes), 0);
    return {
      total,
      count: sessions.length,
      avg: sessions.length > 0 ? Math.round(total / sessions.length) : 0,
      longest,
    };
  }, [data.focusSessions]);

  const overlayShown = phase === 'running' || phase === 'paused' || phase === 'done';

  return (
    <>
      <PageHeader title="Focus Mode" subtitle="Single-task the mission. Deep work compounds." />

      <div className="focus-layout">
        <GlassCard className="focus-timer-card">
          <div className="focus-type-picker" role="tablist" aria-label="Focus session type">
            {(['task', 'habit', 'goal', 'custom'] as SessionKind[]).map((k) => (
              <button
                key={k}
                type="button"
                role="tab"
                aria-selected={kind === k}
                className={`focus-type${kind === k ? ' focus-type--active' : ''}`}
                onClick={() => setKind(k)}
              >
                {k === 'task' ? 'Task' : k === 'habit' ? 'Habit' : k === 'goal' ? 'Goal' : 'Custom'}
              </button>
            ))}
          </div>

          <div className="focus-pick">
            {kind === 'task' && (
              <Select value={taskId} onChange={(e) => setTaskId(e.target.value)} aria-label="Pick a task">
                <option value="">Pick a task…</option>
                {data.tasks
                  .filter((t) => t.status !== 'done')
                  .slice(0, 50)
                  .map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.title}
                    </option>
                  ))}
              </Select>
            )}
            {kind === 'habit' && (
              <Select value={habitId} onChange={(e) => setHabitId(e.target.value)} aria-label="Pick a habit">
                <option value="">Pick a habit…</option>
                {data.habits
                  .filter((h) => !h.paused)
                  .map((h) => (
                    <option key={h.id} value={h.id}>
                      {h.name}
                    </option>
                  ))}
              </Select>
            )}
            {kind === 'goal' && (
              <Select value={goalId} onChange={(e) => setGoalId(e.target.value)} aria-label="Pick a goal">
                <option value="">Pick a goal…</option>
                {data.goals
                  .filter((g) => g.status === 'active')
                  .map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.title}
                    </option>
                  ))}
              </Select>
            )}
            {kind === 'custom' && (
              <Input
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
                placeholder="What are you focusing on? (optional)"
                maxLength={60}
                aria-label="Custom activity"
              />
            )}
          </div>

          <div className="focus-duration">
            <span className="field-label">Duration</span>
            <div className="focus-duration-chips">
              {TIMER_PRESETS.map((m) => (
                <button
                  key={m}
                  type="button"
                  className={`duration-chip${minutes === m && phase === 'idle' ? ' duration-chip--active' : ''}`}
                  onClick={() => setMinutes(m)}
                >
                  {m} min
                </button>
              ))}
              <button
                type="button"
                className={`duration-chip${!TIMER_PRESETS.includes(minutes) ? ' duration-chip--active' : ''}`}
                onClick={() => {
                  const mins = Math.max(1, Math.min(180, Number(customMinutes) || 25));
                  setMinutes(mins);
                  setCustomMinutes(String(mins));
                }}
              >
                Custom
              </button>
            </div>
            <div className="focus-custom">
              <div className="input-with-suffix">
                <Input
                  type="number"
                  min={1}
                  max={180}
                  value={customMinutes}
                  onChange={(e) => setCustomMinutes(e.target.value)}
                  aria-label="Custom focus minutes"
                />
                <span className="input-suffix">minutes</span>
              </div>
              <NeonButton
                variant="ghost"
                size="sm"
                onClick={() => {
                  const mins = Math.max(1, Math.min(180, Number(customMinutes) || 25));
                  setMinutes(mins);
                  setCustomMinutes(String(mins));
                }}
              >
                Apply
              </NeonButton>
            </div>
          </div>

          <NeonButton
            size="lg"
            onClick={start}
            disabled={!canStart || phase !== 'idle'}
            className="focus-start"
          >
            <TimerIcon size={18} /> Start focus session
          </NeonButton>
          <p className="focus-hint">
            {kind === 'custom'
              ? 'A quiet timer for anything that needs your full attention.'
              : `Focused on "${activityLabel}" — ${minutes} minutes.`}
          </p>
          <XpBurst burst={burst} />
        </GlassCard>

        <div className="focus-side">
          <div className="stat-grid">
            <StatCard icon={TimerIcon} label="Total focus" value={`${Math.floor(lifetime.total / 60)}h ${lifetime.total % 60}m`} sub="All time" color="var(--accent-soft)" />
            <StatCard icon={TimerIcon} label="Sessions" value={lifetime.count} sub="Completed" color="var(--cyan)" />
            <StatCard icon={TimerIcon} label="Average" value={`${lifetime.avg} min`} sub="Per session" color="var(--violet-soft)" />
            <StatCard icon={TimerIcon} label="Longest" value={`${lifetime.longest} min`} sub="Best session" color="var(--cyan)" />
          </div>

          <GlassCard hover className="focus-chart-card">
            <div className="panel-head">
              <h2 className="panel-title">
                <TimerIcon size={16} /> Focus this week
              </h2>
              <span className="panel-sub">Minutes per day · {week.total} total</span>
            </div>
            <BarChart
              data={week.series.map((s) => ({ label: weekdayLetter(s.date), value: s.minutes }))}
              color="var(--cyan)"
              height={160}
              showValues
            />
          </GlassCard>

          <GlassCard hover className="focus-chart-card">
            <div className="panel-head">
              <h2 className="panel-title">
                <TimerIcon size={16} /> Today
              </h2>
              <span className="panel-sub">This session will land here</span>
            </div>
            <div className="focus-today">
              <span className="focus-today-value">{today.minutes} min</span>
              <span className="focus-today-sub">{today.count} session{today.count === 1 ? '' : 's'} today</span>
            </div>
          </GlassCard>
        </div>
      </div>

      <p className="focus-note">
        Default session length is {data.settings.defaultFocusMinutes} minutes — change it in{' '}
        <Link to="/settings" className="link-btn">
          Settings
        </Link>
        .
      </p>

      {overlayShown && (
        <FocusOverlay
          phase={phase}
          label={label || 'Deep work'}
          secondsLeft={secondsLeft}
          totalSeconds={minutes * 60}
          onPause={pause}
          onResume={resume}
          onFinish={finish}
          onCancel={cancel}
        />
      )}
    </>
  );
}
