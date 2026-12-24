import { describe, expect, it } from 'vitest';
import data from '../data/pro-calls.json';
import { CALL_MS, createCall, pressCall, updateCall } from './call';
import { mulberry32 } from './rng';

type Situation = { attackers: number; defenders: number; armed: boolean; winPct: number };
type Side = 'left' | 'right';
const OPEN = 4000, SLOT = 5600, START = 10000;
const GAPS = [30, 20, 12];
const key = (s: Situation) => `${s.attackers}/${s.defenders}/${s.armed}`;
const xFor = (side: Side) => side === 'left' ? 200 : 1200;
const other = (side: Side): Side => side === 'left' ? 'right' : 'left';
const start = (seed = 1, situations: readonly Situation[] = data.situations) =>
  createCall(situations, mulberry32(seed), START);
const correctSide = (state: ReturnType<typeof start>): Side =>
  state.left === state.situation.winPct ? 'left' : 'right';
const fixture = (shares: number[]): Situation[] => shares.map((winPct, i) => ({
  attackers: i + 1, defenders: 1, armed: false, winPct,
}));

describe('THE CALL', () => {
  it('plays twenty deterministic complete runs with legal situations, decoys and varied answers', () => {
    expect(CALL_MS).toBe(16800);
    for (let seed = 0; seed < 20; seed++) {
      const state = start(seed), same = start(seed);
      const used = new Set<string>(), sides = new Set<Side>(), directions = new Set<boolean>();
      let total = 0;
      for (let i = 0; i < 3; i++) {
        const now = START + i * SLOT;
        updateCall(state, now); updateCall(same, now);
        expect(state.phase).toBe('open');
        expect(state.index).toBe(i);
        expect(state.timeLeft).toBe(OPEN);
        expect(state.answer).toBeNull(); expect(state.chosen).toBeNull();
        expect([state.situation, state.left, state.right]).toEqual([same.situation, same.left, same.right]);
        expect(data.situations.some(s => key(s) === key(state.situation) &&
          s.winPct === state.situation.winPct)).toBe(true);
        expect(state.situation.winPct).toBeGreaterThanOrEqual(10);
        expect(state.situation.winPct).toBeLessThanOrEqual(90);
        expect(used.has(key(state.situation))).toBe(false);
        used.add(key(state.situation));
        expect(typeof state.left).toBe('number'); expect(typeof state.right).toBe('number');
        expect([state.left, state.right].filter(value => value === state.situation.winPct)).toHaveLength(1);
        expect(state.left).toBeGreaterThanOrEqual(3); expect(state.left).toBeLessThanOrEqual(97);
        expect(state.right).toBeGreaterThanOrEqual(3); expect(state.right).toBeLessThanOrEqual(97);
        expect(Math.abs(state.left - state.right)).toBe(GAPS[i]);
        const correct = correctSide(state);
        sides.add(correct);
        directions.add(state.situation.winPct > (correct === 'left' ? state.right : state.left));
        const elapsed = [250, 2000, 3999][i];
        const chosen = i === 1 ? other(correct) : correct;
        pressCall(state, xFor(chosen), now + elapsed);
        pressCall(same, xFor(chosen), now + elapsed);
        if (chosen === correct) total += 200 + Math.round(100 * (OPEN - elapsed) / 3750);
        expect(state.phase).toBe('answer'); expect(state.answer).toBe(correct);
        expect(state.chosen).toBe(chosen); expect(state.points).toBe(total);
        expect(state.timeLeft).toBe(SLOT - elapsed);
        expect([state.phase, state.answer, state.chosen, state.points, state.timeLeft])
          .toEqual([same.phase, same.answer, same.chosen, same.points, same.timeLeft]);
        updateCall(state, now + SLOT - 1); updateCall(same, now + SLOT - 1);
        expect(state.phase).toBe('answer'); expect(state.timeLeft).toBe(1);
        expect(state.answer).toBe(correct); expect(state.chosen).toBe(chosen);
      }
      expect(sides.size).toBe(2); expect(directions.size).toBe(2);
      expect(total).toBeLessThanOrEqual(900);
      updateCall(state, START + CALL_MS); updateCall(same, START + CALL_MS);
      expect(state.phase).toBe('done'); expect(state.timeLeft).toBe(0); expect(state.points).toBe(total);
      expect([state.phase, state.points, state.timeLeft]).toEqual([same.phase, same.points, same.timeLeft]);
    }
  });

  it('ignores 249 ms and immediately reveals a correct press at 250 ms', () => {
    const state = start(), correct = correctSide(state);
    pressCall(state, xFor(correct), START + 249);
    expect(state.phase).toBe('open'); expect(state.timeLeft).toBe(OPEN - 249);
    expect(state.answer).toBeNull(); expect(state.chosen).toBeNull(); expect(state.points).toBe(0);
    pressCall(state, xFor(correct), START + 250);
    expect(state.phase).toBe('answer'); expect(state.timeLeft).toBe(SLOT - 250);
    expect(state.answer).toBe(correct); expect(state.chosen).toBe(correct); expect(state.points).toBe(300);
    updateCall(state, START + OPEN - 1);
    expect(state.phase).toBe('answer'); expect(state.timeLeft).toBe(SLOT - OPEN + 1);
  });

  it('reveals a wrong choice immediately and ignores duplicate presses', () => {
    const state = start(), correct = correctSide(state), chosen = other(correct);
    pressCall(state, xFor(chosen), START + 300);
    expect(state.phase).toBe('answer'); expect(state.answer).toBe(correct);
    expect(state.chosen).toBe(chosen); expect(state.points).toBe(0);
    pressCall(state, xFor(correct), START + 350);
    expect(state.phase).toBe('answer'); expect(state.answer).toBe(correct);
    expect(state.chosen).toBe(chosen); expect(state.points).toBe(0);
    expect(state.timeLeft).toBe(SLOT - 350);
  });

  it('scores three fastest correct answers as 900 without shortening the slots', () => {
    const state = start();
    for (let i = 0; i < 3; i++) {
      const now = START + i * SLOT;
      updateCall(state, now);
      expect(state.index).toBe(i); expect(state.phase).toBe('open');
      pressCall(state, xFor(correctSide(state)), now + 250);
      expect(state.points).toBe((i + 1) * 300);
      updateCall(state, now + SLOT - 1);
      expect(state.index).toBe(i); expect(state.phase).toBe('answer'); expect(state.timeLeft).toBe(1);
    }
    updateCall(state, START + CALL_MS);
    expect(state.phase).toBe('done'); expect(state.timeLeft).toBe(0); expect(state.points).toBe(900);
  });

  it('rounds the speed bonus at intermediate times', () => {
    const state = start();
    let total = 0;
    for (const [i, elapsed] of [1234, 2000, 3200].entries()) {
      const now = START + i * SLOT;
      updateCall(state, now);
      const correct = correctSide(state);
      pressCall(state, xFor(correct), now + elapsed);
      total += 200 + Math.round(100 * (OPEN - elapsed) / 3750);
      expect(state.phase).toBe('answer'); expect(state.answer).toBe(correct);
      expect(state.chosen).toBe(correct); expect(state.points).toBe(total);
    }
    updateCall(state, START + CALL_MS);
    expect(state.phase).toBe('done'); expect(state.points).toBe(total);
  });

  it('accepts 3999 ms but rejects a press at or after the 4000 ms deadline', () => {
    const last = start(), correct = correctSide(last);
    pressCall(last, xFor(correct), START + OPEN - 1);
    expect(last.phase).toBe('answer'); expect(last.answer).toBe(correct);
    expect(last.chosen).toBe(correct); expect(last.points).toBe(200);
    expect(last.timeLeft).toBe(SLOT - OPEN + 1);

    const deadline = start(), answer = correctSide(deadline);
    pressCall(deadline, xFor(answer), START + OPEN);
    expect(deadline.phase).toBe('answer'); expect(deadline.timeLeft).toBe(SLOT - OPEN);
    expect(deadline.answer).toBe(answer); expect(deadline.chosen).toBeNull(); expect(deadline.points).toBe(0);
    pressCall(deadline, xFor(answer), START + OPEN + 1);
    expect(deadline.chosen).toBeNull(); expect(deadline.points).toBe(0);
  });

  it('reveals unanswered calls at 4000 and ends after three fixed slots', () => {
    const state = start();
    for (let i = 0; i < 3; i++) {
      const now = START + i * SLOT;
      updateCall(state, now);
      const correct = correctSide(state);
      updateCall(state, now + OPEN - 1);
      expect(state.phase).toBe('open'); expect(state.timeLeft).toBe(1); expect(state.answer).toBeNull();
      updateCall(state, now + OPEN);
      expect(state.phase).toBe('answer'); expect(state.timeLeft).toBe(SLOT - OPEN);
      expect(state.answer).toBe(correct); expect(state.chosen).toBeNull(); expect(state.points).toBe(0);
      updateCall(state, now + SLOT - 1);
      expect(state.phase).toBe('answer'); expect(state.timeLeft).toBe(1);
    }
    updateCall(state, START + CALL_MS);
    expect(state.phase).toBe('done'); expect(state.timeLeft).toBe(0); expect(state.points).toBe(0);
  });

  it('catches up across multiple slots and does not invent answers on late frames', () => {
    const state = start();
    updateCall(state, START + 2 * SLOT + 300);
    expect(state.index).toBe(2); expect(state.phase).toBe('open');
    expect(state.timeLeft).toBe(OPEN - 300); expect(state.chosen).toBeNull();
    expect(state.answer).toBeNull(); expect(state.points).toBe(0);
    const correct = correctSide(state);
    pressCall(state, xFor(correct), START + 2 * SLOT + 300);
    expect(state.answer).toBe(correct); expect(state.chosen).toBe(correct);
    expect(state.points).toBe(200 + Math.round(100 * (OPEN - 300) / 3750));
    updateCall(state, START + CALL_MS + 9999);
    expect(state.phase).toBe('done'); expect(state.timeLeft).toBe(0);
    const points = state.points;
    pressCall(state, 200, START + CALL_MS + 10000);
    expect(state.phase).toBe('done'); expect(state.points).toBe(points);

    const unanswered = start();
    updateCall(unanswered, START + 2 * SLOT + OPEN + 50);
    expect(unanswered.index).toBe(2); expect(unanswered.phase).toBe('answer');
    expect(unanswered.timeLeft).toBe(SLOT - OPEN - 50);
    expect(unanswered.answer).toBe(correctSide(unanswered));
    expect(unanswered.chosen).toBeNull(); expect(unanswered.points).toBe(0);
    updateCall(unanswered, START + CALL_MS);
    expect(unanswered.phase).toBe('done'); expect(unanswered.points).toBe(0);
  });

  it('catches up before a late press and applies the new slot guard', () => {
    const state = start();
    pressCall(state, 200, START + SLOT + 249);
    expect(state.index).toBe(1); expect(state.phase).toBe('open');
    expect(state.chosen).toBeNull(); expect(state.points).toBe(0);
    const correct = correctSide(state);
    pressCall(state, xFor(correct), START + SLOT + 250);
    expect(state.phase).toBe('answer'); expect(state.answer).toBe(correct);
    expect(state.chosen).toBe(correct); expect(state.points).toBe(300);
    expect(state.timeLeft).toBe(SLOT - 250);
  });

  it('maps the field halves at x=800 and rejects off-field presses', () => {
    const state = start();
    for (const x of [-1, 1600, NaN, Infinity]) pressCall(state, x, START + 300);
    expect(state.phase).toBe('open'); expect(state.chosen).toBeNull(); expect(state.points).toBe(0);
    pressCall(state, 800, START + 300);
    expect(state.chosen).toBe('right'); expect(state.phase).toBe('answer');
    const second = start();
    pressCall(second, 799, START + 300);
    expect(second.chosen).toBe('left'); expect(second.phase).toBe('answer');
    for (const [x, side] of [[0, 'left'], [1599, 'right']] as const) {
      const edge = start();
      pressCall(edge, x, START + 300);
      expect(edge.chosen).toBe(side);
    }
  });

  it('uses the only legal decoy direction at both real-share boundaries', () => {
    const situations = fixture([10, 10, 90]);
    for (let seed = 0; seed < 20; seed++) {
      const state = start(seed, situations), seen = new Set<string>();
      for (let i = 0; i < 3; i++) {
        updateCall(state, START + i * SLOT);
        expect(situations).toContainEqual(state.situation);
        seen.add(key(state.situation));
        const real = state.situation.winPct;
        const decoy = state.left === real ? state.right : state.left;
        expect(decoy).toBe(real === 10 ? real + GAPS[i] : real - GAPS[i]);
        expect(decoy).toBeGreaterThanOrEqual(3); expect(decoy).toBeLessThanOrEqual(97);
      }
      expect(seen.size).toBe(3);
      updateCall(state, START + CALL_MS);
      expect(state.phase).toBe('done');
    }
  });

  it('uses both decoy directions and answer sides across seeds when both directions fit', () => {
    const situations = fixture([50, 50, 50]);
    const directions = GAPS.map(() => new Set<boolean>()), sides = GAPS.map(() => new Set<Side>());
    for (let seed = 0; seed < 20; seed++) {
      const state = start(seed, situations);
      for (let i = 0; i < 3; i++) {
        updateCall(state, START + i * SLOT);
        const correct = correctSide(state);
        sides[i].add(correct);
        directions[i].add(state.situation.winPct > (correct === 'left' ? state.right : state.left));
      }
      updateCall(state, START + CALL_MS);
      expect(state.phase).toBe('done');
    }
    for (let i = 0; i < 3; i++) {
      expect(directions[i].size).toBe(2); expect(sides[i].size).toBe(2);
    }
  });

  it('excludes ineligible shares and counts identity independently of win percentage', () => {
    const eligible = fixture([10, 50, 90]);
    const situations = [...eligible, ...fixture([9, 91]).map(s => ({ ...s, defenders: 2 })),
      { ...eligible[0], winPct: 40 }];
    for (let seed = 0; seed < 20; seed++) {
      const state = start(seed, situations), seen = new Set<string>();
      for (let i = 0; i < 3; i++) {
        updateCall(state, START + i * SLOT);
        expect(state.situation.winPct).toBeGreaterThanOrEqual(10);
        expect(state.situation.winPct).toBeLessThanOrEqual(90);
        expect(seen.has(key(state.situation))).toBe(false);
        seen.add(key(state.situation));
      }
      expect(seen).toEqual(new Set(eligible.map(key)));
      updateCall(state, START + CALL_MS);
      expect(state.phase).toBe('done');
    }
  });

  it('distinguishes identities by attackers, defenders and armed state', () => {
    const base = { attackers: 1, defenders: 1, armed: false, winPct: 50 };
    for (const situations of [
      [base, { ...base, attackers: 2 }, { ...base, armed: true }],
      [base, { ...base, defenders: 2 }, { ...base, armed: true }],
    ]) {
      const state = start(1, situations), seen = new Set<string>();
      for (let i = 0; i < 3; i++) {
        updateCall(state, START + i * SLOT);
        seen.add(key(state.situation));
      }
      expect(seen).toEqual(new Set(situations.map(key)));
      updateCall(state, START + CALL_MS);
      expect(state.phase).toBe('done');
    }
  });

  it('throws when fewer than three unique eligible identities exist', () => {
    expect(() => start(1, [])).toThrow(RangeError);
    expect(() => start(1, fixture([9, 10, 90, 91]))).toThrow(RangeError);
    const two = fixture([30, 70]);
    expect(() => start(1, [...two, { ...two[0], winPct: 50 }])).toThrow(RangeError);
  });

  it('throws when legal decoys cannot vary whether the real share is larger', () => {
    expect(() => start(1, fixture([10, 10, 10]))).toThrow(RangeError);
    expect(() => start(1, fixture([90, 90, 90]))).toThrow(RangeError);
  });
});