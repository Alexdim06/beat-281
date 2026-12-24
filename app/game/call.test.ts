import { describe, expect, it } from 'vitest';
import data from '../data/pro-calls.json';
import { createCall, pressCall, updateCall } from './call';
import { mulberry32 } from './rng';

type Situation = { attackers: number; defenders: number; armed: boolean; winPct: number };
const OPEN = 4000, REVEAL = 1600, START = 10000;
const key = (s: Situation) => `${s.attackers}/${s.defenders}/${s.armed}`;
const gap = (a: Situation, b: Situation) => Math.abs(a.winPct - b.winPct);
const easy = (a: Situation, b: Situation) => a.armed === b.armed && (
  (a.attackers > b.attackers && a.defenders < b.defenders) ||
  (b.attackers > a.attackers && b.defenders < a.defenders)
);
const distance = (n: number, index: number) => index === 0 ? Math.max(0, 25 - n) :
  index === 1 ? Math.max(15 - n, 0, n - 24) : Math.max(8 - n, 0, n - 14);
const winner = (left: Situation, right: Situation) => left.winPct > right.winPct ? 'left' : 'right';
const xFor = (side: 'left' | 'right') => side === 'left' ? 200 : 1200;
const other = (side: 'left' | 'right') => side === 'left' ? 'right' : 'left';
const start = (seed = 1, situations: readonly Situation[] = data.situations) =>
  createCall(situations, mulberry32(seed), START);

function bestDistance(situations: readonly Situation[], used: Set<string>, index: number) {
  let best = Infinity;
  for (let i = 0; i < situations.length; i++) for (let j = i + 1; j < situations.length; j++) {
    const a = situations[i], b = situations[j], diff = gap(a, b);
    if (!used.has(key(a)) && !used.has(key(b)) && key(a) !== key(b) && diff >= 8 && !easy(a, b)) {
      best = Math.min(best, distance(diff, index));
    }
  }
  return best;
}

describe('THE CALL', () => {
  it('plays twenty seeded runs, showing legal, non-repeating pairs and both answer sides', () => {
    const firstTwo = new Set<string>();
    for (let seed = 0; seed < 20; seed++) {
      const state = start(seed), same = start(seed), used = new Set<string>(), sides = new Set<string>();
      const answers: string[] = [];
      let total = 0;
      for (let i = 0; i < 3; i++) {
        const now = START + i * (OPEN + REVEAL);
        updateCall(state, now); updateCall(same, now);
        expect(state.phase).toBe('open');
        expect(state.index).toBe(i);
        expect(state.timeLeft).toBe(OPEN);
        expect(state.answer).toBeNull();
        expect(state.chosen).toBeNull();
        expect([state.left, state.right]).toEqual([same.left, same.right]);
        expect(data.situations).toContainEqual(state.left);
        expect(data.situations).toContainEqual(state.right);
        expect(used.has(key(state.left))).toBe(false);
        expect(used.has(key(state.right))).toBe(false);
        expect(key(state.left)).not.toBe(key(state.right));
        expect(gap(state.left, state.right)).toBeGreaterThanOrEqual(8);
        expect(easy(state.left, state.right)).toBe(false);
        expect(distance(gap(state.left, state.right), i)).toBe(bestDistance(data.situations, used, i));
        used.add(key(state.left)); used.add(key(state.right));
        const correct = winner(state.left, state.right);
        sides.add(correct); answers.push(correct);
        const elapsed = i === 0 ? 250 : i === 1 ? 2000 : 3999;
        const chosen = i === 1 ? other(correct) : correct;
        pressCall(state, xFor(chosen), now + elapsed);
        if (chosen === correct) total += 200 + Math.round(100 * (OPEN - elapsed) / (OPEN - 250));
        expect(state.chosen).toBe(chosen);
        expect(state.points).toBe(total);
        updateCall(state, now + OPEN - 1);
        expect(state.phase).toBe('open'); expect(state.timeLeft).toBe(1);
        updateCall(state, now + OPEN);
        expect(state.phase).toBe('answer'); expect(state.timeLeft).toBe(REVEAL);
        expect(state.answer).toBe(correct); expect(state.chosen).toBe(chosen);
        updateCall(state, now + OPEN + REVEAL - 1);
        expect(state.phase).toBe('answer'); expect(state.timeLeft).toBe(1);
      }
      expect(sides.size).toBe(2);
      firstTwo.add(answers.slice(0, 2).join('/'));
      expect(total).toBeLessThanOrEqual(900);
      updateCall(state, START + 3 * (OPEN + REVEAL));
      expect(state.phase).toBe('done'); expect(state.timeLeft).toBe(0); expect(state.points).toBe(total);
    }
    expect([...firstTwo].some(s => s === 'left/left' || s === 'right/right')).toBe(true);
    expect([...firstTwo].some(s => s === 'left/right' || s === 'right/left')).toBe(true);
  });

  it('ignores a press at 249 ms but accepts one at 250 ms', () => {
    const state = start(), correct = winner(state.left, state.right);
    pressCall(state, xFor(correct), START + 249);
    expect(state.chosen).toBeNull(); expect(state.points).toBe(0);
    pressCall(state, xFor(correct), START + 250);
    expect(state.chosen).toBe(correct); expect(state.points).toBe(300);
  });

  it('keeps the first choice when pressed twice', () => {
    const state = start(), correct = winner(state.left, state.right);
    pressCall(state, xFor(other(correct)), START + 300);
    pressCall(state, xFor(correct), START + 350);
    expect(state.chosen).toBe(other(correct)); expect(state.points).toBe(0);
    updateCall(state, START + OPEN);
    expect(state.answer).toBe(correct); expect(state.chosen).toBe(other(correct));
  });

  it('awards at most 900 points across three fastest correct answers', () => {
    const state = start();
    for (let i = 0; i < 3; i++) {
      const now = START + i * (OPEN + REVEAL);
      updateCall(state, now);
      pressCall(state, xFor(winner(state.left, state.right)), now + 250);
      expect(state.points).toBe((i + 1) * 300);
    }
    updateCall(state, START + 3 * (OPEN + REVEAL));
    expect(state.phase).toBe('done'); expect(state.points).toBe(900);
  });

  it('rejects presses after the timer and scores unanswered calls as zero', () => {
    const state = start(), correct = winner(state.left, state.right);
    pressCall(state, xFor(correct), START + OPEN);
    expect(state.phase).toBe('answer'); expect(state.answer).toBe(correct);
    expect(state.chosen).toBeNull(); expect(state.points).toBe(0);
    pressCall(state, xFor(correct), START + OPEN + 1);
    expect(state.chosen).toBeNull(); expect(state.points).toBe(0);
    updateCall(state, START + 3 * (OPEN + REVEAL));
    expect(state.phase).toBe('done'); expect(state.points).toBe(0);
  });

  it('catches up on a late frame without extending a call or inventing answers', () => {
    const state = start();
    updateCall(state, START + OPEN + REVEAL + 300);
    expect(state.phase).toBe('open'); expect(state.index).toBe(1);
    expect(state.timeLeft).toBe(OPEN - 300); expect(state.chosen).toBeNull();
    updateCall(state, START + 3 * (OPEN + REVEAL) + 9999);
    expect(state.phase).toBe('done'); expect(state.timeLeft).toBe(0); expect(state.points).toBe(0);
    pressCall(state, 200, START + 3 * (OPEN + REVEAL) + 10000);
    expect(state.phase).toBe('done'); expect(state.points).toBe(0);
  });

  it('maps the field halves at x=800 and rejects off-field presses', () => {
    const state = start();
    pressCall(state, -1, START + 300); pressCall(state, 1600, START + 300);
    expect(state.chosen).toBeNull();
    pressCall(state, 800, START + 300);
    expect(state.chosen).toBe('right');
    const second = start();
    pressCall(second, 799, START + 300);
    expect(second.chosen).toBe('left');
  });

  it('uses the nearest available gap when a preferred band is empty', () => {
    const situations = [0, 0, 10, 40, 40, 50].map((winPct, i) => ({
      attackers: i % 5 + 1, defenders: i % 5 + 1, armed: i === 5, winPct,
    }));
    const state = start(7, situations), used = new Set<string>();
    let fallbacks = 0;
    for (let i = 0; i < 3; i++) {
      updateCall(state, START + i * (OPEN + REVEAL));
      expect(distance(gap(state.left, state.right), i)).toBe(bestDistance(situations, used, i));
      if (distance(gap(state.left, state.right), i) > 0) fallbacks++;
      expect(gap(state.left, state.right)).toBeGreaterThanOrEqual(8);
      used.add(key(state.left)); used.add(key(state.right));
    }
    expect(fallbacks).toBeGreaterThan(0);
    updateCall(state, START + 3 * (OPEN + REVEAL));
    expect(state.phase).toBe('done');
  });

  it('rejects data that cannot supply three distinct legal pairs', () => {
    const situations = [0, 1, 2, 3, 4].map(i => ({
      attackers: i + 1, defenders: i + 1, armed: false, winPct: i * 20,
    }));
    expect(() => start(1, situations)).toThrow(RangeError);
    expect(() => start(1, [...situations, situations[0]])).toThrow(RangeError);
  });

  it('does not skip a nearer gap merely to force three calls', () => {
    const situations = [0, 0, 0, 30, 40, 50].map((winPct, i) => ({
      attackers: i % 5 + 1, defenders: i % 5 + 1, armed: i === 5, winPct,
    }));
    expect(() => start(1, situations)).toThrow(RangeError);
  });

  it('rejects obvious same-device pairs but permits them with different device states', () => {
    const dominated = [[1, 5], [2, 4], [3, 3], [4, 2], [5, 1], [1, 4]].map(([attackers, defenders], i) => ({
      attackers, defenders, armed: false, winPct: i * 18,
    }));
    expect(() => start(1, dominated)).toThrow(RangeError);

    const mixed = [false, true].flatMap(armed => [1, 2, 3].map(attackers => ({
      attackers, defenders: 6 - attackers, armed, winPct: armed ? 60 : 5,
    })));
    let opposingAdvantages = false;
    for (let seed = 0; seed < 20; seed++) {
      const state = start(seed, mixed);
      for (let i = 0; i < 3; i++) {
        updateCall(state, START + i * (OPEN + REVEAL));
        expect(state.left.armed).not.toBe(state.right.armed);
        if (state.left.attackers !== state.right.attackers) opposingAdvantages = true;
      }
    }
    expect(opposingAdvantages).toBe(true);
  });
});