import { describe, expect, it } from 'vitest';
import data from '../data/pro-calls.json';
import { CALL_MS } from './call';
import { PHASE_IDS, PHASE_MS } from './phases';
import { COUNTDOWN_MS, createGame, IDLE_MS, INTRO_MS, liveScore, pointerDown, pointerMove, pointerUp, SESSION_MS, update, type Game } from './state';

const SLOT_MS = CALL_MS / 3;
const mk = (seed = 1, dailySeed?: number) => createGame({ seed: () => seed, dailySeed: dailySeed === undefined ? undefined : () => dailySeed, epoch: n => n });

function reachCall(g: Game, play = true, stopBeforeEnd = 0, leaveBeforeEnd = false): number {
  pointerDown(g, 800, 450, 0); pointerUp(g);
  let now = 0;
  for (; now < 100000 && g.phaseIndex < 3; now += 16) {
    const p = g.phase;
    const stopped = stopBeforeEnd > 0 && g.phaseIndex === 2 && now >= (p?.startAt ?? g.introUntil) + PHASE_MS - stopBeforeEnd;
    if (stopped) pointerUp(g);
    if (stopped && leaveBeforeEnd && p) return now;
    if (play && g.mode === 'play' && !stopped) {
      pointerMove(g, p?.t.x ?? 800, p?.t.y ?? 450, now);
      if (p?.id === 'track') { if (!g.down) pointerDown(g, p.t.x, p.t.y, now); }
      else if (p?.t.alive && p.t.go && now - p.t.spawnAt >= 250) { pointerDown(g, p.t.x, p.t.y, now); pointerUp(g); }
    }
    update(g, now);
  }
  pointerUp(g);
  return now - 16;
}

describe('THE CALL in a run', () => {
  it('plays all three rounds and three correct calls, with live and final points', () => {
    const g = mk(), reached = reachCall(g);
    expect(SESSION_MS).toBe(COUNTDOWN_MS + PHASE_IDS.length * (INTRO_MS + PHASE_MS) + INTRO_MS + CALL_MS);
    expect(g.mode).toBe('play'); expect(g.phaseIndex).toBe(3);
    expect(g.intro).toBe(true); expect(g.call).toBeNull(); expect(g.phase).toBeNull();
    expect(g.introUntil).toBeGreaterThan(reached);
    expect(g.results.map(r => r.id)).toEqual(PHASE_IDS);
    const rounds = g.results.reduce((sum, r) => sum + r.score, 0);
    expect(rounds).toBeGreaterThan(0); expect(liveScore(g, reached)).toBe(rounds);
    update(g, g.introUntil - 1); expect(g.call).toBeNull();
    const start = g.introUntil;
    update(g, start); expect(g.intro).toBe(false); expect(g.call?.phase).toBe('open');
    for (let i = 0; i < 3; i++) {
      const now = start + i * SLOT_MS + 250;
      update(g, now);
      const call = g.call!;
      expect(call.index).toBe(i);
      expect(data.situations).toContainEqual(call.situation);
      pointerDown(g, call.left === call.situation.winPct ? 200 : 1200, 800, now); pointerUp(g);
      expect(call.phase).toBe('answer'); expect(call.points).toBe((i + 1) * 300);
      expect(liveScore(g, now)).toBe(rounds + call.points);
    }
    update(g, start + CALL_MS - 1); expect(g.mode).toBe('play');
    update(g, start + CALL_MS);
    expect(g.mode).toBe('result'); expect(g.call).toBeNull();
    expect(g.run!.phases).toHaveLength(3); expect(g.run!.callPoints).toBe(900);
    expect(g.run!.total).toBe(rounds + 900); expect(liveScore(g, start + CALL_MS)).toBe(g.run!.total);
  });

  it('keeps the round scores when a player stops ten seconds before round three ends', () => {
    const g = mk(); reachCall(g, true, 10000);
    const rounds = g.results.reduce((sum, r) => sum + r.score, 0);
    expect(rounds).toBeGreaterThan(0);
    const idleAt = g.lastInputAt + IDLE_MS;
    expect(idleAt).toBeGreaterThan(g.introUntil);
    expect(idleAt).toBeLessThan(g.introUntil + CALL_MS);
    update(g, g.introUntil); expect(g.call).not.toBeNull();
    update(g, idleAt - 1); expect(g.mode).toBe('play');
    update(g, idleAt); expect(g.mode).toBe('play');
    update(g, g.introUntil + CALL_MS);
    expect(g.mode).toBe('result'); expect(g.call).toBeNull();
    expect(g.run!.callPoints).toBe(0); expect(g.run!.total).toBe(rounds);
    expect(g.run!.phases).toEqual(g.results);
  });

  it('does not reset during the call introduction', () => {
    const g = mk(); reachCall(g, true, 19500);
    const idleAt = g.lastInputAt + IDLE_MS;
    expect(idleAt).toBeGreaterThan(g.introUntil - INTRO_MS);
    expect(idleAt).toBeLessThan(g.introUntil);
    update(g, idleAt); expect(g.mode).toBe('play'); expect(g.intro).toBe(true);
    update(g, g.introUntil + CALL_MS);
    expect(g.mode).toBe('result'); expect(g.run!.callPoints).toBe(0);
  });

  it('catches up from the third round when the idle deadline falls during the call', () => {
    const g = mk(); reachCall(g, true, 10000, true);
    const end = g.phase!.startAt + PHASE_MS;
    expect(g.lastInputAt + IDLE_MS).toBeGreaterThan(end);
    expect(g.lastInputAt + IDLE_MS).toBeLessThan(end + INTRO_MS + CALL_MS);
    update(g, end + INTRO_MS + CALL_MS);
    expect(g.mode).toBe('result'); expect(g.run!.phases).toHaveLength(3);
    expect(g.run!.total).toBeGreaterThan(0); expect(g.run!.callPoints).toBe(0);
  });

  it('still resets if the idle deadline falls during the third shooting round', () => {
    const g = mk(); reachCall(g, true, 21000, true);
    const idleAt = g.lastInputAt + IDLE_MS;
    expect(idleAt).toBeLessThan(g.phase!.startAt + PHASE_MS);
    update(g, idleAt - 1); expect(g.mode).toBe('play');
    update(g, idleAt); expect(g.mode).toBe('attract'); expect(g.run).toBeNull();
  });

  it('lets an untouched run finish with no call points', () => {
    const g = mk(); reachCall(g, false);
    update(g, g.introUntil + CALL_MS);
    expect(g.mode).toBe('result'); expect(g.presses).toBe(0);
    expect(g.run!.callPoints).toBe(0); expect(g.run!.total).toBe(0);
  });

  it('catches up from the intro on late frames and before a late press', () => {
    const g = mk(); reachCall(g, false);
    const start = g.introUntil;
    pointerDown(g, 200, 800, start + SLOT_MS + 249); pointerUp(g);
    expect(g.mode).toBe('play'); expect(g.call!.index).toBe(1);
    expect(g.call!.chosen).toBeNull(); expect(g.call!.points).toBe(0);
    const x = g.call!.left === g.call!.situation.winPct ? 200 : 1200;
    pointerDown(g, x, 800, start + SLOT_MS + 250); pointerUp(g);
    expect(g.call!.points).toBe(300);
    update(g, start + CALL_MS + 1000);
    expect(g.mode).toBe('result'); expect(g.run!.callPoints).toBe(300);
  });

  it('catches up a late press from the end of the third round and clamps off-field input', () => {
    const g = mk(); reachCall(g, false);
    const start = g.introUntil;
    pointerDown(g, -100, 800, start + 300); pointerUp(g);
    expect(g.call!.chosen).toBe('left');
    pointerDown(g, 2000, 800, start + SLOT_MS + 300); pointerUp(g);
    expect(g.call!.chosen).toBe('right');

    const h = mk(); pointerDown(h, 0, 0, 0); pointerUp(h);
    for (let now = 0; now < 100000; now += 16) {
      update(h, now);
      if (h.phaseIndex === 2 && h.phase) break;
    }
    const callStart = h.phase!.startAt + PHASE_MS + INTRO_MS;
    pointerDown(h, -100, 800, callStart + 300); pointerUp(h);
    expect(h.phaseIndex).toBe(3); expect(h.call!.chosen).toBe('left');
  });

  it('finishes rather than resetting if the call ended before the idle deadline', () => {
    const g = mk(); reachCall(g);
    const start = g.introUntil;
    update(g, start); pointerDown(g, 200, 800, start + 300); pointerUp(g);
    update(g, start + 300 + IDLE_MS + 1);
    expect(g.mode).toBe('result'); expect(g.run).not.toBeNull();
  });

  it('uses the daily seed for calls independently of the callsign seed', () => {
    const a = mk(1, 20261219), b = mk(2, 20261219), c = mk(1);
    for (const g of [a, b, c]) { reachCall(g, false); update(g, g.introUntil); }
    expect(a.call!.calls).toEqual(b.call!.calls);
    expect(a.call!.calls).not.toEqual(c.call!.calls);
  });
});