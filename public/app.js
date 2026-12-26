import { MINE, buildPlan, sessionOn, localDate, addDays, dayDiff, rir, strength, setValue, isDone, volume, platesFor, gain } from './plan.js';
import * as db from './store.js';
import { chart } from './charts.js';

const { EX, start: START, goal, weeks: WEEKS, steps: STEPS, keys: KEYS, waist: WAIST, weightUnit: U } = MINE, END = goal.date;
const lb = U === 'lb', MAX_W = lb ? 1100 : 500;
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt()};`);
const fmtDate = (d, o = { weekday: 'long', day: 'numeric', month: 'long' }) => new Date(d + 'T12:00:00').toLocaleDateString('en-GB', o);
const short = d => fmtDate(d, { day: 'numeric', month: 'short' });
const num = v => +(+v).toFixed(2), big = n => n.toLocaleString(MINE.locale), endDay = fmtDate(END, { day: 'numeric', month: 'long' });
const kg = (ex, w) => w === null ? 'Find your weight' : ex.unit === 'bw' ? (w ? `Bodyweight + ${num(w)} ${U}` : 'Bodyweight') : `${num(w)} ${U}${ex.unit === 'side' ? ' per side' : ''}`;
const setText = (ex, s) => ex.unit === 'bw' ? (s.w ? `+${num(s.w)} × ${s.r}` : `${s.r} reps`) : `${num(s.w)} × ${s.r}`;

// "82.5 × 7, 7, 7", naming the weight again only when it changes.
const setsText = (ex, sets) => ex.unit === 'bw' && sets.every(q => !q.w) ? `${sets.map(q => q.r).join(', ')} reps`
  : sets.map((q, i) => i && q.w === sets[i - 1].w ? q.r : ex.unit === 'bw' ? `+${num(q.w)} × ${q.r}` : setText(ex, q)).join(', ');

// cur: a lift you chose to do out of order. finish: 1 when the finish screen is about to open, 2 while it is open.
const [tab0, lift0] = location.hash.slice(1).split('/');
const ui = { tab: ['plan', 'progress', 'settings'].includes(tab0) ? tab0 : 'today', date: null, sheet: null, menu: null, lift: lift0 || null, cur: null, finish: 0, draft: {} };
let plan, today;
const day = d => db.get('day:' + d) || {};
const saveDay = (d, o) => db.set('day:' + d, { ...day(d), ...o });
const log = d => db.get('log:' + d) || {};

const ICON = {
  today: '<path d="M3 12h18M6.5 7v10M17.5 7v10M3.8 9.5v5M20.2 9.5v5"/>', plan: '<rect x="3.5" y="5" width="17" height="15.5" rx="2"/><path d="M3.5 10h17M8 2.8V6M16 2.8V6"/>',
  progress: '<path d="M4 20V10M10 20V4M16 20v-7M21 20H3"/>', settings: '<path d="M4 7h9M18.5 7H20M4 17h2.500M12 17h8"/><circle cx="15.7" cy="7" r="2.6"/><circle cx="9.2" cy="17" r="2.6"/>',
  go: '<path d="M9 5l7 7-7 7"/>', tick: '<path d="M5 12.500l4.7 4.700L19.5 7.3"/>', more: '<path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="3.5"/>',
};
const icon = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${ICON[n]}</svg>`;
const head = (title, sub = '', back = '', photo = '') => `<header class="head${photo ? ' pic' : ''}">${photo ? `<img class="photo" src="img/${photo}.webp" alt="">` : ''}<div class="wrap">${back}<h1>${esc(title)}</h1>${sub ? `<p>${sub}</p>` : ''}</div></header>`;
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// A big number. Each digit is a 0 to 9 strip, so a change can roll into place. `key` says what the number is.
const hero = (key, v, unit, cls = '') => `<p class="hero ${cls}" data-k="${key}" data-v="${v}"><span class="vh">${v}</span><span class="digits" aria-hidden="true">${[...String(v)].map(c => c >= '0' && c <= '9' ? `<span><b style="transform:translateY(-${c}lh)">0\n1\n2\n3\n4\n5\n6\n7\n8\n9</b></span>` : `<span>${c}</span>`).join('')}</span><small>${unit}</small></p>`;
const heroes = () => Object.fromEntries([...document.querySelectorAll('.hero')].map(h => [h.dataset.k, h.dataset.v]));
function roll(old) {
  if (still()) return;
  for (const h of document.querySelectorAll('.hero')) {
    const was = old[h.dataset.k], now = h.dataset.v; if (was === undefined || was === now) continue;
    // Line digits up from the right, so 97.5 to 100 rolls sensibly.
    [...h.querySelector('.digits').children].forEach((el, i, all) => { const b = el.firstElementChild, c = +was[was.length - all.length + i] || 0;
      if (b) b.animate([{ transform: `translateY(-${c}lh)` }, { transform: b.style.transform }], { duration: 280, delay: i * 20, easing: 'cubic-bezier(.2, 0, 0, 1)', fill: 'backwards' }); });
  }
}

/* Today */
// The days whose session can be shortened, such as "Fridays".
const SHORT_DAY = MINE.week.flatMap((n, i) => MINE.sessions[n]?.canShorten ? [`${fmtDate(addDays(START, i), { weekday: 'long' })}s`] : []).join(' and ');
const USES_TRAPBAR = Object.values(MINE.sessions).some(s => [...s.keys, ...s.A, ...s.B].includes('trapbar'));
const KEYED = s => s?.kind && MINE.sessions[s.name].keys.length;
const barOf = e => e.id === 'trapbar' ? db.get('set:trapbar') ?? e.bar : e.bar;
// One end of the real bar, loaded for the next set. Sizes are [width, height] and follow the plates in a gym.
const PLATE = lb ? { 45: [50, 190], 35: [46, 172], 25: [42, 150], 10: [38, 128], 5: [34, 100], 2.5: [32, 78] } : { 25: [50, 190], 20: [46, 172], 15: [42, 150], 10: [38, 128], 5: [34, 100], 2.5: [32, 78], 1.25: [32, 60] };
function loadedBar(e, w) {
  const bar = barOf(e), { list, left } = platesFor(w || 0, bar), fit = Math.min(1, 236 / list.reduce((a, p) => a + PLATE[p][0] + 3, 0));
  let x = 112;
  const discs = list.map(p => { const [pw, h] = PLATE[p], q = pw * fit, at = x; x += q + 3 * fit;
    return `<g><rect x="${at}" y="${100 - h / 2}" width="${q}" height="${h}" rx="${5 * fit}"/><text x="${at + q / 2}" y="${100 + (p < 5 ? 6 : 9) * fit}" font-size="${(p < 5 ? 18 : 27) * fit}">${p}</text></g>`; }).join('');
  const say = !w || left < 0 && !list.length ? `Empty bar is ${num(bar)} ${U}` : `${list.length ? 'Each side' : 'Empty bar'}, ${num(bar)} ${U} bar` + (left ? `. ${num(left)} ${U} short of ${num(w)}` : '');
  return `<svg viewBox="0 0 393 200" preserveAspectRatio="xMinYMid meet" role="img" aria-label="${list.length ? `Load ${list.join(' + ')} ${U} on each side` : 'No plates'}" data-p="${list}"><defs><pattern id="knurl" width="7" height="7" patternUnits="userSpaceOnUse"><path d="M0 0l7 7M7 0L0 7"/></pattern></defs>
    <rect class="steel" x="-10" y="92" width="110" height="16"/><rect fill="url(#knurl)" x="-10" y="92" width="86" height="16"/><rect class="steel" x="110" y="88" width="258" height="24" rx="3"/><rect class="steel" x="96" y="78" width="13" height="44" rx="3"/>${discs}</svg><p class="small">${say}</p>`;
}
const loaded = () => $('.load svg')?.dataset.p;
// Plates that weren't on the bar before slide on from its end.
function slide(old) {
  const now = loaded(); if (now === undefined || now === old || still()) return;
  const a = now.split(','), b = (old ?? '').split(','); let k = 0; while (k < a.length && a[k] === b[k]) k++;
  [...document.querySelectorAll('.load g')].slice(k).forEach((g, i) => g.animate([{ transform: 'translateX(120px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 280, delay: i * 60, easing: 'cubic-bezier(.2, 0, 0, 1)', fill: 'backwards' }));
}

const unitHead = e => e.unit === 'bw' ? `+ ${U}` : e.unit === 'side' ? `${U} / side` : U;
const show = v => v === null || v === undefined ? '' : num(v);
const nextOf = e => [...Array(e.rows).keys()].find(k => !e.slots[k]);
const currentOf = s => s.exercises.find(e => e.id === ui.cur && !isDone(e)) || s.exercises.find(e => !isDone(e));
const tipsFor = e => [e.carried && 'Moved here from a session you missed.', e.note].filter(Boolean).join(' ');
const findIt = e => e.w === null && !e.done.length ? `<p class="small tipline">Start light. Add weight until ${e.min} reps leaves you about 2 more.</p>` : '';
const aim = (e, phase) => `${e.min === e.max ? e.min : `${e.min} to ${e.max}`} reps, stop ${rir(e, phase)} short`;
// The lift you are on fills the screen. Its weight and reps appear once, large, and are the boxes you edit.
function current(e, phase) {
  const i = nextOf(e), v = setValue(e, i), st = num(e.step);
  const sets = [...Array(e.rows).keys()].map(k => { const q = e.slots[k];
    return `<button class="${q ? 'on' : k === i ? 'next' : ''}" data-a="menu" data-x="${e.id}" aria-label="Set ${k + 1}, ${q ? `${setText(e, q)}, done` : k === i ? 'next' : 'to do'}. Edit sets">${q ? q.w === v.w ? q.r : setText(e, q) : ''}</button>`; }).join('');
  const box = (f, val, unit, label) => `<label><input data-f="${f}" style="--len:${Math.max(2, show(val).toString().length)}" inputmode="${f === 'w' ? 'decimal' : 'numeric'}" autocomplete="off" value="${show(val)}" placeholder="–" aria-label="${esc(e.name)}, set ${i + 1}, ${label}"><span>${unit}</span></label>`;
  const nudge = (f, by, t, say) => `<button id="n${f}${by}" aria-label="${say}" data-a="nudge" data-x="${e.id}" data-i="${i}" data-f="${f}" data-by="${by}">${t}</button>`;
  return `<section class="focus${barOf(e) ? '' : ' nobar'}"><div class="title"><h2>${esc(e.name)}</h2><button class="more" data-a="menu" data-x="${e.id}" aria-label="Edit sets, swap or skip ${esc(e.name)}">${icon('more')}</button></div>
    <p class="muted">${aim(e, phase)}${e.prev.length ? `<br>Last time ${setsText(e, e.prev)}` : ''}</p>${findIt(e)}
    <div class="load">${barOf(e) ? loadedBar(e, v.w) : ''}</div>
    <div class="marks">${sets}</div>
    <div class="dock" data-x="${e.id}" data-i="${i}"><div class="nums">${box('w', v.w, e.unit === 'bw' ? `${U} added` : e.unit === 'side' ? `${U} per side` : U, e.unit === 'bw' ? `added weight in ${U}` : `weight in ${U}`)}${box('r', v.r, 'reps', 'reps')}</div>
      <div class="nums nudge"><div>${nudge('w', -1, `−${st}`, `${st} ${U} less`)}${nudge('w', 1, `+${st}`, `${st} ${U} more`)}</div><div>${nudge('r', -1, '−1', '1 rep fewer')}${nudge('r', 1, '+1', '1 rep more')}</div></div>
      <button class="go" id="log" data-a="log">Log set</button></div></section>`;
}
// Every other lift is one line. Tapping it opens its boxes.
const liftRow = e => `<li><button data-a="menu" data-x="${e.id}"><b>${esc(e.name)}</b><span>${isDone(e) ? e.done.length ? setsText(e, e.done) : 'Skipped' : e.done.length ? `${e.done.length} of ${e.rows} sets done` : `${e.rows} × ${e.r}, ${kg(e, e.w)}`}</span>${icon('go')}</button></li>`;
const liftList = (title, l) => l.length ? `<h2>${title}</h2><ul class="lifts">${l.map(liftRow).join('')}</ul>` : '';
function setTable(e) {
  return `<table class="sets"><colgroup><col class="c1"><col class="c2"><col><col><col class="c5"></colgroup><thead><tr><th>Set</th><th>Last time</th><th>${unitHead(e)}</th><th>Reps</th><th><span class="vh">Done</span></th></tr></thead><tbody>${[...Array(e.rows).keys()].map(k => {
    const on = !!e.slots[k], v = setValue(e, k), p = e.prev[k];
    return `<tr class="${on ? 'on' : ''}" data-x="${e.id}" data-i="${k}"><td>${k + 1}</td><td class="was">${p ? setText(e, p) : '–'}</td>
      <td><input data-f="w" inputmode="decimal" autocomplete="off" value="${show(v.w)}" placeholder="${U}" aria-label="${esc(e.name)}, set ${k + 1}, ${e.unit === 'bw' ? 'added weight' : 'weight'} in ${U}"></td>
      <td><input data-f="r" inputmode="numeric" autocomplete="off" value="${show(v.r)}" placeholder="reps" aria-label="${esc(e.name)}, set ${k + 1}, reps"></td>
      <td><button class="tick" id="t${k}" data-a="tick" aria-pressed="${on}" aria-label="Set ${k + 1} done">${icon('tick')}</button></td></tr>`;
  }).join('')}</tbody></table>`;
}
const allDone = s => !!s?.logged && s.exercises.every(isDone);
function finishView(s, d) {
  const kgs = Math.round(volume(s)), sets = s.exercises.reduce((a, e) => a + e.done.length, 0), left = dayDiff(d, END);
  const up = s.exercises.map(e => [e, gain(e)]).filter(x => x[1]);
  const how = g => g.kg ? `${num(g.kg)} ${U} heavier` : `${g.reps} more ${g.reps === 1 ? 'rep' : 'reps'}`;
  return `<section class="finish"><img src="img/knurl.webp" alt=""><div class="wrap"><h1 tabindex="-1">${esc(s.name)} done</h1><div>
    ${kgs ? hero('total', big(kgs), `${U} lifted`) : ''}<p>${sets} ${sets === 1 ? 'set' : 'sets'} today. ${left} ${left === 1 ? 'day' : 'days'} to ${endDay}.</p>
    ${up.length ? `<h2>Better than last time</h2><ul>${up.map(([e, g]) => `<li><span>${esc(e.name)}</span><b>${how(g)}</b></li>`).join('')}</ul>` : ''}
    <button class="go" data-a="closefinish">Done</button></div></div></section>`;
}
// One line per exercise with boxes for the planned weight and reps.
const planRow = (e, d) => `<li class="edit"><div><h3>${esc(e.name)}</h3><span class="muted small">${e.sets} sets</span></div>
  <label>${unitHead(e)}<input data-p="w" data-d="${d}" data-x="${e.id}" inputmode="decimal" autocomplete="off" value="${show(e.w)}" placeholder="Find" aria-label="${esc(e.name)}, planned weight in ${U}"></label>
  <label>Reps<input data-p="r" data-d="${d}" data-x="${e.id}" inputmode="numeric" autocomplete="off" value="${show(e.r)}" aria-label="${esc(e.name)}, planned reps"></label></li>`;

const field = (d, name, label, v) => `<label>${label}<input name="${name}" inputmode="decimal" autocomplete="off" value="${esc(ui.draft[d + name] ?? v ?? '')}"></label>`;
function tasks(d, info) {
  const v = day(d); let h = '';
  if (info.walk) h += `<li class="task check"><h3>Incline walk, ${info.walk} min</h3><button data-a="walk" aria-pressed="${!!v.walk}">${v.walk ? 'Done' : 'Mark done'}</button></li>`;
  if (info.run) h += `<li class="task">${info.lift ? `<h3>Easy run, ${info.run} min</h3>` : ''}${MINE.runTip ? `<span class="muted small">${esc(MINE.runTip)}</span>` : ''}
    <form data-form="run">${field(d, 'km', 'Distance, km', v.run?.km)}${field(d, 'min', 'Time, min', v.run?.min)}${field(d, 'hr', 'Avg heart rate', v.run?.hr)}<button>Save run</button></form></li>`;
  if (info.steps) h += `<li class="task"><form data-form="steps">${field(d, 'steps', `Steps, goal ${big(info.steps)}`, v.steps)}<button>Save steps</button></form></li>`;
  if (info.waist || v.waist) h += `<li class="task"><form data-form="waist">${field(d, 'waist', 'Waist at the navel, cm', v.waist)}<button>Save waist</button></form></li>`;
  if (info.mobility) h += `<li class="task"><div class="check"><h3>Optional mobility, 15 min</h3><button data-a="mob" aria-pressed="${!!v.mobility}">${v.mobility ? 'Done' : 'Mark done'}</button></div><details><summary>Show the exercises</summary><ul class="mob">${MINE.mobility.map(m => `<li>${esc(m)}</li>`).join('')}</ul></details></li>`;
  return h && `${info.lift ? '<h2>Also today</h2>' : ''}<ul class="list">${h}</ul>`;
}

function waistVerdict() {
  if (!WAIST?.review || today < WAIST.review) return '';
  const m = WAIST.days.map(d => [d, day(d).waist]).filter(x => x[1]);
  const base = m[0], check = m.filter(x => x[0] >= WAIST.days[1] && x[0] <= WAIST.review).at(-1);
  if (!base || !check || base[0] === check[0]) return '';
  return check[1] - base[1] > -0.5 ? WAIST.ifSame : `Your waist is down ${num(base[1] - check[1])} cm since you started. ${WAIST.ifDown}`;
}

function todayView() {
  const d = ui.date || today, info = plan.byDate[d], back = d !== today ? '<button class="back" data-a="back">Back to today</button>' : '';
  if (today < START && !ui.date) {
    const x = plan.days.find(q => q.session && !q.session.off), first = x.session;
    return head('You start on Monday', `${esc(first.name)}${x.walk ? `, then a ${x.walk}-minute walk` : ''}`, '', 'plates') +
      `<div class="wrap"><p>Change any weight or reps before you start.</p><ul class="list">${first.exercises.map(e => planRow(e, x.date)).join('')}</ul></div>`;
  }
  if (!info) return head('The plan is finished', '', '', 'plates') + '<div class="wrap"><button class="go" data-tab="progress">See your progress</button></div>';
  if (info.type === 'goal') return head(goal.message, 'No training today', back, 'plates') + '<div class="wrap"><button class="go" data-tab="progress">See your progress</button></div>';

  const s = sessionOn(plan, db.get, d);
  let h = '', top = '', after = '';
  if (s) {
    ui.src = s.date;
    if (ui.finish) return finishView(s, d);
    const all = s.exercises.filter(e => !e.skipped || e.done.length), n = all.reduce((a, e) => a + e.done.length, 0), of = all.reduce((a, e) => a + e.rows, 0), cur = currentOf(s);
    top = `<header class="bare"><div class="wrap">${back}<h1>${esc(s.name)}</h1>${d !== today ? `<p class="muted small">${fmtDate(d)}</p>` : ''}<div class="line" role="img" aria-label="${n} of ${of} sets done">${all.map(e => `<i style="flex:${e.rows}"><b style="width:${Math.min(1, e.done.length / e.rows) * 100}%"></b></i>`).join('')}</div>
      ${info.phase === 'Deload' ? '<p class="small">Deload week: same weights, fewer sets</p>' : info.phase === 'Light week' ? '<p class="small">Light week: lower weights, two sets each</p>' : ''}</div></header>`;
    if (cur) h = current(cur, plan.byDate[s.date].phase);
    else h = `<div class="note check"><h3>Session done</h3>${s.logged ? '<button data-a="showfinish">See the summary</button>' : ''}</div>`;
    h += liftList('Up next', s.exercises.filter(e => e !== cur && !isDone(e)));
    after = liftList('Finished', s.exercises.filter(isDone));
    if (cur) { h += after; after = ''; }
    if (s.date !== d) after += `<div class="note"><p>This session was planned for ${fmtDate(s.date)}.</p><button data-a="undo-do">Use today’s own session</button></div>`;
  } else {
    top = head(info.holiday || (info.type === 'run' ? `Easy run, ${info.run} min` : 'Rest day'), d !== today ? fmtDate(d) : '', back, 'knurl');
    if (info.holiday && KEYED(info.session)) h += '<p>Today’s key lifts move to your next session of the same type.</p>';
    else if (info.type === 'lift') h += '<p>You moved this session to another day.</p>';
  }
  if (SHORT_DAY && d >= addDays(START, 12) && d <= addDays(START, 14) && !db.get('set:shortFri')) after += `<div class="note"><p>If you feel worn out, cut ${SHORT_DAY} to two sets of each exercise.</p><button data-a="shortfri">Shorten ${SHORT_DAY}</button></div>`;
  if (waistVerdict() && d >= WAIST.review && d <= addDays(WAIST.review, 7)) after += `<div class="note"><p>${esc(waistVerdict())}</p></div>`;
  return top + `<div class="wrap">${h}${tasks(d, { ...info, lift: !!s, walk: s?.walk })}${after}</div>`;
}

/* Plan */
function cell(x) {
  const s = x.session, now = x.date === today ? ' now' : ''; let cls = '', t = '', say = '';
  if (x.type === 'goal') { cls = 'bd'; t = goal.short; say = goal.name; }
  else if (x.type === 'holiday') { cls = 'off'; t = 'Off'; say = x.holiday; }
  else if (x.type === 'rest') { cls = 'rest'; t = 'Rest'; say = 'Rest'; }
  else if (x.type === 'run') { const r = day(x.date).run; cls = r ? 'ok' : ''; t = 'Run'; say = r ? 'Run done' : 'Run'; }
  else { cls = (s.logged ? 'ok' : s.missed ? 'miss' : s.on !== x.date ? 'rest' : ''); t = !s.logged && !s.missed && s.on !== x.date ? 'Moved' : MINE.sessions[s.name].short; say = `${s.name}${s.logged ? ', done' : s.missed ? ', missed' : ''}`; }
  return `<button class="day ${cls}${now}" data-a="day" data-d="${x.date}" aria-label="${fmtDate(x.date)}: ${esc(say)}">${+x.date.slice(8)}<i>${esc(t)}</i><s></s></button>`;
}
function planView() {
  const here = plan.byDate[today]?.week, weeks = [...Array(WEEKS).keys()].map(i => plan.days.slice(i * 7, i * 7 + 7));
  const week = w => `<div class="wk"><h2>Week ${w[0].week}</h2><span class="muted small">${short(w[0].date)}${{ Deload: ', deload week', 'Light week': ', light week' }[w[0].phase] || ''}</span></div><div class="cal">${w.map(cell).join('')}</div>`;
  const letters = `<div class="cal" aria-hidden="true">${[...'MTWTFSS'].map(c => `<span>${c}</span>`).join('')}</div>`;
  const ahead = weeks.filter(w => w[0].week === here || w[0].date > today), past = weeks.filter(w => w[0].week !== here && w[0].date < today).reverse();
  return head(`Plan to ${endDay}`) + `<div class="wrap">${past.length || here ? '<p class="key small muted"><s class="ok"></s>Done<s class="miss"></s>Missed</p>' : ''}${letters}${ahead.map(week).join('')}${past.length ? `<h2 class="past">Earlier weeks</h2>${letters}${past.map(week).join('')}` : ''}</div>`;
}
function sheetView() {
  if (ui.menu) {
    const s = sessionOn(plan, db.get, ui.date || today), e = s.exercises.find(q => q.id === ui.menu), used = new Set(s.exercises.map(q => q.id));
    const opts = Object.entries(EX).filter(([id, q]) => q.group === e.group && !used.has(id));
    const phase = plan.byDate[s.date].phase, out = e.skipped && !e.done.length, tips = tipsFor(e);
    return `<h2 tabindex="-1" autofocus style="margin-top:0">${esc(e.name)}</h2>${out ? '<p>Skipped today.</p>' : `<p class="muted">${aim(e, phase)}.</p>${tips ? `<p class="small">${esc(tips)}</p>` : ''}${setTable(e)}
      <div class="row"><button data-a="addset" data-x="${e.id}">Add set</button>${e.rows > 1 && !e.slots[e.rows - 1] ? `<button data-a="rmset" data-x="${e.id}">Remove set</button>` : ''}</div>`}
      <div class="stack">${!isDone(e) && e !== currentOf(s) ? '<button class="go" data-a="now">Do this now</button>' : ''}${e.skipped ? '<button data-a="unskip">Put it back</button>' : isDone(e) ? '' : `<button data-a="skip">${e.done.length ? 'Finish early' : 'Skip today'}</button>`}</div>
      <details><summary>Swap for another exercise</summary><div class="stack">${e.from ? `<button data-a="doswap" data-to="">${esc(EX[e.from].name)} (planned)</button>` : ''}${opts.map(([id, q]) => `<button data-a="doswap" data-to="${id}">${esc(q.name)}</button>`).join('')}</div></details><button class="plain" data-a="close">Close</button>`;
  }
  const x = plan.byDate[ui.sheet], s = x.session, v = day(x.date);
  const what = x.type === 'goal' ? goal.name : x.holiday && !(s && s.on !== x.date) ? x.holiday : s ? s.name : x.type === 'run' ? `Easy run, ${x.run} min` : 'Rest day';
  const edit = s && !s.off && !s.logged && s.on > today;
  let h = `<p class="muted">${fmtDate(x.date)}</p><h2 tabindex="-1" autofocus style="margin:0">${esc(what)}</h2>`;
  if (s) h += `${s.on !== x.date ? `<p>Moved to ${fmtDate(s.on)}.</p>` : s.off && KEYED(s) ? '<p>Its key lifts move to your next session of the same type.</p>' : ''}
    <ul class="list">${s.exercises.map(e => edit ? planRow(e, x.date) : `<li><h3>${esc(e.name)}</h3><span class="muted">${e.done.length ? setsText(e, e.done) : `${kg(e, e.w)}, ${e.sets} × ${e.r}`}</span></li>`).join('')}</ul>`;
  const extra = [v.steps && `${big(v.steps)} steps`, x.walk && !s?.off && `${x.walk}-minute walk${v.walk ? ' (done)' : ''}`, v.run && `Ran ${v.run.km} km in ${v.run.min} min`, x.mobility && 'Optional mobility, 15 min', x.waist && `Waist check${v.waist ? ` (${v.waist} cm)` : ''}`].filter(Boolean);
  h += `${extra.length ? `<p>${extra.join('. ')}</p>` : ''}<div class="stack">`;
  if (x.date <= today && x.type !== 'goal') h += `<button class="go" data-a="goto" data-d="${x.date}">${x.date === today ? 'Open today' : 'Open this day'}</button>`;
  if (s && !s.logged && x.date !== today && s.on !== today && plan.byDate[today] && today < END) h += `<button data-a="do" data-d="${x.date}">Train this today</button>`;
  if (x.type !== 'goal') h += x.holiday ? `<button data-a="unoff" data-d="${x.date}">Not a holiday, train as normal</button>` : `<button data-a="off" data-d="${x.date}">Mark as a holiday</button>`;
  return h + `<button class="plain" data-a="close">Close</button></div>`;
}

/* Progress */
function progressView() {
  const past = plan.days.filter(x => x.date <= today), lifts = {};
  for (const x of plan.days) for (const e of x.session?.exercises || []) if (e.done.length) (lifts[e.id] ??= []).push({ date: x.session.on, sets: e.done });
  const stepDays = past.filter(x => x.type !== 'goal').slice(-14).map(x => ({ d: x.date, v: day(x.date).steps || null })), got = stepDays.filter(x => x.v);
  const runs = plan.days.filter(x => day(x.date).run).map(x => ({ d: x.date, ...day(x.date).run }));
  const waist = plan.days.filter(x => day(x.date).waist).map(x => ({ d: x.date, v: day(x.date).waist }));
  let h = head('Progress', Object.keys(lifts).length ? '' : 'Log your first session to see your strength over time.') + '<div class="wrap">';
  const ids = Object.keys(lifts).sort((a, b) => KEYS.includes(b) - KEYS.includes(a) || EX[a].name.localeCompare(EX[b].name));
  if (ids.length) {
    const id = lifts[ui.lift] ? ui.lift : ids[0], ex = EX[id], bw = ex.unit === 'bw';
    const best = s => bw ? Math.max(...s.map(q => q.r)) : strength(s);
    h += `<h2>Strength</h2><div class="chips" role="group" aria-label="Lift">${ids.map(i => `<button id="c-${i}" data-a="lift" data-x="${i}" aria-pressed="${i === id}">${esc(EX[i].name)}</button>`).join('')}</div>
      <p class="muted small" style="margin-top:.6rem">${bw ? 'Most reps in one set' : 'Estimated one-rep max'}</p>
      ${hero('best' + id, bw ? best(lifts[id].at(-1).sets) : num(best(lifts[id].at(-1).sets).toFixed(1)), bw ? 'reps' : U)}${chart(lifts[id].map(l => ({ label: short(l.date), v: best(l.sets), tip: `${short(l.date)}: ${setsText(ex, l.sets)}` })), { title: ex.name })}`;
    const rows = KEYS.filter(k => lifts[k]);
    if (rows.length) h += `<h2>Key lifts, best set</h2><table class="data"><tr><th>Lift</th><th>First</th><th>Latest</th></tr>${rows.map(k => { const top = l => setText(EX[k], l.sets.reduce((a, b) => b.w > a.w || (b.w === a.w && b.r > a.r) ? b : a)); return `<tr><td>${esc(EX[k].name)}</td><td>${top(lifts[k][0])}</td><td>${top(lifts[k].at(-1))}</td></tr>`; }).join('')}</table>`;
  }
  if (got.length) h += `<h2>Steps</h2>${hero('steps', big(Math.round(got.reduce((a, x) => a + x.v, 0) / got.length)), 'a day', 'mid')}<p class="muted small">Two-week average. The dashed line is your goal.</p>${chart(stepDays.map(x => ({ label: short(x.d), v: x.v, tip: `${short(x.d)}: ${big(x.v || 0)} steps` })), { bars: 1, goal: STEPS, title: 'Steps per day', fmt: v => v >= 1000 ? v / 1000 + 'k' : v })}`;
  const weeks = [...Array(Math.min(WEEKS, past.at(-1)?.week || 0)).keys()].map(i => plan.days.slice(i * 7, i * 7 + 7).reduce((a, x) => { const v = day(x.date); return a + (v.walk || 0) + (v.run?.min || 0); }, 0));
  if (weeks.some(Boolean)) h += `<h2>Cardio minutes a week</h2>${chart(weeks.map((v, i) => ({ label: `Wk ${i + 1}`, v, tip: `Week ${i + 1}: ${num(v)} min` })), { bars: 1, title: 'Cardio minutes per week' })}`;
  if (runs.length) h += `<h2>Runs</h2><table class="data"><tr><th>Date</th><th>Run</th><th>Pace</th><th>Heart rate</th></tr>${runs.slice().reverse().map(r => { const s = Math.round(r.min * 60 / r.km); return `<tr><td>${short(r.d)}</td><td>${num(r.km)} km, ${num(r.min)} min</td><td>${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}</td><td>${r.hr || '–'}</td></tr>`; }).join('')}</table>`;
  if (waist.length) h += `<h2>Waist</h2>${hero('waist', waist.at(-1).v, 'cm', 'mid')}${waistVerdict() ? `<p>${esc(waistVerdict())}</p>` : ''}${chart(waist.map(x => ({ label: short(x.d), v: x.v, tip: `${short(x.d)}: ${x.v} cm` })), { title: 'Waist in cm' })}`;
  return h + '</div>';
}

/* Settings */
function settingsView() {
  const s = db.sync, n = db.waiting(), off = plan.days.filter(x => x.holiday);
  const mode = window.theme.get();
  return head('Settings') + `<div class="wrap"><h2 style="margin-top:0">Appearance</h2><div class="seg" role="group" aria-label="Appearance">${[['auto', 'Auto'], ['light', 'Light'], ['dark', 'Dark']].map(([v, t]) => `<button data-a="theme" data-v="${v}" aria-pressed="${mode === v}">${t}</button>`).join('')}</div>
    <h2>Backup and sync</h2>
    ${!s.ready ? '<p>Your logs are saved on this phone. Cloud sync isn’t set up yet, so export a copy now and then.</p>'
      : s.user ? `<p>Signed in as ${esc(s.user)}. ${s.state === 'syncing' ? 'Syncing now.' : n ? `${n} ${n === 1 ? 'change' : 'changes'} waiting to sync.` : 'Everything is synced.'}</p>${s.error ? `<p>Sync failed: ${esc(s.error)}. Your logs are safe on this phone.</p>` : ''}<div class="row">${n || s.error ? '<button data-a="sync">Sync now</button>' : ''}<button data-a="signout">Sign out</button></div>`
      : `<p>Sign in so you don’t lose your logs if you lose this phone.</p>${s.error ? `<p>Sign-in failed: ${esc(s.error)}</p>` : ''}<button class="go" data-a="signin">Sign in with Google</button>`}
    <div class="stack"><button data-a="export">Export a backup file</button><button data-a="import">Restore from a backup file</button></div><input type="file" id="file" accept=".json,application/json" hidden>
    ${SHORT_DAY || USES_TRAPBAR ? `<h2>Workouts</h2><ul class="list">${SHORT_DAY ? `<li class="check"><span>Two sets of each exercise on ${SHORT_DAY}</span><button data-a="shortfri" aria-pressed="${!!db.get('set:shortFri')}">${db.get('set:shortFri') ? 'On' : 'Off'}</button></li>` : ''}
      ${USES_TRAPBAR ? `<li><label class="check"><span>Empty trap bar, ${U}</span><input id="trapbar" inputmode="decimal" autocomplete="off" value="${num(barOf({ id: 'trapbar', bar: EX.trapbar.bar }))}"></label></li>` : ''}</ul>` : ''}
    <h2>Holidays</h2><ul class="list">${off.map(x => `<li class="task check"><span>${short(x.date)}, ${esc(x.holiday)}</span><button data-a="unoff" data-d="${x.date}">Remove</button></li>`).join('') || '<li class="task">None left.</li>'}</ul>
    <form data-form="holiday" class="stack"><label class="muted small">Date<input type="date" name="d" min="${START}" max="${addDays(END, -1)}" required></label><button>Add holiday</button></form>
    ${matchMedia('(display-mode: standalone)').matches ? '' : '<h2>Put it on your home screen</h2><p>In Safari, tap Share, then Add to Home Screen. Do this before you log anything, because the home screen app keeps its own data.</p>'}</div>`;
}

/* Render and events */
let stale = false, quiet = false, held = false;
function render() {
  const old = heroes(), bar = loaded(), focus = document.activeElement?.id, along = $('.chips')?.scrollLeft; stale = false; today = db.demo || localDate(); plan = buildPlan(db.get, today);
  $('#main').innerHTML = { today: todayView, plan: planView, progress: progressView, settings: settingsView }[ui.tab]();
  $('#tabs').innerHTML = [['today', 'Today'], ['plan', 'Plan'], ['progress', 'Progress'], ['settings', 'Settings']].map(([id, t]) => `<button data-tab="${id}" ${id === ui.tab ? 'aria-current="page"' : ''}>${icon(id)}${t}</button>`).join('');
  const sh = $('#sheet');
  if (ui.sheet || ui.menu) { sh.innerHTML = sheetView(); if (!sh.open) sh.showModal(); } else if (sh.open) sh.close();
  $('#tabs').hidden = !!ui.finish;
  if (focus) document.getElementById(focus)?.focus({ preventScroll: true });
  const chips = $('.chips'), on = chips?.querySelector('[aria-pressed=true]');
  if (on) { chips.scrollLeft = along ?? 0; const a = on.offsetLeft - 20, b = a + on.offsetWidth + 40 - chips.clientWidth; if (chips.scrollLeft > a) chips.scrollLeft = a; else if (chips.scrollLeft < b) chips.scrollLeft = b; }
  if (ui.finish === 1) { ui.finish = 2; old.total = '0'; $('.finish h1')?.focus(); }
  roll(old); slide(bar);
}
// Never redraw under someone's thumb or while they type.
const busy = () => quiet || held || document.activeElement?.matches('input:not([type=file])');
const settle = () => setTimeout(() => { if (stale && !busy()) render(); }, 250);
db.onChange(() => { if (busy()) stale = true; else render(); });
document.addEventListener('focusout', settle);
document.addEventListener('pointerdown', () => { held = true; });
for (const t of ['pointerup', 'pointercancel']) document.addEventListener(t, () => { held = false; settle(); });
document.addEventListener('focusin', ev => { const t = ev.target; if (t.matches('[data-f], [data-p]') && t.tagName === 'INPUT') { const v = t.value; t.select(); setTimeout(() => { if (t.value === v) t.select(); }); } });

let toastTimer;
function toast(html, ms = 3500) { const t = $('#toast'); t.innerHTML = html; t.classList.add('on'); clearTimeout(toastTimer); if (ms) toastTimer = setTimeout(() => t.classList.remove('on'), ms); }
const parse = v => { const n = parseFloat(String(v).replace(',', '.')); return Number.isFinite(n) && n >= 0 ? n : null; };
// A usable weight or reps value, or null.
const valid = (f, v) => { const n = parse(v); return n === null || (f === 'w' ? n > MAX_W : n < 1 || n > 100 || n % 1) ? null : num(n); };

const exNow = id => sessionOn(buildPlan(db.get, today), db.get, ui.date || today).exercises.find(e => e.id === id);
/** Change one part of an exercise's log: sets, edits, rows, skip. */
const saveLog = (part, id, v) => { const l = log(ui.src); db.set('log:' + ui.src, { ...l, [part]: { ...l[part], [id]: v } }); };
function setEdit(id, i, f, v) {
  const edits = { ...exNow(id).edits }; edits[i] = { ...edits[i], [f]: v }; if (v === null) delete edits[i][f];
  saveLog('edits', id, edits);
}
// Keep the big number in its space and the bar in step while you type.
function live(t) {
  if (!t.closest('.dock')) return;
  t.style.setProperty('--len', Math.max(2, t.value.length));
  const e = exNow(t.closest('.dock').dataset.x); if (t.dataset.f !== 'w' || !barOf(e)) return;
  const old = loaded(); $('.load').innerHTML = loadedBar(e, valid('w', t.value)); slide(old);
}
function boxChanged(t) {
  const { x, i } = t.closest('[data-i]').dataset, f = t.dataset.f, e = exNow(x), v = valid(f, t.value), slot = e.slots[i];
  if (slot && (v === null || (f === 'w' && !v && e.unit !== 'bw'))) { t.value = slot[f]; toast('That set needs a number. Untick it to clear it'); return; }
  if (v === null && t.value.trim()) { t.value = show(setValue(e, i)[f]); live(t); toast(f === 'w' ? `Enter a weight up to ${MAX_W} ${U}` : 'Enter whole reps, 1 to 100'); return; }
  if (slot) saveLog('sets', x, e.slots.map((s, k) => k === +i ? { ...s, [f]: v } : s)); else setEdit(x, i, f, v);
  // Weight carries down to the sets below, so show that without redrawing.
  const now = exNow(x);
  document.querySelectorAll(`[data-x="${x}"][data-i] input`).forEach(el => { if (el !== document.activeElement || el === t) { el.value = show(setValue(now, +el.closest('[data-i]').dataset.i)[el.dataset.f]); live(el); } });
}
function planChanged(t) {
  const { x, d, p } = t.dataset, v = valid(p, t.value), all = { ...db.get('plan:' + d) }, own = { ...all[x] };
  if (v === null && t.value.trim()) { stale = true; toast(p === 'w' ? `Enter a weight up to ${MAX_W} ${U}` : 'Enter whole reps, 1 to 100'); return; }
  if (v === null) delete own[p]; else own[p] = v;
  all[x] = own; db.set('plan:' + d, all); toast(v === null ? 'Back to the planned number' : 'Saved. Later weeks build on it');
}

// The tab and chosen lift live in the address, so a reload keeps your place.
const link = () => history.replaceState(null, '', location.pathname + location.search + (ui.tab === 'today' ? '' : `#${ui.tab}${ui.tab === 'progress' && ui.lift ? `/${ui.lift}` : ''}`));
let logged = 0;
const act = {
  theme(b) { window.theme.set(b.dataset.v); },
  // One button logs set after set, so a double tap must not log two.
  log(b) { if (Date.now() - logged < 600) return; if (act.tick(b)) { logged = Date.now(); scrollTo(0, 0); } },
  tick(b) {
    const tr = b.closest('[data-i]'), id = tr.dataset.x, i = +tr.dataset.i, e = exNow(id), slots = Array.from({ length: Math.max(e.slots.length, i + 1) }, (_, k) => e.slots[k] || null);
    if (slots[i]) {
      const l = log(ui.src), was = slots[i]; slots[i] = null; while (slots.length && !slots.at(-1)) slots.pop();
      db.set('log:' + ui.src, { ...l, sets: { ...l.sets, [id]: slots }, edits: { ...l.edits, [id]: { ...e.edits, [i]: was } }, rows: { ...l.rows, [id]: e.rows } }); return false;
    }
    const w = valid('w', tr.querySelector('[data-f=w]').value || (e.unit === 'bw' ? 0 : '')), r = valid('r', tr.querySelector('[data-f=r]').value);
    if (w === null || (!w && e.unit !== 'bw')) { toast('Enter the weight first'); return false; }
    if (r === null) { toast('Enter the reps first'); return false; }
    slots[i] = { w, r }; saveLog('sets', id, slots); return true;
  },
  nudge(b) {
    const { x, i, f, by } = b.dataset, e = exNow(x), v = setValue(e, +i)[f] ?? barOf(e);
    setEdit(x, i, f, f === 'w' ? Math.min(MAX_W, Math.max(0, num(v + by * e.step))) : Math.min(100, Math.max(1, v + +by)));
  },
  addset(b) { const e = exNow(b.dataset.x); if (e.rows < 12) saveLog('rows', e.id, e.rows + 1); },
  rmset(b) { const e = exNow(b.dataset.x); saveLog('rows', e.id, e.rows - 1); },
  menu(b) { ui.menu = b.dataset.x; },
  now() { ui.cur = ui.menu; ui.menu = null; scrollTo(0, 0); },
  lift(b) { ui.lift = b.dataset.x; },
  showfinish() { ui.finish = 1; scrollTo(0, 0); }, closefinish() { ui.finish = 0; scrollTo(0, 0); },
  skip() { const id = ui.menu; ui.menu = null; saveLog('skip', id, true); },
  unskip() { const id = ui.menu; ui.menu = null; saveLog('skip', id, false); },
  doswap(b) { const e = exNow(ui.menu), from = e.from || e.id, to = b.dataset.to, l = log(ui.src), swap = { ...l.swap }; if (to) swap[from] = to; else delete swap[from]; ui.menu = null; db.set('log:' + ui.src, { ...l, swap }); },
  walk() { const d = ui.date || today; saveDay(d, { walk: day(d).walk ? 0 : sessionOn(plan, db.get, d).walk }); },
  mob() { const d = ui.date || today; saveDay(d, { mobility: !day(d).mobility }); },
  back() { ui.date = null; },
  day(b) { ui.sheet = b.dataset.d; },
  close() { ui.sheet = ui.menu = null; },
  goto(b) { ui.date = b.dataset.d === today ? null : b.dataset.d; ui.sheet = null; ui.tab = 'today'; scrollTo(0, 0); },
  do(b) { ui.sheet = null; ui.date = null; ui.tab = 'today'; db.set('do:' + today, b.dataset.d); scrollTo(0, 0); },
  'undo-do'() { db.set('do:' + (ui.date || today), null); },
  off(b) { ui.sheet = null; db.set('off:' + b.dataset.d, { off: true, label: 'Holiday' }); toast('Marked as a holiday'); },
  unoff(b) { ui.sheet = null; db.set('off:' + b.dataset.d, { off: false }); toast('Holiday removed'); },
  shortfri() { const on = !db.get('set:shortFri'); db.set('set:shortFri', on); toast(`${SHORT_DAY} ${on ? 'are now two sets each' : 'are back to normal'}`); },
  sync: () => db.syncNow(), signin: () => db.signIn(), signout: () => db.signOut(),
  async export() {
    const f = new File([db.exportData()], `tracklifts-${today}.json`, { type: 'application/json' });
    if (navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f] }); return; } catch (e) { if (e.name === 'AbortError') return; } }
    const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  },
  import() { $('#file').click(); },
};

document.addEventListener('click', ev => {
  const t = ev.target.closest('[data-tip]'); if (t) { t.closest('.chart').querySelector('.tip').textContent = t.dataset.tip; return; }
  if (ev.target === $('#sheet')) { act.close(); render(); return; }
  const b = ev.target.closest('button'); if (!b) return;
  // iPhones keep the box focused when you tap a button, so save what was typed first.
  held = false; quiet = true; document.activeElement?.matches('input') && document.activeElement.blur(); quiet = false;
  if (b.dataset.tab) { ui.tab = b.dataset.tab; ui.date = null; link(); render(); scrollTo(0, 0); return; }
  if (!b.dataset.a) return;
  // Held back until the action is over, so one tap draws once and its motion survives.
  const a = b.dataset.a, session = () => sessionOn(buildPlan(db.get, today), db.get, ui.date || today), was = ['log', 'tick', 'skip', 'rmset'].includes(a) && !allDone(session());
  quiet = true; try { act[a](b); } catch (e) { toast(esc(e.message)); } quiet = false;
  if (was && allDone(session())) { ui.finish = 1; ui.menu = null; }
  link(); if (a !== 'import') render();
});
$('#sheet').addEventListener('cancel', () => { ui.sheet = ui.menu = null; });
document.addEventListener('input', ev => {
  const t = ev.target;
  if (t.dataset.f) live(t);
  if (t.form?.dataset.form && t.type !== 'date') ui.draft[(ui.date || today) + t.name] = t.value;
});
document.addEventListener('change', async ev => {
  const box = ev.target.dataset.f ? boxChanged : ev.target.dataset.p ? planChanged : null;
  if (box) {
    // The focus is on its way to the next box, so redraw later.
    const was = quiet; quiet = true;
    try { box(ev.target); } catch (e) { toast(esc(e.message)); }
    quiet = was; return;
  }
  if (ev.target.id === 'trapbar') {
    const v = valid('w', ev.target.value);
    if (v === null || v > (lb ? 130 : 60)) { ev.target.value = num(barOf({ id: 'trapbar', bar: EX.trapbar.bar })); toast(`Enter a weight up to ${lb ? 130 : 60} ${U}`); }
    else try { db.set('set:trapbar', v); toast('Trap bar weight saved'); } catch (e) { toast(esc(e.message)); }
  }
  if (ev.target.id === 'file' && ev.target.files[0]) {
    try { const n = db.importData(await ev.target.files[0].text()); toast(`Restored ${n} records`); } catch { toast('That isn’t a TrackLifts backup file'); }
    render();
  }
});
document.addEventListener('submit', ev => {
  ev.preventDefault(); const f = ev.target, kind = f.dataset.form, v = Object.fromEntries(new FormData(f)), d = ui.date || today, n = k => parse(v[k]);
  try {
    if (kind === 'steps') { const s = parse(v.steps.replace(/[,\s]/g, '')); if (s === null || s > 150000) return toast('Check the step count'); saveDay(d, { steps: Math.round(s) }); toast('Steps saved'); }
    if (kind === 'waist') { if (!(n('waist') > 40 && n('waist') < 200)) return toast('Enter your waist in centimetres'); saveDay(d, { waist: n('waist') }); toast('Waist saved'); }
    if (kind === 'run') { if (!(n('km') > 0 && n('km') < 100 && n('min') > 0 && n('min') < 1000)) return toast('Enter the distance and time'); saveDay(d, { run: { km: n('km'), min: n('min'), hr: n('hr') } }); toast('Run saved'); }
    if (kind === 'holiday') { db.set('off:' + v.d, { off: true, label: 'Holiday' }); toast('Holiday added'); }
  } catch (e) { return toast(esc(e.message)); }
  for (const k in v) delete ui.draft[d + k];
  document.activeElement?.blur(); stale = false; render();
});
document.addEventListener('visibilitychange', () => { if (!document.hidden) { if ((db.demo || localDate()) !== today) { ui.date = ui.cur = null; ui.finish = 0; render(); } db.syncNow(); } });

matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { if (!busy()) render(); });
render();
db.initSync().catch(() => {});
navigator.storage?.persist?.();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').then(reg => {
  const offer = () => { if (reg.waiting && navigator.serviceWorker.controller) toast('A new version is ready <button data-a="update">Update</button>', 0); };
  act.update = () => reg.waiting?.postMessage('go');
  offer(); reg.addEventListener('updatefound', () => reg.installing?.addEventListener('statechange', offer));
  let had = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (had) location.reload(); had = true; });
}).catch(() => {});
