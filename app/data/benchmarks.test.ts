import { describe, expect, it } from 'vitest';
import { compareToPros, compareWith, factsFrom, LINEUP, lineupBeaten, proFacts, shareSlower } from './benchmarks';
import data from './pro-benchmarks.json';

// Fake, synthetic table: quantiles 100, 104, ..., 500 ms (uniform). Not real data.
const fake = { available: true, metricLabel: 'synthetic', source: 'test', n: 5000, quantilesMs: Array.from({ length: 101 }, (_, k) => 100 + 4 * k) };

describe('benchmarks', () => {
  it('interpolates share of slower samples', () => {
    expect(shareSlower(fake.quantilesMs, 300)).toBeCloseTo(50);
    expect(shareSlower(fake.quantilesMs, 202)).toBeCloseTo(74.5);
    expect(shareSlower(fake.quantilesMs, 50)).toBe(100);
    expect(shareSlower(fake.quantilesMs, 900)).toBe(0);
  });

  it('handles flat quantile runs', () => {
    const q = Array.from({ length: 101 }, (_, k) => (k < 50 ? 200 : 200 + k));
    expect(shareSlower(q, 200)).toBeCloseTo(51);
  });

  it('builds a clamped, rounded comparison', () => {
    expect(compareWith(fake, 300)).toEqual({ percentile: 50, n: 5000, metricLabel: 'synthetic', source: 'test' });
    expect(compareWith(fake, 10)!.percentile).toBe(99);
    expect(compareWith(fake, 9999)!.percentile).toBe(1);
  });

  it('returns null when unavailable or input invalid', () => {
    expect(compareWith({ available: false }, 300)).toBeNull();
    expect(compareWith(fake, NaN)).toBeNull();
    expect(compareWith({ ...fake, quantilesMs: [1, 2] }, 300)).toBeNull();
  });

  it('bundled file: null if unavailable, else a valid comparison', () => {
    const r = compareToPros(250);
    if (!data.available) expect(r).toBeNull();
    else expect(r!.percentile).toBeGreaterThanOrEqual(1);
  });

  it('counts the line-up medians a time beats; ties and missing times do not count', () => {
    const all = LINEUP.map(p => p.medianMs), fastest = Math.min(...all);
    expect(LINEUP).toHaveLength(5);
    expect(LINEUP.every(p => p.n >= 100)).toBe(true);
    expect(lineupBeaten(fastest - 1)).toBe(5);
    expect(lineupBeaten(fastest)).toBe(4);
    expect(lineupBeaten(Math.max(...all))).toBe(0);
    expect(lineupBeaten(0)).toBe(0);
  });

  it('builds attract facts from the table, nothing when unavailable', () => {
    const f = factsFrom(fake);
    expect(f[0]).toContain('300 ms');
    expect(f[1]).toContain('140 ms');
    expect(f[3]).toContain('5,000');
    expect(factsFrom({ available: false })).toEqual([]);
    expect(proFacts().length).toBeGreaterThan(0);
  });
});
