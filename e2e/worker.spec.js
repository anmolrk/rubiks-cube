// The solver worker going wrong: it must never leave the page waiting without end.
import { test, expect } from '@playwright/test';
import { open, scrambleAndSolve, solveButton, scrambleButton, settle } from './helpers.js';

// Keeps every Worker the page makes in window.__workers, and can hold back the solver's answers.
const WATCH_WORKERS = () => {
  const W = window.Worker;
  window.__workers = [];
  window.__holdSolutions = 0;
  window.Worker = class extends W {
    constructor(url, o) {
      super(url, o);
      this.__url = String(url);
      window.__workers.push(this);
      const self = this;
      let handler = null;
      Object.defineProperty(this, 'onmessage', {
        get: () => handler,
        set: (fn) => {
          handler = fn;
          EventTarget.prototype.addEventListener.call(self, 'message', (e) => {
            if (e.data?.cmd === 'solution' && window.__holdSolutions) setTimeout(() => handler?.(e), window.__holdSolutions);
            else handler?.(e);
          });
        },
      });
    }
  };
};

const status = (page) => page.locator('#solver-state');
const tryAgain = (page) => page.getByRole('button', { name: 'Try again' });

test('a solver script that fails to load says so, and Try again works', async ({ page }) => {
  let block = true;
  await page.route('**/solver/worker.js', (r) => (block ? r.fulfill({ status: 404, body: '' }) : r.continue()));
  await page.goto('/');
  await expect(status(page)).toContainText('could not start', { timeout: 10000 });
  block = false;
  await tryAgain(page).click();
  await expect(page.locator('.solver-state.is-ready')).toBeVisible({ timeout: 20000 });
  await scrambleAndSolve(page);
  await expect(page.locator('.player')).toBeVisible();
});

test('a solver that never gets ready stops waiting and offers Try again', async ({ page }) => {
  test.slow();
  let hang = true;
  // the script loads but never answers: a stand-in that ignores every message
  await page.route('**/solver/worker.js', (r) => (hang
    ? r.fulfill({ status: 200, contentType: 'text/javascript', body: 'self.onmessage = function () {};' })
    : r.continue()));
  await page.goto('/');
  await scrambleButton(page).click();
  await settle(page);
  await solveButton(page).click();
  await expect(page.getByText(/could not start|took too long/).first()).toBeVisible({ timeout: 30000 });
  await expect(solveButton(page)).toBeEnabled();
  hang = false;
  await tryAgain(page).click();
  await expect(page.locator('.solver-state.is-ready')).toBeVisible({ timeout: 20000 });
});

test('a solver that crashes after it was ready: a clear message at once, and the next solve starts it again', async ({ page }) => {
  await page.addInitScript(WATCH_WORKERS);
  await open(page);
  await page.evaluate(() => {
    const w = window.__workers.find((x) => !String(x.__url || '').includes('finder'));
    w.terminate();
    w.dispatchEvent(new ErrorEvent('error', { message: 'crash' }));
  });
  await expect(status(page)).toContainText('could not start');
  await scrambleButton(page).click();
  await settle(page);
  const t = Date.now();
  await solveButton(page).click();
  await expect(page.locator('.player')).toBeVisible({ timeout: 15000 });
  expect(Date.now() - t).toBeLessThan(10000);
});

test('an answer for a cube that has changed since is not shown', async ({ page }) => {
  await page.addInitScript(WATCH_WORKERS);
  await open(page);
  await page.evaluate(() => { window.__holdSolutions = 800; });
  await scrambleButton(page).click();
  await settle(page);
  await solveButton(page).click();
  await page.keyboard.press('KeyR');
  // the answer is still held back: the cube changed before it arrived
  await expect(page.getByRole('button', { name: 'Solving...' })).toBeVisible();
  await page.waitForTimeout(1500);
  await expect(page.locator('.player')).toHaveCount(0);
  await expect(page.locator('.search')).toHaveCount(0);
  await expect(solveButton(page)).toBeEnabled();
});
