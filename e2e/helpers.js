import { expect } from '@playwright/test';

/** Open the page and wait until the solver is ready. */
export async function open(page, hash = '') {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(`/${hash}`);
  await expect(page.locator('.solver-state.is-ready')).toBeVisible({ timeout: 20000 });
  return errors;
}

export const solveButton = (page) => page.getByRole('button', { name: 'Solve it' });
export const scrambleButton = (page) => page.getByRole('button', { name: 'Scramble the cube' });
export const resetButton = (page) => page.getByRole('button', { name: 'Reset to a solved cube' });
export const undoButton = (page) => page.getByRole('button', { name: 'Undo the last change to the cube' });

/** The cube as 54 letters, read from "How it works". */
export const cubeText = (page) => page.getByLabel('The cube as 54 letters').textContent();

/** Wait until no layer turn is animating and the letters stop changing (the idle sway does not count). */
export async function settle(page) {
  let last = await cubeText(page);
  for (let i = 0; i < 40; i++) {
    await page.waitForTimeout(150);
    const now = await cubeText(page);
    const animating = await page.evaluate(() => document.getAnimations().some((a) => a.playState === 'running' && a.effect?.target?.classList?.contains('turn')));
    if (now === last && !animating) return now;
    last = now;
  }
  return last;
}

/** Scramble, wait for the turns to end, press Solve it, and wait for the live search panel. */
export async function scrambleAndSolve(page) {
  await scrambleButton(page).click();
  await settle(page);
  await solveButton(page).click();
  await expect(page.locator('.search')).toBeVisible();
}

/** Click an empty part of the page, so nothing is focused. */
export async function clickEmpty(page) {
  await page.mouse.click(5, 300);
  await expect.poll(() => page.evaluate(() => document.activeElement?.tagName)).toMatch(/BODY|MAIN/);
}
