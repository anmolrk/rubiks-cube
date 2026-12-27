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

test('the maths numbers: phase 1 brings all three to 0, phase 2 places every piece', () => {
  const cubes = [applyMoves(SOLVED, 'R'), applyMoves(SOLVED, 'U2'), applyMoves(SOLVED, randomScramble(6)), Cube.random().asString()];
  for (const cube of cubes) {
    const r = searchCube(cube);
    const moves = r.moves === '' ? [] : r.moves.split(' ');
    assert.equal(r.trace.length, moves.length + 1);
    // phase 1 then phase 2 is the whole solution, split after the last non-phase-2 move
    const phase2 = new Set(['U', "U'", 'U2', 'D', "D'", 'D2', 'R2', 'L2', 'F2', 'B2']);
    assert.ok(moves.slice(r.split).every((m) => phase2.has(m)));
    if (r.split > 0) assert.ok(!phase2.has(moves[r.split - 1]));
    for (const t of r.trace.slice(r.split)) assert.deepEqual([t.twist, t.flip, t.slice], [0, 0, 0]);
    const end = r.trace.at(-1);
    assert.deepEqual([end.corners, end.edges], [8, 12]);
    // the start row describes the cube itself
    const start = Cube.fromString(cube);
    assert.deepEqual([r.trace[0].twist, r.trace[0].flip, r.trace[0].slice], [start.twist(), start.flip(), (start.FRtoBR() / 24) | 0]);
  }
});

test('after only R: one phase 1 move, no phase 2', () => {
  const r = searchCube(applyMoves(SOLVED, 'R'));
  assert.equal(r.moves, "R'");
  assert.equal(r.split, 1);
  assert.ok(r.trace[0].twist > 0);
});

test('after only U: no phase 1 moves', () => {
  const r = searchCube(applyMoves(SOLVED, 'U'));
  assert.equal(r.moves, "U'");
  assert.equal(r.split, 0);
});
