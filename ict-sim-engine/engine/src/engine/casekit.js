// casekit.js — grading helpers shared by the sick-call tasks (src/ict/derm, src/ict/gyn). Pure: no DOM, no task wording.
// a = the learner's answers, c = the patient (one of the package's CASES). The rules themselves live in each task's logic.js.

export const sameSet = (got, want) => got.length === want.length && want.every((v) => got.includes(v));
export const okIds = (list) => list.filter((x) => x.ok).map((x) => x.v);

// The items of a list that this patient is offered (an item with `for` belongs to certain protocols only).
export const forCase = (list, c) => list.filter((x) => !x.for || x.for.includes(c.protocol));
// How many coached steps a patient of this task has, before one is chosen: '8', or '9 or 10' when it depends on the patient.
export function stepCount({ CASES, CONTENT }) {
  const n = [...new Set(CASES.map((c) => forCase(CONTENT.FLOW, c).length))].sort((a, b) => a - b);
  return n.length < 3 ? n.join(' or ') : `${n[0]} to ${n.at(-1)}`;
}
// Where an item belongs on this patient.
export const partsOf = (t, c) => (t.site ? [c.site] : t.parts);
export const labelOf = (list, v) => { const o = list.find((x) => (x.v ?? x.id) === v); return o?.t ?? o?.label ?? v; };

// The right entry for the first vital signs in the note: the full set, or 'none' when it was never completed.
export const vitalsEntry = (a) => (a.vitals ? 'base' : 'none');

// Everything put on or in the patient. A later pick does not undo it (D27).
export const givenItems = (a) => [...new Set([...(a.given || []), a.treatment])].filter((v) => v && v !== 'refer');
// The treatment decision. A red-flag patient sent to the provider with nothing given had treatment held (D27).
export const decided = (c, a) => (!a.treatment && !givenItems(a).length && c.treatment === 'refer' && a.disposition === 'provider' ? 'refer' : a.treatment);

// before(a)(x, y): x came before y. Both must have happened; a milestone never reached is failed under its own rule.
export const before = (a) => (x, y) => { const o = a.order || {}; return !!o[x] && !!o[y] && o[x] < o[y]; };

// Why a recheck does not count: null = it counts, '' = it was never done, text = it was done too early (D24, D27).
// For a red-flag patient, sending for the provider counts as acting, so a recheck while waiting is a real recheck.
export function recheckMiss(a, selfCare) {
  const was = before(a);
  if (!a.rechecked) return '';
  if (selfCare && was('recheck', 'treatment')) return 'done before treatment';
  if (!selfCare && (was('recheck', 'treatment') || was('recheck', 'disposition')) && !was('treatment', 'recheck') && !was('disposition', 'recheck')) return 'done before you acted on the red flag';
  if (was('recheck', 'vitals')) return 'done before the first vital signs';
  return null;
}

// One line of "still to do" for a group of the same job: andMore('ask about', ['pain', 'fever']) → ['ask about pain and fever'].
export const andMore = (verb, list) => (list.length ? [`${verb} ${list.length > 1 ? `${list.slice(0, -1).join(', ')} and ` : ''}${list.at(-1)}`] : []);

// The Evaluation results' "Your order": what the learner did, in the order they first did it, each with its TE&O step and
// whether it broke an order rule. list = the task's ORDER, codes = { error code: milestone key }, or { error code: { late: key } } for
// an error that is an order mistake only when it says how it was late (detail). Shown only, never graded here.
export function orderReview(list, order, errors, codes) {
  const broke = new Set(errors.map((e) => (codes[e.code]?.late ? e.detail && codes[e.code].late : codes[e.code])).filter(Boolean));
  return list.filter((x) => order[x.key]).sort((x, y) => order[x.key] - order[y.key]).map((x) => ({ label: x.label, step: x.step, broke: broke.has(x.key) }));
}

// The Evaluation results' heading, one sentence a line: how many measures were missed, then how many things to fix. v = the measure
// verdicts (measureVerdicts), fixes = how many different mistakes failed a measure.
const COUNT = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
export function resultHead(v, fixes) {
  const missed = v.filter((m) => m.verdict !== 'GO').length; if (!missed) return [`You got all ${v.length} measures.`];
  return [`You missed ${missed === v.length ? 'all' : `${missed} of`} ${v.length} measures.`, fixes === 1 ? 'Fix this one thing.' : `Fix these ${COUNT[fixes] || fixes} things.`];
}
