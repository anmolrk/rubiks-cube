import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SOLVED, applyMoves, randomScramble } from '../src/cube/model.js';
import { validateCube } from '../src/cube/validate.js';
import { planSolve } from '../src/cube/solve.js';

const REJECT = [
  ['flip', 'UUUUUUUFURRRRRRRRRFUFFFFFFFDDDDDDDDDLLLLLLLLLBBBBBBBBB', /edge is flipped/],
  ['parity', 'UUUUUUUUURFRRRRRRRFRFFFFFFFDDDDDDDDDLLLLLLLLLBBBBBBBBB', /Two pieces are swapped/],
  ['twist', 'UUUUUUUURFRRRRRRRRFFUFFFFFFDDDDDDDDDLLLLLLLLLBBBBBBBBB', /corner is twisted/],
  ['count', 'R' + SOLVED.slice(1), /exactly 9 times.*8 white, 10 red/],
];

for (const [code, cube, text] of REJECT) {
  test(`rejects a cube with problem "${code}"`, () => {
    const r = validateCube(cube);
    assert.equal(r.ok, false);
    assert.equal(r.code, code);
    assert.match(r.message, text);
  });
}

test('rejects a wrong centre', () => {
  const swapped = SOLVED.split('');
  [swapped[4], swapped[13]] = [swapped[13], swapped[4]];
  assert.equal(validateCube(swapped.join('')).code, 'centre');
});

test('rejects a corner that cannot exist', () => {
  // swap two stickers between corners: white-red-green and white-green-orange both broken
  const c = SOLVED.split('');
  [c[9], c[38]] = [c[38], c[9]];
  const r = validateCube(c.join(''));
  assert.equal(r.code, 'piece');
  assert.match(r.message, /corner at top right front|corner at top front right/);
});

test('rejects a piece that is there twice', () => {
  const c = SOLVED.split('');
  c[19] = 'R'; // white-green edge becomes a second white-red edge
  c[16] = 'F'; // yellow-red edge becomes a second yellow-green edge (counts stay 9 each)
  const r = validateCube(c.join(''));
  assert.equal(r.code, 'piece');
  assert.match(r.message, /white-red edge and the yellow-green edge appear twice, and the white-green edge and the yellow-red edge are missing/);
});

test('rejects empty stickers and wrong length', () => {
  assert.equal(validateCube('.' + SOLVED.slice(1)).code, 'empty');
  assert.equal(validateCube('UUU').code, 'format');
});

test('accepts the solved cube and scrambled cubes', () => {
  assert.ok(validateCube(SOLVED).ok);
  for (let i = 0; i < 200; i++) assert.ok(validateCube(applyMoves(SOLVED, randomScramble())).ok);
});

test('a solved cube is answered directly, without the solver', () => {
  assert.equal(planSolve(SOLVED).status, 'solved');
});

test('rejects values of the wrong type, even with 54 letters in an array', () => {
  for (const v of [null, undefined, 42, {}, ['U'], SOLVED.split(''), new String(SOLVED)]) {
    const r = validateCube(v);
    assert.equal(r.ok, false, String(v));
    assert.equal(r.code, 'format');
  }
});

test('random legal cubes from cubejs are accepted', async () => {
  const { loadCubejs } = await import('./load-cubejs.js');
  const Cube = loadCubejs();
  for (let i = 0; i < 300; i++) assert.ok(validateCube(Cube.random().asString()).ok);
});
