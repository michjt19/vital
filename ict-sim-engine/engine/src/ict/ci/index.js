// ict/ci — package: ICT 081-000-0037 Treat a Patient With Chest Injury (content: docs/doctrine-2026/content/081-000-0037.md;
// not verified). Standalone ICT scenario (D12), separate from the Needle Chest Decompression Additional skill: its own id,
// records, steps and error codes (D4). First build offers one casualty: variant (b), open left chest wound with tension
// after the seal. Variants (a), (c)–(f), the shock / blood profiles, non-vented seals and low light are not built.
import { CONFIG, MEASURES, TIMERS, ERRORS, TOOLS, QUESTION_BANK, CALLS, POSITIONS, REGIONS } from './config.js';
import { STEPS, OBJECTIVES, plan, GROUP_TITLES, GROUP_TEXT, sealDone, careOpen, breathingOut } from './steps.js';
import * as MD from './model.js';
import * as AN from './anatomy.js';
import { createScene } from './scene.js';
import { DEVICE_MODELS } from '../../engine/devices.js';
import { esc, mmss } from '../../engine/util.js';
import { entryHtml, collectEntry, missingFields } from '../../engine/docentry.js';

const opt = (rows) => rows.map(([v, t]) => ({ v, t }));
const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => String(a + i));
const SITE_T = { lat: '5th ICS, anterior axillary line', ant: '2nd ICS, midclavicular line' };
const times = (s) => Array.from({ length: Math.floor(s.simTime / 60) + 1 }, (_, i) => MD.clockString(i * 60)).reverse().map((c) => ({ v: c, t: c }));
const none = ['none', 'Not obtained'];
const entryFields = (s) => [
  { id: 'mechanism', label: 'Mechanism of injury', type: 'select', required: true, options: opt([['blast', 'Blast'], ['gsw', 'Gunshot wound'], ['fall', 'Fall'], ['burn', 'Burn']]) },
  { id: 'wounds', label: 'Wounds (mark every one found)', type: 'checks', required: true, options: opt([['chestR', 'Right chest'], ['chestL', 'Left upper chest'], ['axillaL', 'Left armpit'], ['axillaR', 'Right armpit'], ['back', 'Back']]) },
  { id: 'time', label: 'Time of this vitals set', type: 'select', required: true, options: times(s) },
  { id: 'pulse', label: 'Pulse (rate and location)', type: 'select', required: true, options: opt([none, ...range(96, 140).filter((n) => n % 2 === 0).map((n) => [n, `${n}, radial`])]) },
  { id: 'rr', label: 'Respiratory rate', type: 'select', required: true, options: opt([none, ...range(14, 36).filter((n) => n % 2 === 0).map((n) => [n, n])]) },
  { id: 'spo2', label: 'SpO2', type: 'select', required: true, options: opt([none, ...range(78, 100).map((n) => [n, `${n} %`])]) },
  { id: 'avpu', label: 'AVPU', type: 'select', required: true, options: opt([none, ['A', 'A: alert'], ['V', 'V: responds to voice'], ['P', 'P: responds to pain'], ['U', 'U: unresponsive']]) },
  { id: 'seal', label: 'Chest seal', type: 'select', required: true, options: opt([['none', 'None'], ['left', 'Vented seal, left upper chest'], ['right', 'Vented seal, right chest']]) },
  { id: 'ndc', label: 'Needle decompression', type: 'select', required: true, options: opt([['none', 'None'], ['L', 'Left'], ['R', 'Right']]) },
  { id: 'site', label: 'Notes: decompression site', type: 'select', required: true, options: opt([['none', 'No decompression'], ['lat', SITE_T.lat], ['ant', SITE_T.ant], ['other', 'Other site']]) },
  { id: 'txa', label: 'Medications: TXA', type: 'select', required: true, options: opt([['none', 'None'], ['2g-push', 'TXA 2 g, slow IV/IO push'], ['1g-10min', 'TXA 1 g in 100 mL over 10 minutes'], ['2g-im', 'TXA 2 g, intramuscular']]) },
  { id: 'txaTime', label: 'Medications: TXA time', type: 'select', required: true, options: [{ v: 'none', t: 'Not given' }, ...times(s)] },
];

function checkEntry(f, s) {
  const fields = entryFields(s), empty = missingFields(f, fields), wrong = [];
  const obtained = (k, read) => s.rev.filter((r) => r.k === k).map((r) => String(read(r.v)));
  const vital = (id, k, read, label) => {
    const got = obtained(k, read);
    if (!f[id]) return;
    if (f[id] === 'none') { if (got.length) wrong.push(`${label} was obtained but not recorded`); }
    else if (!got.includes(f[id])) wrong.push(`${label} is not a value you obtained`);
  };
  const cmp = (id, want, label) => { if (f[id] && f[id] !== want) wrong.push(label); };
  cmp('mechanism', 'gsw', 'mechanism of injury');
  if (f.wounds?.length && f.wounds.join() !== 'chestL') wrong.push('wounds marked');
  vital('pulse', 'radial', (v) => v.hr, 'pulse'); vital('rr', 'rr', (v) => v.rr, 'respiratory rate'); vital('spo2', 'spo2', (v) => v.spo2, 'SpO2'); vital('avpu', 'mental', () => 'A', 'AVPU');
  cmp('seal', sealDone(s) ? 'left' : 'none', 'chest seal');
  cmp('ndc', s.ndc && s.withdrawn ? s.ndc.side : 'none', 'needle decompression side');
  cmp('site', s.ndc && s.withdrawn ? s.ndc.site || 'other' : 'none', 'decompression site');
  cmp('txa', s.txa || 'none', 'TXA entry');
  cmp('txaTime', s.txaAt != null ? MD.clockString(s.txaAt) : 'none', 'TXA time');
  const misses = [];
  if (empty.length) misses.push({ code: 'CIE-26', detail: { what: empty.join(', ').toLowerCase() } });
  if (wrong.length) misses.push({ code: 'CIE-32', detail: { what: wrong.join('; ') } });
  return { ok: true, set: { entry: { ...f }, entryIdx: s.rev.length }, misses };
}

export const A = { ...MD, AN: AN.AN, classifyChest: AN.classifyChest, checkEntry };

const TASK = {
  title: CONFIG.TASK.title, short: 'Treat a chest injury', number: CONFIG.TASK.number, mos: ['68W'], verified: false,
  equipment: ['Gloves', 'Trauma shears', 'Stethoscope', 'Pulse oximeter', 'Gauze', 'Vented chest seals', 'Antiseptic pads', '14 G and 10 G × 3.25 in needle/catheter units', '18 G saline lock kit', 'TXA 2 g', 'DD 1380 (practice card)', 'Watch'],
  cautions: ['A chest wound of unknown depth is treated as open (TCCC §5b).',
    'Tension can develop minutes after a good seal. Reassess the chest.',
    'With a seal on, burp or remove it and reassess before any needle (TCCC §5a(2)(1)).',
    'Decompress the injured side only, never medial to the nipple line (TCCC §5a(2)(4)).'],
  conditions: 'Training area “Basalt Flats”, Tactical Field Care, day. Casualty HARRIER-3 (fictional) was shot 25 minutes ago and is behind cover at a collection point; you have already dealt with massive bleeding and the airway, and start at Respiration. Plate carrier on. TACEVAC has been requested and arrives later in the run. No assistant.',
  standards: 'Identify and classify the chest injury, treat it by the Module 8 chest seal and needle decompression skills, assess for shock, give the circulation care indicated, keep reassessing to hand-over and document on the practice DD 1380. Every critical item counts toward its measure. Task times are not shown during the run; they are reported in the after-action review (Simulation Guide pauses not counted).',
  controls: ['<b>Drag</b> kit items onto the casualty or onto Your hands.', '<b>Buttons</b> on the step card: assess, speak to the casualty, decisions, the practice card, hand-over.',
    '<b>Wait</b> buttons move the scenario clock on so you can watch how the casualty changes.', 'To seal, drop the seal on the wound, then press it down while the display shows the casualty breathing out.'],
  scopeIn: ['Torso exposure, wound check and respiratory survey (Measure 1)', 'Vented chest seal, burping the seal and needle chest decompression for tension that develops after the seal (Measure 2)', 'Shock assessment, saline lock and TXA without shock (Measures 3 and 4)', 'Reassessment to hand-over and a practice DD 1380 (Measures 5 and 6)'],
  scopeOut: ['Other presentations (no seal tension, blast, failed decompression, back exit wound, bilateral tension): not built yet', 'A repeat or second decompression', 'Non-vented seals and low light: not built yet', 'Hemorrhagic shock and blood products (081-000-0231, 081-000-1025) and the 9-line'],
  refs: CONFIG.TASK.refs.map((r) => r.text),
  summary: 'Find and seal an open chest wound, recognize tension pneumothorax when it develops after the seal, burp the seal and decompress the injured side, then finish circulation care, keep reassessing and document on a practice DD 1380.',
  safety: ['Expose and search front, armpits and back.', 'Seal on the out-breath, at least 2 inches beyond the wound, then check that it works.', 'Burp and reassess before the needle; either sourced site is correct.', 'Hold 5–10 seconds, needle out, catheter stays, then reassess.', 'Training aid only: supplements hands-on training; follow current guidelines and unit SOP.'],
  modelNote: 'Vital signs, the timing of tension and recovery, the TACEVAC arrival time, landmark positions, placement margins and the hold and wait increments are simulator design values, not publication standards.',
};

// This task offers many actions at once. The step card is capped and scrolls, so the chest stays on screen as a drop
// target. The rule is part of the card's own markup, so it goes when another task renders its card.
const CARD_CSS = '<style>#inst{max-height:min(290px,34vh);overflow-y:auto;overscroll-behavior:contain;pointer-events:auto}#panel{max-height:min(520px,58vh);overflow-y:auto}</style>';
const TOUCH = ['shears', 'look', 'steth', 'oximeter', 'palpate', 'wipe', 'seal', 'prep', 'n14', 'n10', 'n18', 'iv', 'io'];
const bsText = (side, v) => `Breath sounds, ${side}: ${v}.`;
const btns = (title, note, items) => `<p class="ititle">${esc(title)}</p>${note ? `<p class="itext">${esc(note)}</p>` : ''}<div class="row">${items.map(([p, t]) => `<button data-p="${esc(p)}">${esc(t)}</button>`).join('')}</div><div class="row"><button data-p="cancel">Back</button></div>`;
const bsi = (api) => { if (!api.S.glovesOn && !api.S.errorLog.some((e) => e.code === 'CIE-N1')) api.error('CIE-N1'); };

const pkg = {
  id: 'ci-0037', kind: 'ict', version: CONFIG.VERSION, TASK, MODES: CONFIG.MODES, QUIZ: CONFIG.QUIZ, A, ERRORS, TOOLS, STEPS, OBJECTIVES, QUESTION_BANK,
  MEASURES, TIMERS, GROUP_TITLES, GROUP_TEXT, plan,
  zones: ['hands'], zoneDone: (S) => !!S.glovesOn,
  createScene, heroTool: 'seal',
  toolModel: (id) => (['gloves', 'palpate', 'steth', 'dd1380', 'n14', 'n10', 'io'].includes(id) ? DEVICE_MODELS[id]() : id === 'n18' ? DEVICE_MODELS.iv18() : id === 'prep' ? DEVICE_MODELS.alcohol() : null),

  // One fixed casualty: no seeded variants in the first build. Everything that changes comes from the clock and the learner.
  newState: () => ({ glovesOn: false, carrierOn: true, exposed: {}, looked: false, oximeter: false, rev: [], winL: null, winWhole: false, voided: null, tensionSeen: false,
    call: null, wiped: false, seal: null, sealAt: null, sealOk: false, sealIdx: 0, burpAt: null, burpIdx: 0, preps: [], ndc: null, techPick: {}, tech: null,
    withdrawn: null, withdrawnAt: null, catheterAt: null, catheterIdx: 0, reliefAt: null, ndcSec: null, ndcCall: null, intervIdx: 0, tacevacAt: CONFIG.SCORING.HANDOVER_AFTER_SEAL_SEC,
    circ: false, shockCall: null, access: null, txa: null, txaAt: null, fluids: null, entry: null, entryIdx: 0, attached: false }),

  hud(api) {
    const S = api.S;
    if (!S.seal || sealDone(S)) return '';
    const out = breathingOut(S.simTime, MD.vitalsAt(S, S.simTime).rr);
    return `<div class="stat" id="ciBreath"><small>Chest</small><b>${out ? 'Falling: breathing out' : 'Rising: breathing in'}</b></div>`;
  },

  // ---------- reveal-on-assessment and always-available actions (D11) ----------
  freeActions: (S) => [
    ...(S.carrierOn ? [{ id: 'carrier', label: 'Open and remove the plate carrier' }] : []),
    ...(S.exposed.posterior ? [] : [{ id: 'logroll', label: 'Log-roll and expose the back' }]),
    { id: 'rr', label: 'Count respirations' },
    ...(S.oximeter ? [{ id: 'spo2', label: 'Read the pulse oximeter' }] : []),
    { id: 'talk', label: 'Speak to the casualty' },
    { id: 'wait', label: 'Wait 30 seconds and keep watching' },
    ...(careOpen(S) && !S.circ ? [{ id: 'circ', label: 'Circulation, casualty card and hand-over' }] : []),
    ...(S.sealAt != null && S.simTime < S.tacevacAt ? [{ id: 'tacevac', label: 'Stay with the casualty until TACEVAC arrives' }] : []),
  ],
  assess(api, input) {
    const S = api.S;
    const expose = (r) => {
      S.exposed = { ...S.exposed, [r]: true };
      const label = REGIONS.find((x) => x.id === r).label, all = REGIONS.every((x) => S.exposed[x.id]);
      const seen = r === 'anterior' ? 'A wound in the left upper chest, above where the plate edge sat.' : 'No wound seen.';
      return { id: 'expose_' + r, text: `Exposed, ${label}: ${seen}`, ...(all ? { marks: 'CI-03' } : {}) };
    };
    const rr = () => { const v = MD.reveal(S, 'rr'); return { id: 'rr', text: `Respirations ${v.rr} /min. ${v.distress}`, marks: 'CI-05' }; };
    const spo2 = () => { const v = MD.reveal(S, 'spo2'); return { id: 'spo2', text: `Pulse oximeter: SpO2 ${v.spo2} %.`, marks: 'CI-07' }; };
    if (input.kind === 'action') {
      switch (input.id) {
        case 'carrier': bsi(api); S.carrierOn = false; return { id: 'carrier', text: 'Plate carrier off. Uniform top underneath, blood on the left upper chest.' };
        case 'logroll': bsi(api); if (S.carrierOn) return { id: 'logroll', text: 'The plate carrier is still on. Take it off first.' }; return expose('posterior');
        case 'rr': return rr();
        case 'circ': S.circ = true; return { id: 'circ', text: 'Circulation and documentation are open. Keep reassessing the chest.' };
        case 'spo2': return S.oximeter ? spo2() : null;
        case 'talk': { const v = MD.reveal(S, 'mental'); return { id: 'mental', text: `Mental status: ${v.mental}` }; }
        case 'wait': S.simTime += CONFIG.WAIT_SEC; return { id: 'wait', text: 'You stay with the casualty for 30 seconds.' };
        case 'tacevac': S.simTime = Math.max(S.simTime, S.tacevacAt); return { id: 'tacevac', text: 'Time passes. TACEVAC has arrived. Do your final reassessment, finish your card, then hand over.' };
        default: return null;
      }
    }
    const { tool, info } = input; if (info.target !== 'body') return null;
    if (TOUCH.includes(tool)) bsi(api);
    if (tool === 'shears') {
      if (!info.point) return null;
      if (S.carrierOn) return { id: 'shears_carrier', text: 'The plate carrier is still on. Take it off first.' };
      const r = AN.regionOf(info, api.T);
      return r ? expose(r) : { id: 'shears_none', text: 'That is not the torso or an armpit.' };
    }
    if (tool === 'look') {
      if (info.point && (AN.dist(info.point, AN.AN.wound) <= api.T.regionM || info.px(AN.AN.wound) <= api.T.snapPx)) {
        if (!S.exposed.anterior) return { id: 'look_cloth', text: 'Blood on the clothing. You cannot see a wound yet.' };
        if (sealDone(S)) return { id: 'look_seal', text: 'A vented seal is over the wound.' };
        S.looked = true;
        return { id: 'look_wound', text: 'The wound bubbles and makes a sucking sound as the casualty breathes. No heavy external bleeding.', marks: 'CI-04' };
      }
      return { id: 'look_none', text: info.part === 'torso' ? 'Nothing further seen there.' : 'Nothing further seen.' };
    }
    if (tool === 'steth') {
      if (info.part !== 'torso' || !info.point) return { id: 'steth_none', text: 'Listen on the chest.' };
      if (S.carrierOn) return { id: 'steth_carrier', text: 'The plate carrier is still on. Take it off first.' };
      const left = AN.sideOf(info.point) === 'L', v = MD.reveal(S, left ? 'bsL' : 'bsR');
      const both = S.rev.some((r) => r.k === 'bsL') && S.rev.some((r) => r.k === 'bsR');
      return { id: left ? 'bsL' : 'bsR', text: left ? bsText('left', v.bsL) : bsText('right', 'present'), ...(both ? { marks: 'CI-06' } : {}) };
    }
    if (tool === 'oximeter') {
      if (!['hand', 'forearm'].includes(info.part)) return { id: 'oxi_none', text: 'The pulse oximeter goes on a finger.' };
      S.oximeter = true; return spo2();
    }
    if (tool === 'palpate') {
      if (!['hand', 'forearm'].includes(info.part)) return { id: 'palp_none', text: 'Nothing further found on this check.' };
      const v = MD.reveal(S, 'radial'); return { id: 'radial', text: `Radial pulse ${v.radial}; ${v.hr} /min counted.` };
    }
    if (tool === 'io') { api.error('CIE-37'); return { id: 'io', text: 'You put the IO device back: there are usable veins in both arms.' }; }
    if (['lr', 'ns', 'hextend'].includes(tool)) { api.error('CIE-21'); return { id: 'fluids', text: 'You hang the bag back up without connecting it.' }; }
    return null;
  },

  instructionExtra(api) {
    return CARD_CSS + (careOpen(api.S) ? '' : '<p class="kbd">Brief: gunshot wound to the chest 25 minutes ago. Massive bleeding and airway are dealt with; the casualty is talking.</p>');
  },
  gestures: {}, holds: {},
  panels: {
    classify: { render: () => btns('What is this chest injury?', 'Decide from what you have found on the casualty.', CALLS.map((c) => [c.id, c.t])) },
    position: { render: () => btns('Position the casualty', '', POSITIONS.map((p) => ['pos:' + p.id, p.t])) },
    insert: {
      render(api) {
        const p = api.S.techPick || {};
        if (!p.rib) return btns('Where in the intercostal space does the needle enter?', '', [['rib:under', 'Just under the lower edge of the upper rib'], ['rib:over', 'Just over the top edge of the lower rib']]);
        if (!p.angle) return btns('At what angle?', '', [['angle:head', 'Angled toward the head'], ['angle:90', '90° to the chest wall'], ['angle:medial', 'Angled toward the sternum']]);
        return btns('How far do you advance it?', '', [['depth:half', 'About halfway'], ['depth:hub', 'All the way, until the hub meets the skin']]);
      },
    },
    withdraw: {
      render(api) {
        const h = api.S.tech?.held || 0;
        return btns('The unit is in', `Held in place so far: ${h} s.`, [['hold', `Keep holding (${CONFIG.HOLD_STEP_SEC} seconds)`], ...(api.M.coaching ? [['rehold', 'Start the count again']] : []), ['both', 'Pull needle and catheter out together'], ['out', 'Withdraw the needle, leave the catheter'], ['leave', 'Leave the needle in']]);
      },
    },
    result: { render: () => btns('Did the decompression work?', 'Decide from your reassessment.', [['failed', 'It was not successful'], ['worked', 'It was successful']]) },
    shock: { render: () => btns('Is the casualty in hemorrhagic shock?', 'Decide from what you have found.', [['shock', 'In shock'], ['noshock', 'Not in shock']]) },
    txa: {
      render: (api) => btns('Give TXA', api.S.access ? 'Choose dose and route.' : 'Choose dose and route. You have no access yet.', [['txa:1g-10min', '1 g in 100 mL over 10 minutes'], ['txa:2g-im', '2 g intramuscular'], ['txa:2g-push', '2 g slow IV/IO push']]),
    },
    fluids: { render: () => btns('Fluids for this casualty', '', [['fluids:lr', '1 L Lactated Ringer’s IV'], ['fluids:ns', '1 L normal saline IV'], ['fluids:none', 'No IV fluids; oral fluids if conscious and able to swallow'], ['fluids:hextend', '500 mL Hextend IV']]) },
    entry: {
      render: (api) => entryHtml('DD 1380', entryFields(api.S), 'Practice DD 1380 — training aid, not a record of care. Record only what you found and did.') + '<div class="row"><button data-p="cancel">Back</button></div>',
      collect: (el, api) => collectEntry(el, entryFields(api.S)),
    },
  },

  // ---------- after-action review ----------
  aarText(e) {
    const t = ERRORS[e.code]?.aar; if (!t) return ERRORS[e.code]?.coach || '';
    return t.replace(/\{(\w+)\}/g, (m, k) => (e.detail?.[k] != null ? String(e.detail[k]) : '—'));
  },
  aarNotes(api) {
    const S = api.S, li = ['Casualty: open wound in the left upper chest, tension pneumothorax after the seal, not in hemorrhagic shock.'];
    if (S.sealAt != null && S.sealOk) li.push('The tension after the seal came from the injury in this scenario, not from your technique (TCCC §5b).');
    if (S.ndcSec != null) li.push(`Decompression: ${mmss(S.ndcSec)} from your first finding of an indication on the left to needle out (limit 3:00; Simulation Guide time not counted).`);
    if (S.errorLog.some((e) => e.code.startsWith('CIE-N') || e.code.startsWith('CIE-C'))) li.push('Items marked “logged” or “coaching” in the error log do not change the result.');
    li.push('On Table IV every assessment and procedure is physically performed: practise the seal and the decompression on a trainer with your unit (D11; TC 8-800 2-44).');
    li.push('Practice result from a training aid; supplements hands-on training. Not an ICT validation, Table result or certification.');
    return `<h3>Run notes</h3><ul class="small" id="ciNotes">${li.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`;
  },
  debugState: (api) => { const S = api.S; return { t: +S.simTime.toFixed(1), stage: MD.vitalsAt(S, S.simTime).id, winL: S.winL, sealAt: S.sealAt, tacevacAt: S.tacevacAt, reliefAt: S.reliefAt }; },
  calibrate: (api, hit) => `${hit.part} · [${hit.point.map((x) => x.toFixed(3)).join(', ')}]`,
};
export default pkg;
