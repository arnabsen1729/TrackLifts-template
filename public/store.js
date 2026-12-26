// Records live on the phone first and sync when they can. Newest edit wins, record by record.
import { SUPABASE_URL, SUPABASE_KEY } from './config.js';
// ?date=2026-12-29 on a preview shows the app on that day. It keeps its own logs and never syncs, so trying it can't touch real ones.
const asked = /-git-|^localhost$/.test(globalThis.location?.hostname) && new URLSearchParams(location.search).get('date');
export const demo = /^\d{4}-\d\d-\d\d$/.test(asked) ? asked : null;
const KEY = demo ? 'tracklifts-demo' : 'tracklifts';
let data = {};
try { data = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { /* unreadable: start empty, sync restores it */ }

const listeners = new Set();
export const onChange = f => listeners.add(f);
const emit = () => listeners.forEach(f => f());
const save = () => localStorage.setItem(KEY, JSON.stringify(data));

export const get = k => data[k]?.v ?? null;
export const keys = p => Object.keys(data).filter(k => k.startsWith(p) && data[k].v !== null);
export function set(k, v) {
  const before = data[k];
  data[k] = { v, t: Math.max(Date.now(), (before?.t || 0) + 1), d: 1 };
  try { save(); } catch (e) {
    if (before) data[k] = before; else delete data[k];
    throw new Error("That didn't save. Your phone's storage for this app is full or blocked.", { cause: e });
  }
  emit(); schedule();
}

// Merging keeps the newer copy of each record. dirty marks records that still need to go to the cloud.
export function merge(local, rows, dirty = 0) {
  const out = { ...local };
  for (const { key, value, t } of rows) if (!out[key] || t > out[key].t) out[key] = dirty ? { v: value, t, d: 1 } : { v: value, t };
  return out;
}
export const exportData = () => JSON.stringify({ app: 'TrackLifts', version: 1, exported: new Date().toISOString(),
  records: Object.entries(data).map(([key, r]) => ({ key, value: r.v, t: r.t })) }, null, 1);
export function importData(text) {
  const j = JSON.parse(text);
  if (j.app !== 'TrackLifts' || !Array.isArray(j.records) || !j.records.every(r => /^(log|plan|day|do|off|set):[\w-]+$/.test(r.key) && Number.isFinite(r.t)))
    throw new Error('not a TrackLifts backup');
  data = merge(data, j.records, 1); save(); emit(); schedule();
  return j.records.length;
}

/* Sync */
export const sync = { ready: !!(SUPABASE_URL && SUPABASE_KEY && !demo), user: null, state: 'idle', error: '' };
let client, timer, running, again;
const pending = () => Object.values(data).some(r => r.d);
export const waiting = () => Object.values(data).filter(r => r.d).length;

export async function initSync() {
  if (!sync.ready) return;
  await new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'vendor/supabase.js'; s.onload = ok; s.onerror = no; document.head.append(s); });
  client = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { flowType: 'pkce' } });
  client.auth.onAuthStateChange((_e, session) => {
    sync.user = session?.user?.email || null; emit();
    if (sync.user) setTimeout(syncNow); // not inside the callback: supabase-js holds its lock there
  });
  addEventListener('online', syncNow);
}
export async function signIn() {
  const { error } = await client.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin + '/' } });
  if (error) { sync.error = error.message; sync.state = 'error'; emit(); }
}
export const signOut = () => client.auth.signOut();
function schedule() { if (sync.user) { clearTimeout(timer); timer = setTimeout(syncNow, 1500); } }

export async function syncNow() {
  if (!sync.user || !navigator.onLine) return;
  if (running) { again = true; return; }
  running = true; sync.state = 'syncing'; emit();
  try {
    // shortcut: reads every record each time, page it if there are ever over 1000 (the plan makes about 200)
    const { data: rows, error } = await client.from('records').select('key,value,t');
    if (error) throw error;
    data = merge(data, rows); save();
    const out = Object.entries(data).filter(([, r]) => r.d);
    if (out.length) {
      const { error: e2 } = await client.from('records').upsert(out.map(([key, r]) => ({ key, value: r.v, t: r.t })), { onConflict: 'user_id,key' });
      if (e2) throw e2;
      for (const [k, r] of out) if (data[k].t === r.t) delete data[k].d;
      save();
    }
    sync.state = 'done'; sync.error = '';
  } catch (e) { sync.state = 'error'; sync.error = e.message || 'Could not reach the server'; }
  running = false; emit();
  if (again) { again = false; if (pending()) schedule(); }
}
