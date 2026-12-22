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
const RESULT_HOOKS = ['onDrop', 'onTap', 'onHandleEnd', 'onHoldEnd', 'onDecision', 'onForm', 'onCamera', 'onAction'];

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
  // Sick-call case packages (engine/caseplayer.js) have patients and grading rules instead of 3D steps and a quiz.
  if (p.player === 'case') {
    need(Array.isArray(p.CASES) && p.CASES.length > 0, 'No cases');
    need(typeof p.stageErrors === 'function' && typeof p.newAnswers === 'function', 'Case grading functions missing');
    const mids = new Set((p.MEASURES || []).map((m) => m.id));
    need(mids.size > 0, 'ICT MEASURES missing (D17 L2)');
    Object.entries(p.ERRORS || {}).forEach(([c, e]) => need(e.title && e.coach && typeof e.critical === 'boolean' && mids.has(e.measure), `Error ${c} incomplete`));
    return { ok: issues.length === 0, issues, warn };
  }
  need(typeof p.createScene === 'function', 'createScene() missing');
  need(typeof p.newState === 'function', 'newState() missing');
  const toolIds = new Set((p.TOOLS || []).map((t) => t.id));
  (p.TOOLS || []).forEach((t) => need(t.icon && t.icon.includes('<svg'), `Tool ${t.id} has no image`));
  const stepIds = new Set();
  (p.STEPS || []).forEach((s, i) => {
    STEP_REQ.forEach((k) => need(s[k] != null, `Step ${s.id || i + 1}: missing ${k}`));
    need(RESULT_HOOKS.some((h) => typeof s[h] === 'function'), `Step ${s.id}: no validator`);
    need(s.tools || s.handle || s.hold || s.tap || s.onCamera || s.actions, `Step ${s.id}: no interaction (tools/handle/hold/tap/camera/actions)`);
    (s.tools || []).forEach((t) => need(toolIds.has(t), `Step ${s.id}: unknown tool ${t}`));
    (s.handle ? [].concat(s.handle) : []).forEach((h) => need(p.gestures?.[h], `Step ${s.id}: no gesture for handle ${h}`));
    if (s.hold) need(p.holds?.[s.hold], `Step ${s.id}: no hold definition ${s.hold}`);
    if (s.actions) need(typeof s.onAction === 'function', `Step ${s.id}: actions need onAction()`);
    if (s.skipCode) need(p.ERRORS?.[s.skipCode], `Step ${s.id}: unknown skipCode ${s.skipCode}`);
    ['timerStart', 'timerStop'].forEach((k) => { if (s[k] && typeof s[k] !== 'function') [].concat(s[k]).forEach((t) => need(p.TIMERS?.[t], `Step ${s.id}: ${k} names unknown timer ${t}`)); });
    need(s.remediation?.hints?.length >= 1, `Step ${s.id}: remediation needs ≥1 hint`);
    need(!stepIds.has(s.id), `Duplicate step id ${s.id}`);
    stepIds.add(s.id);
  });
  // Scoring frame for ICTs (decisions.md D17 L2, L4). Every ICT declares its ICTL measures; every critical error names the
  // measure it fails; Evaluation continues to the end after a critical miss; scored task timers name their error code.
  if (kind === 'ict') {
    need(Array.isArray(p.MEASURES) && p.MEASURES.length > 0 && p.MEASURES.every((m) => m.id && m.title), 'ICT MEASURES missing (D17 L2)');
    const mids = new Set((p.MEASURES || []).map((m) => m.id));
    Object.entries(p.ERRORS || {}).forEach(([c, e]) => { if (e.critical || e.nogo) need(mids.has(e.measure), `Critical error ${c} names no ICT measure (D17 L2)`); });
    need(p.MODES?.evaluation?.continueAfterCritical === true, 'ICT Evaluation must continue after a critical miss (D17 L2(b))');
    need(p.MODES?.instructional?.showTimer === false, 'ICT Instructional hides the run clock (D17 L4)');
    Object.entries(p.TIMERS || {}).forEach(([id, t]) => need(t.label && t.limitSec > 0 && p.ERRORS?.[t.code]?.critical === true, `Timer ${id}: label, limitSec and a critical error code required`));
  }
  // Retired step ids (stored records): each maps to a current step id or carries its own title.
  Object.entries(p.LEGACY_STEPS || {}).forEach(([id, m]) => need(!stepIds.has(id) && (stepIds.has(m.to) || (!m.to && m.title)), `Legacy step ${id}: must map to a current step or carry a title`));
  Object.values(p.MODES || {}).forEach((m) => need(typeof m.showDistractors === 'boolean', `Mode ${m.id}: showDistractors must be explicit (true/false)`));
  const qb = p.QUESTION_BANK || [];
  if (p.kind !== 'orientation') need(qb.length >= 15 && qb.length <= 25, `Question bank has ${qb.length} items (15–25 required)`);
  qb.forEach((q) => { need(stepIds.has(q.step), `${q.id}: maps to unknown step ${q.step}`); need(q.why, `${q.id}: no explanation`); need(q.a >= 0 && q.a < q.c.length, `${q.id}: answer index out of range`); });
  (p.OBJECTIVES || []).forEach((o) => o.steps.forEach((id) => need(stepIds.has(id), `Objective maps to unknown step ${id}`)));
  Object.values(p.ERRORS || {}).forEach((e) => need(e.title && e.coach && typeof e.critical === 'boolean', 'Error definition incomplete'));
  if (p.kind === 'orientation') need(p.STEPS?.every((s) => s.control), 'Orientation steps must name the control they teach');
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
