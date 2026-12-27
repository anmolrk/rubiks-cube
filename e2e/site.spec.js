// The way back to the portfolio: the portfolio's footer with a Lab link, embed mode and widths.
import { test, expect } from '@playwright/test';
import { open } from './helpers.js';

const PORTFOLIO = 'https://me.anmolraj.workers.dev/';
const LAB = 'https://me.anmolraj.workers.dev/lab';
const SOCIALS = [
  ['GitHub', 'https://github.com/anmolrk'],
  ['LinkedIn', 'https://www.linkedin.com/in/anmol-raj-kr'],
  ['Behance', 'https://www.behance.net/anmol-raj'],
  ['ORCID', 'https://orcid.org/0009-0000-5374-3228'],
];

test('the header is only the title and the section links, no portfolio links', async ({ page }) => {
  await open(page);
  const head = page.getByRole('banner');
  await expect(head.getByRole('link')).toHaveText(["Rubik's Cube Solver", 'Timer', 'How it works', 'Code']);
  await expect(head.locator(`a[href^="${PORTFOLIO}"]`)).toHaveCount(0);
});

test('footer: name, email, © line and the four social icons, no WhatsApp, credits kept', async ({ page }) => {
  await open(page);
  const foot = page.getByRole('contentinfo');
  await expect(foot.getByRole('link', { name: 'Anmol Raj', exact: true })).toHaveAttribute('href', PORTFOLIO);
  await expect(foot.getByRole('link', { name: 'anmolraj.kr@gmail.com' })).toHaveAttribute('href', 'mailto:anmolraj.kr@gmail.com');
  // "Lab" right after the email, in the same style
  const lab = foot.getByRole('link', { name: 'Lab', exact: true });
  await expect(lab).toHaveAttribute('href', LAB);
  await expect(lab).not.toHaveAttribute('target', /.+/);
  expect(await foot.locator('.foot-l a').evaluateAll((els) => els.map((a) => a.textContent))).toEqual(['Anmol Raj', 'anmolraj.kr@gmail.com', 'Lab']);
  expect(await lab.getAttribute('class')).toBe(await foot.getByRole('link', { name: 'anmolraj.kr@gmail.com' }).getAttribute('class'));
  await expect(foot).toContainText(`© ${new Date().getFullYear()} Aragon Creation · Anmol Raj`);
  for (const [name, url] of SOCIALS) {
    const a = foot.getByRole('link', { name: `${name} (opens in a new tab)` });
    await expect(a).toHaveAttribute('href', url);
    await expect(a).toHaveAttribute('target', '_blank');
  }
  await expect(foot.locator('.socials a')).toHaveCount(4);
  await expect(foot.locator('a[href*="wa.me"], a[href*="whatsapp"]')).toHaveCount(0);
  await expect(foot.getByRole('link', { name: 'cubejs' })).toHaveAttribute('href', 'https://github.com/ldez/cubejs');
  await expect(foot.getByRole('link', { name: 'Source code' })).toHaveAttribute('href', 'https://github.com/anmolrk/rubiks-cube');
  await expect(foot.getByRole('link', { name: 'The first, Python version' })).toBeVisible();
});

test('every link opens in the same tab, except the social icons', async ({ page }) => {
  await open(page);
  const newTab = await page.locator('a[target]').evaluateAll((els) => els.map((a) => a.closest('.socials') ? null : a.href).filter(Boolean));
  expect(newTab).toEqual([]);
  expect(await page.locator('.socials a[target="_blank"]').count()).toBe(4);
});

test('a click on Lab in the footer goes to the Lab in this tab', async ({ page, context }) => {
  await page.route(`${LAB}**`, (r) => r.fulfill({ contentType: 'text/html', body: '<title>Lab</title>' }));
  await open(page);
  const pages = context.pages().length;
  await page.getByRole('contentinfo').getByRole('link', { name: 'Lab', exact: true }).click();
  await expect(page).toHaveURL(LAB);
  expect(context.pages().length).toBe(pages);
});

test('#embed=1 hides the header and the footer', async ({ page }) => {
  await open(page, '#embed=1');
  await expect(page.getByRole('banner')).toHaveCount(0);
  await expect(page.getByRole('contentinfo')).toHaveCount(0);
  await expect(page.locator(`a[href="${LAB}"]`)).toHaveCount(0);
});

for (const [w, h] of [[320, 640], [390, 844], [1280, 900]]) {
  for (const theme of ['light', 'dark']) {
    test(`${w}px ${theme}: no sideways scrolling, the header stays low, the footer Lab link is there`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: h });
      await open(page, `#theme=${theme}`);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(w);
      await expect(page.getByRole('contentinfo').getByRole('link', { name: 'Lab', exact: true })).toBeVisible();
      const top = page.locator('header.top');
      expect(await top.evaluate((e) => e.scrollWidth <= e.clientWidth)).toBe(true);
      expect((await top.boundingBox()).height).toBeLessThan(80);
      // the footer fits too
      const foot = page.getByRole('contentinfo');
      expect(await foot.evaluate((e) => e.scrollWidth <= e.clientWidth)).toBe(true);
    });
  }
}

test('the header never overflows and nothing in it overlaps, between 320 and 1280px (at 320 the title takes two lines)', async ({ page }) => {
  await open(page);
  const bad = [];
  for (let w = 320; w <= 1280; w += 10) {
    await page.setViewportSize({ width: w, height: 800 });
    const problem = await page.evaluate(() => {
      const t = document.querySelector('header.top');
      const boxes = [...t.querySelectorAll('a')].filter((a) => a.offsetParent).map((a) => a.getBoundingClientRect());
      const r = t.getBoundingClientRect();
      if (document.documentElement.scrollWidth > innerWidth) return 'page scrolls sideways';
      if (boxes.some((b) => b.right > r.right + 0.5 || b.left < r.left - 0.5)) return 'outside the header';
      boxes.sort((a, b) => a.left - b.left);
      for (let i = 1; i < boxes.length; i++) if (boxes[i].left < boxes[i - 1].right - 0.5) return 'overlap';
      return null;
    });
    if (problem) bad.push(`${w}: ${problem}`);
  }
  expect(bad).toEqual([]);
});
