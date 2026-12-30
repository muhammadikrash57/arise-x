import { describe, expect, it } from 'vitest';
import { levelFromXp, levelsGained, levelTitle, xpProgress } from './xp';

describe('levelFromXp', () => {
  it('starts at level 1 needing 100 XP', () => {
    expect(levelFromXp(0)).toEqual({ level: 1, current: 0, needed: 100 });
    expect(levelFromXp(99)).toEqual({ level: 1, current: 99, needed: 100 });
  });

  it('crosses into level 2 at exactly 100 XP', () => {
    expect(levelFromXp(100)).toEqual({ level: 2, current: 0, needed: 150 });
  });

  it('applies the +50 XP per level curve', () => {
    // 100 (→2) + 150 (→3) = 250 XP exactly reaches level 3.
    expect(levelFromXp(250)).toEqual({ level: 3, current: 0, needed: 200 });
    // One more XP puts 1 into level 3.
    expect(levelFromXp(251)).toEqual({ level: 3, current: 1, needed: 200 });
  });

  it('clamps negative XP to zero', () => {
    expect(levelFromXp(-5)).toEqual({ level: 1, current: 0, needed: 100 });
  });

  it('handles high XP values', () => {
    const info = levelFromXp(10000);
    expect(info.level).toBeGreaterThan(1);
    expect(info.current).toBeGreaterThanOrEqual(0);
    expect(info.current).toBeLessThan(info.needed);
  });
});

describe('xpProgress', () => {
  it('is 0% with no XP', () => {
    expect(xpProgress(0)).toBe(0);
  });

  it('is 50% halfway through level 1', () => {
    expect(xpProgress(50)).toBe(50);
  });

  it('never exceeds 100%', () => {
    expect(xpProgress(100)).toBe(0); // rolled into level 2
    expect(xpProgress(99.999)).toBeLessThan(100);
  });
});

describe('levelsGained', () => {
  it('reports levels crossed between two XP totals', () => {
    expect(levelsGained(0, 100)).toEqual([2]);
    expect(levelsGained(99, 260)).toEqual([2, 3]);
    expect(levelsGained(100, 250)).toEqual([3]);
  });

  it('is empty when no level is crossed', () => {
    expect(levelsGained(10, 90)).toEqual([]);
    expect(levelsGained(200, 200)).toEqual([]);
  });
});

describe('levelTitle', () => {
  it('maps level ranges to titles', () => {
    expect(levelTitle(1).title).toBe('Beginner');
    expect(levelTitle(7).title).toBe('Consistent');
    expect(levelTitle(15).title).toBe('Disciplined');
    expect(levelTitle(25).title).toBe('Focused');
    expect(levelTitle(35).title).toBe('Elite');
    expect(levelTitle(45).title).toBe('Unstoppable');
    expect(levelTitle(50).title).toBe('Legendary');
    expect(levelTitle(500).title).toBe('Legendary');
  });
});
