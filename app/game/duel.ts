// Duel (ENTRY and HIT BACK) vs a fictional rival drawn from real pro return-fire quantiles. Pure; own rng stream, never g.rng.
import { mulberry32, type Rng } from './rng';

// Rival percentile: lower = faster rival. p10 (125 ms) is quicker than anyone can see and click, so the hardest level is p25.
export const LEVELS = [50, 35, 25] as const;
export const stepLevel = (level: number, won: boolean): number => (won ? LEVELS[Math.min(LEVELS.length - 1, Math.max(0, LEVELS.indexOf(level as 50)) + 1)] : level);

/** Draw a pro time (ms) from a 101-point quantile table. Without `level`: spread over p10..p90; with it: a +-20 percentile window around `level`, still clamped to p10..p90. */
export function sampleProMs(q: number[], rng: Rng, level?: number): number {
  const r = rng(), u = level === undefined ? 0.1 + 0.8 * r : Math.min(0.9, Math.max(0.1, level / 100 + (r - 0.5) * 0.4));
  const x = u * 100, i = Math.min(99, Math.floor(x));
  return q[i] + (q[i + 1] - q[i]) * (x - i);
}

export interface Rival { name: string; percentile: number }
/** A simulated pro, never a named player. A rematch brings a faster one. */
export const rivalFor = (level: number): Rival => ({ name: level >= 50 ? 'PRO' : level >= 35 ? 'FAST PRO' : 'TOP PRO', percentile: level });

export interface Duel {
  rival: Rival; q: number[]; source: string; rng: Rng;
  wins: number; losses: number;
  spawnAt: number; rivalMs: number; // current target
  done: number; // spawnAt of the last resolved target: one target decides exactly one round
  last: { player: number | null; rival: number } | null;
}

export function createDuel(table: { available?: boolean; quantilesMs?: number[]; source?: string }, level: number, seed: number): Duel | null {
  const q = table.quantilesMs;
  if (!table.available || !q || q.length !== 101) return null;
  return { rival: rivalFor(level), q, source: table.source ?? '', rng: mulberry32(seed ^ 0x9e3779b9), wins: 0, losses: 0, spawnAt: -1, rivalMs: 0, done: -2, last: null };
}

/** Call every frame with the live target's spawn time; samples the rival's time once per target. */
export function duelTarget(d: Duel, spawnAt: number): void {
  if (spawnAt === d.spawnAt) return;
  d.spawnAt = spawnAt; d.rivalMs = Math.round(sampleProMs(d.q, d.rng, d.rival.percentile));
}

/** Target resolved: playerMs = reaction, null = missed/expired (rival wins). */
export function duelResolve(d: Duel, playerMs: number | null): void {
  if (d.spawnAt === d.done) return; // extra click or late expiry on an already-decided target
  d.done = d.spawnAt;
  d.last = { player: playerMs, rival: d.rivalMs };
  if (playerMs !== null && playerMs < d.rivalMs) d.wins++; else d.losses++;
}

export const duelWon = (d: Duel) => d.wins > d.losses;

export function duelVerdict(d: Duel): string {
  const n = d.wins + d.losses;
  return `YOU SHOT FIRST ${d.wins} OF ${n} ${n === 1 ? 'TIME' : 'TIMES'}, THE ${d.rival.name} ${d.losses} | rival p${d.rival.percentile} = ${d.q[d.rival.percentile]} ms, ${d.source}`;
}
