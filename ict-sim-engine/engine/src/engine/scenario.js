// scenario.js — seeded scenario set-up and data-table physiology shared by ICT packages. Pure: no DOM, no Math.random.
//
// Determinism: every random choice in a run comes from mulberry32(seed) streams derived here, so the same seed always
// produces the same variant, the same contraindication seeds and the same scene. The seed is stored on the run log
// (sim_start). Physiology is never random: it is a fixed state per variant plus listed timed transitions (data tables).
import { mulberry32 } from './util.js';

// Independent stream per purpose, so adding a new draw to one purpose never changes another purpose's results.
export const rngFor = (seed, salt) => mulberry32(((seed >>> 0) ^ Math.imul(salt + 1, 0x9e3779b1)) >>> 0);

// Uniform pick from a list.
export const pick = (r, list) => list[Math.min(list.length - 1, Math.floor(r() * list.length))];

// Contraindication seeding (written for D14 0238-1, usable by any site-selection ICT):
//   sites:  offered site ids; pool: finding ids allowed by the source (e.g. the outline WARNING list).
//   Seeds 0 … (n − 1) sites, each with one finding from the pool, so at least one offered site is always clean.
//   allow(siteId, findingId) may forbid a pairing. Returns { [siteId]: findingId } for seeded sites only.
export function seedContraindications(r, sites, pool, allow = () => true) {
  const n = sites.length; if (!n || !pool.length) return {};
  const k = Math.floor(r() * n); // 0 … n-1
  const order = sites.slice(); for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  const out = {};
  for (const s of order.slice(0, k)) { const ok = pool.filter((f) => allow(s, f)); if (ok.length) out[s] = pick(r, ok); }
  return out;
}

// ---------- physiology as data ----------
// table: { states: { [variantKey]: {...values} }, transitions: [{ id, at (s of scenario time), variants: [...], unless: flag, set: {...} }] }
// A transition fires once, when scenario time reaches `at`, for a listed variant, unless S[unless] is truthy at that
// moment (e.g. a patent line cancels the untreated decline). Fired ids are stored on S.physioFired and logged.
export function physioTick(table, S, variantKey, log) {
  S.physioFired = S.physioFired || {};
  for (const tr of table.transitions || []) {
    if (S.physioFired[tr.id] || S.simTime < tr.at || !(tr.variants || []).includes(variantKey)) continue;
    if (tr.unless && S[tr.unless]) continue;
    S.physioFired[tr.id] = +S.simTime.toFixed(1); log?.('physio', { transition: tr.id });
  }
}
// Current values: the variant's fixed state with every fired transition applied in table order.
export function physioNow(table, S, variantKey) {
  const v = { ...(table.states[variantKey] || {}) };
  for (const tr of table.transitions || []) if (S.physioFired?.[tr.id] != null && (tr.variants || []).includes(variantKey)) Object.assign(v, tr.set);
  return v;
}
