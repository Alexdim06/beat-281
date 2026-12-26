// Round 3 features: attract rotation, daily challenge, combo/tier juice, result card download, mute, idle reset, 100 ms floor.
import { expect, test } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { drawn, hookText, playWithMouse, SCREENS, state, TARGETS, todayKey, watch } from './helpers';

const LOG = path.join(SCREENS, '..', 'e2e-numbers.log');
const log = (s: string) => fs.appendFileSync(LOG, `${s}\n`);
const NOTICE = 'Unofficial entry · not endorsed by Cloud9, JetBrains or Riot';
// The only other places a brand may appear: the names and medians of Cloud9's own line-up, allowed as plain text.
const LINEUP = /^(CLOUD9 2025 LINE-UP|Cloud9's 2025 line-up hits back in \d+ to \d+ ms\. You\?)$/;
const BRAND = /cloud9|jetbrains|riot|valorant|\bvct\b|league of legends|\blol\b/i;
const base = TARGETS.http;
const allDrawn = (page: any): Promise<string[]> => page.evaluate(() => [...(window as any).__drawn.keys()]);

test('attract rotates every 6 s and carries the unofficial notice', async ({ page }) => {
  test.setTimeout(60_000);
  await hookText(page);
  const w = watch(page, base);
  await page.goto(base + '?test');
  const cards = ["CAN YOU BEAT", 'PRO DATA', 'YOUR TARGET', 'SHOOT THE HOSTILE'];
  const t0 = Date.now(), changes: { card: string; at: number }[] = [];
  let last = '';
  while (Date.now() - t0 < 25_000) {
    const d = await drawn(page, 200);
    const card = cards.find(c => d.includes(c)) ?? '';
    if (card && card !== last) { changes.push({ card, at: Date.now() - t0 }); last = card; }
    await page.waitForTimeout(80);
  }
  const gaps = changes.slice(1).map((c, i) => c.at - changes[i].at);
  log(`attract cards=${changes.map(c => `${c.card}@${c.at}`).join(' | ')} gaps_ms=${gaps.join(',')}`);
  expect(changes.slice(0, 4).map(c => c.card)).toEqual(cards);
  for (const g of gaps.slice(0, 3)) { expect(g).toBeGreaterThan(5500); expect(g).toBeLessThan(6700); }
  expect(await drawn(page)).toContain(NOTICE);
  expect(w.errors).toEqual([]);
});

test('daily challenge: same day same targets, different day different, callsigns random', async ({ browser }) => {
  test.setTimeout(120_000);
  const sample = async (day: string) => {
    const ctx = await browser.newContext();
    const page = await ctx.newPage();
    await page.clock.setFixedTime(new Date(day));
    await page.goto(base + '?autoplay&speed=20');
    await page.evaluate(() => {
      const rec: unknown[] = ((window as any).__rec = []);
      let last = -1;
      (function f() {
        const p = (window as any).__skyline.game.phase;
        if (p && p.id === 'flick' && p.t.spawnAt !== last) { last = p.t.spawnAt; rec.push([Math.round(p.t.x), Math.round(p.t.y), p.t.go]); }
        requestAnimationFrame(f);
      })();
    });
    await page.waitForFunction(() => (window as any).__rec.length >= 8, null, { timeout: 60_000, polling: 'raf' });
    await page.waitForFunction(() => (window as any).__skyline.gamesPlayed >= 1, null, { timeout: 60_000, polling: 'raf' });
    const out = await page.evaluate(() => ({ rec: (window as any).__rec.slice(0, 8), callsign: (window as any).__skyline.game.run.callsign as string,
      keys: Object.keys(localStorage) }));
    await ctx.close();
    return out;
  };
  const a = await sample('2026-12-19T12:00:00');
  const b = await sample('2026-12-19T18:30:00'); // same local day, other time
  const c = await sample('2026-12-20T12:00:00'); // next day
  log(`daily sameDay=${JSON.stringify(a.rec) === JSON.stringify(b.rec)} nextDayDiffers=${JSON.stringify(a.rec) !== JSON.stringify(c.rec)} callsigns=${a.callsign},${b.callsign}`);
  // x,y sampled at an arbitrary frame (targets may drift), so allow 2 px; go flag must match
  (b.rec as number[][]).forEach((r, i) => { const q = (a.rec as number[][])[i]; expect(Math.abs(r[0] - q[0])).toBeLessThanOrEqual(2); expect(Math.abs(r[1] - q[1])).toBeLessThanOrEqual(2); expect(r[2]).toBe(q[2]); });
  expect(JSON.stringify(c.rec)).not.toBe(JSON.stringify(a.rec));
  expect(a.callsign).not.toBe(b.callsign);
  // autoplay writes only to its own namespace
  expect(a.keys.some(k => k.startsWith('skyline-test:day:'))).toBe(true);
  expect(a.keys.some(k => k.startsWith('skyline:day:'))).toBe(false);
});

for (const [vw, vh] of [[1280, 720], [3840, 2160]] as const) {
  test(`real mouse run ${vw}x${vh}: combo + tier flash, card PNG download, rank, board, brand scan`, async ({ browser }) => {
    test.setTimeout(300_000);
    const context = await browser.newContext({ viewport: { width: vw, height: vh } });
    const page = await context.newPage();
    await hookText(page);
    const w = watch(page, base);
    await page.goto(base + '?test');
    let comboShot = false;
    const run = await playWithMouse(page, async () => {
      if (comboShot) return;
      if ((await page.evaluate(() => (window as any).__skyline.combo as number)) >= 3) {
        comboShot = true;
        await page.screenshot({ path: path.join(SCREENS, `play-combo-${vw}x${vh}.png`) });
      }
    });
    await page.waitForTimeout(4000); // the verdict comes before the points
    const dl = page.waitForEvent('download');
    await page.keyboard.press('Shift+Alt+KeyS');
    const download = await dl;
    const file = path.join(SCREENS, `card-${vw}x${vh}.png`);
    await download.saveAs(file);
    const png = fs.readFileSync(file);
    expect(png.subarray(1, 4).toString('latin1')).toBe('PNG');
    expect(png.readUInt32BE(16)).toBe(1200);
    expect(png.readUInt32BE(20)).toBe(630);
    expect(download.suggestedFilename()).toMatch(/^beat281-.+\.png$/);
    const texts = await drawn(page);
    await page.screenshot({ path: path.join(SCREENS, `result-card-${vw}x${vh}.png`) });
    const seen = await allDrawn(page);
    const rank = seen.filter(t => /^(SKILL|REACTION) TIER  \/  (BRONZE|SILVER|GOLD|PLATINUM|SKYLINE)$/.test(t));
    const combos = seen.filter(t => /^COMBO \d+$/.test(t));
    const tiers = seen.filter(t => /^(ELITE|FAST|GOOD|OK|SLOW) \d+ ms$/.test(t));
    const bad = seen.filter(t => BRAND.test(t) && t !== NOTICE && !LINEUP.test(t));
    log(`mouse-run ${vw}x${vh} total=${run.total} median=${run.medianReactionMs} combo_max_seen=${combos.length ? combos[combos.length - 1] : 'none'} tiers=${tiers.length} rank=${rank.join('/') || 'none'} download=${download.suggestedFilename()} brand_hits=${bad.length} screen_rank_now=${texts.find(t => /^#\d+ TODAY$/.test(t)) ?? 'n/a'}`);
    expect(seen.some(t => /^COMBO \d+$/.test(t))).toBe(true);
    expect(tiers.length).toBeGreaterThan(0);
    expect(rank.length).toBeGreaterThan(0);
    expect(bad).toEqual([]);
    expect(comboShot, 'a combo of 3+ was reached and screenshotted').toBe(true);

    // second-screen board for this run, same context so it reads the same localStorage
    const board = await context.newPage();
    await hookText(board);
    await board.setViewportSize({ width: vw, height: vh });
    await board.goto(base + '?test#board');
    await expect.poll(async () => (await drawn(board)).some(t => run.callsign === t)).toBe(true);
    await board.screenshot({ path: path.join(SCREENS, `board-${vw}x${vh}.png`) });
    expect(w.errors).toEqual([]);
    await context.close();
  });
}

test('mute: M and Shift+Alt+M toggle, choice survives reload', async ({ page }) => {
  await hookText(page);
  const w = watch(page, base);
  await page.goto(base + '?test');
  const muted = async () => (await drawn(page)).includes('SOUND OFF (M)');
  expect(await muted()).toBe(false);
  await page.keyboard.press('KeyM');
  await expect.poll(muted).toBe(true);
  await page.reload();
  await expect.poll(muted).toBe(true);
  await page.keyboard.press('Shift+Alt+KeyM');
  await expect.poll(muted).toBe(false);
  await page.reload();
  await page.waitForTimeout(300);
  expect(await muted()).toBe(false);
  expect(await page.evaluate(() => localStorage.getItem('skyline:muted'))).toBe('0');
  expect(w.errors).toEqual([]);
});

test('operator Shift+Alt+S with no result yet: no download, says so', async ({ page }) => {
  const w = watch(page, base);
  await page.goto(base + '?test');
  let downloaded = false;
  page.on('download', () => { downloaded = true; });
  await page.keyboard.press('Shift+Alt+KeyS');
  await expect(page.getByRole('status')).toHaveText('No result card yet');
  await page.waitForTimeout(500);
  expect(downloaded).toBe(false);
  expect(w.errors).toEqual([]);
});

test('idle reset: one press then 20 s without input returns to attract, nothing saved', async ({ page }) => {
  test.setTimeout(90_000);
  const w = watch(page, base);
  await page.goto(base + '?test');
  await page.mouse.click(640, 400);
  await expect.poll(() => state(page), { timeout: 10_000 }).toBe('play');
  await page.waitForTimeout(1700); // past the phase intro
  await page.mouse.click(20, 700); // one press into empty field: counts as played
  const t0 = Date.now();
  await expect.poll(() => state(page), { timeout: 40_000, intervals: [250] }).toBe('attract');
  const ms = Date.now() - t0;
  log(`idle-reset back_to_attract_after_ms=${ms}`);
  expect(ms).toBeGreaterThan(17_000);
  expect(ms).toBeLessThan(23_000);
  expect(await page.evaluate(k => localStorage.getItem(k), await todayKey(page))).toBeNull();
  expect(w.errors).toEqual([]);
});

test('shapes: hostile, teammate and drone are drawn on the live field', async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto(base + '?test');
  await page.mouse.click(640, 400);
  await expect.poll(() => state(page), { timeout: 10_000 }).toBe('play');
  // TRACK (phase index 1) starts after flick (20 s) + intro
  await expect.poll(() => page.evaluate(() => { const g = (window as any).__skyline.game; return g.phaseIndex === 1 && !g.intro && g.phase?.t.alive; }), { timeout: 40_000, intervals: [100] }).toBe(true);
  await page.waitForTimeout(150);
  await page.screenshot({ path: path.join(SCREENS, 'shape-track-1280x720.png') });
  // GO/NO-GO (phase index 2): wait for a live cyan and a live red target
  await expect.poll(() => page.evaluate(() => { const g = (window as any).__skyline.game; return g.phaseIndex === 2 && !g.intro && g.phase?.t.alive && g.phase.t.go; }), { timeout: 40_000, intervals: [50] }).toBe(true);
  await page.screenshot({ path: path.join(SCREENS, 'shape-go-1280x720.png') });
  await expect.poll(() => page.evaluate(() => { const g = (window as any).__skyline.game; return g.phaseIndex === 2 && g.phase?.t.alive && !g.phase.t.go; }), { timeout: 40_000, intervals: [50] }).toBe(true);
  await page.screenshot({ path: path.join(SCREENS, 'shape-nogo-1280x720.png') });
});

test('100 ms floor: instant clicks on a live target never score or enter reactions', async ({ page }) => {
  test.setTimeout(60_000);
  const w = watch(page, base);
  await page.goto(base + '?test');
  await page.mouse.click(640, 400);
  await expect.poll(() => state(page), { timeout: 10_000 }).toBe('play');
  let clicks = 0;
  const deadline = Date.now() + 20_000;
  while (Date.now() < deadline && clicks < 12) {
    const s = await page.evaluate(() => {
      const g = (window as any).__skyline.game, p = g.phase;
      return { ok: g.mode === 'play' && !g.intro && p && p.id === 'flick' && p.t.alive && p.t.go,
        xy: p ? (window as any).__skyline.toClient(p.t.x, p.t.y) : null };
    });
    if (s.ok) { await page.mouse.click(s.xy[0], s.xy[1]); clicks++; } else await page.waitForTimeout(0);
  }
  const p = await page.evaluate(() => {
    const ph = (window as any).__skyline.game.phase;
    return { early: ph?.early ?? -1, hits: ph?.hits ?? -1, reactions: ph?.reactions.slice() ?? [] };
  });
  log(`floor clicks=${clicks} early=${p.early} hits=${p.hits} min_reaction=${p.reactions.length ? Math.min(...p.reactions) : 'none'}`);
  expect(clicks).toBeGreaterThan(0);
  expect(p.reactions.every((r: number) => r >= 100)).toBe(true);
  expect(p.hits).toBe(p.reactions.length);
  expect(w.errors).toEqual([]);
});

test('voluntary rematch advances the rival; reset gives the next visitor p50', async ({page}) => {
  await hookText(page);
  const level = () => page.evaluate(() => (window as any).__skyline.level);
  // Autoplay skips results at 4.5s. Use a user-driven run with an accelerated browser clock instead.
  await page.goto(TARGETS.file + '?test');
  await page.clock.install();
  await page.reload();
  await page.clock.pauseAt(new Date(Date.now()+1200));
  await page.mouse.click(640,360);
  for (const tier of [50,35,25]) {
    expect(await level()).toBe(tier);
    if(tier!==50){
      await page.clock.runFor(450);
      expect((await drawn(page)).some(line=>line.startsWith('BEAT YOUR SCORE'))).toBe(true);
    }
    for(let i=0;i<7;i++){
      await page.clock.runFor(9500);
      await page.mouse.click(610,350);
    }
    await page.clock.runFor(2400 + 1500 + 16800 + 1500);
    expect(await state(page)).toBe("result");
    if(tier!==50) expect((await drawn(page)).some(line=>line.includes('PTS VS LAST RUN'))).toBe(true);
    await page.mouse.click(640,607);
    expect(await state(page)).toBe('result');
    await page.clock.runFor(2100);
    if(tier!==25){
      await page.mouse.click(640,607);
      expect(await state(page)).toBe('countdown');
    }
  }
  await page.clock.runFor(12500);
  expect(await state(page)).toBe('attract');
  await page.mouse.click(640,360);
  expect(await level()).toBe(50);
  await page.clock.runFor(600);
  expect((await drawn(page)).some(line=>line.startsWith('BEAT YOUR SCORE'))).toBe(false);
});
