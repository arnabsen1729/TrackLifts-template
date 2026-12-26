# Plan settings

Everything is in `public/my-plan.js`. Run `npm run check` after a change.

| Setting | What it does |
| --- | --- |
| `start` | The first day. It must be a Monday. |
| `goal` | `date` is the last day, with no training on it. `name` and `short` (up to about 8 letters) label it in the calendar, and `message` is what you see that day. |
| `week` | Seven entries, Monday to Sunday: a session's name, `'run'`, `'mobility'` or `'rest'`. |
| `sessions` | Your workouts, by name. See below. |
| `exercises` | Starting weights, changes to library exercises, and your own exercises. See below. |
| `deloadWeeks` | Week numbers with the same weights and fewer sets, such as `[5]`. |
| `lightWeeks` | Week numbers with 10% lower weights and two sets, such as `[10]`. |
| `runMinutes` | Run length for each week. The last number repeats. |
| `runTip` | A line shown on run days. |
| `steps` | Daily step goal, or `0` for none. |
| `holidays` | Days off, such as `{ '2027-01-26': 'Republic Day' }`. You can also add them in the app. |
| `mobility` | The exercises shown on mobility days, as a list of texts. |
| `waist` | Optional. `days` lists when to measure. With `review`, `ifSame` and `ifDown`, the app compares your waist on that date and shows one of the two messages. |
| `weightUnit` | `'kg'` or `'lb'`. Distances are in km and waist in cm. |
| `locale` | How large numbers are written, such as `'en-GB'` or `'en-IN'`. |

`start`, `goal`, `week` and `sessions` are required.

## Sessions

```js
'Upper': { short: 'Upper', kind: 'upper', walk: 20, keys: ['bench', 'pullup'], A: ['cableRow', 'dbLat'], B: ['dbRow', 'facePull'] },
```

- `short`: up to 8 letters, for the calendar.
- `keys`: your main lifts, trained every time.
- `A` and `B`: the other exercises, alternating by week. Without `B`, every week uses `A`.
- `kind`: if you miss a session, its `keys` move to the next session with the same kind, in place of that day's last exercises. Leave it out to let missed sessions go.
- `walk`: minutes of incline walking afterwards.
- `canShorten: true`: Settings offers to cut this session to two sets of each exercise.

## Exercises

Ids such as `squat` come from [`public/exercises.js`](../public/exercises.js). List only what you want to change:

```js
exercises: {
  squat: { start: 60 },
  legPress: { start: 100, max: 15, note: 'Feet high on the plate.' },
  sledPush: { name: 'Sled push', group: 'quads', sets: 3, min: 5, max: 10, step: 5 },
},
```

- `start`: the first weight. Leave it out and the first set you log decides it.
- `sets`, `min`, `max`: sets, and the rep range. When every set reaches `max`, the weight goes up by `step` and reps go back to `min`.
- `unit`: `'kg'` for the total weight (also in an lb plan), `'side'` for the weight in each hand or on each side, `'bw'` for bodyweight, where the weight is what you add.
- `bar`: the empty bar's weight, only for lifts with plates on both sides. It draws the loaded bar.
- `group`: swaps are offered within a group. The library uses `back`, `chest`, `delts`, `rear`, `biceps`, `triceps`, `quads`, `hinge`, `hams`, `calves` and `abs`.
- `note`: a form cue.

A new exercise needs `name`, `group`, `sets`, `min`, `max` and `step`.

In an lb plan, library steps double (2.5 becomes 5) and bars are 45. Write your own weights in lb.
