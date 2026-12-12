// auth_contract.mjs — verifies auth.js exports exist in source and build bakes in Supabase.
// Run from repo root: node ict-sim-engine/tests/auth_contract.mjs
import fs from 'node:fs';

let fail = 0;

// 1. auth.js source must export the five required symbols
const src = fs.readFileSync('ict-sim-engine/engine/src/auth.js', 'utf8');
for (const name of ['signIn', 'signUp', 'signOut', 'getSession', 'onAuthChange',
  'getProfile', 'updateProfile', 'refreshIfNeeded', 'pushEvents', 'pullEvents', 'sendPasswordReset', 'updatePassword', 'setRecoverySession']) {
  if (!src.includes(`export async function ${name}`) && !src.includes(`export function ${name}`)) {
    console.error(`MISSING export: ${name}`);
    fail++;
  }
}

// 1b. migration must exist with RLS and the unique constraint
const mig = 'supabase/migrations/20261211000000_training_events.sql';
if (!fs.existsSync(mig)) { console.error('MISSING migration: ' + mig); fail++; }
else {
  const m = fs.readFileSync(mig, 'utf8');
  for (const t of ['enable row level security', 'unique (user_id, client_uuid)', 'training_events_user_created', 'references auth.users on delete cascade']) {
    if (!m.includes(t)) { console.error(`migration missing: ${t}`); fail++; }
  }
}

// 2. build.mjs must reference the define tokens
const build = fs.readFileSync('ict-sim-engine/engine/build.mjs', 'utf8');
if (!build.includes('__SUPABASE_URL__')) { console.error('build.mjs missing __SUPABASE_URL__ define'); fail++; }
if (!build.includes('__SUPABASE_ANON_KEY__')) { console.error('build.mjs missing __SUPABASE_ANON_KEY__ define'); fail++; }
if (!build.includes('process.exit(1)')) { console.error('build.mjs missing exit-on-missing-creds guard'); fail++; }

console.log(fail ? `auth_contract: ${fail} failure(s)` : 'auth_contract: all exports present');
process.exit(fail ? 1 : 0);
