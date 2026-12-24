import type { Rng } from './rng';

export interface CallSituation {
  attackers: number;
  defenders: number;
  armed: boolean;
  winPct: number;
}

export type CallSide = 'left' | 'right';
type Call = { situation: CallSituation; left: number; right: number; correct: CallSide };

export interface CallState {
  phase: 'open' | 'answer' | 'done';
  index: number;
  situation: CallSituation;
  left: number;
  right: number;
  timeLeft: number;
  answer: CallSide | null;
  chosen: CallSide | null;
  points: number;
  award: number;
  correctCount: number;
  calls: Call[];
  startedAt: number;
  lastNow: number;
}

const OPEN_MS = 4000, SLOT_MS = 5600, GUARD_MS = 250;
export const CALL_MS = 3 * SLOT_MS;
const GAPS = [30, 20, 12];

const key = (s: CallSituation) => `${s.attackers}/${s.defenders}/${s.armed}`;

function shuffle<T>(values: readonly T[], rng: Rng): T[] {
  const result = [...values];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

function selectCalls(situations: readonly CallSituation[], rng: Rng): Call[] {
  const candidates = situations.filter(s => Number.isFinite(s.winPct) && s.winPct >= 10 && s.winPct <= 90);
  const patterns = [[true, true, false], [true, false, true], [false, true, true],
    [false, false, true], [false, true, false], [true, false, false]];

  for (const higher of shuffle(patterns, rng)) {
    const options = GAPS.map((gap, i) => shuffle(candidates.filter(s =>
      higher[i] ? s.winPct - gap >= 3 : s.winPct + gap <= 97), rng));
    function choose(index: number, used: Set<string>): CallSituation[] | null {
      if (index === 3) return [];
      for (const situation of options[index]) {
        const id = key(situation);
        if (used.has(id)) continue;
        used.add(id);
        const rest = choose(index + 1, used);
        if (rest) return [situation, ...rest];
        used.delete(id);
      }
      return null;
    }
    const selected = choose(0, new Set());
    if (!selected) continue;
    const leftAnswers = shuffle(patterns, rng)[0];
    return selected.map((situation, i) => {
      const decoy = situation.winPct + (higher[i] ? -GAPS[i] : GAPS[i]);
      return {
        situation,
        left: leftAnswers[i] ? situation.winPct : decoy,
        right: leftAnswers[i] ? decoy : situation.winPct,
        correct: leftAnswers[i] ? 'left' : 'right',
      };
    });
  }
  throw new RangeError('Cannot select three distinct calls with varied answers');
}

/** Prepare three calls; throws RangeError if the supplied situations cannot satisfy the rules. */
export function createCall(situations: readonly CallSituation[], rng: Rng, now: number): CallState {
  const calls = selectCalls(situations, rng);
  return {
    phase: 'open', index: 0, situation: calls[0].situation, left: calls[0].left, right: calls[0].right,
    timeLeft: OPEN_MS, answer: null, chosen: null, points: 0, award: 0, correctCount: 0, calls, startedAt: now, lastNow: now,
  };
}

/** Advance from the original schedule; timeLeft is for the current open or answer phase. */
export function updateCall(state: CallState, now: number): void {
  if (!Number.isFinite(now) || now < state.lastNow) return;
  state.lastNow = now;
  while (state.phase !== 'done') {
    const openEnd = state.startedAt + OPEN_MS;
    const slotEnd = state.startedAt + SLOT_MS;
    if (now < slotEnd) {
      if (state.phase === 'open' && now >= openEnd) {
        state.phase = 'answer';
        state.answer = state.calls[state.index].correct;
      }
      state.timeLeft = (state.phase === 'open' ? openEnd : slotEnd) - now;
      return;
    }
    if (state.index === 2) {
      state.phase = 'done';
      state.answer = state.calls[state.index].correct;
      state.timeLeft = 0;
      return;
    }
    state.index++;
    const call = state.calls[state.index];
    state.situation = call.situation;
    state.left = call.left;
    state.right = call.right;
    state.startedAt = slotEnd;
    state.phase = 'open';
    state.answer = null;
    state.chosen = null;
    state.award = 0;
  }
}

/** Accept one field-coordinate press per open call, after the initial guard period. */
export function pressCall(state: CallState, x: number, now: number): void {
  if (!Number.isFinite(now) || now < state.lastNow) return;
  updateCall(state, now);
  if (state.phase !== 'open' || state.chosen !== null || now - state.startedAt < GUARD_MS ||
      !Number.isFinite(x) || x < 0 || x >= 1600) return;
  state.chosen = x < 800 ? 'left' : 'right';
  state.answer = state.calls[state.index].correct;
  state.phase = 'answer';
  state.timeLeft = state.startedAt + SLOT_MS - now;
  if (state.chosen === state.answer) {
    state.award = 200 + Math.round(100 * (OPEN_MS - (now - state.startedAt)) / (OPEN_MS - GUARD_MS));
    state.points += state.award;
    state.correctCount++;
  }
}