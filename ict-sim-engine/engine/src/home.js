// home.js — Home page: which task goes on top, the order of the rest, and the words on the top card. Pure (no DOM).
// Everything comes from the soldier's own record (progress.js), so two soldiers with different records see different pages.
import { isoDate } from './dates.js';

// Dates on Home: month first with the full year, whatever the browser's own setting. Takes a time stamp or 'YYYY-MM-DD'
// (a calendar date, read as that local day so it never moves by a time zone).
export const longDate = (t) => { const [y, m, d] = (typeof t === 'string' ? t : isoDate(new Date(t))).split('-').map(Number); return new Date(y, m - 1, d).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }); };

// One state per task, from progressFrom():
//   missed   the latest graded test was a NO-GO (also when an older GO is on record)
//   overdue  passed, sustain-by date is past          due      passed, sustain-by date within 30 days
//   started  practiced or opened, never graded NO-GO   new      no runs
//   current  passed, nothing due
export function homeState(p) {
  if (p.lastGraded && !p.lastGraded.go) return 'missed';
  return { overdue: 'overdue', 'in-progress': 'started', due: 'due', 'not-started': 'new' }[p.status] || 'current';
}

// Neediest first. Ties: latest NO-GO, earliest sustain-by date, most recently practiced; tasks with no runs take turns, moving
// up one place each day, so a soldier with no record gets a different task on top each day and every task gets its turn.
export const HOME_ORDER = ['missed', 'overdue', 'started', 'due', 'new', 'current'];
// today = null (Tasks page): no turns, tasks with no runs keep the list order.
const dayNumber = (iso) => { const [y, m, d] = iso.split('-').map(Number); return Date.UTC(y, m - 1, d) / 86400000; };
export function homeOrder(rows, today) {
  const by = Object.fromEntries(HOME_ORDER.map((s) => [s, rows.filter((r) => homeState(r.p) === s)])), soonest = (a, b) => (a.p.dueAt ?? Infinity) - (b.p.dueAt ?? Infinity) || 0;
  by.missed.sort((a, b) => b.p.lastGraded.ts - a.p.lastGraded.ts); by.started.sort((a, b) => b.p.lastPlayed - a.p.lastPlayed);
  by.overdue.sort(soonest); by.due.sort(soonest); by.current.sort(soonest);
  const k = today && by.new.length ? dayNumber(today) % by.new.length : 0; by.new = [...by.new.slice(k), ...by.new.slice(0, k)];
  return HOME_ORDER.flatMap((s) => by[s]);
}

const NUM = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'], word = (n) => NUM[n] ?? String(n);
function missedText(run, since) {
  const v = Object.values(run.measures || {}).filter((x) => x === 'GO' || x === 'NO-GO'), miss = v.filter((x) => x === 'NO-GO').length, next = since ? `You practiced on ${longDate(since)}. Test again when you are ready.` : 'Practice it, then test again.';
  if (!miss || v.length < 2) return next; // older records store no measures
  return `You missed ${miss < v.length ? `${word(miss)} of the ${word(v.length)}` : miss === 2 ? 'both' : `all ${word(miss)}`} measures. ${next}`;
}

// tone: colour of the status tag. Tags on the small cards use the same words.
export const HOME_TAG = { missed: ['NO-GO', 'nogo'], overdue: ['Overdue', 'nogo'], started: ['In progress', 'info'], due: ['Due soon', 'warn'], new: ['Not started', 'none'], current: ['GO', 'go'] };
const AGAIN = [['instructional', 'Practice again'], ['evaluation', 'Test again']];
// hasPlan = VITAL can say which steps were missed (engine/missed.js), so practice covers only those. Once the task was practiced after
// the NO-GO, the test leads instead.
// Top card: { state, tag, tone, text, buttons: [[mode, label], …] }. First button = the main one. mode 'open' = the task's own page.
export function homeCard(p, hasPlan = false) {
  const state = homeState(p), [tag, tone] = HOME_TAG[state], c = (text, buttons = AGAIN, t = tag) => ({ state, tag: t, tone, text, buttons });
  if (state === 'missed') {
    const since = p.lastPractice > p.lastGraded.ts ? p.lastPractice : null, both = [hasPlan ? ['missed', 'Practice what you missed'] : AGAIN[0], AGAIN[1]];
    return c(missedText(p.lastGraded, since) + (p.completedAt ? ' Your earlier GO is still on your record.' : ''), since ? both.reverse() : both, `NO-GO on ${longDate(p.lastGraded.ts)}`);
  }
  if (state === 'overdue') return c(`The sustain-by date was ${longDate(p.dueAt)}. Practice it, then test again.`);
  if (state === 'due') return c(`Sustain by ${longDate(p.dueAt)}. Practice it, then test again.`);
  if (state === 'new') return c('Start with guided practice. It coaches you step by step.', [['instructional', 'Practice'], ['evaluation', 'Take the test']]);
  if (state === 'current') return c(`You have a GO on every task in VITAL. ${p.dueAt ? `This one has the next sustain-by date, ${longDate(p.dueAt)}.` : 'Practice any time.'}`);
  if (p.lastGraded) return c('Your last test was a GO. The knowledge check is still to do.', [['open', 'Open the task'], ['instructional', 'Practice again']]); // tasks with a knowledge check
  if (p.lastPractice) return c(`You practiced this on ${longDate(p.lastPractice)}. Test yourself when you are ready.`, [['evaluation', 'Take the test'], ['instructional', 'Practice again']]);
  return c('You started this one but have not finished a run.', [['instructional', 'Practice'], ['evaluation', 'Take the test']]);
}
// The task's own page: Home's status and buttons, but the words are about this task only and both ways to run it are always there.
export function taskCard(p, hasPlan = false) {
  const c = homeCard(p, hasPlan), buttons = c.buttons.filter(([mode]) => mode !== 'open'), has = (m) => buttons.some(([mode]) => mode === m);
  if (!has('evaluation')) buttons.unshift(AGAIN[1]);
  if (!has('instructional')) buttons.push(['instructional', 'Practice the whole task']);
  const text = c.state === 'new' ? '' // the buttons already say where to start
    : c.state === 'current' ? `You have a GO on this task. ${p.dueAt ? `Sustain by ${longDate(p.dueAt)}. ` : ''}Practice any time.` : c.text;
  return { ...c, text, buttons };
}
// One line under a small card's status.
export function homeNote(p) {
  const state = homeState(p);
  if (state === 'missed') return `Tested ${longDate(p.lastGraded.ts)}`;
  if (state === 'new') return 'No runs yet';
  if (state === 'started') return p.lastGraded ? 'Knowledge check to do' : p.lastPractice ? `Practiced ${longDate(p.lastPractice)}` : 'No finished runs yet';
  return p.dueAt ? `Sustain by ${longDate(p.dueAt)}` : `Passed ${longDate(p.completedAt)}`;
}

// ---- Tasks page ----
// Tabs over the cards. Every state sits under exactly one tab; the first tab has no states and shows everything.
export const TASK_TABS = [
  { id: 'all', label: 'All' }, { id: 'work', label: 'Needs work', states: ['missed', 'overdue', 'started'] }, { id: 'due', label: 'Due soon', states: ['due'] },
  { id: 'new', label: 'Not started', states: ['new'] }, { id: 'go', label: 'GO', states: ['current'] }];
// The line under a card's title.
export function taskNote(p) {
  const state = homeState(p), v = state === 'missed' ? Object.values(p.lastGraded.measures || {}).filter((x) => x === 'GO' || x === 'NO-GO') : [], miss = v.filter((x) => x === 'NO-GO').length;
  if (miss && v.length > 1) return `${homeNote(p)}. Missed ${miss} of ${v.length} measures.`;
  return state === 'due' ? `Still GO. ${homeNote(p)}.` : state === 'overdue' ? `The sustain-by date was ${longDate(p.dueAt)}` : homeNote(p);
}
