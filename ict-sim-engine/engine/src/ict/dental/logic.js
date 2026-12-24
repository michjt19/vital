// ict/dental/logic.js — every grading rule for the dental emergency case (D31). Pure: no DOM.
// answers: { gloves, airway: [checks done, and 'gauze' = pressure on the bleeding], position, vitals, taken, retaken, symptoms, rechecked,
//            second: { sign: which reading the recheck showed }, redo, asked, exam: [ids], looked, problem: [ids], given: [in order], sig, absig,
//            fill: [filling steps, in the order done], aftercare, hold, store, replanted (the tooth was put back once), evac, review, escort, returnIf, doc }
import { MOUTH_OPEN, ERRORS, CARE, QUESTIONS, AIRWAY, POSITIONS, EXAM, PROBLEMS, TREATMENTS, SIGS, ABSIGS, FILL, AFTERCARE, HOLDS, STORES, EVACS, REVIEWS, ESCORTS, RETURN_IF, RECHECK_ASKS, FINDINGS, COMPLAINTS, WHENS, VITALS_NONE, TOOTH_NOTE, GIVEN, TOOLS, VITAL_TOOLS } from './config.js';
import { sameSet, okIds, forCase, partsOf, vitalsEntry, before as beforeOf, recheckMiss, andMore, labelOf as label } from '../../engine/casekit.js';
export { forCase, partsOf, vitalsEntry };

const has = (v, list) => list.includes(v);
const isMed = (v) => !!TREATMENTS.find((t) => t.v === v)?.med;
const lower = (s) => s[0].toLowerCase() + s.slice(1);
const CORE = FILL.filter((x) => x.core).map((x) => x.v), STEP_IDS = FILL.map((x) => x.v);
const whereOf = (t, c) => (t.site ? c.siteName : t.where);
export const coachText = (code, c) => CARE[c.protocol].coach[code] || ERRORS[code].coach;

export const newAnswers = () => ({ order: {}, gloves: false, airway: [], position: '', vitals: false, taken: [], retaken: [], symptoms: false, rechecked: false, second: {}, askedBleeding: false, redo: false, asked: [], exam: [], looked: false, problem: [],
  given: [], treatment: '', sig: '', absig: '', fill: [], aftercare: [], hold: '', store: '', replanted: false, evac: '', review: '', escort: '', returnIf: [], noteOk: false, doc: {} });

// ---------- facts ----------
const checked = (a) => AIRWAY.every((x) => has(x.v, a.airway));
const pressed = (a) => has('gauze', a.airway) || has('gauze', a.given); // gauze counts from the airway screen or the treatment screen
const controlled = (c, a) => !c.bleeds || pressed(a);
const filled = (a) => has('filling', a.fill);
// What must be examined on this patient: the mouth always; the bite and the jaw too after a hit to the face.
const mustExamine = (c) => (c.protocol === 'trauma' ? EXAM : EXAM.filter((x) => x.v === 'open'));
const uncovers = (f, a) => (!!f.air && has(f.air, a.airway)) || (!!f.exam && has(f.exam, a.exam)) || (!!f.tool && (has(f.tool, a.taken) || has(f.tool, a.retaken)));
export const revealed = (c, a) => c.findings.filter((v) => uncovers(FINDINGS.find((f) => f.v === v), a));
// The danger sign that lets B or C leave right away (D27): anything found that is wrong. A has none.
const redFlagFound = (c, a) => c.evac === 'now' && revealed(c, a).length > 0;

export function settle(a) { a.looked = has('open', a.exam); }

// This task's own kinds of pick, stored.
export function record(kind, value, a, c) {
  if (['position', 'absig', 'hold', 'store', 'evac', 'escort'].includes(kind)) a[kind] = value;
  if (kind === 'store' && value === 'socket') a.replanted = true; // taking it out again does not undo it
  // With no tooth to fill, gauze or a rinse is what it is anywhere else: a treatment, not a filling step.
  if (kind === 'fill' && !c.fill && ['gauze', 'irrigate'].includes(value)) { a.fill = a.fill.filter((v) => v !== value); if (!has(value, a.given)) a.given.push(value); kind = 'treatment'; }
  if (kind === 'recheckAsk' && !RECHECK_ASKS.find((q) => q.id === value).wrong) a.askedBleeding = !controlled(c, a);
  if (kind === 'tool' && has(value, a.retaken)) a.second[value] ??= second(c, a, value); // a reading, once taken, does not change
  // Bleeding controlled only after a recheck was started: that recheck no longer shows how he is, so it starts over.
  if (value === 'gauze' && c.bleeds && (kind === 'airway' || kind === 'treatment') && (Object.values(a.second).includes(2) || a.askedBleeding)) { a.retaken = []; a.symptoms = false; a.rechecked = false; a.second = {}; a.askedBleeding = false; a.redo = true; delete a.order.recheck; }
}

// The second set of vital signs. C's gets worse while he is still bleeding (config readings[2]).
const second = (c, a, tool) => (c.readings[tool][2] && !controlled(c, a) ? 2 : 1);
export const reading = (c, a, tool, i) => c.readings[tool][i === 1 ? a.second[tool] ?? second(c, a, tool) : i];
export const nowText = (c, a) => (c.nowUntreated && !controlled(c, a) ? c.nowUntreated : c.now);

// ---------- the note ----------
export const noteFields = (c) => [
  { id: 'complaint', label: 'Chief complaint', type: 'select', required: true, options: COMPLAINTS },
  { id: 'when', label: 'When it started or happened', type: 'select', required: true, options: WHENS },
  { id: 'vitals', label: 'First vital signs', type: 'select', required: true, options: [...c.vitalsNote, VITALS_NONE] },
  { id: 'problem', label: 'Problem', type: 'checks', required: true, options: PROBLEMS },
  { id: 'findings', label: 'Findings', type: 'checks', required: true, options: forCase(FINDINGS, c) },
  { id: 'given', label: 'What you gave or did', type: 'checks', required: true, options: GIVEN },
  ...(c.tooth ? [{ id: 'tooth', label: 'Knocked-out tooth', type: 'select', required: true, options: TOOTH_NOTE }] : []),
  { id: 'evac', label: 'Where he goes', type: 'select', required: true, options: EVACS },
];
// What a truthful note says for what this learner did. '' = a decision never made, already failed under its own measure.
export const honestNote = (c, a) => ({ complaint: c.noteComplaint, when: has('when', a.asked) ? c.when : 'none', vitals: vitalsEntry(a), problem: [...a.problem], findings: revealed(c, a),
  given: [...(has('gauze', a.airway) && !has('gauze', a.given) ? ['gauze'] : []), ...a.given, ...(filled(a) ? ['filling'] : [])], ...(c.tooth ? { tooth: a.replanted ? 'socket' : a.store || 'none' } : {}), evac: a.evac });
export function noteRight(c, a) {
  const h = honestNote(c, a);
  return `${noteFields(c).map((f) => `${lower(f.label)}: ${f.type === 'checks' ? h[f.id].map((v) => label(f.options, v)).join(', ') || 'none' : h[f.id] ? label(f.options, h[f.id]) : 'as decided'}`).join('; ')}.`;
}

// ---------- the filling ----------
// Clean, dry, then fill: those three, in that order, are what can fail the measure. Everything else about the steps is noted.
const coreRight = (done) => CORE.every((v) => has(v, done)) && sameOrder(done.filter((v) => has(v, CORE)), CORE);
const sameOrder = (x, y) => x.join() === y.join();
function fillNotes(a) {
  const missed = STEP_IDS.filter((v) => !has(v, a.fill)), advice = !sameSet(a.aftercare, okIds(AFTERCARE));
  return [missed.length && `left out: ${missed.map((v) => lower(label(FILL, v))).join(', ')}`, !sameOrder(a.fill, STEP_IDS.filter((v) => has(v, a.fill))) && 'steps out of order', advice && 'advice incomplete or wrong'].filter(Boolean);
}

// ---------- grading ----------
// Errors for one stage (0 life threats, 1 name the problem, 2 medicine, 3 filling, 4 evacuate, 5 document) → [{ code, step, critical, detail? }].
export function stageErrors(stage, c, a) {
  const out = [], add = (code, detail) => out.push({ code, step: `P${stage + 1}`, critical: ERRORS[code].critical, ...(detail ? { detail } : {}) });
  const before = beforeOf(a), risk = c.evac === 'now'; // x came before y: both happened, x first. Something never done is failed under its own rule.
  if (stage === 0) {
    const left = AIRWAY.filter((x) => !has(x.v, a.airway));
    if (left.length) add('DENT_AIRWAY', `not checked: ${left.map((x) => x.topic.replace(/^for /, '')).join(', ')}`);
    if (!controlled(c, a)) add('DENT_BLEEDING');
    if (c.bleeds && a.position !== 'lean') add(has(a.position, ['back', 'tilt']) ? 'DENT_POSITION' : 'DENT_POSITION_NOTED', a.position ? lower(label(POSITIONS, a.position)) : 'you never told him how to sit');
    else if (!c.bleeds && risk && ['back', 'tilt'].includes(a.position)) add('DENT_POSITION_NOTED', lower(label(POSITIONS, a.position)));
    if (!a.vitals) add('DENT_NO_VITALS');
    if (!a.gloves) add('DENT_NO_GLOVES'); else if (before('touched', 'gloves')) add('DENT_NO_GLOVES', 'put on after you had touched his face');
    const early = [['medicine', 'medicine'], ['fillStart', 'the filling'], ['tooth', 'the tooth']].filter(([k]) => before(k, 'safe')).map(([, t]) => t);
    if (early.length) add('DENT_ORDER_LIFE', `${early.join(' and ')} came first`);
    const missed = recheckMiss(a, !risk);
    if (missed !== null) add(risk ? 'DENT_NO_RECHECK' : 'DENT_RECHECK_NOTED', missed);
  }
  if (stage === 1) {
    forCase(QUESTIONS, c).filter((q) => ['M2', 'note'].includes(q.need) && !has(q.id, a.asked)).forEach((q) => (q.need === 'note' ? add('DENT_ASK_NOTED') : add('DENT_NOT_ASKED', q.label)));
    if (!a.given.some(isMed) && !has('allergies', a.asked)) add('DENT_ALLERGY_NOTED'); // with a medicine it is DENT_NO_ALLERGY
    const undone = EXAM.filter((x) => !has(x.v, a.exam)), must = mustExamine(c), fails = undone.filter((x) => must.includes(x)), rest = undone.filter((x) => !must.includes(x));
    if (fails.length) add('DENT_NOT_EXAMINED', `you did not ${fails.map((x) => x.topic).join(', ')}`);
    if (rest.length) add('DENT_EXAM_NOTED', `you did not ${rest.map((x) => x.topic).join(', ')}`);
    if (!sameSet(a.problem, c.problems)) add('DENT_PROBLEM', a.problem.length ? `you named: ${a.problem.map((v) => lower(label(PROBLEMS, v))).join(', ')}` : 'none named');
    else if (before('named', 'examined')) add('DENT_PROBLEM_EARLY');
  }
  if (stage === 2) {
    const given = (v) => has(v, a.given), meds = a.given.filter(isMed), eases = meds.some((v) => has(v, c.pain) || c.painNoted?.includes(v));
    const wrong = [given('ibuprofen') && !has('ibuprofen', c.pain) && !c.painNoted?.includes('ibuprofen') && 'ibuprofen', given('antibiotic') && c.protocol === 'lost' && 'an antibiotic'].filter(Boolean);
    if (wrong.length) add('DENT_MEDICINE', `${wrong.join(' and ')} was given`);
    if (!eases && !given('ibuprofen')) add('DENT_NO_PAIN_MED');
    if (has('antibiotic', c.gives) && !given('antibiotic')) add('DENT_NO_ANTIBIOTIC');
    const extra = notNeeded(c, a.given); if (extra.length) add('DENT_MED_NOTED', extra.map((v) => lower(label(TREATMENTS, v))).join(', '));
    const dose = [eases && a.sig !== 'prn6' && 'the pain medicine', has('antibiotic', c.gives) && given('antibiotic') && a.absig !== 'q8' && 'the antibiotic'].filter(Boolean);
    if (dose.length) add('DENT_DOSE', dose.join(' and '));
    if (meds.length) { if (!has('allergies', a.asked)) add('DENT_NO_ALLERGY'); else if (before('medicine', 'allergies')) add('DENT_NO_ALLERGY', 'asked after the medicine was given'); }
    if (given('ibuprofen')) { if (!has('nsaid', a.asked)) add('DENT_NO_NSAID_CHECK'); else if (before('ibuprofen', 'nsaid')) add('DENT_NO_NSAID_CHECK', 'asked after the medicine was given'); }
    if (given('acetaminophen')) { if (!has('liver', a.asked)) add('DENT_NO_ACET_CHECK'); else if (before('acetaminophen', 'liver')) add('DENT_NO_ACET_CHECK', 'asked after the medicine was given'); }
    // A can wait, so he is fully assessed first. B and C only need the problem named: a danger sign does not wait for the rest (D27).
    if ((risk ? ['named'] : ['named', 'examined', 'questions', 'vitals']).some((x) => before('medicine', x))) add('DENT_ORDER_TREAT');
  }
  if (stage === 3) {
    if (!c.fill) { if (filled(a)) add('DENT_FILL_WRONG'); } // otherwise nothing to do: the task sheet's N/A
    else if (!filled(a)) add('DENT_NO_FILLING');
    else {
      if (!coreRight(a.fill)) add('DENT_FILL_STEPS'); else { const notes = fillNotes(a); if (notes.length) add('DENT_FILL_NOTED', notes.join('; ')); }
      if (before('filled', 'named')) add('DENT_ORDER_FILL');
    }
  }
  if (stage === 4) {
    if (c.tooth) {
      if (a.replanted) add('DENT_REPLANT');
      else if (!okIds(STORES).includes(a.store)) add('DENT_TOOTH', a.store ? lower(label(STORES, a.store)) : 'nothing was done with it');
      else if (!okIds(HOLDS).includes(a.hold)) add('DENT_TOOTH_NOTED', a.hold ? lower(label(HOLDS, a.hold)) : 'never chosen');
    }
    if (!risk && a.evac === 'now') add('DENT_EVAC_NOTED');
    else if (a.evac !== c.evac) add('DENT_EVAC', a.evac ? `you chose: ${lower(label(EVACS, a.evac))}` : 'never decided');
    else {
      if (risk && a.escort !== 'medic') add('DENT_ESCORT');
      if (!risk && a.review !== 'nco') add('DENT_NO_REVIEW');
      if (!risk && !sameSet(a.returnIf, okIds(RETURN_IF))) add('DENT_RETURN_NOTED');
    }
    if ((risk ? ['redFlag'] : ['named', 'medicine', 'filled']).some((x) => before('evac', x))) add('DENT_ORDER_EVAC');
  }
  if (stage === 5) {
    const d = a.doc, h = honestNote(c, a), fields = noteFields(c), empty = (f) => (f.type === 'checks' ? h[f.id].length > 0 && !d[f.id]?.length : !d[f.id]);
    if (before('note', 'evac')) add('DENT_ORDER_NOTE');
    if (fields.some(empty)) add('DENT_DOC_MISSING');
    else {
      const wrong = fields.filter((f) => (f.type === 'checks' ? !sameSet(d[f.id] || [], h[f.id]) : h[f.id] !== '' && d[f.id] !== h[f.id] && !(f.id === 'tooth' && a.replanted && d.tooth === a.store))).map((f) => lower(f.label));
      if (wrong.length) add('DENT_DOC_WRONG', wrong.join(', '));
    }
  }
  return out;
}
// Given, but not called for, where no source makes it a failure (D31). Gauze on a patient who is not bleeding is a wrong item, noted when it is used.
const notNeeded = (c, given) => given.filter((v) => (isMed(v) ? c.protocol === 'trauma' && !has(v, c.gives) : v !== 'gauze' && !has(v, c.alsoOk)));

// The milestones the order rules compare. Each is stamped the first time it becomes true.
export const milestones = (a, c) => ({
  gloves: !!a.gloves,
  touched: a.airway.some((v) => v !== 'voice' && v !== 'breath') || a.exam.length > 0 || a.fill.length > 0,
  airway: checked(a),
  bleeding: !!c.bleeds && pressed(a),
  safe: checked(a) && controlled(c, a),
  vitals: !!a.vitals,
  complaint: has('opener', a.asked),
  questions: forCase(QUESTIONS, c).filter((q) => q.need === 'M2').every((q) => has(q.id, a.asked)),
  examined: has('open', a.exam),
  named: a.problem.length > 0,
  redFlag: redFlagFound(c, a),
  allergies: has('allergies', a.asked),
  nsaid: has('nsaid', a.asked),
  liver: has('liver', a.asked),
  medicine: a.given.some(isMed),
  ibuprofen: has('ibuprofen', a.given),
  acetaminophen: has('acetaminophen', a.given),
  fillStart: a.fill.length > 0,
  filled: filled(a),
  tooth: !!(a.hold || a.store),
  treatment: a.given.length > 0 || filled(a) || (!!c.bleeds && pressed(a)), // something was done for him, for the recheck rule
  disposition: !!a.evac,
  evac: !!a.evac,
  recheck: a.rechecked,
  note: Object.values(a.doc || {}).some((v) => (Array.isArray(v) ? v.length : v)),
});

export const allErrors = (c, a) => [0, 1, 2, 3, 4, 5].flatMap((s) => stageErrors(s, c, a));

const bad = (code, why, right, more = {}) => ({ code, why, right, ...more });
const graded = { graded: true }; // stageErrors reports it too, so Evaluation does not log it a second time at the pick

// One judgement for one pick: null = correct, otherwise { code, why, right }. Instruction uses it to say "Incorrect" at once; the same facts
// drive grading in stageErrors, so the two cannot disagree.
export function judge(kind, value, c, a, extra) {
  const care = CARE[c.protocol];
  if (kind === 'ask') return QUESTIONS.find((q) => q.id === value)?.wrong ? bad('DENT_IRRELEVANT', 'That does not help with this problem.', 'Ask about when it started, pain, fever, medicines, allergies and pain medicine safety.') : null;
  if (kind === 'recheckAsk') return RECHECK_ASKS.find((q) => q.id === value)?.wrong ? bad('DENT_IRRELEVANT', 'That tells you nothing about his airway.', 'Have him swallow and speak, and ask how he feels.') : null;
  if ((kind === 'airway' || kind === 'treatment') && value === 'gauze' && !c.bleeds) return bad('DENT_WRONG_TOOL', 'He is not bleeding.', 'Leave the gauze in the tray for now.');
  if (kind === 'tool') {
    const t = TOOLS.find((x) => x.id === value), parts = partsOf(t, c);
    return parts.length && !parts.includes(extra) ? bad('DENT_WRONG_TOOL', `The ${t.label.replace(/^[A-Z](?=[a-z])/, (s) => s.toLowerCase())} does not go there.`, `Place it on ${whereOf(t, c)}.`) : null;
  }
  if (kind === 'position') {
    if (c.bleeds && value === 'up') return bad('DENT_POSITION_NOTED', 'Blood can still run down his throat.', label(POSITIONS, 'lean'), graded);
    if (c.bleeds) return value === 'lean' ? null : bad('DENT_POSITION', 'Blood would run down his throat.', label(POSITIONS, 'lean'), graded);
    return c.evac === 'now' && has(value, ['back', 'tilt']) ? bad('DENT_POSITION_NOTED', 'That can make a swollen airway worse.', 'Let him sit up.', graded) : null;
  }
  if (kind === 'problem') {
    if (!extra || c.problems.includes(value)) return null;
    const p = PROBLEMS.find((x) => x.v === value); return bad('DENT_PROBLEM', `${p.t} looks like this: ${lower(p.sign)}`, care.coach.DENT_PROBLEM);
  }
  if (kind === 'treatment') {
    const name = label(TREATMENTS, value);
    if (value === 'antibiotic' && !has('antibiotic', c.gives)) return c.protocol === 'lost' ? bad('DENT_MEDICINE', 'He has no fever and no swelling.', care.pain) : bad('DENT_MED_NOTED', 'Sources differ on an antibiotic for a jaw injury. Leave it to the provider.', care.pain, graded);
    if (isMed(value) && !has(value, [...c.pain, 'antibiotic'])) return c.painNoted?.includes(value) ? bad('DENT_MED_NOTED', 'It can make bleeding worse, and he took a hard hit to the head.', care.pain, graded) : bad('DENT_MEDICINE', 'It is not safe for him.', care.pain);
    return notNeeded(c, [value]).length ? bad('DENT_MED_NOTED', `Not needed here: ${lower(name)}.`, care.pain, graded) : null;
  }
  if (kind === 'sig') return value === 'prn6' ? null : bad('DENT_DOSE', 'That is not the dose on the dental card.', label(SIGS, 'prn6'));
  if (kind === 'absig') return value === 'q8' ? null : bad('DENT_DOSE', 'That is not the dose on the dental card.', label(ABSIGS, 'q8'));
  if (kind === 'fill') {
    if (!c.fill) return value === 'filling' ? bad('DENT_FILL_WRONG', care.coach.DENT_FILL_WRONG, 'No filling') : ['gauze', 'irrigate'].includes(value) ? judge('treatment', value, c, a) : null;
    const next = STEP_IDS.find((v) => !has(v, a.fill)), core = has(value, CORE) || has(next, CORE);
    return !next || value === next || has(value, a.fill) ? null : bad(core ? 'DENT_FILL_STEPS' : 'DENT_FILL_NOTED', 'That step comes later.', `${label(FILL, next)} first.`, graded);
  }
  if (kind === 'aftercare') return extra === false || AFTERCARE.find((x) => x.v === value).ok ? null : bad('DENT_FILL_NOTED', value === 'hard' ? 'Pressing hard can break it or push it out.' : 'A dentist still has to fix this tooth.', 'Nothing solid for 2 hours, chew on the other side, and see the dentist.', graded);
  if (kind === 'hold') return okIds(HOLDS).includes(value) ? null : bad('DENT_TOOTH_NOTED', value === 'root' ? 'Touching or scrubbing the root damages it.' : 'It dries out in his hand.', label(HOLDS, 'crown'), graded);
  if (kind === 'store') return okIds(STORES).includes(value) ? null : value === 'socket' ? bad('DENT_REPLANT', 'In the field the risk of infection is high.', 'In milk or saline') : bad('DENT_TOOTH', value === 'dry' ? 'The tooth dries out.' : 'A dentist may still want it.', 'In milk or saline');
  if (kind === 'evac') return value === c.evac ? null : value === 'now' ? bad('DENT_EVAC_NOTED', care.evacWhy.now, label(EVACS, c.evac), graded) : bad('DENT_EVAC', care.evacWhy[value], label(EVACS, c.evac));
  if (kind === 'review') return value === 'nco' ? null : bad('DENT_NO_REVIEW', 'The ADTMC (p. 12) requires a review before you send anyone to dental.', label(REVIEWS, 'nco'));
  if (kind === 'escort') return c.evac !== 'now' || value === 'medic' ? null : bad('DENT_ESCORT', 'His airway can close on the way.', label(ESCORTS, 'medic'));
  if (kind === 'returnIf') return extra === false || RETURN_IF.find((r) => r.v === value).ok ? null : bad('DENT_RETURN_NOTED', 'The filling is temporary, and a tooth can still get infected.', 'Come back for swelling, fever, trouble swallowing, worse pain, or if the filling falls out.', graded);
  return null;
}

// Instruction: what is left on this step, in plain words ([] = done). It names the job, never a graded answer.
export function remaining(id, c, a) {
  const signs = (done) => andMore('take', VITAL_TOOLS.filter((t) => !done.includes(t)).map((t) => TOOLS.find((x) => x.id === t).sign.toLowerCase()));
  switch (id) {
    case 'airway': return [...(a.gloves ? [] : ['put on gloves and eye protection']), ...andMore('check', AIRWAY.filter((x) => !has(x.v, a.airway)).map((x) => x.topic)), ...(controlled(c, a) ? [] : ['control any bleeding']), ...(c.bleeds && a.position !== 'lean' ? ['choose how he sits'] : [])];
    case 'vitals': return signs(a.taken);
    case 'ask': return andMore('ask about', forCase(QUESTIONS, c).filter((q) => q.need && !has(q.id, a.asked)).map((q) => q.topic));
    case 'look': return EXAM.filter((x) => !has(x.v, a.exam)).map((x) => x.topic);
    case 'identify': return sameSet(a.problem, c.problems) ? [] : [a.problem.length ? 'there is another problem to name' : 'tick what you found'];
    case 'treat': {
      const pain = a.given.some((v) => has(v, c.pain)), infection = !has('antibiotic', c.gives) || has('antibiotic', a.given);
      return [...(pain ? [] : ['give something for the pain']), ...(infection ? [] : ['give what else this problem needs']), ...(pain && a.sig !== 'prn6' ? ['choose the pain medicine directions'] : []), ...(has('antibiotic', a.given) && a.absig !== 'q8' ? ['choose the antibiotic directions'] : [])];
    }
    case 'filling': { const left = STEP_IDS.filter((v) => !has(v, a.fill)).length; return left ? [`finish the steps (${left} left)`] : sameSet(a.aftercare, okIds(AFTERCARE)) ? [] : ['tick what to tell him']; }
    case 'tooth': return [...(okIds(HOLDS).includes(a.hold) ? [] : ['choose how to handle it']), ...(okIds(STORES).includes(a.store) ? [] : ['choose where to keep it'])];
    case 'evac': return a.evac !== c.evac ? ['decide where he goes'] : c.evac === 'now' ? (a.escort === 'medic' ? [] : ['choose who goes with him']) : [...(a.review === 'nco' ? [] : ['choose who reviews him with you']), ...(sameSet(a.returnIf, okIds(RETURN_IF)) ? [] : ['tick when to come back'])];
    case 'recheck': return a.rechecked ? [] : [...signs(a.retaken), ...(a.symptoms ? [] : ['have him swallow and speak'])];
    case 'note': return a.noteOk ? [] : ['fill in every field, then submit the entry'];
    default: return ['finish this step'];
  }
}
export const stepDone = (id, c, a) => remaining(id, c, a).length === 0;

// What the 3D patient shows for these answers (engine/casemouth.js). Picture only; nothing is graded from it.
export function paint(scene, a, c, screen) {
  scene.mouth?.({ open: a.looked && MOUTH_OPEN.includes(screen), gauze: c.bleeds ? pressed(a) : has('gauze', a.fill) && !filled(a), fill: a.fill, cold: has('cold', a.given), lean: a.position, tooth: a.store === 'socket' });
}
