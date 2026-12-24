// bodies.js — the rigged body data behind createCasualty (casualty.js). The first body is part of the page (assets/human.js);
// others are files the app fetches from its own site when a task that uses them opens (pkg.BODY). Both are baked by
// tools/bake_human.py, with the same skeleton and faces.
import { HUMAN_META, HUMAN_BUF } from '../assets/human.js';

// { meta, buf (base64) } → { meta, pos, idx, si, sw, mask, fs, fp, fh }
function decode({ meta, buf }) {
  const raw = (b64) => { const s = atob(b64), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u.buffer; };
  const f16 = (b) => Float32Array.from(new Int16Array(raw(b)), (x) => x / 10000), u8 = (b) => new Uint8Array(raw(b));
  return { meta, pos: new Float32Array(raw(buf.pos)), idx: new Uint16Array(raw(buf.idx)), si: u8(buf.si), sw: u8(buf.sw), mask: u8(buf.mask), fs: f16(buf.fs), fp: f16(buf.fp), fh: f16(buf.fh) };
}

let first = null;
export const defaultBody = () => first || (first = decode({ meta: HUMAN_META, buf: HUMAN_BUF }));

const loaded = new Map(); // url → promise, one download per session; a failed one is forgotten so it can be tried again
export function loadBody(url) {
  if (!loaded.has(url)) {
    loaded.set(url, fetch(url).then((r) => { if (!r.ok) throw new Error(`${url}: ${r.status}`); return r.json(); }).then((file) => {
      if (file.meta.bones.map((b) => b.name).join() !== HUMAN_META.bones.map((b) => b.name).join()) throw new Error(`${url}: a different skeleton`);
      return decode(file);
    }).catch((e) => { loaded.delete(url); throw e; }));
  }
  return loaded.get(url);
}
