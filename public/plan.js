// The whole schedule is worked out from the plan, the date and your logs, so it is never stored.
import { LIBRARY } from './exercises.js';
import { PLAN } from './my-plan.js';

const ms = d => Date.parse(d + 'T00:00:00Z');
export const addDays = (d, n) => new Date(ms(d) + n * 864e5).toISOString().slice(0, 10);
export const dayDiff = (a, b) => Math.round((ms(b) - ms(a)) / 864e5);
export const localDate = (t = new Date()) =>
  `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;

/** Fills in a plan's defaults and applies its changes to the exercise library. */
export function setup(p) {
  const lb = p.weightUnit === 'lb', EX = {};
  for (const id of new Set([...Object.keys(LIBRARY), ...Object.keys(p.exercises || {})])) {
    const l = LIBRARY[id], base = l && lb ? { ...l, step: l.step * 2, bar: l.bar && 45 } : l;
    const ex = { unit: 'kg', note: '', bar: 0, ...base, ...p.exercises?.[id] };
    EX[id] = { ...ex, start: ex.start ?? (ex.unit === 'bw' ? 0 : null) };
  }
  const sessions = Object.fromEntries(Object.entries(p.sessions).map(([name, s]) => [name, { name, keys: [], A: [], walk: 0, ...s, B: s.B || s.A || [] }]));
  return { deloadWeeks: [], lightWeeks: [], runMinutes: [], steps: 0, holidays: {}, mobility: [], waist: null, weightUnit: 'kg', ...p,
    EX, sessions, keys: [...new Set(p.week.flatMap(n => sessions[n]?.keys || []))], weeks: Math.floor(dayDiff(p.start, p.goal.date) / 7) + 1,
    plates: lb ? [45, 35, 25, 10, 5, 2.5] : [25, 20, 15, 10, 5, 2.5, 1.25] };
}
export const MINE = setup(PLAN);

export const phaseOf = (w, p = MINE) => p.deloadWeeks.includes(w) ? 'Deload' : p.lightWeeks.includes(w) ? 'Light week' : 'Build';
const round = (v, step) => Math.round(v / step) * step;

function setsFor(ex, phase, { short, carried }) {
  let n = carried ? 2 : ex.sets;
  if (short) n = Math.min(n, 2);
  return phase === 'Deload' ? Math.max(1, Math.round(n * 0.6)) : phase === 'Light week' ? Math.min(n, 2) : n;
}

// Double progression: add reps until every set reaches the top of the range, then add weight.
export function advance(ex, st, sets, planned, gain) {
  const w = Math.max(...sets.map(s => s.w)), work = sets.filter(s => s.w === w), reps = work.map(s => s.r);
  const low = Math.min(...reps);
  if (sets.length < planned) return { w, r: Math.max(ex.min, Math.min(low, ex.max)) };
  if (work.length === sets.length && low >= ex.max) return { w: w + ex.step, r: ex.min };
  if (Math.max(...reps) < ex.min) return { w: Math.max(0, w - ex.step), r: ex.min };
  return { w, r: low < ex.min ? ex.min : Math.min(ex.max, low + gain) };
}

/** Every day from the start to the goal date. get(key) reads a stored record. */
export function buildPlan(get, today, p = MINE) {
  const { EX, start: START, goal: { date: END } } = p;
  const state = {}, days = [], byDate = {}, owed = {}, last = {};
  const st = id => state[id] ??= { w: EX[id].start, r: EX[id].min };
  const shortFri = !!get('set:shortFri');

  // "Train this today" moves a session to another date.
  const movedTo = {};
  for (let i = 0, d = START; d < END; d = addDays(START, ++i)) {
    const src = get('do:' + d);
    if (src) movedTo[src] = d;
  }

  for (let i = 0; i <= dayDiff(START, END); i++) {
    const date = addDays(START, i), week = Math.floor(i / 7) + 1, slot = p.week[i % 7], phase = phaseOf(week, p), light = phase === 'Light week';
    const custom = get('off:' + date);
    const holiday = date === END ? null : custom ? (custom.off ? custom.label || 'Holiday' : null) : p.holidays[date] || null;
    const day = { date, week, holiday, phase, version: week % 2 ? 'A' : 'B', steps: p.steps,
      waist: !!p.waist?.days.includes(date), walk: 0, run: 0, session: null, mobility: false };
    days.push(day); byDate[date] = day;
    if (date === END) { day.type = 'goal'; continue; }
    if (slot === 'run') { day.type = holiday ? 'holiday' : 'run'; day.run = holiday ? 0 : p.runMinutes[week - 1] ?? p.runMinutes.at(-1); continue; }
    if (slot === 'rest' || slot === 'mobility') { day.type = holiday ? 'holiday' : 'rest'; day.mobility = slot === 'mobility' && !holiday; continue; }

    const tpl = p.sessions[slot], log = get('log:' + date) || {}, planned = get('plan:' + date) || {}, sets = {};
    // Sets are stored by row, with null for a row that isn't ticked yet.
    for (const id in log.sets) sets[id] = log.sets[id].filter(Boolean);
    const on = movedTo[date] || date, logged = Object.values(sets).some(a => a.length);
    const off = holiday && !movedTo[date];
    const displaced = !!get('do:' + date) && get('do:' + date) !== date && !movedTo[date];
    const missed = !logged && (off || on < today || (displaced && date <= today));
    day.type = off ? 'holiday' : 'lift';

    // A missed key lift joins the next session of the same kind, in place of its last exercises.
    const carried = (owed[tpl.kind] || []).filter(id => !tpl.keys.includes(id));
    const extra = tpl[day.version].filter(id => !carried.includes(id));
    let list = [...tpl.keys, ...carried, ...extra.slice(0, Math.max(0, tpl[day.version].length - carried.length))];
    list = list.map(id => EX[log.swap?.[id]] ? { id: log.swap[id], from: id } : { id });
    for (const id in sets) if (sets[id].length && EX[id] && !list.some(e => e.id === id)) list.push({ id });

    const exercises = list.map(({ id, from }) => {
      const ex = EX[id], s = st(id), isCarried = carried.includes(from || id), n = setsFor(ex, phase, { short: shortFri && tpl.canShorten, carried: isCarried });
      let w = s.w !== null && light && ex.unit !== 'bw' ? round(s.w * 0.9, ex.step) : s.w, r = s.r;
      // Your own planned numbers win, and later weeks build on them.
      const own = planned[id];
      if (own) { w = own.w ?? w; r = own.r ?? r; if (!light) state[id] = { w, r }; }
      const slots = log.sets?.[id] || [];
      return { id, from, ...ex, key: tpl.keys.includes(id) || isCarried, carried: isCarried, sets: n, w, r, done: sets[id] || [], skipped: !!log.skip?.[id],
        slots, rows: Math.max(log.rows?.[id] ?? n, slots.length, 1), edits: log.edits?.[id] || {}, prev: last[id] || [] };
    });
    for (const e of exercises) {
      const gain = tpl.keys.includes(e.id) ? 1 : 2, s = st(e.id);
      if (e.done.length) {
        if (s.w === null || phase === 'Build') state[e.id] = advance(EX[e.id], s, e.done, e.sets, gain);
      } else if (!missed && !logged && !e.skipped && on >= today && s.w !== null && phase === 'Build') {
        // Not done yet: assume it goes to plan, so later weeks show a realistic weight.
        state[e.id] = s.r < e.min ? { w: s.w, r: e.min } : advance(EX[e.id], s, Array.from({ length: e.sets }, () => ({ w: s.w, r: s.r })), e.sets, gain);
      }
      if (e.done.length) last[e.id] = e.done;
    }
    if (tpl.kind) owed[tpl.kind] = missed ? tpl.keys : [];
    day.session = { date, name: tpl.name, kind: tpl.kind, walk: tpl.walk, exercises, logged, missed, on, off };
    if (!off) day.walk = tpl.walk;
  }
  return { days, byDate, movedTo };
}

/** The session to train on a date, allowing for moved sessions. */
export function sessionOn(plan, get, date) {
  const src = get('do:' + date);
  if (src && plan.byDate[src]) return plan.byDate[src].session;
  const s = plan.byDate[date]?.session;
  return s && !s.off && s.on === date ? s : null;
}

export const rir = (ex, phase) => phase !== 'Build' ? '3 or more' : ex.key ? '2' : ['delts', 'rear', 'biceps', 'triceps'].includes(ex.group) ? '0 to 1' : '1 to 2';

/** Estimated one-rep max for charts; bodyweight lifts are charted by reps. */
export const strength = sets => Math.max(...sets.map(s => s.w * (1 + s.r / 30)));

/** What the boxes for one set show: the logged set, else your edit, else the row above's weight, else the plan. */
export function setValue(e, i) {
  if (e.slots[i]) return e.slots[i];
  let w;
  for (let j = i; j >= 0 && w === undefined; j--) w = e.slots[j]?.w ?? e.edits[j]?.w;
  return { w: w ?? e.w, r: e.edits[i]?.r ?? e.r };
}
export const isDone = e => e.skipped || e.done.length >= e.rows;
export const volume = s => s.exercises.reduce((a, e) => a + e.done.reduce((b, q) => b + q.w * q.r * (e.unit === 'side' ? 2 : 1), 0), 0);

/** Plates for each side of a bar, heaviest first. left is what the plates can't make up; it is negative below the bar's own weight. */
export function platesFor(w, bar, plates = MINE.plates) {
  const list = []; let left = (w - bar) / 2;
  for (const p of plates) while (left >= p) { list.push(p); left -= p; }
  return { list, left: left * 2 };
}
/** How a lift beat last time: a heavier top weight, or more reps at the same one over the same number of sets. */
export function gain({ done, prev }) {
  if (!done.length || !prev.length) return null;
  const top = a => Math.max(...a.map(s => s.w)), kg = top(done) - top(prev);
  if (kg) return kg > 0 ? { kg } : null;
  const at = a => a.filter(s => s.w === top(a)), n = Math.min(at(done).length, at(prev).length);
  const sum = a => at(a).slice(0, n).reduce((t, s) => t + s.r, 0), reps = sum(done) - sum(prev);
  return reps > 0 ? { reps } : null;
}
