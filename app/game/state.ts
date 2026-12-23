// Booth state machine: attract -> countdown -> play (3 phases) -> result -> attract. Pure: `now` is passed in.
import type { PhaseResult, RunResult } from '../contracts';
import { makeCallsign } from './callsign';
import { createPhase, isOver, phaseResult, phaseScore, pointerDownPhase, PHASE_IDS, PHASE_MS, ramp, updatePhase, type Phase } from './phases';
import { mulberry32, type Rng } from './rng';
import { medianReactionMs, totalScore } from './scoring';

export type Mode = 'attract' | 'countdown' | 'play' | 'result';
export type GameEvent = 'start' | 'phase' | 'hit' | 'miss' | 'ambush' | 'end';
export const COUNTDOWN_MS = 3000, INTRO_MS = 1500, RESULT_MS = 15000, RESULT_SKIP_MS = 3000, IDLE_MS = 20000;
export const SESSION_MS = COUNTDOWN_MS + PHASE_IDS.length * (INTRO_MS + PHASE_MS);

export interface GameDeps {
  seed: () => number;
  /** When set, the target sequence comes from this seed (daily challenge); `seed` then only feeds the callsign. */
  dailySeed?: () => number; 
  epoch: (now: number) => number }

export interface Game {
  deps: GameDeps;
  mode: Mode; modeAt: number;
  rng: Rng; nameRng: Rng; phaseIndex: number; intro: boolean; phase: Phase | null;
  results: PhaseResult[]; run: RunResult | null; startNow: number;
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
  g.rng = g.nameRng = mulberry32(0); g.phaseIndex = 0; g.intro = false; g.phase = null;
  g.results = []; g.run = null; g.startNow = now;
  g.down = false; g.px = 0; g.py = 0; g.presses = 0; g.lastInputAt = now;
  g.events.length = 0;
}

function setMode(g: Game, mode: Mode, now: number) { g.mode = mode; g.modeAt = now; }

function finish(g: Game, now: number) {
  const phases = g.results;
  g.run = {
    callsign: makeCallsign(g.nameRng), total: totalScore(phases), phases,
    medianReactionMs: medianReactionMs(phases),
    startedAt: g.deps.epoch(g.startNow), endedAt: g.deps.epoch(now),
  };
  g.phase = null;
  setMode(g, 'result', now);
  g.events.push('end');
}

export function update(g: Game, now: number): void {
  if (g.mode === 'countdown' && now - g.modeAt >= COUNTDOWN_MS) {
    setMode(g, 'play', now); g.phaseIndex = 0; g.intro = true; g.events.push('phase');
  } else if (g.mode === 'play' && g.presses > 0 && !g.down && now - g.lastInputAt >= IDLE_MS) {
    reset(g, now); // player walked away mid-game; a run nobody touched (presses 0) still plays out as before
  } else if (g.mode === 'play') {
    if (g.intro) {
      if (now - g.modeAt < INTRO_MS) return;
      g.intro = false;
      g.phase = createPhase(PHASE_IDS[g.phaseIndex], (g.rng() * 2 ** 32) >>> 0, g.modeAt + INTRO_MS);
    }
    const p = g.phase!;
    const ev = updatePhase(p, now, g.down, g.px, g.py);
    if (ev) g.events.push(ev);
    if (!isOver(p, now)) return;
    g.results.push(phaseResult(p));
    if (++g.phaseIndex >= PHASE_IDS.length) return finish(g, now);
    g.phase = null; g.intro = true; g.modeAt = now; g.events.push('phase');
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
  return g.phase ? s + Math.round(phaseScore(g.phase) * ramp(g.phase, now)) : s;
}

export const phaseTimeLeft = (g: Game, now: number) => (g.phase && !g.intro ? Math.max(0, PHASE_MS - (now - g.phase.startAt)) : PHASE_MS);
