// Pure phase simulation in a virtual 1600x900 field. Time always comes in as `now` (ms).
import type { PhaseId, PhaseResult } from '../contracts';
import { mulberry32, range, type Rng } from './rng';
import { flickScore, hitbackScore, MIN_REACTION_MS, reactionSpeed, trackScore } from './scoring';

export const FIELD_W = 1600, FIELD_H = 900;
export const PHASE_MS = 20000;
export const PHASE_IDS: PhaseId[] = ['flick', 'track', 'hitback'];
export const INSTRUCTIONS: Record<PhaseId, string> = {
  flick: 'HOSTILES IN THE WINDOWS  -  SHOOT EACH ONE FAST',
  track: 'HOLD THE BUTTON  -  KEEP SHOOTING THE DRONE',
  hitback: 'THEY SHOOT FIRST.  SHOOT BACK.  SPARE THE BLUE TEAM',
};

/** Window centres on the building, 5 x 3. HIT BACK uses the nine in the middle, so every answer starts close to the centre. */
export const WINDOWS = [125, 350, 575].flatMap(y => [160, 480, 800, 1120, 1440].map(x => ({ x, y })));
const INNER = WINDOWS.filter(p => Math.abs(p.x - FIELD_W / 2) < 400);

export interface Target { x: number; y: number; r: number; go: boolean; alive: boolean; spawnAt: number; expireAt: number }

export interface Phase {
  id: PhaseId; rng: Rng; startAt: number; lastAt: number; nextSpawnAt: number;
  t: Target;
  spawned: number; hits: number; shots: number; speedSum: number; reactions: number[];
  nogoSpawned: number; falseShots: number;
  onMs: number; totalMs: number; path: number[];
  early: number; // on-target clicks faster than MIN_REACTION_MS
}

export type PhaseEvent = 'hit' | 'miss' | 'ambush' | null; // ambush = HIT BACK: a hostile just shot the player

export function createPhase(id: PhaseId, seed: number, now: number): Phase {
  const rng = mulberry32(seed);
  const path = [range(rng, 0.35, 0.55), range(rng, 0.8, 1.1), range(rng, 0.4, 0.6), range(rng, 0.9, 1.3),
    rng() * 6.28, rng() * 6.28, rng() * 6.28, rng() * 6.28];
  return {
    id, rng, startAt: now, lastAt: now, nextSpawnAt: now + (id === 'hitback' ? range(rng, 900, 2000) : 400),
    t: { x: FIELD_W / 2, y: FIELD_H / 2, r: 72, go: true, alive: id === 'track', spawnAt: now, expireAt: Infinity },
    spawned: 0, hits: 0, shots: 0, speedSum: 0, reactions: [],
    nogoSpawned: 0, falseShots: 0, onMs: 0, totalMs: 0, path, early: 0,
  };
}

/** 0 at phase start, 1 at the end: drives difficulty. */
export const ramp = (p: Phase, now: number) => Math.min(1, Math.max(0, (now - p.startAt) / PHASE_MS));
export const timeLeft = (p: Phase, now: number) => Math.max(0, PHASE_MS - (now - p.startAt));
export const isOver = (p: Phase, now: number) => now - p.startAt >= PHASE_MS;

function trackPos(p: Phase, now: number) {
  const s = (now - p.startAt) / 1000, tau = s * (1 + 0.3 * s / (PHASE_MS / 1000)); // speed ramps ~1.6x
  const k = p.path;
  p.t.x = FIELD_W / 2 + 600 * (0.6 * Math.sin(k[0] * tau + k[4]) + 0.4 * Math.sin(k[1] * tau + k[5]));
  p.t.y = FIELD_H / 2 + 300 * (0.6 * Math.sin(k[2] * tau + k[6]) + 0.4 * Math.sin(k[3] * tau + k[7]));
}

function spawn(p: Phase, now: number) {
  const rmp = ramp(p, now), t = p.t, flick = p.id === 'flick';
  const r = flick ? 74 - 26 * rmp : 68 - 16 * rmp;
  const life = flick ? 1500 - 500 * rmp : 1100 - 300 * rmp;
  if (now + life > p.startAt + PHASE_MS) return; // no target may outlive the phase
  let x = 0, y = 0;
  for (let i = 0; i < 6; i++) { // keep new targets away from the previous spot
    const spots = flick ? WINDOWS : INNER;
    ({ x, y } = spots[Math.floor(p.rng() * spots.length)]);
    if (Math.hypot(x - t.x, y - t.y) > 280) break;
  }
  t.x = x; t.y = y; t.r = r; t.alive = true; t.spawnAt = now; t.expireAt = now + life;
  // A whole day shares one seed, so chance alone would give some days no teammate to spare.
  const n = p.spawned + p.nogoSpawned, roll = flick || p.rng() >= 0.25;
  t.go = flick || n === 0 || (roll && !(n === 3 && !p.nogoSpawned));
  if (t.go) p.spawned++; else p.nogoSpawned++;
}

// HIT BACK waits long and unevenly: the shot must surprise you
const gap = (p: Phase, now: number) => (p.id === 'hitback' ? range(p.rng, 700, 2000) : range(p.rng, 250, 700)) - 150 * ramp(p, now);

export function updatePhase(p: Phase, now: number, down: boolean, px: number, py: number): PhaseEvent {
  const end = Math.min(now, p.startAt + PHASE_MS);
  if (p.id === 'track') {
    const dt = end - p.lastAt;
    if (dt > 0) {
      trackPos(p, end);
      p.totalMs += dt;
      if (down && Math.hypot(px - p.t.x, py - p.t.y) <= p.t.r) p.onMs += dt;
    }
    p.lastAt = Math.max(p.lastAt, end);
    return null;
  }
  let ev: PhaseEvent = null;
  const t = p.t;
  if (t.alive && now >= t.expireAt) {
    t.alive = false;
    p.nextSpawnAt = now + gap(p, now);
    if (t.go) ev = 'miss';
  }
  if (!t.alive && now >= p.nextSpawnAt) {
    spawn(p, now);
    if (!t.alive) p.nextSpawnAt = Infinity; else if (t.go && p.id === 'hitback') ev = 'ambush';
  }
  return ev;
}

export function pointerDownPhase(p: Phase, x: number, y: number, now: number): PhaseEvent {
  if (p.id === 'track' || isOver(p, now)) return null;
  const t = p.t, onTarget = t.alive && Math.hypot(x - t.x, y - t.y) <= t.r;
  p.shots++;
  if (!onTarget) return 'miss';
  t.alive = false;
  p.nextSpawnAt = now + gap(p, now);
  if (!t.go) { p.falseShots++; return 'miss'; }
  const rt = now - t.spawnAt;
  if (rt < MIN_REACTION_MS) { p.early++; return 'miss'; } // too early: target is used up, no points
  p.hits++; p.reactions.push(rt); p.speedSum += reactionSpeed(rt);
  return 'hit';
}

export function phaseScore(p: Phase): number {
  if (p.id === 'track') return trackScore(p.onMs, p.totalMs);
  // a target still on screen is not a miss yet; none outlives the phase, so the final score is unaffected
  const go = p.spawned - (p.t.alive && p.t.go ? 1 : 0), nogo = p.nogoSpawned - (p.t.alive && !p.t.go ? 1 : 0);
  if (p.id === 'flick') return flickScore(go, p.hits, p.shots, p.speedSum);
  return hitbackScore(go, p.hits, nogo, p.falseShots, p.speedSum, p.shots - p.hits - p.falseShots);
}

export function phaseResult(p: Phase): PhaseResult {
  let accuracy: number;
  if (p.id === 'track') accuracy = p.totalMs ? p.onMs / p.totalMs : 0;
  else accuracy = p.shots ? p.hits / p.shots : 0; // no shots → 0%, never credit for idling
  return { id: p.id, score: phaseScore(p), accuracy, reactionsMs: p.reactions.slice() };
}
