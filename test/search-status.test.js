import { test } from 'node:test';
import assert from 'node:assert/strict';
import { searchStatus } from '../src/solver/status.js';

const moves = (n) => Array(n).fill('R');

test('proven only when the solution on screen has the proven length', () => {
  assert.equal(searchStatus({ proven: true, running: false, best: moves(15) }, { best: moves(15), reason: null }), 'proven');
  // the pool proved 15, but its 15 move answer failed the check on a copy: the page keeps 16
  assert.notEqual(searchStatus({ proven: true, running: false, best: moves(15) }, { best: moves(16), reason: null }), 'proven');
});

test('running, and the reason it stopped', () => {
  assert.equal(searchStatus({ proven: false, running: true, best: moves(18) }, { best: moves(18), reason: null }), 'running');
  assert.equal(searchStatus({ proven: false, running: false, best: moves(18) }, { best: moves(18), reason: 'timeup' }), 'timeup');
  assert.equal(searchStatus({ proven: false, running: false, best: moves(18) }, { best: moves(18), reason: 'hidden' }), 'hidden');
  assert.equal(searchStatus({ proven: false, running: false, best: moves(18) }, { best: moves(18), reason: null }), 'stopped');
});
