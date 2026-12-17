// ict/io — package: ICT 081-000-0238 Place an Intraosseous Device (content: docs/doctrine-2026/content/081-000-0238.md,
// approved under D18, not verified). Id was 'io-0237' before D4 (2026-12-14); old records resolve through engine/aliases.js.
// 2.0: decision phase (M1), seeded variants V1–V7, site selection with seeded contraindications, humerus / proximal tibia /
// distal tibia EZ-IO sheets, per-measure GO/NO-GO, hidden 3-minute IO timer, practice documentation entry (M3).
import { CONFIG, MEASURES, TIMERS, SITES, OFFERED, CONTRA, CONTRA_POOL, VARIANTS, VARIANT_IDS, PHYSIO, ERRORS, TOOLS, QUESTION_BANK, LEGACY_STEPS, briefOf, expectNext } from './config.js';
import { STEPS, OBJECTIVES, plan, GROUP_TITLES, GROUP_TEXT, sameLimb } from './steps.js';
import * as AN from './anatomy.js';
import { createScene } from './scene.js';
import { DEVICE_MODELS } from '../../engine/devices.js';
import { clamp, TAU, DEG, esc, mmss } from '../../engine/util.js';
import { rngFor, pick, seedContraindications, physioTick, physioNow } from '../../engine/scenario.js';
import { entryHtml, collectEntry, missingFields } from '../../engine/docentry.js';

const clockString = (t) => { const m0 = CONFIG.SCENARIO.clockStart.h * 60 + CONFIG.SCENARIO.clockStart.m + Math.floor(t / 60); return `${String(Math.floor(m0 / 60) % 24).padStart(2, '0')}${String(m0 % 60).padStart(2, '0')}`; };

// Documentation entry fields (content §5; D18 Q6: site, time placed and what was given are required — a design rule).
const GIVEN = [{ v: 'flush', t: 'Saline flush' }, { v: 'blood', t: 'Line prepared for a blood product (given under 081-000-1025)' }, { v: 'run', t: 'NS or LR connected and running' }, { v: 'patent', t: 'IO kept flushed and patent; nothing run' }];
const entryFields = (S) => [
  { id: 'site', label: 'Site', type: 'select', required: true, options: OFFERED.map((id) => ({ v: id, t: SITES[id].label })) },
  { id: 'time', label: 'Time placed', type: 'select', required: true, options: Array.from({ length: Math.floor(S.simTime / 60) + 1 }, (_, i) => clockString((Math.floor(S.simTime / 60) - i) * 60)).map((c) => ({ v: c, t: c })) },
  { id: 'given', label: 'What was given', type: 'checks', required: true, options: GIVEN },
  { id: 'device', label: 'Device', type: 'text' },
  { id: 'complications', label: 'Complications', type: 'text' },
];

export const A = {
  ...AN, clockString,
  siteGeom: (id, pose) => AN.siteGeom(id, pose),
  inMedullary: (s) => s.depthMm >= s.cortexMm,
  // DOC2 check: required fields present (DOC_INCOMPLETE) and entries match what was done (DOC_ERROR). Both critical (M3).
  checkEntry(f, s) {
    const fields = entryFields(s), missing = missingFields(f, fields), misses = [], wrong = [];
    if (missing.length) misses.push({ code: 'DOC_INCOMPLETE', detail: { field: missing.join(', ') } });
    if (f.site && f.site !== s.site) wrong.push('site');
    if (f.time && s.insertedAt != null && f.time !== clockString(s.insertedAt)) wrong.push('time placed');
    if (f.given?.length) { const want = new Set([...(s.flushMl > 0 ? ['flush'] : []), ...(s.next ? [s.next] : [])]); if (f.given.length !== want.size || f.given.some((g) => !want.has(g))) wrong.push('what was given'); }
    if (wrong.length) misses.push({ code: 'DOC_ERROR', detail: { field: wrong.join(', ') } });
    return { ok: true, set: { entry: { form: s.form, site: f.site, time: f.time, given: f.given } }, misses };
  },
};

const TASK = {
  title: CONFIG.TASK.title, short: 'Place an IO device', number: CONFIG.TASK.number, mos: ['68W'], verified: false,
  equipment: ['EZ-IO powered driver', 'EZ-IO cartridges (yellow, blue)', 'EZ-IO stabilizer', 'Bulky dressing and tape', 'IO extension set', '10 mL saline syringes', 'NS 1000 mL and LR 500 mL bags', 'IV administration set', 'Alcohol / povidone-iodine pads', 'Sharps container', 'BP cuff', 'Pulse oximeter', 'SF 600, DD 1380 or EMR'],
  cautions: ['Contraindications (outline WARNING): fracture of the target bone; prior orthopaedic procedure; prosthetic limb or joint; infection over the site; landmarks that cannot be located; an IO at the same site within the past 24 hours; excessive tissue over the site.',
    'Outline DANGER: stop as soon as resistance gives way. Excessive force can go through the opposite cortex and cause extravasation.',
    'In hemorrhagic shock the saline only primes and flushes; blood products are given under 081-000-1025.', 'The stylet goes straight into a sharps container.'],
  conditions: 'Combat or operational setting. Body substance isolation is already on and the general assessment is done. IFAK, aid bag, IO device and supplies. One casualty; the scenario varies from run to run. Not in MOPP 4.',
  standards: 'Identify the need for emergency IO access, place the IO per the skill instructions within 3 minutes while adhering to all warnings and cautions, and document the procedure. Every measure must be GO. The IO time is not shown during the run; it is reported in the after-action review (Simulation Guide pauses not counted).',
  controls: ['<b>Drag</b> kit items onto the casualty or the zones at the left (Your hands, Patient record).', '<b>Buttons</b> on the step card: speak to the casualty, decisions, kit preparation, the documentation entry.',
    '<b>Drag the hand</b> to position the arm. <b>Drag the driver top</b> to aim, <b>push the driver</b> to bone, <b>hold DRILL</b> and release at the give.', '<b>Pull</b> the driver off, <b>circle</b> the stylet cap counterclockwise, <b>carry</b> the stylet to sharps, <b>pull back</b> then <b>push</b> the plunger.', 'Keyboard: Space = drill · R recenter · D instructor panel.'],
  scopeIn: ['Recognising the need for IO access and the access decision (Measure 1)', 'EZ-IO humerus (either arm), proximal tibia and distal tibia; site checks for contraindications', 'Line preparation, aspirate and 10 mL flush, site check, what is connected next', 'Documentation on SF 600, DD 1380 or EMR (practice entry)'],
  scopeOut: ['Sternal (FAST1) IO: not built yet', 'Blood product administration (081-000-1025)', 'Peripheral IV technique; burn fluid rates (081-000-0044)', 'Pediatrics; IO removal'],
  refs: CONFIG.TASK.refs.map((r) => r.text),
  summary: 'Recognise when emergency IO access is needed, prepare the line, check the sites for contraindications and choose one, place an EZ-IO at the humerus or tibia (aspirate, then a 10 mL flush), check the site, connect what the indication calls for, and document the procedure.',
  safety: ['Check every site you might use for contraindications.', 'Humerus: 45° to the plane of the arm. Tibia: 90° to the bone.', 'Stop as soon as resistance gives way. Stylet straight into sharps.', 'Aspirate, then flush. In hemorrhagic shock, no crystalloid: prepare for blood products.', 'Training aid only — supplements hands-on training; follow current guidelines and unit SOP.'],
  modelNote: 'Vital signs, the 10-minute decline, cortex thickness, drill rates, site distances and tolerances are simulator design values, not publication standards.',
};

const axisCtx = (api, e, a, b) => { const pa = api.R.project(a), pb = api.R.project(b), [lx, ly] = api.R.toLocal(e.clientX, e.clientY); return { v: [pb.x - pa.x, pb.y - pa.y], s0: [lx, ly] }; };
const axisFrac = (api, c, e) => { const [lx, ly] = api.R.toLocal(e.clientX, e.clientY), d = [lx - c.s0[0], ly - c.s0[1]], vv = c.v[0] ** 2 + c.v[1] ** 2 || 1; return (d[0] * c.v[0] + d[1] * c.v[1]) / vv; };
const P = (S) => physioNow(PHYSIO, S, S.variant);
const lowLight = (S) => S.variant === 'V7';
const pulseText = (p) => (p.radial === 'absent' ? 'No radial pulse felt at either wrist.' : `Radial pulse ${p.radial === 'weak' ? 'weak' : 'present, normal strength'}, both wrists: ${p.hr / 4} beats counted in 15 s (${p.hr} /min).`);

// Nearest offered site to a drop point (X1 site checks), within the simulator tolerance.
function siteAt(info, S, tol) {
  let best = null;
  for (const id of OFFERED) { const g = AN.siteGeom(id, S.pose), d = info.point ? AN.dist(info.point, g.pos) : Infinity, px = info.px(g.pos);
    if ((d <= tol.siteRadiusM * 1.6 || px <= tol.snapPx) && (!best || d < best.d)) best = { id, d }; }
  return best?.id || null;
}
function siteFinding(id, S) {
  const parts = [], c = S.contra[id];
  if (S.variant === 'V3' && P(S).burnedArm === SITES[id].side && SITES[id].limb === 'arm') parts.push('Burned skin over the site.');
  if (c) parts.push(lowLight(S) && CONTRA[c].lowLight ? CONTRA[c].lowLight : CONTRA[c].finding);
  return `${SITES[id].label}: ${parts.length ? parts.join(' ') : 'no abnormal finding.'}`;
}

const pkg = {
  id: 'io-0238', kind: 'ict', version: CONFIG.VERSION, TASK, MODES: CONFIG.MODES, QUIZ: CONFIG.QUIZ, A, ERRORS, TOOLS, STEPS, OBJECTIVES, QUESTION_BANK,
  MEASURES, TIMERS, LEGACY_STEPS, GROUP_TITLES, GROUP_TEXT, plan,
  zones: ['hands', 'record'], zoneDone: (S, z) => (z === 'hands' ? !!S.cart : !!S.form),
  createScene, heroTool: 'driver',
  toolModel: (id) => (id === 'driver' ? DEVICE_MODELS.io(0xe8c32a) : id === 'steady' ? DEVICE_MODELS.palpate() : id === 'bulky' ? DEVICE_MODELS.dressing() : id === 'dd1380' ? DEVICE_MODELS.dd1380() : ['palpate', 'alcohol', 'sf600', 'stab', 'syringe'].includes(id) ? DEVICE_MODELS[id]() : id === 'extP' ? DEVICE_MODELS.extP() : null),

  // Seeded set-up (engine/scenario.js): variant, blood on hand (V4/V7), contraindication seeds, cortex thickness.
  // setup (tests / reproducible runs): { variant, blood, contra } overrides the draw; logged on sim_start.
  newState(seed, setup) {
    const rv = rngFor(seed, 1), rc = rngFor(seed, 2), rd = rngFor(seed, 3);
    const variant = setup?.variant && VARIANTS[setup.variant] ? setup.variant : pick(rv, VARIANT_IDS);
    const b = rv(), blood = variant === 'V1' ? true : variant === 'V2' ? false : ['V4', 'V7'].includes(variant) ? (setup?.blood ?? b < 0.5) : false;
    const contra = setup?.contra ? { ...setup.contra } : seedContraindications(rc, OFFERED, CONTRA_POOL);
    return { variant, blood, contra, decision: null, site: null, forceSite: null, examined: {}, pose: { r: 0, l: 0 },
      kitReady: false, fluid: { bag: null, clamp: false, covers: false, spiked: false, clampAtSpike: false, hung: false, chamber: false, primed: false }, lineReady: false, extPrimed: false,
      siteFound: false, cleaned: false, cleanPos: null, cart: null, uncapped: false, seatPos: null, steadied: false, driverOn: false, aimDir: null, aimed: false, advM: 0, inserted: false, insertedAt: null,
      drilling: false, depthMm: 0, cortexMm: CONFIG.DRILL.cortexMinMm + rd() * (CONFIG.DRILL.cortexMaxMm - CONFIG.DRILL.cortexMinMm), overdrilled: false, drilled: false,
      driverPull: 0, styletTurns: 0, styletFree: false, styletPos: null, styletDisposed: false, secured: false, secureWith: null, extOn: false,
      syringeOn: false, plunger: 0, flushMl: 0, aspirated: false, linePatent: false, flushDone: false, siteChecked: false, infilFound: false, next: null,
      form: null, documented: false, attached: false, entry: null, physioFired: {} };
  },
  runInfo: (S) => ({ variant: S.variant, blood: S.blood, site: S.site, contra: S.contra }),
  // Remedial practice of one step: put the run on a branch that contains it (IO indicated; the step's site; DD 1380 for DOC3).
  practiceSetup(S, id) {
    if (/^(P|X|HU|PT|DT|DOC)/.test(id) && !VARIANTS[S.variant].shock && S.variant !== 'V3') { S.variant = 'V1'; S.blood = true; }
    const site = /^PT/.test(id) ? 'R_PT' : /^DT/.test(id) ? 'R_DT' : 'R_HU'; S.forceSite = site; delete S.contra[site];
    if (id === 'DOC3') S.form = 'dd1380';
  },
  measureStatus(S) {
    if (S.decision === 'io') return {};
    const indicated = VARIANTS[S.variant].correct === 'io';
    return indicated ? { M2: 'notdone', M3: 'notdone' } : { M2: 'na', M3: 'na' };
  },
  // Decision-only practice result (D18 Q20): a correct, properly assessed V5/V6 decision. Never a GO / sign-off.
  decisionOnly: (S) => ['V5', 'V6'].includes(S.variant) && S.decision === VARIANTS[S.variant].correct && !S.errorLog.some((e) => e.critical && ERRORS[e.code]?.measure === 'M1'),

  tick(api, dt) {
    const S = api.S; physioTick(PHYSIO, S, S.variant, api.log);
    if (!S.drilling) return;
    const D = CONFIG.DRILL, before = S.depthMm < S.cortexMm;
    S.depthMm += (before ? D.rateCortexMmS : D.ratePostMmS) * dt;
    if (before && S.depthMm >= S.cortexMm) { api.log('loss_of_resistance', { depthMm: +S.depthMm.toFixed(2) }); try { navigator.vibrate?.(60); } catch { /* blocked */ } }
    if (S.depthMm > S.cortexMm + api.T.overTolMm) {
      S.drilling = false; S.holding = null; S.overdrilled = true; api.error('OVERDRILL');
      if (S.running && api.M.retryOverdrill) { S.depthMm = 0; S.overdrilled = false; api.log('overdrill_reset'); api.feedback('coach', 'Needle reset for another attempt (instructional). Release at the give.'); }
    }
  },
  holds: {
    drill: {
      label: 'HOLD<br>TO DRILL',
      start(api) { api.S.drilling = true; }, end(api) { api.S.drilling = false; },
      meter(api) {
        const S = api.S, inCortex = S.depthMm < S.cortexMm;
        const load = S.drilling ? (inCortex ? 0.78 + 0.12 * Math.sin(S.simTime * 37) : 0.14 + 0.04 * Math.sin(S.simTime * 23)) : 0;
        return { load, text: api.M.coaching ? (S.drilling ? (inCortex ? 'Cortex — steady…' : 'GIVE — release!') : 'Motor load') : 'Motor load' };
      },
    },
  },

  // ---------- reveal-on-assessment (D11; content §8A.1) ----------
  freeActions: () => [{ id: 'talk', label: 'Speak to the casualty' }],
  assess(api, input) {
    const S = api.S, p = P(S);
    if (input.kind === 'action') return input.id === 'talk' ? { id: 'mental', text: `Mental status: ${p.mental}`, marks: 'N2' } : null;
    const { tool, info } = input; if (info.target !== 'body') return null;
    // Drops on the chosen limb during a site step that uses this tool belong to that step (find / check the site).
    const st = api.step; if (S.site && st?.sheet && st.tools?.includes(tool) && sameLimb(info, S.site)) return null;
    if ((tool === 'palpate' || tool === 'look') && S.decision === 'io' && st?.group === 'prep') {
      const id = siteAt(info, S, api.T); if (id) { S.examined[id] = true; return { id: 'site_' + id, text: siteFinding(id, S), marks: 'X1' }; }
    }
    const part = info.part, bone = info.bone || '', armSide = info.side === 'l' ? 'l' : 'r';
    if (tool === 'palpate') {
      if (part === 'hand' || (part === 'forearm' && info.wrist != null && info.wrist < 0.07)) return { id: 'radial', text: pulseText(p), marks: 'N1' };
      if (/neck/.test(bone)) return p.radial === 'absent' ? { id: 'carotid', text: `Carotid pulse ${p.carotid} /min.`, marks: 'N1' } : { id: 'carotid', text: 'Carotid pulse present.' };
      if (part === 'head') return { id: 'head', text: [p.head, p.feel].filter(Boolean).join(' ') };
      if (part === 'torso') return { id: 'skin', text: p.feel || 'Nothing further found on this check.' };
      if (part === 'arm' || part === 'forearm') return { id: 'veins_' + armSide, text: `${armSide === 'r' ? 'Right' : 'Left'} arm: ${p.veins[armSide]}.`, marks: 'N3' };
      if (part === 'thigh' && info.side === 'l' && VARIANTS[S.variant].tq) return { id: 'tq', text: 'Tourniquet in place and time-marked; no bleeding below it; no distal pulse.' };
      return { id: 'none', text: 'Nothing further found on this check.' };
    }
    if (tool === 'look') {
      if (part === 'torso') return { id: 'resp', text: `Respirations ${p.rr} /min, ${p.rrText}.${p.look ? ' ' + p.look : ''}` };
      if (part === 'head') return { id: 'colour', text: [p.colour ? (lowLight(S) ? 'Colour not reliably seen in this light.' : `${p.colour}.`) : null, p.head].filter(Boolean).join(' ') };
      if (part === 'arm' || part === 'forearm') return { id: 'veins_' + armSide, text: `${armSide === 'r' ? 'Right' : 'Left'} arm: ${p.veins[armSide]}.${S.variant === 'V3' && armSide === 'l' ? ' Burned skin.' : ''}`, marks: 'N3' };
      if (part === 'thigh' && info.side === 'l' && VARIANTS[S.variant].tq) return { id: 'tq', text: 'Tourniquet in place and time-marked; no bleeding below it.' };
      return { id: 'none', text: 'Nothing further seen.' };
    }
    if (tool === 'bpcuff') return part === 'arm' || part === 'forearm' ? { id: 'bp', text: `Blood pressure ${p.bp}.` } : { id: 'bp', text: 'No reading here.' };
    if (tool === 'pulseox') return part === 'hand' ? { id: 'spo2', text: p.spo2 ? `SpO2 ${p.spo2}.` : `Pulse oximeter: ${p.spo2Text}` } : { id: 'spo2', text: 'No reading here.' };
    return null;
  },

  instructionExtra(api) {
    const S = api.S, st = api.step;
    if (st.group === 'need' && !S.findings.length) return `<p class="kbd">${esc(briefOf(S))}</p>`;
    if (st.id === 'DOC2') return `<p class="kbd">Your watch: ${clockString(S.simTime)}</p>`;
    return st.hold ? '<p class="kbd">Hold the DRILL button (or Space).</p>' : '';
  },
  gestures: {
    hand: {
      begin: () => ({}), end: (api) => { const side = SITES[api.S.site]?.side || 'r'; return { logData: { pose: +api.S.pose[side].toFixed(3) } }; },
      move(api, e) { const S = api.S, side = SITES[S.site]?.side || 'r', [lx, ly] = api.R.toLocal(e.clientX, e.clientY); let best = S.pose[side], bd = 1e9;
        for (let i = 0; i <= 40; i++) { const p = i / 40, q = api.R.project(AN.handPos(side, p)), d = Math.hypot(q.x - lx, q.y - ly); if (d < bd) { bd = d; best = p; } } S.pose = { ...S.pose, [side]: best }; },
    },
    driverTop: {
      begin: () => ({}), end: (api) => ({ logData: { angle: +AN.needleAngle(api.S.aimDir, AN.siteGeom(api.S.site, api.S.pose).normal).toFixed(1) } }),
      // Screen-space solve: the needle direction (within 80° of the surface normal) whose projected driver top is under the pointer.
      move(api, e) {
        const S = api.S, [lx, ly] = api.R.toLocal(e.clientX, e.clientY), nrm = AN.siteGeom(S.site, S.pose).normal, L = 0.13;
        const b1 = AN.norm(Math.abs(nrm[0]) < 0.9 ? AN.cross(nrm, [1, 0, 0]) : AN.cross(nrm, [0, 1, 0])), b2 = AN.cross(nrm, b1);
        const prev = AN.scl(S.aimDir, -1), dirAt = (t, a) => AN.add(AN.scl(nrm, Math.cos(t)), AN.scl(AN.add(AN.scl(b1, Math.cos(a)), AN.scl(b2, Math.sin(a))), Math.sin(t)));
        const cost = (u) => { const q = api.R.project(AN.add(S.seatPos, AN.scl(u, L))); return Math.hypot(q.x - lx, q.y - ly) + 12 * (1 - AN.dot(u, prev)); };
        let best = { c: 1e9, t: 0, a: 0 };
        for (let t = 0; t <= 76 * DEG; t += 4 * DEG) for (let a = 0; a < TAU; a += 8 * DEG) { const c = cost(dirAt(t, a)); if (c < best.c) best = { c, t, a }; }
        for (let t = best.t - 4 * DEG; t <= best.t + 4 * DEG; t += DEG) for (let a = best.a - 8 * DEG; a <= best.a + 8 * DEG; a += DEG) { if (t < 0 || t > 80 * DEG) continue; const c = cost(dirAt(t, a)); if (c < best.c) best = { c, t, a }; }
        S.aimDir = AN.scl(AN.norm(dirAt(best.t, best.a)), -1);
      },
    },
    driverPush: {
      begin(api, e, h) { const H = h.H; return { ...axisCtx(api, e, H.driverBody, AN.add(H.driverBody, AN.scl(H.u, -0.03))), a0: api.S.advM }; },
      move(api, e, c) { const L = SITES[api.S.site].tissueM; api.S.advM = clamp(c.a0 + axisFrac(api, c, e) * 0.03, 0, L); },
      end(api) { const L = SITES[api.S.site].tissueM; if (api.S.advM >= L * 0.9) api.S.advM = L; return { logData: { advMm: +(api.S.advM * 1000).toFixed(1) } }; },
    },
    driverBody: {
      begin(api, e, h) { const H = h.H; return { ...axisCtx(api, e, H.driverBody, AN.add(H.driverBody, AN.scl(H.u, 0.06))), p0: api.S.driverPull }; },
      move(api, e, c) { api.S.driverPull = clamp(c.p0 + axisFrac(api, c, e) * 0.06, 0, 0.1); },
      end(api) { const pull = api.S.driverPull; if (pull < CONFIG.PULL_OFF_M) api.S.driverPull = 0; return { logData: { pull: +pull.toFixed(3) } }; },
    },
    stylet: {
      begin(api, e, h) { const H = h.H, u = H.u, e1 = AN.norm(Math.abs(u[1]) < 0.9 ? [u[2], 0, -u[0]] : [1, 0, 0]), e2 = AN.cross(u, e1); return { c: H.hub, u, e1, e2, prev: null }; },
      move(api, e, c) { const hit = api.R.planeHit(e.clientX, e.clientY, c.u, c.c); if (!hit) return; const r = AN.sub(hit, c.c), psi = Math.atan2(AN.dot(r, c.e2), AN.dot(r, c.e1)); if (c.prev != null) { let d = psi - c.prev; d -= TAU * Math.round(d / TAU); api.S.styletTurns = clamp(api.S.styletTurns + d / TAU, -1, 3); } c.prev = psi; },
      end: (api) => ({ logData: { turns: +api.S.styletTurns.toFixed(2) } }),
    },
    styletCarry: {
      begin: () => ({}), move(api, e) { const hit = api.R.planeHit(e.clientX, e.clientY, [0, 1, 0], [0, 0.19, 0]); if (hit) api.S.styletPos = hit; },
      end(api, e) { const sh = api.scene.handles(api.S).sharps, overSharps = api.R.screenDist(sh, e.clientX, e.clientY) <= api.T.snapPx * 1.3; if (!overSharps) api.S.styletPos = null; return { overSharps }; },
    },
    // Plunger: 0 = syringe full (at rest), 1 = all 10 mL pushed, < 0 = drawn back (aspiration). flushMl = pushed volume.
    plunger: {
      begin(api, e, h) { const H = h.H; return { ...axisCtx(api, e, H.plungerEmpty, H.plungerFull), f0: api.S.plunger }; },
      move(api, e, c) { const S = api.S, f = clamp(c.f0 + axisFrac(api, c, e), -0.15, 1); S.plunger = f; if (f <= -CONFIG.ASPIRATE_FRAC && S.flushMl <= 0.5) S.aspirated = true; S.flushMl = Math.max(S.flushMl, Math.max(0, f) * CONFIG.SYRINGE_ML); },
      end: (api) => ({ logData: { flushMl: +api.S.flushMl.toFixed(1), aspirated: api.S.aspirated } }),
    },
  },
  panels: {
    decide: { render: () => `<p class="ititle">Vascular access decision</p><p class="itext">Selected, not stated (D11).</p><div class="row"><button data-p="io">Establish IO access</button><button data-p="iv">Establish IV access</button><button data-p="none">No IV/IO access needed</button></div><div class="row"><button data-p="cancel">Back</button></div>` },
    sites: { render: (api) => `<p class="ititle">Choose the IO site</p><div class="row">${OFFERED.map((id) => `<button data-p="site:${id}">${esc(SITES[id].label)}</button>`).join('')}</div><div class="row"><button data-p="cancel">Back</button></div>` },
    fluid: {
      render(api) {
        const f = api.S.fluid, b = (k, label, on) => `<button data-p="${k}"${on ? ' aria-pressed="true"' : ''}>${on ? '✓ ' : ''}${esc(label)}</button>`;
        return `<p class="ititle">Fluid bag and tubing</p><p class="small">Bag: <b>${f.bag ? esc(f.bag === 'NS' ? 'NS 1000 mL' : 'LR 500 mL') : 'not chosen'}</b></p>
          <div class="row">${b('bag:NS', 'NS 1000 mL', f.bag === 'NS')}${b('bag:LR', 'LR 500 mL', f.bag === 'LR')}</div>
          <div class="row">${b('clamp', 'Close the roller clamp', f.clamp)}${b('covers', 'Remove the port covers', f.covers)}${b('spike', 'Spike the bag', f.spiked)}</div>
          <div class="row">${b('hang', 'Hang the bag', f.hung)}${b('chamber', 'Fill the drip chamber', f.chamber)}${b('prime', 'Prime the line (then clamp)', f.primed)}</div>
          <div class="row"><button class="primary" data-p="ready">Line ready</button><button data-p="cancel">Back</button></div>`;
      },
    },
    sitecheck: {
      render(api) { const S = api.S, ll = lowLight(S);
        const text = S.overdrilled ? 'Swelling around the site, firm, cooler than the surrounding skin.' : `No swelling${ll ? '' : ', no redness'}; same temperature as the surrounding skin; no bleeding or leak at the hub.${ll ? ' Colour not reliably seen in this light.' : ''}`;
        return `<p class="ititle">Site after the flush</p><p class="itext">${esc(text)}</p><div class="row"><button data-p="ok">Site OK — use the line</button><button data-p="infil">Fluid in the tissue — stop using this access</button></div>`; },
    },
    next: { render: () => `<p class="ititle">Connect for the next treatment</p><div class="row"><button data-p="blood">Prepare the line for a blood product (given under 081-000-1025)</button><button data-p="run">Connect NS or LR and run it</button><button data-p="patent">Keep the IO flushed and patent; nothing run</button></div><div class="row"><button data-p="cancel">Back</button></div>` },
    entry: {
      render: (api) => entryHtml({ sf600: 'SF 600', dd1380: 'DD 1380', emr: 'EMR' }[api.S.form] || 'Record', entryFields(api.S), 'Findings and treatments for this casualty.') + '<div class="row"><button data-p="cancel">Back</button></div>',
      collect: (el, api) => collectEntry(el, entryFields(api.S)),
    },
  },

  // ---------- after-action review ----------
  aarText(e, S) {
    const t = ERRORS[e.code]?.aar; if (!t) return ERRORS[e.code]?.coach || '';
    const d = { ...(e.detail || {}) }; if (e.code === 'OVER_TIME') { const tm = S.timers?.io; d.active = tm ? mmss((tm.t1 ?? S.simTime) - tm.t0) : '—'; }
    return t.replace(/\{(\w+)\}/g, (m, k) => (d[k] != null ? String(d[k]) : '—'));
  },
  aarNotes(api) {
    const S = api.S, v = VARIANTS[S.variant], li = [];
    li.push(`Scenario: ${v.label}${v.shock ? (S.blood ? ' (blood on hand)' : ' (no blood on hand)') : ''}.`);
    if (S.decision) li.push(`Access decision: ${{ io: 'establish IO', iv: 'establish IV', none: 'no IV/IO access' }[S.decision]} (expected: ${{ io: 'establish IO', iv: 'establish IV', none: 'no IV/IO access' }[v.correct]}).`);
    const seeded = Object.entries(S.contra); li.push(seeded.length ? `Contraindications this run: ${seeded.map(([id, c]) => `${SITES[id].label} — ${CONTRA[c].warning}`).join('; ')}.` : 'No site had a contraindication this run.');
    if (S.site) li.push(`Site used: ${SITES[S.site].label}${S.insertDeg != null ? `; needle ${S.insertDeg.toFixed(0)}° from perpendicular (${SITES[S.site].angleText})` : ''}.`);
    if (S.fluid?.bag) li.push(`Bag chosen: ${S.fluid.bag === 'NS' ? 'NS 1000 mL' : 'LR 500 mL'} (${S.variant === 'V3' ? 'LR or NS' : 'NS to prime and flush only'}).`);
    if (S.cart) li.push(`Cartridge: ${S.cart} (typical: yellow for the humerus, blue for the tibia; not scored).`);
    const exp = expectNext(S); if (S.decision === 'io' && exp) li.push(`Next treatment: ${S.next ? { blood: 'line prepared for blood product', run: 'NS/LR run', patent: 'kept flushed and patent' }[S.next] : 'not connected'} (expected: ${{ blood: 'line prepared for blood product', run: 'LR or NS connected', patent: 'kept flushed and patent, nothing run' }[exp]}).`);
    if (S.infilFound || S.errorLog.some((e) => e.code === 'MISREAD') || S.overdrilled) li.push('Fluid leaking into the tissue at an IO site: stop using that access and get new access (paraphrase of the CMC TXA skill instruction note).');
    li.push('On Table IV the IO is physically placed on a trainer; nothing is verbalized (TC 8-800 2-34a, 2-44; D11).');
    return `<h3>Run notes</h3><ul class="small" id="ioNotes">${li.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`;
  },
  debriefStats: (api) => { const S = api.S; return [['Site', S.site ? SITES[S.site].label : '—'], ['Release point', S.drilled || S.depthMm > 0 ? `${(S.depthMm - S.cortexMm).toFixed(1)} mm past give` : '—']]; },
  debugState: (api) => { const S = api.S; return { variant: S.variant, blood: S.blood, contra: S.contra, decision: S.decision, site: S.site, pose: S.pose, advMm: +(S.advM * 1000).toFixed(1), depthMm: +S.depthMm.toFixed(2), cortexMm: +S.cortexMm.toFixed(2), flushMl: +S.flushMl.toFixed(1), aspirated: S.aspirated, timers: S.timers }; },
  calibrate: (api, hit) => `${hit.part} · [${hit.point.map((v) => v.toFixed(3)).join(', ')}]`,
};
export default pkg;
