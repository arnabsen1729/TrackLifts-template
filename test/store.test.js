import test from 'node:test';
import assert from 'node:assert/strict';
const mem = {}; globalThis.localStorage = { getItem: k => mem[k] ?? null, setItem: (k, v) => { mem[k] = v; } };
const s = await import('../public/store.js');
test('newest edit wins and local work survives', () => {
  const local = { a: { v: 1, t: 5, d: 1 }, b: { v: 1, t: 5 } };
  assert.deepEqual(s.merge(local, [{ key: 'a', value: 2, t: 4 }, { key: 'b', value: 2, t: 6 }, { key: 'c', value: 3, t: 1 }]),
    { a: { v: 1, t: 5, d: 1 }, b: { v: 2, t: 6 }, c: { v: 3, t: 1 } });
});
test('export and import round trip; bad files are refused', () => {
  s.set('day:2026-12-28', { steps: 9000 }); const f = s.exportData();
  s.set('day:2026-12-28', { steps: 9500 }); s.importData(f);
  assert.equal(s.get('day:2026-12-28').steps, 9500);
  assert.throws(() => s.importData('{"app":"x"}'));
});
