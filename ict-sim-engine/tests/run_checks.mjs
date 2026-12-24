// run_checks.mjs — every check that needs no browser: all unit tests, then the contract checks. Same list CI runs.
//   npm test                      (from ict-sim-engine/engine)
//   node run_checks.mjs --built   also checks the built file in engine/dist (run a build first)
// One PASS/FAIL line per file; full output only for a failure. Exit code 1 if anything failed.
import { spawnSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url)), root = resolve(here, '..', '..');
const files = [
  ...readdirSync(here).filter((f) => f.endsWith('_unit.mjs')).sort(),
  'auth_contract.mjs', 'auth_dom.mjs', 'contrast_check.mjs',
  ...(process.argv.includes('--built') ? ['deploy_smoke.mjs', 'csp_check.mjs'] : []),
];
let failed = 0;
for (const f of files) {
  const r = spawnSync(process.execPath, [join(here, f)], { cwd: root, encoding: 'utf8' });
  console.log(`${r.status === 0 ? 'PASS' : 'FAIL'}  ${f}`);
  if (r.status !== 0) { failed++; console.log(`${r.stdout || ''}${r.stderr || ''}${r.error || ''}`.trimEnd().replace(/^/gm, '      ')); }
}
console.log(failed ? `${failed} of ${files.length} failed` : `all ${files.length} passed`);
process.exit(failed ? 1 : 0);
