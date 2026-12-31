// casebelly.js — the belly check of a sick-call patient (casescene.js, spec.site 'belly'). She lies back on the table and sits up
// again; the belly has four areas, named by the PATIENT'S right and left, checked over the shirt. Also the examiner's hand, the marks on
// the areas already checked, the stethoscope, and the warm compress. Visual and hit-testing only; no grading happens here.
import { THREE } from './render.js';
import { reduced } from './motion.js';
import { swing } from './rigpose.js';
import { localSkin } from './skinsheet.js';
import { rescuerHand, poseHandOnSkin } from './hands.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const AREAS = ['ru', 'lu', 'rl', 'll'], NAMES = { ru: 'Right upper', lu: 'Left upper', rl: 'Right lower', ll: 'Left lower' };
// The belly, in metres from the umbilicus: up toward the ribs, down, and to each side. Anything outside is not belly.
const UP = 0.12, DOWN = 0.1, SIDE = 0.13;
const GUIDE = 0.23; // width of the drawn guide: a little inside the edges, where her side curves away
const TRUNK = ['pelvis', 'spine_01', 'spine_02', 'spine_03'];
const SHIRT = 0.014; // how far the loose PT shirt stands off the skin
const MOVE_S = 0.9, PRESS_S = 1.4; // seconds to lie back or sit up, and for the hand to press; display only, never graded
const LEG_REST = 0.72, KNEE_UP = 0.2; // length of the pull-out leg rest (m); how far the thighs slope up to the knee roll (sine)

// onSettled = called each time she has stopped moving. check: false = only the lying down is wanted, no belly check.
export function createBelly(cas, { seat, front, check = true, onSettled = () => {} }) {
  const navelAt = () => V(...cas.fromCollider(cas.meta.landmarks.umbilicus));
  const facing = (x, y, z) => V(x, y, z).applyQuaternion(cas.root.quaternion); // x = her left, y = toward her head, z = out of her front
  const group = new THREE.Group(), table = new THREE.Group(), bones = Object.entries(cas.bones);
  let state = 'sitting', move = null, gone = false, marked = [], pressing = null, warm = false, navelLying = null;

  // ---------- the two postures ----------
  const snap = () => ({ pos: cas.root.position.clone(), q: cas.root.quaternion.clone(), bones: bones.map(([, b]) => b.quaternion.clone()) });
  const set = (s) => { cas.root.position.copy(s.pos); cas.root.quaternion.copy(s.q); bones.forEach(([, b], i) => b.quaternion.copy(s.bones[i])); cas.root.updateMatrixWorld(true); };
  const at = { sitting: snap(), lying: null };
  const lowest = (re) => { let y = Infinity; cas.dominantBones.forEach((b, i) => { if (re.test(cas.meta.bones[b].name)) y = Math.min(y, cas.fromCollider(i)[1]); }); return y; };

  // Boots are made once, on the seated patient. Ankles do not bend here, so each boot simply travels with its lower leg.
  const boots = [];
  const carry = () => { cas.root.updateMatrixWorld(true); boots.forEach((b) => b.group.matrix.multiplyMatrices(b.calf.matrixWorld, b.seated)); };
  const heel = (b) => { let y = Infinity; const p = V(0, 0, 0); b.group.updateMatrixWorld(true); b.group.children.forEach((o) => { const a = o.geometry.getAttribute('position'); for (let i = 0; i < a.count; i += 3) y = Math.min(y, p.fromBufferAttribute(a, i).applyMatrix4(o.matrixWorld).y); }); return y; };

  function layDown() {
    cas.applyPose('supine'); cas.root.quaternion.setFromAxisAngle(V(1, 0, 0), -Math.PI / 2); cas.root.position.set(0, 0, 0);
    const hip = cas.jointWorld('pelvis'); cas.root.position.set(-hip.x, 0, -hip.z); cas.bakeCollider();
    cas.root.position.y = seat - 0.004 - lowest(/^(pelvis|spine_0\d|head|neck_01)$/); cas.root.updateMatrixWorld(true);
    ['l', 'r'].forEach((s) => {
      const side = s === 'l' ? 1 : -1, sh = cas.jointWorld(`upperarm_${s}`), arm = sh.distanceTo(cas.jointWorld(`lowerarm_${s}`)), fore = cas.jointWorld(`lowerarm_${s}`).distanceTo(cas.jointWorld(`hand_${s}`));
      // Arms relaxed beside her: elbows and wrists just above the table.
      const drop = (from, to, len) => (to - from) / len;
      swing(cas, `upperarm_${s}`, `lowerarm_${s}`, V(side * 0.24, drop(sh.y, seat + 0.05, arm), 0.95));
      swing(cas, `lowerarm_${s}`, `hand_${s}`, V(side * 0.02, drop(cas.jointWorld(`lowerarm_${s}`).y, seat + 0.045, fore), 0.98));
      // Knees slightly bent over a roll. The lower leg slopes down until the heel of the boot rests on the leg rest.
      swing(cas, `thigh_${s}`, `calf_${s}`, V(side * 0.03, KNEE_UP, 0.98));
      const boot = boots.find((b) => b.side === s); let lo = -0.1, hi = 0.6;
      for (let i = 0; i < 9; i++) { const m = (lo + hi) / 2; swing(cas, `calf_${s}`, `foot_${s}`, V(side * 0.03, -m, Math.sqrt(1 - m * m))); carry(); if (heel(boot) > seat + 0.002) lo = m; else hi = m; }
    });
  }

  // The leg rest slides out of the table as her legs come up, with a roll under the knees.
  const vinyl = new THREE.MeshStandardMaterial({ color: 0x6f8a86, roughness: 0.55 }), paper = new THREE.MeshStandardMaterial({ color: 0xf4f2ec, roughness: 0.95 });
  const rest = new THREE.Group(), slab = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.05, LEG_REST), vinyl), cover = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.004, LEG_REST), paper), roll = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.5, 40).rotateZ(Math.PI / 2), vinyl);
  slab.position.set(0, seat - 0.026, 0); cover.position.set(0, seat + 0.001, 0); [slab, cover, roll].forEach((o) => { o.castShadow = o.receiveShadow = true; });
  rest.add(slab, cover); table.add(rest, roll);
  function furniture(k) { // k: 0 sitting, 1 lying
    const out = THREE.MathUtils.smoothstep(k, 0.72, 1); rest.visible = roll.visible = out > 0;
    rest.position.z = front - LEG_REST / 2 + LEG_REST * out; roll.position.y = seat - 0.12 * (1 - out) + roll.userData.y; }

  function wear(pair) {
    ['l', 'r'].forEach((side, i) => { const calf = cas.bones[`calf_${side}`]; cas.root.updateMatrixWorld(true); pair[i].matrixAutoUpdate = false; boots.push({ side, calf, group: pair[i], seated: calf.matrixWorld.clone().invert() }); });
    layDown(); cas.bakeCollider(); at.lying = snap(); navelLying = navelAt();
    const knee = cas.jointWorld('calf_l'), under = Math.min(...['l', 'r'].map((s) => { let y = Infinity; cas.dominantBones.forEach((b, i) => { if (!new RegExp(`^(thigh|calf)_${s}$`).test(cas.meta.bones[b].name)) return; const p = cas.fromCollider(i); if (Math.abs(p[2] - knee.z) < 0.03) y = Math.min(y, p[1]); }); return y; }));
    const r = Math.max(0.02, (under - seat) / 2); roll.scale.set(1, r, r); roll.userData.y = r; roll.position.z = knee.z;
    set(at.sitting); carry(); cas.bakeCollider(); furniture(0);
  }

  const settled = () => { carry(); cas.bakeCollider(); furniture(state === 'lying' ? 1 : 0); show(); onSettled(); };
  function to(name, now) {
    state = name; pressing = null; hands.forEach((h) => { h.visible = false; });
    if (now || reduced()) { move = null; set(at[name]); return settled(); }
    const from = snap(), goal = at[name], t0 = performance.now(), mine = {}; move = mine; show();
    const frame = () => {
      if (gone || move !== mine) return;
      const t = Math.min(1, (performance.now() - t0) / (MOVE_S * 1000)), e = t * t * (3 - 2 * t);
      cas.root.position.lerpVectors(from.pos, goal.pos, e); cas.root.quaternion.slerpQuaternions(from.q, goal.q, e); bones.forEach(([, b], i) => b.quaternion.slerpQuaternions(from.bones[i], goal.bones[i], e));
      carry(); furniture(name === 'lying' ? e : 1 - e);
      if (t < 1) return requestAnimationFrame(frame);
      move = null; set(goal); settled();
    };
    requestAnimationFrame(frame);
  }

  // ---------- the four areas ----------
  function areaAt(p, bone) {
    if (!TRUNK.includes(bone)) return null;
    const d = p.clone().sub(navelAt()), x = d.dot(facing(1, 0, 0)), y = d.dot(facing(0, 1, 0));
    if (y > UP || y < -DOWN || Math.abs(x) > SIDE || d.dot(facing(0, 0, 1)) < -0.08) return null;
    return (x < 0 ? 'r' : 'l') + (y > 0 ? 'u' : 'l');
  }
  // The skin at the middle of an area, or at the umbilicus.
  function spot(name) {
    const navel = navelAt(); if (!AREAS.includes(name)) return navel;
    const p = navel.clone().add(facing(name[0] === 'l' ? 0.06 : -0.06, name[1] === 'u' ? 0.055 : -0.05, 0)), out = facing(0, 0, 1), h = cas.probeN(p.clone().addScaledVector(out, 0.2).toArray(), out.clone().negate().toArray(), TRUNK);
    return h ? V(...h.point) : p;
  }
  // Names and ticks, drawn to read upright from the examiner's side (her right).
  const W = 520, H = Math.round((W * (UP + DOWN)) / GUIDE), cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  function draw() {
    const g = cv.getContext('2d'), split = (H * UP) / (UP + DOWN); g.clearRect(0, 0, W, H);
    AREAS.forEach((a) => {
      const x = a[0] === 'r' ? 0 : W / 2, y = a[1] === 'u' ? 0 : split, h = a[1] === 'u' ? split : H - split, done = marked.includes(a);
      g.beginPath(); g.roundRect(x + 8, y + 8, W / 2 - 16, h - 16, 26); g.fillStyle = done ? 'rgba(47,127,134,0.6)' : 'rgba(255,255,255,0.12)'; g.fill(); g.lineWidth = 4; g.strokeStyle = 'rgba(255,255,255,0.9)'; g.stroke();
      g.save(); g.translate(x + W / 4, y + h / 2); g.rotate(Math.PI / 2); g.fillStyle = g.strokeStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '600 34px Inter, sans-serif';
      const [one, two] = NAMES[a].split(' '); g.fillText(one, 0, done ? -48 : -20); g.fillText(two, 0, done ? -10 : 20);
      if (done) { g.lineWidth = 11; g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.moveTo(-24, 46); g.lineTo(-6, 64); g.lineTo(28, 26); g.stroke(); }
      g.restore();
    });
    tex.needsUpdate = true;
  }
  let guide = null; const packs = {};
  // Something laid over her belly, w x h metres, centred `up` from the umbilicus: her outline, smoothed the way cloth bridges a dip
  // and hangs at the sides, raised by lift(s, t) (s, t: -1..1 across it). Fitted once per posture, the first time it is needed.
  function drape({ up, w, h, lift, material }) {
    const N = 28, n1 = N + 1, c = navelAt().add(facing(0, up, 0)), left = facing(1, 0, 0), head = facing(0, 1, 0), out = facing(0, 0, 1), skin = localSkin(cas, TRUNK, c, out, 0.24);
    const at = (i, j) => c.clone().addScaledVector(left, ((i / N - 0.5) * w)).addScaledVector(head, ((j / N - 0.5) * h));
    let z = Array.from({ length: n1 * n1 }, (_, k) => { const p = at(k % n1, Math.floor(k / n1)), q = skin.drop(p); return q ? q.sub(p).dot(out) : NaN; }); skin.dispose();
    const low = Math.min(...z.filter(Number.isFinite)); z = z.map((v) => (Number.isFinite(v) ? v : low));
    for (let pass = 0; pass < 10; pass++) z = z.map((v, k) => { const i = k % n1, j = Math.floor(k / n1); let a = 0, m = 0; [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([x, y]) => { if (i + x >= 0 && i + x <= N && j + y >= 0 && j + y <= N) { a += z[(j + y) * n1 + i + x]; m++; } }); return Math.max(a / m, pass < 5 ? v - 0.002 : -Infinity); });
    const pos = [], uv = [], idx = [];
    for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
      pos.push(...at(i, j).addScaledVector(out, z[j * n1 + i] + lift((i / N) * 2 - 1, (j / N) * 2 - 1)).toArray()); uv.push(i / N, j / N);
      if (i < N && j < N) { const a = j * n1 + i; idx.push(a, a + 1, a + n1, a + 1, a + n1 + 1, a + n1); }
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
    const o = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, ...material })); group.add(o); return o;
  }
  function show() {
    if (!check) return;
    showScope();
    const lying = state === 'lying' && !move;
    if (lying && !guide) { draw(); guide = drape({ up: (UP - DOWN) / 2, w: GUIDE, h: UP + DOWN, lift: () => SHIRT + 0.004, material: { map: tex, transparent: true, depthTest: false, depthWrite: false, roughness: 1 } }); guide.renderOrder = 5; }
    if (guide) guide.visible = lying;
    if (warm && !move && !packs[state]) { const round = (s, t) => 1 - THREE.MathUtils.smoothstep(Math.max(Math.abs(s), Math.abs(t)), 0.8, 1), soft = { color: 0xdfe7ea, roughness: 0.95 };
      packs[state] = drape({ up: -0.02, w: 0.2, h: 0.13, lift: (s, t) => SHIRT - 0.004 + 0.02 * round(s, t), material: soft }); packs[state].castShadow = packs[state].receiveShadow = true; }
    Object.entries(packs).forEach(([k, o]) => { o.visible = warm && !move && k === state; });
  }

  // ---------- the examiner's hand ----------
  const hands = [];
  function press(name, gloved) {
    if (state !== 'lying' || move) return;
    let hand = hands.find((h) => h.userData.gloved === !!gloved);
    if (!hand) { hand = rescuerHand({ side: 'r', pose: 'flat', ...(gloved ? {} : { mat: new THREE.MeshStandardMaterial({ color: 0xc08f72, roughness: 0.6, side: THREE.DoubleSide }) }) }); hand.material.transparent = true; hand.renderOrder = 6; hand.userData.gloved = !!gloved; hands.push(hand); group.add(hand); }
    hands.forEach((h) => { h.visible = h === hand; });
    const p = spot(name), out = facing(0, 0, 1), along = facing(1, 0.18, 0).toArray(), t0 = performance.now(), mine = {}; pressing = mine;
    const frame = () => {
      if (gone || pressing !== mine) return;
      const t = (performance.now() - t0) / (PRESS_S * 1000); if (t >= 1) { hand.visible = false; pressing = null; return; }
      const down = reduced() ? 1 : Math.sin(Math.min(1, t * 1.15) * Math.PI); // comes down, presses in a little, and lifts off; with reduced motion it only rests there
      poseHandOnSkin(hand, p.toArray(), out.toArray(), along, 16, SHIRT + 0.05 - 0.062 * down); requestAnimationFrame(frame);
    };
    frame();
  }

  // ---------- the stethoscope: its chest piece resting at the middle of the belly, the tubing leading off to the examiner ----------
  let scope = null, listening = false;
  function showScope() {
    const on = listening && state === 'lying' && !move;
    if (on && !scope) {
      const c = spot('navel'), out = facing(0, 0, 1), at = (x, y, z) => c.clone().add(facing(x, y, 0)).addScaledVector(out, SHIRT + z), m = (color, o) => new THREE.MeshStandardMaterial({ color, roughness: 0.35, transparent: true, ...o }), turn = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), out);
      const disc = (r, h, z, mm) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 40), mm); o.position.copy(at(0, 0, z)); o.quaternion.copy(turn); return o; };
      const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([at(-0.018, 0, 0.012), at(-0.07, 0.008, 0.03), at(-0.2, -0.01, 0.07), at(-0.45, -0.04, 0.14), at(-0.95, -0.1, 0.24)]), 60, 0.0042, 12), m(0x2b3336, { roughness: 0.6 }));
      scope = new THREE.Group(); scope.add(disc(0.022, 0.008, 0.006, m(0xc3c9cc, { metalness: 0.6 })), disc(0.012, 0.01, 0.014, m(0xc3c9cc, { metalness: 0.6 })), tube); scope.children.forEach((o) => { o.renderOrder = 6; o.castShadow = true; }); group.add(scope);
    }
    if (scope) scope.visible = on;
  }

  return {
    group, table, areas: AREAS, wear, to, areaAt, spot, press,
    posture: () => state, moving: () => !!move,
    mark(list) { if (list.join() === marked.join()) return; marked = [...list]; draw(); },
    compress(on) { if (warm !== on) { warm = on; show(); } },
    listen(on) { listening = on; showScope(); },
    // Camera: from her right side, looking down at the belly. Never along the legs.
    view: (aim) => ({ t: aim(navelLying.clone().add(V(0, -0.05, -0.08)), -1.25, 0.24), land: [-1.25, 1, 1.6], port: [-1.25, 1.05, 1.75] }),
    dispose() { gone = true; tex.dispose(); }, // the meshes go with the scene; the hand's shape is shared (hands.js)
  };
}
