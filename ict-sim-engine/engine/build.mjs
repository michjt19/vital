import { build } from 'esbuild';
import fs from 'node:fs';
const r = await build({ entryPoints: ['src/main.js'], bundle: true, format: 'iife', minify: true, write: false, target: 'es2020', legalComments: 'none' });
let js = r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const tpl = fs.readFileSync('template.html', 'utf8');
fs.mkdirSync('dist', { recursive: true });
const out = tpl.replace('/*__BUNDLE__*/', () => js);
fs.writeFileSync('dist/ict_sim_engine.html', out);
console.log('bytes', out.length);
