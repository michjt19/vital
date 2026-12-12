// profile.js — pure merge of a Supabase profile row into local learner/prefs. Non-empty server value wins; else keep local.
export function mergeProfile(profile, learner, prefs) {
  const L = learner || {}, P = profile || {};
  const pick = (srv, loc) => { const s = typeof srv === 'string' ? srv.trim() : ''; return s || loc || ''; };
  const out = { name: pick(P.full_name, L.name), unit: pick(P.unit, L.unit), rank: pick(P.rank, L.rank) };
  const mos = pick(P.mos, prefs && prefs.mos);
  const changed = out.name !== (L.name || '') || out.unit !== (L.unit || '') || out.rank !== (L.rank || '') || mos !== ((prefs && prefs.mos) || '');
  return { learner: out, mos, changed };
}
// Upsert payload with only non-empty trimmed values (empty never overwrites server data).
export function profilePayload(learner, mos) {
  const L = learner || {}, o = {};
  const put = (k, v) => { const t = typeof v === 'string' ? v.trim() : ''; if (t) o[k] = t; };
  put('full_name', L.name); put('rank', L.rank); put('mos', mos); put('unit', L.unit);
  return o;
}
