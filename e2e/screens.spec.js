// Screens, look, accessibility and embedding.
import { test, expect } from '@playwright/test';
import { open, scrambleAndSolve, resetButton, settle } from './helpers.js';

const noSideways = (page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);

for (const [w, h] of [[320, 640], [360, 740], [390, 844], [768, 1024], [1280, 900], [1728, 1117], [844, 390]]) {
  test(`${w}x${h}: no sideways scrolling, with a solution and the editor open`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await open(page);
    await scrambleAndSolve(page);
    await page.locator('.explain summary').click();
    expect(await noSideways(page)).toBe(true);
    await page.getByRole('button', { name: 'Enter my own cube' }).click();
    expect(await noSideways(page)).toBe(true);
    // nothing cut off in the colour buttons, Yellow and Orange included
    const cut = await page.locator('.swatch-name, .swatch-left').evaluateAll((els) => els.filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent));
    expect(cut).toEqual([]);
  });
}

test('200% zoom (1280px at twice the size): no sideways scrolling', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 640, height: 450 }, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  await open(page);
  await scrambleAndSolve(page);
  expect(await noSideways(page)).toBe(true);
  await ctx.close();
});

for (const theme of ['light', 'dark']) {
  for (const bg of ['warm', 'green', 'ocean', 'dusk']) {
    test(`theme ${theme}, palette ${bg}`, async ({ page }) => {
      const errors = await open(page, `#theme=${theme}&bg=${bg}`);
      expect(await page.evaluate(() => [document.documentElement.dataset.theme, document.documentElement.dataset.bg])).toEqual([theme, bg]);
      const [fg, back] = await page.evaluate(() => {
        const s = getComputedStyle(document.body);
        return [s.color, s.backgroundColor];
      });
      expect(fg).not.toBe(back);
      expect(errors).toEqual([]);
    });
  }
}

test('embed=1 hides the header; wrong values in the address are ignored', async ({ page }) => {
  await open(page, '#embed=1');
  await expect(page.locator('header.top')).toHaveCount(0);
  await page.evaluate(() => { location.hash = '#theme=purple&bg=<b>x</b>&embed=yes'; });
  await expect(page.locator('header.top')).toHaveCount(1);
  expect(await page.evaluate(() => document.documentElement.dataset.bg)).toBe('warm');
  expect(['light', 'dark']).toContain(await page.evaluate(() => document.documentElement.dataset.theme));
});

test('reduced motion: turns happen at once and nothing moves by itself', async ({ browser }) => {
  const ctx = await browser.newContext({ reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  await open(page);
  await resetButton(page).click();
  await page.mouse.click(5, 300);
  await page.keyboard.press('KeyR');
  const moving = await page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running').length);
  expect(moving).toBe(0);
  await scrambleAndSolve(page);
  expect(await page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running').length)).toBe(0);
  await ctx.close();
});

test('keyboard only: scramble, solve, play to the end, and the timer', async ({ page, browserName }) => {
  await open(page);
  // Safari moves to buttons and links with Option+Tab (plain Tab only visits text fields)
  const tab = browserName === 'webkit' ? 'Alt+Tab' : 'Tab';
  const focus = async (name) => {
    for (let i = 0; i < 80; i++) {
      await page.keyboard.press(tab);
      if (await page.evaluate((n) => document.activeElement?.getAttribute('aria-label') === n || document.activeElement?.textContent?.trim() === n, name)) return;
    }
    throw new Error(`could not reach ${name} with Tab`);
  };
  await focus('Scramble the cube');
  await page.keyboard.press('Enter');
  await settle(page);
  await page.evaluate(() => document.activeElement.blur());
  await focus('Solve it');
  await page.keyboard.press('Enter');
  await expect(page.locator('.player')).toBeVisible();
  await focus('Play');
  await page.keyboard.press('Enter');
  await expect(page.locator('.cube-state')).toHaveText('Solved', { timeout: 30000 });
  await focus('Start the timer');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: 'Stop the timer' }).first()).toBeVisible();
  await page.keyboard.press('Space');
  await expect(page.getByRole('button', { name: 'Start the timer' }).first()).toBeVisible();
});

test('names and announcements for screen readers; letters on and off', async ({ page }) => {
  await open(page);
  await expect(page.getByRole('group', { name: /The cube/ })).toBeVisible();
  await expect(page.getByRole('group', { name: 'Turn a face' }).getByRole('button')).toHaveCount(18);
  await page.mouse.click(5, 300);
  await page.keyboard.press('KeyR');
  await expect(page.locator('.app > .sr-only[aria-live]')).toHaveText(/^R, /);
  await page.getByText('Letters', { exact: true }).click();
  await expect(page.locator('.st').first()).toHaveText(/^[WRGYOB]$/);
  await page.getByText('Letters', { exact: true }).click();
  await expect(page.locator('.st').first()).toHaveText('');
  await scrambleAndSolve(page);
  await expect(page.getByRole('region', { name: 'Search for the shortest solution' })).toBeVisible();
});

// The outer page comes from e2e/host.js on 127.0.0.1:4388, another origin than localhost.
test('inside a sandboxed iframe on another address: it solves, and the frame may use the camera', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('http://127.0.0.1:4388/');
  const f = page.frameLocator('#f');
  await expect(f.locator('.solver-state.is-ready')).toBeVisible({ timeout: 20000 });
  await expect(f.locator('header.top')).toHaveCount(0);
  await f.getByRole('button', { name: 'Reset to a solved cube' }).click();
  await f.getByRole('button', { name: /^R:/ }).click();
  await f.getByRole('button', { name: 'Solve it' }).click();
  await expect(f.locator('.moves')).toHaveText("R'");
  await expect(f.locator('.quality')).toHaveText('Shortest possible');
  // the timer still works there (storage, or memory if storage is blocked)
  await f.getByRole('button', { name: 'Start the timer' }).last().click();
  await f.getByRole('button', { name: 'Stop the timer' }).last().click();
  await expect(f.locator('.stats dd').nth(2)).toHaveText('1');
  const frame = page.frames().find((x) => x.url().startsWith('http://localhost'));
  const camera = await frame.evaluate(() => document.featurePolicy?.allowsFeature?.('camera') ?? 'unknown');
  expect(camera === true || camera === 'unknown').toBe(true);
  expect(errors).toEqual([]);
});
