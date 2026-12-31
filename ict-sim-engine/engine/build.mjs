import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

// --- Supabase credentials (required at build time) ---
const SUPABASE_URL = process.env.SUPABASE_URL || '';
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY || '';
if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
  console.error('ERROR: SUPABASE_URL and SUPABASE_ANON_KEY environment variables are required.');
  console.error('  Set them before running: SUPABASE_URL=https://... SUPABASE_ANON_KEY=sb_... node build.mjs');
  process.exit(1);
}

// Test-only build: every task switched on, written to dist-test/ (CI deploys dist/ and never sets this).
const ALL_TASKS = process.env.VITAL_ALL_TASKS === '1';
// Local preview of tasks not yet live, e.g. VITAL_PREVIEW=derm-0125 (comma separated). Never deployed.
const PREVIEW = (process.env.VITAL_PREVIEW || '').split(',').filter(Boolean);
// The Practice lanes page and both lanes behind it are live (D44). VITAL_LANES=0 builds the older Quick lane page instead: for tests of
// that page only, never deployed.
const LANES_V2 = process.env.VITAL_LANES !== '0';
const PATIENT_FILES = ['patient.json', 'patient-f.json', 'human-f.json']; // 3D patients (patientskin.js, bodies.js)
const OUT = ALL_TASKS || PREVIEW.length || !LANES_V2 ? 'dist-test' : 'dist';

// --- font embedding ---
const FONT_DIR = 'assets/fonts';
const FACES = [
  { file: 'inter-latin-400-normal.woff2',       family: 'Inter',       weight: 400, style: 'normal' },
  { file: 'inter-latin-500-normal.woff2',       family: 'Inter',       weight: 500, style: 'normal' },
  { file: 'inter-latin-600-normal.woff2',       family: 'Inter',       weight: 600, style: 'normal' },
  { file: 'inter-latin-700-normal.woff2',       family: 'Inter',       weight: 700, style: 'normal' },
  { file: 'inter-tight-latin-600-normal.woff2', family: 'Inter Tight', weight: 600, style: 'normal' },
  { file: 'inter-tight-latin-700-normal.woff2', family: 'Inter Tight', weight: 700, style: 'normal' },
];
function embedFonts() {
  return FACES.map(({ file, family, weight, style }) => {
    const buf = fs.readFileSync(path.join(FONT_DIR, file));
    const b64 = buf.toString('base64');
    return `@font-face{font-family:"${family}";font-weight:${weight};font-style:${style};font-display:swap;src:url('data:font/woff2;base64,${b64}') format('woff2');}`;
  }).join('\n');
}

const fontCSS = embedFonts();
const totalB64 = fontCSS.length;
console.log(`Font CSS size: ${(totalB64 / 1024).toFixed(1)} KB`);

const r = await build({
  entryPoints: ['src/main.js'],
  bundle: true,
  format: 'iife',
  minify: true,
  write: false,
  target: 'es2020',
  legalComments: 'none',
  define: {
    '__ALL_TASKS__': JSON.stringify(ALL_TASKS),
    // Sign-in footer: one version (package.json).
    '__APP_VERSION__': JSON.stringify(JSON.parse(fs.readFileSync('package.json', 'utf8')).version),
    '__PREVIEW__': JSON.stringify(PREVIEW),
    '__PATIENT_BYTES__': JSON.stringify(Object.fromEntries(PATIENT_FILES.map((f) => [`assets/${f}`, fs.statSync(`src/assets/${f}`).size]))), // for the loading bar (download.js)
    '__LANES_V2__': JSON.stringify(LANES_V2),
    '__SUPABASE_URL__': JSON.stringify(SUPABASE_URL),
    '__SUPABASE_ANON_KEY__': JSON.stringify(SUPABASE_ANON_KEY),
  },
  drop: ['debugger'],
  pure: ['console.log', 'console.debug'], // stripped from the shipped file; console.warn/error kept for support (VITAL-29)
});
let js = r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
let tpl = fs.readFileSync('template.html', 'utf8');
fs.mkdirSync(OUT, { recursive: true });
let out = tpl.replace('/*__FONTS__*/', () => fontCSS);
out = out.replace('/*__BUNDLE__*/', () => js);

// --- Content-Security-Policy (SECURITY_AUDIT.md VITAL-07, design §5) ---
// Meta CSP, generated after the bundle is inlined: script-src allows exactly the inline scripts in this file, by
// SHA-256 hash. No 'unsafe-inline' / 'unsafe-eval' for scripts. style-src needs 'unsafe-inline' (many computed
// style="" attributes; see the audit). connect-src: the Supabase project only.
const supa = new URL(SUPABASE_URL);
if (supa.protocol !== 'https:') { console.error('ERROR: SUPABASE_URL must be https://'); process.exit(1); }
const scriptHashes = [...out.matchAll(/<script>([\s\S]*?)<\/script\s*>/gi)]
  .map((m) => `'sha256-${crypto.createHash('sha256').update(m[1], 'utf8').digest('base64')}'`);
if (!scriptHashes.length || /<script[^>]+src=/i.test(out)) { console.error('ERROR: expected only inline <script> blocks'); process.exit(1); }
const CSP = [
  "default-src 'none'",
  `script-src ${scriptHashes.join(' ')}`,
  "style-src 'unsafe-inline'",
  "img-src 'self' data: blob:",
  'font-src data:',
  "media-src 'self' data: blob:",
  `connect-src 'self' https://${supa.host} wss://${supa.host}`, // 'self': our own asset files
  "worker-src 'self' blob:",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'self'",
  'upgrade-insecure-requests',
].join('; ');
if (!out.includes('content="__CSP__"')) { console.error('ERROR: CSP placeholder missing from template.html'); process.exit(1); }
out = out.replace('content="__CSP__"', () => `content="${CSP}"`); // the meta sits outside every <script>: hashes stay valid
fs.writeFileSync(`${OUT}/ict_sim_engine.html`, out);
// files the app fetches from its own site
fs.mkdirSync(`${OUT}/assets`, { recursive: true });
for (const f of PATIENT_FILES) fs.copyFileSync(`src/assets/${f}`, `${OUT}/assets/${f}`);
fs.copyFileSync('src/assets/patient-cutout.webp', `${OUT}/assets/patient-cutout.webp`); // About banner: a still of our own 3D patient
fs.cpSync('src/assets/landing', `${OUT}/assets/landing`, { recursive: true }); // landing page: four pictures of real practice runs; waiting page: the empty room, light and dark
if (LANES_V2) for (const d of ['lanes', 'lane']) fs.cpSync(`src/assets/${d}`, `${OUT}/assets/${d}`, { recursive: true }); // Practice lanes page photos (lanes-page.js); trauma lane scene (trauma/scene/assets.js)
fs.cpSync('src/assets/adtmc', `${OUT}/assets/adtmc`, { recursive: true }); // ADTMC page images (algoview.js)
fs.cpSync('src/assets/jts', `${OUT}/assets/jts`, { recursive: true }); // pages of the public JTS telemedicine guideline (algoview.js)
console.log('bytes', out.length, `(${(out.length / 1024 / 1024).toFixed(2)} MB)`, `· CSP ${scriptHashes.length} script hash(es)`);

// Write index.html redirect so GitHub Pages root resolves to the engine
const redirect = `<!doctype html><meta http-equiv="Content-Security-Policy" content="default-src 'none'; base-uri 'none'; form-action 'none'"><meta name="referrer" content="strict-origin-when-cross-origin"><meta http-equiv="refresh" content="0;url=ict_sim_engine.html">`;
fs.writeFileSync(`${OUT}/index.html`, redirect);
