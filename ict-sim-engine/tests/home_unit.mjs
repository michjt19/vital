// home_unit.mjs — which task Home puts on top, in what order the rest follow, and what the top card says (src/home.js).
// Run from repo root: node ict-sim-engine/tests/home_unit.mjs  (exit code = result)
import assert from 'node:assert/strict';
const H = await import('../engine/src/home.js');
const { progressFrom } = await import('../engine/src/engine/progress.js');

const tests = [];
const test = (name, fn) => tests.push([name, fn]);
const DAY = 86400000, at = (y, m, d) => new Date(y, m - 1, d, 12).getTime(), NOW = at(2026, 12, 25);
const evalRun = (ict, ts, go, extra = {}) => ({ type: 'run.completed', ict, mode: 'evaluation', go, ts, ...extra });
const pass = (ict, ts) => [evalRun(ict, ts, true), { type: 'ict.completed', ict, ts: ts + 1 }];
const practice = (ict, ts) => ({ type: 'run.completed', ict, mode: 'instructional', go: false, ts });
const row = (events, id, cycle = 365) => ({ id, p: progressFrom([...events].sort((a, b) => a.ts - b.ts), id, NOW, cycle) });
const state = (events, cycle) => H.homeState(row(events, 'x', cycle).p);
const order = (events, ids, today = '2026-12-25') => H.homeOrder(ids.map((id) => row(events, id)), today).map((r) => r.id);
const card = (events) => { const r = row(events, 'x'); return H.homeCard(r.p); };

test('dates are month first with the full year', () => {
  assert.equal(H.longDate(at(2026, 12, 23)), 'December 23, 2026');
  assert.equal(H.longDate('2027-01-04'), 'January 4, 2027'); // a stored calendar date stays that date in every time zone
});
test('state: no runs → new; opening the intro is not a run', () => { assert.equal(state([]), 'new'); assert.equal(state([{ type: 'ict.opened', ict: 'x', ts: NOW }]), 'new'); });
test('state: practiced but not tested → started', () => assert.equal(state([practice('x', NOW - DAY)]), 'started'));
test('state: tested and not passed → missed, also after more practice', () => assert.equal(state([evalRun('x', NOW - 2 * DAY, false), practice('x', NOW - DAY)]), 'missed'));
test('state: passed after a NO-GO → current', () => assert.equal(state([evalRun('x', NOW - 2 * DAY, false), ...pass('x', NOW - DAY)]), 'current'));
test('state: the latest test counts, so a NO-GO after a GO → missed', () => assert.equal(state([...pass('x', NOW - 9 * DAY), evalRun('x', NOW - DAY, false)]), 'missed'));
test('state: sustain-by date within 30 days → due, past → overdue', () => { assert.equal(state(pass('x', NOW - 345 * DAY)), 'due'); assert.equal(state(pass('x', NOW - 400 * DAY)), 'overdue'); });
test('state: a decision-only run is practice, never a NO-GO', () => assert.equal(state([evalRun('x', NOW - DAY, false, { result: 'decision-only' })]), 'started'));

test('order: missed, overdue, started, due, new, current', () => {
  const ev = [...pass('cur', NOW - DAY), ...pass('due', NOW - 345 * DAY), practice('sta', NOW - DAY), ...pass('ove', NOW - 400 * DAY), evalRun('mis', NOW - 5 * DAY, false)];
  assert.deepEqual(order(ev, ['cur', 'new', 'due', 'sta', 'ove', 'mis']), ['mis', 'ove', 'sta', 'due', 'new', 'cur']);
});
test('order: the most recent NO-GO comes first', () => assert.deepEqual(order([evalRun('a', NOW - 5 * DAY, false), evalRun('b', NOW - DAY, false)], ['a', 'b']), ['b', 'a']));
test('order: among passed tasks, the next sustain-by date comes first', () => assert.deepEqual(order([...pass('a', NOW - DAY), ...pass('b', NOW - 50 * DAY)], ['a', 'b']), ['b', 'a']));
test('no runs at all: every task gets its turn on top, one per day, and the list stays complete', () => {
  const ids = ['a', 'b', 'c', 'd', 'e'], days = ['2026-12-25', '2026-12-26', '2026-12-27', '2026-12-28', '2026-12-29'];
  assert.deepEqual(days.map((d) => order([], ids, d)[0]).sort(), ids);
  assert.equal(order([], ids, days[0])[0], order([], ids, days[0])[0]);
  for (const d of days) assert.deepEqual(order([], ids, d).sort(), ids);
});
test('no tasks → empty', () => assert.deepEqual(order([], []), []));

test('card: missed says the date, how many measures, and what to do', () => {
  const c = card([evalRun('x', at(2026, 12, 23), false, { measures: { M1: 'GO', M2: 'NO-GO', M3: 'GO', M4: 'NO-GO' } })]);
  assert.deepEqual([c.tag, c.tone, c.text, c.buttons], ['NO-GO on December 23, 2026', 'nogo', 'You missed two of the four measures. Practice it, then test again.', [['instructional', 'Practice again'], ['evaluation', 'Test again']]]);
});
test('card: missed one, missed all, and no measures stored', () => {
  assert.match(card([evalRun('x', NOW, false, { measures: { M1: 'GO', M2: 'NO-GO', M3: 'GO' } })]).text, /^You missed one of the three measures\./);
  assert.match(card([evalRun('x', NOW, false, { measures: { M1: 'NO-GO', M2: 'NO-GO' } })]).text, /^You missed both measures\./);
  assert.match(card([evalRun('x', NOW, false, { measures: { M1: 'NO-GO', M2: 'NO-GO', M3: 'NO-GO' } })]).text, /^You missed all three measures\./);
  assert.equal(card([evalRun('x', NOW, false)]).text, 'Practice it, then test again.');
  assert.equal(card([evalRun('x', NOW, false, { measures: { M1: 'GO', M2: 'GO' } })]).text, 'Practice it, then test again.');
});
test('card: a NO-GO after a GO says the earlier GO still counts', () => { const c = card([...pass('x', NOW - 9 * DAY), evalRun('x', NOW - DAY, false)]); assert.match(c.tag, /^NO-GO on /); assert.equal(c.text, 'Practice it, then test again. Your earlier GO is still on your record.'); });
test('card: practiced asks for the test, and offers it first', () => {
  const c = card([practice('x', at(2026, 12, 24))]);
  assert.equal(c.text, 'You practiced this on December 24, 2026. Test yourself when you are ready.'); assert.deepEqual(c.buttons[0], ['evaluation', 'Take the test']);
});
test('card: left before finishing', () => { const c = card([{ type: 'run.started', ict: 'x', ts: NOW }, { type: 'run.abandoned', ict: 'x', ts: NOW + 1 }]); assert.equal(c.text, 'You started this one but have not finished a run.'); assert.deepEqual(c.buttons[0], ['instructional', 'Practice']); });
test('card: a GO that still needs its knowledge check never asks for another test', () => { const c = card([evalRun('x', NOW, true)]); assert.match(c.text, /knowledge check/); assert.equal(c.buttons[0][0], 'open'); });
test('card: new, due, overdue and current', () => {
  assert.deepEqual([card([]).tag, card([]).buttons[0]], ['Not started', ['instructional', 'Practice']]);
  assert.match(card(pass('x', NOW - 345 * DAY)).text, /^Sustain by \w+ \d+, 20\d\d\./); assert.equal(card(pass('x', NOW - 345 * DAY)).tag, 'Due soon');
  assert.equal(card(pass('x', NOW - 400 * DAY)).tag, 'Overdue'); assert.match(card(pass('x', NOW - 400 * DAY)).text, /sustain-by date was \w+ \d+, 20\d\d/);
  assert.equal(card(pass('x', NOW - DAY)).tag, 'GO'); assert.match(card(pass('x', NOW - DAY)).text, /^You have a GO on every task in VITAL\./);
});
test('note under the other tasks', () => {
  const note = (ev) => H.homeNote(row(ev, 'x').p);
  assert.equal(note([]), 'No runs yet'); assert.equal(note([evalRun('x', at(2026, 12, 23), false)]), 'Tested December 23, 2026');
  assert.equal(note([practice('x', at(2026, 12, 24))]), 'Practiced December 24, 2026'); assert.match(note(pass('x', NOW - DAY)), /^Sustain by December/);
  assert.equal(H.homeNote(row(pass('x', NOW - DAY), 'x', null).p), `Passed ${H.longDate(NOW - DAY)}`); // no sustainment cycle
});

// ---- a task's own page: Home's status and buttons, about this task only ----
test('task page: both ways to run it are always there, and Home decides which one leads', () => {
  const tc = (ev, plan) => H.taskCard(row(ev, 'x').p, plan), modes = (ev, plan) => tc(ev, plan).buttons.map((b) => b[0]).join();
  assert.equal(modes([]), 'instructional,evaluation'); assert.equal(modes([practice('x', NOW)]), 'evaluation,instructional');
  const miss = [evalRun('x', NOW - 2 * DAY, false)]; assert.equal(modes(miss), 'instructional,evaluation'); assert.equal(modes(miss, true), 'missed,evaluation,instructional');
  assert.equal(modes([...miss, practice('x', NOW - DAY)], true), 'evaluation,missed,instructional'); assert.equal(tc(miss, true).buttons[2][1], 'Practice the whole task');
  assert.equal(modes([evalRun('x', NOW - DAY, true)]), 'evaluation,instructional'); // GO, knowledge check still to do: no button that opens the page you are on
  for (const ev of [[], miss, [practice('x', NOW)], pass('x', NOW - DAY), pass('x', NOW - 345 * DAY), pass('x', NOW - 400 * DAY)]) assert.equal(tc(ev).buttons[0][0], card(ev).buttons[0][0]);
});
test('task page: a GO speaks for this task only, never for every task', () => {
  const text = (ev, cycle) => H.taskCard(row(ev, 'x', cycle).p).text;
  assert.match(text(pass('x', NOW - DAY)), /^You have a GO on this task\. Sustain by December \d+, 2027\. Practice any time\.$/);
  assert.equal(text(pass('x', NOW - DAY), null), 'You have a GO on this task. Practice any time.'); assert.equal(text([]), '');
});

// ---- Tasks page: the same states as Home, grouped under tabs ----
test('tabs: every state has exactly one tab, and Needs work holds NO-GO, overdue and in progress', () => {
  assert.deepEqual(H.TASK_TABS.map((t) => t.label), ['All', 'Needs work', 'Due soon', 'Not started', 'GO']);
  assert.deepEqual(H.HOME_ORDER.map((s) => H.TASK_TABS.filter((t) => t.states?.includes(s)).map((t) => t.label)), [['Needs work'], ['Needs work'], ['Needs work'], ['Due soon'], ['Not started'], ['GO']]);
});
test('tasks: neediest first, and tasks with no runs keep the list order every day', () => {
  const ev = [...pass('cur', NOW - DAY), evalRun('mis', NOW - DAY, false)], ids = ['cur', 'n1', 'n2', 'n3', 'mis'];
  assert.deepEqual(H.homeOrder(ids.map((id) => row(ev, id)), null).map((r) => r.id), ['mis', 'n1', 'n2', 'n3', 'cur']);
});
test('tasks: the line under each title', () => {
  const note = (ev) => H.taskNote(row(ev, 'x').p), miss = (m) => note([evalRun('x', at(2026, 12, 23), false, { measures: m })]);
  assert.equal(miss({ M1: 'GO', M2: 'NO-GO', M3: 'NO-GO', M4: 'GO' }), 'Tested December 23, 2026. Missed 2 of 4 measures.');
  assert.equal(miss({ M1: 'NO-GO', M2: 'NO-GO' }), 'Tested December 23, 2026. Missed 2 of 2 measures.'); assert.equal(miss(undefined), 'Tested December 23, 2026'); assert.equal(miss({ M1: 'NO-GO' }), 'Tested December 23, 2026');
  assert.match(note(pass('x', NOW - 345 * DAY)), /^Still GO\. Sustain by January \d+, 2027\.$/); assert.match(note(pass('x', NOW - 400 * DAY)), /^The sustain-by date was \w+ \d+, 2026$/);
  assert.equal(note([]), 'No runs yet'); assert.equal(note([practice('x', at(2026, 12, 24))]), 'Practiced December 24, 2026'); assert.match(note(pass('x', NOW - DAY)), /^Sustain by December/);
});

let failed = 0;
for (const [n, f] of tests) { try { await f(); console.log('PASS ' + n); } catch (e) { failed++; console.log('FAIL ' + n + '\n  ' + (e.message || e)); } }
console.log(failed ? `${failed} of ${tests.length} failed` : `all ${tests.length} passed`); process.exit(failed ? 1 : 0);
