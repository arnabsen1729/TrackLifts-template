// Your whole plan. Change this file and nothing else, then run `npm run check`.
// This is an example: three full-body days a week for eight weeks. docs/plan.md explains every setting.
export const PLAN = {
  start: '2027-01-04', // a Monday
  goal: { date: '2027-02-28', name: 'Goal day', short: 'Goal', message: 'You made it' },

  // Monday to Sunday: a session's name, 'run', 'mobility' or 'rest'.
  week: ['Full body 1', 'rest', 'Full body 2', 'rest', 'Full body 3', 'run', 'rest'],

  // keys are trained every time. A and B alternate by week.
  sessions: {
    'Full body 1': { short: 'Full 1', kind: 'full', keys: ['squat', 'bench'], A: ['cableRow', 'legCurl', 'hangLeg'], B: ['dbRow', 'backExt', 'cableCrunch'] },
    'Full body 2': { short: 'Full 2', kind: 'full', keys: ['deadlift', 'ohp'], A: ['pulldown', 'lunge', 'dbCurl'], B: ['chinup', 'legPress', 'incCurl'] },
    'Full body 3': { short: 'Full 3', kind: 'full', keys: ['pullup'], A: ['goblet', 'dbBench', 'rope', 'standCalf'], B: ['legPress', 'incDb', 'ohTri', 'seatCalf'] },
  },

  // Starting weights and other changes to the library. Without a start, the first set you log decides the weight.
  exercises: {
    squat: { start: 40 },
    bench: { start: 30 },
  },

  deloadWeeks: [5], // same weights, fewer sets
  lightWeeks: [], // lower weights, two sets each
  runMinutes: [20, 20, 25, 25, 20, 30, 30, 30], // week by week
  steps: 8000, // 0 for none
  holidays: {},
  weightUnit: 'kg', // or 'lb'
  locale: 'en-GB', // how large numbers are written
};
