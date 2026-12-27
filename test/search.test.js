// The shortest-solution search (public/solver/search.js on top of the changed solve.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SOLVED, MOVES, applyMoves, randomScramble, inverseMove } from '../src/cube/model.js';
import { loadSolver } from './load-cubejs.js';

const { searchCube, Cube } = loadSolver();
const length = (moves) => (moves === '' ? 0 : moves.split(' ').length);

function solves(cube, r) {
  assert.equal(applyMoves(cube, r.moves === '' ? [] : r.moves), SOLVED, `${r.moves} does not solve ${cube}`);
}

test('every single move is undone in 1 move, proven shortest', () => {
  for (const m of MOVES) {
    const cube = applyMoves(SOLVED, [m]);
    const r = searchCube(cube);
    assert.equal(r.moves, inverseMove(m), m);
    assert.equal(r.proven, true, m);
    solves(cube, r);
  }
});

test('a solved cube gives 0 moves', () => {
  const r = searchCube(SOLVED);
  assert.equal(r.moves, '');
  assert.equal(r.proven, true);
  assert.equal(r.trace.length, 1);
});

test('scrambles of 2 to 8 moves never get a longer solution', () => {
  for (let i = 0; i < 42; i++) {
    const n = 2 + (i % 7);
    const scramble = randomScramble(n);
    const cube = applyMoves(SOLVED, scramble);
    const r = searchCube(cube);
    solves(cube, r);
    assert.ok(length(r.moves) <= n, `${scramble.join(' ')} -> ${r.moves}`);
  }
});

test('full scrambles are solved within 22 moves, in about a second', () => {
  for (let i = 0; i < 4; i++) {
    const cube = Cube.random().asString();
    const r = searchCube(cube);
    solves(cube, r);
    assert.ok(length(r.moves) <= 22);
    assert.ok(r.ms < 2500, `took ${r.ms} ms`);
    assert.ok(r.positions > 0);
  }
});

test('the search still works after running out of time', () => {
  const cube = Cube.random().asString();
  const r = searchCube(cube, { firstMs: 0, totalMs: 0 });
  solves(cube, r);
  assert.ok(r.tried.some((t) => t.result === 'timeout'));
  assert.equal(r.proven, false);
  solves(applyMoves(SOLVED, 'R U'), searchCube(applyMoves(SOLVED, 'R U')));
});

test('solveUpright returns null when nothing fits in maxDepth', () => {
  const c = Cube.fromString(applyMoves(SOLVED, 'R U F'));
  assert.equal(c.solveUpright(2), null);
});
