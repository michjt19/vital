# tele_ui.py — 081-68W-0167 in the all-tasks test build, over a local web server (patients and guideline pages are files the app fetches).
# Run via: bash ict-sim-engine/tests/check.sh tele_ui.py
import os, sys, functools, threading, http.server
from urllib.parse import urlparse
from urllib.request import url2pathname
sys.stdout.reconfigure(encoding='utf-8')
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(__file__))
from eng_common import URL, ARGS, login_stub, skip_onb, set_mos, ONBOARDED_ROWS, OUT_DIR, graded

# Parts, so they can run side by side: scene = the 3D patients on their own, a / b / c = coached run of each patient, evalA-C = a correct
# Evaluation of each, misses = Evaluations that go wrong, edge = things that must not count or cannot be done yet, app = guideline, keyboard, phone.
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
def shot(pg, name): # pictures to look at, not checks: saved only when asked for, TELE_SHOTS=1
    if os.environ.get('TELE_SHOTS'): settle(pg); pg.screenshot(path=OUT_DIR + f'tele_{name}.png')

ASK = ['howlong', 'tried', 'worse', 'fever', 'orient', 'meds', 'allergies']; OFF = ('teeth', 'sleep', 'vision', 'mission')
P = { # the right visit for each patient, written out here so the test does not lean on the package's own answers
    'A': dict(prio='routine', path=['p'], mode='message', spec='derm', expose=[], site='forearm', limits='can', give=['antifungal'], sig='week', evac='none', follow='week',
              note=dict(complaint='rash', findings=['ring', 'failed'], contact='p-message', consultant='hale', advice='terbinafine')),
    'B': dict(prio='urgent', path=['p', 'a'], mode='phone', spec='surg', expose=['dressing'], site='shin', limits='nosaline', give=['irrigate', 'gauze', 'antibiotic'], sig='daily', evac='unit', follow='board',
              note=dict(complaint='wound', findings=['open', 'foot'], contact='a-phone', consultant='reyes', advice='surgery')),
    'C': dict(prio='emergent', path=['p', 'a', 'c'], mode='phone', spec='crit', expose=['dressing'], site='shin', limits='noabx', give=['ertapenem', 'fluids', 'acetaminophen', 'gauze'], sig='w30', evac='unit', follow='m30',
              note=dict(complaint='sick', findings=['pus', 'confused'], contact='c-phone', consultant='lind', advice='ertapenem')),
}
FIELDS = ['who', 'what', 'findings', 'vitals', 'treated', 'history', 'kit', 'evac', 'need']
WHERE = {'cuff': 'arm', 'spo2': 'hand', 'thermo': 'head', 'antibiotic': 'head', 'acetaminophen': 'head', 'ertapenem': 'arm', 'fluids': 'arm', 'antifungal': 'site', 'gauze': 'site', 'irrigate': 'site'}
STEPS = ['Ask what happened', 'Glove up and examine', 'Take vital signs', 'Set the priority', 'Work the PACE plan', 'Choose how to reach them', 'Fill in the call script', 'Pick the photos', 'Make the consult', 'Carry out the advice', 'Recheck and report back', 'Write the note']

def open_task(pg, mode, task='tele-0167'):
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
def examine(pg, x):
    for e in x['expose']: pick(pg, 'remove', e)
    tap(pg, 'site')
def script(pg, **other):
    for f in FIELDS: choose(pg, f'script.{f}', other.get(f, 'base' if f == 'vitals' else 'ok'))
def opening(pg, x):
    choose(pg, 'specialty', x['spec']); tick(pg, 'opening', 'who'); tick(pg, 'opening', 'real')
    if x['mode'] == 'phone': tick(pg, 'caller', 'stay')
def talk(pg, x): pick(pg, 'reply', 'ok'); pick(pg, 'limits', x['limits']); pick(pg, 'readback', 'ok')
def treat(pg, x):
    for t in x['give']: drag(pg, t)
    choose(pg, 'sig', x['sig']); tick(pg, 'evac', x['evac'])
def recheck(pg, x): vitals(pg); pick(pg, 'recheckAsk', 'now'); choose(pg, 'followup', x['follow'])
def note(pg, x, **other):
    n = {**x['note'], 'vitals': 'base', 'priority': x['prio'], 'given': x['give'], 'followup': x['follow'], **other}
    for f, v in n.items():
        if isinstance(v, list): [pg.check(f'#cpPanel input[data-f="{f}"][value="{o}"]') for o in v]
        else: pg.select_option(f'#cpPanel select[data-f="{f}"]', v)
def full(pg): # every section of the panel says something, and nothing is missing its words
    return pg.evaluate('()=>[...document.querySelectorAll("#cpPanel .cp-part")].every(e=>{const l=e.querySelector(".cp-label")?.textContent||"";return e.textContent.replace(l,"").trim().length>0||e.querySelector("select,input,img")})') and 'undefined' not in body(pg)
def inside(pg): # nothing in the panel is cut off at its sides, and chosen list entries can be read in full
    return pg.evaluate('''()=>{const p=document.querySelector("#cpPanel").getBoundingClientRect(),g=document.createElement("canvas").getContext("2d");
      return [...document.querySelectorAll("#cpPanel .cp-part, #cpPanel button, #cpPanel li")].every(e=>{const r=e.getBoundingClientRect();return r.left>=p.left-1&&r.right<=p.right+1})
        && [...document.querySelectorAll("#cpPanel section[data-step=script] select")].every(e=>{const s=getComputedStyle(e);g.font=`${s.fontWeight} ${s.fontSize} ${s.fontFamily}`;return innerWidth<701||g.measureText(e.selectedOptions[0].textContent).width<=e.clientWidth-parseFloat(s.paddingLeft)-22})}''')

def coached(pg, case):
    x, seen = P[case], []; start(pg, 'instructional', case)
    def step(name): seen.append(h2(pg)); check(f'{case}: {name}: opens at the top', pg.evaluate('()=>document.querySelector("#cpPanel .cp-body").scrollTop') == 0); check(f'{case}: {name}: how and why are shown, Next is locked, and it says what is left', locked(pg) and 'Why.' in body(pg) and 'Still to do:' in body(pg) and pg.locator('#cpPanel .cp-how').count() == 1, body(pg)[:300]); check(f'{case}: {name}: no empty section, nothing cut off', full(pg) and inside(pg)); shot(pg, f'{case.lower()}_{len(seen):02d}')
    def done(name): check(f'{case}: {name}: done, it says what it means and Next opens', not locked(pg) and 'What this means.' in body(pg) and 'Still to do' not in body(pg), body(pg)[-300:]); check(f'{case}: {name}: still nothing cut off', inside(pg)); shot(pg, f'{case.lower()}_{len(seen):02d}_done'); nxt(pg)
    step('questions'); ask(pg); off = next(v for v in offered(pg) if v in OFF); pick(pg, 'ask', off); check(f'{case}: an off-topic question is corrected', 'Incorrect' in fix(pg)); ask(pg, *ASK); done('questions')
    step('examine'); pg.click('#cpTray [data-tool="gloves"]'); examine(pg, x); done('examine')
    step('vital signs'); drag(pg, 'cuff', 'head'); check(f'{case}: the cuff in the wrong place is corrected', 'does not go there' in fix(pg), fix(pg)); vitals(pg); done('vital signs')
    step('priority'); tick(pg, 'priority', 'urgent' if case != 'B' else 'emergent'); check(f'{case}: the wrong priority is corrected with the reason', x['prio'].capitalize() in fix(pg) and ans(pg)['priority'] == '', fix(pg)); tick(pg, 'priority', x['prio']); done('priority')
    step('PACE'); pick(pg, 'line', 'e'); check(f'{case}: going straight to the radio is corrected', 'skips a line' in fix(pg) and ans(pg)['tried'] == [], fix(pg))
    for l in x['path']: pick(pg, 'line', l)
    check(f'{case}: lines that are down say so', pg.locator('#cpPanel .cp-lines .down').count() == len(x['path']) - 1); check(f'{case}: an open line that is not checked is not enough', locked(pg)); pick(pg, 'secure', x['path'][-1]); done('PACE')
    step('mode'); tick(pg, 'mode', 'phone' if case == 'A' else 'message'); check(f'{case}: the wrong way to reach them is corrected', 'Incorrect' in fix(pg) and ans(pg)['mode'] == '', fix(pg)); tick(pg, 'mode', x['mode']); done('mode')
    step('script'); choose(pg, 'script.who', 'id'); check(f'{case}: a name and ID number in the script is corrected', ('gives away who he is' if case == 'A' else 'can wait until the consultant asks') in fix(pg) and not ans(pg)['script'].get('who'), fix(pg)); script(pg); done('script')
    if case == 'A':
        step('photos'); check('A: five photos, and each is a real picture', pg.wait_for_function('()=>{const i=[...document.querySelectorAll("#cpPanel .cp-photo img")];return i.length===5&&i.every(x=>x.naturalWidth>=400)}', timeout=20000) is not None)
        tick(pg, 'photo', 'face'); check('A: his face is corrected', 'shows who he is' in fix(pg) and ans(pg)['photos'] == [], fix(pg)); tick(pg, 'photo', 'close'); tick(pg, 'photo', 'wide'); check('A: location tags still on is not enough', locked(pg)); tick(pg, 'geo', 'off'); done('photos')
    step('consult'); go = '#cpPanel [data-kind="connect"]'; check(f'{case}: the consult cannot start until the rest is chosen', pg.locator(go).is_disabled()); opening(pg, x); shot(pg, f'{case.lower()}_ready'); pick(pg, 'connect', 'go')
    check(f'{case}: the consultant hears the learner’s own script and asks a question', pg.locator('#cpPanel .cp-talk .cp-sum li').count() == 9 and 'Dr. ' in body(pg)); shot(pg, f'{case.lower()}_question')
    check(f'{case}: the answers are on screen without scrolling', pg.evaluate('()=>{const b=document.querySelector("#cpPanel .cp-body").getBoundingClientRect();return [...document.querySelectorAll("#cpPanel .cp-now button")].every(e=>{const r=e.getBoundingClientRect();return r.top>=b.top-1&&r.bottom<=b.bottom+1})}'))
    pick(pg, 'reply', 'unknown'); check(f'{case}: saying you have not checked, when you have, is corrected', 'You did check this' in fix(pg), fix(pg)); pick(pg, 'reply', 'ok'); shot(pg, f'{case.lower()}_limits'); pick(pg, 'limits', x['limits']); pick(pg, 'readback', 'thanks'); check(f'{case}: “got it” is not a read-back', 'does not check anything' in fix(pg), fix(pg)); pick(pg, 'readback', 'ok'); done('consult')
    step('treat'); check(f'{case}: the advice is there to work from', 'Notes from the consult'.upper() in body(pg).upper()); wrong = 'antibiotic' if case != 'B' else 'acetaminophen'; drag(pg, wrong); check(f'{case}: a medicine that was not advised is corrected', 'not advised' in fix(pg) and ans(pg)['given'] == [], fix(pg)); treat(pg, x); done('treat')
    step('recheck'); recheck(pg, x); done('recheck')
    step('note'); pg.click('#cpPanel [data-cp="note"]'); check(f'{case}: an empty note is corrected and stays open', 'Some fields are empty' in fix(pg)); note(pg, x, consultant='noname'); pg.click('#cpPanel [data-cp="note"]'); check(f'{case}: a wrong entry is named', 'consultant' in fix(pg), fix(pg)); pg.select_option('#cpPanel [data-f="consultant"]', x['note']['consultant']); pg.click('#cpPanel [data-cp="note"]'); done('note')
    check(f'{case}: the steps run in the planned order', seen == [s for s in STEPS if case == 'A' or s != 'Pick the photos'], str(seen)); check(f'{case}: practice complete', h2(pg) == 'Practice complete'); shot(pg, f'{case.lower()}_end'); ev = last(pg)
    check(f'{case}: the run is recorded with its patient', ev['ict'] == 'tele-0167' and ev['info']['case'] == case, str(ev)[:200]); exit_(pg)

def act(pg, view): pg.click(f'#cpPanel [data-cp="open"][data-view="{view}"]'); settle(pg)
def back(pg): pg.click('#cpPanel [data-cp="menu"]'); settle(pg)
def finish(pg): pg.click('#cpPanel [data-cp="end"]'); graded(pg); ev = last(pg); return ev, {k for k, v in ev['measures'].items() if v != 'GO'}, sorted(e['code'] for e in ev['errorLog'])
def evaluate_(pg, case, **swap): # a whole Evaluation; swap = { action: what to do there instead, or None to leave it out }
    x = P[case]; start(pg, 'evaluation', case)
    def pace():
        for l in x['path']: pick(pg, 'line', l)
        pick(pg, 'secure', x['path'][-1])
    def photos(): tick(pg, 'photo', 'close'); tick(pg, 'photo', 'wide'); tick(pg, 'geo', 'off')
    def call(): opening(pg, x); pick(pg, 'connect', 'go'); talk(pg, x)
    do = dict(talk=lambda: ask(pg, *ASK), examine=lambda: examine(pg, x), vitals=lambda: vitals(pg), priority=lambda: tick(pg, 'priority', x['prio']), pace=pace, mode=lambda: tick(pg, 'mode', x['mode']), script=lambda: script(pg),
              photos=photos if case == 'A' else None, call=call, treat=lambda: treat(pg, x), recheck=lambda: recheck(pg, x), note=lambda: note(pg, x)); do.update(swap)
    pg.click('#cpTray [data-tool="gloves"]')
    for view, fn in do.items():
        if fn: act(pg, view); check(f'{case} eval: {view}: no empty section', full(pg)); fn(); check(f'{case} eval: {view}: no corrections shown', fix(pg) == ''); shot(pg, f'eval_{case}_{view}'); back(pg)

SITE = serve()
with sync_playwright() as p:
    b = p.chromium.launch(args=ARGS)
    ctx = b.new_context(viewport={'width': 1280, 'height': 800}); login_stub(ctx); mock(ctx)
    pg = ctx.new_page(); skip_onb(pg, 'light'); set_mos(pg); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    s = lambda js: pg.evaluate(f'()=>{{const s=__ICT.casePlayer.scene;return {js}}}')

    if want('scene'):
        for case in 'ABC':
            start(pg, 'instructional', case, glide=True); site = P[case]['site']
            for part in ('arm', 'hand', 'head', site): got = s(f's.pick(...s.screenOf("{part}"))?.part'); check(f'{case}: the {part} is where its item goes', got == part, str(got))
            if case == 'A':
                pics = s('s.photos()'); check('A: five different photos', len(pics) == 5 and len(set(pics.values())) == 5)
            else:
                check(f'{case}: the dressing covers the wound', s('s.pick(...s.screenOf("site"))') == {'item': 'dressing', 'part': 'shin'}); s('s.remove("dressing")'); settle(pg); check(f'{case}: and comes off', s('s.pick(...s.screenOf("site"))?.item') is None)
            flat = s('Math.abs(s.at("head")[1]-s.at("pelvis")[1])'); check(f'{case}: {"lying down" if case == "C" else "sitting up"}', flat < 0.12 if case == 'C' else flat > 0.4, str(flat)); exit_(pg)
        n = lambda: pg.evaluate('()=>__ICT.R.renderer.info.memory.geometries'); start(pg, 'instructional', 'C'); settle(pg); n0 = n()
        for _ in range(3): exit_(pg); start(pg, 'instructional', 'C'); settle(pg)
        check('opening and closing it three times leaves nothing behind', n() - n0 <= 2, f'{n0} → {n()}'); exit_(pg)

    for c in 'abc':
        if want(c): coached(pg, c.upper())

    for c in 'ABC':
        if want(f'eval{c}'):
            evaluate_(pg, c); names = pg.locator('#cpPanel [data-cp="open"]').evaluate_all('els => els.map(e => e.textContent)')
            check(f'{c}: twelve actions in alphabetical order and no hints', len(names) == 12 and names == sorted(names) and pg.locator('#cpPanel .cp-stepn, #cpPanel .cp-rail, #cpPanel .cp-how, #cpPanel .cp-why, #cpPanel .cp-left').count() == 0, str(names))
            ev, bad, codes = finish(pg); shot(pg, f'eval_{c}'); check(f'{c}: a correct Evaluation is GO with nothing noted', ev['go'] and not bad and not codes and ev['info']['case'] == c, f'{bad} {codes}')
            check(f'{c}: the results show the learner’s order beside the correct one', pg.locator('#cpPanel .cp-order li').count() == 16 and 'Correct order.' in body(pg) and pg.locator('#cpPanel .cp-order .bad').count() == 0, str(pg.locator('#cpPanel .cp-order li').count()))
            check(f'{c}: one Evaluation GO checks the task off', pg.evaluate("()=>__ICT.store.events.some(e=>e.type==='ict.completed'&&JSON.stringify(e).includes('tele-0167'))")); exit_(pg)

    if want('misses'):
        # C: details sent ahead by message (fine), video tried (noted), antibiotic started (fine), then called; he is left alone; fluid never given.
        x = P['C']
        def mode(): tick(pg, 'mode', 'message')
        def call():
            pick(pg, 'connect', 'go'); check('C: a message gets no answer, and says so', 'no reply yet' in body(pg) and not ans(pg)['sent']); back(pg); act(pg, 'mode'); tick(pg, 'mode', 'video'); back(pg); act(pg, 'call')
            opening(pg, x); tick(pg, 'caller', 'leave'); pick(pg, 'connect', 'go'); check('C: video drops on this line', 'froze' in body(pg) and not ans(pg)['sent']); back(pg); act(pg, 'treat'); drag(pg, 'ertapenem'); back(pg); act(pg, 'mode'); tick(pg, 'mode', 'phone'); back(pg); act(pg, 'call'); pick(pg, 'connect', 'go')
            check('C: the consultant hears what was given before the call', 'Done before this call: Ertapenem 1 g IV.' in body(pg), body(pg)[:900]); talk(pg, x)
        def less(): drag(pg, 'gauze'); tick(pg, 'evac', 'unit')
        def again():
            vitals(pg); back(pg); act(pg, 'treat'); drag(pg, 'acetaminophen'); back(pg); act(pg, 'recheck'); check('C: treated again after a check: the recheck starts over and says why', 'treated him after your last check' in body(pg) and ans(pg)['retaken'] == [], body(pg)[:300]); recheck(pg, x); check('C: without fluid he is worse on the recheck', 'BP 86/52' in body(pg) and 'harder to wake' in body(pg), body(pg)[-500:])
        evaluate_(pg, 'C', mode=mode, call=call, treat=less, recheck=again, note=lambda: note(pg, x, given=['ertapenem', 'acetaminophen', 'gauze']))
        ev, bad, codes = finish(pg); shot(pg, 'eval_C_misses'); check('C: each miss fails its own measure and no other', bad == {'M4', 'M5'} and codes == ['TELE_LEFT_PATIENT', 'TELE_TREATMENT', 'TELE_VIDEO'], f'{bad} {codes}'); exit_(pg)
        # B: goes straight to the radio.
        x = P['B']; evaluate_(pg, 'B', pace=lambda: pick(pg, 'line', 'e'), note=lambda: note(pg, x, contact='e-phone'))
        ev, bad, codes = finish(pg); check('B: patient information over the open radio is NO-GO on the PACE plan only', bad == {'M2'} and codes == ['TELE_OPEN_LINE', 'TELE_PACE_ORDER'], f'{bad} {codes}'); exit_(pg)
        # C: his name is given on the secure call. B: acetaminophen is added to the advice. Both are noted, never NO-GO (D34).
        x = P['C']
        def named(): script(pg, who='id'); check('C: the longest entry can be read in full', inside(pg)); shot(pg, 'eval_C_name')
        evaluate_(pg, 'C', script=named); ev, bad, codes = finish(pg); check('C: his name on a secure call is noted, and still GO', ev['go'] and not bad and codes == ['TELE_NAME'] and 'Noted' in body(pg), f'{bad} {codes}'); exit_(pg)
        x = P['B']
        def extra(): treat(pg, x); drag(pg, 'acetaminophen')
        evaluate_(pg, 'B', treat=extra, note=lambda: note(pg, x, given=[*x['give'], 'acetaminophen'])); ev, bad, codes = finish(pg); check('B: acetaminophen on top of the advice is noted, and still GO', ev['go'] and not bad and codes == ['TELE_EXTRA_ACET'], f'{bad} {codes}'); exit_(pg)

    if want('edge'):
        start(pg, 'evaluation', 'B', glide=True)
        act(pg, 'call'); choose(pg, 'specialty', 'surg'); pick(pg, 'connect', 'go'); check('no line: says so and records nothing', 'No line is open yet' in miss(pg) and not ans(pg)['sent'], miss(pg)); back(pg)
        act(pg, 'treat'); drag(pg, 'gauze'); check('a dressing over the old dressing is not given', ans(pg)['given'] == [] and 'old dressing' in miss(pg), miss(pg)); back(pg)
        drag(pg, 'antibiotic'); check('medicine outside its screen records nothing', ans(pg)['given'] == [] and 'Give treatment' in miss(pg), miss(pg))
        act(pg, 'photos'); check('no photos of this patient, and why', 'No photos were taken' in body(pg)); back(pg)
        act(pg, 'pace'); [pick(pg, 'line', l) for l in 'pac']; pick(pg, 'line', 'a'); check('a line that worked can be used again', ans(pg)['line'] == 'a' and ans(pg)['tried'] == ['p', 'a', 'c'], str(ans(pg)['tried'])); back(pg)
        act(pg, 'mode'); tick(pg, 'mode', 'phone'); back(pg); act(pg, 'script'); script(pg); back(pg); act(pg, 'call'); tick(pg, 'opening', 'who'); tick(pg, 'opening', 'grid'); tick(pg, 'opening', 'grid'); check('a tick can be taken back before the call', ans(pg)['opening'] == ['who'], str(ans(pg)['opening'])); tick(pg, 'caller', 'stay'); pick(pg, 'connect', 'go'); back(pg)
        act(pg, 'script'); choose(pg, 'script.who', 'thin'); check('the script is locked once the call starts, and the list goes back', 'locked' in miss(pg) and pg.input_value('#cpPanel [data-kind="script.who"]') == 'ok', miss(pg)); back(pg); act(pg, 'call'); check('leaving the call and coming back keeps the conversation', 'Dr. Reyes' in body(pg) and pg.locator('#cpPanel [data-kind="reply"]').count() == 3); exit_(pg)

    if want('app'):
        start(pg, 'instructional', 'A'); check('the button names this task’s own book', pg.inner_text('#cpAlgo').strip() == 'View JTS guideline'); pg.click('#cpAlgo'); check('the guideline opens at its list of pages', pg.locator('#algoList [data-algo-v]').count() == 7 and 'JTS' in pg.inner_text('#algoDlg') and 'ADTMC' not in pg.inner_text('#algoDlg'), pg.inner_text('#algoDlg')[:300]); shot(pg, 'guideline_list')
        for n in (6, 18, 21): pg.select_option('#algoPick', f'p{n}'); pg.wait_for_function('()=>{const i=document.querySelector("#algoImg");return !i.hidden&&i.naturalWidth>1000}', timeout=20000); check(f'guideline page {n}', pg.inner_text('#algoSrc').endswith(f'page {n}') and pg.locator('#algoDlg .algo-tabs').is_hidden(), pg.inner_text('#algoSrc'))
        shot(pg, 'guideline'); pg.keyboard.press('Escape'); exit_(pg)
        open_task(pg, 'instructional', 'derm-0125'); pg.click('#cpPanel [data-cp="begin"]'); pg.wait_for_selector('#cpTray [data-tool]'); check('the skin task still opens the ADTMC pamphlet', pg.inner_text('#cpAlgo').strip() == 'View ADTMC Algorithm'); pg.click('#cpAlgo'); check('with its own title, label and tabs', 'ADTMC' in pg.inner_text('#algoDlg') and pg.inner_text('#algoPickT') == 'Protocol' and 'Algorithm' in pg.inner_text('#algoDlg .algo-tabs'), pg.inner_text('#algoDlg')[:200]); pg.keyboard.press('Escape'); exit_(pg)
        # keyboard only: the lines, the script and the consult
        def key(sel): pg.focus(sel); pg.keyboard.press('Enter'); settle(pg)
        cp = lambda kind, v: f'#cpPanel [data-kind="{kind}"][data-v="{v}"]'; on = lambda: pg.evaluate('()=>{const e=document.activeElement;return [e.dataset.kind,e.dataset.v].join(":")}')
        start(pg, 'evaluation', 'B'); key('#cpPanel [data-view="pace"]'); key(cp('line', 'p')); check('keyboard: after a line that is down, the keyboard is still in the card', on().startswith('line:'), on()); key(cp('line', 'a')); key(cp('secure', 'a')); check('keyboard: a secure line is open', ans(pg)['secured'] == ['a']); key('#cpPanel [data-cp="menu"]')
        key('#cpPanel [data-view="mode"]'); pg.focus('#cpPanel input[value="message"]'); pg.keyboard.press('ArrowDown'); settle(pg); check('keyboard: the arrows only move between the options', ans(pg)['mode'] != 'phone', ans(pg)['mode']); pg.keyboard.press('Space'); settle(pg); check('keyboard: the way to reach them', ans(pg)['mode'] == 'phone', ans(pg)['mode']); key('#cpPanel [data-cp="menu"]'); act(pg, 'script'); script(pg); back(pg)
        act(pg, 'call'); opening(pg, P['B']); key(cp('connect', 'go')); key(cp('reply', 'ok')); check('keyboard: after an answer the keyboard is on the panel', pg.evaluate('()=>document.querySelector("#cpPanel").contains(document.activeElement)')); key(cp('limits', 'nosaline')); key(cp('readback', 'ok')); check('keyboard: the whole consult', ans(pg)['readback'] == 'ok'); exit_(pg)
        ph = b.new_context(viewport={'width': 390, 'height': 844}, has_touch=True, is_mobile=True); login_stub(ph); mock(ph); m = ph.new_page(); skip_onb(m, 'light'); set_mos(m); m.on('pageerror', lambda e: errs.append(str(e)))
        start(m, 'evaluation', 'A'); wide = lambda: m.evaluate('()=>document.documentElement.scrollWidth<=innerWidth+1&&[...document.querySelectorAll("#cpPanel button,#cpPanel select,#cpPanel .cp-photo,#cpTray button")].every(e=>{const r=e.getBoundingClientRect();return !r.width||(r.left>=-1&&r.right<=innerWidth+1)})')
        for view in ('examine', 'pace', 'mode', 'script', 'photos', 'call', 'treat', 'note'):
            act(m, view)
            if view == 'examine': tap(m, 'site'); check('phone: tapping the rash works', ans(m)['looked'])
            if view == 'pace': pick(m, 'line', 'p'); pick(m, 'secure', 'p')
            if view == 'mode': tick(m, 'mode', 'message')
            if view == 'script': script(m)
            if view == 'call': opening(m, P['A']); pick(m, 'connect', 'go'); talk(m, P['A'])
            check(f'phone: {view} fits the width', wide()); shot(m, f'phone_{view}'); back(m)
        ph.close()

    check('no page errors', not errs, str(errs)[:600]); b.close()
print(f"\n{'FAILED: ' + str(len(fails)) if fails else 'tele_ui: all passed'}"); [print('  ' + f) for f in fails]
sys.exit(1 if fails else 0)
