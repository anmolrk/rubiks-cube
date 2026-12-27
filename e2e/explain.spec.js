// "How this cube was solved" for the smallest cases: 0 moves, 1 move and an empty phase.
import { test, expect } from '@playwright/test';
import { open, solveButton, resetButton, settle } from './helpers.js';

async function solveAfter(page, keys) {
  await resetButton(page).click();
  await page.mouse.click(5, 300);
  for (const k of keys) await page.keyboard.press(k);
  await settle(page);
  await solveButton(page).click();
  await expect(page.locator('.player')).toBeVisible();
  await page.locator('.explain summary').click();
  await page.getByText('Show the maths').click();
  return page.locator('.explain-body');
}

test('0 moves: a solved cube is answered without the solver or the section', async ({ page }) => {
  await open(page);
  await resetButton(page).click();
  await solveButton(page).click();
  await expect(page.locator('.msg')).toContainText('already solved');
  await expect(page.locator('.explain')).toHaveCount(0);
});

test("1 move, empty phase 2: after R the answer R' is one phase 1 turn", async ({ page }) => {
  await open(page);
  const body = await solveAfter(page, ['KeyR']);
  await expect(body).toContainText("One turn, R', brings all three numbers to 0 and solves the cube.");
  await expect(body).toContainText('Phase 2 needed no moves');
  await expect(page.locator('.phase-legend')).toContainText('Phase 1: move 1');
  await expect(page.locator('.phase-legend')).toContainText('Phase 2: no moves');
  // the table: start, then all three numbers at 0 after the move
  const rows = page.locator('.explain-table').first().locator('tbody tr');
  await expect(rows).toHaveCount(2);
  await expect(rows.nth(1).locator('td')).toHaveText(['0', '0', '0']);
  await expect(body).toContainText('0.00 s first solution, 1 move');
  await expect(body).toContainText('proven: 1 move is the shortest');
  await expect(body).not.toContainText('1 moves');
});

test("1 move, empty phase 1: after U the answer U' is all phase 2", async ({ page }) => {
  await open(page);
  const body = await solveAfter(page, ['KeyU']);
  await expect(body).toContainText('Phase 1 needed no moves: all three numbers were already 0.');
  await expect(body).toContainText("One turn (move 1): U'");
  const phase2 = page.locator('.explain-table').last().locator('tbody tr');
  await expect(phase2).toHaveCount(2);
  await expect(phase2.nth(1).locator('td')).toHaveText(['8 / 8', '12 / 12']);
});

test('the numbers after the last move always say solved, and both phases add up', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: 'Scramble the cube' }).click();
  await settle(page);
  await solveButton(page).click();
  await expect(page.locator('.player')).toBeVisible();
  // stop the live search, so a shorter solution does not replace this one while it is read
  const stop = page.getByRole('button', { name: 'Stop' });
  if (await stop.count()) await stop.click();
  await page.locator('.explain summary').click();
  await page.getByText('Show the maths').click();
  const total = Number((await page.locator('.player-count').textContent()).split('/ ')[1]);
  const tables = page.locator('.explain-table');
  const p1 = tables.first().locator('tbody tr');
  await expect(p1.last().locator('td')).toHaveText(['0', '0', '0']);
  if (await tables.count() === 2) {
    const p2 = tables.last().locator('tbody tr');
    expect((await p1.count()) - 1 + (await p2.count()) - 1).toBe(total);
    await expect(p2.last().locator('td')).toHaveText(['8 / 8', '12 / 12']);
  } else {
    // no phase 2 moves: phase 1 alone is the whole solution, and it says so
    expect((await p1.count()) - 1).toBe(total);
    await expect(page.locator('.explain-body')).toContainText('Phase 2 needed no moves');
  }
  // a click on a row jumps the player there
  await page.locator('.explain-table').first().locator('tbody tr').nth(2).locator('button').click();
  await expect(page.locator('.player-count')).toHaveText(`2 / ${total}`);
});
