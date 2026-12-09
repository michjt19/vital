// deploy_smoke.mjs — verifies dist has ict_sim_engine.html and index.html redirect
// Run from repo root: node ict-sim-engine/tests/deploy_smoke.mjs
import fs from 'node:fs';

const dist = 'ict-sim-engine/engine/dist';
const main = `${dist}/ict_sim_engine.html`;
const idx = `${dist}/index.html`;
let fail = 0;

if (!fs.existsSync(main)) { console.error('MISSING: ict_sim_engine.html'); fail++; }
if (!fs.existsSync(idx)) { console.error('MISSING: index.html redirect'); fail++; }
else {
  const idxContent = fs.readFileSync(idx, 'utf8');
  if (!idxContent.includes('ict_sim_engine.html')) { console.error('index.html does not redirect to ict_sim_engine.html'); fail++; }
}
if (fs.existsSync(main)) {
  const size = fs.statSync(main).size;
  if (size < 1_000_000) { console.error(`ict_sim_engine.html too small: ${size} bytes`); fail++; }
  console.log(fail ? `deploy_smoke: ${fail} failures` : `deploy_smoke: PASS (${(size / 1024 / 1024).toFixed(2)} MB)`);
} else {
  console.log(`deploy_smoke: ${fail} failures`);
}

process.exit(fail ? 1 : 0);
