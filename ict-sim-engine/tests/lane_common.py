# lane_common.py — shared by the trauma lane's browser tests: serves the test build, signs in against a mocked REST API (no real account, no
# network), and drives the lane through its on-screen buttons. The page clock runs faster than real time (SPEED).
import json, os, sys, time, pathlib, threading, http.server, functools
HERE = pathlib.Path(__file__).resolve().parent; DIST = HERE.parent / 'engine/dist-test'
os.environ.setdefault('ICT_URL', (DIST / 'ict_sim_engine.html').as_uri())
from playwright.sync_api import sync_playwright
sys.path.insert(0, str(HERE))
from eng_common import login_stub, skip_onb, ARGS, ONBOARDED_ROWS

SHOTS, SPEED, PART = os.environ.get('LANE_SHOTS'), 4, (sys.argv[1] if len(sys.argv) > 1 else '')
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(DIST))); threading.Thread(target=srv.serve_forever, daemon=True).start()
HOST = f'http://127.0.0.1:{srv.server_address[1]}'
FAST = '(()=>{const K=%s,p=performance.now.bind(performance),t0=p(),f=()=>t0+(p()-t0)*K;performance.now=f;const r=window.requestAnimationFrame.bind(window);window.requestAnimationFrame=(c)=>r(()=>c(f()))})()' % SPEED
LANE = 'window.__ICT.traumaLane'
fails = []; T0 = time.time()
def check(name, cond, extra=''):
    print(('PASS ' if cond else 'FAIL ') + name + (f'  [{extra}]' if extra and not cond else ''), flush=True)
    if not cond: fails.append(name)

class Run:
    # reached: the furthest stage of Instruction already finished, as an older record on the server
    def __init__(s, b, size=(1280, 720), reached=0):
        rows = json.loads(ONBOARDED_ROWS) + [{'payload': {'ts': 1765000001000, 'type': 'lane.coached', 'uuid': 'test-coached-0001', 'session': 'old', 'lane': 'trauma-01', 'kind': 'trauma', 'v': 1, 'stage': reached, 'finished': reached == 9}, 'created_at': '2026-12-01T00:00:00Z'}] * bool(reached); rows = json.dumps(rows)
        s.ctx = b.new_context(viewport={'width': size[0], 'height': size[1]}, reduced_motion='reduce'); s.ctx.set_default_timeout(8000); login_stub(s.ctx)
        s.ctx.route('**/rest/v1/**', lambda r: r.fulfill(status=204, body='') if r.request.method != 'GET' else r.fulfill(status=200, content_type='application/json', body=rows if 'training_events' in r.request.url else '[]'))
        s.ctx.add_init_script(FAST); s.pg = s.ctx.new_page(); skip_onb(s.pg, 'light'); s.errs = []; s.seen = []
        s.pg.on('pageerror', lambda e: s.errs.append(str(e))); s.pg.on('console', lambda m: s.errs.append(m.text) if m.type == 'error' else None); s.pg.on('request', lambda r: s.seen.append(r.url))
        s.pg.goto(HOST + '/ict_sim_engine.html#lane-trauma'); s.pg.wait_for_selector('#lane', timeout=20000)
        s.pg.wait_for_function("()=>{const b=document.querySelector('[data-tl=test],[data-tl=retry]:not([hidden])');return b&&!b.disabled}", timeout=90000)
        if s.pg.locator('[data-tl=retry]:not([hidden])').count(): raise SystemExit('the lane did not load: ' + ' | '.join(s.errs))
    def js(s, x): return s.pg.evaluate(x.replace('LANE', LANE + '.lane'))
    def begin(s): s.pg.click('[data-tl=test]'); s.pg.click('[data-tl=begin]'); s.pg.wait_for_selector('#tlDock [data-tab]')
    def at(s, t): s.js(f'(()=>{{LANE.t=Math.max(LANE.t,{t});}})()')
    def shot(s, n):
        if SHOTS: s.pg.screenshot(path=os.path.join(SHOTS, n + '.png'))
    def put_down(s): s.pg.wait_for_function(f"()=>!{LANE}.lane||{LANE}.lane.over||(!{LANE}.lane.act&&!{LANE}.lane.busy)", timeout=12000)
    def idle(s): s.pg.wait_for_function(f"()=>!{LANE}.lane||{LANE}.lane.over||!{LANE}.lane.busy", timeout=40000)
    # choose something from the row at the bottom, opening its tab first
    def use(s, id, *steps, stay=False):
        if os.environ.get('LANE_TRACE'): print(f'{time.time() - T0:6.1f} {id}', flush=True)
        if s.pg.locator('#tlDock [data-tl=put]').count(): s.pg.click('#tlDock [data-tl=put]')
        s.pg.wait_for_selector('#tlDock [data-tab]')
        for t in s.pg.locator('#tlDock [data-tab]').evaluate_all('l=>l.map(x=>x.dataset.tab)'):
            if s.pg.locator(f'#tlDock [data-use="{id}"]').count(): break
            s.pg.click(f'#tlDock [data-tab="{t}"]')
        s.pg.click(f'#tlDock [data-use="{id}"]')
        for x in steps: s.step(x)
        if not stay: s.put_down()
    # '#id' presses a choice; {..} fills in a form; anything else is the start of a button's name
    def step(s, x):
        if isinstance(x, dict):
            s.pg.wait_for_selector('#tlSheet form', timeout=40000)
            for k, v in x.items():
                q = f'#tlSheet [data-f="{k}"]'
                if isinstance(v, list): [s.pg.check(f'{q}[value="{i}"]') for i in v]
                elif s.pg.locator(q).evaluate('e=>e.tagName') == 'SELECT': s.pg.select_option(q, v)
                else: s.pg.fill(q, str(v))
            s.pg.click('#tlSheet [data-send]')
        elif x[0] == '#': s.pg.click(f'#tlDock [data-chip="{x[1:]}"]:not([disabled])')
        else:
            if not s.pg.locator('#tlDock [data-spot]').count(): s.pg.click('#tlDock [data-tl=buttons]')
            q = f'#tlDock [data-spot][data-name="{x}"]:not([disabled])'; s.pg.click(q if s.pg.locator(q).count() else f'#tlDock [data-spot][data-name^="{x}"]:not([disabled])', timeout=20000); s.idle()
    def events(s): return s.pg.evaluate("()=>JSON.parse(localStorage.getItem('ictse.events.v1')||'{}').events||[]")
