// texture-store.js — trauma lane scene: keeps the finished surface patterns (textures.js) in this browser, so a page reload does not
// have to work them out again (about 5 s). Pictures only: nothing about the user or a run is stored here.
// A stored pattern is used only if it was made by exactly the code on this page (VERSION). In every other case, a browser without
// storage included, the pattern is made again, and it comes out the same.
import { VERSION, picture } from './textures.js';

const DB = 'vital-lane-textures', SHELF = 'patterns', WAIT_MS = 2000; // a browser that does not answer in this time is treated as having no storage
const off = new URLSearchParams(location.search).has('bake'); // the light calculation works with tiny stand-ins (textures.js): never store or read those
const done = (q) => new Promise((ok, no) => { q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); });
let db = null;
const open = () => (db ||= Promise.race([
  (async () => { const q = indexedDB.open(DB, 1); q.onupgradeneeded = () => q.result.createObjectStore(SHELF); return done(q); })(),
  new Promise((_, no) => setTimeout(no, WAIT_MS, new Error('no answer'))),
]));
const shelf = async (mode) => (await open()).transaction(SHELF, mode).objectStore(SHELF);

// The stored pattern, or null when there is none that fits.
export async function stored(name) {
  if (off) return null;
  try {
    const s = await done((await shelf('readonly')).get(name)); if (s?.version !== VERSION) return null;
    const maps = Object.fromEntries(s.maps.map((m) => [m.slot, picture(m.data, m.w, m.h, m.slot === 'map')])); return s.single ? maps.map : maps;
  } catch { return null; }
}
// Puts a pattern away for next time, over any older one of that name. Nobody waits for it.
export async function putAway(name, pattern) {
  if (off) return;
  const maps = Object.entries(pattern.isTexture ? { map: pattern } : pattern).map(([slot, t]) => ({ slot, data: t.image.data, w: t.image.width, h: t.image.height }));
  try { await done((await shelf('readwrite')).put({ version: VERSION, single: !!pattern.isTexture, maps }, name)); } catch { /* no storage, or it is full: made again next time */ }
}
