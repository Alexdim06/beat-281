import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { addScore, clearToday, MAX_PER_DAY, topToday } from './leaderboard';
import { standing } from './screens';
import { boothStats } from './operator';
import { parseScore, shareLink } from './share';

beforeEach(() => {
  localStorage.clear();
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 11, 20, 12));
  clearToday();
});
afterEach(() => { vi.restoreAllMocks(); vi.useRealTimers(); localStorage.clear(); });

it('labels both dropped scores honestly after MAX_PER_DAY plus two descending rounds', () => {
  const ranks = Array.from({length:MAX_PER_DAY+2}, (_,i) => standing(addScore({
    callsign:'P'+i, total:9000-i, medianReactionMs:230, at:Date.now()+i
  })));
  expect(ranks.slice(-3)).toEqual([`#${MAX_PER_DAY} TODAY`,`OUTSIDE TOP ${MAX_PER_DAY}`,`OUTSIDE TOP ${MAX_PER_DAY}`]);
  expect(topToday(MAX_PER_DAY+2)).toHaveLength(MAX_PER_DAY);
});

it('counts 1100 rounds independently of the 1000-score board and excludes a tie', () => {
  const stats = boothStats(false);
  for (let i=0; i<1100; i++) stats.finish(i%2 ? 281 : 280, i%4===1);
  expect(boothStats(false).read()).toMatchObject({ runs:1100, wins:550, rematches:275 });
  expect(boothStats(true).read().runs).toBe(0);
  stats.clear();
  expect(boothStats(false).read().runs).toBe(0);
});

it('rolls over at local midnight and excludes missing times from wins', () => {
  const stats = boothStats(false);
  stats.finish(0,false);
  expect(stats.read()).toMatchObject({runs:1,wins:0});
  vi.advanceTimersByTime(86400000);
  expect(stats.read()).toMatchObject({runs:0,wins:0});
});

it('keeps counting in memory when the browser blocks storage', () => {
  vi.spyOn(Storage.prototype,'setItem').mockImplementation(()=>{throw Error('quota');});
  const stats = boothStats(false);
  stats.finish(190,false);
  expect(stats.read()).toMatchObject({runs:1,wins:1,volatile:true});
});

it('recovers the player card without recording a round', () => {
  const data = { callsign:'SUN-OWL-01', total:8740, title:'Gold', date:'2026-12-20', medianMs:215 };
  const url = new URL(shareLink({...data,qr:null,proText:''}));
  expect(parseScore(url.hash)).toMatchObject(data);
  expect(topToday(10)).toHaveLength(0);
});

it('rejects malformed, out-of-range or impossible score links', () => {
  for (const s of ['#score=BAD','#score=SUN-OWL-01.9999.Gold.201.2026-12-20',
    '#score=SUN-OWL-02.1234.Fake.205.2026-12-20','#score=SUN-OWL-01.1234.Gold.200.2026-02-31']) {
    expect(parseScore(s)).toBeNull();
  }
});

it('starts booth counters at zero when saved JSON is malformed', () => {
  localStorage.setItem('skyline:activity', '{');
  expect(boothStats(false).read()).toMatchObject({runs:0,wins:0,rematches:0});
});

it('ignores saved booth counters with impossible values', () => {
  for (const counts of [
    {runs:1,wins:2,rematches:0},
    {runs:-1,wins:0,rematches:0},
    {runs:1,wins:0,rematches:-1},
    {runs:1.5,wins:0,rematches:0},
    {runs:1,wins:0.5,rematches:0},
  ]) {
    localStorage.setItem('skyline:activity', JSON.stringify({day:'2026-12-20',...counts}));
    expect(boothStats(false).read()).toMatchObject({runs:0,wins:0,rematches:0});
  }
});

it('ignores booth counters saved on another day', () => {
  localStorage.setItem('skyline:activity', JSON.stringify({
    day:'2026-12-19',runs:10,wins:5,rematches:2,
  }));
  expect(boothStats(false).read()).toMatchObject({runs:0,wins:0,rematches:0});
});
