// ict/io/scene.js — 3D scene for ICT 081-000-0238 (supine casualty, both arms articulated, right leg sites, EZ-IO kit).
// Visual only: validators read state (index.js / steps.js), never mesh transforms. Site-dependent placement (sharps box,
// extension-set port, camera presets) follows S.site. Variant cues: pallor and breathing rate from the physiology table,
// a time-marked tourniquet band on the left thigh (V1/V2/V4/V7), reduced exposure in low light (V7).
import { THREE, V } from '../../engine/render.js';
import { createCasualty } from '../../engine/casualty.js';
import { MAT, ioDriver, needleHubGeometry, flangeGeometry, syringeParts, sharpsContainer, stabilizerGeometry, stabilizerMaterial, TUBE_MAT, luerPort, createSettler, webbingMaterial, DEVICE_MODELS } from '../../engine/devices.js';
import { physioNow } from '../../engine/scenario.js';
import * as AN from './anatomy.js';
import { CONFIG, SITES, PHYSIO, VARIANTS } from './config.js';

const TAU = Math.PI * 2, CART = { yellow: 0xe8c32a, blue: 0x3b7bd4 };
export function createScene(R) {
  const settle = createSettler();
  const root = new THREE.Group(); R.scene.add(root);
  const cas = createCasualty(R, { anchor: { bone: 'upperarm_r', x: -0.22, z: 0.215 } });
  AN.calibrate(cas);
  const uniforms = cas.uniforms, SH = AN.SHOULDER;
  // Trauma-sheared sleeves over both humerus sites (one cut uniform per side).
  uniforms.uCut.value.set(...AN.add(SH.r, [0.03, 0.03, 0.01])); uniforms.uCutR.value = 0.115;
  uniforms.uCut2.value.set(...AN.add(SH.l, [0.03, 0.03, -0.01])); uniforms.uCutR2.value = 0.115;
  const exposure0 = R.renderer.toneMappingExposure;
  let lastPose = '', poseDirty = 0, curSite = null;

  // Sharps container: beside the limb being worked on.
  const sharps = sharpsContainer(); root.add(sharps);
  const sharpsAt = (site) => { const L = SITES[site]; if (!L || L.limb === 'arm') return [-0.42, 0, L?.side === 'l' ? -0.42 : 0.42]; return [AN.LEG.knee[0] + 0.05, 0, 0.42]; };
  const sharpsOpen = () => [sharps.position.x, 0.17, sharps.position.z];

  // Needle set + driver (local +y = outward along the insertion axis)
  const nset = new THREE.Group(); nset.visible = false; root.add(nset);
  const steel = MAT.steel();
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.0011, 0.0011, 1, 10), steel); nset.add(shaft);
  const hubMat = MAT.polymer(CART.yellow, { roughness: 0.4 });
  const hub = new THREE.Mesh(needleHubGeometry(), hubMat); hub.castShadow = true; nset.add(hub);
  const flange = new THREE.Mesh(flangeGeometry(), hubMat); nset.add(flange);
  const styletCap = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0045, 0.006, 6), MAT.polymer(0xe6e6e4, { roughness: 0.35 })); nset.add(styletCap);
  const cover = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.04, 10), MAT.polymer(CART.yellow, { roughness: 0.5, transparent: true, opacity: 0.85 })); nset.add(cover);
  const driver = ioDriver(); nset.add(driver);

  // Carried stylet
  const stylet = new THREE.Group(); stylet.visible = false; root.add(stylet);
  const scap = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0045, 0.006, 6), styletCap.material); scap.position.y = 0.003; stylet.add(scap);
  const sshaft = new THREE.Mesh(new THREE.CylinderGeometry(0.0007, 0.0007, 0.045, 8), steel); sshaft.position.y = -0.0225; stylet.add(sshaft);

  // Securing: stabilizer, or bulky dressing
  const stab = new THREE.Mesh(stabilizerGeometry(), stabilizerMaterial()); stab.visible = false; stab.castShadow = true; root.add(stab);
  const bulky = DEVICE_MODELS.dressing(); bulky.visible = false; bulky.scale.setScalar(0.8); root.add(bulky);

  // Steadying hand (rescuer hand model) on the limb
  const steadyHand = DEVICE_MODELS.palpate(); steadyHand.visible = false; root.add(steadyHand);

  // Extension set port + syringe (re-placed per site)
  let PORT = [0, 0, 0], SYR = new THREE.Vector3(-1, 0.12, -0.25).normalize(), tube = null, tubeKey = '';
  const tubeMat = TUBE_MAT(true), tubeDry = TUBE_MAT(false);
  const port = new THREE.Group(); port.visible = false; root.add(port);
  const portBody = luerPort(); port.add(portBody);
  const syr = new THREE.Group(); syr.visible = false; root.add(syr);
  const SP = syringeParts();
  const barrel = SP.barrel; barrel.position.y = 0.012 + 0.0375; syr.add(barrel); SP.scale.position.y = barrel.position.y; syr.add(SP.scale); SP.flange.position.y = 0.0875; syr.add(SP.flange); syr.add(SP.tip);
  const fluid = new THREE.Mesh(new THREE.CylinderGeometry(0.0078, 0.0078, 1, 20), new THREE.MeshStandardMaterial({ color: 0x9fd8ef, transparent: true, opacity: 0.55, roughness: 0.1 })); syr.add(fluid);
  const flash = new THREE.Mesh(new THREE.CylinderGeometry(0.0076, 0.0076, 1, 20), new THREE.MeshStandardMaterial({ color: 0x7a1010, transparent: true, opacity: 0.7, roughness: 0.2 })); flash.visible = false; syr.add(flash);
  const plunger = SP.rod; syr.add(plunger);
  const sealAt = (f) => 0.024 + CONFIG.PLUNGER_TRAVEL_M * (1 - f); // seal position along the syringe axis (f: 0 full, 1 empty, < 0 drawn back)
  function placePort(site) {
    const L = SITES[site], g = AN.siteGeom(site, { r: 1, l: 1 });
    if (L.limb === 'arm') { const s = SH[L.side], z = L.side === 'l' ? -1 : 1, o = [s[0] + 0.17, 1.0, s[2] - z * 0.13]; const p = cas.probe(o, [0, -1, 0]) || [o[0], 0.2, o[2]]; PORT = [p[0], p[1] + 0.012, p[2]]; SYR = new THREE.Vector3(-1, 0.12, -0.25 * z).normalize(); }
    else { const o = [g.pos[0] - 0.12, 1.0, g.pos[2] + 0.02]; const p = cas.probe(o, [0, -1, 0]) || [o[0], 0.12, o[2]]; PORT = [p[0], p[1] + 0.012, p[2]]; SYR = new THREE.Vector3(-0.3, 0.2, 1).normalize(); }
    port.position.set(...PORT); portBody.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), SYR);
    syr.position.set(...PORT); syr.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), SYR);
  }

  // Limb tourniquet band, high on the left thigh (V1/V2/V4/V7 brief), fitted to the skin section.
  const tqBand = (() => {
    const hip = AN.LEG.hipL, knee = AN.LEG.kneeL, c = [hip[0] + (knee[0] - hip[0]) * 0.28, hip[1] + (knee[1] - hip[1]) * 0.28, hip[2] + (knee[2] - hip[2]) * 0.28];
    const sec = cas.section(c[0], c[1], c[2], 48, ['thigh_l']), r = sec.reduce((a, b) => a + b, 0) / sec.length + 0.004;
    const m = new THREE.Mesh(new THREE.TorusGeometry(r, 0.008, 10, 48), webbingMaterial('#3c3a2c')); m.position.set(...c); m.rotation.y = Math.PI / 2; m.scale.set(1, 1, 2.2); m.visible = false; root.add(m); return m;
  })();

  // Instructional aim guide
  const guide = new THREE.Mesh(new THREE.CylinderGeometry(0.0025, 0.0025, 0.15, 10), new THREE.MeshBasicMaterial({ color: 0x8fbf6a, transparent: true, opacity: 0.55, depthTest: false }));
  guide.visible = false; guide.renderOrder = 5; root.add(guide);

  // Debug
  const dbg = new THREE.Group(); dbg.visible = false; root.add(dbg);
  const wire = (col) => new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), new THREE.MeshBasicMaterial({ color: col, wireframe: true, transparent: true, opacity: 0.7 }));
  const dSite = wire(0xff4040), dClean = wire(0xffb000), dHand = wire(0x40c0ff); dbg.add(dSite, dClean, dHand);

  // Camera presets follow the chosen site (left arm is viewed from the casualty's left).
  const siteOf = (S) => S?.site || curSite;
  const left = (S) => SITES[siteOf(S)]?.side === 'l' && SITES[siteOf(S)]?.limb === 'arm';
  const leg = (S) => SITES[siteOf(S)]?.limb === 'leg';
  const flip = (S, a) => (left(S) ? [Math.PI - a[0], a[1], a[2]] : a);
  const sitePos = (S) => (siteOf(S) ? AN.siteGeom(siteOf(S), S?.pose || { r: 1, l: 1 }).pos : SH.r);
  const PRESETS = {
    full: { t: () => [SH.r[0] + 0.32, 0.1, 0], land: [0.42, 0.8, 2.05], port: [1.05, 0.9, 2.4] },
    arm: { t: (S) => { const s = SH[left(S) ? 'l' : 'r']; return [s[0] + 0.24, 0.12, s[2] * 0.6]; }, get land() { return flip(curS, [0.14, 1.0, 0.92]); }, get port() { return flip(curS, [1.3, 0.95, 1.15]); } },
    site: { t: (S) => AN.add(sitePos(S), [0, 0.02, 0]), get land() { return flip(curS, leg(curS) ? [0.9, 0.85, 0.6] : [0.5, 0.88, 0.46]); }, get port() { return flip(curS, [0.7, 0.95, 0.62]); } },
    aim: { t: (S) => AN.add(sitePos(S), [0, 0.075, 0]), get land() { return flip(curS, leg(curS) ? [1.2, 0.45, 0.7] : [1.3, 0.42, 0.74]); }, get port() { return flip(curS, [1.3, 0.5, 0.95]); } },
    sharps: { t: () => { const p = sharps.position; return [p.x + 0.12, 0.1, p.z * 0.6]; }, get land() { return flip(curS, [0.45, 0.95, 0.85]); }, get port() { return flip(curS, [1.4, 0.95, 1.1]); } },
    port: { t: () => [PORT[0] - 0.06, PORT[1], PORT[2]], get land() { return flip(curS, [0.5, 1.0, 0.7]); }, get port() { return flip(curS, [0.85, 1.05, 0.9]); } },
  };
  let curS = null;

  // ---- derived geometry from state ----
  const outward = (s) => AN.scl(s.aimDir || [0, -1, 0], -1);
  const hubY = (s) => CONFIG.NEEDLE_M - (s.advM || 0) - (s.depthMm || 0) / 1000; // hub height above the skin along the needle
  function H(s) {
    if (!s) return {};
    const side = SITES[s.site]?.side || 'r', out = { hand: AN.handPos(side, s.pose?.[side] || 0), sharps: sharpsOpen() };
    if (s.site) out.site = AN.siteGeom(s.site, s.pose).pos;
    if (s.seatPos) {
      const u = outward(s), hy = hubY(s), at = (y) => AN.add(s.seatPos, AN.scl(u, y)), pull = s.driverPull || 0;
      out.hub = at(hy + 0.005);
      out.driverTop = at(hy + 0.01 + pull + 0.115);
      out.driverBody = at(hy + 0.01 + pull + 0.06);
      out.driverPush = out.driverBody;
      out.stylet = at(hy + 0.0105 + 0.002 * Math.max(0, s.styletTurns || 0));
      out.styletRest = at(hy + 0.04);
      out.styletCarry = s.styletPos || out.styletRest;
      out.u = u; out.seat = s.seatPos;
    }
    if (s.extOn) out.port = PORT;
    if (s.syringeOn) { const ax = [SYR.x, SYR.y, SYR.z], pt = (f) => AN.add(PORT, AN.scl(ax, sealAt(f) + 0.07)); out.plunger = pt(s.plunger || 0); out.plungerFull = pt(1); out.plungerEmpty = pt(0); }
    return out;
  }

  function sync(s, tol, mode, time) {
    curS = s;
    if (s && s.site !== curSite) { curSite = s.site; if (curSite) placePort(curSite); sharps.position.set(...sharpsAt(curSite)); }
    const pose = s?.pose || { r: 0, l: 0 }, pk = `${pose.r}|${pose.l}`;
    if (pk !== lastPose) { cas.blend('supine', AN.ARM_POSE.r, pose.r, AN.ARM_BONES.r); cas.blend('supine', AN.ARM_POSE.l, pose.l, AN.ARM_BONES.l); lastPose = pk; poseDirty = 0.15; }
    if (poseDirty > 0 && (poseDirty -= 1 / 60) <= 0) cas.bakeCollider();
    // Physiology cues (variant table; visual only)
    const ph = s ? physioNow(PHYSIO, s, s.variant) : null;
    uniforms.uPallor.value = ph?.pallor || 0; uniforms.uPallorX.value = -9;
    R.renderer.toneMappingExposure = s?.variant === 'V7' ? exposure0 * 0.5 : exposure0;
    tqBand.visible = !!(s && VARIANTS[s.variant]?.tq);
    uniforms.uWetOn.value = s && s.cleaned ? 1 : 0; if (s && s.cleanPos) uniforms.uWet.value.set(...s.cleanPos);
    uniforms.uSeatOn.value = s && s.inserted ? 1 : 0; if (s && s.seatPos) uniforms.uSeat.value.set(...s.seatPos);
    nset.visible = !!(s && s.seatPos);
    if (nset.visible) {
      const u = outward(s), L = CONFIG.NEEDLE_M, hy = hubY(s);
      nset.position.set(...s.seatPos); nset.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), V(u)); settle(nset, u, 0.06);
      shaft.scale.y = L; shaft.position.y = hy - L / 2;
      hub.position.y = hy + 0.0045; flange.position.y = hy;
      hubMat.color.setHex(CART[s.cart] || CART.yellow); cover.material.color.setHex(CART[s.cart] || CART.yellow);
      cover.visible = !s.uncapped; cover.position.y = hy - 0.016;
      styletCap.visible = !s.styletFree; styletCap.position.y = hy + 0.0105 + 0.002 * Math.max(0, s.styletTurns || 0); styletCap.rotation.y = (s.styletTurns || 0) * TAU;
      driver.visible = !!s.driverOn; driver.position.set(0, hy + 0.01 + (s.driverPull || 0), 0);
      if (s.drilling) driver.position.x += Math.sin(time * 173) * 0.0006;
      nset.updateMatrixWorld(true);
    }
    steadyHand.visible = !!(s && s.steadied && s.driverOn && s.site);
    if (steadyHand.visible) { const g = AN.siteGeom(s.site, s.pose), L = SITES[s.site], off = L.limb === 'arm' ? [0.1, 0, 0] : [0.09, 0, 0]; steadyHand.position.set(...AN.add(AN.add(g.pos, off), AN.scl(g.normal, 0.02))); }
    stylet.visible = !!(s && s.styletFree && !s.styletDisposed);
    if (stylet.visible) { const h = H(s); stylet.position.set(...h.styletCarry); stylet.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), V(h.u)); }
    const n = s?.site ? AN.siteGeom(s.site, s.pose).normal : [0, 1, 0];
    stab.visible = !!(s && s.secured && s.secureWith !== 'bulky');
    if (stab.visible) { stab.position.set(...AN.add(s.seatPos, AN.scl(n, 0.002))); stab.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), V(n)); settle(stab, n, 0.03); }
    bulky.visible = !!(s && s.secured && s.secureWith === 'bulky');
    if (bulky.visible) { bulky.position.set(...AN.add(s.seatPos, AN.scl(n, 0.012))); bulky.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), V(n)); }
    const ext = !!(s && s.extOn); port.visible = ext;
    if (ext) {
      const h = H(s), k = h.hub.map((v) => v.toFixed(4)).join() + s.extPrimed;
      if (k !== tubeKey) {
        tubeKey = k; if (tube) { root.remove(tube); tube.geometry.dispose(); }
        const a = V(h.hub), b = a.clone().add(V(h.u).multiplyScalar(0.03)), d = V(PORT), m = a.clone().lerp(d, 0.5).add(new THREE.Vector3(0, 0.05, 0));
        tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([a, b, m, d.clone().add(SYR.clone().multiplyScalar(-0.02)), d]), 64, 0.0026, 10), s.extPrimed ? tubeMat : tubeDry);
        tube.castShadow = true; root.add(tube);
      }
    } else if (tube) { root.remove(tube); tube = null; tubeKey = ''; }
    syr.visible = !!(s && s.syringeOn);
    if (syr.visible) {
      const f = Math.max(0, Math.min(1, s.flushMl / CONFIG.SYRINGE_ML)), so = sealAt(Math.min(s.plunger || 0, 1 - 1e-3));
      plunger.position.y = so; const fl = Math.max(0.0005, sealAt(f) - 0.012); fluid.scale.y = fl; fluid.position.y = 0.012 + fl / 2;
      flash.visible = !!s.aspirated && f < 0.05; if (flash.visible) { flash.scale.y = 0.004; flash.position.y = 0.014; }
    }
    // instructional guide (aim / advance) and debug spheres
    const key = s ? s.stepKey : null;
    guide.visible = !!(s && mode?.showTargets && s.seatPos && s.site && ['aim', 'adv'].includes(key));
    if (guide.visible) { const o = AN.scl(AN.targetDir(s.site, s.pose, SITES[s.site].angle), -1); guide.position.set(...AN.add(s.seatPos, AN.scl(o, 0.075))); guide.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), V(o)); guide.material.opacity = 0.35 + 0.25 * Math.sin(time * 4); }
    if (tol && s?.site) { const side = SITES[s.site].side; dSite.position.set(...AN.siteGeom(s.site, s.pose).pos); dSite.scale.setScalar(tol.siteRadiusM); dClean.position.set(...(s.cleanPos || dSite.position.toArray())); dClean.scale.setScalar(tol.cleanRadiusM); dHand.position.set(...AN.HAND_REST[side]); dHand.scale.setScalar(tol.armTolM); }
  }

  const HANDLE_KEYS = ['hand', 'driverTop', 'driverPush', 'driverBody', 'stylet', 'styletCarry', 'plunger', 'hub', 'port', 'sharps'];
  return {
    root, presets: PRESETS, HANDLE_KEYS,
    reset(S) { curS = S; curSite = undefined; },
    sync(api, t) { const S = api.S; if (S) S.stepKey = api.step?.key || null; sync(S, S ? api.T : null, S ? api.M : null, t); },
    handles: (S) => H(S),
    resolveDrop(api, sx, sy) {
      const S = api.S, h = H(S), tol = api.T, hit = cas.hit(sx, sy);
      const dHub = S.seatPos && S.inserted ? R.screenDist(h.hub, sx, sy) : null, dPort = S.extOn ? R.screenDist(h.port, sx, sy) : null;
      const wrist = hit && hit.side !== 'c' ? AN.dist(hit.point, cas.jointWorld(`hand_${hit.side}`).toArray()) : null;
      return { target: hit ? 'body' : 'none', point: hit?.point, part: hit?.part, bone: hit?.bone, side: hit?.side, wrist, dHub, dPort,
        px: (p) => R.screenDist(p, sx, sy), near: (dHub != null && dHub <= tol.snapPx * 1.5) || (dPort != null && dPort <= tol.snapPx * 1.5) };
    },
    tapHit(api, sx, sy) { const h = cas.hit(sx, sy); return h ? { point: h.point, part: h.part } : null; },
    step(dt, api) { const S = api?.S, ph = S ? physioNow(PHYSIO, S, S.variant) : null; cas.animate(dt, { rate: ph?.rr || 14, depth: 0.9 }); },
    dispose() { R.renderer.toneMappingExposure = exposure0; cas.dispose(); },
    targets(api, st, Hh, pulse) {
      const S = api.S, tol = api.T, out = [], c = '#f2c14e', g = '#8fd18b', k = st.key;
      if (k === 'pos' && S.site) out.push([AN.HAND_REST[SITES[S.site].side], tol.hitPx * 0.7, g, 'BELLY', true]);
      if ((k === 'find' && S.hintUsed[st.id]) || k === 'clean' || (k === 'hands' && !S.seatPos)) out.push([k === 'hands' && S.cleanPos ? S.cleanPos : Hh.site, 18 * pulse, c, 'SITE']);
      if (k === 'sharps') out.push([Hh.sharps, tol.hitPx * 1.5, g, 'SHARPS', true]);
      if (['secure', 'connect', 'check'].includes(k) && Hh.hub) out.push([Hh.hub, tol.hitPx * 0.7 * pulse, c, 'HUB']);
      if (k === 'asp' && !S.syringeOn && Hh.port) out.push([Hh.port, tol.hitPx * 0.7 * pulse, c, 'PORT']);
      return out;
    },
    debugTargets(api) { const S = api.S, o = [[sharpsOpen(), api.T.hitPx * 1.5, '#3fd0ff', 'sharps', true]]; ['R_HU', 'L_HU', 'R_PT', 'R_DT'].forEach((id) => o.push([AN.siteGeom(id, S?.pose).pos, 5, id === S?.site ? '#ff4040' : '#ff9090', id])); return o; },
    setDebug(v) { dbg.visible = v; },
  };
}
