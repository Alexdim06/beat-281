// Booth state machine: attract -> countdown -> play (3 phases and the call) -> result -> attract. Pure: `now` is passed in.
import type { PhaseResult, RunResult } from '../contracts';
import callData from '../data/pro-calls.json';
import { CALL_MS, createCall, pressCall, updateCall, type CallState } from './call';
import { makeCallsign } from './callsign';
import { createPhase, isOver, phaseResult, phaseScore, pointerDownPhase, PHASE_IDS, PHASE_MS, ramp, updatePhase, type Phase } from './phases';
import { mulberry32, type Rng } from './rng';
import { medianReactionMs, totalScore } from './scoring';

export type Mode = 'attract' | 'countdown' | 'play' | 'result';
export type GameEvent = 'start' | 'phase' | 'hit' | 'miss' | 'ambush' | 'call-right' | 'call-wrong' | 'end';
export const COUNTDOWN_MS = 3000, INTRO_MS = 1500, RESULT_MS = 15000, RESULT_SKIP_MS = 3000, IDLE_MS = 20000;
export const SESSION_MS = COUNTDOWN_MS + PHASE_IDS.length * (INTRO_MS + PHASE_MS) + INTRO_MS + CALL_MS;

export type GameRunResult = RunResult & { callPoints: number; callRight: number };

export interface GameDeps {
  seed: () => number;
  /** When set, the target sequence comes from this seed (daily challenge); `seed` then only feeds the callsign. */
  dailySeed?: () => number; 
  epoch: (now: number) => number }

export interface Game {
  deps: GameDeps;
  mode: Mode; modeAt: number;
  rng: Rng; nameRng: Rng; phaseIndex: number; intro: boolean; introUntil: number; phase: Phase | null; call: CallState | null;
  results: PhaseResult[]; run: GameRunResult | null; startNow: number;
  down: boolean; px: number; py: number;
  lastInputAt: number; // game time of the last press/move, for the idle reset
  presses: number; // pointer presses during play; 0 = idle run (not saved)
  events: GameEvent[]; // drained by the caller every frame
}

export function createGame(deps: GameDeps): Game {
  const g = { deps, events: [] } as unknown as Game;
  reset(g, 0);
  return g;
}

/** Operator reset / end of run: everything per-run is dropped. */
export function reset(g: Game, now: number): void {
  g.mode = 'attract'; g.modeAt = now;
  g.rng = g.nameRng = mulberry32(0); g.phaseIndex = 0; g.intro = false; g.introUntil = 0; g.phase = null; g.call = null;
  g.results = []; g.run = null; g.startNow = now;
  g.down = false; g.px = 0; g.py = 0; g.presses = 0; g.lastInputAt = now;
  g.events.length = 0;
}

function setMode(g: Game, mode: Mode, now: number) { g.mode = mode; g.modeAt = now; }

function finish(g: Game, now: number) {
  const phases = g.results;
  const callPoints = g.call?.points ?? 0;
  g.run = {
    callsign: makeCallsign(g.nameRng), total: totalScore(phases) + callPoints, phases, callPoints, callRight: g.call?.correctCount ?? 0,
    medianReactionMs: medianReactionMs(phases),
    startedAt: g.deps.epoch(g.startNow), endedAt: g.deps.epoch(now),
  };
  g.phase = null; g.call = null;
  setMode(g, 'result', now);
  g.events.push('end');
}

function advanceCall(g: Game, now: number): void {
  if (g.intro) {
    if (now < g.introUntil) return;
    g.intro = false;
    g.call = createCall(callData.situations, g.rng, g.introUntil);
  }
  updateCall(g.call!, now);
  if (g.call!.phase === 'done') finish(g, now);
}

function callEndsBeforeIdle(g: Game, now: number): boolean {
  const end = g.phaseIndex === PHASE_IDS.length ? g.introUntil + CALL_MS
    : g.phaseIndex === PHASE_IDS.length - 1 ? (g.phase?.startAt ?? g.introUntil) + PHASE_MS + INTRO_MS + CALL_MS
      : Infinity;
  return end <= now && end < g.lastInputAt + IDLE_MS;
}

export function update(g: Game, now: number): void {
  if (g.mode === 'countdown' && now - g.modeAt >= COUNTDOWN_MS) {
    setMode(g, 'play', now); g.phaseIndex = 0; g.intro = true; g.introUntil = now + INTRO_MS; g.events.push('phase');
  } else if (g.mode === 'play' && g.presses > 0 && !g.down && now - g.lastInputAt >= IDLE_MS && !callEndsBeforeIdle(g, now)) {
    reset(g, now); // player walked away mid-game; a run nobody touched (presses 0) still plays out as before
  } else if (g.mode === 'play') {
    if (g.phaseIndex === PHASE_IDS.length) return advanceCall(g, now);
    if (g.intro) {
      if (now < g.introUntil) return;
      g.intro = false;
      g.phase = createPhase(PHASE_IDS[g.phaseIndex], (g.rng() * 2 ** 32) >>> 0, g.introUntil);
    }
    const p = g.phase!;
    const ev = updatePhase(p, now, g.down, g.px, g.py);
    if (ev) g.events.push(ev);
    if (!isOver(p, now)) return;
    g.results.push(phaseResult(p));
    g.phaseIndex++;
    g.phase = null; g.intro = true;
    g.modeAt = g.phaseIndex === PHASE_IDS.length ? p.startAt + PHASE_MS : now;
    g.introUntil = g.modeAt + INTRO_MS; g.events.push('phase');
    if (g.phaseIndex === PHASE_IDS.length) advanceCall(g, now);
  } else if (g.mode === 'result' && now - g.modeAt >= RESULT_MS) {
    reset(g, now);
  }
}

export function pointerDown(g: Game, x: number, y: number, now: number): void {
  g.down = true; g.px = x; g.py = y; g.lastInputAt = now;
  if (g.mode === 'attract') {
    const s = g.deps.seed();
    g.rng = mulberry32(g.deps.dailySeed?.() ?? s); g.nameRng = mulberry32(s); g.results = []; g.run = null; g.startNow = now; g.presses = 0;
    setMode(g, 'countdown', now); g.events.push('start');
  } else if (g.mode === 'play') {
    g.presses++;
    if (g.phaseIndex === PHASE_IDS.length || (g.phaseIndex === PHASE_IDS.length - 1 &&
        (g.phase ? isOver(g.phase, now) : g.intro && now >= g.introUntil + PHASE_MS))) {
      update(g, now);
      if (g.mode === 'play' && g.call && Number.isFinite(x)) {
        const call = g.call, before = call.chosen;
        pressCall(call, Math.max(0, Math.min(1599, x)), now);
        if (before === null && call.chosen !== null) g.events.push(call.chosen === call.answer ? 'call-right' : 'call-wrong');
      }
      return;
    }
    if (!g.phase || g.intro) return;
    const ev = pointerDownPhase(g.phase, x, y, now);
    if (ev) g.events.push(ev);
  } else if (g.mode === 'result' && now - g.modeAt >= RESULT_SKIP_MS) {
    reset(g, now);
  }
}

export function pointerMove(g: Game, x: number, y: number, now?: number): void { g.px = x; g.py = y; if (now !== undefined) g.lastInputAt = now; }
export function pointerUp(g: Game): void { g.down = false; }

/**
 * Live score for the HUD (no allocations). phaseScore is an average, so on its own it reads 3,000 after one hit and then
 * falls. Weighting it by the time played makes it build up, and it still lands exactly on the final phase score.
 */
export function liveScore(g: Game, now: number): number {
  let s = 0;
  for (const r of g.results) s += r.score;
  return s + (g.call?.points ?? g.run?.callPoints ?? 0) + (g.phase ? Math.round(phaseScore(g.phase) * ramp(g.phase, now)) : 0);
}

export const phaseTimeLeft = (g: Game, now: number) => (g.phase && !g.intro ? Math.max(0, PHASE_MS - (now - g.phase.startAt)) : PHASE_MS);
