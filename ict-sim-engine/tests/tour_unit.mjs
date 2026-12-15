// tour_unit.mjs — pure parts of the guided tour: step order, coach-card placement, profile check. Run from repo root.
import { TOUR_STEPS, TOUR_STOPS, WALK, placeCard, profileGaps, holeClip } from '../engine/src/tour.js';

let n = 0, fail = 0;
const t = (name, cond) => { n++; if (!cond) { fail++; console.error('FAIL ' + name); } };
const ids = TOUR_STEPS.map((s) => s.id);

t('starts with welcome then overview', ids[0] === 'welcome' && ids[1] === 'overview');
t('ends with the settings profile, then finish', ids.at(-2) === 'settings' && ids.at(-1) === 'finish');
t('settings step is interactive and gated on the profile', TOUR_STEPS.find((s) => s.id === 'settings').interactive && TOUR_STEPS.find((s) => s.id === 'settings').gate === 'profile');
t('every walkthrough step has a route, target, title, body and a valid stop', WALK.every((s) => s.route && s.target && s.title && typeof s.body === 'function' && TOUR_STOPS[s.stop]));
t('walkthrough visits stops in route order', WALK.every((s, k) => k === 0 || s.stop >= WALK[k - 1].stop));
t('every stop on the overview is visited', TOUR_STOPS.every((_, k) => WALK.some((s) => s.stop === k)));
t('only the profile step lets the user interact', WALK.filter((s) => s.interactive).map((s) => s.id).join() === 'settings');
t('task step routes to the first task', TOUR_STEPS.find((s) => s.id === 'task').route({ firstTask: 'io-0238' }) === '#task-io-0238');
t('catalog copy without an MOS points to the last stop', /last stop/.test(TOUR_STEPS.find((s) => s.id === 'catalog').body({ hasMos: false })));
t('catalog copy with an MOS names it', /68W/.test(TOUR_STEPS.find((s) => s.id === 'catalog').body({ hasMos: true, mos: '68W' })));

t('profile: all missing', profileGaps({}, ['68W']).join() === 'name,unit,MOS');
t('profile: whitespace is missing', profileGaps({ name: '  ', unit: 'A', mos: '68W' }, ['68W']).join() === 'name');
t('profile: unsupported MOS is missing', profileGaps({ name: 'SPC Doe', unit: 'A Co', mos: '68C' }, ['68W']).join() === 'MOS');
t('profile: complete', profileGaps({ name: 'SPC Doe', unit: 'A Co', mos: '68W' }, ['68W']).length === 0);

const card = { w: 380, h: 220 };
t('places right of a target on the left', placeCard({ x: 40, y: 200, w: 300, h: 200 }, card, 1280, 800).side === 'right');
t('places left of a target on the right', placeCard({ x: 900, y: 200, w: 340, h: 200 }, card, 1280, 800).side === 'left');
t('places below a full-width target near the top', placeCard({ x: 20, y: 80, w: 1240, h: 200 }, card, 1280, 800).side === 'bottom');
t('places above a full-width target near the bottom', placeCard({ x: 20, y: 500, w: 1240, h: 260 }, card, 1280, 800).side === 'top');
const big = placeCard({ x: 0, y: 0, w: 1280, h: 800 }, card, 1280, 800);
t('docks when nothing fits', big.side.startsWith('dock'));
const p = placeCard({ x: 40, y: 760, w: 300, h: 30 }, card, 1280, 800);
t('card stays on screen (clamped)', p.y + card.h <= 800 - 12 && p.y >= 12);
t('narrow screen docks bottom for a target up top', placeCard({ x: 10, y: 60, w: 360, h: 200 }, { w: 366, h: 240 }, 390, 844).side === 'dock-bottom');
t('narrow screen docks top for a target low down', placeCard({ x: 10, y: 600, w: 360, h: 200 }, { w: 366, h: 240 }, 390, 844).side === 'dock-top');
t('hole clip cuts the spotlight out', holeClip({ x: 10, y: 20, w: 100, h: 50 }).includes('evenodd') && holeClip({ x: 10, y: 20, w: 100, h: 50 }).includes('110px 70px'));

console.log(`tour_unit: ${n - fail}/${n} passed`);
process.exit(fail ? 1 : 0);
