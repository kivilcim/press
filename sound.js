// Fault line: the rock is under strain. It crackles more with each push-up and breaks on every tenth.
// Every sound is calculated here, so there are no recordings to load. c = { n: push-up number, sets: finished sets beneath }
let sr = 48000, seed = Date.now() | 0;
const R = () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const buf = s => new Float32Array(Math.ceil(sr * s)), mix = (a, b, t) => a + (b - a) * t;
const hitAt = sets => sets > 1 ? 1.08 : .68; // when the slab lands in The Drop, see dropIn in strata.js

// One ringing partial: pitch, loudness, how long it lasts.
function ring(b, t, f, a, tau) {
  const s = Math.round(t * sr), n = Math.min(b.length - s, Math.ceil(tau * 7 * sr)), w = 2 * Math.PI * f / sr, rise = .0006 * sr;
  for (let i = 0; i < n; i++) b[s + i] += a * Math.min(1, i / rise) * Math.exp(-i / sr / tau) * Math.sin(w * i);
}
// One grain of breaking rock: a tick of noise with three short, unrelated partials.
function grain(b, t, a, size, bright) {
  const f = mix(900, 4600, R() * bright) / mix(.8, 2, size), s = Math.round(t * sr), n = Math.min(b.length - s, Math.round(sr * mix(.0008, .004, size)));
  for (let i = 0; i < n; i++) b[s + i] += a * .8 * (R() * 2 - 1) * (1 - i / n);
  for (const k of [1, 1.63, 2.71]) ring(b, t, f * k * mix(.94, 1.06, R()), a * .45 / k, mix(.0015, .011, size) * (.5 + R()));
}
// Real fractures are mostly tiny ticks and a few big snaps, so loudness follows a steep curve.
function crackle(b, t, dur, count, { a = .5, size = .4, bright = .7, when = u => u } = {}) {
  for (let i = 0; i < count; i++) { const big = Math.pow(R(), 3); grain(b, t + when(R()) * dur, a * (.12 + big), size * (.3 + big), bright); }
}
// Heavy landing. The overdrive adds overtones, because phone speakers cannot play the low note itself.
function thump(b, t, f, a, tau) {
  const s = Math.round(t * sr), n = Math.min(b.length - s, Math.ceil(tau * 6 * sr)); let p = 0;
  for (let i = 0; i < n; i++) { const x = i / sr; p += 2 * Math.PI * f * (1 + 2.2 * Math.exp(-x / .018)) / sr; b[s + i] += a * Math.min(1, x / .001) * Math.exp(-x / tau) * Math.tanh(3.2 * Math.sin(p)); }
}
function knock(b, t, f, a, tau) { ring(b, t, f, a, tau); ring(b, t, f * 2.32, a * .5, tau * .55); ring(b, t, f * 4.25, a * .28, tau * .3); grain(b, t, a * .5, .3, .8); }
// Noise through a moving filter: grinding when rough, wet when smooth.
function rub(b, t, dur, f0, f1, a, q, rough) {
  const s = Math.round(t * sr), n = Math.min(b.length - s, Math.round(dur * sr)); let y1 = 0, y2 = 0, g = 1, to = 1;
  for (let i = 0; i < n; i++) {
    const u = i / n, r = Math.exp(-Math.PI * mix(f0, f1, u) / q / sr), w = 2 * Math.PI * mix(f0, f1, u) / sr;
    if (rough && i % 220 === 0) to = R() < rough * .6 ? .05 : .4 + R(); g += (to - g) * .02;
    const y = (R() * 2 - 1) * 1.3 * Math.sqrt(1 - r) * Math.sin(w) + 2 * r * Math.cos(w) * y1 - r * r * y2; y2 = y1; y1 = y;
    b[s + i] += a * y * g * Math.sin(Math.PI * Math.pow(u, .6));
  }
}
// The blow travels down: every finished set beneath answers, later and lower.
const answer = (b, t, sets, f) => { for (let i = 1; i <= Math.min(5, sets); i++) { const at = t + i * .075; f(at, i, .55 / (1 + i * .35)); } };

const strain = n => ((n - 1) % 10) / 9;
const moments = {
  // Going down: ticks that thicken as ten gets closer.
  down(c) { const s = strain(c.n), b = buf(.5); crackle(b, 0, .4, 7 + s * 45, { a: .45 + s * .25, size: .25 + s * .3, bright: .8, when: u => Math.pow(u, .45) }); return b; },
  // The bottom: a crunch, then a knock from every finished set beneath.
  hit(c) {
    const s = strain(c.n), b = buf(1.1); thump(b, 0, 92, .5, .07); crackle(b, 0, .07 + s * .27, 12 + s * 110, { a: .4 + s * .5, size: .35 + s * .4, bright: .75, when: u => u * u });
    answer(b, 0, c.sets, (t, i, a) => { knock(b, t, 420 / (1 + i * .22), a * .5, .03); crackle(b, t, .05, 7, { a: a * .7, size: .6, bright: .4 }); }); return b;
  },
  // Coming up: one clear knock, only when it counts.
  count() { const b = buf(.3); knock(b, 0, 620, .55, .035); return b; },
  // Every tenth: the rock splits and rubble runs off.
  tenth() {
    const b = buf(1.7); grain(b, 0, 1.3, 1, .6); crackle(b, 0, .09, 60, { a: 1, size: .9, bright: .6 }); thump(b, .012, 78, .75, .16); rub(b, .03, .5, 700, 260, .5, 1.5, .7);
    crackle(b, .08, 1.35, 110, { a: .5, size: .45, bright: .8, when: u => u * u }); return b;
  },
  // More than last time: a crack races upwards and rings.
  past() { const b = buf(1); for (let i = 0; i < 26; i++) { const u = i / 26; grain(b, Math.pow(u, .8) * .34, .25 + u * .5, .25, .3 + u * .7); } knock(b, .36, 930, .6, .09); knock(b, .36, 1395, .35, .12); return b; },
  // Not low enough: a dull scrape, no knock.
  shallow() { const b = buf(.35); rub(b, 0, .22, 900, 600, .55, 1.2, .8); crackle(b, .02, .18, 6, { a: .16, size: .15 }); return b; },
  // A finished set slides across and lands. The hit comes at .34 s, with the picture.
  land(c) { const b = buf(1.4); rub(b, 0, .32, 420, 900, .55, 1.4, .8); thump(b, .34, 84, .75, .13); crackle(b, .34, .12, 50, { a: .8, size: .7, bright: .55 }); crackle(b, .42, .8, 34, { a: .35, size: .35, when: u => u * u }); answer(b, .36, c.sets, (t, i, a) => knock(b, t, 380 / (1 + i * .22), a * .6, .035)); return b; },
  // Two knocks: start now.
  ready() { const b = buf(.7); knock(b, 0, 520, .5, .04); knock(b, .17, 700, .6, .05); crackle(b, .17, .12, 8, { a: .3, size: .3 }); return b; },
  // The Drop: sets clap together, the slab hits, and the blow runs down through older days.
  drop(c) {
    const b = buf(3.4), at = hitAt(c.sets); if (c.sets > 1) for (let i = 0; i < c.sets; i++) { const t = .2 + i * .3 / c.sets; knock(b, t, 560 - i * 50, .5, .04); crackle(b, t, .05, 12, { a: .5, size: .5 }); }
    grain(b, at, 1.4, 1, .5); thump(b, at, 64, 1, .3); thump(b, at + .01, 118, .5, .12); crackle(b, at, .16, 110, { a: 1, size: 1, bright: .5 });
    for (let i = 1; i < 8; i++) { const t = at + i * .085, a = 1 / (1 + i * .5); knock(b, t, 400 / (1 + i * .16), a * .6, .05); crackle(b, t, .06, 12, { a: a * .8, size: .8, bright: .4 }); }
    rub(b, at + .04, 1, 600, 180, .7, 1.3, .7); crackle(b, at + .2, 1.9, 130, { a: .42, size: .4, bright: .8, when: u => u * u }); return b;
  },
};

export function render(moment, c, rate) {
  sr = rate; const b = moments[moment]({ n: 1, sets: 0, ...c }), tail = sr * .02;
  for (let i = 0; i < b.length; i++) b[i] = Math.tanh(b[i] * 1.25) * .85 * Math.min(1, (b.length - i) / tail);
  return b;
}

let ctx, out, on = () => true, live = new Set();
const made = new Map(), key = (m, c) => `${m} ${c?.n} ${c?.sets}`;
function connect() {
  const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -8; lim.ratio.value = 8; lim.attack.value = .002; lim.release.value = .12; lim.connect(ctx.destination);
  out = ctx.createGain(); out.connect(lim);
  // A small stone room.
  const room = ctx.createConvolver(), n = Math.round(ctx.sampleRate * .7), ir = ctx.createBuffer(2, n, ctx.sampleRate), wet = ctx.createGain();
  for (let k = 0; k < 2; k++) { const d = ir.getChannelData(k); let lp = 0; for (let i = 0; i < n; i++) { lp += ((Math.random() * 2 - 1) - lp) * .45; d[i] = lp * Math.exp(-i / ctx.sampleRate / .11); } }
  room.buffer = ir; wet.gain.value = .22; out.connect(room).connect(wet).connect(lim);
}
// Sound must never stop a push-up from counting, so every failure here is silent.
export const sound = {
  when(f) { on = f; },
  wake() { try { ctx ||= new (self.AudioContext || self.webkitAudioContext)(); ctx.resume(); if (!out) connect(); } catch { ctx = null; } },
  // Work out the next sounds between push-ups, so they start on time.
  ahead(...list) {
    if (!ctx || !on()) return;
    setTimeout(() => { try { made.clear(); for (const [m, c] of list) made.set(key(m, c), render(m, c, ctx.sampleRate)); } catch {} }, 120);
  },
  play(m, c, delay = 0) {
    if (!ctx || !on()) return;
    try {
      if (ctx.state !== 'running') ctx.resume();
      const d = made.get(key(m, c)) || render(m, c, ctx.sampleRate), b = ctx.createBuffer(1, d.length, ctx.sampleRate), s = ctx.createBufferSource();
      b.copyToChannel(d, 0); s.buffer = b; s.connect(out); s.start(ctx.currentTime + delay); live.add(s); s.onended = () => live.delete(s);
    } catch {}
  },
  stop() { for (const s of live) try { s.stop(); } catch {} live.clear(); },
};
