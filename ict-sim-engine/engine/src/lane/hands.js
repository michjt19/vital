// hands.js — how the medic's hands work in every practice lane: press and hold, which way the hand points, what can be reached on the screen, and
// movements that take time. `L` is what lane/player.js hands to every action. How exact a movement must be belongs to each lane.
import { THREE } from '../engine/render.js';

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const UP = V3(0, 1, 0), FAR = V3(0, 0, 1);
export const ease = (t) => { const k = Math.min(1, Math.max(0, t)); return k * k * (3 - 2 * k); };

// Which way the fingers point: from that shoulder to the place, along the surface. aside: how far out to the side the arm comes from (m);
// close work uses more, so the arm does not cover what the hand is doing.
export const FINE = 1.1;
export function aim(L, point, normal, hand = 'r', aside = 0.34) { const c = L.stage.camera, r = V3(1, 0, 0).applyQuaternion(c.quaternion), d = point.clone().sub(c.position).addScaledVector(r, hand === 'r' ? -aside : aside); d.y *= 0.25; d.addScaledVector(normal, -d.dot(normal)); if (d.lengthSq() < 1e-4) d.copy(FAR).addScaledVector(normal, -FAR.dot(normal)); return d.normalize(); }

// What the medic can really reach on the screen from this view: him, sampled on a grid of lines of sight, once per view. The coach's ring is only ever
// put where a press lands on the right place (Instruction only).
let grid = null;
export function reach(L) {
  const c = L.stage.camera, key = [...c.position.toArray(), ...c.quaternion.toArray(), ...L.him.joint('hand_l').toArray()].map((v) => v.toFixed(2)).join(); if (grid?.key === key) return grid.list;
  const b = L.stage.canvasBox(), list = [], NX = 56, NY = 32; for (let i = 1; i < NX; i++) for (let j = 1; j < NY; j++) { const x = b.left + (b.width * i) / NX, y = b.top + (b.height * j) / NY, h = L.parts.hit(L.stage.sight(x, y).clone()); if (h) list.push({ h, x: i / NX, y: j / NY }); }
  grid = { key, list }; return list;
}
// The sample nearest the middle of an area, kept clear of the edges of the screen when it can be.
export const middle = (all) => { const free = all.filter((s) => s.x > 0.02 && s.x < 0.98 && s.y > 0.10 && s.y < 0.95), use = free.length ? free : all, x = use.reduce((n, s) => n + s.x, 0) / use.length, y = use.reduce((n, s) => n + s.y, 0) / use.length; return use.reduce((p, s) => (Math.hypot(s.x - x, s.y - y) < Math.hypot(p.x - x, p.y - y) ? s : p)); };
// The middle of the area where a press passes `test`, or null.
export const reachable = (L, test) => { const all = reach(L).filter((s) => test(s.h)); return all.length ? middle(all).h.point : null; };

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
export const tween = async (L, sec, f) => { const n = L.reduced ? 1 : Math.max(1, Math.round(sec / 0.033)); for (let i = 1; i <= n; i++) { f(ease(i / n)); if (n > 1) await L.wait(sec / n); } };
