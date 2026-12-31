# gyn_ui.py — 081-68W-0165 in the all-tasks test build, over a local web server (her 3D body is a file the app fetches).
# Run via: bash ict-sim-engine/tests/check.sh gyn_ui.py
import os, re, sys, json, functools, threading, http.server
from urllib.parse import urlparse
from urllib.request import url2pathname
sys.stdout.reconfigure(encoding='utf-8')
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(__file__))
from eng_common import URL, ARGS, login_stub, skip_onb, set_mos, ONBOARDED_ROWS, OUT_DIR, graded

# Parts, so they can run side by side: load = getting her body from the site, scene = the 3D patient on her own, a / b / c = coached
# run of each patient, evalA-C = a correct Evaluation of each, early / ibuprofen / nobelly = Evaluations that differ, edge = taps and items that must not count,
# pose = going back a step while she lies down, app = pamphlet, keyboard, phone.
PARTS = sys.argv[1:] or ['load', 'scene', 'a', 'b', 'c', 'evalA', 'evalB', 'evalC', 'early', 'ibuprofen', 'nobelly', 'edge', 'pose', 'app']
def want(x): return x in PARTS
fails = []
def check(name, cond, extra=''):
    print(('PASS ' if cond else 'FAIL ') + name + (f'  [{extra}]' if extra and not cond else ''))
    if not cond: fails.append(name)
def mock(ctx):
    def h(route):
        if route.request.method != 'GET': return route.fulfill(status=204, body='')
        route.fulfill(status=200, content_type='application/json', body=ONBOARDED_ROWS if 'training_events' in route.request.url else '[]')
    ctx.route('**/rest/v1/**', h)
def serve():
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=os.path.dirname(url2pathname(urlparse(URL).path))))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return f'http://127.0.0.1:{srv.server_address[1]}/ict_sim_engine.html'
def settle(pg): # the camera and the patient have stopped moving, and the last frame is drawn
    pg.wait_for_function('()=>!__ICT.R.tweening && !__ICT.casePlayer.scene?.moving', timeout=60000)
    pg.evaluate('()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(r))))')
# Pictures to look at, not checks. They take a second each, so they are saved only when asked for: GYN_SHOTS=1.
def shot(pg, name): os.environ.get('GYN_SHOTS') and pg.screenshot(path=OUT_DIR + f'gyn_{name}.png')
def open_task(pg, mode, task='gyn-0165', ready=True):
    pg.goto(SITE + f'#task-{task}'); pg.wait_for_selector('#taskBody .launch', timeout=60000)
    pg.click(f'#taskBody [data-mode="{mode}"]')
    if ready: pg.wait_for_selector('#cpPanel [data-cp="begin"]', timeout=60000)
def bodies(pg): return pg.evaluate('()=>{let n=0;__ICT.R.scene.traverse(o=>{if(o.isSkinnedMesh&&o.geometry.getAttribute("mask"))n++});return n}') # rigged patients in the scene
def shape(pg): return pg.evaluate('()=>{let v=null;__ICT.R.scene.traverse(o=>{if(o.isSkinnedMesh&&o.geometry.getAttribute("mask"))v=[...o.geometry.getAttribute("position").array.slice(0,9)].map(x=>x.toFixed(4)).join()});return v}') # which body is in the room

def pick(pg, v): pg.click(f'#cpPanel [data-v="{v}"]')
def run_(pg): return pg.evaluate('()=>__ICT.casePlayer.run')
def ans(pg): return pg.evaluate('()=>__ICT.casePlayer.run.a')
def spot(pg, part): return pg.evaluate(f'()=>__ICT.casePlayer.scene.screenOf("{part}")')
def tap(pg, part): settle(pg); pg.mouse.click(*spot(pg, part))
def drag(pg, tool, part):
    settle(pg); b = pg.locator(f'#cpTray [data-tool="{tool}"]').bounding_box(); x, y = spot(pg, part)
    pg.mouse.move(b['x'] + b['width'] / 2, b['y'] + b['height'] / 2); pg.mouse.down(); pg.mouse.move(x, y, steps=6); pg.mouse.up()
OFF = ('ears', 'vision', 'teeth', 'sleep')
def offered(pg): return pg.locator('#cpPanel .cp-asks [data-v]').evaluate_all('els => els.map(e => e.dataset.v)')
def ask(pg, *ids, avoid=()):
    if 'opener' in offered(pg): pick(pg, 'opener')
    for q in ids:
        if q != 'off' and q in ans(pg)['asked']: continue
        for _ in range(20):
            now = offered(pg); hit = next((v for v in now if v in OFF), None) if q == 'off' else (q if q in now else None)
            if hit: pick(pg, hit); break
            pick(pg, next(v for v in now if v not in OFF and v not in avoid))
def locked(pg): return pg.locator('#cpPanel [data-cp="next"]').is_disabled()
def nxt(pg): pg.wait_for_timeout(520); pg.click('#cpPanel [data-cp="next"]'); settle(pg)
def fix(pg): return pg.inner_text('#cpPanel .cp-fix') if pg.locator('#cpPanel .cp-fix').count() else ''
def body(pg): return pg.inner_text('#cpPanel')
def miss(pg): return pg.inner_text('#cpPanel .cp-miss') if pg.locator('#cpPanel .cp-miss').count() else ''
def h2(pg): return pg.inner_text('#cpPanel h2')
def vitals(pg):
    for t, part in (('cuff', 'arm'), ('spo2', 'hand'), ('thermo', 'head')): drag(pg, t, part)
    if not pg.locator('#cpTray [data-tool="watch"].placed').count(): pg.click('#cpTray [data-tool="watch"]')
def start(pg, mode, case):
    open_task(pg, mode)
    if mode == 'evaluation': # always a random patient, so steer the draw
        pg.evaluate(f'()=>{{window.__rnd=Math.random;Math.random=()=>{ {"A": 0.1, "B": 0.5, "C": 0.9}[case] }}}'); pg.click('#cpPanel [data-cp="begin"]'); pg.evaluate('()=>{Math.random=window.__rnd}')
    else: pg.select_option('#cpCase', case); pg.click('#cpPanel [data-cp="begin"]')
    pg.wait_for_function('()=>__ICT.casePlayer.scene.textured()', timeout=60000); settle(pg)
ASK = {'A': ('lmp', 'pain', 'fever', 'meds', 'allergies', 'nsaid'), 'B': ('lmp', 'pain', 'fever', 'meds', 'allergies'), 'C': ('lmp', 'pain', 'fever', 'meds', 'allergies')}
FLAGS = {'A': ('assault', 'injury', 'oneside', 'intercourse', 'bleeding', 'usual'), 'B': ('pelvic', 'ectopic', 'spotting'), 'C': ('discharge', 'sidepain', 'intercourse', 'iud', 'recurrent', 'sores')}
P = {'A': dict(proto='I-3', complaint='cramps', lmp='d1', hcg='negative', found=('cramps', 'normalflow', 'soft'), treat='ibuprofen', dispo='rtd'),
     'B': dict(proto='I-2', complaint='late', lmp='w6', hcg='positive', found=('leftpain', 'nobleed'), treat='refer', dispo='provider'),
     'C': dict(proto='I-4', complaint='itching', lmp='w2', hcg='negative', found=('discharge', 'nosores', 'fever'), treat='refer', dispo='provider')}
STEPS = ['Offer privacy', 'Ask about the complaint', 'Pick the protocol', 'Glove up', 'Run the pregnancy test', 'Check for red flags', 'Take vital signs', 'Treat', 'Recheck', 'Decide where she goes', 'Write the note']
def field(pg, f, v): pg.select_option(f'#cpPanel [data-f="{f}"]', v)
def note(pg, case, **other):
    x = {**P[case], **other}
    for f, v in (('complaint', x['complaint']), ('vitals', x.get('vitals', 'base')), ('lmp', x['lmp']), ('hcg', x['hcg']), ('protocol', x['proto']), ('treatment', x['treat']), ('disposition', x['dispo'])): field(pg, f, v)
    for v in x['found']: pg.check(f'#cpPanel [data-f="findings"][value="{v}"]')
def belly(pg, areas=('ru', 'lu', 'rl', 'll')):
    pick(pg, 'lying'); settle(pg)
    for a in areas: tap(pg, a)
def medicine(pg): # patient A
    drag(pg, 'ibuprofen', 'head'); pg.select_option('#cpPanel [data-kind="sig"]', 'prn6')
    for v in ('food', 'max', 'stomach'): pg.check(f'#cpPanel input[value="{v}"]')
def leave_rtd(pg):
    pg.select_option('#cpPanel [data-kind="review"]', 'nco')
    for v in ('noresponse', 'worse', 'new'): pg.check(f'#cpPanel input[value="{v}"]')
    pg.select_option('#cpPanel [data-kind="activity"]', 'i3')
def last(pg): return pg.evaluate("()=>__ICT.store.events.filter(e=>e.type==='run.completed').pop()")
def exit_(pg): pg.click('#cpPanel [data-cp="exit"]'); pg.locator('#cpPanel [data-cp="leave"]').count() and pg.click('#cpPanel [data-cp="leave"]')
def full(pg): # every section of the panel says something, and nothing is missing its words
    return pg.evaluate('()=>[...document.querySelectorAll("#cpPanel .cp-part")].every(e=>{const l=e.querySelector(".cp-label")?.textContent||"";return e.textContent.replace(l,"").trim().length>0||e.querySelector("select,input,svg")})') and 'undefined' not in body(pg)
def fits(pg): return pg.evaluate('()=>{const b=document.querySelector("#cpPanel .cp-body");return b.scrollHeight<=b.clientHeight+1}')

def coached(pg, case):
    x, seen = P[case], []; start(pg, 'instructional', case)
    def step(name): seen.append(h2(pg)); check(f'{case}: {name}: how and why are shown, Next is locked, and it says what is left', locked(pg) and 'Why.' in body(pg) and 'Still to do:' in body(pg) and pg.locator('#cpPanel .cp-how').count() == 1, body(pg)[:300]); check(f'{case}: {name}: no empty section', full(pg)); shot(pg, f'{case.lower()}_{len(seen):02d}')
    def done(name): check(f'{case}: {name}: done, it says what it means for her and Next opens', not locked(pg) and 'What this means.' in body(pg) and 'Still to do' not in body(pg), body(pg)[-300:]); shot(pg, f'{case.lower()}_{len(seen):02d}_done'); nxt(pg)
    step('privacy'); pick(pg, 'curtain'); check(f'{case}: one of two is not enough', locked(pg)); pick(pg, 'chaperone'); done('privacy')
    step('questions'); ask(pg, 'off'); check(f'{case}: an off-topic question is corrected', 'Incorrect' in fix(pg)); ask(pg, *ASK[case]); done('questions')
    step('protocol'); pg.select_option('#cpPanel [data-kind="protocol"]', 'I-1'); check(f'{case}: the wrong protocol is corrected with the right one', x['proto'] in fix(pg) and ans(pg)['protocol'] == '')
    pg.select_option('#cpPanel [data-kind="protocol"]', x['proto']); done('protocol')
    step('gloves'); pg.click('#cpTray [data-tool="gloves"]'); done('gloves')
    step('test'); drag(pg, 'cup', 'hand'); check(f'{case}: the test before telling the provider is corrected', 'provider does not know yet' in fix(pg) and ans(pg)['test'] == [], fix(pg))
    pick(pg, 'order'); drag(pg, 'cup', 'head'); check(f'{case}: the test goes in her hand, nowhere else', 'does not go there' in fix(pg), fix(pg)); drag(pg, 'cup', 'hand')
    check(f'{case}: the result is shown', f"Result: {x['hcg'].capitalize()}" in body(pg), body(pg)[-400:]); done('test')
    step('red flags'); tap(pg, 'thigh'); check(f'{case}: tapping before she lies back says so', 'lie back first' in miss(pg) and ans(pg)['belly'] == []); ask(pg, *FLAGS[case])
    if case == 'A': check('A: the assault question carries its coaching', 'do not leave her alone' in body(pg))
    belly(pg); check(f'{case}: four taps, four replies, and what the hand feels', sorted(ans(pg)['belly']) == ['ll', 'lu', 'rl', 'ru'] and 'WHAT YOU FEEL' in body(pg).upper() and pg.locator('#cpPanel .cp-areas .on').count() == 4, str(ans(pg)['belly']))
    check(f'{case}: what the hand feels and her last answer are on screen without scrolling', pg.evaluate('()=>{const b=document.querySelector("#cpPanel .cp-body").getBoundingClientRect(),q=[...document.querySelectorAll("#cpPanel .cp-part")].filter(e=>/what you feel|when you press/i.test(e.querySelector(".cp-label").textContent)).map(e=>(e.querySelector("li")||e).getBoundingClientRect());return q.length===2&&q.every(r=>r.top>=b.top-1&&r.bottom<=b.bottom+1)}')); done('red flags')
    check(f'{case}: she sits up again on the next step', not pg.evaluate('()=>__ICT.casePlayer.scene.lying'))
    step('vital signs'); vitals(pg); done('vital signs')
    step('treat')
    if case == 'A':
        drag(pg, 'fluconazole', 'head'); check('A: the wrong medicine is corrected', 'Ibuprofen' in fix(pg) and ans(pg)['given'] == [], fix(pg))
        drag(pg, 'compress', 'belly'); check('A: a warm compress is accepted but is not the treatment', fix(pg) == '' and ans(pg)['given'] == ['compress'] and ans(pg)['treatment'] == '' and locked(pg) and 'Warm compress' in pg.inner_text('#cpPanel .cp-slot'), str(ans(pg)['given'])); shot(pg, 'a_compress')
        drag(pg, 'ibuprofen', 'head'); pg.select_option('#cpPanel [data-kind="sig"]', 'q4h4'); check('A: the wrong dose is corrected', '2 tablets every 6 hours' in fix(pg)); pg.select_option('#cpPanel [data-kind="sig"]', 'prn6')
        pg.check('#cpPanel input[value="food"]'); pg.click('#cpPanel input[value="double"]'); check('A: harmful advice is corrected', 'could make it worse' in fix(pg) and 'double' not in ans(pg)['relief'])
        for v in ('max', 'stomach'): pg.check(f'#cpPanel input[value="{v}"]')
    else:
        drag(pg, 'ibuprofen' if case == 'B' else 'fluconazole', 'head'); check(f'{case}: medicine with a red flag is corrected', 'red flag' in fix(pg) and ans(pg)['given'] == [], fix(pg)); pick(pg, 'refer'); check(f'{case}: holding treatment is said once, and the slot says no medicine was given', pg.inner_text('#cpPanel .cp-slot') == 'No medicine given', pg.inner_text('#cpPanel .cp-slot'))
    done('treat'); step('recheck'); vitals(pg); pick(pg, 'now'); done('recheck')
    step('disposition'); pg.click('#cpPanel input[value="aem"]'); check(f'{case}: AEM Now is corrected with the reason for her', 'Incorrect' in fix(pg) and 'AEM Now is for' in fix(pg), fix(pg)); pg.check(f"#cpPanel input[value=\"{x['dispo']}\"]")
    if case == 'A': leave_rtd(pg)
    done('disposition'); step('note'); pg.click('#cpPanel [data-cp="note"]'); check(f'{case}: an empty note is corrected and stays open', 'Some fields are empty' in fix(pg)); note(pg, case, hcg='none'); pg.click('#cpPanel [data-cp="note"]')
    check(f'{case}: a wrong entry is named', 'pregnancy test' in fix(pg), fix(pg)); shot(pg, f'{case.lower()}_note'); field(pg, 'hcg', x['hcg']); pg.click('#cpPanel [data-cp="note"]')
    check(f'{case}: the whole note fits without scrolling', fits(pg)); done('note')
    check(f'{case}: the steps run in the planned order', seen == STEPS, str(seen)); check(f'{case}: practice complete', h2(pg) == 'Practice complete'); shot(pg, f'{case.lower()}_end'); ev = last(pg)
    check(f'{case}: the run is recorded with its patient', ev['payload']['ict'] == 'gyn-0165' and ev['payload']['info']['case'] == case if 'payload' in ev else ev['ict'] == 'gyn-0165' and ev['info']['case'] == case, str(ev)[:200]); exit_(pg)

def act(pg, view): pg.click(f'#cpPanel [data-cp="open"][data-view="{view}"]'); settle(pg)
def back(pg): pg.click('#cpPanel [data-cp="menu"]'); settle(pg)
def evaluate_(pg, case, name, give=None, skip=(), early=False):
    # A full Evaluation of one patient. give = medicine to give although she should be held; skip = actions left out;
    # early = held and referred as soon as the red flag is known.
    x = P[case]; start(pg, 'evaluation', case)
    def do(view, fn):
        if view not in skip: act(pg, view); check(f'{name}: {view}: no empty section', full(pg)); fn(); back(pg)
    def test(): pick(pg, 'order'); drag(pg, 'cup', 'hand')
    def treat(): give and drag(pg, give, 'head'); medicine(pg) if case == 'A' else pick(pg, 'refer')
    def dispo(): pg.check(f"#cpPanel input[value=\"{x['dispo']}\"]"); case == 'A' and leave_rtd(pg)
    names = pg.locator('#cpPanel [data-cp="open"]').evaluate_all('els => els.map(e => e.textContent)')
    check(f'{name}: ten actions in alphabetical order and no hints', len(names) == 10 and names == sorted(names) and pg.locator('#cpPanel .cp-stepn, #cpPanel .cp-rail, #cpPanel .cp-how, #cpPanel .cp-why, #cpPanel .cp-left').count() == 0, str(names))
    do('privacy', lambda: (pick(pg, 'curtain'), pick(pg, 'chaperone'))); pg.click('#cpTray [data-tool="gloves"]')
    if early: do('talk', lambda: ask(pg, 'discharge' if case == 'C' else 'pelvic')); do('protocol', lambda: pg.select_option('#cpPanel [data-kind="protocol"]', x['proto'])); do('test', test); do('treat', treat); do('disposition', dispo)
    do('talk', lambda: ask(pg, *ASK[case], *FLAGS[case]))
    if not early: do('protocol', lambda: pg.select_option('#cpPanel [data-kind="protocol"]', x['proto'])); do('test', test)
    do('examine', lambda: belly(pg)); do('vitals', lambda: vitals(pg))
    if not early: do('treat', treat)
    do('recheck', lambda: (vitals(pg), pick(pg, 'now')))
    if not early: do('disposition', dispo)
    do('note', lambda: note(pg, case)); pg.click('#cpPanel [data-cp="end"]'); graded(pg); shot(pg, f'eval_{name}'); ev = last(pg); ev = ev.get('payload', ev)
    return ev, {k for k, v in ev['measures'].items() if v != 'GO'}, [e['code'] for e in ev['errorLog']]

SITE = serve()
with sync_playwright() as p:
    b = p.chromium.launch(args=ARGS)
    ctx = b.new_context(viewport={'width': 1280, 'height': 800}); login_stub(ctx); mock(ctx)
    pg = ctx.new_page(); skip_onb(pg, 'light'); set_mos(pg); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))

    if want('load'):
        held = []
        ctx.route('**/assets/human-f.json', lambda r: r.abort())
        open_task(pg, 'instructional', ready=False); pg.wait_for_selector('#cpPanel [data-cp="retry"]', timeout=30000)
        check('her body did not load: it says so, with Try again and Exit', 'The patient did not load' in pg.inner_text('#cpPanel') and 'Check your connection' in pg.inner_text('#cpPanel') and pg.locator('#cpPanel [data-cp="exit"]').count() >= 1 and pg.locator('#cpPanel [data-cp="begin"]').count() == 0)
        check('no stand-in patient is shown instead', bodies(pg) == 0, str(bodies(pg)))
        shot(pg, 'load_failed'); ctx.unroute('**/assets/human-f.json')
        ctx.route('**/assets/human-f.json', lambda r: held.append(r)); pg.click('#cpPanel [data-cp="retry"]')
        pg.wait_for_function('()=>document.querySelector("#cpPanel").innerText.includes("Getting the patient ready")', timeout=30000)
        check('while it loads there is a bar that says how much is here', re.search(r'\d+% downloaded', pg.inner_text('#cpPanel .cp-load')) and pg.get_attribute('#cpPanel .cp-load', 'role') == 'progressbar', pg.inner_text('#cpPanel'))
        check('while it loads the panel says so and nothing can be started', pg.locator('#cpPanel [data-cp="begin"]').count() == 0)
        # leave while it is still loading, and open the skin task
        pg.wait_for_timeout(200); pg.click('#cpPanel [data-cp="exit"]'); open_task(pg, 'instructional', 'derm-0125')
        him = shape(pg)
        ctx.unroute('**/assets/human-f.json'); [r.continue_() for r in held]; pg.wait_for_timeout(1500)
        check('a late load does not disturb the task that is open', pg.evaluate('()=>__ICT.casePlayer.pkg.id') == 'derm-0125' and bodies(pg) == 1 and shape(pg) == him)
        pg.click('#cpPanel [data-cp="exit"]'); open_task(pg, 'instructional')
        check('then this task opens with her own body, one patient in the room', bodies(pg) == 1 and shape(pg) != him)
        pg.click('#cpPanel [data-cp="exit"]'); open_task(pg, 'instructional', 'derm-0125')
        check('and the skin task still has its own', shape(pg) == him and bodies(pg) == 1)
        pg.click('#cpPanel [data-cp="exit"]')
        # a picture inside her file is damaged: nothing starts, and Try again fetches a good one
        f = open(os.path.join(os.path.dirname(url2pathname(urlparse(URL).path)), 'assets/patient-f.json'), encoding='utf-8').read(); bad = json.loads(f); bad['textures']['body'] = 'data:image/webp;base64,AAAA'
        q = b.new_context(viewport={'width': 1280, 'height': 800}); login_stub(q); mock(q); g = q.new_page(); skip_onb(g, 'light'); set_mos(g)
        open_task(g, 'instructional', 'derm-0125'); g.click('#cpPanel [data-cp="begin"]'); g.wait_for_selector('#cpTray [data-tool]'); g.click('#cpPanel [data-cp="exit"]'); g.click('#cpPanel [data-cp="leave"]')
        q.route('**/assets/patient-f.json', lambda r: r.abort()); open_task(g, 'instructional', ready=False); g.wait_for_selector('#cpPanel [data-cp="retry"]', timeout=30000)
        check('the last task’s tray is not left on that screen', not g.is_visible('#cpTray'))
        q.unroute('**/assets/patient-f.json'); q.route('**/assets/patient-f.json', lambda r: r.fulfill(status=200, content_type='application/json', body=json.dumps(bad))); g.click('#cpPanel [data-cp="retry"]')
        g.wait_for_function('()=>!document.querySelector("#cpPanel").innerText.includes("Getting the patient ready")', timeout=30000)
        check('a damaged picture of her: it says she did not load, before anything starts', 'The patient did not load' in g.inner_text('#cpPanel') and g.locator('#cpPanel [data-cp="begin"]').count() == 0)
        q.unroute('**/assets/patient-f.json')
        if g.locator('#cpPanel [data-cp="retry"]').count(): g.click('#cpPanel [data-cp="retry"]')
        g.wait_for_selector('#cpPanel [data-cp="begin"]', timeout=30000); g.select_option('#cpCase', 'B')
        check('Patient B is whole in the first picture after Start, never boots on an empty table', g.evaluate('()=>{document.querySelector("#cpPanel [data-cp=begin]").click();return new Promise(r=>requestAnimationFrame(()=>r(__ICT.casePlayer.scene.textured())))}'))
        q.close()

    if want('scene'):
        open_task(pg, 'instructional')
        s = lambda js: pg.evaluate(f'()=>{{const s=__ICT.casePlayer.scene;return {js}}}')
        s('s.present(true)'); pg.wait_for_function('()=>__ICT.casePlayer.scene.textured()', timeout=60000); check('her textured look loads', True)
        pg.evaluate('()=>__ICT.R.flyTo("full",null,true)'); settle(pg); shot(pg, 'sit')
        for place, part in (('arm', 'arm'), ('hand', 'hand'), ('head', 'head')): check(f'sitting: the {place} is where the {part} item goes', s(f's.pick(...s.screenOf("{place}"))?.part') == part)
        up = s('[s.at("head")[1]-s.at("pelvis")[1], s.at("head")[2]]'); check('sitting: head well above the pelvis', up[0] > 0.4, str(up))
        hand = '["lowerarm_l","hand_l","index_01_l","index_03_l","thumb_02_l"].map(n=>s.at(n).map(v=>v.toFixed(6)).join()).join(";")'; rest = s(hand)
        s('s.gear(["cup"])'); held = s(hand); s('s.gear(["cup"])'); check('she takes the cup in her hand, and drawing the screen again does not move it', held != rest and s(hand) == held)
        s('s.gear([])'); check('without the cup her hand is exactly where it was', s(hand) == rest)
        n0 = pg.evaluate('()=>{let n=0;__ICT.R.scene.traverse(()=>n++);return n}')
        s('s.posture("lying")'); check('lying back is a movement, not a jump', s('s.moving')); settle(pg); pg.evaluate('()=>__ICT.R.flyTo("site",null,true)'); settle(pg); shot(pg, 'lie')
        flat = s('[s.at("head")[1]-s.at("pelvis")[1], s.at("head")[2]-s.at("pelvis")[2]]'); check('lying: head level with the pelvis, toward the back of the table', abs(flat[0]) < 0.12 and flat[1] < -0.4, str(flat))
        for a in ('ru', 'lu', 'rl', 'll'): check(f'lying: the {a} spot is its own area', s(f'(({{part,area}})=>[part,area])(s.pick(...s.screenOf("{a}")))') == ['belly', a])
        sides = {a: s(f's.spot("{a}")') for a in ('ru', 'lu', 'rl', 'll')}; left, right = s('s.at("upperarm_l")'), s('s.at("upperarm_r")')
        near = lambda q, w: abs(q[0] - w[0])
        check('left areas are on HER left, right areas on her right', all(near(sides[a], left) < near(sides[a], right) for a in ('lu', 'll')) and all(near(sides[a], right) < near(sides[a], left) for a in ('ru', 'rl')))
        check('upper areas are nearer her head', all(sides[u][2] < sides[l][2] for u, l in (('ru', 'rl'), ('lu', 'll'))))
        for place in ('chest', 'thigh', 'arm', 'head'): check(f'lying: the {place} is not part of the belly', (lambda q: q is not None and not q.get('area'))(s(f's.pick(...s.screenOf("{place}"))')), str(s(f's.pick(...s.screenOf("{place}"))')))
        s('s.mark(["ru","ll"])'); s('s.press("ll", true)'); pg.wait_for_timeout(500); shot(pg, 'press'); pg.wait_for_timeout(1800); shot(pg, 'marks')
        s('s.treated("compress")'); settle(pg); shot(pg, 'compress_lying'); s('s.treated("")'); s('s.mark([])')
        for _ in range(5): s('s.posture("sitting")'); settle(pg); s('s.posture("lying")'); settle(pg)
        s('s.posture("sitting")'); settle(pg); pg.evaluate('()=>__ICT.R.flyTo("full",null,true)'); settle(pg)
        n1 = pg.evaluate('()=>{let n=0;__ICT.R.scene.traverse(()=>n++);return n}'); check('ten changes of posture leave nothing behind in the scene', n1 - n0 <= 8, f'{n0} → {n1}')
        again = s('[s.at("head")[1]-s.at("pelvis")[1], s.at("head")[2]]'); check('she sits back up exactly as before', all(abs(x - y) < 1e-4 for x, y in zip(up, again)), f'{up} {again}')
        for a in ('ru', 'lu'): check(f'sitting: a tap on the {a} spot is still that area', s(f's.pick(...s.screenOf("{a}"))?.area') == a)
        for place, part in (('arm', 'arm'), ('hand', 'hand'), ('head', 'head')): check(f'sitting again: {place} still picks {part}', s(f's.pick(...s.screenOf("{place}"))?.part') == part)
        pg.click('#cpPanel [data-cp="exit"]')

    for c in 'abc':
        if want(c): coached(pg, c.upper())

    for c in 'ABC':
        if want(f'eval{c}'):
            ev, bad, codes = evaluate_(pg, c, f'{c}_go'); check(f'{c}: a correct Evaluation is GO with nothing noted', ev['go'] and not bad and not codes and ev['info']['case'] == c, f'{bad} {codes}')
            check(f'{c}: the results show the learner’s order beside the correct one', pg.locator('#cpPanel .cp-order li').count() >= 10 and 'Correct order.' in body(pg) and pg.locator('#cpPanel .cp-order .bad').count() == 0)
            check(f'{c}: one Evaluation GO checks the task off', pg.evaluate("()=>__ICT.store.events.some(e=>e.type==='ict.completed'&&JSON.stringify(e).includes('gyn-0165'))")); exit_(pg)

    if want('early'):
        ev, bad, codes = evaluate_(pg, 'B', 'B_early', early=True); check('B: held and referred as soon as the red flag is found is GO', ev['go'], f'{bad} {codes}'); exit_(pg)

    if want('ibuprofen'):
        ev, bad, codes = evaluate_(pg, 'B', 'B_ibuprofen', give='ibuprofen'); check('B: ibuprofen first is NO-GO on treatment, and only that', bad == {'M2'} and not ev['go'], f'{bad} {codes}')
        check('B: the review says why', 'Never ibuprofen' in body(pg), body(pg)[:500]); exit_(pg)

    if want('nobelly'):
        ev, bad, codes = evaluate_(pg, 'C', 'C_nobelly', skip=('examine',)); check('C: no belly check is NO-GO on the assessment, and only that', bad == {'M1'} and 'GYN_BELLY_NOT_CHECKED' in codes, f'{bad} {codes}'); exit_(pg)

    if want('edge'):
        start(pg, 'evaluation', 'A'); a0 = ans(pg)
        drag(pg, 'cup', 'hand'); check('the pregnancy test outside its screen records nothing and says so', ans(pg)['test'] == [] and 'Run a pregnancy test' in miss(pg))
        drag(pg, 'ibuprofen', 'head'); check('medicine outside its screen records nothing', ans(pg)['given'] == [] and 'Give treatment' in miss(pg))
        act(pg, 'examine'); tap(pg, 'belly'); check('a tap before she lies back is not recorded', ans(pg)['belly'] == [] and 'lie back first' in miss(pg)); check('no area buttons until she lies back', pg.locator('#cpPanel .cp-areas').count() == 0)
        pick(pg, 'lying'); settle(pg)
        for part in ('chest', 'thigh'): tap(pg, part); check(f'a tap on her {part} records nothing and says where to tap', ans(pg)['belly'] == [] and 'four areas' in miss(pg), miss(pg))
        tap(pg, 'ru'); pg.click('#cpPanel [data-v="ll"]'); check('a tap on her and a button in the panel count the same', ans(pg)['belly'] == ['ru', 'll'] and miss(pg) == ''); shot(pg, 'edge_two')
        back(pg); check('she sits up when the learner leaves', not pg.evaluate('()=>__ICT.casePlayer.scene.lying')); act(pg, 'examine')
        check('coming back: still two areas, and she has to lie back again', ans(pg)['belly'] == ['ru', 'll'] and pg.locator('#cpPanel .cp-areas').count() == 0 and not run_(pg)['a']['looked']); back(pg)
        act(pg, 'treat'); drag(pg, 'compress', 'belly'); drag(pg, 'ibuprofen', 'head'); check('compress, then ibuprofen: ibuprofen is the treatment', ans(pg)['treatment'] == 'ibuprofen' and ans(pg)['given'] == ['compress', 'ibuprofen']); back(pg); exit_(pg)
        start(pg, 'evaluation', 'A'); act(pg, 'treat'); drag(pg, 'ibuprofen', 'head'); drag(pg, 'compress', 'belly'); check('ibuprofen, then compress: still ibuprofen', ans(pg)['treatment'] == 'ibuprofen' and ans(pg)['given'] == ['ibuprofen', 'compress']); back(pg)
        act(pg, 'test'); drag(pg, 'cup', 'hand'); check('Evaluation accepts the test without telling the provider', ans(pg)['tested'] and miss(pg) == ''); back(pg)
        pg.click('#cpPanel [data-cp="end"]'); graded(pg); ev = last(pg); ev = ev.get('payload', ev); codes = [e['code'] for e in ev['errorLog']]
        check('and it is noted once, not twice', codes.count('GYN_NO_ORDER') == 1, str(codes)); check('what was never done does not put another step out of order', 'Ran the pregnancy test step 1\n' in pg.inner_text('#cpPanel .cp-order') + '\n', pg.inner_text('#cpPanel .cp-order')); exit_(pg)
        start(pg, 'evaluation', 'B'); act(pg, 'treat'); drag(pg, 'compress', 'belly'); check('B: a compress is kept as given, not as the treatment', ans(pg)['given'] == ['compress'] and ans(pg)['treatment'] == '', str(ans(pg)['given'])); back(pg)
        # a release just beside her hand, over her shirt, still counts as her hand
        act(pg, 'test'); pick(pg, 'order'); settle(pg)
        beside = pg.evaluate('''()=>{const s=__ICT.casePlayer.scene,[x,y]=s.screenOf('hand');for(let r=6;r<90;r+=2)for(let k=0;k<48;k++){const a=k*Math.PI/24,px=x+r*Math.cos(a),py=y+r*Math.sin(a);if(s.pick(px,py)?.part!=='belly')continue;
            for(const q of [8,16])for(let j=0;j<12;j++)if(s.pick(px+q*Math.cos(j*Math.PI/6),py+q*Math.sin(j*Math.PI/6))?.part==='hand')return [px,py]}return null}''')
        box = pg.locator('#cpTray [data-tool="cup"]').bounding_box(); pg.mouse.move(box['x'] + box['width'] / 2, box['y'] + box['height'] / 2); pg.mouse.down(); pg.mouse.move(*beside, steps=6); pg.mouse.up()
        check('the test released just beside her hand is in her hand', ans(pg)['tested'], str(beside)); back(pg)
        pg.click('#cpPanel [data-cp="end"]'); graded(pg); ev = last(pg); ev = ev.get('payload', ev); codes = [e['code'] for e in ev['errorLog']]
        check('B: the compress is noted once', codes.count('GYN_COMPRESS') == 1, str(codes)); exit_(pg)

    if want('pose'):
        # Going back a step while she is lying down: whatever is put on her has to wait until she sits, or it hangs in the air.
        start(pg, 'instructional', 'A'); at = lambda n: pg.evaluate(f'()=>__ICT.casePlayer.scene.at("{n}")')
        far = lambda p, q: sum((x - y) ** 2 for x, y in zip(p, q)) ** 0.5
        item = lambda geo: pg.evaluate('(g)=>{let p=null;__ICT.R.scene.traverse(o=>{const k=o.geometry?.parameters;if(k&&o.geometry.type===g[0]&&k[g[1]]===g[2])p=o.position.toArray()});return p}', geo)
        CUP, THERMO = ['CylinderGeometry', 'radiusTop', 0.028], ['BoxGeometry', 'height', 0.032]
        pick(pg, 'curtain'); pick(pg, 'chaperone'); nxt(pg); ask(pg, *ASK['A']); nxt(pg); pg.select_option('#cpPanel [data-kind="protocol"]', 'I-3'); nxt(pg); pg.click('#cpTray [data-tool="gloves"]'); nxt(pg)
        rest = at('hand_l'); pick(pg, 'order'); drag(pg, 'cup', 'hand'); hold, cup = at('hand_l'), item(CUP); check('she holds the cup', cup and far(cup, hold) < 0.13 and far(hold, rest) > 0.005, f'{cup} {hold} {rest}'); nxt(pg)
        check('without the cup her hand is back where it was', far(at('hand_l'), rest) < 1e-4)
        pick(pg, 'lying'); settle(pg); pg.click('#cpPanel [data-cp="prev"]'); settle(pg)
        check('back to the test from lying down: the cup is in her hand', item(CUP) and far(item(CUP), cup) < 1e-3 and far(at('hand_l'), hold) < 1e-3, f'{item(CUP)} {cup}'); shot(pg, 'pose_cup'); nxt(pg)
        check('and her arm goes back to rest', far(at('hand_l'), rest) < 1e-3, f"{at('hand_l')} {rest}")
        ask(pg, *FLAGS['A']); belly(pg); nxt(pg); vitals(pg); thermo = item(THERMO); check('the thermometer is at her mouth', thermo and far(thermo, at('head')) < 0.25)
        pg.click('#cpPanel [data-cp="prev"]'); settle(pg); pick(pg, 'lying'); settle(pg); nxt(pg)
        check('back to the vital signs from lying down: it is still at her mouth', item(THERMO) and far(item(THERMO), thermo) < 1e-3, f'{item(THERMO)} {thermo}'); shot(pg, 'pose_vitals'); exit_(pg)

    if want('app'):
        start(pg, 'instructional', 'A'); pg.click('#cpAlgo'); check('the pamphlet opens at its list of six', pg.locator('#algoList [data-algo-v]').count() == 6 and pg.input_value('#algoPick') == '')
        for v, tab, page in (('I-3', 'algorithm', 107), ('I-3', 'instructions', 106), ('I-5', 'algorithm', 110), ('I-5', 'instructions', 110), ('I-6', 'instructions', 111)):
            if pg.input_value('#algoPick') != v: pg.select_option('#algoPick', v)
            pg.click(f'#algoDlg [data-algo="{tab}"]'); pg.wait_for_function('()=>{const i=document.querySelector("#algoImg");return !i.hidden&&i.naturalWidth>1000}', timeout=20000); check(f'{v} {tab} is page {page}', pg.inner_text('#algoSrc').endswith(f'page {page}'), pg.inner_text('#algoSrc'))
        shot(pg, 'pamphlet'); pg.keyboard.press('Escape')
        # keyboard only: privacy, the questions, the test, the belly check and the vital signs
        def key(sel): pg.focus(sel); pg.keyboard.press('Enter'); settle(pg)
        on = lambda: pg.evaluate('()=>{const e=document.activeElement;return e.dataset.v||e.dataset.tool||e.dataset.cp||e.tagName}') # where the keyboard is now
        cp = lambda v: f'#cpPanel [data-v="{v}"]'
        key(cp('curtain')); key(cp('chaperone')); pg.wait_for_timeout(520); key('#cpPanel [data-cp="next"]'); check('keyboard: privacy', h2(pg) == STEPS[1]); key(cp('opener')); check('keyboard: after a question the keyboard is on the next one', on() in offered(pg), on())
        for q in ASK['A']:
            while q not in ans(pg)['asked']: key(cp(q if q in offered(pg) else next(v for v in offered(pg) if v not in OFF)))
        pg.wait_for_timeout(520); key('#cpPanel [data-cp="next"]')
        pg.focus('#cpPanel [data-kind="protocol"]'); [(pg.keyboard.press('ArrowDown'), pg.wait_for_timeout(150)) for _ in range(4)]; check('keyboard: moving through the list picks nothing yet', ans(pg)['protocol'] == '' and fix(pg) == '', fix(pg)); pg.keyboard.press('Enter'); pg.wait_for_timeout(300); check('keyboard: the protocol is picked with the arrow keys and Enter', ans(pg)['protocol'] == 'I-3', f"{ans(pg)['protocol']} {fix(pg)}"); pg.wait_for_timeout(520); key('#cpPanel [data-cp="next"]')
        key('#cpTray [data-tool="gloves"]'); pg.wait_for_timeout(520); key('#cpPanel [data-cp="next"]'); key(cp('order')); key('#cpTray [data-tool="cup"]'); shot(pg, 'app_place')
        check('keyboard: a picked-up item asks where it goes, and offers every place', 'where does the pregnancy test go?' in body(pg).lower() and pg.locator('#cpPanel [data-cp="place"]').evaluate_all('els=>els.map(e=>e.dataset.v)') == ['hand', 'head', 'arm', 'belly'] and on() == 'hand', body(pg)[:400] + on())
        pg.keyboard.press('Escape'); settle(pg); check('keyboard: Escape puts it back', pg.locator('#cpPanel [data-cp="place"]').count() == 0 and not ans(pg)['tested'] and on() == 'cup', on())
        key('#cpTray [data-tool="cup"]'); key('#cpPanel [data-cp="place"][data-v="head"]'); check('keyboard: the wrong place is corrected', 'does not go there' in fix(pg), fix(pg))
        key('#cpTray [data-tool="cup"]'); key('#cpPanel [data-cp="place"][data-v="hand"]'); check('keyboard: the test goes in her hand', ans(pg)['tested']); pg.wait_for_timeout(520); key('#cpPanel [data-cp="next"]')
        key(cp('lying'))
        for v in ('ru', 'lu', 'rl', 'll'): key(cp(v)); check(f'keyboard: still on {v} after pressing it', on() == v, on())
        check('keyboard: the whole belly check', ans(pg)['looked'] is True, str(ans(pg)['belly']))
        for q in FLAGS['A']:
            while q not in ans(pg)['asked']: key(cp(q if q in offered(pg) else next(v for v in offered(pg) if v not in OFF)))
        pg.wait_for_timeout(520); key('#cpPanel [data-cp="next"]')
        for t, place in (('cuff', 'arm'), ('spo2', 'hand'), ('thermo', 'head')): key(f'#cpTray [data-tool="{t}"]'); key(f'#cpPanel [data-cp="place"][data-v="{place}"]')
        key('#cpTray [data-tool="watch"]'); check('keyboard: a full set of vital signs', ans(pg)['vitals'] is True, str(ans(pg)['taken'])); exit_(pg)
        ph = b.new_context(viewport={'width': 390, 'height': 844}, has_touch=True, is_mobile=True); login_stub(ph); mock(ph); m = ph.new_page(); skip_onb(m, 'light'); set_mos(m); m.on('pageerror', lambda e: errs.append(str(e)))
        start(m, 'evaluation', 'B'); shot(m, 'phone_menu')
        wide = lambda: m.evaluate('()=>document.documentElement.scrollWidth<=innerWidth+1&&[...document.querySelectorAll("#cpPanel button,#cpPanel select,#cpTray button")].every(e=>{const r=e.getBoundingClientRect();return !r.width||(r.left>=-1&&r.right<=innerWidth+1)})')
        for view in ('privacy', 'test', 'examine', 'treat', 'note'):
            act(m, view)
            if view == 'examine': pick(m, 'lying'); settle(m); tap(m, 'll'); check('phone: tapping her belly works', ans(m)['belly'] == ['ll'], str(ans(m)['belly']))
            if view == 'test': pick(m, 'order'); m.click('#cpTray [data-tool="cup"]'); tap(m, 'hand'); check('phone: tap the test, then her hand', ans(m)['tested'] and 'Positive' in body(m))
            check(f'phone: {view} fits the width', wide()); shot(m, f'phone_{view}'); back(m)
        ph.close()

    check('no page errors', not errs, str(errs[:3]))
    b.close()
print('\nall gynecology checks passed' if not fails else f'\n{len(fails)} FAILED: {fails}')
sys.exit(1 if fails else 0)
