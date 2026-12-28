// dev_server.mjs — the dev server hands out the same files as the shipped site: every file in dist/assets, byte for byte, and an
// error (never the page itself) for a file that is not there. Run after a build: node ict-sim-engine/tests/dev_server.mjs
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ENG = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'engine'), PORT = 3499, BASE = `http://127.0.0.1:${PORT}`;
const srv = spawn(process.execPath, ['dev.mjs'], { cwd: ENG, env: { ...process.env, VITAL_PORT: String(PORT), VITAL_LANES: '', VITAL_ALL_TASKS: '', SUPABASE_URL: 'https://testlocal0000.supabase.co', SUPABASE_ANON_KEY: 'sb_publishable_testlocal' }, stdio: ['ignore', 'pipe', 'inherit'] });
let bad = 0; const fail = (m) => { bad++; console.log('FAIL', m); };
try {
  await new Promise((ok, no) => { srv.stdout.on('data', (d) => String(d).includes(BASE) && ok()); srv.on('exit', () => no(new Error('the dev server stopped'))); setTimeout(() => no(new Error('the dev server did not start in 30 s')), 30000).unref(); });
  const files = fs.readdirSync(path.join(ENG, 'dist', 'assets'), { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => path.relative(path.join(ENG, 'dist', 'assets'), path.join(f.parentPath ?? f.path, f.name)).replaceAll('\\', '/'));
  if (!files.length) fail('dist/assets is empty: build first');
  for (const f of files) {
    const r = await fetch(`${BASE}/assets/${f}`), got = Buffer.from(await r.arrayBuffer());
    if (r.status !== 200 || !got.equals(fs.readFileSync(path.join(ENG, 'dist', 'assets', f)))) fail(`${f}: ${r.status} ${r.headers.get('content-type')}, ${got.length} bytes`);
  }
  const none = await fetch(`${BASE}/assets/landing/not-there.webp`); if (none.status !== 404) fail(`a missing picture answers ${none.status}, not 404`);
  const page = await (await fetch(`${BASE}/ict_sim_engine.html`)).text(); if (!page.includes('id="v-landing"')) fail('the page itself did not load');
  console.log(bad ? `${bad} FAILED` : `all ${files.length} files match, and a missing one is an error`);
} finally { srv.kill(); }
process.exit(bad ? 1 : 0);
