import { afterEach, expect, it, vi } from 'vitest';
import { frames, showBoth } from './both';
import { proBars, shareSlower } from '../data/benchmarks';
import data from '../data/pro-benchmarks.json';
import { drawCall } from './call';
import { attractScene, drawAttract, drawBoard } from './screens';
import { Title } from './title';

/** A canvas that only remembers what was written on it. */
function paper() {
  const said: string[] = [];
  const ctx = new Proxy({} as any, {
    get: (t, p) => p in t ? t[p] : p === 'measureText' ? (s: string) => ({ width: s.length * 10 })
      : p === 'fillText' ? (s: string) => { said.push(s); } : /Gradient$/.test(String(p)) ? () => ({ addColorStop() {} }) : () => {},
    set: (t, p, v) => { t[p] = v; return true; },
  });
  return { said, ctx: ctx as CanvasRenderingContext2D };
}
const phone = (upright: boolean) => {
  vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('coarse') }));
  vi.stubGlobal('innerWidth', upright ? 390 : 844); vi.stubGlobal('innerHeight', upright ? 844 : 390);
};
afterEach(() => { vi.unstubAllGlobals(); document.body.innerHTML = ''; });

it('both screens: starts with the bot on the test board, and the button hands the game over on the real one', () => {
  showBoth('Unofficial');
  const src = (id: string) => document.querySelector<HTMLIFrameElement>('#' + id)!.getAttribute('src');
  expect([src('game'), src('crowd')]).toEqual(['?autoplay', '?test#board']);
  document.querySelector('button')!.click();
  expect([src('game'), src('crowd')]).toEqual(['?solo', '?crowd#board']);
  expect(document.querySelector('#who')!.textContent).toBe(frames(false).who);
  document.querySelector('button')!.click();
  expect(src('game')).toBe('?autoplay');
  expect(document.body.textContent).toContain('Unofficial');
});

it('the pro chart adds up: half of the answers are left of the median, and only the slow tail is cut', () => {
  const bars = proBars(), sum = (b: number[]) => b.reduce((a, x) => a + x, 0);
  expect(bars).toHaveLength(18);
  expect(Math.min(...bars)).toBeGreaterThan(0);
  expect(sum(bars)).toBeCloseTo(100 - shareSlower(data.quantilesMs, 1000), 6);
  expect(sum(bars.slice(0, 3))).toBeLessThan(50); expect(sum(bars.slice(0, 4))).toBeGreaterThan(50); // 281 is in the fourth bar
  expect(proBars({ available: false })).toEqual([]);
});

it('a phone is never asked to click or to press a key', () => {
  phone(false);
  const { said, ctx } = paper();
  for (const t of [0, 7000, 13000, 19000]) drawAttract(ctx, 844, 390, t, [], { date: '', best: 0, games: 0, facts: ['a'] });
  drawCall(ctx, 844, 390, { situation: { attackers: 2, defenders: 3, armed: true }, left: 19, right: 31, phase: 'open', index: 0, chosen: null, answer: null, timeLeft: 3000 }, 0);
  expect(said).toContain('TAP TO START'); expect(said).toContain('TAP LEFT OR RIGHT');
  expect(said.filter(s => /CLICK|PRESS|ONE MOUSE/.test(s))).toEqual([]);
});

it('an upright phone keeps the title with its turn-sideways hint; a sideways one rotates as before', () => {
  phone(true); expect([7000, 13000, 19000].map(t => attractScene(t, new Title()))).toEqual([0, 0, 0]);
  phone(false); expect([7000, 13000, 19000].map(t => attractScene(t, new Title()))).toEqual([1, 2, 3]);
});

it('the crowd screen shows its open places, and none once ten people have played', () => {
  const people = (n: number) => Array.from({ length: n }, (_, i) => ({ callsign: 'P' + i, total: 9000 - i, medianReactionMs: 300, at: i + 1 }));
  const words = (n: number) => { const { said, ctx } = paper(); drawBoard(ctx, 1280, 720, 0, people(n), null, 0); return said; };
  expect(words(1).filter(s => s === 'YOUR NAME HERE?')).toHaveLength(1);
  expect(words(1).filter(s => s === 'OPEN')).toHaveLength(8);
  expect(words(10).filter(s => s === 'OPEN' || s === 'YOUR NAME HERE?')).toEqual([]);
});
