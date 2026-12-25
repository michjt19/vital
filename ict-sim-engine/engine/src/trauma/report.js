// report.js — the MIST report, put together from the run's own log. Plain text rules, no scoring and nothing on screen.
import { mmss } from '../engine/util.js';
import { DRUGS } from './content.js';

// The report says only what this medic found and did (D40): a wound nobody uncovered is not in it.
const drugName = (d) => { const n = (DRUGS.find(([k]) => k === d) || [0, d])[1].replace(/ \(.*/, ''); return /^(TXA|IV)/.test(n) ? n : n.toLowerCase(); };
const LIMB = { armL: 'left arm', armR: 'right arm', legL: 'left leg', legR: 'right leg' }, SPACE = { AAL5: '5th space', MCL2: '2nd space' };
export function report(log, now) {
  const all = (type, f = () => true) => log.filter((e) => e.type === type && f(e)), last = (type) => all(type, (e) => e.result.value != null).at(-1), rr = last('countBreaths'), ox = last('oxRead'), hr = last('countPulse');
  const saw = (w, side) => all('expose', (e) => e.side === side).length || all('seal', (e) => e.wound === w).length, looked = (id) => all('exam', (e) => e.check === id).length;
  const wounds = [saw(1, 'front') && 'entry wound at his left ribs', saw(2, 'back') && 'entry wound at the left side of his back'].filter(Boolean);
  const minor = [(looked('armLookL') || all('dress').length || all('sweep', (e) => e.area === 'armL').length) && 'cut on his left forearm', looked('legLookL') && 'scrape and bruise on his left knee'].filter(Boolean);
  const sealed = { 1: 'left ribs', 2: 'left side of the back' }, on = [1, 2].map((w) => log.filter((e) => (e.type === 'seal' || e.type === 'sealOff') && e.wound === w).at(-1)).filter((e) => e?.type === 'seal');
  const did = [...all('tourniquet').map((e) => [e.t, `tourniquet, ${LIMB[e.limb]}`]), ...on.map((e) => [e.t, `chest seal, ${sealed[e.wound]}`]), ...all('needleHub').map((e) => [e.t, `needle decompression, ${e.side === 'L' ? 'left' : 'right'} side, ${SPACE[e.site] || 'chest'}`]), ...all('dress').map((e) => [e.t, 'pressure dressing, left forearm']),
    ...all('access').map((e) => [e.t, e.kind === 'io' ? 'IO needle, right shin' : 'saline lock, left arm']), ...all('med').map((e) => [e.t, `${drugName(e.drug)} ${e.dose} ${e.unit} ${{ PO: 'by mouth', IN: 'up the nose' }[e.route] || e.route}`])].sort((a, b) => a[0] - b[0]);
  const min = Math.max(1, Math.ceil(now / 60)); // he was hit less than a minute before Begin (LANE section 1)
  return [['M', 'How he was hurt', `Gunshot in a trench assault, about ${min} minute${min === 1 ? '' : 's'} ago`], ['I', 'Injuries', [...(wounds.length ? wounds : ['I have not found his wounds yet']), ...minor].join('; ')],
    ['S', 'Signs', [rr && `breathing ${rr.result.value} at ${mmss(rr.t)}`, ox && `oxygen ${ox.result.value} percent at ${mmss(ox.t)}`, hr && `pulse ${hr.result.value} at ${mmss(hr.t)}`].filter(Boolean).join('; ') || 'I have no numbers for you'], ['T', 'Treatment', did.map(([t, x]) => `${x}, ${mmss(t)}`).join('; ') || 'nothing given']];
}
