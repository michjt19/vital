# pulled_ui.py — the shipped build: only the rebuilt tasks are listed (LIVE below), pulled tasks stay blocked, old records still shown.
# Always tests dist/ (not ICT_URL). Run after a build: python ict-sim-engine/tests/pulled_ui.py
import json, os, pathlib, sys
sys.stdout.reconfigure(encoding='utf-8')
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(__file__))
from eng_common import ARGS, login_stub, skip_onb, set_mos, ONBOARDED_ROWS

URL = (pathlib.Path(__file__).resolve().parent.parent / 'engine' / 'dist' / 'ict_sim_engine.html').as_uri()
LIVE = ['derm-0125', 'gyn-0165', 'tele-0167', 'dental-0168', 'gi-0239']  # must match LIVE in src/catalog.js
fails = []
def check(name, cond, extra=''):
    print(('PASS ' if cond else 'FAIL ') + name + (f'  [{extra}]' if extra and not cond else ''))
    if not cond: fails.append(name)

OLD = {'ts': 1765100000000, 'type': 'run.completed', 'uuid': 'old-run-0001', 'ict': 'mh-0125', 'mode': 'evaluation', 'go': True, 'time': 200, 'errors': 0}
ROWS = json.dumps(json.loads(ONBOARDED_ROWS) + [{'payload': OLD, 'created_at': '2026-12-07T00:00:00Z'}])

def mock(ctx):
    def h(route):
        if route.request.method != 'GET': return route.fulfill(status=204, body='')
        body = ROWS if '/rest/v1/training_events' in route.request.url else '[]'
        route.fulfill(status=200, content_type='application/json', body=body)
    ctx.route('**/rest/v1/**', h)

with sync_playwright() as p:
    b = p.chromium.launch(args=ARGS)
    ctx = b.new_context(viewport={'width': 1280, 'height': 900}); login_stub(ctx); mock(ctx)
    pg = ctx.new_page(); skip_onb(pg, 'light'); set_mos(pg); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))

    pg.goto(URL + '#catalog'); pg.wait_for_selector('#v-catalog .tcard', timeout=60000)
    cards = pg.locator('#v-catalog .tcard a').evaluate_all("els => els.map(e => e.getAttribute('href'))")
    check('catalog: only the live tasks are listed', cards == [f'#task-{t}' for t in LIVE], str(cards))
    check('catalog: additional skills section hidden', pg.locator('#catSkillsSec').is_hidden())
    check(f'sidebar count is {len(LIVE)}', pg.inner_text('#navCount').strip() == str(len(LIVE)), pg.inner_text('#navCount'))
    for t in LIVE:
        pg.evaluate('h=>{location.hash=h}', f'#task-{t}'); pg.wait_for_selector(f'#taskBody [data-launch="{t}"]', timeout=10000)
        modes = pg.locator(f'#taskBody [data-launch="{t}"]').evaluate_all('els => els.map(e => e.dataset.mode)')
        check(f'{t}: task page offers Instruction and Evaluation', modes == ['instructional', 'evaluation'], str(modes))
    for link in ('#ict-mh-0125', '#task-io-0238', '#ict-skill-tourniquet', '#ict-tq-tfc'):
        pg.evaluate('h=>{location.hash=h}', link); pg.wait_for_function("()=>location.hash==='#catalog'", timeout=10000)
        check(f'{link} goes to the catalog', pg.evaluate('()=>!__ICT.runner.active'))
    pg.evaluate("()=>{location.hash='#dashboard'}"); pg.wait_for_selector('#dNext h2')
    home = pg.inner_text('#v-dashboard')
    check('home: offers a live task, all five shown once', pg.locator('#dNext [data-launch]').first.get_attribute('data-launch') in LIVE and pg.locator('#dMore li').count() == 4, home)
    pg.evaluate("()=>{location.hash='#records'}"); pg.wait_for_selector('#dKpis .kpi'); recs = pg.inner_text('#v-records')
    tiles = pg.locator('#dKpis .kpi').count(); tops = set(pg.locator('#dKpis .kpi').evaluate_all('els => els.map(e => Math.round(e.getBoundingClientRect().top))'))
    check('my training: no live task has a knowledge check, so four figures in one row and no "Knowledge pass"', tiles == 4 and len(tops) == 1 and 'Knowledge pass' not in recs, f'{tiles} tiles, rows {tops}')
    pg.set_viewport_size({'width': 390, 'height': 844}); pg.wait_for_timeout(300)
    tops = set(pg.locator('#dKpis .kpi').evaluate_all('els => els.map(e => Math.round(e.getBoundingClientRect().top))'))
    check('my training on a phone: the four figures sit two by two', len(tops) == 2, f'rows {tops}')
    pg.set_viewport_size({'width': 1280, 'height': 900}); pg.evaluate("()=>{location.hash='#dashboard'}"); pg.wait_for_selector('#dNext h2')
    check('no Instructor page in the menu', pg.locator('[data-nav="instructor"]').count() == 0)
    launches = set(pg.locator('#v-dashboard [data-launch]').evaluate_all('els => els.map(e => e.dataset.launch)'))
    check('home: buttons launch only live tasks', launches and launches <= set(LIVE), str(launches))
    pg.evaluate("()=>{location.hash='#records'}"); pg.wait_for_function("()=>document.querySelector('#recTable').textContent.includes('081-000-0125')", timeout=60000)
    links = pg.locator('#recTable a').evaluate_all("els => els.map(e => e.getAttribute('href'))")
    check('records: the old result is still listed, only live tasks have a link', '1/1' in pg.inner_text('#recTable') and set(links) == {f'#task-{t}' for t in LIVE}, str(links))
    check('records: tasks with no record are not listed', '081-000-0238' not in pg.inner_text('#recTable'))
    opts = pg.evaluate("()=>[...document.querySelectorAll('#vIct option')].map(o=>o.value)")
    check('validation tracker: package ids unchanged', all(i in opts for i in ('io-0238', 'mh-0125', 'ci-0037', 'skill-tourniquet', 'skill-ncd')), str(opts[:8]))
    pg.evaluate("()=>{location.hash='#lanes'}"); pg.wait_for_selector('#lnPick')
    check('lanes: both lanes are offered, the old quick lane form is gone', pg.locator('.ln-act a').evaluate_all('e=>e.map(x=>x.getAttribute("href"))') == ['#lane-trauma', '#lane-medical'] and pg.locator('#lnQuick').count() == 0)
    check('no page errors', not errs, '; '.join(errs))
    b.close()

print(f'\n{len(fails)} failed' if fails else '\nall pulled-task checks passed')
sys.exit(1 if fails else 0)
