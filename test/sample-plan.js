// The plan the tests use, so changing your own plan never breaks them.
export const SAMPLE = {
  start: '2027-01-04',
  goal: { date: '2027-03-11', name: 'Goal day', short: 'Goal', message: 'You made it' },
  week: ['Upper A', 'Lower A', 'Upper B', 'Lower B', 'Arms', 'mobility', 'run'],
  sessions: {
    'Upper A': { short: 'Upper', kind: 'upper', walk: 20, keys: ['pullup', 'incPress'], A: ['chestRow', 'pullover', 'machLat', 'abMachine'], B: ['tbar', 'saPulldown', 'leanLat', 'declineSit'] },
    'Lower A': { short: 'Lower', kind: 'lower', keys: ['squat'], A: ['bss', 'legCurl', 'standCalf', 'hangLeg'], B: ['legExt', 'backExt', 'lpCalf', 'captKnee'] },
    'Upper B': { short: 'Upper', kind: 'upper', walk: 20, keys: ['highPress', 'pulldown'], A: ['cableRow', 'lowHighFly', 'saCableLat', 'rearFly'], B: ['highRow', 'incFly', 'behindLat', 'facePull'] },
    'Lower B': { short: 'Lower', kind: 'lower', keys: ['trapbar'], A: ['hack', 'hipThrust', 'seatCalf', 'abWheel'], B: ['legPress', 'slRdl', 'slCalf', 'revCrunch'] },
    Arms: { short: 'Arms', canShorten: true, A: ['incDb', 'dbLat', 'pecRev', 'rope', 'incCurl', 'cableCrunch'] },
  },
  exercises: { incPress: { start: 30 }, squat: { start: 60 }, legCurl: { start: 15 } },
  deloadWeeks: [5], lightWeeks: [10], runMinutes: [30, 35, 40], steps: 8000, mobility: ['Wall slides, 10'],
  holidays: { '2027-01-08': 'Holiday', '2027-01-22': 'Holiday', '2027-02-02': 'Holiday' },
  waist: { days: ['2027-01-04', '2027-01-17'] },
};
