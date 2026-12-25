// motions.js — the math of the lane's hands-on actions. Pure: no DOM, no three.js, no randomness, no clock.
// Input is pointer samples [{ p, t }]: p = a position on a surface ([x, y] or [x, y, z]), t = seconds, in time order.
// A sample with p null means the hand is off. Output is plain numbers and flags.
// Every tolerance is an argument: the caller owns it. This file holds no thresholds. A formula marked NEW has no
// counterpart in the earlier hands-on tasks; "from f:n" is the file (under src/ict/) and line it was copied from.

const TAU = Math.PI * 2;
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const on = (s) => !!s && Array.isArray(s.p) && s.p.every(Number.isFinite) && Number.isFinite(s.t);
const sub = (a, b) => a.map((v, i) => v - b[i]);
const dot = (a, b) => a.reduce((n, v, i) => n + v * b[i], 0);
const len = (a) => Math.hypot(...a);
const unit = (a) => { const l = len(a) || 1; return a.map((v) => v / l); };
const need = (name, v) => { if (!Number.isFinite(v)) throw new Error(`motions: ${name} is required`); return v; };

// Distance from q to segment ab, and how far along ab (0..1) the nearest point is. Projection from nd/index.js:30.
function toSegment(q, a, b) {
  const v = sub(b, a), vv = dot(v, v), f = vv ? clamp01(dot(sub(q, a), v) / vv) : 0;
  return { d: len(sub(q, a.map((x, i) => x + v[i] * f))), f };
}

// Unbroken stretches of contact. A lift (p null) ends a stroke; so does a silence longer than maxGapSec, if given.
export function strokes(samples, maxGapSec = Infinity) {
  const out = []; let cur = null;
  for (const s of samples) {
    if (!on(s)) { cur = null; continue; }
    if (!cur || s.t - cur[cur.length - 1].t > maxGapSec) out.push(cur = []);
    cur.push(s);
  }
  return out;
}

// NEW. Rake, sweep, wipe, feel edges: the share of the target points the hand passed within `radius` of.
export function coverage(samples, targets, { radius, maxGapSec } = {}) {
  need('radius', radius);
  const runs = strokes(samples, maxGapSec);
  const hit = targets.map((q) => runs.some((r) => r.some((s, i) => toSegment(q, s.p, (r[i + 1] || s).p).d <= radius)));
  const n = hit.filter(Boolean).length;
  return { frac: targets.length ? n / targets.length : 0, hit, missed: hit.map((h, i) => (h ? -1 : i)).filter((i) => i >= 0) };
}

// Press and hold with steady contact. The held time restarts on a lift or on leaving the spot.
// Held >= required is from mh/steps.js:246; a window with an upper end is from nd/config.js:17 and ci/steps.js:229.
export function pressHold(samples, { at, radius, minSec, maxSec = Infinity, maxGapSec } = {}) {
  need('radius', radius); need('minSec', minSec);
  let longest = 0, held = 0, since = null, breaks = 0, prev = null;
  for (const s of samples) {
    const inside = on(s) && len(sub(s.p, at)) <= radius;
    const gap = inside && prev && since !== null && s.t - prev.t > (maxGapSec ?? Infinity);
    if (since !== null && (!inside || gap)) { since = null; breaks++; }
    if (inside) { since ??= s.t; held = s.t - since; longest = Math.max(longest, held); }
    prev = s;
  }
  if (since === null) held = 0;
  return { held, longest, breaks, down: since !== null, ok: longest >= minSec - 1e-6 && longest <= maxSec, early: longest < minSec - 1e-6, long: longest > maxSec };
}

// True when time t is in the breathing-out half of the cycle at `rr` per minute, `graceSec` either side. From ci/steps.js:77-80.
export function breathingOut(t, rr, graceSec) {
  need('graceSec', graceSec);
  const falling = (x) => Math.cos((TAU * x * rr) / 60) < 0;
  return [t - graceSec, t, t + graceSec].some(falling);
}

// Drag along a path (move a band, carry a flap, slide something in). Progress is the furthest point reached along the
// polyline without skipping: a sample counts only within `radius` of the path and at most `maxJump` (0..1) ahead.
// Projection onto a line from mh/index.js:210-213. The polyline, the radius and the jump limit are NEW.
export function dragPath(samples, path, { radius, maxJump = 1 } = {}) {
  need('radius', radius);
  const lens = path.slice(1).map((b, i) => len(sub(b, path[i]))), total = lens.reduce((a, b) => a + b, 0);
  let progress = 0, offPath = 0;
  for (const s of samples.filter(on)) {
    let best = null, run = 0;
    lens.forEach((l, i) => {
      const g = toSegment(s.p, path[i], path[i + 1]), at = total ? (run + g.f * l) / total : 0;
      if (g.d <= radius && at <= progress + maxJump && (!best || g.d < best.d)) best = { d: g.d, at };
      run += l;
    });
    if (best) progress = Math.max(progress, best.at); else offPath++;
  }
  return { progress, offPath };
}

// Pull along a set direction: 0 at the start, 1 at `from + axis`. Needle withdrawal, plunger, a peel tab, driver push.
// From nd/index.js:30 (axisFrac) with the clamp at nd/index.js:54-59.
export function axisPull(samples, { from, axis, start = 0 }) {
  const down = samples.filter(on), vv = dot(axis, axis) || 1;
  if (!down.length) return { frac: clamp01(start), peak: clamp01(start) };
  const f = down.map((s) => clamp01(start + dot(sub(s.p, from ?? down[0].p), axis) / vv));
  return { frac: f[f.length - 1], peak: Math.max(...f) };
}

// Pull any way: distance from where the hand went down over `fullTravel` (arm lift, band tail, bandage tension).
// From mh/index.js:205-207, 217-218 and 230-231.
export function pullDistance(samples, { fullTravel, start = 0 }) {
  need('fullTravel', fullTravel);
  const down = samples.filter(on);
  return { frac: down.length ? clamp01(start + len(sub(down[down.length - 1].p, down[0].p)) / fullTravel) : clamp01(start) };
}

// Place a round seal against a wound: the dressing left beyond the wound's edge on its narrowest side.
// Centred margin less the offset, from ci/steps.js:149-159. All lengths in one unit.
export function placementMargin(centre, wound, { sealRadius, woundRadius, minMargin, allow = 0 }) {
  need('sealRadius', sealRadius); need('woundRadius', woundRadius); need('minMargin', minMargin);
  const offset = len(sub(centre, wound)), margin = sealRadius - woundRadius - offset;
  return { offset, margin, covered: margin >= 0, ok: margin >= minMargin - allow - 1e-9 };
}

// Needle angle. `dir` points from the skin inward, `normal` outward. offDeg = away from square to the surface;
// medialDeg = lean toward `medial` (positive = toward it). From nd/anatomy.js:13 and 66-73.
export function needleAim(dir, normal, medial) {
  const inward = unit(normal.map((v) => -v)), d = unit(dir), perp = dot(d, inward);
  const offDeg = (Math.acos(Math.max(-1, Math.min(1, perp))) * 180) / Math.PI;
  if (!medial) return { offDeg, medialDeg: 0 };
  const m = unit(medial), across = unit(m.map((v, i) => v - inward[i] * dot(m, inward)));
  return { offDeg, medialDeg: (Math.atan2(dot(d, across), perp) * 180) / Math.PI };
}

// Needle depth: push along the needle axis, 0 = tip at skin, 1 = hub at skin. Depth keeps what was reached when the
// hand comes off. From nd/index.js:73-76; the snap to full depth from io/index.js:202 (there at 0.9).
export function needleDepth(samples, { from, axis, start = 0, hubAt }) {
  need('hubAt', hubAt);
  const { frac } = axisPull(samples, { from, axis, start });
  return { depth: frac >= hubAt ? 1 : frac, hub: frac >= hubAt };
}

// Twist or wind around a centre: the angle turned, unwrapped across +/-180 degrees. `u`, `v` are two unit axes of the
// plane for [x, y, z] samples. From mh/index.js:78-86 (total either way) and io/index.js:210-212 (signed, one way).
export function turns(samples, { centre, u = [1, 0, 0], v = [0, 1, 0] }) {
  let total = 0, net = 0, prev = null;
  for (const s of samples) {
    if (!on(s)) { prev = null; continue; }
    const r = sub(s.p, centre), two = r.length === 2;
    const psi = two ? Math.atan2(r[1], r[0]) : Math.atan2(dot(r, v), dot(r, u));
    if (prev !== null) { let d = psi - prev; d -= TAU * Math.round(d / TAU); total += Math.abs(d) / TAU; net += d / TAU; }
    prev = psi;
  }
  return { total, net };
}

// Wrap a bandage: enough turns to cover, at a tension inside the band. Judged as in mh/steps.js:298.
export function wrapResult(count, tension, { turnsNeeded, loose, tight = Infinity }) {
  need('turnsNeeded', turnsNeeded); need('loose', loose);
  return { turns: count, tension, short: count < turnsNeeded, loose: tension < loose, tight: tension > tight, ok: count >= turnsNeeded && tension >= loose && tension <= tight };
}

// Slow push over time. `samples` are [{ v, t }], v = share of the syringe pushed (0..1). What has gone in never comes
// back (io/index.js:219-221). Timing the push from first movement to `doneAt` is NEW.
export function slowPush(samples, { minSec, doneAt = 1 }) {
  need('minSec', minSec);
  let pushed = 0, t0 = null, t1 = null, prev = null;
  for (const s of samples) {
    const v = clamp01(s.v);
    if (v > pushed) { t0 ??= prev?.t ?? s.t; pushed = v; if (t1 === null && pushed >= doneAt - 1e-6) t1 = s.t; }
    prev = s;
  }
  const done = t1 !== null, sec = t0 === null ? 0 : (t1 ?? prev.t) - t0;
  return { pushed, sec, done, tooFast: done && sec < minSec - 1e-6 };
}

// NEW. Count breaths against the clock: one tap per breath between start and stop. The earlier tasks only have a
// button (ci/steps.js:110-112). `perMin` scales the count to a minute.
export function breathCount(taps, { from, to, minSec }) {
  need('from', from); need('to', to); need('minSec', minSec);
  const sec = to - from, count = taps.filter((t) => t >= from && t <= to).length;
  return { count, sec, perMin: sec > 0 ? Math.round((count * 60) / sec) : 0, enough: sec >= minSec - 1e-6 };
}
