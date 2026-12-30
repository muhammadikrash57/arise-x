import { achievementByCode } from '../data/achievements';
import { useToast } from '../components/ui/Toast';
import { levelTitle } from '../utils/xp';
import { playChime, playTick } from '../utils/sounds';
import type { Reward } from '../types/models';

/** Uniform toast feedback for actions that return a Reward. */
export function useRewardToast() {
  const toast = useToast();

  return (reward: Reward | null, verb: string) => {
    if (!reward || reward.xp <= 0) return;
    // Subtle audio feedback: a tick for small completions, a chime for focus.
    if (verb === 'Focus session complete') playChime();
    else playTick();
    const bonus = reward.totalXp - reward.xp;
    toast.success(
      verb,
      bonus > 0 ? `+${reward.totalXp} XP earned (incl. +${bonus} bonus)` : `+${reward.xp} XP earned`,
    );
    for (const code of reward.unlockedCodes) {
      const def = achievementByCode(code);
      if (def) toast.achievement(`Achievement unlocked — ${def.title}`, def.description);
    }
    for (const level of reward.newLevels) {
      const title = levelTitle(level);
      toast.achievement(`Level ${level} — ${title.title}`, 'Your discipline is compounding.');
    }
  };
}
