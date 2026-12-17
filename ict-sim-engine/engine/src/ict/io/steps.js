// steps.js — STEPS, plan and OBJECTIVES for ICT 081-000-0238 (content §2–§5, scoring §8B).
// Validators are pure: (ev, s, tol, A, tool) → result (runner.js header lists the closed set of result types).
// Step ids follow the content: N1–N4 (M1), P1–P3 + X1–X2 (M2 preparation and site choice), HU1–HU17 (humerus),
// PT1–PT16 (proximal tibia), DT1–DT16 (distal tibia), DOC1–DOC3 (M3). Sternal (ST) steps are not built in this pass.
import { CONFIG, SITES, OFFERED, VARIANTS, CONTRA, expectNext } from './config.js';

const sheetName = { HU: 'EZ-IO Humerus', PT: 'EZ-IO Proximal Tibia', DT: 'EZ-IO Distal Tibia' };
const siteWord = { HU: 'Humerus', PT: 'Proximal tibia', DT: 'Distal tibia' };
// Locator text: own-words step label + sheet step number + checklist item (C = critical on the checklist).
const loc = (sheet, si, cl, c, extra) => `${sheet === 'PT' ? `Card SC-40 ${si}; ` : ''}Skill Instructions ${sheetName[sheet]} ${si} · Checklist ${sheetName[sheet]} item ${cl}${c ? ' (critical)' : ''}${extra ? ' · ' + extra : ''}`;
const coachOr = (s, coach) => (s.mode === 'instructional' ? { coach } : null);
const geom = (s, A) => A.siteGeom(s.site, s.pose);
const nearChosen = (ev, s, tol, A, k = 1) => { const g = geom(s, A), d = ev.point ? A.dist(ev.point, g.pos) : Infinity; return { near: d <= tol.siteRadiusM * k || ev.px(g.pos) <= tol.snapPx, d, g }; };
export const sameLimb = (ev, site) => { const L = SITES[site]; if (!L || ev.target !== 'body') return false; return L.limb === 'arm' ? ['arm', 'forearm', 'hand'].includes(ev.part) && ev.side === L.side : ['leg', 'thigh', 'foot'].includes(ev.part) && ev.side === L.side; };
const changeSite = { id: 'chsite', label: 'Change site' };

// ---------- M1: identify the need (content §2; scoring §8B.3, §8B.6) ----------
const N_STEPS = [
  { id: 'N1', group: 'need', optional: true, title: 'Palpate the radial pulse', camera: 'full', tools: ['palpate'],
    instruction: 'Palpate the radial pulse: drag Palpate onto a wrist.', ref: 'TCCC 6b (shock: weak or absent radial pulse); CMC Module 20 radial pulse card 04–06; D11', stateChanges: ['pulse finding revealed'],
    onDrop: () => null, apply() {}, remediation: { title: 'Check a shock sign', desc: 'A weak or absent radial pulse is a sign of shock (TCCC 6b). The finding is shown only after you palpate.', hints: ['Drag Palpate onto either wrist.'] } },
  { id: 'N2', group: 'need', optional: true, title: 'Assess mental status', camera: 'full', actions: [{ id: 'talk', label: 'Speak to the casualty' }],
    instruction: 'Speak to the casualty to assess mental status.', ref: 'TCCC 6b (shock: altered mental status without head injury)', stateChanges: ['mental status revealed'],
    onAction: () => null, apply() {}, remediation: { title: 'Check mentation', desc: 'Altered mental status (without a head injury) is a sign of shock (TCCC 6b).', hints: ['Use “Speak to the casualty”.'] } },
  { id: 'N3', group: 'need', optional: true, title: 'Check for a peripheral vein', camera: 'full', tools: ['palpate', 'look'],
    instruction: 'Inspect and palpate the arms for a peripheral vein.', ref: 'TCCC 6c(1)(1)–(2); D18 Q19', stateChanges: ['vein finding revealed'],
    onDrop: () => null, apply() {}, remediation: { title: 'Is a vein quickly obtainable?', desc: 'IO is used when an IV is not quickly obtainable (TCCC 6c(1)(2)). Look at and feel both arms before choosing IO. The number of IV attempts is never scored.', hints: ['Drag Palpate or Look onto a forearm or the inside of an elbow.'] } },
  { id: 'N4', group: 'need', closes: true, title: 'Decide on vascular access', camera: 'full', actions: [{ id: 'decide', label: 'Decide on vascular access' }],
    instruction: 'Decide: establish IO, establish IV, or no IV/IO access needed.', ref: 'TCCC 6c(1), 6c(1)(1)–(2), 6e(3); outline cue and step 1 note; D2', stateChanges: ['decision'],
    onAction: () => ({ panel: 'decide' }),
    onDecision(choice, s) {
      if (!['io', 'iv', 'none'].includes(choice)) return null;
      const misses = [], miss = [];
      if (!s.completed.N1 && !s.completed.N2) miss.push('a shock sign (radial pulse or mental status)');
      if (choice === 'io' && !s.completed.N3) miss.push('a vein check');
      if (miss.length) misses.push({ code: 'NEED_UNASSESSED', detail: { missing: miss.join(' and ') } });
      const want = VARIANTS[s.variant].correct;
      if (choice !== want) misses.push({ code: want === 'none' ? 'NO_INDICATION' : want === 'iv' ? (choice === 'io' ? 'IV_OBTAINABLE' : 'NEED_MISSED') : 'NEED_MISSED' });
      return { ok: true, set: { decision: choice }, misses };
    },
    apply(s, A, res) { s.decision = res?.set?.decision ?? VARIANTS[s.variant].correct; },
    remediation: { title: 'Need → decision', desc: 'Shock (or risk of shock) and no vein quickly obtainable: IO. A vein readily obtainable: IV. Not in shock, able to swallow, no IV medications: no IV/IO, PO fluids (TCCC 6c(1), 6e(3)).', hints: ['Assess first; the decision is selected, not stated.'] } },
];

// ---------- M2 preparation and site choice (content §3.1; timer starts at the first of these, D18 Q1) ----------
const P_STEPS = [
  { id: 'P1', group: 'prep', timerStart: 'io', title: 'Get the kit ready', camera: 'full', actions: [{ id: 'kit', label: 'Open and check the IO kit' }],
    instruction: 'Get the IO kit ready.', ref: 'Skill Instructions EZ-IO 01 · Checklist item 2', stateChanges: ['kitReady'],
    onAction: () => ({ ok: true }), apply(s) { s.kitReady = true; }, remediation: { title: 'Kit', desc: 'Gather and check the equipment before you start.', hints: ['Use “Open and check the IO kit”.'] } },
  { id: 'P2', group: 'prep', skipCode: 'TUBING_NOT_PREPARED', timerStart: 'io', title: 'Bag and tubing ready', camera: 'full', actions: [{ id: 'fluid', label: 'Prepare the fluid bag and tubing' }],
    instruction: 'Make the fluid bag and tubing ready: line full, no air, clamp closed.', ref: 'Skill Instructions EZ-IO 02; IV/IO Fluids 01–08 · Checklist item 3 (critical); IV/IO Fluids items 4, 5, 6, 9 (critical)', stateChanges: ['fluid.*', 'lineReady'],
    onAction: () => ({ panel: 'fluid' }),
    onDecision(choice, s) {
      const f = s.fluid;
      if (choice.startsWith('bag:')) return { panel: 'fluid', set: { fluid: { ...f, bag: choice.slice(4) } } };
      if (choice === 'clamp') return { panel: 'fluid', set: { fluid: { ...f, clamp: true } } };
      if (choice === 'covers') return { panel: 'fluid', set: { fluid: { ...f, covers: true } } };
      if (choice === 'spike') { if (!f.bag) return { neutral: 'Choose a bag first.', coach: 'Choose a bag first.' }; if (!f.covers) return { neutral: 'The spike port is still covered.', coach: 'The spike port is still covered.' }; return { panel: 'fluid', set: { fluid: { ...f, spiked: true, clampAtSpike: !!f.clamp } } }; }
      if (choice === 'hang') return { panel: 'fluid', set: { fluid: { ...f, hung: true } } };
      if (choice === 'chamber') { if (!f.spiked) return { neutral: 'The bag is not spiked.', coach: 'The bag is not spiked.' }; return { panel: 'fluid', set: { fluid: { ...f, chamber: true } } }; }
      if (choice === 'prime') { if (!f.spiked) return { neutral: 'The bag is not spiked.', coach: 'The bag is not spiked.' }; return { panel: 'fluid', set: { fluid: { ...f, primed: true, clamp: true } } }; }
      if (choice === 'ready') {
        const miss = [!f.clampAtSpike && 'clamp closed before spiking', !f.covers && 'covers off', !f.spiked && 'bag spiked', !f.primed && 'line primed'].filter(Boolean);
        return { ok: true, set: { lineReady: !miss.length }, misses: miss.length ? [{ code: 'TUBING_NOT_PREPARED', detail: { missing: miss.join(', ') } }] : [] };
      }
      return null;
    },
    apply(s, A, res) { if (!res) { s.fluid = { bag: s.variant === 'V3' ? 'LR' : 'NS', clamp: true, covers: true, spiked: true, clampAtSpike: true, hung: true, chamber: true, primed: true }; s.lineReady = true; } },
    remediation: { title: 'Line ready before access', desc: 'Pick the bag, close the clamp, take the covers off, spike, hang, fill the drip chamber and prime the line so it is full with no air. In hemorrhagic shock the saline only primes and flushes (D2).', hints: ['Close the clamp before you spike.', 'Prime until the line is full, then close the clamp.'] } },
  { id: 'P3', group: 'prep', optional: true, timerStart: 'io', title: 'Prime the extension set', camera: 'full', actions: [{ id: 'prime', label: 'Prime the extension set with saline' }],
    instruction: 'Prime the extension set with saline.', ref: 'Skill Instructions EZ-IO 03; card SC-40 03 · Checklist item 4 (critical)', stateChanges: ['extPrimed'],
    onAction: () => ({ ok: true, set: { extPrimed: true } }), apply(s) { s.extPrimed = true; },
    remediation: { title: 'Primed set', desc: 'Fill the extension set with saline, keeping it clean (sterile), before it is connected.', hints: ['Use “Prime the extension set with saline”.'] } },
  { id: 'X1', group: 'prep', optional: true, timerStart: 'io', title: 'Check each site you might use', camera: 'full', tools: ['palpate', 'look'],
    instruction: 'Look at and feel each IO site you might use.', ref: 'Outline WARNING (contraindications); D14 0238-1; D11', stateChanges: ['examined[site]'],
    onDrop: () => null, apply(s) { OFFERED.forEach((id) => { s.examined[id] = true; }); },
    remediation: { title: 'Find the contraindications', desc: 'Fracture of the target bone, prior orthopaedic procedure, prosthesis, infection over the site, landmarks you cannot find, an IO at the same site within the past 24 hours, or excessive tissue: do not use that site (outline WARNING).', hints: ['Drag Palpate or Look onto a site.'] } },
  { id: 'X2', group: 'prep', timerStart: 'io', title: 'Choose the site', camera: 'full', actions: [{ id: 'site', label: 'Choose the IO site' }],
    instruction: 'Choose the site and side.', ref: 'D14 0238-1; outline standard (adhere to all warnings and cautions)', stateChanges: ['site'],
    onAction: () => ({ panel: 'sites' }),
    onDecision(choice, s) {
      const id = choice.startsWith('site:') ? choice.slice(5) : null; if (!OFFERED.includes(id)) return null;
      return { ok: true, set: { site: id }, misses: !s.examined[id] && !s.contra[id] ? [{ code: 'SITE_NOT_ASSESSED' }] : [] };
    },
    apply(s, A, res) { s.site = res?.set?.site ?? s.forceSite ?? OFFERED.find((id) => !s.contra[id]); },
    remediation: { title: 'Any site without a contraindication', desc: 'Every offered site without a contraindicating finding is acceptable. No site is preferred.', hints: ['Use “Choose the IO site”.'] } },
];

// ---------- EZ-IO site steps (humerus, proximal tibia, distal tibia) ----------
// [key, HU SI, HU CL, HU C, PT/DT SI, PT/DT CL, PT/DT C]
const EZ = [
  ['pos', '04', 5, false],
  ['find', '05', 6, true, '04', 5, true], ['clean', '06', 7, false, '05', 6, false], ['cart', '07', 8, false, '06', 7, false], ['uncap', '08', 9, true, '07', 8, true],
  ['hands', '09', 10, true, '08', 9, true], ['aim', '10', 11, true, '09', 10, true], ['adv', '11', 12, true, '10', 11, true], ['drill', '12', 13, true, '11', 12, true],
  ['stylet', '13', 14, true, '12', 13, true], ['sharps', '14', 15, false, '13', 14, false], ['secure', '15', 16, true, '14', 15, true], ['connect', '16', 17, true, '15', 16, true],
  ['asp', '17', 18, true, '16', 17, true], ['flush', '17', 18, true, '16', 17, true], ['check', '18', 19, true, '17', 18, true], ['next', '19', 20, false, '18', 19, false],
];
const preInsert = ['pos', 'find', 'clean', 'cart', 'uncap', 'hands', 'aim', 'adv'];

function ezSteps(sheet) {
  const rows = sheet === 'HU' ? EZ : EZ.slice(1), W = siteWord[sheet], arm = sheet === 'HU';
  return rows.map((r, i) => {
    const [key] = r, si = arm ? r[1] : r[4], cl = arm ? r[2] : r[5], c = arm ? r[3] : r[6], id = `${sheet}${i + 1}`;
    const base = { id, sheet, key, camera: 'site', stateChanges: [], ref: loc(sheet, si, cl, c), apply() {} };
    const def = STEP_DEFS[key](sheet, W, arm);
    const out = Object.assign(base, def);
    if (preInsert.includes(key)) { const own = def.actions; out.actions = (s) => [...(typeof own === 'function' ? own(s) : own || []), changeSite]; const ownAct = def.onAction; out.onAction = (aid, s, tol, A) => (aid === 'chsite' ? { regress: 'X2', neutral: 'Choose the site again.', coach: 'Choose the site again; check it first.' } : ownAct ? ownAct(aid, s, tol, A) : null); }
    out.regressState = regressSite;
    if (key === 'flush') out.timerStop = 'io';
    return out;
  });
}
// Change site before insertion: the site branch is reset (content §8B.4: never penalised before insertion).
function regressSite(s) {
  Object.assign(s, { site: null, siteFound: false, cleaned: false, cleanPos: null, cart: null, uncapped: false, seatPos: null, steadied: false, driverOn: false, aimDir: null, aimed: false, advM: 0 });
}

const STEP_DEFS = {
  pos: (sheet) => ({ title: 'Humerus — Position the arm', camera: 'arm', handle: 'hand', skipCode: 'ARM_POSITION',
    instruction: 'Drag the casualty’s hand onto the belly, arm against the side.', stateChanges: ['pose[side]'],
    onHandleEnd: (ev, s, tol, A) => { const side = SITES[s.site].side, ok = A.dist(A.handPos(side, s.pose[side]), A.HAND_REST[side]) <= tol.armTolM;
      return ok ? { ok: true } : s.mode === 'instructional' ? { coach: 'Bring the palm to rest on the belly, arm against the side.' } : { ok: true, misses: [{ code: 'ARM_POSITION' }] }; },
    apply(s) { if (!s.site) return; s.pose = { ...s.pose, [SITES[s.site].side]: 1 }; },
    remediation: { title: 'Hand on the belly', desc: 'Rest the hand on the belly with the arm against the side: the upper arm turns inward and the site stands out more (paraphrase of the Skill Instructions note).', hints: ['Grab the hand, not the arm.', 'Let go when the palm rests on the belly.'] } }),
  find: (sheet, W) => ({ title: `${W} — Find the site`, tools: ['palpate'],
    instruction: 'Palpate to find the landmark of the chosen site.', stateChanges: ['siteFound'],
    onDrop(ev, s, tol, A) { const n = nearChosen(ev, s, tol, A); if (n.near) return { ok: true, finding: { id: 'landmark', text: 'Landmark found under your fingers.' } }; return ev.target === 'body' ? { error: 'WRONG_SITE' } : null; },
    apply(s) { s.siteFound = true; },
    remediation: { title: 'Landmark', desc: sheet === 'HU' ? 'Humerus: feel the greater tubercle, then the surgical neck; the site is 1 cm above the surgical neck.' : sheet === 'PT' ? 'Proximal tibia: one finger width medial to the tibial tuberosity.' : 'Distal tibia: two finger widths proximal to the medial malleolus.', hints: ['Palpate the bone of the limb you chose.'] } }),
  clean: (sheet, W) => ({ title: `${W} — Clean the site`, tools: ['alcohol'], skipCode: 'NOT_CLEANED',
    instruction: 'Clean the insertion site.', stateChanges: ['cleaned', 'cleanPos'],
    onDrop(ev, s, tol, A) { const n = nearChosen(ev, s, tol, A, tol.cleanRadiusM / tol.siteRadiusM); if (n.near) return { ok: true, set: { cleanPos: n.g.pos }, snapCm: Number.isFinite(n.d) ? n.d * 100 : null };
      if (ev.target !== 'body') return null; return s.mode === 'instructional' ? { coach: 'Clean the site you located.' } : { ok: true, set: { cleanPos: ev.point } }; },
    apply(s, A, res) { s.cleaned = true; s.cleanPos = res?.set?.cleanPos || (s.site ? A.siteGeom(s.site, s.pose).pos : null); },
    remediation: { title: 'Clean, then insert there', desc: 'Clean the site with an alcohol or povidone-iodine pad and insert only through that skin.', hints: ['Drop the pad on the site you found.'] } }),
  cart: (sheet, W) => ({ title: `${W} — Load the cartridge`, tools: ['cartY', 'cartB'], zoneCue: ['hands'],
    instruction: 'Load a cartridge onto the driver: drag a cartridge to Your hands.', stateChanges: ['cart'],
    onDrop: (ev, s, tol, A, tool) => (ev.target === 'hands' ? { ok: true, set: { cart: tool === 'cartY' ? 'yellow' : 'blue' } } : null),
    apply(s, A, res) { s.cart = res?.set?.cart || (sheet === 'HU' ? 'yellow' : 'blue'); },
    remediation: { title: 'Cartridge', desc: 'The sheets name the typical colour: yellow for the humerus, blue for the tibia. Colour is not scored.', hints: ['Drag a cartridge onto Your hands.'] } }),
  uncap: (sheet, W) => ({ title: `${W} — Uncap the needle`, actions: [{ id: 'uncap', label: 'Remove the needle cover' }],
    instruction: 'Remove the needle cover.', stateChanges: ['uncapped'],
    onAction: (aid) => (aid === 'uncap' ? { ok: true } : null), apply(s) { s.uncapped = true; },
    remediation: { title: 'Cover off', desc: 'Remove the needle cover before positioning the driver.', hints: ['Use “Remove the needle cover”.'] } }),
  hands: (sheet, W, arm) => ({ title: arm ? 'Humerus — Hand placement' : `${W} — Steady the leg`, tools: ['driver', 'steady'],
    instruction: arm ? 'Place the driver on the site and steady the arm with your other hand.' : 'Place the driver on the site and steady the leg with your other hand.', stateChanges: ['seatPos', 'driverOn', 'steadied'],
    onDrop(ev, s, tol, A, tool) {
      if (tool === 'steady') { if (!sameLimb(ev, s.site)) return ev.target === 'body' ? { neutral: 'Place the steadying hand on the limb.', coach: 'Place the steadying hand on the limb you are working on.' } : null;
        return s.seatPos ? { ok: true, set: { steadied: true } } : { progress: true, set: { steadied: true }, msg: 'Limb steadied.' }; }
      if (ev.target !== 'body') return null;
      const n = nearChosen(ev, s, tol, A), g = n.g;
      if (!n.near && s.mode === 'instructional') return { error: 'WRONG_SITE' };
      const set = { seatPos: n.near ? g.pos : ev.point, driverOn: true, aimDir: A.scl(g.normal, -1), advM: 0, depthMm: 0 };
      return s.steadied ? { ok: true, set, snapCm: n.near && Number.isFinite(n.d) ? n.d * 100 : null } : { progress: true, set, msg: 'Driver on the site.' };
    },
    apply(s, A, res) { const g = A.siteGeom(s.site, s.pose); if (!s.seatPos) Object.assign(s, { seatPos: g.pos, aimDir: A.scl(g.normal, -1), advM: 0, depthMm: 0 }); s.driverOn = true; s.steadied = true; },
    remediation: { title: 'Two hands', desc: arm ? 'Driver hand on the driver, the other hand steadying the arm.' : 'Driver hand on the driver, the other hand steadying the leg.', hints: ['Drop the driver on the site, then the steadying hand on the limb.'] } }),
  aim: (sheet, W, arm) => ({ title: `${W} — Aim`, camera: 'aim', handle: 'driverTop', optional: true,
    instruction: 'Drag the top of the driver to set the insertion angle.', stateChanges: ['aimDir', 'aimed'],
    onHandleEnd(ev, s, tol, A) { const L = SITES[s.site], a = A.needleAngle(s.aimDir, A.siteGeom(s.site, s.pose).normal), off = Math.abs(a - L.angle);
      if (s.mode === 'instructional' && off > tol.aimDeg) return { coach: `Off by ${off.toFixed(0)}°: ${L.angleText}.` };
      return { ok: true, set: { aimed: true } }; },
    apply(s, A) { if (!s.aimed) s.aimDir = A.targetDir(s.site, s.pose, SITES[s.site].angle); s.aimed = true; },
    remediation: { title: arm ? '45° to the plane of the arm' : '90° to the bone', desc: arm ? 'Humerus: aim the needle 45° to the plane of the arm.' : 'Tibia: aim the needle 90° to the bone surface.', hints: [arm ? 'Halfway between straight down and flat.' : 'Straight into the bone surface.'] } }),
  adv: (sheet, W) => ({ title: `${W} — Advance to bone`, camera: 'aim', handle: ['driverPush', 'driverTop'],
    instruction: 'Push the needle through the skin until it meets bone (you can still adjust the angle).', stateChanges: ['advM', 'inserted', 'insertedAt'],
    onHandleEnd(ev, s, tol, A) {
      if (ev.handle === 'driverTop') return { progress: true, set: {} };
      const L = SITES[s.site]; if (s.advM < L.tissueM * 0.9) return { neutral: 'Needle not yet at bone.', coach: 'Push the needle through the skin until it meets bone.' };
      const g = A.siteGeom(s.site, s.pose), misses = [];
      if (s.contra[s.site]) misses.push({ code: 'CONTRA_SITE', detail: { finding: CONTRA[s.contra[s.site]].finding, warning: CONTRA[s.contra[s.site]].warning } });
      if (A.dist(s.seatPos, g.pos) > tol.siteRadiusM) misses.push({ code: 'INSERTED_OFF_SITE', detail: { landmark: L.landmark } });
      if (s.cleanPos && A.dist(s.seatPos, s.cleanPos) > tol.cleanRadiusM) misses.push({ code: 'NOT_CLEANED', step: `${sheet}${sheet === 'HU' ? 3 : 2}` });
      const deg = A.needleAngle(s.aimDir, g.normal); if (Math.abs(deg - L.angle) > tol.aimDeg) misses.push({ code: 'ANGLE_OFF', step: `${sheet}${sheet === 'HU' ? 7 : 6}`, detail: { deg: Math.round(deg) } });
      return { ok: true, set: { advM: L.tissueM, inserted: true, insertedAt: s.simTime, insertDeg: +deg.toFixed(1) }, misses,
        finding: { id: 'inserted', text: `${A.clockString(s.simTime)} — IO needle inserted (${L.label.toLowerCase()}).` } };
    },
    apply(s, A) { const L = SITES[s.site]; s.advM = L.tissueM; s.inserted = true; s.insertedAt = s.insertedAt ?? s.simTime; },
    remediation: { title: 'Through the skin to bone', desc: 'Push the needle through the skin until it meets bone before you power the driver.', hints: ['Drag the driver body toward the limb.'] } }),
  drill: (sheet, W) => ({ title: `${W} — Drill`, camera: 'aim', hold: 'drill',
    instruction: 'Hold to drill with firm, even pressure; release as soon as resistance gives way.', stateChanges: ['depthMm', 'drilled'],
    onHoldEnd(ev, s, tol, A) { if (!A.inMedullary(s)) return { neutral: 'Still in cortex.', coach: 'No give yet: keep firm, even pressure.' }; return { ok: true }; },
    apply(s) { if (s.depthMm < s.cortexMm) s.depthMm = s.cortexMm + 1.5; s.drilled = true; s.drilling = false; },
    remediation: { title: 'Stop at the give', desc: 'Firm, even pressure; stop as soon as resistance gives way. Excessive force can go through the opposite cortex and cause extravasation (outline DANGER note).', hints: ['Watch the load meter and listen to the motor.', 'When the load drops, let go.'] } }),
  stylet: (sheet, W) => ({ title: `${W} — Driver off, stylet out`, handle: ['driverBody', 'stylet'], handleEnabled: (s, n) => (n === 'driverBody' ? !!s.driverOn : !s.driverOn && !s.styletFree),
    instruction: 'Hold the hub, pull the driver off, then unscrew the stylet counterclockwise.', stateChanges: ['driverOn = false', 'styletFree'],
    onHandleEnd(ev, s) {
      if (ev.handle === 'driverBody') return s.driverPull >= CONFIG.PULL_OFF_M ? { progress: true, set: { driverOn: false, driverPull: 0 }, msg: 'Driver off.' } : { neutral: 'Driver still attached.', coach: 'Pull straight up along the needle, farther.' };
      return s.styletTurns >= CONFIG.STYLET_TURNS ? { ok: true } : { neutral: 'Stylet still seated.', coach: s.styletTurns < 0 ? 'That is clockwise. Turn the other way.' : 'Keep turning counterclockwise.' };
    },
    apply(s) { s.driverOn = false; s.driverPull = 0; s.styletTurns = CONFIG.STYLET_TURNS; s.styletFree = true; },
    remediation: { title: 'Driver off, unscrew the stylet', desc: 'Hold the hub, lift the driver straight off, then unscrew the stylet counterclockwise.', hints: ['Drag the driver body away from the limb.', 'Circle the stylet cap counterclockwise.'] } }),
  sharps: (sheet, W) => ({ title: `${W} — Stylet to sharps`, camera: 'sharps', handle: 'styletCarry', skipCode: 'SHARPS',
    instruction: 'Drag the stylet into the sharps container.', stateChanges: ['styletDisposed'],
    onHandleEnd: (ev) => (ev.overSharps ? { ok: true } : { error: 'SHARPS' }), apply(s) { s.styletDisposed = true; },
    remediation: { title: 'Straight to sharps', desc: 'The stylet goes straight into the sharps container.', hints: ['Red box beside the casualty.'] } }),
  secure: (sheet, W) => ({ title: `${W} — Secure the hub`, tools: ['stab', 'bulky'], skipCode: 'NOT_SECURED',
    instruction: 'Secure the hub.', stateChanges: ['secured'],
    onDrop: (ev, s, tol, A, tool) => (ev.dHub != null && ev.dHub <= tol.snapPx ? { ok: true, set: { secureWith: tool } } : ev.target === 'body' ? { neutral: 'Not on the hub.', coach: 'Centre it over the hub.' } : null),
    apply(s, A, res) { s.secured = true; s.secureWith = res?.set?.secureWith || 'stab'; },
    remediation: { title: 'Secure it', desc: 'The stabilizer, or a bulky dressing and tape, keeps the hub from being pulled out while you treat or move the casualty.', hints: ['Drop it on the hub.'] } }),
  connect: (sheet, W) => ({ title: `${W} — Connect the set`, tools: ['extP'],
    actions: (s) => (s.mode === 'instructional' && !s.extPrimed ? [{ id: 'prime', label: 'Prime the extension set with saline' }] : []),
    onAction: (aid) => (aid === 'prime' ? { progress: true, set: { extPrimed: true }, msg: 'Extension set primed.' } : null),
    instruction: 'Connect the extension set to the hub.', stateChanges: ['extOn'],
    onDrop(ev, s, tol) { if (ev.dHub == null || ev.dHub > tol.snapPx) return ev.target === 'body' ? { neutral: 'Not on the hub.', coach: 'Connect it to the hub.' } : null;
      return { ok: true, misses: s.extPrimed ? [] : [{ code: 'AIR_LINE' }] }; },
    apply(s) { s.extOn = true; },
    remediation: { title: 'Primed set on the hub', desc: 'Only a set already filled with saline is connected.', hints: ['Drop the extension set on the hub.'] } }),
  asp: (sheet, W) => ({ title: `${W} — Aspirate`, camera: 'port', tools: ['syringe'], handle: 'plunger', handleEnabled: (s) => !!s.syringeOn,
    instruction: 'Attach the syringe to the extension set, then draw back on the plunger.', stateChanges: ['syringeOn', 'aspirated'],
    onDrop: (ev, s, tol) => (ev.dPort != null && ev.dPort <= tol.snapPx ? { progress: true, set: { syringeOn: true }, msg: 'Syringe attached.' } : ev.target === 'body' ? { neutral: 'Not on the port.', coach: 'Attach it to the end of the extension set.' } : null),
    onHandleEnd(ev, s) {
      if (s.aspirated) return { ok: true, finding: { id: 'flash', text: 'Blood or marrow seen in the syringe.' } };
      if (s.flushMl > 0.5) return { ok: true, misses: [{ code: 'FLUSH_NO_ASPIRATE' }] };
      return coachOr(s, 'Draw the plunger back first.');
    },
    apply(s) { s.syringeOn = true; s.aspirated = true; },
    remediation: { title: 'Aspirate, then flush', desc: 'Draw back on the syringe before you flush.', hints: ['Drop the syringe on the port.', 'Drag the plunger outward a little.'] } }),
  flush: (sheet, W) => ({ title: `${W} — Flush`, camera: 'port', handle: 'plunger', handleEnabled: (s) => !!s.syringeOn, skipCode: 'FLUSH_VOLUME', skipDetail: (s) => ({ ml: +(s.flushMl || 0).toFixed(1) }),
    instruction: 'Push the plunger for a rapid flush.', stateChanges: ['flushMl', 'linePatent', 'flushDone'],
    onHandleEnd: (ev, s) => (s.flushMl >= CONFIG.FLUSH_ACCEPT_ML - 1e-6 ? { ok: true, set: { linePatent: true, flushDone: true, syringeOn: false } } : coachOr(s, `Flushed ${s.flushMl.toFixed(1)} mL: push the full 10 mL.`)),
    apply(s) { s.flushMl = CONFIG.SYRINGE_ML; s.linePatent = true; s.flushDone = true; s.syringeOn = false; },
    remediation: { title: '10 mL, rapid', desc: 'EZ-IO: a rapid 10 mL saline flush after aspirating.', hints: ['Drag the plunger all the way in.'] } }),
  check: (sheet, W) => ({ title: `${W} — Check the site after the flush`, tools: ['palpate', 'look'], skipCode: 'NO_INFIL_CHECK',
    instruction: 'Look at and feel the site after the flush.', stateChanges: ['siteChecked', 'infilFound'],
    onDrop: (ev, s, tol) => (ev.dHub != null && ev.dHub <= tol.snapPx * 1.5 ? { panel: 'sitecheck', set: { siteChecked: true } } : ev.target === 'body' ? { neutral: 'Check at the insertion site.', coach: 'Look at and feel around the hub.' } : null),
    onDecision(choice, s) { if (!['ok', 'infil'].includes(choice)) return null; const right = s.overdrilled ? 'infil' : 'ok';
      return { ok: true, set: { infilFound: choice === 'infil' }, misses: choice === right ? [] : [{ code: 'MISREAD' }] }; },
    apply(s) { s.siteChecked = true; },
    remediation: { title: 'Look and feel', desc: 'After the flush, check the site for bleeding, puffiness, or a change in colour or warmth. If fluid is leaking into the tissue, stop using that access and get new access.', hints: ['Drop Palpate on the hub.'] } }),
  next: (sheet, W) => ({ title: `${W} — Connect for the next treatment`, optional: true, actions: [{ id: 'next', label: 'Connect for the next treatment' }],
    instruction: 'Connect the line for the next treatment.', stateChanges: ['next'],
    onAction: (aid) => (aid === 'next' ? { panel: 'next' } : null),
    onDecision(choice, s) { if (!['blood', 'run', 'patent'].includes(choice)) return null;
      return { ok: true, set: { next: choice }, misses: choice === 'run' && VARIANTS[s.variant].shock ? [{ code: 'CRYSTALLOID_SHOCK' }] : [] }; },
    apply(s, A, res) { s.next = res?.set?.next ?? expectNext(s) ?? 'patent'; },
    remediation: { title: 'What is hung follows the indication', desc: 'Hemorrhagic shock: prepare the line for blood products (given under 081-000-1025); saline only primes and flushes. No blood on hand: keep the IO flushed and patent. Burns over 20%: LR or NS connected.', hints: ['Match what you connect to why the IO was placed.'] } }),
};

// ---------- M3: documentation (content §5) ----------
const DOC_STEPS = [
  { id: 'DOC1', title: 'Choose the form', camera: 'full', tools: ['sf600', 'dd1380', 'emr'], zoneCue: ['record'],
    instruction: 'Drag the form you will use (SF 600, DD 1380 or EMR) to the Patient record.', ref: 'ICTL / outline measure 3; pack C-7', stateChanges: ['form'],
    onDrop: (ev, s, tol, A, tool) => (ev.target === 'record' ? { ok: true, set: { form: tool } } : null),
    apply(s, A, res) { s.form = res?.set?.form || s.form || 'sf600'; },
    remediation: { title: 'Any of the three', desc: 'SF 600, DD 1380 or the EMR: each is acceptable.', hints: ['Drag a form to the Patient record zone.'] } },
  { id: 'DOC2', title: 'Complete the entry', camera: 'full', actions: [{ id: 'entry', label: 'Write the practice entry' }],
    instruction: 'Record the findings and treatments: at least the site, the time placed and what was given.', ref: 'Skill Instructions EZ-IO Humerus 20, Proximal/Distal Tibia 19 (findings and treatments); TCCC 19; D18 Q6', stateChanges: ['documented'],
    onAction: (aid) => (aid === 'entry' ? { panel: 'entry' } : null),
    onForm: (f, s, tol, A) => A.checkEntry(f, s),
    apply(s, A) { s.documented = true; },
    remediation: { title: 'Site, time, what was given', desc: 'Document the findings and treatments: the site, the time placed and what was given are required here.', hints: ['Your notes on the step card show the insertion time.'] } },
  { id: 'DOC3', title: 'Attach the DD 1380', camera: 'full', tools: ['dd1380'], skipCode: 'DOC_NOT_ATTACHED',
    instruction: 'Attach the completed DD 1380 to the casualty.', ref: 'Skill Instructions last step · Checklist EZ-IO Humerus item 21, Proximal/Distal Tibia item 20 (critical)', stateChanges: ['attached'],
    onDrop: (ev) => (ev.target === 'body' ? { ok: true } : null), apply(s) { s.attached = true; },
    remediation: { title: 'Card on the casualty', desc: 'When the DD 1380 is used, attach it to the casualty.', hints: ['Drag the DD 1380 onto the casualty.'] } },
];

export const HU = ezSteps('HU'), PT = ezSteps('PT'), DT = ezSteps('DT');
export const STEPS = [...N_STEPS, ...P_STEPS, ...HU, ...PT, ...DT, ...DOC_STEPS];
const BRANCH = { HU, PT, DT };

// The run's step ids (content §1.2, §3, §5): M1 always; M2 + M3 only after "Establish IO"; the site branch after X2;
// HU17/PT16/DT16 left out when infiltration was found at the post-flush check; DOC3 only when the DD 1380 is used.
export function plan(s) {
  const ids = N_STEPS.map((x) => x.id); if (s.decision !== 'io') return ids;
  ids.push(...P_STEPS.map((x) => x.id)); if (!s.site) return ids;
  BRANCH[SITES[s.site].sheet].forEach((x) => { if (!(x.key === 'next' && s.infilFound)) ids.push(x.id); });
  ids.push('DOC1', 'DOC2'); if (s.form === 'dd1380') ids.push('DOC3');
  return ids;
}

export const GROUP_TITLES = { need: 'Assess the need for access', prep: 'Prepare and choose the site' };
export const GROUP_TEXT = {
  need: 'Assess the casualty, then decide on vascular access.',
  prep: 'Get the kit, the fluid line and the extension set ready; look at and feel the sites you might use; choose the site.',
};

export const OBJECTIVES = [
  { text: 'Recognise the need for IO access and decide (Measure 1)', steps: ['N4'] },
  { text: 'Prepare the line and choose a site without a contraindication', steps: ['P1', 'P2', 'X2'] },
  { text: 'Humerus: position, locate, insert at 45° to the plane of the arm and stop at the give', steps: HU.slice(0, 9).map((x) => x.id) },
  { text: 'Humerus: stylet to sharps, secure, connect, aspirate, flush 10 mL and check the site', steps: HU.slice(9, 16).map((x) => x.id) },
  { text: 'Proximal tibia: locate, insert at 90° and stop at the give', steps: PT.slice(0, 8).map((x) => x.id) },
  { text: 'Proximal tibia: stylet to sharps, secure, connect, aspirate, flush 10 mL and check the site', steps: PT.slice(8, 15).map((x) => x.id) },
  { text: 'Distal tibia: locate, insert at 90° and stop at the give', steps: DT.slice(0, 8).map((x) => x.id) },
  { text: 'Distal tibia: stylet to sharps, secure, connect, aspirate, flush 10 mL and check the site', steps: DT.slice(8, 15).map((x) => x.id) },
  { text: 'Document the procedure (Measure 3)', steps: ['DOC1', 'DOC2'] },
];
