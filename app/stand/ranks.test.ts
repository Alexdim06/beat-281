import { describe, expect, it } from 'vitest';
import { rankFor, scorePercentile } from './ranks';

const pool = Array.from({ length: 100 }, (_, i) => i * 100); // 0..9900

describe('ranks', () => {
  it('percentile needs a pool and counts ties half', () => {
    expect(scorePercentile(500, [1, 2, 3])).toBeNull();
    expect(scorePercentile(5000, pool)).toBe(50.5);
    expect(scorePercentile(10000, pool)).toBe(100);
    expect(scorePercentile(0, [5, 5, 5, 5, 5])).toBe(0);
    expect(scorePercentile(5, [5, 5, 5, 5, 5])).toBe(50);
  });
  it('titles climb with both percentiles', () => {
    expect(rankFor(0, pool, 5).title).toBe('Bronze');
    expect(rankFor(4500, pool, 50).title).toBe('Silver');
    expect(rankFor(7000, pool, 70).title).toBe('Gold');
    expect(rankFor(9000, pool, 90).title).toBe('Platinum');
    expect(rankFor(9900, pool, 99).title).toBe('Skyline');
    expect(rankFor(9900, pool, 5).title).toBe('Gold'); // one strong signal is not enough for the top
  });
  it('falls back to a single signal, then to Bronze', () => {
    expect(rankFor(1, [1], 99).title).toBe('Skyline');
    expect(rankFor(9900, pool, null).title).toBe('Skyline');
    expect(rankFor(1, [1], null).title).toBe('Bronze');
  });
});
