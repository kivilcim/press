// The block: soft matter with a constant-ish volume. level 0 = standing tall, 1 = pressed flat.
const $ = id => document.getElementById(id);
const stage = $('stage'), path = $('block'), num = $('num'), tag = $('tag'), floor = $('floor'), lines = $('lines'), mark = $('mark'), tick = $('tick'), past = $('past');
const calm = matchMedia('(prefers-reduced-motion: reduce)');
// Grit that breaks off the block when it hits the floor.
const dust = document.createElement('canvas'); dust.id = 'dust'; dust.setAttribute('aria-hidden', 'true'); stage.insertBefore(dust, num);
const grit = dust.getContext('2d'); let bits = [], hue = 0, foot = [0, 0, 0], had = 0;
let target = 0, x = 0, v = 0, stiff = 420, then = 0, W = 0, H = 0, base = 0, dirty = true, wide = null, text = '0', label = '', laid = 0, last = 0;
const mix = (a, b, t) => a + (b - a) * t;

// Digit widths at narrow, normal and wide settings, measured once from the real font.
function measure() {
  const m = document.createElement('span');
  m.style.cssText = 'position:absolute;visibility:hidden;font-weight:850;font-size:100px;font-variant-numeric:tabular-nums';
  m.textContent = '0000000000'; document.body.append(m);
  wide = [50, 100, 150].map(s => { m.style.fontStretch = s + '%'; return m.getBoundingClientRect().width / 1000; });
  m.remove(); dirty = true;
}
function resize() {
  W = stage.clientWidth; H = stage.clientHeight; base = floor.offsetHeight; dirty = true;
  const d = devicePixelRatio || 1; dust.width = Math.round(W * d); dust.height = Math.round(H * d); grit.setTransform(d, 0, 0, d, 0, 0);
}

function dustStep(dt) {
  const fl = H - base;
  grit.clearRect(0, 0, W, H);
  bits = bits.filter(q => (q.life -= dt * .45) > 0);
  for (const q of bits) {
    q.vy += 2200 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.a += q.spin * dt;
    // The flat block nearly fills the screen, so chips bounce off the edges instead of leaving.
    if (q.x < q.s / 2 || q.x > W - q.s / 2) { q.x = Math.min(W - q.s / 2, Math.max(q.s / 2, q.x)); q.vx *= -.6; }
    if (q.y > fl - q.s / 2) { q.y = fl - q.s / 2; q.vy *= -.32; q.vx *= .6; q.spin *= .5; }
    grit.globalAlpha = Math.min(1, q.life * 2); grit.fillStyle = q.c;
    grit.save(); grit.translate(q.x, q.y); grit.rotate(q.a);
    grit.beginPath(); grit.moveTo(-q.s / 2, q.s / 3); grit.lineTo(0, -q.s / 2); grit.lineTo(q.s / 2, q.s / 4); grit.lineTo(q.s / 6, q.s / 2); grit.closePath(); grit.fill();
    grit.restore();
  }
  grit.globalAlpha = 1;
}

function draw() {
  const room = H - base, p = x;
  const h = Math.max(70, mix(room * .97, Math.max(96, room * .2), p));
  const w = Math.min(W, mix(W * .74, W * .97, p));
  const bulge = Math.max(0, p) * Math.min(26, h * .16) - Math.min(0, p) * -30;
  const l = (W - w) / 2 + Math.max(0, bulge), r = W - l, b = H - base, t = b - h, c = Math.min(mix(34, 46, p), h / 2.2);
  // Trace a rounded slab, then push the sides out by a smooth curve so it bulges like clay.
  const pts = [], add = (px, py) => {
    const u = (py - t) / h, out = Math.sin(Math.PI * Math.min(1, Math.max(0, u))) * bulge, dip = Math.max(0, p) * 6 * Math.sin(Math.PI * Math.min(1, Math.max(0, (px - l) / (r - l)))) * (1 - u);
    pts.push(`${(px + out * Math.sign(px - W / 2)).toFixed(1)} ${(py + dip).toFixed(1)}`);
  };
  const arc = (cx, cy, rad, from) => { for (let i = 0; i <= 8; i++) { const a = (from + i / 8) * Math.PI / 2; add(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad); } };
  const down = px => { for (let i = 1; i < 12; i++) add(px, mix(t + c, b - 8, i / 12)); };
  for (let i = 0; i <= 12; i++) add(mix(l + c, r - c, i / 12), t);
  arc(r - c, t + c, c, -1); down(r); arc(r - 8, b - 8, 8, 0); arc(l + 8, b - 8, 8, 1);
  for (let i = 11; i > 0; i--) add(l, mix(t + c, b - 8, i / 12));
  arc(l + c, t + c, c, 2);
  path.setAttribute('d', 'M' + pts.join('L') + 'Z');
  foot = [l, r, b];
  // Each push-up lays one line in the block. A heavier line marks what you did last time.
  const full = Math.max(10, last * 1.25, laid * 1.15);
  const seam = (n, ends) => {
    const y = b - h * n / full, u = (y - t) / h, k = Math.max(0, t + c - y), cut = c - Math.sqrt(c * c - k * k);
    const e = l - Math.sin(Math.PI * u) * bulge + cut, sag = Math.max(0, p) * 6 * (1 - u);
    if (ends) return `M${(e - 14).toFixed(1)} ${y.toFixed(1)}h14M${(W - e).toFixed(1)} ${y.toFixed(1)}h14`;
    return `M${e.toFixed(1)} ${y.toFixed(1)}Q${W / 2} ${(y + sag * 2 + (n % 3 - 1) * 5).toFixed(1)} ${(W - e).toFixed(1)} ${y.toFixed(1)}`;
  };
  let d = ''; for (let i = 1; i <= laid; i++) d += seam(i);
  lines.setAttribute('d', d);
  mark.setAttribute('d', last ? seam(last) : '');
  tick.setAttribute('d', last ? seam(last, true) : '');
  past.style.opacity = last ? Math.max(0, 1 - p * 5) : 0;
  past.style.transform = `translate(${W * .87 + 6}px,${b - h * last / full - past.offsetHeight - 2}px)`;
  if (!wide) return;
  const q = Math.min(1, Math.max(0, p)), s = mix(50, 150, q);
  const em = s < 100 ? mix(wide[0], wide[1], (s - 50) / 50) : mix(wide[1], wide[2], (s - 100) / 50);
  const tagH = label ? 34 : 0, n = Math.max(2, text.length);
  const size = Math.min((r - l) * .84 / (n * em), (h - tagH) * .92);
  const nw = text.length * em * size, tall = Math.min(1.7, Math.max(1, (h - tagH) * .74 / size)), all = size * tall + tagH, y = t + (h - all) / 2;
  num.style.fontSize = size + 'px'; num.style.fontStretch = s + '%';
  num.style.transform = `translate(${(W - nw) / 2}px,${y}px) scaleY(${tall})`;
  tag.style.transform = `translate(${(W - tag.offsetWidth) / 2}px,${y + size * tall}px)`;
}

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(.04, (now - then) / 1000); then = now;
  if (bits.length) dustStep(dt);
  if (!dirty && Math.abs(target - x) < .0005 && Math.abs(v) < .001) return;
  const damp = 2 * Math.sqrt(stiff) * (calm.matches || target > x ? 1 : .5);
  for (let i = 0; i < 4; i++) { v += ((target - x) * stiff - v * damp) * dt / 4; x += v * dt / 4; }
  dirty = false;
  if (H) draw();
}

export const block = {
  calm,
  press(p, k = 420) { target = p; stiff = k; },
  jump(p) { target = x = p; v = 0; dirty = true; },
  number(n) { text = String(n); num.textContent = text; dirty = true; },
  lay(n, before = 0) { laid = n; last = before; past.textContent = before || ''; dirty = true; },
  label(s) { label = s; tag.textContent = s; dirty = true; },
  colour(i) { hue = i; stage.style.setProperty('--fill', `var(--p${i % 5})`); },
  // Chips of the block's own colour, with a few dark ones, thrown up from both bottom corners into the space above the block.
  crumble(power = 1) {
    if (calm.matches || !W) return;
    const [l, r, b] = foot, css = getComputedStyle(document.documentElement), k = Math.min(1.25, Math.sqrt(power));
    const cols = [css.getPropertyValue('--p' + hue % 5).trim(), css.getPropertyValue('--on').trim()];
    for (let i = 0, n = Math.round(18 * power); i < n; i++) {
      const side = i % 2 ? 1 : -1;
      bits.push({ x: (side > 0 ? r : l) + side * 4, y: b - Math.random() * 18, vx: side * (120 + Math.random() * 380) * k, vy: -(450 + Math.random() * 750) * k,
        s: 8 + Math.random() * 12, a: Math.random() * 6, spin: (Math.random() - .5) * 14, c: cols[Math.random() < .35 ? 1 : 0], life: 1 });
    }
    if (bits.length > 260) bits.splice(0, bits.length - 260);
  },
  thud(k = 1) {
    if (calm.matches || !stage.animate) return;
    stage.animate([{ transform: 'none' }, { transform: `translateY(${4 * k}px)` }, { transform: `translateY(${-1.5 * k}px)` }, { transform: 'none' }], { duration: 240, easing: 'ease-out' });
  },
  layers(sets) {
    const grew = sets.length > had; had = sets.length;
    floor.replaceChildren(...sets.map((s, i) => {
      const e = document.createElement('i');
      e.style.cssText = `height:${Math.max(8, Math.min(26, s.reps * 1.2))}px;background:var(--p${i % 5})`;
      return e;
    }));
    resize();
    // A finished set drops onto the pile and compacts.
    const top = floor.lastElementChild;
    if (grew && top && !calm.matches && top.animate) {
      top.animate([{ transform: 'translateY(-160px) scaleY(2.4)', opacity: 0 }, { transform: 'translateY(0) scaleY(1.5)', opacity: 1, offset: .6 }, { transform: 'scaleY(.8)', offset: .8 }, { transform: 'none' }],
        { duration: 560, easing: 'cubic-bezier(.4,0,.2,1)' });
      setTimeout(() => block.thud(1.6), 340);
    }
  },
};
new ResizeObserver(resize).observe(stage);
document.fonts.load('850 100px Anybody', '0123456789').then(measure, measure);
document.fonts.ready.then(measure);
requestAnimationFrame(frame);
