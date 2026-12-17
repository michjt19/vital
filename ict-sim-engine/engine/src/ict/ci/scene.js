// ict/ci/scene.js — 3D scene for ICT 081-000-0037. Visual only: validators read state (index.js / steps.js), never meshes.
import { THREE, V, canvasTex } from '../../engine/render.js';
import { createCasualty } from '../../engine/casualty.js';
import { MAT, rbox, DEVICE_MODELS } from '../../engine/devices.js';
import * as AN from './anatomy.js';
import { vitalsAt } from './model.js';

const TAU = Math.PI * 2, UP = new THREE.Vector3(0, 1, 0);
export function createScene(R) {
  const root = new THREE.Group(); R.scene.add(root);
  const cas = createCasualty(R, { anchor: { bone: 'spine_03', x: -0.3, z: 0 }, shirt: false });
  AN.calibrate(cas);
  const A = AN.AN, std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.92, side: THREE.DoubleSide, ...o });

  // Clothing over the front of the chest, projected onto the skin.
  function sheet(x0, x1, z0, z1, off, mat, res = 16) {
    const g = new THREE.PlaneGeometry(1, 1, res, res), p = g.attributes.position.array;
    for (let i = 0; i < p.length; i += 3) {
      const x = x0 + (p[i] + 0.5) * (x1 - x0), z = z0 + (p[i + 1] + 0.5) * (z1 - z0), h = cas.probe([x, 1.2, z], [0, -1, 0]);
      p[i] = x; p[i + 1] = (h ? h[1] : A.front[1] * 0.6) + off; p[i + 2] = z;
    }
    g.computeVertexNormals(); g.computeBoundingSphere(); return new THREE.Mesh(g, mat);
  }
  const hw = A.nippleOff * 1.75;
  const cloth = sheet(A.x0 - 0.02, A.x0 + A.span, A.midZ - hw, A.midZ + hw, 0.008, std(0x5d6140)); root.add(cloth);
  const carrier = new THREE.Mesh(rbox(A.span * 0.7, 0.035, hw * 1.5, 0.012), std(0x4a4f35));
  carrier.position.set(A.x0 + A.span * 0.55, A.front[1] + 0.035, A.midZ); root.add(carrier);

  const disc = (r, mat) => new THREE.Mesh(new THREE.CircleGeometry(r, 40), mat);
  const lay = (m, p, n, off) => { const nn = V(n).normalize(); m.position.copy(V(p)).add(nn.clone().multiplyScalar(off)); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), nn); };
  const woundTex = canvasTex(128, 128, (g) => {
    const gr = g.createRadialGradient(64, 64, 4, 64, 64, 62);
    gr.addColorStop(0, 'rgba(30,0,2,1)'); gr.addColorStop(0.4, 'rgba(110,8,8,1)'); gr.addColorStop(0.75, 'rgba(150,30,25,0.7)'); gr.addColorStop(1, 'rgba(150,40,30,0)');
    g.clearRect(0, 0, 128, 128); g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  });
  const wound = disc(0.022, std(0xffffff, { map: woundTex, transparent: true, depthWrite: false, roughness: 0.35 }));
  lay(wound, A.wound, A.woundNormal, 0.002); root.add(wound);
  const bubble = new THREE.Mesh(new THREE.SphereGeometry(0.006, 12, 8), std(0xb8403a, { roughness: 0.15, transparent: true, opacity: 0.8 }));
  bubble.position.copy(V(A.wound)).add(V(A.woundNormal).multiplyScalar(0.006)); root.add(bubble);

  const sealG = new THREE.Group(); root.add(sealG);
  sealG.add(disc(0.062, std(0xeef2f5, { transparent: true, opacity: 0.85, roughness: 0.35, polygonOffset: true, polygonOffsetFactor: -2 })));
  const valve = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.013, 0.006, 24).rotateX(Math.PI / 2), MAT.polymer(0x2d3136)); valve.position.z = 0.004; sealG.add(valve);

  const wet = disc(0.028, std(0xb5793a, { transparent: true, opacity: 0.45, depthWrite: false, roughness: 0.2 })); root.add(wet);

  // Needle/catheter unit along the chest-wall normal at the chosen point.
  const unit = new THREE.Group(); root.add(unit);
  const hubMat = MAT.polymer(0xe07a2a, { roughness: 0.4 });
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.0055, 0.0055, 0.014, 20), hubMat); unit.add(hub);
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.0013, 0.0013, 1, 10), MAT.steel()); unit.add(shaft);

  const oxi = new THREE.Mesh(rbox(0.045, 0.026, 0.03, 0.008), MAT.polymer(0xe9eef2));
  { const p = A.joints.hand_l, h = cas.probe([p[0] + 0.07, 1.2, p[2]], [0, -1, 0]); oxi.position.set(p[0] + 0.07, (h ? h[1] : 0.06) + 0.012, p[2]); } root.add(oxi);
  const lock = new THREE.Mesh(rbox(0.04, 0.01, 0.014, 0.004), MAT.polymer(0x3aa35a));
  { const a = A.joints.lowerarm_r, b = A.joints.hand_r, x = (a[0] + b[0]) / 2, z = (a[2] + b[2]) / 2, h = cas.probe([x, 1.2, z], [0, -1, 0]); lock.position.set(x, (h ? h[1] : 0.1) + 0.006, z); } root.add(lock);
  const card = DEVICE_MODELS.dd1380(); card.visible = false; root.add(card);
  card.position.set(A.x0 + A.span * 0.7, A.front[1] + 0.03, A.midZ + A.nippleOff * 0.6); card.rotation.x = -1.2;

  const chestT = () => [A.x0 + A.span * 0.3, A.front[1], A.midZ - A.nippleOff * 0.5];
  const PRESETS = {
    full: { t: () => [A.x0 + A.span * 0.7, 0.1, A.midZ], land: [0.3, 1.0, 1.9], port: [1.2, 1.05, 2.4] },
    chest: { t: chestT, land: [Math.PI - 0.55, 1.0, 0.8], port: [Math.PI - 0.75, 1.05, 1.05] },
  };
  if (A.rs < 0) { PRESETS.chest.land[0] = 0.55; PRESETS.chest.port[0] = 0.75; }

  function sync(s, time) {
    const on = !!s;
    cloth.visible = !on || !s.exposed.anterior;
    carrier.visible = !on || s.carrierOn;
    wound.visible = on && s.exposed.anterior;
    bubble.visible = wound.visible && !s.seal;
    bubble.scale.setScalar(1 + 0.6 * Math.max(0, Math.sin(time * 2.2)));
    sealG.visible = on && !!s.seal;
    if (sealG.visible) lay(sealG, s.seal.point, A.woundNormal, 0.004);
    const prep = on && s.preps[s.preps.length - 1];
    wet.visible = !!(prep && prep.point && !s.ndc);
    if (wet.visible) lay(wet, prep.point, A.sites[prep.side][prep.site || 'ant'].normal, 0.002);
    unit.visible = !!(on && s.ndc?.point && s.withdrawn !== 'both');
    if (unit.visible) {
      const n = V(A.sites[s.ndc.side][s.ndc.site || 'ant'].normal).normalize(), inAt = s.tech ? 0.006 : 0.075;
      unit.position.copy(V(s.ndc.point)).add(n.clone().multiplyScalar(inAt)); unit.quaternion.setFromUnitVectors(UP, n);
      hubMat.color.setHex(s.ndc.device === 'n10' ? 0x6b6f45 : s.ndc.device === 'n18' ? 0x3aa35a : 0xe07a2a);
      const out = s.withdrawn === 'out', len = out ? 0.001 : s.tech ? 0.05 : 0.08;
      shaft.visible = !out; shaft.scale.y = len; shaft.position.y = s.tech ? len / 2 : -len / 2;
    }
    oxi.visible = !!(on && s.oximeter);
    lock.visible = !!(on && s.access);
    card.visible = !!(on && s.attached);
  }

  return {
    root, presets: PRESETS, HANDLE_KEYS: [],
    sync(api, t) { sync(api.S, t); },
    handles: () => ({}),
    resolveDrop(api, sx, sy) {
      const hit = cas.hit(sx, sy);
      if (hit) return { target: 'body', point: hit.point, part: hit.part, bone: hit.bone, side: hit.side };
      if (R.screenDist(A.wound, sx, sy) <= api.T.snapPx) return { target: 'body', point: A.wound, part: 'torso', near: true };
      return { target: 'none' };
    },
    tapHit(api, sx, sy) { const h = cas.hit(sx, sy); return h ? { point: h.point, part: h.part } : null; },
    step(dt, api) { const S = api?.S; cas.animate(dt, { rate: S ? vitalsAt(S, S.simTime).rr : 20, depth: 1.1 }); },
    dispose() { cas.dispose(); },
    // Instructional rings for the wound only. Decompression sites are never highlighted (D3: no cue toward one site).
    targets(api, st, H, pulse) {
      const S = api.S;
      return S.exposed.anterior && !S.sealAt ? [[A.wound, api.T.hitPx * 0.8 * pulse, '#f2c14e', 'WOUND']] : [];
    },
    debugTargets() { return [[A.wound, 6, '#ff4040', 'wound'], ...['L', 'R'].flatMap((k) => ['ant', 'lat'].map((x) => [A.sites[k][x].pos, 5, '#ff4040', k + ' ' + x]))]; },
    setDebug() {},
    casualty: cas,
  };
}
