import test from 'node:test';
import assert from 'node:assert/strict';
import { check } from '../scripts/check.mjs';
import { SAMPLE } from './sample-plan.js';
const bad = o => check({ ...SAMPLE, ...o }).join('\n');
test('a good plan passes', () => assert.deepEqual(check(SAMPLE), []));
test('mistakes are named', () => {
  assert.match(bad({ start: '2027-01-05' }), /isn't a Monday/);
  assert.match(bad({ goal: { ...SAMPLE.goal, date: '2027-02-30' } }), /goal\.date/);
  assert.match(bad({ week: [...SAMPLE.week.slice(0, 6), 'Legs'] }), /Sunday: "Legs"/);
  assert.match(bad({ sessions: { ...SAMPLE.sessions, Arms: { short: 'Arms', A: ['curls'] } } }), /"curls" isn't in the library/);
  assert.match(bad({ exercises: { curls: { start: 10 } } }), /needs a name/);
  assert.match(bad({ exercises: { squat: { min: 10 } } }), /min no higher than max/);
  assert.match(bad({ deload: [4] }), /"deload" isn't a setting/);
  assert.match(bad({ deloadWeeks: [11] }), /1 to 10/);
  assert.match(bad({ holidays: { '2026-01-01': 'Past' } }), /inside the plan/);
});
test('an empty or half-written plan is explained, not a crash', () => {
  for (const p of [{}, { week: 'Monday', sessions: { A: null, B: { keys: 'squat' } }, waist: {}, deloadWeeks: 5, lightWeeks: 5, exercises: { squat: null } }]) assert.ok(check(p).length > 3);
});
