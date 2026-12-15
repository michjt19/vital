# csp_ui.py — runtime checks for the shipped Content-Security-Policy and frame guard (SECURITY_AUDIT.md VITAL-07/08).
# Run from repo root after a build: python ict-sim-engine/tests/csp_ui.py   (exit code = result)
#  1. Walk every main view and start a 3D run with the CSP on: zero 'securitypolicyviolation' events, no page errors.
#  2. The policy really blocks: an injected inline script does not run.
#  3. Served from an https origin and framed by another origin, the app refuses to render; same-origin framing works.
import os, sys, pathlib
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from eng_common import URL, ARGS, login_stub, skip_onb
from playwright.sync_api import sync_playwright

DIST = pathlib.Path(__file__).resolve().parent.parent / 'engine' / 'dist' / 'ict_sim_engine.html'
HTML = DIST.read_bytes()
COLLECT = "window.__cspv=[];document.addEventListener('securitypolicyviolation',e=>window.__cspv.push(e.violatedDirective+' '+(e.blockedURI||'inline')+' '+(e.sourceFile||'')+':'+(e.lineNumber||'')))"
fails = []
def check(name, cond, extra=''):
    print(('PASS ' if cond else 'FAIL ') + name + (f'  [{extra}]' if extra and not cond else ''))
    if not cond: fails.append(name)

with sync_playwright() as p:
    b = p.chromium.launch(args=ARGS)

    # 1 + 2: full walk-through under the policy
    ctx = b.new_context(viewport={'width': 1280, 'height': 800}); skip_onb(ctx); login_stub(ctx); ctx.add_init_script(COLLECT)
    pg = ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(URL); pg.wait_for_timeout(2500)
    check('CSP meta present in the loaded page', pg.evaluate("()=>!!document.querySelector('meta[http-equiv=Content-Security-Policy]')"))
    for nav in pg.evaluate("()=>[...new Set([...document.querySelectorAll('[data-nav]')].map(a=>a.dataset.nav))]"):
        pg.evaluate("n=>{location.hash='#'+n}", nav); pg.wait_for_timeout(350)
    pg.evaluate("()=>{location.hash='#task-skill-tourniquet'}"); pg.wait_for_timeout(700)
    pg.click('#taskBody [data-launch="skill-tourniquet"][data-mode=evaluation]'); pg.wait_for_timeout(1500)
    pg.click('#iStart'); pg.wait_for_timeout(2500)
    check('3D scene rendered under CSP', pg.evaluate("()=>!!(window.__ICT&&__ICT.R&&__ICT.R.canvas&&__ICT.R.canvas.width>0)"))
    v = pg.evaluate('()=>window.__cspv')
    check('zero CSP violations across all views + a 3D run', not v, '; '.join(v[:5]))
    check('no page errors', not errs, '; '.join(errs[:3]))
    pg.evaluate("()=>{const s=document.createElement('script');s.textContent='window.__injected=1';document.body.appendChild(s)}"); pg.wait_for_timeout(200)
    check('injected inline script is blocked', pg.evaluate('()=>!window.__injected') and len(pg.evaluate('()=>window.__cspv')) > 0)
    ctx.close()

    # 3: frame guard on an https origin (Playwright serves the built file at fake https hosts)
    ctx = b.new_context(viewport={'width': 1000, 'height': 700}); skip_onb(ctx); login_stub(ctx)
    ctx.route('https://vital.example/app.html', lambda r: r.fulfill(status=200, content_type='text/html', body=HTML))
    frame_page = lambda src: f'<!doctype html><title>host</title><iframe id=f src="{src}" width=900 height=600></iframe>'
    ctx.route('https://evil.example/', lambda r: r.fulfill(status=200, content_type='text/html', body=frame_page('https://vital.example/app.html')))
    ctx.route('https://vital.example/host.html', lambda r: r.fulfill(status=200, content_type='text/html', body=frame_page('https://vital.example/app.html')))
    pg = ctx.new_page()
    pg.goto('https://vital.example/app.html'); pg.wait_for_timeout(2000)
    check('top-level https: app renders', pg.evaluate("()=>!window.__vitalFramed && document.querySelector('#shell,#v-landing,#v-dashboard')!==null && getComputedStyle(document.documentElement).display!=='none'"))
    pg.goto('https://evil.example/'); pg.wait_for_timeout(2500)
    f = pg.frame_locator('#f')
    txt = f.locator('body').inner_text(timeout=5000)
    check('cross-origin frame: app refuses to render', 'cannot be shown inside another website' in txt and f.locator('#shell').count() == 0, txt[:120])
    check('cross-origin frame: offers open-in-own-tab link', f.locator('a[target=_top]').count() == 1)
    pg.goto('https://vital.example/host.html'); pg.wait_for_timeout(2500)
    check('same-origin frame: app still renders', pg.frame_locator('#f').locator('#shell').count() == 1)
    ctx.close(); b.close()
print(f'{len(fails)} failure(s)'); sys.exit(1 if fails else 0)
