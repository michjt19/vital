// ict/nd — Additional skill (Non-ICT, decisions.md D4): Needle Chest Decompression (Tactical Field Care). No task number.
// Id was 'nd-ncd' before D4; old records resolve through engine/aliases.js.
import { CONFIG, A, ERRORS, TOOLS, STEPS, OBJECTIVES, QUESTION_BANK } from './config.js';
import { createScene } from './scene.js';
import { DEVICE_MODELS } from '../../engine/devices.js';
import { clamp, TAU, DEG } from '../../engine/util.js';
import * as N from './anatomy.js';

const TASK = {
  title: CONFIG.TASK.title, short: 'Needle chest decompression', mos: ['68W'], verified: false,
  equipment: ['Gloves', 'Stethoscope', 'Alcohol pad', 'Vented chest seal', CONFIG.NEEDLES.n14.label, CONFIG.NEEDLES.n10.label, 'Sharps container', 'TCCC card (DD 1380)'],
  cautions: [
    'BSI: gloves before contact with the wound or casualty.',
    'Sharps: the needle goes directly into a sharps container after withdrawal.',
    'Never insert medial to the nipple line, and never direct the needle toward the heart.',
    'Decompress the side of the injury. Do not delay for shock or tracheal deviation.',
  ],
  conditions: 'Tactical Field Care (no active threat). Adult casualty with a gunshot wound to the right anterior chest, vented chest seal already applied, now with progressive respiratory distress. Chest exposed. Kit: gloves, stethoscope, alcohol pads, 14 G and 10 G × 3.25 in needle/catheter units, sharps container, TCCC Casualty Card (DD 1380).',
  standards: 'Seal burped first; tension pneumothorax recognized and the injured side treated without delay; a 10/14 G × 3.25 in unit inserted at the 5th ICS AAL or 2nd ICS MCL (not medial to the nipple line), over the top of the lower rib, 90° to the chest wall, to the hub; held 5–10 s; needle removed into sharps, catheter left in place; casualty reassessed and the procedure documented — in sequence, with no critical errors.',
  controls: ['<b>Drag</b> kit items onto the casualty or the zones at the left (hands, patient record).', '<b>Drag the seal tab</b> to burp the seal. <b>Drag the back of the needle</b> to aim; <b>push the hub</b> in to insert.', '<b>Hold</b> the HOLD button (or Space) for 5–10 s; <b>pull</b> the needle out and <b>carry</b> it to the sharps container.'],
  scopeIn: ['Suspected tension pneumothorax after a chest seal', 'Lateral (5th ICS AAL) and anterior (2nd ICS MCL) sites', 'Device selection, angle, depth, hold, needle/catheter handling', 'Reassessment and TCCC card documentation'],
  scopeOut: ['Finger thoracostomy and chest tubes', 'Bilateral NDC in traumatic arrest (covered in the knowledge check)', 'Repeat or second-site NDC (knowledge check)', 'Pediatric casualties'],
  refs: CONFIG.TASK.refs.map((r) => r.text),
  summary: 'Needle decompression for suspected tension pneumothorax in Tactical Field Care: burp the chest seal, recognize the indication and side, choose and prep the 5th ICS AAL or 2nd ICS MCL, insert a 10/14 G × 3.25 in unit perpendicular to the chest wall over the lower rib to the hub, hold 5–10 s, remove the needle into sharps, leave the catheter in place, reassess for success and document.',
  safety: ['Burp or remove the seal first; if distress persists, decompress — do not wait for shock.', 'Injured side only (both sides in traumatic arrest).', 'Never medial to the nipple line; never toward the heart.', 'Over the top of the lower rib; 90° to the chest wall; all the way to the hub; hold 5–10 s.', 'Needle straight to sharps; leave the catheter in place; reassess and repeat with a new needle if distress returns.', 'VITAL supplements hands-on training; follow current TCCC guidelines and unit SOP.'],
  modelNote: 'Landmarks are located from the 3D body by a documented proportion model (LANDMARK_MODEL), and vitals recovery is compressed in time — teaching models, not patient-specific anatomy or physiology.',
};

const axisCtx = (api, e, a, b) => { const pa = api.R.project(a), pb = api.R.project(b), [lx, ly] = api.R.toLocal(e.clientX, e.clientY); return { v: [pb.x - pa.x, pb.y - pa.y], s0: [lx, ly] }; };
const axisFrac = (api, c, e) => { const [lx, ly] = api.R.toLocal(e.clientX, e.clientY), d = [lx - c.s0[0], ly - c.s0[1]], vv = c.v[0] ** 2 + c.v[1] ** 2 || 1; return (d[0] * c.v[0] + d[1] * c.v[1]) / vv; };

const pkg = {
  id: 'skill-ncd', kind: 'skill', version: '0.9.0', TASK, MODES: CONFIG.MODES, QUIZ: CONFIG.QUIZ, A, ERRORS, TOOLS, STEPS, OBJECTIVES, QUESTION_BANK,
  zones: ['hands', 'record'], zoneDone: (S, z) => (z === 'hands' ? S.glovesOn : !!S.documented),
  createScene, heroTool: 'n14',
  toolModel: (id) => DEVICE_MODELS[id]?.() || null,
  newState: () => ({ glovesOn: false, sealPeel: 0, sealBurped: false, assessed: null, site: null, prepPos: null, prepped: false, device: null, seatPos: null, needleOn: false,
    aimDir: null, aimed: false, depth: 0, decompressed: false, holdT: 0, holding: false, held: false, needlePull: 0, needleOut: false, needlePos: null, needleDisposed: false,
    reassessed: false, documented: null, relief: 0, decline: 0 }),
  tick(api, dt) {
    const S = api.S;
    if (S.pressing) S.holdT += dt;
    if (S.decompressed) S.relief = Math.min(1, S.relief + dt / 25); else S.decline = Math.min(6, S.decline + dt / 30); // untreated: SpO2 keeps falling
    if (!S.decompressed && S.depth >= CONFIG.HISS_DEPTH && !S.hissLogged) { S.hissLogged = true; api.log('pleura_entered', { depth: +S.depth.toFixed(2) }); }
  },
  holds: {
    hold: { label: 'HOLD<br>IN PLACE', sound: false,
      start(api) { api.S.pressing = true; api.S.holdT = 0; }, end(api) { api.S.pressing = false; },
      meter(api) { const t = api.S.holdT; return { load: clamp(t / CONFIG.HOLD_MAX_S, 0, 1), text: api.S.pressing ? `${t.toFixed(1)} s${api.M.coaching ? (t >= CONFIG.HOLD_MIN_S ? ' — OK to release' : ' — keep holding') : ''}` : 'Hold time' }; } },
  },
  hud(api) { const v = A.vitals(api.S); return `<div class="stat ${v.spo2 < 90 ? 'crit' : ''}"><small>SpO₂</small><b>${v.spo2}%</b></div><div class="stat ${v.rr > 28 ? 'warn' : ''}"><small>RR</small><b>${v.rr}</b></div>`; },
  instructionExtra: (api) => (api.step.hold ? '<p class="kbd keys">Keyboard: hold Space.</p>' : api.step.id === 'S6' && api.M.coaching ? '<p class="kbd">Green line = true perpendicular to the chest wall here.</p>' : ''),
  gestures: {
    sealTab: {
      begin(api, e, h) { const n = N.AN.woundNormal; return { ...axisCtx(api, e, h.H.sealTab, N.add(h.H.sealTab, N.scl(n, 0.05))), p0: api.S.sealPeel }; },
      move(api, e, c) { api.S.sealPeel = clamp(c.p0 + axisFrac(api, c, e) * 1.0, 0, 1); },
      end(api) { const p = api.S.sealPeel; if (p < CONFIG.SEAL_PEEL) api.S.sealPeel = 0; return { logData: { peel: +p.toFixed(2) } }; },
    },
    needleTop: {
      begin: () => ({}), end: (api) => { const S = api.S, n = N.AN.sites[S.site].normal; return { logData: { perpErr: +N.perpErrDeg(S.aimDir, n).toFixed(1), medialTilt: +N.medialTiltDeg(S.aimDir, n).toFixed(1) } }; },
      // Screen-space solve: the needle direction (within 80° of the outward normal) whose back end lands under the pointer.
      move(api, e) {
        const S = api.S, [lx, ly] = api.R.toLocal(e.clientX, e.clientY), nrm = N.AN.sites[S.site].normal, L = 0.12;
        const b1 = N.norm(N.cross(nrm, Math.abs(nrm[0]) < 0.9 ? [1, 0, 0] : [0, 0, 1])), b2 = N.cross(nrm, b1), prev = N.scl(S.aimDir, -1);
        const dirAt = (t, a) => N.add(N.scl(nrm, Math.cos(t)), N.scl(N.add(N.scl(b1, Math.cos(a)), N.scl(b2, Math.sin(a))), Math.sin(t)));
        const cost = (u) => { const q = api.R.project(N.add(S.seatPos, N.scl(u, L))); return Math.hypot(q.x - lx, q.y - ly) + 12 * (1 - N.dot(u, prev)); };
        let best = { c: 1e9, t: 0, a: 0 };
        for (let t = 0; t <= 76 * DEG; t += 4 * DEG) for (let a = 0; a < TAU; a += 8 * DEG) { const c = cost(dirAt(t, a)); if (c < best.c) best = { c, t, a }; }
        for (let t = best.t - 4 * DEG; t <= best.t + 4 * DEG; t += DEG) for (let a = best.a - 8 * DEG; a <= best.a + 8 * DEG; a += DEG) { if (t < 0 || t > 80 * DEG) continue; const c = cost(dirAt(t, a)); if (c < best.c) best = { c, t, a }; }
        S.aimDir = N.scl(N.norm(dirAt(best.t, best.a)), -1);
      },
    },
    needleHub: { // push along the needle axis: depth 0 → 1 (hub at skin)
      begin(api, e, h) { const H = h.H, L = A.needleLen(api.S); return { ...axisCtx(api, e, H.needleHub, N.add(H.needleHub, N.scl(H.u, -L))), d0: api.S.depth }; },
      move(api, e, c) { const S = api.S; S.depth = clamp(c.d0 + axisFrac(api, c, e), 0, 1); if (S.depth >= CONFIG.HISS_DEPTH && !S.decompressed) { S.decompressed = true; api.feedback('ok', 'Hiss of escaping air.'); } },
      end: (api) => ({ logData: { depth: +api.S.depth.toFixed(3) } }),
    },
    needleCap: { // pull the needle out along its axis; the catheter stays
      begin(api, e, h) { const H = h.H; return { ...axisCtx(api, e, H.needleCap, N.add(H.needleCap, N.scl(H.u, 0.095))), p0: api.S.needlePull }; },
      move(api, e, c) { api.S.needlePull = clamp(c.p0 + axisFrac(api, c, e), 0, 1); },
      end(api) { const p = api.S.needlePull; if (p < CONFIG.PULL_OUT) api.S.needlePull = 0; return { logData: { pull: +p.toFixed(2) } }; },
    },
    needleCarry: {
      begin: () => ({}), move(api, e) { const hit = api.R.planeHit(e.clientX, e.clientY, [0, 1, 0], [0, 0.2, 0]); if (hit) api.S.needlePos = hit; },
      end(api, e) { const sh = api.scene.handles(api.S).sharps, overSharps = api.R.screenDist(sh, e.clientX, e.clientY) <= api.T.snapPx * 1.3; if (!overSharps) api.S.needlePos = null; return { overSharps }; },
    },
  },
  panels: {
    assess: {
      render: (api) => { const v = A.vitals(api.S); return `<p class="ititle">Assessment — after burping the seal</p><ul class="find"><li>Respiratory distress <b>worsening</b>, RR ${v.rr}, labored</li><li>SpO₂ ${v.spo2}% and falling</li><li>Breath sounds <b>absent on the RIGHT</b>, present on the left</li><li>HR ${v.hr}; radial pulse present; mentation intact</li><li>Entry wound right anterior chest, seal in place</li></ul><p class="itext">Your decision:</p>
        <div class="choices"><button class="choice" data-p="ndcR">Suspected tension pneumothorax — needle decompress the RIGHT chest now</button><button class="choice" data-p="ndcL">Needle decompress the LEFT chest</button><button class="choice" data-p="wait">Re-seal and monitor; decompress only if shock develops</button><button class="choice" data-p="trach">Wait for tracheal deviation to confirm, then decompress</button></div>`; },
    },
    reassess: {
      render: (api) => { const v = A.vitals(api.S); return `<p class="ititle">Reassessment</p><ul class="find"><li>Hiss of air on insertion</li><li>Respiratory distress easing, RR ${v.rr}</li><li>SpO₂ ${v.spo2}% and rising</li><li>Breath sounds returning on the right</li><li>Catheter in place</li></ul><p class="itext">Your decision:</p>
        <div class="choices"><button class="choice" data-p="monitor">Successful — leave the catheter, keep reassessing; repeat NDC with a new needle if distress returns</button><button class="choice" data-p="remove">Lung is up — remove the catheter now</button><button class="choice" data-p="second">Perform a second NDC at the other site now</button><button class="choice" data-p="left">Decompress the left chest as well</button></div>`; },
    },
    form: {
      render: (api) => `<p class="ititle">TCCC Casualty Card (DD 1380) — Interventions</p>
        <label class="fld">Intervention<input value="Needle decompression (chest)" disabled></label>
        <label class="fld">Side<select id="fSide"><option value="">Select…</option><option value="R">Right</option><option value="L">Left</option></select></label>
        <label class="fld">Site<select id="fSite"><option value="">Select…</option><option value="lat">5th ICS, anterior axillary line</option><option value="ant">2nd ICS, midclavicular line</option></select></label>
        <label class="fld">Device<select id="fNeedle"><option value="">Select…</option>${Object.entries(CONFIG.NEEDLES).map(([k, v]) => `<option value="${k}">${v.label}</option>`).join('')}</select></label>
        <label class="fld">Time<input value="${A.clockString(api.S.simTime)}" disabled></label>
        <div class="row"><button class="primary" data-p="submit">Submit entry</button></div>`,
      collect: (el) => ({ side: el.querySelector('#fSide').value, site: el.querySelector('#fSite').value, needle: el.querySelector('#fNeedle').value }),
    },
  },
  debriefStats: (api) => { const S = api.S, n = S.site && N.AN.sites[S.site].normal; return [['Site', S.site ? N.AN.sites[S.site].short : '—'], ['Angle off 90°', S.aimed && n ? `${N.perpErrDeg(S.aimDir, n).toFixed(1)}°` : '—'], ['Hold', S.held ? `${S.holdT.toFixed(1)} s` : '—']]; },
  debugState: (api) => { const S = api.S, n = S.site && N.AN.sites[S.site].normal; return { site: S.site, perpErr: S.aimDir && n ? +N.perpErrDeg(S.aimDir, n).toFixed(1) : null, medialTilt: S.aimDir && n ? +N.medialTiltDeg(S.aimDir, n).toFixed(1) : null, depth: +S.depth.toFixed(3), holdT: +S.holdT.toFixed(1), needlePull: +S.needlePull.toFixed(2), sealPeel: +S.sealPeel.toFixed(2), relief: +S.relief.toFixed(2) }; },
  calibrate: (api, hit) => { const ns = N.nearestSite(hit.point); return `${hit.part} · [${hit.point.map((v) => v.toFixed(3)).join(', ')}] · nearest ${ns.key} Δ ${(ns.d * 100).toFixed(1)} cm${N.medialToNipple(hit.point) ? ' · MEDIAL to nipple line' : ''}`; },
};
export default pkg;
