// ORIENTATION COPY (decisions.md D4, 2026-12-14): the onboarding orientation's own copy of the tourniquet package wiring
// (taken from src/ict/tq/index.js at D4) so changes to the tourniquet skill can never break onboarding. Do not import from
// src/ict/tq/ here. The orientation uses this copy's scene, anatomy, gestures, holds, step validators and error messages.
// It is never registered and carries no task number, no doctrine citations (refs: []) and no question bank; orient/index.js
// replaces TASK and every step ref with its own orientation text.
import { CONFIG, A, ERRORS, TOOLS, STEPS, OBJECTIVES, QUESTION_BANK, IN } from './config.js';
import { createScene } from './scene.js';
import { DEVICE_MODELS } from '../../engine/devices.js';
import { clamp, TAU, DEG, mmss, esc } from '../../engine/util.js';

const TASK = {
  title: 'Simulator orientation', short: 'Orientation',
  mos: ['68W'], verified: false, // copy: no task number; orientation replaces TASK entirely (orient/index.js)
  equipment: ['Gloves', 'Tourniquet', 'Marker'],
  cautions: ['BSI: gloves before contact with blood or body fluids.', 'Never place a tourniquet over a joint or distal to the wound.', 'A correctly applied tourniquet is painful — do not loosen it for comfort.'],
  conditions: 'Tactical Field Care (no active threat). Casualty with life-threatening bleeding from the right thigh, wound exposed. You have gloves, a two-handed windlass tourniquet, a pressure dressing and a marker.',
  standards: 'Tourniquet on skin 2–3 in above the wound, not over a joint. Slack removed, bleeding stopped and distal pulse eliminated, windlass locked and strapped, time recorded — in sequence, with no critical errors.',
  controls: ['<b>Drag</b> kit items onto the casualty or onto “Your hands.”', '<b>Tap</b> the limb to identify a finding; drag empty space to orbit.', '<b>Band:</b> pull the red-tipped free end outward. <b>Windlass:</b> grab the rod and circle it; let go once bleeding stops and it seats in the clip. <b>Strap:</b> swing it over the rod.', 'Keyboard: ← → rotate windlass · ↓ pull band · ↑ swing strap · Enter release · R recenter · D instructor panel.'],
  scopeIn: ['Two-handed windlass TQ, thigh, TFC', 'Distal pulse reassessment', 'Time documentation'], scopeOut: ['Care Under Fire application', 'Second-TQ application, conversion, removal', 'Wound packing, DD 1380, analgesia'],
  refs: [], // the orientation cites no doctrine
  summary: 'Controlling life-threatening extremity hemorrhage with a two-handed windlass tourniquet in Tactical Field Care: identify the bleed, place on skin 2–3 in proximal to the wound, remove all slack, twist until bleeding stops and the distal pulse is gone, lock and strap the windlass, record the time.',
  safety: ['Never place a TQ distal to the wound or over a joint.', 'Endpoint is no bleeding AND no distal pulse. Pain is expected.', 'Leave the TQ visible; record time on the TQ and DD Form 1380.', 'VITAL supplements hands-on training; follow current TCCC guidelines and unit SOP.'],
  modelNote: `Blood-loss rate and the ${CONFIG.MODES.evaluation.bloodLossFailMl} mL evaluation limit are a teaching model, not a publication standard.`,
};

const pkg = {
  // copy: never registered; orient/index.js sets id 'orient-101'
  id: 'orient-base', version: '1.0.0', TASK, MODES: CONFIG.MODES, QUIZ: CONFIG.QUIZ, A, ERRORS, TOOLS, STEPS, OBJECTIVES, QUESTION_BANK,
  zones: ['hands'], zoneDone: (S, z) => z === 'hands' && S.glovesOn,
  skinMap: [{ label: 'Tourniquet · thigh', part: 'rthigh' }],
  createScene, heroTool: 'tq',
  toolModel: (id) => DEVICE_MODELS[id]?.() || null, toolView: { tq: [0.95, 0.55, 0.55] },
  newState: () => ({ glovesOn: false, bleedIdentified: false, tqPlaced: false, tqX: null, tension: 0, bandSecured: false, rodAngle: 0, rodLocked: false,
    strapSecured: false, strapPose: 0, palpating: false, palpSite: null, pulseChecked: false, timeMarked: null, bloodLoss: CONFIG.SCENARIO.initialLossMl, controlledAt: null }),
  tick(api, dt) {
    const S = api.S, b = A.bleedFrac(S);
    S.bloodLoss += b * CONFIG.SCENARIO.bleedMlPerSec * dt;
    if (b === 0 && S.controlledAt == null) S.controlledAt = S.simTime; if (b > 0) S.controlledAt = null;
    const lim = api.M.bloodLossFailMl; if (lim && b > 0 && S.bloodLoss >= lim) api.error('HEMORRHAGE_TIME');
  },
  hud(api) {
    const S = api.S, b = A.bleedFrac(S), ebl = Math.round(S.bloodLoss);
    return `<span class="bleed ${b > 0 ? 'on' : 'off'}">${b > 0 ? 'BLEEDING' : 'CONTROLLED'}</span><div class="stat${ebl > 1500 ? ' crit' : ebl > 1000 ? ' warn' : ''}"><small>EBL mL</small><b>${ebl}</b></div>`;
  },
  instructionExtra(api) { const h = api.step.handle; return h === 'rod' ? '<p class="kbd keys">Keyboard: ← → rotate · Enter release</p>' : h === 'tail' ? '<p class="kbd keys">Keyboard: ↓ pull · Enter release</p>' : h === 'strap' ? '<p class="kbd keys">Keyboard: ↑ swing strap · Enter release</p>' : ''; },
  gestures: {
    tail: {
      begin(api, e, h) { const hit = api.R.planeHit(e.clientX, e.clientY, [0, 1, 0], h.world); return { y: h.world[1], z0: hit ? hit[2] : h.world[2], t0: api.S.tension, w: h.world }; },
      move(api, e, c) { const hit = api.R.planeHit(e.clientX, e.clientY, [0, 1, 0], c.w); if (hit) api.S.tension = clamp(c.t0 + (hit[2] - c.z0) / CONFIG.TQ.pullForFullTension, c.t0, 1); },
      end(api) { return { logData: { tension: +api.S.tension.toFixed(3) } }; },
    },
    rod: {
      begin(api, e) { const c = api.scene.handles(api.S).rodCenter, hit = api.R.planeHit(e.clientX, e.clientY, [0, 1, 0], c); return { c, prev: hit ? Math.atan2(hit[0] - c[0], hit[2] - c[2]) : null }; },
      move(api, e, ctx) {
        const c = ctx.c, hit = api.R.planeHit(e.clientX, e.clientY, [0, 1, 0], c); if (!hit) return;
        const psi = Math.atan2(hit[0] - c[0], hit[2] - c[2]);
        if (ctx.prev != null) { let d = psi - ctx.prev; d -= TAU * Math.round(d / TAU); const lim = CONFIG.TQ.maxTurns * TAU; api.S.rodAngle = clamp(api.S.rodAngle + d, -lim, lim); }
        ctx.prev = psi;
      },
      end(api) { return { logData: { turns: +(api.S.rodAngle / TAU).toFixed(3) } }; },
    },
    strap: {
      // The strap swings on a hinge, so it follows the pointer ALONG ITS ARC: each move picks the arc pose whose tip is
      // nearest the pointer on screen. No need to trace the hinge path precisely.
      begin(api) { return { arc: api.scene.strapArc(32) }; },
      move(api, e, c) { let bi = 0, bd = Infinity; c.arc.forEach((p, i) => { const d = api.R.screenDist(p, e.clientX, e.clientY); if (d < bd) { bd = d; bi = i; } }); api.S.strapPose = bi / (c.arc.length - 1); },
      end(api) { const onTarget = api.S.strapPose >= CONFIG.TQ.strapAccept; if (!onTarget) api.S.strapPose = 0; return { onTarget, logData: { pose: +api.S.strapPose.toFixed(2) } }; },
    },
  },
  onKey(api, e) {
    const S = api.S, h = api.step.handle, lim = CONFIG.TQ.maxTurns * TAU;
    if (h === 'rod' && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) { e.preventDefault(); S.rodAngle = clamp(S.rodAngle + (e.key === 'ArrowRight' ? 10 : -10) * DEG, -lim, lim); return false; }
    if (h === 'tail' && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) { e.preventDefault(); S.tension = clamp(S.tension + (e.key === 'ArrowDown' ? 0.05 : -0.05), 0, 1); return false; }
    if (h === 'strap' && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) { e.preventDefault(); S.strapPose = clamp(S.strapPose + (e.key === 'ArrowUp' ? 0.1 : -0.1), 0, 1); return false; }
    if (e.key === 'Enter' && (h === 'rod' || h === 'tail' || h === 'strap')) { e.preventDefault(); return true; }
    return false;
  },
  preview(api, toolId, sx, sy, overCanvas) {
    const sc = api.scene; if (!sc) return null;
    if (toolId !== 'tq') { sc.preview(null); return null; }
    const hit = overCanvas ? sc.limbHit(sx, sy) : null;
    if (!hit || hit.part === 'foot') { sc.preview(null); return null; }
    const x = hit.point[0], prox = A.proxIn(x), tol = api.T, ok = prox >= tol.tqMinIn && prox <= tol.tqMaxIn && !A.inJoint(x);
    sc.preview(x, api.M.coaching ? (ok ? 'ok' : 'bad') : 'neutral');
    return api.M.coaching ? { text: prox < 0 ? 'Below wound ✕' : `${prox.toFixed(1)} in above wound` } : null;
  },
  panels: {
    pulse: {
      render: (api, ctx) => `<p class="ititle">Palpating: ${esc(A.PULSE_SITES.find((p) => p.id === ctx.site).name)}</p><svg class="wave" viewBox="0 0 300 70" preserveAspectRatio="none"><path d=""/></svg><p class="itext" id="pmsg">Hold… feel for 3 seconds.</p><div class="row" id="pdec" hidden><button data-p="absent">Distal pulse ABSENT — continue</button><button data-p="present">Distal pulse PRESENT — tighten</button></div>`,
      onOpen(api, el, ctx) {
        const S = api.S; S.palpating = true; S.palpSite = ctx.site; api.log('palpate', { site: ctx.site, present: A.pulsePresent(S) });
        const present = A.pulsePresent(S), hr = CONFIG.SCENARIO.heartRate / 60, t0 = performance.now(), path = el.querySelector('path');
        const draw = (now) => {
          if (el.hidden || !el.contains(path)) return;
          const t = (now - t0) / 1000; let d = '';
          for (let i = 0; i <= 150; i++) { const tt = t - (150 - i) * 0.02; let y = 35; if (present && tt > 0) { const ph = (tt * hr) % 1; y -= 22 * Math.exp(-(((ph - 0.15) / 0.05) ** 2)) - 6 * Math.exp(-(((ph - 0.35) / 0.07) ** 2)); } y += Math.sin(i * 1.7 + t * 9) * 0.8; d += `${i ? 'L' : 'M'}${i * 2},${y.toFixed(1)}`; }
          path.setAttribute('d', d);
          const dec = el.querySelector('#pdec'); if (t > 3 && dec && dec.hidden) { dec.hidden = false; el.querySelector('#pmsg').textContent = 'Report your finding:'; dec.querySelector('button').focus(); }
          requestAnimationFrame(draw);
        };
        requestAnimationFrame(draw);
      },
      onClose(api) { if (api.S) api.S.palpating = false; },
    },
  },
  debriefStats: (api) => [['Est. blood loss', `${Math.round(api.S.bloodLoss)} mL`], ['Bleeding controlled', api.S.controlledAt != null ? mmss(api.S.controlledAt) : '—']],
  debugState: (api) => { const S = api.S; return { tension: +S.tension.toFixed(3), turns: +(S.rodAngle / TAU).toFixed(3), tBleed: +A.tBleed(S).toFixed(2), tPulse: +A.tPulse(S).toFixed(2), bleed: +A.bleedFrac(S).toFixed(3), pulsePresent: A.pulsePresent(S), alignErrDeg: +(A.alignErr(S.rodAngle) / DEG).toFixed(1), tqProxIn: S.tqX != null ? +A.proxIn(S.tqX).toFixed(2) : null, ebl: Math.round(S.bloodLoss) }; },
  calibrate: (api, hit) => `x = ${hit.point[0].toFixed(3)} m · ${A.proxIn(hit.point[0]).toFixed(2)} in proximal to wound · wound Δ ${(A.distToWound(hit.point) * 100).toFixed(1)} cm · ${hit.part}`,
};
void IN;
export default pkg;
