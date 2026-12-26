import { expect, test } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { drawn, games, hookText, playWithMouse, SCREENS, state, TARGETS, todayKey, watch, type Target } from './helpers';

fs.mkdirSync(SCREENS, { recursive: true });

for (const target of Object.keys(TARGETS) as Target[]) {
  const base = TARGETS[target];
  test.describe(`booth over ${target}`, () => {
    test('autoplay: attract -> countdown -> 3 phases -> result -> attract', async ({ page }) => {
      const w = watch(page, base);
      await page.goto(base + '?autoplay&speed=20');
      await page.evaluate(() => {
        const k = (window as any).__skyline, seq: string[] = ((window as any).__seq = []);
        (function f() {
          const g = k.game, s = g.mode === 'play' ? `play:${g.phaseIndex}${g.intro ? ':intro' : ''}` : g.mode;
          if (seq[seq.length - 1] !== s) seq.push(s);
          requestAnimationFrame(f);
        })();
      });
      await expect.poll(() => games(page), { timeout: 30_000 }).toBeGreaterThanOrEqual(1);
      // the bot restarts within the same frame from attract (countdown is only reachable from attract), so check the recorded sequence instead of the live state
      await expect.poll(() => page.evaluate(() => (window as any).__seq.lastIndexOf('countdown') > (window as any).__seq.indexOf('result')), { timeout: 10_000 }).toBe(true);
      const seq: string[] = await page.evaluate(() => (window as any).__seq);
      const want = ['countdown', 'play:0', 'play:1', 'play:2', 'result', 'countdown'];
      let i = 0;
      for (const s of seq) if (s === want[i]) i++;
      expect(i, `sequence ${seq.join(' > ')}`).toBe(want.length);
      // bots write only to the test namespace; plain URL exposes no hook
      expect(await page.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('skyline:')))).toEqual([]);
      await page.goto(base);
      expect(await page.evaluate(() => typeof (window as any).__skyline)).toBe('undefined');
      expect(w.errors).toEqual([]);
      expect(w.external).toEqual([]);
    });

    test('board (#board) updates live when a game finishes', async ({ context }) => {
      const board = await context.newPage();
      await hookText(board);
      const wb = watch(board, base);
      await board.goto(base + '?test#board');
      await expect.poll(() => drawn(board)).toContain('SET THE FIRST SCORE');
      const game = await context.newPage();
      const wg = watch(game, base);
      await game.goto(base + '?autoplay&speed=30');
      await game.waitForFunction(() => (window as any).__skyline.gamesPlayed >= 1, null, { timeout: 30_000, polling: 'raf' });
      const t0 = Date.now();
      const key = await todayKey(game);
      const first = await game.evaluate(k => JSON.parse(localStorage.getItem(k)!)[0].callsign as string, key);
      await expect.poll(() => drawn(board), { timeout: 5_000, intervals: [50] }).toContain(first);
      const latency = Date.now() - t0;
      console.log(`[board ${target}] live update latency ~${latency} ms`);
      fs.appendFileSync(path.join(SCREENS, '..', 'e2e-numbers.log'), `board ${target} latency_ms=${latency}\n`);
      await board.screenshot({ path: path.join(SCREENS, `board-${target}.png`) });
      expect(wb.errors.concat(wg.errors)).toEqual([]);
      expect(wb.external.concat(wg.external)).toEqual([]);
    });

    test('operator hotkeys + context menu blocked', async ({ page }) => {
      const w = watch(page, base);
      await page.goto(base + '?test');
      // reset mid-game in < 1 s
      await page.mouse.click(640, 400);
      await expect.poll(() => state(page), { timeout: 10_000 }).toBe('play');
      const t0 = Date.now();
      await page.keyboard.press('Shift+Alt+KeyR');
      await page.waitForFunction(() => (window as any).__skyline.state === 'attract', null, { polling: 'raf' });
      const ms = Date.now() - t0;
      fs.appendFileSync(path.join(SCREENS, '..', 'e2e-numbers.log'), `reset ${target} ms=${ms}\n`);
      expect(ms).toBeLessThan(1000);
      expect(await page.evaluate(() => { const g = (window as any).__skyline.game; return [g.run, g.phase, g.results.length]; })).toEqual([null, null, 0]);
      // clear today: needs two presses
      const key = await todayKey(page);
      await page.evaluate(k => localStorage.setItem(k, JSON.stringify([{ callsign: 'QA-TEST-11', total: 999, medianReactionMs: 300, at: Date.now() }])), key);
      await page.keyboard.press('Shift+Alt+KeyC');
      expect(await page.evaluate(k => localStorage.getItem(k), key)).not.toBeNull();
      await page.keyboard.press('Shift+Alt+KeyC');
      expect(await page.evaluate(k => localStorage.getItem(k), key)).toBeNull();
      // context menu / selection / drag blocked
      const blocked = await page.evaluate(() => ['contextmenu', 'selectstart', 'dragstart'].map(t =>
        !document.getElementById('c')!.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true }))));
      expect(blocked).toEqual([true, true, true]);
      await page.mouse.click(640, 400, { button: 'right' });
      expect(await state(page)).toBe('attract'); // right click does not start a game
      expect(w.errors).toEqual([]);
    });

    test('robustness: corrupted leaderboard value for today', async ({ page }) => {
      const w = watch(page, base);
      await page.goto(base + '?test');
      const key = await todayKey(page);
      for (const bad of ['{{not json', '{"a":1}', '[null,{"callsign":5},"x",{"callsign":"OK-ONE-12","total":"9e9"}]', 'null']) {
        await page.evaluate(([k, v]) => localStorage.setItem(k, v), [key, bad]);
        await page.goto(base + '?autoplay&speed=40');
        await expect.poll(() => games(page), { timeout: 30_000 }).toBeGreaterThanOrEqual(1);
        const list = await page.evaluate(k => JSON.parse(localStorage.getItem(k)!), key);
        expect(Array.isArray(list) && list.length >= 1 && typeof list[0].callsign === 'string', bad).toBe(true);
      }
      expect(w.errors).toEqual([]);
    });
  });
}

test('real mouse run: score + today rank, auto-return, persists across reload; resize mid-game', async ({ page }) => {
  test.setTimeout(240_000);
  await hookText(page);
  const w = watch(page, TARGETS.http);
  await page.goto(TARGETS.http + '?test');
  await page.screenshot({ path: path.join(SCREENS, 'attract-1280x720.png') });
  const run = await playWithMouse(page);
  await page.waitForTimeout(700);
  if (run.medianReactionMs) expect(await drawn(page)).toContain('WHO HIT BACK FASTER?'); // the one answer comes before the points
  await page.waitForTimeout(3700); // verdict, then score count-up
  const texts = await drawn(page);
  await page.screenshot({ path: path.join(SCREENS, 'result-1280x720.png') });
  expect(run.total).toBeGreaterThan(0);
  expect(texts).toContain(run.total.toLocaleString('en-US'));
  const rankText = texts.find(t => /^#\d+ TODAY$/.test(t));
  expect(rankText).toBeTruthy();
  const rts: number[] = run.phases.flatMap((p: any) => p.reactionsMs);
  fs.appendFileSync(path.join(SCREENS, '..', 'e2e-numbers.log'),
    `mouse-run total=${run.total} median=${run.medianReactionMs} min_rt=${Math.min(...rts)} under100=${rts.filter(r => r < 100).length}/${rts.length} rank=${rankText} phases=${run.phases.map((p: any) => `${p.id}:${p.score}`).join(',')}\n`);
  // auto-return without input
  const t0 = Date.now();
  await expect.poll(() => state(page), { timeout: 15_000 }).toBe('attract');
  fs.appendFileSync(path.join(SCREENS, '..', 'e2e-numbers.log'), `auto-return after ~${Date.now() - t0} ms on result\n`);
  // persists across reload
  await page.reload();
  // The high score card follows the opening challenge and the pro fact.
  await expect.poll(() => drawn(page), { timeout: 16000 }).toContain(run.callsign);
  // resize mid-game
  await page.mouse.click(640, 400);
  await expect.poll(() => state(page), { timeout: 10_000 }).toBe('play');
  const before = await page.evaluate(() => (window as any).__skyline.toClient(800, 450));
  await page.setViewportSize({ width: 900, height: 1000 });
  await page.waitForTimeout(300);
  const after = await page.evaluate(() => (window as any).__skyline.toClient(800, 450));
  expect(after).not.toEqual(before);
  expect(after[0]).toBeCloseTo(450, 0);
  await page.screenshot({ path: path.join(SCREENS, 'play-resized-900x1000.png') });
  expect(w.errors).toEqual([]);
});

test('viewports: 1280x720 and 3840x2160 render attract, play and result', async ({ browser }) => {
  test.setTimeout(240_000);
  for (const [vw, vh] of [[1280, 720], [3840, 2160]]) {
    const page = await browser.newPage({ viewport: { width: vw, height: vh } });
    const w = watch(page, TARGETS.http);
    await page.goto(TARGETS.http + '?test');
    await page.screenshot({ path: path.join(SCREENS, `attract-${vw}x${vh}.png`) });
    await page.mouse.click(vw / 2, vh / 2);
    await expect.poll(() => page.evaluate(() => { const g = (window as any).__skyline.game; return g.mode === 'play' && !g.intro; }), { timeout: 10_000 }).toBe(true);
    await page.waitForTimeout(1000);
    await page.screenshot({ path: path.join(SCREENS, `play-${vw}x${vh}.png`) });
    // idle player: nobody clicks for the whole run
    await expect.poll(() => state(page), { timeout: 90_000, intervals: [1000] }).toBe('result');
    const total = await page.evaluate(() => (window as any).__skyline.game.run.total);
    expect(total, 'doing nothing must score 0').toBe(0);
    await page.waitForTimeout(1500);
    await page.screenshot({ path: path.join(SCREENS, `result-idle-${vw}x${vh}.png`) });
    expect(w.errors).toEqual([]);
    await page.close();
  }
});

test('second screen fits the viewport at Retina and fractional scales after resize', async ({ browser }) => {
  for (const scale of [2, 1.25, 1]) {
    const page = await browser.newPage({ viewport: { width: 1512, height: 828 }, deviceScaleFactor: scale });
    try {
      await page.goto(TARGETS.file + '#board');
      for (const viewport of [{ width: 1512, height: 828 }, { width: 1173, height: 695 }]) {
        await page.setViewportSize(viewport);
        await expect.poll(() => page.locator('canvas').evaluate((canvas: HTMLCanvasElement) => {
          const box = canvas.getBoundingClientRect();
          return [box.x, box.y, box.width, box.height, canvas.width, canvas.height];
        }), {timeout: 3000}).toEqual([0, 0, viewport.width, viewport.height,
          Math.round(viewport.width * scale), Math.round(viewport.height * scale)]);
      }
    } finally { await page.close(); }
  }
});

test('spectator feed shows a run without saving it, then expires when the game closes', async ({ context }) => {
  const board = await context.newPage();
  await hookText(board);
  await board.goto(TARGETS.http+'?test#board');
  await expect.poll(()=>drawn(board)).toContain('SET THE FIRST SCORE');
  const game = await context.newPage();
  await game.goto(TARGETS.http+'?test');
  await game.mouse.click(640,360);
  await expect.poll(()=>drawn(board),{timeout:8000}).toContain('LIVE   /   ENTRY');
  await expect.poll(()=>drawn(board)).toContain('CURRENT SCORE');
  await game.close();
  await expect.poll(()=>drawn(board)).toContain('SET THE FIRST SCORE');
});
