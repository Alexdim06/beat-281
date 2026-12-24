import { afterEach, describe, expect, it, vi } from 'vitest';
import { createCall, pressCall, updateCall } from '../game/call';
import { mulberry32 } from '../game/rng';
import type { RunResult } from '../contracts';
import * as arena from './arena';
import { drawCall, drawCallIntro, type CallView } from './call';
import { drawResult } from './screens';

type Text = { value: string; color: string; size: number; x: number; y: number };
function canvas() {
  const text: Text[] = [], rects: { x: number; y: number; w: number; h: number }[] = [];
  const c = new Proxy({ fillStyle: '', font: '' } as any, {
    get(target, prop) {
      if (prop in target) return target[prop];
      if (prop === 'fillText') return (value: string, x: number, y: number) => text.push({ value, x, y, color: target.fillStyle, size: Number(/(\d+)px/.exec(target.font)?.[1]) });
      if (prop === 'fillRect') return (x: number, y: number, w: number, h: number) => rects.push({ x, y, w, h });
      if (prop === 'measureText') return (value: string) => ({ width: value.length * 10 });
      if (prop === 'createLinearGradient' || prop === 'createRadialGradient') return () => ({ addColorStop() {} });
      return () => {};
    },
    set(target, prop, value) { target[prop] = value; return true; },
  }) as CanvasRenderingContext2D;
  return { c, text, rects };
}

const situations = [
  { attackers: 1, defenders: 2, armed: true, n: 321, winPct: 40 },
  { attackers: 2, defenders: 3, armed: false, n: 654, winPct: 50 },
  { attackers: 3, defenders: 2, armed: true, n: 987, winPct: 60 },
];
const base: CallView = { situation: { attackers: 1, defenders: 2, armed: true, n: 321 }, left: 40, right: 70,
  phase: 'open', index: 0, chosen: null, answer: null, timeLeft: 4000 };
const textOf = (text: Text[], value: string) => text.find(t => t.value === value);

afterEach(() => vi.restoreAllMocks());

describe('THE CALL drawing', () => {
  it('draws a complete round, including correct, wrong and missed choices for player and crowd', () => {
    const state = createCall(situations, mulberry32(4), 0);
    for (let i = 0; i < 3; i++) {
      const start = i * 5600;
      updateCall(state, start);
      const situation = situations.find(s => s.attackers === state.situation.attackers)!;
      const view: CallView = { situation: { attackers: situation.attackers, defenders: situation.defenders, armed: situation.armed, n: situation.n },
        left: state.left, right: state.right, phase: 'open', index: state.index, chosen: null, answer: null, timeLeft: state.timeLeft };
      const player = canvas(), crowd = canvas();
      drawCall(player.c, 1600, 900, view, start);
      drawCall(crowd.c, 1600, 900, view, start, true);
      expect(textOf(player.text, `${situation.attackers} AGAINST ${situation.defenders}`)).toBeDefined();
      expect(textOf(player.text, `${state.left}%`)?.color).toBe('#eaf6ff');
      expect(textOf(player.text, `${state.right}%`)?.color).toBe('#eaf6ff');
      expect(textOf(crowd.text, 'SHOUT IT: LEFT OR RIGHT?')).toBeDefined();
      expect(crowd.text.some(t => t.value.startsWith('COUNTED IN'))).toBe(false);
      expect(player.rects).toContainEqual({ x: 30, y: 875, w: 1540, h: 8 });
      const correct = state.left === situation.winPct ? 'left' : 'right';
      if (i < 2) pressCall(state, (i === 0 ? correct : correct === 'left' ? 'right' : 'left') === 'left' ? 100 : 1500, start + 300);
      else updateCall(state, start + 4000);
      expect(state.phase).toBe('answer');
      const revealed: CallView = { ...view, phase: 'answer', chosen: state.chosen, answer: state.answer, timeLeft: state.timeLeft };
      const shown = canvas(), audience = canvas();
      drawCall(shown.c, 1600, 900, revealed, start + 4000);
      drawCall(audience.c, 1600, 900, revealed, start + 4000, true);
      expect(textOf(shown.text, `${situation.winPct}%`)?.color).toBe('#39ff88');
      expect(textOf(shown.text, `COUNTED IN ${situation.n} PRO ROUNDS`)).toBeDefined();
      expect(textOf(audience.text, 'SHOUT IT: LEFT OR RIGHT?')).toBeUndefined();
      if (i === 1) expect(textOf(shown.text, `${state.chosen === 'left' ? state.left : state.right}%`)?.color).toBe('#ff4d4d');
      if (i === 2) expect(textOf(shown.text, 'NO ANSWER')).toBeDefined();
      expect([...player.text, ...crowd.text, ...shown.text, ...audience.text].every(t => t.size >= 26)).toBe(true);
    }
    updateCall(state, 16800);
    expect(state.phase).toBe('done');
  });

  it('does not disclose an accidentally supplied answer while open', () => {
    const clean = canvas(), leaked = canvas();
    drawCall(clean.c, 1600, 900, base, 0, true);
    drawCall(leaked.c, 1600, 900, { ...base, answer: 'left', chosen: 'right' }, 0, true);
    expect(leaked.text).toEqual(clean.text);
  });

  it('uses singular grammar, handles missing sample counts and clamps the timer', () => {
    const shot = canvas();
    drawCall(shot.c, 1600, 900, { ...base, situation: { attackers: 1, defenders: 1, armed: false }, timeLeft: -10 }, 0);
    expect(textOf(shot.text, 'HOW OFTEN DOES THE 1 WIN?')).toBeDefined();
    expect(textOf(shot.text, 'DEVICE NOT ARMED')).toBeDefined();
    expect(shot.rects).toContainEqual({ x: 30, y: 875, w: 0, h: 8 });
    const reveal = canvas();
    drawCall(reveal.c, 1600, 900, { ...base, situation: { attackers: 1, defenders: 1, armed: false }, phase: 'answer', answer: 'left' }, 0);
    expect(reveal.text.some(t => t.value.startsWith('COUNTED IN'))).toBe(false);
  });

  it('centers team labels over forty-unit ledges with a raised top and edge light', () => {
    const shot = canvas();
    drawCall(shot.c, 1600, 900, base, 0);
    expect(textOf(shot.text, 'ATTACKERS')?.x).toBe(400);
    expect(textOf(shot.text, 'DEFENDERS')?.x).toBe(1200);
    for (const x of [120, 920]) {
      expect(shot.rects).toContainEqual({ x, y: 405, w: 560, h: 40 });
      expect(shot.rects).toContainEqual({ x, y: 409, w: 560, h: 8 });
      expect(shot.rects).toContainEqual({ x, y: 405, w: 560, h: 4 });
    }
  });

  it('keeps the reveal still under reduced motion and draws a readable intro', () => {
    vi.spyOn(arena, 'reduced').mockReturnValue(true);
    const a = canvas(), b = canvas(), intro = canvas();
    const view: CallView = { ...base, phase: 'answer', answer: 'left', chosen: 'left' };
    drawCall(a.c, 1600, 900, view, 0); drawCall(b.c, 1600, 900, view, 777);
    expect(textOf(a.text, '40%')?.size).toBe(textOf(b.text, '40%')?.size);
    drawCallIntro(intro.c, 1600, 900, 0);
    expect(intro.text.map(t => t.value)).toEqual(['THE CALL', 'Real pro rounds. Which number is true?']);
    expect(intro.text.every(t => t.size >= 26)).toBe(true);
  });

  it('adds call points beside the three original result panels, including zero and older results', () => {
    const run: RunResult = { callsign: 'TEST', total: 60, medianReactionMs: 200, startedAt: 0, endedAt: 1,
      phases: [{ id: 'flick', score: 10, accuracy: 1, reactionsMs: [] }, { id: 'track', score: 20, accuracy: 1, reactionsMs: [] },
        { id: 'hitback', score: 30, accuracy: 1, reactionsMs: [] }] };
    const withCall = canvas(), old = canvas();
    drawResult(withCall.c, 1600, 900, 1200, { ...run, callPoints: 0 }, 4, null, 10);
    drawResult(old.c, 1600, 900, 1200, run, 4, null, 10);
    const panels = ['ENTRY', 'DRONE', 'HIT BACK', 'THE CALL'].map(name => textOf(withCall.text, name));
    expect(panels.every(Boolean)).toBe(true);
    expect(panels.map(t => t!.x)).toEqual([...panels.map(t => t!.x)].sort((a, b) => a - b));
    expect(textOf(withCall.text, '0 pts')).toBeDefined();
    expect(textOf(old.text, 'THE CALL')).toBeUndefined();
  });
});