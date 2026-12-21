// ict/derm/logic.js — every grading rule for the sick-call case. Pure: no DOM.
// answers: { gloves, vitals, looked, asked: [ids], protocol, treatment, relief: [ids], rechecked, interval,
//            disposition, review, returnIf: [ids], activity, doc: {complaint, findings, protocol, treatment, disposition} }
import { ERRORS, QUESTIONS, RELIEF, RETURN_IF, TREATMENTS, SIGS, INTERVALS, DISPOSITIONS, REVIEWS, ACTIVITY, PROTOCOLS, TOOLS, VITAL_TOOLS, RECHECK_ASKS } from './config.js';

const sameSet = (got, want) => got.length === want.length && want.every((v) => got.includes(v));
const okIds = (list) => list.filter((x) => x.ok).map((x) => x.v);

// Findings the learner has actually uncovered: by looking at the foot, or by asking about diabetes.
export const revealed = (c, a) => c.findings.filter((f) => (f === 'diabetes' ? a.asked.includes('diabetes') : a.looked));

// order: when each milestone was first reached, as a running count (1, 2, 3…), for the Evaluation order rules.
export const newAnswers = () => ({ order: {}, gloves: false, vitals: false, looked: false, boots: false, socks: false, taken: [], retaken: [], symptoms: false, sig: '', noteOk: false, asked: [], protocol: '', treatment: '', relief: [], rechecked: false, interval: '', disposition: '', review: '', returnIf: [], activity: '', doc: {} });

// A medicine was given: anything picked at Treat except 'no medicine'.
const gaveMedicine = (a) => !!a.treatment && a.treatment !== 'refer';

// Errors for one stage (0 assess, 1 treat, 2 disposition, 3 document) → [{ code, step, detail? }].
export function stageErrors(stage, c, a) {
  const out = [], add = (code, detail) => out.push({ code, step: `P${stage + 1}`, critical: ERRORS[code].critical, ...(detail ? { detail } : {}) });
  // x came before y: both happened, x first. A milestone never reached is failed under its own rule, not here.
  const o = a.order || {}, before = (x, y) => !!o[x] && !!o[y] && o[x] < o[y];
  if (stage === 0) {
    // Gloves count any time before the foot is examined. Put on after it is the same noted miss, never NO-GO.
    if (!a.gloves) add('DERM_NO_GLOVES');
    else if (before('exam', 'gloves')) add('DERM_NO_GLOVES', 'put on after the exam');
    if (!a.vitals) add('DERM_NO_VITALS');
    QUESTIONS.filter((q) => ['M1', 'flag'].includes(q.need) && !a.asked.includes(q.id)).forEach((q) => add(q.need === 'flag' ? 'DERM_RED_FLAG_MISSED' : 'DERM_NOT_ASKED', q.label));
    if (!a.looked) add('DERM_NOT_LOOKED');
    if (a.protocol !== c.protocol) add('DERM_PROTOCOL');
  }
  if (stage === 1) {
    if (a.treatment !== c.treatment || (c.treatment === 'antifungal' && a.sig !== 'bid7')) add('DERM_TREATMENT');
    // Allergies come before any medicine (D25). A patient given no medicine is not judged on it.
    if (gaveMedicine(a)) {
      if (!a.asked.includes('allergies')) add('DERM_NO_ALLERGY');
      else if (before('medicine', 'allergies')) add('DERM_NO_ALLERGY', 'asked after the medicine was given');
    }
    // Self-care patient: every correct piece of advice and nothing harmful. Referred patient: nothing harmful.
    if (c.disposition === 'rtd' ? !sameSet(a.relief, okIds(RELIEF)) : a.relief.some((v) => !okIds(RELIEF).includes(v))) add('DERM_RELIEF');
    if (before('treatment', 'protocol') || before('treatment', 'flags')) add('DERM_ORDER_TREAT');
    if (!a.rechecked) add('DERM_NO_RECHECK');
    // A recheck done before treatment does not count as one, so its interval is not judged either (both are M2).
    else if (before('recheck', 'treatment')) add('DERM_NO_RECHECK', 'done before treatment');
    else if (a.interval !== '15') add('DERM_INTERVAL');
  }
  if (stage === 2) {
    if (before('disposition', 'treatment')) add('DERM_ORDER_DISPO');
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
    if (!d.complaint || (found.length && !d.findings?.length) || !d.protocol || !d.treatment || !d.disposition) add('DERM_DOC_MISSING');
    else {
      // Accuracy = the record matches what this learner uncovered and did. A decision that was wrong or never made is
      // already failed under its own measure, so it is not failed again here.
      const differs = (k) => a[k] !== '' && d[k] !== a[k];
      const wrong = [d.complaint !== 'feet' && 'complaint', !sameSet(d.findings || [], found) && 'findings', differs('protocol') && 'protocol',
        differs('treatment') && 'treatment', differs('disposition') && 'disposition'].filter(Boolean);
      if (wrong.length) add('DERM_DOC_WRONG', wrong.join(', '));
    }
  }
  return out;
}

// The milestones the order rules compare. Each is stamped the first time it becomes true.
export const milestones = (a) => ({
  gloves: !!a.gloves,
  exam: !!a.looked,
  protocol: !!a.protocol,
  flags: QUESTIONS.filter((q) => q.need === 'flag').every((q) => a.asked.includes(q.id)) && a.looked,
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
  // extra = the step the question was asked at: the complaint questions ('ask') or the J-6 red flags ('look').
  if (kind === 'ask') return QUESTIONS.find((q) => q.id === value)?.wrong ? bad('DERM_IRRELEVANT', 'That does not help with a skin complaint.', extra === 'look' ? 'Ask about diabetes and the immune system.' : 'Ask where it is, about pain, fever, medication and allergies.') : null;
  if (kind === 'recheckAsk') return RECHECK_ASKS.find((q) => q.id === value)?.wrong ? bad('DERM_IRRELEVANT', 'That is not a symptom check.', 'Ask how the feet feel now and whether there are any new symptoms.') : null;
  if (kind === 'remove') {
    if (value === 'top' || value === 'shorts') return bad('DERM_WRONG_REMOVE', 'You do not need that off for a foot complaint.', 'Take off the boots, then the socks.');
    return value === 'socks' && !a.boots ? bad('DERM_WRONG_REMOVE', 'The boots are still on.', 'Boots first, then socks.') : null;
  }
  if (kind === 'tool') {
    const t = TOOLS.find((x) => x.id === value), part = extra;
    if (!t.parts) return bad('DERM_WRONG_TOOL', `Not needed for this exam: ${t.label.toLowerCase()}.`, 'Gloves, BP cuff, pulse oximeter, thermometer, watch and the right medicine.');
    if (t.parts.length && !t.parts.includes(part)) return bad('DERM_WRONG_TOOL', `The ${t.label.toLowerCase()} does not go there.`, `Place it on ${t.where}.`);
    return null;
  }
  if (kind === 'protocol') return value === c.protocol ? null : bad('DERM_PROTOCOL', 'That protocol does not match the complaint.', label(PROTOCOLS, c.protocol));
  if (kind === 'treatment') return value === c.treatment ? null : bad('DERM_TREATMENT', c.treatment === 'refer' ? 'This patient has a J-6 red flag.' : 'J-6 does not call for that here.', label(TREATMENTS, c.treatment));
  if (kind === 'sig') return c.treatment === 'refer' || value === 'bid7' ? null : bad('DERM_TREATMENT', 'That is not the J-6 schedule.', label(SIGS, 'bid7'));
  if (kind === 'relief') return RELIEF.find((r) => r.v === value)?.ok ? null : bad('DERM_RELIEF', 'That advice could make it worse.', 'Clean and dry, fresh socks, ventilated shoes, antifungal powder, covered feet in public, no shared shoes.');
  if (kind === 'interval') return value === '15' ? null : bad('DERM_INTERVAL', 'That is not the interval for this stable patient.', label(INTERVALS, '15'));
  if (kind === 'disposition') return value === c.disposition ? null : bad('DERM_DISPOSITION', c.disposition === 'provider' ? 'A J-6 red flag means a provider sees them now.' : 'There is no red flag here.', label(DISPOSITIONS, c.disposition));
  if (kind === 'review') return value === 'nco' ? null : bad('DERM_NO_REVIEW', 'A self-care patient is reviewed before they leave.', label(REVIEWS, 'nco'));
  if (kind === 'returnIf') return RETURN_IF.find((r) => r.v === value)?.ok ? null : bad('DERM_RTD', 'They may need to be seen again.', 'Come back if it is not working, gets worse, or something new appears.');
  if (kind === 'activity') return value === 'none' ? null : bad('DERM_RTD', 'J-6 gives no activity changes.', label(ACTIVITY, 'none'));
  return null;
}

// Has this instruction step been completed correctly? Next stays locked until it has.
export function stepDone(id, c, a) {
  const good = okIds(RELIEF);
  switch (id) {
    case 'gloves': return a.gloves;
    // The complaint questions belong to the first step; the J-6 red-flag questions to the red-flag step ('look').
    case 'ask': return QUESTIONS.filter((q) => q.need === 'M1' || q.need === 'M2').every((q) => a.asked.includes(q.id));
    case 'look': return QUESTIONS.filter((q) => q.need === 'flag').every((q) => a.asked.includes(q.id)) && a.boots && a.socks && a.looked;
    case 'vitals': return VITAL_TOOLS.every((t) => a.taken.includes(t));
    case 'protocol': return a.protocol === c.protocol;
    case 'treat': return a.treatment === c.treatment && (c.treatment === 'refer' || (a.sig === 'bid7' && sameSet(a.relief, good))) && a.relief.every((v) => good.includes(v));
    case 'recheck': return a.rechecked && a.interval === '15';
    case 'disposition': return a.disposition === c.disposition && (c.disposition !== 'rtd' || (a.review === 'nco' && sameSet(a.returnIf, okIds(RETURN_IF)) && a.activity === 'none'));
    case 'note': return a.noteOk;
    default: return false;
  }
}
