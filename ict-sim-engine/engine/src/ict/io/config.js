// config.js — CONFIG, MODES, ERRORS, TOOLS, STEPS, QUESTION_BANK for ICT 081-000-0238 Place an Intraosseous Device (3D demo).
// Validators are pure: (ev, s, tol, A, tool) → {ok,set}|{progress,set}|{error}|{coach,neutral}|{panel}|null.
import * as AN from './anatomy.js';
const { siteWorld, handPos, HAND_REST_ON, TARGET_DIR, angleDeg, dist } = AN;

export const DEG = Math.PI / 180;
const TAU = Math.PI * 2;

export const CONFIG = {
  VERSION: '0.9.0-demo',
  TASK: {
    // Title exactly as in the ICTL 68W SL1 (08 Apr 2026). The method simulated (powered driver, proximal humerus) is in the short label and scope.
    title: 'Place an Intraosseous Device',
    number: '081-000-0238',
    refs: [
      { text: 'ICTL 68W SL1 (08 Apr 2026) — Task 081-000-0238, Place an Intraosseous Device; ICT task outline (Mar 2026).' },
      // D14 0238-2 / 0238-5: humerus steps cite the CMC Module 10 Skill Instructions and checklist; no manufacturer IFU is registered.
      { text: 'TCCC-CMC Module 10 Shock Recognition and Management, Skill Instructions — EZ-IO (Humerus) Intraosseous (IO) Device Instruction (#TCCC-CMC-09-01, 09 FEB 22).' },
      { text: 'TCCC-CMC Skills Assessment Checklist, Module 10 — EZ-IO (Humerus) Intraosseous (IO) Device (#TCCC-CMC-12-01, MAR 2022).' },
    ],
  },
  SCENARIO: { clockStart: { h: 9, m: 40 }, side: 'R proximal humerus', patient: 'Adult, unresponsive, no peripheral IV access' },
  DRILL: { cortexMinMm: 5, cortexMaxMm: 8, rateCortexMmS: 3.2, ratePostMmS: 8 },
  STYLET_TURNS: 1.0, PULL_OFF_M: 0.03, FLUSH_ML: 10, FLUSH_ACCEPT_ML: 8, PLUNGER_TRAVEL_M: 0.055,
  NEEDLES: { drv15: { mm: 15, color: 0xe07aa0, label: '15 mm (pink)' }, drv25: { mm: 25, color: 0x3b7bd4, label: '25 mm (blue)' }, drv45: { mm: 45, color: 0xe8c32a, label: '45 mm (yellow)' } },
  CORRECT_NEEDLE: 'drv45',
  QUIZ: { perAttempt: 10, passPct: 100 },
  MODES: {
    evaluation: {
      id: 'evaluation', label: 'Evaluation', blurb: 'Default. No hints, standard tolerances, timer on, safety-critical errors = immediate NO-GO.',
      hints: false, coaching: false, showDistractors: true, showTimer: true, criticalFail: true, showTargets: false, retryOverdrill: false,
      tol: { siteRadiusM: 0.035, cleanRadiusM: 0.05, armTolM: 0.07, aimDeg: 20, overTolMm: 5, hitPx: 46, snapPx: 70 },
    },
    instructional: {
      id: 'instructional', label: 'Instructional', blurb: 'Guided. Hints, coaching, 3D aim guide, wider tolerances, overdrill resets instead of failing.',
      hints: true, coaching: true, showDistractors: false, showTimer: false, criticalFail: false, showTargets: true, retryOverdrill: true,
      tol: { siteRadiusM: 0.05, cleanRadiusM: 0.07, armTolM: 0.1, aimDeg: 30, overTolMm: 10, hitPx: 60, snapPx: 100 },
    },
  },
};

export const A = {
  ...AN,
  sitePos: () => siteWorld(1),
  handErr: (p) => dist(handPos(p), HAND_REST_ON),
  aimErrDeg: (dir) => angleDeg(dir, TARGET_DIR),
  inMedullary: (s) => s.depthMm >= s.cortexMm,
  clockString(t) {
    const m0 = CONFIG.SCENARIO.clockStart.h * 60 + CONFIG.SCENARIO.clockStart.m + Math.floor(t / 60);
    return `${String(Math.floor(m0 / 60) % 24).padStart(2, '0')}${String(m0 % 60).padStart(2, '0')}`;
  },
};

export const ERRORS = {
  WRONG_TOOL: { title: 'Wrong item / out of sequence', coach: 'That item is not used at this step. Re-read the step instruction.', critical: false },
  WRONG_ZONE: { title: 'PPE placed on the wrong area', coach: 'Gloves go on your hands; eye protection goes over your eyes.', critical: false },
  ARM_POSITION: { title: 'Arm not positioned', coach: 'Place the hand on the umbilicus with the elbow at the side — this internally rotates the humerus.', critical: false },
  WRONG_SITE: { title: 'Not the humeral insertion site', coach: 'Palpate the greater tubercle, then the surgical neck below it; the insertion site is 1 cm above the surgical neck.', critical: false },
  NOT_CLEANED: { title: 'Insertion point outside the cleaned area', coach: 'Insert only through skin you have just cleaned.', critical: false },
  WRONG_NEEDLE: { title: 'Wrong needle set for this site', coach: 'Adult proximal humerus: 45 mm (yellow) needle set.', critical: false },
  OVERDRILL: { title: 'Drilled past loss of resistance', coach: 'Stop the moment you feel the “give” — continued drilling risks the posterior cortex and a misplaced needle.', critical: true },
  SHARPS: { title: 'Stylet not placed in sharps', coach: 'Put the stylet straight into the sharps container — never set it down.', critical: false },
  AIR_LINE: { title: 'Unprimed extension set connected', coach: 'Prime the extension set before connecting so no air is pushed into the patient.', critical: false },
  MISREAD: { title: 'Site assessment incorrect', coach: 'Firm, non-swollen site, stable hub and a free-flowing flush = patent IO, no infiltration.', critical: false },
  DOC_ERROR: { title: 'Documentation does not match the procedure', coach: 'Record the actual site and needle size you used.', critical: false },
};

const svg = (b) => `<svg viewBox="0 0 48 48" aria-hidden="true">${b}</svg>`;
const drv = (c) => svg(`<rect x="9" y="8" width="20" height="24" rx="5" fill="#2b2d31"/><rect x="13" y="30" width="11" height="13" rx="3" fill="#3a3d42"/><rect x="29" y="15" width="8" height="8" rx="2" fill="#2b2d31"/><rect x="37" y="17" width="5" height="4" fill="${c}"/><path d="M42 19h5" stroke="#ccc" stroke-width="1.6"/>`);
export const TOOLS = [
  { id: 'gloves', label: 'Gloves', consumable: 'glovesOn', icon: svg('<path d="M15 44V25l-5-9a3 3 0 0 1 5-3l4 7V8a3 3 0 0 1 6 0v11V6a3 3 0 0 1 6 0v13V9a3 3 0 0 1 6 0v21c0 8-5 14-12 14z" fill="#5b8fe0" stroke="#1d3b6e" stroke-width="2" stroke-linejoin="round"/>') },
  { id: 'eyepro', label: 'Eye protection', consumable: 'eyeProOn', icon: svg('<path d="M4 18h40v6c0 8-6 12-11 12s-7-5-9-5-4 5-9 5S4 32 4 24z" fill="#9ec3d6" fill-opacity=".7" stroke="#2c4a58" stroke-width="2.5"/><path d="M24 22v5" stroke="#2c4a58" stroke-width="2.5"/>') },
  { id: 'alcohol', label: 'Alcohol pad', consumable: 'siteCleaned', icon: svg('<rect x="8" y="10" width="32" height="28" rx="3" fill="#f2efe6" stroke="#8a8676" stroke-width="2"/><path d="M12 14l24 20" stroke="#c9302c" stroke-width="2"/><text x="24" y="28" font-size="9" text-anchor="middle" font-family="monospace" fill="#3a3a33">ALC</text>') },
  { id: 'drv15', label: 'Driver + 15 mm', consumable: 'needle', icon: drv('#e07aa0') },
  { id: 'drv25', label: 'Driver + 25 mm', consumable: 'needle', icon: drv('#3b7bd4') },
  { id: 'drv45', label: 'Driver + 45 mm', consumable: 'needle', icon: drv('#e8c32a') },
  { id: 'stab', label: 'Stabilizer dressing', consumable: 'dressingOn', icon: svg('<circle cx="24" cy="24" r="17" fill="#e9f1f7" stroke="#5c7d93" stroke-width="2.5"/><circle cx="24" cy="24" r="5" fill="#2f3a42"/>') },
  { id: 'extP', label: 'Ext. set — PRIMED', consumable: 'extOn', icon: svg('<path d="M8 38c10-2 6-26 20-26h10" fill="none" stroke="#7fd3ea" stroke-width="5" stroke-linecap="round"/><rect x="36" y="8" width="8" height="8" rx="1" fill="#eaeaea"/><circle cx="9" cy="38" r="4" fill="#e8c32a"/>') },
  { id: 'extU', label: 'Ext. set — NOT primed', consumable: 'extOn', icon: svg('<path d="M8 38c10-2 6-26 20-26h10" fill="none" stroke="#d9d9d9" stroke-width="5" stroke-linecap="round" stroke-dasharray="4 3"/><rect x="36" y="8" width="8" height="8" rx="1" fill="#eaeaea"/><circle cx="9" cy="38" r="4" fill="#e8c32a"/>') },
  { id: 'syringe', label: '10 mL NS syringe', consumable: 'flushDone', icon: svg('<rect x="6" y="19" width="28" height="10" rx="2" fill="#dff2fb" stroke="#4d6f80" stroke-width="2"/><rect x="8" y="21" width="18" height="6" fill="#7fc7e8"/><path d="M34 24h8M2 17v14M2 24h4" stroke="#4d6f80" stroke-width="2.5"/>') },
  { id: 'palpate', label: 'Palpate / assess', consumable: null, icon: svg('<path d="M14 44V22a4 4 0 0 1 8 0v6V14a4 4 0 0 1 8 0v30" fill="#5b8fe0" stroke="#1d3b6e" stroke-width="2" stroke-linejoin="round"/>') },
  { id: 'sf600', label: 'SF 600', consumable: 'documented', icon: svg('<rect x="10" y="5" width="28" height="38" rx="2" fill="#f2efe6" stroke="#8a8676" stroke-width="2"/><path d="M15 13h18M15 19h18M15 25h12M15 31h16" stroke="#7a7666" stroke-width="2"/><text x="24" y="41" font-size="7" text-anchor="middle" font-family="monospace" fill="#3a3a33">SF600</text>') },
];

// Step citation. `n` was the step number of the retired 2D ICT-VS module; it is kept in the calls for traceability but not
// printed, because no verified mapping to the 081-000-0238 outline / CMC Module 10 step numbers exists yet (D4).
// Source per D14 0238-2: CMC Module 10 Skill Instructions (#TCCC-CMC-09-01) and checklist (#TCCC-CMC-12-01), EZ-IO (Humerus).
const ref = (n, extra) => `081-000-0238 outline (Mar 2026) / CMC Mod 10 Skill Instructions + checklist, EZ-IO (Humerus)${extra ? ' · ' + extra : ''}`;
export const STEPS = [
  {
    id: 'S1', title: 'Don BSI', camera: 'full', tools: ['gloves', 'eyepro'],
    instruction: 'Drag GLOVES onto your hands and EYE PROTECTION onto your eyes.', ref: ref(1), stateChanges: ['glovesOn', 'eyeProOn'],
    onDrop(ev, s, tol, A, tool) {
      const want = tool === 'gloves' ? 'hands' : 'eyes';
      if (ev.target === 'hands' || ev.target === 'eyes') {
        if (ev.target !== want) return { error: 'WRONG_ZONE' };
        const set = tool === 'gloves' ? { glovesOn: true } : { eyeProOn: true };
        const both = (s.glovesOn || set.glovesOn) && (s.eyeProOn || set.eyeProOn);
        return both ? { ok: true, set } : { progress: true, set, msg: tool === 'gloves' ? 'Gloves on.' : 'Eye protection on.' };
      }
      return null;
    },
    apply(s) { s.glovesOn = true; s.eyeProOn = true; },
    remediation: { title: 'Gloves AND eyes', desc: 'Drilling and flushing can spray blood and marrow. Gloves and eye protection before you touch the site.', hints: ['Two items, two zones on the left of the scene.', 'Eye protection goes on the “Your eyes” zone.'] },
  },
  {
    id: 'S2', title: 'Position the arm', camera: 'arm', handle: 'hand',
    instruction: 'Drag the casualty’s HAND onto the umbilicus, elbow at the side.', ref: ref(2, 'hand over the umbilicus, arm adducted'), stateChanges: ['armPose → 1 (internal rotation)'],
    onHandleEnd: (ev, s, tol, A) => (A.handErr(s.armPose) <= tol.armTolM ? { ok: true } : { neutral: 'Arm not in position.', coach: 'Bring the palm to rest on the belly button.' }),
    apply(s) { s.armPose = 1; s.armPositioned = true; },
    remediation: { title: 'Hand on the belly button', desc: 'Adduct the elbow and rest the hand on the umbilicus. Internal rotation brings the greater tubercle forward and moves the biceps tendon out of the path.', hints: ['Grab the hand, not the arm.', 'Let go when the palm sits on the abdomen.'] },
  },
  {
    id: 'S3', title: 'Locate & cleanse the site', camera: 'site', tools: ['alcohol'],
    instruction: 'Drag the ALCOHOL PAD onto the insertion site: the greater tubercle of the proximal humerus.', ref: ref(2, 'greater tubercle, then surgical neck; site 1 cm above the surgical neck'), stateChanges: ['siteCleaned = true', 'cleanPos = drop point'],
    onDrop(ev, s, tol, A) {
      const site = A.sitePos(), d = ev.point ? dist(ev.point, site) : Infinity, near = d <= tol.cleanRadiusM || ev.px(site) <= tol.snapPx;
      if (near) return { ok: true, set: { cleanPos: site }, snapCm: Number.isFinite(d) ? d * 100 : null };
      if (ev.target !== 'body') return null;
      return { error: 'WRONG_SITE' };
    },
    apply(s, A, res) { s.siteCleaned = true; s.cleanPos = res?.set ? res.set.cleanPos : A.sitePos(); },
    remediation: { title: 'Find the greater tubercle', desc: 'With the arm internally rotated, palpate the greater tubercle, then the surgical neck below it. The insertion site is 1 cm above the surgical neck.', hints: ['It is high on the arm, near the shoulder — not the deltoid belly.', 'Clean the spot you will drill through.'] },
  },
  {
    id: 'S4', title: 'Select needle & seat the driver', camera: 'site', tools: ['drv15', 'drv25', 'drv45'],
    instruction: 'Pick the correct needle set and drag the DRIVER onto the cleaned site. The needle passes through soft tissue to bone.', ref: ref(3, 'proper EZ-IO cartridge, typically yellow'), stateChanges: ['needle = size', 'seatPos = drop point', 'driverOn = true'],
    onDrop(ev, s, tol, A, tool) {
      const site = A.sitePos(), d = ev.point ? dist(ev.point, site) : Infinity, near = d <= tol.siteRadiusM || ev.px(site) <= tol.snapPx;
      if (!near) return ev.target === 'body' ? { error: 'WRONG_SITE' } : null;
      if (tool !== CONFIG.CORRECT_NEEDLE) return { error: 'WRONG_NEEDLE' };
      return { ok: true, set: { needle: tool, seatPos: s.cleanPos || site }, snapCm: Number.isFinite(d) ? d * 100 : null };
    },
    apply(s, A, res) { s.needle = res?.set ? res.set.needle : CONFIG.CORRECT_NEEDLE; s.seatPos = res?.set ? res.set.seatPos : A.sitePos(); s.driverOn = true; s.aimDir = [0, -1, 0]; },
    remediation: { title: '45 mm, on the cleaned tubercle', desc: 'Adult proximal humerus takes the 45 mm (yellow) needle set.', hints: ['Pink = 15, blue = 25, yellow = 45 mm.', 'Drop it on the spot you cleaned.'] },
  },
  {
    id: 'S5', title: 'Aim 45° posteromedial', camera: 'aim', handle: 'driverTop',
    instruction: 'Drag the top of the DRIVER to tilt the needle 45° to the anterior plane, tip aimed posteromedially (toward the body).', ref: ref(3, '45° to the plane of the arm'), stateChanges: ['aimDir = drag', 'aimed = true'],
    onHandleEnd: (ev, s, tol, A) => (A.aimErrDeg(s.aimDir) <= tol.aimDeg ? { ok: true, set: { aimDir: A.TARGET_DIR.slice() } } : { neutral: 'Angle not within standard.', coach: `Off by ${A.aimErrDeg(s.aimDir).toFixed(0)}°. Tip down and toward the chest, halfway between vertical and flat.` }),
    apply(s, A, res) { s.aimDir = res?.set?.aimDir || A.TARGET_DIR.slice(); s.aimed = true; },
    remediation: { title: 'Forty-five, toward the body', desc: 'Aim the needle tip 45° to the anterior plane, posteromedially — downward and toward the midline.', hints: ['Halfway between straight down and flat.', 'The driver handle leans away from the chest.'] },
  },
  {
    id: 'S6', title: 'Drill to loss of resistance', camera: 'aim', hold: 'drill',
    instruction: 'HOLD to drill with steady pressure. RELEASE the instant you feel the “give.”', ref: ref(3, 'steady pressure until the cortex is penetrated; a give or pop at depth'), stateChanges: ['depthMm advances while held', 'inserted = true'],
    onHoldEnd(ev, s, tol, A) {
      if (!A.inMedullary(s)) return { neutral: 'Still in cortex.', coach: 'No “give” yet — keep steady pressure and keep drilling.' };
      return { ok: true };
    },
    apply(s) { if (s.depthMm < s.cortexMm) s.depthMm = s.cortexMm + 1.5; s.inserted = true; s.drilling = false; },
    remediation: { title: 'Feel for the give', desc: 'Gentle, steady pressure — let the driver do the work. Stop as soon as resistance drops: you are in the medullary space.', hints: ['Watch the load meter and listen to the motor.', 'When the load drops, let go.'] },
  },
  {
    id: 'S7', title: 'Remove the driver', camera: 'site', handle: 'driverBody',
    instruction: 'Hold the hub and PULL the driver straight off the needle set.', ref: ref(4), stateChanges: ['driverOn = false'],
    onHandleEnd: (ev, s) => (s.driverPull >= CONFIG.PULL_OFF_M ? { ok: true } : { neutral: 'Driver still attached.', coach: 'Pull straight up along the needle axis, farther.' }),
    apply(s) { s.driverOn = false; s.driverPull = 0; },
    remediation: { title: 'Driver off, hub steady', desc: 'Stabilize the hub and lift the driver straight off along the needle axis.', hints: ['Drag the driver body away from the arm.'] },
  },
  {
    id: 'S8', title: 'Unscrew the stylet', camera: 'site', handle: 'stylet',
    instruction: 'Turn the STYLET cap COUNTERCLOCKWISE until it releases.', ref: ref(4, 'unscrew stylet counterclockwise'), stateChanges: ['styletTurns', 'styletFree = true'],
    onHandleEnd: (ev, s) => (s.styletTurns >= CONFIG.STYLET_TURNS ? { ok: true } : { neutral: 'Stylet still seated.', coach: s.styletTurns < 0 ? 'That is clockwise (tightening). Turn the other way.' : 'Keep turning counterclockwise.' }),
    apply(s) { s.styletTurns = CONFIG.STYLET_TURNS; s.styletFree = true; },
    remediation: { title: 'Lefty-loosey', desc: 'Hold the hub; rotate the stylet counterclockwise and lift it out.', hints: ['Circle the cap the opposite way to a clock.'] },
  },
  {
    id: 'S9', title: 'Dispose of the stylet', camera: 'sharps', handle: 'styletCarry',
    instruction: 'Drag the STYLET straight into the SHARPS container.', ref: ref(4, 'sharps'), stateChanges: ['styletDisposed = true'],
    onHandleEnd: (ev) => (ev.overSharps ? { ok: true } : { error: 'SHARPS' }),
    apply(s) { s.styletDisposed = true; },
    remediation: { title: 'Straight to sharps', desc: 'The stylet is a contaminated sharp. It goes directly into the sharps container — never down on the casualty or ground.', hints: ['Red box beside the head.'] },
  },
  {
    id: 'S10', title: 'Apply the stabilizer dressing', camera: 'site', tools: ['stab'],
    instruction: 'Drag the STABILIZER DRESSING onto the hub.', ref: ref(5), stateChanges: ['dressingOn = true'],
    onDrop: (ev, s, tol) => (ev.dHub != null && ev.dHub <= tol.snapPx ? { ok: true } : (ev.target === 'body' ? { neutral: 'Not on the hub.', coach: 'Center the dressing over the needle hub.' } : null)),
    apply(s) { s.dressingOn = true; },
    remediation: { title: 'Secure the hub', desc: 'The stabilizer keeps the hub from rocking or dislodging during movement.', hints: ['Drop it right on the yellow hub.'] },
  },
  {
    id: 'S11', title: 'Connect the extension set', camera: 'site', tools: ['extP', 'extU'],
    instruction: 'Connect a PRIMED extension set to the hub.', ref: ref(6), stateChanges: ['extOn = true'],
    onDrop(ev, s, tol, A, tool) {
      if (ev.dHub == null || ev.dHub > tol.snapPx) return ev.target === 'body' ? { neutral: 'Not on the hub.', coach: 'Connect it to the hub luer.' } : null;
      return tool === 'extP' ? { ok: true } : { error: 'AIR_LINE' };
    },
    apply(s) { s.extOn = true; },
    remediation: { title: 'Primed line only', desc: 'Prime the extension set with saline before connecting so air is not pushed into the marrow space.', hints: ['Look at the tubing colour in the kit — filled vs empty.'] },
  },
  {
    id: 'S12', title: 'Flush 10 mL saline', camera: 'port', tools: ['syringe'], handle: 'plunger',
    instruction: 'Attach the SYRINGE to the extension port, then PUSH the plunger for a rapid 10 mL flush.', ref: ref('7–8', 'aspirate, then flush'), stateChanges: ['syringeOn', 'flushMl', 'flushDone'],
    onDrop: (ev, s, tol) => (ev.dPort != null && ev.dPort <= tol.snapPx ? { progress: true, set: { syringeOn: true }, msg: 'Syringe attached — push the plunger.' } : (ev.target === 'body' ? { neutral: 'Not on the port.', coach: 'Attach it to the port at the end of the extension set.' } : null)),
    handleEnabled: (s) => s.syringeOn,
    onHandleEnd: (ev, s) => (s.flushMl >= CONFIG.FLUSH_ACCEPT_ML ? { ok: true } : { neutral: `Flush incomplete (${s.flushMl.toFixed(1)} mL).`, coach: 'Push the whole 10 mL — rapid bolus.' }),
    apply(s) { s.syringeOn = false; s.flushMl = CONFIG.FLUSH_ML; s.flushDone = true; },
    remediation: { title: 'No flush = no flow', desc: 'A rapid 10 mL saline flush clears the marrow space so fluids can run.', hints: ['Drop the syringe on the white port.', 'Then drag the plunger thumb-press all the way in.'] },
  },
  {
    id: 'S13', title: 'Assess the site', camera: 'site', tools: ['palpate'],
    instruction: 'Drag PALPATE onto the site and assess for proper placement and infiltration.', ref: ref(9), stateChanges: ['assessed = true'],
    onDrop: (ev, s, tol) => (ev.dHub != null && ev.dHub <= tol.snapPx * 1.5 ? { panel: 'assess' } : (ev.target === 'body' ? { neutral: 'Assess at the insertion site.', coach: 'Palpate around the hub.' } : null)),
    onDecision: (choice) => (choice === 'patent' ? { ok: true } : { error: 'MISREAD' }),
    apply(s) { s.assessed = true; },
    remediation: { title: 'Patent or infiltrated?', desc: 'A good IO: needle stands firm without support, flush runs freely, no swelling or firmness around the site. Swelling = infiltration → stop, remove, use another bone.', hints: ['Read every finding before deciding.'] },
  },
  {
    id: 'S14', title: 'Document', camera: 'site', tools: ['sf600'],
    instruction: 'Drag the SF 600 to the PATIENT RECORD and complete the entry.', ref: ref(10), stateChanges: ['documented = true'],
    onDrop: (ev) => (ev.target === 'record' ? { panel: 'form' } : null),
    onForm: (f, s) => (f.site === CONFIG.SCENARIO.side && f.needle === s.needle ? { ok: true } : { error: 'DOC_ERROR' }),
    apply(s, A) { s.documented = A.clockString(s.simTime); },
    remediation: { title: 'Site, size, time', desc: 'Record the insertion site, needle size and time.', hints: ['You used the right proximal humerus and a 45 mm needle.'] },
  },
];

export const OBJECTIVES = [
  { text: 'Don BSI (gloves and eye protection)', steps: ['S1'] },
  { text: 'Position the arm and identify the proximal humerus site', steps: ['S2', 'S3'] },
  { text: 'Select the correct needle and insert at 45° posteromedial to loss of resistance', steps: ['S4', 'S5', 'S6'] },
  { text: 'Remove driver and stylet; dispose of sharps immediately', steps: ['S7', 'S8', 'S9'] },
  { text: 'Secure, connect a primed line and flush', steps: ['S10', 'S11', 'S12'] },
  { text: 'Assess for infiltration and document', steps: ['S13', 'S14'] },
];

const TF = ['True', 'False'];
export const QUESTION_BANK = [
  { id: 'Q01', step: 'S1', q: 'Which BSI is required before placing an IO with a powered driver?', c: ['Gloves and eye protection', 'Gloves only', 'Gown only', 'None if the casualty is unresponsive'], a: 0, why: 'Drilling and flushing can spray blood and marrow — gloves and eye protection.' },
  { id: 'Q02', step: 'S2', q: 'How is the arm positioned for a proximal humerus IO?', c: ['Elbow adducted at the side, hand resting on the umbilicus', 'Arm abducted 90°, palm up', 'Hand behind the head', 'Arm at the side, palm up (external rotation)'], a: 0, why: 'Hand on the umbilicus internally rotates the humerus and presents the greater tubercle.' },
  { id: 'Q03', step: 'S2', q: 'Why internally rotate the humerus before insertion?', c: ['Brings the greater tubercle anterior and moves the biceps tendon out of the path', 'Reduces pain from the flush', 'Lets fluids drain by gravity', 'Required only for pediatric patients'], a: 0, why: 'Internal rotation exposes the tubercle and protects the bicipital groove.' },
  { id: 'Q04', step: 'S3', q: 'Where is the proximal humerus insertion site?', c: ['1 cm above the surgical neck, found by palpating the greater tubercle and then the surgical neck below it', 'Middle of the deltoid muscle', 'The acromion process', 'Mid-shaft of the humerus'], a: 0, why: 'CMC Module 10 Skill Instructions (EZ-IO humerus, step 05): the ideal site is 1 cm above the surgical neck; mid-shaft and acromion are wrong.' },
  { id: 'Q05', step: 'S3', q: 'Which is a contraindication to IO placement in that bone?', c: ['Fracture of the target bone', 'Hypotension', 'No peripheral IV access', 'Cardiac arrest'], a: 0, why: 'Fluid would extravasate through the fracture. The others are reasons TO use IO access.' },
  { id: 'Q06', step: 'S3', q: 'True or False: You may place an IO in a bone that had an IO attempt within the past 48 hours.', c: TF, tf: true, a: 1, why: 'False. A recent IO (within ~48 h) in the same bone is a contraindication — fluid can leak from the prior hole.' },
  { id: 'Q07', step: 'S4', q: 'Which needle set is used for an adult proximal humerus IO?', c: ['45 mm (yellow)', '25 mm (blue)', '15 mm (pink)', 'Any size — depth is set by the driver'], a: 0, why: 'The humerus has more overlying tissue; the 45 mm set is indicated for adults.' },
  { id: 'Q09', step: 'S5', q: 'At what angle is the humeral IO needle inserted?', c: ['45° to the anterior plane, aimed posteromedially', '90° — perpendicular to the skin', '15°, aimed toward the elbow', '45°, aimed toward the head'], a: 0, why: 'CMC Module 10 Skill Instructions (EZ-IO humerus, step 10): 45° to the plane of the arm.' },
  { id: 'Q10', step: 'S6', q: 'When do you stop drilling?', c: ['At the sudden loss of resistance as the needle enters the medullary space', 'When the hub touches the skin', 'After 10 seconds of drilling', 'When blood appears at the hub'], a: 0, why: 'The “give” means you are in the medullary space; continuing risks the far cortex.' },
  { id: 'Q11', step: 'S6', q: 'How much pressure do you apply while drilling?', c: ['Gentle, steady pressure — let the driver do the work', 'Maximum force to get through quickly', 'Pressure only after the give', 'None — hold the driver away from the bone'], a: 0, why: 'Excess force can bend the needle or overshoot into the far cortex.' },
  { id: 'Q12', step: 'S8', q: 'After removing the driver, how is the stylet removed?', c: ['Hold the hub and rotate the stylet counterclockwise', 'Pull it straight out without stabilizing', 'Rotate it clockwise', 'Leave it in until the line is connected'], a: 0, why: 'Stabilize the hub and unscrew the stylet counterclockwise.' },
  { id: 'Q13', step: 'S9', q: 'Where does the stylet go once removed?', c: ['Immediately into a sharps container', 'On the casualty’s chest until the procedure is done', 'Back into its packaging', 'On the ground beside you'], a: 0, why: 'It is a contaminated sharp — dispose immediately.' },
  { id: 'Q14', step: 'S10', q: 'What is the purpose of the stabilizer dressing?', c: ['Secures the hub to prevent movement and dislodgement', 'Pressure to stop marrow bleeding', 'Marks the time of insertion', 'Required only for tibial sites'], a: 0, why: 'A stable hub keeps the needle seated during movement.' },
  { id: 'Q15', step: 'S11', q: 'Before connecting the extension set to the hub, it must be:', c: ['Primed with saline to remove air', 'Left dry so you can see blood return', 'Clamped and empty', 'Pre-filled with lidocaine in all patients'], a: 0, why: 'Prime the line so air is not pushed into the patient.' },
  { id: 'Q16', step: 'S12', q: '“No flush = no flow.” What does that mean for an adult?', c: ['Give a rapid 10 mL normal saline flush before infusing', 'Do not flush; start the infusion slowly', 'Flush only if the infusion stops', 'Flush with 1 mL to test patency'], a: 0, why: 'Without the initial flush, flow through the marrow is poor or absent.' },
  { id: 'Q17', step: 'S13', q: 'Which finding indicates infiltration?', c: ['Swelling or firmness around the site, or fluid leaking', 'Needle standing firm without support', 'Flush moves freely', 'Blood visible at the hub'], a: 0, why: 'Swelling/firmness/leak = fluid outside the marrow space.' },
  { id: 'Q18', step: 'S13', q: 'You find infiltration at the site. What do you do?', c: ['Stop the infusion, remove the IO, and use a different bone', 'Flush harder to clear it', 'Advance the needle deeper', 'Reinsert 1 cm away in the same bone'], a: 0, why: 'The bone is compromised — fluid will leak from the first hole. Change bones.' },
  { id: 'Q20', step: 'S14', q: 'What must be documented after IO placement?', c: ['Site, needle size, and time of insertion', 'Only the time', 'Only the fluids given', 'Nothing until removal'], a: 0, why: 'Downstream providers need site, size and time to manage and remove it.' },
];
