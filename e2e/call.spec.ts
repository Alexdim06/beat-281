import { expect, test } from '@playwright/test';
import { drawn, hookText, TARGETS, watch } from './helpers';

test('a visitor plays the three calls and the crowd sees the same reveal', async ({ browser }) => {
  test.setTimeout(120_000);
  const context = await browser.newContext({ viewport: { width: 1800, height: 720 } });
  const page = await context.newPage(), board = await context.newPage();
  const gameWatch = watch(page, TARGETS.http), boardWatch = watch(board, TARGETS.http);
  await hookText(page); await hookText(board);
  await board.goto(TARGETS.http + '?test#board');
  await page.goto(TARGETS.http + '?test');
  await page.mouse.click(900, 360);
  for (let i = 0; i < 3; i++) {
    await expect.poll(() => page.evaluate(i => {
      const g = (window as any).__skyline.game;
      return g.call?.index === i && g.call.phase === 'open' && g.call.timeLeft < 3500;
    }, i), { timeout: i ? 8000 : 80_000 }).toBe(true);
    const call = await page.evaluate(() => {
      const c = (window as any).__skyline.game.call;
      return { left: c.left, right: c.right, attackers: c.situation.attackers, defenders: c.situation.defenders };
    });
    const situation = `${call.attackers} AGAINST ${call.defenders}`;
    await expect.poll(() => drawn(page)).toContain(situation);
    await expect.poll(() => drawn(board)).toContain(situation);
    await expect.poll(() => drawn(board)).toContain('SHOUT IT: LEFT OR RIGHT?');
    expect((await drawn(board)).some(s => s.startsWith('COUNTED IN '))).toBe(false);
    await page.mouse.click(i === 1 ? 1790 : 10, 360);
    await expect.poll(() => page.evaluate(() => (window as any).__skyline.game.call?.chosen))
      .toBe(i === 1 ? 'right' : 'left');
    await expect.poll(() => drawn(board)).toContain(`${call.left}%`);
    await expect.poll(() => drawn(board)).toContain(`${call.right}%`);
    await expect.poll(() => drawn(board)).toEqual(expect.arrayContaining([expect.stringMatching(/^COUNTED IN /)]));
  }
  await expect.poll(() => page.evaluate(() => (window as any).__skyline.state), { timeout: 8000 }).toBe('result');
  const run = await page.evaluate(() => (window as any).__skyline.game.run);
  expect(run.phases).toHaveLength(3);
  expect(run.total).toBe(run.phases.reduce((sum: number, phase: {score:number}) => sum + phase.score, 0) + run.callPoints);
  await expect.poll(() => drawn(page)).toContain('THE CALL');
  expect(gameWatch.errors.concat(boardWatch.errors)).toEqual([]);
  expect(gameWatch.external.concat(boardWatch.external)).toEqual([]);
  await context.close();
});

test('autoplay answers all three calls before the result', async ({ page }) => {
  await page.goto(TARGETS.file + '?autoplay&speed=14');
  await page.evaluate(() => {
    (window as any).__callChoices = {};
    (window as any).__callResult = false;
    setInterval(() => {
      const call = (window as any).__skyline?.game.call;
      if (call?.chosen) (window as any).__callChoices[call.index] = call.chosen;
      if ((window as any).__skyline?.state === 'result') (window as any).__callResult = true;
    }, 20);
  });
  await expect.poll(() => page.evaluate(() => (window as any).__callResult), { timeout: 12_000 }).toBe(true);
  expect(Object.keys(await page.evaluate(() => (window as any).__callChoices))).toEqual(['0', '1', '2']);
});