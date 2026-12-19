import { describe, expect, it } from 'vitest';
import { dailySeed, dateKey } from './daily';
import { createPhase, updatePhase } from './phases';
import { mulberry32 } from './rng';

describe('daily challenge', () => {
  it('formats local dates and seeds per day', () => {
    expect(dateKey(new Date(2026, 0, 5, 23, 59).getTime())).toBe('2026-01-05');
    expect(dailySeed('2026-01-05')).toBe(dailySeed('2026-01-05'));
    expect(dailySeed('2026-01-05')).not.toBe(dailySeed('2026-01-06'));
  });
  it('same day seed gives the same flick target sequence', () => {
    const seq = () => {
      const r = mulberry32(dailySeed('2026-01-05')), p = createPhase('flick', (r() * 2 ** 32) >>> 0, 0);
      const out: number[] = [];
      for (let now = 0; now < 8000 && out.length < 5; now += 16) {
        const was = p.t.alive; updatePhase(p, now, false, 0, 0);
        if (p.t.alive && !was) out.push(Math.round(p.t.x), Math.round(p.t.y));
      }
      return out;
    };
    expect(seq()).toEqual(seq());
    expect(seq().length).toBeGreaterThan(4);
  });
});
