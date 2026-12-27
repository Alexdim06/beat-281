import { expect, it } from 'vitest';
import { createPhase, isOver, pointerDownPhase, updatePhase, WINDOWS } from './phases';

it('HIT BACK: only hostiles shoot, always from a window near the centre, and never on a fixed beat', () => {
  const waits: number[] = [];
  let hostiles = 0, mates = 0;
  for (let seed = 1; seed <= 20; seed++) {
    const p = createPhase('hitback', seed, 0);
    let was = false, freeAt = 0;
    for (let now = 0; !isOver(p, now); now += 16) {
      const ev = updatePhase(p, now, false, 0, 0), t = p.t;
      if (t.alive && !was) {
        expect(ev).toBe(t.go ? 'ambush' : null);
        expect(WINDOWS).toContainEqual({ x: t.x, y: t.y });
        expect(Math.abs(t.x - 800)).toBeLessThan(400);
        t.go ? hostiles++ : mates++; waits.push(now - freeAt);
      } else expect(ev).not.toBe('ambush');
      if (was && !t.alive) freeAt = now;
      was = t.alive;
      if (t.alive && t.go && now - t.spawnAt >= 280) { expect(pointerDownPhase(p, t.x, t.y, now)).toBe('hit'); was = false; freeAt = now; }
    }
    expect(p.reactions.length).toBeGreaterThanOrEqual(4); // enough answers for a median
  }
  expect(mates).toBeGreaterThan(20); expect(hostiles).toBeGreaterThan(mates);
  expect(Math.min(...waits)).toBeGreaterThan(500);
  expect(Math.max(...waits) - Math.min(...waits)).toBeGreaterThan(900);
});

it('HIT BACK: every day starts with a hostile and shows at least one teammate after it', () => {
  const bad: number[] = [];
  for (let seed = 1; seed <= 3000; seed++) {
    const p = createPhase('hitback', seed * 7919, 0), order: boolean[] = [];
    for (let now = 0; !isOver(p, now); now += 16) {
      updatePhase(p, now, false, 0, 0); // nobody shoots: the slowest round, so the fewest targets
      if (p.spawned + p.nogoSpawned > order.length) order.push(p.t.go);
    }
    if (!order[0] || !order.includes(false)) bad.push(seed);
  }
  expect(bad.length).toBe(0);
});
