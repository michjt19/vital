// ict/mh/scene.js — 3D scene for ICT 081-000-0125. Visual only: validators read state (index.js / steps.js), never meshes.
// The casualty is the shared rigged human. Clothing, wounds, blood, packing and bandages are patches projected onto its
// skin; tourniquet bands are rings fitted to the limb's real cross-section (the technique used by the tourniquet skill),
// with the shared windlass rod, clip and webbing from engine/devices.js.
import { THREE, V, canvasTex, rng } from '../../engine/render.js';
import { createCasualty } from '../../engine/casualty.js';
import { MAT, rbox, webbingMaterial, windlassRod, windlassClip, DEVICE_MODELS } from '../../engine/devices.js';
import * as AN from './anatomy.js';
import { VARIANTS, IN } from './config.js';
import { bleedFrac, tBleed } from './model.js';

const TAU = Math.PI * 2, UP = new THREE.Vector3(0, 1, 0);
export function createScene(R) {
  const root = new THREE.Group(); R.scene.add(root);
  const cas = createCasualty(R, { anchor: { bone: 'calf_r', x: 0.35, z: 0.12 } });
  const arm = cas.bones.upperarm_r, armBase = arm.quaternion.clone();
  let liftShown = -1;
  // Abduct the right arm in the horizontal plane (armpit variant). The collider is re-baked so hits match what is seen.
  function setLift(f) {
    if (f === liftShown) return; liftShown = f;
    cas.root.updateMatrixWorld(true);
    const qp = arm.parent.getWorldQuaternion(new THREE.Quaternion());
    const n = cas.jointWorld('neck_01'), s = cas.jointWorld('upperarm_r'), sign = -(Math.sign(s.z - n.z) || 1);
    const rw = new THREE.Quaternion().setFromAxisAngle(UP, sign * f * 1.25);
    arm.quaternion.copy(qp.clone().invert().multiply(rw).multiply(qp).multiply(armBase));
    cas.bakeCollider();
  }
  setLift(1); AN.calibrate(cas); const axilla = AN.AN.sites.V7;
  setLift(0); AN.calibrate(cas); AN.AN.sites.V7 = axilla; // armpit geometry is measured with the arm lifted
  const zs = (p) => (p[2] >= AN.AN.joints.neck_01[2] ? 1 : -1);

  // ---- materials ----
  const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.92, side: THREE.DoubleSide, ...o });
  const woundTex = canvasTex(128, 128, (g) => {
    const gr = g.createRadialGradient(64, 64, 4, 64, 64, 62);
    gr.addColorStop(0, 'rgba(30,0,2,1)'); gr.addColorStop(0.45, 'rgba(110,8,8,1)'); gr.addColorStop(0.75, 'rgba(150,30,25,0.75)'); gr.addColorStop(1, 'rgba(150,40,30,0)');
    g.clearRect(0, 0, 128, 128); g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  });
  const bloodTex = canvasTex(128, 128, (g) => {
    const rr = rng(7); g.clearRect(0, 0, 128, 128); g.fillStyle = 'rgba(92,4,8,0.9)';
    for (let i = 0; i < 22; i++) { const a = rr() * TAU, d = rr() * 34; g.beginPath(); g.arc(64 + Math.cos(a) * d, 64 + Math.sin(a) * d, 12 + rr() * 18, 0, TAU); g.fill(); }
  });
  const clothMat = std(0x5d6140), stainMat = std(0xffffff, { map: bloodTex, transparent: true, depthWrite: false });
  const woundMat = std(0xffffff, { map: woundTex, transparent: true, depthWrite: false, roughness: 0.4 });
  const bloodMat = std(0xffffff, { map: bloodTex, transparent: true, depthWrite: false, roughness: 0.15 });
  const gauzeMat = std(0xf0eadb), wrapMat = std(0xcbbd98), oliveMat = std(0x6f7a4c), tapeMat = std(0xe7e2d3);

  // A grid patch centred on a site frame and projected onto the skin along the site normal.
  function patch(f, w, h, off, mat, res = 14) {
    const g = new THREE.PlaneGeometry(1, 1, res, res), p = g.attributes.position.array;
    for (let i = 0; i < p.length; i += 3) {
      const o = AN.add(AN.add(f.pos, AN.scl(f.u, p[i] * w)), AN.scl(f.v, p[i + 1] * h));
      const hit = cas.probe(AN.add(o, AN.scl(f.n, 0.06)), AN.scl(f.n, -1));
      let q = o; if (hit && AN.dist(hit, o) < 0.075) q = hit;
      q = AN.add(q, AN.scl(f.n, off)); p[i] = q[0]; p[i + 1] = q[1]; p[i + 2] = q[2];
    }
    g.computeVertexNormals(); g.computeBoundingSphere();
    return new THREE.Mesh(g, mat);
  }
  // A ring fitted to the skin section at world x around (y, z), from x0 to x1.
  function sleeve(x0, x1, c0, c1, bones, off, mat, rings = 6, n = 48) {
    const pos = [], idx = [];
    for (let r = 0; r <= rings; r++) {
      const t = r / rings, x = x0 + (x1 - x0) * t, c = AN.lerp(c0, c1, t), sec = cas.section(x, c[1], c[2], n, bones);
      for (let k = 0; k <= n; k++) { const th = (k / n) * TAU, rad = sec[k % n] + off; pos.push(x, c[1] + rad * Math.cos(th), c[2] + rad * Math.sin(th)); }
    }
    for (let r = 0; r < rings; r++) for (let k = 0; k < n; k++) { const a = r * (n + 1) + k, b = a + n + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); g.computeBoundingSphere();
    const m = new THREE.Mesh(g, mat); m.castShadow = true; return m;
  }

  // ---- per-variant dressing of the scene (built when the variant changes) ----
  const dress = new THREE.Group(); root.add(dress);
  let built = null, parts = null;
  function build(variant) {
    built = variant;
    dress.traverse((o) => o.geometry?.dispose?.()); dress.clear();
    const f = AN.site(variant), big = variant === 'V6' || variant === 'V7' ? 0.14 : 0.22;
    parts = { f };
    if (f.limb) {
      const L = f.limb, a = AN.axisPoint(variant, Math.max(0.02, L.woundS - 0.17)), b = AN.axisPoint(variant, Math.min(L.len - 0.02, L.woundS + 0.1));
      parts.cloth = sleeve(a[0], b[0], a, b, L.bones, 0.006, clothMat, 10);
    } else parts.cloth = patch(f, big, big * 0.8, 0.007, clothMat);
    parts.stain = patch(f, 0.1, 0.09, 0.0105, stainMat);
    parts.wound = patch(f, 0.055, 0.04, 0.002, woundMat, 10);
    parts.active = new THREE.Mesh(new THREE.SphereGeometry(0.005, 12, 8), std(0xd01818, { roughness: 0.2 }));
    parts.active.position.set(...AN.add(f.active, AN.scl(f.n, 0.004)));
    parts.blood = patch(f, 0.13, 0.11, 0.0035, bloodMat);
    parts.mound = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), gauzeMat);
    parts.pad = patch(f, 0.11, 0.085, 0.02, wrapMat);
    parts.wrap = patch(f, 0.17, 0.13, 0.027, wrapMat);
    parts.hand = DEVICE_MODELS.palpate();
    parts.hand.position.set(...AN.add(f.pos, AN.scl(f.n, 0.055)));
    for (const k of ['cloth', 'stain', 'wound', 'active', 'blood', 'mound', 'pad', 'wrap', 'hand']) dress.add(parts[k]);
    parts.marks = {};
    const tube = (id, pts, r, mat) => {
      const path = pts.map((p) => { const h = cas.probe([p[0], 1.2, p[2]], [0, -1, 0]); return V([p[0], (h ? h[1] : p[1]) + r + 0.004, p[2]]); });
      const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(path), 40, r, 8), mat); m.visible = false; dress.add(m); parts.marks[id] = m;
    };
    const j = AN.AN.joints, mix = (a, b, n = 7) => Array.from({ length: n }, (_, i) => AN.lerp(a, b, i / (n - 1))), off = (p, x) => [p[0] + x, p[1], p[2]];
    if (variant === 'V6') {
      tube('V6-11', mix(f.pos, off(f.pos, 0.07), 4), 0.011, wrapMat); tube('V6-13', mix(f.pos, off(j.upperarm_r, 0.1)), 0.016, wrapMat);
      tube('V6-14', mix(off(j.neck_01, 0.02), off(j.upperarm_l, 0.08)), 0.016, wrapMat); tube('V6-16', mix(off(f.pos, 0.035), off(f.pos, 0.06), 3), 0.014, tapeMat);
      tube('V6-17', mix(off(j.upperarm_l, 0.17), off(j.upperarm_r, 0.17), 9), 0.02, oliveMat);
    }
    if (variant === 'V7') {
      tube('V7-12', mix(off(j.upperarm_r, -0.03), off(j.upperarm_r, 0.06), 4), 0.018, wrapMat); tube('V7-13', mix(off(j.upperarm_r, 0.04), off(j.upperarm_l, 0.04), 9), 0.016, wrapMat);
      tube('V7-15', mix(off(j.upperarm_l, 0.02), off(j.upperarm_l, 0.05), 3), 0.014, tapeMat); tube('V7-16', mix(off(j.upperarm_l, 0.17), off(j.upperarm_r, 0.17), 9), 0.02, oliveMat);
    }
    if (variant === 'V8') {
      parts.pdd = new THREE.Mesh(new THREE.SphereGeometry(0.028, 24, 16), MAT.polymer(0x8d949c)); parts.pdd.position.set(...AN.add(f.pos, AN.scl(f.n, 0.026))); dress.add(parts.pdd);
    }
  }

  // ---- tourniquets ----
  const webMat = webbingMaterial(), dark = MAT.polymer(0x17181b, { roughness: 0.5 });
  const labelCanvas = document.createElement('canvas'); labelCanvas.width = 256; labelCanvas.height = 160;
  const labelTex = new THREE.CanvasTexture(labelCanvas); labelTex.colorSpace = THREE.SRGBColorSpace;
  let labelText;
  const drawLabel = (txt) => {
    const g = labelCanvas.getContext('2d'); g.fillStyle = '#f1efe6'; g.fillRect(0, 0, 256, 160);
    g.strokeStyle = '#26221b'; g.lineWidth = 6; g.strokeRect(3, 3, 250, 154);
    g.fillStyle = '#26221b'; g.font = '700 34px system-ui, sans-serif'; g.fillText('TIME:', 16, 44);
    if (txt) { g.font = '700 66px system-ui, sans-serif'; g.fillText(txt, 24, 122); }
    labelTex.needsUpdate = true;
  };
  function makeTq() {
    const g = new THREE.Group(); g.visible = false; root.add(g);
    const top = new THREE.Group(); g.add(top);
    top.add(new THREE.Mesh(rbox(0.036, 0.007, 0.05, 0.003), dark));
    const rodG = new THREE.Group(); rodG.position.y = 0.012; top.add(rodG);
    const rod = windlassRod(0.11); rod.castShadow = true; rodG.add(rod);
    const wood = new THREE.Mesh(new THREE.CylinderGeometry(0.0062, 0.0062, 0.127, 12).rotateZ(Math.PI / 2), std(0x9b7a4b)); rodG.add(wood);
    const clip = new THREE.Mesh(windlassClip().geometry, dark); clip.position.set(0.05, 0.004, 0); top.add(clip);
    const strap = new THREE.Mesh(rbox(0.022, 0.003, 0.06, 0.001), MAT.rubber(0x2b2a26)); strap.position.set(0.05, 0.022, 0); top.add(strap);
    const ratchet = new THREE.Group(); top.add(ratchet);
    const rb = new THREE.Mesh(rbox(0.05, 0.016, 0.034, 0.004), dark); rb.position.y = 0.011; ratchet.add(rb);
    const lever = new THREE.Group(); lever.position.set(-0.02, 0.02, 0); ratchet.add(lever);
    const lb = new THREE.Mesh(rbox(0.062, 0.008, 0.026, 0.003), MAT.polymer(0xc9302c)); lb.position.x = 0.031; lever.add(lb);
    const label = new THREE.Mesh(new THREE.PlaneGeometry(0.036, 0.0225).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: labelTex, roughness: 0.8 })); top.add(label);
    const tail = new THREE.Mesh(rbox(0.034, 0.003, 0.11, 0.001), webMat); top.add(tail);
    return { g, top, rodG, rod, wood, clip, strap, ratchet, lever, label, tail, ring: null, key: '' };
  }
  const T1 = makeTq(), T2 = makeTq();
  function ringFor(s, sM) {
    if (VARIANTS[s.variant].kind === 'pdd') {
      const f = AN.site(s.variant), j = AN.AN.joints, x = f.pos[0], c = [x, (j.thigh_r[1] + j.thigh_l[1]) / 2, (j.thigh_r[2] + j.thigh_l[2]) / 2];
      return { x, c, top: AN.add(f.pos, [0, 0.058, 0]), mesh: () => sleeve(x - 0.019, x + 0.019, c, c, ['pelvis', 'thigh_l', 'thigh_r', 'spine_01'], 0.006, webMat, 2) };
    }
    const L = AN.limbOf(s.variant), sc = Math.min(L.len - 0.02, Math.max(0.02, sM)), c = AN.axisPoint(s.variant, sc), x = c[0];
    const hit = cas.probe([c[0], 1.2, c[2]], [0, -1, 0]) || [c[0], c[1] + 0.06, c[2]];
    return { x, c, top: [c[0], hit[1] + 0.009, c[2]], mesh: () => sleeve(x - 0.019, x + 0.019, AN.add(c, [-0.019, 0, 0]), AN.add(c, [0.019, 0, 0]), L.bones, 0.004, s.variant === 'V3' ? oliveMat : webMat, 2) };
  }
  function drawTq(T, s, d, second) {
    T.g.visible = !!d; if (!d) return;
    const k = `${s.variant}|${d.s.toFixed(4)}`;
    if (T.key !== k) {
      T.key = k; if (T.ring) { T.g.remove(T.ring); T.ring.geometry.dispose(); }
      const r = ringFor(s, d.s); T.ring = r.mesh(); T.g.add(T.ring); T.top.position.set(...r.top);
    }
    const dev = second ? (s.variant === 'V2' ? 'windlass' : VARIANTS[s.variant].dev) : VARIANTS[s.variant].dev, rat = dev === 'ratchet';
    T.ratchet.visible = rat; T.lever.rotation.z = 0.25 + (d.clicks % 2) * 0.5;
    T.rodG.visible = !rat; T.rod.visible = dev === 'windlass'; T.wood.visible = dev === 'improvised'; T.clip.visible = dev === 'windlass';
    T.rodG.rotation.y = d.locked ? 0 : (d.turns || 0) * TAU + Math.PI / 2;
    T.strap.visible = !!d.strap && dev === 'windlass';
    T.tail.visible = !d.locked && d.tension < 0.98;
    T.tail.position.set(0, -0.004, 0.055 + 0.045 * d.tension);
    T.label.visible = !second && dev !== 'improvised'; T.label.position.set(-0.042, rat ? 0.008 : 0.006, 0);
  }

  // Attached practice card on the chest
  const card = DEVICE_MODELS.dd1380(); card.visible = false; root.add(card);
  { const j = AN.AN.joints, p = [j.upperarm_r[0] + 0.16, 0, j.neck_01[2]], h = cas.probe([p[0], 1.2, p[2]], [0, -1, 0]); card.position.set(p[0], (h ? h[1] : 0.22) + 0.02, p[2]); card.rotation.x = -1.2; }

  const dbg = new THREE.Group(); dbg.visible = false; root.add(dbg);
  const dbgSite = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), new THREE.MeshBasicMaterial({ color: 0xff4040, wireframe: true, transparent: true, opacity: 0.6 })); dbg.add(dbgSite);

  let curS = null;
  const sitePos = () => (curS ? AN.site(curS.variant).pos : AN.AN.sites.V1.pos);
  const az = () => (zs(sitePos()) > 0 ? 0.35 : Math.PI - 0.35);
  const PRESETS = {
    full: { t: () => [(AN.AN.joints.neck_01[0] + AN.AN.joints.foot_l[0]) / 2, 0.1, AN.AN.joints.neck_01[2]], land: [0.25, 1.0, 2.1], port: [1.2, 1.05, 2.5] },
    site: { t: () => sitePos(), get land() { return [az(), 1.0, 0.72]; }, get port() { return [az() + 0.7, 1.05, 0.95]; } },
    limb: { t: () => { const L = curS && AN.limbOf(curS.variant); return L ? AN.lerp(AN.site(curS.variant).pos, L.D, 0.6) : sitePos(); }, get land() { return [az(), 1.05, 1.45]; }, get port() { return [az() + 0.9, 1.1, 1.8]; } },
  };

  function sync(s, time) {
    curS = s;
    if (!s) { dress.visible = false; T1.g.visible = T2.g.visible = card.visible = false; setLift(0); return; }
    setLift(s.variant === 'V7' ? Math.round(s.armLift * 40) / 40 : 0);
    if (built !== s.variant) { build(s.variant); T1.key = T2.key = ''; }
    dress.visible = true;
    const bf = bleedFrac(s, AN), open = s.exposed, v = VARIANTS[s.variant], p = parts;
    const h = Math.max(s.pack?.heightIn || 0, s.xstat?.heightIn || 0) * IN, packed = !!(s.pack || (s.xstat && h > 0));
    p.cloth.visible = !open && !s.tq;
    p.stain.visible = !open && !s.tq;
    const hidden = s.variant === 'V7' && s.armLift < 0.5;
    if (hidden) { p.cloth.visible = p.stain.visible = false; }
    p.wound.visible = (open || !!s.tq) && !hidden;
    p.active.visible = p.wound.visible && !packed && bf > 0;
    p.active.scale.setScalar(1 + bf * 0.6 * Math.max(0, Math.sin(time * 7)));
    p.blood.visible = p.wound.visible && bf > 0 && !s.wrap?.done;
    bloodMat.opacity = Math.min(1, 0.35 + bf * 0.65);
    p.mound.visible = h > 0.002 && !s.wrap?.done && !s.pad;
    if (p.mound.visible) { p.mound.scale.set(0.028, Math.max(0.004, h / 2 + 0.004), 0.028); p.mound.position.set(...AN.add(p.f.pos, AN.scl(p.f.n, h / 2))); p.mound.quaternion.setFromUnitVectors(UP, V(p.f.n)); }
    p.pad.visible = !!s.pad;
    p.wrap.visible = !!(s.wrap && s.wrap.turns >= 1);
    p.hand.visible = !!(s.pressing || (s.bridged && !s.tq && !s.pack && !s.xstat));
    for (const [id, m] of Object.entries(p.marks)) m.visible = !!(s.done[id] || s.completedMarks?.[id]);
    if (p.pdd) p.pdd.visible = !!s.pdd && !s.tq;
    drawTq(T1, s, s.tq, false); drawTq(T2, s, s.tq2, true);
    if (labelText !== s.timeMarked) { labelText = s.timeMarked; drawLabel(labelText); }
    card.visible = !!s.attached;
    dbgSite.position.set(...p.f.pos); dbgSite.scale.setScalar(0.035);
    void v;
  }

  const rodHandles = (T, d, key, out) => {
    T.g.updateMatrixWorld(true);
    const c = T.rodG.getWorldPosition(new THREE.Vector3()), a = T.rodG.rotation.y, len = 0.055;
    const off = [Math.cos(a) * len, 0, -Math.sin(a) * len];
    out[key] = [[c.x + off[0], c.y, c.z + off[2]], [c.x - off[0], c.y, c.z - off[2]]]; out[key + 'Center'] = [c.x, c.y, c.z];
  };
  function H(s) {
    const out = {}; if (!s) return out;
    if (s.variant === 'V7') out.armLift = cas.jointWorld('hand_r').toArray();
    const f = AN.site(s.variant);
    out.wound = f.pos; out.active = f.active;
    out.wrapTail = AN.add(f.pos, AN.scl(f.n, 0.085));
    if (s.tq) {
      T1.g.updateMatrixWorld(true);
      const t = T1.top.position;
      out.band = [t.x, t.y + 0.012, t.z];
      out.tail = T1.top.localToWorld(T1.tail.position.clone().add(new THREE.Vector3(0, 0, 0.055))).toArray();
      rodHandles(T1, s.tq, 'rod', out);
      out.lever = T1.lever.localToWorld(new THREE.Vector3(0.06, 0, 0)).toArray();
      if (T1.label.visible) out.label = T1.label.getWorldPosition(new THREE.Vector3()).toArray();
    }
    if (s.tq2) rodHandles(T2, s.tq2, 'rod2', out);
    return out;
  }

  return {
    root, presets: PRESETS, HANDLE_KEYS: ['armLift', 'band', 'tail', 'rod', 'rod2', 'lever', 'wrapTail', 'label', 'active'],
    reset(S) { curS = S; built = null; },
    sync(api, t) { sync(api.S, t); },
    handles: (S) => H(S),
    resolveDrop(api, sx, sy) {
      const S = api.S, h = H(S), tol = api.T, hit = cas.hit(sx, sy);
      if (h.label && api.step?.tools?.includes('marker') && R.screenDist(h.label, sx, sy) <= tol.hitPx) return { target: 'body', label: true, part: 'device', point: h.label, near: true };
      if (hit) return { target: 'body', point: hit.point, part: hit.part, bone: hit.bone, side: hit.side };
      if (R.screenDist(h.wound, sx, sy) <= tol.snapPx) return { target: 'body', point: h.wound, part: 'wound', near: true };
      return { target: 'none' };
    },
    tapHit(api, sx, sy) { const h = cas.hit(sx, sy); return h ? { point: h.point, part: h.part } : null; },
    step(dt, api) { const S = api?.S; cas.animate(dt, { rate: S && S.profile === 'B' ? 26 : 20, depth: 0.9 }); },
    dispose() { cas.dispose(); },
    targets(api, st, Hh, pulse) {
      const S = api.S, tol = api.T, out = [], c = '#f2c14e';
      if (st.tools?.some((t) => ['gauze', 'xstat'].includes(t))) out.push([Hh.active, 16 * pulse, c, 'SOURCE']);
      else if (st.tools?.some((t) => ['bandage', 'pdd'].includes(t)) && /V4-11|V5-11|CV-07|V8-11/.test(st.id)) out.push([Hh.wound, tol.hitPx * 0.7 * pulse, c, 'WOUND']);
      if (st.id === 'H-03' && S.hintUsed['H-03']) out.push([Hh.wound, tol.hitPx * pulse, c]);
      return out;
    },
    debugTargets(api) { return api.S ? [[AN.site(api.S.variant).pos, 8, '#ff4040', 'wound']] : []; },
    setDebug(v) { dbg.visible = v; },
    casualty: cas,
  };
}
