// ict/io/scene.js — 3D scene for the IO package (supine casualty, articulated right arm, EZ-IO-style kit).
import { THREE, rng, canvasTex, V } from '../../engine/render.js';
import { createCasualty } from '../../engine/casualty.js';
import { MAT, rbox, ioDriver, needleHubGeometry, flangeGeometry, syringeParts, sharpsContainer, stabilizerGeometry, stabilizerMaterial, TUBE_MAT, luerPort, createSettler, DEVICE_MODELS } from '../../engine/devices.js';
import * as AN from './anatomy.js';
import { CONFIG } from './config.js';

const TAU = Math.PI * 2;
export function createScene(R) {
  const settle = createSettler();
  const root = new THREE.Group(); R.scene.add(root);
  // Casualty: rigged CC0 human, right shoulder anchored; arm positioning drives the real skeleton
  const cas = createCasualty(R, { anchor: { bone: 'upperarm_r', x: -0.22, z: 0.215 } });
  AN.calibrate(cas);
  const uniforms = cas.uniforms;
  uniforms.uCut.value.set(...AN.add(AN.SHOULDER, [0.03, 0.03, 0.01])); uniforms.uCutR.value = 0.115;   // trauma-sheared right sleeve
  let lastPose = -1, poseDirty = 0;

  // Sharps container
  const sharps = sharpsContainer(); sharps.position.set(-0.42, 0, 0.42); root.add(sharps);
  const SHARPS_OPEN = [sharps.position.x, 0.17, sharps.position.z];

  // Needle set + driver (local +y = outward along insertion axis)
  const nset = new THREE.Group(); nset.visible = false; root.add(nset);
  const steel = MAT.steel();
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.0011, 0.0011, 1, 10), steel); nset.add(shaft);
  const mark = new THREE.Mesh(new THREE.CylinderGeometry(0.0014, 0.0014, 0.0012, 12), new THREE.MeshBasicMaterial({ color: 0x050505 })); nset.add(mark);
  const hubMat = MAT.polymer(0xe8c32a, { roughness: 0.4 });
  const hub = new THREE.Mesh(needleHubGeometry(), hubMat); hub.castShadow = true; nset.add(hub);
  const flange = new THREE.Mesh(flangeGeometry(), hubMat); nset.add(flange);
  const styletCap = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0045, 0.006, 6), MAT.polymer(0xe6e6e4, { roughness: 0.35 })); nset.add(styletCap);
  const driver = ioDriver(); nset.add(driver);

  // Carried stylet
  const stylet = new THREE.Group(); stylet.visible = false; root.add(stylet);
  const scap = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0045, 0.006, 6), styletCap.material); scap.position.y = 0.003; stylet.add(scap);
  const sshaft = new THREE.Mesh(new THREE.CylinderGeometry(0.0007, 0.0007, 0.045, 8), steel); sshaft.position.y = -0.0225; stylet.add(sshaft);

  // Stabilizer dressing
  const stab = new THREE.Mesh(stabilizerGeometry(), stabilizerMaterial());
  stab.visible = false; stab.castShadow = true; root.add(stab);

  // Extension set, port, syringe (built on demand)
  const pp = cas.probe([AN.SHOULDER[0] + 0.17, 1.0, AN.SHOULDER[2] - 0.13], [0, -1, 0]) || [-0.05, 0.21, 0.085];
  const PORT = [pp[0], pp[1] + 0.012, pp[2]], SYR_DIR = new THREE.Vector3(-1, 0.12, -0.25).normalize();
  let tube = null;
  const tubeMat = TUBE_MAT(true);
  const port = new THREE.Group(); port.visible = false; port.position.set(...PORT); root.add(port);
  const portBody = luerPort(); port.add(portBody);
  const clamp = new THREE.Mesh(rbox(0.014, 0.008, 0.022, 0.0025), MAT.polymer(0xf6f6f6)); clamp.position.set(0.02, 0, 0); port.add(clamp);
  portBody.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), SYR_DIR);
  const syr = new THREE.Group(); syr.visible = false; syr.position.set(...PORT); syr.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), SYR_DIR); root.add(syr);
  const SP = syringeParts();
  const barrel = SP.barrel; barrel.position.y = 0.012 + 0.0375; syr.add(barrel); SP.scale.position.y = barrel.position.y; syr.add(SP.scale); SP.flange.position.y = 0.0875; syr.add(SP.flange); syr.add(SP.tip);
  const fluid = new THREE.Mesh(new THREE.CylinderGeometry(0.0078, 0.0078, 1, 20), new THREE.MeshStandardMaterial({ color: 0x9fd8ef, transparent: true, opacity: 0.55, roughness: 0.1 })); syr.add(fluid);
  const plunger = SP.rod; syr.add(plunger);
  const flushFrac = (s) => Math.min(1, (s.flushMl || 0) / CONFIG.FLUSH_ML);
  const pressOffset = (f) => 0.012 + 0.012 + CONFIG.PLUNGER_TRAVEL_M * (1 - f); // seal position along axis

  // Instructional aim guide
  const guide = new THREE.Mesh(new THREE.CylinderGeometry(0.0025, 0.0025, 0.15, 10), new THREE.MeshBasicMaterial({ color: 0x8fbf6a, transparent: true, opacity: 0.55, depthTest: false }));
  guide.visible = false; guide.renderOrder = 5; root.add(guide);

  // Debug
  const dbg = new THREE.Group(); dbg.visible = false; root.add(dbg);
  const wire = (r, col) => new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), new THREE.MeshBasicMaterial({ color: col, wireframe: true, transparent: true, opacity: 0.7 }));
  const dSite = wire(1, 0xff4040), dClean = wire(1, 0xffb000), dHand = wire(1, 0x40c0ff); dbg.add(dSite, dClean, dHand); dHand.position.set(...AN.HAND_REST_ON);
  const dAxis = new THREE.Mesh(new THREE.CylinderGeometry(0.001, 0.001, 0.15, 6), new THREE.MeshBasicMaterial({ color: 0x00ff88, depthTest: false })); dbg.add(dAxis);

  const siteP = () => AN.siteWorld(1);
  const SH = AN.SHOULDER;
  const PRESETS = {
    full: { t: () => [SH[0] - 0.05, 0.12, SH[2] - 0.17], land: [0.42, 0.75, 1.55], port: [1.05, 0.88, 1.85] },
    arm: { t: () => [SH[0] + 0.24, 0.12, SH[2] - 0.08], tp: () => [SH[0] + 0.36, 0.12, SH[2] - 0.08], land: [0.14, 1.0, 0.92], port: [1.3, 0.95, 1.15] },
    site: { t: () => AN.add(siteP(), [0.0, 0.02, -0.01]), land: [0.5, 0.88, 0.46], port: [0.7, 0.95, 0.58] },
    aim: { t: () => AN.add(siteP(), [0, 0.075, -0.01]), land: [1.3, 0.42, 0.74], port: [1.3, 0.5, 0.95] },
    sharps: { t: () => [SH[0] - 0.09, 0.1, SH[2] + 0.1], tp: () => [SH[0] - 0.1, 0.1, SH[2] + 0.13], land: [0.45, 0.95, 0.78], port: [1.4, 0.95, 1.05] },
    port: { t: () => [PORT[0] - 0.06, PORT[1], PORT[2]], land: [0.5, 1.0, 0.7], port: [0.85, 1.05, 0.87] },
  };
  // ---- derived geometry from state ----
  const needleLen = (s) => (CONFIG.NEEDLES[s.needle]?.mm || 45) / 1000;
  const hubY = (s) => -AN.TISSUE_M - (s.depthMm || 0) / 1000 + needleLen(s);
  const outward = (s) => AN.scl(s.aimDir || [0, -1, 0], -1);
  function H(s) {
    if (!s) return {};
    const out = { hand: AN.handPos(s.armPose || 0), site: siteP(), sharps: SHARPS_OPEN };
    if (s.seatPos) {
      const u = outward(s), hy = hubY(s), at = (y) => AN.add(s.seatPos, AN.scl(u, y));
      out.hub = at(hy + 0.005);
      out.driverTop = at(hy + 0.01 + (s.driverPull || 0) + 0.115);
      out.driverBody = at(hy + 0.01 + (s.driverPull || 0) + 0.06);
      out.stylet = at(hy + 0.0105 + 0.002 * Math.max(0, s.styletTurns || 0));
      out.styletRest = at(hy + 0.04);
      out.styletCarry = s.styletPos || out.styletRest;
      out.u = u; out.seat = s.seatPos;
    }
    if (s.extOn) out.port = PORT;
    if (s.syringeOn) { const f = flushFrac(s); out.plunger = AN.add(PORT, AN.scl([SYR_DIR.x, SYR_DIR.y, SYR_DIR.z], pressOffset(f) + 0.07)); out.plungerFull = AN.add(PORT, AN.scl([SYR_DIR.x, SYR_DIR.y, SYR_DIR.z], pressOffset(1) + 0.07)); out.plungerEmpty = AN.add(PORT, AN.scl([SYR_DIR.x, SYR_DIR.y, SYR_DIR.z], pressOffset(0) + 0.07)); }
    return out;
  }

  let tubeKey = '';
  function sync(s, tol, mode, time) {
    const p = s ? s.armPose : 0;
    if (p !== lastPose) { cas.blend('supine', 'io_target', p, AN.ARM_BONES); lastPose = p; poseDirty = 0.15; }
    if (poseDirty > 0 && (poseDirty -= 1 / 60) <= 0) cas.bakeCollider();
    uniforms.uWetOn.value = s && s.siteCleaned ? 1 : 0; if (s && s.cleanPos) uniforms.uWet.value.set(...s.cleanPos);
    uniforms.uSeatOn.value = s && s.seatPos ? 1 : 0; if (s && s.seatPos) uniforms.uSeat.value.set(...s.seatPos);
    nset.visible = !!(s && s.seatPos);
    if (nset.visible) {
      const u = outward(s), L = needleLen(s), hy = hubY(s);
      nset.position.set(...s.seatPos); nset.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), V(u)); settle(nset, u, 0.06);
      shaft.scale.y = L; shaft.position.y = hy - L / 2; mark.position.y = hy - 0.005;
      hub.position.y = hy + 0.0045; flange.position.y = hy;
      hubMat.color.setHex(CONFIG.NEEDLES[s.needle]?.color || 0xe8c32a);
      styletCap.visible = !s.styletFree; styletCap.position.y = hy + 0.0105 + 0.002 * Math.max(0, s.styletTurns); styletCap.rotation.y = (s.styletTurns || 0) * TAU;
      driver.visible = !!s.driverOn; driver.position.set(0, hy + 0.01 + (s.driverPull || 0), 0);
      if (s.drilling) driver.position.x += Math.sin(time * 173) * 0.0006;
      nset.updateMatrixWorld(true);
    }
    stylet.visible = !!(s && s.styletFree && !s.styletDisposed);
    if (stylet.visible) { const h = H(s); stylet.position.set(...h.styletCarry); stylet.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), V(h.u)); }
    stab.visible = !!(s && s.dressingOn);
    if (stab.visible) { const n = AN.siteNormal(1); stab.position.set(...AN.add(s.seatPos, AN.scl(n, 0.002))); stab.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), V(n)); settle(stab, n, 0.03); }
    const ext = !!(s && s.extOn); port.visible = ext;
    if (ext) {
      const h = H(s), k = h.hub.map((v) => v.toFixed(4)).join();
      if (k !== tubeKey) {
        tubeKey = k; if (tube) { root.remove(tube); tube.geometry.dispose(); }
        const a = V(h.hub), b = a.clone().add(V(h.u).multiplyScalar(0.03)), d = V(PORT), m = a.clone().lerp(d, 0.5).add(new THREE.Vector3(0, 0.05, 0));
        tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([a, b, m, d.clone().add(SYR_DIR.clone().multiplyScalar(-0.02)), d]), 64, 0.0026, 10), tubeMat);
        tube.castShadow = true; root.add(tube);
      }
    } else if (tube) { root.remove(tube); tube = null; tubeKey = ''; }
    syr.visible = !!(s && s.syringeOn);
    if (syr.visible) {
      const f = flushFrac(s), so = pressOffset(f);
      plunger.position.y = so; const fl = Math.max(0.0005, so - 0.012); fluid.scale.y = fl; fluid.position.y = 0.012 + fl / 2;
    }
    // instructional guide / debug
    guide.visible = !!(s && mode?.showTargets && s.seatPos && (s.stepId === 'S5'));
    if (guide.visible) { const o = AN.scl(AN.TARGET_DIR, -1); guide.position.set(...AN.add(s.seatPos, AN.scl(o, 0.075))); guide.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), V(o)); guide.material.opacity = 0.35 + 0.25 * Math.sin(time * 4); }
    if (tol) { dSite.position.set(...siteP()); dSite.scale.setScalar(tol.siteRadiusM); dClean.position.set(...(s?.cleanPos || siteP())); dClean.scale.setScalar(tol.cleanRadiusM); dHand.scale.setScalar(tol.armTolM); }
    const o = AN.scl(AN.TARGET_DIR, -1); dAxis.position.set(...AN.add(siteP(), AN.scl(o, 0.075))); dAxis.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), V(o));
  }

  const HANDLE_KEYS = ['hand', 'driverTop', 'driverBody', 'stylet', 'styletCarry', 'plunger', 'hub', 'port', 'sharps'];
  return {
    root, presets: PRESETS, HANDLE_KEYS,
    sync(api, t) { const S = api.S; sync(S, S ? api.T : null, S ? api.M : null, t); },
    handles: (S) => H(S),
    resolveDrop(api, sx, sy) {
      const S = api.S, h = H(S), tol = api.T, hit = cas.hit(sx, sy);
      const dHub = S.seatPos ? R.screenDist(h.hub, sx, sy) : null, dPort = S.extOn ? R.screenDist(h.port, sx, sy) : null;
      return { target: hit ? 'body' : 'none', point: hit?.point, part: hit?.part, dHub, dPort, near: (dHub != null && dHub <= tol.snapPx * 1.5) || (dPort != null && dPort <= tol.snapPx * 1.5) };
    },
    toolModel(id) { const m = { drv15: () => DEVICE_MODELS.io(CONFIG.NEEDLES.drv15?.color ?? 0xe07aa0), drv25: () => DEVICE_MODELS.io(CONFIG.NEEDLES.drv25?.color ?? 0x3b7bd4), drv45: () => DEVICE_MODELS.io(CONFIG.NEEDLES.drv45?.color ?? 0xe8c32a) }[id] || DEVICE_MODELS[id]; return m ? m() : null; },
    tapHit(api, sx, sy) { const h = cas.hit(sx, sy); return h ? { point: h.point, part: h.part } : null; },
    step(dt) { cas.animate(dt, { rate: 12, depth: 0.9 }); },
    dispose() { cas.dispose(); },
    targets(api, st, Hh, pulse) {
      const S = api.S, tol = api.T, out = [], c = '#f2c14e', g = '#8fd18b';
      if (st.id === 'S2') out.push([AN.HAND_REST_ON, tol.hitPx * 0.7, g, 'UMBILICUS', true]);
      if ((st.id === 'S3' && S.hintUsed.S3) || st.id === 'S4') out.push([st.id === 'S4' && S.cleanPos ? S.cleanPos : AN.siteWorld(1), 18 * pulse, c, 'SITE']);
      if (st.id === 'S9') out.push([Hh.sharps, tol.hitPx * 1.5, g, 'SHARPS', true]);
      if (['S10', 'S11', 'S13'].includes(st.id)) out.push([Hh.hub, tol.hitPx * 0.7 * pulse, c, 'HUB']);
      if (st.id === 'S12' && !S.syringeOn) out.push([Hh.port, tol.hitPx * 0.7 * pulse, c, 'PORT']);
      return out;
    },
    debugTargets(api) { return [[AN.siteWorld(1), 5, '#ff4040', 'site'], [SHARPS_OPEN, api.T.hitPx * 1.5, '#3fd0ff', 'sharps', true]]; },
    setDebug(v) { dbg.visible = v; },
  };
}
