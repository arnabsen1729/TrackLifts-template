// Checks public/my-plan.js and says what to fix in plain words. Every deploy runs it, so a broken plan never goes live.
import { pathToFileURL } from 'node:url';
import { LIBRARY } from '../public/exercises.js';

const KNOWN = ['start', 'goal', 'week', 'sessions', 'exercises', 'deloadWeeks', 'lightWeeks', 'runMinutes', 'runTip', 'steps', 'holidays', 'mobility', 'waist', 'weightUnit', 'locale'];
const SESSION = ['short', 'kind', 'walk', 'canShorten', 'keys', 'A', 'B'], EXERCISE = ['name', 'group', 'sets', 'min', 'max', 'start', 'step', 'unit', 'note', 'bar'];
const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const date = d => typeof d === 'string' && /^\d{4}-\d\d-\d\d$/.test(d) && !Number.isNaN(Date.parse(d)) && new Date(d).toISOString().startsWith(d);
const text = v => typeof v === 'string' && v.trim() !== '';
const whole = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
const number = (v, lo, hi) => Number.isFinite(v) && v >= lo && v <= hi;
const obj = v => v && typeof v === 'object' && !Array.isArray(v);

export function check(p) {
  const out = [], need = (ok, say) => { if (!ok) out.push(say); return !!ok; };
  const keys = (o, known, where) => Object.keys(o).forEach(k => need(known.includes(k), `${where}: "${k}" isn't a setting. Use one of: ${known.join(', ')}.`));
  keys(p, KNOWN, 'Plan');
  const goal = obj(p.goal) ? p.goal : {};
  const started = need(date(p.start), 'start: use a real date like 2027-01-04.') && need(new Date(p.start).getUTCDay() === 1, `start: ${p.start} isn't a Monday.`);
  const ends = need(date(goal.date), 'goal.date: use a real date like 2027-02-28.');
  for (const k of ['name', 'short', 'message']) need(text(goal[k]), `goal.${k}: add some text.`);
  const weeks = started && ends ? Math.floor((Date.parse(goal.date) - Date.parse(p.start)) / 6048e5) + 1 : 0;
  if (started && ends) need(goal.date > p.start && weeks <= 53, 'goal.date: must be after start, and within a year of it.');
  const inPlan = d => date(d) && (!weeks || (d >= p.start && d <= goal.date));

  const ex = { ...LIBRARY };
  for (const [id, o] of Object.entries(p.exercises || {})) {
    const at = `exercises.${id}`;
    if (!need(/^[A-Za-z]\w*$/.test(id), `${at}: use only letters and numbers in the id.`) || !need(obj(o), `${at}: write it as { start: 40 }.`)) continue;
    keys(o, EXERCISE, at);
    const e = ex[id] = { unit: 'kg', ...LIBRARY[id], ...o };
    need(text(e.name) && text(e.group), `${at}: isn't in the library, so it needs a name and a group.`);
    need(whole(e.sets, 1, 12), `${at}.sets: use a whole number from 1 to 12.`);
    need(whole(e.min, 1, 100) && whole(e.max, e.min, 100), `${at}: min and max reps must be whole numbers from 1 to 100, with min no higher than max.`);
    need(number(e.step, 0.1, 100), `${at}.step: use the smallest weight jump, such as 2.5.`);
    need(e.start == null || number(e.start, 0, 1100), `${at}.start: use a weight, or leave it out.`);
    need(e.bar === undefined || number(e.bar, 0, 130), `${at}.bar: use the empty bar's weight.`);
    need(['kg', 'side', 'bw'].includes(e.unit), `${at}.unit: use 'kg' (also for lb), 'side' or 'bw'.`);
    need(e.note === undefined || typeof e.note === 'string', `${at}.note: use text.`);
  }

  const sessions = obj(p.sessions) ? p.sessions : {}, names = Object.keys(sessions);
  for (const [name, s] of Object.entries(sessions)) {
    const at = `sessions "${name}"`;
    if (!need(obj(s), `${at}: write it as { short, keys, A }.`)) continue;
    keys(s, SESSION, at);
    need(!['run', 'rest', 'mobility'].includes(name), `${at}: that name is taken by a day type.`);
    need(text(s.short) && s.short.length <= 8, `${at}: add a short name of up to 8 letters for the calendar.`);
    need(s.kind === undefined || text(s.kind), `${at}.kind: use text, such as 'upper'.`);
    need(s.walk === undefined || whole(s.walk, 0, 240), `${at}.walk: use minutes.`);
    if (!need(['keys', 'A', 'B'].every(k => s[k] === undefined || Array.isArray(s[k])), `${at}: keys, A and B must be lists of exercise ids.`)) continue;
    for (const v of s.B ? ['A', 'B'] : ['A']) {
      const list = [...s.keys || [], ...s[v] || []];
      need(list.length, `${at}: has no exercises in week ${v}.`);
      for (const id of new Set(list)) {
        need(Object.hasOwn(ex, id), `${at}: "${id}" isn't in the library. Check its spelling or add it under exercises.`);
        need(list.filter(q => q === id).length === 1, `${at}: "${id}" appears twice in week ${v}.`);
      }
    }
  }
  if (need(Array.isArray(p.week) && p.week.length === 7, 'week: list seven days, Monday to Sunday.')) {
    p.week.forEach((n, i) => need(['run', 'rest', 'mobility'].includes(n) || Object.hasOwn(sessions, n), `week, ${DAYS[i]}: "${n}" isn't a session, 'run', 'mobility' or 'rest'.`));
    need(p.week.some(n => names.includes(n)), 'week: include at least one session.');
    if (p.week.includes('run')) need(p.runMinutes?.length, 'runMinutes: add minutes for your runs, week by week.');
    if (p.week.includes('mobility')) need(p.mobility?.length, 'mobility: list the exercises for your mobility day.');
  }
  const list = (k, ok, say) => p[k] !== undefined && need(Array.isArray(p[k]) && p[k].every(ok), `${k}: ${say}`);
  list('runMinutes', m => whole(m, 1, 600), 'use a list of minutes, such as [30, 35].');
  list('mobility', text, 'use a list of texts.');
  for (const k of ['deloadWeeks', 'lightWeeks']) list(k, w => whole(w, 1, weeks || 53), `use week numbers from 1 to ${weeks || 53}.`);
  need(!(p.deloadWeeks || []).some?.(w => p.lightWeeks?.includes?.(w)), 'deloadWeeks and lightWeeks: a week can only be in one of them.');
  need(p.steps === undefined || whole(p.steps, 0, 100000), 'steps: use a daily goal, or 0 for none.');
  need(p.runTip === undefined || typeof p.runTip === 'string', 'runTip: use text.');
  for (const [d, n] of Object.entries(p.holidays || {})) need(inPlan(d) && text(n), `holidays "${d}": use a date inside the plan and a name.`);
  if (p.waist) {
    const w = p.waist, days = Array.isArray(w.days) ? w.days : [];
    keys(w, ['days', 'review', 'ifSame', 'ifDown'], 'waist');
    need(days.length && days.every(inPlan) && days.every((d, i) => !i || d > days[i - 1]), 'waist.days: list dates inside the plan, in order.');
    if (w.review) need(inPlan(w.review) && days.length > 1 && text(w.ifSame) && text(w.ifDown), 'waist.review: needs a date inside the plan, two or more waist days, ifSame and ifDown.');
  }
  need(['kg', 'lb', undefined].includes(p.weightUnit), "weightUnit: use 'kg' or 'lb'.");
  try { (1).toLocaleString(p.locale); } catch { out.push("locale: use a code like 'en-GB', or leave it out."); }
  return out;
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const { PLAN } = await import('../public/my-plan.js'), problems = check(PLAN);
  if (problems.length) { console.error(`public/my-plan.js needs ${problems.length === 1 ? 'a fix' : `${problems.length} fixes`}:\n- ${problems.join('\n- ')}`); process.exit(1); }
  console.log('Your plan is ready.');
}
