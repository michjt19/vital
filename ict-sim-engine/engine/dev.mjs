import { context } from 'esbuild';
import fs from 'node:fs';
import http from 'node:http';

const PORT = 3400;

// Live-reload snippet injected just before </body>
const RELOAD_SNIPPET = `<script>
(function(){
  var es = new EventSource('/__reload');
  es.onmessage = function(){ location.reload(); };
  es.onerror = function(){ setTimeout(function(){ location.reload(); }, 1000); };
})();
</script>`;

let currentHtml = '';
let reloadClients = [];

function buildHtml(js) {
  const tpl = fs.readFileSync('template.html', 'utf8');
  const escaped = js.replace(/<\/script/gi, '<\\/script');
  return tpl
    .replace('/*__BUNDLE__*/', () => escaped)
    .replace('</body>', RELOAD_SNIPPET + '</body>');
}

function notifyReload() {
  for (const res of reloadClients) {
    try { res.write('data: reload\n\n'); } catch {}
  }
  reloadClients = [];
}

const ctx = await context({
  entryPoints: ['src/main.js'],
  bundle: true,
  format: 'iife',
  write: false,
  target: 'es2020',
  legalComments: 'none',
  plugins: [{
    name: 'rebuild-html',
    setup(build) {
      build.onEnd(result => {
        if (result.errors.length) return;
        const js = result.outputFiles[0].text;
        currentHtml = buildHtml(js);
        fs.mkdirSync('dist', { recursive: true });
        fs.writeFileSync('dist/ict_sim_engine.html',
          currentHtml.replace(RELOAD_SNIPPET, ''));
        console.log('[dev] rebuilt', new Date().toLocaleTimeString());
        notifyReload();
      });
    }
  }]
});

await ctx.watch();

http.createServer((req, res) => {
  if (req.url === '/__reload') {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
    });
    res.write(':\n\n');
    reloadClients.push(res);
    req.on('close', () => {
      reloadClients = reloadClients.filter(r => r !== res);
    });
    return;
  }
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(currentHtml);
}).listen(PORT, () => {
  console.log(`[dev] http://localhost:${PORT}  (auto-reloads on save)`);
});
