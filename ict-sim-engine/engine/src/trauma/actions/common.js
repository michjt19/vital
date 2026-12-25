// common.js — what the hands-on actions of the trauma lane share: how exact a hand has to be, how the medic's hand rests on him, and
// how he is turned, uncovered and laid back. L is what player.js hands to every action.
import { V3 } from '../scene/cloth.js';
import { PLACES, UNDER } from '../scene/parts.js';

// [SIM] How exact a movement must be, so a mouse or a finger can do it. Simulator tolerances: never shown, never doctrine.
export const TOL = {
  feelSec: 2.5,        // press a wrist this long to feel the beat
  airwaySec: 3,        // look, listen and feel at his mouth
  pressSec: 0.8,       // press a seal down this long
  outGrace: 0.25,      // seconds either side of the out-breath
  wipeOf: 10, wipeNeed: 7, wipeR: 0.024,   // points round the wound the gauze must pass
  edgeOf: 12, edgeNeed: 9, edgeR: 0.024,   // points round the seal the finger must pass
  liftSec: 1,          // hold a lifted seal edge this long
  onWound: 0.09,       // a seal let go farther than this from both wounds (m) is not on a wound
  squareDeg: 25,       // needle: how far off straight still counts as straight (needle skill, ict/nd/config.js perpDeg)
  hubAt: 0.92, outAt: 0.6, // share of the needle in, or out, that counts as all of it
  cleanM: 0.16,        // how far the antiseptic must travel over the skin (m)
  slowPushSec: 10,     // a slow push takes at least this long here; the real one is longer
  tap: 0.35,           // a short press
};
export const UP = V3(0, 1, 0), FAR = V3(0, 0, 1);
export const ease = (t) => { const k = Math.min(1, Math.max(0, t)); return k * k * (3 - 2 * k); };
export const NAMES = { neck: 'Neck', armpitL: 'Left armpit', armpitR: 'Right armpit', groin: 'Groin', armL: 'Left arm', armR: 'Right arm', legL: 'Left leg', legR: 'Right leg', torsoFront: 'Chest and belly', torsoBack: 'Back', front: 'Front of the chest', back: 'Back' };
export const lower = (s) => s[0].toLowerCase() + s.slice(1);

// Which way the fingers point: from that shoulder to the place, along the surface. aside: how far out to the side the arm comes from (m);
// close work uses more, so the arm does not cover what the hand is doing.
export const FINE = 1.1;
export function aim(L, point, normal, hand = 'r', aside = 0.34) { const c = L.stage.camera, r = V3(1, 0, 0).applyQuaternion(c.quaternion), d = point.clone().sub(c.position).addScaledVector(r, hand === 'r' ? -aside : aside); d.y *= 0.25; d.addScaledVector(normal, -d.dot(normal)); if (d.lengthSq() < 1e-4) d.copy(FAR).addScaledVector(normal, -FAR.dot(normal)); return d.normalize(); }
export const under = (L, h) => h.part === 'torso' && Math.abs(h.turn ?? 0) >= UNDER && !L.flags.rolled && !L.flags.sitting;
export function lay(L, h, how = 'tips', { hand = 'r', along, ...o } = {}) {
  if (under(L, h)) { const n = UP.clone().negate(), p = h.point.clone(); p.z += 0.075; p.y = Math.max(p.y - 0.02, 0.035); L.med.to(hand, p, n, FAR, { how: 'flat', roll: 0, quick: 16, ...o }); return; }
  L.med.to(hand, h.point, h.normal, along || aim(L, h.point, h.normal, hand), { how, quick: 26, ...o });
}

// What the medic can really reach on the screen from this view: him, sampled on a grid of lines of sight, once per view. The coach's ring is only ever
// put where a press lands on the right place (Instruction only).
let grid = null;
function reach(L) {
  const c = L.stage.camera, key = [...c.position.toArray(), ...c.quaternion.toArray(), ...L.him.joint('hand_l').toArray()].map((v) => v.toFixed(2)).join(); if (grid?.key === key) return grid.list;
  const b = L.stage.canvasBox(), list = [], NX = 56, NY = 32; for (let i = 1; i < NX; i++) for (let j = 1; j < NY; j++) { const x = b.left + (b.width * i) / NX, y = b.top + (b.height * j) / NY, h = L.parts.hit(L.stage.sight(x, y).clone()); if (h) list.push({ h, x: i / NX, y: j / NY }); }
  grid = { key, list }; return list;
}
// The sample nearest the middle of an area, kept clear of the edges of the screen when it can be.
const middle = (all) => { const free = all.filter((s) => s.x > 0.02 && s.x < 0.98 && s.y > 0.10 && s.y < 0.95), use = free.length ? free : all, x = use.reduce((n, s) => n + s.x, 0) / use.length, y = use.reduce((n, s) => n + s.y, 0) / use.length; return use.reduce((p, s) => (Math.hypot(s.x - x, s.y - y) < Math.hypot(p.x - x, p.y - y) ? s : p)); };
// The middle of the area where a press passes `test`, or null.
export const reachable = (L, test) => { const all = reach(L).filter((s) => test(s.h)); return all.length ? middle(all).h.point : null; };
// The places a hand still has to pass to cover `of`, in order.
const wayOver = (L, of, got, need) => { const list = reach(L).map((s) => [s, L.parts.patches(s.h)]), P = []; for (const id of of) { if (got.has(id) || P.length > need) continue; const all = list.filter(([, ids]) => ids.includes(id)).map(([s]) => s); if (all.length) P.push(middle(all).h.point); } return P; };

// Drag a hand over him; `found(id, spot)` is called once for each place that has been covered. `places` from scene/parts.js.
// kept: places already covered, when the coach puts the action back in the medic's hands (Instruction only).
export function rub(L, { places, how = 'tips', hand = 'r', found, name = (id) => NAMES[id], pace = 0.26, touch, kept = L.kept }) {
  const got = new Set(kept?.got), done = new Set(kept?.done); let on = false;
  const mark = (h) => { for (const [id, pl] of Object.entries(places)) if (!done.has(id) && pl.of.filter((x) => got.has(x)).length >= pl.need) { done.add(id); found(id, h); } };
  const feel = (h) => { lay(L, h, how, { hand }); L.parts.patches(h).forEach((x) => got.add(x)); touch?.(h); mark(h); };
  return { done, keep: () => ({ got: [...got], done: [...done] }), count: (ok = () => true) => { const all = Object.keys(places).filter((id) => ok(name(id))); return [all.filter((id) => done.has(id)).length, all.length]; },
    mark: (ok = () => true) => { const id = Object.keys(places).find((x) => !done.has(x) && ok(name(x))); if (!id) return null; const pl = places[id], seen = wayOver(L, pl.of, got, pl.need - pl.of.filter((x) => got.has(x)).length), P = seen.length ? seen : pl.go.map((g) => L.parts.spot(g, L.stage.camera.position).point); return { at: P[0], path: P.length > 1 ? P.slice(1) : null, name: name(id) }; },
    down(p) { const h = p.hit(); if (!h) return false; on = true; feel(h); return true; }, move(p) { if (!on) return; const h = p.hit(); if (h) feel(h); }, up() { on = false; L.med.away(hand); },
    spots: () => Object.keys(places).map((id) => ({ id, label: name(id), run: async () => { let h = null; for (const go of places[id].go) { h = L.parts.spot(go, L.stage.camera.position); if (go[0] === 'torso') h.turn = go[3]; lay(L, h, how, { hand, quick: 12 }); touch?.(h); await L.wait(pace); } places[id].of.forEach((x) => got.add(x)); mark(h); L.med.away(hand); } })) };
}
// Press on one spot and keep pressing. `where(p)` gives the spot under the pointer or null; full(spot) runs when it has been held long enough.
export function hold(L, { where, sec, full, touch, off }) {
  let h = null, since = 0, did = false;
  const end = () => { if (h) off?.(h); h = null; };
  return {
    filled: () => (h ? Math.min(1, (L.t - since) / (typeof sec === 'function' ? sec(h) : sec)) : 0), // how much of the hold is done, for the ring
    down(p) { h = where(p); if (!h) return false; since = L.t; did = false; touch?.(h); return true; }, move(p) { if (!h) return; const n = where(p); if (n?.key !== h.key) { since = L.t; did = false; if (n) { off?.(h); h = n; } else { end(); return; } } h = n; touch?.(h); }, up: end,
    frame() { if (h) touch?.(h, L.t - since); if (h && !did && L.t - since >= (typeof sec === 'function' ? sec(h) : sec)) { did = true; full(h); } },
    press: async (spot) => { h = spot; since = L.t; did = false; touch?.(h); await L.wait((typeof sec === 'function' ? sec(h) : sec) + 0.12); end(); }, get on() { return h; },
  };
}
// Fingers and thumb on his chin, the arm held low so his face and chest stay in sight.
export const chin = (L) => { const f = L.him.face('mouth'); return { key: 'chin', point: f.point.addScaledVector(f.up, -0.034).addScaledVector(f.normal, -0.004), normal: f.normal.multiplyScalar(0.7).addScaledVector(f.up, -0.7).normalize() }; };
export const atChin = (L) => { const q = chin(L); L.med.to('r', q.point, q.normal, aim(L, q.point, q.normal, 'r', FINE), { how: 'pinch', quick: 16 }); };
export const breathingOut = (L, rate) => { const g = (TOL.outGrace * rate) / 60, w = L.breath; return w >= 0.42 - g || w < g; };

// ---------- how he lies ----------
export const flat = (L) => (L.flags.wrapped || L.flags.wrapping ? 'packaged' : L.him.armor.front >= 1 ? 'bared' : 'lying');
export const seat = (L) => (L.flags.wrapped || L.flags.wrapping ? 'sitWrapped' : 'sitting');
export const place = (L) => (L.flags.litter ? 'packaged' : L.flags.rolled ? 'rolled' : L.flags.sitting ? seat(L) : L.flags.cover ? flat(L) : L.flags.approached ? 'lying' : 'down');
export async function onBack(L) { // lays him back if he is sitting or on his side
  if (L.flags.sitting) { L.flags.sitting = false; L.sound.cloth(); await L.him.go(flat(L), L.reduced ? 0 : 1.5); L.act({ type: 'position', pos: 'back' }); }
  else if (L.flags.rolled) { L.flags.rolled = false; L.sound.cloth(); await L.him.go(flat(L), L.reduced ? 0 : 1.4); }
}
export async function onSide(L) { if (L.flags.rolled) return; await onBack(L); if (L.him.armor.front >= 1) L.him.armor.back = 1; L.flags.rolled = true; L.sound.cloth(); await L.him.go('rolled', L.reduced ? 0 : 1.5); }
// Bring his near side up with the arm out of the way, for work on the ribs. Not on the litter, and not while he is on his side (it already shows).
export const armClear = (L, yes) => { if (L.flags.litter || L.flags.rolled || L.flags.sitting) return Promise.resolve(); L.flags.armOnly = true; return L.him.go(yes ? 'armUp' : flat(L), L.reduced ? 0 : 0.9).finally(() => { L.flags.armOnly = false; }); }; // armOnly: just his arm moves, so the blanket stays where it is
// Lean in to one place on him: seen from his feet's side of it, so the medic's right arm stays clear.
export const closeUp = (p, n) => ({ eye: p.clone().addScaledVector(n, 0.30).add(V3(0.13, 0.24, -0.20)).toArray(), look: p.clone().addScaledVector(n, 0.03).toArray(), fov: 46 });
// Over his near arm, wherever it lies: the wrist and forearm, or the inside of the elbow.
export const armView = (L, at = 0.6) => { const look = L.him.joint('lowerarm_l').lerp(L.him.joint('hand_l'), at), near = at < 0.4; return { eye: look.clone().add(near ? V3(0.10, 0.54, -0.40) : V3(0.06, 0.62, -0.34)).toArray(), look: look.toArray(), fov: near ? 46 : 50 }; };
// His face, from in front of him, lying or sitting.
export const faceView = (L) => { if (!L.flags.sitting) return 'face'; const f = L.him.face('nose'); return { eye: f.point.clone().addScaledVector(f.normal, 0.40).add(V3(0.04, 0.10, -0.22)).toArray(), look: f.point.clone().add(V3(0, -0.04, 0)).toArray(), fov: 48 }; };
// He sits against the wall with his legs out in front: views of both hands, and of both legs or both feet, from where they are now.
export const handsView = (L) => { const a = L.him.joint('hand_l'), b = L.him.joint('hand_r'), look = a.clone().lerp(b, 0.4); return { eye: look.clone().add(V3(0.34, 0.74, -0.62)).toArray(), look: look.add(V3(0, 0.03, 0)).toArray(), fov: 58 }; };
export const legsView = (L, feet) => { const at = (j) => L.him.joint(`${j}_l`).lerp(L.him.joint(`${j}_r`), 0.5), look = feet ? at('foot') : at('calf'); return { eye: look.clone().add(feet ? V3(0.14, 0.72, -0.60) : V3(0.16, 0.92, -0.78)).toArray(), look: look.toArray(), fov: feet ? 52 : 62 }; };
export const sideView = (L) => (L.flags.rolled ? 'back' : L.flags.sitting ? 'sat' : 'side');
export const bareFront = (L) => L.him.cloth.front >= 1, bareBack = (L) => L.him.cloth.back >= 1;
export const tween = async (L, sec, f) => { const n = L.reduced ? 1 : Math.max(1, Math.round(sec / 0.033)); for (let i = 1; i <= n; i++) { f(ease(i / n)); if (n > 1) await L.wait(sec / n); } };
// Points on his skin in a ring round a pinned place.
export function ringOf(L, pin, r, n) { const { point, normal } = L.him.where(pin), a = Math.abs(normal.x) > 0.9 ? UP : V3(1, 0, 0), u = a.clone().addScaledVector(normal, -a.dot(normal)).normalize(), v = normal.clone().cross(u); return Array.from({ length: n }, (_, i) => { const t = (i / n) * Math.PI * 2; return point.clone().addScaledVector(u, Math.cos(t) * r).addScaledVector(v, Math.sin(t) * r); }); }
export { PLACES, V3 };
