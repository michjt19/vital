# results_ui.py — the Results page after a sick-call Evaluation run: what to fix comes first, the rest is folded, each button goes
# where it says, and it fits a phone. Quick on purpose: it ends the run at once (NO-GO). derm_ui.py eval covers a worked NO-GO and a GO.
# Mocked Supabase REST (no network). Run from repo root after a build: python ict-sim-engine/tests/results_ui.py  (exit code)
import os, sys
sys.stdout.reconfigure(encoding='utf-8')
sys.path.insert(0, os.path.dirname(__file__))
from playwright.sync_api import sync_playwright
from eng_common import URL, ARGS, login_stub, skip_onb, set_mos, ONBOARDED_ROWS
SHOTS = os.environ.get('RESULT_SHOTS')  # folder for pictures (optional)
fails = []
def check(name, cond, extra=''):
    print(('PASS ' if cond else 'FAIL ') + name + (f'  [{extra}]' if extra and not cond else ''))
    if not cond: fails.append(name)
def shot(pg, name):
    if SHOTS: pg.screenshot(path=os.path.join(SHOTS, name + '.png'))
FITS = "()=>{const p=document.querySelector('#cpPanel'),b=p.getBoundingClientRect();return document.documentElement.scrollWidth<=innerWidth&&p.scrollWidth<=p.clientWidth&&b.left>=0&&b.right<=innerWidth&&b.bottom<=innerHeight+1}"
def open_run(b, vp, theme='light'):
    ctx = b.new_context(viewport={'width': vp[0], 'height': vp[1]}, reduced_motion='reduce'); login_stub(ctx)
    ctx.route('**/rest/v1/**', lambda r: r.fulfill(status=204, body='') if r.request.method != 'GET' else r.fulfill(status=200, content_type='application/json', body=ONBOARDED_ROWS if 'training_events' in r.request.url else '[]'))
    pg = ctx.new_page(); skip_onb(pg, theme); set_mos(pg); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(URL + '#task-derm-0125'); pg.wait_for_selector('#taskBody [data-launch="derm-0125"][data-mode="evaluation"]', timeout=60000)
    pg.click('#taskBody [data-launch="derm-0125"][data-mode="evaluation"]'); pg.wait_for_selector('#cpPanel [data-cp="begin"]', timeout=60000)
    pg.click('#cpPanel [data-cp="begin"]'); end(pg); return ctx, pg, errs
def end(pg):
    pg.click('#cpPanel [data-cp="end"]', timeout=60000); pg.click('#cpPanel [data-cp="go"]'); pg.wait_for_selector('.cp-panel.res h2')

with sync_playwright() as p:
    b = p.chromium.launch(args=ARGS)
    ctx, pg, errs = open_run(b, (1440, 900)); text = pg.inner_text('#cpPanel')
    check('focus lands on the heading', pg.evaluate("document.activeElement.closest('.cp-panel h2')!==null"))
    fixes, rows = pg.locator('.cp-fixes>li').count(), pg.locator('.cp-more>summary').all_inner_texts()
    ev = pg.evaluate("()=>__ICT.store.events.filter(e=>e.type==='run.completed').pop()"); missed = [m for m in ev['measures'].values() if m != 'GO']
    check('says Practice NO-GO and which patient', 'Practice NO-GO' in text and 'Patient' in pg.inner_text('.cp-verdict'), text[:120])
    check('the heading counts the measures that were missed', pg.inner_text('.cp-panel h2').startswith(f'You missed {"all" if len(missed) == 4 else str(len(missed)) + " of"} 4 measures.'), pg.inner_text('.cp-panel h2'))
    check('every mistake that failed a measure is listed once, numbered, with its fix', fixes == pg.evaluate("()=>new Set(__ICT.casePlayer.run.log.filter(e=>e.critical).map(e=>e.code+(e.detail||''))).size") and pg.locator('.cp-fixes>li>p').count() == fixes, fixes)
    check('the rest is folded', pg.locator('.cp-more[open]').count() == 0 and any('you missed' in r for r in rows) and any('Every step, in order' in r for r in rows), rows)
    pg.locator('.cp-more>summary', has_text='you missed').click(); check('Show opens the missed measures by name', pg.locator('.cp-more.bad .casemeasures li').count() == len(missed) and pg.locator('.cp-more.bad .casemeasures li').first.is_visible())
    check('the notice is there', 'VITAL supplements hands-on training. This is not a hands-on validation.' in text)
    check('buttons: Practice what you missed, Test again, Done', pg.locator('#cpPanel footer button').all_inner_texts() == ['Practice what you missed', 'Test again', 'Done'])
    pg.click('#cpPanel [data-cp="again"]'); pg.wait_for_selector('#cpPanel [data-cp="end"]'); check('Test again starts a new Evaluation run at the normal size', pg.evaluate("()=>__ICT.casePlayer.run.mode==='evaluation'&&!__ICT.casePlayer.run.done") and pg.locator('.cp-panel.res').count() == 0)
    end(pg); pg.click('#cpPanel [data-cp="missed"]'); pg.wait_for_selector('#cpPanel [data-cp="begin"][data-mode="missed"]'); check('Practice what you missed opens the list of missed steps', pg.is_visible('#cpPanel .cp-plan') and pg.locator('.cp-panel.res').count() == 0)
    pg.click('#cpPanel [data-cp="begin"]'); pg.wait_for_selector('#cpPanel [data-cp="next"]'); check('and it runs coached', pg.evaluate("()=>__ICT.casePlayer.run.mode") == 'instructional')
    check('no page errors', not errs, '; '.join(errs)); ctx.close()
    for w, h, th in ((390, 844, 'light'), (320, 640, 'light'), (1024, 700, 'dark')):
        ctx, pg, errs = open_run(b, (w, h), th); check(f'{w}x{h}: fits, with the buttons on screen', pg.evaluate(FITS) and all(x['y'] >= 0 and x['y'] + x['height'] <= h + 1 for x in (q.bounding_box() for q in pg.locator('#cpPanel footer button').all())), str([q.bounding_box() for q in pg.locator('#cpPanel footer button').all()]))
        shot(pg, f'all-missed-{w}'); pg.locator('#cpPanel footer [data-cp="exit"]').click(); pg.wait_for_selector('#case', state='hidden'); check(f'{w}x{h}: Done leaves the task', not errs, '; '.join(errs)); ctx.close()
    b.close()
print('\nALL PASS' if not fails else f'\n{len(fails)} FAILED: ' + ', '.join(fails)); sys.exit(1 if fails else 0)
