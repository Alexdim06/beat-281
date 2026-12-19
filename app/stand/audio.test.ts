import { describe, expect, it } from 'vitest';
import { comboFreq, isMuted, sfx, toggleMute, unlockAudio } from './audio';

describe('audio', () => {
  it('is a safe no-op without WebAudio (jsdom)', () => {
    expect(() => { unlockAudio(); unlockAudio(); Object.values(sfx).forEach((f) => f()); }).not.toThrow();
  });

  it('combo pitch rises by semitones and is capped', () => {
    expect(comboFreq(1)).toBeCloseTo(660);
    expect(comboFreq(13)).toBeCloseTo(1320);
    expect(comboFreq(8)).toBeGreaterThan(comboFreq(7));
    expect(comboFreq(1000)).toBe(comboFreq(19));
  });
  it('mute is remembered', () => {
    expect(toggleMute(true)).toBe(true);
    expect(isMuted()).toBe(true);
    expect(localStorage.getItem('skyline:muted')).toBe('1');
    expect(() => { sfx.hit(5); sfx.perfect(); sfx.crack(); }).not.toThrow();
    expect(toggleMute()).toBe(false);
  });
});
