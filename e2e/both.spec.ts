import { expect, test, type Frame } from '@playwright/test';
import { hookText, TARGETS, watch } from './helpers';

const said = (f: Frame) => f.evaluate(() => {
  const out: string[] = [], now = performance.now();
  (window as any).__drawn.forEach((t: number, s: string) => { if (now - t < 500) out.push(s); });
  return out.join(' | ');
}).catch(() => '');

for (const [name, base] of Object.entries(TARGETS)) test(`both screens in one window (${name}): the crowd sees the bot, then it is your turn`, async ({ page }) => {
  const log = watch(page, base);
  await hookText(page);
  await page.goto(base + '?both');
  const frame = (q: string) => page.frames().find(f => f.url().includes(q))!;
  await expect.poll(() => said(frame('?test#board')), { timeout: 20_000 }).toContain('LIVE   /   ENTRY');
  await page.getByRole('button', { name: 'PLAY IT YOURSELF' }).click();
  await expect.poll(() => page.frames().some(f => f.url().includes('?solo'))).toBe(true);
  await expect.poll(() => said(frame('?solo'))).toContain('CLICK TO PLAY SOLO');
  await expect.poll(() => said(frame('?crowd#board'))).toContain('SET THE FIRST SCORE'); // the bot left nothing on the real board
  await page.frameLocator('#game').locator('canvas').click({ position: { x: 150, y: 300 } });
  await expect.poll(() => said(frame('?solo'))).toContain('GET READY');
  await expect.poll(() => said(frame('?crowd#board')), { timeout: 20_000 }).toContain('LIVE   /   ENTRY');
  expect(log.errors).toEqual([]); expect(log.external).toEqual([]);
});
