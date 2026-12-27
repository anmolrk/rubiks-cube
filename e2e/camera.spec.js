// "Use the camera": a canvas stands in for the camera, so every browser can run this, and the
// tests can check that the camera is really off afterwards (every track ended).
import { test, expect } from '@playwright/test';
import { open } from './helpers.js';
import { solidPng } from './png.js';

// realistic sticker colours, a solved cube side by side
const PAINT = { F: [20, 150, 60], R: [200, 30, 40], B: [20, 70, 180], L: [240, 120, 20], U: [235, 235, 235], D: [240, 210, 30] };
const ORDER = ['F', 'R', 'B', 'L', 'U', 'D'];

const FAKE_CAMERA = () => {
  window.__cam = { mode: 'ok', streams: [], colour: [20, 150, 60] };
  const canvas = document.createElement('canvas');
  canvas.width = 640; canvas.height = 480;
  const ctx = canvas.getContext('2d');
  const draw = () => {
    const [r, g, b] = window.__cam.colour;
    ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
    ctx.fillRect(0, 0, 640, 480);
  };
  setInterval(draw, 50);
  const md = navigator.mediaDevices || {};
  Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: md });
  md.getUserMedia = async () => {
    const fail = { denied: 'NotAllowedError', none: 'NotFoundError', busy: 'NotReadableError' }[window.__cam.mode];
    if (fail) throw new DOMException('fake', fail);
    draw();
    const stream = canvas.captureStream(20);
    window.__cam.streams.push(stream);
    return stream;
  };
};
const liveTracks = (page) => page.evaluate(() => window.__cam.streams.flatMap((s) => s.getTracks()).filter((t) => t.readyState === 'live').length);
const paint = (page, face) => page.evaluate((c) => { window.__cam.colour = c; }, PAINT[face]);

async function openCamera(page) {
  await page.getByRole('button', { name: 'Enter my own cube' }).click();
  await page.getByRole('radio', { name: 'Use the camera' }).click();
}
async function startCamera(page) {
  await openCamera(page);
  await page.getByRole('button', { name: 'Start the camera' }).click();
  await expect(page.getByRole('button', { name: 'Capture' })).toBeEnabled();
  expect(await liveTracks(page)).toBe(1);
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(FAKE_CAMERA);
  await open(page);
});

test('a full scan with the camera gives the cube, and the camera is off afterwards', async ({ page }) => {
  await startCamera(page);
  for (const [k, face] of ORDER.entries()) {
    await paint(page, face);
    await expect(page.locator('.scan-instruction')).toContainText(`Side ${k + 1} of 6`);
    await page.waitForTimeout(400); // a few live samples of the new colour
    await page.getByRole('button', { name: 'Capture' }).click();
    if (k === 1) { // retake once
      await page.getByRole('button', { name: 'Retake' }).click();
      await page.getByRole('button', { name: 'Capture' }).click();
    }
    await page.getByRole('button', { name: k < 5 ? 'Next side' : 'Finish' }).click();
  }
  await expect(page.locator('.editor-note')).toContainText('Scan done');
  expect(await liveTracks(page)).toBe(0);
  await page.getByRole('button', { name: 'Use this cube' }).click();
  await expect(page.locator('.msg')).toContainText('That cube is solved');
});

for (const [how, act] of [
  ['Escape', (page) => page.keyboard.press('Escape')],
  ['the close button', (page) => page.getByRole('button', { name: 'Close without changing the cube' }).click()],
  ['Cancel', (page) => page.getByRole('button', { name: 'Cancel' }).click()],
  ['Tap the colours instead', (page) => page.getByRole('button', { name: 'Tap the colours instead' }).click()],
]) {
  test(`the camera turns off after ${how}`, async ({ page }) => {
    await startCamera(page);
    await act(page);
    await expect.poll(() => liveTracks(page)).toBe(0);
  });
}

test('the camera turns off when the page is hidden, and can start again', async ({ page }) => {
  await startCamera(page);
  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect.poll(() => liveTracks(page)).toBe(0);
  await expect(page.locator('.scan-problem')).toContainText('turned off while the page was hidden');
  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await page.getByRole('button', { name: 'Start the camera again' }).click();
  await expect.poll(() => liveTracks(page)).toBe(1);
});

for (const [mode, text] of [['denied', 'Camera access was refused'], ['none', 'No camera was found'], ['busy', 'in use by another app']]) {
  test(`camera ${mode}: a clear message, and photos or tapping still work`, async ({ page }) => {
    await page.evaluate((m) => { window.__cam.mode = m; }, mode);
    await openCamera(page);
    await page.getByRole('button', { name: 'Start the camera' }).click();
    await expect(page.locator('.scan-problem')).toContainText(text);
    await expect(page.getByText('Use photos instead')).toBeVisible();
    await page.getByRole('button', { name: 'Tap the colours instead' }).click();
    await expect(page.getByRole('radiogroup', { name: 'Colour to paint' })).toBeVisible();
  });
}

test('photos instead of the camera give the same cube', async ({ page }) => {
  await openCamera(page);
  const input = page.locator('.scan-file input');
  for (const [k, face] of ORDER.entries()) {
    await input.setInputFiles({ name: `${face}.png`, mimeType: 'image/png', buffer: solidPng(PAINT[face]) });
    await expect(page.getByRole('button', { name: k < 5 ? 'Next side' : 'Finish' })).toBeVisible();
    await page.getByRole('button', { name: k < 5 ? 'Next side' : 'Finish' }).click();
  }
  await expect(page.locator('.editor-note')).toContainText('Scan done');
  expect(await liveTracks(page)).toBe(0);
});

test('a wrong sticker after a scan can be fixed by tapping', async ({ page }) => {
  await openCamera(page);
  const input = page.locator('.scan-file input');
  for (const [k, face] of ORDER.entries()) {
    await input.setInputFiles({ name: `${face}.png`, mimeType: 'image/png', buffer: solidPng(PAINT[face]) });
    await page.getByRole('button', { name: k < 5 ? 'Next side' : 'Finish' }).click();
  }
  await expect(page.locator('.editor-note')).toContainText('Scan done');
  // change one sticker by hand, see the error, change it back
  await page.getByRole('radio', { name: /^red/ }).click();
  await page.getByRole('button', { name: 'top face, row 1, column 1: white' }).click();
  await page.getByRole('button', { name: 'Use this cube' }).click();
  await expect(page.locator('.editor-error')).toBeVisible();
  await page.getByRole('radio', { name: /^white/ }).click();
  await page.getByRole('button', { name: 'top face, row 1, column 1: red' }).click();
  await page.getByRole('button', { name: 'Use this cube' }).click();
  await expect(page.locator('.msg')).toContainText('That cube is solved');
});
