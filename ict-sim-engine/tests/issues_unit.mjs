// issues_unit.mjs — unit tests for src/issues.js (Phase 3.4).
// Run from repo root: node ict-sim-engine/tests/issues_unit.mjs  (exit code = result)
import assert from 'node:assert/strict';
const I = await import('../engine/src/issues.js');

const tests = [];
const test = (name, fn) => tests.push([name, fn]);

test('newReport: trims, caps note at 500, empty note → null, unique ids', () => {
  const a = I.newReport({ ict: 'tq', step: 'S3' }, '  strap wrong  ', 'u1', 5);
  assert.deepEqual({ ...a, client_id: 'x' }, { client_id: 'x', uid: 'u1', ict_id: 'tq', step_id: 'S3', question_id: null, note: 'strap wrong', ts: 5 });
  assert.equal(I.newReport({ ict: 'tq' }, 'x'.repeat(600), 'u1').note.length, I.ISSUE_NOTE_MAX);
  assert.equal(I.newReport({ ict: 'tq' }, '   ', 'u1').note, null);
  assert.notEqual(I.newReport({}, '', 'u1').client_id, I.newReport({}, '', 'u1').client_id);
  assert.ok(a.client_id.length >= 8 && a.client_id.length <= 64);
});
test('reportRow: never sends uid or local timestamp', () => {
  const row = I.reportRow(I.newReport({ ict: 'tq', question: 'q4' }, 'n', 'u1'));
  assert.deepEqual(Object.keys(row).sort(), ['client_id', 'ict_id', 'note', 'question_id', 'step_id']);
});
test('issueWhere', () => {
  const t = (id) => ({ tq: 'Tourniquet' })[id];
  assert.equal(I.issueWhere({ ict_id: 'tq', step_id: 'S3' }, t), 'Tourniquet · step S3');
  assert.equal(I.issueWhere({ ict_id: 'zz', question_id: 'q1' }, t), 'zz · question q1');
  assert.equal(I.issueWhere({}, t), 'General');
});
test('partitionQueue: per account, drops malformed entries', () => {
  const q = [{ client_id: 'aaaaaaaa', uid: 'u1' }, { client_id: 'bbbbbbbb', uid: 'u2' }, null, { uid: 'u1' }, { client_id: 'cccccccc' }];
  const p = I.partitionQueue(q, 'u1');
  assert.deepEqual(p.mine.map((r) => r.client_id), ['aaaaaaaa']); assert.deepEqual(p.others.map((r) => r.client_id), ['bbbbbbbb']);
  assert.deepEqual(I.partitionQueue('junk', 'u1'), { mine: [], others: [] });
});

let fail = 0;
for (const [name, fn] of tests) { try { await fn(); console.log('PASS', name); } catch (e) { fail++; console.log('FAIL', name, '\n  ', e.message); } }
console.log(fail ? `${fail} failed` : `all ${tests.length} passed`);
process.exit(fail ? 1 : 0);
