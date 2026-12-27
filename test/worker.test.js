// Runs public/solver/worker.js as the browser would: a classic script whose
// importScripts loads cube.js and solve.js into the same global scope.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { SOLVED, applyMoves } from '../src/cube/model.js';

const read = (f) => readFileSync(new URL(`../public/solver/${f}`, import.meta.url), 'utf8');

test('worker.js loads cubejs with importScripts and answers messages', () => {
  const out = [];
  const context = vm.createContext({ postMessage: (m) => out.push(m) });
  context.self = context;
  context.importScripts = (...files) => files.forEach((f) => vm.runInContext(read(f), context, { filename: f }));
  vm.runInContext(read('worker.js'), context, { filename: 'worker.js' });

  context.onmessage({ data: { cmd: 'init' } });
  assert.equal(out[0].cmd, 'ready');
  assert.equal(out[0].starts.length, 243);
  assert.equal(out[0].tables.p1t.constructor.name, 'Uint8Array'); // another realm, so not instanceof

  const cube = applyMoves(SOLVED, "R U F' L2 D B'");
  context.onmessage({ data: { cmd: 'solve', id: 7, cube } });
  const answer = out[1];
  assert.equal(answer.cmd, 'solution');
  assert.equal(answer.id, 7);
  assert.equal(applyMoves(cube, answer.result.moves), SOLVED);
  assert.ok(answer.result.moves.split(' ').length <= 6);
  assert.equal(answer.result.views.length, 6);

  context.onmessage({ data: { cmd: 'trace', id: 8, cube, moves: answer.result.moves.split(' ') } });
  assert.equal(out[2].cmd, 'trace');
  assert.equal(out[2].result.trace.length, answer.result.moves.split(' ').length + 1);
});
