// Turns "how big is the face in the camera" into push-ups.
// A bigger face means you are closer to the phone, so further down.
// feed(size, t): size = face width as a share of the frame, or null when no face is seen; t in ms.
const LN = Math.log, clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export function createCounter() {
  let up = 0, depth = LN(1.9), s = 0, state = 'find', reps = 0;
  let steady = [], downAt = 0, lastRep = -1e9, peak = 0, lostAt = 0, p = 0, low = 0, hold = [];

  const isSteady = (list, ms, tol) => {
    if (list.length < 4 || list.at(-1)[1] - list[0][1] < ms) return false;
    const v = list.map(x => x[0]);
    return Math.max(...v) / Math.min(...v) < 1 + tol;
  };
  const median = list => list.map(x => x[0]).sort((a, b) => a - b)[list.length >> 1];
  const out = (event, extra) => ({ event, state, reps, p: clamp(p, 0, 1), ...extra });

  function feed(size, t) {
    // 1. Find the top position: hold still for about a second.
    if (state === 'find') {
      if (size == null) { steady = []; return out(null, { lost: true }); }
      steady.push([size, t]);
      while (steady.length > 2 && t - steady[1][1] >= 1100) steady.shift();
      if (isSteady(steady, 1100, .14)) {
        up = s = median(steady); state = 'up'; p = 0; lostAt = 0;
        return out('ready');
      }
      return out(null);
    }

    // 2. No face. Close to the phone the camera cannot fit a whole face, so that counts as down.
    if (size == null) {
      lostAt ||= t;
      if (state === 'up' && p > .35 && t - lostAt > 60) { state = 'down'; downAt = t; peak = 0; p = 1; return out('down', { lost: true }); }
      if (state === 'down') p = 1;
      return out(null, { lost: true, lostFor: t - lostAt });
    }
    if (lostAt) { s = size; lostAt = 0; hold = []; }
    s += (size - s) * .6;
    p = LN(s / up) / depth;

    // 3. Keep the top position honest: it follows you quickly if you settle further away.
    if (s < up) up += (s - up) * .1;
    else if (state === 'up' && p < .12) up += (s - up) * .01;
    hold.push([s, t]);
    while (hold.length > 2 && t - hold[1][1] >= 3000) hold.shift();
    if (p > .2 && s / up < 2.2 && isSteady(hold, 3000, .06)) { up = s; p = 0; state = 'up'; low = 0; hold = []; return out('reset'); }

    // 4. One push-up is down past 60%, then back above 30%.
    if (state === 'up') {
      low = Math.max(low, p);
      if (p > .6) { state = 'down'; downAt = t; peak = s; low = 0; return out('down'); }
      if (p < .12 && low > .33) { low = 0; return out('shallow'); }
    } else {
      peak = Math.max(peak, s);
      if (p < .3) {
        state = 'up'; low = 0;
        if (peak) depth = clamp(depth + (LN(peak / up) - depth) * .25, LN(1.6), LN(3.5));
        if (t - downAt > 200 && t - lastRep > 550) { lastRep = t; reps++; return out('rep'); }
      }
    }
    return out(null);
  }
  return { feed, get reps() { return reps; } };
}
