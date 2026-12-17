// steps.js — STEPS, plan and OBJECTIVES for ICT 081-000-0125 (content §3, scoring §8).
// Validators are pure: (ev, s, tol, A, tool) → result (runner.js header lists the closed set of result types).
// Step ids follow the content: H- core items, V<n>-<checklist step>, RA- reassessment, CV-<conversion step>, DOC-.
// Checklist steps with no id here are scored elsewhere: timer items (V1-10, V2-09, V6-06, V7-07, V8-06) by TIMERS, and each
// section's final DD 1380 step by DOC-02 / DOC-03. Learner-facing text is VITAL's own wording with a locator (D10, D17 L1).
import { VARIANTS, PHYS, GAUZE_BAND_IN, TQ2, CONFIG } from './config.js';
import { bleedFrac, distalPulse, deviceEffect, bandProxIn, onJoint, inBand, clockString, inches } from './model.js';

const near = (ev, p, r, tol) => (ev.point ? Math.hypot(ev.point[0] - p[0], ev.point[1] - p[1], ev.point[2] - p[2]) <= r : false) || ev.px(p) <= tol.snapPx;
const onWound = (ev, s, tol, A, r = tol.regionM) => near(ev, A.site(s.variant).pos, r, tol);
const onLimb = (ev, s, A) => { const L = A.limbOf(s.variant); return ev.target === 'body' && L.parts.includes(ev.part) && ev.side === L.side; };
const body = (ev) => ev.target === 'body';
const miss = (code, detail, step) => ({ code, ...(detail ? { detail } : {}), ...(step ? { step } : {}) });
const readyMisses = (s) => [...(s.bridged ? [] : [miss('MH_E_NO_BRIDGE')]), ...(s.exposed ? [] : [miss('MH_E_NOT_EXPOSED')])];
const CL = (n, step, c) => `M6 checklist §${n} step ${step}${c ? ' (critical)' : ''}`;
const M9 = (step, c) => `M9 Tourniquet Conversion step ${step}${c ? ' (critical)' : ''}`;
const rem = (title, desc, hint) => ({ title, desc, hints: [hint] });
export const needsTimers = (s) => (s.variant === 'V1' || s.variant === 'V2' ? ['tq1', 'tq3'] : []);

// A step performed with one button on the step card. skip = the error logged if the learner leaves it out.
function act(id, title, label, instruction, ref, skip, extra = {}) {
  return { id, title, camera: 'site', instruction, ref, stateChanges: extra.stateChanges || [`done.${id}`], skipCode: skip,
    skipDetail: () => ({ what: title }),
    actions: [{ id: 'do:' + id, label }],
    onAction: (aid, s) => (aid === 'do:' + id ? { ok: true, ...(extra.misses ? { misses: extra.misses(s) } : {}) } : null),
    apply(s) { s.done = { ...s.done, [id]: true }; extra.apply?.(s); },
    remediation: rem(title, instruction, `Use “${label}”.`) };
}

// ---------- core (content §3.1) ----------
const CORE = [
  { id: 'H-01', group: 'first', title: 'Gloves on', camera: 'full', tools: ['gloves'], zoneCue: ['hands'], skipCode: 'MH_E_NO_BSI', timerStart: needsTimers,
    instruction: 'Protect yourself first: drag the gloves onto Your hands.', ref: 'M6 checklist step 1, every section', stateChanges: ['glovesOn'],
    onDrop: (ev) => (ev.target === 'hands' ? { ok: true } : null), apply(s) { s.glovesOn = true; },
    remediation: rem('Gloves first', 'Gloves go on before casualty contact. On the tourniquet checklists the clock starts here.', 'Drag the gloves to Your hands.') },
  { id: 'H-03', group: 'first', title: 'Expose the bleeding', camera: 'full', tools: ['shears'], handle: 'armLift', handleEnabled: (s) => s.variant === 'V7' && !s.exposed, skipCode: 'MH_E_NOT_EXPOSED',
    instruction: 'Find where the casualty is bleeding and expose it.', ref: 'M6 checklist step 2 (critical); TC 8-800 2-45b', stateChanges: ['exposed'],
    onDrop: () => null, onHandleEnd: (ev, s) => ({ progress: true, set: {}, msg: s.armLift >= 0.8 ? 'Arm lifted away from the body.' : 'The arm is still against the body.' }),
    apply(s) { s.exposed = true; if (s.variant === 'V7') s.armLift = 1; },
    remediation: rem('Look before you treat', 'Cut the clothing away over the bleeding. An armpit wound is seen only after the arm is lifted away from the body.', 'Drag the shears onto the soaked clothing.') },
  { id: 'H-04', group: 'first', title: 'Direct pressure', camera: 'full', tools: ['press'], skipCode: 'MH_E_NO_BRIDGE',
    instruction: 'Slow the bleeding while you get ready.', ref: 'M6 checklist step 3 (critical); TCCC §3b', stateChanges: ['bridged'],
    onDrop: () => null, apply(s) { s.bridged = true; },
    remediation: rem('Pressure while you prepare', 'Hold pressure on the most active bleed (groin: a fist in the inguinal gutter if the source is not visible) until the device or packing goes on.', 'Drag Direct pressure onto the wound.') },
  { id: 'H-05', group: 'first', title: 'Classify the wound and choose the method', camera: 'full', actions: [{ id: 'classify', label: 'Classify the wound' }], skipCode: 'MH_E_CLASS', timerStart: needsTimers,
    instruction: 'Decide what kind of bleed this is and what you will control it with.', ref: 'TCCC §3a, §3b; SC-14 CAUTION; SC-16 CAUTION', stateChanges: ['klass', 'material'],
    onAction: () => ({ panel: 'classify' }),
    onDecision(choice, s) {
      if (choice.startsWith('class:')) return { panel: 'classify', set: { klass: choice.slice(6) } };
      if (!choice.startsWith('mat:') || !s.klass) return null;
      const m = choice.slice(4), v = VARIANTS[s.variant], misses = [];
      if (m === 'improvised' && s.variant !== 'V3') misses.push(miss('MH_E_IMPROV_AVAILABLE'));
      else if (!v.classes.includes(s.klass) || !v.materials.includes(m)) misses.push(miss('MH_E_CLASS'));
      return { ok: true, set: { material: m, ...(s.variant === 'V5' ? { path: m === 'gauze' ? 'gauze' : 'xstat' } : {}) }, misses };
    },
    apply(s) { const v = VARIANTS[s.variant]; s.klass = s.klass || v.classes[0]; s.material = s.material || v.materials[0]; if (s.variant === 'V5') s.path = s.path || s.pathForce || 'xstat'; },
    remediation: rem('Match the method to the wound', 'A limb tourniquet needs room 2–3 in above the bleed. Junctional, armpit, neck and deep wounds that leave no such room are packed and pressed.', 'Use “Classify the wound”.') },
];

// ---------- limb tourniquets (V1, V2) ----------
function placeBand(id, sheet, stepNo, title, tool, instruction) {
  return { id, title, camera: 'site', tools: [tool], timerStart: needsTimers,
    instruction, ref: `${CL(sheet, stepNo, true)}; TCCC §3a`, stateChanges: ['tq', 'appliedAt'],
    onDrop(ev, s, tol, A) {
      if (!body(ev)) return null;
      if (!onLimb(ev, s, A)) return { error: 'MH_E_WRONG_REGION' };
      const L = A.limbOf(s.variant), sM = Math.min(L.len, Math.max(0, A.alongM(s.variant, ev.point)));
      return { ok: true, set: { tq: { s: sM, tension: 0, turns: 0, clicks: 0, clothing: !s.exposed }, appliedAt: s.simTime }, misses: s.bridged ? [] : [miss('MH_E_NO_BRIDGE')] };
    },
    apply(s, A, res) { if (!res && !s.tq) { s.tq = { s: A.limbOf(s.variant).woundS - 0.0635, tension: 0, turns: 0, clicks: 0, clothing: !s.exposed }; s.appliedAt = s.simTime; } },
    remediation: rem('Onto the injured limb', 'Put the tourniquet around the bleeding limb, above the wound. You can slide it to the exact spot at the next step.', 'Drag the tourniquet onto the injured limb.') };
}
function confirmSite(id, sheet, stepNo, improvised) {
  return { id, title: 'Set the tourniquet position', camera: 'site', handle: 'band', actions: [{ id: 'seat', label: 'Position is right: continue' }],
    instruction: 'Slide the band to where it belongs on the limb, then confirm the position.', ref: `${CL(sheet, stepNo, true)}; TCCC §3a${improvised ? '; SC-14 04' : ''}`, stateChanges: ['tq.s'],
    onHandleEnd: () => ({ progress: true, set: {}, msg: 'Band moved.' }),
    onAction(aid, s, tol, A) {
      if (aid !== 'seat' || !s.tq) return null;
      const x = bandProxIn(s, A), misses = [];
      if (!s.exposed || s.tq.clothing) misses.push(miss('MH_E_TQ_OVER_CLOTHING'));
      if (!s.exposed) misses.push(miss('MH_E_NOT_EXPOSED'));
      if (improvised && onJoint(s, A)) misses.push(miss('MH_E_TQ_JOINT'));
      else if (!inBand(x, tol)) misses.push(miss('MH_E_TQ_DIST', { x: x.toFixed(1) }));
      return { ok: true, misses };
    },
    apply() {},
    remediation: rem('2–3 inches above, on skin', 'The band sits on bare skin, about 2–3 inches above the bleeding site.', 'Drag the band along the limb, then confirm.') };
}
function slackStep(id, ref, extra = {}) {
  return { id, title: 'Take the slack out', camera: 'site', handle: 'tail', actions: [{ id: 'slack', label: 'Slack is out: continue' }], timerStop: 'tq1',
    instruction: 'Pull the free end until no slack is left, then continue.', ref, stateChanges: ['tq.tension'],
    onHandleEnd: (ev, s) => ({ progress: true, set: {}, msg: s.tq.tension >= 0.85 ? 'The band is snug all the way round.' : 'There is still slack in the band.' }),
    onAction: (aid, s, tol) => (aid === 'slack' ? { ok: true, misses: s.tq.tension >= tol.slackMin ? [] : [miss('MH_E_SLACK')] } : null),
    apply(s, A, res) { if (!res) s.tq.tension = 1; }, ...extra,
    remediation: rem('Slack first, then tighten', 'All the slack comes out before the rod or ratchet is worked. Slack left in the band costs turns and may leave it short of occlusion.', 'Drag the free end of the band.') };
}
function tightenStep(id, ref, handle, needPulse) {
  return { id, title: handle === 'lever' ? 'Ratchet to the endpoint' : 'Tighten to the endpoint', camera: 'site', handle, actions: [{ id: 'stop', label: 'Stop tightening' }],
    instruction: handle === 'lever' ? 'Work the ratchet lever until the device has done its job, then stop.' : 'Twist the rod until the device has done its job, then stop.', ref, stateChanges: ['tq.turns', 'tq.clicks'],
    onHandleEnd: () => ({ progress: true, set: {}, msg: 'Tighter.' }),
    onAction(aid, s) {
      if (aid !== 'stop') return null;
      const e = deviceEffect(s, s.tq);
      if (!e.bleed) return { ok: true, misses: [miss('MH_E_ENDPOINT', { what: 'Tightening stopped before the bleeding stopped' })] };
      if (needPulse && !e.pulse) return { ok: true, misses: [miss('MH_E_ENDPOINT', { what: 'Tightening stopped while a distal pulse was still present' })] };
      return { ok: true };
    },
    apply(s, A, res) { if (!res) { s.tq.turns = 2.2; s.tq.clicks = PHYS.ratchet.pulse; } },
    remediation: rem('Tighten to the endpoint', needPulse ? 'This sheet’s endpoint is both: bleeding stopped and no distal pulse.' : 'Tighten until the bleeding stops. The distal pulse is then checked, and the device tightened further if a pulse remains.', 'Watch the wound while you tighten.') };
}
function timeMark(id, ref, foreheadOnly, extra = {}) {
  return { id, title: 'Mark the tourniquet time', camera: 'site', tools: ['marker'], skipCode: 'MH_E_TIME_MARK',
    instruction: 'Record the time the tourniquet went on, in the place this device calls for.', ref: `${ref}; TCCC §6a(2), §6g(3)`, stateChanges: ['timeMarked'],
    onDrop(ev, s) {
      const where = ev.label ? 'device' : body(ev) && ev.part === 'head' ? 'forehead' : body(ev) ? 'elsewhere' : null; if (!where) return null;
      const ok = where === 'forehead' || (where === 'device' && !foreheadOnly);
      return { ok: true, set: { timeMarked: clockString(s.simTime), markWhere: where }, misses: ok ? [] : [miss('MH_E_TIME_MARK')] };
    },
    apply(s) { s.timeMarked = s.timeMarked || clockString(s.simTime); s.markWhere = s.markWhere || 'forehead'; }, ...extra,
    remediation: rem('Time, in the right place', foreheadOnly ? 'For an improvised tourniquet the time is written on the casualty’s forehead.' : 'Write the time on the tourniquet or on the casualty’s forehead.', 'Drag the marker onto the forehead.') };
}

const V1 = [
  act('V1-04', 'Take the tourniquet out', 'Take the tourniquet out of its pouch', 'Get the tourniquet out and ready.', CL(1, 4), 'MH_E_STEP_OMITTED'),
  placeBand('V1-05', 1, 5, 'Band around the limb', 'tq', 'Put the tourniquet around the injured limb.'),
  confirmSite('V1-06', 1, 6),
  slackStep('V1-07', CL(1, 7, true)),
  { ...act('V1-08', 'Fasten the band', 'Fasten the band', 'Fasten the band.', CL(1, 8, true), 'MH_E_BAND_CLIPS'),
    actions: [{ id: 'fasten', label: 'Fasten the band' }], onAction: () => ({ panel: 'fasten' }),
    onDecision: (c) => (['clear', 'clips'].includes(c) ? { ok: true, misses: c === 'clear' ? [] : [miss('MH_E_BAND_CLIPS')] } : null) },
  tightenStep('V1-09', CL(1, 9, true), 'rod', false),
  act('V1-11', 'Lock the rod', 'Lock the rod in a clip', 'Make sure the pressure holds.', CL(1, 11, true), 'MH_E_NOT_LOCKED', { apply(s) { s.tq.locked = true; } }),
  act('V1-12', 'Band over the rod', 'Lay the band across the locked rod', 'Finish dressing the band.', CL(1, 12), 'MH_E_STEP_OMITTED'),
  act('V1-13', 'Safety strap', 'Close the safety strap over the rod', 'Secure the rod so it cannot come loose.', CL(1, 13), 'MH_E_STEP_OMITTED', { apply(s) { s.tq.strap = true; } }),
  timeMark('V1-14', CL(1, 14, true), false, { timerStop: 'tq3' }),
];
const V2 = [
  act('V2-04', 'Take the tourniquet out', 'Take the tourniquet out of its pouch', 'Get the tourniquet out and ready.', CL(2, 4), 'MH_E_STEP_OMITTED'),
  placeBand('V2-05', 2, 5, 'Strap around the limb', 'ratchet', 'Put the ratchet tourniquet around the injured limb, strap routed through the buckle.'),
  confirmSite('V2-06', 2, 6),
  slackStep('V2-07', CL(2, 7, true)),
  tightenStep('V2-08', CL(2, 8, true), 'lever', false),
  act('V2-10', 'Lock the ratchet', 'Check that the ratchet is locked', 'Make sure the pressure holds.', CL(2, 10, true), 'MH_E_NOT_LOCKED', { apply(s) { s.tq.locked = true; } }),
  act('V2-11', 'Secure the excess strap', 'Secure the excess strap', 'Tidy the free strap so it cannot snag.', CL(2, 11), 'MH_E_STEP_OMITTED', { apply(s) { s.tq.strap = true; } }),
  timeMark('V2-12', CL(2, 12, true), false, { timerStop: 'tq3' }),
];
const V3 = [
  { id: 'V3-04', title: 'Choose the materials', camera: 'full', actions: [{ id: 'materials', label: 'Choose strap and rod' }], skipCode: 'MH_E_IMPROV_MATERIAL',
    instruction: 'Choose what you will build the tourniquet from.', ref: `${CL(3, 4)}; SC-14 03`, stateChanges: ['strap', 'materialOk'],
    onAction: () => ({ panel: 'materials' }),
    onDecision(c, s) {
      if (c.startsWith('strap:')) return { panel: 'materials', set: { strapPick: c.slice(6) } };
      if (!c.startsWith('rod:') || !s.strapPick) return null;
      const ok = s.strapPick === 'cravat' && c === 'rod:wood';
      return { ok: true, set: { materialOk: ok }, misses: ok ? [] : [miss('MH_E_IMPROV_MATERIAL')] };
    },
    apply(s) { if (s.materialOk == null) s.materialOk = true; },
    remediation: rem('What is suitable', 'A strap over 40 inches long folded at least 2 inches wide, and a rigid rod about ¼–1 inch thick and 4–6 inches long. Laces, cords, ties and wire are not suitable.', 'Choose the cravat and the rigid rod.') },
  placeBand('V3-05', 3, 5, 'Strap around the limb', 'cravat', 'Bring the strap around the injured limb, above the bleeding.'),
  confirmSite('V3-06', 3, 5, true),
  { ...act('V3-07', 'Half knot', 'Tie a half knot', 'Snug the strap and tie the first half of the knot.', CL(3, 7, true), 'MH_E_DEVICE_STEP', { apply(s) { if (s.tq) s.tq.tension = 1; } }), skipDetail: () => ({ what: 'The strap was not tied with a half knot before the rod was added. (CL §3/7)' }) },
  { ...act('V3-08', 'Rod and square knot', 'Lay the rod on the half knot and finish a square knot', 'Add the rod.', CL(3, 8, true), 'MH_E_DEVICE_STEP'), skipDetail: () => ({ what: 'The rod was not tied in with a square knot. (CL §3/8)' }) },
  tightenStep('V3-09', `${CL(3, 9, true)}; SC-14 08`, 'rod', true),
  act('V3-10', 'Secure the rod', 'Secure the rod with the knot tails', 'Make sure the pressure holds.', CL(3, 10, true), 'MH_E_NOT_LOCKED', { apply(s) { s.tq.locked = true; } }),
  act('V3-11', 'Second securing', 'Secure it again with a second cravat or tape', 'Back up the securing.', CL(3, 11), 'MH_E_STEP_OMITTED', { apply(s) { s.tq.strap = true; } }),
  timeMark('V3-12', CL(3, 12, true), true),
];

// ---------- reassessment and the keep-or-convert decision (content §3.3) ----------
const RA01 = { id: 'RA-01', title: 'Reassess the tourniquet', camera: 'limb', tools: ['palpate', 'tq', 'ratchet'], handle: ['rod', 'lever', 'rod2'],
  handleEnabled: (s, n) => (n === 'rod2' ? !!s.tq2 : s.variant === 'V2' ? n === 'lever' : n === 'rod'),
  actions: [{ id: 'radone', label: 'Reassessment finished' }], skipCode: 'MH_E_PULSE_UNCHECKED',
  instruction: 'Reassess the limb and the tourniquet. Correct anything that needs correcting, then finish the reassessment.', ref: 'TCCC §3a, §6g(1); D15; D16 0125-6', stateChanges: ['tq.turns', 'tq2', 'pulseCheck'],
  onDrop(ev, s, tol, A, tool) {
    if (tool === 'palpate') return body(ev) ? { neutral: 'Feel for the pulse beyond the tourniquet, on the injured limb.', coach: 'Feel for the pulse beyond the tourniquet, on the injured limb.' } : null;
    if (!body(ev) || !onLimb(ev, s, A) || s.tq2) return null;
    const sM = A.alongM(s.variant, ev.point), gap = s.tq.s - sM; // > 0: proximal to the first band
    if (gap < -0.008) return { progress: true, set: { tq2: { s: sM, tension: 1, turns: 0, clicks: 0, clothing: false, distal: true } }, msg: 'Second tourniquet on.' };
    return { progress: true, set: { tq2: { s: sM, tension: 1, turns: 0, clicks: 0, clothing: !s.exposed, apart: gap > TQ2.bandWidthM + TQ2.maxGapM } }, msg: 'Second tourniquet on.' };
  },
  onHandleEnd: () => ({ progress: true, set: {}, msg: 'Tighter.' }),
  onAction(aid, s, tol, A) {
    if (aid !== 'radone') return null;
    const misses = [];
    if (!s.pulseCheck) misses.push(miss('MH_E_PULSE_UNCHECKED'));
    if (s.tq2?.distal) misses.push(miss('MH_E_TQ2_DISTAL'));
    if (bleedFrac(s, A) > 0 || distalPulse(s) || s.tq2?.apart) misses.push(miss('MH_E_PULSE_PERSISTS'));
    return { ok: true, misses };
  },
  apply() {},
  remediation: rem('Bleeding and pulse, both gone', 'Feel for the distal pulse. If a pulse or bleeding remains, tighten; if that is not enough, a second tourniquet goes side-by-side with the first, never below it.', 'Drag Palpate onto the injured limb beyond the tourniquet.') };
const RA06 = { id: 'RA-06', title: 'Keep or convert the tourniquet', camera: 'full', actions: [{ id: 'decide6', label: 'Keep or convert?' }], skipCode: 'MH_E_NO_DECISION',
  instruction: 'Bleeding control is reassessed again for the longer term. Decide what happens to this tourniquet, using what you have found. The casualty will stay with you behind cover, where the wound can be watched.', ref: 'TCCC §6g(2); D19 Q4, Q14, Q15', stateChanges: ['decision6'],
  onAction: () => ({ panel: 'decide6' }),
  // Scored against the key frozen at run start (the seeded profile, D19 Q15), never the live model state.
  onDecision(c, s) {
    if (!['keep', 'convert'].includes(c)) return null;
    const want = s.profile === 'A' ? 'convert' : 'keep';
    return { ok: true, set: { decision6: c }, misses: c === want ? [] : [miss(want === 'keep' ? 'MH_E_CONVERT_CONTRA' : 'MH_E_CONVERT_MISSED')] };
  },
  apply(s) { s.decision6 = s.decision6 || (s.profile === 'A' ? 'convert' : 'keep'); },
  remediation: rem('Three conditions', 'Convert only when the casualty is not in shock, the wound can be watched for re-bleeding and the tourniquet is not controlling bleeding from an amputation. All three must hold.', 'Check mental status and the radial pulse first.') };

// ---------- packing, pressure, bandage (shared by V4, V4-on-groin, V6–V8 and the conversion) ----------
function openGauze(id, ref, skip) {
  return { id, title: 'Open the dressing', camera: 'site', actions: [{ id: 'agent:' + id, label: 'Open the packing material' }], skipCode: skip, skipDetail: () => ({ what: 'Open the dressing' }),
    instruction: 'Get the packing material out and open.', ref, stateChanges: ['agent'],
    onAction: () => ({ panel: 'agent' }),
    onDecision: (c) => (c.startsWith('agent:') ? { ok: true, set: { agent: c.slice(6) } } : null),
    apply(s) { s.agent = s.agent || 'Combat Gauze'; },
    remediation: rem('Hemostatic dressing', 'Combat Gauze is first choice; Celox and ChitoGauze are acceptable (TCCC §3b(1)).', 'Use “Open the packing material”.') };
}
function packAt(id, ref, skip, timer, conv) {
  return { id, title: 'Pack at the source', camera: 'site', tools: ['gauze'], skipCode: skip, skipDetail: () => ({ what: 'The wound was not packed.' }), ...(timer ? { timerStart: 'pack90' } : {}),
    instruction: 'Start packing: put the gauze into the wound where it belongs.', ref, stateChanges: ['pack', 'appliedAt'],
    onDrop(ev, s, tol, A) {
      if (!body(ev)) return null;
      if (!onWound(ev, s, tol, A)) return { error: 'MH_E_WRONG_REGION' };
      const src = A.site(s.variant).active, onSource = near(ev, src, tol.activeM, tol);
      const misses = conv ? (onSource ? [] : [miss('MH_E_CONV', { what: 'The dressing was not packed into the wound at the bleeding source. (M9 Conv 3)' })]) : [...readyMisses(s), ...(onSource ? [] : [miss('MH_E_PACK', { what: 'Packing did not start over the most active bleed.' })])];
      return { ok: true, set: { pack: { onSource, heightIn: 0, holdSec: 0 }, appliedAt: conv ? s.appliedAt : s.simTime }, misses };
    },
    apply(s, A, res) { if (!res && !s.pack) s.pack = { onSource: true, heightIn: 0, holdSec: 0 }; },
    remediation: rem('To the source', 'Packing starts in the wound, on the most active point of bleeding, with firm pressure kept on.', 'Drop the gauze on the pulsing point of the wound.') };
}
function packFill(id, ref, skip, timer, conv) {
  return { id, title: 'Fill the wound', camera: 'site', hold: 'pack', actions: [{ id: 'packed:' + id, label: 'Packing finished' }], skipCode: skip, skipDetail: () => ({ what: 'Packing was not finished.' }), ...(timer ? { timerStop: 'pack90' } : {}),
    instruction: 'Hold to feed gauze in. Stop when the wound is filled and the material stands as high as it should, then finish.', ref, stateChanges: ['pack.heightIn'],
    onHoldEnd: () => ({ progress: true, set: {}, msg: 'Gauze in.' }),
    onAction(aid, s, tol) {
      if (aid !== 'packed:' + id) return null;
      const h = s.pack?.heightIn || 0, ok = h >= GAUZE_BAND_IN.min - tol.marginIn && h <= GAUZE_BAND_IN.max + tol.marginIn;
      const what = h <= 0 ? 'The cavity was not filled.' : `Gauze stood ${h.toFixed(1)} in above the skin.`;
      return { ok: true, misses: ok ? [] : [conv ? miss('MH_E_CONV', { what: `${what} It should stand 1–2 in above the skin. (M9 Conv 4)` }) : miss('MH_E_PACK', { what })] };
    },
    apply(s, A, res) { if (s.pack && !res) s.pack.heightIn = 1.5; },
    remediation: rem('1–2 inches proud', 'Fill the whole cavity, then keep going until the gauze stands 1–2 inches above the skin.', 'Hold the button; release when the mound is about two finger widths high.') };
}
function pressStep(id, ref, skip, conv) {
  return { id, title: 'Hold pressure', camera: 'site', actions: [{ id: 'press:' + id, label: 'Hold firm pressure' }], skipCode: skip, skipDetail: () => ({ t: '0:00', what: 'No pressure was held after packing.' }),
    instruction: 'Hold firm pressure on the packed wound for as long as it needs, then lift.', ref, stateChanges: ['pressing', 'pack.pressed'],
    onAction: (aid, s) => (aid === 'press:' + id ? { panel: 'press', set: s.pressing ? {} : { pressing: { t0: s.simTime } } } : null),
    onDecision(c, s) {
      if (c === 'wait') return { panel: 'press', set: { simTime: s.simTime + CONFIG.PRESS_STEP_SEC } };
      if (c !== 'lift' || !s.pressing) return null;
      const held = s.simTime - s.pressing.t0, ok = held >= CONFIG.LIMITS.pressSec - 1e-6;
      const t = `${Math.floor(held / 60)}:${String(Math.floor(held % 60)).padStart(2, '0')}`;
      // PDD variant: hand pressure is kept on after the 3 minutes, until the device holds (CL §8/11).
      const keep = s.variant === 'V8' && ok;
      return { ok: true, set: { pressing: keep ? s.pressing : null, pack: { ...(s.pack || { onSource: false, heightIn: 0 }), pressed: ok, lifted: ok ? null : 'early', heldSec: held } },
        misses: ok ? [] : [conv ? miss('MH_E_CONV', { what: `Pressure was held ${t}; it must be at least 3:00. (M9 Conv 5)` }) : miss('MH_E_PRESS_SHORT', { t })] };
    },
    apply(s, A, res) { if (!res && s.pack) { s.pack.pressed = true; s.pressing = s.variant === 'V8' ? { t0: s.simTime } : null; } },
    remediation: rem('Three minutes, continuous', 'Pressure after gauze packing is held for at least 3 minutes without lifting. Use your watch; “Keep holding” moves the scenario clock on 30 seconds.', 'Note the time on your watch when you start.') };
}
function reassess(id, ref) {
  return { id, title: 'Reassess under pressure', camera: 'site', tools: ['look'], skipCode: 'MH_E_NO_REASSESS',
    instruction: 'Before you wrap anything, check whether the packing has worked.', ref, stateChanges: ['looked'],
    onDrop(ev, s, tol, A) {
      if (!body(ev) || !onWound(ev, s, tol, A)) return body(ev) ? { neutral: 'Look at the packed wound.', coach: 'Look at the packed wound.' } : null;
      const bf = s.pack?.pressed ? bleedFrac({ ...s, pressing: null }, A) : 0.3;
      return { ok: true, set: { notControlled: bf > 0 }, misses: s.pack?.pressed || s.pressing ? [] : [miss('MH_E_SEQ')], finding: { id: 'reassess', text: bf > 0 ? 'Blood is still coming through the packing.' : 'No further bleeding through the packing.' } };
    },
    apply() {},
    remediation: rem('Look before you wrap', 'With pressure still on, look for blood coming through. If it is not controlled, repack and hold another 3 minutes.', 'Drag Look onto the packed wound.') };
}
function repack(id, ref) {
  return { id, title: 'Repack and hold again', camera: 'site', tools: ['gauze'], skipCode: 'MH_E_NOT_REPACKED',
    instruction: 'The wound is still bleeding. Deal with it.', ref, stateChanges: ['pack'],
    onDrop(ev, s, tol, A) {
      if (!body(ev) || !onWound(ev, s, tol, A)) return null;
      const onSource = near(ev, A.site(s.variant).active, tol.activeM, tol);
      return onSource ? { ok: true, set: { simTime: s.simTime + CONFIG.LIMITS.pressSec, pack: { onSource: true, heightIn: 1.5, holdSec: 0, pressed: true } } } : { ok: true, misses: [miss('MH_E_NOT_REPACKED')] };
    },
    apply(s) { s.pack = { onSource: true, heightIn: 1.5, holdSec: 0, pressed: true }; },
    remediation: rem('Repack', 'Take the material out, repack onto the source to 1–2 inches proud and hold another 3 minutes (the 3 minutes are run off on the clock here).', 'Drop the gauze on the pulsing point.') };
}
function padStep(id, ref, skip, conv) {
  return { id, title: 'Pad on the wound', camera: 'site', tools: ['bandage'], skipCode: skip, skipDetail: () => ({ what: 'The bandage pad was not placed on the wound.' }),
    instruction: 'Put the bandage pad where it belongs, keeping pressure on.', ref, stateChanges: ['pad'],
    onDrop(ev, s, tol, A) {
      if (!body(ev)) return null;
      const ok = onWound(ev, s, tol, A, 0.07);
      const misses = ok ? [] : [conv ? miss('MH_E_CONV', { what: 'The pad was not placed over the packed wound. (M9 Conv 7)' }) : miss('MH_E_BANDAGE', { what: 'The pad was not placed directly over the dressing.' })];
      if (!conv && s.variant !== 'V5' && !s.pack?.pressed) misses.push(miss('MH_E_SEQ'));
      return { ok: true, misses };
    },
    apply(s) { s.pad = true; },
    remediation: rem('Pad over the dressing', 'The pad goes directly over the packed wound while pressure is kept on.', 'Drop the bandage on the wound.') };
}
function wrapStep(id, ref, skip, conv) {
  return { id, title: 'Wrap the bandage', camera: 'site', hold: 'wrap', handle: 'wrapTail', actions: [{ id: 'wrapped:' + id, label: 'Wrap finished' }], skipCode: skip, skipDetail: () => ({ what: 'The bandage was not wrapped over the dressing.' }),
    instruction: 'Drag the bandage end to set how hard you pull, hold to wrap until the pad is covered, then finish.', ref, stateChanges: ['wrap'],
    onHandleEnd: () => ({ progress: true, set: {}, msg: 'Tension set.' }),
    onHoldEnd: () => ({ progress: true, set: {}, msg: 'Wrapped on.' }),
    onAction(aid, s) {
      if (aid !== 'wrapped:' + id) return null;
      const w = s.wrap || { tension: 0, turns: 0 }, bad = w.turns < PHYS.wrap.turns ? 'The edges of the pad were not covered.' : w.tension < PHYS.wrap.loose ? 'The bandage was wrapped loosely.' : null;
      return { ok: true, set: { wrap: { ...w, done: true, at: s.simTime } }, misses: bad ? [conv ? miss('MH_E_CONV', { what: `${bad} (M9 Conv 8)` }) : miss('MH_E_BANDAGE', { what: bad })] : [] };
    },
    apply(s) { if (!s.wrap?.done) s.wrap = { tension: 0.7, turns: 4, done: true, at: s.simTime }; },
    remediation: rem('Firm, and over the whole pad', 'Make the wrap firm, load it over the wound, and leave no part of the pad showing.', 'Pull the end to a firm tension, then hold the wrap button for a few turns.') };
}
function bandagePulse(id, ref) {
  return { id, title: 'Check the pulse below the bandage', camera: 'limb', tools: ['palpate'], actions: [{ id: 'rewrap', label: 'Loosen and reapply the bandage' }, { id: 'pulsedone', label: 'Finished checking' }], skipCode: 'MH_E_PULSE_UNCHECKED',
    instruction: 'Check what the bandage has done to the limb beyond it, and correct it if needed.', ref, stateChanges: ['pulseCheck', 'wrap.tension'],
    onDrop: (ev) => (body(ev) ? { neutral: 'Feel for the pulse beyond the bandage, on the injured limb.', coach: 'Feel for the pulse beyond the bandage, on the injured limb.' } : null),
    onAction(aid, s) {
      if (aid === 'rewrap') return { progress: true, set: { wrap: { ...s.wrap, tension: 0.7 }, pulseCheck: null }, msg: 'Bandage loosened and reapplied.' };
      if (aid !== 'pulsedone') return null;
      const misses = [];
      if (!s.pulseCheck) misses.push(miss('MH_E_PULSE_UNCHECKED'));
      if (!distalPulse(s)) misses.push(miss('MH_E_BANDAGE_TIGHT'));
      return { ok: true, misses };
    },
    apply() {},
    remediation: rem('Pulse after the bandage', 'Feel for the pulse beyond the bandage. If it has gone, loosen the bandage and reapply it, then check again.', 'Drag Palpate onto the wrist or foot of the injured side.') };
}
// A routing or securing step performed by dropping an item on a body landmark. ok(ev, s, tol, A) decides whether it is right.
function dropStep(id, title, instruction, ref, tool, skip, ok, what, hint) {
  return { id, title, camera: 'full', tools: [tool], skipCode: skip, skipDetail: () => ({ what: title }),
    instruction, ref, stateChanges: [`done.${id}`],
    onDrop: (ev, s, tol, A) => (body(ev) ? { ok: true, misses: ok(ev, s, tol, A) ? [] : [miss(tool === 'cravat' ? 'MH_E_SWATHE' : 'MH_E_BANDAGE', { what })] } : null),
    apply(s) { s.done = { ...s.done, [id]: true }; },
    remediation: rem(title, instruction, hint) };
}
function lookAgain(id, ref) {
  return { id, title: 'Keep assessing the wound', camera: 'site', tools: ['look'], skipCode: 'MH_E_REASSESS_OMITTED', skipDetail: () => ({ what: 'Keep assessing the wound' }),
    instruction: 'Before you move on, check the wound once more.', ref, stateChanges: [],
    onDrop: (ev, s, tol, A) => (body(ev) && onWound(ev, s, tol, A, 0.22) ? { ok: true, finding: { id: 'again', text: bleedFrac(s, A) > 0 ? 'Blood is coming through the dressing.' : 'Dressing in place, no bleeding through it.' } } : null),
    apply() {},
    remediation: rem('Look again', 'After the wrap and swathe, keep checking the wound for further bleeding.', 'Drag Look onto the dressing.') };
}

const V4 = [
  openGauze('V4-04', CL(4, 4), 'MH_E_STEP_OMITTED'),
  packAt('V4-05', CL(4, 5, true), 'MH_E_PACK'),
  packFill('V4-06', CL(4, 6, true), 'MH_E_PACK'),
  pressStep('V4-07', `${CL(4, 7, true)}; TCCC §3b`, 'MH_E_PRESS_SHORT'),
  reassess('V4-08', CL(4, 8, true)),
  repack('V4-09', CL(4, 9)),
  act('V4-10', 'Open the bandage', 'Open the pressure bandage', 'Get the pressure bandage ready.', CL(4, 10), 'MH_E_STEP_OMITTED'),
  padStep('V4-11', CL(4, 11, true), 'MH_E_BANDAGE'),
  wrapStep('V4-12', CL(4, 12, true), 'MH_E_BANDAGE'),
  { ...act('V4-13', 'Secure the closure', 'Secure the closure on the last wrap', 'Finish the bandage so it stays on.', CL(4, 13, true), 'MH_E_BANDAGE'), skipDetail: () => ({ what: 'The bandage closure was not secured.' }) },
  bandagePulse('V4-14', `${CL(4, 14, true)}; SC-10 13`),
];
const V5 = [
  { id: 'V5-04', title: 'Ready an applicator', camera: 'site', actions: [{ id: 'applicator', label: 'Ready an XSTAT applicator' }], skipCode: 'MH_E_DEVICE_STEP', skipDetail: () => ({ what: 'The XSTAT applicator was not readied. (CL §5/4)' }),
    instruction: 'Choose an applicator and get it ready to use.', ref: `${CL(5, 4, true)}; SC-16`, stateChanges: ['applicator'],
    onAction: () => ({ panel: 'applicator' }),
    onDecision: (c) => (['xs30', 'xs12'].includes(c) ? { ok: true, set: { applicator: c } } : null),
    apply(s) { s.applicator = s.applicator || 'xs30'; },
    remediation: rem('Applicator ready', 'The larger applicator has a handle that is drawn out until it locks. The smaller one takes its plunger once the tip is in the tract.', 'Use “Ready an XSTAT applicator”.') },
  { id: 'V5-05', title: 'Tip into the tract', camera: 'site', tools: ['xstat'], skipCode: 'MH_E_PACK', skipDetail: () => ({ what: 'The applicator tip was not placed in the tract.' }),
    instruction: 'Place the applicator where the sponges need to go.', ref: CL(5, 5, true), stateChanges: ['xstat', 'appliedAt'],
    onDrop(ev, s, tol, A) {
      if (!body(ev)) return null;
      if (!onWound(ev, s, tol, A)) return { error: 'MH_E_WRONG_REGION' };
      const ok = near(ev, A.site(s.variant).active, tol.activeM, tol);
      return { ok: true, set: { xstat: { heightIn: 0, onSource: ok }, appliedAt: s.simTime, agent: 'XSTAT' }, misses: [...readyMisses(s), ...(ok ? [] : [miss('MH_E_PACK', { what: 'The applicator tip was not placed in the tract near the source.' })])] };
    },
    apply(s, A, res) { if (!res && !s.xstat) { s.xstat = { heightIn: 0, onSource: true }; s.agent = 'XSTAT'; } },
    remediation: rem('Into the tract', 'The tip goes into the wound tract, close to the bleeding source.', 'Drop the applicator on the wound.') },
  act('V5-06', 'Fit the plunger', 'Insert the plunger into the applicator', 'This applicator needs one more part before it will deploy.', CL(5, 6), 'MH_E_STEP_OMITTED'),
  { id: 'V5-07', title: 'Deploy the sponges', camera: 'site', hold: 'xstat', actions: [{ id: 'deployed', label: 'Applicator empty' }], skipCode: 'MH_E_DEVICE_STEP', skipDetail: () => ({ what: 'The sponges were not deployed into the tract. (CL §5/7)' }),
    instruction: 'Hold to deploy the sponges.', ref: CL(5, 7, true), stateChanges: ['xstat.heightIn'],
    onHoldEnd: () => ({ progress: true, set: {}, msg: 'Sponges in.' }),
    onAction: (aid, s) => (aid === 'deployed' ? { ok: true, misses: (s.xstat?.heightIn || 0) > 0 ? [] : [miss('MH_E_DEVICE_STEP', { what: 'No sponges were deployed into the tract. (CL §5/7)' })] } : null),
    apply(s, A, res) { if (s.xstat && !res) s.xstat.heightIn = PHYS.xstat[s.applicator || 'xs30']; },
    remediation: rem('Deploy', 'Push the sponges out of the applicator into the tract.', 'Hold the button until the applicator is empty.') },
  { id: 'V5-08', title: 'Add applicators to fill', camera: 'site', tools: ['xstat'], skipCode: 'MH_E_STEP_OMITTED', skipDetail: () => ({ what: 'Add applicators to fill' }),
    instruction: 'Judge the fill and add what is needed.', ref: CL(5, 8), stateChanges: ['xstat.heightIn'],
    onDrop(ev, s, tol, A) {
      if (!body(ev) || !onWound(ev, s, tol, A)) return null;
      const h = Math.min(PHYS.xstat.maxIn, s.xstat.heightIn + PHYS.xstat.xs30);
      return { progress: true, set: { xstat: { ...s.xstat, heightIn: +h.toFixed(2) } }, msg: 'Another applicator deployed.' };
    },
    actions: [{ id: 'filled8', label: 'No more applicators needed' }],
    onAction: (aid) => (aid === 'filled8' ? { ok: true } : null),
    apply(s, A, res) { if (s.xstat && !res) s.xstat.heightIn = 1.4; },
    remediation: rem('Fill it', 'One applicator is often not enough: keep adding until the wound is filled.', 'Drop another applicator on the wound.') },
  { id: 'V5-09', title: 'Check the fill height', camera: 'site', actions: [{ id: 'filled', label: 'Filling finished' }], skipCode: 'MH_E_PACK', skipDetail: () => ({ what: 'The fill was not completed.' }),
    instruction: 'Finish when the sponges stand as high above the wound as they should.', ref: CL(5, 9, true), stateChanges: [],
    onAction(aid, s, tol) {
      if (aid !== 'filled') return null;
      const h = s.xstat?.heightIn || 0, ok = h >= GAUZE_BAND_IN.min - tol.marginIn && h <= GAUZE_BAND_IN.max + tol.marginIn;
      return { ok: true, misses: ok ? [] : [miss('MH_E_PACK', { what: `The sponges stood ${h.toFixed(1)} in above the wound.` })] };
    },
    apply() {},
    remediation: rem('1–2 inches', 'The filled wound stands 1–2 inches above the skin.', 'Add applicators until it does, then finish.') },
  { id: 'V5-10', title: 'Manual pressure (optional)', camera: 'site', optional: true, actions: [{ id: 'xpress', label: 'Hold pressure on the XSTAT' }],
    instruction: 'Pressure on the XSTAT is optional under TCCC 2026.', ref: `${CL(5, 10)}; TCCC §3b; D14 0125-2`, stateChanges: ['xstat.pressSec'],
    onAction: (aid, s) => (aid === 'xpress' ? { ok: true, set: { simTime: s.simTime + CONFIG.LIMITS.pressSec, xstat: { ...s.xstat, pressed: true } } } : null),
    apply() {},
    remediation: rem('Optional', 'Three minutes of manual pressure after XSTAT is good practice and is not scored.', 'You may go straight to the pressure dressing.') },
  padStep('V5-11', CL(5, 11, true), 'MH_E_BANDAGE'),
];
const V6 = [
  openGauze('V6-04', CL(6, 4), 'MH_E_STEP_OMITTED'),
  packAt('V6-05', CL(6, 5, true), 'MH_E_PACK', true),
  packFill('V6-07', CL(6, 7, true), 'MH_E_PACK', true),
  pressStep('V6-08', `${CL(6, 8, true)}; TCCC §3b`, 'MH_E_PRESS_SHORT'),
  reassess('V6-09', CL(6, 9, true)),
  repack('V6-10', CL(6, 10)),
  act('V6-11', 'Lay the bandage with a tail', 'Lay the elastic bandage on the dressing, leaving a tail', 'Start the 6-inch elastic bandage so you will be able to tie it off.', CL(6, 11), 'MH_E_STEP_OMITTED'),
  dropStep('V6-12', 'Wrap over the packing', 'First turns: bring the bandage where it must cover first. Drop it there.', CL(6, 12, true), 'bandage', 'MH_E_BANDAGE', (ev, s, tol, A) => onWound(ev, s, tol, A, 0.075), 'The first turns did not cover the packing.', 'Cover the packing first.'),
  dropStep('V6-13', 'Across the chest to the far armpit', 'Next leg of the wrap: drop the bandage on the landmark it is anchored under.', CL(6, 13, true), 'bandage', 'MH_E_BANDAGE', (ev, s, tol, A) => near(ev, A.AN.joints.upperarm_r, tol.regionM, tol), 'The bandage was not routed across the chest and under the opposite armpit.', 'It crosses the chest diagonally.'),
  dropStep('V6-14', 'Round the neck and under the arm', 'Next leg of the wrap: drop the bandage on the arm it passes under, keeping tension.', CL(6, 14, true), 'bandage', 'MH_E_BANDAGE', (ev, s, tol, A) => near(ev, A.AN.joints.upperarm_l, tol.regionM, tol), 'The bandage was not brought round the neck and under the arm on the injured side.', 'It is the arm on the injured side.'),
  { ...act('V6-15', 'Tie off', 'Tie the end to the tail with a non-slip knot', 'Secure the wrap.', CL(6, 15, true), 'MH_E_BANDAGE'), skipDetail: () => ({ what: 'The bandage was not tied off with a non-slip knot.' }) },
  { ...dropStep('V6-16', 'Tape the knot', 'Make sure the knot cannot work loose: tape it.', `${CL(6, 16)}; SC-11 13`, 'tape', 'MH_E_STEP_OMITTED', () => true, '', 'Drag the tape onto the casualty.') },
  dropStep('V6-17', 'Swathe the arm', 'Immobilise the upper arm against the chest.', `${CL(6, 17, true)}; D14 0125-3`, 'cravat', 'MH_E_SWATHE', (ev) => ev.part === 'arm' || ev.part === 'forearm' || ev.part === 'torso', 'The cravat was not placed to swathe an upper arm to the chest.', 'Drag a cravat onto the upper arm.'),
  lookAgain('V6-18', CL(6, 18)),
];
const V7 = [
  openGauze('V7-04', CL(7, 4), 'MH_E_STEP_OMITTED'),
  act('V7-05', 'Support the arm at 90°', 'Rest the casualty’s arm at 90° on your shoulder', 'Get the arm where you can work in the armpit and it will stay there.', CL(7, 5), 'MH_E_STEP_OMITTED'),
  packAt('V7-06', CL(7, 6, true), 'MH_E_PACK', true),
  packFill('V7-08', CL(7, 8, true), 'MH_E_PACK', true),
  pressStep('V7-09', `${CL(7, 9, true)}; TCCC §3b`, 'MH_E_PRESS_SHORT'),
  reassess('V7-10', CL(7, 10, true)),
  repack('V7-11', CL(7, 11)),
  dropStep('V7-12', 'Wrap the injured shoulder', 'First turns of the elastic bandage, pressure kept on. Drop the bandage where they go.', CL(7, 12, true), 'bandage', 'MH_E_BANDAGE', (ev, s, tol, A) => near(ev, A.AN.joints.upperarm_r, tol.regionM, tol), 'The first turns did not go round the injured shoulder and over the gauze.', 'Round the injured shoulder.'),
  dropStep('V7-13', 'Figure of 8 to the far side', 'Next leg of the wrap: drop the bandage on the landmark it anchors round.', CL(7, 13, true), 'bandage', 'MH_E_BANDAGE', (ev, s, tol, A) => near(ev, A.AN.joints.upperarm_l, tol.regionM, tol), 'The bandage was not carried across and anchored round the opposite shoulder.', 'Across to the opposite shoulder.'),
  { ...act('V7-14', 'Secure the bandage', 'Secure with the closure bar or a non-slip knot', 'Secure the wrap.', CL(7, 14, true), 'MH_E_BANDAGE'), skipDetail: () => ({ what: 'The bandage was not secured with its closure or a non-slip knot.' }) },
  dropStep('V7-15', 'Tape the knot', 'Make sure the knot cannot work loose: tape it.', CL(7, 15), 'tape', 'MH_E_STEP_OMITTED', () => true, '', 'Drag the tape onto the casualty.'),
  dropStep('V7-16', 'Swathe the arm', 'Immobilise the upper arm against the side of the chest.', CL(7, 16, true), 'cravat', 'MH_E_SWATHE', (ev) => (ev.part === 'arm' || ev.part === 'forearm') && ev.side === 'r' || ev.part === 'torso', 'The cravat was not placed to swathe the injured upper arm to the chest.', 'Drag a cravat onto the injured upper arm.'),
  lookAgain('V7-17', CL(7, 17)),
];
const V8 = [
  openGauze('V8-04', CL(8, 4), 'MH_E_STEP_OMITTED'),
  packAt('V8-05', CL(8, 5, true), 'MH_E_PACK', true),
  packFill('V8-07', CL(8, 7, true), 'MH_E_PACK', true),
  pressStep('V8-08', `${CL(8, 8, true)}; TCCC §3b`, 'MH_E_PRESS_SHORT'),
  reassess('V8-09', CL(8, 9, true)),
  repack('V8-10', CL(8, 10)),
  { id: 'V8-11', title: 'Place the pressure device', camera: 'site', tools: ['pdd'], skipCode: 'MH_E_DEVICE_STEP', skipDetail: () => ({ what: 'No pressure delivery device was placed. (CL §8/11)' }),
    instruction: 'Keep pressure on the dressing and place the pressure delivery device.', ref: CL(8, 11, true), stateChanges: ['pdd'],
    onDrop(ev, s, tol, A) {
      if (!body(ev)) return null;
      const ok = near(ev, A.site(s.variant).pos, 0.05, tol), misses = [];
      if (!ok) misses.push(miss('MH_E_DEVICE_STEP', { what: 'The pressure device was not positioned in the inguinal gutter. (CL §8/11)' }));
      else if (!s.pressing) misses.push(miss('MH_E_DEVICE_STEP', { what: 'Pressure on the dressing was not maintained while the device was placed. (CL §8/11)' }));
      return { ok: true, set: { pdd: { onTarget: ok } }, misses };
    },
    apply(s) { s.pdd = s.pdd || { onTarget: true }; },
    remediation: rem('Into the gutter', 'The round or cylindrical object goes into the inguinal gutter over the packed wound, with pressure kept on throughout.', 'Drop it on the packed wound.') },
  { id: 'V8-12', title: 'Choose a tourniquet long enough', camera: 'full', actions: [{ id: 'hiptq', label: 'Choose the tourniquet for the hips' }], skipCode: 'MH_E_DEVICE_STEP', skipDetail: () => ({ what: 'No tourniquet suitable to go round the hips was readied. (CL §8/12)' }),
    instruction: 'Get something that will hold the device down.', ref: CL(8, 12, true), stateChanges: ['hipTq'],
    onAction: () => ({ panel: 'hiptq' }),
    onDecision: (c) => (['one', 'two'].includes(c) ? { ok: true, set: { hipTq: c }, misses: c === 'two' ? [] : [miss('MH_E_DEVICE_STEP', { what: 'One limb tourniquet will not go round the hips: join two, or use a hip-length one. (CL §8/12)' })] } : null),
    apply(s) { s.hipTq = s.hipTq || 'two'; },
    remediation: rem('Long enough', 'It must wrap round the waist or hips. Two limb tourniquets can be joined.', 'Use “Choose the tourniquet for the hips”.') },
  { id: 'V8-13', title: 'Tourniquet over the device', camera: 'site', tools: ['tq'], skipCode: 'MH_E_DEVICE_STEP', skipDetail: () => ({ what: 'The tourniquet was not placed over the pressure device. (CL §8/13)' }),
    instruction: 'Put the tourniquet on so it works the device.', ref: CL(8, 13, true), stateChanges: ['tq'],
    onDrop(ev, s, tol, A) {
      if (!body(ev)) return null;
      const ok = near(ev, A.site(s.variant).pos, 0.05, tol);
      return { ok: true, set: { tq: { s: 0, tension: 0, turns: 0, clicks: 0, clothing: false, onPdd: ok } }, misses: ok ? [] : [miss('MH_E_DEVICE_STEP', { what: 'The windlass was not centred over the pressure device. (CL §8/13)' })] };
    },
    apply(s) { s.tq = s.tq || { s: 0, tension: 0, turns: 0, clicks: 0, clothing: false, onPdd: true }; },
    remediation: rem('Centred on the device', 'The windlass sits directly over the middle of the pressure device.', 'Drop the tourniquet on the device.') },
  slackStep('V8-14', CL(8, 14, true), { timerStop: undefined }),
  { ...tightenStep('V8-15', `${CL(8, 15, true)}; SC-13 13`, 'rod', true) },
  { id: 'V8-16', title: 'Inspect the device', camera: 'site', tools: ['look'], skipCode: 'MH_E_STEP_OMITTED', skipDetail: () => ({ what: 'Inspect the device' }),
    instruction: 'Check that everything is where it should be.', ref: CL(8, 16), stateChanges: ['pressing = null'],
    onDrop: (ev, s, tol, A) => (body(ev) && onWound(ev, s, tol, A, 0.2) ? { ok: true, finding: { id: 'pdd', text: s.pdd?.onTarget && s.tq?.onPdd ? 'Pressure device in the groin crease, windlass centred over it.' : 'The device and the windlass are not lined up over the wound.' } } : null),
    apply() {},
    remediation: rem('Look at it', 'Confirm the pressure device has not shifted and the windlass is over it.', 'Drag Look onto the device.') },
  timeMark('V8-TM', 'VITAL item V8-TM (no checklist step)', false),
];

// ---------- conversion (content §3.3 RA-07; M9 Tourniquet Conversion steps) ----------
const CONV = [
  openGauze('CV-02', M9(2), 'MH_E_CONV_STEP'),
  packAt('CV-03', M9(3, true), 'MH_E_CONV', false, true),
  packFill('CV-04', M9(4, true), 'MH_E_CONV', false, true),
  pressStep('CV-05', `${M9(5, true)}; TCCC §3b`, 'MH_E_CONV', true),
  act('CV-06', 'Open the bandage', 'Open the pressure bandage', 'Get the pressure bandage ready.', M9(6), 'MH_E_CONV_STEP'),
  padStep('CV-07', M9(7, true), 'MH_E_CONV', true),
  wrapStep('CV-08', M9(8, true), 'MH_E_CONV', true),
  { ...act('CV-09', 'Secure the closure', 'Secure the closure on the last wrap', 'Finish the bandage so it stays on.', M9(9, true), 'MH_E_CONV'), skipDetail: () => ({ what: 'The bandage was not secured before the tourniquet was released. (M9 Conv 9)' }) },
  { id: 'CV-10', title: 'Release the tourniquet', camera: 'site', actions: [{ id: 'release', label: 'Release the tourniquet' }], skipCode: 'MH_E_CONV', skipDetail: () => ({ what: 'The conversion was not completed: the tourniquet was not released. (M9 Conv 10)' }),
    instruction: 'Release the tourniquet the way a conversion requires, and deal with what you see.', ref: M9(10, true), stateChanges: ['conv'],
    onAction: () => ({ panel: 'release' }),
    onDecision(c, s, tol, A) {
      const R = CONFIG.RELEASE, cv = s.conv || { steps: 0, t0: null, t1: null };
      const good = !!(s.pack?.onSource && s.pack.pressed && s.pack.heightIn >= 0.75);
      if (c === 'wait') return { panel: 'release', set: { simTime: s.simTime + R.waitSec } };
      if (c === 'loosen') {
        if (cv.steps >= R.steps) return { panel: 'release' };
        const steps = cv.steps + 1, done = steps >= R.steps;
        return { panel: 'release', set: { conv: { ...cv, steps, t0: cv.t0 ?? s.simTime, t1: done ? s.simTime : null, released: done, controlled: done ? good : undefined } } };
      }
      if (c === 'retighten' && cv.released) return { panel: 'release', set: { conv: { ...cv, released: false, retightened: true } } };
      if (c !== 'done') return null;
      if (!cv.released && !cv.retightened) return { neutral: 'The tourniquet is still tight.', coach: 'Loosen it step by step over at least a minute, watching the bandage.' };
      const misses = [], dur = cv.t1 - cv.t0;
      if (dur < CONFIG.LIMITS.releaseSec - 1e-6) misses.push(miss('MH_E_CONV', { what: `The tourniquet was released in ${Math.round(dur)} s; it is released slowly, over 1 minute. (M9 Conv 10)` }));
      if (cv.released && !cv.controlled) misses.push(miss('MH_E_CONV', { what: 'Bleeding came back on release and the tourniquet was not retightened. (M9 Conv 10)' }));
      return { ok: true, set: { conv: { ...cv, done: true, at: s.simTime } }, misses };
    },
    apply(s) { s.conv = s.conv?.done ? s.conv : { steps: CONFIG.RELEASE.steps, t0: s.simTime, t1: s.simTime, released: true, controlled: true, done: true, at: s.simTime }; },
    remediation: rem('Slowly, watching the bandage', 'Loosen over at least 1 minute while you watch the bandage. Leave the loosened tourniquet in place. If bleeding returns, retighten it.', 'Alternate “Loosen a little” with “Watch the bandage for 15 seconds”.') },
];

// ---------- documentation (content §3.4) ----------
const DOC = [
  { id: 'DOC-02', title: 'Complete the Practice DD 1380', camera: 'full', actions: [{ id: 'entry', label: 'Fill in the Practice DD 1380' }], skipCode: 'MH_E_CARD', skipDetail: () => ({ what: 'the card was not completed' }),
    instruction: 'Document what you did on the practice casualty card.', ref: 'TCCC §6g(3), §19; M6 checklist final step (critical); ICTL measure 4', stateChanges: ['entry'],
    onAction: (aid) => (aid === 'entry' ? { panel: 'entry' } : null),
    onForm: (f, s, tol, A) => A.checkEntry(f, s),
    apply(s) { s.documented = true; },
    remediation: rem('What was done, where, when', 'Record the intervention, its location, the time it was applied and the hemostatic used; after a conversion, the release time as well.', 'Your watch and your notes give the times.') },
  { id: 'DOC-03', title: 'Attach the card', camera: 'full', tools: ['dd1380'], actions: [{ id: 'noattach', label: 'End scenario without attaching the card' }],
    instruction: 'Finish the documentation measure.', ref: 'M6 checklist final step (critical); ICTL measure 4', stateChanges: ['attached'],
    onDrop: (ev, s, tol, A) => (body(ev) ? { ok: true, set: { attached: true }, misses: A.closingMisses(s) } : null),
    onAction: (aid, s, tol, A) => (aid === 'noattach' ? { ok: true, misses: [miss('MH_E_CARD_NOT_ATTACHED'), ...A.closingMisses(s)] } : null),
    apply() {},
    remediation: rem('Card on the casualty', 'The completed card is attached to the casualty.', 'Drag the Practice DD 1380 onto the casualty.') },
  { id: 'H-HO', title: 'Hand-off report', camera: 'full', optional: true, actions: [{ id: 'handoff', label: 'Write the hand-off report' }],
    instruction: 'If there is anything the next provider must know now, write your hand-off. This is not scored.', ref: 'D11; D19 Q5 (no resuscitation in this task)', stateChanges: ['handoff'],
    onAction: (aid) => (aid === 'handoff' ? { panel: 'handoff' } : null),
    onForm: (f) => ({ ok: true, set: { handoff: f.report || '' } }),
    apply() {},
    remediation: rem('Hand-off', 'Say what you found, what you did and what the casualty still needs. Resuscitation is practised in 081-000-0231 and 081-000-1025.', 'Use “Write the hand-off report”.') },
];

const SHEETS = { V1, V2, V3, V4, V5, V6, V7, V8 };
export const STEPS = [...CORE, ...V1, ...V2, ...V3, RA01, ...V4, ...V5, ...V6, ...V7, ...V8, RA06, ...CONV, ...DOC];

// The run's step ids (content §3.2, §8.7): core; the variant's sheet; reassessment and the keep-or-convert decision for
// limb tourniquets only; conversion steps only after "convert"; a repack step only when the reassessment showed bleeding.
export function plan(s) {
  const ids = CORE.map((x) => x.id), v = VARIANTS[s.variant];
  let sheet = SHEETS[s.variant];
  if (s.variant === 'V5' && s.path === 'gauze') sheet = V4;
  for (const st of sheet) {
    if (/^Repack/.test(st.title) && !s.notControlled) continue;
    if (st.id === 'V5-06' && s.applicator !== 'xs12') continue;
    ids.push(st.id);
  }
  if (v.kind === 'tq') {
    if (s.variant !== 'V3') ids.push('RA-01');
    ids.push('RA-06');
    if (s.decision6 === 'convert') ids.push(...CONV.map((x) => x.id));
  }
  ids.push(...DOC.map((x) => x.id));
  return ids;
}

export const GROUP_TITLES = { first: 'Find the bleed and start control' };
export const GROUP_TEXT = { first: 'You have just reached the casualty in Tactical Field Care. Find the bleeding, check the casualty, start control and decide how you will finish it.' };

export const OBJECTIVES = [
  { text: 'Find and expose the bleed, hold pressure and choose the method (Measure 1)', steps: ['H-01', 'H-03', 'H-04', 'H-05'] },
  { text: 'Windlass tourniquet to its endpoint, locked and time-marked (Measure 2)', steps: V1.map((x) => x.id) },
  { text: 'Ratchet tourniquet to its endpoint, locked and time-marked (Measure 2)', steps: V2.map((x) => x.id) },
  { text: 'Improvised limb tourniquet from suitable materials (Measure 2)', steps: V3.map((x) => x.id) },
  { text: 'Wound packing, 3 minutes of pressure and a pressure bandage (Measure 2)', steps: V4.filter((x) => x.id !== 'V4-09').map((x) => x.id) },
  { text: 'XSTAT into a deep, narrow tract with a pressure dressing (Measure 2)', steps: V5.filter((x) => !['V5-06', 'V5-10'].includes(x.id)).map((x) => x.id) },
  { text: 'Neck packing, wrap and swathe (Measure 2)', steps: V6.filter((x) => x.id !== 'V6-10').map((x) => x.id) },
  { text: 'Axillary packing, figure-of-8 wrap and swathe (Measure 2)', steps: V7.filter((x) => x.id !== 'V7-11').map((x) => x.id) },
  { text: 'Inguinal packing with an improvised pressure delivery device (Measure 2)', steps: V8.filter((x) => x.id !== 'V8-10').map((x) => x.id) },
  { text: 'Reassess, and decide whether to keep or convert a limb tourniquet (Measure 3)', steps: ['RA-01', 'RA-06'] },
  { text: 'Document and attach the card (Measure 4)', steps: ['DOC-02', 'DOC-03'] },
];
