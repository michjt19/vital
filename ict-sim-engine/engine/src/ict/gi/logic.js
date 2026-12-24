// ict/gi/logic.js — every grading rule for the gastrointestinal sick-call case (D32). Pure: no DOM.
// answers: { gloves, vitals, taken, retaken, asked: [ids], protocol, belly: [areas], exam: [ids], looked, treatment, given: [every item given], held, sig,
//            did: [the exam in the order it was done, for the panel], relief: [ids], symptoms, rechecked, second: { sign: which reading the recheck showed }, askedDry, redo, interval, disposition, review,
//            returnIf: [ids], activity, doc: {complaint, findings, vitals, dizzy, protocol, treatment, disposition} }
import { ERRORS, CARE, QUESTIONS, FINDINGS, RELIEF, RETURN_IF, TREATMENTS, SIGS, DISPOSITIONS, REVIEWS, ACTIVITY, PROTOCOLS, TOOLS, VITAL_TOOLS, RECHECK_ASKS, AREAS, EXAM, EVERY, NOTE_EXTRA } from './config.js';
import { sameSet, okIds, forCase, partsOf, vitalsEntry, givenItems, decided, before as beforeOf, recheckMiss, andMore, labelOf as label } from '../../engine/casekit.js';
export { forCase, partsOf, vitalsEntry };

const has = (v, list) => list.includes(v);
const isMed = (v) => !!TREATMENTS.find((t) => t.v === v)?.med;
const lower = (s) => s[0].toLowerCase() + s.slice(1);
const flagQuestions = (c) => forCase(QUESTIONS, c).filter((q) => q.need === 'flag');
const whereOf = (t, c) => (t.site ? c.siteName : t.where);
export const coachText = (code, c) => CARE[c.protocol].coach[code] || ERRORS[code].coach;

export const newAnswers = () => ({ order: {}, gloves: false, vitals: false, taken: [], retaken: [], asked: [], protocol: '', belly: [], exam: [], did: [], looked: false, given: [], treatment: '', held: false, sig: '', relief: [],
  symptoms: false, rechecked: false, second: {}, askedDry: false, redo: false, interval: '', disposition: '', review: '', returnIf: [], activity: '', noteOk: false, doc: {} });

// ---------- facts ----------
export function settle(a) { a.looked = AREAS.every((x) => has(x.v, a.belly)); } // all four areas pressed
// Parts of the exam that would miss a red flag on this patient if left out (config EXAM). The rest are only noted.
const mustExamine = (x, c) => x.flag === 'all' || !!x.flag?.includes(c.protocol);
const examLeft = (c, a, must) => EXAM.filter((x) => mustExamine(x, c) === must && !has(x.v, a.exam)).map((x) => x.todo);
const areasLeft = (a) => AREAS.filter((x) => !has(x.v, a.belly)).map((x) => lower(x.t));
const examined = (c, a) => a.looked && !examLeft(c, a, true).length;

// Findings the learner has actually uncovered: by a question, a belly area, all four areas, a part of the exam, or a vital-sign item.
export const revealed = (c, a) => c.findings.filter((v) => {
  const f = FINDINGS.find((x) => x.v === v);
  return (!!f.by && has(f.by, a.asked)) || (!!f.area && has(f.area, a.belly)) || (!!f.belly && a.looked) || (!!f.exam && has(f.exam, a.exam)) || (!!f.tool && (has(f.tool, a.taken) || has(f.tool, a.retaken)));
});
// What lets B or C be treated and referred right away (D27). Never true for a patient without a danger sign.
const redFlagFound = (c, a) => !!c.redFlag && (c.redFlag.any.some((f) => has(f, revealed(c, a))) || !!c.redFlag.asked?.some((q) => has(q, a.asked)));

// IV fluids for a patient who may have them but does not need them yet (ivOk) are noted on their own: they are not his treatment decision.
const aside = (c, v) => v === 'fluids' && !!c.ivOk;
const given = (c, a) => givenItems(a).filter((v) => !aside(c, v)), gaveMedicine = (a) => givenItems(a).some(isMed);
// The treatment decision. Fluids once running stay running: tapping Hold treatment afterwards does not take them back (D27).
const decision = (c, a) => (c.treatment === 'fluids' && has('fluids', a.given) && a.treatment === 'refer' ? 'fluids' : decided(c, { ...a, given: given(c, a) }));
// A self-care patient sent to a higher level of care: allowed without approval (Pam p. 8, para 15b), so it is only noted (D33).
const sentHigher = (c, v) => c.disposition === 'rtd' && has(v, ['aem', 'provider']);
const harmful = (v) => { const r = RELIEF.find((x) => x.v === v); return !r.ok && !r.optional; };

// A patient who needs fluids and has none yet: his second set of vital signs is worse, and so is how he feels (config readings[2]).
const dry = (c, a) => c.treatment === 'fluids' && !has('fluids', a.given);
export const reading = (c, a, tool, i) => c.readings[tool][i === 1 ? a.second[tool] ?? (dry(c, a) ? 2 : 1) : i];
export const nowText = (c, a) => (dry(c, a) ? c.nowUntreated : c.now);

// This task's own bookkeeping, after the shared player has stored the pick.
export function record(kind, value, a, c) {
  if (has(kind, ['belly', 'exam'])) a.did = [...a.did.filter((x) => x !== value), value];
  if (kind === 'treatment' && value === 'refer') a.held = true;
  if (kind === 'treatment' && aside(c, value)) a.treatment = a.held ? 'refer' : '';
  if (kind === 'tool' && has(value, a.retaken)) a.second[value] ??= dry(c, a) ? 2 : 1; // a reading, once taken, does not change
  if (kind === 'recheckAsk' && !RECHECK_ASKS.find((q) => q.id === value).wrong) a.askedDry = dry(c, a);
  // Fluids started only after a recheck was begun: that recheck no longer shows how he is, so it starts over.
  if (kind === 'treatment' && value === 'fluids' && c.treatment === 'fluids' && (Object.values(a.second).includes(2) || a.askedDry)) {
    a.retaken = []; a.symptoms = false; a.rechecked = false; a.second = {}; a.askedDry = false; a.redo = true; delete a.order.recheck;
  }
}

// ---------- grading ----------
// Errors for one stage (0 assess, 1 treat, 2 disposition, 3 document) → [{ code, step, critical, detail? }].
export function stageErrors(stage, c, a) {
  const out = [], add = (code, detail) => out.push({ code, step: `P${stage + 1}`, critical: ERRORS[code].critical, ...(detail ? { detail } : {}) });
  // x came before y: both happened, x first. A milestone never reached is failed under its own rule, not here.
  const before = beforeOf(a), selfCare = c.disposition === 'rtd';
  if (stage === 0) {
    if (before('protocol', 'complaint') || (a.protocol && !has('opener', a.asked))) add('GI_ORDER_PROTOCOL');
    if (a.protocol !== c.protocol) add('GI_PROTOCOL');
    if (!a.gloves) add('GI_NO_GLOVES'); else if (before('touched', 'gloves')) add('GI_NO_GLOVES', 'put on after you had touched him');
    forCase(QUESTIONS, c).filter((q) => ['M1', 'flag'].includes(q.need) && !has(q.id, a.asked)).forEach((q) => add(q.need === 'flag' ? 'GI_RED_FLAG_MISSED' : 'GI_NOT_ASKED', q.label));
    const left = [...examLeft(c, a, true), ...andMore('press', areasLeft(a))], rest = examLeft(c, a, false);
    if (left.length) add('GI_BELLY_NOT_CHECKED', `you did not ${left.join('; ')}`);
    if (rest.length) add('GI_LOOK_NOTED', `you did not ${rest.join('; ')}`);
    if (!a.vitals) add('GI_NO_VITALS');
    if (!gaveMedicine(a) && !has('allergies', a.asked)) add('GI_ALLERGY_NOTED'); // with a medicine it is GI_NO_ALLERGY
  }
  if (stage === 1) {
    const treatment = decision(c, a), extra = given(c, a).filter((v) => v !== treatment);
    if (treatment !== c.treatment || (c.sig && a.sig !== c.sig)) add('GI_TREATMENT');
    else if (extra.length) add('GI_TREATMENT', `${extra.map((v) => label(TREATMENTS, v)).join(', ')} was also given`);
    if (givenItems(a).some((v) => aside(c, v))) add('GI_IV_NOTED');
    if (gaveMedicine(a)) { if (!has('allergies', a.asked)) add('GI_NO_ALLERGY'); else if (before('medicine', 'allergies')) add('GI_NO_ALLERGY', 'asked after the medicine was given'); }
    if (has('bismuth', a.given) && forCase(QUESTIONS, c).some((q) => q.id === 'salicylate')) { if (!has('salicylate', a.asked)) add('GI_NO_SALICYLATE'); else if (before('bismuth', 'salicylate')) add('GI_NO_SALICYLATE', 'asked after the medicine was given'); }
    // Self-care patient: every correct piece of advice and nothing harmful. Referred patient: nothing harmful.
    if (a.relief.some(harmful) || (selfCare && !okIds(forCase(RELIEF, c)).every((v) => has(v, a.relief)))) add('GI_RELIEF');
    // Self-care: the whole assessment comes first. A danger sign cannot wait, so B and C may be treated as soon as it is found (D27).
    const screen = !selfCare && treatment === c.treatment && !extra.length ? ['protocol', 'redFlag'] : ['questions', 'protocol', 'flags', 'vitals'];
    if (screen.some((x) => before('treatment', x))) add('GI_ORDER_TREAT');
    // A recheck that does not count is not judged on its interval either (both are M2).
    const missed = recheckMiss(a, selfCare);
    if (missed !== null) add('GI_NO_RECHECK', missed || (a.redo ? 'done before the fluids were started' : ''));
    else if (!has(a.interval, c.intervals)) add(a.interval === '5' ? 'GI_INTERVAL_5' : 'GI_INTERVAL', a.interval ? '' : 'never chosen');
  }
  if (stage === 2) {
    if (!has('job', a.asked) && forCase(QUESTIONS, c).some((q) => q.id === 'job')) add('GI_JOB_NOTED');
    if (before('disposition', selfCare ? 'treatment' : 'redFlag')) add('GI_ORDER_DISPO');
    if (sentHigher(c, a.disposition)) add('GI_SENT_HIGHER');
    else if (a.disposition !== c.disposition) add('GI_DISPOSITION');
    else if (selfCare) {
      if (a.review !== 'nco') add('GI_NO_REVIEW');
      if (!(sameSet(a.returnIf, okIds(RETURN_IF)) && a.activity === c.activity)) add('GI_RTD');
    }
  }
  if (stage === 3) {
    const d = a.doc, found = revealed(c, a);
    if (before('note', 'disposition')) add('GI_ORDER_NOTE');
    if (!d.complaint || !d.vitals || NOTE_EXTRA.some((x) => !d[x.id]) || (found.length && !d.findings?.length) || !d.protocol || !d.treatment || !d.disposition) add('GI_DOC_MISSING');
    else {
      // Accuracy = the record matches what this learner uncovered and did. A decision that was wrong or never made is already failed under
      // its own measure, so it is not failed again here. An item he was really given is always a true entry, even if another decision followed.
      const did = { ...a, treatment: decision(c, a) }, differs = (k) => did[k] !== '' && d[k] !== did[k] && !(k === 'treatment' && has(d[k], a.given));
      const wrong = [d.complaint !== c.noteComplaint && 'complaint', !sameSet(d.findings || [], found) && 'findings', d.vitals !== vitalsEntry(a) && 'vital signs', ...NOTE_EXTRA.map((x) => d[x.id] !== x.answer(c, a) && lower(x.label)),
        differs('protocol') && 'protocol', differs('treatment') && 'treatment', differs('disposition') && 'disposition'].filter(Boolean);
      if (wrong.length) add('GI_DOC_WRONG', wrong.join(', '));
    }
  }
  return out;
}

// The milestones the order rules compare. Each is stamped the first time it becomes true.
export const milestones = (a, c) => ({
  complaint: has('opener', a.asked),
  questions: QUESTIONS.filter((q) => q.need === 'M1').every((q) => has(q.id, a.asked)),
  protocol: !!a.protocol,
  gloves: !!a.gloves,
  touched: a.belly.length > 0 || has('steth', a.exam) || has('fluids', a.given),
  flags: flagQuestions(c).every((q) => has(q.id, a.asked)) && examined(c, a),
  redFlag: redFlagFound(c, a),
  vitals: !!a.vitals,
  allergies: has('allergies', a.asked),
  salicylate: has('salicylate', a.asked),
  medicine: gaveMedicine(a),
  bismuth: has('bismuth', a.given),
  treatment: !!a.treatment,
  recheck: a.rechecked,
  disposition: !!a.disposition,
  note: Object.values(a.doc || {}).some((v) => (Array.isArray(v) ? v.length : v)),
});

export const allErrors = (c, a) => [0, 1, 2, 3].flatMap((s) => stageErrors(s, c, a));

const bad = (code, why, right, more = {}) => ({ code, why, right, ...more });
const graded = { graded: true }; // stageErrors reports it too, so Evaluation does not log it a second time at the pick

// Why a treatment is wrong for this patient.
function treatmentWhy(value, c, a) {
  if (c.treatment === 'refer') return CARE[c.protocol].flagWhy;
  if (c.treatment === 'fluids' && value === 'refer' && has('fluids', a.given)) return 'The IV is already running, and he still needs it.';
  if (c.treatment === 'fluids') return value === 'refer' ? 'He cannot keep water down. Holding treatment leaves him dehydrated.' : 'A medicine does not replace the fluid he has lost.';
  if (value === 'refer') return 'There is no red flag here.';
  if (value === 'fluids') return 'He can drink, and he shows no sign of dehydration.';
  return value === 'loperamide' ? 'It is the second choice, and only after you talk to the provider.' : `${c.protocol} does not call for that here.`;
}

// One judgement for one pick: null = correct, otherwise { code, why, right }. Instruction uses it to say "Incorrect" at once; the same facts
// drive grading in stageErrors, so the two cannot disagree.
export function judge(kind, value, c, a, extra) {
  const care = CARE[c.protocol];
  if (kind === 'ask') return QUESTIONS.find((q) => q.id === value)?.wrong ? bad('GI_IRRELEVANT', 'That does not help with his complaint.', extra === 'look' ? care.flagAsks : 'Ask how long, how bad the pain is, and about blood, dizziness, fever, medication and allergies.') : null;
  if (kind === 'recheckAsk') return RECHECK_ASKS.find((q) => q.id === value)?.wrong ? bad('GI_IRRELEVANT', 'That is not a symptom check.', 'Ask how he feels now and whether there are any new symptoms.') : null;
  if (kind === 'tool') {
    const t = TOOLS.find((x) => x.id === value), parts = partsOf(t, c);
    if (!parts) return bad('GI_WRONG_TOOL', `Not needed for this exam: ${lower(t.label)}.`, 'Gloves, stethoscope, BP cuff, pulse oximeter, thermometer, watch and the right treatment.');
    return parts.length && !has(extra, parts) ? bad('GI_WRONG_TOOL', `The ${t.label.replace(/^[A-Z](?=[a-z])/, (s) => s.toLowerCase())} ${t.many ? 'do' : 'does'} not go there.`, `Place ${t.many ? 'them' : 'it'} on ${whereOf(t, c)}.`) : null;
  }
  if (kind === 'protocol') return value === c.protocol ? null : bad('GI_PROTOCOL', 'That protocol does not match his chief complaint.', label(PROTOCOLS, c.protocol));
  if (kind === 'treatment' && aside(c, value)) return bad('GI_IV_NOTED', 'He is not dizzy, and nothing yet shows he is dehydrated. The provider may still want a line.', label(TREATMENTS, c.treatment), graded);
  if (kind === 'treatment') return value === c.treatment ? null : bad('GI_TREATMENT', treatmentWhy(value, c, a), label(TREATMENTS, c.treatment));
  if (kind === 'sig') return !c.sig || value === c.sig ? null : bad('GI_TREATMENT', c.sig === 'order' ? 'A medic does not pick the fluid and rate alone.' : 'Those are not the directions for this medicine.', label(SIGS, c.sig));
  if (kind === 'relief') return harmful(value) ? bad('GI_RELIEF', 'That advice could make it worse.', care.relief) : null;
  if (kind === 'interval') return has(value, [...c.intervals, '5']) ? null : bad('GI_INTERVAL', 'He could get worse in that time.', c.intervals.map((v) => label(EVERY, v)).join(', or '));
  if (kind === 'disposition') return value === c.disposition ? null : bad(sentHigher(c, value) ? 'GI_SENT_HIGHER' : 'GI_DISPOSITION', care.dispoWhy[value], label(DISPOSITIONS, c.disposition), sentHigher(c, value) ? graded : {});
  if (kind === 'review') return value === 'nco' ? null : bad('GI_NO_REVIEW', 'A self-care patient is reviewed before he leaves.', label(REVIEWS, 'nco'));
  if (kind === 'returnIf') return RETURN_IF.find((r) => r.v === value)?.ok ? null : bad('GI_RTD', 'He may need to be seen again.', 'Come back if it lasts more than a week, gets worse, or he gets dizzy or faint.');
  if (kind === 'activity') return value === c.activity ? null : bad('GI_RTD', value === 'gloves' ? 'Gloves are not enough. He could make the whole unit sick.' : `That is not the ${c.protocol} activity change.`, label(ACTIVITY, c.activity || 'none'));
  return null;
}

// Instruction: what is left on this step, in plain words ([] = done). It names the job, never a graded answer.
export function remaining(id, c, a) {
  const signs = (done) => andMore('take', VITAL_TOOLS.filter((t) => !has(t, done)).map((t) => TOOLS.find((x) => x.id === t).sign.toLowerCase()));
  const topics = (list) => andMore('ask about', list.filter((q) => !has(q.id, a.asked)).map((q) => q.topic));
  switch (id) {
    case 'ask': return topics(forCase(QUESTIONS, c).filter((q) => ['M1', 'M2', 'job'].includes(q.need)));
    case 'protocol': return a.protocol === c.protocol ? [] : ['pick the protocol that matches the complaint'];
    case 'gloves': return a.gloves ? [] : ['put on the exam gloves'];
    case 'look': return [...topics(flagQuestions(c)), ...andMore('check', [...EXAM.filter((x) => !has(x.v, a.exam)).map((x) => x.topic), ...(a.looked ? [] : [`${areasLeft(a).length} belly area${areasLeft(a).length > 1 ? 's' : ''}`])])];
    case 'vitals': return signs(a.taken);
    case 'treat': {
      if (a.treatment !== c.treatment) return ['decide the treatment'];
      const left = okIds(forCase(RELIEF, c)).filter((v) => !has(v, a.relief)).length;
      return [...(c.sig && a.sig !== c.sig ? ['choose the directions'] : []), ...(c.disposition === 'rtd' && left ? [`tick the advice he needs (${left} more)`] : []), ...(a.relief.some(harmful) ? ['untick advice that could do harm'] : [])];
    }
    case 'recheck': return [...(a.rechecked ? [] : [...signs(a.retaken), ...(a.symptoms ? [] : ['ask how he feels now'])]), ...(has(a.interval, [...c.intervals, '5']) ? [] : ['set how often to recheck'])];
    case 'disposition': {
      if (a.disposition !== c.disposition) return ['decide where he goes'];
      if (c.disposition !== 'rtd') return [];
      return [...(a.review !== 'nco' ? ['choose who reviews him with you'] : []), ...(sameSet(a.returnIf, okIds(RETURN_IF)) ? [] : ['tick when to come back']), ...(a.activity !== c.activity ? ['choose the activity changes'] : [])];
    }
    case 'note': return a.noteOk ? [] : ['fill in every field, then submit the entry'];
    default: return ['finish this step'];
  }
}
// Has this instruction step been completed correctly? Next stays locked until it has.
export const stepDone = (id, c, a) => remaining(id, c, a).length === 0;

// What the 3D patient shows for these answers. Picture only; nothing is graded from it.
export function paint(scene, a, c, screen) { scene.listen(has('steth', a.exam) && ['look', 'examine'].includes(screen)); }
