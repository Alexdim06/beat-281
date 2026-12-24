import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { LENGTH, Race, matches } from '../game/championship';
import { addScore, topToday } from './leaderboard';
import { parseScore, shareLink } from './share';

beforeEach(() => {
  localStorage.clear();
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 11, 20, 12));
});
afterEach(() => { vi.useRealTimers(); localStorage.clear(); });

it('keeps an old saved score on the board and quietly drops its short ghost', () => {
  const old = { callsign: 'OLD-OWL-01', total: 8500, medianReactionMs: 250, at: 1234 };
  const trace = { day: '2026-12-20', name: old.callsign, at: old.at, scores: Array(271).fill(old.total) };
  localStorage.setItem('skyline:day:2026-12-20', JSON.stringify([old]));
  localStorage.setItem('skyline:ghost-v1', JSON.stringify(trace));
  const race = new Race(false);
  race.start(topToday(1)[0]);
  expect(race.opponent).toBeNull();
  expect(topToday(10)).toEqual([old]);
  expect(addScore({ callsign: 'NEW-OWL-02', total: 9200, medianReactionMs: 260, at: 1235 })).toBe(1);
  expect(topToday(10)).toEqual([
    { callsign: 'NEW-OWL-02', total: 9200, medianReactionMs: 260, at: 1235 }, old,
  ]);
});

it('accepts a full-length maximum-score ghost and shares the new maximum', () => {
  const leader = { callsign: 'SUN-OWL-01', total: 9900, medianReactionMs: 215, at: 1234 };
  const trace = { day: '2026-12-20', name: leader.callsign, at: leader.at, scores: Array(LENGTH).fill(9900) };
  expect(matches(trace, leader, trace.day)).toBe(true);
  const data = { callsign: leader.callsign, total: leader.total, title: 'Gold', date: trace.day, medianMs: 215 };
  expect(parseScore(new URL(shareLink({ ...data, qr: null, proText: '' })).hash)).toMatchObject(data);
  expect(parseScore('#score=SUN-OWL-01.9901.Gold.215.2026-12-20')).toBeNull();
});