// download_unit.mjs — the loading bar's numbers (src/engine/download.js): bytes counted as they arrive, and back to zero after a failure.
// Run: node ict-sim-engine/tests/download_unit.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
const { fetchJson, arrived } = await import('../engine/src/engine/download.js');
const file = new TextEncoder().encode(JSON.stringify({ name: 'é'.repeat(40) })), half = Math.floor(file.length / 2), SIZE = { a: file.length, b: file.length };
let ctl; const serve = (status = 200) => { globalThis.fetch = async () => new Response(new ReadableStream({ start(c) { ctl = c; } }), { status }); };
const tick = () => new Promise((r) => setTimeout(r, 5));

test('counts what has arrived, over all the files, and returns the file whole', async () => {
  serve(); assert.equal(arrived(['a', 'b'], SIZE), 0);
  const got = fetchJson('a'); await tick(); ctl.enqueue(file.slice(0, half)); await tick();
  assert.equal(arrived(['a'], SIZE), half / file.length); assert.equal(arrived(['a', 'b'], SIZE), half / (2 * file.length));
  ctl.enqueue(file.slice(half)); ctl.close(); assert.deepEqual(await got, { name: 'é'.repeat(40) }); assert.equal(arrived(['a'], SIZE), 1);
});
test('a download that breaks off fails, and the next try starts from zero', async () => {
  serve(); const got = fetchJson('b'); await tick(); ctl.enqueue(file.slice(0, half)); await tick(); ctl.error(new Error('gone'));
  await assert.rejects(got, /gone/); assert.equal(arrived(['b'], SIZE), 0);
});
test('a missing file fails', async () => { serve(404); await assert.rejects(fetchJson('b'), /b: 404/); assert.equal(arrived(['b'], SIZE), 0); });
test('without known sizes it says 0, never a made-up number', () => assert.equal(arrived(['a'], {}), 0));
