// thumbs.js — 3D-rendered kit thumbnails. Every TOOLS item gets an image rendered from its actual device model
// (package.toolModel(id)); the package's SVG icon is the fallback so no tool ever renders without an image.
import { disposeTree } from './render.js';
const CACHE = new Map();
export function kitThumb(R, pkg, toolId) {
  const key = pkg.id + ':' + toolId;
  if (!CACHE.has(key)) {
    let url = null;
    try { const m = R && pkg.toolModel?.(toolId); if (m) { url = R.snapshot(m, { w: 112, dir: pkg.toolView?.[toolId] }).url; disposeTree(m); } }
    catch (e) { console.error('Thumbnail render failed for', key, e); }
    CACHE.set(key, url);
  }
  return CACHE.get(key);
}
export function toolImg(R, pkg, t, cls = '') {
  const u = kitThumb(R, pkg, t.id);
  return u ? `<img class="timg ${cls}" src="${u}" alt="" draggable="false">` : t.icon;
}
