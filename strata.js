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
    svg.append(band, lines); depth += set.reps; y = top;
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
  $('strata').replaceChildren(...days.slice(0, shown).map(d => layer(d, below -= d.reps)));
  $('bedrock').textContent = !days.length ? '' : days.length > shown ? '' : `Bedrock: you started on ${fmt(date(days.at(-1).day), { day: 'numeric', month: 'long', year: 'numeric' })}.`;
  if (days.length > shown) { const b = el('button', 'plain', 'Dig deeper'); b.onclick = () => { shown += 60; drawHistory(); }; $('bedrock').append(b); }
}

const heading = d => { $('day-h').textContent = `${fmt(date(d.day), { weekday: 'long', day: 'numeric', month: 'long' })}, ${count(d.reps, 'push-up')}`; };

// One row per set with - and +. Each tap saves straight away.
function correct(box, id) {
  const rows = store.get(id).sets.map((set, i) => {
    const row = el('div', 'row set'), text = el('span'), less = el('button', 'round', '−'), more = el('button', 'round', '+');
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
    const box = el('div', 'sess'), secs = s.sets.reduce((n, x) => n + x.secs, 0), reps = repsIn(s), del = el('button', 'plain', 'Delete workout');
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
