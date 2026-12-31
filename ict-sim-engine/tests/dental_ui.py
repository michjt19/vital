# dental_ui.py — 081-68W-0168 in the all-tasks test build, over a local web server (patients and pamphlet pages are files the app fetches).
# Run via: bash ict-sim-engine/tests/check.sh dental_ui.py
import os, sys, functools, threading, http.server
from urllib.parse import urlparse
from urllib.request import url2pathname
sys.stdout.reconfigure(encoding='utf-8')
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(__file__))
from eng_common import URL, ARGS, login_stub, skip_onb, set_mos, ONBOARDED_ROWS, OUT_DIR, graded

# Parts, so they can run side by side: scene = the 3D patients on their own, a / b / c = coached run of each patient, evalA-C = a correct
# Evaluation of each, misses = Evaluations that go wrong, edge = things that must not count or cannot be done yet, app = dental card, keyboard, phone.
PARTS = sys.argv[1:] or ['scene', 'a', 'b', 'c', 'evalA', 'evalB', 'evalC', 'misses', 'edge', 'app']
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
def settle(pg):
    pg.wait_for_function('()=>!__ICT.R.tweening && !__ICT.casePlayer.scene?.moving', timeout=60000)
    pg.evaluate('()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(r))))')
def shot(pg, name): # pictures to look at, not checks: saved only when asked for, DENTAL_SHOTS=1
    if os.environ.get('DENTAL_SHOTS'): settle(pg); pg.screenshot(path=OUT_DIR + f'dental_{name}.png')

OFF = ('knee', 'sleep', 'vision', 'boots'); FILL = ['clean', 'irrigate', 'gauze', 'dry', 'mix', 'filling', 'smooth', 'bite']; BASIC = ['when', 'pain', 'fever', 'meds', 'allergies', 'nsaid', 'liver']
P = { # the right visit for each patient, written out here so the test does not lean on the package's own answers
    'A': dict(bleeds=False, ask=BASIC + ['chest'], problem=['filling'], give=['ibuprofen'], did=['ibuprofen', 'filling'], evac='routine', skip=['Look after the tooth'], note=dict(complaint='lost', when='h2', findings=['hole', 'noswell'])),
    'B': dict(bleeds=False, ask=BASIC, problem=['wisdom'], give=['acetaminophen', 'antibiotic'], did=['acetaminophen', 'antibiotic'], evac='now', skip=['Place a temporary filling', 'Look after the tooth'], note=dict(complaint='toothache', when='d3', findings=['flap', 'swell', 'fever'])),
    'C': dict(bleeds=True, ask=[q for q in BASIC if q != 'fever'] + ['passed'], problem=['broken', 'avulsed'], give=['acetaminophen'], did=['gauze', 'acetaminophen'], evac='now', skip=['Place a temporary filling'], note=dict(complaint='hit', when='m20', findings=['socket', 'step', 'jawpain'], tooth='milk')),
}
WHERE = {'cuff': 'arm', 'spo2': 'hand', 'thermo': 'head', **{t: 'mouth' for t in ('gauze', 'antibiotic', 'filling', 'ibuprofen', 'irrigate', 'cold', 'acetaminophen')}}
STEPS = ['Check the airway and bleeding', 'Take vital signs', 'Ask what happened', 'Examine the mouth and jaw', 'Name the problem', 'Treat the pain and infection', 'Place a temporary filling', 'Look after the tooth', 'Decide where he goes', 'Recheck the patient', 'Write the note']

def open_task(pg, mode, task='dental-0168'):
    pg.goto(SITE + f'#task-{task}'); pg.wait_for_selector('#taskBody .launch', timeout=60000); pg.click(f'#taskBody [data-mode="{mode}"]'); pg.wait_for_selector('#cpPanel [data-cp="begin"]', timeout=60000)
def start(pg, mode, case, glide=False):
    open_task(pg, mode)
    if not glide: pg.evaluate('()=>{const R=__ICT.R;if(!R.slow){R.slow=R.flyTo;R.flyTo=(n,s)=>R.slow(n,s,true)}}') # the camera jumps instead of gliding: display only
    if mode == 'evaluation': # always a random patient, so steer the draw
        pg.evaluate(f'()=>{{window.__rnd=Math.random;Math.random=()=>{ {"A": 0.1, "B": 0.5, "C": 0.9}[case] }}}'); pg.click('#cpPanel [data-cp="begin"]'); pg.evaluate('()=>{Math.random=window.__rnd}')
    else: pg.select_option('#cpCase', case); pg.click('#cpPanel [data-cp="begin"]')
    pg.wait_for_function('()=>__ICT.casePlayer.scene.textured()', timeout=60000); settle(pg)
def pick(pg, kind, v): pg.click(f'#cpPanel [data-cp="pick"][data-kind="{kind}"][data-v="{v}"]')
def tick(pg, kind, v): pg.click(f'#cpPanel input[data-kind="{kind}"][value="{v}"]')
def choose(pg, kind, v): pg.select_option(f'#cpPanel select[data-kind="{kind}"]', v)
def ans(pg): return pg.evaluate('()=>__ICT.casePlayer.run.a')
def spot(pg, part): return pg.evaluate(f'()=>__ICT.casePlayer.scene.screenOf("{part}")')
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
def airway(pg, x, sit=True):
    for v in ('voice', 'breath', 'blood', 'neck'): pick(pg, 'airway', v)
    if x['bleeds']: drag(pg, 'gauze')
    if x['bleeds'] and sit: tick(pg, 'position', 'lean')
def examine(pg): tap(pg, 'mouth'); pick(pg, 'exam', 'bite'); pick(pg, 'exam', 'jaw')
def treat(pg, x):
    for m in x['give']: drag(pg, m)
    choose(pg, 'sig', 'prn6')
    if 'antibiotic' in x['give']: choose(pg, 'absig', 'q8')
def fill(pg):
    for v in FILL: drag(pg, v) if v in ('irrigate', 'gauze', 'filling') else pick(pg, 'fill', v)
    tick(pg, 'aftercare', 'soft'); tick(pg, 'aftercare', 'temp')
def tooth(pg): tick(pg, 'hold', 'crown'); tick(pg, 'store', 'milk')
def evac(pg, x):
    tick(pg, 'evac', x['evac']); [tick(pg, 'escort', 'medic')] if x['evac'] == 'now' else [choose(pg, 'review', 'nco'), *[tick(pg, 'returnIf', v) for v in ('worse', 'swell')]]
def recheck(pg): vitals(pg); pick(pg, 'recheckAsk', 'now')
def note(pg, x, **other):
    n = {**x['note'], 'vitals': 'base', 'problem': x['problem'], 'given': x['did'], 'evac': x['evac'], **other}
    for f, v in n.items():
        if isinstance(v, list): [pg.check(f'#cpPanel input[data-f="{f}"][value="{o}"]') for o in v]
        else: pg.select_option(f'#cpPanel select[data-f="{f}"]', v)
def full(pg): # every section of the panel says something, and nothing is missing its words
    return pg.evaluate('()=>[...document.querySelectorAll("#cpPanel .cp-part")].every(e=>{const l=e.querySelector(".cp-label")?.textContent||"";return e.textContent.replace(l,"").trim().length>0||e.querySelector("select,input,img")})') and 'undefined' not in body(pg)
def inside(pg): # nothing in the panel is cut off at its sides
    return pg.evaluate('()=>{const p=document.querySelector("#cpPanel").getBoundingClientRect();return [...document.querySelectorAll("#cpPanel .cp-part, #cpPanel button, #cpPanel li")].every(e=>{const r=e.getBoundingClientRect();return r.left>=p.left-1&&r.right<=p.right+1})}')
def opened(pg): return pg.evaluate('()=>__ICT.casePlayer.scene.opened')

def coached(pg, case):
    x, seen = P[case], []; start(pg, 'instructional', case)
    def step(name): seen.append(h2(pg)); check(f'{case}: {name}: opens at the top', pg.evaluate('()=>document.querySelector("#cpPanel .cp-body").scrollTop') == 0); check(f'{case}: {name}: how and why are shown, Next is locked, and it says what is left', locked(pg) and 'Why.' in body(pg) and 'Still to do:' in body(pg) and pg.locator('#cpPanel .cp-how').count() == 1, body(pg)[:300]); check(f'{case}: {name}: no empty section, nothing cut off', full(pg) and inside(pg)); shot(pg, f'{case.lower()}_{len(seen):02d}')
    def done(name): check(f'{case}: {name}: done, it says what it means and Next opens', not locked(pg) and 'What this means.' in body(pg) and 'Still to do' not in body(pg), body(pg)[-300:]); check(f'{case}: {name}: still nothing cut off', inside(pg)); shot(pg, f'{case.lower()}_{len(seen):02d}_done'); nxt(pg)
    step('airway'); pg.click('#cpTray [data-tool="gloves"]'); check(f'{case}: gloves and eye protection are on', 'Gloves and eye protection are on.' in body(pg)); airway(pg, x, sit=False)
    if x['bleeds']: check('C: still locked until he sits right', locked(pg)); tick(pg, 'position', 'tilt'); check('C: tipping his head back is corrected', 'run down his throat' in fix(pg) and ans(pg)['position'] == '', fix(pg)); tick(pg, 'position', 'lean')
    else: drag(pg, 'gauze'); check(f'{case}: gauze with no bleeding is corrected', 'not bleeding' in fix(pg) and 'gauze' not in ans(pg)['airway'], fix(pg))
    done('airway')
    step('vital signs'); drag(pg, 'cuff', 'head'); check(f'{case}: the cuff in the wrong place is corrected', 'does not go there' in fix(pg), fix(pg)); vitals(pg); done('vital signs')
    step('questions'); ask(pg); off = next(v for v in offered(pg) if v in OFF); pick(pg, 'ask', off); check(f'{case}: an off-topic question is corrected', 'Incorrect' in fix(pg)); ask(pg, *x['ask']); done('questions')
    step('examine'); check(f'{case}: his mouth is shut until you ask', opened(pg) < (0.31 if x['bleeds'] else 0.01), str(opened(pg))); tap(pg, 'mouth'); settle(pg); check(f'{case}: tapping his mouth opens it', ans(pg)['exam'] == ['open'] and opened(pg) > 0.6, str(ans(pg)['exam']) + str(opened(pg))); shot(pg, f'{case.lower()}_mouth'); pick(pg, 'exam', 'bite'); pick(pg, 'exam', 'jaw'); done('examine')
    step('identify'); check(f'{case}: the problem can be seen while it is named', opened(pg) > 0.6, str(opened(pg))); tick(pg, 'problem', 'dislocated'); check(f'{case}: a wrong problem is corrected with its sign', 'stuck open' in fix(pg) and ans(pg)['problem'] == [], fix(pg)); [tick(pg, 'problem', v) for v in x['problem']]; done('identify')
    step('treat'); wrong = {'A': 'antibiotic', 'B': 'ibuprofen', 'C': 'ibuprofen'}[case]; drag(pg, wrong); check(f'{case}: the wrong medicine is corrected and not given', 'Incorrect' in fix(pg) and ans(pg)['given'] == [], fix(pg))
    for m in x['give']: drag(pg, m)
    choose(pg, 'sig', 'q4h4'); check(f'{case}: the wrong directions are corrected', 'dental card' in fix(pg) and ans(pg)['sig'] == '', fix(pg)); choose(pg, 'sig', 'prn6')
    if case == 'B': check('B: still locked until the antibiotic has directions', locked(pg)); choose(pg, 'absig', 'q8')
    done('treat')
    if case == 'A': step('filling'); drag(pg, 'filling'); check('A: filling a dirty tooth is corrected', 'Clean out loose bits first' in fix(pg) and ans(pg)['fill'] == [], fix(pg)); fill(pg); shot(pg, 'a_filled'); done('filling')
    if case == 'C': step('tooth'); tick(pg, 'store', 'socket'); check('C: putting the tooth back is corrected', 'risk of infection' in fix(pg) and ans(pg)['store'] == '' and not ans(pg)['replanted'], fix(pg)); tooth(pg); done('tooth')
    step('evacuate'); check(f'{case}: he shuts his mouth when you have finished in it', opened(pg) < (0.31 if x['bleeds'] else 0.01), str(opened(pg))); tick(pg, 'evac', 'none'); check(f'{case}: sending him back is corrected', 'Incorrect' in fix(pg) and ans(pg)['evac'] == '', fix(pg))
    if case == 'A': tick(pg, 'evac', 'routine'); choose(pg, 'review', 'none'); check('A: skipping the review is corrected', 'ADTMC' in fix(pg) and ans(pg)['review'] == '', fix(pg))
    evac(pg, x); done('evacuate')
    step('recheck'); recheck(pg); done('recheck')
    step('note'); pg.click('#cpPanel [data-cp="note"]'); check(f'{case}: an empty note is corrected and stays open', 'Some fields are empty' in fix(pg)); note(pg, x, when='none'); pg.click('#cpPanel [data-cp="note"]'); check(f'{case}: a wrong entry is named', 'when it started' in fix(pg), fix(pg)); pg.select_option('#cpPanel [data-f="when"]', x['note']['when']); pg.click('#cpPanel [data-cp="note"]'); done('note')
    check(f'{case}: the steps run in the planned order', seen == [s for s in STEPS if s not in x['skip']], str(seen)); check(f'{case}: practice complete', h2(pg) == 'Practice complete'); shot(pg, f'{case.lower()}_end'); ev = last(pg)
    check(f'{case}: the run is recorded with its patient', ev['ict'] == 'dental-0168' and ev['info']['case'] == case, str(ev)[:200]); exit_(pg)

def act(pg, view): pg.click(f'#cpPanel [data-cp="open"][data-view="{view}"]'); settle(pg)
def back(pg): pg.click('#cpPanel [data-cp="menu"]'); settle(pg)
def finish(pg): pg.click('#cpPanel [data-cp="end"]'); graded(pg); ev = last(pg); return ev, {k for k, v in ev['measures'].items() if v != 'GO'}, sorted(e['code'] for e in ev['errorLog'])
def evaluate_(pg, case, gloves=True, **swap): # a whole Evaluation; swap = { action: what to do there instead, or None to leave it out }
    x = P[case]; start(pg, 'evaluation', case)
    do = dict(airway=lambda: airway(pg, x), vitals=lambda: vitals(pg), talk=lambda: ask(pg, *x['ask']), examine=lambda: examine(pg), identify=lambda: [tick(pg, 'problem', v) for v in x['problem']], treat=lambda: treat(pg, x),
              filling=(lambda: fill(pg)) if case == 'A' else None, tooth=(lambda: tooth(pg)) if case == 'C' else None, evac=lambda: evac(pg, x), recheck=lambda: recheck(pg), note=lambda: note(pg, x)); do.update(swap)
    if gloves: pg.click('#cpTray [data-tool="gloves"]')
    for view, fn in do.items():
        if fn: act(pg, view); check(f'{case} eval: {view}: no empty section', full(pg)); fn(); check(f'{case} eval: {view}: no corrections shown', fix(pg) == ''); shot(pg, f'eval_{case}_{view}'); back(pg)

SITE = serve()
with sync_playwright() as p:
    b = p.chromium.launch(args=ARGS)
    ctx = b.new_context(viewport={'width': 1280, 'height': 800}); login_stub(ctx); mock(ctx)
    pg = ctx.new_page(); skip_onb(pg, 'light'); set_mos(pg); errs = []; pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' and ('WebGL' in m.text or 'THREE' in m.text) else None)
    s = lambda js: pg.evaluate(f'()=>{{const s=__ICT.casePlayer.scene;return {js}}}')

    if want('scene'):
        for case in 'ABC':
            start(pg, 'instructional', case, glide=True); pg.evaluate("()=>__ICT.R.flyTo('full',null,true)"); settle(pg)
            for part in ('arm', 'hand', 'head', 'mouth'): got = s(f's.pick(...s.screenOf("{part}"))?.part'); check(f'{case}: the {part} is where its item goes', got == part, str(got))
            s('s.mouth({open:true})'); settle(pg); wide = s('s.opened'); check(f'{case}: his mouth opens ' + ('wide' if case == 'A' else 'partway'), wide > 0.95 if case == 'A' else 0.5 < wide < 0.7, str(wide)); settle(pg); check(f'{case}: and can still be tapped', s('s.pick(...s.screenOf("mouth"))?.part') == 'mouth')
            y0 = s('s.at("head")[1]'); at0 = s('s.spot("mouth")[2]'); s('s.mouth({open:true,lean:"lean"})'); check(f'{case}: leaning forward moves the mouth with him', s('s.spot("mouth")[2]') != at0 or s('s.spot("mouth")[1]') < y0, ''); [(s(f's.mouth({{lean:"{how}"}})'), settle(pg), check(f'{case}: his forehead can still be reached ({how})', s('s.pick(...s.screenOf("head"))?.part') == 'head')) for how in ('lean', 'tilt')]; s('s.mouth({})'); check(f'{case}: and shuts again', pg.wait_for_function('()=>__ICT.casePlayer.scene.opened===0', timeout=10000) is not None); exit_(pg)
        n = lambda: pg.evaluate('()=>__ICT.R.renderer.info.memory.geometries'); start(pg, 'instructional', 'C'); settle(pg); n0 = n()
        for _ in range(3): exit_(pg); start(pg, 'instructional', 'C'); settle(pg)
        check('opening and closing it three times leaves nothing behind', n() - n0 <= 2, f'{n0} → {n()}'); exit_(pg)

    for c in 'abc':
        if want(c): coached(pg, c.upper())

    for c in 'ABC':
        if want(f'eval{c}'):
            evaluate_(pg, c); names = pg.locator('#cpPanel [data-cp="open"]').evaluate_all('els => els.map(e => e.textContent)')
            check(f'{c}: eleven actions in alphabetical order and no hints', len(names) == 11 and names == sorted(names) and pg.locator('#cpPanel .cp-stepn, #cpPanel .cp-rail, #cpPanel .cp-how, #cpPanel .cp-why, #cpPanel .cp-left').count() == 0, str(names))
            ev, bad, codes = finish(pg); shot(pg, f'eval_{c}'); check(f'{c}: a correct Evaluation is GO with nothing noted', ev['go'] and not bad and not codes and ev['info']['case'] == c, f'{bad} {codes}')
            check(f'{c}: the results show the learner’s order beside the correct one', 'Correct order.' in body(pg) and pg.locator('#cpPanel .cp-order li').count() >= 11 and pg.locator('#cpPanel .cp-order .bad').count() == 0, str(pg.locator('#cpPanel .cp-order li').count()))
            check(f'{c}: one Evaluation GO checks the task off', pg.evaluate("()=>__ICT.store.events.some(e=>e.type==='ict.completed'&&JSON.stringify(e).includes('dental-0168'))")); exit_(pg)

    if want('misses'):
        # A: antibiotic given, tooth filled without drying it, evacuated now (noted).
        x = P['A']
        def wet():
            for v in ('clean', 'irrigate', 'filling'): drag(pg, v) if v != 'clean' else pick(pg, 'fill', v)
        evaluate_(pg, 'A', treat=lambda: (drag(pg, 'ibuprofen'), drag(pg, 'antibiotic'), choose(pg, 'sig', 'prn6')), filling=wet, evac=lambda: tick(pg, 'evac', 'now'), note=lambda: note(pg, x, given=['ibuprofen', 'antibiotic', 'filling'], evac='now'))
        ev, bad, codes = finish(pg); shot(pg, 'eval_A_misses'); check('A: an antibiotic and a wet tooth fail their own measures; sending him now is only noted', bad == {'M3', 'M4'} and codes == ['DENT_EVAC_NOTED', 'DENT_FILL_STEPS', 'DENT_MEDICINE'], f'{bad} {codes}'); exit_(pg)
        # C: the tooth is put back, the bleeding is never controlled, and he gets worse.
        x = P['C']
        def dry(): [pick(pg, 'airway', v) for v in ('voice', 'breath', 'blood', 'neck')]; tick(pg, 'position', 'lean')
        def worse(): recheck(pg); check('C: still bleeding, he is worse on the recheck', 'BP 112/70' in body(pg) and 'gurgles' in body(pg), body(pg)[-500:])
        evaluate_(pg, 'C', airway=dry, tooth=lambda: (tick(pg, 'hold', 'crown'), tick(pg, 'store', 'socket'), tick(pg, 'store', 'milk')), recheck=worse, note=lambda: note(pg, x, given=['acetaminophen'], tooth='socket'))
        ev, bad, codes = finish(pg); shot(pg, 'eval_C_misses'); check('C: each miss fails its own measure and no other', bad == {'M1', 'M5'} and codes == ['DENT_BLEEDING', 'DENT_REPLANT'], f'{bad} {codes}'); exit_(pg)

    if want('edge'):
        start(pg, 'evaluation', 'C', glide=True)
        drag(pg, 'filling'); check('an item outside its screen records nothing, and says which screen', ans(pg)['fill'] == [] and 'Place a temporary filling' in miss(pg), miss(pg))
        drag(pg, 'gauze'); check('gauze outside its screens records nothing', ans(pg)['given'] == [] and ans(pg)['airway'] == [] and 'Choose' in miss(pg), miss(pg))
        act(pg, 'filling'); back(pg); act(pg, 'tooth'); back(pg); check('looking at a screen records nothing', ans(pg)['fill'] == [] and ans(pg)['store'] == '')
        act(pg, 'airway'); [pick(pg, 'airway', v) for v in ('voice', 'breath', 'blood', 'neck')]; back(pg); act(pg, 'recheck'); drag(pg, 'cuff'); back(pg); act(pg, 'vitals'); vitals(pg); back(pg)
        act(pg, 'recheck'); vitals(pg); check('C: worse while he is still bleeding', 'BP 112/70' in body(pg), body(pg)[-400:]); back(pg); act(pg, 'airway'); drag(pg, 'gauze'); back(pg)
        act(pg, 'recheck'); check('C: once the bleeding is controlled the recheck starts over, and says why', 'after your last check' in body(pg) and ans(pg)['retaken'] == [], body(pg)[:400]); recheck(pg); check('C: and he is better', 'BP 130/80' in body(pg), body(pg)[-500:]); exit_(pg)
        start(pg, 'evaluation', 'A'); act(pg, 'tooth'); check('A: no tooth has come out, and it says so', 'No tooth has come out.' in body(pg)); back(pg); act(pg, 'treat'); check('Evaluation shows both sets of directions, so neither hints', pg.locator('#cpPanel select[data-kind="sig"], #cpPanel select[data-kind="absig"]').count() == 2); exit_(pg)

    if want('app'):
        open_task(pg, 'instructional'); check('the start page promises the steps the patients really have (9 or 10)', 'work through 9 or 10 coached steps' in body(pg), body(pg)[:300]); exit_(pg)
        # a reading that was taken looks the same whatever its value: a fever must not look like a pass (D45)
        start(pg, 'instructional', 'B'); pg.click('#cpTray [data-tool="gloves"]'); airway(pg, P['B'], sit=False); nxt(pg); vitals(pg)
        got = pg.evaluate("()=>{const go=document.createElement('i');go.style.color='var(--go)';document.body.append(go);const g=getComputedStyle(go).color;go.remove();return [...document.querySelectorAll('#cpPanel .cp-list li.ok')].map((l)=>getComputedStyle(l).color!==g&&getComputedStyle(l,'::before').backgroundColor!==g)}")
        check('a fever and a fast pulse are not shown in the GO color', len(got) == 4 and all(got), str(got)); exit_(pg)
        # Settings, Reduce motion: the camera goes there at once
        CAM = "async()=>{const R=__ICT.R,fly=R.slow||R.flyTo;fly('full',null,true);await new Promise((r)=>setTimeout(r,150));fly('site');return R.tweening}"
        start(pg, 'instructional', 'A'); check('the camera glides when nothing asks for less motion', pg.evaluate(CAM) is True); pg.evaluate("()=>{document.documentElement.dataset.motion='reduce'}")
        check('with Reduce motion on, the camera does not glide', pg.evaluate(CAM) is False); pg.evaluate("()=>{delete document.documentElement.dataset.motion}"); exit_(pg)
        start(pg, 'instructional', 'A'); check('the button names this task’s own card', pg.inner_text('#cpAlgo').strip() == 'View dental card'); pg.click('#cpAlgo'); check('the card opens at its list of pages', pg.locator('#algoList [data-algo-v]').count() == 4 and pg.locator('#algoDlg .algo-tabs').is_hidden(), pg.inner_text('#algoDlg')[:300]); shot(pg, 'card_list')
        pg.select_option('#algoPick', 'card-med'); check('medicines: text, with the source of the doses', '2 tablets every 6 hours' in pg.inner_text('#algoCard') and 'Simulated' in pg.inner_text('#algoSrc') and pg.locator('#algoImg').is_hidden(), pg.inner_text('#algoDlg')[:400]); shot(pg, 'card_med')
        pg.select_option('#algoPick', 'card-fill'); check('filling: the steps, and that they are not current Army doctrine', '8. Have him bite' in pg.inner_text('#algoCard') and 'not current Army doctrine' in pg.inner_text('#algoSrc')); shot(pg, 'card_fill')
        for v, n in (('l2-instructions', 162), ('l2-algorithm', 163)): pg.select_option('#algoPick', v); pg.wait_for_function('()=>{const i=document.querySelector("#algoImg");return !i.hidden&&i.naturalWidth>1000}', timeout=20000); check(f'ADTMC page {n}', pg.inner_text('#algoSrc').endswith(f'page {n}') and pg.locator('#algoCard').is_hidden(), pg.inner_text('#algoSrc'))
        shot(pg, 'card_l2'); pg.keyboard.press('Escape'); exit_(pg)
        for task, label in (('derm-0125', 'View ADTMC Algorithm'), ('tele-0167', 'View JTS guideline')): open_task(pg, 'instructional', task); pg.click('#cpPanel [data-cp="begin"]'); pg.wait_for_selector('#cpTray [data-tool]'); check(f'{task} still opens its own book', pg.inner_text('#cpAlgo').strip() == label); pg.click('#cpAlgo'); check(f'{task}: and shows no dental card', pg.locator('#algoCard').is_hidden() and 'dental' not in pg.inner_text('#algoDlg').lower().replace('dental problems', ''), pg.inner_text('#algoDlg')[:200]); pg.keyboard.press('Escape'); exit_(pg)
        # keyboard only
        def key(sel): pg.focus(sel); pg.keyboard.press('Enter'); settle(pg)
        cp = lambda kind, v: f'#cpPanel [data-kind="{kind}"][data-v="{v}"]'
        start(pg, 'evaluation', 'C'); key('#cpTray [data-tool="gloves"]'); key('#cpPanel [data-view="airway"]'); [key(cp('airway', v)) for v in ('voice', 'breath', 'blood', 'neck')]; key('#cpTray [data-tool="gauze"]'); shot(pg, 'keyboard_place'); pg.locator('#cpPanel [data-cp="place"], #cpTray [data-cp="place"], [data-cp="place"]').first.focus() if pg.locator('[data-cp="place"]').count() else None; pg.keyboard.press('Enter'); settle(pg)
        check('keyboard: gauze reaches the socket', 'gauze' in ans(pg)['airway'], str(ans(pg)['airway']) + body(pg)[:300]); pg.focus('#cpPanel input[value="back"]'); pg.keyboard.press('ArrowDown'); settle(pg); check('keyboard: the arrows only move between the options', ans(pg)['position'] != 'lean', ans(pg)['position']); pg.keyboard.press('Space'); settle(pg); check('keyboard: how he sits', ans(pg)['position'] == 'lean', ans(pg)['position']); key('#cpPanel [data-cp="menu"]'); key('#cpPanel [data-view="examine"]'); key(cp('exam', 'open')); check('keyboard: his mouth opens from the panel', ans(pg)['exam'] == ['open']); exit_(pg)
        ph = b.new_context(viewport={'width': 390, 'height': 844}, has_touch=True, is_mobile=True); login_stub(ph); mock(ph); m = ph.new_page(); skip_onb(m, 'light'); set_mos(m); m.on('pageerror', lambda e: errs.append(str(e)))
        start(m, 'evaluation', 'A'); wide = lambda: m.evaluate('()=>document.documentElement.scrollWidth<=innerWidth+1&&[...document.querySelectorAll("#cpPanel button,#cpPanel select,#cpTray button")].every(e=>{const r=e.getBoundingClientRect();return !r.width||(r.left>=-1&&r.right<=innerWidth+1)})')
        for view in ('airway', 'examine', 'identify', 'treat', 'filling', 'tooth', 'evac', 'note'):
            act(m, view)
            if view == 'examine': tap(m, 'mouth'); check('phone: tapping his mouth works', ans(m)['exam'] == ['open'])
            if view == 'filling': fill(m); check('phone: the filling can be done', len(ans(m)['fill']) == 8, str(ans(m)['fill']))
            check(f'phone: {view} fits the width', wide()); shot(m, f'phone_{view}'); back(m)
        m.click('#cpAlgo'); m.select_option('#algoPick', 'card-med'); check('phone: the card fits', m.evaluate('()=>{const e=document.querySelector("#algoCard");return e.scrollWidth<=e.clientWidth+1&&e.getBoundingClientRect().right<=innerWidth+1}')); shot(m, 'phone_card'); ph.close()

    check('no page errors', not errs, str(errs)[:600]); b.close()
print(f"\n{'FAILED: ' + str(len(fails)) if fails else 'dental_ui: all passed'}"); [print('  ' + f) for f in fails]
sys.exit(1 if fails else 0)
