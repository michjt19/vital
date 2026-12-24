# gi_ui.py — 081-68W-0239 in the all-tasks test build, over a local web server (patient pictures are files the app fetches).
# Run via: bash ict-sim-engine/tests/check.sh gi_ui.py
import os, re, sys, json, functools, threading, http.server
from urllib.parse import urlparse
from urllib.request import url2pathname
sys.stdout.reconfigure(encoding='utf-8')
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(__file__))
from eng_common import URL, ARGS, login_stub, skip_onb, set_mos, ONBOARDED_ROWS, OUT_DIR

# Parts, so they can run side by side: scene = the 3D patient, the stethoscope and the IV, a / b / c = coached run of each patient, evalA-C = a correct
# Evaluation of each, early = B and C treated at once, misses = Evaluations that go wrong, edge = taps and items that must not count, app = pamphlet, keyboard, phone.
PARTS = sys.argv[1:] or ['scene', 'a', 'b', 'c', 'evalA', 'evalB', 'evalC', 'early', 'misses', 'edge', 'app']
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
def shot(pg, name): # pictures to look at, not checks: saved only when asked for, GI_SHOTS=1
    if os.environ.get('GI_SHOTS'): settle(pg); pg.screenshot(path=OUT_DIR + f'gi_{name}.png')

OFF = ('sunburn', 'lenses', 'teeth', 'knee'); ALL = ['howlong', 'pain', 'blood', 'dizzy', 'fever', 'meds', 'allergies']
P = { # the right visit for each patient, written out here so the test does not lean on the package's own answers
    'A': dict(proto='C-2', ask=ALL + ['job', 'salicylate'], flags=['count', 'recent', 'bowel'], give='bismuth', sig='h1', dispo='rtd', note=dict(complaint='diarrhea', dizzy='no', findings=['noblood', 'loose4', 'soft', 'sounds'])),
    'B': dict(proto='C-3', ask=ALL, flags=['start', 'appetite', 'injury', 'health', 'testes', 'chest'], give='refer', sig='', dispo='provider', note=dict(complaint='pain', dizzy='no', findings=['noblood', 'severe', 'moved', 'appetite', 'rlq', 'rebound', 'sounds', 'fever', 'fast'])),
    'C': dict(proto='C-1', ask=ALL, flags=['keep', 'first', 'neuro', 'history', 'chest'], give='fluids', sig='order', dispo='provider', note=dict(complaint='vomiting', dizzy='yes', findings=['noblood', 'nofluids', 'dry', 'soft', 'sounds', 'fast', 'lowbp'])),
}
WHERE = {'cuff': 'arm', 'spo2': 'hand', 'thermo': 'head', 'steth': 'belly', 'fluids': 'arm', **{t: 'head' for t in ('bismuth', 'loperamide', 'ibuprofen', 'bisacodyl')}}
STEPS = ['Ask about the complaint', 'Pick the protocol', 'Glove up', 'Check red flags and his belly', 'Take vital signs', 'Treat', 'Recheck', 'Decide where he goes', 'Write the note']

def open_task(pg, mode, task='gi-0239'):
    pg.goto(SITE + f'#task-{task}'); pg.wait_for_selector('#taskBody .launch', timeout=60000); pg.click(f'#taskBody [data-mode="{mode}"]'); pg.wait_for_selector('#cpPanel [data-cp="begin"]', timeout=60000)
def start(pg, mode, case):
    open_task(pg, mode)
    if mode == 'evaluation': # always a random patient, so steer the draw
        pg.evaluate(f'()=>{{window.__rnd=Math.random;Math.random=()=>{ {"A": 0.1, "B": 0.5, "C": 0.9}[case] }}}'); pg.click('#cpPanel [data-cp="begin"]'); pg.evaluate('()=>{Math.random=window.__rnd}')
    else: pg.select_option('#cpCase', case); pg.click('#cpPanel [data-cp="begin"]')
    pg.wait_for_function('()=>__ICT.casePlayer.scene.textured()', timeout=60000); settle(pg)
def pick(pg, kind, v): pg.click(f'#cpPanel [data-cp="pick"][data-kind="{kind}"][data-v="{v}"]')
def tick(pg, kind, v): pg.click(f'#cpPanel input[data-kind="{kind}"][value="{v}"]')
def choose(pg, kind, v): pg.select_option(f'#cpPanel select[data-kind="{kind}"]', v)
def ans(pg): return pg.evaluate('()=>__ICT.casePlayer.run.a')
def sc(pg, js): return pg.evaluate(f'()=>{{const s=__ICT.casePlayer.scene;return {js}}}')
def spot(pg, part): return sc(pg, f's.screenOf("{part}")')
def tap(pg, part): settle(pg); pg.mouse.click(*spot(pg, part))
def drag(pg, tool, part=None):
    settle(pg); b = pg.locator(f'#cpTray [data-tool="{tool}"]').bounding_box(); x, y = spot(pg, part or WHERE[tool])
    pg.mouse.move(b['x'] + b['width'] / 2, b['y'] + b['height'] / 2); pg.mouse.down(); pg.mouse.move(x, y, steps=6); pg.mouse.up()
def body(pg): return pg.inner_text('#cpPanel')
def h2(pg): return pg.inner_text('#cpPanel h2')
def fix(pg): return pg.inner_text('#cpPanel .cp-fix') if pg.locator('#cpPanel .cp-fix').count() else ''
def miss(pg): return pg.inner_text('#cpPanel .cp-miss') if pg.locator('#cpPanel .cp-miss').count() else ''
def locked(pg): return pg.locator('#cpPanel [data-cp="next"]').is_disabled()
def nxt(pg): pg.wait_for_timeout(520); pg.click('#cpPanel [data-cp="next"]'); settle(pg)
def last(pg): ev = pg.evaluate("()=>__ICT.store.events.filter(e=>e.type==='run.completed').pop()"); return ev.get('payload', ev)
def exit_(pg): pg.click('#cpPanel [data-cp="exit"]'); pg.locator('#cpPanel [data-cp="leave"]').count() and pg.click('#cpPanel [data-cp="leave"]')
def offered(pg): return pg.locator('#cpPanel .cp-asks [data-v]').evaluate_all('els => els.map(e => e.dataset.v)')
def ask(pg, *ids):
    if 'opener' in offered(pg): pick(pg, 'ask', 'opener')
    for q in ids:
        while q not in ans(pg)['asked']: pick(pg, 'ask', q if q in offered(pg) else next(v for v in offered(pg) if v not in OFF))
def vitals(pg):
    for t in ('cuff', 'spo2', 'thermo'): drag(pg, t)
    pg.click('#cpTray [data-tool="watch"]')
def exam(pg, skip=()):
    pick(pg, 'posture', 'lying'); settle(pg)
    for v in ('look', 'shape', 'bump'): v in skip or pick(pg, 'exam', v)
    'steth' in skip or drag(pg, 'steth')
    for v in ('ru', 'lu', 'rl', 'll'): v in skip or tap(pg, v)
def treat(pg, x):
    pick(pg, 'treatment', 'refer') if x['give'] == 'refer' else drag(pg, x['give'])
    if x['sig']: choose(pg, 'sig', x['sig'])
    if x['dispo'] == 'rtd': [tick(pg, 'relief', v) for v in ('clear', 'brat', 'wash', 'black')]
def recheck(pg, every='15'): vitals(pg); pick(pg, 'recheckAsk', 'now'); choose(pg, 'interval', every)
def dispo(pg, x):
    tick(pg, 'disposition', x['dispo'])
    if x['dispo'] == 'rtd': choose(pg, 'review', 'nco'); [tick(pg, 'returnIf', v) for v in ('week', 'worse', 'faint')]; choose(pg, 'activity', 'c2')
def note(pg, x, **other):
    n = {**x['note'], 'vitals': 'base', 'protocol': x['proto'], 'treatment': x['give'], 'disposition': x['dispo'], **other}
    for f, v in n.items():
        if isinstance(v, list): [pg.check(f'#cpPanel input[data-f="{f}"][value="{o}"]') for o in v]
        else: pg.select_option(f'#cpPanel select[data-f="{f}"]', v)
def full(pg): # every section of the panel says something, and nothing is missing its words
    return pg.evaluate('()=>[...document.querySelectorAll("#cpPanel .cp-part")].every(e=>{const l=e.querySelector(".cp-label")?.textContent||"";return e.textContent.replace(l,"").trim().length>0||e.querySelector("select,input,img")})') and 'undefined' not in body(pg)
def inside(pg): # nothing in the panel is cut off at its sides
    return pg.evaluate('()=>{const p=document.querySelector("#cpPanel").getBoundingClientRect();return [...document.querySelectorAll("#cpPanel .cp-part, #cpPanel button, #cpPanel li")].every(e=>{const r=e.getBoundingClientRect();return r.left>=p.left-1&&r.right<=p.right+1})}')
def newest(pg): # the newest finding: what it says, and whether it can be read without scrolling
    return pg.evaluate('()=>{const b=document.querySelector("#cpPanel .cp-body").getBoundingClientRect(),e=[...document.querySelectorAll("#cpPanel .cp-part")].find(x=>/what you find/i.test(x.querySelector(".cp-label")?.textContent||""))?.querySelector("li");if(!e)return null;const r=e.getBoundingClientRect();return {text:e.textContent,seen:r.top>=b.top-1&&r.bottom<=b.bottom+1}}')

def coached(pg, case):
    x, seen = P[case], []; start(pg, 'instructional', case)
    def step(name): seen.append(h2(pg)); check(f'{case}: {name}: opens at the top', pg.evaluate('()=>document.querySelector("#cpPanel .cp-body").scrollTop') == 0); check(f'{case}: {name}: how and why are shown, Next is locked, and it says what is left', locked(pg) and 'Why.' in body(pg) and 'Still to do:' in body(pg), body(pg)[:300]); check(f'{case}: {name}: no empty section', full(pg)); shot(pg, f'{case.lower()}_{len(seen):02d}')
    def done(name): check(f'{case}: {name}: done, it says what it means and Next opens', not locked(pg) and 'What this means.' in body(pg) and 'Still to do' not in body(pg), body(pg)[-300:]); check(f'{case}: {name}: nothing cut off', inside(pg)); shot(pg, f'{case.lower()}_{len(seen):02d}_done'); nxt(pg)
    step('questions'); ask(pg); off = next(v for v in offered(pg) if v in OFF); pick(pg, 'ask', off); check(f'{case}: an off-topic question is corrected', 'Incorrect' in fix(pg)); ask(pg, *x['ask']); done('questions')
    step('protocol'); choose(pg, 'protocol', 'C-7'); check(f'{case}: the wrong protocol is corrected with the right one', x['proto'] in fix(pg) and ans(pg)['protocol'] == ''); choose(pg, 'protocol', x['proto']); done('protocol')
    step('gloves'); pg.click('#cpTray [data-tool="gloves"]'); done('gloves')
    step('red flags'); tap(pg, 'belly'); check(f'{case}: tapping before he lies back says so', miss(pg) == 'Ask him to lie back first.' and ans(pg)['belly'] == [], miss(pg)); drag(pg, 'steth'); check(f'{case}: so does the stethoscope', miss(pg) == 'Ask him to lie back first.' and ans(pg)['exam'] == [], miss(pg))
    ask(pg, *x['flags']); pick(pg, 'posture', 'lying'); settle(pg); check(f'{case}: once he lies back the exam is what you see', pg.evaluate('()=>{const b=document.querySelector("#cpPanel .cp-body").getBoundingClientRect(),t=document.querySelector("#cpPanel .cp-top").getBoundingClientRect();return Math.abs(t.top-b.top)<3}'))
    drag(pg, 'steth', 'chest'); check(f'{case}: the stethoscope on his chest is corrected', 'does not go there' in fix(pg) and ans(pg)['exam'] == [], fix(pg)); drag(pg, 'steth'); check(f'{case}: on his belly it is heard at once', 'Bowel sounds' in newest(pg)['text'] and newest(pg)['seen'], str(newest(pg)))
    for v in ('look', 'shape', 'bump'): pick(pg, 'exam', v)
    for v in ('ru', 'lu', 'll', 'rl'): tap(pg, v); check(f'{case}: {v}: his answer can be read without scrolling', newest(pg)['seen'], str(newest(pg)))
    check(f'{case}: what the hand feels is shown', 'WHAT YOU FEEL' in body(pg).upper()); done('red flags'); check(f'{case}: he sits up again on the next step', not sc(pg, 's.lying'))
    step('vital signs'); drag(pg, 'cuff', 'head'); check(f'{case}: the cuff in the wrong place is corrected', 'does not go there' in fix(pg), fix(pg)); vitals(pg); done('vital signs')
    step('treat'); wrong = {'A': 'loperamide', 'B': 'ibuprofen', 'C': 'bismuth'}[case]; drag(pg, wrong); check(f'{case}: the wrong medicine is corrected and not given', 'Incorrect' in fix(pg) and ans(pg)['given'] == [], fix(pg))
    if case == 'B': drag(pg, 'fluids'); check('B: IV fluids are corrected gently', 'nothing yet shows he is dehydrated' in fix(pg) and ans(pg)['given'] == [], fix(pg))
    if case == 'C': pick(pg, 'treatment', 'refer'); check('C: holding treatment is corrected', 'dehydrated' in fix(pg) and ans(pg)['treatment'] == '', fix(pg))
    if x['sig']:
        drag(pg, x['give']); choose(pg, 'sig', 'fast'); check(f'{case}: the wrong directions are corrected', 'Incorrect' in fix(pg) and ans(pg)['sig'] == '', fix(pg)); check(f'{case}: the list is called directions', 'DIRECTIONS' in body(pg).upper() and 'HOW OFTEN' not in body(pg).upper()); choose(pg, 'sig', x['sig'])
        bad = {'A': 'aspirin', 'C': 'chug'}[case]; tick(pg, 'relief', bad); check(f'{case}: harmful advice is corrected', 'could make it worse' in fix(pg) and bad not in ans(pg)['relief'], fix(pg))
        if case == 'A': [tick(pg, 'relief', v) for v in ('clear', 'brat', 'wash', 'black')]
    else: pick(pg, 'treatment', 'refer')
    done('treat')
    step('recheck'); vitals(pg); pick(pg, 'recheckAsk', 'now'); check(f'{case}: still locked until it says how often', locked(pg) and 'how often' in body(pg)); choose(pg, 'interval', '60'); check(f'{case}: every hour is corrected', 'worse in that time' in fix(pg) and ans(pg)['interval'] == '', fix(pg)); choose(pg, 'interval', '5')
    check(f'{case}: every 5 minutes is allowed' + (', with a word on why 15 is enough' if case == 'A' else ', with nothing more to say'), not locked(pg) and ('every 15 minutes is enough' in body(pg)) == (case == 'A')); choose(pg, 'interval', '15'); done('recheck')
    step('disposition'); tick(pg, 'disposition', 'aem'); check(f'{case}: AEM Now is corrected with the reason for him', 'Incorrect' in fix(pg) and 'AEM' in fix(pg) and ans(pg)['disposition'] == '', fix(pg)); dispo(pg, x)
    if case == 'A': choose(pg, 'activity', 'gloves'); check('A: cooking with gloves on is corrected', 'whole unit' in fix(pg) and ans(pg)['activity'] == 'c2', fix(pg))
    done('disposition')
    step('note'); pg.click('#cpPanel [data-cp="note"]'); check(f'{case}: an empty note is corrected and stays open', 'Some fields are empty' in fix(pg)); note(pg, x, dizzy='none'); pg.click('#cpPanel [data-cp="note"]'); check(f'{case}: a wrong entry is named', 'dizzy when he stands' in fix(pg), fix(pg)); pg.select_option('#cpPanel [data-f="dizzy"]', x['note']['dizzy']); pg.click('#cpPanel [data-cp="note"]'); done('note')
    check(f'{case}: the steps run in the planned order', seen == STEPS, str(seen)); check(f'{case}: practice complete', h2(pg) == 'Practice complete'); shot(pg, f'{case.lower()}_end'); ev = last(pg)
    check(f'{case}: the run is recorded with its patient', ev['ict'] == 'gi-0239' and ev['info']['case'] == case, str(ev)[:200]); exit_(pg)

def act(pg, view): pg.click(f'#cpPanel [data-cp="open"][data-view="{view}"]'); settle(pg)
def back(pg): pg.click('#cpPanel [data-cp="menu"]'); settle(pg)
def finish(pg): pg.click('#cpPanel [data-cp="end"]'); pg.click('#cpPanel [data-cp="go"]'); ev = last(pg); return ev, {k for k, v in ev['measures'].items() if v != 'GO'}, sorted(e['code'] for e in ev['errorLog'])
def evaluate_(pg, case, order=None, **swap): # a whole Evaluation; swap = { action: what to do there instead, or None to leave it out }
    x = P[case]; start(pg, 'evaluation', case)
    do = dict(talk=lambda: ask(pg, *x['ask'], *x['flags']), protocol=lambda: choose(pg, 'protocol', x['proto']), examine=lambda: exam(pg), vitals=lambda: vitals(pg), treat=lambda: treat(pg, x), recheck=lambda: recheck(pg), disposition=lambda: dispo(pg, x), note=lambda: note(pg, x)); do.update(swap)
    pg.click('#cpTray [data-tool="gloves"]')
    for view in order or do:
        if do[view]: act(pg, view); check(f'{case} eval: {view}: no empty section', full(pg)); do[view](); check(f'{case} eval: {view}: no corrections shown', fix(pg) == ''); shot(pg, f'eval_{case}_{view}'); back(pg)

SITE = serve()
with sync_playwright() as p:
    b = p.chromium.launch(args=ARGS)
    ctx = b.new_context(viewport={'width': 1280, 'height': 800}); login_stub(ctx); mock(ctx)
    pg = ctx.new_page(); skip_onb(pg, 'light'); set_mos(pg); errs = []; pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' and ('WebGL' in m.text or 'THREE' in m.text) else None)

    if want('scene'):
        for case in 'ABC':
            start(pg, 'instructional', case)
            for part, item in (('arm', 'arm'), ('hand', 'hand'), ('head', 'head')): got = sc(pg, f's.pick(...s.screenOf("{part}"))?.part'); check(f'{case}: seated, the {part} is where its item goes', got == item, str(got))
            sc(pg, "(s.posture('lying'),__ICT.R.flyTo('site'),0)"); settle(pg)
            for a in ('ru', 'lu', 'rl', 'll'): got = sc(pg, f's.pick(...s.screenOf("{a}"))?.area'); check(f'{case}: lying back, {a} can be tapped', got == a, str(got))
            exit_(pg)
        # The IV: on the arm it was put on, still there when he lies back and sits up, and never moved to the other arm.
        start(pg, 'evaluation', 'C'); act(pg, 'treat'); hand = sc(pg, "s.pick(...s.screenOf('hand')).side"); check('no IV before fluids are given', sc(pg, 's.ivArm') == ''); drag(pg, 'fluids', 'hand'); settle(pg); check('IV fluids go in the arm they were put on', sc(pg, 's.ivArm') == hand == 'l', sc(pg, 's.ivArm')); shot(pg, 'iv_seated')
        back(pg); act(pg, 'examine'); pick(pg, 'posture', 'lying'); settle(pg); shot(pg, 'iv_lying'); line = lambda: pg.evaluate("()=>{let n=0;__ICT.R.scene.traverse(o=>{if(o.isMesh&&o.geometry.type==='TubeGeometry'){let v=true;for(let q=o;q;q=q.parent)v=v&&q.visible;if(v)n++}});return n}")
        check('the line is there while he lies back', line() == 1, str(line())); drag(pg, 'steth'); settle(pg); check('and so is the stethoscope once it is on him', line() == 2, str(line())); pick(pg, 'posture', 'sitting'); settle(pg); check('sitting up, only the line stays', line() == 1 and sc(pg, 's.ivArm') == 'l', str(line()))
        exit_(pg); n = lambda: pg.evaluate('()=>__ICT.R.renderer.info.memory.geometries')
        def round_(): start(pg, 'evaluation', 'C'); act(pg, 'treat'); drag(pg, 'fluids'); back(pg); act(pg, 'examine'); pick(pg, 'posture', 'lying'); settle(pg); drag(pg, 'steth'); settle(pg)
        round_(); n0 = n()
        for _ in range(2): exit_(pg); round_()
        check('opening and closing it leaves nothing behind', n() - n0 <= 2, f'{n0} → {n()}'); exit_(pg)

    for c in 'abc':
        if want(c): coached(pg, c.upper())

    for c in 'ABC':
        if want(f'eval{c}'):
            evaluate_(pg, c); names = pg.locator('#cpPanel [data-cp="open"]').evaluate_all('els => els.map(e => e.textContent)')
            check(f'{c}: eight actions in alphabetical order and no hints', len(names) == 8 and names == sorted(names) and pg.locator('#cpPanel .cp-stepn, #cpPanel .cp-rail, #cpPanel .cp-how, #cpPanel .cp-why, #cpPanel .cp-left').count() == 0, str(names))
            ev, bad, codes = finish(pg); shot(pg, f'eval_{c}'); check(f'{c}: a correct Evaluation is GO with nothing noted', ev['go'] and not bad and not codes and ev['info']['case'] == c, f'{bad} {codes}')
            check(f'{c}: the results show the learner’s order beside the correct one', 'Correct order.' in body(pg) and pg.locator('#cpPanel .cp-order li').count() == 10 and pg.locator('#cpPanel .cp-order .bad').count() == 0, str(pg.locator('#cpPanel .cp-order li').count()))
            check(f'{c}: one Evaluation GO checks the task off', pg.evaluate("()=>__ICT.store.events.some(e=>e.type==='ict.completed'&&JSON.stringify(e).includes('gi-0239'))")); exit_(pg)

    if want('early'): # the danger is known from two questions: treat and send for the provider at once, then finish the exam (D27)
        for c, sign in (('B', 'pain'), ('C', 'dizzy')):
            x = P[c]; start(pg, 'evaluation', c); pg.click('#cpTray [data-tool="gloves"]')
            for view, fn in (('talk', lambda: ask(pg, sign)), ('protocol', lambda: choose(pg, 'protocol', x['proto'])), ('treat', lambda: treat(pg, x)), ('disposition', lambda: dispo(pg, x)), ('talk', lambda: ask(pg, *x['ask'], *x['flags'])), ('examine', lambda: exam(pg)), ('vitals', lambda: vitals(pg)), ('recheck', lambda: recheck(pg, '5')), ('note', lambda: note(pg, x))): act(pg, view); fn(); back(pg)
            ev, bad, codes = finish(pg); check(f'{c}: treated and referred as soon as the danger is known: GO, nothing noted', ev['go'] and not codes, f'{bad} {codes}'); exit_(pg)

    if want('misses'):
        # A: loperamide on top, sent back to cook, no stethoscope.
        x = P['A']
        def more(): treat(pg, x); drag(pg, 'loperamide')
        def cook(): dispo(pg, x); choose(pg, 'activity', 'none')
        evaluate_(pg, 'A', examine=lambda: exam(pg, skip=('steth',)), treat=more, disposition=cook, note=lambda: note(pg, x, treatment='loperamide', findings=['noblood', 'loose4', 'soft'])) # an honest note: no bowel sounds, because nobody listened
        ev, bad, codes = finish(pg); shot(pg, 'eval_A_misses'); check('A: each miss fails its own measure and no other', bad == {'M1', 'M2', 'M3'} and codes == ['GI_BELLY_NOT_CHECKED', 'GI_RTD', 'GI_TREATMENT'], f'{bad} {codes}'); check('A: the results say what was left out', 'you did not listen to his belly' in body(pg), body(pg)[:900]); exit_(pg)
        # A sent to the provider instead of self-care: allowed, so noted and still GO (D33).
        evaluate_(pg, 'A', disposition=lambda: tick(pg, 'disposition', 'provider'), note=lambda: note(pg, x, disposition='provider'))
        ev, bad, codes = finish(pg); shot(pg, 'eval_A_higher'); check('A: sent higher is noted and he is still GO', ev['go'] and codes == ['GI_SENT_HIGHER'] and 'always send a patient higher' in body(pg), f'{bad} {codes}'); exit_(pg)
        # B: IV fluids started, then held. Noted once, still GO.
        x = P['B']
        def iv(): drag(pg, 'fluids'); pick(pg, 'treatment', 'refer')
        evaluate_(pg, 'B', treat=iv); ev, bad, codes = finish(pg); check('B: IV fluids are noted and he is still GO', ev['go'] and codes == ['GI_IV_NOTED'], f'{bad} {codes}'); exit_(pg)
        # C: held instead of fluids, sent to the AEM, and he gets worse.
        x = P['C']
        def worse(): recheck(pg); check('C: with no fluids he is worse on the recheck', 'BP 94/56' in body(pg) and 'pass out' in body(pg), body(pg)[-600:])
        evaluate_(pg, 'C', treat=lambda: pick(pg, 'treatment', 'refer'), recheck=worse, disposition=lambda: tick(pg, 'disposition', 'aem'), note=lambda: note(pg, x, treatment='refer', disposition='aem'))
        ev, bad, codes = finish(pg); shot(pg, 'eval_C_misses'); check('C: no fluids and the wrong place to send him', bad == {'M2', 'M3'} and codes == ['GI_DISPOSITION', 'GI_TREATMENT'], f'{bad} {codes}'); exit_(pg)

    if want('edge'):
        start(pg, 'evaluation', 'C'); drag(pg, 'steth'); check('the stethoscope outside the exam records nothing, and says which screen', ans(pg)['exam'] == [] and 'Examine the patient' in miss(pg), miss(pg)); drag(pg, 'fluids'); check('IV fluids outside treatment record nothing', ans(pg)['given'] == [] and 'Give treatment' in miss(pg), miss(pg))
        act(pg, 'examine'); check('seated, only the look is offered', pg.locator('#cpPanel [data-kind="exam"]').evaluate_all('e=>e.map(x=>x.dataset.v)') == ['look'] and pg.locator('#cpPanel [data-kind="belly"]').count() == 0); pick(pg, 'posture', 'lying'); settle(pg); check('Evaluation never says to listen', 'stethoscope' not in body(pg).lower(), body(pg)); tap(pg, 'chest'); check('a tap off his belly says where to tap', miss(pg) == 'Tap one of the four areas of his belly.' and ans(pg)['belly'] == [], miss(pg))
        back(pg); check('leaving the exam sits him up', not sc(pg, 's.lying')); act(pg, 'vitals'); vitals(pg); back(pg); act(pg, 'recheck'); vitals(pg); pick(pg, 'recheckAsk', 'now'); check('C: before the fluids his recheck is worse', 'BP 94/56' in body(pg) and 'pass out' in body(pg), body(pg)[-600:]); back(pg)
        act(pg, 'treat'); drag(pg, 'fluids'); back(pg); act(pg, 'recheck'); check('C: once the fluids run the recheck starts over, and says why', 'after your last check' in body(pg) and ans(pg)['retaken'] == [] and not ans(pg)['rechecked'], body(pg)[:400]); recheck(pg); check('C: and he is a little better', 'BP 100/60' in body(pg) and 'A little better' in body(pg), body(pg)[-600:]); exit_(pg)
        open_task(pg, 'instructional', 'gyn-0165'); pg.select_option('#cpCase', 'A'); pg.click('#cpPanel [data-cp="begin"]'); pg.wait_for_selector('#cpTray [data-tool]'); pg.evaluate("()=>{const r=__ICT.casePlayer.run;r.step=5}"); pg.click('#cpTray [data-tool="gloves"]'); settle(pg); tap(pg, 'belly'); check('the gynecological task keeps its own words', miss(pg) == 'Ask her to lie back first.', miss(pg)); check('and has no IV', sc(pg, 's.ivArm') == ''); exit_(pg)

    if want('app'):
        start(pg, 'instructional', 'A'); pg.click('#cpAlgo'); check('the pamphlet opens at its list of seven protocols', pg.locator('#algoList [data-algo-v]').count() == 7)
        for v, (one, two) in {f'C-{i}': (49 + 2 * i, 50 + 2 * i) for i in range(1, 8)}.items():
            pg.select_option('#algoPick', v)
            for tab, n in (('algorithm', two), ('instructions', one)): pg.click(f'#algoDlg [data-algo="{tab}"]'); pg.wait_for_function('()=>{const i=document.querySelector("#algoImg");return !i.hidden&&i.naturalWidth>1000}', timeout=20000); check(f'{v} {tab}: page {n}', pg.inner_text('#algoSrc').endswith(f'page {n}')); check(f'{v} {tab}: ' + ('the note is shown' if v in ('C-2', 'C-7') else 'no note'), bool(pg.inner_text('#algoNote')) == (v in ('C-2', 'C-7')))
        shot(pg, 'pages_c7'); pg.keyboard.press('Escape'); exit_(pg)
        # keyboard only
        def key(sel): pg.focus(sel); pg.keyboard.press('Enter'); settle(pg)
        cp = lambda kind, v: f'#cpPanel [data-kind="{kind}"][data-v="{v}"]'
        start(pg, 'evaluation', 'C'); key('#cpTray [data-tool="gloves"]'); key('#cpPanel [data-view="examine"]'); key(cp('posture', 'lying')); [key(cp('exam', v)) for v in ('look', 'shape', 'bump')]; [key(cp('belly', v)) for v in ('ru', 'lu', 'rl', 'll')]
        key('#cpTray [data-tool="steth"]'); shot(pg, 'keyboard_place'); key('[data-cp="place"][data-v="belly"]'); check('keyboard: the whole exam', sorted(ans(pg)['exam']) == ['bump', 'look', 'shape', 'steth'] and ans(pg)['looked'], str(ans(pg)['exam'])); key('#cpPanel [data-cp="menu"]')
        key('#cpPanel [data-view="treat"]'); key('#cpTray [data-tool="fluids"]'); check('keyboard: the IV is offered "the arm"', pg.inner_text('[data-cp="place"][data-v="arm"]') == 'The arm', pg.inner_text('[data-cp="place"][data-v="arm"]')); key('[data-cp="place"][data-v="arm"]'); check('keyboard: IV fluids reach his arm', ans(pg)['given'] == ['fluids'] and sc(pg, 's.ivArm') == 'l', str(ans(pg)['given'])); exit_(pg)
        ph = b.new_context(viewport={'width': 390, 'height': 844}, has_touch=True, is_mobile=True); login_stub(ph); mock(ph); m = ph.new_page(); skip_onb(m, 'light'); set_mos(m); m.on('pageerror', lambda e: errs.append(str(e)))
        start(m, 'evaluation', 'A'); wide = lambda: m.evaluate('()=>document.documentElement.scrollWidth<=innerWidth+1&&[...document.querySelectorAll("#cpPanel button,#cpPanel select")].every(e=>{const r=e.getBoundingClientRect();return !r.width||(r.left>=-1&&r.right<=innerWidth+1)})')
        for view in ('talk', 'examine', 'treat', 'recheck', 'disposition', 'note'):
            act(m, view)
            if view == 'examine': pick(m, 'posture', 'lying'); settle(m); tap(m, 'rl'); check('phone: pressing an area works', ans(m)['belly'] == ['rl'], str(ans(m)['belly']))
            check(f'phone: {view} fits the width', wide()); shot(m, f'phone_{view}'); back(m)
        ph.close()

    check('no page errors', not errs, str(errs)[:600]); b.close()
print(f"\n{'FAILED: ' + str(len(fails)) if fails else 'gi_ui: all passed'}"); [print('  ' + f) for f in fails]
sys.exit(1 if fails else 0)
