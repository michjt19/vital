# tasks_ui.py — the Tasks page: one status per card in the same words as Home, neediest first, tabs with counts, and it fits a phone.
# Always tests dist/, the shipped task list. Mocked Supabase REST (no network). catalog_ui.py covers the all-tasks build.
# Run from repo root after a build: python ict-sim-engine/tests/tasks_ui.py  (exit code)
import datetime, json, os, pathlib, re, sys, time
sys.stdout.reconfigure(encoding='utf-8')
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(__file__))
from eng_common import ARGS, login_stub, skip_onb, set_mos, ONBOARDED_ROWS

URL = (pathlib.Path(__file__).resolve().parent.parent / 'engine' / 'dist' / 'ict_sim_engine.html').as_uri()
DAY = 86400000; NOW = int(time.time() * 1000)
SHOTS = os.environ.get('TASK_SHOTS')  # folder for pictures (optional)
fails = []
def check(name, cond, extra=''):
    print(('PASS ' if cond else 'FAIL ') + name + (f'  [{extra}]' if extra and not cond else ''))
    if not cond: fails.append(name)
def long(ms): d = datetime.datetime.fromtimestamp(ms / 1000); return f'{d:%B} {d.day}, {d.year}'
n = [0]
def ev(type_, ts, **k): n[0] += 1; return {'id': n[0], 'uuid': f't{n[0]}', 'type': type_, 'ts': int(ts), **k}
def run(ict, days, mode, go=False, **k): return ev('run.completed', NOW - days * DAY, ict=ict, mode=mode, go=go, time=240, errors=0 if go else 2, **k)
def passed(ict, days): return [run(ict, days, 'evaluation', True), ev('ict.completed', NOW - days * DAY + 1000, ict=ict, version='1.0.0')]
MISS = {'M1': 'GO', 'M2': 'NO-GO', 'M3': 'GO', 'M4': 'NO-GO'}
MIXED = [*passed('gi-0239', 40), run('gi-0239', 2, 'evaluation', measures=MISS), *passed('tele-0167', 345), *passed('derm-0125', 4), run('gyn-0165', 1, 'instructional')]  # gi: passed, then missed
def open_tasks(b, events, vp=(1440, 900), theme='light'):
    ctx = b.new_context(viewport={'width': vp[0], 'height': vp[1]}, locale='en-GB', reduced_motion='reduce'); login_stub(ctx)
    ctx.route('**/rest/v1/**', lambda r: r.fulfill(status=204, body='') if r.request.method != 'GET' else r.fulfill(status=200, content_type='application/json', body=ONBOARDED_ROWS if '/training_events' in r.request.url else '[]'))
    ctx.add_init_script('localStorage.setItem("ictse.events.v1", %s)' % json.dumps(json.dumps({'schema': 1, 'learner': {'id': 'L-TEST', 'name': 'Example', 'unit': 'A Co', 'rank': 'SPC'}, 'events': sorted(events, key=lambda e: e['ts'])})))
    pg = ctx.new_page(); pg.set_default_timeout(15000); skip_onb(pg, theme); set_mos(pg); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(URL + '#catalog'); pg.wait_for_selector('#catList .tcard', timeout=60000)
    try: pg.wait_for_function("()=>document.querySelectorAll('#catList .tim img').length===document.querySelectorAll('#catList .tcard').length", timeout=8000)
    except Exception: pass
    pg.wait_for_timeout(300); return ctx, pg, errs
tags = lambda pg: [x.strip() for x in pg.locator('#catList .htag').all_inner_texts()]
ids = lambda pg: pg.locator('#catList .tcard a').evaluate_all('e=>e.map(x=>x.getAttribute("href").replace("#task-",""))')
tabs = lambda pg: [re.sub(r'\s+', ' ', x).strip() for x in pg.locator('#catTabs button').all_inner_texts()]
fits = lambda pg: pg.evaluate("()=>{const m=document.querySelector('#shellMain');return document.documentElement.scrollWidth<=innerWidth&&m.scrollWidth<=m.clientWidth}")
def shot(pg, name):
    if SHOTS: pg.screenshot(path=os.path.join(SHOTS, name + '.png'))

with sync_playwright() as p:
    b = p.chromium.launch(args=ARGS)
    ctx, pg, errs = open_tasks(b, MIXED); shot(pg, 'tasks')
    check('one status per card, neediest first', tags(pg) == ['NO-GO', 'In progress', 'Due soon', 'Not started', 'GO'] and ids(pg) == ['gi-0239', 'gyn-0165', 'tele-0167', 'dental-0168', 'derm-0125'], (tags(pg), ids(pg)))
    check('status tags are small, and the page name matches the menu', all(h < 34 for h in pg.locator('#catList .htag').evaluate_all('e=>e.map(x=>x.offsetHeight)')) and pg.inner_text('#crumbs').strip() == re.sub(r'\s*\d+$', '', pg.inner_text('#side [data-nav="catalog"]')).strip(), pg.inner_text('#crumbs'))
    text = pg.inner_text('#catList')
    check('a task passed before and missed later says NO-GO, as on Home', f'Tested {long(NOW - 2 * DAY)}. Missed 2 of 4 measures.' in text and 'GO · current' not in text, text[:300])
    check('due soon says it is still a GO, with a month-first date', re.search(r'Still GO\. Sustain by [A-Z][a-z]+ \d+, 20\d\d', text), text)
    check('tabs with counts', tabs(pg) == ['All 5', 'Needs work 2', 'Due soon 1', 'Not started 1', 'GO 1'], tabs(pg))
    for name, want in (('Needs work', ['gi-0239', 'gyn-0165']), ('Due soon', ['tele-0167']), ('Not started', ['dental-0168']), ('GO', ['derm-0125'])):
        pg.locator('#catTabs button', has_text=re.compile('^' + name)).click()
        check(f'tab {name}: only those tasks, tab marked, focus stays', ids(pg) == want and pg.locator('#catTabs [aria-pressed=true]').inner_text().startswith(name) and pg.evaluate("document.activeElement.matches('#catTabs [aria-pressed=true]')"), ids(pg))
    pg.fill('#topSearch', 'gastro'); check('search looks at every task, not only the pressed tab', ids(pg) == ['gi-0239'] and tabs(pg)[0] == 'All 1' and '1 matching' in pg.inner_text('#catSummary'), (ids(pg), tabs(pg)))
    pg.fill('#topSearch', 'zzzz'); check('a search that matches nothing: no row of zeros, and a way out', pg.locator('#catTabs').is_hidden() and pg.inner_text('#catList').startswith('No ICTs match.') and pg.is_visible('#catClear'), pg.inner_text('#catList'))
    pg.click('#catClear'); check('Clear search: every task is back, the box is empty and ready to type in', len(ids(pg)) == 5 and pg.is_visible('#catTabs') and pg.evaluate("()=>[document.activeElement.id,document.querySelector('#topSearch').value]") == ['topSearch', ''], ids(pg))
    pg.fill('#topSearch', 'gastro'); pg.fill('#topSearch', ''); check('clearing the search brings every task back', len(ids(pg)) == 5 and pg.inner_text('#catSummary') == '')
    bb = pg.locator('#catList .tcard .tim').first.bounding_box(); pg.mouse.click(bb['x'] + bb['width'] / 2, bb['y'] + 60); pg.wait_for_function("()=>location.hash==='#task-gi-0239'", timeout=8000); check('the whole card opens the task', True)
    check('no page errors', not errs, '; '.join(errs)); ctx.close()

    # My training and its printed copy use the same words, from the same record
    ctx, pg, errs = open_tasks(b, MIXED); pg.evaluate("()=>{window.print=()=>{};location.hash='#records'}"); pg.wait_for_selector('#recTable td', timeout=20000); pg.wait_for_timeout(300)
    want = {'gi-0239': 'NO-GO', 'gyn-0165': 'In progress', 'tele-0167': 'Due soon', 'dental-0168': 'Not started', 'derm-0125': 'GO'}
    got = dict(pg.locator('#recTable tr:has(.htag)').evaluate_all("e=>e.map(r=>[r.querySelector('a').getAttribute('href').replace('#task-',''),r.querySelector('.htag').textContent.trim()])"))
    check('My training: the same status words as Tasks', got == want and 'GO · current' not in pg.inner_text('#v-records') and 'Sustain soon' not in pg.inner_text('#v-records'), got); pg.set_viewport_size({'width': 1440, 'height': 1180}); shot(pg, 'my-training')
    rd = pg.inner_text('#dReadyTxt'); check('the ready number leaves out a task missed since its GO, so it matches the table', 'GO on 2 of 5 tasks' in rd and '1 needs sustainment' in rd and '40%' in pg.inner_text('#dRing') and '2/ 5' in pg.inner_text('#dKpis'), rd)
    LONG = re.compile(r'^(—|(January|February|March|April|May|June|July|August|September|October|November|December) \d{1,2}, \d{4})$')
    ds = pg.locator('#recTable td[data-l="Completed"],#recTable td[data-l="Sustain by"]').all_inner_texts(); check('My training: dates are month first, like December 23, 2026', len(ds) == 10 and all(LONG.match(d.strip()) for d in ds), ds)
    wide = {}
    for w in (1024, 820): pg.set_viewport_size({'width': w, 'height': 900}); pg.wait_for_timeout(150); wide[w] = pg.evaluate("()=>{const e=document.querySelector('#recTable .tablewrap');return e.scrollWidth-e.clientWidth}")
    check('My training: the table fits on smaller screens', all(v <= 1 for v in wide.values()), wide)
    pg.click('#v-records [data-act="printtx"]'); pr = pg.evaluate("()=>[...document.querySelectorAll('#printRec tr')].slice(1).map(r=>r.children[1].textContent.trim())"); check('the printed transcript uses them too', sorted(pr) == sorted(want.values()), pr)
    pg.set_viewport_size({'width': 390, 'height': 844}); pg.wait_for_timeout(200); check('My training on a phone: nothing wider than the screen', fits(pg) and not errs, errs); pg.locator('#recTable').scroll_into_view_if_needed(); shot(pg, 'my-training-phone'); ctx.close()

    ctx, pg, errs = open_tasks(b, passed('tele-0167', 345)); pg.click('#catTabs [data-cattab="go"]'); empty = pg.inner_text('#catList')
    check('the empty GO tab never tells someone with a GO due soon that they have none', 'No tasks here right now.' in empty and 'No GO yet' not in empty, empty); ctx.close()
    ctx, pg, errs = open_tasks(b, [], (390, 844)); shot(pg, 'tasks-new-phone')
    check('no runs yet: all Not started, in the list order', tags(pg) == ['Not started'] * 5 and tabs(pg)[:2] == ['All 5', 'Needs work 0'], (tags(pg), ids(pg)))
    pg.locator('#catTabs button').nth(1).click(); check('an empty tab says so', 'Nothing needs work right now.' in pg.inner_text('#catList')); check('phone: nothing wider than the screen', fits(pg) and not errs, errs); ctx.close()
    # a task's own page: on a phone the Start box comes first; on a laptop it stays beside the conditions
    TOPS = "()=>{const g=document.querySelector('#taskBody .tdgrid'),y=(e)=>Math.round(e.getBoundingClientRect().top),start=g.querySelector('.launch').closest('.card');return {start:y(start),others:[...g.querySelectorAll('.card,.callout')].filter(e=>e!==start).map(y),left:start.getBoundingClientRect().left>g.querySelector('.cs').getBoundingClientRect().right,bottom:g.querySelector('.launch').getBoundingClientRect().bottom}}"
    for w, h in ((390, 844), (1440, 900)):
        ctx, pg, errs = open_tasks(b, [], (w, h)); bad = []
        for t in ids(pg):
            pg.evaluate('h=>{location.hash=h}', f'#task-{t}'); pg.wait_for_selector(f'#taskBody [data-launch="{t}"]'); m = pg.evaluate(TOPS)
            if not ((m['start'] < min(m['others']) and m['bottom'] <= h) if w == 390 else (m['left'] and m['start'] == min(m['others']))) or not fits(pg): bad.append((t, m))
        check(f'{w}x{h}: every task page ' + ('starts with the Start box, all of it on the first screen' if w == 390 else 'keeps the Start box beside the conditions'), not bad and not errs, (bad, errs)); ctx.close()
    for w, h, th in ((390, 844, 'light'), (320, 640, 'light'), (1024, 768, 'dark')):
        ctx, pg, errs = open_tasks(b, MIXED, (w, h), th); shot(pg, f'tasks-{w}')
        box = pg.locator('#catList .tcard').evaluate_all('e=>e.map(x=>[Math.round(x.getBoundingClientRect().x),x.scrollWidth<=x.clientWidth+1])'); clip = pg.locator('#catList .htag, #catList .ttl, #catList .tnote').evaluate_all("e=>e.filter(x=>{const c=x.closest('.tcard').getBoundingClientRect(),r=x.getBoundingClientRect();return r.right>c.right||r.left<c.left}).length")
        check(f'{w}x{h}: fits, nothing cut off' + (', two cards across' if w == 390 else ''), fits(pg) and all(x[1] for x in box) and clip == 0 and not errs and (w != 390 or len({x[0] for x in box}) == 2), (box, clip, errs)); ctx.close()
    b.close()
print('\nALL PASS' if not fails else f'\n{len(fails)} FAILED: ' + ', '.join(fails)); sys.exit(1 if fails else 0)
