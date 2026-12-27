import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { LeaderboardEntry } from '../contracts';

const e = (callsign: string, total: number, medianReactionMs = 250, at = Date.now()): LeaderboardEntry => ({ callsign, total, medianReactionMs, at });

async function fresh() { vi.resetModules(); return import('./leaderboard'); }

beforeEach(() => { localStorage.clear(); vi.useFakeTimers(); vi.setSystemTime(new Date(2026, 11, 18, 12, 0, 0)); });
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });

describe('leaderboard', () => {
  it('ranks by total desc and returns 1-based rank', async () => {
    const lb = await fresh();
    expect(lb.addScore(e('A', 100))).toBe(1);
    expect(lb.addScore(e('B', 300))).toBe(1);
    expect(lb.addScore(e('C', 200))).toBe(2);
    expect(lb.topToday(2).map((x) => x.callsign)).toEqual(['B', 'C']);
  });

  it('breaks ties by faster median reaction, then earlier time', async () => {
    const lb = await fresh();
    lb.addScore(e('SLOW', 500, 300, 1));
    expect(lb.addScore(e('FAST', 500, 200, 2))).toBe(1);
    expect(lb.addScore(e('LATE', 500, 200, 3))).toBe(2);
    // median 0 means no hit was timed: slowest, never fastest
    expect(lb.addScore(e('NOHITS', 500, 0, 0))).toBe(4);
    expect(lb.addScore(e('NOHITS2', 500, 0, 5))).toBe(5);
  });

  it('persists across module reloads (localStorage)', async () => {
    (await fresh()).addScore(e('A', 100));
    expect((await fresh()).topToday(10)).toHaveLength(1);
  });

  it('rolls over at local midnight and prunes days older than 7', async () => {
    const lb = await fresh();
    lb.addScore(e('OLD', 999));
    vi.setSystemTime(new Date(2026, 11, 19, 0, 0, 1));
    expect(lb.topToday(10)).toEqual([]);
    lb.addScore(e('NEW', 1));
    expect(localStorage.getItem('skyline:day:2026-12-18')).not.toBeNull();
    vi.setSystemTime(new Date(2026, 11, 27, 12));
    lb.addScore(e('LATER', 1));
    expect(localStorage.getItem('skyline:day:2026-12-18')).toBeNull();
    expect(localStorage.getItem('skyline:day:2026-12-27')).not.toBeNull();
  });

  it('caps stored entries per day but still reports the true rank', async () => {
    const lb = await fresh();
    for (let i = 0; i < lb.MAX_PER_DAY + 20; i++) lb.addScore(e(`P${i}`, 1000 + i, 250, i));
    expect(lb.topToday(1000)).toHaveLength(lb.MAX_PER_DAY);
    expect(lb.addScore(e('LOW', 0))).toBe(lb.MAX_PER_DAY + 1);
  });

  it('survives corrupt storage', async () => {
    localStorage.setItem('skyline:day:2026-12-18', '{not json');
    const lb = await fresh();
    expect(lb.topToday(5)).toEqual([]);
    expect(lb.addScore(e('A', 1))).toBe(1);
    localStorage.setItem('skyline:day:2026-12-18', JSON.stringify([{ callsign: 'X' }, e('OK', 5)]));
    expect(lb.topToday(5).map((x) => x.callsign)).toEqual(['OK']);
  });

  it('falls back to memory when storage throws', async () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('quota'); });
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked'); });
    const lb = await fresh();
    expect(lb.addScore(e('A', 10))).toBe(1);
    expect(lb.addScore(e('B', 20))).toBe(1);
    expect(lb.topToday(5).map((x) => x.callsign)).toEqual(['B', 'A']);
  });

  it('clearToday empties today and notifies listeners; unsubscribe works', async () => {
    const lb = await fresh();
    const cb = vi.fn();
    const off = lb.onLeaderboardChange(cb);
    lb.addScore(e('A', 1));
    lb.clearToday();
    expect(lb.topToday(5)).toEqual([]);
    expect(cb).toHaveBeenCalledTimes(2);
    off();
    lb.addScore(e('B', 1));
    expect(cb).toHaveBeenCalledTimes(2);
  });

  it('notifies on storage events from other windows', async () => {
    const lb = await fresh();
    const cb = vi.fn();
    lb.onLeaderboardChange(cb);
    window.dispatchEvent(new StorageEvent('storage', { key: 'skyline:day:2026-12-18' }));
    window.dispatchEvent(new StorageEvent('storage', { key: 'other' }));
    expect(cb).toHaveBeenCalledTimes(1);
  });

  it('a namespace (test/autoplay) keeps scores away from the real board', async () => {
    const lb = await fresh();
    lb.setLeaderboardNamespace('skyline-test:');
    lb.addScore(e('BOT', 900));
    expect(localStorage.getItem('skyline-test:day:2026-12-18')).toContain('BOT');
    expect(localStorage.getItem('skyline:day:2026-12-18')).toBeNull();
    expect((await fresh()).topToday(10)).toEqual([]);
  });

  it('recovers from invalid localStorage values and replaces them with valid scores', async () => {
    const key = 'skyline:day:2026-12-18';
    localStorage.setItem(key, '{not json');
    const lb = await fresh();
    expect(lb.topToday(5)).toEqual([]);

    localStorage.setItem(key, JSON.stringify({ callsign: 'NOT_AN_ARRAY' }));
    expect(lb.topToday(5)).toEqual([]);
    expect(lb.addScore(e('RECOVERED', 10))).toBe(1);
    expect(JSON.parse(localStorage.getItem(key)!).map((x: LeaderboardEntry) => x.callsign)).toEqual(['RECOVERED']);
  });

  it('orders tied scores by reaction time and then submission time', async () => {
    const lb = await fresh();
    lb.addScore(e('SLOW', 500, 300, 1));
    lb.addScore(e('LATER', 500, 200, 3));
    expect(lb.addScore(e('EARLIER', 500, 200, 2))).toBe(1);

    expect(lb.topToday(10).map((x) => x.callsign)).toEqual(['EARLIER', 'LATER', 'SLOW']);
    expect((await fresh()).topToday(10).map((x) => x.callsign)).toEqual(['EARLIER', 'LATER', 'SLOW']);
  });

  it('keeps scores isolated across local midnight and prunes only days beyond the retention window', async () => {
    const lb = await fresh();
    lb.addScore(e('YESTERDAY', 100));
    vi.setSystemTime(new Date(2026, 11, 19, 0, 0, 1));
    expect(lb.topToday(10)).toEqual([]);
    expect((await fresh()).topToday(10)).toEqual([]);
    lb.addScore(e('TODAY', 1));
    expect(localStorage.getItem('skyline:day:2026-12-18')).not.toBeNull();

    localStorage.setItem('skyline:day:2026-12-19', JSON.stringify([e('KEEP', 1)]));
    localStorage.setItem('skyline:day:2026-12-20', JSON.stringify([e('BOUNDARY', 1)]));
    vi.setSystemTime(new Date(2026, 11, 27, 12));
    lb.addScore(e('LATER', 1));
    expect(localStorage.getItem('skyline:day:2026-12-18')).toBeNull();
    expect(localStorage.getItem('skyline:day:2026-12-19')).toBeNull();
    expect(localStorage.getItem('skyline:day:2026-12-20')).not.toBeNull();
  });

  it('stores at most MAX_PER_DAY scores while returning the incoming score rank', async () => {
    const lb = await fresh();
    for (let i = 0; i < lb.MAX_PER_DAY; i++) lb.addScore(e(`P${i}`, 1000 - i, 250, i));
    expect(JSON.parse(localStorage.getItem('skyline:day:2026-12-18')!)).toHaveLength(lb.MAX_PER_DAY);

    expect(lb.addScore(e('LOW', 0))).toBe(lb.MAX_PER_DAY + 1);
    expect(lb.addScore(e('REPLACEMENT', 1001))).toBe(1);
    const stored = JSON.parse(localStorage.getItem('skyline:day:2026-12-18')!) as LeaderboardEntry[];
    expect(stored).toHaveLength(lb.MAX_PER_DAY);
    expect(stored[0].callsign).toBe('REPLACEMENT');
    expect(stored.some((x) => x.callsign === `P${lb.MAX_PER_DAY - 1}` || x.callsign === 'LOW')).toBe(false);
  });
});

describe('failed storage write', () => {
  it('keeps the new score visible, flags memory-only mode, and recovers', async () => {
    const lb = await fresh();
    lb.addScore(e('OLD', 201));
    const set = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('quota'); });
    expect(lb.addScore(e('NEW', 202))).toBe(1);
    expect(lb.topToday(1)[0].total).toBe(202);
    expect(lb.memoryOnly()).toBe(true);
    set.mockRestore();
    lb.addScore(e('MORE', 150));
    expect(lb.memoryOnly()).toBe(false);
    expect(lb.topToday(1)[0].total).toBe(202);
  });
});
