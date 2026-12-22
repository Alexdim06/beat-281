import { expect, type Page } from '@playwright/test';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

export const TARGETS = {
  http: 'http://localhost:4381/',
  file: pathToFileURL(path.resolve('dist/index.html')).href,
} as const;
export type Target = keyof typeof TARGETS;
export const SCREENS = path.resolve('../qa/screens');

/** Records console errors, page errors and any request that leaves the page's own origin/file. */
export function watch(page: Page, base: string) {
  const errors: string[] = [], external: string[] = [];
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', e => errors.push(String(e)));
  page.on('request', r => {
    const u = r.url();
    if (!(u.startsWith(base.split('?')[0].replace(/index\.html$/, '')) || u.startsWith('data:') || u.startsWith('blob:'))) external.push(u);
  });
  return { errors, external };
}

/** Patch fillText so tests can read what the canvas drew (text -> last performance.now()). */
export async function hookText(page: Page) {
  await page.addInitScript(() => {
    const w = window as any;
    w.__drawn = new Map<string, number>();
    const orig = CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText = function (t: string, ...a: any[]) {
      w.__drawn.set(String(t), performance.now());
      return (orig as any).call(this, t, ...a);
    };
  });
}

/** Texts drawn in the last `ms` milliseconds. */
export const drawn = (page: Page, ms = 400) => page.evaluate(ms => {
  const now = performance.now(), out: string[] = [];
  (window as any).__drawn.forEach((t: number, s: string) => { if (now - t < ms) out.push(s); });
  return out;
}, ms);

export const todayKey = (page: Page) => page.evaluate(() => {
  const d = new Date(), p = (n: number) => String(n).padStart(2, '0');
  return `skyline-test:day:${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
});

export const state = (page: Page) => page.evaluate(() => (window as any).__skyline.state as string);
export const games = (page: Page) => page.evaluate(() => (window as any).__skyline.gamesPlayed as number);

/** Plays one full run with real mouse events (page.mouse), aiming via __skyline.toClient. Returns the run. */
export async function playWithMouse(page: Page, onTick?: () => Promise<void>) {
  await page.mouse.click(640, 400);
  await expect.poll(() => state(page)).toBe('countdown');
  let down = false, seenKey = '', seenAt = 0;
  for (;;) {
    const s = await page.evaluate(() => {
      const k = (window as any).__skyline, g = k.game, p = g.phase;
      return { mode: g.mode as string, intro: g.intro as boolean, id: p?.id as string | undefined,
        alive: !!p?.t.alive, go: !!p?.t.go, xy: p ? (k.toClient(p.t.x, p.t.y) as number[]) : null };
    });
    if (s.mode === 'result') break;
    if (onTick && s.mode === 'play' && !s.intro) await onTick(); // optional per-frame hook (screenshots)
    if (s.mode !== 'play' || s.intro || !s.id || !s.xy) {
      if (down) { await page.mouse.up(); down = false; }
      await page.waitForTimeout(15);
      continue;
    }
    if (s.id === 'track') {
      await page.mouse.move(s.xy[0], s.xy[1]);
      if (!down) { await page.mouse.down(); down = true; }
    } else {
      if (down) { await page.mouse.up(); down = false; }
      // human-like: click >=150 ms after a target appears (< 100 ms is rejected as "too early")
      const k = s.alive ? s.xy.join(',') : '';
      if (k !== seenKey) { seenKey = k; seenAt = Date.now(); }
      if (s.alive && s.go && Date.now() - seenAt >= 150) { await page.mouse.click(s.xy[0], s.xy[1]); seenKey = ''; }
      else await page.waitForTimeout(5);
    }
  }
  if (down) await page.mouse.up();
  return page.evaluate(() => JSON.parse(JSON.stringify((window as any).__skyline.game.run)));
}
