import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { LeaderboardEntry } from '../contracts';
import { challengeResult, targetMs } from '../stand/challenge';
import { addScore, clearToday, MAX_PER_DAY, topToday } from '../stand/leaderboard';
import { boothStats } from '../stand/operator';
import { building, WINDOW_COUNT } from './building';
import { mulberry32 } from './rng';
import { createGame, pointerDown, pointerMove, pointerUp, update } from './state';

const target = 281;
const entry = (i: number, ms = 280): LeaderboardEntry => ({
  callsign: `PLAYER-${i}`, total: 1000 + i, medianReactionMs: ms, at: i,
});

function shuffled<T>(items: T[]): T[] {
  const result = items.slice(), rng = mulberry32(1234);
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

beforeEach(() => {
  localStorage.clear();
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 11, 20, 12));
  clearToday();
});
afterEach(() => { vi.useRealTimers(); localStorage.clear(); });

describe('building', () => {
  it('matches the pro median and starts dark', () => {
    expect(WINDOW_COUNT).toBe(281);
    expect(WINDOW_COUNT).toBe(targetMs());
    expect(building([], target)).toEqual({ windows: [], lit: 0, gold: 0, newest: null });
  });

  it('lights one window for one saved run', () => {
    const result = building([entry(1, 279.7)], target);
    expect(result.windows).toEqual([{ place: expect.any(Number), callsign: 'PLAYER-1', ms: 280, gold: true }]);
    expect(result.windows[0].place).toBeGreaterThanOrEqual(0);
    expect(result.windows[0].place).toBeLessThan(WINDOW_COUNT);
    expect(result).toMatchObject({ lit: 1, gold: 1, newest: result.windows[0] });
  });

  it('uses the same rounded comparison as the result and staff report', () => {
    const times = [281, 282, 280, 0, 280.49, 280.5, 281.49];
    const result = building(times.map((ms, i) => entry(i, ms)), target);
    expect(result.windows.map(w => w.ms)).toEqual([281, 282, 280, 0, 280, 281, 281]);
    expect(result.windows.map(w => w.gold)).toEqual([false, false, true, false, true, false, false]);
    expect(result.gold).toBe(2);
    const stats = boothStats(false);
    for (const ms of times) stats.finish(ms, false);
    expect(stats.read().wins).toBe(result.gold);
    for (const [i, ms] of times.entries()) {
      expect(result.windows[i].gold).toBe(challengeResult(ms, target)?.includes('faster') ?? false);
    }
  });

  it('breaks same-millisecond ties deterministically regardless of input order', () => {
    const scores = [entry(2), { ...entry(1, 280), callsign: 'Z' }, { ...entry(1, 282), callsign: 'A' }];
    expect(building(scores, target)).toEqual(building(scores.slice().reverse(), target));
    expect(building(scores, target).windows.map(w => w.callsign)).toEqual(['A', 'Z', 'PLAYER-2']);
  });

  it('orders shuffled scores without changing the input', () => {
    const scores = shuffled(Array.from({ length: 60 }, (_, i) => entry(i)));
    const original = scores.slice();
    expect(building(scores, target).windows.map(w => w.callsign)).toEqual(
      Array.from({ length: 60 }, (_, i) => `PLAYER-${i}`),
    );
    expect(scores).toEqual(original);
  });

  it('spreads the first windows and uses each place exactly once at 281', () => {
    const result = building(Array.from({ length: WINDOW_COUNT }, (_, i) => entry(i)), target);
    const places = result.windows.map(w => w.place);
    expect(result.lit).toBe(WINDOW_COUNT);
    expect(result.gold).toBe(WINDOW_COUNT);
    expect(result.newest).toEqual(result.windows[WINDOW_COUNT - 1]);
    expect(new Set(places).size).toBe(WINDOW_COUNT);
    expect(Math.min(...places)).toBe(0);
    expect(Math.max(...places)).toBe(WINDOW_COUNT - 1);
    expect(new Set(places.slice(0, 12).map(p => Math.floor(p * 4 / WINDOW_COUNT))).size).toBe(4);
    expect(building([entry(10, 0)], target).windows[0].place).toBe(places[0]);
  });

  it('keeps the first 20 lights apart, including at corners', () => {
    const places = building(Array.from({ length: 20 }, (_, i) => entry(i)), target).windows.map(w => w.place);
    for (let i = 0; i < places.length; i++) {
      for (let j = i + 1; j < places.length; j++) {
        const floorsApart = Math.abs(Math.floor(places[i] / 14) - Math.floor(places[j] / 14));
        const columnsApart = Math.abs(places[i] % 14 - places[j] % 14);
        expect(floorsApart > 1 || columnsApart > 1, `places ${places[i]} and ${places[j]}`).toBe(true);
      }
    }
  });

  it('balances the first 40 lights across all four quarters', () => {
    const places = building(Array.from({ length: 40 }, (_, i) => entry(i)), target).windows.map(w => w.place).filter(p => p !== 280);
    const quarters = [0, 0, 0, 0];
    for (const place of places) quarters[(Math.floor(place / 14) >= 10 ? 2 : 0) + (place % 14 >= 7 ? 1 : 0)]++;
    for (const count of quarters) {
      expect(count).toBeGreaterThanOrEqual(7);
      expect(count).toBeLessThanOrEqual(13);
    }
  });

  it('keeps every straight line to at most five of the first 40 lights', () => {
    const places = building(Array.from({ length: 40 }, (_, i) => entry(i)), target).windows.map(w => w.place).filter(p => p !== 280);
    const gcd = (a: number, b: number): number => b === 0 ? a : gcd(b, a % b);
    for (const place of places) {
      const lines = new Map<string, number>();
      for (const other of places) {
        if (other === place) continue;
        let floor = Math.floor(other / 14) - Math.floor(place / 14), column = other % 14 - place % 14;
        const divisor = gcd(Math.abs(floor), Math.abs(column));
        floor /= divisor; column /= divisor;
        if (floor < 0 || (floor === 0 && column < 0)) { floor = -floor; column = -column; }
        const key = `${floor},${column}`;
        lines.set(key, (lines.get(key) ?? 1) + 1);
      }
      for (const [line, count] of lines) expect(count, `place ${place}, direction ${line}`).toBeLessThanOrEqual(5);
    }
  });

  it('lights the roof only for the 281st saved run', () => {
    const places = building(Array.from({ length: WINDOW_COUNT }, (_, i) => entry(i)), target).windows.map(w => w.place);
    expect(places.indexOf(280)).toBe(280);
  });

  it('keeps the first 281 windows after 400 runs saved with addScore', () => {
    let full = building([], target);
    for (let i = 0; i < 400; i++) {
      addScore(entry(i, i % 2 ? 282 : 280));
      if (i === WINDOW_COUNT - 1) full = building(topToday(MAX_PER_DAY), target);
    }
    expect(topToday(MAX_PER_DAY)).toHaveLength(400);
    expect(building(topToday(MAX_PER_DAY), target)).toEqual(full);
    expect(full.lit).toBe(WINDOW_COUNT);
    expect(full.gold).toBe(141);
  }, 20000);

  it('keeps the first 281 windows when 1000 stored scores are shuffled', () => {
    let full = building([], target);
    for (let i = 0; i < MAX_PER_DAY; i++) {
      addScore(entry(i, i % 2 ? 282 : 280));
      if (i === WINDOW_COUNT - 1) full = building(topToday(MAX_PER_DAY), target);
    }
    const stored = topToday(MAX_PER_DAY);
    expect(stored).toHaveLength(1000);
    expect(building(shuffled(stored), target)).toEqual(full);
  }, 20000);

  it('lights saved completed rounds, including a player without a hit-back time', () => {
    for (const bot of ['perfect', 'spam'] as const) {
      const g = createGame({ seed: () => bot === 'perfect' ? 1 : 2, epoch: n => n });
      pointerDown(g, 800, 450, 0); pointerUp(g);
      for (let now = 0; now <= 200000 && g.mode !== 'result'; now += 16) {
        const p = g.phase;
        if (g.mode === 'play' && p && !g.intro) {
          if (bot === 'spam') { pointerDown(g, 1, 1, now); pointerUp(g); }
          else if (p.id === 'track') { pointerMove(g, p.t.x, p.t.y, now); if (!g.down) pointerDown(g, p.t.x, p.t.y, now); }
          else if (p.t.alive && p.t.go && now - p.t.spawnAt >= 250) { pointerDown(g, p.t.x, p.t.y, now); pointerUp(g); }
        }
        update(g, now);
      }
      expect(g.mode).toBe('result');
      expect(g.presses).toBeGreaterThan(0);
      const run = g.run!;
      if (bot === 'spam') expect(run.medianReactionMs).toBe(0);
      else expect(run.medianReactionMs).toBeGreaterThan(0);
      addScore({ callsign: run.callsign, total: run.total, medianReactionMs: run.medianReactionMs, at: run.endedAt });
      const result = building(topToday(MAX_PER_DAY), target);
      expect(result.lit).toBe(bot === 'perfect' ? 1 : 2);
      expect(result.windows).toContainEqual(expect.objectContaining({
        callsign: run.callsign, ms: Math.round(run.medianReactionMs),
        gold: run.medianReactionMs > 0 && Math.round(run.medianReactionMs) < target,
      }));
    }
  });
});