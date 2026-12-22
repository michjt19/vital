// ict/derm/logic.js — every grading rule for the sick-call case. Pure: no DOM.
// answers: { gloves, vitals, looked, asked: [ids], protocol, treatment, given: [every item given, even if the pick changed later], relief: [ids], rechecked, interval,
//            disposition, review, returnIf: [ids], activity, doc: {complaint, vitals, findings, protocol, treatment, disposition} }
import { ERRORS, CARE, QUESTIONS, FINDINGS, RELIEF, RETURN_IF, TREATMENTS, SIGS, INTERVALS, DISPOSITIONS, REVIEWS, ACTIVITY, PROTOCOLS, TOOLS, VITAL_TOOLS, RECHECK_ASKS } from './config.js';

const sameSet = (got, want) => got.length === want.length && want.every((v) => got.includes(v));
const okIds = (list) => list.filter((x) => x.ok).map((x) => x.v);

// The items of a list that this patient is offered (an item with `for` belongs to certain protocols only).
export const forCase = (list, c) => list.filter((x) => !x.for || x.for.includes(c.protocol));
const flagQuestions = (c) => forCase(QUESTIONS, c).filter((q) => q.need === 'flag');
// Where an item belongs on this patient, and the words for it.
export const partsOf = (t, c) => (t.site ? [c.site] : t.parts);
const whereOf = (t, c) => (t.site ? c.siteName : t.where);
// The review's explanation of a miss, in this patient's words where CARE has them.
export const coachText = (code, c) => CARE[c.protocol].coach[code] || ERRORS[code].coach;

// Findings the learner has actually uncovered: by looking at the area, or by the question that brings it out.
export const revealed = (c, a) => c.findings.filter((v) => { const f = FINDINGS.find((x) => x.v === v); return (a.looked && !f.askOnly) || (!!f.by && a.asked.includes(f.by)); });
// The right entry for the first vital signs in the note: the full set, or 'none' when it was never completed.
export const vitalsEntry = (a) => (a.vitals ? 'base' : 'none');

// order: when each milestone was first reached, as a running count (1, 2, 3…), for the Evaluation order rules.
export const newAnswers = () => ({ order: {}, gloves: false, vitals: false, looked: false, boots: false, socks: false, dressing: false, taken: [], retaken: [], symptoms: false, given: [], sig: '', noteOk: false, asked: [], protocol: '', treatment: '', relief: [], rechecked: false, interval: '', disposition: '', review: '', returnIf: [], activity: '', doc: {} });

// A recheck interval the TE&O permits although it is not the case's answer.
const allowedInterval = (v) => !!INTERVALS.find((i) => i.v === v)?.allowed;
// Everything put on or in the patient. A later pick does not undo it (D27).
const givenItems = (a) => [...new Set([...(a.given || []), a.treatment])].filter((v) => v && v !== 'refer');
// A medicine was given: any of those except a warm compress.
const gaveMedicine = (a) => givenItems(a).some((v) => v !== 'compress');
// The treatment decision. A red-flag patient sent to the provider with nothing given had treatment held (D27).
const decided = (c, a) => (!a.treatment && !givenItems(a).length && c.treatment === 'refer' && a.disposition === 'provider' ? 'refer' : a.treatment);

// Errors for one stage (0 assess, 1 treat, 2 disposition, 3 document) → [{ code, step, detail? }].
export function stageErrors(stage, c, a) {
  const out = [], add = (code, detail) => out.push({ code, step: `P${stage + 1}`, critical: ERRORS[code].critical, ...(detail ? { detail } : {}) });
  // x came before y: both happened, x first. A milestone never reached is failed under its own rule, not here.
  const o = a.order || {}, before = (x, y) => !!o[x] && !!o[y] && o[x] < o[y];
  const selfCare = c.disposition === 'rtd';
  if (stage === 0) {
    // Gloves count any time before the area is examined. Put on after it is the same noted miss, never NO-GO.
    if (!a.gloves) add('DERM_NO_GLOVES');
    else if (before('exam', 'gloves')) add('DERM_NO_GLOVES', 'put on after the exam started');
    if (!a.vitals) add('DERM_NO_VITALS');
    forCase(QUESTIONS, c).filter((q) => ['M1', 'flag'].includes(q.need) && !a.asked.includes(q.id)).forEach((q) => add(q.need === 'flag' ? 'DERM_RED_FLAG_MISSED' : 'DERM_NOT_ASKED', q.label));
    if (!a.looked) add('DERM_NOT_LOOKED');
    if (a.protocol !== c.protocol) add('DERM_PROTOCOL');
    if (!gaveMedicine(a) && !a.asked.includes('allergies')) add('DERM_ALLERGY_NOTED'); // with a medicine it is DERM_NO_ALLERGY
  }
  if (stage === 1) {
    const treatment = decided(c, a), extra = givenItems(a).filter((v) => v !== treatment);
    if (treatment !== c.treatment || (c.sig && a.sig !== c.sig)) add('DERM_TREATMENT');
    else if (extra.length) add('DERM_TREATMENT', `${extra.map((v) => label(TREATMENTS, v)).join(', ')} was also given`);
    // Allergies come before any medicine (D25). With no medicine given, never asking is only noted (stage 0, D27).
    if (gaveMedicine(a)) {
      if (!a.asked.includes('allergies')) add('DERM_NO_ALLERGY');
      else if (before('medicine', 'allergies')) add('DERM_NO_ALLERGY', 'asked after the medicine was given');
    }
    // Self-care patient: every correct piece of advice and nothing harmful. Referred patient: nothing harmful.
    const advice = okIds(forCase(RELIEF, c));
    if (c.disposition === 'rtd' ? !sameSet(a.relief, advice) : a.relief.some((v) => !advice.includes(v))) add('DERM_RELIEF');
    // Self-care: the whole screen comes first. A red flag cannot wait, so a red-flag patient's treatment may be held as soon
    // as the red flag is found; the rest of the questions and the vital signs can follow (D27).
    const screen = !selfCare && treatment === 'refer' && !extra.length ? ['protocol', 'redFlag'] : ['questions', 'protocol', 'flags', 'vitals'];
    if (screen.some((x) => before('treatment', x))) add('DERM_ORDER_TREAT');
    if (!a.rechecked) add('DERM_NO_RECHECK');
    // A recheck done too early does not count as one, so its interval is not judged either (both are M2). For a red-flag
    // patient, sending for the provider counts as acting, so a recheck while waiting is a real recheck (D27).
    else if (selfCare && before('recheck', 'treatment')) add('DERM_NO_RECHECK', 'done before treatment');
    else if (!selfCare && (before('recheck', 'treatment') || before('recheck', 'disposition')) && !before('treatment', 'recheck') && !before('disposition', 'recheck')) add('DERM_NO_RECHECK', 'done before you acted on the red flag');
    else if (before('recheck', 'vitals')) add('DERM_NO_RECHECK', 'done before the first vital signs');
    else if (a.interval !== c.interval) add(allowedInterval(a.interval) ? 'DERM_INTERVAL_5' : 'DERM_INTERVAL');
  }
  if (stage === 2) {
    if (before('disposition', selfCare ? 'treatment' : 'redFlag')) add('DERM_ORDER_DISPO');
    if (a.disposition !== c.disposition) add('DERM_DISPOSITION');
    else if (c.disposition === 'rtd') {
      if (a.review !== 'nco') add('DERM_NO_REVIEW'); // D25
      if (!(sameSet(a.returnIf, okIds(RETURN_IF)) && a.activity === 'none')) add('DERM_RTD');
    }
  }
  if (stage === 3) {
    const d = a.doc;
    if (before('note', 'disposition')) add('DERM_ORDER_NOTE');
    const found = revealed(c, a);
    if (!d.complaint || !d.vitals || (found.length && !d.findings?.length) || !d.protocol || !d.treatment || !d.disposition) add('DERM_DOC_MISSING');
    else {
      // Accuracy = the record matches what this learner uncovered and did. A decision that was wrong or never made is
      // already failed under its own measure, so it is not failed again here.
      const did = { ...a, treatment: decided(c, a) }, differs = (k) => did[k] !== '' && d[k] !== did[k];
      const wrong = [d.complaint !== c.noteComplaint && 'complaint', d.vitals !== vitalsEntry(a) && 'vital signs', !sameSet(d.findings || [], found) && 'findings', differs('protocol') && 'protocol',
        differs('treatment') && 'treatment', differs('disposition') && 'disposition'].filter(Boolean);
      if (wrong.length) add('DERM_DOC_WRONG', wrong.join(', '));
    }
  }
  return out;
}

// The milestones the order rules compare. Each is stamped the first time it becomes true.
export const milestones = (a, c) => ({
  gloves: !!a.gloves,
  exam: !!a.looked || !!a.dressing, // taking off the dressing already touches the sore area
  protocol: !!a.protocol,
  questions: QUESTIONS.filter((q) => q.need === 'M1').every((q) => a.asked.includes(q.id)),
  flags: flagQuestions(c).every((q) => a.asked.includes(q.id)) && a.looked,
  redFlag: !!c.redFlag && revealed(c, a).includes(c.redFlag),
  vitals: !!a.vitals,
  allergies: a.asked.includes('allergies'),
  medicine: gaveMedicine(a),
  treatment: !!a.treatment,
  recheck: a.rechecked,
  disposition: !!a.disposition,
  note: Object.values(a.doc || {}).some((v) => (Array.isArray(v) ? v.length : v)),
});

export const allErrors = (c, a) => [0, 1, 2, 3].flatMap((s) => stageErrors(s, c, a));

const label = (list, v) => list.find((o) => (o.v ?? o.id) === v)?.t ?? list.find((o) => (o.v ?? o.id) === v)?.label ?? v;
const bad = (code, why, right) => ({ code, why, right });

// One judgement for one pick: null = correct, otherwise { code, why, right }. Instruction mode uses it to say
// "Incorrect" at once; the same facts drive grading in stageErrors, so the two cannot disagree.
export function judge(kind, value, c, a, extra) {
  const care = CARE[c.protocol];
  // extra = the step the question was asked at: the complaint questions ('ask') or the red flags ('look').
  if (kind === 'ask') return QUESTIONS.find((q) => q.id === value)?.wrong ? bad('DERM_IRRELEVANT', 'That does not help with a skin complaint.', extra === 'look' ? care.flagAsks : 'Ask where it is, about pain, fever, medication and allergies.') : null;
  if (kind === 'recheckAsk') return RECHECK_ASKS.find((q) => q.id === value)?.wrong ? bad('DERM_IRRELEVANT', 'That is not a symptom check.', 'Ask how it feels now and whether there are any new symptoms.') : null;
  if (kind === 'remove') {
    if (!c.expose.includes(value)) return bad('DERM_WRONG_REMOVE', care.remove.why, care.remove.right);
    return value === 'socks' && !a.boots ? bad('DERM_WRONG_REMOVE', 'The boots are still on.', 'Boots first, then socks.') : null;
  }
  if (kind === 'tool') {
    const t = TOOLS.find((x) => x.id === value), part = extra, parts = partsOf(t, c);
    if (!parts) return bad('DERM_WRONG_TOOL', `Not needed for this exam: ${t.label.toLowerCase()}.`, 'Gloves, BP cuff, pulse oximeter, thermometer, watch and the right treatment.');
    if (parts.length && !parts.includes(part)) return bad('DERM_WRONG_TOOL', `The ${t.label.toLowerCase()} does not go there.`, `Place it on ${whereOf(t, c)}.`);
    return null;
  }
  if (kind === 'protocol') return value === c.protocol ? null : bad('DERM_PROTOCOL', 'That protocol does not match the complaint.', label(PROTOCOLS, c.protocol));
  if (kind === 'treatment') return value === c.treatment ? null : bad('DERM_TREATMENT', c.treatment === 'refer' ? care.flagWhy : `${c.protocol} does not call for that here.`, label(TREATMENTS, c.treatment));
  if (kind === 'sig') return !c.sig || value === c.sig ? null : bad('DERM_TREATMENT', `That is not the ${c.protocol} schedule.`, label(SIGS, c.sig));
  if (kind === 'relief') return RELIEF.find((r) => r.v === value)?.ok ? null : bad('DERM_RELIEF', 'That advice could make it worse.', care.relief);
  if (kind === 'interval') return value === c.interval || allowedInterval(value) ? null : bad('DERM_INTERVAL', 'That is not the interval for this stable patient.', label(INTERVALS, c.interval));
  if (kind === 'disposition') return value === c.disposition ? null : bad('DERM_DISPOSITION', c.disposition === 'provider' ? `${care.flagWhy} A provider sees them now.` : 'There is no red flag here.', label(DISPOSITIONS, c.disposition));
  if (kind === 'review') return value === 'nco' ? null : bad('DERM_NO_REVIEW', 'A self-care patient is reviewed before they leave.', label(REVIEWS, 'nco'));
  if (kind === 'returnIf') return RETURN_IF.find((r) => r.v === value)?.ok ? null : bad('DERM_RTD', 'They may need to be seen again.', 'Come back if it is not working, gets worse, or something new appears.');
  if (kind === 'activity') return value === 'none' ? null : bad('DERM_RTD', `${c.protocol} gives no activity changes.`, label(ACTIVITY, 'none'));
  return null;
}

// Has this instruction step been completed correctly? Next stays locked until it has.
export function stepDone(id, c, a) {
  const good = okIds(forCase(RELIEF, c));
  switch (id) {
    case 'gloves': return a.gloves;
    // The complaint questions belong to the first step; the red-flag questions to the red-flag step ('look').
    case 'ask': return forCase(QUESTIONS, c).filter((q) => q.need === 'M1' || q.need === 'M2').every((q) => a.asked.includes(q.id));
    case 'look': return flagQuestions(c).every((q) => a.asked.includes(q.id)) && c.expose.every((x) => a[x]) && a.looked;
    case 'vitals': return VITAL_TOOLS.every((t) => a.taken.includes(t));
    case 'protocol': return a.protocol === c.protocol;
    case 'treat': return a.treatment === c.treatment && (c.treatment === 'refer' || (a.sig === c.sig && sameSet(a.relief, good))) && a.relief.every((v) => good.includes(v));
    case 'recheck': return a.rechecked && (a.interval === c.interval || allowedInterval(a.interval));
    case 'disposition': return a.disposition === c.disposition && (c.disposition !== 'rtd' || (a.review === 'nco' && sameSet(a.returnIf, okIds(RETURN_IF)) && a.activity === 'none'));
    case 'note': return a.noteOk;
    default: return false;
  }
}
