import { useEffect, useState } from 'react';

export interface XpBurstData {
  xp: number;
  key: number;
}

/** Floating "+XP" animation that replays whenever `burst.key` changes. */
export function XpBurst({ burst }: { burst: XpBurstData | null }) {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if (!burst || burst.key === 0) return;
    setVisible(true);
    const t = window.setTimeout(() => setVisible(false), 1100);
    return () => window.clearTimeout(t);
  }, [burst]);
  if (!visible) return null;
  return (
    <span className="xp-burst" onAnimationEnd={() => setVisible(false)}>
      +{burst?.xp ?? 0} XP
    </span>
  );
}
