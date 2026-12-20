import { test, expect } from '@playwright/test';
import { TARGETS } from './helpers';
import fs from 'node:fs';

test('daily operator snapshot exports completed rounds, resets and keeps autoplay separate', async ({page}) => {
  await page.goto(TARGETS.file+'?autoplay&speed=50');
  await page.waitForFunction(()=> (window as any).__skyline.gamesPlayed >= 2);
  await page.goto(TARGETS.file+'?test');
  const counts = await page.evaluate(()=>JSON.parse(localStorage.getItem('skyline-test:activity')!));
  const open = async () => {
    await page.keyboard.press('Shift+Alt+KeyO');
    await expect(page.getByRole('dialog')).toBeVisible();
  };
  await open();
  const [csv] = await Promise.all([page.waitForEvent('download'),page.getByText('Save CSV').click()]);
  const values = fs.readFileSync((await csv.path())!, 'utf8').trim().split('\n')[1].split(',');
  expect(Number(values[1])).toBe(counts.runs);
  expect(Number(values[2])).toBe(0);
  await page.keyboard.press('Escape');
  await expect(page.locator('#activity')).toHaveCount(0);
  await page.keyboard.press('Shift+Alt+KeyC');
  await page.keyboard.press('Shift+Alt+KeyC');
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('skyline-test:activity')!).runs)).toBe(0);
  expect(await page.evaluate(()=>localStorage.getItem('skyline:activity'))).toBeNull();
});

test('shared card downloads at 1200x630 and never supplies a score to the game', async ({page}) => {
  await page.setViewportSize({width:390,height:844});
  const base = 'https://booth.example/skyline-reflex/';
  await page.route(base+'**',r=>r.fulfill({ path:'dist/index.html',contentType:'text/html' }));
  await page.goto(base+'#score=SUN-FOX-42.8320.Gold.240.2026-12-20');
  await expect(page.getByText('Shared score · Unverified')).toBeVisible();
  const [image] = await Promise.all([page.waitForEvent('download'),page.getByText('Save PNG').click()]);
  const data = fs.readFileSync((await image.path())!);
  expect([data.readUInt32BE(16),data.readUInt32BE(20)]).toEqual([1200,630]);
  expect(await page.evaluate(()=>localStorage.length)).toBe(0);
  await page.getByText('Play Skyline Reflex').click();
  await page.waitForURL(base);
  await page.waitForFunction(()=>document.querySelector('canvas')?.width===innerWidth*devicePixelRatio);
  await page.reload();
  await page.goto(base+'#score=invalid');
  await page.reload();
  await expect(page.getByText('This score link is invalid.')).toBeVisible();
});
