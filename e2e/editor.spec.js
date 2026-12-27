// "Enter my own cube" by tapping.
import { test, expect } from '@playwright/test';
import { open, cubeText, settle } from './helpers.js';

const FACES = ['U', 'R', 'F', 'D', 'L', 'B'];
const FACE = { U: 'top', R: 'right', F: 'front', D: 'bottom', L: 'left', B: 'back' };
const COLOUR = { U: 'white', R: 'red', F: 'green', D: 'yellow', L: 'orange', B: 'blue' };

/** Paint sticker i (0-53, faces U R F D L B) with the colour of face letter l. */
async function setSticker(page, i, l) {
  const f = FACES[Math.floor(i / 9)];
  const r = Math.floor((i % 9) / 3) + 1;
  const c = (i % 3) + 1;
  await page.getByRole('radio', { name: new RegExp(`^${COLOUR[l]},`) }).click();
  await page.getByRole('button', { name: new RegExp(`^${FACE[f]} face, row ${r}, column ${c}:`) }).click();
}
const editor = (page) => page.getByRole('dialog', { name: 'Enter my own cube' });
const openEditor = (page) => page.getByRole('button', { name: 'Enter my own cube' }).click();
const use = (page) => page.getByRole('button', { name: 'Use this cube' }).click();
const solvedStart = async (page) => { await openEditor(page); await page.getByRole('button', { name: 'Start from solved' }).click(); };

const CASES = [
  ['a flipped edge', [[7, 'F'], [19, 'U']], /One edge is flipped over/],
  ['a twisted corner', [[8, 'R'], [9, 'F'], [20, 'U']], /One corner is twisted in place/],
  ['two swapped pieces', [[10, 'F'], [19, 'R']], /Two pieces are swapped/],
  ['a wrong colour count', [[0, 'R']], /Each colour must appear exactly 9 times/],
  ['a corner that cannot exist', [[9, 'L'], [38, 'R']], /No corner of a real cube|in an order no real corner has/],
];
for (const [name, changes, text] of CASES) {
  test(`${name} is refused with the reason`, async ({ page }) => {
    await open(page);
    await solvedStart(page);
    for (const [i, l] of changes) await setSticker(page, i, l);
    await use(page);
    await expect(page.locator('.editor-error')).toContainText(text);
    await expect(editor(page)).toBeVisible();
  });
}

test('empty stickers are refused, and painting over a colour works', async ({ page }) => {
  await open(page);
  await openEditor(page);
  await page.getByRole('button', { name: 'Clear stickers' }).click();
  await use(page);
  await expect(page.locator('.editor-error')).toContainText('48 stickers are still empty');
  await page.getByRole('button', { name: 'Start from solved' }).click();
  await setSticker(page, 0, 'R');
  await setSticker(page, 0, 'U'); // painted over again
  await use(page);
  await expect(editor(page)).toBeHidden();
  await expect(page.locator('.msg')).toContainText('That cube is solved');
});

test('a real cube is accepted and solved', async ({ page }) => {
  await open(page);
  await solvedStart(page);
  // R on a solved cube, entered by hand: U column 3 <- F, F column 3 <- D, D column 3 <- B, B column 1 <- U
  for (const i of [2, 5, 8]) await setSticker(page, i, 'F');
  for (const i of [20, 23, 26]) await setSticker(page, i, 'D');
  for (const i of [29, 32, 35]) await setSticker(page, i, 'B');
  for (const i of [45, 48, 51]) await setSticker(page, i, 'U');
  await use(page);
  await expect(page.locator('.msg')).toContainText('Your cube is in');
  await page.getByRole('button', { name: 'Solve it' }).click();
  await expect(page.locator('.moves')).toHaveText("R'");
});

test('Cancel, Escape and the close button keep the cube; opening again starts from it', async ({ page }) => {
  await open(page);
  const start = await settle(page);
  for (const close of [
    () => page.getByRole('button', { name: 'Cancel' }).click(),
    () => page.keyboard.press('Escape'),
    () => page.getByRole('button', { name: 'Close without changing the cube' }).click(),
  ]) {
    await openEditor(page);
    await setSticker(page, 0, 'R');
    await close();
    await expect(editor(page)).toBeHidden();
    expect(await cubeText(page)).toBe(start);
    // focus goes back to the button that opened it
    await expect(page.getByRole('button', { name: 'Enter my own cube' })).toBeFocused();
  }
  await openEditor(page);
  const first = start[0];
  await expect(page.getByRole('button', { name: /^top face, row 1, column 1:/ })).toHaveAccessibleName(new RegExp(`: ${COLOUR[first]}`));
});

test('on a phone: one side at a time', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page);
  await solvedStart(page);
  await page.getByRole('button', { name: 'Edit the right (red) face' }).click();
  await expect(page.locator('.ed-zoom-title')).toContainText('Right face (red centre)');
  await page.getByRole('radio', { name: /^orange,/ }).click();
  await page.locator('.ed-zoom').getByRole('button', { name: /^right face, row 1, column 1:/ }).click();
  await expect(page.getByRole('radio', { name: /^orange,/ })).toHaveAccessibleName(/1 too many/);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});
