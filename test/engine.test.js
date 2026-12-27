// engine.js (shorter and prove) and the quick first solution in search.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SOLVED, MOVES, applyMoves, randomScramble } from '../src/cube/model.js';
import { loadSolver } from './load-cubejs.js';

const { Cube, CubeEngine, engine, firstSolution, traceOf } = loadSolver();
const solves = (cube, moves) => applyMoves(cube, moves) === SOLVED;

// every cube 1, 2 or 3 moves from solved, with its distance
function near(maxDepth) {
  const dist = new Map([[SOLVED, 0]]);
  let layer = [SOLVED];
  for (let d = 1; d <= maxDepth; d++) {
    const nextLayer = [];
    for (const c of layer) for (const m of MOVES) {
      const n = applyMoves(c, [m]);
      if (!dist.has(n)) { dist.set(n, d); nextLayer.push(n); }
    }
    layer = nextLayer;
  }
  dist.delete(SOLVED);
  return dist;
}
const NEAR = near(3);

test('there are 18, 243 and 3,240 cubes 1, 2 and 3 moves from solved', () => {
  const counts = [0, 0, 0, 0];
  for (const d of NEAR.values()) counts[d]++;
  assert.deepEqual(counts.slice(1), [18, 243, 3240]);
});

test('prove gives the exact length for every cube up to 3 moves from solved', () => {
  for (const [cube, d] of NEAR) {
    const views = CubeEngine.startOf(Cube, cube);
    let length = 0;
    let r;
    while (!(r = engine.prove({ views, length, start: null })).moves) length++;
    assert.equal(length, d, cube);
    assert.ok(solves(cube, r.moves), `prove's moves do not solve ${cube}`);
  }
});

test('shorter, as the pool runs it, gets down to the exact length for the same cubes', () => {
  for (const [cube, d] of NEAR) {
    const first = firstSolution(engine, cube);
    const views = first.views;
    let best = first.moves.split(' ');
    for (let improved = true; improved;) {
      improved = false;
      search: for (let depth = 0; depth < best.length; depth++) {
        for (let view = 0; view < 6; view++) {
          const r = engine.shorter({ views, view, depth, start: null, limit: best.length - 1 });
          if (r.moves) {
            assert.ok(r.moves.length < best.length);
            assert.ok(solves(cube, r.moves), `${r.moves} does not solve ${cube}`);
            best = r.moves;
            improved = true;
            break search;
          }
        }
      }
    }
    assert.equal(best.length, d, cube);
  }
});

test('100 random cubes: the first solution solves the cube in 22 moves or fewer', () => {
  for (let i = 0; i < 100; i++) {
    const cube = Cube.random().asString();
    const r = firstSolution(engine, cube);
    assert.ok(solves(cube, r.moves), cube);
    assert.ok(r.moves.split(' ').length <= 22);
  }
});

test('the superflip is solved', () => {
  const superflip = applyMoves(SOLVED, "U R2 F B R B2 R U2 L B2 R U' D' R2 F R' L B2 U2 F2");
  const r = firstSolution(engine, superflip);
  assert.ok(solves(superflip, r.moves));
  assert.ok(r.moves.split(' ').length <= 22);
});

test('a solved cube gives 0 moves', () => {
  assert.equal(firstSolution(engine, SOLVED).moves, '');
  assert.equal(engine.prove({ views: CubeEngine.startOf(Cube, SOLVED), length: 0, start: null }).moves.length, 0);
});

test('prove over all starts gives the same answer as prove with start null', () => {
  const starts = CubeEngine.starts();
  assert.equal(starts.length, 243);
  let foundSome = 0;
  for (let i = 0; i < 6; i++) {
    const cube = applyMoves(SOLVED, randomScramble(5 + (i % 2)));
    const views = CubeEngine.startOf(Cube, cube);
    for (let length = 2; length <= 6; length++) {
      const whole = Boolean(engine.prove({ views, length, start: null }).moves);
      const split = starts.some((start) => engine.prove({ views, length, start }).moves);
      assert.equal(split, whole, `${cube} length ${length}`);
      if (whole) foundSome++;
    }
  }
  assert.ok(foundSome >= 6, 'every cube has a solution of length 5 or 6');
});

test('the maths numbers: phase 1 brings all three to 0, phase 2 places every piece', () => {
  const cubes = [applyMoves(SOLVED, 'R'), applyMoves(SOLVED, 'U2'), applyMoves(SOLVED, randomScramble(6)), Cube.random().asString()];
  const phase2 = new Set(['U', "U'", 'U2', 'D', "D'", 'D2', 'R2', 'L2', 'F2', 'B2']);
  for (const cube of cubes) {
    const r = firstSolution(engine, cube);
    const moves = r.moves === '' ? [] : r.moves.split(' ');
    assert.equal(r.trace.length, moves.length + 1);
    assert.ok(moves.slice(r.split).every((m) => phase2.has(m)));
    if (r.split > 0) assert.ok(!phase2.has(moves[r.split - 1]));
    for (const t of r.trace.slice(r.split)) assert.deepEqual([t.twist, t.flip, t.slice], [0, 0, 0]);
    assert.deepEqual([r.trace.at(-1).corners, r.trace.at(-1).edges], [8, 12]);
    const start = Cube.fromString(cube);
    assert.deepEqual([r.trace[0].twist, r.trace[0].flip, r.trace[0].slice], [start.twist(), start.flip(), (start.FRtoBR() / 24) | 0]);
  }
});

test('the trace follows any other solution of the same cube', () => {
  const cube = applyMoves(SOLVED, 'R U');
  const t = traceOf(cube, ["U'", "R'"]);
  assert.equal(t.trace.length, 3);
  assert.equal(t.split, 2);
  assert.deepEqual([t.trace[2].corners, t.trace[2].edges], [8, 12]);
});

test('after only R the first solution is R\'; after only U there are no phase 1 moves', () => {
  assert.equal(firstSolution(engine, applyMoves(SOLVED, 'R')).moves, "R'");
  const u = firstSolution(engine, applyMoves(SOLVED, 'U'));
  assert.equal(u.moves, "U'");
  assert.equal(u.split, 0);
});

test('the changed solve.js returns null when nothing fits in maxDepth', () => {
  assert.equal(Cube.fromString(applyMoves(SOLVED, 'R U F')).solveUpright(2), null);
});
