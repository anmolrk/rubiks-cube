// Buttons, keys, Undo, interruptions and the solution player.
import { test, expect } from '@playwright/test';
import { open, scrambleAndSolve, solveButton, scrambleButton, resetButton, undoButton, cubeText, settle, clickEmpty } from './helpers.js';

const SOLVED = 'UUUUUUUUURRRRRRRRRFFFFFFFFFDDDDDDDDDLLLLLLLLLBBBBBBBBB';
const MOVES = ['U', "U'", 'U2', 'R', "R'", 'R2', 'F', "F'", 'F2', 'D', "D'", 'D2', 'L', "L'", 'L2', 'B', "B'", 'B2'];
const main = (page) => page.locator('.player-controls .icon-btn--main');
const count = (page) => page.locator('.player-count');

test('all 18 move buttons turn the cube, and each with its reverse gives it back', async ({ page }) => {
  await open(page);
  await resetButton(page).click();
  for (const m of MOVES) {
    const rev = m.endsWith("'") ? m[0] : m.endsWith('2') ? m : `${m}'`;
    await page.getByRole('button', { name: new RegExp(`^${m.replace("'", "\\'")}:`) }).click();
    expect(await cubeText(page)).not.toBe(SOLVED);
    await page.getByRole('button', { name: new RegExp(`^${rev.replace("'", "\\'")}:`) }).click();
    expect(await cubeText(page)).toBe(SOLVED);
  }
});

test('keys and Shift turn faces; Cmd or Ctrl with R does not', async ({ page }) => {
  await open(page);
  await resetButton(page).click();
  await clickEmpty(page);
  await page.keyboard.press('KeyR');
  await page.keyboard.press('Shift+KeyR');
  expect(await settle(page)).toBe(SOLVED);
  // the reload shortcut must reach the browser untouched
  const taken = await page.evaluate(() => ['metaKey', 'ctrlKey'].map((k) => {
    const e = new KeyboardEvent('keydown', { code: 'KeyR', key: 'r', [k]: true, bubbles: true, cancelable: true });
    window.dispatchEvent(e);
    return e.defaultPrevented;
  }));
  expect(taken).toEqual([false, false]);
  expect(await settle(page)).toBe(SOLVED);
});

test('very fast clicking loses no move, and Undo goes back to the start', async ({ page }) => {
  await open(page);
  const scrambled = await settle(page);
  await resetButton(page).click();
  const seq = ['R', 'U', "F'", 'L2', 'D', "B'", 'R', 'U2', "L'", 'F', 'D2', 'B'];
  for (const m of seq) await page.getByRole('button', { name: new RegExp(`^${m.replace("'", "\\'")}:`) }).click({ delay: 0 });
  const turned = await settle(page);
  expect(turned).not.toBe(SOLVED);
  for (let i = 0; i < seq.length; i++) await undoButton(page).click();
  expect(await settle(page)).toBe(SOLVED);
  // one more takes back the Reset, and then there is nothing left to undo
  await undoButton(page).click();
  expect(await settle(page)).toBe(scrambled);
  await expect(undoButton(page)).toBeDisabled();
});

test('Undo after Reset, after Scramble and after a finished solution', async ({ page }) => {
  await open(page);
  const start = await settle(page);
  await resetButton(page).click();
  await undoButton(page).click();
  expect(await settle(page)).toBe(start);
  await scrambleButton(page).click();
  await settle(page);
  await undoButton(page).click();
  expect(await settle(page)).toBe(start);
  await solveButton(page).click();
  await expect(page.locator('.player')).toBeVisible();
  await page.locator('.moves li').last().locator('button').click(); // jump to the end: solved
  expect(await settle(page)).toBe(SOLVED);
  await undoButton(page).click();
  expect(await settle(page)).toBe(start);
});

test('a double click on Solve it gives one solution and one search', async ({ page }) => {
  await open(page);
  await scrambleButton(page).click();
  await settle(page);
  await solveButton(page).dblclick();
  await expect(page.locator('.player')).toHaveCount(1);
  await expect(page.locator('.search')).toHaveCount(1);
});

test('the player: play, pause, next, previous, speeds, any move, first, last and replay', async ({ page }) => {
  await open(page);
  await scrambleAndSolve(page);
  // stop the live search first, so a shorter solution does not replace this one mid-test
  await page.getByRole('button', { name: 'Stop' }).click();
  await expect(page.locator('.player-controls .icon-btn--main')).toHaveAttribute('aria-label', 'Pause');
  await main(page).click(); // it starts by itself when the search ends: pause, back to the start
  await page.getByRole('button', { name: /^Go to move 1,/ }).click();
  await page.getByRole('button', { name: 'Previous move' }).click();
  const start = await settle(page);
  const total = Number((await count(page).textContent()).split('/ ')[1]);
  await expect(page.getByRole('button', { name: 'Previous move' })).toBeDisabled();
  await page.getByRole('button', { name: 'Next move' }).click();
  await expect(count(page)).toHaveText(`1 / ${total}`);
  await page.getByRole('button', { name: 'Previous move' }).click();
  await expect(count(page)).toHaveText(`0 / ${total}`);
  expect(await settle(page)).toBe(start);
  for (const speed of ['Slow', 'Fast', 'Normal']) {
    await page.getByRole('radio', { name: speed }).click();
    await expect(page.getByRole('radio', { name: speed })).toHaveAttribute('aria-checked', 'true');
  }
  await page.getByRole('radio', { name: 'Fast' }).click();
  await main(page).click();
  await expect(main(page)).toHaveAttribute('aria-label', 'Pause');
  await page.waitForTimeout(700);
  await main(page).click();
  const paused = await count(page).textContent();
  await page.waitForTimeout(700);
  expect(await count(page).textContent()).toBe(paused);
  await page.getByRole('button', { name: /^Go to move 3,/ }).click();
  await expect(count(page)).toHaveText(`3 / ${total}`);
  await page.getByRole('button', { name: new RegExp(`^Go to move ${total},`) }).click();
  await expect(count(page)).toHaveText(`${total} / ${total}`);
  expect(await settle(page)).toBe(SOLVED);
  await expect(page.getByRole('button', { name: 'Next move' })).toBeDisabled();
  await expect(main(page)).toHaveAttribute('aria-label', 'Play again from the start');
  await main(page).click();
  await expect(count(page)).not.toHaveText(`${total} / ${total}`);
  await page.waitForFunction(() => document.querySelector('.cube-state')?.textContent === 'Solved', null, { timeout: 30000 });
  await expect(count(page)).toHaveText(`${total} / ${total}`);
});

for (const [name, act] of [
  ['a turn', (page) => page.keyboard.press('KeyF')],
  ['Scramble', (page) => scrambleButton(page).click()],
  ['Reset', (page) => resetButton(page).click()],
  ['Undo', (page) => undoButton(page).click()],
]) {
  test(`${name} during playback stops it cleanly`, async ({ page }) => {
    const errors = await open(page);
    await scrambleAndSolve(page);
    await main(page).click();
    await page.waitForTimeout(800);
    await clickEmpty(page);
    await act(page);
    await expect(page.locator('.player')).toHaveCount(0);
    const a = await settle(page);
    await page.waitForTimeout(1000);
    expect(await cubeText(page)).toBe(a); // nothing goes on turning
    expect(errors).toEqual([]);
  });
}

test('a turn or Scramble while scrambling and while solving', async ({ page }) => {
  const errors = await open(page);
  await scrambleButton(page).click();
  await page.keyboard.press('KeyR'); // mid-scramble
  await scrambleButton(page).click();
  await solveButton(page).click();
  await page.keyboard.press('KeyU'); // the answer is for the cube before this turn
  await settle(page);
  await expect(page.locator('.player')).toHaveCount(0);
  await solveButton(page).click();
  await expect(page.locator('.player')).toBeVisible();
  await page.locator('.moves li').last().locator('button').click();
  expect(await settle(page)).toBe(SOLVED);
  expect(errors).toEqual([]);
});

test('switching tabs during playback and coming back', async ({ page }) => {
  await open(page);
  await scrambleAndSolve(page);
  await page.getByRole('radio', { name: 'Fast' }).click();
  await main(page).click();
  await page.waitForTimeout(500);
  const hide = (h) => page.evaluate((x) => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (x ? 'hidden' : 'visible') });
    document.dispatchEvent(new Event('visibilitychange'));
  }, h);
  await hide(true);
  await page.waitForTimeout(800);
  await hide(false);
  await page.waitForFunction(() => document.querySelector('.cube-state')?.textContent === 'Solved', null, { timeout: 30000 });
  expect(await settle(page)).toBe(SOLVED);
});
