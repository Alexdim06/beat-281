import { describe, expect, it } from 'vitest';
import { comboMult, isPerfect, nextCombo, tierFor, tierText } from './combo';

describe('combo and tiers', () => {
  it('tiers by ms with exclusive upper bounds', () => {
    expect(tierFor(199).label).toBe('ELITE');
    expect(tierFor(200).label).toBe('FAST');
    expect(tierFor(249).label).toBe('FAST');
    expect(tierFor(250).label).toBe('GOOD');
    expect(tierFor(499).label).toBe('OK');
    expect(tierFor(900).label).toBe('SLOW');
    expect(tierText(187.4)).toBe('ELITE 187 ms');
    expect(isPerfect(199)).toBe(true);
    expect(isPerfect(200)).toBe(false);
  });
  it('combo grows on hits, breaks on a miss, multiplier caps at x3', () => {
    let c = 0;
    for (let i = 0; i < 12; i++) c = nextCombo(c, true);
    expect(c).toBe(12);
    expect(comboMult(4)).toBe(1);
    expect(comboMult(5)).toBe(1.5);
    expect(comboMult(12)).toBe(2);
    expect(comboMult(500)).toBe(3);
    expect(nextCombo(c, false)).toBe(0);
  });
});
