// ict/nd/scene.js — 3D scene for needle chest decompression. Visual only: every GO/NO-GO decision is made from state
// in config.js validators; meshes here never feed back into validation.
import { THREE, V, canvasTex } from '../../engine/render.js';
import { createCasualty } from '../../engine/casualty.js';
import { MAT, rbox, sharpsContainer, createSettler, DEVICE_MODELS } from '../../engine/devices.js';
import { CONFIG, A } from './config.js';
import * as N from './anatomy.js';

const TAU = Math.PI * 2;
export function createScene(R) {
  const settle = createSettler(), root = new THREE.Group(); R.scene.add(root);
  const cas = createCasualty(R, { anchor: { bone: 'spine_03', x: -0.3, z: 0 }, shirt: false });
  const AN = N.calibrate(cas), U = cas.uniforms;
  U.uWound.value.set(...AN.wound); U.uWoundOn.value = 0; U.uBlood.value = 0; // wound is under the occlusive seal: not drawn
  U.uNipR.value.set(...AN.nipple); U.uNipL.value.set(AN.nipple[0], AN.nipple[1], 2 * AN.midZ - AN.nipple[2]); U.uNipOn.value = 1;
  const shR = cas.jointWorld('upperarm_r');

  // Sharps container beside the right shoulder/head.
  const sharps = sharpsContainer(); sharps.position.set(shR.x - 0.2, 0, shR.z + 0.24); sharps.rotation.y = -0.4; root.add(sharps);
  const SHARPS_OPEN = [sharps.position.x, 0.17, sharps.position.z];

  // ---------- vented chest seal on the entry wound (hinged at the edge opposite the tab) ----------
  const n0 = V(AN.woundNormal).normalize(), tabDir = V([0.55, 0, 0.83]).projectOnPlane(n0).normalize(), SEAL_R = 0.058;
  const sealFrame = new THREE.Group(); sealFrame.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(tabDir, n0, tabDir.clone().cross(n0).negate()));
  sealFrame.position.copy(V(AN.wound)).add(n0.clone().multiplyScalar(0.0015)).add(tabDir.clone().multiplyScalar(-SEAL_R)); root.add(sealFrame);
  const sealPivot = new THREE.Group(); sealFrame.add(sealPivot);
  const sealTex = canvasTex(256, 256, (g) => { g.clearRect(0, 0, 256, 256); g.fillStyle = 'rgba(235,240,244,0.92)'; g.beginPath(); g.arc(128, 128, 126, 0, TAU); g.fill(); g.strokeStyle = '#8aa2b2'; g.lineWidth = 6; g.beginPath(); g.arc(128, 128, 112, 0, TAU); g.stroke(); g.fillStyle = '#5c7d93'; g.font = '600 22px system-ui,sans-serif'; g.textAlign = 'center'; g.fillText('VENTED', 128, 196); });
  const seal = new THREE.Mesh(new THREE.CircleGeometry(SEAL_R, 48), new THREE.MeshStandardMaterial({ map: sealTex, transparent: true, roughness: 0.35, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 }));
  seal.rotation.x = -Math.PI / 2; seal.position.x = SEAL_R; sealPivot.add(seal);
  const valve = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.013, 0.006, 24), MAT.polymer(0x2d3136)); valve.position.set(SEAL_R, 0.003, 0); sealPivot.add(valve);
  const tab = new THREE.Mesh(rbox(0.022, 0.0015, 0.018, 0.0007), MAT.polymer(0xc9302c)); tab.position.set(SEAL_R * 2 + 0.006, 0.0008, 0); sealPivot.add(tab);
  const sealTabWorld = () => tab.getWorldPosition(new THREE.Vector3()).toArray();

  // ---------- needle/catheter unit (local +y = outward along the insertion axis; catheter hub base at y = 0) ----------
  const unit = new THREE.Group(); root.add(unit);
  const sheath = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 16), new THREE.MeshPhysicalMaterial({ color: 0xf3f6f8, roughness: 0.25, transparent: true, opacity: 0.8, clearcoat: 0.6 })); unit.add(sheath);
  const hubMat = MAT.polymer(0xe07a2a, { roughness: 0.4 });
  const hub = new THREE.Mesh(new THREE.LatheGeometry([[0.0022, 0], [0.0052, 0], [0.0056, 0.002], [0.0047, 0.004], [0.0052, 0.007], [0.0044, 0.012], [0.0024, 0.012]].map(([r, y]) => new THREE.Vector2(r, y)), 24), hubMat); unit.add(hub);
  const wing = new THREE.Mesh(rbox(0.022, 0.0016, 0.007, 0.0006), hubMat); wing.position.y = 0.0012; unit.add(wing);
  const needle = new THREE.Group(); unit.add(needle); // withdrawn as one piece
  const steel = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 12), MAT.steel()); needle.add(steel);
  const cap = new THREE.Mesh(new THREE.LatheGeometry([[0.0018, 0.012], [0.0042, 0.012], [0.0046, 0.016], [0.0046, 0.036], [0.0036, 0.039], [0.0018, 0.039]].map(([r, y]) => new THREE.Vector2(r, y)), 20), MAT.clear({ opacity: 0.55, color: 0xdfe9ee })); needle.add(cap);
  const carried = new THREE.Group(); root.add(carried); // needle in hand on its way to sharps
  const cSteel = new THREE.Mesh(new THREE.CylinderGeometry(0.0011, 0.0011, 0.088, 10), MAT.steel()); cSteel.position.y = -0.044; carried.add(cSteel);
  const cCap = cap.clone(); cCap.position.y = -0.012; carried.add(cCap);
  // Tape strips (placed component; persists)
  const tapeMat = new THREE.MeshStandardMaterial({ color: 0xece7da, roughness: 0.9, map: canvasTex(64, 16, (g) => { g.fillStyle = '#ece7da'; g.fillRect(0, 0, 64, 16); g.fillStyle = 'rgba(0,0,0,.06)'; for (let x = 0; x < 64; x += 3) g.fillRect(x, 0, 1, 16); }) });
  const tape = new THREE.Group(); root.add(tape);
  [0.5, -0.5].forEach((k) => { const t = new THREE.Mesh(rbox(0.05, 0.0008, 0.012, 0.0003), tapeMat); t.rotation.y = k; tape.add(t); });

  // ---------- particles: hiss of escaping air ----------
  const NP = 60, pGeo = new THREE.BufferGeometry(), pPos = new Float32Array(NP * 3), pVel = new Float32Array(NP * 3), pLife = new Float32Array(NP);
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  const puffs = new THREE.Points(pGeo, new THREE.PointsMaterial({ color: 0xeef4f8, size: 0.004, transparent: true, opacity: 0.7, depthWrite: false })); puffs.frustumCulled = false; root.add(puffs);
  let emitAt = null, emitDir = null, emitLeft = 0, pi = 0;
  const emit = (p, d, secs) => { emitAt = p; emitDir = d; emitLeft = secs; };

  // ---------- guides (instructional) and debug markers ----------
  const ring = (r, c) => { const m = new THREE.Mesh(new THREE.RingGeometry(r * 0.82, r, 40), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthTest: false })); m.renderOrder = 5; return m; };
  const guide = new THREE.Mesh(new THREE.CylinderGeometry(0.0016, 0.0016, 0.12, 8), new THREE.MeshBasicMaterial({ color: 0x8fd18b, transparent: true, opacity: 0.5, depthTest: false })); guide.renderOrder = 6; root.add(guide);
  const dbg = new THREE.Group(); dbg.visible = false; root.add(dbg);
  const dSites = Object.entries(AN.sites).map(([k, s]) => { const m = ring(1, 0xff4040); m.position.copy(V(s.pos)).add(V(s.normal).multiplyScalar(0.002)); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), V(s.normal)); dbg.add(m); return m; });
  const nippleLine = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.0008, 0.0012), new THREE.MeshBasicMaterial({ color: 0xffb020, depthTest: false })); nippleLine.position.set(AN.nipple[0] - 0.02, AN.nipple[1] + 0.03, AN.nipple[2]); nippleLine.renderOrder = 7; dbg.add(nippleLine);
  const heartMark = new THREE.Mesh(new THREE.SphereGeometry(0.012, 12, 8), new THREE.MeshBasicMaterial({ color: 0xff2060, wireframe: true, depthTest: false })); heartMark.position.set(...AN.heart); dbg.add(heartMark);

  // ---------- geometry helpers ----------
  const outward = (s) => N.scl(s.aimDir || N.scl(AN.sites[s.site || 'lat'].normal, -1), -1);
  function H(s) {
    if (!s) return {};
    const out = { sealTab: sealTabWorld(), sharps: SHARPS_OPEN, siteLat: AN.sites.lat.pos, siteAnt: AN.sites.ant.pos };
    if (s.seatPos) {
      const u = outward(s), L = A.needleLen(s), base = N.add(s.seatPos, N.scl(u, L * (1 - (s.depth || 0)))), at = (y) => N.add(base, N.scl(u, y));
      out.u = u; out.base = base; out.hub = at(0.006);
      out.needleTop = at(0.04 + (s.needlePull || 0) * 0.095); out.needleHub = at(0.012); out.needleCap = at(0.03 + (s.needlePull || 0) * 0.095);
      out.needleRest = at(0.03 + 0.11); out.needleCarry = s.needlePos || out.needleRest;
    }
    return out;
  }

  // ---------- presets ----------
  const site = (S) => (S && S.site ? AN.sites[S.site].pos : AN.sites.lat.pos);
  const chestT = () => N.add(N.scl(N.add(AN.sites.lat.pos, AN.sites.ant.pos), 0.5), [0.01, -0.02, -0.01]);
  const PRESETS = {
    full: { t: () => [shR.x + 0.25, 0.12, 0.02], land: [0.62, 0.82, 1.55], port: [0.9, 0.95, 1.9] },
    chest: { t: chestT, land: [0.55, 1.0, 0.62], port: [0.7, 1.05, 0.85] },
    site: { t: (S) => site(S), land: [0.5, 1.05, 0.36], port: [0.6, 1.1, 0.5] },
    aim: { t: (S) => N.add(site(S), [0, 0.03, 0]), land: [1.45, 0.42, 0.42], port: [1.4, 0.5, 0.55] },
    sharps: { t: () => [shR.x - 0.08, 0.1, shR.z + 0.1], land: [0.6, 0.95, 0.8], port: [0.9, 1.0, 1.1] },
  };

  // ---------- per-frame state → visuals ----------
  let lastDecomp = false, lastBurp = false;
  function sync(s, tol, mode, time) {
    // seal: lifted by the learner's peel, then lies flat again
    sealPivot.rotation.z = (s?.sealPeel || 0) * 0.75;
    if (s && s.sealBurped && !lastBurp) emit(sealTabWorld(), AN.woundNormal, 1.0); lastBurp = !!(s && s.sealBurped);
    U.uWetOn.value = s && s.prepped ? 1 : 0; if (s && s.prepPos) U.uWet.value.set(...s.prepPos);
    unit.visible = !!(s && s.needleOn);
    if (unit.visible) {
      const h = H(s), L = A.needleLen(s), nd = CONFIG.NEEDLES[s.device || 'n14'], r = nd.gauge === 10 ? 0.0017 : nd.gauge === 14 ? 0.00105 : 0.0006;
      unit.position.set(...h.base); unit.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), V(h.u)); settle(unit, h.u, 0.05);
      sheath.scale.set(r * 1.25, L, r * 1.25); sheath.position.y = -L / 2; hubMat.color.setHex(nd.hub);
      needle.visible = !s.needleOut; needle.position.y = (s.needlePull || 0) * 0.095;
      steel.scale.set(r * 0.85, L + 0.034, r * 0.85); steel.position.y = -(L + 0.006) / 2 + 0.017;
    }
    carried.visible = !!(s && s.needleOut && !s.needleDisposed);
    if (carried.visible) { const h = H(s); carried.position.set(...h.needleCarry); carried.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), V(h.u)); }
    tape.visible = !!(s && s.secured);
    if (tape.visible) { const n = AN.sites[s.site].normal; tape.position.set(...N.add(s.seatPos, N.scl(n, 0.001))); tape.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), V(n)); settle(tape, n, 0.02); }
    if (s && s.decompressed && !lastDecomp) { const h = H(s); emit(h.hub, h.u, 1.6); } lastDecomp = !!(s && s.decompressed);
    // instructional aim guide: the true perpendicular at the chosen site
    guide.visible = !!(s && mode?.showTargets && s.needleOn && s.stepId === 'S6');
    if (guide.visible) { const n = AN.sites[s.site].normal; guide.position.set(...N.add(s.seatPos, N.scl(n, 0.06))); guide.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), V(n)); guide.material.opacity = 0.35 + 0.2 * Math.sin(time * 4); }
    if (tol) dSites.forEach((m) => m.scale.setScalar(tol.siteRadiusM));
  }

  const HANDLE_KEYS = ['sealTab', 'needleTop', 'needleHub', 'needleCap', 'needleCarry', 'hub', 'sharps'];
  return {
    root, presets: PRESETS, HANDLE_KEYS,
    sync(api, t) { const S = api.S; sync(S, S ? api.T : null, S ? api.M : null, t); },
    handles: H,
    resolveDrop(api, sx, sy) {
      const S = api.S, h = H(S), tol = api.T, hit = cas.hit(sx, sy), dHub = S.needleOn ? R.screenDist(h.hub, sx, sy) : null;
      return { target: hit ? 'body' : 'none', point: hit?.point, part: hit?.part, dHub, near: dHub != null && dHub <= tol.hitPx * 2 };
    },
    tapHit(api, sx, sy) { const h = cas.hit(sx, sy); return h ? { point: h.point, part: h.part } : null; },
    step(dt, api) {
      const S = api?.S, v = S ? A.vitals(S) : CONFIG.SCENARIO.vitals0;
      cas.animate(dt, { rate: v.rr, depth: 1.1 + 0.7 * (1 - (S?.relief || 0)) });
      if (emitLeft > 0) { emitLeft -= dt; for (let k = 0; k < 2; k++) { const i = pi++ % NP; pLife[i] = 0.7; pPos.set(emitAt, i * 3); const j = () => (Math.random() - 0.5) * 0.04; pVel.set([emitDir[0] * 0.06 + j(), emitDir[1] * 0.06 + j(), emitDir[2] * 0.06 + j()], i * 3); } }
      for (let i = 0; i < NP; i++) { if (pLife[i] <= 0) { pPos[i * 3 + 1] = -9; continue; } pLife[i] -= dt; for (let c = 0; c < 3; c++) pPos[i * 3 + c] += pVel[i * 3 + c] * dt; }
      pGeo.attributes.position.needsUpdate = true;
    },
    targets(api, st, Hh, pulse) {
      const S = api.S, tol = api.T, out = [], c = '#f2c14e', g = '#8fd18b';
      if (st.id === 'S2') out.push([Hh.sealTab, tol.hitPx * 0.7 * pulse, c, 'TAB']);
      if (st.id === 'S4') { out.push([AN.sites.lat.pos, 16 * pulse, c, '5th ICS · AAL']); out.push([AN.sites.ant.pos, 16 * pulse, c, '2nd ICS · MCL']); }
      if (st.id === 'S5' && S.prepPos) out.push([S.prepPos, 14 * pulse, c, 'PREPPED']);
      if (st.id === 'S10') out.push([Hh.sharps, tol.hitPx * 1.5, g, 'SHARPS', true]);
      if (st.id === 'S11' && Hh.hub) out.push([Hh.hub, tol.hitPx * 0.7 * pulse, c, 'HUB']);
      return out;
    },
    debugTargets(api) { return [[AN.sites.lat.pos, 5, '#ff4040', 'lat'], [AN.sites.ant.pos, 5, '#ff4040', 'ant'], [AN.nipple, 4, '#ffb020', 'nipple'], [SHARPS_OPEN, api.T.hitPx * 1.5, '#3fd0ff', 'sharps', true]]; },
    setDebug(v) { dbg.visible = v; },
    toolModel: (id) => DEVICE_MODELS[id]?.() || null,
    dispose() { cas.dispose(); },
  };
}
