// treat.js — what the medic does for him: epinephrine by auto-injector, oxygen, lying him down, a blanket, an IV line, medicines, the stinger.
// The forms take what the medic decides; the hands do the rest. Nothing here says whether it was right. DA 7741 lines 7c(4), 7g, 7i.
import { slowPush } from '../../engine/motions.js';
import { DRUGS, FLOWS, PENS } from '../content.js';
import { PLACE } from '../scene/room.js';
import { pull, pick, later } from '../../lane/moves.js';
import { hold, lay, on, see, aim, FINE, isHead, armsOpen, before, fist, glide, tween, reachable, lower, flat, TOL, V3, UP } from './common.js';
import { THREE } from '../../engine/render.js';

// ---------- epinephrine ----------
// Where on him the injector is, for the rules. The outer side of the thigh counts; the front does too (Label: anterolateral).
function siteOf(L, h) {
  if (!h) return null; const F = L.parts.frame(), out = h.side === 'L' ? F.left : F.left.clone().negate();
  if (h.part === 'thigh') return h.normal.dot(out) > -0.30 ? 'thigh' : 'thighIn'; if (h.part === 'upperarm' || h.part === 'forearm') return 'arm'; if (h.part === 'torso') return h.high < 0.12 && Math.abs(h.turn) > 100 ? 'buttock' : 'trunk';
  return { hand: 'hand', foot: 'foot', shin: 'shin', neck: 'neck' }[h.part] || null; // his head: nobody would, so nothing happens there
}
const WORD = { thigh: 'outer thigh', thighIn: 'inside of his thigh', arm: 'arm', trunk: 'body', buttock: 'buttock', hand: 'hand', foot: 'foot', shin: 'lower leg', neck: 'neck' };
function epi(L) {
  const n = L.flags.pens || 0, pen = L.props.pen(n), K = L.kept?.n === n ? L.kept : null; let step = K?.step || 'cap', twist = 0, from = null, at = null, t0 = 0, clicked = null, rub = null, over = false;
  const HOW = { cap: 'Orange end down. Twist the cap off: drag across the screen.', aim: 'Choose the place. Press and keep pressing until it clicks, hold it there, then let go.', rub: 'Now rub the spot for 10 seconds: press and hold.' };
  const contact = (spot) => { const s = L.him.skinAt(spot.point, spot.normal, { lift: 0.10 }), nn = s.part ? s.normal.clone().lerp(spot.normal, 0.6).normalize() : spot.normal.clone(); return { point: s.point, normal: nn, site: spot.site, side: spot.side, part: spot.part, u: spot.u }; };
  const press = (h) => { const site = siteOf(L, h); if (!site) return false; at = contact({ ...h, site }); t0 = L.t; clicked = null; return true; };
  const fresh = () => { at = null; clicked = null; pen.userData.fresh(); pen.userData.cap(2); };
  const click = () => { clicked = L.t; pen.userData.fire(); L.sound.click(); L.sound.thud(); if (L.check?.({ type: 'epi', site: at.site, heldSec: null })) fresh(); }; // Instruction: a wrong place is stopped here, and the pen is whole again
  const release = () => {
    if (!at || step !== 'aim') return; if (clicked == null) { at = null; return; } const heldSec = Math.round((L.t - clicked) * 10) / 10, action = { type: 'epi', site: at.site, heldSec }; if (L.check?.(action)) { fresh(); return; }
    const r = L.act(action), f = r.finding; L.flags.pens = n + 1; L.note(`Epinephrine 0.3 mg, ${WORD[at.site]}`); if (f?.value) L.tell('find', f.value); if (f?.says) later(L, 4.5, () => L.speaks(f)); over = true; pen.removeFromParent(); L.med.away('r'); L.med.away('l'); L.sound.sharps();
    if (r.works) { step = 'rub'; rub = at; L.refresh(); } else L.done();
  };
  const h2 = hold(L, { sec: TOL.rubSec, where: (p) => { const x = p.hit(); return x && x.part === rub?.part && x.side === rub?.side ? { ...rub, key: 'rub' } : null; }, touch: (q) => { const a = L.t * 7; L.med.to('r', q.point.clone().add(V3(Math.cos(a) * 0.012, 0, Math.sin(a) * 0.012)), q.normal, aim(L, q.point, q.normal), { how: 'tips', quick: 26 }); }, off: () => L.med.away('r'), full: () => L.done() });
  const goodSpot = () => reachable(L, (h) => h.part === 'thigh' && h.side === 'L' && h.u > 0.35 && h.u < 0.65 && siteOf(L, h) === 'thigh' && h.normal.dot(L.parts.frame().left) > 0.25);
  const untwist = (k) => { twist = Math.max(twist, Math.min(1, k)); pen.userData.cap(twist); if (twist >= 1 && step === 'cap') { step = 'aim'; pen.userData.cap(2); L.sound.click(); L.med.away('l'); L.refresh(); } };
  const button = (label, spec, sec) => ({ label, run: async () => { const q = L.parts.spot(spec, L.stage.camera.position), h = { ...q, u: spec[2], side: spec[1], turn: 0, high: 0.4 }; if (!press(h)) return; while (at && clicked == null) await L.wait(0.1); if (at) { await L.wait(sec); release(); } } });
  return {
    view: see(L, 'thigh'), how: () => HOW[step], keep: () => ({ n, step: step === 'rub' ? 'cap' : step }), filled: () => (step === 'rub' ? h2.filled() : at && clicked != null ? Math.min(1, (L.t - clicked) / 3) : 0),
    mark: () => { if (step === 'cap') { const q = before(L, [-0.02, -0.02, 0.42]).point; return { at: q, dir: [1, 0] }; } if (step === 'rub') return { at: rub.point, hold: true }; const q = goodSpot(); return q ? { at: q, hold: true } : null; },
    async start() { L.props.tray.take('pen' + n); pen.userData.placed = false; pen.userData.fresh(); if (step === 'aim') pen.userData.cap(2); L.stage.scene.add(pen); if (!flat(L)) await armsOpen(L); },
    down(p) { if (step === 'cap') { from = p; return true; } if (step === 'rub') return h2.down(p); return press(p.hit()); }, move(p) { if (step === 'cap') { if (from) untwist(twist + Math.abs(p.x - from.x) / TOL.capPx), (from = p); } else if (step === 'rub') h2.move(p); }, up() { if (step === 'cap') from = null; else if (step === 'rub') h2.up(); else release(); },
    frame(dt) {
      if (step === 'rub') { h2.frame(); return; } if (over) return; const k = 1 - Math.exp(-dt * 13);
      if (at) { const push = Math.min(1, (L.t - t0) / 0.3), foot = at.point.clone().addScaledVector(at.normal, 0.05 * (1 - push)); if (clicked == null && L.t - t0 >= TOL.clickSec) { click(); if (!at) return; } glide(pen, foot, new THREE.Quaternion().setFromUnitVectors(UP, at.normal), 1 - Math.exp(-dt * 22)); fist(L, pen.position, V3(0, 1, 0).applyQuaternion(pen.quaternion), 0.080, 'r', 30); return; }
      const q = before(L, step === 'cap' ? [0.045, -0.115, 0.40] : [0.10, -0.13, 0.42]), axis = q.U.clone().addScaledVector(q.R, step === 'cap' ? -0.55 : 0.20).addScaledVector(q.F, 0.10).normalize(); glide(pen, q.point, new THREE.Quaternion().setFromUnitVectors(UP, axis), k); const ax = V3(0, 1, 0).applyQuaternion(pen.quaternion); fist(L, pen.position, ax, 0.055, 'r', 26);
      if (step === 'cap') { const top = pen.position.clone().addScaledVector(ax, 0.156), n2 = q.R.clone().negate(); L.med.to('l', top, n2.addScaledVector(ax, -n2.dot(ax)).normalize(), ax.clone().negate().addScaledVector(q.F, 0.5).normalize(), { how: 'pinch', roll: twist * 50, quick: 24 }); }
    },
    // The button route has wrong places too: it never points to the right one.
    spots: () => ({ cap: [{ label: 'Twist the cap off', run: () => tween(L, 0.8, untwist) }], aim: [button('Outer thigh, click and hold', ['thigh', 'L', 0.5, 12], 3.2), button('Upper arm, click and hold', ['upperarm', 'L', 0.5], 3.2), button('Outer thigh, click and straight out', ['thigh', 'L', 0.5, 12], 0.4), button('Belly, click and hold', ['torso', 'L', 0.3, 20], 3.2)], rub: [{ label: 'Rub the spot', run: () => h2.press({ ...rub, key: 'rub' }) }] })[step],
    stop() { pen.removeFromParent(); if ((L.flags.pens || 0) <= n) L.props.tray.back('pen' + n); },
  };
}

// ---------- oxygen ----------
const DEVICE = [['nrb', 'Non-rebreather mask'], ['cannula', 'Nasal cannula']];
function oxygen(L) {
  let want = null, full = 0, on2 = 0, filling = false; const mask = L.props.nrb(), coil = L.props.cannulaCoil();
  const face = () => { const f = L.him.face('mouth'), x = f.up.clone().cross(f.normal).normalize(); return { ...f, q: new THREE.Quaternion().setFromRotationMatrix(L.basis(x, f.up, f.normal)), key: 'face' }; };
  const worn = () => { if (!want) return; const action = { type: 'oxygen', device: want.device, flow: want.flow, bagFull: want.device !== 'nrb' || full >= 1 }; if (L.check?.(action)) return; L.act(action); coil.removeFromParent(); mask.removeFromParent(); if (want.device === 'nrb') { L.props.wearMask(); L.props.setBag(full); } else L.props.wearCannula(); L.props.wantBag(want.flow >= 10 ? 1 : 0.3); L.flags.mask = want.device; L.flags.flow = want.flow; L.sound.strap(); L.note(`${DEVICE.find(([k]) => k === want.device)[1]} on, ${want.flow} liters a minute${action.bagFull ? '' : '. The bag was not full'}`); L.done(); };
  const h = hold(L, { sec: TOL.maskSec, where: (p) => (want && isHead(p.hit()) ? { key: 'face' } : null), full: worn });
  const seen = (p) => { const o = L.stage.onScreen(mask.position), b = L.stage.canvasBox(); return want?.device === 'nrb' && o && Math.hypot(o.x + b.left - p.x, o.y + b.top - p.y) < 95; };
  const fill = (dt) => { full = Math.min(want.flow >= 10 ? 1 : 0.5, full + (dt / TOL.fillSec) * Math.min(1, want.flow / 10)); };
  return {
    view: see(L, 'face'), how: () => (!want ? 'Choose the mask or cannula, and how much oxygen.' : want.device === 'nrb' ? (full < 1 ? 'Hold a finger over the valve until the bag is full: press on the mask and hold. Then press it onto his face.' : 'The bag is full. Press the mask onto his face and hold.') : 'Put the prongs in his nose: press on his face and hold.'),
    filled: () => (h.on ? h.filled() : full < 1 ? full : 0), keep: () => ({ want, full }), mark: () => (!want ? null : want.device === 'nrb' && full < 1 && want.flow >= 10 ? { at: mask.position.clone(), hold: true } : { at: L.him.face('mouth').point, hold: true }),
    async start() { if (L.kept?.want) { want = L.kept.want; full = L.kept.full; } else L.sheet(`<form><p class="tl-q">Oxygen</p><div class="tl-form">${pick('device', 'What he wears', DEVICE)}${pick('flow', 'Liters a minute', FLOWS.map((n) => [n, n]))}</div><div class="tl-row"><button class="primary" data-send="ok">Turn it on</button></div></form>`, { name: 'Oxygen' }); if (L.flags.mask) { L.props.clearFace(); L.flags.mask = null; } },
    form(d) { if (want || !d.device || !d.flow) return; const w = { device: d.device, flow: +d.flow }; if (L.check?.({ type: 'oxygen', ...w, bagFull: true })) return; want = w; L.closeSheet(); L.props.setFlow(want.flow); L.sound.valve(); L.sound.gas(true); L.refresh(); },
    down(p) { if (!want) return false; if (seen(p) && full < 1) { filling = true; return true; } return h.down(p); }, move(p) { if (filling) { if (!seen(p)) filling = false; } else h.move(p); }, up() { filling = false; h.up(); },
    frame(dt, _, real) {
      if (!want) return; h.frame(); if (!want || L.flags.mask) return; const o = want.device === 'nrb' ? mask : coil; if (!o.parent) { L.stage.scene.add(o); o.visible = true; o.userData.placed = false; } if (filling) { fill(real); if (full >= 1) { filling = false; L.refresh(); } }
      const q = before(L, [0.055, -0.10, 0.44]), f = face(); on2 += ((h.on ? 1 : 0) - on2) * Math.min(1, dt * 9); const p = q.point.clone().lerp(f.point, on2), cam = L.stage.camera.quaternion.clone(); glide(o, p, cam.slerp(f.q, on2), 1 - Math.exp(-dt * 16)); if (o === mask) mask.userData.fill(full);
      const nn = q.F.clone().negate(), hand = o.position.clone().addScaledVector(q.R, 0.045).addScaledVector(q.U, -0.012); L.med.to('r', hand, q.R, q.F.clone().addScaledVector(q.U, 0.35).normalize(), { how: 'pinch', quick: 26 }); if (filling) L.med.to('l', o.position.clone().addScaledVector(q.U, -0.030).addScaledVector(q.F, -0.050), nn, q.U.clone().addScaledVector(q.R, 0.7).normalize(), { how: 'tips', quick: 26 }); else L.med.away('l');
    },
    spots: () => (!want ? [] : [...(want.device === 'nrb' && full < 1 ? [{ label: 'Fill the bag', run: async () => { filling = true; for (let i = 0; i < 40 && filling; i++) await L.wait(0.1); filling = false; } }] : []), { label: want.device === 'nrb' ? 'Put the mask on his face' : 'Put the prongs in his nose', run: () => h.press({ key: 'face' }) }]),
    stop() { L.sound.gas(!!L.flags.mask); if (!L.flags.mask) { L.props.setFlow(0); mask.removeFromParent(); } coil.removeFromParent(); },
  };
}

// ---------- how he lies, and warmth ----------
const layFlat = (L) => ({ view: 'front', how: 'You help him lie back.', async start() { L.tell('me', 'Lie back for me. I have your legs.'); L.view('all', L.reduced ? 0 : 2.4); L.sound.cloth(); const [a, b] = [['l', 'calf_l'], ['r', 'calf_r']], stop = L.always(() => { for (const [s, j] of [a, b]) L.med.to(s, L.him.joint(j).add(V3(0, 0.02, -0.06)), V3(0, 0.3, -1).normalize(), V3(0.2, 0.2, 1).normalize(), { how: 'grip', quick: 12 }); }); try { await L.him.go('lying', L.reduced ? 0 : 2.6); } finally { stop(); L.med.away('l'); L.med.away('r'); } L.flags.flat = true; const f = L.act({ type: 'position', pos: 'flat' }).finding; L.note('Flat on his back'); L.speaks(f); L.done(); } });
const sitUp = (L) => ({ view: 'all', how: 'You help him sit up.', async start() { L.tell('me', 'Sit up for me.'); L.flags.cover?.drop(); L.flags.cover = null; L.view('front', L.reduced ? 0 : 2.2); L.sound.cloth(); await L.him.go('sitting', L.reduced ? 0 : 2.6); L.flags.flat = false; L.act({ type: 'position', pos: 'sit' }); L.note('Sitting up'); L.done(); } });
// The blanket stays where it is put. It is folded back for work underneath and pulled up again after.
export function coverer(L) { const b = L.props.blanket(), C = { now: 0, want: 0, on: false, b }; let shown = -1; const stop = L.always((dt) => { b.mesh.position.x = L.him.spot.position.x; b.mesh.position.z = L.him.spot.position.z; b.mesh.position.y = L.him.spot.position.y; if (C.on) C.now += (C.want - C.now) * Math.min(1, dt * 5); if (Math.abs(C.now - shown) > 0.004) { shown = C.now; b.up(C.now); } }); return { C, show: (k) => { C.now = C.want = k; }, fold: (k) => { if (C.on && C.want !== k) { C.want = k; L.sound.cloth(); } }, drop: () => { stop(); b.mesh.removeFromParent(); L.props.uncovered(); } }; }
function cover(L) { let c = null; const hands = (k) => { const x = 0.90 - 1.32 * k; for (const [s, z] of [['l', 0.12], ['r', -0.24]]) L.med.to(s, L.him.spot.position.clone().add(V3(x, 0.93 + 0.04 * Math.sin(k * 3), z)), UP, V3(-0.5, 0, 1).normalize(), { how: 'grip', quick: 26 }); };
  return { ...pull(L, { view: 'all', how: 'Pull the blanket up over him: drag toward his head.', label: 'Pull the blanket up', dir: [1, 0], dist: 300, grab: [0.55, 0.86, -0.2], show: (k) => { c?.show(k); hands(k); }, async start() { L.props.folded.visible = false; c = coverer(L); c.show(0); L.sound.cloth(); }, end: () => { c.C.on = true; L.flags.cover = c; L.act({ type: 'cover' }); L.sound.cloth(); L.note('Blanket over him'); L.done(); } }), stop() { if (!L.flags.cover && c) { c.drop(); L.props.folded.visible = true; } } }; }
const ready = (L) => ({ view: see(L, 'face'), how: 'You set the breathing bag and the airway kit beside his pillow.', async start() { L.sound.paper(); await L.wait(0.5); L.props.ready(); L.flags.ready = true; await L.wait(0.7); L.note('Breathing bag and airway kit in reach'); L.done(); } });

// ---------- a line ----------
export const vein = (L) => on(L, ['forearm', 'L', 0.06, 14], { bare: true });
function iv(L) {
  let step = L.kept?.step || 'wipe', far = 0, last = null, k = 0, from = null, blood = false, rate = null; const w = L.props.wipe(), c = L.props.ivCath(), RATES = [['tko', 'Keep-open rate'], ['wide', 'Wide open']];
  const HOW = { wipe: 'Band on. Scrub the inside of his elbow: drag back and forth.', in: 'Slide the needle in until you see blood, then run the catheter off it: drag toward his shoulder.', rate: 'Needle in sharps, band off, line on. How fast does the fluid run?' };
  const toShoulder = () => vein(L).along.negate();
  const place = (lift, slide) => { const q = vein(L), d = q.along.clone().negate(); if (!c.parent) L.stage.scene.add(c); const out = d.clone().negate().multiplyScalar(0.94).addScaledVector(q.normal, 0.34).normalize(); c.position.copy(q.point).addScaledVector(q.normal, lift).addScaledVector(out, slide); c.quaternion.setFromUnitVectors(UP, out); return { q, out }; };
  const wipe = (q) => { L.med.to('r', q.point, q.normal, aim(L, q.point, q.normal), { how: 'tips', quick: 28 }); if (last) far += Math.min(0.05, last.distanceTo(q.point)); last = q.point.clone(); if (far >= TOL.cleanM) { step = 'in'; L.med.drop('r')?.removeFromParent(); L.refresh(); } };
  const thread = (v) => { k = Math.max(k, Math.min(1, v)); if (k >= 0.45 && !blood) { blood = true; L.tell('find', 'Blood in the chamber.'); } if (k >= 1 && step === 'in') { step = 'rate'; c.removeFromParent(); L.props.armBand().visible = false; L.props.ivLine(vein(L)); L.sound.click(); L.med.away('r'); L.refresh(); } };
  return {
    view: see(L, 'elbow'), how: () => HOW[step], keep: () => ({ step }), chips: () => (step === 'rate' ? RATES.map(([id, label]) => ({ id, label })) : []), chip(id) { const r = RATES.find(([x]) => x === id); if (step !== 'rate' || !r) return; rate = id; L.flags.iv = true; L.act({ type: 'iv', rate }); L.note(`IV line in, left arm, ${lower(r[1])}`); L.done(); },
    mark: () => { const s = vein(L).point, up = toShoulder(); return step === 'wipe' ? { at: s.clone().addScaledVector(up, -0.03), to: s.clone().addScaledVector(up, 0.03), both: true } : step === 'in' ? { at: s.clone().addScaledVector(up, -0.06), to: s.clone().addScaledVector(up, 0.08) } : null; },
    async start() { await armsOpen(L); L.props.tray.take('ivKit'); if (step === 'rate') return; L.props.armBand(); if (step === 'wipe') L.med.hold('r', w, [0, 0.010, 0]); },
    down(p) { if (step === 'rate') return false; const h = p.hit(); if (!h || h.side !== 'L' || !['forearm', 'upperarm', 'hand'].includes(h.part)) return false; from = p; last = null; if (step === 'wipe') wipe(h); return true; }, move(p) { if (!from) return; if (step === 'wipe') { const h = p.hit(); if (h) wipe(h); return; } if (step === 'in') thread(Math.hypot(p.x - from.x, p.y - from.y) / 130); }, up() { from = null; },
    frame() { if (step === 'in' && !L.him.moving()) { const { q, out } = place(0.004, 0.045 * (1 - k)); const g = c.position.clone().addScaledVector(out, 0.03); L.med.to('r', g, q.normal, aim(L, g, q.normal, 'r', FINE), { how: 'fine', quick: 26 }); } },
    spots: () => ({ wipe: [{ label: 'Scrub the inside of his elbow', run: async () => { for (let i = 0; i < 24 && step === 'wipe'; i++) { const q = vein(L); q.point.addScaledVector(q.along, ((i % 4) - 1.5) * 0.010); wipe(q); await L.wait(0.09); } } }], in: [{ label: 'Slide the needle in', run: () => tween(L, 1.1, thread) }], rate: [] })[step],
    stop() { c.removeFromParent(); const b = L.props.has('armBand'); if (b) b.visible = false; if (!L.flags.iv) { L.props.tray.back('ivKit'); if (step === 'rate') L.props.unline(); } },
  };
}

// ---------- medicine ----------
const ROUTES = [['PO', 'By mouth'], ['IM', 'Into the muscle (IM)'], ['IV', 'Into the vein (IV)']], UNITS = ['mg', 'g', 'mL'];
const opts = (list) => `<option value="">Choose</option>${list.map(([v, t]) => `<option value="${v}">${t}</option>`).join('')}`;
const mouth = (L) => { const f = L.him.face('mouth'); return { point: f.point, normal: f.normal.multiplyScalar(0.62).addScaledVector(f.up, -0.78).normalize(), up: f.up, key: 'mouth' }; };
function diphenhydramine(L) {
  let dose = null, k = 0, S = [], y = null, base = 0; const syr = L.props.syringe(), pills = L.props.capsules(), name = 'Diphenhydramine';
  const give = () => { const push = dose.route === 'IV', slow = push && !slowPush(S, { minSec: TOL.slowPushSec }).tooFast, action = { type: 'med', drug: 'diphenhydramine', ...dose, ...(push ? { slow } : {}) }; if (L.check?.(action)) { k = 0; S = []; y = null; base = 0; syr.userData.set(1); return; } // Instruction: the syringe is full again, to try once more
    L.act(action); L.note(`${name}: ${dose.dose} ${dose.unit}, ${lower(ROUTES.find((x) => x[0] === dose.route)[1])}${push ? (slow ? ', slow push' : ', fast push') : ''}`); L.done(); };
  const thigh = () => ({ ...on(L, ['thigh', 'L', 0.5, 12]), key: 'thigh' }), at = { PO: () => mouth(L), IM: thigh }, line = () => dose?.route === 'IV';
  const showAt = (q) => { if (dose.route === 'PO') { L.med.to('r', q.point.clone().addScaledVector(q.normal, 0.012), q.normal, aim(L, q.point, q.normal, 'r', FINE), { how: 'pinch', quick: 18 }); return; } syr.visible = true; if (!syr.parent) L.stage.scene.add(syr); syr.position.copy(q.point).addScaledVector(q.normal, 0.004); syr.quaternion.setFromUnitVectors(UP, q.normal); L.med.to('r', q.point.clone().addScaledVector(q.normal, 0.092), q.normal, aim(L, q.point, q.normal, 'r', FINE), { how: 'fine', quick: 24 }); };
  const h = hold(L, { sec: TOL.mouthSec, where: (p) => { const x = p.hit(); if (!x || !dose || line()) return null; return (dose.route === 'IM' ? x.part === 'thigh' : isHead(x)) ? at[dose.route]() : null; }, touch: (q, sec) => { showAt(q); if (dose.route === 'IM') syr.userData.set(1 - Math.min(1, (sec || 0) / TOL.mouthSec)); }, off: () => L.med.away('r'), full: give });
  const plunge = (v) => { v = Math.min(1, Math.max(k, v)); if (!S.length) S.push({ v: 0, t: L.t }); k = v; S.push({ v: k, t: L.t }); syr.userData.set(1 - k); if (k >= 1) give(); };
  return {
    how: () => (!dose ? 'Decide the dose and how to give it.' : line() ? 'Push the plunger: drag down the screen, as slowly or as fast as you mean to.' : { PO: 'Put the capsules to his mouth and hold.', IM: 'Press the needle into his thigh and hold.' }[dose.route]),
    mark: () => (!dose ? null : line() ? { at: syr.position.clone().addScaledVector(V3(0, 1, 0).applyQuaternion(syr.quaternion), 0.10), dir: [0, 1], slow: TOL.slowPushSec, wait: k || null } : { at: at[dose.route]().point, hold: true }), filled: () => (line() ? 0 : h.filled()), pushed: () => (line() ? k : null),
    async start() { L.sheet(`<form><p class="tl-q">${name}</p><div class="tl-form"><label>Dose<input type="number" step="any" min="0" data-f="dose" required inputmode="decimal"></label><label>Unit<select data-f="unit" required>${opts(UNITS.map((u) => [u, u]))}</select></label><label>Route<select data-f="route" required>${opts(ROUTES)}</select></label></div><div class="tl-row"><button class="primary" data-send="ok">Get it ready</button></div></form>`, { name }); },
    form(d) { if (dose || !(+d.dose > 0) || !d.unit || !d.route) return; if (d.route === 'IV' && !L.flags.iv) { L.tell('find', 'There is no line in his vein yet.'); return; } dose = { dose: +d.dose, unit: d.unit, route: d.route }; L.closeSheet(); L.props.tray.take(d.route === 'PO' ? 'capsules' : 'syringe'); if (d.route === 'IM') L.flags.cover?.fold(0); L.view(see(L, { PO: 'face', IM: 'thigh', IV: 'elbow' }[d.route])); if (d.route === 'PO') L.med.hold('r', pills, [0, 0.002, 0]); L.refresh(); },
    down(p) { if (!dose) return false; if (line()) { y = p; base = k; return true; } return h.down(p); }, move(p) { if (line()) { if (y && k < 1) plunge(base + (p.y - y.y) / 260); return; } h.move(p); }, up() { y = null; h.up(); },
    frame() { if (!dose) return; if (line()) { const q = L.props.portAt(); if (q) showAt({ point: q.point, normal: q.normal.clone().multiplyScalar(0.90).addScaledVector(q.along, -0.42).normalize() }); } h.frame(); },
    spots: () => (!dose ? [] : line() ? [['Push it slowly', TOL.slowPushSec + 1], ['Push it fast', 1.5]].map(([label, sec]) => ({ label, run: async () => { const a = k, n = Math.ceil(sec / 0.1); for (let i = 1; i <= n && k < 1; i++) { await L.wait(sec / n); plunge(a + ((1 - a) * i) / n); } } })) : [{ label: { PO: 'Give him the capsules', IM: 'Give the shot in his thigh' }[dose.route], run: () => h.press(at[dose.route]()) }]),
    stop() { syr.removeFromParent(); syr.userData.set(1); if (dose && !L.log.some((e) => e.type === 'med' && e.drug === 'diphenhydramine')) L.props.tray.back(dose.route === 'PO' ? 'capsules' : 'syringe'); },
  };
}
function albuterol(L) {
  const o = L.props.inhaler(), done = () => { L.act({ type: 'med', drug: 'albuterol', route: 'IN' }); L.sound.puff(); L.note('Albuterol inhaler, two puffs'); L.done(); };
  const show = (q) => { if (!o.parent) L.stage.scene.add(o); const f = L.him.face('mouth'), x = f.normal.clone().negate(), y2 = f.up; o.visible = true; o.quaternion.setFromRotationMatrix(L.basis(x, y2, x.clone().cross(y2))); o.position.copy(q.point).addScaledVector(f.normal, 0.048).addScaledVector(y2, -0.006); fist(L, o.position, y2.clone(), 0.045, 'r', 24); };
  const h = hold(L, { sec: TOL.mouthSec, where: (p) => (isHead(p.hit()) ? mouth(L) : null), touch: () => show(mouth(L)), off: () => { o.removeFromParent(); L.med.away('r'); }, full: done });
  return { ...h, view: see(L, 'face'), how: 'Put the inhaler to his lips and hold.', async start() { L.props.tray.take('inhaler'); }, mark: () => ({ at: mouth(L).point, hold: true }), spots: () => [{ label: 'Give him the inhaler', run: () => h.press(mouth(L)) }], stop() { o.removeFromParent(); L.props.tray.back('inhaler'); } };
}
const fore = (L) => { const s = L.him.sting(); return { ...s, key: 'arm' }; };
function cream(L) { const h = hold(L, { sec: TOL.mouthSec, where: (p) => { const x = p.hit(); return x && x.part === 'forearm' && x.side === 'R' ? fore(L) : null; }, touch: (q) => { const a = L.t * 6; L.med.to('r', q.point.clone().addScaledVector(q.along, Math.sin(a) * 0.02), q.normal, aim(L, q.point, q.normal), { how: 'tips', quick: 24 }); }, off: () => L.med.away('r'), full: () => { L.act({ type: 'med', drug: 'hydrocortisone', route: 'SKIN' }); L.note('Hydrocortisone cream on his forearm'); L.done(); } }); return { ...h, view: see(L, 'sting'), how: 'Rub the cream on his forearm: press and hold.', async start() { await armsOpen(L); L.props.tray.take('cream'); }, mark: () => ({ at: fore(L).point, hold: true }), spots: () => [{ label: 'Rub the cream on', run: () => h.press(fore(L)) }], stop() { L.props.tray.back('cream'); } }; }

// ---------- the sting ----------
function stinger(L) {
  const o = L.props.tweezers(); let from = null, k = 0, out = false;
  const go = (v) => { k = Math.max(k, Math.min(1, v)); if (k >= 1 && !out) { out = true; L.props.stinger.visible = false; L.flags.stinger = true; L.act({ type: 'stinger' }); L.note('Stinger out, skin wiped clean'); L.done(); } };
  return { view: see(L, 'sting'), how: 'Take hold of the stinger with the tweezers and pull it out: press on it and drag away.', async start() { await armsOpen(L); L.props.tray.take('tweezers'); L.stage.scene.add(o); }, mark: () => ({ at: L.him.sting().point, dir: [0, -1] }),
    down(p) { const s = L.stage.onScreen(L.him.sting().point), b = L.stage.canvasBox(); if (!s || Math.hypot(s.x + b.left - p.x, s.y + b.top - p.y) > 60) return false; from = p; return true; }, move(p) { if (from) go(Math.hypot(p.x - from.x, p.y - from.y) / 70); }, up() { from = null; },
    frame() { if (L.him.moving()) return; const s = L.him.sting(), up = s.normal.clone().addScaledVector(L.stage.camera.position.clone().sub(s.point).normalize(), 0.7).normalize(), lift = from || k ? 0.001 + k * 0.05 : 0.03; o.visible = true; o.position.copy(s.point).addScaledVector(s.normal, lift); o.quaternion.setFromUnitVectors(UP, up); const g = o.position.clone().addScaledVector(up, 0.075); L.med.to('r', g, up, aim(L, g, up, 'r', FINE), { how: 'fine', quick: 24 }); },
    spots: () => [{ label: 'Pull the stinger out', run: () => tween(L, 0.9, go) }], stop() { o.removeFromParent(); L.props.tray.back('tweezers'); } };
}
function cold(L) {
  const o = L.props.coldPack(), put = (q) => { const s = L.him.skinAt(q.point, q.normal, { bare: true, lift: 0.08 }), y2 = q.normal, x = q.along; if (!o.parent) L.stage.scene.add(o); o.visible = true; o.quaternion.setFromRotationMatrix(L.basis(x, y2, x.clone().cross(y2))); o.position.copy(s.point).addScaledVector(y2, 0.010); };
  const h = hold(L, { sec: 1.0, where: (p) => { const x = p.hit(); return x && x.part === 'forearm' && x.side === 'R' ? fore(L) : null; }, touch: (q) => { put(q); L.med.to('r', q.point.clone().addScaledVector(q.normal, 0.022), q.normal, aim(L, q.point, q.normal), { how: 'flat', quick: 22 }); }, off: () => { if (!L.flags.cold) o.removeFromParent(); L.med.away('r'); }, full: () => { L.flags.cold = true; o.userData.stays = true; L.props.fix(o, 'lowerarm_r'); L.act({ type: 'cold' }); L.sound.paper(); L.note('Cold pack on the sting'); L.done(); } });
  return { ...h, view: see(L, 'sting'), how: 'Lay the cold pack on the sting: press on his right forearm and hold.', async start() { await armsOpen(L); L.props.tray.take('coldPack'); }, mark: () => ({ at: fore(L).point, hold: true }), spots: () => [{ label: 'Lay the cold pack on the sting', run: () => h.press(fore(L)) }], stop() { if (!L.flags.cold) L.props.tray.back('coldPack'); } };
}

const care = (f) => f.approached, MAKE = { diphenhydramine, albuterol, hydrocortisone: cream };
export default [
  { id: 'oxygen', tab: 'kit', label: 'Oxygen', when: care, make: oxygen },
  { id: 'iv', tab: 'kit', label: 'IV line', when: (f) => care(f) && !f.iv, make: iv },
  { id: 'cover', tab: 'kit', label: 'Cover him', when: (f) => care(f) && f.flat && !f.cover && !f.litter, make: cover },
  { id: 'ready', tab: 'kit', label: 'Breathing bag and airway kit', when: (f) => care(f) && !f.ready, make: ready },
  { id: 'stinger', tab: 'kit', label: 'Tweezers', when: (f) => care(f) && !f.stinger, make: stinger },
  { id: 'cold', tab: 'kit', label: 'Cold pack', when: (f) => care(f) && !f.cold, make: cold },
  { id: 'epi', tab: 'meds', label: 'Epinephrine auto-injector', when: (f) => care(f) && (f.pens || 0) < PENS, fold: 'all', make: epi },
  ...DRUGS.map(([drug, label]) => ({ id: 'med-' + drug, tab: 'meds', label, when: care, make: MAKE[drug] })),
  { id: 'flat', tab: 'move', label: 'Lay him flat', when: (f) => care(f) && !f.flat, make: layFlat },
  { id: 'sit', tab: 'move', label: 'Sit him up', when: (f) => care(f) && f.flat && !f.litter, make: sitUp },
];
export { PLACE, siteOf, lay };
