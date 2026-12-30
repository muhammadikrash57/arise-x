import { useState } from 'react';
import { ListTodo, Repeat, Target } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { TaskForm } from '../tasks/TaskForm';
import type { TaskFormValue } from '../tasks/TaskForm';
import { HabitForm } from '../habits/HabitForm';
import type { HabitFormValue } from '../habits/HabitForm';
import { GoalForm } from '../goals/GoalForm';
import type { GoalFormValue } from '../goals/GoalForm';
import { useApp } from '../../data/AppStore';
import { useToast } from '../ui/Toast';

type Kind = 'task' | 'habit' | 'goal';

interface QuickAddProps {
  open: boolean;
  onClose: () => void;
}

/** "+" quick add: pick what to create, then the matching form opens. */
export function QuickAdd({ open, onClose }: QuickAddProps) {
  const { data, addTask, addCategory, addHabit, addGoal } = useApp();
  const categories = data.categories;
  const toast = useToast();
  const [kind, setKind] = useState<Kind | null>(null);

  const closeAll = () => {
    setKind(null);
    onClose();
  };

  const handleTask = (v: TaskFormValue) => {
    if (!categories.includes(v.category)) addCategory(v.category);
    addTask(v);
    toast.success('Task created', `"${v.title}" added to your missions.`);
  };

  const handleHabit = (v: HabitFormValue) => {
    addHabit(v);
    toast.success('Habit created', `"${v.name}" is now part of your routine.`);
  };

  const handleGoal = (v: GoalFormValue) => {
    addGoal(v);
    toast.success('Goal created', `"${v.title}" added to your goals.`);
  };

  return (
    <>
      <Modal open={open && kind === null} onClose={closeAll} title="What would you like to add?" size="sm">
        <div className="quickadd-grid">
          <button type="button" className="quickadd-option" onClick={() => setKind('task')}>
            <span className="quickadd-icon quickadd-icon--red">
              <ListTodo size={22} />
            </span>
            <span className="quickadd-label">Task</span>
            <span className="quickadd-hint">Something to get done</span>
          </button>
          <button type="button" className="quickadd-option" onClick={() => setKind('habit')}>
            <span className="quickadd-icon quickadd-icon--cyan">
              <Repeat size={22} />
            </span>
            <span className="quickadd-label">Habit</span>
            <span className="quickadd-hint">A daily ritual to build</span>
          </button>
          <button type="button" className="quickadd-option" onClick={() => setKind('goal')}>
            <span className="quickadd-icon quickadd-icon--violet">
              <Target size={22} />
            </span>
            <span className="quickadd-label">Goal</span>
            <span className="quickadd-hint">A big outcome to chase</span>
          </button>
        </div>
      </Modal>

      <TaskForm
        open={open && kind === 'task'}
        onClose={closeAll}
        onSubmit={handleTask}
        categories={categories}
      />
      <HabitForm open={open && kind === 'habit'} onClose={closeAll} onSubmit={handleHabit} categories={categories} />
      <GoalForm
        open={open && kind === 'goal'}
        onClose={closeAll}
        onSubmit={handleGoal}
        categories={categories}
        habits={data.habits}
        tasks={data.tasks}
      />
    </>
  );
}
