import { test } from 'node:test';
import assert from 'node:assert/strict';
import { averageOf5, formatTime, makeStore, cleanTimes, isRealisticTime } from '../src/timer/stats.js';

function memoryStorage(init = {}) {
  const data = new Map(Object.entries(init));
  return { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, v), removeItem: (k) => data.delete(k) };
}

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

test('times of 24 hours or more are dropped, so a damaged 1e99 never shows', () => {
  const day = 24 * 60 * 60 * 1000;
  assert.deepEqual(cleanTimes([9012, 1e99, day, day - 1, Infinity, -5, '7000', 83456]), [9012, day - 1, 83456]);
  const store = makeStore('t', () => memoryStorage({ t: JSON.stringify([1e99, 12000]) }));
  assert.deepEqual(cleanTimes(store.read([])), [12000]);
  assert.equal(isRealisticTime(day), false);
  assert.equal(isRealisticTime(day - 1), true);
  assert.equal(isRealisticTime(0), false);
});
