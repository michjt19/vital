// ict/io — package: 081-68W-0237 Place an Intraosseous Device (powered driver, proximal humerus).
import { CONFIG, A, ERRORS, TOOLS, STEPS, OBJECTIVES, QUESTION_BANK } from './config.js';
import { createScene } from './scene.js';
import { DEVICE_MODELS } from '../../engine/devices.js';
import { clamp, TAU, DEG } from '../../engine/util.js';

const TASK = {
  title: CONFIG.TASK.title, short: 'Place an IO device (humerus)', number: '081-68W-0237', mos: ['68W'], verified: false,
  equipment: ['Gloves', 'Eye protection', 'Alcohol pad', 'Driver + 45 mm', 'Stabilizer dressing', 'Ext. set — PRIMED', '10 mL NS syringe', 'Sharps container', 'SF 600'],
  cautions: ['BSI: gloves and eye protection — drilling and flushing can spray blood and marrow.', 'Sharps: the stylet goes directly into a sharps container.', 'Contraindications: fracture of the target bone, prior orthopedic procedure or prosthesis, IO in that bone within 48 h, infection at the site, landmarks not identifiable.'],
  conditions: 'Adult casualty, unresponsive, needs vascular access and no peripheral IV can be obtained. Right proximal humerus exposed. Kit: gloves, eye protection, alcohol pads, powered IO driver with 15/25/45 mm needle sets, stabilizer dressing, extension sets, 10 mL saline syringe, sharps container, SF 600.',
  standards: 'Arm internally rotated, correct site cleaned, 45 mm needle inserted 45° posteromedially to loss of resistance, stylet to sharps, hub secured, primed line connected, 10 mL flush, site assessed and procedure documented — in sequence, with no critical errors.',
  controls: ['<b>Drag</b> kit items onto the casualty or the zones at the left (hands, eyes, patient record).', '<b>Drag the hand</b> to position the arm. <b>Drag the driver top</b> to aim. <b>Hold DRILL</b> and release at the give.', '<b>Pull</b> the driver off, <b>circle</b> the stylet cap counterclockwise, <b>carry</b> the stylet to sharps, <b>push</b> the plunger.', 'Keyboard: Space = drill · R recenter · D instructor panel.'],
  scopeIn: ['Powered IO, adult proximal humerus', 'Needle selection, angle, loss of resistance', 'Securing, flush, infiltration check, SF 600'], scopeOut: ['Tibial and sternal sites; pediatrics', 'Lidocaine for conscious patients', 'Infusion setup, pressure bags, IO removal'],
  refs: CONFIG.TASK.refs.map((r) => r.text),
  summary: 'Powered intraosseous access at the proximal humerus: BSI, internal rotation, locating and cleaning the greater tubercle, selecting the 45 mm needle set, aiming 45° posteromedially, drilling to loss of resistance, removing driver and stylet into sharps, securing, connecting a primed line, a 10 mL flush, assessing for infiltration and documenting.',
  safety: ['Gloves and eye protection before drilling.', 'Hand on the umbilicus (internal rotation) before locating the greater tubercle.', 'Confirm a 5 mm mark is visible at bone before drilling; 45° posteromedial for the humerus.', 'Stop at loss of resistance. Stylet straight into sharps.', 'No flush = no flow. Swelling or firmness = infiltration: stop, remove, change bones.', 'Training aid only — follow current guidelines, the device IFU and unit SOP.'],
  modelNote: 'Cortex thickness, drill rates and the overdrill window are a teaching model, not a publication standard.', creditUrl: '',
};
['drv15', 'drv25', 'extU'].forEach((id) => (TOOLS.find((t) => t.id === id).distractor = true));
STEPS.find((s) => s.id === 'S1').zoneCue = ['hands', 'eyes'];
STEPS.find((s) => s.id === 'S14').zoneCue = ['record'];

const axisCtx = (api, e, a, b) => { const pa = api.R.project(a), pb = api.R.project(b), [lx, ly] = api.R.toLocal(e.clientX, e.clientY); return { v: [pb.x - pa.x, pb.y - pa.y], s0: [lx, ly] }; };
const axisFrac = (api, c, e) => { const [lx, ly] = api.R.toLocal(e.clientX, e.clientY), d = [lx - c.s0[0], ly - c.s0[1]], vv = c.v[0] ** 2 + c.v[1] ** 2 || 1; return (d[0] * c.v[0] + d[1] * c.v[1]) / vv; };

const pkg = {
  id: 'io-0237', version: '1.0.0', TASK, MODES: CONFIG.MODES, QUIZ: CONFIG.QUIZ, A, ERRORS, TOOLS, STEPS, OBJECTIVES, QUESTION_BANK,
  zones: ['hands', 'eyes', 'record'], zoneDone: (S, z) => (z === 'hands' ? S.glovesOn : z === 'eyes' ? S.eyeProOn : !!S.documented),
  createScene, heroTool: 'drv45',
  toolModel: (id) => (/^drv/.test(id) ? DEVICE_MODELS.io(CONFIG.NEEDLES[id].color) : DEVICE_MODELS[id]?.()) || null,
  newState(seed) {
    let a = seed >>> 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; const r = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    return { glovesOn: false, eyeProOn: false, armPose: 0, armPositioned: false, siteCleaned: false, cleanPos: null, needle: null, seatPos: null, driverOn: false, aimDir: [0, -1, 0], aimed: false,
      drilling: false, depthMm: 0, cortexMm: CONFIG.DRILL.cortexMinMm + r * (CONFIG.DRILL.cortexMaxMm - CONFIG.DRILL.cortexMinMm), inserted: false, driverPull: 0, styletTurns: 0, styletFree: false, styletPos: null,
      styletDisposed: false, dressingOn: false, extOn: false, syringeOn: false, flushMl: 0, flushDone: false, assessed: false, documented: null };
  },
  tick(api, dt) {
    const S = api.S; if (!S.drilling) return;
    const D = CONFIG.DRILL, before = S.depthMm < S.cortexMm;
    S.depthMm += (before ? D.rateCortexMmS : D.ratePostMmS) * dt;
    if (before && S.depthMm >= S.cortexMm) { api.log('loss_of_resistance', { depthMm: +S.depthMm.toFixed(2) }); try { navigator.vibrate?.(60); } catch { /* blocked */ } }
    if (S.depthMm > S.cortexMm + api.T.overTolMm) {
      S.drilling = false; S.holding = null; api.error('OVERDRILL');
      if (S.running && api.M.retryOverdrill) { S.depthMm = 0; api.log('overdrill_reset'); api.feedback('coach', 'Needle reset for another attempt (instructional). Release at the give.'); }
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
  instructionExtra: (api) => (api.step.id === 'S5' && api.M.coaching ? '<p class="kbd">5 mm mark visible above skin ✓ — needle reaches bone.</p>' : api.step.hold ? '<p class="kbd">Hold the DRILL button (or Space).</p>' : ''),
  gestures: {
    hand: {
      begin: () => ({}), end: (api) => ({ logData: { armPose: +api.S.armPose.toFixed(3) } }),
      move(api, e) { const [lx, ly] = api.R.toLocal(e.clientX, e.clientY); let best = api.S.armPose, bd = 1e9; for (let i = 0; i <= 40; i++) { const p = i / 40, q = api.R.project(A.handPos(p)), d = Math.hypot(q.x - lx, q.y - ly); if (d < bd) { bd = d; best = p; } } api.S.armPose = best; },
    },
    driverTop: {
      begin: () => ({}), end: (api) => ({ logData: { aimErr: +A.aimErrDeg(api.S.aimDir).toFixed(1) } }),
      // Screen-space solve: the needle direction whose projected driver top lands under the pointer.
      move(api, e) {
        const S = api.S, [lx, ly] = api.R.toLocal(e.clientX, e.clientY), nrm = A.siteNormal(S.armPose), L = 0.13;
        const b1 = A.norm([0, nrm[2], -nrm[1]]), b2 = [nrm[1] * b1[2] - nrm[2] * b1[1], nrm[2] * b1[0] - nrm[0] * b1[2], nrm[0] * b1[1] - nrm[1] * b1[0]];
        const prev = A.scl(S.aimDir, -1), dirAt = (t, a) => A.add(A.scl(nrm, Math.cos(t)), A.scl(A.add(A.scl(b1, Math.cos(a)), A.scl(b2, Math.sin(a))), Math.sin(t)));
        const cost = (u) => { const q = api.R.project(A.add(S.seatPos, A.scl(u, L))); return Math.hypot(q.x - lx, q.y - ly) + 12 * (1 - A.dot(u, prev)); };
        let best = { c: 1e9, t: 0, a: 0 };
        for (let t = 0; t <= 76 * DEG; t += 4 * DEG) for (let a = 0; a < TAU; a += 8 * DEG) { const c = cost(dirAt(t, a)); if (c < best.c) best = { c, t, a }; }
        for (let t = best.t - 4 * DEG; t <= best.t + 4 * DEG; t += DEG) for (let a = best.a - 8 * DEG; a <= best.a + 8 * DEG; a += DEG) { if (t < 0 || t > 80 * DEG) continue; const c = cost(dirAt(t, a)); if (c < best.c) best = { c, t, a }; }
        S.aimDir = A.scl(A.norm(dirAt(best.t, best.a)), -1);
      },
    },
    driverBody: {
      begin(api, e, h) { const H = h.H; return { ...axisCtx(api, e, H.driverBody, A.add(H.driverBody, A.scl(H.u, 0.06))), p0: api.S.driverPull }; },
      move(api, e, c) { api.S.driverPull = clamp(c.p0 + axisFrac(api, c, e) * 0.06, 0, 0.1); },
      end(api) { const pull = api.S.driverPull; if (pull < CONFIG.PULL_OFF_M) api.S.driverPull = 0; return { logData: { pull: +pull.toFixed(3) } }; },
    },
    stylet: {
      begin(api, e, h) { const H = h.H, u = H.u, e1 = A.norm(Math.abs(u[1]) < 0.9 ? [u[2], 0, -u[0]] : [1, 0, 0]), e2 = [u[1] * e1[2] - u[2] * e1[1], u[2] * e1[0] - u[0] * e1[2], u[0] * e1[1] - u[1] * e1[0]]; return { c: H.hub, u, e1, e2, prev: null }; },
      move(api, e, c) { const hit = api.R.planeHit(e.clientX, e.clientY, c.u, c.c); if (!hit) return; const r = A.sub(hit, c.c), psi = Math.atan2(A.dot(r, c.e2), A.dot(r, c.e1)); if (c.prev != null) { let d = psi - c.prev; d -= TAU * Math.round(d / TAU); api.S.styletTurns = clamp(api.S.styletTurns + d / TAU, -1, 3); } c.prev = psi; },
      end: (api) => ({ logData: { turns: +api.S.styletTurns.toFixed(2) } }),
    },
    styletCarry: {
      begin: () => ({}), move(api, e) { const hit = api.R.planeHit(e.clientX, e.clientY, [0, 1, 0], [0, 0.19, 0]); if (hit) api.S.styletPos = hit; },
      end(api, e) { const sh = api.scene.handles(api.S).sharps, overSharps = api.R.screenDist(sh, e.clientX, e.clientY) <= api.T.snapPx * 1.3; if (!overSharps) api.S.styletPos = null; return { overSharps }; },
    },
    plunger: {
      begin(api, e, h) { const H = h.H; return { ...axisCtx(api, e, H.plungerEmpty, H.plungerFull), f0: api.S.flushMl / CONFIG.FLUSH_ML }; },
      move(api, e, c) { api.S.flushMl = clamp(c.f0 + axisFrac(api, c, e), 0, 1) * CONFIG.FLUSH_ML; },
      end: (api) => ({ logData: { flushMl: +api.S.flushMl.toFixed(1) } }),
    },
  },
  panels: {
    assess: {
      render: () => `<p class="ititle">Site assessment</p><ul class="find"><li>Needle hub stands firm without support</li><li>Flush moved freely, no resistance</li><li>No swelling or firmness around the site; compartment soft</li><li>No fluid leaking at the hub or skin</li></ul><p class="itext">Your finding:</p><div class="row"><button data-p="patent">IO patent — no infiltration</button><button data-p="infiltrated">Infiltration — stop, remove IO</button></div>`,
    },
    form: {
      render: (api) => `<p class="ititle">SF 600 — Chronological record of medical care</p>
        <label class="fld">Procedure<input value="Intraosseous access (powered driver)" disabled></label>
        <label class="fld">Site<select id="fSite"><option value="">Select…</option>${['R proximal humerus', 'L proximal humerus', 'R proximal tibia', 'L proximal tibia'].map((v) => `<option>${v}</option>`).join('')}</select></label>
        <label class="fld">Needle set<select id="fNeedle"><option value="">Select…</option>${Object.entries(CONFIG.NEEDLES).map(([k, v]) => `<option value="${k}">${v.label}</option>`).join('')}</select></label>
        <label class="fld">Time<input value="${A.clockString(api.S.simTime)}" disabled></label><label class="fld">Flush<input value="10 mL NS" disabled></label>
        <div class="row"><button class="primary" data-p="submit">Submit entry</button></div>`,
      collect: (el) => ({ site: el.querySelector('#fSite').value, needle: el.querySelector('#fNeedle').value }),
    },
  },
  debriefStats: (api) => { const S = api.S; return [['Aim error', S.aimed ? `${A.aimErrDeg(S.aimDir).toFixed(1)}°` : '—'], ['Release point', S.depthMm > 0 ? `${(S.depthMm - S.cortexMm).toFixed(1)} mm past give` : '—']]; },
  debugState: (api) => { const S = api.S; return { armPose: +S.armPose.toFixed(3), handErrCm: +(A.handErr(S.armPose) * 100).toFixed(1), aimErrDeg: +A.aimErrDeg(S.aimDir).toFixed(1), depthMm: +S.depthMm.toFixed(2), cortexMm: +S.cortexMm.toFixed(2), driverPull: +S.driverPull.toFixed(3), styletTurns: +S.styletTurns.toFixed(2), flushMl: +S.flushMl.toFixed(1), needle: S.needle }; },
  calibrate: (api, hit) => `${hit.part} · [${hit.point.map((v) => v.toFixed(3)).join(', ')}] · site Δ ${(A.dist(hit.point, A.sitePos()) * 100).toFixed(1)} cm`,
};
export default pkg;
