# lane_common.py — shared by the trauma and medical lanes' browser tests: serves the test build, signs in against a mocked REST API (no real
# account, no network), and drives the lane through its on-screen buttons. The page clock runs faster than real time (SPEED).
# A medical test sets LANE_KIND=medical before importing this; without it the lane is the trauma lane.
import json, os, sys, time, pathlib, threading, http.server, functools
HERE = pathlib.Path(__file__).resolve().parent; DIST = HERE.parent / 'engine' / os.environ.get('LANE_DIST', 'dist-test')  # LANE_DIST=dist plays the shipped build
os.environ.setdefault('ICT_URL', (DIST / 'ict_sim_engine.html').as_uri())
from playwright.sync_api import sync_playwright
sys.path.insert(0, str(HERE))
from eng_common import login_stub, skip_onb, ARGS, ONBOARDED_ROWS

SHOTS, SPEED, PART = os.environ.get('LANE_SHOTS'), 4, (sys.argv[1] if len(sys.argv) > 1 else '')
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
class Server(http.server.ThreadingHTTPServer): request_queue_size = 128 # the usual 5 turns files away when a lane asks for several at once
srv = Server(('127.0.0.1', 0), functools.partial(Quiet, directory=str(DIST))); threading.Thread(target=srv.serve_forever, daemon=True).start()
HOST = f'http://127.0.0.1:{srv.server_address[1]}'
FAST = '(()=>{const K=%s,p=performance.now.bind(performance),t0=p(),f=()=>t0+(p()-t0)*K;performance.now=f;const r=window.requestAnimationFrame.bind(window);window.requestAnimationFrame=(c)=>r(()=>c(f()))})()' % SPEED
KIND = os.environ.get('LANE_KIND', 'trauma'); LANE_ID, STAGES = f'{KIND}-01', {'trauma': 9, 'medical': 8}[KIND]
LANE = f'window.__ICT.{KIND}Lane'
fails = []; T0 = time.time()
def check(name, cond, extra=''):
    print(('PASS ' if cond else 'FAIL ') + name + (f'  [{extra}]' if extra and not cond else ''), flush=True)
    if not cond: fails.append(name)

class Run:
    # reached: the furthest stage of Instruction already finished, as an older record on the server
    def __init__(s, b, size=(1280, 720), reached=0):
        rows = json.loads(ONBOARDED_ROWS) + [{'payload': {'ts': 1765000001000, 'type': 'lane.coached', 'uuid': 'test-coached-0001', 'session': 'old', 'lane': LANE_ID, 'kind': KIND, 'v': 1, 'stage': reached, 'finished': reached == STAGES}, 'created_at': '2026-12-01T00:00:00Z'}] * bool(reached); rows = json.dumps(rows)
        s.ctx = b.new_context(viewport={'width': size[0], 'height': size[1]}, reduced_motion='reduce'); s.ctx.set_default_timeout(8000); login_stub(s.ctx)
        s.ctx.route('**/rest/v1/**', lambda r: r.fulfill(status=204, body='') if r.request.method != 'GET' else r.fulfill(status=200, content_type='application/json', body=rows if 'training_events' in r.request.url else '[]'))
        s.ctx.add_init_script(FAST); s.pg = s.ctx.new_page(); skip_onb(s.pg, 'light'); s.errs = []; s.seen = []
        s.pg.on('pageerror', lambda e: s.errs.append(str(e))); s.pg.on('console', lambda m: s.errs.append(m.text) if m.type == 'error' else None); s.pg.on('request', lambda r: s.seen.append(r.url))
        s.pg.goto(HOST + f'/ict_sim_engine.html#lane-{KIND}'); s.pg.wait_for_selector('#lane', timeout=20000)
        try: s.pg.wait_for_function("()=>document.querySelector('[data-tl=test]')?.disabled===false||!!document.querySelector('[data-tl=retry]:not([hidden])')", timeout=int(os.environ.get('LANE_WAIT', 90)) * 1000)
        except Exception: # say what is on the screen, not only that time ran out
            print('     NOT READY:', s.pg.evaluate("()=>({at:location.hash,lane:!!document.querySelector('#lane'),brief:document.querySelector('#tlBrief')?.hidden===false,loading:document.querySelector('.tl-load')?.textContent.trim(),msg:document.querySelector('.tl-msg')?.textContent,fatal:document.querySelector('#fatal')?.hidden===false?document.querySelector('#fatal').innerText:'',lost:document.querySelector('#tlView')?.getContext('webgl2')?.isContextLost()})"), s.errs[:4], flush=True); raise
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

# The keyboard alone: Tab, arrows, Enter and Escape. lost: where the focus dropped off the page. far: the most Tabs anything took.
class Keys:
    def __init__(s, r): s.r = r; s.press, s.js, s.lost, s.far = r.pg.keyboard.press, r.pg.evaluate, [], 0
    def here(s, t): return s.js("(t)=>{const a=document.activeElement;return a!==document.body&&a.innerText.trim().startsWith(t)}", t)
    def go(s, t):
        if s.js("()=>document.activeElement===document.body"): s.lost.append(t)
        for i in range(60):
            if s.here(t): s.far = max(s.far, i); return
            s.press('Tab')
        raise RuntimeError(f'cannot reach "{t}" with Tab')
    def settle(s): s.r.pg.wait_for_timeout(200); s.r.idle(); s.r.pg.wait_for_timeout(150)
    def act(s, tab, label, chips=(), spots=(), put=False):
        r, press = s.r, s.press
        for _ in range(16):
            if s.js("()=>!!document.activeElement.dataset.tab"): break
            press('Shift+Tab')
        for _ in range(8):
            if s.here(tab): break
            press('ArrowRight')
        if s.js("()=>document.activeElement.getAttribute('aria-expanded')") != 'true': press('Enter'); r.pg.wait_for_timeout(120) # the menu opens
        for _ in range(40):
            if s.here(label): break
            press('Shift+Tab') # its things stand just before it
        s.go(label); press('Enter'); r.pg.wait_for_timeout(500)
        for c in chips: s.go(c); press('Enter'); s.settle()
        if spots and not r.pg.locator('[data-spot]').count(): s.go('Use buttons'); press('Enter'); r.pg.wait_for_timeout(150)
        for x in spots: s.go(x); press('Enter'); s.settle()
        if put: press('Escape')
        r.put_down(); r.pg.wait_for_timeout(200)
        if s.js("()=>document.activeElement===document.body"): s.lost.append(label + ' (after)')

# The graphics chip resets during Evaluation: the clock must not run on behind a dead picture.
def view_lost(b):
    r = Run(b); r.begin(); r.pg.wait_for_timeout(300)
    r.pg.evaluate("document.querySelector('#lane canvas').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext()"); r.pg.wait_for_selector('#lnPick'); types = [e['type'] for e in r.events()]
    check('graphics lost: the lane closes and says why', r.pg.locator('#lane').count() == 0 and '3D view was lost' in r.pg.inner_text('#fatal'), r.pg.inner_text('#fatal'))
    check('graphics lost: saved once as left early, with no result', types.count('lane.abandoned') == 1 and 'lane.completed' not in types, types)
    r.pg.click('#fatalHide'); r.pg.click(f'.ln-act a[href="#lane-{KIND}"]'); r.pg.wait_for_function("()=>document.querySelector('[data-tl=test]')?.disabled===false", timeout=60000); r.pg.wait_for_timeout(300)
    check('graphics lost: the lane opens again with a working picture, no reload', r.js('!LANE.screen.canvas.getContext("webgl2").isContextLost()') and r.pg.locator('#fatal').is_hidden()); check('no page errors (graphics lost)', not r.errs, r.errs[:3]); r.ctx.close()

# Leaving a lane stops everything it had planned: the move to the review after the ending screen, and the radio call that starts Instruction.
def left(b):
    ready = lambda: r.pg.wait_for_function("()=>document.querySelector('[data-tl=test]')?.disabled===false", timeout=60000); go = lambda h: r.pg.evaluate("(h)=>{location.hash=h}", h)
    r = Run(b); r.pg.click('[data-tl=teach]'); go('#lanes'); r.pg.wait_for_selector('#lane', state='detached'); t = time.time(); go(f'#lane-{KIND}'); ready(); r.pg.wait_for_timeout(max(0, 13 - (time.time() - t)) * 1000)
    check('left during the radio call, then opened again: it waits on the start page', not r.js('LANE.running')); r.begin(); r.at(100000); r.pg.wait_for_function(f"()=>{LANE}.lane.over", timeout=20000)
    go('#records'); r.pg.wait_for_timeout(3800); check('left on the ending screen: the page stays where the medic went', r.pg.evaluate('location.hash') == '#records', r.pg.evaluate('location.hash'))
    check('no page errors (left)', not r.errs, r.errs[:3]); r.ctx.close()

# One of the lane's files does not arrive: the start page says so, and Try again loads the lane.
def file_missing(b):
    r = Run(b); r.pg.click('[data-tl=exit]'); r.pg.wait_for_selector('#lnPick'); left = [1]
    r.ctx.route('**/assets/lane/soldier.json', lambda x: (left.pop(), x.abort())[1] if left else x.continue_()); r.pg.reload(); r.pg.wait_for_selector('#lnPick', timeout=20000); r.pg.click(f'.ln-act a[href="#lane-{KIND}"]')
    r.pg.wait_for_selector('[data-tl=retry]:not([hidden])', timeout=30000); check('a file that does not arrive: says so, and nothing can be started', 'did not load' in r.pg.inner_text('.tl-msg') and r.pg.locator('[data-tl=test]').is_disabled() and r.pg.locator('[data-tl=teach]').is_disabled())
    r.pg.click('[data-tl=retry]'); r.pg.wait_for_function("()=>document.querySelector('[data-tl=test]')?.disabled===false", timeout=60000); check('Try again loads the lane', r.pg.inner_text('.tl-msg') == '' and r.pg.locator('[data-tl=retry]').is_hidden()); r.ctx.close()
