# confidence_ui.py — Phase 3.2 pre/post confidence questions (never blocking, null when skipped).
# Run from repo root after a build: python ict-sim-engine/tests/confidence_ui.py   (exit code = result)
import os, sys
sys.stdout.reconfigure(encoding='utf-8')
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(__file__))
from eng_common import URL, ARGS, login_stub, skip_onb

fails = []
def check(name, cond, extra=''):
    print(('PASS ' if cond else 'FAIL ') + name + (f'  [{extra}]' if extra and not cond else ''))
    if not cond: fails.append(name)

FINISH = "()=>{const b=document.getElementById('dbgSkip');for(let i=0;i<40&&__ICT.S&&!__ICT.S.finished;i++)b.click();return !!__ICT.S.finished}"
LAST = "t=>__ICT.store.events.filter(e=>e.type===t).slice(-1)[0]||null"

with sync_playwright() as p:
    b = p.chromium.launch(args=ARGS); ctx = b.new_context(viewport={'width': 1280, 'height': 860}); login_stub(ctx)
    pg = ctx.new_page(); skip_onb(pg, 'light'); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(URL + '#ict-skill-tourniquet'); pg.wait_for_selector('#iStart', timeout=60000)
    check('intro: confidence row visible for evaluation', pg.locator('#confPre').is_visible())
    pg.check('input[name=mode][value=instructional]', force=True); check('intro: hidden for practice', pg.locator('#confPre').is_hidden())
    pg.check('input[name=mode][value=evaluation]', force=True)
    pg.click('#confPre [data-conf="2"]'); pg.click('#confPre [data-conf="4"]')
    check('intro: one choice at a time', pg.eval_on_selector_all('#confPre [aria-pressed=true]', 'es=>es.map(e=>e.dataset.conf)') == ['4'])
    pg.click('#iStart'); pg.wait_for_function('()=>__ICT.S&&__ICT.S.running', timeout=20000)
    check('run: pre recorded on state', pg.evaluate('__ICT.S.confPre') == 4)
    check('run: finishes', pg.evaluate(FINISH))
    rc = pg.evaluate(LAST, 'run.completed'); check('run.completed carries confidence_pre: 4', rc and rc.get('confidence_pre') == 4, rc)
    pg.wait_for_selector('#confPost [data-conf]', timeout=10000)
    pg.click('#confPost [data-conf="5"]')
    c = pg.evaluate(LAST, 'run.confidence')
    check('post: run.confidence linked to the run', c and c['run'] == rc['uuid'] and c['confidence_post'] == 5 and c['ict'] == 'skill-tourniquet', c)
    check('post: replaced by thank-you, cannot answer twice', 'recorded' in pg.inner_text('#confPost') and pg.locator('#confPost [data-conf]').count() == 0)
    # retry from debrief: question not shown → field omitted (not null)
    pg.click('#s-debrief [data-a="eval"]'); pg.wait_for_function('()=>__ICT.S&&__ICT.S.running', timeout=20000); pg.evaluate(FINISH)
    rc2 = pg.evaluate(LAST, 'run.completed'); check('debrief retry: confidence_pre omitted (not asked)', rc2['uuid'] != rc['uuid'] and 'confidence_pre' not in rc2, rc2)
    # skipped pre (shown, not tapped) → null
    pg.evaluate("()=>{location.hash='#catalog'}"); pg.wait_for_timeout(500); pg.goto(URL + '#ict-skill-tourniquet'); pg.wait_for_selector('#iStart', timeout=60000)
    pg.click('#iStart'); pg.wait_for_function('()=>__ICT.S&&__ICT.S.running', timeout=20000); pg.evaluate(FINISH)
    rc3 = pg.evaluate(LAST, 'run.completed'); check('skipped pre is null', 'confidence_pre' in rc3 and rc3['confidence_pre'] is None, rc3)
    # practice targets via test hook never carry the field
    pg.evaluate("()=>__ICT.runner.startSim('evaluation',[2])"); pg.evaluate(FINISH)
    check('xAPI export excludes run.confidence', pg.evaluate("()=>__ICT.store.toXapi({}).every(s=>s.context.extensions['urn:ictse:event']!=='run.confidence')"))
    check('no page errors', not errs, errs)
    b.close()

print('FAILED: ' + ', '.join(fails) if fails else 'ALL PASS'); sys.exit(1 if fails else 0)
