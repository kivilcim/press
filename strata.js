// History as rock. Every push-up is one line, every set one coloured band, every day one layer. Newest on top.
import { store, dayKey, repsIn } from './store.js';
const $ = id => document.getElementById(id), LINE = 5;
const el = (t, c, s) => { const e = document.createElement(t); if (c) e.className = c; if (s != null) e.textContent = s; return e; };
const date = k => new Date(k + 'T12:00');
const fmt = (d, o) => d.toLocaleDateString('en-GB', o);
export const count = (n, one, many = one + 's') => `${n.toLocaleString('en-GB')} ${n === 1 ? one : many}`;
const mins = s => s < 60 ? `${s} s` : `${Math.floor(s / 60)} min ${s % 60 ? s % 60 + ' s' : ''}`.trim();
let month = new Date(), shown = 40, opened = '';
month = new Date(month.getFullYear(), month.getMonth(), 1, 12);

function byDay() {
  const m = new Map();
  for (const s of store.list()) m.has(s.day) ? m.get(s.day).push(s) : m.set(s.day, [s]);
  return [...m].sort((a, b) => a[0] < b[0] ? 1 : -1).map(([day, list]) => ({ day, list, reps: list.reduce((n, s) => n + repsIn(s), 0) }));
}
export function streak(days = byDay()) {
  const has = new Set(days.map(d => d.day)), d = new Date(); d.setHours(12, 0, 0, 0);
  if (!has.has(dayKey(d))) d.setDate(d.getDate() - 1);
  let n = 0; while (has.has(dayKey(d))) { n++; d.setDate(d.getDate() - 1); }
  return n;
}
export const today = () => byDay().find(d => d.day === dayKey(new Date()))?.reps || 0;

// The fold depends on how many push-ups lie beneath, so old rock never changes shape.
const fold = (x, depth) => Math.sin(x * 5.1 + depth * .031) * 9 + Math.sin(x * 11.7 - depth * .017) * 4 + Math.sin(x * 2.3 + depth * .009) * 7;
function edge(y, depth, W, back) {
  const pts = [];
  for (let i = 0; i <= 24; i++) { const u = (back ? 24 - i : i) / 24; pts.push(`${(u * W).toFixed(1)} ${(y + fold(u, depth)).toFixed(1)}`); }
  return pts.join('L');
}
function layer(d, below) {
  const W = innerWidth, H = Math.max(56, d.reps * LINE), step = H / d.reps, NS = 'http://www.w3.org/2000/svg';
  const b = el('button', 'layer'), svg = document.createElementNS(NS, 'svg');
  b.style.height = H + 'px'; b.dataset.day = d.day;
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.setAttribute('preserveAspectRatio', 'none'); svg.setAttribute('aria-hidden', 'true');
  let depth = below, y = H;
  for (const s of [...d.list].reverse()) s.sets.forEach((set, i) => {
    const top = y - set.reps * step, band = document.createElementNS(NS, 'path'), lines = document.createElementNS(NS, 'path');
    band.setAttribute('d', `M${edge(top, depth + set.reps, W)}L${edge(y + 1, depth, W, true)}Z`);
    band.style.fill = `var(--p${i % 5})`;
    let p = '';
    for (let r = 1; r <= set.reps; r++) p += `M${edge(y - r * step, depth + r, W)}`;
    lines.setAttribute('d', p); lines.style.cssText = 'fill:none;stroke:var(--on);stroke-opacity:.28;stroke-width:1';
    const g = document.createElementNS(NS, 'g'); g.append(band, lines); svg.append(g); depth += set.reps; y = top;
  });
  const seam = document.createElementNS(NS, 'path');
  seam.setAttribute('d', `M${edge(H, below, W)}`); seam.style.cssText = 'fill:none;stroke:var(--on);stroke-width:3';
  svg.append(seam);
  b.append(svg, el('span', 'lab', `${fmt(date(d.day), { weekday: 'short', day: 'numeric', month: 'short' })}, ${count(d.reps, 'push-up')}`));
  return b;
}

function calendar(days) {
  const map = new Map(days.map(d => [d.day, d])), most = Math.max(1, ...days.map(d => d.reps)), now = new Date();
  $('month-name').textContent = fmt(month, { month: 'long', year: 'numeric' });
  $('next').disabled = month.getFullYear() === now.getFullYear() && month.getMonth() === now.getMonth();
  const cells = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map(x => el('span', 'dow', x));
  for (let i = (month.getDay() + 6) % 7; i--;) cells.push(el('span'));
  for (let d = new Date(month); d.getMonth() === month.getMonth(); d.setDate(d.getDate() + 1)) {
    const k = dayKey(d), hit = map.get(k), c = el(hit ? 'button' : 'span', k === dayKey(now) ? 'today' : '', d.getDate());
    if (hit) {
      c.dataset.day = k; c.style.setProperty('--fillh', Math.max(20, hit.reps / most * 100) + '%');
      c.setAttribute('aria-label', `${fmt(d, { day: 'numeric', month: 'long' })}, ${count(hit.reps, 'push-up')}`);
    }
    cells.push(c);
  }
  $('days').replaceChildren(...cells);
}

export function drawHistory() {
  const days = byDay(), total = days.reduce((n, d) => n + d.reps, 0), run = streak(days);
  $('streak').textContent = !days.length ? 'Solid ground, no layers yet' : run ? `${count(run, 'day')} in a row` : 'Start a new streak today';
  $('totals').textContent = days.length ? `${count(total, 'push-up')} over ${count(days.length, 'day')}. Best day: ${Math.max(...days.map(d => d.reps)).toLocaleString('en-GB')}.` : 'Each push-up lays down one line. Do a set and the first layer appears here.';
  calendar(days);
  let below = total;
  $('strata').replaceChildren(...days.slice(0, shown).map((d, i) => { const b = layer(d, below -= d.reps); b.style.setProperty('--i', Math.min(i, 12)); return b; }));
  $('bedrock').textContent = !days.length ? '' : days.length > shown ? '' : `Bedrock: you started on ${fmt(date(days.at(-1).day), { day: 'numeric', month: 'long', year: 'numeric' })}.`;
  if (days.length > shown) { const b = el('button', 'plain', 'Dig deeper'); b.onclick = () => { shown += 60; drawHistory(); }; $('bedrock').append(b); }
}

// The Drop: the sets clap together, the slab falls with your number standing on it, and the older rock takes the hit.
// A tap or a key skips to the end. With reduced motion the layer is simply there.
let endDrop = () => {};
export function dropIn(n, sound, done) {
  endDrop();
  const slab = $('strata').querySelector('.layer');
  if (!slab || matchMedia('(prefers-reduced-motion: reduce)').matches) return done();
  const H = slab.offsetHeight, vh = innerHeight, h = Math.min(H, vh * .34), svg = slab.querySelector('svg'), lab = slab.querySelector('.lab');
  const num = el('span', 'drop-num', n); num.setAttribute('aria-hidden', 'true');
  slab.style.height = h + 'px'; slab.append(num);
  const digits = String(n).length; num.style.fontSize = Math.min(vh * .24, innerWidth * .8 / (digits * .95)) + 'px';
  document.body.classList.add('drop'); for (const x of document.querySelectorAll('#history header')) x.inert = true;
  const at = slab.getBoundingClientRect().top; if (at > vh * .64) scrollTo(0, at - vh * .52);
  const top = slab.getBoundingClientRect().top, lift = Math.min(-60, vh * .32 - top);
  const sets = [...svg.querySelectorAll('g')], clap = sets.length > 1 ? 520 : 120, fall = clap + 260, hit = fall + 300, end = hit + 750;
  const run = [], timers = [];
  const move = (e, frames, delay, duration, easing = 'linear') => { const a = e.animate(frames, { delay, duration, easing, fill: 'both' }); run.push(a); return a; };
  sets.forEach((g, i) => move(g, [{ transform: `translateY(${-i * 26}px)` }, { transform: `translateY(${-i * 30}px)`, offset: .55 }, { transform: 'none' }], 0, clap, 'ease-in'));
  move(slab, [{ transform: `translateY(${lift}px)` }, { transform: `translateY(${lift - 14}px)`, offset: .45, easing: 'cubic-bezier(.6,0,.9,.5)' }, { transform: 'none' }], clap, hit - clap);
  move(svg, [{ transform: 'scale(.76,1)' }, { transform: 'scale(.76,1.06)', offset: hit / end }, { transform: 'scale(1,.72)', offset: (hit + 90) / end }, { transform: 'scale(1,1.07)', offset: (hit + 270) / end }, { transform: 'scale(1,.98)', offset: (hit + 430) / end }, { transform: 'none' }], 0, end);
  move(num, [{ fontStretch: '50%', transform: 'translateX(-50%) scaleY(1.25)' }, { fontStretch: '50%', transform: 'translateX(-50%) scaleY(1.35)', offset: hit / end }, { fontStretch: '150%', transform: 'translateX(-50%) scaleY(.5)', offset: (hit + 100) / end }, { fontStretch: '110%', transform: 'translateX(-50%) scaleY(1.05)', offset: (hit + 300) / end }, { fontStretch: '120%', transform: 'translateX(-50%) scaleY(1)' }], 0, end);
  move(num, [{ opacity: 1 }, { opacity: 0 }], end + 350, 200);
  move(lab, [{ opacity: 0 }, { opacity: 1 }], end - 200, 250);
  [...document.querySelectorAll('.layer')].slice(1, 9).concat($('bedrock')).forEach((e, i) => {
    const k = 16 / (1 + i * .45);
    move(e, [{ transform: 'none' }, { transform: `translateY(${k}px)`, offset: .18 }, { transform: `translateY(${-k * .4}px)`, offset: .5 }, { transform: 'none' }], hit + i * 35, 520, 'ease-out');
  });
  run.push(slab.animate([{ transform: 'none' }, { transform: 'translateY(16px)', offset: .18 }, { transform: 'translateY(-6px)', offset: .5 }, { transform: 'none' }], { delay: hit, duration: 520, easing: 'ease-out', composite: 'add' }));
  // One sound holds the whole fall. Skipping before the slab lands silences it; after that the rubble may run out.
  const began = performance.now(); sound.play('drop', { sets: sets.length });
  const skip = () => { if (performance.now() - began < hit) sound.stop(); endDrop(); };
  let over = false;
  endDrop = () => {
    if (over) return; over = true;
    timers.forEach(clearTimeout); run.forEach(a => a.cancel()); num.remove();
    removeEventListener('pointerdown', skip); removeEventListener('keydown', skip); removeEventListener('hashchange', skip);
    document.body.classList.remove('drop'); for (const x of document.querySelectorAll('#history header')) x.inert = false;
    slab.classList.add('grow'); slab.style.height = H + 'px'; done();
    // Show the streak again, as long as the new layer stays in view.
    if (!$('history').hidden && slab.getBoundingClientRect().top + scrollY < innerHeight * .85) scrollTo({ top: 0, behavior: 'smooth' });
  };
  addEventListener('pointerdown', skip); addEventListener('keydown', skip); addEventListener('hashchange', skip);
  Promise.all(run.map(a => a.finished)).then(endDrop, () => {});
  timers.push(setTimeout(endDrop, end + 1500)); // never leave the page stuck
}

const heading = d => { $('day-h').textContent = `${fmt(date(d.day), { weekday: 'long', day: 'numeric', month: 'long' })}, ${count(d.reps, 'push-up')}`; };

// One row per set with - and +. Each tap saves straight away.
function correct(box, id) {
  const rows = store.get(id).sets.map((set, i) => {
    const row = el('div', 'row set'), text = el('span'), less = el('button', 'round less'), more = el('button', 'round more');
    text.setAttribute('role', 'status');
    less.setAttribute('aria-label', `One fewer in set ${i + 1}`); more.setAttribute('aria-label', `One more in set ${i + 1}`);
    const draw = () => { text.textContent = `Set ${i + 1}: ${set.reps}`; };
    const step = n => {
      const s = store.get(id); if (!s) return;
      set.reps = s.sets[i].reps = Math.min(999, Math.max(1, set.reps + n)); store.put(s); draw(); heading(byDay().find(x => x.day === s.day));
    };
    less.onclick = () => step(-1); more.onclick = () => step(1); draw(); row.append(text, less, more); return row;
  });
  box.replaceChildren(...rows); rows[0].querySelector('button').focus();
}

function openDay(k, removed) {
  const d = byDay().find(x => x.day === k);
  if (!d) return $('day').close();
  heading(d);
  $('day-list').replaceChildren(...d.list.map(s => {
    const box = el('div', 'sess'), secs = s.sets.reduce((n, x) => n + x.secs, 0), reps = repsIn(s), del = el('button', 'plain', 'Delete');
    del.setAttribute('aria-label', 'Delete workout'); // the short word keeps both buttons on one line
    const fix = el('button', 'plain', 'Correct sets'), acts = el('div', 'row wrap'); acts.append(fix, del);
    fix.onclick = () => correct(box, s.id);
    const rest = s.sets.reduce((n, x) => n + x.rest, 0);
    box.append(el('p', '', `${new Date(s.at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}: ${s.sets.map(x => x.reps).join(' + ')}${s.sets.length > 1 ? ' = ' + reps : ''}`),
      el('p', 'small', `${(secs / reps).toFixed(1)} s per push-up, ${mins(secs)} working${rest ? `, ${mins(rest)} resting` : ''}`), acts);
    del.onclick = () => { store.remove(s.id); removed(s); openDay(k, removed); };
    return box;
  }));
  opened = k; if (!$('day').open) $('day').showModal();
}

export function initHistory(removed) {
  const shift = n => { month.setMonth(month.getMonth() + n); calendar(byDay()); };
  $('prev').onclick = () => shift(-1); $('next').onclick = () => shift(1);
  for (const id of ['strata', 'days']) $(id).onclick = e => { const b = e.target.closest('[data-day]'); if (b) openDay(b.dataset.day, removed); };
  // The layers were redrawn if something changed, so put focus back on the same day.
  $('day').addEventListener('close', () => { if (!$('day').contains(document.activeElement) && document.activeElement !== document.body) return; ($('strata').querySelector(`[data-day="${opened}"]`) || $('to-press')).focus({ preventScroll: true }); });
  let w = innerWidth;
  addEventListener('resize', () => { if (innerWidth !== w && !$('history').hidden) { w = innerWidth; drawHistory(); } });
}
