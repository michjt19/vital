// ORIENTATION COPY (decisions.md D4, 2026-12-14): frozen copy of src/ict/tq/scene.js as of D4, owned by the one-time onboarding
// orientation so changes to the tourniquet skill can never break onboarding. Do not import from src/ict/tq/ here.
// ict/tq/scene.js — 3D scene for the tourniquet package. Reads state; never mutates it.
import { THREE, rng, canvasTex, V } from '../../engine/render.js';
import { createCasualty } from '../../engine/casualty.js';
import { MAT, rbox, webbingMaterial, windlassRod, windlassClip, createSettler, DEVICE_MODELS } from '../../engine/devices.js';
import { rescuerHand, poseHandOnSkin } from '../../engine/hands.js';
import { AN, calibrate, radiusAt, ryAt, axisY, zcAt, PULSE_SITES } from './anatomy.js';
import { CONFIG, A, IN } from './config.js';

const TAU = Math.PI * 2;
export function createScene(R) {
  const settle = createSettler();
  const root = new THREE.Group(); R.scene.add(root);
  // Casualty: rigged CC0 human, anchored so the right knee sits at the origin; limb geometry measured from the mesh
  const cas = createCasualty(R, { anchor: { bone: 'calf_r', x: 0, z: 0 } });
  calibrate(cas);
  const uniforms = cas.uniforms;
  uniforms.uWound.value.set(...AN.wound); uniforms.uWoundOn.value = 1; uniforms.uAbr.value.set(...AN.abr); uniforms.uAbrOn.value = 1;
  // Blood pool (noisy alpha blob)
  const poolAlpha = canvasTex(256, 256, (g, w, h) => {
    const R = rng(11); g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff';
    for (let i = 0; i < 26; i++) { const a = R() * TAU, d = R() * 70; g.beginPath(); g.arc(w / 2 + Math.cos(a) * d, h / 2 + Math.sin(a) * d * 1.3, 30 + R() * 34, 0, TAU); g.fill(); }
  });
  poolAlpha.colorSpace = THREE.NoColorSpace;
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshPhysicalMaterial({ color: 0x3d0306, roughness: 0.06, clearcoat: 1, clearcoatRoughness: 0.05, alphaMap: poolAlpha, transparent: true, depthWrite: false }));
  pool.rotation.x = -Math.PI / 2; pool.position.set(AN.woundX, 0.0016, zcAt(AN.woundX) - 0.02); pool.renderOrder = 1; root.add(pool);

  // Blood particles (instanced, stretched along velocity)
  const NP = 340;
  const drops = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshPhysicalMaterial({ color: 0x6a0408, roughness: 0.12, clearcoat: 1 }), NP);
  drops.instanceMatrix.setUsage(THREE.DynamicDrawUsage); drops.frustumCulled = false; root.add(drops);
  const P = Array.from({ length: NP }, () => ({ alive: false, p: new THREE.Vector3(), v: new THREE.Vector3(), s: 0 }));
  let pRand = rng(1), spawnAcc = 0;
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0), _d = new THREE.Vector3();

  // ---------- Tourniquet assembly ----------
  const TQ = CONFIG.TQ;
  const tq = new THREE.Group(); tq.visible = false; root.add(tq);
  const webMat = webbingMaterial();
  const bandG = new THREE.CylinderGeometry(1, 1, TQ.bandWidth, 128, 1, true); bandG.rotateZ(Math.PI / 2);
  // Band geometry is FITTED to the casualty's real skin: polar cross-sections (raycast) at both band edges.
  const NB = 96;
  function ringGeo() { const g = new THREE.BufferGeometry(), cols = NB + 1; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(cols * 2 * 3), 3)); const uv = new Float32Array(cols * 2 * 2), idx = [];
    for (let c = 0; c < cols; c++) { uv.set([c / NB, 0, c / NB, 1], c * 4); if (c < NB) { const a = c * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx); return g; }
  const radAt = (rads, al) => { const n = rads.length, f = ((((al / TAU) % 1) + 1) % 1) * n, i = Math.floor(f) % n, t = f - Math.floor(f); return rads[i] * (1 - t) + rads[(i + 1) % n] * t; };
  function fitRing(g, sec, off, a0, a1, w) { const p = g.attributes.position.array;
    for (let c = 0; c <= NB; c++) { const al = a0 + ((a1 - a0) * c) / NB, cy = Math.cos(al), sz = Math.sin(al);
      [[-w / 2, sec[0]], [w / 2, sec[1]]].forEach(([x, rs], row) => { const r = radAt(rs, al) + off, k = (c * 2 + row) * 3; p[k] = x; p[k + 1] = r * cy; p[k + 2] = r * sz; }); }
    g.attributes.position.needsUpdate = true; g.computeVertexNormals(); g.computeBoundingSphere(); }
  let secKey = null, sec = null;
  function sectionAt(x) { if (secKey === x) return sec; const w = TQ.bandWidth / 2; sec = [x - w, x + w].map((xx) => cas.section(xx, axisY(x), zcAt(x), NB, ['thigh_r', 'calf_r'])); secKey = x; return sec; }
  const band = new THREE.Mesh(ringGeo(), webMat); band.castShadow = true; tq.add(band);
  const overG = new THREE.CylinderGeometry(1, 1, TQ.bandWidth * 0.98, 64, 1, true, -0.25, 2.1); overG.rotateZ(Math.PI / 2);
  const overlap = new THREE.Mesh(ringGeo(), webMat); overlap.castShadow = true; tq.add(overlap);
  const dark = MAT.polymer(0x17181b, { roughness: 0.5 });
  const buckle = new THREE.Mesh(rbox(0.044, 0.012, 0.006, 0.0022), dark); buckle.castShadow = true; tq.add(buckle);
  // tail (free running end)
  const tailG = new THREE.BoxGeometry(TQ.bandWidth * 0.95, 0.0025, 1); tailG.translate(0, 0, 0.5);
  const tail = new THREE.Mesh(tailG, webMat); tail.castShadow = true; tq.add(tail);
  const tailTab = new THREE.Mesh(rbox(TQ.bandWidth * 0.95, 0.004, 0.016, 0.0016), MAT.polymer(0xc9302c, { roughness: 0.6 }));
  tailTab.position.set(0, 0, 1); tail.add(tailTab);
  // windlass
  const pivot = new THREE.Group(); tq.add(pivot);
  const base = new THREE.Mesh(rbox(0.036, 0.007, 0.05, 0.003), dark); base.castShadow = true; pivot.add(base);
  const rodG = new THREE.Group(); rodG.position.y = 0.009; pivot.add(rodG);
  const rod = windlassRod(TQ.rodLength); rod.castShadow = true; rodG.add(rod);
  // clip (U) at +x end
  const clip = new THREE.Group(); clip.position.set(0.05, 0.004, 0); pivot.add(clip);
  const cb = windlassClip(); cb.castShadow = true; clip.add(cb);
  // windlass strap (hinged on +z side)
  const strapHinge = new THREE.Group(); pivot.add(strapHinge); strapHinge.position.set(0.05, 0.019, 0.034);
  const strapGeo = rbox(0.022, 0.0025, 0.06, 0.001); strapGeo.translate(0, 0, -0.03);
  const strap = new THREE.Mesh(strapGeo, MAT.rubber(0x2b2a26)); strap.castShadow = true; strapHinge.add(strap);
  const strapTip = new THREE.Mesh(rbox(0.024, 0.004, 0.012, 0.0016), MAT.polymer(0xc9302c, { roughness: 0.6 })); strapTip.position.z = -0.06; strap.add(strapTip);
  // time label
  let labelText = null;
  const labelCanvas = document.createElement('canvas'); labelCanvas.width = 256; labelCanvas.height = 160;
  const labelTex = new THREE.CanvasTexture(labelCanvas); labelTex.colorSpace = THREE.SRGBColorSpace; labelTex.anisotropy = 4;
  const drawLabel = (txt) => {
    const g = labelCanvas.getContext('2d'); g.fillStyle = '#f1efe6'; g.fillRect(0, 0, 256, 160);
    g.strokeStyle = '#26221b'; g.lineWidth = 6; g.strokeRect(3, 3, 250, 154);
    g.fillStyle = '#26221b'; g.font = '700 34px system-ui, sans-serif'; g.fillText('TIME:', 16, 44);
    g.fillRect(16, 118, 224, 3);
    if (txt) { g.fillStyle = '#0a0a0a'; g.font = 'bold 66px "Marker Felt", "Comic Sans MS", cursive'; g.save(); g.translate(20, 110); g.rotate(-0.04); g.fillText('T ' + txt, 0, 0); g.restore(); }
    labelTex.needsUpdate = true;
  };
  drawLabel(null);
  const LABEL_TH = 0.72;
  const label = new THREE.Mesh(new THREE.PlaneGeometry(0.036, 0.0225), new THREE.MeshStandardMaterial({ map: labelTex, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -2 }));
  label.rotation.x = -LABEL_TH; tq.add(label);
  // Gloved rescuer hand for palpation — real hand mesh (same CC0 human), two-finger pulse-check pose.
  // Each pulse site gets a skin normal from the collider so the finger pads rest ON the skin, palm toward the limb.
  const fingers = rescuerHand({ side: 'r', pose: 'palpate' }); fingers.visible = false; root.add(fingers);
  const siteFrame = (() => {
    const g = cas.collider.geometry, P = g.attributes.position.array, I = g.index.array, a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), out = {};
    const footAxis = cas.jointWorld('ball_r').sub(cas.jointWorld('foot_r')).normalize();
    PULSE_SITES.forEach((site) => {
      const S = new THREE.Vector3(...site.pos), n = new THREE.Vector3();
      for (let t = 0; t < I.length; t += 3) {
        a.fromArray(P, I[t] * 3); b.fromArray(P, I[t + 1] * 3); c.fromArray(P, I[t + 2] * 3);
        const cen = a.clone().add(b).add(c).multiplyScalar(1 / 3), d = cen.distanceTo(S); if (d > 0.018) continue;
        n.add(b.clone().sub(a).cross(c.clone().sub(a)).multiplyScalar(1 - d / 0.018)); // area- and distance-weighted face normal
      }
      if (n.lengthSq() === 0) throw new Error(`TQ scene: no skin found at pulse site ${site.id}`);
      n.normalize(); const ankle = cas.jointWorld('foot_r'); if (n.dot(S.clone().sub(ankle)) < 0) n.negate(); // outward
      // fingers lie along the foot for dorsalis pedis, along the leg (toward the foot) behind the ankle for posterior tibial
      // DP: pads on the top of the foot, fingers along the foot toward the toes, wrist lifted 30°.
      // PT: the hand cups the ankle from above with the fingertips reaching behind the inner ankle bone — palm over the
      //     ankle (approach = up), fingers pointing from the ankle centre toward the site, steep 55° so they wrap down.
      if (site.id === 'PT') { const toSite = S.clone().sub(ankle); toSite.y = 0; out[site.id] = { n: [0, 1, 0], along: toSite.normalize().toArray(), tilt: 55, raw: n.toArray() }; }
      else { if (n.y < 0.45) { n.y = 0.45; n.normalize(); } out[site.id] = { n: n.toArray(), along: footAxis.toArray(), tilt: 30, raw: n.toArray() }; }
    });
    return out;
  })();
  root.userData.siteFrame = siteFrame; // exposed for debug/calibration readout

  // Ghost placement preview
  const ghostMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false });
  const ghost = new THREE.Mesh(bandG, ghostMat); ghost.visible = false; root.add(ghost);

  // Instructional target zone (valid TQ band region)
  const zoneMat = new THREE.MeshBasicMaterial({ color: 0x7fb069, transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false });
  const zone = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 64, 1, true).rotateZ(Math.PI / 2), zoneMat); zone.visible = false; root.add(zone);

  // ---------- Debug group ----------
  const dbg = new THREE.Group(); dbg.visible = false; root.add(dbg);
  const wire = (r, col) => new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), new THREE.MeshBasicMaterial({ color: col, wireframe: true, transparent: true, opacity: 0.7 }));
  const dbgWound = wire(1, 0xff4040); dbgWound.position.set(...A.woundPos); dbg.add(dbgWound);
  const dbgAbr = wire(0.05, 0xffb000); dbgAbr.position.set(...A.abrPos); dbg.add(dbgAbr);
  PULSE_SITES.forEach((s) => { const m = wire(0.008, 0x40c0ff); m.position.set(...s.pos); dbg.add(m); });
  const dbgZone = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 48, 1, true).rotateZ(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x00ff88, wireframe: true, transparent: true, opacity: 0.5 })); dbg.add(dbgZone);
  [AN.knee].forEach((j) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, j.half * 2, 32, 1, true).rotateZ(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xff3030, wireframe: true, transparent: true, opacity: 0.45 })); m.position.set(j.x, axisY(j.x), zcAt(j.x)); m.scale.set(1, ryAt(j.x) + 0.02, radiusAt(j.x) + 0.02); dbg.add(m); });
  const PRESETS = {
    full: { t: () => [-0.55, 0.12, -0.08], land: [0.32, 0.62, 2.05], port: [1.25, 0.8, 2.3] },
    thigh: { t: () => [AN.woundX - 0.05, 0.12, 0], land: [0.2, 0.82, 0.68], port: [0.95, 0.9, 0.82] },
    tq: { t: (s) => [s?.tqX ?? AN.woundX - 0.065, axisY(s?.tqX ?? AN.woundX), zcAt(s?.tqX ?? AN.woundX) + 0.02], land: [0.38, 0.9, 0.56], port: [0.8, 0.95, 0.66] },
    band: { t: (s) => [s?.tqX ?? AN.woundX - 0.065, axisY(s?.tqX ?? AN.woundX) - 0.01, zcAt(s?.tqX ?? AN.woundX) + 0.07], land: [1.25, 0.72, 0.6], port: [1.3, 0.85, 0.72] },
    foot: { t: () => [AN.ankleX + 0.04, 0.12, zcAt(AN.ankleX)], land: [0.42, 0.62, 0.62], port: [0.78, 0.66, 0.72] },
  };
  // ---------- Sync visuals from state ----------
  let lastState = null, rodShown = null, strapShown = null;
  const STRAP_OPEN = -1.9; // strap hinge angle when hanging open (pose 0); pose 1 = over the rod
  function bandOffset(s) { return TQ.looseOffset * (1 - s.tension) + 0.0015 - (s.bandSecured ? Math.min(A.twist(s.rodAngle), 3) * 0.0011 : 0); }
  function syncState(s, tol) {
    lastState = s;
    const loss = s ? s.bloodLoss : 600;
    uniforms.uBlood.value = Math.min(1, Math.max(0, (loss - 120) / 1400));
    const ps = 0.12 + Math.sqrt(Math.max(0, loss - 150)) * 0.018; pool.scale.set(ps * 1.25, ps, 1);
    if (!s) { tq.visible = false; fingers.visible = false; return; }
    uniforms.uPallor.value = A.pulsePresent(s) ? 0 : 1; uniforms.uPallorX.value = s.tqPlaced ? s.tqX : 9;
    tq.visible = !!s.tqPlaced;
    if (s.tqPlaced) {
      const off = Math.max(0.0012, bandOffset(s)), sc = sectionAt(s.tqX), rAt = (al) => (radAt(sc[0], al) + radAt(sc[1], al)) / 2;
      const yS = rAt(0) + off, zS = rAt(Math.PI / 2) + off, lA = Math.PI / 2 - LABEL_TH, lR = rAt(lA) + off + 0.0045;
      const fk = `${s.tqX}|${off.toFixed(5)}|${s.bandSecured}`;
      if (band.userData.k !== fk) { band.userData.k = fk; fitRing(band.geometry, sc, off, 0, TAU, TQ.bandWidth); fitRing(overlap.geometry, sc, off + 0.0028, -0.28, 1.82, TQ.bandWidth * 0.98); }
      tq.position.set(s.tqX, axisY(s.tqX), zcAt(s.tqX)); settle(tq, [-0.4, 0.9, 0], 0.07);
      overlap.visible = s.bandSecured;
      buckle.position.set(0, 0, zS + 0.004);
      tail.visible = !s.bandSecured; tail.position.set(0, -0.004, zS + 0.006); tail.rotation.x = 0.35; tail.scale.z = 0.045 + 0.11 * s.tension;
      pivot.position.set(0, yS + 0.006, 0);
      // Visual easing only (state is already canonical): the rod glides into its clip seat and the strap settles home.
      rodShown = s.rodLocked && rodShown != null ? rodShown + (s.rodAngle - rodShown) * 0.25 : s.rodAngle;
      if (Math.abs(rodShown - s.rodAngle) < 1e-4) rodShown = s.rodAngle;
      rodG.rotation.y = rodShown;
      const sp = s.strapSecured ? 1 : s.strapPose; strapShown = s.strapSecured && strapShown != null ? strapShown + (sp - strapShown) * 0.3 : sp;
      strapHinge.rotation.x = STRAP_OPEN * (1 - strapShown);
      label.position.set(-0.002, lR * Math.cos(lA), lR * Math.sin(lA));
      if (labelText !== s.timeMarked) { labelText = s.timeMarked; drawLabel(labelText); }
    }
    fingers.visible = !!s.palpating;
    if (s.palpating && s.palpSite) { const site = PULSE_SITES.find((p) => p.id === s.palpSite), f = siteFrame[site.id]; poseHandOnSkin(fingers, site.pos, f.n, f.along, f.tilt); }
    // debug geometry follows live tolerances
    if (tol) {
      dbgWound.scale.setScalar(tol.woundRadiusM);
      const xa = A.woundX - tol.tqMaxIn * IN, xb = A.woundX - tol.tqMinIn * IN, xm = (xa + xb) / 2, rr = radiusAt(xm);
      [dbgZone, zone].forEach((m) => { m.position.set(xm, axisY(xm), zcAt(xm)); m.scale.set(xb - xa, ryAt(xm) + 0.006, rr + 0.006); });
    }
    tq.updateMatrixWorld(true);
  }

  function handlesV(s) {
    if (!s || !s.tqPlaced) return {};
    tq.updateMatrixWorld(true);
    const c = rodG.getWorldPosition(new THREE.Vector3());
    const d = new THREE.Vector3(Math.sin(s.rodAngle), 0, Math.cos(s.rodAngle)).multiplyScalar(TQ.rodLength / 2);
    return {
      rodCenter: c, rodTips: [c.clone().add(d), c.clone().sub(d)],
      tail: tail.localToWorld(new THREE.Vector3(0, 0, 1)),
      strapTip: strap.localToWorld(new THREE.Vector3(0, 0, -0.06)), strapRoot: strap.localToWorld(new THREE.Vector3(0, 0, -0.012)),
      strapTarget: pivot.localToWorld(strapHinge.position.clone().add(new THREE.Vector3(0, 0, -0.06))),
      label: label.getWorldPosition(new THREE.Vector3()),
      clip: clip.getWorldPosition(new THREE.Vector3()),
    };
  }

  function preview(x, cls) {
    if (x == null) { ghost.visible = false; return; }
    const r = radiusAt(x); ghost.visible = true; ghost.position.set(x, axisY(x), zcAt(x)); ghost.scale.set(1, ryAt(x) + 0.01, r + 0.01);
    ghostMat.color.set(cls === 'ok' ? 0x7fb069 : cls === 'bad' ? 0xe5534b : 0xf2efe4);
  }

  // ---------- Particles (fixed-step, seeded) ----------
  function resetParticles(seed) { pRand = rng(seed); spawnAcc = 0; P.forEach((p) => (p.alive = false)); }
  function stepParticles(dt, bleed, t) {
    const hr = CONFIG.SCENARIO.heartRate / 60;
    const pulse = Math.pow(Math.max(0, Math.sin(TAU * hr * t)), 3);
    spawnAcc += dt * bleed * (60 + 380 * pulse);
    while (spawnAcc >= 1) {
      spawnAcc -= 1;
      const p = P.find((q) => !q.alive); if (!p) break;
      p.alive = true; p.s = 0.0011 + pRand() * 0.0017;
      p.p.set(A.woundPos[0] + (pRand() - 0.5) * 0.012, A.woundPos[1] + 0.002, (pRand() - 0.5) * 0.008);
      const k = 0.4 + 0.75 * pulse;
      p.v.set((pRand() - 0.5) * 0.25, (0.35 + pRand() * 0.55) * k, (pRand() - 0.5) * 0.7 * k);
    }
    for (const p of P) {
      if (!p.alive) continue;
      p.v.y -= 9.81 * dt; p.p.addScaledVector(p.v, dt);
      const r = radiusAt(p.p.x), ay = axisY(p.p.x), zz = (p.p.z - zcAt(p.p.x)) / r;
      const inLeg = Math.abs(zz) < 1 && p.p.y < ay + ryAt(p.p.x) * Math.sqrt(1 - zz * zz) && p.v.y < 0 && p.p.x > AN.hipX && p.p.x < AN.ankleX;
      if (p.p.y < 0.002 || inLeg) p.alive = false;
    }
  }
  function drawParticles() {
    for (let i = 0; i < NP; i++) {
      const p = P[i];
      if (!p.alive) { _m.makeScale(0, 0, 0); drops.setMatrixAt(i, _m); continue; }
      const sp = p.v.length(); _d.copy(p.v).normalize(); if (sp < 1e-4) _d.set(0, 1, 0);
      _q.setFromUnitVectors(_up, _d); _s.set(p.s, p.s * (1 + sp * 3.2), p.s);
      _m.compose(p.p, _q, _s); drops.setMatrixAt(i, _m);
    }
    drops.instanceMatrix.needsUpdate = true;
  }

  let idleT = 0;
  const a3 = (v) => [v.x, v.y, v.z];
  return {
    root, presets: PRESETS,
    reset(S) { resetParticles(S.seed); },
    sync(api, t) { const S = api.S; syncState(S, S ? api.T : CONFIG.MODES.evaluation.tol); drawParticles(); zone.visible = !!(S && S.running && api.M.showTargets && S.stepId === 'S3'); },
    step(dt, api) { const S = api.S; const loss = S ? S.bloodLoss : 600; cas.animate(dt, { rate: 14 + 16 * Math.min(1, Math.max(0, (loss - 400) / 1400)), depth: 1 + 0.4 * Math.min(1, loss / 1500) }); if (S && S.running) stepParticles(dt, A.bleedFrac(S), S.simTime); else { idleT += dt; stepParticles(dt, S ? A.bleedFrac(S) : 1, idleT); } },
    handles(S) {
      const H = handlesV(S); if (!H.rodTips) return {};
      return { rod: H.rodTips.map(a3), rodCenter: a3(H.rodCenter), tail: S.bandSecured ? null : a3(H.tail), strap: S.rodLocked && !S.strapSecured ? [a3(H.strapRoot), a3(H.strapTip)] : null, strapTarget: a3(H.strapTarget), label: a3(H.label), clip: a3(H.clip) };
    },
    // Tip positions along the strap's hinge arc, pose 0 (open) → 1 (over the rod). Pure geometry; no visual mutation.
    strapArc(n) {
      tq.updateMatrixWorld(true); const out = [];
      for (let i = 0; i <= n; i++) { const th = STRAP_OPEN * (1 - i / n); out.push(a3(pivot.localToWorld(strapHinge.position.clone().add(new THREE.Vector3(0, 0.06 * Math.sin(th), -0.06 * Math.cos(th)))))); }
      return out;
    },
    resolveDrop(api, sx, sy) {
      const S = api.S, tol = api.T;
      if (S.tqPlaced) { const H = handlesV(S); if (R.screenDist(H.label, sx, sy) <= tol.snapPx) return { target: 'label', near: true }; }
      const pulse = PULSE_SITES.map((site) => ({ site, d: R.screenDist(site.pos, sx, sy) })).sort((a, b) => a.d - b.d)[0];
      if (pulse && pulse.d <= tol.pulseRadiusPx) return { target: 'pulse', site: pulse.site.id, near: true };
      const hit = cas.hit(sx, sy);
      if (hit && ['thigh', 'leg'].includes(hit.part) && hit.side !== 'l') return { target: 'limb', point: hit.point, part: hit.part };
      // Near miss beside the injured leg (or on the hand lying next to it): project onto the leg if within snapPx on screen.
      let best = null; for (let x = AN.hipX; x <= AN.ankleX; x += 0.01) for (const k of [0.7, 1.0]) { const p = [x, axisY(x) + ryAt(x) * k, zcAt(x)], d = R.screenDist(p, sx, sy); if (!best || d < best.d) best = { p: [x, axisY(x) + ryAt(x) * 0.7, zcAt(x)], d }; }
      // A drop ON the other (left) leg is a limb-selection decision → WRONG_LIMB. The only exception is the thin edge band
      // where the legs touch on screen (≤ snapPx/2 from the injured leg's silhouette): that's a near miss, not a choice.
      if (hit && hit.side === 'l') return best && best.d <= tol.snapPx * 0.5 ? { target: 'limb', point: best.p, part: 'thigh', projected: true } : { target: 'limb', point: hit.point, part: hit.part, side: hit.side };
      if (best && best.d <= tol.snapPx) return { target: 'limb', point: best.p, part: 'thigh', projected: true };
      return hit ? { target: 'limb', point: hit.point, part: hit.part, side: hit.side } : { target: 'none' };
    },
    tapHit(api, sx, sy) { const h = cas.hit(sx, sy); return h ? { point: h.point, part: h.part } : null; },
    limbHit(sx, sy) { return cas.hit(sx, sy); },
    preview,
    targets(api, st, H, pulse) {
      const S = api.S, tol = api.T, out = [], c = '#f2c14e', g = '#8fd18b';
      if (st.id === 'S2' && S.hintUsed.S2) out.push([A.woundPos, tol.hitPx * pulse, c]);
      if (st.id === 'S5' && H.clip && A.bleedFrac(S) === 0) out.push([H.clip, 16, g, 'LET GO']);
      if (st.id === 'S6' && H.strapTarget) out.push([H.strapTarget, tol.hitPx, g, null, true]);
      if (st.id === 'S7') PULSE_SITES.forEach((s) => out.push([s.pos, tol.pulseRadiusPx * 0.6 * pulse, c, s.id]));
      if (st.id === 'S8' && H.label) out.push([H.label, tol.hitPx * pulse, c, 'TIME']);
      return out;
    },
    debugTargets(api) { const tol = api.T; return [[A.woundPos, 6, '#ff4040', 'wound'], ...PULSE_SITES.map((s) => [s.pos, tol.pulseRadiusPx, '#3fd0ff', s.id, true])]; },
    setDebug(v) { dbg.visible = v; },
    toolModel(id) { return DEVICE_MODELS[id]?.() || null; },
    dispose() { cas.dispose(); },
  };
}
