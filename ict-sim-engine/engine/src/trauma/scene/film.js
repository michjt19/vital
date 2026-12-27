// film.js — trauma lane scene: the film look. A color grade worked out inside each material (so it costs no extra pass), dust and smoke in the
// air, and the jolt when a shell lands close: the view shakes and dirt trickles off the roof. Looks only; nothing here changes the run.
import { THREE } from '../../engine/render.js';

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
// Late winter afternoon: less orange, cold shadows, light a touch warm, a little more contrast.
export function grade(renderer) {
  const at = 'vec3 CustomToneMapping( vec3 color ) { return color; }', chunk = THREE.ShaderChunk.tonemapping_pars_fragment;
  if (chunk.includes(at)) THREE.ShaderChunk.tonemapping_pars_fragment = chunk.replace(at, `vec3 CustomToneMapping( vec3 color ) {
  vec3 c = ACESFilmicToneMapping( color ); float l = dot( c, vec3( 0.2126, 0.7152, 0.0722 ) );
  c = mix( vec3( l ), c, 0.80 );
  c *= mix( vec3( 0.90, 1.0, 1.13 ), vec3( 1.03, 1.0, 0.955 ), smoothstep( 0.0, 0.34, l ) );
  return clamp( mix( c, c * c * ( 3.0 - 2.0 * c ) * 1.12, 0.22 ), 0.0, 1.0 ); }`);
  else if (!chunk.includes('0.80 );\n  c *= mix')) throw new Error('lane scene: this three.js has a different tone mapping block');
  renderer.toneMapping = THREE.CustomToneMapping;
}

const soft = (size, stops) => { const cv = document.createElement('canvas'); cv.width = cv.height = size; const g = cv.getContext('2d'), r = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2); for (const [k, c] of stops) r.addColorStop(k, c); g.fillStyle = r; g.fillRect(0, 0, size, size); return cv; };
const picture = (cv) => { const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t; };
// Uneven smoke: many soft blots on one small picture.
function smokePicture() { const cv = document.createElement('canvas'); cv.width = cv.height = 192; const g = cv.getContext('2d'); let s = 11; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 90; i++) { const a = r() * 6.28, d = Math.sqrt(r()) * 58, x = 96 + Math.cos(a) * d, y = 96 + Math.sin(a) * d * 0.8, q = 14 + r() * 26, b = g.createRadialGradient(x, y, 0, x, y, q); b.addColorStop(0, 'rgba(255,255,255,0.075)'); b.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = b; g.fillRect(0, 0, 192, 192); } return picture(cv); }

const DUST = 70, CRUMBS = 44, BOX = { x: [-2.4, 3.2], y: [0.1, 1.9], z: [-0.95, 0.95] };
export function air(scene, { calm }) {
  let seed = 5; const rnd = (a, b) => a + (b - a) * ((seed = (seed * 16807) % 2147483647) / 2147483647), pick = () => [rnd(...BOX.x), rnd(...BOX.y), rnd(...BOX.z)];
  const cloud = (name, n, size, color, opacity) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(n * 3), 3)); const o = new THREE.Points(g, new THREE.PointsMaterial({ map: picture(soft(32, [[0, 'rgba(255,255,255,1)'], [0.4, 'rgba(255,255,255,0.7)'], [1, 'rgba(255,255,255,0)']])), size, color, opacity, transparent: true, depthWrite: false })); o.name = name; o.frustumCulled = false; scene.add(o); return o; };
  const dust = cloud('dust', DUST, 0.011, 0xe9dfcb, 0.34), crumbs = cloud('crumbs', CRUMBS, 0.017, 0x4a3b2c, 0.95), D = Array.from({ length: DUST }, () => ({ p: pick(), w: rnd(0, 6.28) })), C = Array.from({ length: CRUMBS }, () => ({ p: [0, -9, 0], v: 0, wait: 0, on: false }));
  const map = smokePicture(), smoke = [[6.6, 1.3, 0.2, 2.6, 0.30], [8.4, 1.7, -0.3, 3.4, 0.36], [4.6, 2.5, 0.1, 2.4, 0.16], [-2.9, 0.9, 0.3, 1.7, 0.10]].map(([x, y, z, w, a], i) => { const o = new THREE.Sprite(new THREE.SpriteMaterial({ map, color: 0x9ea3a4, transparent: true, opacity: a, depthWrite: false, rotation: i * 1.7 })); o.name = 'smoke' + i; o.position.set(x, y, z); o.scale.setScalar(w); scene.add(o); return { o, x, y, w, a }; });
  let t = 0, jolt = 0; const still = new THREE.Quaternion(), turn = new THREE.Euler();
  return {
    // A shell close by. near: how close (0 to 1); under: where he and the medic are (x), so the dirt falls in sight.
    jolt(near, under) { if (calm) return; jolt = Math.max(jolt, near); C.forEach((c, i) => { c.on = i < CRUMBS * near; c.p = [under + rnd(-1.1, 1.1), rnd(1.45, 1.75), rnd(-0.55, 0.75)]; c.v = 0; c.wait = 0.10 + rnd(0, 0.9) ** 2; }); },
    shake(camera) { if (jolt < 0.004) return; const k = jolt * jolt * 0.016; still.setFromEuler(turn.set(k * Math.sin(t * 61) + k * 0.6 * Math.sin(t * 97), k * 0.7 * Math.sin(t * 73), k * 0.9 * Math.sin(t * 53))); camera.quaternion.multiply(still); camera.position.y += k * 0.35 * Math.sin(t * 67); },
    step(dt) {
      t += dt; jolt *= Math.exp(-dt * 3.2); const slow = calm ? 0 : 1;
      { const P = dust.geometry.attributes.position; D.forEach((d, i) => { const [x, y, z] = d.p; P.setXYZ(i, x + slow * 0.10 * Math.sin(t * 0.21 + d.w), y + slow * 0.07 * Math.sin(t * 0.33 + d.w * 2), z + slow * 0.08 * Math.cos(t * 0.27 + d.w)); }); P.needsUpdate = !!slow || t < 0.1; }
      { const P = crumbs.geometry.attributes.position; let any = false; C.forEach((c, i) => { if (c.on) { any = true; c.wait -= dt; if (c.wait < 0) { c.v += 9.8 * dt; c.p[1] -= c.v * dt; if (c.p[1] < 0.02) c.on = false; } } P.setXYZ(i, c.p[0], c.on && c.wait < 0 ? c.p[1] : -9, c.p[2]); }); crumbs.visible = any || t < 0.1; P.needsUpdate = any || t < 0.1; }
      smoke.forEach((s, i) => { s.o.position.x = s.x + slow * 0.5 * Math.sin(t * 0.06 + i * 2.1); s.o.position.y = s.y + slow * 0.12 * Math.sin(t * 0.11 + i); s.o.material.rotation = i * 1.7 + slow * t * 0.018 * (i % 2 ? 1 : -1); s.o.material.opacity = s.a * (0.8 + 0.2 * Math.sin(t * 0.17 + i * 1.3)) * clamp(1 + jolt); });
    },
  };
}

