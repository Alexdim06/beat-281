import type { PhaseResult } from '../contracts';

export const MAX_PHASE_SCORE = 3000;
const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);

/** Faster than this is anticipation or a script, not a reaction: no points, not recorded. */
export const MIN_REACTION_MS = 100;

/** 1 at <=250 ms, 0 at >=900 ms. */
export const reactionSpeed = (rt: number) => clamp01((900 - rt) / 650);

export function flickScore(spawned: number, hits: number, shots: number, speedSum: number): number {
  if (!spawned || !shots || !hits) return 0;
  const hitRate = hits / spawned, acc = hits / shots, meanSpeed = speedSum / hits;
  return Math.round(MAX_PHASE_SCORE * (0.5 * hitRate + 0.5 * meanSpeed) * acc);
}

export function trackScore(onMs: number, totalMs: number): number {
  return totalMs > 0 ? Math.round(MAX_PHASE_SCORE * clamp01(onMs / totalMs)) : 0;
}

export const FALSE_SHOT_PENALTY = 250, STRAY_SHOT_PENALTY = 50;

/** strays = shots that hit neither a hostile nor a teammate (incl. too-early clicks). */
export function hitbackScore(goSpawned: number, goHits: number, nogoSpawned: number, falseShots: number, speedSum: number, strays = 0): number {
  if (!goSpawned || !goHits) return 0;
  const hitRate = goHits / goSpawned, meanSpeed = speedSum / goHits;
  const rejectRate = nogoSpawned ? clamp01((nogoSpawned - falseShots) / nogoSpawned) : 1;
  // reject credit scales with hitRate so doing nothing never scores
  const base = MAX_PHASE_SCORE * (0.4 * hitRate + 0.3 * meanSpeed + 0.3 * rejectRate * hitRate);
  return Math.max(0, Math.round(base - FALSE_SHOT_PENALTY * falseShots - STRAY_SHOT_PENALTY * strays));
}

/** Median of a list; 0 for an empty list (callers must treat 0 as "no data"). */
export function median(xs: number[]): number {
  if (!xs.length) return 0;
  const s = xs.slice().sort((a, b) => a - b), m = s.length >> 1;
  return Math.round(s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2);
}

/** HIT BACK only: shot at -> first hit back is the same kind of moment the pro data measures. */
export function medianReactionMs(phases: PhaseResult[]): number {
  return median(phases.filter(p => p.id === 'hitback').flatMap(p => p.reactionsMs));
}

export const totalScore = (phases: PhaseResult[]) => phases.reduce((s, p) => s + p.score, 0);
