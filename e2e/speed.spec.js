// Speed, measured in Chrome (it needs the DevTools protocol). The numbers go to the test report.
import { test, expect } from '@playwright/test';
import { open, scrambleAndSolve, scrambleButton, solveButton, settle } from './helpers.js';

test.skip(({ browserName }) => browserName !== 'chromium', 'Chrome only: uses the DevTools protocol');
const note = (name, value) => { test.info().annotations.push({ type: name, description: String(value) }); console.log(`${name}: ${value}`); };

test('time until the page can be used, and until the solver is ready', async ({ page }) => {
  const t0 = Date.now();
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Scramble the cube' })).toBeEnabled();
  const usable = Date.now() - t0;
  await expect(page.locator('.solver-state.is-ready')).toBeVisible({ timeout: 20000 });
  const ready = Date.now() - t0;
  note('usable after (ms)', usable);
  note('solver ready after (ms)', ready);
  expect(usable).toBeLessThan(3000);
  expect(ready).toBeLessThan(8000);
});

test('turns stay smooth with the CPU slowed down 4 times, while the search runs', async ({ page }) => {
  await open(page);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await scrambleAndSolve(page);
  await expect(page.locator('.search.is-running')).toBeVisible();
  await page.evaluate(() => {
    window.__gaps = [];
    let last = performance.now();
    const f = (t) => { window.__gaps.push(t - last); last = t; if (window.__gaps.length < 400) requestAnimationFrame(f); };
    requestAnimationFrame(f);
  });
  await page.mouse.click(5, 300);
  for (const k of ['KeyU', 'KeyR', 'KeyF', 'KeyL', 'KeyD', 'KeyB']) { await page.keyboard.press(k); await page.waitForTimeout(300); }
  const gaps = await page.evaluate(() => window.__gaps.slice(1));
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  gaps.sort((a, b) => a - b);
  const p95 = gaps[Math.floor(gaps.length * 0.95)];
  note('frames measured', gaps.length);
  note('frame time, 95th percentile (ms)', p95.toFixed(1));
  note('slowest frame (ms)', gaps.at(-1).toFixed(1));
  expect(p95).toBeLessThan(50);
});

test('memory and workers after 50 solves', async ({ page }) => {
  test.setTimeout(240000);
  await page.addInitScript(() => {
    const W = window.Worker;
    window.__made = 0;
    window.Worker = class extends W { constructor(...a) { super(...a); window.__made++; } };
  });
  await open(page);
  const cdp = await page.context().newCDPSession(page);
  const heap = async () => { await cdp.send('HeapProfiler.collectGarbage'); return (await cdp.send('Runtime.getHeapUsage')).usedSize; };
  await scrambleAndSolve(page);
  const before = await heap();
  const workers = await page.evaluate(() => window.__made);
  for (let i = 0; i < 50; i++) {
    await scrambleButton(page).click();
    await settle(page);
    await solveButton(page).click();
    await expect(page.locator('.search')).toBeVisible();
  }
  const after = await heap();
  note('heap before (MB)', (before / 1e6).toFixed(1));
  note('heap after 50 solves (MB)', (after / 1e6).toFixed(1));
  note('workers', `${workers} before, ${await page.evaluate(() => window.__made)} after`);
  expect(await page.evaluate(() => window.__made)).toBe(workers);
  expect(after - before).toBeLessThan(20e6);
});
