import { test } from 'node:test';
import assert from 'node:assert/strict';
import { averageOf5, formatTime, makeStore, cleanTimes } from '../src/timer/stats.js';

test('average of 5 drops the best and the worst', () => {
  assert.equal(averageOf5([1000, 2000, 3000, 4000]), null);
  assert.equal(averageOf5([10000, 1000, 2000, 3000, 99000]), 5000);
  assert.equal(averageOf5([500, 10000, 1000, 2000, 3000, 99000]), 5000);
});

test('times are formatted like a cube timer', () => {
  assert.equal(formatTime(9012), '9.01');
  assert.equal(formatTime(83456), '1:23.45');
  assert.equal(formatTime(null), '-');
});

test('the store still works when storage is blocked', () => {
  const store = makeStore('t', () => { throw new Error('SecurityError'); });
  assert.equal(store.persistent, false);
  assert.deepEqual(store.read([]), []);
  store.write([1, 2]);
  assert.deepEqual(store.read([]), [1, 2]);
});

test('the store saves to storage when it can', () => {
  const data = new Map();
  const fake = { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, v), removeItem: (k) => data.delete(k) };
  makeStore('t', () => fake).write([5]);
  assert.deepEqual(makeStore('t', () => fake).read([]), [5]);
});

test('bad stored times are dropped', () => {
  assert.deepEqual(cleanTimes([1, 'x', -2, NaN, 3]), [1, 3]);
  assert.deepEqual(cleanTimes('nope'), []);
});
