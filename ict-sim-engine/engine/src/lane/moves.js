// moves.js — whole movements both practice lanes use: sweeping a hand over him, counting against the clock, feeling a beat, pulling something
// into place, picking one line to say, and the spoken report. Each returns what lane/player.js expects of an action. They carry a movement out
// and record it; what counts as right belongs to the lane's rules (its state.js and score.js).
import { THREE } from '../engine/render.js';
import { UP, reach, middle, tween } from './hands.js';

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

// Drag a hand over him; `found(id, spot)` is called once for each place that has been covered. places: { id: { of [patches], need, go [specs] } } (scene/parts.js).
// lay(h, how, options): how this lane rests a hand on him. kept: places already covered, when the coach puts the action back in the medic's hands (Instruction only).
export function sweep(L, { places, how = 'tips', hand = 'r', found, name, lay, pace = 0.26, touch, kept = L.kept }) {
  // The places a hand still has to pass to cover `of`, in order.
  const wayOver = (of, got, need) => { const list = reach(L).map((s) => [s, L.parts.patches(s.h)]), P = []; for (const id of of) { if (got.has(id) || P.length > need) continue; const all = list.filter(([, ids]) => ids.includes(id)).map(([s]) => s); if (all.length) P.push(middle(all).h.point); } return P; };
  const got = new Set(kept?.got), done = new Set(kept?.done); let on = false;
  const mark = (h) => { for (const [id, pl] of Object.entries(places)) if (!done.has(id) && pl.of.filter((x) => got.has(x)).length >= pl.need) { done.add(id); found(id, h); } };
  const feel = (h) => { lay(h, how, { hand }); L.parts.patches(h).forEach((x) => got.add(x)); touch?.(h); mark(h); };
  return { done, keep: () => ({ got: [...got], done: [...done] }), count: (ok = () => true) => { const all = Object.keys(places).filter((id) => ok(name(id))); return [all.filter((id) => done.has(id)).length, all.length]; },
    mark: (ok = () => true) => { const id = Object.keys(places).find((x) => !done.has(x) && ok(name(x))); if (!id) return null; const pl = places[id], seen = wayOver(pl.of, got, pl.need - pl.of.filter((x) => got.has(x)).length), P = seen.length ? seen : pl.go.map((g) => L.parts.spot(g, L.stage.camera.position).point); return { at: P[0], path: P.length > 1 ? P.slice(1) : null, name: name(id) }; },
    down(p) { const h = p.hit(); if (!h) return false; on = true; feel(h); return true; }, move(p) { if (!on) return; const h = p.hit(); if (h) feel(h); }, up() { on = false; L.med.away(hand); },
    spots: () => Object.keys(places).map((id) => ({ id, label: name(id), run: async () => { let h = null; for (const go of places[id].go) { h = L.parts.spot(go, L.stage.camera.position); if (go[0] === 'torso') h.turn = go[3]; lay(h, how, { hand, quick: 12 }); touch?.(h); await L.wait(pace); } places[id].of.forEach((x) => got.add(x)); mark(h); L.med.away(hand); } })) };
}

// Counting is the medic's own: watch or feel against the clock, then say how many. The lane then gives the true count.
export function counter(L, { type, unit, word, view, hand, prep }) {
  let sec = null, t0 = null, res = null; const SECS = [15, 30, 60];
  const begin = async (n) => { sec = n; t0 = L.t; L.refresh(); await L.wait(n); res = L.act({ type, sec: n }); t0 = null; L.refresh(); L.sheet(`<form><p class="tl-q">${word} in ${n} seconds?</p><div class="tl-row"><input type="number" inputmode="numeric" min="0" max="250" data-f="n" aria-label="How many did you count" required><button class="primary" data-send="ok">Enter</button></div></form>`, { name: 'Your count' }); };
  return { view: typeof view === 'function' ? view() : view, how: () => (t0 != null ? `Counting… ${Math.min(sec, Math.floor(L.t - t0))} of ${sec} seconds` : res ? 'Enter what you counted.' : `Pick how long to count, then watch and count each ${unit}.`), async start() { await prep?.(); },
    chips: () => (res || t0 != null ? [] : SECS.map((s) => ({ id: String(s), label: `${s} seconds` }))), chip(id) { if (SECS.includes(+id) && t0 == null && !res) begin(+id).catch(() => {}); }, frame() { hand?.(); if (t0 != null) L.refresh(); }, end: 'Stop',
    form(d) { if (!res || d.n === '') return; const mine = +d.n, r = res; if (mine !== r.counted) L.tell('find', `You counted ${mine}. It was ${r.counted}.`); L.note(`${type === 'countBreaths' ? 'Breathing' : 'Pulse'}: ${r.value} a minute (${r.counted} in ${sec} seconds)`); L.done(); }, down: () => false };
}

// Fingers on a wrist: each beat shows as a small ring under the fingertips, and is heard.
export function beats(L) { const ring = L.props.ring(); let last = null; return { at(point, normal, on) { ring.visible = on; if (!on) { last = null; return; } const v = L.vitals(), k = L.pulse % 1, strong = v.strength === 'strong'; if (last != null && k < last) L.sound.beat(strong); last = k; ring.position.copy(point).addScaledVector(normal, 0.004); ring.quaternion.setFromUnitVectors(V3(0, 0, 1), normal); ring.scale.setScalar(0.5 + k * 1.1); ring.material.opacity = (strong ? 0.75 : 0.22) * Math.max(0, 1 - k * 1.6); }, off() { ring.visible = false; } }; }

// Drag something into place. show(k): how far it is, 0 to 1; end(): it is there. dir, dist: which way on the screen and how many pixels. grab: where the
// coach's mark goes, measured from where he is.
export const pull = (L, { how, label, view = 'whole', dir = [0, -1], dist = 200, show, end, start, grab = [-0.2, 0.06, -0.40], sec = 1.0 }) => { let y = null, k = 0, done = false; const go = (v) => { k = Math.max(k, Math.min(1, v)); show(k); if (k >= 1 && !done) { done = true; end(); } }; let base = 0; return { view, how, start, mark: () => (done ? null : { at: L.him.spot.position.clone().add(V3(...grab)), dir }), down(p) { y = p; base = k; return true; }, move(p) { if (y && !done) go(base + ((p.x - y.x) * dir[0] + (p.y - y.y) * dir[1]) / dist); }, up() { y = null; }, spots: () => [{ label, run: () => { const a = k; return tween(L, sec, (q) => go(a + (1 - a) * q)); } }], get k() { return k; } }; };

// Something said, picked from a few lines. lines: [id, text, what happens]. Every line is accepted; whether it was right is for the review.
export const speak = (L, how, lines, more = {}) => ({ how, chips: () => lines.map(([id, label]) => ({ id, label })), chip(id) { const l = lines.find((x) => x[0] === id); if (!l) return; L.tell('me', l[1]); l[2]?.(); L.done(); }, ...more });
// A moment later in the run, whether or not the medic has put the thing down by then. Run time, so it also holds while earlier steps are played at once.
export const later = (L, sec, f) => { const go = () => { if (!L.over()) f(); }; L.wait(sec).then(go, go); };
export const reply = (L, who, text, sec = 1.1) => setTimeout(() => !L.over() && L.tell(who, text), sec * 1000);

// The MIST report: pick each part to say it. parts: [id, label, text]; all(): every part has been said.
export function spoken(L, parts, all) {
  const said = new Set();
  return { how: 'Give all four parts of the report. Pick each one to say it.', end: 'Stop', chips: () => parts.map(([id, label]) => ({ id, label: `${id}: ${label}`, off: said.has(id) })), chip(id) { const p = parts.find((x) => x[0] === id); if (!p || said.has(id)) return; said.add(id); const t = p[2][0].toUpperCase() + p[2].slice(1); L.tell('me', `${p[1]}: ${t}${t.endsWith('.') ? '' : '.'}`); if (said.size === parts.length) all(); } };
}

// Forms.
export const pick = (f, label, list) => `<label>${label}<select data-f="${f}" required><option value="">Choose</option>${list.map(([v, t]) => `<option value="${v}">${t}</option>`).join('')}</select></label>`;
export const boxes = (f, list) => list.map(([v, t]) => `<label class="tl-tick"><input type="checkbox" data-f="${f}" value="${v}"><span>${t}</span></label>`).join('');
export { UP };
