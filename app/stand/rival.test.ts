import { expect, it } from 'vitest';
import { RivalSight, rivalProgress } from './rival';

it('arrives exactly at the rival time, never earlier', () => {
  expect(rivalProgress(0, 280)).toBe(0);
  expect(rivalProgress(279, 280)).toBeLessThan(1);
  expect(rivalProgress(280, 280)).toBe(1);
});

it('stops short when the player hits first and starts the next race from there', () => {
  const s = new RivalSight(), t = { x: 1200, y: 450, alive: true, spawnAt: 1000 };
  s.update(t, 1000, 300); s.update(t, 1200, 300);
  const x = s.x;
  expect(x).toBeGreaterThan(800); expect(x).toBeLessThan(1200);
  s.update({ ...t, alive: false }, 1300, 300);
  expect(s.x).toBe(x);
  s.update({ x: 300, y: 450, alive: true, spawnAt: 2000 }, 2000, 300);
  expect(s.x).toBe(x);
  s.update({ x: 300, y: 450, alive: true, spawnAt: 2000 }, 2300, 300);
  expect(s.x).toBe(300);
});
