import { expect, it } from 'vitest';
import { loadLevel, onRematch } from './duelLevel';

it('a new visitor always starts at p50, even after a p25 player', () => {
  localStorage.setItem('skyline:duel-level', '25');
  try {
    expect(loadLevel()).toBe(50);
  } finally { localStorage.removeItem('skyline:duel-level'); }
});

it('only explicit rematches advance and cap at p25', () => {
  expect([loadLevel(50), loadLevel(35), loadLevel(25), loadLevel()]).toEqual([35, 25, 25, 50]);
});
it('matches the button across screen sizes', () => {
  for (const [w,h] of [[1280,720],[3840,2160],[900,1000]]) {
    expect(onRematch(w*.5,h*.83,w,h)).toBe(true);
    expect(onRematch(w*.5,h*.5,w,h)).toBe(false);
  }
});
