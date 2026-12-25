"""Stores the light of the trauma lane scene in src/assets/lane/light.json.

Run it again whenever a shape in src/trauma/scene changes; the lane refuses to start with light that does not match.
    python tools/bake_light.py                          store the light
    python tools/bake_light.py --shots DIR "JS" "JS"    pictures instead: each JS sets up one picture (S = stage, him, med, V)
Needs playwright (already used by the tests)."""
import functools, http.server, json, pathlib, subprocess, sys, tempfile, threading, time
from playwright.sync_api import sync_playwright

ENGINE = pathlib.Path(__file__).resolve().parent.parent
SIZE = (1440, 810)


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass


def page_dir(tmp):
    subprocess.run(['node', '-e', "require('esbuild').buildSync({entryPoints:['tools/lane_scene_page.js'],bundle:true,format:'iife',outfile:process.argv[1],define:{__ALL_TASKS__:'false',__PREVIEW__:'[]',__LANES_V2__:'true'},logLevel:'warning'})", str(tmp / 'page.js')], cwd=ENGINE, check=True)
    (tmp / 'index.html').write_text("<!doctype html><meta charset=utf-8><style>html,body{margin:0;background:#222}canvas{display:block;width:100vw;height:100vh;filter:contrast(1.03) saturate(.86)}body::after{content:'';position:fixed;inset:0;pointer-events:none;background:radial-gradient(120% 105% at 50% 52%,transparent 45%,rgba(0,0,0,.42) 100%)}</style><canvas></canvas><script src=page.js></script>", encoding='utf-8')


class Site(Quiet):  # the page from a scratch folder, the lane's files from src/assets
    def translate_path(self, path):
        path = path.split('?')[0]
        return str(ENGINE / 'src' / path.lstrip('/')) if path.startswith('/assets/') else super().translate_path(path)


def main():
    shots = sys.argv[1] == '--shots' if len(sys.argv) > 1 else False
    with tempfile.TemporaryDirectory() as d:
        tmp = pathlib.Path(d); page_dir(tmp)
        srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Site, directory=str(tmp))); threading.Thread(target=srv.serve_forever, daemon=True).start()
        with sync_playwright() as p:
            b = p.chromium.launch(args=['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu']); g = b.new_page(viewport={'width': SIZE[0], 'height': SIZE[1]} if shots else {'width': 320, 'height': 180})
            seen = set(); g.on('console', lambda m: m.type in ('error', 'warning') and m.text[:90] not in seen and (seen.add(m.text[:90]), print('LOG', m.text[:1200]))); g.on('pageerror', lambda e: print('PAGE ERROR', str(e)[:900]))
            t = time.time(); g.goto(f'http://127.0.0.1:{srv.server_port}/index.html' + ('' if shots else '?bake'))
            g.wait_for_function('()=>window.READY||window.ERR', timeout=60000); err = g.evaluate('()=>window.ERR')
            if err: print(err); return 1
            print('scene ready', round(time.time() - t, 1), 's')
            if shots:
                out = pathlib.Path(sys.argv[2]); out.mkdir(parents=True, exist_ok=True)
                for i, js in enumerate(sys.argv[3:]):
                    print(i, json.dumps(g.evaluate('(f)=>window.look(f)', js))[:1500]); g.screenshot(path=str(out / f's{i}.png'))
                b.close(); return 0
            (tmp / 'shapes.json').write_text(json.dumps(g.evaluate('()=>window.shapes()'))); b.close()
        srv.shutdown()
        return subprocess.call(['node', str(ENGINE / 'tools' / 'bake_light.mjs'), str(tmp / 'shapes.json'), str(ENGINE / 'src' / 'assets' / 'lane' / 'light.json'), '5'])


if __name__ == '__main__':
    sys.exit(main())
