import { expect, test } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { games, SCREENS, TARGETS, todayKey, watch } from './helpers';

// 500 consecutive autoplay games; heap after forced GC at start, ~250 and 500. Run alone: npx playwright test endurance
const N = Number(process.env.ENDURANCE_GAMES || 500);

const speed = Number(process.env.ENDURANCE_SPEED || 100);
test(`endurance: ${N} consecutive games at ${speed}x`, async ({ page }) => {
  test.setTimeout(45 * 60_000);
  const w = watch(page, TARGETS.http);
  await page.goto(TARGETS.http + '?autoplay&speed=' + speed);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Performance.enable');
  const key = await todayKey(page);
  const sample = async (label: string) => {
    await cdp.send('HeapProfiler.collectGarbage');
    const m = Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(x => [x.name, x.value]));
    const fps = await page.evaluate(() => new Promise<number>(res => {
      let n = 0; const t0 = performance.now();
      const f = () => { n++; if (performance.now() - t0 < 3000) requestAnimationFrame(f); else res(n / ((performance.now() - t0) / 1000)); };
      requestAnimationFrame(f);
    }));
    const ls = await page.evaluate(k => {
      let bytes = 0; for (let i = 0; i < localStorage.length; i++) { const kk = localStorage.key(i)!; bytes += kk.length + localStorage.getItem(kk)!.length; }
      return { bytes, entries: (JSON.parse(localStorage.getItem(k) || '[]') as unknown[]).length };
    }, key);
    const row = { label, games: await games(page), heapMB: +(m.JSHeapUsedSize / 1048576).toFixed(2), nodes: m.Nodes,
      listeners: m.JSEventListeners, fps: +fps.toFixed(1), lsBytes: ls.bytes, lsEntries: ls.entries, t: new Date().toISOString() };
    console.log(JSON.stringify(row));
    fs.appendFileSync(path.join(SCREENS, '..', 'endurance.log'), JSON.stringify(row) + '\n');
    return row;
  };
  const start = Date.now();
  await expect.poll(() => games(page), { timeout: 60_000 }).toBeGreaterThanOrEqual(1);
  const a = await sample('start');
  await expect.poll(() => games(page), { timeout: 25 * 60_000, intervals: [2000] }).toBeGreaterThanOrEqual(N / 2);
  const b = await sample('half');
  await expect.poll(() => games(page), { timeout: 25 * 60_000, intervals: [2000] }).toBeGreaterThanOrEqual(N);
  const c = await sample('end');
  fs.appendFileSync(path.join(SCREENS, '..', 'endurance.log'), `wall_s=${((Date.now() - start) / 1000).toFixed(0)} errors=${w.errors.length}\n`);
  const activity = await page.evaluate(() => JSON.parse(localStorage.getItem('skyline-test:activity') || '{}'));
  expect(activity.runs).toBeGreaterThanOrEqual(N);
  expect(w.external).toEqual([]);
  expect(w.errors).toEqual([]);
  expect(c.heapMB).toBeLessThan(a.heapMB * 1.5 + 2);
  expect(c.lsEntries).toBeLessThanOrEqual(1000);
  expect(c.nodes).toBeLessThanOrEqual(b.nodes + 50);
});
