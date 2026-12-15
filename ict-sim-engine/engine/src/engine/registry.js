// registry.js — ICT package registry. Every package is validated against the engine contract at load.
// A package that fails validation is quarantined (shown, but cannot launch) — it fails loudly, never silently.
import { canonId } from './aliases.js';
import { sustainDaysFor } from './progress.js';

// Package kinds (decisions.md D4). A package without `kind` is an ICT (older packages predate the field).
//   'ict'         — an SL1 Individual Critical Task from the ICTL: TASK.number (the ICTL task number) is required.
//   'skill'       — an "Additional skill (Non-ICT)": carries NO task number (D4 removed them); shown separately.
//   'orientation' — the one-time onboarding run: not an ICT, never registered in the app registry (D4).
export const KINDS = ['ict', 'skill', 'orientation'];
export const kindOf = (p) => p?.kind || 'ict';
export const KIND_LABEL = { ict: 'ICT', skill: 'Additional skill', orientation: 'Orientation' };
// What every screen prints where an ICT shows its task number: the number for an ICT, the kind label otherwise.
export const taskNumberLabel = (p) => (kindOf(p) === 'ict' ? String(p?.TASK?.number ?? '') : KIND_LABEL[kindOf(p)] || '');
// Status shown for a package (D4 addendum): Additional skills have no sustainment cycle, so a completed skill is shown as
// complete — never 'due' / 'overdue'. ICT statuses pass through unchanged. `status` comes from progress.js.
export const shownStatus = (p, status) => (kindOf(p) === 'skill' && (status === 'due' || status === 'overdue') ? 'complete' : status);

const STEP_REQ = ['id', 'title', 'instruction', 'camera', 'ref', 'stateChanges', 'apply', 'remediation'];
const RESULT_HOOKS = ['onDrop', 'onTap', 'onHandleEnd', 'onHoldEnd', 'onDecision', 'onForm', 'onCamera'];

export function validatePackage(p) {
  const issues = [], warn = [];
  const need = (c, msg) => { if (!c) issues.push(msg); };
  const kind = kindOf(p);
  need(KINDS.includes(kind), `Unknown package kind ${kind}`);
  need(p.id && p.TASK && p.TASK.title && (kind !== 'ict' || p.TASK.number), kind === 'ict' ? 'TASK id/title/number missing' : 'TASK id/title missing');
  if (kind === 'skill') need(p.TASK?.number == null, 'Additional skills carry no task number (D4)');
  // D15: an ICT's sustainment cycle comes from its ICTL SL1 entry; an ICT without one fails loudly (no default cycle).
  if (kind === 'ict' && p.TASK?.number) need(sustainDaysFor(p.TASK.number) != null, `ICT ${p.TASK.number} has no ICTL SL1 sustainment frequency`);
  need(p.MODES?.evaluation && p.MODES?.instructional, 'Both evaluation and instructional modes required');
  if (p.kind !== 'orientation') need(Array.isArray(p.TASK?.equipment) && p.TASK.equipment.length > 0, 'TASK.equipment missing');
  need(Array.isArray(p.STEPS) && p.STEPS.length > 0, 'No steps');
  need(typeof p.createScene === 'function', 'createScene() missing');
  need(typeof p.newState === 'function', 'newState() missing');
  const toolIds = new Set((p.TOOLS || []).map((t) => t.id));
  (p.TOOLS || []).forEach((t) => need(t.icon && t.icon.includes('<svg'), `Tool ${t.id} has no image`));
  const stepIds = new Set();
  (p.STEPS || []).forEach((s, i) => {
    STEP_REQ.forEach((k) => need(s[k] != null, `Step ${s.id || i + 1}: missing ${k}`));
    need(RESULT_HOOKS.some((h) => typeof s[h] === 'function'), `Step ${s.id}: no validator`);
    need(s.tools || s.handle || s.hold || s.tap || s.onCamera, `Step ${s.id}: no interaction (tools/handle/hold/tap/camera)`);
    (s.tools || []).forEach((t) => need(toolIds.has(t), `Step ${s.id}: unknown tool ${t}`));
    if (s.handle) need(p.gestures?.[s.handle], `Step ${s.id}: no gesture for handle ${s.handle}`);
    if (s.hold) need(p.holds?.[s.hold], `Step ${s.id}: no hold definition ${s.hold}`);
    need(s.remediation?.hints?.length >= 1, `Step ${s.id}: remediation needs ≥1 hint`);
    stepIds.add(s.id);
  });
  Object.values(p.MODES || {}).forEach((m) => need(typeof m.showDistractors === 'boolean', `Mode ${m.id}: showDistractors must be explicit (true/false)`));
  const qb = p.QUESTION_BANK || [];
  if (p.kind !== 'orientation') need(qb.length >= 15 && qb.length <= 25, `Question bank has ${qb.length} items (15–25 required)`);
  qb.forEach((q) => { need(stepIds.has(q.step), `${q.id}: maps to unknown step ${q.step}`); need(q.why, `${q.id}: no explanation`); need(q.a >= 0 && q.a < q.c.length, `${q.id}: answer index out of range`); });
  (p.OBJECTIVES || []).forEach((o) => o.steps.forEach((id) => need(stepIds.has(id), `Objective maps to unknown step ${id}`)));
  Object.values(p.ERRORS || {}).forEach((e) => need(e.title && e.coach && typeof e.critical === 'boolean', 'Error definition incomplete'));
  if (p.kind === 'orientation') need(p.STEPS?.every((s) => s.control), 'Orientation steps must name the control they teach');
  if (!p.TASK?.verified && p.kind !== 'orientation') warn.push('Content not verified against the source publication (SME sign-off pending)');
  return { ok: issues.length === 0, issues, warn };
}

export function createRegistry() {
  const pkgs = new Map();
  return {
    register(p) { const v = validatePackage(p); pkgs.set(p.id, { pkg: p, validation: v }); if (!v.ok) console.error(`[registry] ${p.id} quarantined:`, v.issues); return v; },
    get: (id) => pkgs.get(canonId(id)), // old ids (D4 migration, aliases.js) resolve to the renamed package
    ids: () => [...pkgs.keys()],
    all: () => [...pkgs.values()],
  };
}
