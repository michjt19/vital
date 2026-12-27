// skin.js — medical lane scene: how his skin looks. Hives, flushing, paleness, sweat, swollen lips and eyelids, and the sting on his forearm.
// The hives are worked out once, on the graphics chip, into a picture laid over his whole body; how many show is one number (0 to 1).
// Looks only: what the medic finds comes from the rules (content.js WORDS).
import { THREE, GLSL_NOISE } from '../../engine/render.js';
import { HINGE, SLIDE } from '../../engine/casemouth.js';

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), n3 = (v) => `vec3(${[v.x, v.y, v.z].map((k) => k.toFixed(4)).join(', ')})`;
export const LIPS = V3(0, 0.8515, 0.158); // the middle of his mouth, on the body as it was modelled
export const newLook = () => ({ hives: { value: 0 }, flush: { value: 0 }, pale: { value: 0 }, blue: { value: 0 }, swell: { value: 0 }, sweat: { value: 0 }, breath: { value: 0 }, sting: { value: V3(9, 9, 9) }, blink: { value: 0 }, talk: { value: 0 } });

// His eyelids close about the middle of each eye, and his lower face turns with the jaw when he talks (weights: people.js, engine/casemouth.js).
export const FACE_VERT = `attribute vec4 lid; attribute vec2 jaw; varying float vIn; uniform float uBlink; uniform float uTalk;
vec3 faceMove(vec3 p) { vIn = jaw.y; if (lid.w != 0.0) { float a = lid.w * uBlink, c = cos(a), s = sin(a); vec2 d = p.yz - lid.yz; p.yz = lid.yz + vec2(d.x * c - d.y * s, d.x * s + d.y * c); }
  if (jaw.x > 0.0 && uTalk > 0.0) { float a = jaw.x * uTalk * ${THREE.MathUtils.degToRad(21).toFixed(5)}, c = cos(a), s = sin(a); vec2 d = p.yz - vec2(${HINGE.map((v) => v.toFixed(4)).join(', ')}); p.yz = vec2(${HINGE.map((v) => v.toFixed(4)).join(', ')}) + vec2(d.x * c - d.y * s, d.x * s + d.y * c) + vec2(${SLIDE.map((v) => v.toFixed(4)).join(', ')}) * jaw.x * uTalk; } return p; }`;
// lashes and anything else that only follows the eyelids
export function lidded(m, look) { m.onBeforeCompile = (sh) => { sh.uniforms.uBlink = look.blink; sh.uniforms.uTalk = look.talk; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + FACE_VERT).replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed = faceMove(transformed);'); }; m.customProgramCacheKey = () => 'med-lid'; return m; }

// r: a hive here, g: the red skin round it, b: which hive (the ones with the lowest number come out first). Laid out like his skin picture (uv).
export function hivesPicture(renderer, geometries, size = 1024) {
  const target = new THREE.WebGLRenderTarget(size, size, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, depthBuffer: false }), scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const mat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, depthTest: false,
    vertexShader: 'varying vec3 vR; void main() { vR = position; gl_Position = vec4(uv * 2.0 - 1.0, 0.0, 1.0); }',
    fragmentShader: `varying vec3 vR; ${GLSL_NOISE}
void field(vec3 p, float size, float few, inout vec3 o) {
  vec3 q = p + (vec3(vnoise(p * 95.0), vnoise(p * 95.0 + 7.0), vnoise(p * 95.0 + 19.0)) - 0.5) * 0.013, g = q / size, c = floor(g);
  for (int i = -1; i < 2; i++) for (int j = -1; j < 2; j++) for (int k = -1; k < 2; k++) {
    vec3 b = c + vec3(float(i), float(j), float(k)); float id = hsh(b + 0.31); if (id > few) continue;
    vec3 m = b + vec3(hsh(b + 3.1), hsh(b + 5.7), hsh(b + 9.2)); float r = mix(0.20, 0.66, hsh(b + 1.7)), d = length(g - m) / r, w = 1.0 - smoothstep(0.62, 1.0, d), f = 1.0 - smoothstep(0.9, 2.1, d);
    if (w > o.r || (w == o.r && f > o.g)) o.b = id / few; o.r = max(o.r, w); o.g = max(o.g, f); }
}
void main() { vec3 o = vec3(0.0, 0.0, 1.0); field(vR, 0.034, 0.62, o); vec3 s = vec3(0.0, 0.0, 1.0); field(vR + 4.0, 0.017, 0.30, s); if (s.r > o.r) o = vec3(s.r * 0.8, max(o.g, s.g * 0.7), s.b); gl_FragColor = vec4(o, 1.0); }` });
  for (const g of geometries) { const m = new THREE.Mesh(g, mat); m.frustumCulled = false; scene.add(m); }
  const was = renderer.getRenderTarget(), clear = renderer.getClearColor(new THREE.Color()), a = renderer.getClearAlpha(), tone = renderer.toneMapping; renderer.toneMapping = THREE.NoToneMapping; renderer.setRenderTarget(target); renderer.setClearColor(0x0000ff, 1); renderer.clear(); renderer.render(scene, cam); renderer.setRenderTarget(was); renderer.setClearColor(clear, a); renderer.toneMapping = tone; mat.dispose();
  return target;
}

// look: his own set of numbers (newLook). hives: the picture above, or null for a person without any. eyes: the middles of his two eyes, as modelled.
export function skinMaterial(map, color, look, { hives = null, eyes = [], chest = false, scalp = null, face = false } = {}) {
  const m = new THREE.MeshStandardMaterial({ map, color, roughness: 0.60, envMapIntensity: 0.6 }), key = `med-skin|${!!hives}|${chest}|${eyes.map((e) => e.toArray().map((v) => v.toFixed(3))).join()}|${scalp != null}|${face}`;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uHives: look.hives, uFlush: look.flush, uPale: look.pale, uBlue: look.blue, uSwell: look.swell, uSweat: look.sweat, uBreath: look.breath, uSting: look.sting, uBlink: look.blink, uTalk: look.talk, ...(hives ? { uMap2: { value: hives } } : {}), ...(scalp != null ? { uHair: { value: new THREE.Color(scalp) } } : {}) });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vR; varying vec2 vU; uniform float uSwell; uniform float uBreath; uniform vec3 uSting; ${chest ? 'attribute float br;' : ''}${face ? FACE_VERT : ''}${scalp != null ? 'attribute float scalp; varying float vScalp;' : ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvR = position; vU = uv; ${chest ? 'transformed += objectNormal * br * uBreath;' : ''}${scalp != null ? 'vScalp = scalp;' : ''}
{ vec3 q = (position - ${n3(LIPS)}) * vec3(30.0, 70.0, 48.0); float k = exp(-dot(q, q)); transformed += (objectNormal * 0.55 + vec3(0.0, 0.0, 0.45)) * k * uSwell * 0.0062; } // lips${face ? '\ntransformed = faceMove(transformed);' : ''}\n{
${eyes.map((e) => `{ vec3 e = (position - ${n3(e)}) * vec3(34.0, 44.0, 34.0); transformed += objectNormal * exp(-dot(e, e)) * smoothstep(0.003, 0.012, abs(position.y - ${e.y.toFixed(4)})) * uSwell * 0.0022; }`).join('\n')}
  float s = length(position - uSting); transformed += objectNormal * 0.0026 * smoothstep(0.017, 0.006, s); }`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vR; varying vec2 vU; uniform float uHives, uFlush, uPale, uBlue, uSwell, uSweat; uniform vec3 uSting; ${face ? 'varying float vIn; uniform float uTalk;' : ''} ${hives ? 'uniform sampler2D uMap2;' : ''} ${scalp != null ? 'varying float vScalp; uniform vec3 uHair;' : ''} float gWet = 0.0, gUp = 0.0;\n${GLSL_NOISE}`)
      .replace('#include <map_fragment>', `#include <map_fragment>
{ float a = vnoise(vR * 26.0), b = vnoise(vR * 420.0); vec3 c = diffuseColor.rgb; c *= 0.95 + 0.10 * b;
  float blotch = smoothstep(0.30, 0.70, a * 0.6 + vnoise(vR * 9.0) * 0.4); c *= mix(vec3(1.0), vec3(1.02, 0.88, 0.87), uFlush * (0.45 + 0.55 * blotch));
${hives ? `  vec3 h = texture2D(uMap2, vU).rgb; float few = 1.0 - 0.52 * smoothstep(0.80, 0.86, vR.y), on = smoothstep(0.0, 0.10, uHives * few - h.b * 0.96), w = h.r * on, f = h.g * on; vec3 hs = texture2D(uMap2, vU, 1.2).rgb; gUp = hs.r * smoothstep(0.0, 0.30, uHives * few - hs.b * 0.96) * mix(0.6, 1.0, few); // the raised part from a softer copy: no hard edge to catch the light
  c = mix(c, c * vec3(1.0, 0.54, 0.51), f * 0.90); c = mix(c, c * vec3(1.06, 1.42, 1.40) + vec3(0.036, 0.020, 0.018), w * 0.85);` : ''}
  float g = dot(c, vec3(0.30, 0.59, 0.11)); c = mix(c, mix(vec3(g), c, 0.52) * vec3(1.02, 1.03, 1.05) + vec3(0.02, 0.022, 0.026), uPale);
  vec3 q = (vR - ${n3(LIPS)}) * vec3(38.0, 96.0, 48.0); float lip = exp(-dot(q, q)); c = mix(c, c * vec3(1.05, 0.82, 0.84), lip * uSwell * 0.55); c = mix(c, c * vec3(0.72, 0.74, 0.98), max(lip * uBlue, uBlue * 0.16));
  float s = length(vR - uSting) + (vnoise(vR * 300.0) - 0.5) * 0.0022; c = mix(c, c * vec3(1.0, 0.50, 0.46), smoothstep(0.034, 0.012, s) * 0.85); c = mix(c, vec3(0.62, 0.34, 0.29), smoothstep(0.0075, 0.0045, s) * 0.55); c = mix(c, vec3(0.16, 0.03, 0.02), smoothstep(0.0013, 0.0007, s)); gUp = max(gUp, smoothstep(0.012, 0.006, s));
${scalp != null ? '  float grain = vnoise(vR * 900.0); c = mix(c, uHair, smoothstep(0.3, 0.7, vScalp + (grain - 0.5) * 0.25) * (0.8 + 0.2 * grain));' : ''}
${face ? '  c = mix(c, vec3(0.085, 0.018, 0.016), vIn * smoothstep(0.0, 0.10, uTalk)); // inside his mouth' : ''}
  gWet = uSweat * (0.5 + 0.5 * smoothstep(0.45, 0.75, vnoise(vR * 210.0))); diffuseColor.rgb = c; }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor - 0.08 * gUp, 0.24, gWet * 0.7);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{ vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition); float wide = max(length(px), length(py)), h = gUp * 0.0016 + vnoise(vR * 900.0) * 0.00010 * smoothstep(0.0009, 0.0003, wide), dx = dFdx(h), dy = dFdy(h); vec3 r1 = cross(py, normal), r2 = cross(normal, px); float det = dot(px, r1); vec3 g = sign(det) * (dx * r1 + dy * r2) / max(abs(det), 1e-14); normal = normalize(normal - g * min(1.0, 0.75 / max(length(g), 1e-5))); }` /* no slope steeper than 37 degrees: sharp edges seen from the side made dark dots */);
  };
  m.customProgramCacheKey = () => key; return m;
}
// A PT shirt or shorts: knit cloth with soft folds. cut: the part past the hem is not drawn. line: the shirt is drawn only above this height (it is pulled up).
export function clothMaterial(color, look, { breath = false, line = null, sheen = 0.03 } = {}) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.93, side: THREE.DoubleSide, envMapIntensity: 0.4 });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uBreath = look.breath; if (line) sh.uniforms.uLine = line;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nattribute float cut; varying float vCut; varying vec3 vR; uniform float uBreath; ${breath ? 'attribute float br;' : ''}`).replace('#include <begin_vertex>', `#include <begin_vertex>\nvCut = cut; vR = position; ${breath ? 'transformed += objectNormal * br * uBreath;' : ''}`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying float vCut; varying vec3 vR; ${line ? 'uniform float uLine;' : ''}\n${GLSL_NOISE}\nfloat gH(vec3 p) { vec3 q = p * vec3(1.0, 0.42, 1.0) + vec3(0.0, p.x * 0.35, 0.0); return (vnoise(q * 17.0) * 0.62 + vnoise(q * 41.0) * 0.30) * 0.0105 + vnoise(p * vec3(700.0, 1100.0, 700.0)) * 0.00022; }`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\nif (vCut > 0.0) discard; ${line ? 'if (vR.y < uLine && abs(vR.x) < 0.21) discard;' : ''}`)
      .replace('#include <map_fragment>', '#include <map_fragment>\n{ float w = vnoise(vR * vec3(900.0, 1300.0, 900.0)); diffuseColor.rgb *= 0.82 + 0.30 * w; diffuseColor.rgb *= 1.0 - 0.38 * smoothstep(-0.0150, -0.0138, vCut) * (1.0 - smoothstep(-0.0130, -0.0118, vCut)); }')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{ float h = gH(vR), dx = dFdx(h), dy = dFdy(h); vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition), r1 = cross(py, normal), r2 = cross(normal, px); float det = dot(px, r1); normal = normalize(abs(det) * normal - sign(det) * (dx * r1 + dy * r2)); }`)
      .replace('#include <opaque_fragment>', `{ float fr = pow(1.0 - abs(dot(normalize(vViewPosition), normal)), 3.0); outgoingLight += fr * ${sheen.toFixed(3)}; }\n#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => `med-cloth|${breath}|${!!line}|${sheen}`; return m;
}

// Running shoes, cut from a boot shape: everything above the ankle line is not drawn; sole, trim and upper by height. foot: the lowest point as modelled.
export function shoeMaterial(who, normalMap, foot) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.82, normalMap, normalScale: new THREE.Vector2(0.45, 0.45), side: THREE.DoubleSide, envMapIntensity: 0.5 }), col = (c) => { const k = new THREE.Color(c); return `vec3(${[k.r, k.g, k.b].map((v) => v.toFixed(4)).join(', ')})`; };
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vR;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvR = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vR; ${GLSL_NOISE}`).replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\nfloat hh = vR.y - ${foot.toFixed(4)}, top = 0.080 + 1.15 * max(0.0, vR.z - 0.022) + 0.25 * max(0.0, -0.03 - vR.z); if (hh > top) discard;`)
      .replace('#include <map_fragment>', `#include <map_fragment>
{ vec3 c = ${col(who.shoe)} * (0.86 + 0.28 * vnoise(vR * vec3(520.0, 520.0, 520.0))); float mid = 0.024 + 0.010 * smoothstep(0.02, -0.06, vR.z), wave = mid + 0.004 * sin(vR.z * 60.0); c = mix(c, ${col(who.trim)}, smoothstep(0.0010, 0.0, abs(hh - wave - 0.006) - 0.0035)); c = mix(${col(who.sole)} * (hh < 0.008 ? 0.35 : 1.0), c, smoothstep(wave - 0.0004, wave + 0.0004, hh)); float rim = top - hh; c *= 1.0 - 0.4 * smoothstep(0.010, 0.008, rim) * step(0.0, rim); diffuseColor.rgb = c; }`);
  };
  m.customProgramCacheKey = () => `med-shoe|${who.shoe}|${who.trim}|${who.sole}|${foot.toFixed(4)}`; return m;
}
