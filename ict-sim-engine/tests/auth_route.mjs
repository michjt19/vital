// auth_route.mjs — verifies the built HTML gates the app when session is null.
// Run from repo root: node ict-sim-engine/tests/auth_route.mjs
// Requires: playwright installed (npm install -g playwright; playwright install chromium)
import { chromium } from 'playwright';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const htmlPath = path.resolve(__dirname, '../engine/dist/ict_sim_engine.html');
const fileUrl = 'file:///' + htmlPath.replace(/\\/g, '/');

const b = await chromium.launch();
const pg = await b.newPage();

// Block all Supabase network calls so getSession() returns null
await pg.route('**/*supabase*/**', r => r.abort());
await pg.route('**/auth/**', r => r.abort());

// Navigate directly to the dashboard — should be redirected to landing
await pg.goto(fileUrl + '#dashboard');
await pg.waitForTimeout(3000);

const landingVisible = await pg.isVisible('#v-landing:not([hidden])');
const dashHidden = await pg.isHidden('#v-dashboard');
const shellHidden = await pg.isHidden('#shell');

console.log('landing visible:', landingVisible);
console.log('dashboard hidden:', dashHidden);
console.log('shell hidden:', shellHidden);

const pass = landingVisible && dashHidden;
console.log('auth_route:', pass ? 'PASS' : 'FAIL');

await b.close();
process.exit(pass ? 0 : 1);
