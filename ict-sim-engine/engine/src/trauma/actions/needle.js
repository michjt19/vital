// needle.js — clean the skin, find the space, needle in, hold, needle out. What it passes on is where the tip went in, how straight,
// how deep and for how long; state.js and physiology.js decide what that does.
import { THREE } from '../../engine/render.js';
import { GEOMETRY } from '../content.js';
import { LANDMARK_MODEL } from '../../ict/nd/anatomy.js';
import { lay, aim, FINE, closeUp, TOL, V3, UP, onBack, armClear, bareFront, tween } from './common.js';

// [SIM] Ribs on this body: one rib and one space every 9% of the way from collarbone to navel, as in the needle skill (ict/nd/anatomy.js
// ribGap). The two marked sites sit just above the lower rib. `at` is how far from there, in rib-and-space widths, toward his feet.
const GAP = 0.09, RIB_FROM = 0.15, RIB_TO = 0.65, UNDER_RIB = -0.18, MEDIAL_M = 0.006, CLEAN_CM = 5; // MEDIAL_M: needle skill's margin past the nipple line; CLEAN_CM: its prepped circle
const SITE_X = { AAL5: LANDMARK_MODEL.ics5X, MCL2: LANDMARK_MODEL.ics2X };
// The places the buttons offer, right and wrong, on either side.
const PLACES = [['AAL5', '5th space, front armpit line'], ['MCL5', '5th space, nipple line'], ['MCL2', '2nd space, middle of the collarbone'], ['PS2', '2nd space, beside the breastbone']].flatMap(([k, t]) => [['L', 'left'], ['R', 'right']].map(([s, w]) => ({ label: `${w} ${t}`, pin: (L) => (s === 'R' ? L.him.mirror(L.him.pins[k]) : L.him.pins[k]) })));
export function whereOn(L, pin) {
  const { midZ, x0, span } = L.him.probe, p = L.him.flatAt(pin), n = L.him.flatAt(L.him.pins.nippleL), left = p.z < midZ, q = left ? p : V3(p.x, p.y, 2 * midZ - p.z);
  const [site, d] = GEOMETRY.sites.map((s) => [s, L.him.flatAt(L.him.pins[s]).distanceTo(q) * 100]).sort((a, b) => a[1] - b[1])[0];
  const raw = (p.x - (x0 + span * SITE_X[site])) / (span * GAP), at = raw - Math.floor(raw + 1 - RIB_TO), front = L.him.frontal(pin);
  return { side: left ? 'L' : 'R', site, offCm: Math.round(d * 100) / 100, medial: front && Math.abs(p.z - midZ) < Math.abs(n.z - midZ) - MEDIAL_M, at, bone: at >= RIB_FROM, underRib: at < UNDER_RIB };
}
const FEEL = (w) => (w.bone ? 'Rib' : w.underRib ? 'Space, close under the rib above' : 'Space, just above the rib below');
const bareAt = (L, p) => { const h = p.skin(); return h ? { pin: h, ...L.him.where(h) } : null; };
const VIEWS = (L) => (L.flags.sitting ? [['sat', 'Look at his chest']] : L.flags.rolled ? [['back', 'Look at his ribs']] : [['chest', 'Look at the front'], ['side', 'Look at his side']]);
async function ready(L) { if (!bareFront(L)) { L.tell('find', 'His armor and shirt are in the way. You need bare skin.'); L.done(); return false; } await armClear(L, true); return true; }

function clean(L) {
  let last = null, first = null, far = 0, seen = VIEWS(L)[0][0], on = false; const o = L.props.wipe();
  const rub = (q) => { L.med.to('r', q.point, q.normal, aim(L, q.point, q.normal), { how: 'tips', quick: 30 }); if (last) far += Math.min(0.05, last.point.distanceTo(q.point)); first ||= q; if (L.him.apart(first.pin, q.pin) > CLEAN_CM * 1.4) { first = q; far = 0; } last = q; if (far >= TOL.cleanM) { const w = whereOn(L, first.pin); if (L.check?.({ type: 'cleanSite', side: w.side, site: w.offCm <= CLEAN_CM ? w.site : 'other' })) { far = 0; first = last = null; return; } L.act({ type: 'cleanSite', side: w.side, site: w.offCm <= CLEAN_CM ? w.site : 'other' }); L.flags.cleaned = first.pin; L.note('Skin cleaned with antiseptic'); L.done(); } };
  const views = () => VIEWS(L);
  return { mark: () => { const c = L.him.where(L.him.pins.AAL5).point; return { at: c.clone().add(V3(-0.025, 0, 0)), to: c.clone().add(V3(0.025, 0, 0)), both: true }; }, how: 'Scrub the skin where the needle will go: drag back and forth.', view: seen, async start() { if (await ready(L)) L.med.hold('r', o, [0, 0.010, 0]); }, chips: () => (views().length > 1 ? views().map(([id, label]) => ({ id, label, on: seen === id })) : []), chip(id) { if (!views().some(([k]) => k === id)) return; seen = id; L.view(id); },
    down(p) { const q = bareAt(L, p); if (!q) return false; on = true; last = null; rub(q); return true; }, move(p) { if (!on) return; const q = bareAt(L, p); if (q) rub(q); }, up() { on = false; last = null; L.med.away('r'); },
    spots: () => PLACES.map((q) => ({ label: `Scrub: ${q.label}`, run: async () => { const c = L.him.where(q.pin(L)).point; last = first = null; far = 0; for (let i = 0; i < 26; i++) { const h = L.him.pin(c.clone().add(V3(((i % 4) - 1.5) * 0.008, 0, 0))); rub({ pin: h, ...L.him.where(h) }); await L.wait(0.09); } } })), stop() { armClear(L, false); } };
}

function needle(L) {
  let N = L.flags.needleIn || (L.kept?.N ? { ...L.kept.N } : null), tool = L.kept?.tool || 'feel', gauge = L.kept?.gauge || null, mode = L.kept?.mode || 'tilt', from = null, start = 0, felt = null, under = null, seen = VIEWS(L)[0][0], pulled = 0, grip = null, busyNote = 0;
  const unit = () => L.props.needle(gauge);
  // the way the needle points, from the skin inward: tilted a (toward his feet) and b (round him), degrees
  const axes = () => { const w = L.him.where(N.pin), u = L.parts.frame().up.clone().negate(), x = u.addScaledVector(w.normal, -u.dot(w.normal)).normalize(), z = w.normal.clone().cross(x); const out = w.normal.clone().applyAxisAngle(z, (-N.a * Math.PI) / 180).applyAxisAngle(x, (N.b * Math.PI) / 180).normalize(); return { ...w, out, x, z }; };
  const show = () => { const g = unit(), A = axes(), len = g.userData.len, side = V3(0, 0, 1).addScaledVector(A.out, -A.out.z).normalize(); g.visible = true; if (g.parent !== L.stage.scene) { g.removeFromParent(); L.stage.scene.add(g); } g.position.copy(A.point).addScaledVector(A.out, len * (1 - N.depth)); g.quaternion.setFromRotationMatrix(L.basis(side.clone().cross(A.out).negate(), A.out, side)); const inn = g.userData.inner; inn.position.y = pulled * len * 1.1; const hold = g.position.clone().addScaledVector(A.out, 0.020 + (grip === 'end' ? pulled * len * 1.1 : 0)); L.med.to('r', hold, A.out, aim(L, hold, A.out, 'r', FINE), { how: 'fine', quick: 34 }); };
  const take = () => { const g = unit(); g.userData.outer.visible = true; g.userData.inner.position.y = 0; pulled = 0; return g; };
  const set = (pin) => { if (L.check?.({ type: 'needleSet', ...whereOn(L, pin) })) return; take(); N = { pin, a: 30, b: -18, depth: 0, state: 'set', gauge }; mode = 'tilt'; const w = L.him.where(pin); L.view(closeUp(w.point, w.normal)); L.refresh(); };
  const off = () => Math.acos(Math.min(1, axes().out.dot(L.him.where(N.pin).normal))) * 180 / Math.PI;
  const push = (d) => {
    if (N.state !== 'set') return; const w = whereOn(L, N.pin); if (w.bone && d > 0.14) { N.depth = 0.14; if (L.t > busyNote) { busyNote = L.t + 4; L.tell('find', 'The tip is on bone. It will not go in.'); } return; }
    N.depth = Math.max(N.depth, Math.min(1, d)); if (N.depth < TOL.hubAt) return; N.depth = 1; N.state = 'hub'; N.hubAt = L.t; N.gauge = gauge; L.flags.needleIn = N; L.sound.click();
    const r = L.act({ type: 'needleHub', side: w.side, site: w.site, offCm: w.offCm, medial: w.medial, gauge, lengthIn: GEOMETRY.lengthIn, newUnit: true, overTopOfRib: !w.underRib && !w.bone, straight: off() <= TOL.squareDeg, toHub: true });
    if (r.hiss) L.sound.hiss(); L.note(r.finding ? `Needle in to the hub. ${r.finding.value}` : 'Needle in to the hub'); from = null; L.refresh();
  };
  const out = (left) => {
    if (N?.state !== 'hub') return; if (L.check?.({ type: 'needleOut', catheterLeft: left, heldSec: L.t - N.hubAt })) { pulled = 0; grip = null; return; } N.state = 'out'; const g = unit(), r = L.act({ type: 'needleOut', catheterLeft: left }); void r;
    if (left) { const c = g.userData.outer.clone(); c.position.copy(g.position); c.quaternion.copy(g.quaternion); L.stage.scene.add(c); L.props.fix(c, 'spine_03'); L.flags.catheter = { pin: N.pin, obj: c }; g.userData.outer.visible = false; }
    L.flags.needleIn = null; L.note(left ? 'Needle out, catheter left in' : 'Needle and catheter out'); sharps(g).catch(() => {});
  };
  // the used needle goes straight into the sharps container on the aid bag
  const sharps = async (g) => { const a = g.position.clone(), b = L.stage.bag.position.clone().add(V3(0.10, 0.30, 0.10)); await tween(L, 0.8, (k) => { g.position.lerpVectors(a, b, k); g.position.y += Math.sin(Math.PI * k) * 0.10; L.med.to('r', g.position.clone().addScaledVector(UP, 0.02), UP, V3(-1, 0, 0), { how: 'pinch', quick: 40 }); }); g.visible = false; L.sound.click(); L.tell('find', 'Needle in the sharps container.'); L.done(); };
  const feel = (q) => { lay(L, { ...q, part: 'skin' }, 'two', { hand: 'r' }); under = whereOn(L, q.pin); felt = FEEL(under); L.refresh(); };
  const HOW = () => (!gauge ? 'Choose a needle.' : N?.state === 'out' ? 'Putting the needle in the sharps container.' : N?.state === 'hub' ? 'Keep it still. Drag from the end to pull the needle. Gripping the hub brings the catheter out too.' : N?.state === 'set' ? (mode === 'tilt' ? 'Drag to tilt the needle. Then choose Push.' : 'Drag down the screen to push it in.') : tool === 'feel' ? `Feel for the ribs: drag a finger over his skin.${felt ? ` Under your finger: ${felt.toLowerCase()}.` : ''}` : 'Press on the skin where the needle goes in.');
  const ends = () => { const g = unit(), A = axes(), b = L.stage.canvasBox(), s = (p) => { const q = L.stage.onScreen(p); return q && { x: q.x + b.left, y: q.y + b.top }; }; return { hub: s(g.position.clone().addScaledVector(A.out, 0.006)), end: s(g.position.clone().addScaledVector(A.out, 0.050)) }; };
  if (N) gauge = N.gauge;
  const v0 = N ? (() => { const w = L.him.where(N.pin); return closeUp(w.point, w.normal); })() : seen;
  const goal = () => L.him.where(L.him.pins.AAL5).point;
  return {
    keep: () => (N?.state === 'hub' || N?.state === 'out' ? null : { N: N && { ...N }, gauge, tool, mode }),
    look: () => ({ state: N?.state || null, off: N ? off() : null, held: N?.hubAt == null ? 0 : L.t - N.hubAt, overSpace: !N && !!under && under.side === GEOMETRY.side && under.site === 'AAL5' && under.offCm <= GEOMETRY.needleAreaCm && !under.bone && !under.underRib }),
    mark: () => { if (!gauge || N?.state === 'out') return null; if (!N) return { at: goal(), hold: tool === 'needle' }; const A = axes(), end = (d) => unit().position.clone().addScaledVector(A.out, d); if (N.state === 'hub') return { at: end(0.050), dir: L.t - N.hubAt < 5 ? null : [0.35, -1], wait: Math.min(1, (L.t - N.hubAt) / 5) }; return mode === 'tilt' ? { at: end(0.040), dir: [-N.a, -N.b] } : { at: end(0.040), dir: [0, 1] }; },
    view: v0, how: HOW, end: 'Let go', async start() { if (!N || L.kept) await ready(L); },
    chips: () => (!gauge ? [['g14', '14 gauge, 3.25 inch'], ['g10', '10 gauge, 3.25 inch']].map(([id, label]) => ({ id, label })) : N?.state === 'set' ? [{ id: 'tilt', label: 'Tilt', on: mode === 'tilt' }, { id: 'push', label: 'Push', on: mode === 'push' }, { id: 'lift', label: 'Lift it off' }] : N ? [] : [{ id: 'feel', label: 'Feel for ribs', on: tool === 'feel' }, { id: 'needle', label: 'Needle', on: tool === 'needle' }, ...(VIEWS(L).length > 1 ? VIEWS(L).map(([id, label]) => ({ id, label, on: seen === id })) : [])]),
    chip(id) { if (id === 'g14' || id === 'g10') { gauge = +id.slice(1); take(); } else if (id === 'tilt' || id === 'push') mode = id; else if (id === 'lift') { N = null; L.view(seen); unit().visible = false; tool = 'feel'; } else if (id === 'feel' || id === 'needle') { tool = id; L.med.away('r'); } else if (VIEWS(L).some(([k]) => k === id)) { seen = id; L.view(id); } },
    down(p) {
      if (!gauge) return false; from = p; if (N?.state === 'out') return true;
      if (N?.state === 'hub') { const e = ends(), d = (q) => (q ? Math.hypot(q.x - p.x, q.y - p.y) : 1e9); if (Math.min(d(e.hub), d(e.end)) > 90) { from = null; return false; } grip = d(e.end) <= d(e.hub) ? 'end' : 'hub'; return true; }
      if (N) { start = N.depth; return true; } const q = bareAt(L, p); if (!q) { from = null; return false; } if (tool === 'feel') feel(q); else set(q.pin); return true;
    },
    move(p) {
      if (!from) return; const dx = p.x - from.x, dy = p.y - from.y;
      if (N?.state === 'hub') { pulled = Math.min(1, Math.hypot(dx, dy) / 150); if (pulled >= TOL.outAt) { from = null; out(grip === 'end'); } return; }
      if (N?.state === 'set') { if (mode === 'tilt') { N.a = Math.max(-60, Math.min(60, N.a + dx * 0.28)); N.b = Math.max(-60, Math.min(60, N.b + dy * 0.28)); from = p; } else push(start + dy / 170); return; }
      if (!N && tool === 'feel') { const q = bareAt(L, p); if (q) feel(q); }
    },
    up() { from = null; if (N?.state === 'hub' && pulled < TOL.outAt) pulled = 0; },
    hover(p) { if (!gauge || N || tool !== 'needle') return; const q = bareAt(L, p), g = unit(); if (!q) return; g.visible = true; if (!g.parent) L.stage.scene.add(g); g.position.copy(q.point).addScaledVector(q.normal, 0.11); g.quaternion.setFromUnitVectors(UP, q.normal); L.med.to('r', g.position.clone().addScaledVector(q.normal, 0.02), q.normal, aim(L, q.point, q.normal, 'r', FINE), { how: 'fine', quick: 26 }); },
    frame() { if (N && N.state !== 'out') show(); },
    spots: () => (!gauge ? [] : N?.state === 'hub' ? [{ label: 'Pull the needle, leave the catheter', run: () => pull('end') }, { label: 'Pull the needle and catheter together', run: () => pull('hub') }]
      : N?.state === 'set' ? [{ label: 'Tilt it straight in', run: () => tween(L, 0.6, (k) => { N.a *= 1 - k; N.b *= 1 - k; }) }, { label: 'Push it in', run: async () => { const a = N.depth; await tween(L, 1.0, (k) => { if (N?.state === 'set') push(a + (1 - a) * k); }); } }]
        : N ? [] : PLACES.map((x) => ({ label: `Set the needle: ${x.label}`, run: async () => { const pin = x.pin(L), q = L.him.where(pin); feel({ pin, ...q }); await L.wait(0.6); set(pin); } }))),
    stop() { if (N?.state === 'hub') { L.props.fix(unit(), 'spine_03'); return; } if (gauge && N?.state !== 'out') unit().visible = false; if (!L.flags.needleIn) armClear(L, false); L.med.away('l'); },
  };
  async function pull(which) { grip = which; await tween(L, 0.7, (k) => { pulled = k * 0.99; }); out(which === 'end'); }
}
const chest = (f) => f.approached;
export default [
  { id: 'clean', tab: 'kit', label: 'Antiseptic wipe', when: chest, bare: true, chest: true, make: clean },
  { id: 'needle', tab: 'kit', label: 'Decompression needle', when: chest, bare: true, chest: true, make: needle },
];
export { THREE, onBack };
