import { afterEach, expect, it, vi } from 'vitest';
import { createCall, pressCall, updateCall } from '../game/call';
import { mulberry32 } from '../game/rng';
import * as arena from './arena';
import * as site from './site';
import { drawCall, type CallView } from './call';

type Text = { value: string; color: string; x: number; y: number; size: number };
type Rect = { x: number; y: number; w: number; h: number; color: string; alpha: number };
function canvas() {
  const text: Text[] = [], rects: Rect[] = [], arcs: { x: number; y: number; r: number }[] = [];
  const c = new Proxy({ fillStyle: '', font: '', globalAlpha: 1 } as any, {
    get(target, prop) {
      if (prop in target) return target[prop];
      if (prop === 'fillText') return (value: string, x: number, y: number) => text.push({ value, x, y, color: target.fillStyle, size: Number(/(\d+)px/.exec(target.font)?.[1]) });
      if (prop === 'fillRect') return (x: number, y: number, w: number, h: number) => rects.push({ x, y, w, h, color: target.fillStyle, alpha: target.globalAlpha });
      if (prop === 'arc') return (x: number, y: number, r: number) => arcs.push({ x, y, r });
      return () => {};
    },
    set(target, prop, value) { target[prop] = value; return true; },
  }) as CanvasRenderingContext2D;
  return { c, text, rects, arcs };
}

const situations = [
  { attackers: 1, defenders: 2, armed: true, n: 321, winPct: 40 },
  { attackers: 2, defenders: 3, armed: false, n: 654, winPct: 50 },
  { attackers: 3, defenders: 2, armed: true, n: 987, winPct: 60 },
];

afterEach(() => vi.restoreAllMocks());

it('draws all three calls through correct, wrong and missed answers for player and crowd', () => {
  vi.spyOn(site, 'site').mockImplementation(() => {});
  vi.spyOn(site, 'figure').mockImplementation(() => {});
  const state = createCall(situations, mulberry32(4), 0);
  for (let i = 0; i < 3; i++) {
    const start = i * 5600;
    updateCall(state, start);
    const situation = situations.find(s => s.attackers === state.situation.attackers)!;
    const view: CallView = { situation, left: state.left, right: state.right, phase: 'open', index: state.index,
      chosen: null, answer: null, timeLeft: state.timeLeft };
    const open = canvas();
    drawCall(open.c, 1600, 900, view, start, true);
    expect(open.text.some(t => t.value === 'SHOUT IT: LEFT OR RIGHT?')).toBe(true);
    expect(open.text.some(t => t.value.startsWith('COUNTED IN'))).toBe(false);
    const correct = state.left === situation.winPct ? 'left' : 'right';
    const before = state.points;
    if (i < 2) pressCall(state, (i === 0 ? correct : correct === 'left' ? 'right' : 'left') === 'left' ? 100 : 1500, start + 300);
    else updateCall(state, start + 4000);
    const awarded = state.points - before;
    const revealed: CallView = { ...view, phase: 'answer', chosen: state.chosen, answer: state.answer,
      timeLeft: state.timeLeft, ...(awarded ? { award: awarded } : {}) };
    for (const crowd of [false, true]) {
      for (const now of [state.lastNow, start + 5599]) {
        const shown = canvas();
        drawCall(shown.c, 1600, 900, revealed, now, crowd);
        expect(shown.text.some(t => t.value === `COUNTED IN ${situation.n} PRO ROUNDS`)).toBe(true);
        expect(shown.text.some(t => t.value === 'SHOUT IT: LEFT OR RIGHT?')).toBe(false);
        const award = shown.text.find(t => t.value === `+${awarded}`);
        if (i === 0) {
          expect(award).toMatchObject({ color: '#ffd23f', size: 28 });
          expect(award!.x).toBeGreaterThan(correct === 'left' ? 30 : 810);
          expect(award!.x).toBeLessThan(correct === 'left' ? 790 : 1570);
          expect(award!.y).toBeGreaterThan(590);
          expect(award!.y).toBeLessThan(820);
        } else expect(award).toBeUndefined();
      }
    }
  }
  updateCall(state, 16800);
  expect(state.phase).toBe('done');
});

it('draws five positions per team, large robots and ledges over their cut edges', () => {
  vi.spyOn(site, 'site').mockImplementation(() => {});
  const figures = vi.spyOn(site, 'figure').mockImplementation(() => {});
  const view: CallView = { situation: { attackers: 1, defenders: 2, armed: false }, left: 40, right: 70,
    phase: 'open', index: 0, chosen: null, answer: null, timeLeft: 4000 };
  const shot = canvas();
  drawCall(shot.c, 1600, 900, view, 0);
  expect(figures).toHaveBeenCalledTimes(3);
  expect(figures.mock.calls.every(args => args[3] === 48)).toBe(true);
  expect(figures.mock.calls.filter(args => args[4]).length).toBe(1);
  expect(figures.mock.calls.filter(args => !args[4]).length).toBe(2);
  expect(shot.arcs.length).toBe(7);
  expect(shot.rects.some(r => r.color === '#2ef2ff' && r.y > 355 && r.y < 450)).toBe(true);
  expect(shot.rects.some(r => r.color === '#ff9a54' && r.y > 355 && r.y < 450)).toBe(true);
  figures.mockClear();
  const full = canvas();
  drawCall(full.c, 1600, 900, { ...view, situation: { attackers: 5, defenders: 5, armed: false } }, 0);
  expect(figures).toHaveBeenCalledTimes(10);
  const xs = figures.mock.calls.map(args => args[1]);
  expect(new Set(xs).size).toBe(10);
  expect(Math.max(...xs.filter(x => x < 800))).toBeLessThan(750);
  expect(Math.min(...xs.filter(x => x > 800))).toBeGreaterThan(850);
  expect(full.arcs.length).toBe(0);
});

it('keeps the unarmed device still and respects reduced motion for the armed device', () => {
  vi.spyOn(site, 'site').mockImplementation(() => {});
  vi.spyOn(site, 'figure').mockImplementation(() => {});
  const motion = vi.spyOn(arena, 'reduced').mockReturnValue(false);
  const view: CallView = { situation: { attackers: 5, defenders: 5, armed: false }, left: 40, right: 70,
    phase: 'open', index: 0, chosen: null, answer: null, timeLeft: 4000 };
  const device = (armed: boolean, now: number) => {
    const shot = canvas();
    drawCall(shot.c, 1600, 900, { ...view, situation: { ...view.situation, armed } }, now);
    return shot.rects.filter(r => r.x >= 750 && r.x + r.w <= 850 && r.y >= 270 && r.y + r.h <= 450);
  };
  expect(device(false, 0)).toEqual(device(false, 1300));
  expect(device(true, 0)).not.toEqual(device(true, 1300));
  motion.mockReturnValue(true);
  expect(device(true, 0)).toEqual(device(true, 1300));
});