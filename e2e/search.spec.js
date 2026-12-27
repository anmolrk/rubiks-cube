// The live search for the shortest solution.
import { test, expect } from '@playwright/test';
import { open, scrambleAndSolve, solveButton, scrambleButton, resetButton, undoButton, settle } from './helpers.js';

// Counts workers made and ended, and tasks sent to the search workers. __crashNext makes the
// next task sent to a search worker one it cannot run, so that worker throws.
const COUNT_WORKERS = () => {
  const W = window.Worker;
  window.__w = { made: 0, ended: 0, tasks: 0, crashNext: false };
  window.Worker = class extends W {
    constructor(url, o) {
      super(url, o);
      window.__w.made++;
      const finder = String(url).includes('finder');
      const post = this.postMessage.bind(this);
      this.postMessage = (m, t) => {
        if (finder && m && m.kind) {
          window.__w.tasks++;
          if (window.__w.crashNext) { window.__w.crashNext = false; return post({ ...m, kind: 'crash' }, t); }
        }
        return post(m, t);
      };
    }
    terminate() { window.__w.ended++; return super.terminate(); }
  };
};
const tasks = (page) => page.evaluate(() => window.__w.tasks);

/** Pretend the tab is hidden or shown again (a headless browser never hides it by itself). */
const setHidden = (page, hidden) => page.evaluate((h) => {
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (h ? 'hidden' : 'visible') });
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => h });
  document.dispatchEvent(new Event('visibilitychange'));
}, hidden);

const seconds = async (page) => parseFloat((await page.locator('.search-stats span').nth(1).textContent()));
const positions = async (page) => parseInt((await page.locator('.search-stats span').first().textContent()).replace(/,/g, ''), 10);

test.beforeEach(async ({ page }) => { await page.addInitScript(COUNT_WORKERS); });

test("R is solved with R', proven at once, and plays by itself", async ({ page }) => {
  const errors = await open(page);
  await resetButton(page).click();
  await page.keyboard.press('KeyR');
  await settle(page);
  await solveButton(page).click();
  await expect(page.locator('.quality')).toHaveText('Shortest possible');
  await expect(page.locator('.moves')).toHaveText("R'");
  await expect(page.locator('.search-end')).toHaveText('Shortest possible: 1 move. Every shorter length was checked.');
  await expect(page.locator('.cube-state')).toHaveText('Solved', { timeout: 5000 });
  expect(errors).toEqual([]);
});

for (const [name, act] of [
  ['Scramble', (page) => scrambleButton(page).click()],
  ['a move', (page) => page.keyboard.press('KeyF')],
  ['Undo', (page) => undoButton(page).click()],
  ['Reset', (page) => resetButton(page).click()],
]) {
  test(`${name} during a search ends it cleanly`, async ({ page }) => {
    const errors = await open(page);
    await scrambleAndSolve(page);
    await expect(page.locator('.search.is-running')).toBeVisible();
    await page.waitForTimeout(500);
    await page.locator('body').click({ position: { x: 5, y: 5 } });
    await act(page);
    await expect(page.locator('.search')).toHaveCount(0);
    await page.waitForTimeout(400); // tasks already running may finish
    const t = await tasks(page);
    await page.waitForTimeout(1200);
    expect(await tasks(page)).toBe(t);
    expect(errors).toEqual([]);
  });
}

test('Stop and Keep searching keep the progress', async ({ page }) => {
  await open(page);
  await scrambleAndSolve(page);
  await page.waitForTimeout(1200);
  await page.getByRole('button', { name: 'Stop' }).click();
  await expect(page.locator('.search-end')).toContainText('Best found:');
  const s = await seconds(page), n = await positions(page);
  const t = await tasks(page);
  await page.waitForTimeout(800);
  expect(await seconds(page)).toBe(s);
  await page.waitForTimeout(400);
  expect(await tasks(page)).toBeLessThanOrEqual(t + 8); // only tasks already sent
  await page.getByRole('button', { name: 'Keep searching' }).click();
  await expect(page.locator('.search.is-running')).toBeVisible();
  await page.waitForTimeout(800);
  expect(await seconds(page)).toBeGreaterThan(s);
  expect(await positions(page)).toBeGreaterThan(n);
  // never "Shortest possible" without the proof
  if (!(await page.locator('.search.is-proven').count())) await expect(page.locator('.quality')).not.toHaveText('Shortest possible');
});

test('a hidden tab pauses the search, and showing it again continues from the same point', async ({ page }) => {
  await open(page);
  await scrambleAndSolve(page);
  await page.waitForTimeout(1000);
  await setHidden(page, true);
  await expect(page.locator('.search-title')).toHaveText('Paused while this tab is hidden');
  const s = await seconds(page), n = await positions(page);
  await page.waitForTimeout(400);
  const t = await tasks(page);
  await page.waitForTimeout(2500);
  expect(await tasks(page)).toBe(t);
  expect(await seconds(page)).toBe(s);
  // hidden time does not count against the 10 seconds, and the player does not start by itself
  await expect(page.locator('.player-controls .icon-btn--main')).toHaveAttribute('aria-label', 'Play');
  await setHidden(page, false);
  await expect(page.locator('.search.is-running')).toBeVisible();
  await page.waitForTimeout(800);
  expect(await seconds(page)).toBeGreaterThan(s);
  expect(await seconds(page)).toBeLessThan(s + 2);
  expect(await positions(page)).toBeGreaterThan(n);
});

test('one search worker that crashes does not break the page', async ({ page }) => {
  await open(page);
  await page.evaluate(() => { window.__w.crashNext = true; });
  await scrambleAndSolve(page);
  await expect(page.locator('.search')).toContainText('not available', { timeout: 10000 });
  // the search has ended, so the quick answer plays by itself and the cube turns
  await expect(page.locator('.player-count')).not.toHaveText(/^0 /, { timeout: 5000 });
  // the next solve gets a working search again
  await scrambleAndSolve(page);
  await expect(page.locator('.search.is-running')).toBeVisible({ timeout: 10000 });
});

test('no extra workers after 20 solves', async ({ page }) => {
  test.slow();
  await open(page);
  await scrambleAndSolve(page);
  const before = await page.evaluate(() => window.__w.made);
  for (let i = 0; i < 20; i++) {
    await scrambleButton(page).click();
    await settle(page);
    await solveButton(page).click();
    await expect(page.locator('.search')).toBeVisible();
  }
  const after = await page.evaluate(() => ({ ...window.__w }));
  expect(after.made).toBe(before);
  expect(after.ended).toBe(0);
  const cores = await page.evaluate(() => navigator.hardwareConcurrency);
  expect(before).toBe(1 + Math.max(1, Math.min(8, cores - 1)));
});

// Holds back every answer of the search workers for window.__slow ms.
const SLOW_SEARCH = () => {
  const W = window.Worker;
  window.__slow = 0;
  window.Worker = class extends W {
    constructor(url, o) {
      super(url, o);
      if (!String(url).includes('finder')) return;
      let handler = null;
      Object.defineProperty(this, 'onmessage', {
        get: () => handler,
        set: (fn) => {
          handler = fn;
          EventTarget.prototype.addEventListener.call(this, 'message', (e) => setTimeout(() => handler?.(e), window.__slow));
        },
      });
    }
  };
};

test('a shorter solution found during playback is offered, and Use it starts again from the scrambled cube', async ({ browser }) => {
  const ctx = await browser.newContext();
  await ctx.addInitScript(SLOW_SEARCH);
  const page = await ctx.newPage();
  await open(page);
  await resetButton(page).click();
  await page.mouse.click(5, 300);
  // its quick answer has 16 moves, the shortest has 9
  for (const m of "U' F B' L U D' F B R".split(' ')) await page.keyboard.press(m.endsWith("'") ? `Shift+Key${m[0]}` : `Key${m}`);
  const scrambled = await settle(page);
  await page.evaluate(() => { window.__slow = 1500; });
  await solveButton(page).click();
  await expect(page.locator('.quality')).toHaveText('Quick answer: 16 moves');
  await page.locator('.player-controls .icon-btn--main').click();
  await expect(page.locator('.better')).toBeVisible({ timeout: 15000 });
  const offered = Number((await page.locator('.better span').textContent()).split(' ')[0]);
  expect(offered).toBeLessThan(16);
  // the running solution was not changed
  await expect(page.locator('.player-count')).toHaveText(/\/ 16$/);
  await page.getByRole('button', { name: /^Use it/ }).click();
  await expect(page.locator('.player-count')).toHaveText(new RegExp(`^[01] / ${offered}$`));
  // the explanation follows the solution on screen
  await page.locator('.explain summary').click();
  await page.getByText('Show the maths').click();
  await expect(page.locator('.explain-table tbody tr')).toHaveCount(offered + 2);
  await expect(page.locator('.cube-state')).toHaveText('Solved', { timeout: 30000 });
  // Undo goes back to the scrambled cube
  await undoButton(page).click();
  expect(await settle(page)).toBe(scrambled);
  await ctx.close();
});
