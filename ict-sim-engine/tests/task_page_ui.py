# task_page_ui.py — a task's own page: status and start buttons first (same words and order as Home), readable text, nothing empty.
# Always tests dist/, the shipped task list. Mocked Supabase REST (no network). d4_ui.py covers the hands-on version of this page.
# Run from repo root after a build: python ict-sim-engine/tests/task_page_ui.py  (exit code; TASK_PAGE_SHOTS=folder for pictures)
import json, os, pathlib, sys, time
sys.stdout.reconfigure(encoding='utf-8')
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(__file__))
from eng_common import ARGS, login_stub, skip_onb, set_mos, ONBOARDED_ROWS

URL = (pathlib.Path(__file__).resolve().parent.parent / 'engine' / 'dist' / 'ict_sim_engine.html').as_uri()
DAY = 86400000; NOW = int(time.time() * 1000); SHOTS = os.environ.get('TASK_PAGE_SHOTS'); fails = []; n = [0]
def check(name, cond, extra=''):
    print(('PASS ' if cond else 'FAIL ') + name + (f'  [{extra}]' if extra and not cond else ''))
    if not cond: fails.append(name)
def ev(type_, ts, **k): n[0] += 1; return {'id': n[0], 'uuid': f'p{n[0]}', 'type': type_, 'ts': int(ts), **k}
def run(ict, days, mode, go=False, **k): return ev('run.completed', NOW - days * DAY, ict=ict, mode=mode, go=go, time=240, errors=0 if go else 2, **k)
def passed(ict, days): return [run(ict, days, 'evaluation', True), ev('ict.completed', NOW - days * DAY + 1000, ict=ict, version='1.0.0')]
MISS = run('derm-0125', 2, 'evaluation', errorLog=[{'step': 'P1', 'code': c, 'critical': True} for c in ('DERM_PROTOCOL', 'DERM_NO_REVIEW')], measures={'M1': 'NO-GO', 'M2': 'GO', 'M3': 'NO-GO', 'M4': 'GO'}, info={'case': 'A'})
def open_task(b, task, events, vp=(390, 844), theme='light'):
    ctx = b.new_context(viewport={'width': vp[0], 'height': vp[1]}, reduced_motion='reduce'); login_stub(ctx)
    ctx.route('**/rest/v1/**', lambda r: r.fulfill(status=204, body='') if r.request.method != 'GET' else r.fulfill(status=200, content_type='application/json', body=ONBOARDED_ROWS if '/training_events' in r.request.url else '[]'))
    ctx.add_init_script('localStorage.setItem("ictse.events.v1", %s)' % json.dumps(json.dumps({'schema': 1, 'learner': {'id': 'L-TEST', 'name': 'Example', 'unit': 'A Co', 'rank': 'SPC'}, 'events': sorted(events, key=lambda e: e['ts'])})))
    pg = ctx.new_page(); pg.set_default_timeout(15000); skip_onb(pg, theme); set_mos(pg); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(URL + f'#task-{task}'); pg.wait_for_selector('#taskBody .launch', timeout=60000); pg.wait_for_timeout(300); return ctx, pg, errs
starts = lambda pg: pg.locator('#taskBody .launch [data-launch]').evaluate_all("e=>e.map(x=>[x.dataset.mode,x.querySelector('b').textContent])")
fits = lambda pg: pg.evaluate("()=>{const m=document.querySelector('#shellMain');return document.documentElement.scrollWidth<=innerWidth&&m.scrollWidth<=m.clientWidth}")
bottom = lambda pg: pg.locator('#taskBody .launch [data-launch]').evaluate_all('e=>Math.max(...e.map(x=>x.getBoundingClientRect().bottom))')
SMALL = """()=>[...document.querySelectorAll('#taskBody *')].filter(e=>e.offsetParent&&!e.closest('.htag')&&[...e.childNodes].some(x=>x.nodeType===3&&x.textContent.trim())&&parseFloat(getComputedStyle(e).fontSize)<16).map(e=>e.textContent.trim().slice(0,30))"""
# contrast of the second button's outline against its card
EDGE = """()=>{const rgb=(c)=>c.match(/[\\d.]+/g).slice(0,3).map(Number),lum=(c)=>{const [r,g,b]=rgb(c).map(v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4});return .2126*r+.7152*g+.0722*b};
const s=getComputedStyle(document.querySelectorAll('#taskBody .launch .opt')[1]),a=lum(s.borderTopColor),b=lum(getComputedStyle(document.querySelector('#taskBody .tdtop')).backgroundColor);return (Math.max(a,b)+.05)/(Math.min(a,b)+.05)}"""
P, T, M = ['instructional', 'Practice'], ['evaluation', 'Take the test'], ['missed', 'Practice what you missed']
PA, TA, ALL = ['instructional', 'Practice again'], ['evaluation', 'Test again'], ['instructional', 'Practice the whole task']
STATES = [('new', 'dental-0168', [], 'Not started', [P, T], ''), ('missed', 'derm-0125', [MISS], 'NO-GO on ', [M, TA, ALL], 'You missed two of the four measures.'),
          ('missed, then practiced', 'derm-0125', [MISS, run('derm-0125', 1, 'instructional')], 'NO-GO on ', [TA, M, ALL], 'Test again when you are ready.'),
          ('practiced', 'gyn-0165', [run('gyn-0165', 1, 'instructional')], 'In progress', [T, PA], 'Test yourself when you are ready.'),
          ('due soon', 'tele-0167', passed('tele-0167', 345), 'Due soon', [PA, TA], 'Sustain by '), ('GO', 'gi-0239', passed('gi-0239', 4), 'GO', [PA, TA], 'You have a GO on this task.')]

with sync_playwright() as p:
    b = p.chromium.launch(args=ARGS)
    for name, task, events, tag, want, words in STATES:
        ctx, pg, errs = open_task(b, task, events); got = starts(pg); body = pg.inner_text('#taskBody'); first = pg.inner_text('#taskBody .htag').strip()
        check(f'{name}: status, and the start buttons in Home\'s order with one main button', first.startswith(tag) and got == want and pg.locator('#taskBody .launch .primary').count() == 1 and pg.locator('#taskBody .launch .opt').first.get_attribute('class') == 'opt primary', (first, got))
        check(f'{name}: words are about this task', words in body and 'every task' not in body, body[:400]); check(f'{name}: every start button is on the first phone screen', bottom(pg) <= 844, bottom(pg))
        check(f'{name}: fits, text is 16 or larger, no errors', fits(pg) and not pg.evaluate(SMALL) and not errs, (pg.evaluate(SMALL), errs))
        if SHOTS: pg.screenshot(path=os.path.join(SHOTS, f'task-{name.replace(", ", "-").replace(" ", "-")}.png'))
        ctx.close()
    for task in ('derm-0125', 'tele-0167'):
        ctx, pg, errs = open_task(b, task, [], (1440, 900)); heads = [x.strip() for x in pg.locator('#taskBody h2').all_inner_texts()]; body = pg.inner_text('#taskBody'); cautions = pg.evaluate("t=>__ICT.registry.get(t).pkg.TASK.cautions.length", task)
        check(f'{task}: conditions, standards, cautions only when there are any, references', heads == ['Conditions', 'Standards', *(['Cautions'] if cautions else []), 'References'] and (cautions > 0) == (task == 'derm-0125'), (heads, cautions))
        check(f'{task}: no box is empty, sources and the training-aid line are there', all(len(x.strip()) > 40 for x in pg.locator('#taskBody .tdinfo .card').all_inner_texts()) and 'Doctrine based' in body and 'VITAL supplements hands-on training.' in body and pg.locator('#taskBody [data-issue-ict]').count() == 1)
        check(f'{task}: the title takes focus, and fits', pg.evaluate("()=>document.activeElement.id") == 'tdTitle' and fits(pg) and not errs, errs); ctx.close()
    for w, h, th in ((320, 640, 'light'), (1024, 768, 'dark'), (390, 844, 'dark')):
        ctx, pg, errs = open_task(b, 'derm-0125', [MISS], (w, h), th); top = pg.locator('#taskBody .launch .primary b').bounding_box()
        check(f'{w}x{h} {th}: fits, the main button shows without scrolling, outlines are easy to see', fits(pg) and top['y'] + top['height'] < h and pg.evaluate(EDGE) >= 3 and not errs, (top, pg.evaluate(EDGE), errs))
        if SHOTS: pg.screenshot(path=os.path.join(SHOTS, f'task-{w}-{th}.png'))
        ctx.close()
    ctx, pg, errs = open_task(b, 'derm-0125', []); pg.click('#taskBody [data-mode="instructional"]'); pg.wait_for_selector('#cpPanel [data-cp="begin"]', timeout=60000); check('Practice opens the task', '#ict-derm-0125' in pg.evaluate('()=>location.hash') and not errs, (pg.evaluate('()=>location.hash'), errs)); ctx.close()
    b.close()
print('\nALL PASS' if not fails else f'\n{len(fails)} FAILED: ' + ', '.join(fails)); sys.exit(1 if fails else 0)
