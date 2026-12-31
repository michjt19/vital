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
test('accessibility: kept and sent only when ticked, so older queued reports are unchanged', () => {
  const a = I.newReport({ access: true }, 'could not reach it', 'u1', 5, true);
  assert.equal(a.accessibility, true); assert.equal(I.reportRow(a).accessibility, true); assert.equal(a.ict_id, null);
  assert.ok(!('accessibility' in I.newReport({ ict: 'tq' }, 'n', 'u1', 5))); assert.ok(!('accessibility' in I.reportRow({ client_id: 'old-record', note: 'n' })));
});
const msg = (id, by_admin, read_at = null) => ({ id, by_admin, body: 'm' + id, created_at: '2026-12-29T00:00:00Z', read_at });
const rep = (status, ...issue_messages) => ({ id: 'r-' + status, ict_id: 'tq', status, created_at: '2026-12-29T00:00:00Z', issue_messages });
test('replies: whose turn it is', () => {
  const asked = rep('question', msg(1, true)), answered = rep('question', msg(2, false), msg(1, true));
  assert.deepEqual(I.messagesOf(answered).map((m) => m.id), [1, 2]);
  assert.deepEqual([I.isWaiting(asked), I.isAnswered(asked), I.needsAdmin(asked)], [true, false, false]);
  assert.deepEqual([I.isWaiting(answered), I.isAnswered(answered), I.needsAdmin(answered)], [false, true, true]);
  assert.equal(I.needsAdmin(rep('open')), true); assert.equal(I.needsAdmin(rep('under_review')), false);
  assert.deepEqual(['open', 'under_review', 'question', 'fixed', 'no_change', 'resolved'].map((s) => I.isClosed(rep(s))), [false, false, false, true, true, true]);
  assert.deepEqual([...I.OPEN_STATUSES, ...I.CLOSED_STATUSES].sort(), ['fixed', 'no_change', 'open', 'question', 'resolved', 'under_review']);
  assert.equal(I.firstKind(rep('open')), 'question'); assert.equal(I.firstKind(answered), 'fixed');
});
test('replies: every status has words on both sides, and a reader never sees a raw one', () => {
  for (const s of [...I.OPEN_STATUSES, ...I.CLOSED_STATUSES]) { assert.notEqual(I.myTag(rep(s))[0], s); assert.notEqual(I.adminTag(rep(s))[0], s); }
  assert.equal(I.myTag(rep('question', msg(1, true), msg(2, false)))[0], 'Answer sent'); assert.equal(I.adminTag(rep('question', msg(1, true), msg(2, false)))[0], 'They answered');
});
test('Home notice: only for replies not opened yet', () => {
  const t = () => 'Tourniquet';
  assert.equal(I.replyNotice(null, t), null); assert.equal(I.replyNotice([rep('fixed', msg(1, true, '2026-12-29T01:00:00Z')), rep('open')], t), null);
  assert.equal(I.replyNotice([rep('question', msg(1, true))], t).text, 'Tourniquet. The VITAL admin has a question.');
  assert.equal(I.replyNotice([rep('fixed', msg(1, true))], t).text, 'Tourniquet. Marked fixed.');
  assert.equal(I.replyNotice([rep('fixed', msg(1, true)), rep('no_change', msg(2, true))], t).title, 'You have replies to 2 reports');
});
test('admin list: what needs a look first, then newest', () => {
  const r = (id, status, day, ...m) => ({ id, status, created_at: `2026-12-${day}T00:00:00Z`, issue_messages: m });
  assert.deepEqual(I.adminOrder([r('a', 'under_review', 29), r('b', 'open', 20), r('c', 'question', 10, msg(1, true), msg(2, false)), r('d', 'open', 25)]).map((x) => x.id), ['d', 'b', 'c', 'a']);
});
test('issueWhere', () => {
  const t = (id) => ({ tq: 'Tourniquet' })[id];
  assert.equal(I.issueWhere({ ict_id: 'tq', step_id: 'S3' }, t), 'Tourniquet · step S3');
  assert.equal(I.issueWhere({ ict_id: 'zz', question_id: 'q1' }, t), 'zz · question q1');
  assert.equal(I.issueWhere({}, t), 'Whole site');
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
