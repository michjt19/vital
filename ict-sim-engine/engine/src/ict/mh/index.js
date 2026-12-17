// ict/mh — package: ICT 081-000-0125 Treat Massive Hemorrhage (content: docs/doctrine-2026/content/081-000-0125.md, approved
// under D19, graded per D20: every checklist step is GO/NO-GO; not verified). Standalone ICT scenario (D12), separate from
// the tourniquet Additional skill: its own id, records and error codes.
// Offered variants: V1–V8. V9–V11 (SAM, CRoC, JETT junctional tourniquets) and overlay R (reposition) are not built.
import { CONFIG, MEASURES, TIMERS, ERRORS, TOOLS, QUESTION_BANK, VARIANTS, VARIANT_IDS, PHYS, CLASSES, MATERIALS, REGION_IDS, REGION_LABEL } from './config.js';
import { STEPS, OBJECTIVES, plan, GROUP_TITLES, GROUP_TEXT } from './steps.js';
import * as MD from './model.js';
import * as AN from './anatomy.js';
import { createScene } from './scene.js';
import { DEVICE_MODELS } from '../../engine/devices.js';
import { clamp, TAU, esc, mmss } from '../../engine/util.js';
import { rngFor, pick } from '../../engine/scenario.js';
import { entryHtml, collectEntry, missingFields } from '../../engine/docentry.js';

const TYPES = [
  { v: 'windlass', t: 'Windlass limb tourniquet' }, { v: 'ratchet', t: 'Ratchet limb tourniquet' }, { v: 'improvised', t: 'Improvised limb tourniquet' },
  { v: 'packing', t: 'Wound packing and bandage' }, { v: 'xstat', t: 'XSTAT and pressure dressing' }, { v: 'pdd', t: 'Wound packing and improvised junctional pressure device' },
];
const typeOf = (s) => { const v = VARIANTS[s.variant]; return v.kind === 'tq' ? v.dev : v.kind === 'pdd' ? 'pdd' : v.kind === 'xstat' && s.path !== 'gauze' ? 'xstat' : 'packing'; };
const AGENTS = ['Combat Gauze', 'Celox', 'ChitoGauze'];
const SITE_OPTS = VARIANT_IDS.map((id) => ({ v: id, t: VARIANTS[id].site }));

const times = (s) => Array.from({ length: Math.floor(s.simTime / 60) + 1 }, (_, i) => MD.clockString(i * 60)).reverse().map((c) => ({ v: c, t: c }));
const entryFields = (s) => [
  { id: 'type', label: 'Intervention', type: 'select', required: true, options: TYPES },
  { id: 'location', label: 'Location', type: 'select', required: true, options: SITE_OPTS },
  { id: 'time', label: 'Time applied', type: 'select', required: true, options: times(s) },
  { id: 'agent', label: 'Hemostatic used', type: 'select', required: true, options: [...AGENTS, 'XSTAT', 'None'].map((a) => ({ v: a, t: a })) },
  { id: 'release', label: 'Tourniquet release time', type: 'select', required: true, options: [{ v: 'none', t: 'Not released' }, ...times(s)] },
];

export const A = {
  ...AN, AN: AN.AN, ...MD,
  // DOC-02: required fields present, and each entry matches what was done in the run.
  checkEntry(f, s) {
    const fields = entryFields(s), wrong = missingFields(f, fields).map((l) => `${l.toLowerCase()} is empty`);
    const cmp = (id, want, label) => { if (f[id] && f[id] !== want) wrong.push(label); };
    cmp('type', typeOf(s), 'the intervention does not match what you applied');
    cmp('location', s.variant, 'the location does not match the wound');
    if (s.appliedAt != null) cmp('time', MD.clockString(s.appliedAt), 'the time applied does not match');
    cmp('agent', s.agent || 'None', 'the hemostatic entry does not match what you used');
    cmp('release', s.conv?.released && s.conv.t1 != null ? MD.clockString(s.conv.t1) : 'none', 'the tourniquet release time does not match what you did');
    return { ok: true, set: { entry: { ...f } }, misses: wrong.length ? [{ code: 'MH_E_CARD', detail: { what: wrong.join('; ') } }] : [] };
  },
  // Items scored once, when the learner closes the scenario: the six-region sweep and the shock check (content §8.2).
  closingMisses(s) {
    const out = [], left = REGION_IDS.filter((r) => !s.swept[r]);
    if (left.length) out.push({ code: 'MH_E_SWEEP_INCOMPLETE', detail: { missing: left.map((r) => REGION_LABEL[r]).join(', ') }, step: 'H-03' });
    const sh = [!s.shock.mental && 'mental status not checked', !s.shock.radial && 'radial pulse not felt'].filter(Boolean);
    if (sh.length) out.push({ code: 'MH_E_SHOCK_MISSING', detail: { missing: sh.join(', ') }, step: 'H-05' });
    return out;
  },
};

const TASK = {
  title: CONFIG.TASK.title, short: 'Treat massive hemorrhage', number: CONFIG.TASK.number, mos: ['68W'], verified: false,
  equipment: ['Gloves', 'Trauma shears', 'CoTCCC limb tourniquets (windlass, ratchet)', 'Cravats and rods', 'Hemostatic gauze', 'XSTAT', 'Pressure and elastic bandages', 'Tape', 'Improvised pressure delivery device', 'Permanent marker', 'DD 1380 (practice card)', 'Watch'],
  cautions: ['A limb tourniquet in Tactical Field Care goes on skin, 2–3 inches above the bleeding site (TCCC §3a).',
    'A second limb tourniquet goes side-by-side with the first, never below it.',
    'XSTAT is not used in the neck and is never removed in the field.',
    'Do not loosen a tourniquet just to check it. A conversion has its own conditions and its own steps.'],
  conditions: 'Tactical Field Care, casualty behind cover, one wound that varies from run to run. Aid bag as described in the scenario. Day light. No assistant.',
  standards: 'Identify the massive hemorrhage, control it by the Module 6 checklist for the wound, reassess, and document on the practice DD 1380. Every checklist step counts: a missed step is a NO-GO for its measure. Task times are not shown during the run; they are reported in the after-action review (Simulation Guide pauses not counted).',
  controls: ['<b>Drag</b> kit items onto the casualty or onto Your hands.', '<b>Buttons</b> on the step card: speak to the casualty, decisions, actions with your hands, the practice card.',
    '<b>Drag</b> the band to slide it, the free end to take out slack, the rod in circles to tighten, the ratchet lever up and down.', '<b>Hold</b> the button to feed gauze, deploy XSTAT or wrap a bandage (Space also works).', 'Pressure and tourniquet release have a “keep going” button that moves the scenario clock on.'],
  scopeIn: ['Blood sweep, exposure, direct pressure and wound classification (Measure 1)', 'Windlass, ratchet and improvised limb tourniquets; wound packing with a pressure bandage; XSTAT; neck, axillary and improvised inguinal control (Measure 2)', 'Distal-pulse reassessment and the keep-or-convert decision with conversion (Measure 3)', 'Practice DD 1380 and attaching it (Measure 4)'],
  scopeOut: ['Junctional tourniquet devices (SAM, CRoC, JETT): not built yet', 'Repositioning a Care Under Fire tourniquet: not built yet', 'Low-light option: not built yet', 'Fluid or blood resuscitation (081-000-0231, 081-000-1025) and the 9-line'],
  refs: CONFIG.TASK.refs.map((r) => r.text),
  summary: 'Find a life-threatening bleed, expose it, hold pressure and control it with the method the wound calls for. Reassess what you did, decide whether a limb tourniquet is kept or converted, and document on a practice DD 1380.',
  safety: ['Sweep every region, even when one bleed is obvious.', 'Pressure while you get the device ready.', 'Still bleeding, or a pulse beyond a limb tourniquet, means you are not done.', 'Hold gauze packing for 3 full minutes.', 'Training aid only: supplements hands-on training; follow current guidelines and unit SOP.'],
  modelNote: 'Vital signs, shock timing, device response (turns, clicks), gauze fill rates and placement margins are simulator design values, not publication standards.',
};

const P = (S) => PHYS.states[MD.shockState(S)];
const onWound = (info, S, r) => (info.point && AN.dist(info.point, AN.site(S.variant).pos) <= r) || info.px(AN.site(S.variant).pos) <= 70;
const DISTAL = { V1: ['foot', 'l'], V2: ['hand', 'r'], V3: ['foot', 'l'], V4: ['hand', 'r'], V5: ['foot', 'l'], V8: ['foot', 'r'] };
const axisCtx = (api, e, a, b) => { const pa = api.R.project(a), pb = api.R.project(b), [lx, ly] = api.R.toLocal(e.clientX, e.clientY); return { v: [pb.x - pa.x, pb.y - pa.y], s0: [lx, ly] }; };
function twist(key) {
  return {
    begin(api, e, h) { return { c: api.scene.handles(api.S)[key + 'Center'], prev: null }; },
    move(api, e, c) {
      const hit = api.R.planeHit(e.clientX, e.clientY, [0, 1, 0], c.c); if (!hit) return;
      const psi = Math.atan2(hit[0] - c.c[0], hit[2] - c.c[2]);
      if (c.prev != null) { let d = psi - c.prev; d -= TAU * Math.round(d / TAU); const k = key === 'rod2' ? 'tq2' : 'tq'; api.S[k] = { ...api.S[k], turns: Math.min(MD.MAX_TURNS, api.S[k].turns + Math.abs(d) / TAU) }; }
      c.prev = psi;
    },
    end: (api) => ({ logData: { turns: +api.S[key === 'rod2' ? 'tq2' : 'tq'].turns.toFixed(2) } }),
  };
}
const btns = (title, note, items) => `<p class="ititle">${esc(title)}</p>${note ? `<p class="itext">${esc(note)}</p>` : ''}<div class="row">${items.map(([p, t]) => `<button data-p="${esc(p)}">${esc(t)}</button>`).join('')}</div><div class="row"><button data-p="cancel">Back</button></div>`;

const pkg = {
  id: 'mh-0125', kind: 'ict', version: CONFIG.VERSION, TASK, MODES: CONFIG.MODES, QUIZ: CONFIG.QUIZ, A, ERRORS, TOOLS, STEPS, OBJECTIVES, QUESTION_BANK,
  MEASURES, TIMERS, GROUP_TITLES, GROUP_TEXT, plan, skipChain: true,
  // D14 0125-4: the wound type is seeded, and the learner may pick one. The start profile is never offered.
  setupOptions: [{ key: 'variant', label: 'Wound type', options: [{ v: '', t: 'Random (any wound type)' }, ...VARIANT_IDS.map((id) => ({ v: id, t: VARIANTS[id].label }))] }],
  zones: ['hands'], zoneDone: (S) => !!S.glovesOn,
  createScene, heroTool: 'tq',
  toolModel: (id) => (['gloves', 'palpate', 'tq', 'marker', 'tape', 'dd1380'].includes(id) ? DEVICE_MODELS[id]() : id === 'bandage' ? DEVICE_MODELS.dressing() : null),

  // Seeded set-up: wound variant and start profile. setup (tests / reproducible runs) may fix either; logged on sim_start.
  newState(seed, setup) {
    const rv = rngFor(seed, 1), rp = rngFor(seed, 2);
    const variant = setup?.variant && VARIANTS[setup.variant] ? setup.variant : pick(rv, VARIANT_IDS);
    const profile = setup?.profile === 'A' || setup?.profile === 'B' ? setup.profile : rp() < PHYS.pA ? 'A' : 'B';
    return { variant, profile, U: PHYS[profile === 'A' ? 'profileA' : 'profileB'].U0, lastT: 0,
      glovesOn: false, exposed: false, armLift: 0, bridged: false, klass: null, material: null, path: null,
      swept: {}, shock: {}, done: {}, tq: null, tq2: null, materialOk: null, strapPick: null, pdd: null, hipTq: null,
      agent: null, pack: null, pressing: null, pad: false, wrap: null, applicator: null, xstat: null, notControlled: false,
      pulseCheck: null, underSince: null, recurred: false, decision6: null, conv: null, bleedStopAt: null,
      appliedAt: null, timeMarked: null, markWhere: null, entry: null, documented: false, attached: false, handoff: null };
  },
  runInfo: (S) => ({ variant: S.variant, profile: S.profile }),
  // Remedial practice of one step: put the run on a variant and branch that contains it.
  practiceSetup(S, id) {
    const m = /^V(\d)/.exec(id);
    if (m) S.variant = 'V' + m[1]; else if (/^(RA|CV)/.test(id)) S.variant = 'V1';
    if (/^CV/.test(id)) { S.profile = 'A'; S.decision6 = 'convert'; }
    if (/^V(4-09|6-10|7-11|8-10)$/.test(id)) S.notControlled = true;
    if (id.startsWith('V5')) { S.path = 'xstat'; if (id === 'V5-06') S.applicator = 'xs12'; }
  },

  tick(api, dt) {
    const S = api.S, P0 = PHYS;
    const elapsed = S.simTime - S.lastT; S.lastT = S.simTime;
    if (elapsed > 0) S.U += elapsed * MD.exposureRate(S, AN);
    if (S.holding === 'pack' && S.pack) { const h = (S.pack.holdSec || 0) + dt; S.pack = { ...S.pack, holdSec: h, heightIn: Math.min(P0.pack.maxIn, Math.max(0, (h - P0.pack.fillSec) * P0.pack.inPerSec)) }; }
    if (S.holding === 'xstat' && S.xstat) { const cap = P0.xstat[S.applicator || 'xs30']; S.xstat = { ...S.xstat, heightIn: Math.min(cap, S.xstat.heightIn + P0.xstat.inPerSec * dt) }; }
    if (S.holding === 'wrap') { const w = S.wrap || { tension: 0, turns: 0 }; S.wrap = { ...w, turns: w.turns + dt }; }
    if (S.tq && (VARIANTS[S.variant].kind === 'tq') && !S.conv) {
      const bf = MD.bleedFrac({ ...S, recurred: false }, AN);
      if (bf === 0 && MD.distalPulse(S)) { if (S.underSince == null) S.underSince = S.simTime; else if (!S.recurred && S.simTime - S.underSince >= P0.recurSec) { S.recurred = true; api.log('physio', { transition: 'recurrence' }); } }
      else { S.underSince = null; if (!MD.distalPulse(S)) S.recurred = false; }
    }
    if (S.bleedStopAt == null && (S.tq || S.pack || S.xstat) && MD.bleedFrac(S, AN) === 0) { S.bleedStopAt = S.simTime; api.log('bleeding_stopped'); }
  },
  holds: {
    pack: { label: 'HOLD<br>TO PACK', sound: false, meter: (api) => ({ load: api.M.coaching ? Math.min(1, (api.S.pack?.heightIn || 0) / 3) : api.S.holding ? 0.5 : 0, text: api.M.coaching ? `Gauze above the skin: ${(api.S.pack?.heightIn || 0).toFixed(1)} in` : 'Packing' }) },
    xstat: { label: 'HOLD<br>TO DEPLOY', sound: false, meter: (api) => ({ load: api.S.holding ? 0.5 : 0, text: api.M.coaching ? `Fill: ${(api.S.xstat?.heightIn || 0).toFixed(1)} in` : 'Deploying' }) },
    wrap: { label: 'HOLD<br>TO WRAP', sound: false, meter: (api) => ({ load: api.S.wrap?.tension || 0, text: api.M.coaching ? `Tension ${Math.round((api.S.wrap?.tension || 0) * 100)}% · ${(api.S.wrap?.turns || 0).toFixed(1)} turns` : 'Tension' }) },
  },

  // ---------- reveal-on-assessment and always-available actions (D11; content §2.3 P-2) ----------
  freeActions: (S) => [
    { id: 'talk', label: 'Speak to the casualty' }, { id: 'sweepBack', label: 'Tilt and sweep the back' }, { id: 'watch', label: 'Check your watch' },
    ...(S.mode === 'evaluation' && VARIANTS[S.variant].kind === 'tq' && S.tq?.locked && !S.decision6 ? [{ id: 'scar', label: 'Loosen the tourniquet to check it' }] : []),
    ...(S.mode === 'evaluation' && S.xstat?.heightIn > 0 ? [{ id: 'xremove', label: 'Remove the XSTAT sponges' }] : []),
  ],
  assess(api, input) {
    const S = api.S, p = P(S), v = VARIANTS[S.variant], sweepText = (r) => (r === v.region ? `Sweep, ${REGION_LABEL[r]}: your glove comes back bloody.` : `Sweep, ${REGION_LABEL[r]}: no blood on your glove.`);
    if (input.kind === 'action') {
      switch (input.id) {
        case 'talk': S.shock = { ...S.shock, mental: true }; return { id: 'mental', text: `Mental status: ${p.mental}` };
      case 'sweepBack': if (!S.glovesOn && !S.errorLog.some((e) => e.code === 'MH_E_NO_BSI')) api.error('MH_E_NO_BSI'); S.swept = { ...S.swept, posterior: true }; return { id: 'sweep_posterior', text: sweepText('posterior') };
        case 'watch': return { id: 'watch', text: `Your watch: ${MD.clockString(S.simTime)}` };
        case 'scar': api.error('MH_E_TRAINING_SCAR'); return { id: 'scar', text: 'You ease the tourniquet off and take it up again.' };
        case 'xremove': api.error('MH_E_XSTAT_REMOVED'); return { id: 'xremove', text: 'The sponges are left in place.' };
        default: return null;
      }
    }
    const { tool, info } = input; if (info.target !== 'body') return null;
    const part = info.part, st = api.step; if (['sweep', 'shears', 'press', 'palpate'].includes(tool) && !S.glovesOn && !S.errorLog.some((e) => e.code === 'MH_E_NO_BSI')) api.error('MH_E_NO_BSI');
    if (tool === 'sweep') { const r = AN.regionOf(info); S.swept = { ...S.swept, [r]: true }; return { id: 'sweep_' + r, text: sweepText(r) }; }
    if (tool === 'shears') {
      if (S.exposed) return { id: 'exposed', text: 'The wound is already exposed.' };
      if (!onWound(info, S, 0.22)) return { id: 'shears_none', text: 'No wound under the clothing there.' };
      if (S.variant === 'V7' && S.armLift < 0.8) return { id: 'shears_arm', text: 'The arm is lying against the body; you cannot see into the armpit.' };
      S.exposed = true; return { id: 'exposed', text: `${v.site}: clothing cut away. A wound with active bleeding is visible.`, marks: 'H-03' };
    }
    if (tool === 'press') {
      if (!onWound(info, S, api.T.regionM)) { api.error('MH_E_WRONG_REGION'); return { id: 'press_none', text: 'There is no bleeding under your hand.' }; }
      S.bridged = true; return { id: 'press', text: 'Firm pressure on the bleed. It slows but does not stop.', marks: 'H-04' };
    }
    if (tool === 'xstat' && S.variant === 'V6') { api.error('MH_E_XSTAT_SITE'); return { id: 'xstat_neck', text: 'The wound is in the neck. No change.' }; }
    if (tool === 'palpate') {
      const d = DISTAL[S.variant], controlled = S.tq || S.wrap;
      const isDistal = d && info.side === d[1] && (part === d[0] || (d[0] === 'foot' && part === 'leg' && info.point[0] > AN.AN.joints['foot_' + d[1]][0] - 0.09) || (d[0] === 'hand' && part === 'forearm' && info.point[0] > AN.AN.joints.hand_r[0] - 0.06));
      if (isDistal && controlled) {
        const present = MD.distalPulse(S); S.pulseCheck = { present, t: S.simTime };
        if (d[0] === 'hand') S.shock = { ...S.shock, radial: true, deviceArm: true };
        return { id: 'distal', text: `${d[0] === 'hand' ? 'Radial pulse, injured arm' : 'Pulse at the foot, injured leg'}: ${present ? 'present.' : 'not palpable.'}` };
      }
      if (part === 'hand' || (part === 'forearm' && info.point[0] > AN.AN.joints[`hand_${info.side}`][0] - 0.07)) {
        S.shock = { ...S.shock, radial: true };
        return { id: 'radial', text: p.radial ? `Radial pulse ${p.radial}; ${p.hr} /min counted.` : 'No radial pulse felt.' };
      }
      return { id: 'none', text: 'Nothing further found on this check.' };
    }
    if (tool === 'look') {
      if (st.tools?.includes('look') && onWound(info, S, 0.22)) return null; // a checklist look at the wound belongs to the step
      if (part === 'head') return { id: 'airway', text: S.variant === 'V6' ? (MD.shockState(S) === 'S3' ? 'Airway patent, no stridor.' : 'Airway patent: speaking in full sentences, no stridor, no expanding swelling.') : 'Nothing further seen.' };
      if (onWound(info, S, 0.1)) { if (!S.exposed) return { id: 'wound', text: 'Clothing here is soaked with blood. You cannot see the wound.' }; const bf = MD.bleedFrac(S, AN); return { id: 'wound', text: bf === 0 ? 'No active bleeding seen.' : bf < 0.6 ? 'Blood is still running, more slowly.' : 'Heavy active bleeding.' }; }
      if (part === 'torso') return { id: 'resp', text: `Respirations ${p.rr} /min. Skin: ${p.skin}` };
      return { id: 'none', text: 'Nothing further seen.' };
    }
    return null;
  },

  instructionExtra(api) {
    const S = api.S, st = api.step;
    if (st.group === 'first') return `<p class="kbd">${esc(VARIANTS[S.variant].brief)}</p>`;
    return st.hold ? '<p class="kbd">Hold the button on screen (or Space).</p>' : '';
  },
  gestures: {
    armLift: {
      begin(api, e) { const [x, y] = api.R.toLocal(e.clientX, e.clientY); return { x, y, a0: api.S.armLift }; },
      move(api, e, c) { const [x, y] = api.R.toLocal(e.clientX, e.clientY); api.S.armLift = clamp(c.a0 + Math.hypot(x - c.x, y - c.y) / 160, 0, 1); },
      end: (api) => ({ logData: { lift: +api.S.armLift.toFixed(2) } }),
    },
    band: {
      begin(api, e) { const L = AN.limbOf(api.S.variant); return { ...axisCtx(api, e, L.P, L.D), s0m: api.S.tq.s }; },
      move(api, e, c) { const [lx, ly] = api.R.toLocal(e.clientX, e.clientY), L = AN.limbOf(api.S.variant), vv = c.v[0] ** 2 + c.v[1] ** 2 || 1;
        api.S.tq = { ...api.S.tq, s: clamp(c.s0m + ((lx - c.s0[0]) * c.v[0] + (ly - c.s0[1]) * c.v[1]) / vv * L.len, 0, L.len) }; },
      end: (api) => ({ logData: { proxIn: +AN.proxIn(api.S.variant, api.S.tq.s).toFixed(2) } }),
    },
    tail: {
      begin(api, e) { const [x, y] = api.R.toLocal(e.clientX, e.clientY); return { x, y, t0: api.S.tq.tension }; },
      move(api, e, c) { const [x, y] = api.R.toLocal(e.clientX, e.clientY); api.S.tq = { ...api.S.tq, tension: clamp(c.t0 + Math.hypot(x - c.x, y - c.y) / 140, 0, 1) }; },
      end: (api) => ({ logData: { tension: +api.S.tq.tension.toFixed(2) } }),
    },
    rod: twist('rod'),
    rod2: twist('rod2'),
    // Ratchet lever: every 28 px of up-and-down travel is one click. On RA-01 with a second tourniquet, rod2 works that one.
    lever: {
      begin(api, e) { return { y: api.R.toLocal(e.clientX, e.clientY)[1], acc: 0 }; },
      move(api, e, c) { const y = api.R.toLocal(e.clientX, e.clientY)[1]; c.acc += Math.abs(y - c.y); c.y = y; const n = Math.floor(c.acc / 28); if (n > 0) { c.acc -= n * 28; api.S.tq = { ...api.S.tq, clicks: Math.min(PHYS.ratchet.max, api.S.tq.clicks + n) }; } },
      end: (api) => ({ logData: { clicks: api.S.tq.clicks } }),
    },
    wrapTail: {
      begin(api, e) { const [x, y] = api.R.toLocal(e.clientX, e.clientY); return { x, y }; },
      move(api, e, c) { const [x, y] = api.R.toLocal(e.clientX, e.clientY); api.S.wrap = { turns: 0, ...api.S.wrap, tension: clamp(Math.hypot(x - c.x, y - c.y) / 200, 0, 1) }; },
      end: (api) => ({ logData: { tension: +(api.S.wrap?.tension || 0).toFixed(2) } }),
    },
  },
  panels: {
    classify: {
      render: (api) => (api.S.klass
        ? btns('What will you control it with?', `Classified: ${CLASSES.find((c) => c.id === api.S.klass).t}.`, MATERIALS.filter((m) => m.in.includes(api.S.variant)).map((m) => ['mat:' + m.id, m.t]))
        : btns('What kind of bleed is this?', 'Decide from what you have seen on the casualty.', CLASSES.map((c) => ['class:' + c.id, c.t]))),
    },
    fasten: { render: () => btns('Fasten the band', 'Where does the band end up?', [['clips', 'Fastened across the rod and its clips'], ['clear', 'Fastened back on itself, clear of the clips']]) },
    materials: {
      render: (api) => (api.S.strapPick
        ? btns('Choose the rod', '', [['rod:pen', 'Plastic pen, 3 in long'], ['rod:wood', 'Hardwood stick, ½ in thick, 5 in long'], ['rod:ziptie', 'Zip tie']])
        : btns('Choose the strap', '', [['strap:belt', 'Leather belt'], ['strap:bootlace', 'Bootlace'], ['strap:cravat', 'Cravat, 50 in long, folded 2 in wide'], ['strap:wire', 'Commo wire']])),
    },
    agent: { render: () => btns('Open the packing material', 'Hemostatic dressings in your bag:', AGENTS.map((a) => ['agent:' + a, a])) },
    press: {
      render(api) {
        const S = api.S, held = S.pressing ? S.simTime - S.pressing.t0 : 0;
        return btns('Firm pressure on the wound', `Your watch: ${MD.clockString(S.simTime)}. Pressure started at ${MD.clockString(S.pressing?.t0 ?? S.simTime)}.${api.M.coaching ? ` Held so far: ${mmss(held)}.` : ''}`, [['wait', 'Keep holding (30 seconds)'], ['lift', 'Stop: move on']]);
      },
    },
    applicator: { render: () => btns('Ready an applicator', '', [['xs30', 'XSTAT 30: draw the handle out until it locks'], ['xs12', 'XSTAT 12: take the applicator out']]) },
    hiptq: { render: () => btns('Tourniquet for the hips', '', [['one', 'One limb tourniquet on its own'], ['two', 'Two limb tourniquets, joined end to end']]) },
    decide6: { render: () => btns('This tourniquet', 'Selected, not stated (D11).', [['keep', 'Keep the tourniquet on'], ['convert', 'Convert to packing and a pressure bandage']]) },
    release: {
      render(api) {
        const S = api.S, c = S.conv || { steps: 0 };
        const seen = c.released ? (c.controlled ? 'The tourniquet is loose. No blood is coming through the bandage.' : 'The tourniquet is loose. Blood is coming through the bandage.') : c.retightened ? 'Tourniquet retightened. The bleeding has stopped.' : c.steps ? 'The tourniquet is partly loosened.' : 'The tourniquet is tight.';
        return btns('Release the tourniquet', `${seen} Your watch: ${MD.clockString(S.simTime)}.`, [['loosen', 'Loosen a little'], ['wait', 'Watch the bandage for 15 seconds'], ...(c.released ? [['retighten', 'Retighten the tourniquet']] : []), ['done', 'Finished']]);
      },
    },
    entry: {
      render: (api) => entryHtml('DD 1380', entryFields(api.S), 'Practice DD 1380 — training aid, not a record of care') + '<div class="row"><button data-p="cancel">Back</button></div>',
      collect: (el, api) => collectEntry(el, entryFields(api.S)),
    },
    handoff: {
      render: () => entryHtml('Hand-off', [{ id: 'report', label: 'Report', type: 'text' }], 'Not scored.') + '<div class="row"><button data-p="cancel">Back</button></div>',
      collect: (el) => collectEntry(el, [{ id: 'report', type: 'text' }]),
    },
  },

  // ---------- after-action review ----------
  aarText(e) {
    const t = ERRORS[e.code]?.aar; if (!t) return ERRORS[e.code]?.coach || '';
    return t.replace(/\{(\w+)\}/g, (m, k) => (e.detail?.[k] != null ? String(e.detail[k]) : '—'));
  },
  aarNotes(api) {
    const S = api.S, v = VARIANTS[S.variant], li = [], crit = S.errorLog.filter((e) => e.critical);
    li.push(`Wound type: ${v.label} (${v.site.toLowerCase()}).`);
    li.push(S.profile === 'A' ? 'Casualty this run: not in shock.' : 'Casualty this run: in shock from the start. This task does not include resuscitation (081-000-0231, 081-000-1025).');
    if (crit.length) li.push(`Critical items missed first: ${[...new Set(crit.map((e) => ERRORS[e.code]?.title))].join('; ')}.`);
    if (S.bleedStopAt != null) li.push(`Time to bleeding stopped: ${mmss(S.bleedStopAt)} from arrival (not scored).`);
    if (v.kind === 'tq' && S.decision6) li.push(`Keep or convert: you chose to ${S.decision6}; expected to ${S.profile === 'A' ? 'convert' : 'keep'}.`);
    if (S.shock.deviceArm) li.push('Coaching, not scored: a radial pulse felt on the arm with the device reflects the device. Take the shock check on the uninjured arm (TCCC §3d).');
    if (S.xstat && S.path !== 'gauze' && !S.xstat.pressed) li.push('Coaching, not scored: pressure on XSTAT is optional under TCCC 2026; holding it is good practice (TCCC §3b).');
    if (S.agent && S.agent !== 'XSTAT') li.push('Combat Gauze is first choice; Celox and ChitoGauze are acceptable (TCCC §3b(1)).');
    li.push('On Table IV every step is physically performed; practise on a manikin with your unit trainer (D11; TC 8-800 2-44).');
    return `<h3>Run notes</h3><ul class="small" id="mhNotes">${li.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`;
  },
  debriefStats: (api) => [['Wound type', VARIANTS[api.S.variant].label]],
  debugState: (api) => { const S = api.S; return { variant: S.variant, profile: S.profile, U: +S.U.toFixed(1), bf: MD.bleedFrac(S, AN), pulse: MD.distalPulse(S), tq: S.tq, pack: S.pack, timers: S.timers }; },
  calibrate: (api, hit) => `${hit.part} · [${hit.point.map((x) => x.toFixed(3)).join(', ')}]`,
};
export default pkg;
