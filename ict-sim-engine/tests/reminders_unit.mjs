// reminders_unit.mjs — who the daily reminder email goes to. Runs the real Edge Function (supabase/functions/validation-reminders/index.ts) with its
// types stripped, against a pretend database and a pretend email service: nothing is sent. Names and ids in it are checked in validation_unit.mjs.
// Run: node ict-sim-engine/tests/reminders_unit.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';

const ENV = { CRON_SECRET: 'made-up', RESEND_API_KEY: 'made-up', REMINDER_FROM: 'VITAL <vital@example.com>', SUPABASE_URL: 'http://localhost', SUPABASE_SERVICE_ROLE_KEY: 'made-up' };
let db, mail, handler;
// The few supabase-js calls the function makes: select one table, filter with in()/eq(), and look up a user's email.
globalThis.pretendClient = () => ({
  from: (table) => { const tests = []; const q = { select: () => q, in: (k, list) => { tests.push((r) => list.includes(r[k])); return q; }, eq: (k, v) => { tests.push((r) => r[k] === v); return q; },
    then: (ok) => ok(db[table] ? { data: db[table].filter((r) => tests.every((t) => t(r))), error: null } : { data: null, error: { message: 'no answer' } }) }; return q; },
  auth: { admin: { getUserById: async (id) => ({ data: { user: { email: `${id}@example.com` } } }) } },
});
globalThis.Deno = { env: { get: (k) => ENV[k] }, serve: (f) => { handler = f; } };
globalThis.fetch = async (url, o) => { assert.equal(url, 'https://api.resend.com/emails'); mail.push(JSON.parse(o.body)); return new Response('{}'); };
const src = readFileSync(new URL('../../supabase/functions/validation-reminders/index.ts', import.meta.url), 'utf8'), line = "import { createClient } from 'npm:@supabase/supabase-js@2';";
assert.ok(src.includes(line)); await import('data:text/javascript,' + encodeURIComponent(stripTypeScriptTypes(src.replace(line, 'const createClient = globalThis.pretendClient;'))));

const day = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10), entry = (user_id, n, ict_id = 'gi-0239') => ({ user_id, ict_id, expiration_date: day(n) });
async function run(tables, secret = ENV.CRON_SECRET) {
  db = tables; mail = []; const r = await handler(new Request('http://localhost', { method: 'POST', headers: { 'x-cron-secret': secret } }));
  return { status: r.status, body: r.headers.get('content-type')?.includes('json') ? await r.json() : await r.text(), to: mail.map((m) => m.to).sort() };
}
const status = (o) => Object.entries(o).map(([user_id, s]) => ({ user_id, status: s }));

let fail = 0;
const test = async (name, f) => { try { await f(); console.log('ok   ' + name); } catch (e) { fail++; console.log('FAIL ' + name + '\n     ' + e.message); } };
await test('approved soldiers hear about a date 30 or 7 days away, and no other day', async () => {
  const r = await run({ validation_entries: [entry('a', 30), entry('b', 7), entry('c', 8)], account_status: status({ a: 'approved', b: 'approved', c: 'approved' }) });
  assert.deepEqual(r.to, ['a@example.com', 'b@example.com']); assert.deepEqual(r.body, { users: 2, sent: 2, failed: 0 });
});
await test('a suspended account, one still waiting for approval, and one with no status get no email', async () => {
  const r = await run({ validation_entries: [entry('a', 30), entry('off', 30), entry('new', 7), entry('gone', 7)], account_status: status({ a: 'approved', off: 'denied', new: 'pending' }) });
  assert.deepEqual(r.to, ['a@example.com']); assert.equal(r.body.users, 1);
});
await test('if the account list cannot be read, nothing is sent and the run is reported as failed', async () => { const r = await run({ validation_entries: [entry('a', 30)] }); assert.equal(r.status, 500); assert.deepEqual(r.to, []); });
await test('a wrong secret is refused', async () => { const r = await run({ validation_entries: [entry('a', 30)], account_status: status({ a: 'approved' }) }, 'wrong'); assert.equal(r.status, 403); assert.deepEqual(r.to, []); });
process.exit(fail ? 1 : 0);
