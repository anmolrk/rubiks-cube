import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SOLVED, applyMoves, randomScramble } from '../src/cube/model.js';
import { checkSolution, solveWith } from '../src/cube/solve.js';
import { loadSolver } from './load-cubejs.js';

const { engine, firstSolution } = loadSolver();
const solver = (cube) => firstSolution(engine, cube);

test('100 random scrambles are solved, and every answer is checked', async () => {
  const lengths = [];
  for (let i = 0; i < 100; i++) {
    const cube = applyMoves(SOLVED, randomScramble(25));
    const r = await solveWith(cube, solver);
    assert.equal(r.status, 'ok', `scramble ${i}`);
    assert.equal(applyMoves(cube, r.moves), SOLVED);
    lengths.push(r.moves.length);
  }
  assert.ok(Math.max(...lengths) <= 24);
});

test('a wrong answer is refused', () => {
  const cube = applyMoves(SOLVED, 'R U');
  assert.equal(checkSolution(cube, "R' U'"), null); // right moves, wrong order
  assert.deepEqual(checkSolution(cube, "U' R'"), ["U'", "R'"]);
  assert.equal(checkSolution(cube, 'not moves'), null);
});

test('impossible cubes never reach the solver', async () => {
  let called = false;
  const spy = () => { called = true; return ''; };
  const r = await solveWith('UUUUUUUFURRRRRRRRRFUFFFFFFFDDDDDDDDDLLLLLLLLLBBBBBBBBB', spy);
  assert.equal(r.status, 'invalid');
  assert.equal(called, false);
});

test('a solved cube never reaches the solver', async () => {
  let called = false;
  const r = await solveWith(SOLVED, () => { called = true; return ''; });
  assert.equal(r.status, 'solved');
  assert.equal(called, false);
});
