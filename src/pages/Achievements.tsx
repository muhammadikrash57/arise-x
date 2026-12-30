import { useMemo } from 'react';
import { Trophy } from 'lucide-react';
import { useApp } from '../data/AppStore';
import { ACHIEVEMENTS } from '../data/achievements';
import { PageHeader } from '../components/layout/PageHeader';
import { GlassCard } from '../components/ui/GlassCard';
import { AchievementCard } from '../components/achievements/AchievementCard';
import { computeStats } from '../utils/selectors';

export function Achievements() {
  const { data } = useApp();
  const stats = useMemo(() => computeStats(data), [data]);
  const unlockedByCode = useMemo(
    () => new Map(data.achievements.map((a) => [a.code, a.unlockedAt])),
    [data.achievements],
  );
  const unlockedCount = data.achievements.length;
  const unlockedRecent = [...data.achievements]
    .sort((a, b) => b.unlockedAt.localeCompare(a.unlockedAt))
    .slice(0, 4);

  return (
    <>
      <PageHeader
        title="Achievements"
        subtitle={`${unlockedCount} of ${ACHIEVEMENTS.length} unlocked — every milestone matters.`}
      />

      {unlockedRecent.length > 0 && (
        <GlassCard className="recent-achievements">
          <div className="panel-head">
            <h2 className="panel-title">
              <Trophy size={16} /> Recently unlocked
            </h2>
          </div>
          <div className="recent-achievement-row">
            {unlockedRecent.map((a) => {
              const def = ACHIEVEMENTS.find((x) => x.code === a.code);
              if (!def) return null;
              return (
                <span key={a.code} className="recent-achievement">
                  <def.icon size={16} /> {def.title}
                </span>
              );
            })}
          </div>
        </GlassCard>
      )}

      <div className="achievement-grid">
        {ACHIEVEMENTS.map((def) => (
          <AchievementCard key={def.code} def={def} unlockedAt={unlockedByCode.get(def.code) ?? null} stats={stats} />
        ))}
      </div>
    </>
  );
}
