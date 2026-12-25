// chest.js — airway, armor and shirt, rolling him, chest seals (wipe, peel, press, check, burp), feeling for more wounds, counting,
// listening, the oximeter, and how he sits or lies.
import { dragPath, pullDistance, coverage } from '../../engine/motions.js';
import { shown } from '../physiology.js';
import { seat, rub, hold, lay, aim, chin, atChin, faceView, TOL, PLACES, NAMES, V3, UP, FAR, ease, tween, flat, onBack, onSide, armClear, sideView, bareFront, bareBack, reachable, ringOf, breathingOut, lower } from './common.js';

const pinOf = (L, w) => L.him.pins['wound' + w], WHERE = { 1: 'left ribs', 2: 'left side of the back' };
const rate = (L) => L.vitals().rr;

function airway(L) {
  const h = hold(L, { sec: TOL.airwaySec, where: (p) => { const x = p.hit(); return x && (x.part === 'head' || x.part === 'neck') ? chin(L) : null; }, touch: () => atChin(L), off: () => L.med.away('r'),
    full: () => { const r = L.act({ type: 'airway' }); L.speaks(r); L.note(`Airway: ${lower(r.finding.value)}`); L.done(); } });
  return { ...h, mark: () => ({ at: chin(L).point, hold: true }), view: faceView(L), how: 'Lean in close. Press and hold his chin, look in his mouth, and listen to him breathe and talk.', spots: () => [{ label: 'Hold his chin and check', run: () => h.press(chin(L)) }] };
}

// ---------- armor and shirt ----------
// Works on whichever side of him is up: the front while he is on his back, the back while he is on his side.
function openUp(L) {
  const A = L.him.armor, C = L.him.cloth, back = () => L.flags.rolled, stage = () => (back() ? (C.back < 1 ? 'back' : 'done') : A.sides < 1 ? 'sides' : A.front < 1 ? 'plate' : C.cut < 1 ? 'cut' : C.front < 1 ? 'fold' : 'done');
  const HOW = { sides: 'Pull the band at his side loose: drag it away from him.', plate: 'Lift the front plate off: drag it up and away.', cut: 'Cut his shirt: drag the shears from his belt up to his collar.', fold: 'Fold the shirt open: drag it to the side.', back: 'Cut the back of the shirt away: drag it to the side.', done: 'His chest is bare.' };
  let from = null, base = 0, path = null, samples = [];
  const cutPath = () => Array.from({ length: 7 }, (_, i) => L.parts.spot(['torso', 'L', 0.06 + 0.84 * (i / 6), 0]).point);
  const look = (side) => { const r = L.act({ type: 'expose', side }); L.note(`${r.value}`); L.done(); };
  const after = async (s) => { if (s === 'sides') L.sound.strap(); if (s === 'plate') { L.sound.cloth(0.2); L.flags.armorOff = true; await L.him.go(flat(L), L.reduced ? 0 : 0.8); } if (s === 'cut') { L.med.drop('r')?.removeFromParent(); L.med.away('r'); } if (s === 'fold') look('front'); if (s === 'back') look('back'); L.refresh(); };
  const set = (s, v) => { if (s === 'sides') A.sides = v; else if (s === 'plate') A.front = v; else if (s === 'cut') C.cut = v; else if (s === 'fold') C.front = v; else if (s === 'back') C.back = v; };
  const get = (s) => ({ sides: A.sides, plate: A.front, cut: C.cut, fold: C.front, back: C.back })[s];
  const shears = () => { const o = L.props.shears(); if (L.med.held('r') !== o) L.med.hold('r', o, [0.048, 0.004, 0]); return o; };
  const hands = (s, k) => { if (s === 'sides') { const q = L.parts.spot(['torso', 'L', 0.36, 88]); lay(L, { ...q, turn: 0, point: q.point.add(V3(0, 0.03 * k, -0.13 * k)) }, 'grip'); } if (s === 'plate') { const q = L.parts.spot(['torso', 'L', 0.62, 0]).point.lerp(V3(-0.36, 0.30, 0.44), ease(k)); q.y += Math.sin(Math.PI * k) * 0.22 + 0.05; L.med.to('r', q.clone().add(V3(0.08, 0, -0.10)), UP, FAR, { how: 'grip', quick: 30 }); L.med.to('l', q.clone().add(V3(-0.12, 0, -0.08)), UP, FAR, { how: 'grip', quick: 30 }); }
    if (s === 'cut') { const o = shears(), p = cutPath(), i = Math.min(5.999, k * 6), q = p[Math.floor(i)].clone().lerp(p[Math.floor(i) + 1], i % 1), t = Math.sin(L.t * 16) * 0.16; o.userData.a.rotation.z = t > 0 ? t : 0; o.userData.b.rotation.z = t > 0 ? -t : 0; L.med.to('r', q.add(V3(0.02, 0.022, 0)), UP, V3(-1, 0, 0.18), { how: 'pinch', quick: 26 }); }
    if (s === 'fold') { const q = L.parts.spot(['torso', 'L', 0.55, 12 + 74 * k]); lay(L, { ...q, turn: 0 }, 'pinch'); } if (s === 'back') { const q = L.parts.spot(['torso', 'L', 0.6, 176 - 60 * k]); lay(L, { ...q, turn: 0 }, 'pinch'); } };
  const full = (s) => { set(s, 1); after(s); from = null; L.med.away('l'); if (s !== 'cut') L.med.away('r'); };
  const mark = () => { const s = stage(), at = (u, deg) => L.parts.spot(['torso', 'L', u, deg]).point; return s === 'sides' ? { at: at(0.36, 80), dir: [0, 1] } : s === 'plate' ? { at: at(0.62, 6), dir: [0.35, -1] } : s === 'cut' ? { at: at(0.06 + 0.84 * C.cut, 0), to: at(0.90, 0) } : s === 'fold' ? { at: at(0.55, 6), to: at(0.55, 78) } : s === 'back' ? { at: at(0.6, 160), to: at(0.6, 112) } : null; };
  return { mark,
    view: L.flags.rolled ? 'back' : 'chest', how: () => HOW[stage()], end: 'Leave it', async start() { if (L.flags.sitting) { await onBack(L); L.stage.goView('chest'); } if (stage() === 'done') { L.tell('find', HOW.done); L.done(); } else if (back() && A.front < 1) { L.tell('find', 'The armor is still on. Lay him back and take it off first.'); L.done(); } },
    down(p) { const s = stage(); if (s === 'done') return false; from = p; base = get(s); path = s === 'cut' ? cutPath() : null; samples = []; hands(s, base); L.sound.cloth(); return true; },
    move(p) { if (!from) return; const s = stage(); if (s === 'done') return; let k;
      if (s === 'cut') { const q = p.on(path[3], UP); if (!q) return; samples.push({ p: [q.x, q.z], t: L.t }); k = Math.max(base, dragPath(samples, path.map((x) => [x.x, x.z]), { radius: 0.07, maxJump: 0.22 }).progress); if (Math.floor(k * 9) > Math.floor(get(s) * 9)) L.sound.snip(); }
      else k = pullDistance([{ p: [from.x, from.y], t: 0 }, { p: [p.x, p.y], t: 1 }], { fullTravel: s === 'plate' ? 220 : 150, start: base }).frac;
      set(s, k); hands(s, k); if (k >= (s === 'cut' ? 0.94 : 1)) full(s); },
    up() { from = null; L.med.away('l'); if (stage() !== 'cut') L.med.away('r'); }, frame() { if (stage() === 'cut' && !from) hands('cut', C.cut); },
    spots: () => { const s = stage(), NAME = { sides: 'Pull the side band loose', plate: 'Lift the front plate off', cut: 'Cut the shirt', fold: 'Fold the shirt open', back: 'Cut the back of the shirt away' }; return s === 'done' ? [] : [{ label: NAME[s], run: async () => { const b = get(s); await tween(L, s === 'cut' ? 1.6 : 0.9, (k) => { const v = b + (1 - b) * k; set(s, v); hands(s, v); if (s === 'cut' && Math.random() < 0.2) L.sound.snip(); }); full(s); } }]; },
  };
}

// ---------- turning him ----------
// One drag that carries him from one pose to another.
function carry(L, { to, how, label, view, dir = [0, -1], begin, end, dist = 230, hands, grip }) {
  let y = null, k = 0, from = null, done = false; const go = (v) => { k = Math.max(0, Math.min(1, v)); L.him.scrub(from, to(), k); hands?.(k); };
  const finish = () => { if (done) return; done = true; end(); L.done(); };
  return { view, how, mark: () => (done || !from ? null : { at: L.parts.spot(grip).point, dir }), async start() { from = begin ? await begin() : L.him.pose(); }, down(p) { if (!from) return false; y = p; L.sound.cloth(); return true; }, move(p) { if (!y || done) return; go(((p.x - y.x) * dir[0] + (p.y - y.y) * dir[1]) / dist); if (k >= 1) finish(); }, up() { if (y && !done && k < 1) { const a = k; tween(L, 0.4, (q) => { if (!done && !y) go(a * (1 - q)); }).catch(() => {}); } y = null; },
    spots: () => [{ label, run: async () => { while (!from) await L.wait(0.05); L.sound.cloth(); await tween(L, 1.3, go); finish(); } }], stop() { if (!done && from && k > 0) L.him.go(from, 0.5); } };
}
const two = (L, a, b, how = 'flat') => { L.med.to('r', a.point, a.normal, aim(L, a.point, a.normal), { how, quick: 24 }); L.med.to('l', b.point, b.normal, aim(L, b.point, b.normal, 'l'), { how, quick: 24 }); };
// Once the front is off, the back plate comes out from under him the first time he is rolled or sat up.
const plateOut = (L) => { if (L.him.armor.front >= 1) L.him.armor.back = 1; };
const roll = (L) => carry(L, { view: 'whole', to: () => 'rolled', how: 'Roll him away from you, one hand on his shoulder and one on his hip: push up the screen.', label: 'Roll him onto his side', grip: ['torso', 'L', 0.72, 98], begin: async () => { await onBack(L); if (L.him.armor.front >= 1) L.him.armor.back = 1; return flat(L); }, hands: () => two(L, L.parts.spot(['torso', 'L', 0.72, 98]), L.parts.spot(['torso', 'L', 0.06, 98])), end: () => { L.flags.rolled = true; L.stage.goView('back'); } });
const lieBack = (L) => carry(L, { view: 'whole', to: () => flat(L), dir: [0, 1], how: 'Bring him down onto his back: drag down the screen.', label: 'Lay him on his back', grip: ['torso', 'L', 0.78, 70], begin: async () => (L.flags.rolled ? 'rolled' : L.flags.sitting ? seat(L) : flat(L)), hands: () => two(L, L.parts.spot(['torso', 'L', 0.78, 70]), L.parts.spot(['torso', 'L', 0.1, 80])), end: () => { L.flags.rolled = L.flags.sitting = false; L.act({ type: 'position', pos: 'back' }); } });
const sitUp = (L) => carry(L, { view: 'whole', to: () => seat(L), how: 'Help him sit up: take his shoulder and drag up the screen.', label: 'Sit him up', grip: ['upperarm', 'L', 0.15], begin: async () => { if (L.flags.rolled) await onBack(L); plateOut(L); return flat(L); }, hands: () => two(L, L.parts.spot(['upperarm', 'L', 0.15]), L.parts.spot(['torso', 'L', 0.7, 100])), end: () => { L.flags.sitting = true; L.act({ type: 'position', pos: 'sit' }); L.stage.goView('sat'); } });
function comfort(L) { return { how: 'He is moving into the position he wants.', async start() { L.tell('me', 'Get into whatever position lets you breathe best.'); if (L.flags.rolled) await onBack(L); if (!L.flags.sitting) { await L.wait(0.8); plateOut(L); L.sound.cloth(); L.flags.sitting = true; L.stage.goView('sat', 1.4); await L.him.go(seat(L), L.reduced ? 0 : 1.9); } L.act({ type: 'position', pos: 'comfort' }); L.note('He chose to sit up'); L.done(); } }; }

// ---------- chest seals ----------
const showing = (L) => [1, 2].filter((w) => (w === 1 ? bareFront(L) : bareBack(L) && L.flags.rolled));
async function toWound(L) { if (L.flags.sitting) await onBack(L); await Promise.all([armClear(L, true), L.stage.goView(sideView(L))]); }
const closest = (L, point) => showing(L).map((w) => ({ w, d: L.him.where(pinOf(L, w)).point.distanceTo(point) })).sort((a, b) => a.d - b.d)[0];
function seal(L) {
  const wiped = { ...L.kept?.wiped }; let tool = null, got = {}, on = false, peel = 0, from = null, down = null, spot = null;
  const film = L.props.sealInHand(); film.userData.back.visible = film.userData.tab.visible = true; film.userData.tab.position.x = 0.072; film.userData.back.position.x = 0;
  const take = () => { const o = tool === 'wipe' ? L.props.gauze() : film; if (L.med.held('r') !== o) { L.med.drop('r')?.removeFromParent(); L.med.hold('r', o, tool === 'wipe' ? [0, 0.014, 0] : [0.012, 0.012, 0]); } };
  const bare = (p) => { const h = p.skin(); return h ? { pin: h, ...L.him.where(h) } : null; };
  const hand = (q, press = 0) => L.med.to('r', q.point, q.normal, aim(L, q.point, q.normal), { how: 'flat', quick: 30, press, roll: 0 });
  const wipe = (q) => { hand(q, 0.002); const c = closest(L, q.point); if (!c || c.d > 0.10) return; const S = got[c.w] ||= []; S.push({ p: q.point.toArray(), t: L.t }); if (coverage(S.slice(-220), ringOf(L, pinOf(L, c.w), 0.034, TOL.wipeOf).map((x) => x.toArray()), { radius: TOL.wipeR }).hit.filter(Boolean).length >= TOL.wipeNeed && !wiped[c.w]) { wiped[c.w] = true; L.wipedClean?.(c.w); L.him.marks.blood.value[c.w - 1] = 0.12; L.sound.cloth(0.06); } else if (Math.random() < 0.06) L.sound.cloth(0.05); };
  const press = async (q, exhale) => {
    const c = closest(L, q.point); if (!c || c.d > TOL.onWound) { L.tell('find', 'There is no wound under that seal. You still have it in your hand.'); return; }
    const w = c.w, off = L.him.apart(q.pin, pinOf(L, w)); if (L.check?.({ type: 'seal', wound: w, wiped: !!wiped[w], offCm: Math.round(off * 100) / 100, pressed: true, onExhale: exhale })) return; // Instruction: it stays in the hand, to try again
    if (L.seals[w]) { L.act({ type: 'sealOff', wound: w }); L.seals[w].remove(); L.seals[w] = null; }
    const s = L.props.seal(q.pin); L.seals[w] = Object.assign(s, { t: L.t, wiped: !!wiped[w] }); L.sound.peel(); L.act({ type: 'seal', wound: w, wiped: !!wiped[w], offCm: Math.round(off * 100) / 100, pressed: true, onExhale: exhale }); L.note(`Seal on: ${WHERE[w]}`); L.done();
  };
  const peelTo = (k) => { peel = Math.min(1, k); film.userData.tab.position.x = 0.072 + 0.10 * peel; film.userData.back.position.x = 0.10 * peel; if (peel >= 1 && film.userData.back.visible) { film.userData.back.visible = film.userData.tab.visible = false; L.sound.peel(); L.med.away('l'); L.med.away('r'); L.refresh(); } };
  const seen = () => showing(L).find((w) => !L.goal || w === L.goal);
  return {
    phase: () => (tool === 'wipe' ? (wiped[seen()] ? 'wiped' : 'wipe') : tool ? (peel < 1 ? 'peel' : 'press') : null), keep: () => ({ wiped: { ...wiped }, tool, peel }),
    mark: () => { const w = seen(); if (!tool || !w) return null; const at = L.him.where(pinOf(L, w)).point; return tool === 'wipe' ? { at, round: true } : peel < 1 ? { at: film.getWorldPosition(V3()), dir: [-1, 0] } : { at, hold: true, breath: true }; },
    filled: () => (down ? Math.min(1, (L.t - down.t) / TOL.pressSec) : 0),
    // Holding the seal up to peel it: film toward the medic, the other hand on the pull tab.
    frame() { if (tool !== 'seal' || peel >= 1) return; const c = L.stage.camera, f = c.getWorldDirection(V3()), r = f.clone().cross(UP).normalize(), u = r.clone().cross(f), at = (x, y, z) => c.position.clone().addScaledVector(r, x).addScaledVector(u, y).addScaledVector(f, z); L.med.to('r', at(0.05, -0.035, 0.40), f, r.clone().negate().addScaledVector(u, 0.25).normalize(), { how: 'flat', quick: 16 }); L.med.to('l', at(-0.055 - 0.10 * peel, -0.015, 0.375), f.clone().negate(), r.clone().addScaledVector(u, 0.5).normalize(), { how: 'pinch', quick: 24 }); },
    how: () => (!tool ? 'Pick the gauze or the seal, then use it on him.' : tool === 'wipe' ? 'Wipe with the gauze: rub it over the skin.' : peel < 1 ? 'Peel the backing off: drag sideways.' : 'Put the seal where you want it, then press and hold.'),
    chips: () => [{ id: 'wipe', label: 'Gauze', on: tool === 'wipe' }, { id: 'seal', label: 'Chest seal', on: tool === 'seal' }], chip(id) { if (id === 'wipe' || id === 'seal') { tool = id; take(); if (id === 'wipe') { L.med.away('l'); L.med.away('r'); } } },
    async start() { if (L.kept?.peel >= 1) { film.userData.back.visible = film.userData.tab.visible = false; peel = 1; } if (!showing(L).length && !(L.flags.rolled ? bareBack(L) : bareFront(L))) { L.tell('find', L.flags.rolled ? 'His shirt covers his back. Open it first.' : 'You need to see the wound first. His armor and shirt are in the way.'); L.done(); return; } await toWound(L); },
    down(p) { if (!tool) return false; if (tool === 'seal' && peel < 1) { from = p; return true; } const q = bare(p); if (!q) return false; on = true; if (tool === 'wipe') wipe(q); else { hand(q, 0.012); down = { t: L.t, out: breathingOut(L, rate(L)) }; spot = q; } return true; },
    move(p) { if (from) { peelTo(Math.hypot(p.x - from.x, p.y - from.y) / 120); return; } if (!on) return; const q = bare(p); if (!q) return; if (tool === 'wipe') wipe(q); else if (spot && q.point.distanceTo(spot.point) > 0.012) { hand(q, 0.012); spot = q; down = { t: L.t, out: breathingOut(L, rate(L)) }; } },
    hover(p) { if (tool === 'seal' && peel >= 1 && !on) { const q = bare(p); if (q) L.med.to('r', q.point.addScaledVector(q.normal, 0.05), q.normal, aim(L, q.point, q.normal), { how: 'flat', quick: 22 }); } },
    up() { if (from) { from = null; if (peel < 1) peelTo(0); return; } on = false; if (tool === 'seal' && down) { const q = spot, d = down; down = null; if (L.t - d.t >= TOL.pressSec) press(q, d.out); else L.tell('find', 'It lifted off with your hand. Press it down and hold.'); } },
    spots: () => (!tool ? [] : tool === 'wipe' ? showing(L).map((w) => ({ label: `Wipe round the wound: ${WHERE[w]}`, run: async () => { for (const x of [...ringOf(L, pinOf(L, w), 0.034, TOL.wipeOf), ringOf(L, pinOf(L, w), 0.034, TOL.wipeOf)[0]]) { const h = L.him.pin(x); wipe({ pin: h, ...L.him.where(h) }); await L.wait(0.14); } } }))
      : peel < 1 ? [{ label: 'Peel the backing off', run: () => tween(L, 0.6, peelTo) }]
        : showing(L).flatMap((w) => [['as he breathes out', true], ['as he breathes in', false]].map(([t, out]) => ({ label: `Press on: ${WHERE[w]}, ${t}`, run: async () => { const pin = pinOf(L, w), q = { pin, ...L.him.where(pin) }; for (let i = 0; i < 200 && (breathingOut(L, rate(L)) !== out || (out ? L.breath < 0.45 || L.breath > 0.7 : L.breath > 0.2)); i++) { hand({ ...q, ...L.him.where(pin) }, -0.03); await L.wait(0.04); } const went = breathingOut(L, rate(L)); hand(q, 0.012); await L.wait(TOL.pressSec + 0.1); await press(q, went); } })))),
    stop() { armClear(L, false).catch?.(() => {}); },
  };
}

// Look at and feel what is on him: seals and catheter. A touch is a look; a finger all the way round is a feel; hands off for a breath is a watch.
function checkSeals(L) {
  let got = {}, still = 0, on = false, cur = null, startBreath = null; const felt = { ...L.kept?.felt }, watched = { ...L.kept?.watched }, touched = new Set(L.kept?.touched);
  const things = () => [...[1, 2].filter((w) => L.seals[w]).map((w) => ({ w, seen: w === 1 ? true : L.flags.rolled })), ...(L.flags.catheter ? [{ w: 'catheter', seen: true }] : [])];
  const at = (w) => (w === 'catheter' ? L.him.where(L.flags.catheter.pin).point : L.him.where(L.seals[w].pin).point);
  const word = (w) => (w === 'catheter' ? 'Catheter' : `Seal, ${WHERE[w]}`);
  const look = (w) => { if (cur === w) return; cur = w; touched.add(w); got[w] = got[w] || []; startBreath = null; const r = L.act({ type: 'inspect', wound: w }); L.note(`${word(w)}: ${lower(r.value)}`); };
  const nearest = (point) => things().filter((x) => x.seen).map((x) => ({ w: x.w, d: at(x.w).distanceTo(point) })).sort((a, b) => a.d - b.d)[0], underHim = (b) => !!b && !!L.seals[2] && !L.flags.rolled && L.parts.patches(b).some((x) => /^backL/.test(x)) && !((nearest(b.point)?.d ?? 1) < 0.10); // low on his near side, clear of what is stuck there: the hand goes under him
  const finger = (q) => { const c = nearest(q.point); lay(L, { ...q, part: 'skin' }, 'two'); if (!c || c.d > 0.085) return; look(c.w); if (c.w === 'catheter' || felt[c.w]) return; got[c.w].push({ p: q.point.toArray(), t: L.t }); if (coverage(got[c.w].slice(-260), Array.from({ length: TOL.edgeOf }, (_, i) => L.seals[c.w].ring((i / TOL.edgeOf) * Math.PI * 2).toArray()), { radius: TOL.edgeR }).hit.filter(Boolean).length >= TOL.edgeNeed) { felt[c.w] = true; const r = L.act({ type: 'checkSeal', wound: c.w, how: 'feel' }); L.note(`Felt round the edge, ${WHERE[c.w]}: ${lower(r.value)}`); } };
  return {
    keep: () => ({ felt: { ...felt }, watched: { ...watched }, touched: [...touched] }),
    // the coach's ring: L.goal is one seal to check all the way round; without it, everything on him is touched once
    mark: () => { const T = things(), x = L.goal ? T.find((q) => q.w === L.goal && !felt[q.w]) : T.find((q) => !touched.has(q.w)); return !x ? null : x.seen && L.goal ? (([a, ...b]) => ({ at: a, path: b }))(Array.from({ length: TOL.edgeOf + 1 }, (_, i) => L.seals[x.w].ring(((i - 3) / TOL.edgeOf) * Math.PI * 2))) : x.seen ? { at: at(x.w) } : { at: reachable(L, underHim) || L.parts.spot(['torso', 'L', 0.75, 112]).point }; },
    view: undefined, how: 'Touch a seal. Run a finger all the way round its edge. Then take your hand off and watch it through a breath.',
    async start() { if (!things().length) { L.tell('find', 'There is nothing on his chest to check yet.'); L.done(); return; } if (L.flags.sitting) await onBack(L); await Promise.all([armClear(L, true), L.stage.goView(sideView(L))]); },
    down(p) { const b = p.hit(); if (underHim(b)) { on = true; lay(L, b, 'flat'); look(2); return true; } const h = p.skin(), q = h && { pin: h, ...L.him.where(h) }; if (q && nearest(q.point)?.d <= 0.085) { on = true; finger(q); return true; }
      const s = things().filter((x) => x.seen).map((x) => ({ w: x.w, q: L.stage.onScreen(at(x.w)) })).filter((x) => x.q).map((x) => ({ w: x.w, d: Math.hypot(x.q.x - p.x, x.q.y - p.y) })).sort((i, j) => i.d - j.d)[0]; // his arm lies over it on the litter: the hand slips under the arm
      if (s && s.d < 46) { on = true; lay(L, { point: at(s.w), normal: L.him.where((s.w === 'catheter' ? L.flags.catheter : L.seals[s.w]).pin).normal, part: 'skin' }, 'two'); look(s.w); return true; } if (q) { on = true; finger(q); return true; } return false; },
    move(p) { if (!on) return; const h = p.skin(); if (h) finger({ pin: h, ...L.him.where(h) }); }, up() { on = false; L.med.away('r'); startBreath = null; },
    frame() { if (on || cur == null || cur === 'catheter' || watched[cur] || (cur === 2 && !L.flags.rolled)) return; startBreath ??= L.breath; still = Math.abs(L.breath - (L.lastB ?? L.breath)); L.watch = (L.watch || 0) + (still > 0.5 ? 1 - still : still); L.lastB = L.breath; if (L.watch >= 1) { L.watch = 0; watched[cur] = true; const r = L.act({ type: 'checkSeal', wound: cur, how: 'watch' }); L.note(`Watched a breath, ${WHERE[cur]}: ${lower(r.value)}`); } },
    spots: () => things().flatMap(({ w, seen }) => [{ label: `Touch: ${lower(word(w))}`, run: async () => { cur = null; if (seen && w !== 'catheter') lay(L, { point: at(w), normal: L.him.where(L.seals[w].pin).normal, part: 'skin' }, 'two'); else if (w === 2) lay(L, { ...L.parts.spot(['torso', 'L', 0.75, 112]), turn: 112 }, 'flat'); else lay(L, { point: at(w), normal: L.him.where(L.flags.catheter.pin).normal, part: 'skin' }, 'two'); await L.wait(0.5); look(w); L.med.away('r'); } },
      ...(w !== 'catheter' && seen ? [{ label: `Feel round the edge: ${WHERE[w]}`, run: async () => { for (let i = 0; i <= TOL.edgeOf; i++) { const x = L.seals[w].ring((i / TOL.edgeOf) * Math.PI * 2), h = L.him.pin(x); finger({ pin: h, ...L.him.where(h) }); await L.wait(0.16); } L.med.away('r'); } }] : [])]),
    stop() { L.watch = 0; L.lastB = undefined; armClear(L, false); },
  };
}

function burp(L) {
  let cur = null, dir = [1, 0], y = null, k = 0, t0 = null, did = false, span = 90;
  const list = () => [1, 2].filter((w) => L.seals[w] && (w === 1 || L.flags.rolled)), near = (point) => list().map((w) => ({ w, d: L.him.where(L.seals[w].pin).point.distanceTo(point) })).sort((a, b) => a.d - b.d)[0];
  const hand = () => { const s = L.seals[cur], a = Math.atan2(dir[1], dir[0]), p = s.ring(a, 0.060), n = L.him.where(s.pin).normal; L.med.to('r', p.addScaledVector(n, 0.004 + 0.03 * k), n, aim(L, p, n), { how: 'pinch', quick: 26 }); };
  const lift = (v) => { k = Math.max(0, Math.min(1, v)); L.seals[cur].lift(k, dir); hand(); if (k > 0.85) t0 ??= L.t; };
  const settle = () => { if (cur == null) return; const s = L.seals[cur], w = cur; if (t0 != null && L.t - t0 >= TOL.liftSec && !did) { did = true; const r = L.act({ type: 'burp', wound: w }); L.note(`Burped the seal, ${WHERE[w]}: ${lower(r.finding.value)}`); } s.lift(0, dir); L.sound.cloth(0.05); cur = null; t0 = null; k = 0; did = false; L.med.away('r'); };
  return {
    mark: () => { const w = list()[0]; if (!w || cur != null) return null; const a = Math.atan2(0.8, 0.6); return { at: L.seals[w].ring(a, 0.056), to: L.seals[w].ring(a, 0.150), hold: true }; },
    how: 'Lift one edge of a seal: press on the edge, drag away, hold it up a moment, then let go to press it back down.',
    async start() { if (!list().length) { L.tell('find', L.seals[2] ? 'The seal on his back is under him. Roll him to reach it.' : 'There is no seal to lift.'); L.done(); return; } if (L.flags.sitting) await onBack(L); await Promise.all([armClear(L, true), L.stage.goView(sideView(L))]); },
    down(p) { const h = p.skin(); if (!h) return false; const q = L.him.where(h), c = near(q.point); if (!c || c.d > 0.10) return false; cur = c.w; dir = L.seals[cur].edgeAt(q.point); y = p; { const s = L.seals[cur], a = Math.atan2(dir[1], dir[0]), A = L.stage.onScreen(s.ring(a, 0.056)), B = L.stage.onScreen(s.ring(a, 0.150)); span = A && B ? Math.min(90, Math.max(30, Math.hypot(A.x - B.x, A.y - B.y) * 0.75)) : 90; } L.sound.peel(); lift(0.05); return true; },
    move(p) { if (cur == null) return; lift(Math.hypot(p.x - y.x, p.y - y.y) / span); }, up: settle,
    spots: () => list().map((w) => ({ label: `Lift an edge: ${WHERE[w]}`, run: async () => { cur = w; dir = [0.6, 0.8]; L.sound.peel(); await tween(L, 0.4, lift); if (k < 1) lift(1); await L.wait(TOL.liftSec + 0.2); settle(); } })), stop() { settle(); armClear(L, false); },
  };
}
function sealOff(L) { const list = () => [1, 2].filter((w) => L.seals[w] && (w === 1 || L.flags.rolled)); return { how: 'Choose the seal to take off.', async start() { if (!list().length) { L.tell('find', 'There is no seal you can reach.'); L.done(); return; } if (L.flags.sitting) await onBack(L); await Promise.all([armClear(L, true), L.stage.goView(sideView(L))]); }, chips: () => list().map((w) => ({ id: String(w), label: `Seal, ${WHERE[w]}` })), chip(id) { const w = +id; if (!L.seals[w]) return; L.sound.peel(); L.act({ type: 'sealOff', wound: w }); L.seals[w].remove(); L.seals[w] = null; L.note(`Seal off: ${WHERE[w]}`); L.done(); }, stop() { armClear(L, false); } }; }

const rake = (L) => ({ view: L.flags.rolled ? 'back' : 'chest', how: 'Rake your bent fingers over his chest, into both armpits and across his back, and look at them.',
  ...rub(L, { places: { front: PLACES.front, armpitL: PLACES.armpitL, armpitR: PLACES.armpitR, back: PLACES.back }, how: 'rake', found: (area) => { L.act({ type: 'rake', area }); L.note(`${NAMES[area]}: ${area === 'back' && !L.seals[2] ? 'wet, left side' : 'no more wounds felt'}`); } }) });

// ---------- breathing checks ----------
// Counting is the medic's own: watch his chest against the clock, then say how many. The lane then gives the true count.
function counter(L, { type, unit, word, view, hand, prep }) {
  let sec = null, t0 = null, res = null; const SECS = [15, 30, 60];
  const begin = async (n) => { sec = n; t0 = L.t; L.refresh(); await L.wait(n); res = L.act({ type, sec: n }); t0 = null; L.refresh(); L.sheet(`<form><p class="tl-q">${word} in ${n} seconds?</p><div class="tl-row"><input type="number" inputmode="numeric" min="0" max="250" data-f="n" aria-label="How many did you count" required><button class="primary" data-send="ok">Enter</button></div></form>`, { name: 'Your count' }); };
  return { view: typeof view === 'function' ? view() : view, how: () => (t0 != null ? `Counting… ${Math.min(sec, Math.floor(L.t - t0))} of ${sec} seconds` : res ? 'Enter what you counted.' : `Pick how long to count, then watch and count each ${unit}.`), async start() { await prep?.(); },
    chips: () => (res || t0 != null ? [] : SECS.map((s) => ({ id: String(s), label: `${s} seconds` }))), chip(id) { if (SECS.includes(+id) && t0 == null && !res) begin(+id).catch(() => {}); }, frame() { hand?.(); if (t0 != null) L.refresh(); }, end: 'Stop',
    form(d) { if (!res || d.n === '') return; const mine = +d.n, r = res; if (mine !== r.counted) L.tell('find', `You counted ${mine}. It was ${r.counted}.`); L.note(`${type === 'countBreaths' ? 'Breathing' : 'Pulse'}: ${r.value} a minute (${r.counted} in ${sec} seconds)`); L.done(); }, down: () => false };
}
const count = (L) => counter(L, { type: 'countBreaths', unit: 'breath', word: 'How many breaths', view: () => (L.flags.sitting ? 'sat' : L.flags.rolled ? 'back' : 'chest'), hand: () => { const q = L.parts.spot(L.flags.rolled ? ['torso', 'L', 0.55, 100] : ['torso', 'R', 0.42, 14]); lay(L, { ...q, turn: 0 }, 'flat', { quick: 14 }); } });
export { counter };

function listen(L) {
  const head = L.props.stethHead(), heard = new Set(L.kept?.heard); let side = null;
  const show = (q) => { L.med.to('r', q.point, q.normal, aim(L, q.point, q.normal), { how: 'pinch', quick: 28, press: -0.016 }); };
  const h = hold(L, { sec: () => 60 / rate(L), where: (p) => { const x = p.skin(); if (!x) return null; const w = L.him.where(x), b = p.hit(); if (!b || b.part !== 'torso' || b.high < 0.34) return null; const F = L.parts.frame(), l = w.point.clone().sub(F.hip).dot(F.left); if (Math.abs(l) < 0.022) return null; return { ...w, key: l > 0 ? 'L' : 'R' }; },
    touch: (q) => { side = q.key; show(q); const v = L.vitals(), snd = q.key === 'L' ? v.leftSounds : 'present'; L.steth({ level: snd === 'present' ? 0.42 * v.depth : snd === 'absent' ? 0 : 0.055 }); }, off: () => { side = null; L.steth(null); },
    full: (q) => { heard.add(q.key); const r = L.act({ type: 'listen', side: q.key }); L.note(`Breath sounds, ${q.key === 'L' ? 'left' : 'right'}: ${r.value}`); } });
  const spotFor = (s) => ({ key: s, ...L.him.where(L.him.pins['listen' + s]) });
  return { ...h, keep: () => ({ heard: [...heard] }), mark: () => { const s = ['L', 'R'].find((x) => !heard.has(x)); return s ? { at: spotFor(s).point, hold: true } : null; }, how: 'Press the stethoscope on one side of his chest through a full breath, then the other side, and compare.', view: L.flags.rolled ? 'back' : L.flags.sitting ? 'sat' : 'chest',
    async start() { if (!bareFront(L)) { L.tell('find', 'His armor and shirt are in the way. You need bare skin.'); L.done(); return; } if (L.flags.rolled) { await onBack(L); L.stage.goView('chest'); } L.med.hold('r', head, [0, 0.016, 0]); },
    frame() { h.frame(); if (!side) { const c = L.stage.camera, f = c.getWorldDirection(V3()); L.med.to('r', c.position.clone().addScaledVector(f, 0.50).addScaledVector(V3(1, 0, 0).applyQuaternion(c.quaternion), 0.19).addScaledVector(V3(0, 1, 0).applyQuaternion(c.quaternion), -0.12), UP, f.setY(0).normalize(), { how: 'pinch', quick: 10 }); } const p = head.getWorldPosition(V3()); L.props.stethTube(p, UP, L.stage.camera); },
    spots: () => [['L', 'Listen on his left'], ['R', 'Listen on his right']].map(([s, label]) => ({ label, run: () => h.press(spotFor(s)) })) };
}

// The oximeter goes on the first finger of his near hand and stays there.
const fingerOf = (L) => { const c = L.him.cas, a = c.jointWorld('index_02_l'), b = c.jointWorld('index_03_l'); return { point: b.clone().lerp(a, -0.35), along: b.clone().sub(a).normalize() }; };
function oxOn(L) {
  const o = L.props.oximeter(); let y = null; const fit = () => { const f = fingerOf(L), x = f.along.clone().negate(), z = x.clone().cross(UP).normalize(), u = z.clone().cross(x); o.removeFromParent(); L.med.drop('r'); o.position.copy(f.point); o.quaternion.setFromRotationMatrix(L.basis(x, u, z)); L.stage.scene.add(o); o.userData.stays = true; L.props.fix(o, 'index_02_l'); L.flags.ox = o; L.sound.click(); L.act({ type: 'oxOn' }); L.always(() => { if (L.flags.ox) o.userData.show(L.oxNow()); }); L.done(); };
  return { mark: () => ({ at: fingerOf(L).point, hold: true }), view: 'arm', how: 'Clip the oximeter on: press on his fingers and hold a moment.', async start() { L.him.pointing(true); if (L.flags.sitting) L.stage.goView('sat'); o.userData.show(null); L.med.hold('r', o, [0.012, 0, 0]); },
    ...hold(L, { sec: 0.7, where: (p) => { const x = p.hit(), f = L.stage.onScreen(fingerOf(L).point), b = L.stage.canvasBox(), on = f && Math.hypot(f.x + b.left - p.x, f.y + b.top - p.y) < 46; return on || (x && x.part === 'hand' && x.side === 'L') ? { key: 'hand' } : null; }, touch: () => { const f = fingerOf(L); L.med.to('r', f.point, UP, aim(L, f.point, UP), { how: 'pinch', quick: 22 }); }, full: fit }),
    spots: () => [{ label: 'Clip it on his finger', run: async () => { const f = fingerOf(L); L.med.to('r', f.point, UP, aim(L, f.point, UP), { how: 'pinch', quick: 12 }); await L.wait(0.9); fit(); } }] };
}
function oxRead(L) { let done = false, t = 0; const f = fingerOf(L).point, view = { eye: [f.x + 0.02, f.y + 0.34, f.z - 0.20], look: [f.x, f.y, f.z + 0.02], fov: 34 }; return { view, how: 'Read the number on the little screen.', down: () => false, frame(dt) { if (L.stage.moving()) return; t += dt; if (!done && t > 0.8 && L.oxNow() != null) { done = true; const r = L.act({ type: 'oxRead' }); L.note(`SpO2: ${r.value}%`); } } }; }

const care = (f) => f.approached, free = (f) => f.approached && !f.litter;
export default [
  { id: 'airway', tab: 'hands', label: 'Check his airway', when: care, make: airway },
  { id: 'count', tab: 'hands', label: 'Count his breathing', when: care, make: count },
  { id: 'rake', tab: 'hands', label: 'Feel for more wounds', when: care, bare: true, chest: true, make: rake },
  { id: 'check', tab: 'hands', label: 'Check seals and catheter', when: care, bare: true, chest: true, make: checkSeals },
  { id: 'burp', tab: 'hands', label: 'Burp a seal', when: care, bare: true, chest: true, make: burp },
  { id: 'sealOff', tab: 'hands', label: 'Take a seal off', when: care, bare: true, chest: true, make: sealOff },
  { id: 'open', tab: 'kit', label: 'Open armor and shirt', when: free, bare: true, make: openUp },
  { id: 'seal', tab: 'kit', label: 'Chest seal', when: care, bare: true, chest: true, make: seal },
  { id: 'listen', tab: 'kit', label: 'Stethoscope', when: care, bare: true, chest: true, make: listen },
  { id: 'oxOn', tab: 'kit', label: 'Oximeter', when: (f) => care(f) && !f.ox, bare: true, make: oxOn },
  { id: 'oxRead', tab: 'hands', label: 'Read the oximeter', when: (f) => care(f) && !!f.ox, bare: true, make: oxRead },
  { id: 'roll', tab: 'move', label: 'Roll him onto his side', when: (f) => free(f) && !f.rolled, bare: true, make: roll },
  { id: 'back', tab: 'move', label: 'Lay him on his back', when: (f) => free(f) && (f.rolled || f.sitting), make: lieBack },
  { id: 'sit', tab: 'move', label: 'Sit him up', when: (f) => free(f) && !f.sitting, make: sitUp },
  { id: 'comfort', tab: 'talk', label: 'Let him choose his position', when: free, make: comfort },
];
export { shown, onSide };
