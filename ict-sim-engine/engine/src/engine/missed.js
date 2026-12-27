// missed.js — "Practice what you missed" for the sick-call tasks: which coached steps this soldier needs, read from their own last
// graded test. Pure: no DOM, and it grades nothing. The player (caseplayer.js) runs the plan; practicing never changes a GO or NO-GO.
// Each task says, in its own practice.js:
//   MISSED      { error code: [coached step ids] } for every error that can fail a measure (tests/missed_unit.mjs checks that none is left out)
//   rightPicks  (step id, patient) → [[kind, value, extra], …], the picks that finish a step correctly, for the steps done for the soldier
import { forCase, partsOf, okIds } from './casekit.js';

// graded = the soldier's last graded test of this task (progress.js, lastGraded).
// → { run: that test's id, ts, case: the patient, steps: [{ id, title, codes: the errors made there }] } in the task's own order. A miss
// that could have happened on either of two steps brings both. Only what failed a measure counts, as in the results' "Fix these" list.
// null = nothing to practice, or the record cannot say what was missed (an older record, or an error this version does not know). The
// pages then offer the whole coached task ("Practice again") instead of a list that could leave a miss out.
export function missedPlan(pkg, graded) {
  if (!pkg.MISSED || !graded || graded.go) return null;
  const c = pkg.CASES.find((x) => x.id === graded.info?.case), codes = [...new Set((graded.errorLog || []).filter((e) => e.critical).map((e) => e.code))];
  if (!c || !codes.length) return null;
  const steps = forCase(pkg.CONTENT.FLOW, c).map((f) => ({ id: f.id, title: f.title, codes: codes.filter((code) => pkg.MISSED[code]?.includes(f.id)) })).filter((s) => s.codes.length);
  if (codes.some((code) => !steps.some((s) => s.codes.includes(code)))) return null;
  return { run: graded.uuid, ts: graded.ts, case: c.id, steps };
}

// ---------- shared by the tasks' rightPicks (C = the task's config.js, c = the patient) ----------
export const askAll = (C, c, needs) => forCase(C.QUESTIONS, c).filter((q) => needs.includes(q.need)).map((q) => ['ask', q.id]);
export const takeSigns = (C, c) => C.VITAL_TOOLS.map((id) => ['tool', id, partsOf(C.TOOLS.find((t) => t.id === id), c)[0]]);
export const askNow = (C) => ['recheckAsk', C.RECHECK_ASKS.find((q) => !q.wrong).id];
export const tickAll = (kind, values) => values.map((v) => [kind, v, true]);
export const tickRight = (kind, list) => tickAll(kind, okIds(list));
