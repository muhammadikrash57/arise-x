import { useMemo, useState } from 'react';
import { Plus, Repeat } from 'lucide-react';
import type { XpBurstData } from '../components/ui/XpBurst';
import { useApp } from '../data/AppStore';
import type { HabitInput } from '../data/AppStore';
import { useRewardToast } from '../hooks/useRewardToast';
import { useToast } from '../components/ui/Toast';
import { PageHeader } from '../components/layout/PageHeader';
import { NeonButton } from '../components/ui/NeonButton';
import { GlassCard } from '../components/ui/GlassCard';
import { EmptyState } from '../components/ui/EmptyState';
import { StatCard } from '../components/ui/StatCard';
import { HabitCard } from '../components/habits/HabitCard';
import { HabitForm } from '../components/habits/HabitForm';
import { HabitDetail } from '../components/habits/HabitDetail';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { habitActivity } from '../utils/selectors';
import { todayKey } from '../utils/dates';
import type { Habit } from '../types/models';

export function Habits() {
  const { data, addHabit, updateHabit, deleteHabit, pauseHabit, resumeHabit, toggleHabitCompletion } = useApp();
  const toast = useToast();
  const rewardToast = useRewardToast();

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Habit | null>(null);
  const [deleting, setDeleting] = useState<Habit | null>(null);
  const [detail, setDetail] = useState<Habit | null>(null);
  const [bursts, setBursts] = useState<Record<string, XpBurstData>>({});

  const today = todayKey();
  const activities = useMemo(() => habitActivity(data.habits, data.habitCompletions), [data.habits, data.habitCompletions]);

  const summary = useMemo(() => {
    const active = activities.filter((a) => !a.habit.paused);
    const doneToday = active.filter((a) => a.todayDone).length;
    const withWeekly = active.filter((a) => a.weeklyConsistency > 0 || a.habit.schedule.type !== 'weekly');
    const weeklyAvg = withWeekly.length
      ? withWeekly.reduce((sum, a) => sum + a.weeklyConsistency, 0) / withWeekly.length
      : 0;
    return { total: data.habits.length, active: active.length, doneToday, weeklyAvg };
  }, [activities, data.habits.length]);

  const handleQuickComplete = (habit: Habit, date?: string) => {
    if (habit.paused) return;
    const reward = toggleHabitCompletion(habit.id, date ?? today);
    if (reward) {
      setBursts((prev) => ({
        ...prev,
        [habit.id]: { xp: reward.totalXp, key: (prev[habit.id]?.key ?? 0) + 1 },
      }));
      rewardToast(reward, 'Habit logged');
    } else {
      toast.info('Check-in removed');
    }
  };

  const handleSubmit = (input: HabitInput) => {
    if (editing) {
      updateHabit(editing.id, input);
      toast.success('Habit updated', `"${input.name}" saved.`);
    } else {
      addHabit(input);
      toast.success('Habit created', `"${input.name}" is now part of your routine.`);
    }
    setEditing(null);
  };

  const handlePauseToggle = (habit: Habit) => {
    if (habit.paused) {
      resumeHabit(habit.id);
      toast.success('Habit resumed', `"${habit.name}" is due again per its schedule.`);
    } else {
      pauseHabit(habit.id);
      toast.info('Habit paused', `"${habit.name}" is on hold. Data is kept.`);
    }
  };

  const handleDelete = () => {
    if (!deleting) return;
    deleteHabit(deleting.id);
    toast.success('Habit deleted', `"${deleting.name}" and its history were removed.`);
    setDeleting(null);
  };

  const openEdit = (habit: Habit) => {
    setEditing(habit);
    setFormOpen(true);
  };

  return (
    <>
      <PageHeader
        title="My Habits"
        subtitle="Small daily rituals that compound into discipline."
        actions={
          <NeonButton
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
          >
            <Plus size={16} /> New habit
          </NeonButton>
        }
      />

      <div className="stat-grid">
        <StatCard icon={Repeat} label="Active habits" value={summary.active} sub={`${summary.total} total`} color="var(--accent-soft)" />
        <StatCard icon={Repeat} label="Completed today" value={`${summary.doneToday}/${summary.active}`} sub="Check-ins logged" color="var(--cyan)" />
        <StatCard icon={Repeat} label="7-day consistency" value={`${Math.round(summary.weeklyAvg)}%`} sub="Average across habits" color="var(--violet-soft)" />
      </div>

      {activities.length === 0 ? (
        <GlassCard>
          <EmptyState
            icon={Repeat}
            title="No habits yet"
            description="Start with one tiny ritual and show up every day."
            action={
              <NeonButton
                onClick={() => {
                  setEditing(null);
                  setFormOpen(true);
                }}
              >
                <Plus size={16} /> Create habit
              </NeonButton>
            }
          />
        </GlassCard>
      ) : (
        <div className="habit-grid">
          {activities.map((activity) => (
            <HabitCard
              key={activity.habit.id}
              activity={activity}
              onQuickComplete={handleQuickComplete}
              onOpen={setDetail}
              onEdit={openEdit}
              onPauseToggle={handlePauseToggle}
              onDelete={setDeleting}
              burst={bursts[activity.habit.id] ?? null}
            />
          ))}
        </div>
      )}

      <HabitForm
        open={formOpen}
        onClose={() => {
          setFormOpen(false);
          setEditing(null);
        }}
        onSubmit={handleSubmit}
        categories={data.categories}
        editing={editing}
      />

      {detail && <HabitDetail habit={detail} completions={data.habitCompletions} onClose={() => setDetail(null)} />}

      <ConfirmDialog
        open={deleting !== null}
        title="Delete habit"
        message={`Delete "${deleting?.name}" and its entire history? This cannot be undone.`}
        confirmLabel="Delete"
        onConfirm={handleDelete}
        onCancel={() => setDeleting(null)}
      />
    </>
  );
}
