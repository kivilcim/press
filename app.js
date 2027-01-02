import { createCounter } from './counter.js';
import { loadDetector, openCamera, closeCamera, faceSize } from './camera.js';
import { store, dayKey } from './store.js';
import { block } from './block.js';
import { sound } from './sound.js';
import { drawHistory, dropIn, initHistory, streak, today, count } from './strata.js';

const $ = id => document.getElementById(id), opt = store.options, cam = $('cam');
let phase = 'home', session = null, counter = null, reps = 0, setAt = 0, restAt = 0, run = 0, lastFrame = -1, ticker = 0, lock = null, nudge = 0, findAt = 0, tapNow = false, best = 0, dropping = 0, leaning = false;

const say = (title, hint = '') => { if ($('title').textContent !== title) $('title').textContent = title; if ($('hint').textContent !== hint) $('hint').textContent = hint; };
const show = (...ids) => { for (const id of ['to-history', 'to-settings', 'end', 'finish', 'cancel', 'fix']) $(id).hidden = !ids.includes(id); $('offer').hidden = true; };
const offer = (text, act) => { $('offer').textContent = text; $('offer').onclick = act; $('offer').hidden = false; };
const touch = () => tapNow || opt.mode === 'touch';
const draft = () => store.draft({ id: session.id, at: session.at, day: session.day, n: session.sets.length, reps, secs: Math.max(1, Math.round((Date.now() - setAt) / 1000)), t: Date.now() });
const total = s => s.sets.reduce((n, x) => n + x.reps, 0);

let toastTimer;
function toast(text, action, act) {
  clearTimeout(toastTimer); $('toast').replaceChildren(text);
  if (action) { const b = document.createElement('button'); b.textContent = action; b.onclick = () => { act(); $('toast').replaceChildren(); }; $('toast').append(b); }
  toastTimer = setTimeout(() => $('toast').replaceChildren(), action ? 8000 : 4000);
}

sound.when(() => opt.sound !== 'off');
async function stayAwake(on) {
  try { if (on) lock ||= await navigator.wakeLock.request('screen'); else { await lock?.release(); lock = null; } } catch { lock = null; }
}

// Safari and the Home Screen app keep separate histories, so ask for the icon first.
const inTab = !self.claude && /iPhone|iPad/.test(navigator.userAgent) && !navigator.standalone;

function home() {
  phase = 'home'; run++; clearInterval(ticker); closeCamera(cam); cam.hidden = true; stayAwake(false); session = null; tapNow = false;
  show('to-history', 'to-settings'); $('stage').disabled = false; $('stage').setAttribute('aria-label', `${today()} today, tap to start workout`);
  const n = streak();
  say(n > 1 ? `Day ${n}` : 'Press', inTab ? 'First, tap Share, then Add to Home Screen. Workouts done here stay in Safari.' : opt.mode === 'touch' ? 'Lay your phone flat under your face. Your nose does the counting.' : 'Lay your phone flat under your face. The block goes down when you do.');
  const open = store.recover();
  if (open) offer(`Resume workout, ${store.get(open.id).sets.reduce((n, x) => n + x.reps, 0)} so far`, () => resume(open));
  else if (opt.fellBack && opt.mode === 'touch') offer('Try the camera again', () => { opt.mode = 'camera'; startSet(); });
  block.layers([]); block.lay(0); block.colour(0); block.press(0); block.number(today()); block.label('today, tap to start');
}

function resume(open) {
  session = store.get(open.id); if (!session) return home();
  sound.wake(); stayAwake(true); restAt = open.t; rest();
}

function counted(n) {
  reps = n; draft(); $('spoken').textContent = n; block.number(n); sound.play(n % 10 ? 'count' : 'tenth'); soundsFor(n + 1);
  try { navigator.vibrate?.(n % 10 ? 18 : [30, 40, 70]); } catch {}
  if (n % 10 === 0) { block.crumble(2.6); block.thud(2); }
  block.lay(n, best);
  if (best && n === best + 1) { $('spoken').textContent = `${n}, more than last time`; sound.play('past', null, .12); }
  say(`Set ${session.sets.length + 1}`, lastTime());
}
const beneath = n => ({ n, sets: session.sets.length });
const soundsFor = n => sound.ahead(['down', beneath(n)], ['hit', beneath(n)], [n % 10 ? 'count' : 'tenth']);
const lastTime = () => !best ? '' : reps > best ? `${count(reps - best, 'more', 'more')} than last time.` : `Last time: ${best}.`;

async function startSet() {
  sound.wake(); stayAwake(true); clearInterval(ticker);
  if (phase === 'rest') { session.sets.at(-1).rest = Math.round((Date.now() - restAt) / 1000); store.put(session); }
  session ||= { id: crypto.randomUUID?.() || 's' + Date.now() + Math.random().toString(36).slice(2, 8), at: Date.now(), day: dayKey(new Date()), sets: [] };
  const me = ++run, n = session.sets.length;
  reps = 0; $('spoken').textContent = ''; block.layers(session.sets); block.colour(n); block.press(0); block.number(0); block.label('');
  best = store.list().find(s => s.id !== session.id)?.sets[n]?.reps || 0; block.lay(0, best);
  leaning = false; soundsFor(1);
  if (touch()) {
    phase = 'work'; setAt = Date.now(); show('end'); $('stage').setAttribute('aria-label', 'Tap once for each push-up');
    return say(`Set ${n + 1}`, `Touch the block with your nose at the bottom. ${lastTime()}`.trim());
  }
  phase = 'find'; show('cancel'); $('stage').disabled = true;
  say('Getting the camera ready', 'The first time takes a few seconds.');
  // The wait is part of the idea: the block warms up like clay being kneaded.
  let knead = 0; const warm = () => block.press(knead++ % 2 ? .08 : .42, 40);
  if (!block.calm.matches) { warm(); ticker = setInterval(warm, 650); }
  try {
    if (!cam.srcObject) await openCamera(cam);
    if (me !== run) return phase === 'home' && closeCamera(cam);
    cam.hidden = false;
    await loadDetector();
    if (me !== run) return;
    clearInterval(ticker); block.press(0);
    if (opt.fellBack) { opt.fellBack = false; store.saveOptions(); }
  } catch (e) {
    if (me !== run) return;
    clearInterval(ticker); block.press(0);
    const had = session.sets.length; closeCamera(cam); cam.hidden = true;
    opt.mode = 'touch'; opt.fellBack = true; store.saveOptions();
    if (had) { $('stage').disabled = false; startSet(); } else home();
    return toast(e.name === 'NotAllowedError' ? 'The camera is off here, so I switched to nose tap.'
      : e.name === 'NotFoundError' ? 'No camera found, so I switched to nose tap.' : 'Face tracking did not load, so I switched to nose tap.');
  }
  counter = createCounter(); lastFrame = -1; findAt = performance.now();
  say('Get into position', 'Arms straight, face over the phone. Hold still for a second.');
  requestAnimationFrame(t => watch(t, me));
}

// The face cannot be found, often because the room is dark. Taps count for this workout only; the setting stays on camera.
function useTaps() {
  run++; tapNow = true; closeCamera(cam); cam.hidden = true; $('stage').disabled = false; startSet();
}

function watch(now, me) {
  if (me !== run) return;
  requestAnimationFrame(t => watch(t, me));
  if (phase === 'find' && now - findAt > 10000 && $('offer').hidden) offer('Use nose tap instead', useTaps);
  if (cam.readyState < 2 || cam.currentTime === lastFrame) return;
  lastFrame = cam.currentTime;
  let r;
  try { r = counter.feed(faceSize(cam, now), now); } catch { return; }
  if (phase === 'find') {
    if (r.event === 'ready') { phase = 'work'; setAt = Date.now(); show('end'); say(`Set ${session.sets.length + 1}`, lastTime() || 'Go.'); sound.play('ready'); }
    else say(r.lost ? 'Looking for your face' : 'Hold still', r.lost ? 'Arms straight, face over the phone. More light helps.' : 'Finding your top position.');
    return;
  }
  block.press(r.p, 620);
  // The rock starts to tick on the way down.
  if (r.p < .12) leaning = false; else if (r.p > .25 && r.state === 'up' && !leaning) { leaning = true; sound.play('down', beneath(reps + 1)); }
  if (r.event === 'down') { block.crumble(.8); block.thud(); sound.play('hit', beneath(reps + 1)); }
  if (r.event === 'rep') { counted(r.reps); nudge = 0; }
  else if (r.event === 'shallow') { nudge = now; sound.play('shallow'); say(`Set ${session.sets.length + 1}`, 'Go lower for that one to count.'); }
  else if (r.lostFor > 1500 && r.state === 'up') say('I lost your face', reps ? 'Stay away and this set ends by itself.' : 'Bring your face back over the phone.');
  else if (!r.lost && $('title').textContent === 'I lost your face') say(`Set ${session.sets.length + 1}`);
  if (reps && r.lostFor > (r.state === 'up' ? 4500 : 9000)) endSet(r.lostFor);
}

function endSet(idle = 0) {
  run++; $('stage').disabled = false; block.press(0);
  if (!reps) { if (session.sets.length) return rest(); return home(); }
  session.sets.push({ reps, secs: Math.max(1, Math.round((Date.now() - setAt - idle) / 1000)), rest: 0 });
  reps = 0; restAt = Date.now(); store.put(session); draft(); sound.play('land', { sets: session.sets.length }); rest();
}

// Rest: the finished set drops to the floor as a layer and the block swells back up as you recover.
function rest() {
  phase = 'rest'; show('finish', 'fix'); cam.hidden = true; closeCamera(cam);
  const next = session.sets.length + 1, len = Number(opt.rest); let rang = false;
  $('stage').setAttribute('aria-label', `Tap to start set ${next}`);
  block.layers(session.sets); block.lay(0); block.colour(next - 1); block.jump(1); block.label(`Tap to start set ${next}`);
  const tick = () => {
    const left = Math.max(0, Math.ceil(len - (Date.now() - restAt) / 1000));
    block.number(left); block.press(left / len, 30);
    if (left) return say('Rest', `${count(total(session), 'push-up')} so far.`);
    say('Ready when you are', `${count(total(session), 'push-up')} so far.`);
    if (!rang) { rang = true; if (Date.now() - restAt < len * 1000 + 3000) sound.play('ready'); }
  };
  const fixText = () => { $('fix-label').textContent = `Set ${next - 1}: ${session.sets.at(-1).reps}`; };
  const fix = d => { const s = session.sets.at(-1); s.reps = Math.min(999, Math.max(1, s.reps + d)); store.put(session); fixText(); block.layers(session.sets); tick(); };
  $('minus').onclick = () => fix(-1); $('plus').onclick = () => fix(1);
  clearInterval(ticker); ticker = setInterval(tick, 250); fixText(); tick();
}

function route() {
  const h = location.hash === '#history';
  if (h && phase !== 'home') home();
  $('history').hidden = !h; $('press').hidden = h;
  // The layers settle into place, unless The Drop is about to play.
  if (h) { $('strata').classList.toggle('fresh', !dropping); setTimeout(() => $('strata').classList.remove('fresh'), 1600); drawHistory(); scrollTo(0, 0); if (dropping) { const n = dropping; dropping = 0; dropIn(n, sound, () => toast(`Saved ${count(n, 'push-up')}`)); } } else if (phase === 'home') home();
}
const go = h => { location.hash = h; };

// Nose tap: pressing the block is going down, letting go is coming up.
let downAt = 0, lastTap = 0;
$('stage').addEventListener('pointerdown', () => { if (phase === 'home') block.press(.55); if (phase === 'work' && touch() && !downAt) { downAt = Date.now(); block.press(1, 900); sound.play('hit', beneath(reps + 1), .09); setTimeout(() => { block.crumble(.8); block.thud(); }, 90); } });
const lift = () => {
  if (phase === 'home') block.press(0);
  if (!downAt) return; downAt = 0; block.press(0);
  if (phase === 'work' && Date.now() - lastTap > 450) { lastTap = Date.now(); counted(reps + 1); }
};
addEventListener('pointerup', lift); addEventListener('pointercancel', lift);
$('stage').addEventListener('click', e => {
  if (phase === 'home' || phase === 'rest') return startSet();
  if (phase === 'work' && touch() && e.detail === 0) counted(reps + 1); // keyboard
});
$('stage').addEventListener('contextmenu', e => e.preventDefault());
$('end').onclick = () => endSet();
$('cancel').onclick = () => { reps = 0; endSet(); };
$('finish').onclick = () => { const n = total(session); store.draft(null); home(); dropping = n; go('#history'); };
$('to-history').onclick = () => go('#history');
$('to-press').onclick = () => go('#press');
addEventListener('hashchange', route);

$('to-settings').onclick = () => {
  for (const k of ['mode', 'rest', 'sound']) for (const i of document.getElementsByName(k)) i.checked = i.value === opt[k];
  $('where').textContent = { cloud: 'Your workouts are saved privately in your Claude account. Camera pictures are never saved or sent.', waiting: 'Some workouts are on this device and still waiting to sync. Camera pictures are never saved or sent.', device: 'Your workouts are saved on this device only, so keep a backup. Camera pictures are never saved or sent.', nowhere: 'This browser is blocking storage, so workouts will not be kept.' }[store.where()];
  $('settings').showModal();
};
$('settings').addEventListener('change', e => { if (e.target.name) { opt[e.target.name] = e.target.value; if (e.target.name === 'mode') opt.fellBack = false; store.saveOptions(); } });
$('settings').addEventListener('close', () => { if (phase === 'home') home(); });
for (const b of document.querySelectorAll('[data-close]')) b.onclick = () => b.closest('dialog').close();
$('backup').onclick = async () => {
  const filename = `press-backup-${dayKey(new Date())}.json`, data = store.export();
  try {
    if (self.claude?.use) { const d = await claude.use('downloads'); if (!d) throw 0; await d.save({ filename, data }); return; }
    const file = new File([data], filename, { type: 'application/json' });
    if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file] }); return; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], { type: 'application/json' })); a.download = filename; a.click();
  } catch { $('where').textContent = 'The backup was not saved.'; }
};
$('restore').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try { $('where').textContent = `Added ${count(store.import(await f.text()), 'workout')} from the backup.`; }
  catch { $('where').textContent = 'That file is not a Press backup. Nothing changed.'; }
};
initHistory(s => toast('Workout deleted', 'Undo', () => store.put(s)));
store.onChange(() => { if (!$('history').hidden) drawHistory(); else if (phase === 'home') home(); });
document.addEventListener('visibilitychange', () => { if (!document.hidden && phase !== 'home') { lock = null; stayAwake(true); } });

route();
if (!block.calm.matches && phase === 'home') { setTimeout(() => phase === 'home' && block.press(1), 500); setTimeout(() => phase === 'home' && block.press(0), 1000); }
if (opt.mode === 'camera') setTimeout(() => loadDetector().catch(() => {}), 1800);

// Inside Claude there is no Home Screen app, so offline storage only applies on the web.
if (!self.claude) {
  navigator.storage?.persist?.().catch(() => {});
  navigator.serviceWorker?.register('sw.js').catch(() => {});
}
