// The timer with real storage: two tabs, and damaged saved times.
import { test, expect } from '@playwright/test';

const start = (page) => page.getByRole('button', { name: 'Start the timer' }).last();
const stop = (page) => page.getByRole('button', { name: 'Stop the timer' }).last();
const solves = (page) => page.locator('.stats dd').nth(2);

test('two tabs open: times from both are kept, and each tab shows them', async ({ context }) => {
  const a = await context.newPage();
  const b = await context.newPage();
  await a.goto('/');
  await b.goto('/');
  await start(a).click(); await a.waitForTimeout(200); await stop(a).click();
  await expect(solves(a)).toHaveText('1');
  await start(b).click(); await b.waitForTimeout(200); await stop(b).click();
  await expect(solves(b)).toHaveText('2');
  await expect(solves(a)).toHaveText('2');
  const saved = await a.evaluate(() => JSON.parse(localStorage.getItem('rubiks-cube:times')).length);
  expect(saved).toBe(2);
});

test('a damaged saved time is dropped, the good ones stay', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('rubiks-cube:times', JSON.stringify([12340, 1e99, 'x', 23450])));
  await page.goto('/');
  await expect(solves(page)).toHaveText('2');
  await expect(page.locator('.recent')).toHaveText(/23\.45\s*12\.34/);
  await expect(page.locator('.stats-card')).not.toContainText('e+');
});
