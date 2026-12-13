// Roles & org structure (Phase 2.1). Pure helpers — no DOM, no network — so they run under Node tests.
// Server is the authority (RLS); these only decide what the UI shows.

export const REQUESTABLE = ['trainer', 'leadership'];
export const ROLE_LABEL = { soldier: 'Soldier', trainer: 'Trainer', leadership: 'Leadership', admin: 'Admin' };
export const KIND_LABEL = { mtf: 'MTF', unit: 'Unit', section: 'Section' };

// rows: user_roles rows for the signed-in user ({ role, unit_id }), or null when they could not be loaded.
export function rolesState(rows) {
  const list = Array.isArray(rows) ? rows : [];
  const has = (r) => list.some((x) => x.role === r);
  return {
    loaded: Array.isArray(rows),
    soldierUnit: list.find((x) => x.role === 'soldier')?.unit_id ?? null,
    trainerUnits: list.filter((x) => x.role === 'trainer' && x.unit_id).map((x) => x.unit_id),
    leadershipUnits: list.filter((x) => x.role === 'leadership' && x.unit_id).map((x) => x.unit_id),
    isTrainer: has('trainer'), isLeadership: has('leadership'), isAdmin: has('admin'),
  };
}

// Which role-gated sidebar links to show. Unknown (not loaded) shows nothing extra.
// Unit metrics (fellowship measures): trainers (their sections), leadership (their unit's sections), admins (all).
export const navVisibility = (st) => ({ trainer: !!(st.isTrainer || st.isAdmin), admin: !!st.isAdmin, metrics: !!(st.isTrainer || st.isLeadership || st.isAdmin) });

// "MTF › Unit › Section" for a unit id. Guards against cycles and missing parents.
export function unitPath(units, id) {
  const byId = new Map((units || []).map((u) => [u.id, u])), parts = [], seen = new Set();
  for (let u = byId.get(id); u && !seen.has(u.id); u = byId.get(u.parent_id)) { seen.add(u.id); parts.unshift(u.name); }
  return parts.join(' › ');
}

// Sections a Soldier can join, labelled with their full path, sorted by that label.
export const sectionOptions = (units) => (units || []).filter((u) => u.kind === 'section')
  .map((u) => ({ id: u.id, label: unitPath(units, u.id) })).sort((a, b) => a.label.localeCompare(b.label));

// Every unit (MTF, unit or section), labelled with its full path — leadership is granted at any level.
export const unitOptions = (units) => (units || []).map((u) => ({ id: u.id, label: unitPath(units, u.id), kind: u.kind })).sort((a, b) => a.label.localeCompare(b.label));

// Units whose metrics this user may open: admin → all; otherwise each granted trainer/leadership unit and everything under it.
export function metricScopeUnits(units, st) {
  const all = units || [];
  if (st.isAdmin) return unitOptions(all);
  const kids = new Map(); for (const u of all) { if (!kids.has(u.parent_id)) kids.set(u.parent_id, []); kids.get(u.parent_id).push(u.id); }
  const ids = new Set(), walk = (id) => { if (ids.has(id)) return; ids.add(id); (kids.get(id) || []).forEach(walk); };
  [...(st.trainerUnits || []), ...(st.leadershipUnits || [])].forEach(walk);
  return unitOptions(all).filter((o) => ids.has(o.id));
}

// Units in tree order (depth-first, siblings by name) with depth, for the admin org table.
export function unitTree(units) {
  const kids = new Map(), ids = new Set((units || []).map((u) => u.id)), out = [], seen = new Set();
  for (const u of units || []) { const p = u.parent_id && ids.has(u.parent_id) ? u.parent_id : null; if (!kids.has(p)) kids.set(p, []); kids.get(p).push(u); }
  for (const l of kids.values()) l.sort((a, b) => a.name.localeCompare(b.name));
  const walk = (p, d) => { for (const u of kids.get(p) || []) { if (seen.has(u.id)) continue; seen.add(u.id); out.push({ ...u, depth: d }); walk(u.id, d + 1); } };
  walk(null, 0);
  return out;
}

// Allowed parent kinds when creating a unit: MTF is a root, Unit sits under an MTF, Section under a Unit.
export const PARENT_KIND = { mtf: null, unit: 'mtf', section: 'unit' };
export function validateNewUnit({ name, kind, parent_id }, units) {
  const n = (name || '').trim();
  if (!n || n.length > 80) return 'Name is required (80 characters max).';
  if (!(kind in PARENT_KIND)) return 'Choose a level.';
  const want = PARENT_KIND[kind];
  if (!want) return parent_id ? 'An MTF has no parent.' : null;
  const p = (units || []).find((u) => u.id === parent_id);
  if (!p || p.kind !== want) return `A ${KIND_LABEL[kind]} must sit under a${want === 'mtf' ? 'n' : ''} ${KIND_LABEL[want]}.`;
  return null;
}

// Status line for the Settings "request access" control. reqs: own role_requests rows, newest first.
export function requestStatus(reqs, st, role = 'trainer') {
  if (role === 'trainer' && st.isTrainer) return { canRequest: false, text: 'You have trainer access.' };
  if (role === 'leadership' && st.isLeadership) return { canRequest: false, text: 'You have leadership access.' };
  const r = (reqs || []).find((x) => x.role === role);
  if (r && r.status === 'pending') return { canRequest: false, text: 'Request pending — an admin will review it.' };
  if (r && r.status === 'denied') return { canRequest: true, text: 'Your last request was not approved. You can request again.' };
  return { canRequest: true, text: '' };
}
