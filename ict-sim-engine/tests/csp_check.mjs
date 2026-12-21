// csp_check.mjs — static checks on the built file (SECURITY_AUDIT.md VITAL-07/08). Run from repo root after a build:
//   node ict-sim-engine/tests/csp_check.mjs
// Browser-side enforcement (no violations at runtime, iframe refusal) is covered by csp_ui.py.
import fs from 'node:fs';
import crypto from 'node:crypto';

const html = fs.readFileSync('ict-sim-engine/engine/dist/ict_sim_engine.html', 'utf8');
let fail = 0;
const bad = (m) => { console.error('FAIL ' + m); fail++; };

const m = html.match(/<meta http-equiv="Content-Security-Policy" content="([^"]+)">/);
if (!m) bad('no CSP meta');
const csp = m ? m[1] : '';
if (html.indexOf('Content-Security-Policy') > html.indexOf('<script')) bad('CSP meta must come before the first <script>');
if (csp.includes('__CSP__')) bad('CSP placeholder not replaced');
const dir = Object.fromEntries(csp.split(';').map((d) => d.trim().split(/\s+/)).filter((p) => p[0]).map(([k, ...v]) => [k, v]));
for (const k of ['default-src', 'script-src', 'connect-src', 'object-src', 'base-uri', 'form-action']) if (!dir[k]) bad(`missing ${k}`);
if ((dir['default-src'] || []).join() !== "'none'") bad("default-src must be 'none'");
const ss = dir['script-src'] || [];
if (ss.some((s) => /unsafe-inline|unsafe-eval|\*|https?:|data:|blob:/.test(s))) bad('script-src must contain only hashes: ' + ss.join(' '));
const hashes = [...html.matchAll(/<script>([\s\S]*?)<\/script\s*>/gi)].map((x) => `'sha256-${crypto.createHash('sha256').update(x[1], 'utf8').digest('base64')}'`);
for (const h of hashes) if (!ss.includes(h)) bad('inline script not covered by a hash ' + h.slice(0, 24));
if (ss.length !== hashes.length) bad(`script-src has ${ss.length} hashes for ${hashes.length} scripts`);
const cs = dir['connect-src'] || [];
const remote = cs.filter((s) => s !== "'self'"); // 'self' is the app's own asset files
if (cs.length !== 3 || remote.length !== 2 || !remote.every((s) => /^(https|wss):\/\/[a-z0-9.-]+$/.test(s))) bad("connect-src must be exactly 'self' and the Supabase https + wss origins: " + cs.join(' '));
if (!/<meta name="referrer" content="(strict-origin-when-cross-origin|no-referrer|same-origin)">/.test(html)) bad('referrer meta missing');
if (!html.includes('__vitalFramed')) bad('frame guard missing');
if (/<script[^>]+src=/i.test(html)) bad('external <script src> present');

console.log(fail ? `csp_check: ${fail} failure(s)` : `csp_check: ok (${hashes.length} script hash(es); connect-src ${cs.join(' ')})`);
process.exit(fail ? 1 : 0);
