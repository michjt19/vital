# derm_ui.py — 081-68W-0125 end to end in the all-tasks test build: hands-on steps, instant correction in Instruction,
# a NO-GO and a GO evaluation. Run via: bash ict-sim-engine/tests/check.sh derm_ui.py
import os, re, sys, functools, threading, http.server
from urllib.parse import urlparse
from urllib.request import url2pathname
sys.stdout.reconfigure(encoding='utf-8')
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(__file__))
from eng_common import URL, ARGS, login_stub, skip_onb, set_mos, ONBOARDED_ROWS, OUT_DIR, graded

# Parts, so they can run side by side: a / b = coached run of each patient, eval = Evaluation, fast = Evaluation with an
# early referral and one with no vital signs, adtmc = the pamphlet pop-up, app = exits, phone, web server, touch = a drag the phone interrupts,
# feet = both of patient A's feet are in view in the close-up on every screen.
# No arguments = all of them. e.g. python derm_ui.py b eval
PARTS = sys.argv[1:] or ['a', 'b', 'eval', 'higher', 'fast', 'adtmc', 'app', 'touch', 'feet']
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

def pick(pg, v): pg.click(f'#cpPanel [data-v="{v}"]')
def run_(pg): return pg.evaluate('()=>__ICT.casePlayer.run')
def ans(pg): return pg.evaluate('()=>__ICT.casePlayer.run.a')
def drag(pg, tool, part, at=None): # at = an exact screen point instead of a body part
    settle(pg)
    b = pg.locator(f'#cpTray [data-tool="{tool}"]').bounding_box()
    x, y = at or pg.evaluate(f'()=>__ICT.casePlayer.scene.screenOf("{part}")')
    pg.mouse.move(b['x'] + b['width'] / 2, b['y'] + b['height'] / 2); pg.mouse.down(); pg.mouse.move(x, y, steps=6); pg.mouse.up()
def beside_hand(pg, lo, hi): # a point on the bare thigh whose nearest bit of hand is lo..hi px away
    return pg.evaluate('''([lo,hi])=>{const s=__ICT.casePlayer.scene,[cx,cy]=s.screenOf('hand'),hand=[],leg=[];
      for(let j=-110;j<=110;j+=4)for(let i=-130;i<=130;i+=4){const q=s.pick(cx+i,cy+j);if(q)(q.part==='hand'?hand:q.part==='thigh'?leg:[]).push([cx+i,cy+j])}
      return leg.find(p=>{const d=Math.min(...hand.map(q=>Math.hypot(p[0]-q[0],p[1]-q[1])));return d>=lo&&d<=hi})}''', [lo, hi])
def settle(pg):
    # Wait until the camera flight is over (the engine's own flag) and the last frame is drawn before aiming at the patient.
    pg.wait_for_function('()=>!__ICT.R.tweening', timeout=60000)
    pg.evaluate('()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(r))))')
OFF = ('ears', 'vision', 'teeth', 'sleep')
def offered(pg): return pg.locator('#cpPanel .cp-asks [data-v]').evaluate_all('els => els.map(e => e.dataset.v)')
def ask(pg, *ids, avoid=()): # avoid = questions to leave unasked
    if 'opener' in offered(pg): pick(pg, 'opener')
    for q in ids:
        if q != 'off' and q in ans(pg)['asked']: continue # already asked on the way to an earlier one
        for _ in range(12):
            now = offered(pg)
            hit = next((v for v in now if v in OFF), None) if q == 'off' else (q if q in now else None)
            if hit: pick(pg, hit); break
            pick(pg, next(v for v in now if v not in OFF and v not in avoid))
def nxt(pg):
    pg.click('#cpPanel [data-cp="next"]')
    if pg.locator('#cpPanel [data-cp="go"]').count(): graded(pg)
    settle(pg)
def locked(pg): return pg.locator('#cpPanel [data-cp="next"]').is_disabled()
def fix(pg): return pg.inner_text('#cpPanel .cp-fix') if pg.locator('#cpPanel .cp-fix').count() else ''
def vitals(pg):
    for t, part in (('cuff', 'arm'), ('spo2', 'hand'), ('thermo', 'head')): drag(pg, t, part)
    if not pg.locator('#cpTray [data-tool="watch"].placed').count(): pg.click('#cpTray [data-tool="watch"]') # tapped, not placed
def shot(pg, name): pg.screenshot(path=OUT_DIR + f'derm_{name}.png')
def launch(pg, mode, case):
    pg.goto(URL + '#task-derm-0125'); pg.wait_for_selector('#taskBody .launch', timeout=60000)
    pg.click(f'#taskBody [data-mode="{mode}"]'); pg.wait_for_selector('#cpPanel [data-cp="begin"]', timeout=60000)
    # Evaluation has no patient menu (always random), so steer the draw there instead.
    if mode == 'evaluation':
        pg.evaluate(f'()=>{{window.__rnd=Math.random;Math.random=()=>{0.25 if case == "A" else 0.75}}}')
        pg.click('#cpPanel [data-cp="begin"]'); pg.evaluate('()=>{Math.random=window.__rnd}')
    else: pg.select_option('#cpCase', case); pg.click('#cpPanel [data-cp="begin"]')
    settle(pg)
def h2(pg): return pg.inner_text('#cpPanel h2')
def stepn(pg): return pg.inner_text('#cpPanel .cp-stepn')
def look(pg): # take off what this patient needs, then tap the area
    for x in pg.evaluate('()=>__ICT.casePlayer.run.c.expose'): pg.click(f'#cpPanel [data-kind="remove"][data-v="{x}"]')
    settle(pg); x, y = pg.evaluate('()=>__ICT.casePlayer.scene.screenOf("site")'); pg.mouse.click(x, y)
    pg.evaluate('()=>__ICT.R.flyTo("full", null, true)'); settle(pg)
def last(pg): return pg.evaluate("()=>__ICT.store.events.filter(e=>e.type==='run.completed').pop()")
FLAGS = {'A': ('diabetes', 'immune'), 'B': ('antibiotics', 'spread', 'device')}
PROTO = {'A': 'J-6', 'B': 'J-9'}
FOUND = {'A': ('peeling', 'redness', 'noulcer'), 'B': ('lump', 'joint', 'noeschar', 'allergy')}
def who(pg): return run_(pg)['c']['id']
def note(pg, treatment, dispo, findings, vit='base'):
    pg.select_option('#cpPanel [data-f="complaint"]', {'A': 'feet', 'B': 'lump'}[who(pg)]); pg.select_option('#cpPanel [data-f="vitals"]', vit)
    for f in findings: pg.check(f'#cpPanel [data-f="findings"][value="{f}"]')
    pg.select_option('#cpPanel [data-f="protocol"]', PROTO[who(pg)]); pg.select_option('#cpPanel [data-f="treatment"]', treatment); pg.select_option('#cpPanel [data-f="disposition"]', dispo)

def act(pg, view): pg.click(f'#cpPanel [data-cp="open"][data-view="{view}"]'); settle(pg)
def back(pg): pg.click('#cpPanel [data-cp="menu"]'); settle(pg)
def serve(): # the build over a local web server
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    folder = os.path.dirname(url2pathname(urlparse(URL).path))
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=folder))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv
def evaluate_run(pg, case, treatment, allergies=True):
    launch(pg, 'evaluation', case)
    names = pg.locator('#cpPanel [data-cp="open"]').evaluate_all('els => els.map(e => e.textContent)')
    check('evaluation opens on an alphabetical action list with no steps, parts or progress', h2(pg) == 'Choose an action' and len(names) == 8 and names == sorted(names) and pg.locator('#cpPanel .cp-stepn, #cpPanel .cp-rail, #cpPanel .cp-how').count() == 0 and 'Step' not in pg.inner_text('#cpPanel'), str(names))
    shot(pg, 'eval_menu'); pg.click('#cpTray [data-tool="gloves"]')
    check('evaluation: tapping the gloves puts them on, says so and greys them out', ans(pg)['gloves'] and 'Gloves are on.' in pg.inner_text('#cpPanel .cp-said-ok') and 'placed' in pg.get_attribute('#cpTray [data-tool="gloves"]', 'class'))
    drag(pg, 'steroid', 'head')
    check('evaluation: medicine before Give treatment records nothing and says so plainly', ans(pg)['treatment'] == '' and pg.locator('#cpPanel .cp-miss').count() == 1 and pg.locator('#cpPanel .cp-fix').count() == 0)
    drag(pg, 'cuff', 'arm')
    check('evaluation: a cuff outside the vital-signs screens gives no reading and is not noted', ans(pg)['taken'] == [] and not any(e['code'] == 'DERM_WRONG_TOOL' for e in run_(pg)['log']))
    act(pg, 'talk'); check('an action opens its own screen with a way back', h2(pg) == 'Talk to the patient' and pg.locator('#cpPanel [data-cp="menu"]').count() == 1)
    ask(pg, 'off', 'where', 'pain', 'fever', 'meds', *FLAGS[case], avoid=() if allergies else ('allergies',))
    if allergies: ask(pg, 'allergies')
    check('allergies asked only when the run calls for it', ('allergies' in ans(pg)['asked']) == allergies, str(ans(pg)['asked'])); back(pg)
    act(pg, 'protocol'); pg.select_option('#cpPanel [data-kind="protocol"]', PROTO[case]); back(pg)
    act(pg, 'examine'); look(pg); back(pg)
    act(pg, 'vitals'); vitals(pg); back(pg)
    act(pg, 'treat')
    check('the red-flag option says why, not where the patient goes', 'Hold treatment: a red flag is present' in pg.inner_text('#cpPanel .cp-body'))
    if treatment == 'refer': pick(pg, 'refer')
    elif case == 'B': drag(pg, treatment, 'head' if treatment == 'antibiotic' else 'site')
    else:
        drag(pg, treatment, 'site'); pg.select_option('#cpPanel [data-kind="sig"]', 'bid7')
        for v in ('dry', 'socks', 'shoes', 'powder', 'public', 'noshare'): pg.check(f'#cpPanel input[value="{v}"]')

def finish_eval(pg, treatment, dispo, findings, note_first=False):
    back(pg); act(pg, 'recheck'); vitals(pg); pick(pg, 'now'); pg.select_option('#cpPanel [data-kind="interval"]', '15'); back(pg)
    def write(): act(pg, 'note'); note(pg, treatment, dispo, findings); back(pg)
    if note_first: write()
    act(pg, 'disposition'); pg.check(f'#cpPanel input[value="{dispo}"]')
    if dispo == 'rtd':
        pg.select_option('#cpPanel [data-kind="review"]', 'nco')
        for v in ('noresponse', 'worse', 'new'): pg.check(f'#cpPanel input[value="{v}"]')
        pg.select_option('#cpPanel [data-kind="activity"]', 'none')
    back(pg)
    if not note_first: write()
    pg.click('#cpPanel [data-cp="end"]')
    check('ending the encounter asks first', pg.locator('#cpPanel .cp-leave').is_visible() and run_(pg)['done'] is False)
    graded(pg)

with sync_playwright() as p:
    b = p.chromium.launch(args=ARGS)
    ctx = b.new_context(viewport={'width': 1280, 'height': 800}); login_stub(ctx); mock(ctx)
    pg = ctx.new_page(); skip_onb(pg, 'light'); set_mos(pg); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    if want('a'):
        pg.goto(URL + '#task-derm-0125'); pg.wait_for_selector('#taskBody .launch', timeout=60000)
        body = pg.inner_text('#taskBody')
        check('the task page has no doctrine label and names no reviewer (D45)', 'doctrine based' not in body.lower() and not re.search(r'\b(sme|verified|reviewed)\b', body, re.I), body[:200])
        check('task page: conditions, standards and cautions, no patient menu, no other task', 'Conditions' in body and 'Cautions' in body and '0250' not in body and pg.locator('#cpCase').count() == 0)
        shot(pg, 'task')
        pg.goto(URL + '#ict-derm-0125'); pg.wait_for_selector('#taskBody .launch', timeout=30000)
        check('a launch link with no mode lands on the task page', pg.evaluate('()=>location.hash') == '#task-derm-0125')

        pg.click('#taskBody [data-mode="instructional"]'); pg.wait_for_selector('#cpPanel [data-cp="begin"]', timeout=60000)
        check('instruction opens on a welcome screen with the patient menu, no run yet', 'Welcome' in pg.inner_text('#cpPanel') and pg.locator('#cpCase').count() == 1 and pg.locator('#cpTray').is_hidden() and pg.evaluate('()=>!__ICT.casePlayer.run'))
        check('both modes brief the controls before starting', 'Equipment and medicine are in the tray' in pg.inner_text('#cpPanel'))
        check('the room is empty until a patient is started', pg.evaluate('()=>{const s=__ICT.casePlayer.scene,[x,y]=s.screenOf("torso");return s.pick(x,y)===null}'))
        check('the opening screen says the two patients differ and that this is a training aid', 'two different skin complaints' in pg.inner_text('#cpPanel') and 'VITAL supplements hands-on training' in pg.inner_text('#cpPanel'))
        shot(pg, 'welcome'); pg.click('#cpPanel [data-cp="exit"]'); pg.wait_for_selector('#case', state='hidden', timeout=10000)
        pg.click('#taskBody [data-mode="evaluation"]'); pg.wait_for_selector('#cpPanel [data-cp="begin"]', timeout=60000)
        check('evaluation opens on a brief with no patient menu and no run yet', 'No hints' in pg.inner_text('#cpPanel') and 'Order counts' in pg.inner_text('#cpPanel') and 'cannot be taken back' in pg.inner_text('#cpPanel') and pg.locator('#cpPanel details.cp-brief').count() == 1 and pg.inner_text('#cpPanel') and 'Equipment and medicine are in the tray' in pg.inner_text('#cpPanel') and pg.locator('#cpCase').count() == 0 and pg.locator('#cpTray').is_hidden() and pg.evaluate('()=>!__ICT.casePlayer.run') and pg.evaluate("()=>!__ICT.store.events.some(e=>e.type==='run.started'&&e.mode==='evaluation')"))
        shot(pg, 'eval_welcome'); pg.click('#cpPanel [data-cp="exit"]'); pg.wait_for_selector('#case', state='hidden', timeout=10000)
        launch(pg, 'instructional', 'A')
        check('launch: no repeated TE&O, step 1 in the panel, no pop-up card', 'Conditions' not in pg.inner_text('#case') and h2(pg) == 'Ask about the complaint' and stepn(pg) == 'Assess · Step 1 of 9' and pg.locator('#cpPop').count() == 0, stepn(pg))
        shot(pg, '1_start')
        check('next is locked until the step is done, no previous on step 1', locked(pg) and pg.locator('#cpPanel [data-cp="prev"]').is_disabled())

        left = lambda: pg.inner_text('#cpPanel .cp-left') if pg.locator('#cpPanel .cp-left').count() else ''
        check('coaching: the step says why it matters and what is still to do', 'which protocol' in pg.inner_text('#cpPanel .cp-why') and 'where it is' in left() and 'allergies' in left(), left())

        # Simulation Guide (D4): the same pop-up as the hands-on tasks, with this task's own controls; it pauses the run.
        pg.click('#cpPanel [data-cp="guide"]'); g = pg.inner_text('#simGuideDlg')
        check('guide: opens over the run with the sick-call controls only', pg.locator('#simGuideDlg').is_visible() and 'Use an item' in g and 'Hints' not in g and 'paused' in g.lower(), g[:200]); shot(pg, 'guide')
        pg.keyboard.press('Escape'); check('guide: Escape closes it and the run goes on', pg.locator('#simGuideDlg').is_hidden() and h2(pg) == 'Ask about the complaint')
        check('questioning starts with the opener only, and nothing is said before it', offered(pg) == ['opener'] and pg.locator('#cpPanel .cp-said').count() == 0)
        pick(pg, 'opener'); now = offered(pg); off = next(v for v in now if v in OFF)
        check('the complaint shows under the questions, then three choices with one off topic', 'itch' in pg.inner_text('#cpPanel .cp-said') and len(now) == 3 and sum(v in OFF for v in now) == 1, str(now))
        check('there is no speech bubble over the scene', pg.locator('#cpBubble').count() == 0)
        pick(pg, off); check('a wrong question is rejected', 'Incorrect' in fix(pg) and off not in ans(pg)['asked'])
        seen = set()
        for q in ('where', 'pain', 'fever', 'meds', 'howlong', 'boots'):
            seen.update(offered(pg)); ask(pg, q, avoid=('allergies',))
        check('next stays locked until allergies are asked', locked(pg) and 'allergies' not in ans(pg)['asked'], str(ans(pg)['asked'])); ask(pg, 'allergies')
        seen.update(offered(pg))
        check('the red-flag questions are not offered before the protocol', not seen & {'diabetes', 'immune', 'antibiotics', 'spread', 'device', 'start'}, str(seen))
        check('required questions unlock next', not locked(pg)); shot(pg, '2_ask')
        check('coaching: a finished step says what it means, and nothing is left to do', 'between the toes' in pg.inner_text('#cpPanel .cp-means') and pg.locator('#cpPanel .cp-why, #cpPanel .cp-left').count() == 0)
        check('asked questions and every reply are kept under the questions', pg.locator('#cpPanel .cp-said li').count() >= 5 and pg.locator('#cpPanel .cp-reply').count() == pg.locator('#cpPanel .cp-said li').count() and 'No fever.' in pg.inner_text('#cpPanel .cp-said')); nxt(pg)

        check('step 2 is the protocol', h2(pg) == 'Pick the protocol')
        pg.select_option('#cpPanel [data-kind="protocol"]', 'J-1'); check('wrong protocol is rejected', 'Incorrect' in fix(pg) and ans(pg)['protocol'] == '')
        pg.select_option('#cpPanel [data-kind="protocol"]', 'J-6')
        check('the J-6 summary shows after the right protocol', 'red flags' in pg.inner_text('#cpPanel .cp-summary')); nxt(pg)

        check('step 3 is gloves', h2(pg) == 'Glove up' and locked(pg))
        drag(pg, 'tourniquet', 'arm')
        check('a wrong item is called Incorrect with the right choice', 'Incorrect' in fix(pg) and 'Correct:' in fix(pg), fix(pg))
        shot(pg, '3_wrong'); drag(pg, 'cuff', 'arm')
        check('a cuff before the vital-signs step is rejected and gives no reading', 'Not yet' in fix(pg) and ans(pg)['taken'] == [], fix(pg))
        pg.click('#cpTray [data-tool="gloves"]'); check('clicking the gloves puts them on and shows the green check', ans(pg)['gloves'] and 'Gloves on' in pg.inner_text('#cpPanel .cp-done') and not locked(pg))
        pg.click('#cpPanel [data-cp="prev"]')
        check('previous step shows the earlier step', h2(pg) == 'Pick the protocol' and not locked(pg)); nxt(pg); nxt(pg)

        check('only what this patient wears can be taken off', pg.locator('#cpPanel [data-v="dressing"]').count() == 0)
        check('step 4 checks the red flags', h2(pg) == 'Check for red flags' and set(offered(pg)) & {'diabetes', 'immune'}, str(offered(pg)))
        shot(pg, '4_boots'); pg.click('#cpPanel [data-v="top"]'); check('removing the shirt is rejected', 'Incorrect' in fix(pg))
        settle(pg); x, y = pg.evaluate('()=>__ICT.casePlayer.scene.screenOf("foot")'); pg.mouse.click(x, y); settle(pg)
        check('tapping a boot takes the boots off', ans(pg)['boots'] is True, str(ans(pg)))
        pg.click('#cpPanel [data-v="socks"]'); settle(pg); shot(pg, '4_feet')
        settle(pg); x, y = pg.evaluate('()=>__ICT.casePlayer.scene.screenOf("foot")'); pg.mouse.click(x, y)
        check('looking without the red-flag questions keeps next locked', ans(pg)['looked'] and locked(pg), str(ans(pg)))
        check('coaching: only the questions are left', left() == 'Still to do: ask about diabetes and the immune system.', left())
        ask(pg, 'diabetes', 'immune')
        check('red-flag questions and the look unlock next; only this step\'s replies show', not locked(pg) and 'No fever.' not in pg.inner_text('#cpPanel .cp-said') and pg.locator('#cpPanel .cp-said li').count() == 2); nxt(pg)
        pg.evaluate('()=>__ICT.R.flyTo("full", null, true)'); settle(pg)

        check('the breathing-rate line says to tap the watch', 'tap the watch' in pg.inner_text('#cpPanel .cp-list'))
        pg.click('#cpTray [data-tool="watch"]'); check('tapping the watch gives the breathing rate', ans(pg)['taken'] == ['watch'] and 'RR 14' in pg.inner_text('#cpPanel .cp-list') and fix(pg) == '', str(ans(pg)['taken']))
        drag(pg, 'cuff', 'head'); check('the cuff on the head is rejected', 'does not go there' in fix(pg), fix(pg))
        vitals(pg); check('four items give vitals', ans(pg)['vitals'] and not locked(pg), str(ans(pg)['taken'])); shot(pg, '5_vitals')
        check('placed vital-sign items (and the gloves) show as in use in the tray', pg.locator('#cpTray .cp-tool.placed:not([data-tool="gloves"])').count() == 4 and pg.locator('#cpTray [data-tool="gloves"].placed').count() == 1)
        side = pg.evaluate('()=>({...__ICT.casePlayer.run.a})')['taken']; drag(pg, 'cuff', 'head')
        check('a placed item cannot be placed again or moved', fix(pg) == '' and ans(pg)['taken'] == side, fix(pg)); nxt(pg)

        check('treat is step 6 in the Treat part', stepn(pg) == 'Treat · Step 6 of 9', stepn(pg))
        drag(pg, 'steroid', 'foot'); check('the wrong cream is rejected', 'Incorrect' in fix(pg) and ans(pg)['treatment'] == '', fix(pg))
        drag(pg, 'compress', 'foot'); check('a compress is not the treatment for the feet', 'J-6 does not call for that' in fix(pg) and ans(pg)['treatment'] == '', fix(pg))
        drag(pg, 'antifungal', 'foot'); pg.select_option('#cpPanel [data-kind="sig"]', 'bid7')
        for v in ('dry', 'socks', 'shoes', 'powder', 'public', 'noshare'): pg.check(f'#cpPanel input[value="{v}"]')
        check('cream, schedule and advice unlock next', not locked(pg), str(ans(pg))); shot(pg, '6_treat'); nxt(pg)
        vitals(pg); pick(pg, 'quarters'); check('an off-topic recheck question is rejected', 'Incorrect' in fix(pg))
        pick(pg, 'now'); pg.select_option('#cpPanel [data-kind="interval"]', '15'); check('recheck unlocks next', not locked(pg), str(ans(pg))); check('first and new readings are side by side, a little different', 'Before: BP 118/76' in pg.inner_text('#cpPanel .cp-pairs') and 'Now: BP 118/78' in pg.inner_text('#cpPanel .cp-pairs')); shot(pg, '7_recheck'); nxt(pg)
        pg.click('#cpPanel input[value="evac"]'); check('evacuation is rejected', 'Incorrect' in fix(pg) and ans(pg)['disposition'] == '')
        pg.check('#cpPanel input[value="rtd"]')
        for v in ('noresponse', 'worse', 'new'): pg.check(f'#cpPanel input[value="{v}"]')
        pg.select_option('#cpPanel [data-kind="activity"]', 'none')
        check('self-care stays locked until it is reviewed', locked(pg))
        pg.select_option('#cpPanel [data-kind="review"]', 'none'); check('releasing without a review is rejected', 'Supervising NCO' in fix(pg) and ans(pg)['review'] == '', fix(pg))
        pg.select_option('#cpPanel [data-kind="review"]', 'nco'); check('the supervising NCO review unlocks next', not locked(pg)); shot(pg, '8_dispo'); nxt(pg)
        pb = pg.locator('#cpPanel').bounding_box(); body = pg.evaluate("()=>{const e=document.querySelector('#cpPanel .cp-body');return [e.scrollHeight,e.clientHeight]}")
        check('the note opens wide and fits without scrolling', pb['width'] > 700 and body[0] <= body[1] + 1 and pg.locator('#cpTray').is_hidden(), str((pb, body)))
        note(pg, 'steroid', 'rtd', ('peeling', 'redness', 'noulcer')); pg.click('#cpPanel [data-cp="note"]')
        check('a wrong note is called Incorrect and blocks', 'Incorrect' in fix(pg) and locked(pg)); shot(pg, '9_note')
        vis = pg.evaluate("()=>{const b=document.querySelector('#cpPanel [data-cp=note]').getBoundingClientRect(),c=document.querySelector('#cpPanel .cp-body').getBoundingClientRect();return [b.bottom,c.bottom]}")
        check('Submit stays in view while the correction shows', vis[0] <= vis[1] + 1, str(vis))
        pg.select_option('#cpPanel [data-f="vitals"]', 'hot'); pg.select_option('#cpPanel [data-f="treatment"]', 'antifungal'); pg.click('#cpPanel [data-cp="note"]')
        check('the wrong vital signs in the note are caught and the right ones shown', 'vital signs' in fix(pg) and 'BP 118/76' in fix(pg) and locked(pg), fix(pg)); pg.select_option('#cpPanel [data-f="vitals"]', 'base')
        pg.select_option('#cpPanel [data-f="treatment"]', 'antifungal'); pg.click('#cpPanel [data-cp="note"]'); nxt(pg)
        r = last(pg); check('instruction: finishes as practice, never a GO', r['mode'] == 'instructional' and r['go'] is False and 'Practice complete' in pg.inner_text('#case'), str(r))
        check('practice results recap all nine steps and show no time', pg.locator('#cpPanel .cp-recap li').count() == 9 and pg.locator('#cpPanel .cp-recap li.again').count() > 0 and ':' not in pg.inner_text('#cpPanel .cp-stepn'))
        shot(pg, 'practice_done')

    if want('b'):
        launch(pg, 'instructional', 'B'); pick(pg, 'opener')
        check('patient B has a different complaint', 'lump' in pg.inner_text('#cpPanel .cp-said') and 'itch' not in pg.inner_text('#cpPanel .cp-said')); shot(pg, 'b1_start')
        ask(pg, 'where', 'pain', 'fever', 'meds', 'start', 'allergies')
        check('patient B: knee, penicillin allergy, and no question about feet', 'left knee' in pg.inner_text('#cpPanel .cp-said') and 'Penicillin' in pg.inner_text('#cpPanel .cp-said') and 'boots' not in ans(pg)['asked'] + offered(pg)); nxt(pg)
        pg.select_option('#cpPanel [data-kind="protocol"]', 'J-6'); check('patient B: the other patient\'s protocol is rejected', 'J-9' in fix(pg) and ans(pg)['protocol'] == '', fix(pg))
        pg.select_option('#cpPanel [data-kind="protocol"]', 'J-9'); t = pg.inner_text('#cpPanel .cp-summary'); check('patient B: the J-9 summary shows', 'over a joint' in t and 'J-6' not in t, t); shot(pg, 'b2_protocol'); nxt(pg)
        pg.click('#cpTray [data-tool="gloves"]'); nxt(pg)
        pg.click('#cpPanel [data-v="boots"]'); check('patient B: boots do not come off for a knee', 'knee complaint' in fix(pg) and ans(pg)['boots'] is False, fix(pg))
        settle(pg); pg.evaluate('()=>__ICT.R.flyTo("site", null, true)'); settle(pg); shot(pg, 'b3_covered')
        x, y = pg.evaluate('()=>__ICT.casePlayer.scene.screenOf("site")'); pg.mouse.click(x, y); settle(pg)
        check('tapping the dressing takes it off, and that is not yet a look', ans(pg)['dressing'] is True and ans(pg)['looked'] is False, str(ans(pg)))
        x, y = pg.evaluate('()=>__ICT.casePlayer.scene.screenOf("site")'); pg.mouse.click(x, y); settle(pg)
        check('tapping the bare knee shows what is there', ans(pg)['looked'] and 'kneecap' in pg.inner_text('#cpPanel .cp-body') and locked(pg)); shot(pg, 'b3_look')
        ask(pg, *FLAGS['B']); check('patient B: red flags asked and looked at unlock next', not locked(pg), str(ans(pg)['asked'])); nxt(pg)
        pg.evaluate('()=>__ICT.R.flyTo("full", null, true)'); settle(pg)
        # The hand rests on the thigh: the pulse oximeter counts just beside the hand, not farther off and not on the sore knee.
        far, close = beside_hand(pg, 40, 48), beside_hand(pg, 8, 12)
        for name, at in (('well off the hand', far), ('on the sore knee', pg.evaluate('()=>__ICT.casePlayer.scene.screenOf("knee")'))):
            drag(pg, 'spo2', None, at); check(f'patient B: a pulse oximeter {name} is the wrong place', 'does not go there' in fix(pg) and ans(pg)['taken'] == [], fix(pg))
        drag(pg, 'spo2', None, close); check('patient B: a pulse oximeter just beside the hand counts', ans(pg)['taken'] == ['spo2'] and not fix(pg), fix(pg)); shot(pg, 'b4_ox'); vitals(pg)
        check('patient B has their own readings', 'BP 116/74' in pg.inner_text('#cpPanel .cp-list') and not locked(pg), pg.inner_text('#cpPanel .cp-list')); nxt(pg)
        drag(pg, 'steroid', 'foot'); check('patient B: a cream on the boot is the wrong place, not a covered one', 'does not go there' in fix(pg) and 'knee' in fix(pg), fix(pg))
        drag(pg, 'compress', 'knee'); check('patient B: the self-care compress is rejected because the boil is over a joint', 'over a joint' in fix(pg) and ans(pg)['treatment'] == '', fix(pg)); shot(pg, 'b5_trap')
        pick(pg, 'refer'); check('patient B: holding treatment unlocks next, and the advice is optional', not locked(pg) and pg.locator('#cpPanel input[value="leave"]').count() == 1)
        pg.click('#cpPanel input[value="squeeze"]'); check('patient B: squeezing the boil is corrected', 'worse' in fix(pg) and ans(pg)['relief'] == [], fix(pg))
        pg.check('#cpPanel input[value="leave"]'); check('patient B: leaving it alone is accepted', ans(pg)['relief'] == ['leave'] and not locked(pg)); nxt(pg)
        check('patient B: the recheck step says the provider is told right away', 'told right away' in pg.inner_text('#cpPanel .cp-how'))
        vitals(pg); pick(pg, 'weekend'); check('an unrelated recheck question is rejected', 'Incorrect' in fix(pg)); pick(pg, 'now')
        check('patient B answers the recheck in their own words', 'Still sore' in pg.inner_text('#cpPanel .cp-reply')); pg.select_option('#cpPanel [data-kind="interval"]', '5')
        check('every 5 minutes is allowed, with a note that 15 is taught', not locked(pg) and pg.locator('#cpPanel .cp-fix').count() == 0 and 'this trainer teaches 15' in pg.inner_text('#cpPanel .cp-body'))
        seen = pg.evaluate("()=>{const n=document.querySelector('#cpPanel .cp-taught').getBoundingClientRect(),b=document.querySelector('#cpPanel .cp-body').getBoundingClientRect();return [n.bottom,b.bottom]}")
        check('that note is scrolled into view', seen[0] <= seen[1] + 1, str(seen)); shot(pg, 'b6_five')
        pg.select_option('#cpPanel [data-kind="interval"]', '15'); check('every 15 minutes shows no note', not locked(pg) and 'trainer teaches' not in pg.inner_text('#cpPanel .cp-body'))
        fit = pg.evaluate("()=>{const e=document.querySelector('#cpPanel .cp-body');return [e.scrollHeight,e.clientHeight]}"); check('patient B: the whole recheck step fits without scrolling', fit[0] <= fit[1] + 1, str(fit)); nxt(pg)
        pg.click('#cpPanel input[value="rtd"]'); check('patient B: return to duty is rejected', 'over a joint' in fix(pg) and ans(pg)['disposition'] == '', fix(pg))
        pg.check('#cpPanel input[value="provider"]'); nxt(pg)
        body = pg.evaluate("()=>{const e=document.querySelector('#cpPanel .cp-body');return [e.scrollHeight,e.clientHeight]}")
        check('patient B: the note offers this patient\'s findings and fits', pg.locator('#cpPanel [data-f="findings"][value="joint"]').count() == 1 and pg.locator('#cpPanel [data-f="findings"][value="peeling"]').count() == 0 and body[0] <= body[1] + 1, str(body))
        note(pg, 'refer', 'provider', FOUND['B']); shot(pg, 'b8_note'); pg.click('#cpPanel [data-cp="note"]'); check('patient B: a correct note is accepted', not locked(pg), fix(pg)); nxt(pg)
        r = last(pg); check('patient B: practice run recorded', r['mode'] == 'instructional' and r['info'] == {'case': 'B'} and 'guidePausedSec' not in r, str(r)); shot(pg, 'b9_done')

    if want('eval'):
        evaluate_run(pg, 'B', 'antibiotic', allergies=False)
        check('evaluation: no correction, wrong medicine accepted', pg.locator('#cpPanel .cp-fix').count() == 0 and ans(pg)['treatment'] == 'antibiotic')
        check('evaluation: patient B is not offered foot advice', pg.locator('#cpPanel input[value="powder"]').count() == 0 and pg.locator('#cpPanel input[value="squeeze"]').count() == 1)
        text = pg.inner_text('#cpPanel .cp-body')
        check('evaluation: no why, meaning or to-do lines', pg.locator('#cpPanel .cp-why, #cpPanel .cp-means, #cpPanel .cp-left').count() == 0)
        check('evaluation: no step headings or coaching lines', pg.locator('#cpPanel .cp-body h3').count() == 0 and not any(c in text for c in ('Your hands are bare', 'bare foot', 'bare knee', 'vital signs again')), text)
        shot(pg, 'eval_treat'); finish_eval(pg, 'antibiotic', 'provider', ('lump', 'joint', 'noeschar'), note_first=True)
        r = last(pg); check('evaluation: antibiotics for the boil fail treatment; the note before the disposition fails documentation', r['go'] is False and r['measures'] == {'M1': 'GO', 'M2': 'NO-GO', 'M3': 'GO', 'M4': 'NO-GO'} and any(e['code'] == 'DERM_ORDER_NOTE' for e in r['errorLog']), str(r.get('measures')) + str(r.get('errorLog')))
        check('evaluation: medicine without asking about allergies is listed as a failure', any(e['code'] == 'DERM_NO_ALLERGY' and e['critical'] for e in r['errorLog']), str(r['errorLog']))
        check('the wrong question is listed in the review', any(e['code'] == 'DERM_IRRELEVANT' for e in r['errorLog'])); shot(pg, 'result_nogo')
        res = pg.inner_text('#cpPanel .cp-body')
        check('results keep failures apart from noted items', 'You missed 2 of 4 measures.' in res and 'Noted, does not change your NO-GO' in res and res.index('Wrong treatment') < res.index('Noted'), res)

        order = pg.locator('#cpPanel .cp-order li').all_inner_texts()
        check('results show the learner\'s own order with the step that was out of order; allergies never asked is a miss, not an order mistake', [x for x in order if 'out of order' in x] == ['Started the note step 4, out of order'] and order.index('Started the note step 4, out of order') < order.index('Decided the disposition step 3'), str(order))
        check('results say what the correct order was for this patient', 'send for the provider right away' in pg.inner_text('#cpPanel .cp-correct'))
        check('the review speaks about this patient only', 'J-9' in res and 'J-6' not in res and 'antifungal' not in res, res)
        evaluate_run(pg, 'B', 'refer'); finish_eval(pg, 'refer', 'provider', FOUND['B'])
        r = last(pg); check('evaluation: patient B sent to the provider is a GO', r['go'] is True and r['info'] == {'case': 'B'}, str(r))

        evaluate_run(pg, 'A', 'antifungal')
        pg.click('#cpPanel [data-cp="guide"]'); pg.wait_for_timeout(1200); pg.click('#sgClose')
        finish_eval(pg, 'antifungal', 'rtd', FOUND['A'])
        r = last(pg); check('guide: time open is recorded and shown in a graded run', r['guidePausedSec'] >= 1.0 and 'Simulation Guide open:' in pg.inner_text('#cpPaused'), str(r.get('guidePausedSec')))
        r = last(pg); check('evaluation: GO even with one irrelevant question', r['go'] is True and r['info'] == {'case': 'A'}, str(r))
        res = pg.inner_text('#cpPanel .cp-body')
        check('a GO shows an order with nothing marked', pg.locator('#cpPanel .cp-order li').count() == 9 and pg.locator('#cpPanel .cp-order .bad').count() == 0, str(pg.locator('#cpPanel .cp-order li').all_inner_texts()))
        check('a GO lists noted items only under Noted', 'You missed' not in res and 'Noted' in res, res)
        check('one GO checks off the task', pg.evaluate("()=>__ICT.store.events.some(e=>e.type==='ict.completed'&&e.ict==='derm-0125')"))
        pg.click('#cpPanel footer [data-cp="exit"]'); pg.wait_for_selector('#case', state='hidden', timeout=10000)
        check('exit returns to the app', pg.locator('#shell').is_visible())

    if want('higher'): # D34: a self-care patient sent higher is noted, never NO-GO
        evaluate_run(pg, 'A', 'antifungal'); finish_eval(pg, 'antifungal', 'provider', FOUND['A'])
        r = last(pg); res = pg.inner_text('#cpPanel .cp-body'); shot(pg, 'higher')
        check('sent to the provider with no red flag: GO, and noted', r['go'] is True and [e['code'] for e in r['errorLog'] if 'HIGHER' in e['code']] == ['DERM_SENT_HIGHER'] and 'Sent higher than the protocol calls for' in res and 'You missed' not in res, res)
        pg.click('#cpPanel footer [data-cp="exit"]'); pg.wait_for_selector('#case', state='hidden', timeout=10000)
        evaluate_run(pg, 'A', 'antifungal'); finish_eval(pg, 'antifungal', 'evac', FOUND['A'])
        r = last(pg); check('evacuated without telling a provider: NO-GO on the disposition only', r['go'] is False and r['measures'] == {'M1': 'GO', 'M2': 'GO', 'M3': 'NO-GO', 'M4': 'GO'}, str(r))

    if want('fast'): # D27: the red flag goes to the provider at once; everything else follows while waiting
        launch(pg, 'evaluation', 'B'); pg.click('#cpTray [data-tool="gloves"]')
        act(pg, 'talk'); ask(pg, 'where', avoid=('allergies',)); back(pg)
        act(pg, 'protocol'); pg.select_option('#cpPanel [data-kind="protocol"]', 'J-9'); back(pg)
        act(pg, 'disposition'); pg.check('#cpPanel input[value="provider"]'); back(pg)
        act(pg, 'treat'); pick(pg, 'refer'); back(pg)
        act(pg, 'examine'); look(pg); back(pg)
        act(pg, 'vitals'); vitals(pg); back(pg)
        act(pg, 'talk'); ask(pg, 'pain', 'fever', 'meds', *FLAGS['B'], avoid=('allergies',)); back(pg)
        act(pg, 'recheck'); vitals(pg); pick(pg, 'now'); pg.select_option('#cpPanel [data-kind="interval"]', '5'); back(pg)
        act(pg, 'note'); note(pg, 'refer', 'provider', [f for f in FOUND['B'] if f != 'allergy' or 'allergies' in ans(pg)['asked']]); back(pg)
        pg.click('#cpPanel [data-cp="end"]'); graded(pg)
        r = last(pg); res = pg.inner_text('#cpPanel .cp-body'); codes = {e['code'] for e in r['errorLog']}; shot(pg, 'fast_go')
        check('fast referral: sent to the provider before anything else is a GO', r['go'] is True, str(r))
        check('fast referral: 5-minute recheck and unasked allergies are noted, not failed', codes == {'DERM_INTERVAL_5', 'DERM_ALLERGY_NOTED'} and 'Noted' in res and 'You missed' not in res, res)
        launch(pg, 'evaluation', 'B')
        act(pg, 'treat'); drag(pg, 'antibiotic', 'head'); pick(pg, 'refer')
        check('evaluation: pills already given stay on the screen after Hold treatment', ans(pg)['given'] == ['antibiotic'] and ans(pg)['treatment'] == 'refer' and pg.inner_text('#cpPanel .cp-slot') == 'Antibiotic by mouth' and 'optional' not in pg.inner_text('#cpPanel .cp-body'), pg.inner_text('#cpPanel .cp-body'))
        shot(pg, 'fast_given'); pg.click('#cpPanel [data-cp="end"]') if pg.locator('#cpPanel [data-cp="end"]').count() else (back(pg), pg.click('#cpPanel [data-cp="end"]'))
        graded(pg); res = pg.inner_text('#cpPanel .cp-body')
        check('evaluation: the review names the pills given first', 'Antibiotic by mouth was also given' in res and last(pg)['go'] is False, res)
        launch(pg, 'evaluation', 'B'); pg.click('#cpTray [data-tool="gloves"]')
        act(pg, 'disposition'); pg.check('#cpPanel input[value="provider"]'); back(pg)
        act(pg, 'treat'); pick(pg, 'refer'); back(pg)
        act(pg, 'talk'); ask(pg, 'where', 'pain', 'fever', 'meds', 'allergies', *FLAGS['B']); back(pg)
        act(pg, 'protocol'); pg.select_option('#cpPanel [data-kind="protocol"]', 'J-9'); back(pg)
        act(pg, 'examine'); look(pg); back(pg)
        act(pg, 'recheck'); vitals(pg); pick(pg, 'now'); pg.select_option('#cpPanel [data-kind="interval"]', '15'); back(pg)
        act(pg, 'note'); note(pg, 'refer', 'provider', FOUND['B'], vit='none'); back(pg)
        pg.click('#cpPanel [data-cp="end"]'); graded(pg)
        r = last(pg); res = pg.inner_text('#cpPanel .cp-body'); shot(pg, 'fast_nogo')
        check('a blind referral with no vital signs is NO-GO', r['go'] is False and {e['code'] for e in r['errorLog'] if e['critical']} == {'DERM_NO_VITALS', 'DERM_ORDER_TREAT', 'DERM_ORDER_DISPO'}, str(r))
        check('the review says why in this patient\'s words', 'Find the red flag first' in res and 'fever' in res, res)

    if want('adtmc'): # D28: the pamphlet pages, in both modes; reference only
        srv = serve(); url = f'http://127.0.0.1:{srv.server_port}/{os.path.basename(urlparse(URL).path)}#task-derm-0125'
        web = b.new_context(viewport={'width': 1280, 'height': 800}); login_stub(web); mock(web); wp = web.new_page(); skip_onb(wp, 'light'); set_mos(wp); wp.on('pageerror', lambda e: errs.append(str(e)))
        shown = lambda: wp.wait_for_function("()=>{const i=document.querySelector('#algoImg');return !i.hidden&&i.complete&&i.naturalWidth>1000}", timeout=20000)
        src = lambda: wp.get_attribute('#algoImg', 'src'); cap = lambda: wp.inner_text('#algoSrc')
        def begin(mode, case):
            wp.goto(url); wp.reload(); wp.wait_for_selector('#taskBody .launch', timeout=60000); wp.click(f'#taskBody [data-mode="{mode}"]'); wp.wait_for_selector('#cpPanel [data-cp="begin"]', timeout=60000)
            check(f'{mode}: no ADTMC button before the patient arrives', wp.locator('#cpAlgo').is_hidden())
            if mode == 'instructional': wp.select_option('#cpCase', case)
            else: wp.evaluate(f"()=>{{Math.random=()=>{0 if case == 'A' else 0.99}}}")
            wp.click('#cpPanel [data-cp="begin"]')
        begin('instructional', 'B'); check('instruction: the ADTMC button is there from the first step', wp.locator('#cpAlgo').is_visible() and wp.inner_text('#cpAlgo').strip() == 'View ADTMC Algorithm'); shot(wp, 'adtmc_button')
        wp.click('#cpAlgo'); check('before a protocol is picked it opens at the list and names none', wp.input_value('#algoPick') == '' and wp.locator('#algoImg').is_hidden() and wp.locator('#algoPick option').count() == 19 and wp.locator('#algoHint').is_visible()); shot(wp, 'adtmc_list')
        check('the list shows all 18 protocols', wp.locator('#algoList button:visible').count() == 18)
        wp.click('#algoList [data-algo-v="J-12"]'); shown(); check('a protocol tapped in the list opens its algorithm', src().endswith('j-12-algorithm.webp') and wp.locator('#algoList').is_hidden() and wp.input_value('#algoPick') == 'J-12', src())
        for n in range(1, 19):
            wp.select_option('#algoPick', f'J-{n}'); shown(); ok = src().endswith(f'j-{n}-algorithm.webp') and f'page {111 + 2 * n}' in cap()
            wp.click('#algoDlg [data-algo="instructions"]'); shown(); ok = ok and src().endswith(f'j-{n}-instructions.webp') and f'page {110 + 2 * n}' in cap()
            if not ok: break
        check('all 18 protocols show their algorithm and instructions with the right page', ok, f'J-{n} {src()} {cap()}')
        check('looking pages up answers nothing', ans(wp)['protocol'] == '' and run_(wp)['log'] == [] and h2(wp) == 'Ask about the complaint')
        wp.keyboard.press('Escape'); check('Escape closes it and returns to the button', wp.locator('#algoDlg').is_hidden() and wp.evaluate("()=>document.activeElement.id") == 'cpAlgo' and wp.evaluate("()=>!document.querySelector('#case').inert"))
        wp.click('#cpAlgo'); check('reopened with nothing picked, it keeps the page being read', wp.input_value('#algoPick') == 'J-18' and wp.locator('#algoHint').is_visible()); wp.click('#algoClose')
        ask(wp, 'where', 'pain', 'fever', 'meds', 'allergies'); nxt(wp); wp.select_option('#cpPanel [data-kind="protocol"]', 'J-9')
        wp.click('#cpAlgo'); shown(); check('after the pick it opens straight to that algorithm', src().endswith('j-9-algorithm.webp') and 'page 129' in cap() and wp.locator('#algoHint').is_hidden(), cap()); shot(wp, 'adtmc_j9')
        check('the pop-up says it supplements hands-on training', 'VITAL supplements hands-on training' in wp.inner_text('#algoDlg'))
        box, vis = wp.locator('#algoDlg .box').bounding_box(), wp.locator('#algoPage').bounding_box()
        check('the page fills the pop-up, which stays on screen', box['y'] >= 0 and box['y'] + box['height'] <= 800 and vis['height'] > 480 and vis['width'] > 800, str((box, vis)))
        wp.mouse.click(10, 400); check('clicking outside closes it, and the step is unchanged', wp.locator('#algoDlg').is_hidden() and h2(wp) == 'Pick the protocol')
        nxt(wp); check('the button stays on later steps', h2(wp) == 'Glove up' and wp.locator('#cpAlgo').is_visible())
        begin('evaluation', 'A'); act(wp, 'protocol'); wp.select_option('#cpPanel [data-kind="protocol"]', 'J-9'); wp.click('#cpAlgo'); shown()
        check('evaluation: it opens the protocol the learner picked, right or wrong, and says nothing about it', run_(wp)['c']['id'] == 'A' and src().endswith('j-9-algorithm.webp') and wp.inner_text('#algoNote') == '', src())
        wp.select_option('#algoPick', 'J-6'); shown(); check('J-6: the chart points to the cream instructions', 'For cream, see Instructions' in wp.inner_text('#algoNote')); shot(wp, 'adtmc_j6')
        wp.click('#algoDlg [data-algo="instructions"]'); shown(); shot(wp, 'adtmc_j6_text'); wp.click('#algoClose')
        check('evaluation: looking elsewhere leaves the pick and the notes alone', ans(wp)['protocol'] == 'J-9' and run_(wp)['log'] == [])
        back(wp); wp.click('#cpPanel [data-cp="end"]'); graded(wp); check('no ADTMC button on the results', wp.locator('#cpAlgo').is_hidden())
        begin('evaluation', 'B'); wp.click('#cpAlgo'); check('a new patient starts with the book at its list', wp.input_value('#algoPick') == ''); wp.click('#algoClose')
        wp.set_viewport_size({'width': 375, 'height': 812}); begin('evaluation', 'B'); wp.wait_for_timeout(900); shot(wp, 'adtmc_phone_button'); wp.click('#cpAlgo'); shot(wp, 'adtmc_phone_list'); wp.select_option('#algoPick', 'J-9'); shown(); shot(wp, 'adtmc_phone')
        box = wp.locator('#algoDlg .box').bounding_box(); check('phone: the pop-up fits and the page can be scrolled sideways to read', box['x'] >= 0 and box['x'] + box['width'] <= 376 and box['y'] + box['height'] <= 813 and wp.evaluate("()=>{const e=document.querySelector('#algoPage');return e.scrollWidth>e.clientWidth}"), str(box))
        wp.click('#algoClose'); web.close(); srv.shutdown()

    if want('app'):
        launch(pg, 'instructional', 'A')
        # nearest open floor to the patient: walk left from the torso until nothing is under the pointer
        edge = pg.evaluate('()=>{const s=__ICT.casePlayer.scene;let [x,y]=s.screenOf("torso");while(s.pick(x,y))x-=2;return [x,y]}')
        def release(x, y):
            b = pg.locator('#cpTray [data-tool="gloves"]').bounding_box()
            pg.mouse.move(b['x'] + b['width'] / 2, b['y'] + b['height'] / 2); pg.mouse.down(); pg.mouse.move(x, y, steps=6); pg.mouse.up()
        release(edge[0] - 200, edge[1]); check('a clear miss says so and changes nothing', not ans(pg)['gloves'] and pg.locator('#cpPanel .cp-miss').count() == 1)
        release(edge[0] - 8, edge[1]); check('a near miss counts and clears the message', ans(pg)['gloves'] and pg.locator('#cpPanel .cp-miss').count() == 0)
        link = pg.locator('#cpPanel [data-cp="exit"]').bounding_box(); check('exit is at least 44 px', link['width'] >= 44 and link['height'] >= 44, str(link))
        pg.click('#cpPanel [data-cp="exit"]'); check('exit asks before ending a run', pg.locator('#cpPanel .cp-leave').is_visible() and pg.locator('#case').is_visible())
        shot(pg, 'exit_confirm'); pg.click('#cpPanel [data-cp="stay"]')
        check('keep going stays in the same run', pg.locator('#cpPanel .cp-leave').count() == 0 and ans(pg)['gloves'])
        pg.click('#cpPanel [data-cp="exit"]'); pg.click('#cpPanel [data-cp="leave"]'); pg.wait_for_selector('#case', state='hidden', timeout=10000)
        check('end run returns to the app', pg.locator('#shell').is_visible())

        pg.set_viewport_size({'width': 375, 'height': 812}); launch(pg, 'instructional', 'A')
        box = lambda q: pg.locator(q).bounding_box()
        gl, tray, panel = box('#gl'), box('#cpTray'), box('#cpPanel')
        check('phone: patient, tray and panel stack without overlap', gl['y'] + gl['height'] <= tray['y'] + 1 and tray['y'] + tray['height'] <= panel['y'] + 1 and panel['y'] + panel['height'] <= 813, str((gl, tray, panel)))
        tools = [t.bounding_box() for t in pg.locator('#cpTray [data-tool]').all()]
        check('phone: every tray item is on screen', all(t['x'] >= 0 and t['x'] + t['width'] <= 376 and t['y'] + t['height'] <= tray['y'] + tray['height'] + 1 for t in tools), str(tools))
        drag(pg, 'gloves', 'torso'); check('phone: gloves can be dragged onto the patient', ans(pg)['gloves'] is True)
        check('phone: next step button is reachable', box('#cpPanel [data-cp="next"]')['y'] + 30 <= 812)
        shot(pg, 'phone')
        # The textured patient is a separate file, so it only loads from a web server (a file:// page keeps the plain one).
        srv = serve()
        web = b.new_context(viewport={'width': 1280, 'height': 720}); login_stub(web); mock(web); wp = web.new_page(); skip_onb(wp, 'light'); set_mos(wp)
        wp.goto(f'http://127.0.0.1:{srv.server_port}/{os.path.basename(urlparse(URL).path)}#task-derm-0125'); wp.wait_for_selector('#taskBody .launch', timeout=60000)
        wp.click('#taskBody [data-mode="instructional"]'); wp.wait_for_selector('#cpCase', timeout=60000); wp.click('#cpPanel [data-cp="begin"]')
        try: wp.wait_for_function('()=>__ICT.casePlayer.scene.textured()', timeout=60000); dressed = True
        except Exception: dressed = False
        check('textured patient loads from the web server', dressed); web.close(); srv.shutdown()
    if want('touch'): # a call or a system gesture takes the touch away in the middle of a drag
        tc = b.new_context(viewport={'width': 1366, 'height': 768}, has_touch=True); login_stub(tc); mock(tc); tp = tc.new_page(); skip_onb(tp, 'light'); set_mos(tp); tp.on('pageerror', lambda e: errs.append(str(e))); launch(tp, 'instructional', 'A')
        cdp = tc.new_cdp_session(tp); touch = lambda kind, *at: cdp.send('Input.dispatchTouchEvent', {'type': kind, 'touchPoints': [{'x': at[0], 'y': at[1]}] if at else []})
        t = tp.locator('#cpTray [data-tool="gloves"]').bounding_box(); x, y = tp.evaluate('()=>__ICT.casePlayer.scene.screenOf("torso")'); up = "()=>!document.querySelector('.cp-ghost').hidden"
        touch('touchStart', t['x'] + t['width'] / 2, t['y'] + t['height'] / 2); touch('touchMove', t['x'] - 30, t['y'] - 60); touch('touchMove', x, y); held = tp.evaluate(up); touch('touchCancel'); tp.wait_for_timeout(200)
        check('an interrupted drag goes back to the tray', held and not tp.evaluate(up), (held, tp.evaluate(up)))
        touch('touchStart', x, y); touch('touchEnd'); tp.wait_for_timeout(200); check('and the next tap on the patient does not use it', ans(tp)['gloves'] is not True); tc.close()
    if want('feet'): # measured on his real foot surface: every point the foot and toe bones move, as drawn on the screen
        EXTENT = """()=>{const R=__ICT.R,g=document.querySelector('#gl').getBoundingClientRect(),P=document.querySelector('#cpPanel').getBoundingClientRect(),T=document.querySelector('#cpTray').getBoundingClientRect(),out={};let n=0;
          R.scene.traverse((o)=>{if(!o.isSkinnedMesh||!o.visible)return;const si=o.geometry.getAttribute('skinIndex'),sw=o.geometry.getAttribute('skinWeight'),pos=o.geometry.getAttribute('position'),side=o.skeleton.bones.map((b)=>/^(foot|ball)_l/.test(b.name)?'l':/^(foot|ball)_r/.test(b.name)?'r':'');
            for(let i=0;i<pos.count;i+=3){let s='';for(let k=0;k<4;k++)if(sw.getComponent(i,k)>0.5)s=side[si.getComponent(i,k)];if(!s)continue;const v=new o.position.constructor();o.getVertexPosition(i,v);v.applyMatrix4(o.matrixWorld);const p=R.project(v),e=out[s]||=[1e9,1e9,-1e9,-1e9];n++;
              e[0]=Math.min(e[0],p.x+g.left);e[1]=Math.min(e[1],p.y+g.top);e[2]=Math.max(e[2],p.x+g.left);e[3]=Math.max(e[3],p.y+g.top)}});
          const phone=innerWidth<=700;return {feet:[out.l,out.r].map((e)=>e&&e.map(Math.round)),n,free:[phone?0:Math.round(P.right),0,innerWidth,Math.round(T.top)]}}"""
        fc = b.new_context(viewport={'width': 1280, 'height': 800}, reduced_motion='reduce'); login_stub(fc); mock(fc); fp = fc.new_page(); skip_onb(fp, 'light'); set_mos(fp); fp.on('pageerror', lambda e: errs.append(str(e))); launch(fp, 'instructional', 'A')
        for w, h in ((744, 1133), (820, 1180), (912, 1368), (1024, 1366), (1000, 1000), (1024, 768), (1180, 820), (1280, 800), (1920, 1080), (390, 844), (844, 390)):
            fp.set_viewport_size({'width': w, 'height': h}); fp.wait_for_timeout(250); fp.evaluate("()=>__ICT.R.flyTo('site')"); fp.wait_for_timeout(150); settle(fp); r = fp.evaluate(EXTENT); x0, y0, x1, y1 = r['free']
            check(f'{w}x{h}: both feet are in view, with room at the panel, the tray and the edges', all(e and e[0] >= x0 + 14 and e[1] >= y0 + 14 and e[2] <= x1 - 14 and e[3] <= y1 - 14 for e in r['feet']), r)
            if os.environ.get('FEET_SHOTS'): fp.screenshot(path=os.path.join(os.environ['FEET_SHOTS'], f'feet-{w}x{h}.png'))
        # and the real step at one of those sizes: gloves on, boots and socks off, then a tap on the area counts as looking
        fp.set_viewport_size({'width': 820, 'height': 1180}); fp.click('#cpPanel [data-cp="exit"]'); fp.click('#cpPanel [data-cp="leave"]'); fp.wait_for_selector('#case', state='hidden'); launch(fp, 'evaluation', 'A'); fp.click('#cpTray [data-tool="gloves"]'); act(fp, 'examine')
        for x in run_(fp)['c']['expose']: fp.click(f'#cpPanel [data-kind="remove"][data-v="{x}"]')
        settle(fp); r = fp.evaluate(EXTENT); x0, y0, x1, y1 = r['free']
        if os.environ.get('FEET_SHOTS'): fp.screenshot(path=os.path.join(os.environ['FEET_SHOTS'], 'exam-820x1180.png'))
        fp.mouse.click(*fp.evaluate('()=>__ICT.casePlayer.scene.screenOf("site")')); settle(fp)
        check('820x1180: in the exam both bare feet are in view, and a tap on the area looks at it', all(e and e[0] >= x0 + 14 and e[2] <= x1 - 14 and e[3] <= y1 - 14 for e in r['feet']) and ans(fp)['looked'] is True, (r, ans(fp).get('looked')))
        fc.close()
    check('no page errors', not errs, '; '.join(errs))
    b.close()

print(f'\n{len(fails)} failed' if fails else '\nall dermatology checks passed')
sys.exit(1 if fails else 0)
