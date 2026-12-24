// ict/gyn/logic.js — every grading rule for the gynecological sick-call case (D29). Pure: no DOM.
// answers: { privacy, test, belly: [ids], tested, looked, gloves, vitals, taken, retaken, asked: [ids], protocol, treatment, given: [every item given],
//            sig, relief: [ids], symptoms, rechecked, disposition, review, returnIf: [ids], activity,
//            doc: {complaint, lmp, hcg, vitals, findings, protocol, treatment, disposition} }
import { ERRORS, CARE, QUESTIONS, FINDINGS, RELIEF, RETURN_IF, TREATMENTS, SIGS, DISPOSITIONS, REVIEWS, ACTIVITY, PROTOCOLS, TOOLS, VITAL_TOOLS, RECHECK_ASKS, AREAS, NOTE_EXTRA } from './config.js';
import { sameSet, okIds, forCase, partsOf, vitalsEntry, givenItems, decided, before as beforeOf, recheckMiss, andMore, labelOf as label } from '../../engine/casekit.js';
export { forCase, partsOf, vitalsEntry };

const flagQuestions = (c) => forCase(QUESTIONS, c).filter((q) => q.need === 'flag');
const whereOf = (t, c) => (t.site ? c.siteName : t.where);
// The review's explanation of a miss, in this patient's words where CARE has them.
export const coachText = (code, c) => CARE[c.protocol].coach[code] || ERRORS[code].coach;

export const newAnswers = () => ({ order: {}, privacy: [], test: [], belly: [], tested: false, looked: false, gloves: false, vitals: false, taken: [], retaken: [], symptoms: false, given: [], sig: '', noteOk: false, asked: [], protocol: '', treatment: '', relief: [], rechecked: false, disposition: '', review: '', returnIf: [], activity: '', doc: {} });

// Facts that follow from the picks: the test was run; all four areas of the belly were checked.
export function settle(a) {
  a.tested = a.test.includes('cup');
  a.looked = AREAS.every((x) => a.belly.includes(x.v));
}

// Findings the learner has actually uncovered: by the question, the belly area, all four areas, or the vital-sign item.
export const revealed = (c, a) => c.findings.filter((v) => {
  const f = FINDINGS.find((x) => x.v === v);
  return (!!f.by && a.asked.includes(f.by)) || (!!f.area && a.belly.includes(f.area)) || (!!f.belly && a.looked) || (!!f.tool && (a.taken.includes(f.tool) || a.retaken.includes(f.tool)));
});
// The finding that sends her to a provider has been made: any of the listed ones, plus the test when the red flag needs it (I-2: a
// positive test AND pain). Never true for a patient without a red flag.
const redFlagFound = (c, a) => !!c.redFlag && (!c.redFlag.test || a.tested) && c.redFlag.any.some((f) => revealed(c, a).includes(f));

// A warm compress is an extra: never a medicine, never the treatment decision.
const isExtra = (v) => !!TREATMENTS.find((t) => t.v === v)?.extra;
const medicines = (a) => givenItems(a).filter((v) => !isExtra(v)), gaveMedicine = (a) => medicines(a).length > 0;
const decision = (c, a) => decided(c, { ...a, given: medicines(a) }); // so a compress alone still counts as treatment held (D27)
// A self-care patient sent to a higher level of care: allowed without approval (Pam p. 8, para 15b), so it is only noted (D33).
const sentHigher = (c, v) => c.disposition === 'rtd' && ['aem', 'provider'].includes(v);
// Advice that could do harm: neither right for her nor allowed.
const harmful = (v) => { const r = RELIEF.find((x) => x.v === v); return !r.ok && !r.optional; };

// Errors for one stage (0 assess, 1 treat, 2 disposition, 3 document) → [{ code, step, critical, detail? }].
export function stageErrors(stage, c, a) {
  const out = [], add = (code, detail) => out.push({ code, step: `P${stage + 1}`, critical: ERRORS[code].critical, ...(detail ? { detail } : {}) });
  // x came before y: both happened, x first. A milestone never reached is failed under its own rule, not here.
  const before = beforeOf(a), selfCare = c.disposition === 'rtd';
  if (stage === 0) {
    // Privacy and gloves count any time before she is examined. Late is the same noted miss as never, not a NO-GO.
    if (a.privacy.length < 2) add('GYN_NO_PRIVACY');
    else if (before('belly', 'privacy')) add('GYN_NO_PRIVACY', 'offered after the exam started');
    if (!a.gloves) add('GYN_NO_GLOVES');
    else if (before('exam', 'gloves')) add('GYN_NO_GLOVES', 'put on after the exam started');
    if (before('protocol', 'complaint') || (a.protocol && !a.asked.includes('opener'))) add('GYN_ORDER_PROTOCOL');
    if (!a.tested) add('GYN_NO_TEST');
    else if (!a.test.includes('order')) add('GYN_NO_ORDER');
    else if (before('test', 'order')) add('GYN_NO_ORDER', 'told after the test');
    if (!a.vitals) add('GYN_NO_VITALS');
    forCase(QUESTIONS, c).filter((q) => ['M1', 'flag'].includes(q.need) && !a.asked.includes(q.id))
      .forEach((q) => (q.id === 'lmp' ? add('GYN_LMP_NOT_ASKED') : add(q.need === 'flag' ? 'GYN_RED_FLAG_MISSED' : 'GYN_NOT_ASKED', q.label)));
    if (!a.looked) add('GYN_BELLY_NOT_CHECKED', a.belly.length ? `not checked: ${AREAS.filter((x) => !a.belly.includes(x.v)).map((x) => x.t.toLowerCase()).join(', ')}` : '');
    if (a.protocol !== c.protocol) add('GYN_PROTOCOL');
    if (!gaveMedicine(a) && !a.asked.includes('allergies')) add('GYN_ALLERGY_NOTED'); // with a medicine it is GYN_NO_ALLERGY
  }
  if (stage === 1) {
    const treatment = decision(c, a), extra = medicines(a).filter((v) => v !== treatment);
    if (treatment !== c.treatment || (c.sig && a.sig !== c.sig)) add('GYN_TREATMENT');
    else if (extra.length) add('GYN_TREATMENT', `${extra.map((v) => label(TREATMENTS, v)).join(', ')} was also given`);
    if (givenItems(a).some((v) => isExtra(v) && !c.alsoOk?.includes(v))) add('GYN_COMPRESS');
    if (gaveMedicine(a)) {
      if (!a.asked.includes('allergies')) add('GYN_NO_ALLERGY');
      else if (before('medicine', 'allergies')) add('GYN_NO_ALLERGY', 'asked after the medicine was given');
      if (medicines(a).includes('ibuprofen') && forCase(QUESTIONS, c).some((q) => q.id === 'nsaid')) {
        if (!a.asked.includes('nsaid')) add('GYN_NO_NSAID_CHECK');
        else if (before('medicine', 'nsaid')) add('GYN_NO_NSAID_CHECK', 'asked after the medicine was given');
      }
    }
    // Self-care patient: every correct piece of advice and nothing harmful. Referred patient: nothing harmful.
    if (a.relief.some(harmful) || (selfCare && !okIds(forCase(RELIEF, c)).every((v) => a.relief.includes(v)))) add('GYN_RELIEF');
    // Self-care: the whole assessment comes first. A red flag cannot wait, so her treatment may be held as soon as it is found (D27).
    const screen = !selfCare && treatment === 'refer' && !extra.length ? ['protocol', 'redFlag'] : ['questions', 'protocol', 'test', 'flags', 'vitals'];
    if (screen.some((x) => before('treatment', x))) add('GYN_ORDER_TREAT');
    const missed = recheckMiss(a, selfCare);
    if (missed !== null) add('GYN_NO_RECHECK', missed);
  }
  if (stage === 2) {
    if (before('disposition', selfCare ? 'treatment' : 'redFlag')) add('GYN_ORDER_DISPO');
    if (sentHigher(c, a.disposition)) add('GYN_SENT_HIGHER');
    else if (a.disposition !== c.disposition) add('GYN_DISPOSITION');
    else if (selfCare) {
      if (a.review !== 'nco') add('GYN_NO_REVIEW');
      if (!(sameSet(a.returnIf, okIds(RETURN_IF)) && a.activity === c.activity)) add('GYN_RTD');
    }
  }
  if (stage === 3) {
    const d = a.doc, found = revealed(c, a);
    if (before('note', 'disposition')) add('GYN_ORDER_NOTE');
    if (!d.complaint || !d.vitals || NOTE_EXTRA.some((x) => !d[x.id]) || (found.length && !d.findings?.length) || !d.protocol || !d.treatment || !d.disposition) add('GYN_DOC_MISSING');
    else {
      // Accuracy = the record matches what this learner uncovered and did. A decision that was wrong or never made is already
      // failed under its own measure, so it is not failed again here.
      const did = { ...a, treatment: decision(c, a) }, differs = (k) => did[k] !== '' && d[k] !== did[k] && !(k === 'treatment' && medicines(a).includes(d[k])); // a medicine really given is a true entry; a wrong one already failed M2 (D33)
      const wrong = [d.complaint !== c.noteComplaint && 'complaint', d.vitals !== vitalsEntry(a) && 'vital signs', ...NOTE_EXTRA.map((x) => d[x.id] !== x.answer(c, a) && x.label[0].toLowerCase() + x.label.slice(1)), !sameSet(d.findings || [], found) && 'findings',
        differs('protocol') && 'protocol', differs('treatment') && 'treatment', differs('disposition') && 'disposition'].filter(Boolean);
      if (wrong.length) add('GYN_DOC_WRONG', wrong.join(', '));
    }
  }
  return out;
}

// The milestones the order rules compare. Each is stamped the first time it becomes true.
export const milestones = (a, c) => ({
  privacy: a.privacy.length === 2,
  complaint: a.asked.includes('opener'),
  protocol: !!a.protocol,
  gloves: !!a.gloves,
  order: a.test.includes('order'),
  test: a.test.includes('cup'),
  belly: a.belly.length > 0,
  exam: a.belly.length > 0 || a.test.includes('cup'), // handling the sample already calls for gloves
  questions: QUESTIONS.filter((q) => q.need === 'M1').every((q) => a.asked.includes(q.id)),
  flags: flagQuestions(c).every((q) => a.asked.includes(q.id)) && a.looked,
  redFlag: redFlagFound(c, a),
  vitals: !!a.vitals,
  allergies: a.asked.includes('allergies'),
  nsaid: a.asked.includes('nsaid'),
  medicine: gaveMedicine(a),
  treatment: !!a.treatment,
  recheck: a.rechecked,
  disposition: !!a.disposition,
  note: Object.values(a.doc || {}).some((v) => (Array.isArray(v) ? v.length : v)),
});

export const allErrors = (c, a) => [0, 1, 2, 3].flatMap((s) => stageErrors(s, c, a));

const bad = (code, why, right, more = {}) => ({ code, why, right, ...more });

// One judgement for one pick: null = correct, otherwise { code, why, right }. Instruction mode uses it to say "Incorrect" at once; the
// same facts drive grading in stageErrors, so the two cannot disagree. graded = stageErrors reports it too, so Evaluation does not log
// it a second time at the pick.
export function judge(kind, value, c, a, extra) {
  const care = CARE[c.protocol];
  if (kind === 'ask') return QUESTIONS.find((q) => q.id === value)?.wrong ? bad('GYN_IRRELEVANT', 'That does not help with her complaint.', extra === 'look' ? care.flagAsks : 'Ask about her last period, pain, fever, medication and allergies.') : null;
  if (kind === 'recheckAsk') return RECHECK_ASKS.find((q) => q.id === value)?.wrong ? bad('GYN_IRRELEVANT', 'That is not a symptom check.', 'Ask how she feels now and whether there are any new symptoms.') : null;
  if (kind === 'test') return value === 'cup' && !a.test.includes('order') ? bad('GYN_NO_ORDER', 'The provider does not know yet.', 'Tell the provider first, then hand her the test.', { graded: true }) : null;
  if (kind === 'tool') {
    const t = TOOLS.find((x) => x.id === value), parts = partsOf(t, c);
    if (!parts) return bad('GYN_WRONG_TOOL', `Not needed for this exam: ${t.label.toLowerCase()}.`, 'Gloves, pregnancy test, BP cuff, pulse oximeter, thermometer, watch and the right treatment.');
    if (parts.length && !parts.includes(extra)) return bad('GYN_WRONG_TOOL', `The ${t.label.toLowerCase()} does not go there.`, `Place it on ${whereOf(t, c)}.`);
    return null;
  }
  if (kind === 'protocol') return value === c.protocol ? null : bad('GYN_PROTOCOL', 'That protocol does not match her complaint.', label(PROTOCOLS, c.protocol));
  if (kind === 'treatment' && isExtra(value)) return c.alsoOk?.includes(value) ? null : bad('GYN_COMPRESS', `${care.flagWhy} ${c.protocol} does not list a warm compress.`, label(TREATMENTS, c.treatment), { graded: true });
  if (kind === 'treatment') return value === c.treatment ? null : bad('GYN_TREATMENT', c.treatment === 'refer' ? care.flagWhy : value === 'refer' ? 'There is no red flag here.' : `${c.protocol} does not call for that here.`, label(TREATMENTS, c.treatment));
  if (kind === 'sig') return !c.sig || value === c.sig ? null : bad('GYN_TREATMENT', 'That is not how this medicine is given here.', label(SIGS, c.sig));
  if (kind === 'relief') return harmful(value) ? bad('GYN_RELIEF', 'That advice could make it worse.', care.relief) : null;
  if (kind === 'disposition') return value === c.disposition ? null : bad(sentHigher(c, value) ? 'GYN_SENT_HIGHER' : 'GYN_DISPOSITION', care.dispoWhy[value], label(DISPOSITIONS, c.disposition), sentHigher(c, value) ? { graded: true } : {});
  if (kind === 'review') return value === 'nco' ? null : bad('GYN_NO_REVIEW', 'A self-care patient is reviewed before she leaves.', label(REVIEWS, 'nco'));
  if (kind === 'returnIf') return RETURN_IF.find((r) => r.v === value)?.ok ? null : bad('GYN_RTD', 'She may need to be seen again.', 'Come back if it is not controlled, gets worse, or something new appears.');
  if (kind === 'activity') return value === c.activity ? null : bad('GYN_RTD', `That is not the ${c.protocol} activity change.`, label(ACTIVITY, c.activity || 'none'));
  return null;
}

// Instruction: what is left on this step, in plain words ([] = done). It names the job, never a graded answer.
export function remaining(id, c, a) {
  const signs = (done) => andMore('take', VITAL_TOOLS.filter((t) => !done.includes(t)).map((t) => TOOLS.find((x) => x.id === t).sign.toLowerCase()));
  const topics = (list) => andMore('ask about', list.filter((q) => !a.asked.includes(q.id)).map((q) => q.topic));
  switch (id) {
    case 'privacy': return [...(a.privacy.includes('curtain') ? [] : ['close the curtain']), ...(a.privacy.includes('chaperone') ? [] : ['offer a chaperone'])];
    case 'ask': return topics(forCase(QUESTIONS, c).filter((q) => q.need === 'M1' || q.need === 'M2'));
    case 'protocol': return a.protocol === c.protocol ? [] : ['pick the protocol that matches the complaint'];
    case 'gloves': return a.gloves ? [] : ['put on the exam gloves'];
    case 'test': return [...(a.test.includes('order') ? [] : ['tell the provider']), ...(a.tested ? [] : ['put the pregnancy test in her hand'])];
    case 'look': return [...topics(flagQuestions(c)), ...andMore('check her belly:', AREAS.filter((x) => !a.belly.includes(x.v)).map((x) => x.t.toLowerCase()))];
    case 'vitals': return signs(a.taken);
    case 'treat': {
      if (a.treatment !== c.treatment) return [givenItems(a).some(isExtra) ? `give the medicine ${c.protocol} lists (the compress is an extra)` : 'decide the treatment'];
      const left = okIds(forCase(RELIEF, c)).filter((v) => !a.relief.includes(v)).length, self = c.treatment !== 'refer';
      return [...(self && a.sig !== c.sig ? ['choose how often'] : []), ...(self && left ? [`tick the advice she needs (${left} more)`] : []), ...(a.relief.some(harmful) ? ['untick advice that could do harm'] : [])];
    }
    case 'recheck': return a.rechecked ? [] : [...signs(a.retaken), ...(a.symptoms ? [] : ['ask how she feels now'])];
    case 'disposition': {
      if (a.disposition !== c.disposition) return ['decide where she goes'];
      if (c.disposition !== 'rtd') return [];
      return [...(a.review !== 'nco' ? ['choose who reviews her with you'] : []), ...(sameSet(a.returnIf, okIds(RETURN_IF)) ? [] : ['tick when to come back']), ...(a.activity !== c.activity ? ['choose the activity changes'] : [])];
    }
    case 'note': return a.noteOk ? [] : ['fill in every field, then submit the entry'];
    default: return ['finish this step'];
  }
}
// Has this instruction step been completed correctly? Next stays locked until it has.
export const stepDone = (id, c, a) => remaining(id, c, a).length === 0;
