// Workouts are saved on this device first, then in your private space in Claude when that is available.
// A workout: {id, at, day, sets:[{reps, secs, rest}]}
const KEY = 'press.sessions', GONE = 'press.deleted', OPT = 'press.options', DRAFT = 'press.draft', RESUME = 30 * 60e3;
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
const int = (v, max) => Math.min(max, Math.max(0, Math.round(Number(v) || 0)));

export const dayKey = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const repsIn = s => s.sets.reduce((n, x) => n + x.reps, 0);

function clean(x) {
  if (!x || typeof x.id !== 'string' || !/^[\w-]{1,64}$/.test(x.id) || !Array.isArray(x.sets) || !Number.isFinite(x.at)) return null;
  const sets = x.sets.slice(0, 100).map(s => ({ reps: int(s?.reps, 999), secs: int(s?.secs, 36000), rest: int(s?.rest, 36000) })).filter(s => s.reps);
  if (!sets.length) return null;
  return { id: x.id, at: x.at, day: /^\d{4}-\d\d-\d\d$/.test(x.day) ? x.day : dayKey(new Date(x.at)), sets };
}

const saved = read(KEY, []);
let all = new Map((Array.isArray(saved) ? saved : []).map(x => [clean(x), x.synced]).filter(x => x[0]).map(([c, y]) => [c.id, { ...c, synced: !!y }]));
let gone = new Set(read(GONE, [])), col = null, changed = () => {}, chain = Promise.resolve(), localOK = true;

const keep = () => { localOK = write(KEY, [...all.values()]) && write(GONE, [...gone]); };
const plain = ({ synced, ...x }) => x;

function sync() {
  if (!col) return;
  chain = chain.then(async () => {
    for (const id of [...gone]) { await col.doc(id).delete(); gone.delete(id); }
    for (const s of [...all.values()]) if (!s.synced) {
      await col.doc(s.id).set(plain(s));
      if (all.get(s.id) === s) s.synced = true;
    }
    keep();
  }).catch(() => {}).then(() => changed());
}

export const store = {
  list: () => [...all.values()].sort((a, b) => b.at - a.at),
  onChange: f => { changed = f; },
  put(s) { const c = clean(s); if (!c) return; all.set(c.id, { ...c, synced: false }); gone.delete(c.id); keep(); sync(); changed(); },
  remove(id) { all.delete(id); gone.add(id); keep(); sync(); changed(); },
  get: id => { const s = all.get(id); return s && structuredClone(plain(s)); },
  // The set in progress: {id, at, day, n: finished sets, reps, secs, t: last change}. Written on every push-up.
  draft: d => write(DRAFT, d),
  // Keeps whatever was counted before the app closed. Returns the workout while it is recent enough to resume.
  recover() {
    const d = read(DRAFT, null);
    if (!d) return null;
    const sets = all.get(d.id)?.sets || [];
    if (d.reps) {
      const part = { reps: d.reps, secs: d.secs, rest: 0 }, fits = sets.length === d.n;
      d.reps = 0; d.n = sets.length + (fits ? 1 : 0); write(DRAFT, d);
      if (fits) this.put({ id: d.id, at: d.at, day: d.day, sets: [...sets, part] });
    }
    if (all.has(d.id) && Date.now() - d.t < RESUME) return d;
    write(DRAFT, null); return null;
  },
  where: () => col && [...all.values()].every(s => s.synced) ? 'cloud' : col ? 'waiting' : localOK ? 'device' : 'nowhere',
  export: () => JSON.stringify({ app: 'press', sessions: store.list().map(plain) }, null, 1),
  import(text) {
    const list = (JSON.parse(text).sessions || []).map(clean).filter(Boolean);
    let n = 0;
    for (const s of list) if (!all.has(s.id)) { all.set(s.id, { ...s, synced: false }); gone.delete(s.id); n++; }
    keep(); sync(); changed(); return n;
  },
  options: { mode: 'camera', rest: '60', sound: 'on', ...read(OPT, {}) },
  saveOptions: () => write(OPT, store.options),
};

(async () => {
  try {
    if (!self.claude?.use) return;
    const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]);
    const id = db && user && await user.id();
    if (!id) return;
    const c = db.collection('data/users/' + id), snap = await c.get();
    const seen = new Set();
    for (const d of snap.docs) {
      const s = clean(d.data());
      if (!s || gone.has(s.id)) continue;
      seen.add(s.id);
      if (!all.has(s.id) || all.get(s.id).synced) all.set(s.id, { ...s, synced: true });
    }
    // Saved before but missing now: it was deleted on another device.
    if (!snap.metadata?.fromCache) for (const s of [...all.values()]) if (s.synced && !seen.has(s.id)) all.delete(s.id);
    col = c; keep(); changed(); sync();
  } catch { /* stay on this device */ }
})();
