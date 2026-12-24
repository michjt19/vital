// ict/tele/logic.js — every grading rule for the telemedicine case (D30). Pure: no DOM.
// answers: { asked, gloves, dressing, looked, taken, vitals, retaken, symptoms, rechecked, priority,
//            tried: [lines, in order], secured: [lines], line: the open one, mode, script: { field: choice }, photos, geo (location tags off),
//            specialty, opening, caller, sent (the consult was answered), messaged (a message nobody answers in time), video (tried and dropped),
//            knewScript, knewReply: what had been checked when the script went out and when the question was answered,
//            reply, limits, readback, second: { sign: which reading the recheck showed }, given, sig, evac, followup, doc }
import { ERRORS, CARE, QUESTIONS, FIELDS, UNKNOWN, LINES, MODE_NAME, PRIORITIES, PHOTOS, SPECIALTIES, OPENING, TREATMENTS, FOLLOWUPS, RECHECK_ASKS, FINDINGS, COMPLAINTS, CONSULTANTS, ADVICE, VITALS_NONE, VITAL_TOOLS, TOOLS, REMOVALS } from './config.js';
import { sameSet, okIds, forCase, partsOf, vitalsEntry, before as beforeOf, andMore, labelOf as label } from '../../engine/casekit.js';
export { forCase, partsOf, vitalsEntry };

const okOf = (list) => list.find((x) => x.ok).v;
const lineOf = (v) => LINES.find((l) => l.v === v);
const isMed = (v) => !!TREATMENTS.find((t) => t.v === v)?.med;
const afterAllergies = (v) => isMed(v) && !TREATMENTS.find((t) => t.v === v).fluid; // fluid for shock never waits for that question
const whereOf = (t, c) => (t.site ? c.siteName : t.where);
const lower = (s) => s[0].toLowerCase() + s.slice(1);
export const coachText = (code, c) => CARE[c.protocol].coach[code] || ERRORS[code].coach;

export const newAnswers = () => ({ order: {}, asked: [], gloves: false, dressing: false, looked: false, vitals: false, taken: [], retaken: [], symptoms: false, rechecked: false, noteOk: false, doc: {},
  priority: '', tried: [], secured: [], line: '', mode: '', script: {}, photos: [], geo: false, specialty: '', opening: [], caller: '', sent: false, messaged: false, video: false, reply: '', limits: '', readback: '', knewScript: null, knewReply: null, leaked: [], toldGiven: [], gave: 0, redo: false, second: {},
  given: [], treatment: '', sig: '', evac: '', followup: '' });

// The lines the PACE plan calls for, in order: each one down to the first that works.
export const path = (c) => LINES.slice(0, LINES.findIndex((l) => l.v === c.line) + 1).map((l) => l.v);
// Has the learner done what it takes to know this? k = { asked: [questions], looked, vitals }; nothing = always known.
export const knows = (k, a) => !k || ((k.asked || []).every((q) => a.asked.includes(q)) && (!k.looked || a.looked) && (!k.vitals || a.vitals));

// The script's choices for one line: this patient's own, or for vital signs the same lists the note uses, plus "not checked".
export const fieldOptions = (f, c) => [...(f.id === 'vitals' ? c.vitalsNote.map((v) => ({ ...v, ok: v.v === 'base' })) : c.script[f.id]), ...(f.known ? [UNKNOWN] : [])];
// What an honest script says there for what this learner really did.
export const honest = (f, c, a) => (knows(f.known, a) ? okOf(fieldOptions(f, c)) : UNKNOWN.v);
const honestReply = (c, k) => (knows(c.consult.known, k) ? 'ok' : UNKNOWN.v);
// A report is judged by what had been checked when it was given; checking afterwards changes nothing.
const knownNow = (a) => ({ asked: [...a.asked], looked: a.looked, vitals: a.vitals });

// What in the script or the opening says who he is (name) or where they are, in the learner's own words.
const giveaways = (a, c) => [...FIELDS.flatMap((f) => { const o = fieldOptions(f, c).find((x) => x.v === a.script[f.id]); return o?.opsec ? [{ name: f.id === 'who', t: `${lower(f.label)}: “${o.t}”` }] : []; }), ...(a.opening.includes('grid') ? [{ name: false, t: 'you gave your grid location in the opening' }] : [])];
// His name and ID number may be spoken on a secure call: the consultant can ask for them (JTS CPG 94, pp. 12, 18), so that is only noted. In a
// message, or on an open line, they give him away (D34).
const mayName = (a) => !!a.line && lineOf(a.line).secure && ['phone', 'video'].includes(a.mode);

// This task's own kinds of pick, stored. The shared player has already refused what `blocked` or, in Instruction, `judge` turned down.
export function record(kind, value, a, c, extra) {
  const toggle = (k) => { a[k] = extra ? [...new Set([...a[k], value])] : a[k].filter((x) => x !== value); };
  if (['priority', 'mode', 'specialty', 'caller', 'reply', 'limits', 'readback', 'evac', 'followup'].includes(kind)) a[kind] = value;
  if (kind.startsWith('script.')) a.script = { ...a.script, [kind.slice(7)]: value };
  if (kind === 'photo') toggle('photos');
  if (kind === 'opening') toggle('opening');
  if (kind === 'geo') a.geo = !!extra;
  if (kind === 'line') { if (!a.tried.includes(value)) a.tried.push(value); if (c.lines[value] === 'up') a.line = value; }
  if (kind === 'secure' && !a.secured.includes(value)) a.secured.push(value);
  if (kind === 'tool' && a.retaken.includes(value)) a.second[value] ??= second(c, a, value); // a reading, once taken, does not change
  if (kind === 'connect') {
    if (a.mode === 'video' && !lineOf(a.line).ways.includes('video')) a.video = true; // the picture drops; nobody was reached
    else if (a.mode === 'message' && c.mode !== 'message') { a.messaged = true; a.leaked = giveaways(a, c).map((x) => x.t); } // sent, but nobody answers in time
    else { a.sent = true; a.knewScript = knownNow(a); a.toldGiven = [...a.given]; } // the consultant hears what was already given (JTS CPG 83, p. 12)
  }
  if (kind === 'reply') a.knewReply = knownNow(a);
  // More of the advice carried out after a recheck was started: that recheck no longer shows how he is, so it starts over and can be done again. A dressing changes no reading.
  if (kind === 'treatment') {
    const fresh = a.given.length > a.gave; a.gave = a.given.length;
    if (fresh && value !== 'gauze' && c.advised.includes(value) && (a.retaken.length || a.symptoms)) { a.retaken = []; a.symptoms = false; a.rechecked = false; a.second = {}; a.redo = true; delete a.order.recheck; }
  }
}

// What cannot be done yet, or any more: said plainly, never recorded and never graded. '' = go ahead.
const LOCKED = ['line', 'secure', 'mode', 'photo', 'geo', 'specialty', 'opening', 'caller', 'connect'];
export function blocked(kind, value, c, a) {
  if (a.sent && (LOCKED.includes(kind) || kind.startsWith('script.'))) return 'The consult has already started, so this is locked.';
  if (kind === 'priority' && a.sent && a.priority) return 'The consult has already started, so the priority is locked.'; // never set = still allowed, and late
  if (kind === 'connect') {
    if (!a.line) return 'No line is open yet. Work the PACE plan first.';
    if (!a.mode) return 'Choose how to reach them first.';
    if (!lineOf(a.line).secure && a.mode !== 'phone') return 'The radio carries voice only.';
    if (!Object.values(a.script).some(Boolean)) return 'The call script is empty. Fill it in first.';
    if (a.mode === 'message' && a.messaged) return 'The message is already sent. There is no reply yet.';
    if (a.mode !== 'message' && !a.caller) return 'Choose who gets the line up first.';
  }
  return '';
}

// The second set of vital signs. C's gets better only if the fluid was given (config readings[2]).
const second = (c, a, tool) => (c.readings[tool][2] && !a.given.includes('fluids') ? 2 : 1);
export const reading = (c, a, tool, i) => c.readings[tool][i === 1 ? a.second[tool] ?? second(c, a, tool) : i];
export const nowText = (c, a) => (c.nowUntreated && !a.given.includes('fluids') ? c.nowUntreated : c.now);

// Findings the learner has actually uncovered: by the exam or by the question.
export const revealed = (c, a) => c.findings.filter((v) => { const f = FINDINGS.find((x) => x.v === v); return f.look ? a.looked : a.asked.includes(f.by); });
const allGiven = (c, a) => c.advised.every((v) => a.given.includes(v));
const allButDressing = (c, a) => c.advised.every((v) => v === 'gauze' || a.given.includes(v));

// ---------- the note ----------
const WAYS = LINES.flatMap((l) => l.ways.map((w) => ({ v: `${l.v}-${w}`, t: `${l.name} (${lower(l.t)}), ${MODE_NAME[w]}` })));
const CONTACTS = [...WAYS, { v: 'none', t: 'No one was reached' }];
export const noteFields = (c) => [
  { id: 'complaint', label: 'Chief complaint', type: 'select', required: true, options: COMPLAINTS },
  { id: 'vitals', label: 'First vital signs', type: 'select', required: true, options: [...c.vitalsNote, VITALS_NONE] },
  { id: 'findings', label: 'Findings', type: 'checks', required: true, options: forCase(FINDINGS, c) },
  { id: 'priority', label: 'Consult priority', type: 'select', required: true, options: PRIORITIES },
  { id: 'contact', label: 'How they were reached', type: 'select', required: true, options: CONTACTS },
  { id: 'consultant', label: 'Consultant', type: 'select', required: true, options: CONSULTANTS },
  { id: 'advice', label: 'Advice received', type: 'select', required: true, options: ADVICE },
  { id: 'given', label: 'What you gave', type: 'checks', required: true, options: TREATMENTS },
  { id: 'followup', label: 'Report back', type: 'select', required: true, options: FOLLOWUPS },
];
const heard = (a) => !!a.reply; // the consultant gives the advice as soon as the question is answered
// What a truthful note says for what this learner did. '' = a decision never made, already failed under its own measure; for the advice, a
// consult that stopped before the final plan (M4).
export const honestNote = (c, a) => ({ complaint: c.noteComplaint, vitals: vitalsEntry(a), findings: revealed(c, a), priority: a.priority, contact: a.sent ? `${a.line}-${a.mode}` : 'none',
  consultant: a.sent ? c.consultant : 'none', advice: a.limits ? c.advice : heard(a) ? '' : 'none', given: [...a.given], followup: a.followup });
export function noteRight(c, a) {
  const h = honestNote(c, a);
  return noteFields(c).map((f) => `${lower(f.label)}: ${f.type === 'checks' ? (h[f.id].map((v) => label(f.options, v)).join(', ') || 'none') : h[f.id] ? label(f.options, h[f.id]) : f.id === 'advice' ? 'what you heard' : 'as decided'}`).join('; ') + '.';
}

// ---------- grading ----------
// Errors for one stage (0 priority, 1 PACE, 2 modality, 3 consult, 4 carry out, 5 document) → [{ code, step, critical, detail? }].
export function stageErrors(stage, c, a) {
  const out = [], add = (code, detail) => out.push({ code, step: `P${stage + 1}`, critical: ERRORS[code].critical, ...(detail ? { detail } : {}) });
  const before = beforeOf(a); // x came before y: both happened, x first. Something never done is failed under its own rule.
  if (stage === 0) {
    // Where he is and what day it is: required of the patient who is confused; for one who is plainly thinking clearly it is noted.
    QUESTIONS.filter((q) => q.need === 'M1' && !a.asked.includes(q.id)).forEach((q) => (q.id === 'orient' && c.protocol !== 'emergent' ? add('TELE_ORIENT_NOTED') : add('TELE_NOT_ASKED', q.label)));
    if (!a.given.some(afterAllergies) && !a.asked.includes('allergies')) add('TELE_ALLERGY_NOTED'); // with a medicine it is TELE_NO_ALLERGY
    if (!a.looked) add('TELE_NOT_EXAMINED');
    if (!a.vitals) add('TELE_NO_VITALS');
    if (c.protocol !== 'emergent') { const late = [before('consult', 'examined') && 'the exam', before('consult', 'vitals') && 'the vital signs', before('consult', 'allergies') && 'the allergy question'].filter(Boolean); if (late.length) add('TELE_CHECKED_LATE', late.join(' and ')); }
    if (!a.gloves) add('TELE_NO_GLOVES'); else if (before('exam', 'gloves')) add('TELE_NO_GLOVES', 'put on after the exam started');
    if (!a.priority) add('TELE_PRIORITY', 'never set');
    else if (a.priority !== c.protocol) add('TELE_PRIORITY', `you set ${a.priority}`);
    else if (before('contact', 'priority')) add('TELE_PRIORITY_LATE');
    // An emergent patient can be called emergent as soon as one emergent sign is found; nobody has to finish the set first.
    else if (before('priority', c.protocol === 'emergent' ? 'redFlag' : 'vitals')) add('TELE_PRIORITY_EARLY');
  }
  if (stage === 1) {
    if (!a.line) add('TELE_NO_LINE', a.tried.length ? 'stopped before a line connected' : '');
    else {
      const want = path(c), at = a.tried.findIndex((v, i) => v !== want[i]);
      if (at >= 0) add('TELE_PACE_ORDER', at < want.length ? `tried ${lineOf(a.tried[at]).name} before ${lineOf(want[at]).name}` : `went on to ${lineOf(a.tried[at]).name} after ${lineOf(c.line).name} had connected`);
      if (!lineOf(a.line).secure) { if (a.sent || a.messaged) add('TELE_OPEN_LINE'); } else if (!a.secured.includes(a.line)) add('TELE_NOT_SECURE');
      else if (before('contact', 'secure')) add('TELE_NOT_SECURE', 'checked after the consult was started');
    }
  }
  if (stage === 2) {
    if (!a.mode) add('TELE_MODE', 'never chosen');
    else if (a.messaged && !a.sent) add('TELE_MODE', 'a message was sent, and nobody answered in time');
    else if (a.mode !== c.mode && !(a.mode === 'video' && c.mode === 'phone')) add('TELE_MODE', `you chose a ${MODE_NAME[a.mode]}`);
    if (a.video || (a.mode === 'video' && c.mode === 'phone')) add('TELE_VIDEO');
  }
  if (stage === 3) {
    if (!a.sent) { add('TELE_NO_CONSULT'); return out; }
    const wrong = [], k = a.knewScript;
    FIELDS.forEach((f) => {
      const got = a.script[f.id], opt = fieldOptions(f, c).find((o) => o.v === got), name = lower(f.label);
      if (!got) wrong.push(`${name}: left empty`);
      else if (opt.opsec) return; // reported below
      else if (opt.clock && knows(f.known, k)) add('TELE_CLOCK');
      else if (opt.vague) add('TELE_VAGUE');
      else if (opt.aircraft) add('TELE_AIRCRAFT');
      else if (got !== honest(f, c, k)) wrong.push(`${name}: ${got === UNKNOWN.v ? 'you had checked this' : knows(f.known, k) ? 'does not match' : 'reported without checking'}`);
    });
    if (wrong.length) add('TELE_SCRIPT', wrong.join('; '));
    if (c.needsPhotos) {
      const lack = PHOTOS.filter((p) => p.need && !a.photos.includes(p.v)), shows = PHOTOS.filter((p) => p.id && a.photos.includes(p.v));
      if (lack.length) add('TELE_PHOTO', `not sent: ${lack.map((p) => lower(p.t)).join(', ')}`);
      if (shows.length || (a.photos.length && !a.geo)) add('TELE_PHOTO_ID', [...shows.map((p) => lower(p.t)), ...(a.geo ? [] : ['location tags left on'])].join(', '));
      if (a.photos.some((v) => PHOTOS.find((p) => p.v === v).poor)) add('TELE_PHOTO_POOR');
    }
    if (![c.specialty, 'ed'].includes(a.specialty)) add('TELE_SPECIALTY');
    if (!okIds(OPENING).every((v) => a.opening.includes(v))) add('TELE_OPENING');
    const told = giveaways(a, c), spoken = (x) => x.name && mayName(a);
    [...new Set([...a.leaked, ...told.filter((x) => !spoken(x)).map((x) => x.t)])].forEach((x) => add('TELE_OPSEC', x)); // a message already sent counts, whatever the script says now
    told.filter((x) => spoken(x) && !a.leaked.includes(x.t)).forEach((x) => add('TELE_NAME', x.t));
    if (a.opening.includes('aircraft') && !out.some((e) => e.code === 'TELE_AIRCRAFT')) add('TELE_AIRCRAFT');
    if (c.mayWorsen && a.caller === 'leave') add('TELE_LEFT_PATIENT');
    if (!a.readback) add('TELE_UNFINISHED', !a.reply ? 'the consultant’s question was not answered' : !a.limits ? 'you never said what you can and cannot do' : 'the advice was not read back');
    if (a.reply && a.reply !== honestReply(c, a.knewReply)) add('TELE_ANSWER', a.reply === UNKNOWN.v ? 'you had checked this' : knows(c.consult.known, a.knewReply) ? '' : 'answered without checking');
    if (a.limits && a.limits !== okOf(c.consult.limits)) add('TELE_LIMITS');
    if (a.readback && a.readback !== okOf(c.consult.readbacks)) add('TELE_READBACK');
  }
  if (stage === 4) {
    const lack = c.advised.filter((v) => !a.given.includes(v)), extra = a.given.filter((v) => isMed(v) && !c.advised.includes(v) && v !== 'acetaminophen');
    if (!heard(a)) add('TELE_TREATMENT', 'no advice was received');
    else if (lack.length || extra.length) add('TELE_TREATMENT', [lack.length && `not given: ${lack.map((v) => lower(label(TREATMENTS, v))).join(', ')}`, extra.length && `not advised: ${extra.map((v) => lower(label(TREATMENTS, v))).join(', ')}`].filter(Boolean).join('; '));
    else if (before('treated', 'advice')) add('TELE_TREAT_EARLY');
    if (heard(a) && a.given.includes('acetaminophen') && !c.advised.includes('acetaminophen')) add('TELE_EXTRA_ACET');
    if (c.protocol === 'emergent' && a.given.includes('acetaminophen') && (!a.asked.includes('orient') || before('tablet', 'oriented'))) add('TELE_SWALLOW');
    if (c.advised.includes('irrigate') && a.given.includes('irrigate') && a.given.includes('gauze') && a.given.indexOf('gauze') < a.given.indexOf('irrigate')) add('TELE_DRESSED_EARLY');
    if (a.given.includes(c.sigFor) && a.sig !== c.sig) add('TELE_DOSE', a.sig ? '' : 'never chosen');
    if (a.evac !== c.evac) add('TELE_EVAC', a.evac ? '' : 'never decided');
    if (a.given.some(afterAllergies)) { if (!a.asked.includes('allergies')) add('TELE_NO_ALLERGY'); else if (before('medicine', 'allergies')) add('TELE_NO_ALLERGY', 'asked after the medicine was given'); }
    if (!a.rechecked) add('TELE_NO_RECHECK', a.redo ? 'you treated him after your last check' : '');
    else if (before('recheck', 'medicated')) add('TELE_NO_RECHECK', 'done before the advice was carried out');
    else if (before('recheck', 'vitals')) add('TELE_NO_RECHECK', 'done before the first vital signs');
    if (a.followup !== c.followup) add('TELE_FOLLOWUP', a.followup ? '' : 'never chosen');
  }
  if (stage === 5) {
    const d = a.doc, h = honestNote(c, a), fields = noteFields(c), empty = (f) => (f.type === 'checks' ? h[f.id].length > 0 && !d[f.id]?.length : !d[f.id]);
    if (before('note', 'advice') || before('note', 'treatment')) add('TELE_ORDER_NOTE');
    if (!Object.keys(d).length || fields.some(empty)) add('TELE_DOC_MISSING');
    else {
      // Accuracy = the record matches what this learner found and did. A decision that was wrong is failed under its own measure only.
      const wrong = fields.filter((f) => (f.type === 'checks' ? !sameSet(d[f.id] || [], h[f.id]) : h[f.id] !== '' && d[f.id] !== h[f.id]));
      if (wrong.length) add('TELE_DOC_WRONG', wrong.map((f) => lower(f.label)).join(', '));
    }
  }
  return out;
}
export const allErrors = (c, a) => [0, 1, 2, 3, 4, 5].flatMap((s) => stageErrors(s, c, a));

// The milestones the order rules compare. Each is stamped the first time it becomes true.
export const milestones = (a, c) => ({
  complaint: a.asked.includes('opener'),
  questions: QUESTIONS.filter((q) => q.need === 'M1' && (q.id !== 'orient' || c.protocol === 'emergent')).every((q) => a.asked.includes(q.id)),
  allergies: a.asked.includes('allergies'),
  gloves: a.gloves,
  exam: a.dressing || a.looked,
  examined: a.looked,
  vitals: a.vitals,
  redFlag: a.asked.includes('opener') || a.asked.includes('orient') || a.taken.includes('spo2'), // C's confusion, from his teammate or his own answer, or a heart rate over 110 (CPG 94 Table 2)
  priority: !!a.priority,
  line: !!a.line,
  secure: !!a.line && a.secured.includes(a.line),
  mode: !!a.mode,
  script: FIELDS.every((f) => a.script[f.id]),
  contact: a.sent || a.messaged,
  consult: a.sent,
  advice: heard(a),
  readback: !!a.readback,
  medicine: a.given.some(afterAllergies),
  treated: !c.mayWorsen && a.given.some((v) => isMed(v) && c.advised.includes(v)), // sepsis treatment never waits for the call (JTS CPG 83, pp. 5 and 17); cleaning or covering a wound never does
  treatment: allGiven(c, a),
  medicated: allButDressing(c, a),
  tablet: a.given.includes('acetaminophen'),
  oriented: a.asked.includes('orient'),
  recheck: a.rechecked,
  followup: !!a.followup,
  note: Object.values(a.doc || {}).some((v) => (Array.isArray(v) ? v.length : v)),
});

// graded: stageErrors reports it at the end, so Evaluation does not log it a second time at the pick.
const bad = (code, why, right) => ({ code, why, right, graded: !['TELE_IRRELEVANT', 'TELE_WRONG_TOOL'].includes(code) });

// One judgement for one pick: null = correct, otherwise { code, why, right }. Instruction uses it to say "Incorrect" at once; the same facts
// drive stageErrors, so the two cannot disagree.
export function judge(kind, value, c, a, extra) {
  const k = c.consult, say = (code, why) => bad(code, why, coachText(code, c));
  if (kind === 'ask') return QUESTIONS.find((q) => q.id === value)?.wrong ? bad('TELE_IRRELEVANT', 'That does not help with this problem.', 'Ask when it started, what has been done, whether it is worse, fever, where he is and the day, medical history and allergies.') : null;
  if (kind === 'recheckAsk') return RECHECK_ASKS.find((q) => q.id === value)?.wrong ? bad('TELE_IRRELEVANT', 'That is not a symptom check.', 'Ask how he feels now and whether anything is new.') : null;
  if (kind === 'remove') return c.expose.includes(value) ? null : bad('TELE_WRONG_TOOL', 'That is not over the problem.', CARE[c.protocol].tap);
  if (kind === 'tool') {
    const t = TOOLS.find((x) => x.id === value), parts = partsOf(t, c);
    return parts.length && !parts.includes(extra) ? bad('TELE_WRONG_TOOL', `The ${lower(t.label).replace(/^bP/, 'BP')} does not go there.`, `Place it on ${whereOf(t, c)}.`) : null;
  }
  if (kind === 'priority') return value === c.protocol ? null : say('TELE_PRIORITY', `This is not ${label(PRIORITIES, value).toLowerCase()}.`);
  if (kind === 'line') {
    const next = path(c)[a.tried.length];
    if (a.line) return bad('TELE_PACE_ORDER', `${lineOf(a.line).name} is already working.`, 'Stop at the first line that connects, and check that it is secure.');
    return value === next ? null : bad('TELE_PACE_ORDER', 'That skips a line.', `Try ${lineOf(next).name} next.`);
  }
  if (kind === 'mode') {
    if (value === c.mode) return null;
    return value === 'video' && c.mode === 'phone' ? say('TELE_VIDEO', 'Your line is too slow for video, and nobody needs to watch your hands.') : say('TELE_MODE', { message: 'Sending details ahead is fine, but a message alone waits until someone reads it.', phone: 'Nothing here needs an answer right now.', video: 'Nothing here needs an answer right now.' }[value]);
  }
  if (kind.startsWith('script.')) {
    const f = FIELDS.find((x) => x.id === kind.slice(7)), list = fieldOptions(f, c), opt = list.find((o) => o.v === value);
    if (!value || opt.ok) return null;
    const right = `${label(list, okOf(list))}.`.replace('?.', '?');
    if (opt.opsec && f.id === 'who' && mayName(a)) return bad('TELE_NAME', 'On a secure call his name can wait until the consultant asks.', right);
    if (opt.opsec) return bad('TELE_OPSEC', f.id === 'who' ? 'That gives away who he is.' : 'That gives away where you are.', right);
    if (opt.clock) return bad('TELE_CLOCK', 'The consultant may be in another time zone.', right);
    if (opt.vague) return bad('TELE_VAGUE', 'That does not tell the consultant what you need.', right);
    if (opt.aircraft) return bad('TELE_AIRCRAFT', 'The consult line does not move patients.', right);
    return bad('TELE_SCRIPT', value === UNKNOWN.v ? 'You did check this.' : 'That does not match this patient.', right);
  }
  if (kind === 'photo' && extra) {
    const p = PHOTOS.find((x) => x.v === value);
    return p.id ? bad('TELE_PHOTO_ID', `${value === 'face' ? 'His face' : 'A tattoo'} shows who he is.`, 'Send the close-up with the ruler and the whole forearm with the tattoo covered.') : p.poor ? bad('TELE_PHOTO_POOR', 'The dermatologist cannot read that one.', 'Send the close-up that is well lit and in focus.') : null;
  }
  if (kind === 'specialty') return !value || [c.specialty, 'ed'].includes(value) ? null : bad('TELE_SPECIALTY', 'That specialty does not fit this problem.', `${label(SPECIALTIES, c.specialty)}. If you are not sure, ask for the emergency department.`);
  if (kind === 'opening' && extra) {
    const o = OPENING.find((x) => x.v === value);
    return o.opsec ? bad('TELE_OPSEC', 'That gives away where you are.', 'Who you are, a call-back number, and that this is a real patient.') : o.aircraft ? bad('TELE_AIRCRAFT', 'The consult line does not move patients.', 'Request evacuation through your own channels.') : null;
  }
  if (kind === 'caller') return value === 'leave' && c.mayWorsen ? say('TELE_LEFT_PATIENT', 'He could get worse while you are gone.') : null;
  if (kind === 'reply') return value === 'ok' ? null : bad('TELE_ANSWER', value === UNKNOWN.v ? 'You did check this.' : 'That is not what you found.', coachText('TELE_ANSWER', c));
  if (kind === 'limits') return value === okOf(k.limits) ? null : say('TELE_LIMITS', value === 'can' ? 'Look at what you have on hand.' : 'You do have that.');
  if (kind === 'readback') return value === okOf(k.readbacks) ? null : say('TELE_READBACK', value === 'thanks' ? 'That does not check anything.' : 'That is not what was advised.');
  if (kind === 'treatment') return c.advised.includes(value) || !isMed(value) ? null : say(value === 'acetaminophen' ? 'TELE_EXTRA_ACET' : 'TELE_TREATMENT', 'That was not advised.');
  if (kind === 'sig') return !value || value === c.sig ? null : say('TELE_DOSE', 'That is not what you read back.');
  if (kind === 'evac') return value === c.evac ? null : say('TELE_EVAC', value === 'line' ? 'The consult line does not move patients.' : 'That is not what was advised.');
  if (kind === 'followup') return !value || value === c.followup ? null : say('TELE_FOLLOWUP', 'That is not what the consultant asked for.');
  return null;
}

// Instruction: what is left on this step, in plain words ([] = done). It names the job, never a graded answer.
export function remaining(id, c, a) {
  const signs = (done) => andMore('take', VITAL_TOOLS.filter((t) => !done.includes(t)).map((t) => TOOLS.find((x) => x.id === t).sign.toLowerCase()));
  switch (id) {
    case 'ask': return [...(a.asked.includes('opener') ? [] : ['ask what is going on']), ...andMore('ask about', QUESTIONS.filter((q) => q.need && !a.asked.includes(q.id)).map((q) => q.topic))];
    case 'look': return [...(a.gloves ? [] : ['put on the exam gloves']), ...c.expose.filter((x) => !a[x]).map((x) => `take off the ${label(REMOVALS, x).toLowerCase()}`), ...(a.looked ? [] : [`tap ${c.siteName}`])];
    case 'vitals': return signs(a.taken);
    case 'priority': return a.priority === c.protocol ? [] : ['choose the priority'];
    case 'pace': return a.line ? (a.secured.includes(a.line) ? [] : ['check that the open line is secure']) : ['try the next line on the card'];
    case 'mode': return a.mode === c.mode ? [] : ['choose how to reach them'];
    case 'script': return andMore('fill in', FIELDS.filter((f) => !fieldOptions(f, c).find((o) => o.v === a.script[f.id])?.ok).map((f) => lower(f.label).replace(/^i /, 'I ')));
    case 'photos': { const n = PHOTOS.filter((p) => p.need && !a.photos.includes(p.v)).length; return [...(n ? [`pick the photos that help (${n} more)`] : []), ...(a.geo ? [] : ['remove the location tags'])]; }
    case 'call': {
      if (!a.sent) return [...(a.specialty ? [] : ['choose who you need']), ...(okIds(OPENING).every((v) => a.opening.includes(v)) ? [] : ['tick what you say first']), ...(c.mode === 'message' || a.caller ? [] : ['choose who gets the line up']), c.mode === 'message' ? 'send the message' : 'make the call'];
      return [!a.reply ? 'answer the question' : !a.limits ? 'say what you can and cannot do' : !a.readback ? 'read the advice back' : ''].filter(Boolean);
    }
    case 'treat': { const n = c.advised.filter((v) => !a.given.includes(v)).length; return [...(n ? [`give what was advised (${n} more)`] : []), ...(a.sig === c.sig ? [] : ['set the amount or schedule']), ...(a.evac === c.evac ? [] : ['settle evacuation'])]; }
    case 'recheck': return [...signs(a.retaken), ...(a.symptoms ? [] : ['ask how he feels now']), ...(a.followup === c.followup ? [] : ['choose when to report back'])];
    case 'note': return a.noteOk ? [] : ['fill in every field, then submit the entry'];
    default: return ['finish this step'];
  }
}
export const stepDone = (id, c, a) => remaining(id, c, a).length === 0;

// The room: which lines have been tried, and what each showed.
export function paint(scene, a, c) { scene.lines?.(Object.fromEntries(a.tried.map((v) => [v, c.lines[v]]))); }
