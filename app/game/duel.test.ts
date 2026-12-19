import { describe, expect, it } from 'vitest';
import data from '../data/pro-benchmarks.json';
import { createDuel, duelResolve, duelTarget, duelVerdict, duelWon, rivalFor, sampleProMs, stepLevel } from './duel';
import { mulberry32 } from './rng';

const q = data.quantilesMs;
describe('sampleProMs', () => {
  it('stays within p10..p90 and is deterministic', () => {
    const a = mulberry32(7), b = mulberry32(7);
    for (let i = 0; i < 2000; i++) {
      const x = sampleProMs(q, a), y = sampleProMs(q, b);
      expect(x).toBe(y); expect(x).toBeGreaterThanOrEqual(q[10]); expect(x).toBeLessThanOrEqual(q[90]);
    }
  });
  it('fixed seed gives a fixed value; level shifts the median', () => {
    expect(sampleProMs(q, () => 0.5)).toBe(q[50]);
    expect(sampleProMs(q, () => 0.5, 10)).toBe(q[10]);
    const r = mulberry32(1), fast = Array.from({ length: 500 }, () => sampleProMs(q, r, 10)), r2 = mulberry32(1), slow = Array.from({ length: 500 }, () => sampleProMs(q, r2, 50));
    expect(fast.reduce((s, v) => s + v) / 500).toBeLessThan(slow.reduce((s, v) => s + v) / 500);
  });
});
describe('rivalFor / level', () => {
  it('is stable, fictional and carries the level', () => {
    const r = rivalFor('2026-12-19', 25);
    expect(r).toEqual(rivalFor('2026-12-19', 25));
    expect(r.name).toMatch(/^RIVAL-\d{2}$/); expect(r.percentile).toBe(25);
  });
  it('win steps harder, loss keeps, floor at p10', () => {
    expect(stepLevel(50, true)).toBe(25); expect(stepLevel(25, true)).toBe(10); expect(stepLevel(10, true)).toBe(10);
    expect(stepLevel(50, false)).toBe(50); expect(stepLevel(10, false)).toBe(10);
  });
});
describe('duel', () => {
  it('hides when pro data is unavailable', () => expect(createDuel({ available: false }, 'd', 50, 1)).toBeNull());
  it('scores rounds and words the verdict', () => {
    const d = createDuel(data as any, '2026-12-19', 50, 3)!;
    duelTarget(d, 100); duelResolve(d, 1); duelTarget(d, 200); duelResolve(d, null);
    expect(d.wins).toBe(1); expect(d.losses).toBe(1); expect(duelWon(d)).toBe(false);
    duelTarget(d, 300); duelResolve(d, 1);
    expect(duelVerdict(d)).toBe(`You beat ${d.rival.name} 2-1 | rival p50 = ${q[50]} ms, pro tier-1 matches 2025 (GRID)`);
  });
});

describe('one target decides exactly one round', () => {
  const mk = () => createDuel(data as never, '2026-12-18', 50, 1)!;
  it('ignores a second resolve for the same target (double click, late expiry)', () => {
    const d = mk(); duelTarget(d, 1000);
    duelResolve(d, 200); duelResolve(d, null); duelResolve(d, 150);
    expect(d.wins + d.losses).toBe(1);
  });
  it('a new target resolves again; wins + losses never exceed targets', () => {
    const d = mk();
    for (let n = 1; n <= 5; n++) { duelTarget(d, n * 1000); duelResolve(d, null); duelResolve(d, 100); }
    expect(d.wins + d.losses).toBe(5);
  });
});
