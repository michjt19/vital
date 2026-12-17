// steps.js — STEPS, plan and OBJECTIVES for ICT 081-000-0037, variant (b) (content §3, scoring §9).
// Validators are pure: (ev, s, tol, A, tool) → result (runner.js header lists the closed set of result types).
// Care is one open-order group: seal, decompression, circulation and documentation items can be done as the casualty
// needs them (the tension appears minutes after the seal). Sequence rules are enforced inside the validators, and the
// run ends at the hand-over step. Learner-facing text is VITAL's own wording with a locator (D10).
import { CONFIG, CALLS, IN, PHYS, POSITIONS, REGIONS } from './config.js';
import { BREATHING_KEYS, mmss, signValues, stageAt, underTension } from './model.js';

const SC = CONFIG.SCORING;
const body = (ev) => ev.target === 'body';
const near = (ev, p, r, tol) => (ev.point ? Math.hypot(ev.point[0] - p[0], ev.point[1] - p[1], ev.point[2] - p[2]) <= r : false) || ev.px(p) <= tol.snapPx;
const miss = (code, what, step) => ({ code, ...(what ? { detail: { what } } : {}), ...(step ? { step } : {}) });
const rem = (title, desc, hint) => ({ title, desc, hints: [hint] });
const CL = (kind, step) => `M8 ${kind} ${step.replace(' (critical)', '')}`;
// Care opens up as the run goes, so the step card only offers what can apply: circulation, documentation and hand-over
// once the injury is classified, the wound is sealed, or three minutes have passed. [SIM]
export const careOpen = (s) => !!s.call || s.sealAt != null || s.simTime >= 180;
const never = () => false;
const step = (o) => ({ group: 'care', camera: 'chest', stateChanges: [], apply() {}, ...o });
const openPanel = (id, panel = id) => (aid) => (aid === id ? { panel } : null);
// A step completed by an assessment action (pkg.assess marks it); it never validates anything itself.
const finding = (o) => step({ skipIf: never, ...o, ...(o.tools ? { onDrop: () => null } : { onAction: () => null }) });

const touch = (s) => { s.intervIdx = s.rev.length; };
export const sealDone = (s) => s.sealAt != null;
export const needleIn = (s) => s.ndc != null;

// Circulation before the chest is treated: coaching code only (draft Q25). Logged once.
const marchMisses = (s, A) => {
  const treated = sealDone(s) && (!underTension(stageAt(s, s.simTime)) || s.catheterAt != null);
  return treated || s.errorLog.some((e) => e.code === 'CIE-C1') ? [] : [miss('CIE-C1')];
};

// ---------- placement of the decompression unit: side, named site, device, indication, seal, antiseptic ----------
export function needleMisses(at, device, s, A) {
  const out = [];
  if (at.side === 'R') out.push(miss('CIE-08', 'on the uninjured (right) side'));
  else if (at.medial) out.push(miss('CIE-08', 'medial to the nipple line'));
  else if (!at.site) out.push(miss('CIE-08', 'outside both decompression sites'));
  if (device === 'n18') out.push(miss('CIE-09', 'an 18 g × 1.25 in IV catheter'));
  if (at.side === 'R' || s.winL == null) out.push(miss('CIE-27', at.side === 'R' ? 'right' : 'left'));
  if (at.side === 'L' && sealDone(s)) {
    if (s.burpAt == null) out.push(miss('CIE-06', 'without the seal being burped or removed'));
    else if (s.burpAt < s.sealAt + PHYS.onsetAfterSeal) out.push(miss('CIE-06', 'without the seal being burped or removed after the tension signs developed'));
    else if (!s.rev.slice(s.burpIdx).some((r) => BREATHING_KEYS.includes(r.k))) out.push(miss('CIE-06', 'without a reassessment after the burp'));
  }
  if (!s.preps.some((p) => p.side === at.side && p.site === at.site)) out.push(miss('CIE-10'));
  return out;
}

// Misses scored once, at hand-over: monitoring (PM5), tension left untreated, and PM1 items if no call was ever made.
export function surveyMisses(s) {
  const out = [], left = REGIONS.filter((r) => !s.exposed[r.id]);
  if (left.length) out.push(miss('CIE-01', 'not exposed: ' + left.map((r) => r.label).join(', '), 'CI-03'));
  if (!s.looked) out.push(miss('CIE-28', null, 'CI-04'));
  const has = (k) => s.rev.some((r) => r.k === k);
  const gaps = [!has('rr') && 'counting respirations', !(has('bsL') && has('bsR')) && 'listening to both sides', !has('spo2') && 'reading SpO2'].filter(Boolean);
  if (gaps.length) out.push(miss('CIE-29', gaps.join(', '), 'CI-08'));
  return out;
}
export function closingMisses(s, A) {
  const out = s.call ? [] : surveyMisses(s);
  // Coaching runs skip this: a filed card cannot be refiled, so a critical miss here could never be cleared.
  if (s.entry && s.mode !== 'instructional' && !s.errorLog.some((e) => e.code === 'CIE-32'))
    out.push(...A.checkEntry(s.entry, { ...s, rev: s.rev.slice(0, s.entryIdx) }).misses.filter((m) => m.code === 'CIE-32').map((m) => ({ ...m, step: 'CI-70' })));
  if (s.tensionSeen && !(s.ndc?.side === 'L' && s.withdrawn)) out.push(miss('CIE-07', null, 'CI-34'));
  const gaps = [];
  if (sealDone(s) && !s.rev.slice(s.sealIdx).some((r) => r.k === 'bsL')) gaps.push('of the sealed side after the seal');
  if (s.catheterAt != null && !s.rev.slice(s.catheterIdx).some((r) => BREATHING_KEYS.includes(r.k))) gaps.push('of breathing after the decompression');
  const fin = s.rev.slice(s.intervIdx).filter((r) => r.t >= s.tacevacAt).map((r) => r.k);
  if (!(['rr', 'bsL', 'spo2'].every((k) => fin.includes(k)) && (fin.includes('radial') || fin.includes('mental')))) gaps.push('after your last intervention, before hand-over (respirations, left breath sounds, SpO2, and a pulse or mental-status check)');
  if (gaps.length) out.push(miss('CIE-16', gaps.join('; '), 'CI-HO'));
  return out;
}

// True when a press at time t falls in the breathing-out half of the cycle, with the [SIM] grace either side.
export function breathingOut(t, rr) {
  const g = SC.EXHALE_GRACE_SEC, falling = (x) => Math.cos((2 * Math.PI * x * rr) / 60) < 0;
  return [t - g, t, t + g].some(falling);
}

const onWound = (ev, tol, A) => body(ev) && near(ev, A.AN.wound, tol.regionM, tol);

function needleStep() {
  return step({ id: 'CI-34', title: 'Decompression site and device', tools: ['n14', 'n10', 'n18'], skipCode: 'CIE-07', skipIf: never,
    instruction: 'If the casualty needs a decompression, put the right unit at a correct site on the correct side.', ref: `${CL('NDC', '4, 5 (critical)')}`, stateChanges: ['ndc'],
    onDrop(ev, s, tol, A, tool) {
      if (!body(ev) || !ev.point || ev.part !== 'torso') return null;
      if (s.carrierOn || !s.exposed.anterior) return { neutral: 'You cannot reach the chest wall there yet.', coach: 'Remove the plate carrier and expose the chest first.' };
      const at = A.classifyChest(ev, tol);
      return { ok: true, set: { ndc: { ...at, device: tool, t: s.simTime, point: ev.point } }, misses: needleMisses(at, tool, s, A) };
    },
    apply(s, A, res) { if (!res && !s.ndc) s.ndc = { side: 'L', site: 'lat', medial: false, device: 'n14', t: s.simTime, point: A.AN.sites?.L.lat.pos }; },
    remediation: rem('Side, site, device', 'Injured side, at the 5th intercostal space in the anterior axillary line or the 2nd intercostal space in the midclavicular line, never medial to the nipple line, with a 14 or 10 gauge 3.25-inch unit.', 'Burp the seal and reassess, clean the site, then drag the unit onto it.') });
}

const CARE = [
  step({ id: 'CI-01', title: 'Gloves on', camera: 'full', tools: ['gloves'], zoneCue: ['hands'], skipCode: 'CIE-N1', skipIf: (s) => !s.errorLog.some((e) => e.code === 'CIE-N1'),
    instruction: 'Protect yourself first: drag the gloves onto Your hands.', ref: `${CL('NDC', '1')}`, stateChanges: ['glovesOn'],
    onDrop: (ev) => (ev.target === 'hands' ? { ok: true } : null), apply(s) { s.glovesOn = true; },
    remediation: rem('Gloves first', 'Gloves go on before casualty contact.', 'Drag the gloves to Your hands.') }),
  finding({ id: 'CI-03', title: 'Expose the torso', camera: 'full', tools: ['shears'], skipCode: 'CIE-01',
    instruction: 'Expose everywhere a chest wound can hide: front, both armpits and back.', ref: `${CL('chest seal', '1 (critical)')}`, stateChanges: ['exposed'],
    apply(s, A, res) { if (res) return; s.carrierOn = false; s.exposed = { anterior: true, axillaL: true, axillaR: true, posterior: true }; },
    remediation: rem('All four regions', 'Take the plate carrier off, cut the clothing off the front and both armpits, and log-roll to see the back.', 'Remove the plate carrier, then drag the shears onto the chest and each armpit.') }),
  finding({ id: 'CI-04', title: 'Look and listen at the wound', tools: ['look'], skipCode: 'CIE-28',
    instruction: 'Find out whether the wound is open: look at it and listen to it.', ref: `${CL('chest seal', '2 (critical)')}`, stateChanges: ['looked'],
    apply(s, A, res) { if (!res) s.looked = true; },
    remediation: rem('Look and listen', 'Bubbling, froth or a sucking sound is found only by looking and listening at the wound. If you are unsure, treat it as open.', 'Drag Look / listen onto the wound.') }),
  finding({ id: 'CI-05', title: 'Count respirations', actions: [{ id: 'rr', label: 'Count respirations' }], skipCode: 'CIE-29',
    instruction: 'Count the respiratory rate and watch the work of breathing.', ref: 'TCCC §5a(1)', stateChanges: ['rev'],
    apply(s, A, res) { if (!res) A.reveal(s, 'rr'); },
    remediation: rem('Rate and effort', 'Respiratory rate and the work of breathing are part of the tension assessment.', 'Use “Count respirations”.') }),
  finding({ id: 'CI-06', title: 'Listen to both sides', tools: ['steth'], skipCode: 'CIE-29',
    instruction: 'Listen to breath sounds on the left and on the right.', ref: 'TCCC §5a(1)(3)', stateChanges: ['rev'],
    apply(s, A, res) { if (!res) { A.reveal(s, 'bsL'); A.reveal(s, 'bsR'); } },
    remediation: rem('Each side', 'Breath sounds are compared side by side: listen on both.', 'Drag the stethoscope onto the left chest, then the right.') }),
  finding({ id: 'CI-07', title: 'Pulse oximetry', camera: 'full', tools: ['oximeter'], skipCode: 'CIE-29',
    instruction: 'Get an oxygen saturation.', ref: 'TCCC §5a(1)(4), §5c', stateChanges: ['oximeter', 'rev'],
    apply(s, A, res) { if (!res) { s.oximeter = true; A.reveal(s, 'spo2'); } },
    remediation: rem('SpO2', 'Put the pulse oximeter on a finger and read it.', 'Drag the pulse oximeter onto a hand.') }),
  step({ id: 'CI-08', title: 'Classify the injury', camera: 'full', actions: [{ id: 'classify', label: 'Classify the injury' }], skipCode: 'CIE-30', skipDetail: () => ({ call: 'no call made', truth: 'an open wound in the left chest' }),
    instruction: 'State what kind of chest injury this is, from what you have found so far.', ref: 'TCCC §5a(1)', stateChanges: ['call'],
    onAction: openPanel('classify'),
    onDecision(c, s) {
      const call = CALLS.find((x) => x.id === c); if (!call) return null;
      const wound = s.exposed.anterior, ind = s.winL != null || s.tensionSeen;
      const want = wound ? (ind ? 'both-L' : 'open-L') : (ind ? 'tension-L' : 'none');
      const misses = surveyMisses(s);
      if (c !== want) misses.push({ code: 'CIE-30', detail: { call: call.t, truth: CALLS.find((x) => x.id === want).t } });
      return { ok: true, set: { call: c }, misses };
    },
    apply(s) { s.call = s.call || 'open-L'; },
    remediation: rem('Classify from findings', 'Expose, look at the wound, count respirations, listen to both sides and read SpO2 first. Then call only what those findings show.', 'Finish the survey, then use “Classify the injury”.') }),

  // ---- chest seal ----
  step({ id: 'CI-12', title: 'Wipe the wound site', tools: ['wipe'], skipCode: 'CIE-03', skipIf: never,
    instruction: 'Prepare the skin so a seal will stick.', ref: `${CL('chest seal', '5 (critical)')}`, stateChanges: ['wiped'],
    onDrop(ev, s, tol, A) {
      if (!body(ev)) return null;
      if (!s.exposed.anterior || !onWound(ev, tol, A)) return { neutral: s.exposed.anterior ? 'The wound is not there.' : 'Clothing is in the way.', coach: 'Expose the chest and wipe around the wound.' };
      return { ok: true };
    },
    apply(s) { s.wiped = true; },
    remediation: rem('Wipe first', 'Wipe blood and moisture off the skin around the wound before the seal goes on.', 'Drag the gauze onto the wound.') }),
  step({ id: 'CI-14', title: 'Seal the wound', tools: ['seal'], actions: (s) => (s.seal && !sealDone(s) ? [{ id: 'press-seal', label: 'Press the seal down now' }] : []), skipCode: 'CIE-02',
    instruction: 'Seal the open wound: position the seal, then press it down at the right moment in the breathing cycle.', ref: `${CL('chest seal', '4, 6, 7 (critical)')}`, stateChanges: ['seal', 'sealAt'],
    onDrop(ev, s, tol, A) {
      if (!body(ev) || !ev.point || ev.part !== 'torso' && !onWound(ev, tol, A)) return null;
      if (!s.exposed.anterior) return { neutral: 'Clothing is in the way.', coach: 'Expose the chest first.' };
      const w = A.AN.wound, d = Math.hypot(ev.point[0] - w[0], ev.point[1] - w[1], ev.point[2] - w[2]);
      const offIn = ev.px(w) <= tol.snapPx * 0.6 ? 0 : d / IN;
      return { progress: true, set: { seal: { point: ev.point, marginIn: +(SC.SEAL_CENTRED_MARGIN_IN - offIn).toFixed(2), covered: d <= tol.coverM || offIn === 0 } }, msg: 'Seal opened, liner off and held in position. Press it down when you are ready.' };
    },
    onAction(aid, s, tol, A) {
      if (aid !== 'press-seal' || !s.seal) return null;
      const misses = [], sl = s.seal, ok = sl.covered && sl.marginIn >= SC.LIMITS.sealMarginIn - SC.SEAL_MARGIN_ALLOW_IN;
      if (!sl.covered) misses.push(miss('CIE-04', 'The wound was not fully covered.'));
      else if (!ok) misses.push(miss('CIE-04', `Seal margin ${Math.max(0, sl.marginIn).toFixed(1)} in (minimum 2 in).`));
      if (!breathingOut(s.simTime, A.vitalsAt(s, s.simTime).rr)) misses.push(miss('CIE-04', 'The seal was pressed down while the casualty breathed in.'));
      if (!s.wiped) misses.push(miss('CIE-03', null, 'CI-12'));
      const at = s.simTime;
      return { ok: true, set: { sealAt: at, sealOk: ok, sealIdx: s.rev.length, intervIdx: s.rev.length, tacevacAt: at + SC.HANDOVER_AFTER_SEAL_SEC, ...(ok && s.winWhole ? { winL: null, winWhole: false, voided: signValues(s) } : {}) }, misses };
    },
    apply(s, A, res) { if (!res && !sealDone(s)) Object.assign(s, { seal: { point: A.AN.wound, marginIn: SC.SEAL_CENTRED_MARGIN_IN, covered: true }, wiped: true, sealAt: s.simTime, sealOk: true, sealIdx: s.rev.length, tacevacAt: s.simTime + SC.HANDOVER_AFTER_SEAL_SEC }); },
    remediation: rem('Centred, on the out-breath', 'The seal covers the whole wound with at least 2 inches beyond the edge on every side, and it is pressed on while the casualty breathes out.', 'Drop the seal centred on the wound, then press it down when the chest is falling.') }),
  step({ id: 'CI-15', title: 'Check adhesion', actions: (s) => (sealDone(s) ? [{ id: 'adhesion', label: 'Check that the seal has stuck' }] : []), skipCode: 'CIE-05', skipIf: sealDone, skipDetail: () => ({ what: 'adhesion' }),
    instruction: 'Confirm the seal is stuck down.', ref: `${CL('chest seal', '8 (critical)')}`,
    onAction: (aid, s) => (aid === 'adhesion' ? { ok: true, finding: { id: 'adhesion', text: s.sealOk ? 'The edges are stuck down all the way round.' : 'Bubbles at one edge: the seal is leaking.' } } : null),
    remediation: rem('Has it stuck?', 'Run a hand round the edges and confirm the seal has adhered.', 'Use “Check that the seal has stuck”.') }),
  step({ id: 'CI-16', title: 'Watch the seal work', actions: (s) => (sealDone(s) ? [{ id: 'watchseal', label: 'Watch the seal while the casualty breathes' }] : []), skipCode: 'CIE-05', skipIf: sealDone, skipDetail: () => ({ what: 'seal function' }),
    instruction: 'Confirm the seal is doing its job through a breath.', ref: `${CL('chest seal', '9 (critical)')}`,
    onAction: (aid, s) => (aid === 'watchseal' ? { ok: true, set: { simTime: s.simTime + CONFIG.BREATH_SEC }, finding: { id: 'watchseal', text: s.sealOk ? 'Over one full breath the seal holds and air escapes only through the vent.' : 'Over one full breath, air bubbles out under the edge.' } } : null),
    remediation: rem('Watch a breath', 'Watch the seal and its vent through at least one full breath.', 'Use “Watch the seal while the casualty breathes”.') }),
  step({ id: 'CI-17', title: 'Rake for further wounds', actions: (s) => (sealDone(s) ? [{ id: 'rake', label: 'Rake front, armpits and back for more wounds' }] : []), skipCode: 'CIE-01', skipDetail: () => ({ what: 'no rake for further wounds' }),
    instruction: 'One wound found is not all wounds found.', ref: `${CL('chest seal', '10 (critical)')}`,
    onAction: (aid) => (aid === 'rake' ? { ok: true, finding: { id: 'rake', text: 'You rake front, both armpits and under the back. No other wound found; no exit wound.' } } : null),
    remediation: rem('Rake', 'After sealing, sweep front, sides, armpits and back for another wound, including an exit wound.', 'Use “Rake front, armpits and back for more wounds”.') }),
  step({ id: 'CI-18', title: 'Position the casualty', camera: 'full', actions: (s) => (sealDone(s) ? [{ id: 'pos-seal', label: 'Position the casualty' }] : []), skipCode: 'CIE-N2', skipIf: sealDone, skipDetail: () => ({ what: 'to help breathing' }),
    instruction: 'Position the casualty.', ref: `${CL('chest seal', '11')}`,
    onAction: openPanel('pos-seal', 'position'),
    onDecision: (c) => (POSITIONS.some((p) => c === 'pos:' + p.id) ? { ok: true } : null),
    remediation: rem('Position', 'Put the casualty in a position that helps breathing. This item is logged, not scored.', 'Use “Position the casualty”.') }),

  // ---- tension: burp, reassess, decompress ----
  step({ id: 'CI-20', title: 'Burp the seal', optional: true, actions: (s) => (sealDone(s) ? [{ id: 'burp', label: 'Burp the seal (lift an edge)' }] : []),
    instruction: 'If tension signs appear with a seal on, deal with the seal first, then reassess.', ref: `${CL('chest seal', '13 (critical)')}`, stateChanges: ['burpAt'],
    onAction(aid, s) {
      if (aid !== 'burp') return null;
      const text = 'You lift one edge of the seal and lay it back down. No rush of air.';
      // A burp before the tension onset is recorded but does not complete the step: it can be done again when signs appear.
      return { ...(s.simTime < s.sealAt + PHYS.onsetAfterSeal ? { progress: true, msg: text } : { ok: true }), set: { burpAt: s.simTime, burpIdx: s.rev.length, intervIdx: s.rev.length }, finding: { id: 'burp', text } };
    },
    apply(s, A, res) { if (!res && s.burpAt == null) { s.burpAt = Math.max(s.simTime, s.sealAt + PHYS.onsetAfterSeal); s.burpIdx = s.rev.length; } },
    remediation: rem('Seal first', 'With a seal on, the first action for tension signs is to burp or remove it, then reassess. Decompress if the signs persist.', 'Use “Burp the seal”, then listen again.') }),
  step({ id: 'CI-36', title: 'Clean the site', tools: ['prep'], skipCode: 'CIE-10', skipIf: never,
    instruction: 'Prepare the skin where a needle would go.', ref: `${CL('NDC', '6 (critical)')}`, stateChanges: ['preps'],
    onDrop(ev, s, tol, A) {
      if (!body(ev) || !ev.point || ev.part !== 'torso' || !s.exposed.anterior) return null;
      const at = A.classifyChest(ev, tol);
      return { ok: true, set: { preps: [...s.preps, { side: at.side, site: at.site, point: ev.point }] } };
    },
    apply(s, A, res) { if (!res && !s.preps.length) s.preps = [{ side: 'L', site: 'lat', point: A.AN.sites?.L.lat.pos }]; },
    remediation: rem('Antiseptic', 'Clean the insertion site before the needle goes in.', 'Drag the antiseptic pad onto the site you will use.') }),
  needleStep(),
  step({ id: 'CI-37', title: 'Insert the needle', actions: (s) => (needleIn(s) && !s.tech ? [{ id: 'insert', label: 'Insert the needle/catheter' }] : []), skipCode: 'CIE-11', skipIf: needleIn, skipDetail: () => ({ what: 'the unit was never inserted' }),
    instruction: 'Insert the unit: where in the space, at what angle, and how far.', ref: `${CL('NDC', '7 (critical)')}`, stateChanges: ['tech'],
    onAction: (aid) => (aid === 'insert' ? { panel: 'insert', set: { techPick: {} } } : null),
    onDecision(c, s) {
      const [k, v] = c.split(':'); if (!['rib', 'angle', 'depth'].includes(k)) return null;
      const p = { ...s.techPick, [k]: v };
      if (k !== 'depth') return { panel: 'insert', set: { techPick: p } };
      if (!p.rib || !p.angle) return null;
      const bad = [p.angle === 'head' && 'angled toward the head', p.angle === 'medial' && 'angled toward the sternum', p.rib === 'under' && 'under the lower edge of the upper rib', p.depth !== 'hub' && 'stopped short of the hub'].filter(Boolean);
      const n = s.ndc, hiss = !bad.length && n.side === 'L' && !!n.site && !n.medial && n.device !== 'n18' && underTension(stageAt(s, s.simTime));
      return { ok: true, set: { tech: { ok: !bad.length, hiss, held: 0 } }, misses: bad.length ? [miss('CIE-11', bad.join('; '))] : [],
        finding: { id: 'insert', text: hiss ? 'As the catheter reaches the pleural space you hear a hiss of air.' : 'The unit is in. You hear no rush of air.' } };
    },
    apply(s, A, res) { if (!res && !s.tech) s.tech = { ok: true, hiss: true, held: 0 }; },
    remediation: rem('Over the rib, straight, to the hub', 'Just over the top of the lower rib, at 90° to the chest wall, advanced until the hub meets the skin.', 'Choose the top of the lower rib, perpendicular, to the hub.') }),
  step({ id: 'CI-39', title: 'Hold, then needle out', actions: (s) => (s.tech && !s.withdrawn ? [{ id: 'withdraw', label: 'Hold and withdraw the needle' }] : []), skipCode: 'CIE-12', skipIf: needleIn, skipDetail: () => ({ what: 'The needle was never withdrawn.' }),
    instruction: 'Finish the insertion: how long the unit stays still, and what comes out.', ref: `${CL('NDC', '8 (critical)')}`, stateChanges: ['withdrawn', 'catheterAt'],
    onAction: openPanel('withdraw'),
    onDecision(c, s) {
      if (c === 'hold') return { panel: 'withdraw', set: { tech: { ...s.tech, held: s.tech.held + CONFIG.HOLD_STEP_SEC }, simTime: s.simTime + CONFIG.HOLD_STEP_SEC } };
      if (c === 'rehold') return { panel: 'withdraw', set: { tech: { ...s.tech, held: 0 } } };
      if (!['out', 'both', 'leave'].includes(c)) return null;
      const h = s.tech.held, Li = SC.LIMITS, misses = [];
      if (h < Li.holdMinSec || h > Li.holdMaxSec) misses.push(miss('CIE-12', `Held ${h} s (target 5–10 s).`));
      if (c === 'both') misses.push(miss('CIE-12', 'The catheter was pulled out with the needle.'));
      if (c === 'leave') misses.push(miss('CIE-12', 'The needle was left in.'));
      const t = s.simTime, active = s.winL != null ? t - s.winL : null;
      const timed = active != null && s.ndc.side === 'L', coach = s.mode === 'instructional';
      if (timed && active > Li.ndcSec && !coach) misses.push(miss('CIE-18', mmss(active)));
      const catheter = c === 'out', relief = catheter && s.tech.hiss && h >= Li.holdMinSec;
      return { ok: true, set: { withdrawn: c, withdrawnAt: t, ndcSec: active, ...(catheter ? { catheterAt: t, catheterIdx: s.rev.length } : {}), intervIdx: s.rev.length, ...(relief ? { reliefAt: t } : {}) }, misses,
        ...(timed && coach ? { finding: { id: 'ndctime', text: `For information: ${mmss(active)} from your first finding of an indication on the left to needle out (limit 3:00).` } } : {}) };
    },
    apply(s, A, res) { if (!res && !s.withdrawn) Object.assign(s, { withdrawn: 'out', withdrawnAt: s.simTime, catheterAt: s.simTime, catheterIdx: s.rev.length, reliefAt: s.simTime }); },
    remediation: rem('5 to 10 seconds', 'Hold the unit at the hub for 5–10 seconds, then take the needle out and leave the catheter in place.', 'Press “Keep holding” three times, then withdraw the needle only.') }),
  step({ id: 'CI-40', title: 'Judge the decompression', actions: (s) => (s.withdrawn ? [{ id: 'result', label: 'State whether the decompression worked' }] : []), skipCode: 'CIE-13', skipIf: needleIn, skipDetail: () => ({ what: 'No reassessed success / not-successful call was made.' }),
    instruction: 'Find out whether it worked before you say so.', ref: `${CL('NDC', '9 (critical)')}`, stateChanges: ['ndcCall'],
    onAction: openPanel('result'),
    onDecision(c, s) {
      if (!['worked', 'failed'].includes(c)) return null;
      const t0 = s.withdrawnAt ?? s.simTime, checked = s.rev.some((r) => BREATHING_KEYS.includes(r.k) && r.t >= t0 + SC.W4_FLOOR_SEC);
      if (!checked) return { neutral: 'Call noted. Keep watching and reassess the casualty.', coach: 'A call counts only after a reassessment at least 30 seconds after the needle came out. Wait, reassess, then call it.' };
      const want = s.reliefAt != null ? 'worked' : 'failed';
      return { ok: true, set: { ndcCall: c }, misses: c === want ? [] : [miss('CIE-13', `You called it ${c === 'worked' ? 'successful' : 'not successful'}; your reassessment showed otherwise.`)] };
    },
    remediation: rem('Reassess, then call it', 'Improvement is not instant. Reassess breathing at least 30 seconds after the needle is out, then decide.', 'Wait 30 seconds, count respirations or listen, then make the call.') }),

  // ---- circulation ----
  step({ id: 'CI-51', title: 'Shock call', camera: 'full', actions: (s) => (s.circ ? [{ id: 'shock', label: 'Is the casualty in shock?' }] : []), skipCode: 'CIE-19', skipDetail: () => ({ what: 'No shock call was made.' }),
    instruction: 'Decide whether this casualty is in hemorrhagic shock.', ref: 'TCCC §6b', stateChanges: ['shockCall'],
    onAction: openPanel('shock'),
    onDecision(c, s, tol, A) {
      if (!['shock', 'noshock'].includes(c)) return null;
      const last = (k) => [...s.rev].reverse().find((r) => r.k === k);
      const r = last('radial'), m = last('mental'), abnormal = s.rev.some((x) => (x.k === 'radial' && x.v.radial !== 'strong') || (x.k === 'mental' && /Confused/.test(x.v.mental)));
      let what = null;
      if (c === 'shock' && !abnormal) what = 'You called “in shock” before any shock sign was found.';
      if (c === 'noshock' && (!r || !m)) what = 'You called “not in shock” before both radial pulse and mental status were checked.';
      else if (c === 'noshock' && (r.v.radial !== 'strong' || /Confused/.test(m.v.mental))) what = 'You called “not in shock” with a shock sign present.';
      return { ok: true, set: { shockCall: c }, misses: [...(what ? [miss('CIE-19', what)] : []), ...marchMisses(s, A)] };
    },
    remediation: rem('Pulse and mind', 'Feel the radial pulse and speak to the casualty. A weak or absent pulse, or confusion without a head injury, means shock.', 'Palpate the wrist and speak to the casualty first.') }),
  step({ id: 'CI-52', title: 'Vascular access', camera: 'full', tools: ['iv'], skipCode: 'CIE-20', skipDetail: () => ({ what: 'no access was placed' }),
    instruction: 'Get the access this casualty needs.', ref: 'TCCC §6c(1)', stateChanges: ['access'],
    onDrop(ev, s, tol, A) {
      if (!body(ev)) return null;
      if (!['arm', 'forearm', 'hand'].includes(ev.part)) return { neutral: 'Look for a vein on an arm.', coach: 'Look for a vein on an arm.' };
      return { ok: true, misses: marchMisses(s, A), finding: { id: 'iv', text: '18 g saline lock in: flashback seen and it flushes freely.' } };
    },
    apply(s) { s.access = 'iv'; touch(s); },
    remediation: rem('Saline lock', 'A penetrating chest wound calls for access even without shock: an 18 g IV or saline lock. IO is for when an IV cannot be obtained quickly.', 'Drag the saline lock kit onto a forearm.') }),
  step({ id: 'CI-53', title: 'TXA', camera: 'full', actions: (s) => (s.circ ? [{ id: 'txa', label: 'Give TXA' }] : []), skipCode: 'CIE-20', skipDetail: () => ({ what: 'no TXA was given' }),
    instruction: 'Give the medication this injury calls for, by the right dose and route.', ref: 'TCCC §6d(1)', stateChanges: ['txa'],
    onAction: openPanel('txa'),
    onDecision(c, s, tol, A) {
      if (!c.startsWith('txa:')) return null;
      if (s.access == null) return { neutral: 'You have no IV or IO access yet.', coach: 'TXA goes in by IV or IO: place the access first.' };
      const v = c.slice(4), label = { '2g-push': '2 g slow IV/IO push', '1g-10min': '1 g in 100 mL over 10 minutes', '2g-im': '2 g intramuscular' }[v];
      if (!label) return null;
      return { ok: true, set: { txa: v, txaAt: s.simTime, intervIdx: s.rev.length }, misses: [...(v === '2g-push' ? [] : [miss('CIE-34', label)]), ...marchMisses(s, A)] };
    },
    apply(s, A, res) { if (!res && !s.txa) { s.txa = '2g-push'; s.txaAt = s.simTime; s.access = 'iv'; touch(s); } },
    remediation: rem('2 g, slow push', 'TXA 2 g by slow IV or IO push, within 3 hours of injury.', 'Place the saline lock, then use “Give TXA”.') }),
  step({ id: 'CI-54', title: 'IV fluids decision', camera: 'full', optional: true, actions: (s) => (s.circ ? [{ id: 'fluids', label: 'Decide on fluids' }] : []),
    instruction: 'Decide whether this casualty gets IV fluids.', ref: 'TCCC §6e(3)', stateChanges: ['fluids'],
    onAction: openPanel('fluids'),
    onDecision(c, s, tol, A) {
      if (!c.startsWith('fluids:')) return null;
      return { ok: true, set: { fluids: c.slice(7) }, misses: [...(c === 'fluids:none' ? [] : [miss('CIE-21')]), ...marchMisses(s, A)] };
    },
    apply(s) { s.fluids = s.fluids || 'none'; },
    remediation: rem('No IV fluids', 'A casualty who is not in shock gets no IV fluids. Oral fluids are fine if they are conscious and can swallow.', 'Use “Decide on fluids”.') }),

  // ---- documentation ----
  step({ id: 'CI-70', title: 'Complete the Practice DD 1380', camera: 'full', actions: (s) => (s.circ ? [{ id: 'entry', label: 'Fill in the Practice DD 1380' }] : []), skipCode: 'CIE-26', skipDetail: () => ({ what: 'the card was not completed' }),
    instruction: 'Document what you found and what you did on the practice casualty card.', ref: 'TCCC §19', stateChanges: ['entry'],
    onAction: openPanel('entry'),
    onForm: (f, s, tol, A) => A.checkEntry(f, s),
    remediation: rem('Findings and treatments', 'Mechanism, wound, one set of vitals you actually obtained with its time, the seal, the decompression with side and site, and TXA.', 'Use “Fill in the Practice DD 1380”.') }),
  step({ id: 'CI-71', title: 'Attach the card', camera: 'full', tools: ['dd1380'], skipCode: 'CIE-33',
    instruction: 'Finish the documentation measure.', ref: 'ICTL PM6', stateChanges: ['attached'],
    onDrop: (ev) => (body(ev) ? { ok: true } : null), apply(s) { s.attached = true; },
    remediation: rem('Card on the casualty', 'The completed card is attached to the casualty.', 'Drag the Practice DD 1380 onto the casualty.') }),
];

const HANDOVER = {
  id: 'CI-HO', title: 'Final reassessment and hand-over', camera: 'full', actions: (s) => (s.circ ? [{ id: 'handover', label: 'End care: hand over to TACEVAC' }] : []),
  instruction: 'When TACEVAC is here and your final reassessment is done, hand the casualty over.', ref: 'ICTL measure 5; M8 NDC checklist step 12 (critical)', stateChanges: ['simTime'],
  onAction(aid, s, tol, A) {
    if (aid !== 'handover') return null;
    return { ok: true, set: { simTime: Math.max(s.simTime, s.tacevacAt) }, misses: closingMisses(s, A) };
  },
  apply() {},
  remediation: rem('Keep looking', 'Tension can appear minutes after a good seal and can come back after a decompression. Reassess after each intervention and once more when evacuation arrives, then hand over.', 'Wait until TACEVAC arrives, then count respirations, listen on the left, read SpO2 and feel the pulse.'),
};

export const STEPS = [...CARE, HANDOVER];
const AFTER_SEAL = ['CI-15', 'CI-16', 'CI-17', 'CI-18', 'CI-20'], AFTER_NEEDLE = ['CI-37', 'CI-39', 'CI-40'], LATER = ['CI-51', 'CI-52', 'CI-53', 'CI-54', 'CI-70', 'CI-71'];
export const plan = (s) => STEPS.map((x) => x.id).filter((id) => (AFTER_SEAL.includes(id) ? sealDone(s) : AFTER_NEEDLE.includes(id) ? needleIn(s)
  : LATER.includes(id) ? careOpen(s) : ['CI-36', 'CI-34'].includes(id) ? !!s.exposed.anterior || careOpen(s) : true));

export const GROUP_TITLES = { care: 'Chest injury: assess, treat, reassess, document' };
export const GROUP_TEXT = { care: 'You are at the casualty in Tactical Field Care, at the Respiration step of MARCH. Assess the chest, treat what you find, keep reassessing, finish Circulation and the casualty card.' };

export const OBJECTIVES = [
  { text: 'Expose, examine and classify the chest injury (Measure 1)', steps: ['CI-03', 'CI-04', 'CI-05', 'CI-06', 'CI-07', 'CI-08'] },
  { text: 'Seal the open wound and confirm the seal works (Measure 2)', steps: ['CI-12', 'CI-14', 'CI-15', 'CI-16', 'CI-17'] },
  { text: 'Burp the seal, then decompress the injured side correctly and judge the result (Measure 2)', steps: ['CI-20', 'CI-36', 'CI-34', 'CI-37', 'CI-39', 'CI-40'] },
  { text: 'Assess for shock (Measure 3)', steps: ['CI-51'] },
  { text: 'Saline lock, TXA and no IV fluids for a penetrating wound without shock (Measure 4)', steps: ['CI-52', 'CI-53', 'CI-54'] },
  { text: 'Keep reassessing through to hand-over (Measure 5)', steps: ['CI-HO'] },
  { text: 'Document and attach the card (Measure 6)', steps: ['CI-70', 'CI-71'] },
];
