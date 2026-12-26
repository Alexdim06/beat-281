import { describe, expect, it } from 'vitest';
import type { RunResult } from '../contracts';
import { cardPayload, drawAttract, drawBoard, drawCard, drawCombo, drawHud, drawResult, drawTierFlash, proDetail, proLine, VERDICT_MS } from './screens';

// Any method is a no-op; measureText/createLinearGradient return usable stubs; props are settable.
function mockCtx(): CanvasRenderingContext2D {
  const calls: string[] = [];
  return new Proxy({ calls } as any, {
    get(t, p) {
      if (p in t) return t[p];
      if (p === 'measureText') return (s: string) => ({ width: s.length * 10 });
      if (p === 'createLinearGradient' || p === 'createRadialGradient') return () => ({ addColorStop() {} });
      return (...a: unknown[]) => { calls.push(String(p)); void a; };
    },
    set(t, p, v) { t[p] = v; return true; },
  });
}

const run: RunResult = {
  callsign: 'NEON-FOX-42', total: 5432, medianReactionMs: 231.4, startedAt: 0, endedAt: 60000,
  phases: [
    { id: 'flick', score: 2000, accuracy: 0.9, reactionsMs: [200] },
    { id: 'track', score: 1500, accuracy: 0.7, reactionsMs: [] },
    { id: 'hitback', score: 1932, accuracy: 0.8, reactionsMs: [250] },
  ],
};
const top = [{ callsign: 'A', total: 9000, medianReactionMs: 200, at: 1 }, { callsign: 'B', total: 100, medianReactionMs: 300, at: 2 }];

describe('screens', () => {
  for (const [w, h] of [[1280, 720], [3840, 2160], [0, 0]]) {
    it(`draw without throwing at ${w}x${h}`, () => {
      const ctx = mockCtx();
      expect(() => {
        drawAttract(ctx, w, h, 1234, top);
        drawAttract(ctx, w, h, 0, []);
        for (const p of ['flick', 'track', 'hitback'] as const) drawHud(ctx, w, h, p, 1, 4000, 1200);
        drawResult(ctx, w, h, 600, run, 3, { percentile: 61.7, n: 48210, metricLabel: 'first-duel reaction', source: 'pro tier-1 matches 2025-26 (GRID)' }, 9.2);
        drawResult(ctx, w, h, 0, { ...run, phases: [] }, null, null, 0);
        for (const t of [0, 6500, 13000, 19000]) drawAttract(ctx, w, h, t, top, { date: '2026-12-19', best: 9000, games: 3, facts: ['a', 'b', 'c', 'd'] });
        drawCombo(ctx, w, h, 12); drawTierFlash(ctx, w, h, 'ELITE 187 ms', 0, 100);
        drawResult(ctx, w, h, 600, run, 3, null, 5, { title: 'Gold', rankIndex: 2, date: '2026-12-19', best: 9000, games: 3, card: null, qr: [[true, false], [false, true]] });
        drawBoard(ctx, w, h, 0, top, 2, 0.5);
        drawBoard(ctx, w, h, 0, [], null, 0);
      }).not.toThrow();
    });
  }

  it('answers "can you beat 281 ms" alone first, then shows the points', () => {
    const shown = (t: number, ms = 231.4, percentile = 61.7, previousMs?: number) => {
      const words: string[] = [], ctx = mockCtx() as any;
      ctx.fillText = (w: string) => { words.push(w); };
      drawResult(ctx, 1280, 720, t, { ...run, medianReactionMs: ms }, 1, { percentile, n: 48210, metricLabel: 'x', source: 'y' }, 9, { title: 'Gold', rankIndex: 2, date: '2026-12-19', best: 9000, games: 3, card: null, qr: null, previousMs } as any);
      return words;
    };
    expect(shown(1000)).not.toContain('231 ms'); // the race is still on
    expect(shown(VERDICT_MS - 1)).toEqual(expect.arrayContaining(['YOU', 'PRO', '231 ms', '281 ms', 'YOU BEAT 281!', '50 ms faster']));
    expect(shown(VERDICT_MS - 1)).not.toContain('ENTRY');
    expect(shown(VERDICT_MS - 1)).not.toContain('Still faster than 62% of pro answers');
    expect(shown(VERDICT_MS - 1, 450, 25)).toEqual(expect.arrayContaining(['THE PRO, THIS TIME', '169 ms slower', 'Still faster than 25% of pro answers']));
    expect(shown(VERDICT_MS - 1, 450, 25, 482)).toContain('32 ms faster than your last run');
    expect(shown(VERDICT_MS - 1, 450, 25, 430)).toContain('Still faster than 25% of pro answers'); // a worse rematch is not rubbed in
    expect(shown(VERDICT_MS + 1500)).toEqual(expect.arrayContaining(['5,432', '#1 TODAY', 'ENTRY']));
  });

  it('formats the pro line', () => {
    expect(proLine({ percentile: 61.7, n: 48210, metricLabel: 'first-duel reaction', source: 'pro tier-1 matches 2025-26 (GRID)' }))
      .toBe('Faster than 62% of pro first-duel reaction times');
    const real = { percentile: 57, n: 8915, metricLabel: 'return-fire time (hit taken -> first hit back)', source: 'pro tier-1 matches 2025 (GRID)' };
    expect(proLine(real)).toBe('Faster than 57% of pro return-fire times');
    expect(proDetail(real)).toBe('hit taken → first hit back · n = 8,915 · GRID pro data 2025');
    expect(proDetail({ ...real, metricLabel: 'first-duel reaction' })).toBe('n = 8,915 · GRID pro data 2025');
    expect(proLine(null)).not.toMatch(/Faster/);
  });

  it('draws the result card and builds a short anonymous QR payload', () => {
    const d = { callsign: 'NEON-FOX-42', total: 5432, title: 'Gold', medianMs: 231.4, proText: 'Faster than 57%', date: '2026-12-19', qr: [[true]] };
    expect(() => drawCard(mockCtx(), d)).not.toThrow();
    expect(cardPayload(d)).toBe('BEAT281|NEON-FOX-42|5432|Gold|231|2026-12-19');
  });
});
