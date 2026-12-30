import { useMemo, useState } from 'react';
import { AlarmClock, CheckCircle2, Plus, Target } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useApp } from '../data/AppStore';
import { useRewardToast } from '../hooks/useRewardToast';
import { useToast } from '../components/ui/Toast';
import { PageHeader } from '../components/layout/PageHeader';
import { NeonButton } from '../components/ui/NeonButton';
import { GlassCard } from '../components/ui/GlassCard';
import { EmptyState } from '../components/ui/EmptyState';
import { GoalCard } from '../components/goals/GoalCard';
import { GoalForm } from '../components/goals/GoalForm';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { todayKey } from '../utils/dates';
import { isGoalOverdue } from '../utils/selectors';
import type { Goal } from '../types/models';

export function Goals() {
  const { data, addGoal, updateGoal, deleteGoal, toggleMilestone, updateGoalProgress, markGoalAchieved } = useApp();
  const toast = useToast();
  const rewardToast = useRewardToast();

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Goal | null>(null);
  const [deleting, setDeleting] = useState<Goal | null>(null);
  const [achieving, setAchieving] = useState<Goal | null>(null);

  const today = todayKey();
  const { active, overdue, achieved } = useMemo(() => {
    const active: Goal[] = [];
    const overdue: Goal[] = [];
    const achieved: Goal[] = [];
    for (const g of data.goals) {
      if (g.status === 'achieved') achieved.push(g);
      else if (isGoalOverdue(g, today)) overdue.push(g);
      else active.push(g);
    }
    return { active, overdue, achieved };
  }, [data.goals, today]);

  const handleMilestone = (goalId: string, milestoneId: string) => {
    const reward = toggleMilestone(goalId, milestoneId);
    if (reward) rewardToast(reward, 'Milestone reached');
  };

  const handleAdjustProgress = (goal: Goal, delta: number) => {
    if (goal.target === null || goal.target <= 0) return;
    const reward = updateGoalProgress(goal.id, goal.current + delta);
    if (reward) {
      rewardToast(reward, 'Goal achieved');
      toast.achievement('Goal achieved', `"${goal.title}" reached 100% — incredible.`);
    } else {
      toast.success('Progress updated', `${Math.min(goal.target, Math.max(0, goal.current + delta))}/${goal.target} ${goal.unit}.`);
    }
  };

  const handleDelete = () => {
    if (!deleting) return;
    deleteGoal(deleting.id);
    toast.success('Goal deleted', `"${deleting.title}" was removed.`);
    setDeleting(null);
  };

  const handleAchieve = () => {
    if (!achieving) return;
    const reward = markGoalAchieved(achieving.id);
    if (reward) rewardToast(reward, 'Goal achieved');
    toast.achievement('Goal achieved', `"${achieving.title}" — incredible work.`);
    setAchieving(null);
  };

  const renderSection = (title: string, Icon: LucideIcon, goals: Goal[], extra?: string) => (
    <section className="goal-section">
      <h2 className="goal-section-title">
        <Icon size={14} /> {title} {extra ? <em className="goal-section-count">{extra}</em> : null}
      </h2>
      <div className="goal-grid">
        {goals.map((goal) => (
          <GoalCard
            key={goal.id}
            goal={goal}
            habits={data.habits}
            tasks={data.tasks}
            onToggleMilestone={handleMilestone}
            onAdjustProgress={handleAdjustProgress}
            onMarkAchieved={setAchieving}
            onEdit={(g) => {
              setEditing(g);
              setFormOpen(true);
            }}
            onDelete={setDeleting}
          />
        ))}
      </div>
    </section>
  );

  return (
    <>
      <PageHeader
        title="Goals"
        subtitle="Big outcomes, broken into milestones."
        actions={
          <NeonButton
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
          >
            <Plus size={16} /> New goal
          </NeonButton>
        }
      />

      {data.goals.length === 0 ? (
        <GlassCard>
          <EmptyState
            icon={Target}
            title="No goals yet"
            description="Set a destination and Arise X will help you navigate there."
            action={
              <NeonButton
                onClick={() => {
                  setEditing(null);
                  setFormOpen(true);
                }}
              >
                <Plus size={16} /> Create goal
              </NeonButton>
            }
          />
        </GlassCard>
      ) : (
        <>
          {active.length > 0 && renderSection('Active Goals', Target, active)}
          {overdue.length > 0 && renderSection('Overdue Goals', AlarmClock, overdue, 'deadline passed')}
          {achieved.length > 0 && renderSection('Completed Goals', CheckCircle2, achieved)}
        </>
      )}

      <GoalForm
        open={formOpen}
        onClose={() => {
          setFormOpen(false);
          setEditing(null);
        }}
        onSubmit={(v) => {
          if (editing) {
            const existing = new Map(editing.milestones.map((m) => [m.id, m.done]));
            updateGoal(editing.id, {
              ...v,
              milestones: v.milestones.map((m) => ({
                id: m.id,
                title: m.title,
                done: existing.get(m.id) ?? false,
              })),
            });
            toast.success('Goal updated', `"${v.title}" saved.`);
          } else {
            addGoal(v);
            toast.success('Goal created', `"${v.title}" added to your goals.`);
          }
          setEditing(null);
        }}
        categories={data.categories}
        habits={data.habits}
        tasks={data.tasks}
        editing={editing}
      />

      <ConfirmDialog
        open={deleting !== null}
        title="Delete goal"
        message={`Delete "${deleting?.title}" and all of its milestones? This cannot be undone.`}
        confirmLabel="Delete"
        onConfirm={handleDelete}
        onCancel={() => setDeleting(null)}
      />

      <ConfirmDialog
        open={achieving !== null}
        title="Mark goal as achieved"
        message={`Complete "${achieving?.title}" and claim the +100 XP reward?`}
        confirmLabel="Achieve"
        onConfirm={handleAchieve}
        onCancel={() => setAchieving(null)}
      />
    </>
  );
}
