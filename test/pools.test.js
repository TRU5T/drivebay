import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findStores } from '../src/pools.js';

const TB = 1e12;
const share = (name, total, free) => ({ name, total: total * TB, free: free * TB });

test('a share on array plus cache is not a third storage', () => {
  const r = findStores([share('appdata', 25, 1.84), share('temp', 1, 0.24), share('data', 25, 1.841), share('Media', 24, 1.6)]);
  assert.deepEqual(r.stores.map((s) => s.total / TB), [24, 1]);
  assert.deepEqual(r.on, { appdata: [0, 1], data: [0, 1], temp: [1], Media: [0] });
  assert.ok(r.combined);
});

test('separate disks stay separate', () => {
  // Sizes add up, free space does not.
  const r = findStores([share('a', 1, 0.5), share('b', 2, 1), share('c', 3, 0.2)]);
  assert.equal(r.stores.length, 3);
  assert.ok(!r.combined);
});

test('unknown sizes and a single storage are handled', () => {
  assert.equal(findStores([]).stores.length, 0);
  assert.equal(findStores([share('a', 0, 0), share('b', 0, 0)]).stores.length, 1);
  assert.deepEqual(findStores([share('a', 5, 1), share('b', 5, 1)]).on, { a: [0], b: [0] });
});
