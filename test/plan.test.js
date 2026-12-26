import test from 'node:test';
import assert from 'node:assert/strict';
import { setup, buildPlan, sessionOn, advance, setValue, isDone, volume, platesFor, gain } from '../public/plan.js';
import { SAMPLE } from './sample-plan.js';
const P = setup(SAMPLE), { EX } = P;
const reader = (o = {}) => k => o[k] ?? null;
const make = (o, today = '2027-01-04', p = P) => buildPlan(reader(o), today, p);
const ids = (p, d) => p.byDate[d].session.exercises.map(e => e.id);

test('calendar: dates, phases, runs, walks, holidays', () => {
  const p = make();
  assert.equal(p.days.length, 67);
  assert.equal(new Date('2027-01-04T00:00Z').getUTCDay(), 1);
  assert.equal(p.byDate['2027-03-11'].type, 'goal');
  assert.equal(p.byDate['2027-02-01'].phase, 'Deload');
  assert.equal(p.byDate['2027-03-08'].phase, 'Light week');
  assert.deepEqual(p.days.filter(d => d.type === 'holiday').map(d => d.date), ['2027-01-08', '2027-01-22', '2027-02-02']);
  assert.equal(p.days.filter(d => d.type === 'run').length, 9);
  assert.equal(p.byDate['2027-01-06'].walk, 20);
  assert.equal(p.byDate['2027-01-05'].walk, 0);
  assert.deepEqual(p.days.filter(d => d.waist).map(d => d.date), SAMPLE.waist.days);
  assert.deepEqual([1, 3, 9].map(w => p.days[w * 7 - 1].run), [30, 40, 40]);
});
test('A and B alternate, key lifts stay', () => {
  const p = make();
  assert.equal(ids(p, '2027-01-04')[0], 'pullup'); assert.equal(ids(p, '2027-01-11')[0], 'pullup');
  assert.ok(ids(p, '2027-01-04').includes('chestRow')); assert.ok(ids(p, '2027-01-11').includes('tbar'));
});
test('double progression', () => {
  const sq = EX.squat, s = (w, ...r) => r.map(r => ({ w, r }));
  assert.deepEqual(advance(sq, {}, s(80, 8, 8, 8), 3, 1), { w: 82.5, r: 5 });
  assert.deepEqual(advance(sq, {}, s(80, 7, 6, 6), 3, 1), { w: 80, r: 7 });
  assert.deepEqual(advance(sq, {}, s(80, 7, 6, 4), 3, 1), { w: 80, r: 5 });
  assert.deepEqual(advance(sq, {}, s(80, 4, 3, 3), 3, 1), { w: 77.5, r: 5 });
  assert.deepEqual(advance(sq, {}, s(80, 8, 8), 3, 1), { w: 80, r: 8 });
});
test('planned weights rise, deload holds them with fewer sets, light week drops them', () => {
  const p = make(), sq = d => p.byDate[d].session.exercises.find(e => e.id === 'squat');
  assert.equal(sq('2027-01-05').w, 60); assert.equal(sq('2027-01-12').r, 6);
  assert.ok(sq('2027-03-02').w > 60);
  const pu = d => p.byDate[d].session.exercises.find(e => e.id === 'incPress');
  assert.equal(pu('2027-02-01').sets, 2); assert.equal(pu('2027-02-01').w, pu('2027-02-08').w);
  assert.equal(sq('2027-03-09').sets, 2);
});
test('logs drive the next weight, including a "find it" lift', () => {
  const p = make({ 'log:2027-01-07': { sets: { trapbar: [{ w: 90, r: 6 }, { w: 90, r: 6 }, { w: 90, r: 6 }] } } }, '2027-01-11');
  const t = p.byDate['2027-01-14'].session.exercises.find(e => e.id === 'trapbar');
  assert.equal(t.w, 95); assert.equal(t.r, 4);
});
test('holiday squat moves to the next lower session, not the next day', () => {
  const p = make();
  assert.ok(!ids(p, '2027-02-03').includes('squat'));
  const thu = p.byDate['2027-02-04'].session.exercises;
  assert.equal(thu.length, 5); assert.ok(thu.find(e => e.id === 'squat').carried); assert.ok(!thu.some(e => e.id === 'abWheel'));
  assert.ok(!ids(p, '2027-02-11').includes('squat'));
});
test('a missed day carries its key lifts and does not progress', () => {
  const p = make({}, '2027-01-06');
  assert.ok(p.byDate['2027-01-04'].session.missed);
  assert.deepEqual(ids(p, '2027-01-06').slice(0, 4), ['highPress', 'pulldown', 'pullup', 'incPress']);
  assert.equal(ids(p, '2027-01-06').length, 6);
});
test('training another day\'s session today', () => {
  const o = { 'do:2027-01-06': '2027-01-07' }, p = make(o, '2027-01-06');
  assert.equal(sessionOn(p, reader(o), '2027-01-06').name, 'Lower B');
  assert.equal(sessionOn(p, reader(o), '2027-01-07'), null);
  assert.ok(p.byDate['2027-01-06'].session.missed);
  // A session caught up later is not counted as missed.
  const o2 = { 'do:2027-01-06': '2027-01-04' };
  assert.ok(!make(o2, '2027-01-06').byDate['2027-01-04'].session.missed);
});
test('swaps, removed holidays and short Fridays', () => {
  const p = make({ 'log:2027-01-05': { swap: { bss: 'legPress' } }, 'off:2027-01-08': { off: false }, 'set:shortFri': true });
  assert.ok(ids(p, '2027-01-05').includes('legPress')); assert.ok(!ids(p, '2027-01-05').includes('bss'));
  assert.equal(p.byDate['2027-01-08'].type, 'lift');
  assert.ok(p.byDate['2027-01-15'].session.exercises.every(e => e.sets === 2));
});
test('your own planned weight wins and later weeks build on it', () => {
  const p = make({ 'plan:2027-01-05': { squat: { w: 90 }, legCurl: { r: 8 } }, 'plan:2027-01-07': { trapbar: { w: 100 } } });
  const at = (d, id) => p.byDate[d].session.exercises.find(e => e.id === id);
  assert.deepEqual([at('2027-01-05', 'squat').w, at('2027-01-05', 'squat').r], [90, 5]);
  assert.deepEqual([at('2027-01-12', 'squat').w, at('2027-01-12', 'squat').r], [90, 6]);
  assert.equal(at('2027-01-14', 'trapbar').w, 100);
  assert.deepEqual([at('2027-01-05', 'legCurl').r, at('2027-01-19', 'legCurl').w], [8, 15]);
});
test('set boxes: ticks in any order, edits, and weight carrying down', () => {
  const p = make({ 'log:2027-01-05': { sets: { squat: [null, { w: 85, r: 5 }] }, edits: { squat: { 0: { w: 82.5 } }, legCurl: { 1: { w: 20, r: 9 } } }, rows: { squat: 4, bss: 1 } } }, '2027-01-05');
  const get = id => p.byDate['2027-01-05'].session.exercises.find(e => e.id === id), sq = get('squat'), lc = get('legCurl');
  assert.equal(sq.rows, 4); assert.equal(sq.done.length, 1); assert.ok(!isDone(sq)); assert.equal(get('bss').rows, 1);
  assert.deepEqual([0, 1, 2].map(i => setValue(sq, i)), [{ w: 82.5, r: 5 }, { w: 85, r: 5 }, { w: 85, r: 5 }]);
  assert.deepEqual([0, 1, 2].map(i => setValue(lc, i)), [{ w: 15, r: 10 }, { w: 20, r: 9 }, { w: 20, r: 10 }]);
  assert.equal(volume(p.byDate['2027-01-05'].session), 425);
});
test('previous sets come from the last time you did the lift', () => {
  const done = [{ w: 80, r: 7 }, { w: 80, r: 6 }], p = make({ 'log:2027-01-05': { sets: { squat: done } } }, '2027-01-12');
  assert.deepEqual(p.byDate['2027-01-12'].session.exercises[0].prev, done);
});
test('plates for each side of the bar', () => {
  assert.deepEqual(platesFor(82.5, 20, P.plates), { list: [25, 5, 1.25], left: 0 });
  assert.deepEqual(platesFor(20, 20, P.plates), { list: [], left: 0 });
  assert.deepEqual(platesFor(140, 20, P.plates).list, [25, 25, 10]);
  assert.equal(platesFor(83, 20, P.plates).left, 0.5);
  assert.ok(platesFor(15, 20, P.plates).left < 0);
});
test('a lift improves with more weight, or more reps at the same weight', () => {
  const s = (w, ...r) => r.map(r => ({ w, r })), g = (prev, done) => gain({ prev, done });
  assert.deepEqual(g(s(80, 8, 8, 8), s(82.5, 5, 5, 5)), { kg: 2.5 });
  assert.deepEqual(g(s(80, 7, 6, 6), s(80, 7, 7, 7)), { reps: 2 });
  assert.equal(g(s(80, 7, 7), s(80, 7, 7, 7)), null);
  assert.equal(g(s(80, 7), s(77.5, 12)), null);
  assert.equal(g([], s(80, 5)), null);
});
test('a three-day plan in lb, with its own exercise and a key lift in two sessions', () => {
  const full = (keys, A) => ({ short: 'Full', kind: 'full', keys, A }), own = setup({ start: '2027-01-04', goal: { date: '2027-01-31', name: 'End', short: 'End', message: 'Done' },
    week: ['Full 1', 'rest', 'Full 2', 'rest', 'Full 3', 'rest', 'rest'], weightUnit: 'lb',
    sessions: { 'Full 1': full(['squat', 'bench'], ['chestRow']), 'Full 2': full(['trapbar'], ['bench', 'plank']), 'Full 3': full(['squat'], ['pullup']) },
    exercises: { bench: { name: 'Bench press', group: 'chest', sets: 3, min: 5, max: 8, step: 5, start: 95, bar: 45 }, plank: { name: 'Plank', group: 'abs', sets: 2, min: 1, max: 3, step: 5, unit: 'bw' } } });
  assert.deepEqual([own.weeks, own.EX.squat.bar, own.EX.squat.step, own.EX.plank.start, own.EX.squat.start], [4, 45, 5, 0, null]);
  assert.deepEqual(platesFor(135, 45, own.plates), { list: [45], left: 0 });
  const p = make({}, '2027-01-06', own);
  // Monday was missed: its keys join Wednesday once each, even though bench was already there.
  assert.deepEqual(ids(p, '2027-01-06'), ['trapbar', 'squat', 'bench']);
  assert.equal(p.byDate['2027-01-05'].type, 'rest'); assert.equal(p.byDate['2027-01-31'].type, 'goal');
});
