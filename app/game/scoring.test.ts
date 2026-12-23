import { describe, expect, it } from 'vitest';
import { makeCallsign } from './callsign';
import { mulberry32 } from './rng';
import { flickScore, hitbackScore, median, medianReactionMs, reactionSpeed, totalScore, trackScore } from './scoring';

describe('scoring', () => {
  it('no clicks / all misses score 0', () => {
    expect(flickScore(20, 0, 0, 0)).toBe(0);
    expect(flickScore(20, 0, 15, 0)).toBe(0);
    expect(flickScore(0, 0, 0, 0)).toBe(0);
    expect(trackScore(0, 20000)).toBe(0);
    expect(trackScore(0, 0)).toBe(0);
    expect(hitbackScore(15, 0, 6, 0, 0)).toBe(0);
    expect(hitbackScore(0, 0, 0, 0, 0)).toBe(0);
  });
  it('perfect play is ~3000, never above', () => {
    expect(flickScore(20, 20, 20, 20)).toBe(3000);
    expect(trackScore(25000, 20000)).toBe(3000);
    expect(hitbackScore(15, 15, 6, 0, 15)).toBe(3000);
  });
  it('false shots are penalised and clamp at 0', () => {
    expect(hitbackScore(15, 15, 6, 1, 15)).toBeLessThan(hitbackScore(15, 15, 6, 0, 15));
    expect(hitbackScore(15, 1, 6, 6, 0)).toBe(0);
  });
  it('hitback off-target clicks cost a small penalty', () => {
    expect(hitbackScore(15, 15, 6, 0, 15, 2)).toBe(3000 - 2 * 50);
    expect(hitbackScore(15, 1, 6, 0, 0, 100)).toBe(0);
  });
  it('misses lower flick score', () => {
    expect(flickScore(20, 20, 30, 20)).toBeLessThan(flickScore(20, 20, 20, 20));
  });
  it('reactionSpeed bounds', () => {
    expect(reactionSpeed(100)).toBe(1);
    expect(reactionSpeed(2000)).toBe(0);
  });
  it('median handles empty, odd, even', () => {
    expect(median([])).toBe(0);
    expect(median([300, 100, 200])).toBe(200);
    expect(median([100, 200])).toBe(150);
  });
  it('medianReactionMs uses HIT BACK only and is 0 with no reactions', () => {
    expect(medianReactionMs([])).toBe(0);
    expect(medianReactionMs([
      { id: 'flick', score: 1, accuracy: 1, reactionsMs: [300] },
      { id: 'track', score: 1, accuracy: 1, reactionsMs: [1] },
      { id: 'hitback', score: 1, accuracy: 1, reactionsMs: [400, 500] },
    ])).toBe(450);
    expect(totalScore([{ id: 'flick', score: 5, accuracy: 0, reactionsMs: [] }, { id: 'track', score: 7, accuracy: 0, reactionsMs: [] }])).toBe(12);
  });
});

describe('rng + callsign', () => {
  it('is deterministic', () => {
    const a = mulberry32(42), b = mulberry32(42);
    for (let i = 0; i < 5; i++) expect(a()).toBe(b());
  });
  it('callsign format', () => {
    const r = mulberry32(7);
    for (let i = 0; i < 200; i++) expect(makeCallsign(r)).toMatch(/^[A-Z]+-[A-Z]+-\d{2}$/);
  });
});
