// assets.js — trauma lane scene: loads the lane's own files from this site. A file that will not load stops the lane with a
// plain message (screen.js shows it); nothing is quietly swapped for something else.
const cache = new Map();
const once = (key, make) => { if (!cache.has(key)) cache.set(key, make().catch((e) => { cache.delete(key); throw e; })); return cache.get(key); };
const json = (url) => once(url, () => fetch(url).then((r) => { if (!r.ok) throw new Error(`${url}: ${r.status}`); return r.json(); }));
const image = (key, src) => once(key, () => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error(`${key}: picture did not load`)); i.src = src; }));

export async function loadLane(base = 'assets/', { light = true } = {}) {
  const [patient, soldier, stored, suitN, suitAO, bootN] = await Promise.all([json(base + 'patient.json'), json(base + 'lane/soldier.json'), light ? json(base + 'lane/light.json') : null,
    image('suitN', base + 'lane/suit-normal.webp'), image('suitAO', base + 'lane/suit-shade.webp'), image('bootN', base + 'lane/boot-normal.webp')]);
  const img = { suitN, suitAO, bootN };
  for (const k of ['body', 'eyes', 'brows', 'lashes']) img[k] = await image('patient-' + k, patient.textures[k]);
  return { patient, soldier, img, light: stored };
}
