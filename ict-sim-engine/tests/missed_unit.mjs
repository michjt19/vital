// missed_unit.mjs — "Practice what you missed" (engine/missed.js and each sick-call task's practice.js): the plan comes from the soldier's
// own last test, every miss that can fail a measure leads to a real step, and the steps done for them are done right.
// Run: node ict-sim-engine/tests/missed_unit.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
const { missedPlan } = await import('../engine/src/engine/missed.js');
const { progressFrom } = await import('../engine/src/engine/progress.js');
const { homeCard } = await import('../engine/src/home.js');
const PKGS = await Promise.all(['derm', 'gyn', 'tele', 'dental', 'gi'].map(async (t) => (await import(`../engine/src/ict/${t}/index.js`)).default));
const by = (id) => PKGS.find((p) => p.id === id), derm = by('derm-0125'), tele = by('tele-0167');
const flow = (p, c) => p.forCase(p.CONTENT.FLOW, c), critical = (p) => Object.keys(p.ERRORS).filter((k) => p.ERRORS[k].critical);
const run = (p, id, codes, more = {}) => ({ type: 'run.completed', ict: p.id, mode: 'evaluation', go: false, uuid: `run-${id}`, ts: 1000, info: { case: id }, errorLog: codes.map((code) => ({ step: `P${p.ERRORS[code]?.measure.slice(1) ?? 1}`, code, critical: p.ERRORS[code]?.critical ?? true })), ...more });
const ids = (plan) => plan.steps.map((s) => s.id);

// Codes that can only ever be stored for some patients, because the step itself is only theirs (FLOW `for`).
const ONLY = { TELE_PHOTO: ['A'], TELE_PHOTO_ID: ['A'], DENT_NO_FILLING: ['A'], DENT_FILL_STEPS: ['A'], DENT_ORDER_FILL: ['A'], DENT_TOOTH: ['C'], DENT_REPLANT: ['C'] };
for (const p of PKGS) {
  test(`${p.id}: every miss that can fail a measure has a step to practice, for every patient who can have it`, () => {
    assert.deepEqual(Object.keys(p.MISSED).sort(), critical(p).sort());
    for (const code of critical(p)) {
      assert.ok(p.MISSED[code].length, code); p.MISSED[code].forEach((id) => assert.ok(p.CONTENT.FLOW.some((f) => f.id === id), `${code}: ${id}`));
      assert.deepEqual(p.CASES.filter((c) => missedPlan(p, run(p, c.id, [code]))).map((c) => c.id), ONLY[code] || p.CASES.map((c) => c.id), code);
    }
  });
  // Plays the right picks the way the shared player does (caseplayer.js, choose), one step at a time.
  test(`${p.id}: the right picks finish every step for every patient, with nothing wrong on the way`, () => {
    const C = p.CONTENT;
    for (const c of p.CASES) {
      const a = p.newAnswers(); let seq = 0; const inList = (l, v) => { if (!l.includes(v)) l.push(v); };
      for (const f of flow(p, c).filter((x) => x.id !== 'note')) {
        assert.equal(p.stepDone(f.id, c, a), false, `${c.id} ${f.id} is done before it starts`);
        for (const [kind, value, extra] of p.rightPicks(f.id, c)) {
          const at = `${c.id} ${f.id}: ${kind} ${value}`;
          if (kind === 'look') a.looked = true;
          else {
            assert.equal(p.blocked?.(kind, value, c, a, extra) || '', '', at); assert.equal(p.judge(kind, value, c, a, kind === 'ask' ? f.id : extra), null, at);
            if (kind === 'ask') inList(a.asked, value); if (kind === 'recheckAsk') a.symptoms = true; if (kind === 'remove') a[value] = true;
            if (kind === 'tool') { if (value === 'gloves') a.gloves = true; else inList(f.id === 'recheck' ? a.retaken : a.taken, value); }
            if (['protocol', 'sig', 'interval', 'activity', 'disposition', 'review', 'treatment'].includes(kind) && !(kind === 'treatment' && C.TREATMENTS.find((t) => t.v === value).extra)) a[kind] = value;
            if (kind === 'treatment' && value !== 'refer') inList(a.given, value);
            if (['relief', 'returnIf', ...(C.LISTS || [])].includes(kind)) { assert.equal(extra, true, at); inList(a[kind], value); }
            a.vitals = C.VITAL_TOOLS.every((t) => a.taken.includes(t)); a.rechecked = a.symptoms && C.VITAL_TOOLS.every((t) => a.retaken.includes(t));
            p.record?.(kind, value, a, c, extra); p.settle?.(a, c);
          }
          Object.entries(p.milestones(a, c)).forEach(([k, done]) => { if (done && !a.order[k]) a.order[k] = ++seq; });
        }
        assert.deepEqual(p.remaining(f.id, c, a), [], `${c.id} ${f.id}`);
      }
      const last = `P${p.STEPS.length}`; // only the note, which is always written by the learner, is still open
      assert.deepEqual(p.allErrors(c, a).filter((e) => e.step !== last), [], c.id);
    }
  });
}

test('the plan is the soldier’s own misses: each step once, in the task’s order, with what was missed there', () => {
  const plan = missedPlan(derm, run(derm, 'B', ['DERM_DOC_WRONG', 'DERM_NO_ALLERGY', 'DERM_TREATMENT', 'DERM_RELIEF', 'DERM_TREATMENT']));
  assert.deepEqual(plan, { run: 'run-B', ts: 1000, case: 'B', steps: [{ id: 'ask', title: 'Ask about the complaint', codes: ['DERM_NO_ALLERGY'] }, { id: 'treat', title: 'Treat', codes: ['DERM_TREATMENT', 'DERM_RELIEF'] }, { id: 'note', title: 'Write the note', codes: ['DERM_DOC_WRONG'] }] });
  assert.deepEqual(ids(missedPlan(derm, run(derm, 'A', ['DERM_NO_VITALS']))), ['vitals']); // someone else, another plan
  assert.deepEqual(ids(missedPlan(tele, run(tele, 'B', ['TELE_OPSEC']))), ['script', 'call']); // could have been said in either
});
test('what was only noted is not practiced', () => {
  assert.deepEqual(ids(missedPlan(derm, run(derm, 'A', ['DERM_NO_GLOVES', 'DERM_PROTOCOL']))), ['protocol']);
  assert.equal(missedPlan(derm, run(derm, 'A', ['DERM_NO_GLOVES'])), null);
});
test('no plan when the record cannot say what was missed; the pages then offer the whole task', () => {
  assert.equal(missedPlan(derm, null), null);
  assert.equal(missedPlan(derm, run(derm, 'A', ['DERM_PROTOCOL'], { go: true })), null);
  assert.equal(missedPlan(derm, run(derm, 'A', ['DERM_PROTOCOL'], { info: undefined })), null); // no patient on the record
  assert.equal(missedPlan(derm, run(derm, 'Z', ['DERM_PROTOCOL'])), null);
  assert.equal(missedPlan(derm, run(derm, 'A', ['DERM_PROTOCOL'], { errorLog: undefined })), null);
  assert.equal(missedPlan(derm, run(derm, 'A', ['DERM_PROTOCOL', 'DERM_RETIRED'])), null); // a miss this version does not know: never left out in silence
  assert.equal(missedPlan({ id: 'hands-on' }, run(derm, 'A', ['DERM_PROTOCOL'])), null);
});

test('Home: a missed task leads with its missed steps, and with the test once they are practiced', () => {
  const miss = run(derm, 'A', ['DERM_PROTOCOL', 'DERM_TREATMENT'], { ts: Date.UTC(2026, 11, 20, 18), measures: { M1: 'NO-GO', M2: 'NO-GO', M3: 'GO', M4: 'GO' } });
  const card = (events, has) => homeCard(progressFrom(events, derm.id, Date.UTC(2026, 11, 27, 18), 365), has);
  assert.deepEqual(card([miss], true).buttons, [['missed', 'Practice what you missed'], ['evaluation', 'Test again']]);
  assert.equal(card([miss], true).text, 'You missed two of the four measures. Practice it, then test again.');
  assert.deepEqual(card([miss], false).buttons, [['instructional', 'Practice again'], ['evaluation', 'Test again']]); // no plan: as before
  const since = card([miss, { type: 'practice.completed', ict: derm.id, steps: ['protocol', 'treat'], run: miss.uuid, ts: Date.UTC(2026, 11, 26, 18) }], true);
  assert.equal(since.tag, 'NO-GO on December 20, 2026'); // practice never changes the result
  assert.equal(since.text, 'You missed two of the four measures. You practiced on December 26, 2026. Test again when you are ready.');
  assert.deepEqual(since.buttons, [['evaluation', 'Test again'], ['missed', 'Practice what you missed']]);
});
