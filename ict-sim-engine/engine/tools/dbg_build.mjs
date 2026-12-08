import { build } from 'esbuild'; import fs from 'node:fs';
const r = await build({ entryPoints: ['src/debug_human.js'], bundle: true, format: 'iife', write: false, minify: true });
fs.writeFileSync('/tmp/debug_human.html', `<!DOCTYPE html><html><body style="margin:0"><canvas id="gl" style="width:100vw;height:100vh;display:block"></canvas><script>${r.outputFiles[0].text.replace(/<\/script/g,'<\\/script')}</script></body></html>`);
