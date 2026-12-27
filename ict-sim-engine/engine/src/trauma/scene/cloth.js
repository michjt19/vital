// cloth.js — trauma lane scene: the shared material for uniforms and gear, and how stored light reaches every material.
// Two kinds of light, both worked out ahead of time by tools/bake_light.mjs:
//   things that never move   one color per point (attribute `gi`)
//   things that move         sampled where they are now (LOCAL, from light.js) times how open each point is (attribute `ao`)
// Mud, grime and blood are placed by where a point was when he lay flat (`refp`), so they stay put when he is moved.
import { THREE } from '../../engine/render.js';
import * as TX from './textures.js';
import { stored, putAway } from './texture-store.js';

export const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const T = {};
const KINDS = ['mud', 'earth', 'wood', 'burlap', 'weave', 'nylon', 'camo'];
export async function makeTextures(each, kinds = KINDS) { for (const [i, k] of kinds.entries()) {
  if (!T[k]) { const kept = await stored(k); if (!T[k]) { T[k] = kept || TX[k](); if (!kept) putAway(k, T[k]); } }
  await each((i + 1) / kinds.length); } }
// The patterns outlive a visit to the lane, and each one remembers every 3D view that drew it. Without this, a closed view (about 285 MB
// of graphics memory) could never be freed. The patterns themselves stay and go to the next view as they are.
export const releaseTextures = () => { for (const t of Object.values(T)) for (const m of t.isTexture ? [t] : Object.values(t)) m.dispose(); };

const four = () => [V3(), V3(), V3(), V3()];
// Light where a thing is now: two samples, a at x = ax.x and b at ax.x + 1/ax.y, each a color plus how it changes with facing. ax.z = floor height.
export const localLight = () => ({ a: { value: four() }, b: { value: four() }, ax: { value: V3(0, 1, 0) } });
export const LOCAL = { him: localLight(), me: localLight() }; // the casualty and his gear; the medic's own arms and what they hold
// Blood soaking cloth and ground: up to four round patches (places are where he lay flat).
export const STAIN = { at: { value: [V3(9, 9, 9), V3(9, 9, 9), V3(9, 9, 9), V3(9, 9, 9)] }, r: { value: [0, 0, 0, 0] } };
// Breathing: how far the chest wall is out now (meters). Shirt opening: x = cut from hem to neck, y = front laid open, z = back laid open (0 to 1).
export const BREATH = { value: 0 }, OPEN = { value: V3() };
// Openings in the uniform: left sleeve and left knee (torn), right shin (cut for an IO needle). Rest-space place and how wide open (m).
export const TEAR = { sleeve: { value: new THREE.Vector4(9, 9, 9, 0) }, knee: { value: new THREE.Vector4(9, 9, 9, 0) }, shin: { value: new THREE.Vector4(9, 9, 9, 0) } };
// Casualty parts pressing on the ground: the floor darkens under them. xyz + radius, moved by body.js.
export const CONTACT = { value: Array.from({ length: 12 }, () => new THREE.Vector4(0, 9, 0, 0)) };

const VERT_LIGHT = `
varying vec3 vGI; varying float vOpen;
#ifdef MOVES
attribute float ao; uniform vec3 uLA[4]; uniform vec3 uLB[4]; uniform vec3 uLX;
vec3 localLight(vec3 p, vec3 n) { float t = clamp((p.x - uLX.x) * uLX.y, 0.0, 1.0);
  vec3 e = mix(uLA[0], uLB[0], t) + mix(uLA[1], uLB[1], t) * n.x + mix(uLA[2], uLB[2], t) * n.y + mix(uLA[3], uLB[3], t) * n.z;
  float near = clamp((p.y - uLX.z) / 0.26, 0.0, 1.0), down = clamp(0.45 - 0.75 * n.y, 0.0, 1.0);
  return max(e, vec3(0.015)) * ao * mix(1.0, mix(0.10, 1.0, near), down); }
#else
attribute vec3 gi;
#endif
#ifdef GROUND
uniform vec4 uTouch[12];
float touched(vec3 p) { float k = 1.0; for (int i = 0; i < 12; i++) { vec3 d = uTouch[i].xyz - p; float r = uTouch[i].w, h = max(length(d), r); k *= 1.0 - 0.80 * clamp(r * r / (h * h) * clamp(d.y / h + 0.35, 0.0, 1.0), 0.0, 1.0); } return k; }
#endif
`;
// Adds the stored light to any three.js material. o.moves: it moves. o.ground: darkens under him. o.whose: which local light. o.ref (cloth only): 'attr' = tied to his bones, 'self' = a loose thing, 'world' = never moves.
export function lit(sh, o = {}) {
  const loc = LOCAL[o.whose || 'him']; sh.uniforms.uLA = loc.a; sh.uniforms.uLB = loc.b; sh.uniforms.uLX = loc.ax; sh.uniforms.uTouch = CONTACT; sh.uniforms.uBreath = BREATH;
  const defs = (o.moves ? '#define MOVES\n' : '') + (o.ground ? '#define GROUND\n' : '');
  sh.vertexShader = defs + sh.vertexShader
    .replace('#include <common>', `#include <common>${VERT_LIGHT}${o.breath ? 'attribute float br; uniform float uBreath;' : ''}`)
    .replace('#include <begin_vertex>', `#include <begin_vertex>\n${o.breath ? 'transformed += objectNormal * br * uBreath;' : ''}`)
    .replace('#include <project_vertex>', `#include <project_vertex>
{ vec3 wN = normalize(mat3(modelMatrix) * objectNormal), wP = (modelMatrix * vec4(transformed, 1.0)).xyz;
#ifdef MOVES
  vGI = localLight(wP, wN); vOpen = ao;
#else
  vGI = gi * gi * 6.0; vOpen = 1.0;
#endif
#ifdef GROUND
  float tk = touched(wP); vGI *= tk; vOpen = tk;
#endif
}`);
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vGI; varying float vOpen;')
    .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
irradiance += vGI;
#if defined( RE_IndirectSpecular )
radiance *= clamp(dot(vGI, vec3(0.333)) * 0.22, 0.02, 1.0); iblIrradiance *= 0.0;
#endif`);
}
export const litKey = (o) => `${o.moves ? 'm' : 's'}${o.ground ? 'g' : ''}${o.breath ? 'b' : ''}${o.whose || ''}${o.ref || ''}`;
// Any plain three.js material with stored light.
export function withLight(m, o = {}) { m.onBeforeCompile = (sh) => lit(sh, o); m.customProgramCacheKey = () => 'lit' + litKey(o); return m; }

// Uniform cloth and nylon gear: camouflage and weave are sampled in the garment's own space (no seams), then grime that
// gathers low down, then blood. o.cut: 'boot' drops the part of the trousers inside the boot; 'shirt' opens the shirt (OPEN).
export function fabric(o = {}) {
  const f = T[o.weave || 'weave'], l = { moves: o.moves, breath: o.breath, whose: o.whose, ref: o.ref || (o.moves ? 'self' : 'world') };
  const m = new THREE.MeshLambertMaterial({ color: o.color ?? 0xffffff, side: o.side ?? THREE.DoubleSide, normalMap: o.normalMap || null, aoMap: o.aoMap || null });
  if (o.normalScale) m.normalScale.set(o.normalScale, o.normalScale);
  m.userData.fabric = o; // what it was made from, so squad.js can make a still copy
  const place = l.ref === 'attr' ? 'refp' : l.ref === 'self' ? 'position' : '(modelMatrix * vec4(transformed, 1.0)).xyz';
  const cutV = o.cut === 'boot' ? 'attribute float cut; varying float vCut;' : '', shirt = o.cut === 'shirt';
  m.onBeforeCompile = (sh) => {
    lit(sh, l);
    Object.assign(sh.uniforms, { uCamo: { value: T.camo }, uWn: { value: f.normalMap }, uB: STAIN.at, uBR: STAIN.r, uOpen: OPEN, uTear: shirt ? TEAR.sleeve : TEAR.knee, uTear2: TEAR.shin, uTorso: { value: o.torso || new THREE.Vector4() },
      uF: { value: new THREE.Vector4(o.wscale || 9, o.mudTop ?? 0.24, o.grime ?? 0, o.wn ?? 0.35) }, uCam: { value: o.camo === false ? 0 : 1 } });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vR; varying vec3 vRN; varying vec3 vW; ${cutV} ${l.ref === 'attr' ? 'attribute vec3 refp;' : ''}${shirt ? 'uniform vec3 uOpen; uniform vec4 uTorso;' : ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvR = position; vRN = normal; ${cutV ? 'vCut = cut;' : ''}${shirt ? `
{ // the laid-open edges stand off his skin
  float a = atan(position.x, position.z - uTorso.z), up = (position.y - uTorso.x) / (uTorso.y - uTorso.x); float d = min(abs(a + 0.010 + 0.75 * uOpen.y), abs(a - 0.010 - 1.92 * uOpen.y)), e = min(abs(a - 3.14159 + 1.25 * uOpen.z), abs(a + 3.14159 - 0.25 * uOpen.z));
  transformed += objectNormal * step(abs(position.x), uTorso.w) * smoothstep(1.02, 0.80, up) * (0.016 * smoothstep(0.42, 0.10, d) * uOpen.y + 0.012 * smoothstep(0.35, 0.10, e) * uOpen.z); }` : ''}`)
      .replace('#include <project_vertex>', `#include <project_vertex>\nvW = ${place};`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vR; varying vec3 vRN; varying vec3 vW; ${cutV.replace('attribute float cut;', '')} uniform sampler2D uCamo, uWn; uniform vec3 uB[4]; uniform float uBR[4]; uniform vec4 uF; uniform float uCam; uniform vec3 uOpen; uniform vec4 uTorso, uTear, uTear2; vec3 gT; float gTee = 0.0, gIn = 0.0;
vec4 tri(sampler2D t, float s) { vec3 w = pow(abs(normalize(vRN)), vec3(5.0)); w /= (w.x + w.y + w.z); return texture2D(t, vR.zy * s) * w.x + texture2D(t, vR.xz * s) * w.y + texture2D(t, vR.xy * s) * w.z; }`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
${cutV ? 'if (vCut > 0.0) discard;' : ''}${shirt ? `
{ // uTorso: hem height, neck height, depth of the body's middle, half width at the armpit
  float up = (vR.y - uTorso.x) / (uTorso.y - uTorso.x), a = atan(vR.x, vR.z - uTorso.z), fray = (texture2D(uCamo, vR.xy * 9.0).a - 0.5) * 0.10; bool trunk = abs(vR.x) < uTorso.w;
  float lo = -(0.010 + 0.75 * uOpen.y) - fray * uOpen.y, hi = 0.010 + 1.92 * uOpen.y + fray * uOpen.y, top = uOpen.x * 0.94;
  if (trunk && up < top && a > lo && a < hi) discard;
  float bk = 3.14159 - 1.25 * uOpen.z + fray, bl = -3.14159 + 0.25 * uOpen.z; if (trunk && uOpen.z > 0.0 && up < 0.90 && (a > bk || a < bl)) discard;
  // the T-shirt under it, cut a little shorter, shows along the edge
  if (trunk && uOpen.y > 0.05 && up < top + 0.05) gTee = max(gTee, step(lo - 0.13, a) * step(a, hi + 0.13)); if (trunk && uOpen.z > 0.05 && up < 0.94) gTee = max(gTee, max(step(bk - 0.12, a), step(a, bl + 0.10))); }` : ''}${o.cut ? `
{ float d = length((vR - uTear.xyz) * vec3(1.0, 0.72, 0.8)) + (texture2D(uCamo, vR.xy * 7.0).a - 0.5) * uTear.w * 0.9; if (d < uTear.w) discard; gIn = smoothstep(0.050 + uTear.w * 1.6, uTear.w, d); }` : ''}${o.cut === 'boot' ? `
{ vec3 q = abs(vR - uTear2.xyz) * vec3(1.15, 0.72, 0.40); if (uTear2.w > 0.0 && length(q) + (texture2D(uCamo, vR.xy * 9.0).a - 0.5) * 0.006 < uTear2.w) discard; }` : ''}`)
      .replace('irradiance += vGI;', 'irradiance += max(vGI, vec3(0.42, 0.40, 0.36) * gIn); // a tear lets daylight into the sleeve')
      .replace('#include <aomap_fragment>', 'vec3 lit0 = reflectedLight.indirectDiffuse;\n#include <aomap_fragment>\nreflectedLight.indirectDiffuse = max(reflectedLight.indirectDiffuse, lit0 * 0.7 * gIn); // the stored fold shade is black inside the sleeve')
      .replace('#include <map_fragment>', `{ vec4 cm = tri(uCamo, 2.5); gT = tri(uWn, uF.x).xyz; diffuseColor.rgb *= mix(vec3(1.0), cm.rgb, uCam); ${shirt ? 'diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.235, 0.165, 0.095), gTee);' : ''}
 float n = cm.a, n2 = gT.z; diffuseColor.rgb *= 0.80 + 0.42 * n2; float low = smoothstep(uF.y, 0.0, vW.y), g = smoothstep(0.60, 0.26, n * 0.8 + n2 * 0.2 - low * 0.30 - uF.z);
 vec3 mudc = mix(vec3(0.050, 0.036, 0.024), vec3(0.135, 0.103, 0.070), n2); diffuseColor.rgb = mix(diffuseColor.rgb, mudc, g * 0.86);
${l.ref === 'attr' && !o.whose ? ` for (int i = 0; i < 4; i++) { vec3 q = vW - uB[i]; q.y *= 0.75; float d = length(q) / max(uBR[i], 0.0001) + (n * 0.6 + n2 * 0.4 - 0.5) * 0.85, b = smoothstep(1.0, 0.80, d);
  diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.036, 0.0038, 0.0032), vec3(0.016, 0.001, 0.001), smoothstep(0.75, 0.05, d)) * (0.7 + 0.6 * n2), b * 0.95); }` : ''} }`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n{ vec2 tn = gT.xy * 2.0 - 1.0; vec3 dx = dFdx(-vViewPosition), tx = normalize(dx - normal * dot(normal, dx)), ty = cross(normal, tx); normal = normalize(normal + (tx * tn.x + ty * tn.y) * uF.w); }')
      .replace('#include <opaque_fragment>', `{ float fr = pow(1.0 - abs(dot(normalize(vViewPosition), normal)), 4.0); outgoingLight += fr * ${(o.rim ?? 0.05).toFixed(3)} * vGI; }\n#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => `cloth${o.cut || ''}${o.rim ?? ''}${litKey(l)}`;
  return m;
}

// Smooth normals across duplicate points (picture seams).
export function smooth(g) {
  g.computeVertexNormals(); const P = g.attributes.position, N = g.attributes.normal, sum = new Map();
  const key = (i) => `${Math.round(P.getX(i) * 2e4)},${Math.round(P.getY(i) * 2e4)},${Math.round(P.getZ(i) * 2e4)}`;
  for (let i = 0; i < P.count; i++) { const k = key(i), a = sum.get(k) || [0, 0, 0]; a[0] += N.getX(i); a[1] += N.getY(i); a[2] += N.getZ(i); sum.set(k, a); }
  for (let i = 0; i < P.count; i++) { const a = sum.get(key(i)), l = Math.hypot(...a) || 1; N.setXYZ(i, a[0] / l, a[1] / l, a[2] / l); }
  return g;
}
