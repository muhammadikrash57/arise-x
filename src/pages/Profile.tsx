import { useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import {
  Award,
  CheckCircle2,
  Flame,
  ListTodo,
  Repeat,
  Shield,
  Timer,
  Trophy,
  Zap,
} from 'lucide-react';
import { useApp } from '../data/AppStore';
import { useToast } from '../components/ui/Toast';
import { PageHeader } from '../components/layout/PageHeader';
import { GlassCard } from '../components/ui/GlassCard';
import { NeonButton } from '../components/ui/NeonButton';
import { StatCard } from '../components/ui/StatCard';
import { ProgressBar } from '../components/ui/ProgressBar';
import { ProgressRing } from '../components/ui/ProgressRing';
import { Field, Input } from '../components/ui/Form';
import { ACHIEVEMENTS } from '../data/achievements';
import { computeStats } from '../utils/selectors';
import { disciplineBreakdown } from '../utils/analytics';
import { levelFromXp, levelTitle } from '../utils/xp';
import { formatLong } from '../utils/dates';

export function Profile() {
  const { data, updateUser } = useApp();
  const toast = useToast();
  const stats = useMemo(() => computeStats(data), [data]);
  const discipline = useMemo(() => disciplineBreakdown(data), [data]);
  const level = levelFromXp(data.user.xp);
  const title = levelTitle(level.level);

  const [name, setName] = useState(data.user.name);
  const [email, setEmail] = useState(data.user.email);
  const [saving, setSaving] = useState(false);

  const initials = data.user.name
    .split(' ')
    .map((p) => p[0])
    .filter(Boolean)
    .slice(0, 2)
    .join('')
    .toUpperCase();

  const unlockedByCode = useMemo(
    () => new Map(data.achievements.map((a) => [a.code, a.unlockedAt])),
    [data.achievements],
  );
  const unlockedCount = data.achievements.length;
  const recent = [...data.achievements]
    .sort((a, b) => b.unlockedAt.localeCompare(a.unlockedAt))
    .slice(0, 4);

  const totalTasks = data.tasks.length;
  const completedTasks = stats.tasksCompletedTotal;
  const totalHabits = data.habits.length;
  const completedHabits = stats.habitCompletionsTotal;
  const focusHours = Math.floor(stats.focusMinutesTotal / 60);
  const focusMins = stats.focusMinutesTotal % 60;

  const handleSave = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    window.setTimeout(() => {
      updateUser({ name: name.trim(), email: email.trim() || '—' });
      setSaving(false);
      toast.success('Profile updated');
    }, 300);
  };

  return (
    <>
      <PageHeader title="Profile" subtitle="Your identity in the Arise X system." />

      <div className="profile-layout">
        <GlassCard className="profile-card">
          <div className="profile-avatar-wrap">
            <div
              className="profile-avatar"
              style={{ background: `linear-gradient(135deg, ${data.user.avatarColor}, var(--violet))` }}
            >
              {initials}
            </div>
            <span className="profile-level-badge" style={{ borderColor: title.color, color: title.color }}>
              {level.level}
            </span>
          </div>
          <h2 className="profile-name">{data.user.name}</h2>
          <p className="profile-email">{data.user.email}</p>
          <p className="profile-since">Operative since {formatLong(data.user.createdAt.slice(0, 10))}</p>

          <div className="profile-title" style={{ color: title.color }}>
            {title.title}
          </div>

          <div className="profile-level">
            <div className="profile-level-head">
              <span className="profile-level-num" style={{ color: title.color }}>
                <Zap size={14} /> Level {level.level}
              </span>
              <span className="profile-level-xp">
                {level.current}/{level.needed} XP
              </span>
            </div>
            <ProgressBar value={(level.current / level.needed) * 100} color="var(--cyan)" />
          </div>

          <div className="profile-discipline">
            <ProgressRing value={discipline.score} size={88} stroke={8} color={discipline.delta >= 0 ? 'var(--success)' : 'var(--warning)'}>
              <span className="profile-discipline-value">{discipline.score}</span>
            </ProgressRing>
            <div className="profile-discipline-copy">
              <span className="profile-discipline-label">Discipline</span>
              <span className="profile-discipline-sub">
                {discipline.delta > 0 ? `+${discipline.delta} this week` : discipline.delta < 0 ? `${discipline.delta} this week` : 'Steady'}
              </span>
            </div>
          </div>
        </GlassCard>

        <div className="profile-main">
          <GlassCard className="profile-stats-card">
            <div className="panel-head">
              <h2 className="panel-title">
                <Shield size={16} /> Statistics
              </h2>
              <span className="panel-sub">All time</span>
            </div>
            <div className="stat-grid">
              <StatCard icon={ListTodo} label="Total tasks" value={totalTasks} sub={`${completedTasks} completed`} color="var(--accent-soft)" />
              <StatCard icon={CheckCircle2} label="Completed tasks" value={completedTasks} sub={`${totalTasks - completedTasks} remaining`} color="var(--cyan)" />
              <StatCard icon={Repeat} label="Total habits" value={totalHabits} sub={`${completedHabits} check-ins`} color="var(--violet-soft)" />
              <StatCard icon={Repeat} label="Completed habits" value={completedHabits} sub="Check-ins logged" color="var(--cyan)" />
              <StatCard icon={Timer} label="Focus hours" value={`${focusHours}h ${focusMins}m`} sub={`${stats.focusSessionsTotal} sessions`} color="var(--violet-soft)" />
              <StatCard icon={Flame} label="Current streak" value={`${stats.currentStreak} days`} sub={`Best: ${stats.bestStreak}`} color="var(--accent-soft)" />
              <StatCard icon={Zap} label="Current level" value={level.level} sub={title.title} color="var(--warning)" />
              <StatCard icon={Trophy} label="Achievements" value={`${unlockedCount}/${ACHIEVEMENTS.length}`} sub="Unlocked" color="var(--cyan)" />
            </div>
          </GlassCard>

          <GlassCard className="profile-ach-card">
            <div className="panel-head">
              <h2 className="panel-title">
                <Award size={16} /> Achievement badges
              </h2>
              <span className="panel-sub">{unlockedCount} of {ACHIEVEMENTS.length} collected</span>
            </div>
            <div className="badge-collection">
              {ACHIEVEMENTS.map((def) => {
                const unlockedAt = unlockedByCode.get(def.code) ?? null;
                const unlocked = unlockedAt !== null;
                const progress = Math.min(def.max, def.compute(stats));
                return (
                  <div
                    key={def.code}
                    className={`badge-tile${unlocked ? ' badge-tile--unlocked' : ''}`}
                    title={`${def.title} — ${def.requirement}${unlocked ? ` · ${formatLong(unlockedAt.slice(0, 10))}` : ` · ${progress}/${def.max}`}`}
                  >
                    <span className="badge-tile-icon">
                      <def.icon size={18} />
                    </span>
                    <span className="badge-tile-name">{def.title}</span>
                    {!unlocked && (
                      <span className="badge-tile-progress">
                        {Math.min(def.max, Math.floor(progress))}/{def.max}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </GlassCard>

          <GlassCard className="profile-edit-card">
            <h2 className="panel-title">Edit profile</h2>
            <form className="form" onSubmit={handleSave}>
              <Field label="Display name" required>
                <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={40} />
              </Field>
              <Field label="Email">
                <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
              </Field>
              <div className="form-actions">
                <NeonButton type="submit" disabled={!name.trim() || saving}>
                  {saving ? 'Saving…' : 'Save changes'}
                </NeonButton>
              </div>
            </form>
          </GlassCard>

          {recent.length > 0 && (
            <GlassCard className="profile-stats-card">
              <div className="panel-head">
                <h2 className="panel-title">
                  <Trophy size={16} /> Recently unlocked
                </h2>
              </div>
              <div className="profile-ach-row">
                {recent.map((a) => {
                  const def = ACHIEVEMENTS.find((x) => x.code === a.code);
                  if (!def) return null;
                  return (
                    <span key={a.code} className="recent-achievement">
                      <def.icon size={15} /> {def.title}
                    </span>
                  );
                })}
              </div>
            </GlassCard>
          )}
        </div>
      </div>
    </>
  );
}
