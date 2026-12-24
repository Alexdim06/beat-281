import { expect, it } from 'vitest';
import { CALL_MS } from '../game/call';
import { PHASE_MS } from '../game/phases';
import { COUNTDOWN_MS, createGame, INTRO_MS, pointerDown, pointerUp, update } from '../game/state';
import { callView, validFeed } from './spectator';
import { drawResult } from './screens';

function beginCall() {
  const game = createGame({ seed: () => 14, epoch: n => n });
  pointerDown(game, 800, 450, 0); pointerUp(game);
  let now = COUNTDOWN_MS;
  update(game, now);
  for (let i = 0; i < 3; i++) {
    now += INTRO_MS; update(game, now);
    now += PHASE_MS; update(game, now);
  }
  now += INTRO_MS; update(game, now);
  game.events.length = 0;
  return { game, start: now };
}

function texts() {
  const drawn: string[] = [];
  const ctx = new Proxy({} as any, {
    get(target, prop) {
      if (prop in target) return target[prop];
      if (prop === 'fillText') return (s: string) => drawn.push(s);
      if (prop === 'measureText') return (s: string) => ({ width: s.length * 10 });
      if (prop === 'createLinearGradient' || prop === 'createRadialGradient') return () => ({ addColorStop() {} });
      return () => {};
    },
    set(target, prop, value) { target[prop] = value; return true; },
  }) as CanvasRenderingContext2D;
  return { ctx, drawn };
}

it('plays a whole call, emits one feedback event per choice and shows the right count on the result', () => {
  const { game, start } = beginCall();
  const events: string[] = [];
  for (let i = 0; i < 3; i++) {
    const now = start + i * CALL_MS / 3;
    update(game, now);
    const call = game.call!;
    const correct = call.left === call.situation.winPct ? 200 : 1200;
    pointerDown(game, i === 1 ? 1600 - correct : correct, 800, now + 1263); pointerUp(game);
    events.push(...game.events.splice(0));
    const view = callView(call, now + 1263)!;
    if (i !== 1) expect(view).toMatchObject({ award: 273 });
    else expect(view).not.toHaveProperty('award');
    pointerDown(game, correct, 800, now + 1300); pointerUp(game);
    events.push(...game.events.splice(0));
  }
  expect(events).toEqual(['call-right', 'call-wrong', 'call-right']);
  update(game, start + CALL_MS);
  const { ctx, drawn } = texts();
  drawResult(ctx, 1600, 900, 2000, game.run!, 2, null, 10);
  expect(game.run!.callPoints).toBe(546);
  expect(drawn).toContain('2 OF 3 RIGHT');
});

it('keeps timeout and guarded presses silent and validates visible crowd awards', () => {
  const { game, start } = beginCall();
  pointerDown(game, 200, 800, start + 249); pointerUp(game);
  update(game, start + 4000);
  expect(game.events).toEqual([]);
  let view = callView(game.call!, start + 4000)!;
  expect(view).not.toHaveProperty('award');
  const feed = { stage: 3, seconds: 12, combo: 0, score: 0, call: view };
  expect(validFeed({ ...feed, call: { ...view, award: 273 } })).toBe(false);
  update(game, start + CALL_MS / 3);
  const call = game.call!;
  const correct = call.left === call.situation.winPct ? 200 : 1200;
  pointerDown(game, correct, 800, start + CALL_MS / 3 + 250); pointerUp(game);
  view = callView(call, start + CALL_MS / 3 + 250)!;
  expect(view).toMatchObject({ award: 300 });
  expect(validFeed({ ...feed, call: view })).toBe(true);
  for (const award of [-1, 199, 301, 273.5, Infinity]) {
    expect(validFeed({ ...feed, call: { ...view, award } })).toBe(false);
  }
  expect(validFeed({ ...feed, call: { ...view, phase: 'open', chosen: null, answer: null, timeLeft: 4000 } })).toBe(false);
  expect(game.events).toEqual(['call-right']);
  update(game, start + CALL_MS);
  expect(game.run!.callPoints).toBe(300);
});