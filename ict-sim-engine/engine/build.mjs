import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';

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

const r = await build({ entryPoints: ['src/main.js'], bundle: true, format: 'iife', minify: true, write: false, target: 'es2020', legalComments: 'none' });
let js = r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
let tpl = fs.readFileSync('template.html', 'utf8');
fs.mkdirSync('dist', { recursive: true });
let out = tpl.replace('/*__FONTS__*/', () => fontCSS);
out = out.replace('/*__BUNDLE__*/', () => js);
fs.writeFileSync('dist/ict_sim_engine.html', out);
console.log('bytes', out.length, `(${(out.length / 1024 / 1024).toFixed(2)} MB)`);
