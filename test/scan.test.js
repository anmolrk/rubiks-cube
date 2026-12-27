import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SOLVED, FACES, applyMoves, randomScramble } from '../src/cube/model.js';
import { sampleGrid, assignColours, assign } from '../src/scan/color.js';
import { findSideTurnFix, turnSide } from '../src/scan/fix.js';
import { makeSide, rng } from './scan-images.js';

function scan(cube, options) {
  const samples = FACES.flatMap((f, k) => sampleGrid(makeSide(cube.slice(k * 9, k * 9 + 9), { ...options, seed: k + 1 })));
  return assignColours(samples);
}

const random = rng(7);
const cubes = Array.from({ length: 4 }, () => applyMoves(SOLVED, randomScramble(25, random)));

for (const [name, options] of [
  ['warm light', { light: 'warm' }],
  ['cool light', { light: 'cool' }],
  ['dark', { light: 'dark' }],
  ['slightly blurred', { blur: 3 }],
  ['warm, blurred and shiny', { light: 'warm', blur: 2, shine: true }],
  ['light that changes from side to side', { light: 'warm', blur: 1, vary: 0.45 }],
]) {
  test(`colours are read right in ${name}`, () => {
    for (const cube of cubes) {
      const { letters, unsure } = scan(cube, options);
      assert.equal(letters, cube);
      assert.ok(unsure.length <= 6, `${unsure.length} unsure`);
    }
  });
}

test('red next to orange and white next to yellow, in warm light', () => {
  // U side: white and yellow side by side; F side: red and orange side by side
  const cube = applyMoves(SOLVED, "R2 L2 F2 B2 U D' R2 L2 F2 B2 U D'");
  assert.equal(scan(cube, { light: 'warm', blur: 1 }).letters, cube);
  const sides = FACES.map((_, k) => cube.slice(k * 9, k * 9 + 9));
  assert.ok(sides.some((s) => s.includes('R') && s.includes('L')));
});

test('each colour gets exactly 9 stickers, even from a bad picture', () => {
  const samples = Array.from({ length: 54 }, (_, i) => ({ r: (i * 37) % 255, g: (i * 91) % 255, b: (i * 53) % 255 }));
  const { letters } = assignColours(samples);
  for (const f of FACES) assert.equal([...letters].filter((l) => l === f).length, 9, f);
  assert.equal(letters[4] + letters[13] + letters[22] + letters[31] + letters[40] + letters[49], 'URFDLB');
});

test('the assignment finds the cheapest match', () => {
  assert.deepEqual(assign([[4, 1, 3], [2, 0, 5], [3, 2, 2]]), [1, 0, 2]);
});

test('a side scanned turned the wrong way is found and offered', () => {
  for (let i = 0; i < 10; i++) {
    const cube = applyMoves(SOLVED, randomScramble(25, random));
    const k = i % 6;
    const turned = cube.slice(0, k * 9) + turnSide(cube.slice(k * 9, k * 9 + 9), 1 + (i % 3)) + cube.slice(k * 9 + 9);
    const fix = findSideTurnFix(turned);
    assert.ok(fix, `no fix for side ${FACES[k]}`);
    assert.equal(fix.cube, cube);
  }
});

test('no fix is offered for a possible cube', () => {
  assert.equal(findSideTurnFix(SOLVED), null);
});

test('turning a side four times gives it back', () => {
  assert.equal(turnSide('ABCDEFGHI', 4), 'ABCDEFGHI');
  assert.equal(turnSide('ABCDEFGHI', 1), 'GDAHEBIFC');
});
