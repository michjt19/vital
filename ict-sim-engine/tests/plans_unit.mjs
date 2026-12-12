// plans_unit.mjs — unit tests for src/plans.js (Phase 2.5).
// Run from repo root: node ict-sim-engine/tests/plans_unit.mjs  (exit code = result)
import assert from 'node:assert/strict';
const P = await import('../engine/src/plans.js');

const tests = [];
const test = (name, fn) => tests.push([name, fn]);
const DAY = 86400000, NOW = Date.UTC(2026, 11, 12, 12);

test('isoDate/addDays: local dates, month and year rollover', () => {
  assert.equal(P.isoDate(new Date(2026, 0, 5)), '2026-01-05');
  assert.equal(P.addDays('2026-12-30', 3), '2027-01-02');
  assert.equal(P.addDays('2028-02-28', 1), '2028-02-29');
});
test('suggestAttendees: overdue or not-started for any selected task', () => {
  const members = [{ user_id: 'a' }, { user_id: 'b' }, { user_id: 'c' }];
  const ev = new Map([
    ['a', [{ type: 'ict.completed', ict: 'tq', ts: NOW - 10 * DAY }]],                 // tq current
    ['b', [{ type: 'ict.completed', ict: 'tq', ts: NOW - 400 * DAY }]],                // tq overdue
    ['c', [{ type: 'ict.completed', ict: 'tq', ts: NOW - 340 * DAY }, { type: 'ict.completed', ict: 'io', ts: NOW - 5 * DAY }]], // tq due (not suggested)
  ]);
  assert.deepEqual(P.suggestAttendees(members, ev, ['tq'], NOW), ['b']);
  assert.deepEqual(P.suggestAttendees(members, ev, ['tq', 'io'], NOW), ['a', 'b']); // a has not started io
  assert.deepEqual(P.suggestAttendees(members, ev, [], NOW), []);
});
test('equipmentFor: union in first-seen order, case-insensitive dedupe, missing lists ok', () => {
  assert.deepEqual(P.equipmentFor([{ TASK: { equipment: ['Gloves', 'Tourniquet'] } }, { TASK: { equipment: ['gloves ', 'Sharps container'] } }, { TASK: {} }, null]), ['Gloves', 'Tourniquet', 'Sharps container']);
});
test('validatePlan: required fields and limits', () => {
  const ok = { title: 'TQ lane', unit_id: 's1', event_date: '2026-12-20', event_time: '09:30', location: 'Bldg 2', duration_min: '90', notes: '', tasks: ['tq'] };
  assert.equal(P.validatePlan(ok, '2026-12-12'), null);
  assert.match(P.validatePlan({ ...ok, title: ' ' }, '2026-12-12'), /Title/);
  assert.match(P.validatePlan({ ...ok, unit_id: '' }, '2026-12-12'), /section/);
  assert.match(P.validatePlan({ ...ok, event_date: '' }, '2026-12-12'), /date/);
  assert.match(P.validatePlan({ ...ok, event_date: '2026-12-11' }, '2026-12-12'), /past/);
  assert.equal(P.validatePlan({ ...ok, event_date: '2026-12-11' }, '2026-12-12', { isNew: false }), null);
  assert.match(P.validatePlan({ ...ok, event_time: '25:00' }, '2026-12-12'), /HH:MM/);
  assert.equal(P.validatePlan({ ...ok, event_time: '', duration_min: '' }, '2026-12-12'), null);
  assert.match(P.validatePlan({ ...ok, duration_min: '4' }, '2026-12-12'), /5–1440/);
  assert.match(P.validatePlan({ ...ok, duration_min: '1.5' }, '2026-12-12'), /5–1440/);
  assert.match(P.validatePlan({ ...ok, tasks: [] }, '2026-12-12'), /task/);
});
test('calendarMonths: covers the window, Sunday-first weeks, padded', () => {
  const ms = P.calendarMonths('2026-12-12', 30);
  assert.deepEqual(ms.map((m) => [m.y, m.m]), [[2026, 11], [2027, 0]]);
  assert.equal(ms[0].weeks[0].indexOf('2026-12-01'), 2); // 1 Dec 2026 is a Tuesday
  assert.ok(ms.every((m) => m.weeks.every((w) => w.length === 7)));
  assert.equal(P.calendarMonths('2026-12-12', 90).length, 4); // Dec, Jan, Feb, Mar (12 Mar 2027)
  assert.equal(P.calendarMonths('2026-12-01', 30).length, 1); // ends 31 Dec
});
test('plansInWindow / upcoming: ordering, window, drafts excluded from Soldier view', () => {
  const plans = [
    { title: 'B', event_date: '2026-12-20', event_time: null, status: 'published' },
    { title: 'A', event_date: '2026-12-20', event_time: '08:00', status: 'published' },
    { title: 'Old', event_date: '2026-12-01', status: 'published' },
    { title: 'Far', event_date: '2027-03-30', status: 'published' },
    { title: 'Draft', event_date: '2026-12-15', status: 'draft' },
  ];
  assert.deepEqual(P.plansInWindow(plans, '2026-12-12', 30).map((p) => p.title), ['Draft', 'A', 'B']);
  assert.deepEqual(P.upcoming(plans, '2026-12-12').map((p) => p.title), ['A', 'B']);
  assert.deepEqual(P.upcoming(plans, '2026-12-12', 5).map((p) => p.title), ['A', 'B', 'Far']);
});

let fail = 0;
for (const [name, fn] of tests) { try { await fn(); console.log('PASS', name); } catch (e) { fail++; console.log('FAIL', name, '\n  ', e.message); } }
console.log(fail ? `${fail} failed` : `all ${tests.length} passed`);
process.exit(fail ? 1 : 0);
