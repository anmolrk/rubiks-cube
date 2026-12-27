// src/solver/pool.js with fake workers that run the real engine.js in this process.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SOLVED, MOVES, applyMoves, randomScramble } from '../src/cube/model.js';
import { createPool } from '../src/solver/pool.js';
import { loadSolver } from './load-cubejs.js';

const { Cube, CubeEngine, tables, engine, firstSolution } = loadSolver();
const starts = CubeEngine.starts();
const made = [];

class FakeWorker {
  constructor(url) { this.url = url; this.dead = false; made.push(this); }
  postMessage(data) {
    setImmediate(() => {
      if (this.dead) return;
      if (data.tables) { this.engine = CubeEngine.create(data.tables); return; }
      if (FakeWorker.crash) { this.onerror?.({ message: 'crash' }); return; }
      const r = this.engine[data.kind](data);
      this.onmessage?.({ data: { id: data.id, moves: r.moves, positions: r.positions } });
    });
  }
  terminate() { this.dead = true; }
}
globalThis.Worker = FakeWorker;

const solves = (cube, moves) => applyMoves(cube, moves) === SOLVED;
function exact(cube) {
  const views = CubeEngine.startOf(Cube, cube);
  for (let length = 0; ; length++) if (engine.prove({ views, length, start: null }).moves) return length;
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

function run(cube, count = 3) {
  const first = firstSolution(engine, cube);
  const updates = [];
  let done;
  const finished = new Promise((r) => { done = r; });
  const pool = createPool({
    tables, starts, count, url: 'finder-worker.js',
    onUpdate: (v) => { updates.push({ ...v, best: v.best.slice() }); if (v.proven) done(v); },
    onError: (e) => done({ error: e }),
  });
  pool.start(first.views, first.moves.split(' '));
  return { pool, updates, finished, first };
}

test('the limits only move towards each other, and proven means they met', async () => {
  for (const n of [4, 7, 9]) {
    const cube = applyMoves(SOLVED, randomScramble(n));
    const { pool, updates, finished } = run(cube);
    const end = await finished;
    pool.close();
    for (let i = 1; i < updates.length; i++) {
      assert.ok(updates[i].best.length <= updates[i - 1].best.length, 'best rose');
      assert.ok(updates[i].ruledOut >= updates[i - 1].ruledOut, 'ruled out fell');
      assert.ok(updates[i].positions >= updates[i - 1].positions);
    }
    for (const u of updates) {
      assert.ok(solves(cube, u.best));
      if (u.proven) assert.ok(u.ruledOut >= u.best.length - 1);
      else assert.ok(u.ruledOut < u.best.length - 1 || !u.running);
    }
    assert.equal(end.best.length, exact(cube));
    assert.deepEqual(end.log.map((l) => l.type).filter((t) => t === 'proven'), ['proven']);
  }
});

test('an old search never changes a new cube', async () => {
  const hard = Cube.random().asString();
  const easy = applyMoves(SOLVED, 'R U F');
  const first = firstSolution(engine, hard);
  const second = firstSolution(engine, easy);
  const seen = [];
  let done;
  const finished = new Promise((r) => { done = r; });
  const pool = createPool({ tables, starts, count: 3, url: 'x', onUpdate: (v) => { seen.push({ ...v, best: v.best.slice() }); if (v.proven) done(); } });
  pool.start(first.views, first.moves.split(' '));
  await wait(30);
  const mark = seen.length;
  pool.start(second.views, second.moves.split(' '));
  await finished;
  pool.close();
  for (const v of seen.slice(mark)) assert.ok(solves(easy, v.best), `an answer for the old cube reached the new one: ${v.best.join(' ')}`);
  assert.equal(seen.at(-1).best.length, 3);
});

test('stop and continue keep the progress', async () => {
  const cube = applyMoves(SOLVED, randomScramble(25));
  const { pool, updates } = run(cube, 2);
  await wait(400);
  pool.stop();
  const atStop = updates.at(-1);
  assert.equal(atStop.running, false);
  await wait(150);
  const quiet = updates.length;
  await wait(150);
  // a task already running may still report once, but the search does not go on
  assert.ok(updates.length <= quiet + 2);
  pool.resume();
  await wait(400);
  pool.stop();
  const after = updates.at(-1);
  pool.close();
  assert.ok(after.best.length <= atStop.best.length);
  assert.ok(after.ruledOut >= atStop.ruledOut);
  assert.ok(after.positions >= atStop.positions);
  assert.ok(after.ms >= atStop.ms, 'time spent should add up');
});

test('a crashing worker reports an error and stops the search', async () => {
  FakeWorker.crash = true;
  const { pool, finished } = run(Cube.random().asString(), 2);
  const end = await finished;
  FakeWorker.crash = false;
  pool.close();
  assert.ok(end.error);
});

test('close ends every worker of the pool', () => {
  const before = made.length;
  const pool = createPool({ tables, starts, count: 4, url: 'x', onUpdate: () => {} });
  assert.equal(made.length - before, 4);
  pool.close();
  assert.ok(made.slice(before).every((w) => w.dead));
});

test('every cube 1, 2 or 3 moves from solved ends proven, at exactly that length', async () => {
  // all cubes up to 3 moves away, with their distance (breadth first)
  const dist = new Map([[SOLVED, 0]]);
  let layer = [SOLVED];
  for (let d = 1; d <= 3; d++) {
    const next = [];
    for (const c of layer) for (const m of MOVES) { const n = applyMoves(c, [m]); if (!dist.has(n)) { dist.set(n, d); next.push(n); } }
    layer = next;
  }
  dist.delete(SOLVED);
  let done = null;
  const pool = createPool({ tables, starts, count: 3, url: 'finder-worker.js', onUpdate: (v) => { if (v.proven) done(v); }, onError: (e) => done({ error: e }) });
  const counts = [0, 0, 0, 0];
  for (const [cube, d] of dist) {
    const first = firstSolution(engine, cube);
    const end = await new Promise((r) => { done = r; pool.start(first.views, first.moves.split(' ')); });
    assert.equal(end.error, undefined);
    assert.equal(end.best.length, d, cube);
    assert.ok(solves(cube, end.best));
    assert.equal(end.ruledOut, d - 1);
    counts[d]++;
  }
  pool.close();
  assert.deepEqual(counts.slice(1), [18, 243, 3240]);
});
