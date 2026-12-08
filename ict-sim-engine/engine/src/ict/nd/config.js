// config.js — CONFIG, MODES, ERRORS, TOOLS, STEPS, OBJECTIVES, QUESTION_BANK for Needle Chest Decompression (3D).
// Validators are pure: (ev, s, tol, A, tool) → {ok,set}|{progress,set,msg}|{error}|{coach,neutral}|{panel}|null.
import * as AN from './anatomy.js';
const { dist, perpErrDeg, medialTiltDeg, siteAt, nearestSite, onRightChest, medialToNipple } = AN;

export const CONFIG = {
  TASK: {
    title: 'Perform a Needle Chest Decompression (Tactical Field Care)',
    number: 'Task # pending — verify in STP',
    refs: [
      { text: 'TCCC Guidelines (current edition), Tactical Field Care — Respiration/Breathing: tension pneumothorax.' },
      { text: 'TCCC Guidelines Change 17-02, Management of Suspected Tension Pneumothorax (J Spec Oper Med, 2018): sites, 10/14 G × 3.25 in, perpendicular over the top of the lower rib, to the hub, hold 5–10 s, remove needle / leave catheter, success criteria, repeat rules.' },
      { text: 'TCCC skill sheet — Needle Decompression (DHA/NAEMT TCCC-MP curriculum): BSI, landmarks on the injured side, 90° to the chest wall, secure hub, document on the TCCC Casualty Card (DD Form 1380).' },
      { text: 'STP 8-68W13-SM-TG — needle chest decompression task (task number and performance measures pending SME verification against the current edition).' },
    ],
    creditUrl: '',
  },
  SCENARIO: { clockStart: { h: 14, m: 12 }, side: 'R', vitals0: { rr: 34, spo2: 86, hr: 128 }, vitalsGood: { rr: 22, spo2: 94, hr: 108 } },
  NEEDLES: { n14: { gauge: 14, len: 0.0826, label: '14 G × 3.25 in', hub: 0xe07a2a, ok: true }, n10: { gauge: 10, len: 0.0826, label: '10 G × 3.25 in', hub: 0x6b6f45, ok: true }, iv18: { gauge: 18, len: 0.032, label: '18 G × 1.25 in IV', hub: 0x3aa35a, ok: false } },
  HOLD_MIN_S: 5, HOLD_MAX_S: 10, PULL_OUT: 0.6, SEAL_PEEL: 0.4, HISS_DEPTH: 0.62, HUB_ACCEPT: 0.8, MEDIAL_MARGIN_M: 0.015,
  QUIZ: { perAttempt: 10, passPct: 100 },
  MODES: {
    evaluation: {
      id: 'evaluation', label: 'Evaluation', blurb: 'Default. No hints, standard tolerances, timer on, safety-critical errors (wrong side, medial to the nipple line, aimed at the heart, delaying treatment) = immediate NO-GO.',
      hints: false, coaching: false, showDistractors: true, showTimer: true, criticalFail: true, showTargets: false,
      tol: { siteRadiusM: 0.04, prepRadiusM: 0.05, perpDeg: 25, heartTiltDeg: 35, hitPx: 46, snapPx: 70 },
    },
    instructional: {
      id: 'instructional', label: 'Instructional', blurb: 'Guided. Hints, coaching, landmark rings and an aim guide, wider tolerances, no failure.',
      hints: true, coaching: true, showDistractors: false, showTimer: false, criticalFail: false, showTargets: true,
      tol: { siteRadiusM: 0.055, prepRadiusM: 0.065, perpDeg: 35, heartTiltDeg: 45, hitPx: 60, snapPx: 100 },
    },
  },
};

export const A = {
  ...AN,
  sitePos: (k) => AN.AN.sites[k || 'lat'].pos,
  needleLen: (s) => CONFIG.NEEDLES[s.device || 'n14'].len,
  inward: (k) => AN.scl(AN.AN.sites[k].normal, -1),
  // Starting aim is deliberately 35° off perpendicular (tipped toward the head) so the learner must square it up.
  initialAim(k) { const i = AN.scl(AN.AN.sites[k].normal, -1), head = AN.norm(AN.sub([-1, 0, 0], AN.scl(i, AN.dot([-1, 0, 0], i)))), a = 35 * Math.PI / 180; return AN.norm(AN.add(AN.scl(i, Math.cos(a)), AN.scl(head, Math.sin(a)))); },
  clockString(t) { const m0 = CONFIG.SCENARIO.clockStart.h * 60 + CONFIG.SCENARIO.clockStart.m + Math.floor(t / 60); return `${String(Math.floor(m0 / 60) % 24).padStart(2, '0')}${String(m0 % 60).padStart(2, '0')}`; },
  vitals(s) { const V0 = CONFIG.SCENARIO.vitals0, V1 = CONFIG.SCENARIO.vitalsGood, k = s.relief || 0, lerp = (a, b) => Math.round(a + (b - a) * k); return { rr: lerp(V0.rr, V1.rr), spo2: lerp(V0.spo2 - (s.decline || 0), V1.spo2), hr: lerp(V0.hr, V1.hr) }; },
};

export const ERRORS = {
  WRONG_TOOL: { title: 'Wrong item / out of sequence', coach: 'That item is not used at this step. Re-read the step instruction.', critical: false },
  WRONG_ZONE: { title: 'Item placed on the wrong area', coach: 'Gloves go on your hands; the casualty card goes to the patient record.', critical: false },
  WRONG_SIDE: { title: 'Wrong side', coach: 'Decompress the side of the injury — breath sounds are absent on the RIGHT, where the wound is.', critical: true },
  DELAY: { title: 'Treatment delayed', coach: 'Torso trauma + progressive respiratory distress after burping the seal = suspected tension pneumothorax. Decompress now — do not wait for shock or tracheal deviation.', critical: true },
  NOT_A_SITE: { title: 'Not a decompression site', coach: 'Use the 5th intercostal space at the anterior axillary line, or the 2nd intercostal space at the midclavicular line — on the injured side.', critical: false },
  NOT_PREPPED: { title: 'Insertion outside the prepped area', coach: 'Insert through the skin you just prepped.', critical: false },
  SHORT_NEEDLE: { title: 'Needle too short / too small', coach: 'Use a 10 or 14 gauge, 3.25-inch needle/catheter. A short IV catheter may never reach the pleural space.', critical: false },
  MEDIAL_TO_NIPPLE: { title: 'Medial to the nipple line', coach: 'At the anterior site stay at or lateral to the nipple line — medial placement risks the heart and great vessels.', critical: true },
  TOWARD_HEART: { title: 'Needle directed toward the heart', coach: 'Insert perpendicular to the chest wall, never angled medially toward the heart.', critical: true },
  SHARPS: { title: 'Needle not placed in sharps', coach: 'The needle goes directly into the sharps container — never set it down.', critical: false },
  NOT_SECURED: { title: 'Catheter hub not secured', coach: 'Tape the catheter hub to the chest wall so it cannot kink or dislodge.', critical: false },
  MISREAD: { title: 'Reassessment decision incorrect', coach: 'Improved distress, a hiss of air, rising SpO2 = success: leave the catheter, monitor, repeat with a new needle if distress returns.', critical: false },
  DOC_ERROR: { title: 'Documentation does not match the procedure', coach: 'Record the side, site, needle and time you actually used on the TCCC Casualty Card.', critical: false },
};

const svg = (b) => `<svg viewBox="0 0 48 48" aria-hidden="true">${b}</svg>`;
const ndl = (c) => svg(`<rect x="21" y="4" width="6" height="12" rx="2" fill="#dfe7ea" stroke="#7a8a91"/><rect x="20" y="15" width="8" height="7" rx="2" fill="${c}"/><path d="M24 22v22" stroke="#b9c2c7" stroke-width="2.4"/><path d="M24 22v20" stroke="#eef3f5" stroke-width="4" opacity=".55"/>`);
export const TOOLS = [
  { id: 'gloves', label: 'Gloves', consumable: 'glovesOn', icon: svg('<path d="M15 44V25l-5-9a3 3 0 0 1 5-3l4 7V8a3 3 0 0 1 6 0v11V6a3 3 0 0 1 6 0v13V9a3 3 0 0 1 6 0v19c0 9-5 16-12 16z" fill="#5b8fe0" stroke="#1d3b6b" stroke-width="1.5"/>') },
  { id: 'steth', label: 'Stethoscope', consumable: null, icon: svg('<path d="M12 6v12a8 8 0 0 0 16 0V6" fill="none" stroke="#2b2d31" stroke-width="3"/><path d="M20 26v6a8 8 0 0 0 16 0v-4" fill="none" stroke="#2b2d31" stroke-width="3"/><circle cx="36" cy="25" r="5" fill="#b9c2c7" stroke="#2b2d31" stroke-width="2"/>') },
  { id: 'alcohol', label: 'Alcohol pad', consumable: 'prepped', icon: svg('<rect x="8" y="10" width="32" height="28" rx="3" fill="#f2efe6" stroke="#8a8676" stroke-width="1.5"/><path d="M14 20h20M14 26h14" stroke="#c0392b" stroke-width="3"/>') },
  { id: 'n14', label: CONFIG.NEEDLES.n14.label, consumable: 'needleOn', icon: ndl('#e07a2a') },
  { id: 'n10', label: CONFIG.NEEDLES.n10.label, consumable: 'needleOn', icon: ndl('#6b6f45') },
  { id: 'iv18', label: CONFIG.NEEDLES.iv18.label, consumable: 'needleOn', distractor: true, icon: svg('<rect x="21" y="8" width="6" height="12" rx="2" fill="#dfe7ea" stroke="#7a8a91"/><rect x="20" y="19" width="8" height="7" rx="2" fill="#3aa35a"/><path d="M24 26v10" stroke="#b9c2c7" stroke-width="2.4"/>') },
  { id: 'tape', label: 'Tape', consumable: 'secured', icon: svg('<circle cx="24" cy="24" r="15" fill="#e8e4d8" stroke="#8a8676" stroke-width="2"/><circle cx="24" cy="24" r="7" fill="#fff" stroke="#8a8676" stroke-width="2"/>') },
  { id: 'dd1380', label: 'TCCC card (DD 1380)', consumable: 'documented', icon: svg('<rect x="10" y="5" width="28" height="38" rx="2" fill="#f2efe6" stroke="#8a8676" stroke-width="1.5"/><rect x="10" y="5" width="28" height="7" fill="#c0392b"/><path d="M15 18h18M15 24h18M15 30h12" stroke="#8a8676" stroke-width="2"/>') },
];

const ref = (n, extra) => `TCCC 17-02 / skill sheet step ${n}${extra ? ' — ' + extra : ''}`;
export const STEPS = [
  {
    id: 'S1', title: 'Take BSI precautions', camera: 'full', tools: ['gloves'], zoneCue: ['hands'],
    instruction: 'Drag the GLOVES onto YOUR HANDS.', ref: 'TCCC skill sheet — BSI', stateChanges: ['glovesOn = true'],
    onDrop: (ev, s, tol, A, tool) => (ev.target === 'hands' ? { ok: true } : ev.target === 'record' ? { error: 'WRONG_ZONE' } : null),
    apply(s) { s.glovesOn = true; },
    remediation: { title: 'Gloves first', desc: 'Body substance isolation before any contact with the casualty or the wound.', hints: ['Drop the gloves on the YOUR HANDS tile at the left.'] },
  },
  {
    id: 'S2', title: 'Burp the chest seal', camera: 'chest', handle: 'sealTab',
    instruction: 'Distress is increasing. Grab the chest seal TAB and lift the edge to let trapped air out, then release.', ref: ref(1, 'burp or remove the chest seal first'), stateChanges: ['sealPeel', 'sealBurped = true'],
    onHandleEnd: (ev, s) => (s.sealPeel >= CONFIG.SEAL_PEEL ? { ok: true } : { neutral: 'Seal edge not lifted.', coach: 'Peel the tab back farther so air can escape, then let the seal lie back down.' }),
    apply(s) { s.sealBurped = true; s.sealPeel = 0; },
    remediation: { title: 'Burp the seal', desc: 'An occlusive seal can trap air. For increasing distress, burp or remove the seal first; if distress persists, decompress.', hints: ['Drag the red tab up and away from the wound.'] },
  },
  {
    id: 'S3', title: 'Assess for tension pneumothorax', camera: 'chest', tools: ['steth'],
    instruction: 'Drag the STETHOSCOPE onto the chest and assess.', ref: ref(2, 'indications'), stateChanges: ['assessed = side decision'],
    onDrop: (ev, s, tol, A) => ((ev.target === 'body' && ev.part === 'torso') || ev.px(A.AN.nipple) <= tol.snapPx * 1.5 ? { panel: 'assess' } : ev.target === 'body' ? { neutral: 'Listen over the chest.', coach: 'Place the stethoscope on the chest wall.' } : null),
    onDecision: (c) => (c === 'ndcR' ? { ok: true } : c === 'ndcL' ? { error: 'WRONG_SIDE' } : { error: 'DELAY' }),
    apply(s) { s.assessed = 'R'; },
    remediation: { title: 'Torso trauma + progressive distress', desc: 'With torso trauma, progressive respiratory distress, absent breath sounds on one side or SpO2 < 90% after burping the seal → suspect tension pneumothorax and decompress the INJURED side now.', hints: ['Which side has the wound and absent breath sounds?', 'Shock and tracheal deviation are late — do not wait for them.'] },
  },
  {
    id: 'S4', title: 'Locate and prep a site', camera: 'chest', tools: ['alcohol'],
    instruction: 'Choose a decompression site on the injured side and drag the ALCOHOL PAD onto it.', ref: ref(3, '5th ICS AAL or 2nd ICS MCL'), stateChanges: ['site = lat|ant', 'prepPos', 'prepped = true'],
    onDrop(ev, s, tol) {
      const cand = Object.entries(A.AN.sites).map(([k, st]) => ({ k, st, d: ev.point ? dist(ev.point, st.pos) : Infinity, p: ev.px(st.pos) })).filter((c) => c.d <= tol.prepRadiusM || c.p <= tol.snapPx).sort((a, b) => a.p - b.p)[0];
      if (cand) return { ok: true, set: { site: cand.k, prepPos: cand.st.pos }, snapCm: Number.isFinite(cand.d) ? cand.d * 100 : null };
      if (ev.target !== 'body') return null;
      if (!onRightChest(ev.point)) return { error: 'WRONG_SIDE' };
      return { error: 'NOT_A_SITE' };
    },
    apply(s, A, res) { s.site = res?.set ? res.set.site : 'lat'; s.prepPos = res?.set ? res.set.prepPos : A.sitePos(s.site); s.prepped = true; },
    remediation: { title: 'Two accepted sites', desc: 'Lateral: 5th intercostal space, anterior axillary line. Anterior: 2nd intercostal space, midclavicular line — never medial to the nipple line. Always on the injured side.', hints: ['Lateral site: in line with the front of the armpit, at about nipple level.', 'Anterior site: two finger-widths below the collarbone, in line with the nipple.'] },
  },
  {
    id: 'S5', title: 'Select the needle and place it', camera: 'site', tools: ['n14', 'n10', 'iv18'],
    instruction: 'Pick a decompression needle/catheter and drag it onto the prepped site, just over the top of the lower rib.', ref: ref(4, '10 or 14 G, 3.25 in'), stateChanges: ['device', 'seatPos', 'needleOn = true'],
    onDrop(ev, s, tol, A, tool) {
      if (!CONFIG.NEEDLES[tool].ok && (ev.target === 'body' || ev.px(s.prepPos) <= tol.snapPx)) return { error: 'SHORT_NEEDLE' };
      if (ev.point && s.site === 'ant' && medialToNipple(ev.point, CONFIG.MEDIAL_MARGIN_M)) return { error: 'MEDIAL_TO_NIPPLE' }; // clearly medial: safety gate
      const d = ev.point ? dist(ev.point, s.prepPos) : Infinity;
      if (d <= tol.siteRadiusM || ev.px(s.prepPos) <= tol.snapPx) return { ok: true, set: { device: tool, seatPos: s.prepPos }, snapCm: Number.isFinite(d) ? d * 100 : null };
      if (ev.target !== 'body') return null;
      if (!onRightChest(ev.point)) return { error: 'WRONG_SIDE' };
      return { error: 'NOT_PREPPED' };
    },
    apply(s, A, res) { s.device = res?.set ? res.set.device : 'n14'; s.seatPos = res?.set ? res.set.seatPos : A.sitePos(s.site); s.needleOn = true; s.aimDir = A.initialAim(s.site); },
    remediation: { title: '3.25 inches, over the rib', desc: 'Use a 10 or 14 gauge, 3.25-inch needle/catheter. Enter just over the TOP of the lower rib — the intercostal vessels and nerve run under each rib.', hints: ['Short IV catheters may not reach the pleural space.', 'Drop it in the center of the prepped spot.'] },
  },
  {
    id: 'S6', title: 'Aim 90° to the chest wall', camera: 'aim', handle: 'needleTop',
    instruction: 'Drag the back of the NEEDLE to stand it perpendicular to the chest wall (not to the ground).', ref: ref(5, 'perpendicular to the chest wall'), stateChanges: ['aimDir', 'aimed = true'],
    onHandleEnd(ev, s, tol, A) {
      const n = A.AN.sites[s.site].normal, tilt = medialTiltDeg(s.aimDir, n), err = perpErrDeg(s.aimDir, n);
      if (tilt > tol.heartTiltDeg) return { error: 'TOWARD_HEART' };
      return err <= tol.perpDeg ? { ok: true, set: { aimDir: A.inward(s.site) } } : { neutral: 'Not perpendicular.', coach: `Off by ${err.toFixed(0)}°. Square the needle to the curve of the chest wall here — not to the ground.` };
    },
    apply(s, A, res) { s.aimDir = res?.set?.aimDir || A.inward(s.site); s.aimed = true; },
    remediation: { title: 'Square to the chest wall', desc: 'The needle goes in at 90° to the chest wall at the site. At the lateral site the chest curves, so "straight down" is wrong. Never angle toward the heart.', hints: ['Stand the needle up like a fence post on the skin.', 'At the lateral site it leans outward with the curve of the ribs.'] },
  },
  {
    id: 'S7', title: 'Insert to the hub', camera: 'aim', handle: 'needleHub',
    instruction: 'Push the NEEDLE HUB straight in along the needle until the hub reaches the skin.', ref: ref(6, 'advance all the way to the hub'), stateChanges: ['depth → 1', 'decompressed (hiss)'],
    onHandleEnd: (ev, s) => (s.depth >= CONFIG.HUB_ACCEPT ? { ok: true } : { neutral: 'Not to the hub.', coach: s.depth >= CONFIG.HISS_DEPTH ? 'You hear air — keep advancing all the way to the hub.' : 'Keep pushing along the needle axis until the hub touches the skin.' }),
    apply(s) { s.depth = 1; s.decompressed = true; },
    remediation: { title: 'All the way in', desc: 'Advance the needle/catheter unit all the way to the hub. A short insertion may never reach the pleural space through a muscular chest wall.', hints: ['Drag the hub toward the chest along the needle line.'] },
  },
  {
    id: 'S8', title: 'Hold 5–10 seconds', camera: 'aim', hold: 'hold',
    instruction: `PRESS AND HOLD to keep the unit in place for ${CONFIG.HOLD_MIN_S}–${CONFIG.HOLD_MAX_S} seconds, then release.`, ref: ref(7, 'hold 5–10 s before removing the needle'), stateChanges: ['holdT', 'held = true'],
    onHoldEnd: (ev, s) => (s.holdT >= CONFIG.HOLD_MIN_S ? { ok: true } : { neutral: 'Released early.', coach: `Held ${s.holdT.toFixed(1)} s — hold at least ${CONFIG.HOLD_MIN_S} s so the pleural space can decompress.` }),
    apply(s) { s.held = true; s.holdT = Math.max(s.holdT, CONFIG.HOLD_MIN_S); s.pressing = false; },
    remediation: { title: 'Five to ten seconds', desc: 'Hold the unit in place 5–10 seconds to allow decompression before withdrawing the needle.', hints: ['Count it out — the meter fills to the green band.'] },
  },
  {
    id: 'S9', title: 'Remove the needle, leave the catheter', camera: 'aim', handle: 'needleCap',
    instruction: 'Hold the catheter hub and PULL the needle straight out. The catheter stays in the chest.', ref: ref(8, 'remove needle, leave catheter'), stateChanges: ['needlePull', 'needleOut = true'],
    onHandleEnd: (ev, s) => (s.needlePull >= CONFIG.PULL_OUT ? { ok: true } : { neutral: 'Needle still in the catheter.', coach: 'Pull the needle all the way out along its axis.' }),
    apply(s) { s.needlePull = CONFIG.PULL_OUT; s.needleOut = true; },
    remediation: { title: 'Needle out, catheter in', desc: 'Withdraw only the needle; the catheter stays to keep the pleural space vented.', hints: ['Drag the clear needle cap away from the chest.'] },
  },
  {
    id: 'S10', title: 'Dispose of the needle', camera: 'sharps', handle: 'needleCarry',
    instruction: 'Drag the NEEDLE straight into the SHARPS container.', ref: 'Sharps safety', stateChanges: ['needleDisposed = true'],
    onHandleEnd: (ev) => (ev.overSharps ? { ok: true } : { error: 'SHARPS' }),
    apply(s) { s.needleDisposed = true; s.needlePos = null; },
    remediation: { title: 'Straight to sharps', desc: 'The needle is a contaminated sharp. It goes directly into the sharps container.', hints: ['Red box beside the casualty’s head.'] },
  },
  {
    id: 'S11', title: 'Secure the catheter hub', camera: 'aim', tools: ['tape'],
    instruction: 'Drag the TAPE onto the catheter hub to secure it to the chest wall.', ref: ref(9, 'secure the hub'), stateChanges: ['secured = true'],
    onDrop: (ev, s, tol) => (ev.dHub != null && ev.dHub <= tol.snapPx ? { ok: true } : ev.target === 'body' ? { neutral: 'Not on the hub.', coach: 'Drop the tape right on the colored catheter hub.' } : null),
    apply(s) { s.secured = true; },
    remediation: { title: 'Tape the hub', desc: 'Secure the catheter hub so it cannot kink, dislodge or be pulled out during movement.', hints: ['Drop the tape right on the colored hub.'] },
  },
  {
    id: 'S12', title: 'Reassess', camera: 'chest', tools: ['steth'],
    instruction: 'Drag the STETHOSCOPE onto the chest and reassess the casualty.', ref: ref(10, 'success criteria / repeat rules'), stateChanges: ['reassessed = true'],
    onDrop: (ev, s, tol, A) => ((ev.target === 'body' && ev.part === 'torso') || ev.px(A.AN.nipple) <= tol.snapPx * 1.5 ? { panel: 'reassess' } : ev.target === 'body' ? { neutral: 'Listen over the chest.', coach: 'Place the stethoscope on the chest wall.' } : null),
    onDecision: (c) => (c === 'monitor' ? { ok: true } : { error: 'MISREAD' }),
    apply(s) { s.reassessed = true; },
    remediation: { title: 'Did it work?', desc: 'Success = any of: improved respiratory distress, a hiss of escaping air, SpO2 rising to ≥ 90% (may take minutes). Leave the catheter, keep reassessing; if distress returns, repeat NDC with a new needle.', hints: ['If the first NDC fails: second NDC on the same side, at the other site, new needle.'] },
  },
  {
    id: 'S13', title: 'Document', camera: 'chest', tools: ['dd1380'], zoneCue: ['record'],
    instruction: 'Drag the TCCC CARD (DD 1380) to the PATIENT RECORD and complete the entry.', ref: ref(11, 'TCCC Casualty Card'), stateChanges: ['documented = time'],
    onDrop: (ev) => (ev.target === 'record' ? { panel: 'form' } : ev.target === 'hands' ? { error: 'WRONG_ZONE' } : null),
    onForm: (f, s) => (f.side === 'R' && f.site === s.site && f.needle === s.device ? { ok: true } : { error: 'DOC_ERROR' }),
    apply(s, A) { s.documented = A.clockString(s.simTime); },
    remediation: { title: 'Side, site, needle, time', desc: 'Record the intervention on the TCCC Casualty Card: needle decompression, side and site, device, and time.', hints: ['You treated the right chest — record the site and needle you actually used.'] },
  },
];

export const OBJECTIVES = [
  { text: 'Recognize suspected tension pneumothorax and act on the injured side without delay', steps: ['S2', 'S3'] },
  { text: 'Locate a TCCC decompression site and prep it', steps: ['S4'] },
  { text: 'Insert a 10/14 G × 3.25 in needle/catheter perpendicular to the chest wall, over the top of the lower rib, to the hub', steps: ['S5', 'S6', 'S7'] },
  { text: 'Hold 5–10 s, remove the needle, leave and secure the catheter; dispose of the sharp', steps: ['S8', 'S9', 'S10', 'S11'] },
  { text: 'Reassess for success and document on the TCCC Casualty Card', steps: ['S12', 'S13'] },
];

export const QUESTION_BANK = [
  { id: 'Q01', step: 'S1', q: 'You reach a casualty with a chest wound and worsening breathing. What comes before you touch the casualty or the wound?', c: ['Don gloves (BSI)', 'Remove the chest seal', 'Count the respiratory rate', 'Position the casualty sitting up'], a: 0, why: 'BSI precautions come before any contact with blood or body fluids.' },
  { id: 'Q02', step: 'S2', q: 'A casualty with a vented chest seal develops increasing respiratory distress. What is your FIRST action?', c: ['Burp or remove the chest seal', 'Needle decompress immediately without touching the seal', 'Apply a second seal on top', 'Sit the casualty up and wait'], a: 0, why: 'An occlusive seal can trap air. Burp or remove it first; decompress if distress persists.' },
  { id: 'Q03', step: 'S2', q: 'Why does burping the chest seal sometimes relieve distress?', c: ['It lets air trapped in the pleural space escape through the wound', 'It reduces bleeding into the chest', 'It lowers the heart rate directly', 'It improves seal adhesion'], a: 0, why: 'Air accumulating under an occlusive seal can create a tension pneumothorax; burping vents it.' },
  { id: 'Q04', step: 'S3', q: 'Which casualty meets TCCC criteria for suspected tension pneumothorax?', c: ['Torso gunshot wound with progressive respiratory distress', 'Thigh amputation with heavy bleeding', 'Head injury with vomiting', 'Ankle fracture with pain'], a: 0, why: 'Significant torso trauma plus progressive respiratory distress (or absent breath sounds, SpO2 < 90%, shock) = suspect tension pneumothorax.' },
  { id: 'Q05', step: 'S3', q: 'True or False: tracheal deviation should be present before you perform a needle decompression.', c: ['True', 'False'], a: 1, why: 'False. Tracheal deviation is a late, unreliable sign. TCCC treats on mechanism plus respiratory distress.' },
  { id: 'Q06', step: 'S3', q: 'The wound and absent breath sounds are on the RIGHT. Where do you decompress first?', c: ['Right chest', 'Left chest', 'Both sides at once', 'Neither — wait for shock'], a: 0, why: 'Decompress the side of the injury. Consider the opposite side only if mechanism and findings support it.' },
  { id: 'Q07', step: 'S3', q: 'Torso trauma casualty goes into traumatic cardiac arrest before reaching care. Per TCCC, what about chest decompression?', c: ['Decompress both sides of the chest before stopping treatment', 'Decompress only the injured side', 'Decompression is not indicated in arrest', 'Wait for an AED rhythm check'], a: 0, why: 'In traumatic arrest with torso or blast trauma, decompress both sides before ceasing care.' },
  { id: 'Q08', step: 'S4', q: 'What is the LATERAL needle decompression site?', c: ['5th intercostal space, anterior axillary line', '2nd intercostal space, anterior axillary line', '5th intercostal space, midclavicular line', '8th intercostal space, posterior axillary line'], a: 0, why: 'Lateral site: 5th ICS at the anterior axillary line.' },
  { id: 'Q09', step: 'S4', q: 'At the ANTERIOR site (2nd ICS, midclavicular line), which placement must you avoid?', c: ['Medial to the nipple line', 'Lateral to the nipple line', 'Above the 3rd rib', 'On the injured side'], a: 0, why: 'Never insert medial to the nipple line — it risks the heart and great vessels.' },
  { id: 'Q10', step: 'S5', q: 'Which device is appropriate for needle chest decompression?', c: ['10 or 14 gauge, 3.25-inch needle/catheter', '18 gauge, 1.25-inch IV catheter', '22 gauge, 1-inch needle', '14 gauge, 1.25-inch IV catheter'], a: 0, why: 'TCCC: 10 or 14 gauge, 3.25-inch needle/catheter. Short catheters may not reach the pleural space.' },
  { id: 'Q11', step: 'S5', q: 'Where do you enter relative to the ribs, and why?', c: ['Just over the top of the lower rib — the vessels and nerve run under each rib', 'Just under the upper rib — it is softer', 'Directly through the rib', 'Anywhere in the space'], a: 0, why: 'The intercostal neurovascular bundle runs along the underside of each rib; enter over the top of the lower rib.' },
  { id: 'Q12', step: 'S6', q: 'At what angle is the needle inserted?', c: ['90° to the chest wall', '90° to the ground', '45° toward the head', '45° toward the heart'], a: 0, why: 'Perpendicular to the chest wall at the site — on the lateral chest that is not perpendicular to the ground.' },
  { id: 'Q13', step: 'S6', q: 'Which needle direction is a safety-critical error?', c: ['Angled medially toward the heart', 'Perpendicular to the chest wall', 'Over the top of the lower rib', 'On the injured side'], a: 0, why: 'Never direct the needle toward the heart.' },
  { id: 'Q14', step: 'S7', q: 'How far do you insert the needle/catheter unit?', c: ['All the way to the hub', 'Until you hear air, then stop immediately', 'One inch', 'Until the casualty coughs'], a: 0, why: 'Advance all the way to the hub; stopping at the first hiss may leave the catheter too shallow to stay in the pleural space.' },
  { id: 'Q15', step: 'S8', q: 'After inserting to the hub, how long do you hold the unit before removing the needle?', c: ['5–10 seconds', 'Remove it immediately', '1 minute', 'Until SpO2 reaches 100%'], a: 0, why: 'Hold 5–10 seconds to allow decompression, then remove the needle.' },
  { id: 'Q16', step: 'S9', q: 'What happens to the needle and the catheter?', c: ['Remove the needle, leave the catheter in place', 'Remove both', 'Leave both in place', 'Remove the catheter, leave the needle'], a: 0, why: 'The catheter stays to keep the chest vented; the needle is withdrawn.' },
  { id: 'Q17', step: 'S10', q: 'Where does the withdrawn needle go?', c: ['Directly into a sharps container', 'On the casualty’s chest until later', 'Back into its package', 'On the ground beside you'], a: 0, why: 'Contaminated sharps go straight into a sharps container.' },
  { id: 'Q18', step: 'S11', q: 'Why secure the catheter hub to the chest wall?', c: ['So it cannot kink, dislodge or be pulled out during movement', 'To stop bleeding', 'To seal the chest airtight', 'It is optional decoration'], a: 0, why: 'A dislodged or kinked catheter stops venting.' },
  { id: 'Q19', step: 'S12', q: 'Which finding indicates a successful needle decompression?', c: ['Improved respiratory distress and a hiss of air', 'The casualty reports pain at the site', 'Heart rate rises', 'Breath sounds remain absent and distress worsens'], a: 0, why: 'Success = any of: improved distress, hiss of air, SpO2 rising to ≥ 90%, or return of consciousness/radial pulse in arrest.' },
  { id: 'Q20', step: 'S12', q: 'Your first NDC does not relieve distress. What is next?', c: ['Second NDC on the same side at the other site, with a new needle', 'Repeat at the same hole with the same needle', 'Decompress the opposite side only', 'Stop — NDC has failed'], a: 0, why: 'If the first NDC fails, perform a second NDC on the same side at the alternate site with a new needle/catheter.' },
  { id: 'Q21', step: 'S12', q: 'The first NDC worked, but distress returns 15 minutes later. What do you do?', c: ['Repeat NDC at the same site with a new needle and keep reassessing', 'Remove the catheter', 'Wait for shock', 'Decompress the left side'], a: 0, why: 'Recurrence after initial success: repeat NDC with a new needle/catheter and keep reassessing.' },
  { id: 'Q22', step: 'S13', q: 'What do you record after a needle decompression?', c: ['On the TCCC Casualty Card: NDC, side and site, device, and time', 'Nothing until the casualty reaches care', 'Only the time of injury', 'Only the vital signs'], a: 0, why: 'Document the intervention (side, site, device, time) on the DD Form 1380.' },
];
