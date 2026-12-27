# missed_ui.py — "Practice what you missed", end to end: it opens from Home, the task's own page and the results, lists this soldier's own
# misses, runs only those steps on the same patient with the rest done right, and ends in a practice record that never changes the NO-GO.
# Always tests dist/. Mocked Supabase REST (no network). Run from repo root after a build:
#   python ict-sim-engine/tests/missed_ui.py [flow results phone derm gyn tele dental gi]   (parts, so they can run side by side; none = all; exit code)
import functools, http.server, json, os, pathlib, re, sys, threading, time
sys.stdout.reconfigure(encoding='utf-8')
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(__file__))
from eng_common import ARGS, login_stub, skip_onb, set_mos, ONBOARDED_ROWS

# Served over http, as on the live site: the browser will not fetch the 3D patients for a page opened from a file.
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(pathlib.Path(__file__).resolve().parent.parent / 'engine' / 'dist')))
threading.Thread(target=server.serve_forever, daemon=True).start()
URL = f'http://127.0.0.1:{server.server_port}/ict_sim_engine.html'
NOW = int(time.time() * 1000); DAY = 86400000
SHOTS = os.environ.get('MISSED_SHOTS')  # folder for pictures (optional)
PARTS = sys.argv[1:] or ['flow', 'results', 'phone', 'derm', 'gyn', 'tele', 'dental', 'gi']
fails = []
def check(name, cond, extra=''):
    print(('PASS ' if cond else 'FAIL ') + name + (f'  [{extra}]' if extra and not cond else ''), flush=True)
    if not cond: fails.append(name)
def miss(ict, case, codes, measures=None, **k):
    return {'id': 1, 'uuid': f'test-{ict}-{case}', 'type': 'run.completed', 'ts': NOW - 2 * DAY, 'ict': ict, 'mode': 'evaluation', 'go': False, 'time': 240, 'errors': len(codes), 'errorLog': [{'step': 'P1', 'code': c, 'critical': True} for c in codes],
            'measures': measures or {'M1': 'NO-GO', 'M2': 'NO-GO', 'M3': 'GO', 'M4': 'GO'}, 'info': {'case': case}, **k}
def open_app(b, events, at='#dashboard', vp=(1440, 900), theme='light'):
    ctx = b.new_context(viewport={'width': vp[0], 'height': vp[1]}, reduced_motion='reduce'); login_stub(ctx)
    ctx.route('**/rest/v1/**', lambda r: r.fulfill(status=204, body='') if r.request.method != 'GET' else r.fulfill(status=200, content_type='application/json', body=ONBOARDED_ROWS if '/training_events' in r.request.url else '[]'))
    ctx.add_init_script('if(!localStorage.getItem("ictse.events.v1"))localStorage.setItem("ictse.events.v1", %s)' % json.dumps(json.dumps({'schema': 1, 'learner': {'id': 'L-TEST', 'name': 'Example', 'unit': 'A Co', 'rank': 'SPC'}, 'events': events})))
    pg = ctx.new_page(); skip_onb(pg, theme); set_mos(pg); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(URL + at); pg.wait_for_selector('#shellMain h1, #dNext h2', state='attached', timeout=25000); return ctx, pg, errs
P = '#cpPanel '
txt = lambda pg, s: re.sub(r'\s+', ' ', pg.inner_text(s)).strip() if pg.locator(s).count() else ''
stored = lambda pg: pg.evaluate("()=>__ICT.store.events.filter(e=>e.ts>%d)" % (NOW - DAY))
btns = lambda pg, s: pg.locator(s).evaluate_all('e=>e.map(x=>[x.dataset.mode||x.dataset.cp,x.textContent.trim()])')
def shot(pg, name):
    if SHOTS: pg.wait_for_function('()=>!__ICT.R.tweening', timeout=25000); pg.wait_for_timeout(250); pg.screenshot(path=os.path.join(SHOTS, name + '.png'))
def begin(pg): pg.wait_for_selector(P + '[data-cp="begin"]', timeout=25000); pg.click(P + '[data-cp="begin"]'); pg.wait_for_selector(P + '[data-cp="next"]')
def nxt(pg): pg.wait_for_timeout(520); pg.click(P + '[data-cp="next"]')  # the player ignores a second click within half a second
def pick(pg, kind, v): pg.click(f'{P}section[data-step] input[data-kind="{kind}"][value="{v}"]')
def choose(pg, kind, v): pg.select_option(f'{P}section[data-step] select[data-kind="{kind}"]', v)
# Writes the note from what the run itself found and did, the way a truthful learner would.
NOTE = '''()=>{const {pkg,run}=__ICT.casePlayer,{c,a}=run,v={complaint:c.noteComplaint,vitals:'base',findings:pkg.revealed(c,a),protocol:a.protocol,treatment:a.treatment,disposition:a.disposition,
  when:c.when,problem:a.problem,evac:a.evac,tooth:a.store,priority:a.priority,contact:a.line+'-'+a.mode,consultant:c.consultant,advice:c.advice,followup:a.followup,
  given:[...(a.airway?.includes('gauze')?['gauze']:[]),...a.given,...(a.fill?.includes('filling')?['filling']:[])]};
  (pkg.CONTENT.NOTE_EXTRA||[]).forEach(x=>v[x.id]=x.answer(c,a));
  document.querySelectorAll('#cpPanel section[data-step] [data-f]').forEach(el=>{const w=v[el.dataset.f];if(el.type==='checkbox')el.checked=w.includes(el.value);else el.value=w;el.dispatchEvent(new Event('change',{bubbles:true}))})}'''
def note(pg): pg.evaluate(NOTE); pg.click(P + '[data-cp="note"]')
FITS = "()=>{const p=document.querySelector('#cpPanel'),b=p.getBoundingClientRect();return document.documentElement.scrollWidth<=innerWidth&&p.scrollWidth<=p.clientWidth&&b.left>=0&&b.right<=innerWidth&&b.bottom<=innerHeight+1}"

with sync_playwright() as p:
    b = p.chromium.launch(args=ARGS)

    if 'flow' in PARTS:  # one soldier, from Home to a clean finish and back
        ctx, pg, errs = open_app(b, [miss('derm-0125', 'A', ['DERM_PROTOCOL', 'DERM_NO_REVIEW', 'DERM_RTD'], {'M1': 'NO-GO', 'M2': 'GO', 'M3': 'NO-GO', 'M4': 'GO'})])
        check('Home: the main button is Practice what you missed, then Test again', btns(pg, '#dNext [data-launch]') == [['missed', 'Practice what you missed'], ['evaluation', 'Test again']], btns(pg, '#dNext [data-launch]')); shot(pg, 'home')
        pg.goto(URL + '#task-derm-0125'); pg.wait_for_selector('#taskBody .launch')
        check('the task page offers it first', btns(pg, '#taskBody [data-launch]')[0][0] == 'missed' and 'Practice what you missed' in txt(pg, '#taskBody .launch') and '2 steps, coached' in txt(pg, '#taskBody .launch') and pg.locator('#taskBody .launch .primary').count() == 1, txt(pg, '#taskBody .launch')); shot(pg, 'task-page')
        pg.goto(URL + '#dashboard'); pg.click('#dNext [data-mode="missed"]'); pg.wait_for_selector(P + '.cp-plan', timeout=25000)
        plan = [re.sub(r'\s+', ' ', x) for x in pg.locator(P + '.cp-plan li').all_inner_texts()]
        check('the opening screen lists the steps and what was missed on each', plan == ['Pick the protocol Wrong ADTMC protocol', 'Decide where they go Self-care patient not reviewed with the supervising NCO Return-to-duty instructions or follow-up wrong or incomplete'], plan)
        check('it says which test, that the patient is the same, that earlier steps are done, and that practice does not change the NO-GO', all(s in txt(pg, P) for s in ('Earlier steps you did not miss are done for you.', 'Only a new test can.', 'From your test on ', 'Same patient, 2 steps', 'Practice does not change your NO-GO', 'supplements hands-on training')), txt(pg, P))
        check('nothing is recorded before Start', not [e for e in stored(pg) if e['type'] == 'run.started']); shot(pg, 'opening')
        begin(pg)
        check('step 1 of 2 is the first step missed, with what was missed', 'Step 1 of 2' in txt(pg, P + '.cp-stepn') and txt(pg, P + 'h2') == 'Pick the protocol' and txt(pg, P + '.cp-last') == 'On your test: wrong ADTMC protocol', txt(pg, P))
        check('same patient as the test', pg.evaluate('()=>__ICT.casePlayer.run.c.id') == 'A'); check('What you know so far is shut until opened', not pg.is_visible(P + '.cp-sofar h3'))
        pg.click(P + '.cp-sofar summary'); so = txt(pg, P + '.cp-sofar')
        check('it holds the step already done: the complaint and the answers, to read only', 'Ask about the complaint' in so and 'So what brings you in today?' in so and 'Do you have any allergies?' in so and pg.locator(P + '.cp-sofar :is(button,input,select)').count() == 0, so[:300]); shot(pg, 'step-1')
        choose(pg, 'protocol', 'J-9'); check('a wrong pick is still corrected at once', 'Incorrect.' in txt(pg, P + '.cp-fix')); check('and what was open stays open', pg.is_visible(P + '.cp-sofar h3'))
        choose(pg, 'protocol', 'J-6'); nxt(pg)
        check('next comes the second step missed, not the one after', 'Step 2 of 2' in txt(pg, P + '.cp-stepn') and txt(pg, P + 'h2') == 'Decide where they go', txt(pg, P + '.cp-stepn')); so = txt(pg, P + '.cp-sofar')
        check('the steps between were done: vital signs, treatment, recheck', all(w in so for w in ('Take vital signs', 'BP ', 'Antifungal cream', 'Recheck', 'Every 15 minutes')), so); shot(pg, 'step-2')
        a = pg.evaluate('()=>__ICT.casePlayer.run.a'); check('done right: nothing they did not do themselves counts against them', a['vitals'] and a['rechecked'] and a['treatment'] == 'antifungal' and pg.evaluate("()=>__ICT.casePlayer.run.log.length") == 1)
        pg.click(P + '[data-cp="prev"]'); check('Previous step goes back to the first missed step', txt(pg, P + 'h2') == 'Pick the protocol'); nxt(pg)
        pick(pg, 'disposition', 'rtd'); choose(pg, 'review', 'nco'); [pick(pg, 'returnIf', v) for v in pg.evaluate("()=>__ICT.casePlayer.pkg.CONTENT.RETURN_IF.filter(x=>x.ok).map(x=>x.v)")]; choose(pg, 'activity', 'none'); nxt(pg)
        end = txt(pg, P); check('it ends after the last missed step, with the steps and what needed a second try', 'Practice complete' in end and 'You practiced what you missed. Now test again' in end and pg.locator(P + '.cp-recap li').count() == 2 and pg.locator(P + '.cp-recap li.again').count() == 1, end); shot(pg, 'finish')
        check('Test again is the main button', btns(pg, P + 'footer button') == [['test', 'Test again'], ['again', 'Practice again'], ['exit', 'Done']] and pg.locator(P + 'footer .primary').inner_text() == 'Test again', btns(pg, P + 'footer button'))
        ev = [e for e in stored(pg) if e['type'] in ('run.started', 'run.completed', 'practice.completed', 'ict.completed')]
        check('stored as practice, with its steps and the test it came from; no run, no result', [e['type'] for e in ev] == ['run.started', 'practice.completed'] and ev[0]['practice'] is True and ev[1]['steps'] == ['protocol', 'disposition'] and ev[1]['run'] == 'test-derm-0125-A', ev)
        pg.click(P + '[data-cp="exit"]'); pg.wait_for_selector('#case', state='hidden'); pg.goto(URL + '#dashboard'); pg.wait_for_selector('#dNext h2')
        check('Home: still a NO-GO, and now leads with Test again', 'NO-GO on ' in txt(pg, '#dNext') and 'Test again when you are ready.' in txt(pg, '#dNext') and btns(pg, '#dNext [data-launch]') == [['evaluation', 'Test again'], ['missed', 'Practice what you missed']], txt(pg, '#dNext')); shot(pg, 'home-after')
        pg.goto(URL + '#records'); pg.wait_for_selector('#recAct li'); check('My training lists it', 'Practice what you missed' in txt(pg, '#recAct') and '2 steps' in txt(pg, '#recAct'), txt(pg, '#recAct'))
        check('flow: no page errors', not errs, '; '.join(errs)); ctx.close()
        # only the first step missed: nothing was done for them, so the screen must not say so
        ctx, pg, errs = open_app(b, [miss('derm-0125', 'B', ['DERM_NO_ALLERGY'])]); pg.click('#dNext [data-mode="missed"]'); pg.wait_for_selector(P + '.cp-plan', timeout=25000)
        check('only the first step missed: it does not say other steps are done', 'done for you' not in txt(pg, P) and 'one step' in txt(pg, P), txt(pg, P)); begin(pg); check('and there is nothing to read yet', pg.locator(P + '.cp-sofar').count() == 0 and not errs); ctx.close()
        # an older record that does not say which patient or what was missed
        ctx, pg, errs = open_app(b, [{k: v for k, v in miss('derm-0125', 'A', ['DERM_PROTOCOL']).items() if k not in ('info', 'errorLog')}])
        check('an older record offers the whole task instead', btns(pg, '#dNext [data-launch]') == [['instructional', 'Practice again'], ['evaluation', 'Test again']], btns(pg, '#dNext [data-launch]'))
        pg.goto(URL + '#task-derm-0125'); pg.wait_for_selector('#taskBody .launch'); check('and its task page is as before', [x[0] for x in btns(pg, '#taskBody [data-launch]')] == ['instructional', 'evaluation']); ctx.close()

    if 'results' in PARTS:  # a real test, ended at once: the button takes exactly what that test recorded
        ctx, pg, errs = open_app(b, [], '#task-gyn-0165'); pg.click('#taskBody [data-mode="evaluation"]'); pg.wait_for_selector(P + '[data-cp="begin"]', timeout=25000); pg.click(P + '[data-cp="begin"]')
        pg.click(P + '[data-cp="end"]'); pg.click(P + '[data-cp="go"]'); pg.wait_for_selector('.cp-panel.res h2')
        check('results: Practice what you missed, Test again, Done', btns(pg, P + 'footer button') == [['missed', 'Practice what you missed'], ['again', 'Test again'], ['exit', 'Done']], btns(pg, P + 'footer button')); shot(pg, 'results')
        fixes = pg.locator('.cp-fixes>li>b').all_inner_texts(); case = pg.evaluate('()=>__ICT.casePlayer.run.c.id'); pg.click(P + '[data-cp="missed"]'); pg.wait_for_selector(P + '.cp-plan')
        listed = pg.locator(P + '.cp-plan span').all_inner_texts(); check('it lists everything from "Fix these", and nothing else', set(listed) == set(fixes) and len(listed) == len(set(listed)), [fixes, listed])
        begin(pg); check('and starts coached, on the same patient', pg.evaluate("()=>[__ICT.casePlayer.run.mode,__ICT.casePlayer.run.c.id]") == ['instructional', case]); check('results: no page errors', not errs, '; '.join(errs)); ctx.close()

    if True:  # every patient of a task: with only the note missed, the player itself does every other step
        DOC = {'derm-0125': 'DERM_DOC_WRONG', 'gyn-0165': 'GYN_DOC_WRONG', 'tele-0167': 'TELE_DOC_WRONG', 'dental-0168': 'DENT_DOC_WRONG', 'gi-0239': 'GI_DOC_WRONG'}
        for ict, code in ((k, v) for k, v in DOC.items() if k.split('-')[0] in PARTS):
            for case in (['A', 'B'] if ict == 'derm-0125' else ['A', 'B', 'C']):
                ctx, pg, errs = open_app(b, [miss(ict, case, [code])], f'#task-{ict}'); pg.click('#taskBody [data-mode="missed"]'); begin(pg); name = f'{ict} {case}'
                left = pg.evaluate("()=>{const {pkg,run}=__ICT.casePlayer;return [pkg.forCase(pkg.CONTENT.FLOW,run.c).filter(f=>!pkg.stepDone(f.id,run.c,run.a)).map(f=>f.id),run.log.length,run.c.id]}")
                check(f'{name}: every other step is done right, on the same patient', left == [['note'], 0, case], left); check(f'{name}: opens on the note', 'Step 1 of 1' in txt(pg, P + '.cp-stepn') and txt(pg, P + 'h2') == 'Write the note')
                pg.click(P + '.cp-sofar summary'); so = txt(pg, P + '.cp-sofar'); facts = pg.evaluate("()=>{const {pkg,run}=__ICT.casePlayer;return [run.c.complaint,...pkg.CONTENT.VITAL_TOOLS.map(t=>run.c.readings[t][0])]}")
                check(f'{name}: what was found can be read: the complaint and all four vital signs', all(f in so for f in facts) and pg.locator(P + '.cp-sofar h3').count() == pg.evaluate("()=>{const {pkg,run}=__ICT.casePlayer;return pkg.forCase(pkg.CONTENT.FLOW,run.c).length-1}"), [facts, so[:400]])
                check(f'{name}: to read only, and it fits', pg.locator(P + '.cp-sofar :is(button,input,select,img[src=""])').count() == 0 and pg.evaluate(FITS)); shot(pg, f'note-{ict}-{case}')
                note(pg); check(f'{name}: the right note is accepted', not pg.locator(P + '.cp-fix').count() and pg.locator(P + '[data-cp="next"]').is_enabled(), txt(pg, P + '.cp-fix')); nxt(pg)
                check(f'{name}: finishes clean', 'You practiced what you missed.' in txt(pg, P) and 'Clean run' in txt(pg, P) and not errs, txt(pg, P)[:200] + '; '.join(errs)); ctx.close()

    if 'phone' in PARTS:
        for w, h, th in ((390, 844, 'light'), (320, 640, 'light'), (1024, 700, 'dark')):
            ctx, pg, errs = open_app(b, [miss('tele-0167', 'B', ['TELE_PACE_ORDER', 'TELE_READBACK', 'TELE_TREATMENT', 'TELE_NO_ALLERGY'])], vp=(w, h), theme=th)
            check(f'{w}: Home fits, with every word of its buttons', pg.evaluate("()=>document.documentElement.scrollWidth<=innerWidth&&[...document.querySelectorAll('#dNext button')].every(x=>x.scrollWidth<=x.clientWidth)")); shot(pg, f'{w}-home'); pg.click('#dNext [data-mode="missed"]'); pg.wait_for_selector(P + '.cp-plan', timeout=25000)
            check(f'{w}: the opening screen fits', pg.evaluate(FITS)); shot(pg, f'{w}-opening'); begin(pg); check(f'{w}: a step fits', pg.evaluate(FITS)); shot(pg, f'{w}-step')
            check(f'{w}: the four steps missed, in the order of the task', pg.evaluate("()=>{const r=__ICT.casePlayer.run;return r.plan.steps.map(s=>s.id).join()}") == 'ask,pace,call,treat'); check(f'{w}: no page errors', not errs, '; '.join(errs)); ctx.close()
    b.close()
print('\nALL PASS' if not fails else f'\n{len(fails)} FAILED: ' + ', '.join(fails)); sys.exit(1 if fails else 0)
