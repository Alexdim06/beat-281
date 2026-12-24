import type { Rng } from './rng';

export interface CallSituation {
  attackers: number;
  defenders: number;
  armed: boolean;
  winPct: number;
}

export type CallSide = 'left' | 'right';
type Pair = [CallSituation, CallSituation];

export interface CallState {
  phase: 'open' | 'answer' | 'done';
  index: number;
  left: CallSituation;
  right: CallSituation;
  timeLeft: number;
  answer: CallSide | null;
  chosen: CallSide | null;
  points: number;
  pairs: Pair[];
  startedAt: number;
  lastNow: number;
}

const OPEN_MS = 4000, ANSWER_MS = 1600, GUARD_MS = 250;

const key = (s: CallSituation) => `${s.attackers}/${s.defenders}/${s.armed}`;
const gap = (a: CallSituation, b: CallSituation) => Math.abs(a.winPct - b.winPct);

function obvious(a: CallSituation, b: CallSituation): boolean {
  return a.armed === b.armed && (
    (a.attackers > b.attackers && a.defenders < b.defenders) ||
    (b.attackers > a.attackers && b.defenders < a.defenders)
  );
}

function distance(g: number, index: number): number {
  if (index === 0) return Math.max(0, 25 - g);
  if (index === 1) return Math.max(15 - g, 0, g - 24);
  return Math.max(8 - g, 0, g - 14);
}

function selectPairs(situations: readonly CallSituation[], rng: Rng): Pair[] {
  const candidates: Pair[] = [];
  for (let i = 0; i < situations.length; i++) for (let j = i + 1; j < situations.length; j++) {
    const a = situations[i], b = situations[j];
    if (key(a) !== key(b) && gap(a, b) >= 8 && !obvious(a, b)) candidates.push([a, b]);
  }

  function choose(index: number, used: Set<string>): Pair[] | null {
    if (index === 3) return [];
    const options = candidates.filter(([a, b]) => !used.has(key(a)) && !used.has(key(b)));
    for (let i = options.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [options[i], options[j]] = [options[j], options[i]];
    }
    options.sort((a, b) => distance(gap(...a), index) - distance(gap(...b), index));
    const nearest = options.length ? distance(gap(...options[0]), index) : Infinity;
    for (const pair of options) {
      if (distance(gap(...pair), index) > nearest) break;
      const a = key(pair[0]), b = key(pair[1]);
      used.add(a); used.add(b);
      const rest = choose(index + 1, used);
      if (rest) return [pair, ...rest];
      used.delete(a); used.delete(b);
    }
    return null;
  }

  const pairs = choose(0, new Set());
  if (!pairs) throw new RangeError('Cannot select three calls under the pairing rules');

  const firstAnswer: CallSide = rng() < 0.5 ? 'left' : 'right';
  const secondAnswer: CallSide = rng() < 0.5 ? 'left' : 'right';
  const thirdAnswer: CallSide = firstAnswer === secondAnswer ? (firstAnswer === 'left' ? 'right' : 'left') :
    (rng() < 0.5 ? 'left' : 'right');
  return pairs.map((pair, i) => {
    const desired = [firstAnswer, secondAnswer, thirdAnswer][i];
    const higher = pair[0].winPct > pair[1].winPct ? pair[0] : pair[1];
    const lower = higher === pair[0] ? pair[1] : pair[0];
    return desired === 'left' ? [higher, lower] : [lower, higher];
  });
}

/** Prepare three calls; throws RangeError if the supplied situations cannot satisfy the rules. */
export function createCall(situations: readonly CallSituation[], rng: Rng, now: number): CallState {
  const pairs = selectPairs(situations, rng);
  return {
    phase: 'open', index: 0, left: pairs[0][0], right: pairs[0][1], timeLeft: OPEN_MS,
    answer: null, chosen: null, points: 0, pairs, startedAt: now, lastNow: now,
  };
}

/** Advance from the original schedule; timeLeft is for the current open or answer phase. */
export function updateCall(state: CallState, now: number): void {
  if (!Number.isFinite(now) || now < state.lastNow) return;
  state.lastNow = now;
  while (state.phase !== 'done') {
    const openEnd = state.startedAt + OPEN_MS;
    const answerEnd = openEnd + ANSWER_MS;
    if (now < openEnd) {
      state.timeLeft = openEnd - now;
      return;
    }
    state.phase = 'answer';
    state.answer = state.left.winPct > state.right.winPct ? 'left' : 'right';
    if (now < answerEnd) {
      state.timeLeft = answerEnd - now;
      return;
    }
    if (state.index === 2) {
      state.phase = 'done';
      state.timeLeft = 0;
      return;
    }
    state.index++;
    [state.left, state.right] = state.pairs[state.index];
    state.startedAt = answerEnd;
    state.phase = 'open';
    state.answer = null;
    state.chosen = null;
  }
}

/** Accept one field-coordinate press per open call, after the initial guard period. */
export function pressCall(state: CallState, x: number, now: number): void {
  if (!Number.isFinite(now) || now < state.lastNow) return;
  updateCall(state, now);
  if (state.phase !== 'open' || state.chosen !== null || now - state.startedAt < GUARD_MS ||
      !Number.isFinite(x) || x < 0 || x >= 1600) return;
  state.chosen = x < 800 ? 'left' : 'right';
  const answer = state.left.winPct > state.right.winPct ? 'left' : 'right';
  if (state.chosen === answer) {
    state.points += 200 + Math.round(100 * (OPEN_MS - (now - state.startedAt)) / (OPEN_MS - GUARD_MS));
  }
}