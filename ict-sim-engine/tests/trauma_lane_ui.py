# trauma_lane_ui.py — plays the whole trauma lane through its on-screen buttons in the test build, against a mocked REST API (no real
# account, no network). Checks: a clean run ends in a practice GO with nothing missed, what is saved, the review page, leaving early,
# (hands) that the same steps work by pressing, dragging and holding on the casualty with a mouse, and (keys) that the keyboard alone is
# enough and never loses its place.
# Needs the test build with the lane switched on:  VITAL_LANES=1 VITAL_ALL_TASKS=1 npm run build   (writes dist-test/)
# Run from repo root:  python ict-sim-engine/tests/trauma_lane_ui.py [run|early|hands|keys]   (no word = all). LANE_SHOTS=<dir> also saves pictures.
# The page clock runs faster than real time, and at() moves the run clock forward between steps; the rules only ever see run time.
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
    def __init__(s, b, size=(1280, 720)):
        s.ctx = b.new_context(viewport={'width': size[0], 'height': size[1]}, reduced_motion='reduce'); s.ctx.set_default_timeout(8000); login_stub(s.ctx)
        s.ctx.route('**/rest/v1/**', lambda r: r.fulfill(status=204, body='') if r.request.method != 'GET' else r.fulfill(status=200, content_type='application/json', body=ONBOARDED_ROWS if 'training_events' in r.request.url else '[]'))
        s.ctx.add_init_script(FAST); s.pg = s.ctx.new_page(); skip_onb(s.pg, 'light'); s.errs = []; s.seen = []
        s.pg.on('pageerror', lambda e: s.errs.append(str(e))); s.pg.on('console', lambda m: s.errs.append(m.text) if m.type == 'error' else None); s.pg.on('request', lambda r: s.seen.append(r.url))
        s.pg.goto(HOST + '/ict_sim_engine.html#lane-trauma'); s.pg.wait_for_selector('#lane', timeout=20000)
        s.pg.wait_for_function("()=>{const b=document.querySelector('[data-tl=begin],[data-tl=retry]');return b&&!b.disabled}", timeout=90000)
        if s.pg.locator('[data-tl=retry]').count(): raise SystemExit('the lane did not load: ' + ' | '.join(s.errs))
    def js(s, x): return s.pg.evaluate(x.replace('LANE', LANE + '.lane'))
    def begin(s): s.pg.click('[data-tl=begin]'); s.pg.wait_for_selector('#tlDock [data-use]')
    def at(s, t): s.js(f'(()=>{{LANE.t=Math.max(LANE.t,{t});}})()')
    def shot(s, n):
        if SHOTS: s.pg.screenshot(path=os.path.join(SHOTS, n + '.png'))
    def put_down(s): s.pg.wait_for_function(f"()=>!{LANE}.lane||{LANE}.lane.over||(!{LANE}.lane.act&&!{LANE}.lane.busy)", timeout=12000)
    def idle(s): s.pg.wait_for_function(f"()=>!{LANE}.lane||{LANE}.lane.over||!{LANE}.lane.busy", timeout=40000)
    # choose something from the row at the bottom, opening its tab first
    def use(s, id, *steps, stay=False):
        if os.environ.get('LANE_TRACE'): print(f'{time.time() - T0:6.1f} {id}', flush=True)
        if s.pg.locator('#tlDock [data-tl=put]').count(): s.pg.click('#tlDock [data-tl=put]')
        s.pg.wait_for_selector('#tlDock [data-use]')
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

RIBS, BACK = 'left ribs', 'left side of the back'
def count(r, sec=30, what='count'): r.use(what, f'#{sec}', stay=True); r.pg.wait_for_timeout(120); r.js(f'(()=>{{LANE.t+={sec}-1;}})()'); r.step({'n': 8}); r.put_down()
def full_run(r):
    r.begin(); r.shot('01-corner')
    r.use('fire', 'Lean out', stay=True)
    while r.js('LANE.flags.enemy'): r.step('Lean out')
    r.use('call', '#fight'); r.use('team', '#cover'); r.use('moveUp'); r.use('limbs', 'Left arm', 'Right arm', 'Left leg', 'Right leg', stay=True)
    r.use('drag', stay=True)
    for _ in range(12):
        if r.js('LANE.flags.cover||!LANE.act'): break
        r.step('Pull')
    r.put_down(); r.shot('02-cover')
    r.use('gloves', 'Pull them on'); r.use('ask', '#complaint', stay=True); r.at(115)
    r.use('sweep', *r_labels(r, 'sweep'), stay=True); r.use('avpu', stay=True); r.pg.wait_for_selector('#tlDock [data-chip=write]'); r.use('wrists', 'Feel his right', stay=True)
    r.use('airway', 'Hold his chin'); r.use('insulate', 'Slide'); r.use('open', stay=True); opened(r); r.shot('03-open')
    r.use('seal', '#wipe', f'Wipe round the wound: {RIBS}', '#seal', 'Peel', f'Press on: {RIBS}, as he breathes out'); r.shot('04-seal'); checked(r, RIBS)
    r.use('rake', *r_labels(r, 'rake'), stay=True)
    r.use('roll', 'Roll'); r.use('open', stay=True); opened(r)
    r.use('seal', '#wipe', f'Wipe round the wound: {BACK}', '#seal', 'Peel', f'Press on: {BACK}, as he breathes out'); checked(r, BACK); r.shot('05-back')
    r.use('back', 'Lay him'); r.use('oxOn', 'Clip'); r.use('listen', *r_labels(r, 'listen'), stay=True); r.at(330); count(r); r.use('oxRead', stay=True); r.pg.wait_for_function(f"()=>{LANE}.lane.state.log.at(-1).type==='oxRead'"); r.use('sit', 'Sit'); r.shot('06-sitting')
    r.use('wrists', 'Feel his left', 'Feel his right', stay=True); r.use('ask', '#allergies', stay=True)
    r.use('lock', 'Scrub', 'Slide', 'Attach'); r.use('med-txa', {'dose': 2, 'unit': 'g', 'route': 'IV'}, 'Push it slowly')
    r.at(445); r.use('heat', '#cloth', 'Put it on'); r.use('enclose', 'Wrap him'); r.use('leader', {'line3': 'urgentSurgical', 'line4': 'none', 'line5': 'oneLitter'}); r.shot('07-wrapped')
    r.at(490); count(r); r.use('listen', *r_labels(r, 'listen'), stay=True); r.use('oxRead', stay=True); r.pg.wait_for_function(f"()=>{LANE}.lane.state.log.at(-1).type==='oxRead'")
    r.use('exam', '#top', '#look', 'Look at his face', 'Look at his neck', '#feel', *EXAM_TOP, '#light', 'Light in his left', 'Light in his right', stay=True); r.shot('08-exam')
    r.at(600); count(r, 15); r.at(640); r.use('burp', f'Lift an edge: {RIBS}', stay=True); count(r, 15); r.shot('09-burp')
    r.use('clean', 'Scrub: left 5th space, front armpit line', stay=True)
    r.use('needle', '#g14', '#needle', 'Set the needle: left 5th space, front armpit line', 'Tilt', 'Push', stay=True); hold = r.js('LANE.t'); r.shot('10-needle')
    r.pg.wait_for_function(f'()=>{LANE}.lane.t>{hold}+6.5'); r.step('Pull the needle, leave'); r.put_down(); r.use('comfort')
    r.at(850); count(r); r.use('update'); r.at(900); r.use('avpu', stay=True); r.step('#write'); r.put_down(); r.use('disarm')
    for d, n, u, how, btn in [('acetaminophen', 1000, 'mg', 'PO', 'Give'), ('meloxicam', 15, 'mg', 'PO', 'Give'), ('suzetrigine', 100, 'mg', 'PO', 'Give'), ('ketamine', 50, 'mg', 'IN', 'Spray'), ('cefadroxil', 1, 'g', 'PO', 'Give')]: r.use('med-' + d, {'dose': n, 'unit': u, 'route': how}, btn)
    r.at(960); r.use('exam', '#mid', '#feel', *EXAM_MID, '#look', 'Look at his left arm', 'Look at his right arm', 'Look at his left leg', 'Look at his right leg', '#move', *[f'Test his {s} {p}' for s in ('left', 'right') for p in ('hand', 'foot')], '#pulse', 'Feel the pulse in his left', 'Feel the pulse in his right', stay=True)
    r.use('roll', 'Roll'); r.use('exam', '#look', 'Look at his back', '#feel', 'Feel: back', stay=True); looked(r); r.use('back', 'Lay him'); looked(r)
    r.use('dress', '#armL', 'Wrap once', 'Wrap once', 'Wrap once'); r.use('litter', 'Lift'); r.at(1190); count(r, 15); looked(r); r.use('wrists', 'Feel his left', 'Feel his right', stay=True)
    r.use('ask', '#meds', '#history', '#lastIntake', '#events', '#painScore', stay=True); count(r, 30, 'pulse'); r.use('oxRead', stay=True); r.pg.wait_for_function(f"()=>{LANE}.lane.state.log.at(-1).type==='oxRead'"); r.use('avpu', stay=True); r.pg.wait_for_selector('#tlDock [data-chip=write]')
    r.use('card', {'rr': ['0', '1'], 'done': ['seal1', 'seal2', 'needle', 'dressing'], 'meds': ['txa', 'ketamine', 'acetaminophen', 'meloxicam', 'suzetrigine', 'cefadroxil']}); r.use('attach', 'Fasten')
    r.use('straps', 'Strap across his chest', 'Strap across his hips', 'Strap across his legs'); r.use('ends', 'Tuck'); r.shot('11-packaged'); r.use('reassure'); r.at(1380); count(r)
    r.log = r.js("LANE.state.log.map(e=>e.t.toFixed(0)+' '+e.type+' '+JSON.stringify({...e,t:undefined,type:undefined,result:undefined}))")
    r.use('mist', '#M', '#I', '#S', '#T'); r.pg.wait_for_timeout(100); r.shot('12-mist'); r.use('handoff')

EXAM_TOP = ['Feel: head', 'Feel: neck bones', 'Feel: trachea']
EXAM_MID = ['Feel: chest', 'Feel: belly', 'Feel: pelvis', 'Feel: groin', 'Feel: left arm', 'Feel: right arm', 'Feel: left leg', 'Feel: right leg']
def names(r): return r.js('LANE.act?.spots?.().map(x=>x.label)||[]')
def r_labels(r, id): return [['*']]  # every button the action shows, one after another
def every(r):
    for n in names(r): r.step(n)
def opened(r):
    for _ in range(8):
        if r.js('!LANE.act'): break
        r.idle(); n = names(r)
        if n: r.step(n[0])
        else: r.pg.wait_for_timeout(60)
    r.put_down()
def checked(r, where): r.use('check', f'Touch: seal, {where}', f'Feel round the edge: {where}', stay=True); n = r.js("LANE.log?.length||LANE.state.log.length"); r.pg.wait_for_function(f"()=>{LANE}.lane.state.log.some(e=>e.type==='checkSeal'&&e.how==='watch'&&e.wound==={1 if where == RIBS else 2})", timeout=20000)
def looked(r):
    r.use('check', stay=True); r.pg.wait_for_function(f'()=>({LANE}.lane.act?.spots?.()||[]).length', timeout=20000)
    for n in [x for x in names(r) if x.startswith('Touch')]: r.step(n)
# ---- with a mouse on the casualty ----
def pt(r, x):  # where a place in the scene is on the screen; it must not be behind the buttons
    v = r.js("(()=>{const L=LANE,V=(a,b,c)=>new L.stage.THREE.Vector3(a,b,c),W=(p)=>L.him.where(L.him.pins[p]).point,p=" + x + ",q=L.stage.onScreen(p),b=L.stage.canvasBox();if(!q)return null;const e=document.elementFromPoint(q.x+b.left,q.y+b.top);return [q.x+b.left,q.y+b.top,e?.tagName==='CANVAS']})()")
    if not v or not v[2]: raise RuntimeError(f'not reachable on the screen: {x} at {v}')
    return v[:2]
def still(r): r.idle(); r.pg.wait_for_function(f"()=>!{LANE}.lane.act||(!{LANE}.lane.stage.moving()&&!{LANE}.lane.him.moving())", timeout=12000); r.pg.wait_for_timeout(150)
def drag(r, pts, hold=0, steps=12, up=True):
    m = r.pg.mouse; m.move(*pts[0]); m.down()
    for q in pts[1:]: m.move(*q, steps=steps); r.pg.wait_for_timeout(15)
    if hold: r.pg.wait_for_timeout(hold)
    if up: m.up()
    r.pg.wait_for_timeout(120)
def pull(r, dx, dy, at=(640, 300)): drag(r, [at, (at[0] + dx, at[1] + dy)])
def ring(c, rad, n=14): 
    import math
    return [(c[0] + rad * math.cos(i / n * 2 * math.pi), c[1] + rad * math.sin(i / n * 2 * math.pi)) for i in range(n + 1)]
def px(r, pin, m):  # how many screen pixels m metres are, beside a place on him
    a, b = pt(r, f"W('{pin}')"), r.js("(()=>{const L=LANE,p=L.him.where(L.him.pins['" + pin + "']).point.clone();p.x+=" + str(m) + ";const q=L.stage.onScreen(p),b=L.stage.canvasBox();return [q.x+b.left,q.y+b.top]})()"); return ((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2) ** 0.5
def has(r, type, more='true'): return r.js(f"LANE.state.log.some(e=>e.type==='{type}'&&({more}))")
def body(part, side, u, turn=None): return f"L.parts.spot(['{part}','{side}',{u}{'' if turn is None else ',' + str(turn)}]{',L.stage.camera.position' if turn is None else ''}).point"
def seal_by_hand(r, w, pin):
    r.use('seal', '#wipe', stay=True); still(r); c = pt(r, f"W('{pin}')"); drag(r, ring(c, px(r, pin, 0.034)) + ring(c, px(r, pin, 0.034))); r.shot(f'3{w}-wipe')
    r.step('#seal'); pull(r, 150, 0, (c[0], c[1])); still(r); drag(r, [c, (c[0] + 1, c[1])], hold=700); r.put_down(); check(f'mouse: wound {w} wiped, seal peeled, pressed on and held', has(r, 'seal', f'e.wound==={w}&&e.wiped&&e.offCm<1.5'), r.js("LANE.state.log.filter(e=>e.type==='seal')"))
def by_hand(r):
    r.begin(); r.use('fire', stay=True); still(r)
    for _ in range(6):
        if not r.js('LANE.flags.enemy'): break
        drag(r, [(640, 300), (641, 300)], hold=700)
    check('mouse: hold to shoot, let go to get back', has(r, 'fire') and has(r, 'corner'))
    r.use('call', '#fight'); r.use('team', '#cover'); r.use('moveUp'); r.use('limbs', stay=True); still(r)
    for i, (part, s) in enumerate([('upperarm', 'L'), ('thigh', 'L'), ('thigh', 'R'), ('upperarm', 'R')]):
        try: drag(r, [pt(r, body(part, s, u)) for u in (0.1, 0.5, 0.95)] + [pt(r, body({'upperarm': 'forearm', 'thigh': 'shin'}[part], s, u)) for u in (0.3, 0.6, 0.9)])
        except RuntimeError as e: print('    ', e)
    check('mouse: arms and legs felt for bleeding', r.js("new Set(LANE.state.log.filter(e=>e.type==='limbCheck').map(e=>e.limb)).size") == 4, r.js("LANE.state.log.filter(e=>e.type==='limbCheck').map(e=>e.limb)")); r.shot('30-limbs')
    r.use('drag', stay=True); still(r)
    for _ in range(12):
        if r.js('LANE.flags.cover||!LANE.act'): break
        pull(r, 0, 210, (640, 260))
    r.put_down(); check('mouse: dragged to cover', has(r, 'setDown'))
    r.use('gloves', stay=True); still(r); pull(r, 0, 160); r.put_down(); check('mouse: gloves on', has(r, 'gloves'))
    r.use('sweep', stay=True); still(r)
    for u in (30, -30): drag(r, [pt(r, body('torso', 'L' if u > 0 else 'R', x, abs(u))) for x in (0.1, 0.35, 0.6, 0.85)])
    drag(r, [pt(r, body('torso', 'L', x, 96)) for x in (0.2, 0.45, 0.7, 0.9)]); print('     swept:', r.js("LANE.state.log.filter(e=>e.type==='sweep').map(e=>e.area)")); check('mouse: sweep finds blood', has(r, 'sweep'))
    r.use('insulate', stay=True); still(r); pull(r, 0, -260, (640, 420)); r.put_down(); check('mouse: blanket slid under him', has(r, 'warm', "e.step==='insulate'"))
    r.use('open', stay=True); still(r); pull(r, -170, 60); still(r); pull(r, 60, -240, (640, 400)); still(r)
    drag(r, [pt(r, body('torso', 'L', 0.06 + 0.84 * i / 10, 0)) for i in range(11)]); still(r); pull(r, -170, 40); r.put_down(); r.shot('31-open'); check('mouse: armor off, shirt cut and folded', has(r, 'expose', "e.side==='front'"), r.js('[LANE.him.armor,LANE.him.cloth]'))
    seal_by_hand(r, 1, 'wound1')
    r.use('check', stay=True); still(r); c = pt(r, "W('wound1')"); drag(r, ring(c, px(r, 'wound1', 0.062)) + ring(c, px(r, 'wound1', 0.062))); check('mouse: finger round the edge of the seal', has(r, 'checkSeal', "e.wound===1&&e.how!=='watch'"), r.js("LANE.state.log.filter(e=>e.type==='checkSeal')"))
    r.use('roll', stay=True); still(r); pull(r, 0, -260, (640, 420)); r.put_down(); check('mouse: rolled onto his side', r.js('LANE.flags.rolled===true')); r.use('open', stay=True); still(r); pull(r, -190, 40); r.put_down()
    seal_by_hand(r, 2, 'wound2'); r.use('back', stay=True); still(r); pull(r, 0, 260); r.put_down()
    r.use('wrists', stay=True); still(r); drag(r, [pt(r, body('forearm', 'L', 0.93))] * 2, hold=1100); check('mouse: hold a wrist to feel the pulse', has(r, 'wrist', "e.side==='L'"))
    r.use('lock', stay=True); still(r); c = pt(r, body('forearm', 'L', 0.05)); drag(r, [(c[0] + 26 * (-1) ** i, c[1]) for i in range(16)]); still(r); s0 = pt(r, body('upperarm', 'L', 0.75)); d = ((s0[0] - c[0]), (s0[1] - c[1])); n = (d[0] ** 2 + d[1] ** 2) ** .5; drag(r, [c, (c[0] + d[0] / n * 230, c[1] + d[1] / n * 230)]); still(r); drag(r, [pt(r, body('forearm', 'L', 0.1))] * 2, hold=900); r.put_down() if r.js("LANE.flags.access==='IV'") else None; check('mouse: saline lock scrubbed, slid in, flushed', r.js("LANE.flags.access==='IV'"), r.js('LANE.act?.how?.()')); r.shot('33-lock')
    r.at(640); r.use('burp', stay=True); still(r); c = pt(r, "W('wound1')"); e = px(r, 'wound1', 0.055); drag(r, [(c[0], c[1] - e), (c[0], c[1] - e - 120)], hold=600); check('mouse: seal edge lifted, held and pressed back', has(r, 'burp'))
    r.use('clean', '#side', stay=True); still(r); c = pt(r, "W('AAL5')"); drag(r, [(c[0] + 30 * (-1) ** i, c[1]) for i in range(16)]); r.put_down(); check('mouse: needle site scrubbed', has(r, 'cleanSite', "e.site==='AAL5'"), r.js("LANE.state.log.filter(e=>e.type==='cleanSite')"))
    r.use('needle', '#g14', '#side', stay=True); still(r); c = pt(r, "W('AAL5')"); drag(r, [(c[0] - 40, c[1]), c, (c[0] + 40, c[1])]); r.step('#needle'); drag(r, [c, c]); still(r)
    drag(r, [(640, 300), (533, 364)]); r.step('#push'); drag(r, [(640, 260), (640, 470)], steps=20); check('mouse: needle set, tilted straight, pushed to the hub', has(r, 'needleHub', 'e.straight&&e.result.placed'), r.js("LANE.state.log.filter(e=>e.type==='needleHub')")); r.shot('34-needle')
    r.pg.wait_for_timeout(1700); g = r.js("(()=>{const L=LANE,g=L.props.needle(14),q=new L.stage.THREE.Vector3(0,0.055,0).applyQuaternion(g.quaternion).add(g.position),s=L.stage.onScreen(q),b=L.stage.canvasBox();return [s.x+b.left,s.y+b.top]})()"); drag(r, [g, (g[0], g[1] - 180)]); r.put_down(); check('mouse: needle pulled by its end, catheter stays', has(r, 'needleOut', 'e.catheterLeft&&e.result.worked'), r.js("LANE.state.log.filter(e=>e.type==='needleOut')"))
    r.use('dress', '#armL', stay=True); still(r); c = pt(r, "L.him.joint('lowerarm_l').lerp(L.him.joint('hand_l'),0.42)"); drag(r, ring(c, 70) * 4, steps=3); check('mouse: dressing wrapped on by drawing circles', has(r, 'dress'))
_step = Run.step
Run.step = lambda s, x: every(s) if x == ['*'] else _step(s, x)

def by_keys(r):  # Tab, arrows, Enter and Escape only
    press, js = r.pg.keyboard.press, r.pg.evaluate; lost = []; far = 0
    here = lambda t: js("(t)=>{const a=document.activeElement;return a!==document.body&&a.innerText.trim().startsWith(t)}", t)
    def go(t):
        nonlocal far
        if js("()=>document.activeElement===document.body"): lost.append(t)
        for i in range(60):
            if here(t): far = max(far, i); return
            press('Tab')
        raise RuntimeError(f'cannot reach "{t}" with Tab')
    def settle(): r.pg.wait_for_timeout(200); r.idle(); r.pg.wait_for_timeout(150)
    def act(tab, label, chips=(), spots=(), put=False):
        for _ in range(16):
            if js("()=>document.activeElement.getAttribute('role')==='tab'"): break
            press('Shift+Tab')
        for _ in range(8):
            if here(tab): break
            press('ArrowRight')
        go(label); press('Enter'); r.pg.wait_for_timeout(500)
        for c in chips: go(c); press('Enter'); settle()
        if spots and not r.pg.locator('[data-spot]').count(): go('Use buttons'); press('Enter'); r.pg.wait_for_timeout(150)
        for x in spots: go(x); press('Enter'); settle()
        if put: press('Escape')
        r.put_down(); r.pg.wait_for_timeout(200)
        if js("()=>document.activeElement===document.body"): lost.append(label + ' (after)')
    check('keys: Begin has the focus when the lane is ready', here('Begin')); press('Enter'); r.pg.wait_for_selector('#tlDock [data-use]'); r.pg.wait_for_timeout(200); check('keys: then the first thing to do has it', here('Return fire'))
    act('Hands', 'Return fire', spots=['Lean out'] * 5, put=True); act('Talk', 'Call to him', ['Shoot back']); act('Talk', 'Direct the security', ['You two']); act('Move', 'Move up'); r.pg.wait_for_timeout(600)
    n = r.js("LANE.flags.approached"); check('keys: shot back, called, set security, moved up', bool(n)); act('Hands', 'Look over his arms', spots=names_after(r), put=True)
    act('Move', 'Drag him', spots=['Pull'] * 8); check('keys: dragged to cover', bool(r.js("LANE.flags.cover")))
    check('keys: the focus never drops off the page', not lost, lost); check('keys: nothing is more than 20 Tabs away', far <= 20, far)
def names_after(r): return ['Left arm', 'Right arm', 'Left leg', 'Right leg']

with sync_playwright() as p:
    b = p.chromium.launch(args=ARGS)
    if PART in ('', 'run'):
        t0 = time.time(); r = Run(b); print(f'     lane ready in {time.time() - t0:.0f} s')
        try: full_run(r)
        except Exception as e:
            print('     stopped at', r.js("[LANE?.t|0, LANE?.pick, LANE?.act?.spots?.().map(x=>x.label), LANE?.state.log.slice(-4).map(x=>x.type)]"), '|', str(e).split('\n')[0]); r.shot('stopped'); check('the whole lane can be played with buttons', False); print('     page errors:', r.errs); b.close(); sys.exit(1)
        r.pg.wait_for_selector('.tr .tr-res', timeout=20000); r.shot('13-review'); print(f'     played in {time.time() - t0:.0f} s')
        ev = r.events(); types = [e['type'] for e in ev if e['type'] != 'profile.updated']; done = next((e for e in ev if e['type'] == 'lane.completed'), {}); missed = [k for k, v in done.get('measures', {}).items() if v == 'NO-GO']
        check('the whole lane can be played with buttons', True)
        if missed: print('     ' + '\n     '.join(r.log))
        check('a clean run is a practice GO', done.get('go') is True, [e['code'] for e in done.get('errorLog', [])])
        check('nothing on the sheet missed', not missed, [missed, [e['code'] for e in done.get('errorLog', [])]])
        check('saved: started and completed, same session, nothing else', types.count('lane.started') == 1 and types.count('lane.completed') == 1 and not any(t.startswith(('run.', 'ict.', 'test.')) for t in types) and next(e['session'] for e in ev if e['type'] == 'lane.started') == done.get('session'), types)
        txt = r.pg.inner_text('.tr'); check('review says practice, never passed or certified', 'Practice GO' in txt and 'raining aid' in txt and not any(w in txt.lower() for w in ('certif', 'you passed', 'qualified')), txt[:200])
        check('nothing asked of any other site', not [u for u in r.seen if not u.startswith((HOST, 'data:', 'blob:')) and '.supabase.co/' not in u], [u for u in r.seen if not u.startswith((HOST, 'data:', 'blob:'))][:5])
        check('no page errors', not r.errs, r.errs[:3]); r.ctx.close()
    if PART in ('', 'hands'):
        r = Run(b)
        try: by_hand(r)
        except Exception as e: print('     stopped at', r.js("[LANE?.t|0, LANE?.pick, LANE?.act?.how?.call?.()||'', LANE?.state.log.slice(-4).map(x=>x.type)]"), '|', str(e).split('\n')[0]); r.shot('stopped-hands'); check('the main steps can be done with a mouse', False)
        check('no page errors (mouse)', not r.errs, r.errs[:3]); r.ctx.close()
    if PART in ('', 'keys'):
        r = Run(b)
        try: by_keys(r)
        except Exception as e: r.shot('stopped-keys'); check('the keyboard alone is enough', False, str(e).split('\n')[0])
        check('no page errors (keyboard)', not r.errs, r.errs[:3]); r.ctx.close()
    if PART in ('', 'early'):
        r = Run(b, (390, 780)); d = r.js("(()=>{const h=LANE.him,p=h.pins,f=(a,b)=>+h.apart(p[a],p[b]).toFixed(1);return {w:f('wound1','wound2'),s:['wound1','wound2'].flatMap(w=>['AAL5','MCL2'].map(n=>f(w,n)))}})()"); check('seals on both wounds clear each other and both needle sites', d['w'] >= 12.4 and min(d['s']) >= 9.4, d); print('     distances (cm):', d)
        check('phone: nothing runs off the side', not r.pg.evaluate('document.documentElement.scrollWidth>innerWidth+1')); r.shot('20-phone-start'); r.begin(); r.shot('21-phone')
        r.pg.click('[data-tl=guide]'); t = r.js('LANE.t'); r.pg.wait_for_timeout(400); check('Simulation Guide stops the clock', r.js('LANE.t') == t); r.shot('22-phone-guide'); r.pg.click('[data-tl=resume]'); r.pg.wait_for_timeout(200); check('and starts it again', r.js('LANE.t') > t)
        r.pg.click('[data-tl=sound]'); check('sound can be switched off', r.pg.inner_text('[data-tl=sound]') == 'Sound off')
        r.js("(()=>{window.__view=LANE.screen.canvas.getContext('webgl2');})()"); r.pg.click('[data-tl=exit]'); r.pg.wait_for_selector('#lnPick'); check('leaving gives the graphics memory back', r.pg.evaluate('__view.isContextLost()')); types = [e['type'] for e in r.events()]
        check('leaving early is saved as left early, with no result', 'lane.abandoned' in types and 'lane.completed' not in types, types); check('no page errors (phone)', not r.errs, r.errs[:3]); r.ctx.close()
    b.close()
print(f"\n{'ALL PASS' if not fails else str(len(fails)) + ' FAILED: ' + '; '.join(fails)}"); sys.exit(1 if fails else 0)
