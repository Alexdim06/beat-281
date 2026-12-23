import { describe, expect, it } from 'vitest';
import { PHASE_MS } from './phases';
import { COUNTDOWN_MS, createGame, IDLE_MS, INTRO_MS, pointerDown, pointerMove, pointerUp, reset, RESULT_MS, RESULT_SKIP_MS, SESSION_MS, update, type Game } from './state';

const STEP = 16;
const mk = (seed = 1) => createGame({ seed: () => seed, epoch: n => n });

/** Advance with a simple bot. perfect=false → never clicks. */
function run(g: Game, from: number, to: number, bot: 'perfect' | 'idle' | 'spam' | 'instant'): number {
  let now = from;
  for (; now <= to; now += STEP) {
    const p = g.phase;
    if (g.mode === 'play' && p && !g.intro) {
      if (bot === 'perfect') {
        if (p.id === 'track') { pointerMove(g, p.t.x, p.t.y); if (!g.down) pointerDown(g, p.t.x, p.t.y, now); }
        else if (p.t.alive && p.t.go && now - p.t.spawnAt >= 250) { pointerDown(g, p.t.x, p.t.y, now); pointerUp(g); }
      } else if (bot === 'instant') {
        if (p.id === 'track') pointerMove(g, 0, 0, now); // keeps the idle reset away; off target, scores nothing
        else if (p.t.alive && p.t.go) { pointerDown(g, p.t.x, p.t.y, now); pointerUp(g); }
      } else if (bot === 'spam') { pointerDown(g, 1, 1, now); pointerUp(g); }
    }
    update(g, now);
    if (g.mode === 'result') break;
  }
  return now;
}

describe('state machine', () => {
  it('session is well under 3 minutes', () => {
    expect(SESSION_MS).toBeLessThan(80000);
  });

  it('full run: attract → countdown → play → result → attract', () => {
    const g = mk();
    expect(g.mode).toBe('attract');
    pointerDown(g, 800, 450, 0); pointerUp(g);
    expect(g.mode).toBe('countdown');
    update(g, COUNTDOWN_MS - 1); expect(g.mode).toBe('countdown');
    update(g, COUNTDOWN_MS); expect(g.mode).toBe('play');
    const end = run(g, COUNTDOWN_MS, 200000, 'perfect');
    expect(g.mode).toBe('result');
    expect(end).toBeGreaterThanOrEqual(SESSION_MS);
    const r = g.run!;
    expect(r.phases.map(p => p.id)).toEqual(['flick', 'track', 'hitback']);
    for (const p of r.phases) expect(p.score).toBeGreaterThan(1500);
    expect(r.medianReactionMs).toBeGreaterThanOrEqual(250);
    expect(r.medianReactionMs).toBeLessThan(300);
    expect(r.callsign).toMatch(/^[A-Z]+-[A-Z]+-\d{2}$/);
    expect(g.events).toContain('end');
    // click before 3s is ignored, after 3s skips
    pointerDown(g, 0, 0, end + RESULT_SKIP_MS - 1); expect(g.mode).toBe('result');
    pointerDown(g, 0, 0, end + RESULT_SKIP_MS); expect(g.mode).toBe('attract');
  });

  it('result times out to attract after 10s', () => {
    const g = mk();
    pointerDown(g, 0, 0, 0); pointerUp(g);
    const end = run(g, 0, 200000, 'idle');
    update(g, end + RESULT_MS - 1); expect(g.mode).toBe('result');
    update(g, end + RESULT_MS); expect(g.mode).toBe('attract');
    expect(g.run).toBeNull();
  });

  it('idle player scores 0, 0% accuracy, median 0 and presses 0 (run not saved)', () => {
    const g = mk();
    pointerDown(g, 0, 0, 0); pointerUp(g);
    run(g, 0, 200000, 'idle');
    expect(g.run!.total).toBe(0);
    expect(g.run!.medianReactionMs).toBe(0);
    expect(g.run!.phases.map(p => p.accuracy)).toEqual([0, 0, 0]);
    expect(g.presses).toBe(0);
  });

  it('reactions under 100 ms are "too early": no points, not recorded', () => {
    const g = mk();
    pointerDown(g, 0, 0, 0); pointerUp(g);
    run(g, 0, 200000, 'instant'); // clicks on the first 16 ms tick after spawn
    const [flick, , hitback] = g.run!.phases;
    expect(flick.reactionsMs).toEqual([]);
    expect(hitback.reactionsMs).toEqual([]);
    expect(flick.score).toBe(0);
    expect(hitback.score).toBe(0);
    expect(g.run!.medianReactionMs).toBe(0);
    expect(g.presses).toBeGreaterThan(0);
  });

  it('spamming empty space scores 0', () => {
    const g = mk();
    pointerDown(g, 0, 0, 0); pointerUp(g);
    run(g, 0, 200000, 'spam');
    expect(g.run!.total).toBe(0);
  });

  it('same seed → same run; difficulty ramps (flick targets shrink)', () => {
    const a = mk(9), b = mk(9);
    for (const g of [a, b]) { pointerDown(g, 0, 0, 0); pointerUp(g); run(g, 0, 200000, 'perfect'); }
    expect(a.run).toEqual(b.run);
    const g = mk(3);
    pointerDown(g, 0, 0, 0); pointerUp(g);
    let first = 0, last = 0;
    for (let now = 0; now < COUNTDOWN_MS + INTRO_MS + PHASE_MS; now += STEP) {
      update(g, now);
      if (g.phase?.t.alive) { if (!first) first = g.phase.t.r; last = g.phase.t.r; }
    }
    expect(last).toBeLessThan(first);
  });

  it('operator reset from any state returns to a fresh attract', () => {
    for (const at of [0, 1000, COUNTDOWN_MS + 5000, COUNTDOWN_MS + 40000]) {
      const g = mk();
      pointerDown(g, 0, 0, 0);
      run(g, 0, at, 'perfect');
      reset(g, at);
      expect(g.mode).toBe('attract');
      expect(g.phase).toBeNull();
      expect(g.results).toEqual([]);
      expect(g.run).toBeNull();
      expect(g.down).toBe(false);
      expect(g.events).toEqual([]);
    }
    const g = mk();
    pointerDown(g, 0, 0, 0); run(g, 0, 200000, 'perfect');
    reset(g, 1); expect(g.mode).toBe('attract');
  });

  it('back-to-back runs do not accumulate state', () => {
    const g = mk();
    let now = 0;
    for (let i = 0; i < 5; i++) {
      pointerDown(g, 0, 0, now); pointerUp(g);
      now = run(g, now, now + 200000, 'perfect');
      expect(g.run!.phases.length).toBe(3);
      g.events.length = 0;
      update(g, now + RESULT_MS);
      now += RESULT_MS + 1;
      expect(g.mode).toBe('attract');
    }
  });
  it('idle reset: 20 s without input after playing returns to attract; untouched runs and held buttons do not', () => {
    const g = mk();
    pointerDown(g, 0, 0, 0); pointerUp(g);
    update(g, COUNTDOWN_MS); update(g, COUNTDOWN_MS + INTRO_MS + 100);
    expect(g.mode).toBe('play');
    pointerDown(g, 5, 5, 5000); pointerUp(g); // a press, then silence
    update(g, 5000 + IDLE_MS - 1); expect(g.mode).toBe('play');
    pointerMove(g, 9, 9, 5000 + IDLE_MS - 1); // movement is input too
    update(g, 5000 + IDLE_MS + 5000); expect(g.mode).toBe('play');
    update(g, 5000 + 2 * IDLE_MS); expect(g.mode).toBe('attract');
    expect(g.run).toBeNull();
    const h = mk();
    pointerDown(h, 0, 0, 0); pointerUp(h);
    update(h, COUNTDOWN_MS); update(h, COUNTDOWN_MS + INTRO_MS + 100);
    update(h, 3 * IDLE_MS / 2 + 3000); expect(h.mode).toBe('play'); // nobody pressed: plays out, result shows "no shots"
  });

  it('daily seed fixes the targets but not the callsign', () => {
    const mkd = (s: number) => createGame({ seed: () => s, dailySeed: () => 20261219, epoch: n => n });
    const a = mkd(1), b = mkd(2);
    for (const g of [a, b]) { pointerDown(g, 0, 0, 0); pointerUp(g); update(g, COUNTDOWN_MS); update(g, COUNTDOWN_MS + INTRO_MS); }
    expect(a.phase!.t).toEqual(b.phase!.t);
    expect(a.phase!.path).toEqual(b.phase!.path);
    run(a, COUNTDOWN_MS + INTRO_MS, 200000, 'idle'); run(b, COUNTDOWN_MS + INTRO_MS, 200000, 'idle');
    expect(a.run!.callsign).not.toBe(b.run!.callsign);
  });
});
