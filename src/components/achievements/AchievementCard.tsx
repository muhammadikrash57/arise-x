import type { AchievementDef } from '../../data/achievements';
import { ProgressBar } from '../ui/ProgressBar';
import type { StatsSummary } from '../../utils/selectors';

interface AchievementCardProps {
  def: AchievementDef;
  unlockedAt: string | null;
  stats: StatsSummary;
}

export function AchievementCard({ def, unlockedAt, stats }: AchievementCardProps) {
  const unlocked = unlockedAt !== null;
  const progress = Math.min(def.max, def.compute(stats));
  const pct = (progress / def.max) * 100;

  return (
    <div className={`achievement-card${unlocked ? ' achievement-card--unlocked' : ''}`}>
      <div className={`achievement-icon${unlocked ? ' achievement-icon--unlocked' : ''}`}>
        <def.icon size={22} strokeWidth={1.7} />
      </div>
      <div className="achievement-info">
        <span className="achievement-title">{def.title}</span>
        <span className="achievement-desc">{def.description}</span>
        <span className="achievement-req">{def.requirement}</span>
        {unlocked ? (
          <span className="achievement-meta">
            Unlocked {new Date(unlockedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
          </span>
        ) : (
          <span className="achievement-meta">
            {Math.min(def.max, Math.floor(progress))}/{def.max}
          </span>
        )}
      </div>
      {!unlocked && <ProgressBar value={pct} size="sm" />}
    </div>
  );
}
