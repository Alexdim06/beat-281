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
  it('is unnamed and gets faster with the level', () => {
    expect([50, 35, 25].map(n => rivalFor(n).name)).toEqual(['PRO', 'FAST PRO', 'TOP PRO']); expect(rivalFor(35).percentile).toBe(35);
  });
  it('win steps harder, loss keeps, floor at p25', () => {
    expect(stepLevel(50, true)).toBe(35); expect(stepLevel(35, true)).toBe(25); expect(stepLevel(25, true)).toBe(25);
    expect(stepLevel(50, false)).toBe(50); expect(stepLevel(25, false)).toBe(25);
  });
  it('the hardest rival can still be beaten by a quick human', () => {
    const r = mulberry32(5), t = Array.from({ length: 1000 }, () => sampleProMs(q, r, stepLevel(35, true)));
    expect(t.filter(ms => ms > 220).length).toBeGreaterThan(100); // more than one target in ten
  });
});
describe('duel', () => {
  it('hides when pro data is unavailable', () => expect(createDuel({ available: false }, 50, 1)).toBeNull());
  it('scores rounds and words the verdict', () => {
    const d = createDuel(data as any, 50, 3)!;
    duelTarget(d, 100); duelResolve(d, 1); duelTarget(d, 200); duelResolve(d, null);
    expect(d.wins).toBe(1); expect(d.losses).toBe(1); expect(duelWon(d)).toBe(false);
    duelTarget(d, 300); duelResolve(d, 1);
    expect(duelVerdict(d)).toBe(`YOU SHOT FIRST 2 OF 3 TIMES, THE PRO 1 | rival p50 = ${q[50]} ms, pro tier-1 matches 2025 (GRID)`);
  });
});

describe('one target decides exactly one round', () => {
  const mk = () => createDuel(data as never, 50, 1)!;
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
