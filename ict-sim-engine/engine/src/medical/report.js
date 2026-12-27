// report.js — the MIST report, put together from the run's own log. Plain text rules, no scoring and nothing on screen.
// It says only what this medic found and did (as in the trauma lane, D40).
import { DRUGS, SITES, BEGAN } from './content.js';
import { doseWorks } from './physiology.js';

const name = (d) => DRUGS.find(([k]) => k === d)[1].replace(/ \(.*/, '').toLowerCase(), ROUTE = { PO: 'by mouth', IN: 'inhaled', SKIN: 'on the skin' };
// The time on the wall clock, four figures, as a crew hears it.
export const clock = (t) => { const m = (BEGAN + Math.floor(t / 60)) % 1440; return `${String(Math.floor(m / 60)).padStart(2, '0')}${String(m % 60).padStart(2, '0')}`; };
export function report(log) {
  const all = (type, ok = () => true) => log.filter((e) => e.type === type && ok(e)), asked = (t) => all('ask', (e) => e.topic === t && e.result.answered).length > 0;
  const ends = (type, f) => { const l = all(type, (e) => e.type !== 'oxRead' || e.result.value != null); if (!l.length) return null; const a = l[0], b = l.at(-1); return a === b ? `${f(a)} at ${clock(a.t)}` : `${f(a)} at ${clock(a.t)}, now ${f(b)}`; };
  const rr = ends('countBreaths', (e) => e.result.value), hr = ends('countPulse', (e) => e.result.value), bp = ends('bp', (e) => `${e.result.sys} over ${e.result.dia}`), ox = ends('oxRead', (e) => `${e.result.value} percent`);
  const found = [all('skin').length && 'hives', all('airway').length && 'swollen lips', all('listen').length && 'wheezing'].filter(Boolean);
  const did = [...all('epi').map((e) => [e.t, `${doseWorks(e) ? 'epinephrine 0.3 milligrams' : 'an epinephrine injector that did not count'}, ${SITES[e.site]}`]), ...all('oxygen').slice(-1).map((e) => [e.t, `oxygen ${e.flow} liters by ${e.device === 'nrb' ? 'non-rebreather' : 'nasal cannula'}`]), ...all('iv').map((e) => [e.t, 'IV line']),
    ...all('med').map((e) => [e.t, `${name(e.drug)}${e.dose ? ` ${e.dose} ${e.unit}` : ''} ${ROUTE[e.route] || e.route}`])].sort((a, b) => a[0] - b[0]);
  const down = all('position').at(-1)?.pos === 'flat' && !all('walk').length ? all('position', (e) => e.pos === 'flat')[0] : null;
  return [
    ['M', 'What happened', asked('events') ? 'Bee sting on his arm, about fifteen minutes before he came in' : all('friend', (e) => e.topic === 'what').length ? 'Bee sting on a run, then itching and hives' : 'He walked in with a rash, I do not know from what'],
    ['I', 'What is wrong', `${found.length ? `Severe allergic reaction: ${found.join(', ')}` : 'Allergic reaction'}${asked('allergies') ? '. Hives all over from a sting two years ago. No medicine allergies' : ''}`],
    ['S', 'Signs', [rr && `breathing ${rr}`, hr && `pulse ${hr}`, bp && `blood pressure ${bp}`, ox && `oxygen ${ox}`].filter(Boolean).join('; ') || 'I have no numbers for you'],
    ['T', 'Treatment', [...did.map(([t, x]) => `${x}, ${clock(t)}`), ...(down ? [`lying flat since ${clock(down.t)}`] : [])].join('; ') || 'nothing given'],
  ];
}
