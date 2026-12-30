/** XP and level curve. */

export interface LevelInfo {
  level: number;
  /** XP accumulated inside the current level. */
  current: number;
  /** XP required to reach the next level. */
  needed: number;
}

export interface LevelTitle {
  /** Title for the range, e.g. "Disciplined". */
  title: string;
  /** Accent color token used by the UI. */
  color: string;
}

/**
 * Level titles by range. Ranges are ordered from lowest to highest; the
 * first range whose max is >= the level wins (50+ is open-ended).
 */
const LEVEL_TITLE_RANGES: { min: number; max: number | null; title: string; color: string }[] = [
  { min: 1, max: 4, title: 'Beginner', color: 'var(--text-dim)' },
  { min: 5, max: 9, title: 'Consistent', color: 'var(--cyan)' },
  { min: 10, max: 19, title: 'Disciplined', color: 'var(--violet)' },
  { min: 20, max: 29, title: 'Focused', color: 'var(--success)' },
  { min: 30, max: 39, title: 'Elite', color: 'var(--warning)' },
  { min: 40, max: 49, title: 'Unstoppable', color: 'var(--accent)' },
  { min: 50, max: null, title: 'Legendary', color: 'var(--accent)' },
];

export function levelTitle(level: number): LevelTitle {
  const range = LEVEL_TITLE_RANGES.find((r) => level >= r.min && (r.max === null || level <= r.max));
  return range
    ? { title: range.title, color: range.color }
    : { title: 'Legendary', color: 'var(--accent)' };
}

/**
 * XP curve: level 1 → 2 costs 100 XP, then +50 XP per level
 * (100, 150, 200, 250, …). Keeps early progression snappy and
 * later levels meaningful.
 */
export function levelFromXp(xp: number): LevelInfo {
  let level = 1;
  let remaining = Math.max(0, Math.floor(xp));
  let need = 100;
  while (remaining >= need) {
    remaining -= need;
    level += 1;
    need = 100 + (level - 1) * 50;
  }
  return { level, current: remaining, needed: need };
}

export function xpProgress(xp: number): number {
  const { current, needed } = levelFromXp(xp);
  return needed > 0 ? Math.min(100, (current / needed) * 100) : 100;
}

/** Levels crossed when XP goes from `fromXp` to `toXp` (e.g. 11 → 13 gives [12, 13]). */
export function levelsGained(fromXp: number, toXp: number): number[] {
  const before = levelFromXp(fromXp).level;
  const after = levelFromXp(toXp).level;
  const gained: number[] = [];
  for (let lv = before + 1; lv <= after; lv++) gained.push(lv);
  return gained;
}
