// The bugs found by hand before round 2 (QA part 1). Each test failed before its fix.
import { test, expect } from '@playwright/test';
import { open, scrambleAndSolve, clickEmpty, resetButton, scrambleButton, cubeText, settle } from './helpers.js';

const playButton = (page) => page.locator('.player-controls .icon-btn--main');
const clock = (page) => page.locator('.clock-time');
const savedTimes = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('rubiks-cube:times') || '[]').length);

test.describe('space bar', () => {
  test('pauses and plays the solution when the timer is out of view, without starting the timer', async ({ page }) => {
    await open(page);
    await scrambleAndSolve(page);
    await playButton(page).click();
    await expect(playButton(page)).toHaveAttribute('aria-label', 'Pause');
    await clickEmpty(page);
    await page.keyboard.press('Space');
    await expect(playButton(page)).toHaveAttribute('aria-label', /^Play/);
    await page.keyboard.press('Space');
    await expect(playButton(page)).toHaveAttribute('aria-label', 'Pause');
    await expect(clock(page)).toHaveText('0.00');
    expect(await savedTimes(page)).toBe(0);
  });

  test('starts and stops the timer when the timer is in view', async ({ page }) => {
    await open(page);
    await scrambleAndSolve(page);
    await page.locator('#timer').scrollIntoViewIfNeeded();
    await page.evaluate(() => document.querySelector('#timer').scrollIntoView({ block: 'center' }));
    await page.evaluate(() => document.activeElement?.blur());
    await page.keyboard.press('Space');
    await expect(page.getByRole('button', { name: 'Stop the timer' }).first()).toBeVisible();
    const playing = await playButton(page).getAttribute('aria-label');
    await page.waitForTimeout(300);
    await page.keyboard.press('Space');
    await expect(page.getByRole('button', { name: 'Start the timer' }).first()).toBeVisible();
    expect(await savedTimes(page)).toBe(1);
    // the solution was not touched by those presses
    expect(await playButton(page).getAttribute('aria-label')).toBe(playing);
  });

  test('a focused button keeps its own space, and a running timer always stops on space', async ({ page }) => {
    await open(page);
    const before = await settle(page);
    await scrambleButton(page).focus();
    await page.keyboard.press('Space');
    await expect.poll(() => cubeText(page)).not.toBe(before);
    // start the timer with its button, then press space with another button focused
    await page.getByRole('button', { name: 'Start the timer' }).last().click();
    await resetButton(page).focus();
    await page.keyboard.press('Space');
    await expect(page.getByRole('button', { name: 'Start the timer' }).first()).toBeVisible();
    expect(await savedTimes(page)).toBe(1);
  });
});

test('no focus frame around the page after a click on an empty area and a key press', async ({ page, browserName }) => {
  await open(page);
  // the skip link still works and still shows its focus (Safari reaches links with Option+Tab)
  await page.keyboard.press(browserName === 'webkit' ? 'Alt+Tab' : 'Tab');
  const skip = page.getByRole('link', { name: 'Skip to the cube' });
  await expect(skip).toBeFocused();
  expect(await skip.evaluate((e) => getComputedStyle(e).outlineStyle)).toBe('solid');
  await page.keyboard.press('Enter');
  await expect(page.locator('#main')).toBeFocused();
  // an empty spot inside <main>: its left padding, level with the cube
  await page.evaluate(() => document.activeElement.blur());
  const main = await page.locator('#main').boundingBox();
  await page.mouse.click(main.x + 4, main.y + 300);
  await expect(page.locator('#main')).toBeFocused();
  await page.keyboard.press('KeyR');
  const outline = await page.evaluate(() => getComputedStyle(document.activeElement).outlineStyle);
  expect(outline).toBe('none');
});

test('the headline fits the state of the cube, without a layout jump', async ({ page }) => {
  await open(page);
  const h1 = page.locator('h1');
  await expect(h1).toHaveText('Scrambled. Watch it solve itself.');
  const box = await h1.boundingBox();
  const cubeTop = (await page.locator('.hero-actions').boundingBox()).y;
  await resetButton(page).click();
  await expect(h1).not.toHaveText(/Scrambled/);
  await expect(h1).toHaveText(/solved/i);
  expect((await h1.boundingBox()).height).toBe(box.height);
  expect((await page.locator('.hero-actions').boundingBox()).y).toBe(cubeTop);
  await scrambleButton(page).click();
  await expect(h1).toHaveText('Scrambled. Watch it solve itself.');
});

test('turning keys do nothing while the timer runs', async ({ page }) => {
  await open(page);
  const before = await settle(page);
  await page.getByRole('button', { name: 'Start the timer' }).last().click();
  await clickEmpty(page);
  for (const k of ['KeyR', 'KeyU', 'Shift+KeyF']) await page.keyboard.press(k);
  await page.waitForTimeout(500);
  expect(await cubeText(page)).toBe(before);
  // after stopping it, keys turn the cube again
  await page.getByRole('button', { name: 'Stop the timer' }).last().click();
  await clickEmpty(page);
  await page.keyboard.press('KeyR');
  await expect.poll(() => cubeText(page)).not.toBe(before);
});

test('move buttons are at least 44px wide at 320px', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await open(page);
  const widths = await page.locator('.pad-btn').evaluateAll((els) => els.map((e) => e.getBoundingClientRect().width));
  expect(widths).toHaveLength(18);
  expect(Math.min(...widths)).toBeGreaterThanOrEqual(44);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});
