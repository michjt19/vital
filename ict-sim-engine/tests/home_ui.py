# home_ui.py — the Home page: the top card follows the soldier's own record, one status per task, no per-measure strip, no
# "GO and current" line, no second link to My training, month-first dates, and the readiness figures now on My training.
# Always tests dist/, the shipped task list (not ICT_URL). Mocked Supabase REST (no network). Run from repo root after a build: python ict-sim-engine/tests/home_ui.py  (exit code)
import datetime, json, os, pathlib, re, sys, time
sys.stdout.reconfigure(encoding='utf-8')
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(__file__))
from eng_common import ARGS, login_stub, skip_onb, set_mos, ONBOARDED_ROWS

URL = (pathlib.Path(__file__).resolve().parent.parent / 'engine' / 'dist' / 'ict_sim_engine.html').as_uri()
DAY = 86400000; NOW = int(time.time() * 1000)
LIVE = ['derm-0125', 'gyn-0165', 'tele-0167', 'dental-0168', 'gi-0239']  # must match LIVE in src/catalog.js
SHOTS = os.environ.get('HOME_SHOTS')  # folder for pictures of each state (optional)
fails = []
def check(name, cond, extra=''):
    print(('PASS ' if cond else 'FAIL ') + name + (f'  [{extra}]' if extra and not cond else ''))
    if not cond: fails.append(name)
def long(ms): d = datetime.datetime.fromtimestamp(ms / 1000); return f'{d:%B} {d.day}, {d.year}'
n = [0]
def ev(type_, ts, **k): n[0] += 1; return {'id': n[0], 'uuid': f'h{n[0]}', 'type': type_, 'ts': int(ts), **k}
def run(ict, days, mode, go=False, **k): return ev('run.completed', NOW - days * DAY, ict=ict, mode=mode, go=go, time=240, errors=0 if go else 2, **k)
def passed(ict, days): return [run(ict, days, 'evaluation', True), ev('ict.completed', NOW - days * DAY + 1000, ict=ict, version='1.0.0')]
MISS = {'M1': 'GO', 'M2': 'NO-GO', 'M3': 'GO', 'M4': 'NO-GO'}
RECORDS = {
    'new': [],
    'missed': [*passed('tele-0167', 345), *passed('derm-0125', 4), run('gi-0239', 2, 'evaluation', measures=MISS), run('gi-0239', 1, 'instructional')],
    'practiced': [run('gyn-0165', 1, 'instructional')],
    'due': [*passed('tele-0167', 345), *[e for t in ('derm-0125', 'gyn-0165', 'dental-0168', 'gi-0239') for e in passed(t, 20)]],
    'all': [e for k, t in enumerate(LIVE) for e in passed(t, 10 + k)],
}

def open_home(b, events, vp=(1440, 900), theme='light'):
    ctx = b.new_context(viewport={'width': vp[0], 'height': vp[1]}, locale='en-GB'); login_stub(ctx)  # a day-first browser: Home dates must still be month first
    ctx.route('**/rest/v1/**', lambda r: r.fulfill(status=204, body='') if r.request.method != 'GET' else r.fulfill(status=200, content_type='application/json', body=ONBOARDED_ROWS if '/training_events' in r.request.url else '[]'))  # an account that has seen the tour
    ctx.add_init_script('localStorage.setItem("ictse.events.v1", %s)' % json.dumps(json.dumps({'schema': 1, 'learner': {'id': 'L-TEST', 'name': 'Example', 'unit': 'A Co', 'rank': 'SPC'}, 'events': sorted(events, key=lambda e: e['ts'])})))
    pg = ctx.new_page(); skip_onb(pg, theme); set_mos(pg); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(URL + '#dashboard'); pg.wait_for_selector('#dNext h2', timeout=60000)
    try: pg.wait_for_function("()=>[...document.querySelectorAll('#dNext img,#dMore img')].length>0", timeout=8000)
    except Exception: pass
    pg.wait_for_timeout(300)
    return ctx, pg, errs
fits = lambda pg: pg.evaluate("()=>{const m=document.querySelector('#shellMain');return document.documentElement.scrollWidth<=innerWidth&&m.scrollWidth<=m.clientWidth}")
btns = lambda pg: pg.locator('#dNext [data-launch]').evaluate_all('e=>e.map(x=>[x.dataset.launch,x.dataset.mode,x.textContent.trim()])')
txt = lambda pg, s: re.sub(r'\s+', ' ', pg.inner_text(s)).strip() if pg.locator(s).count() else ''
def shot(pg, name):
    if SHOTS: pg.screenshot(path=os.path.join(SHOTS, name + '.png'))

with sync_playwright() as p:
    b = p.chromium.launch(args=ARGS)

    # ---------- a missed task ----------
    ctx, pg, errs = open_home(b, RECORDS['missed'])
    top, home = txt(pg, '#dNext'), txt(pg, '#v-dashboard')
    check('missed: the missed task is on top, with its date', 'Gastrointestinal' in top and f'NO-GO on {long(NOW - 2 * DAY)}' in top, top)
    check('missed, practiced since: says how many measures, when they practiced and what to do', f'You missed two of the four measures. You practiced on {long(NOW - DAY)}. Test again when you are ready.' in top, top)
    check('missed, practiced since: Test again, then Practice again (this record does not say which steps were missed; missed_ui.py covers one that does)', btns(pg) == [['gi-0239', 'evaluation', 'Test again'], ['gi-0239', 'instructional', 'Practice again']], btns(pg))
    check('no GO / NO-GO for each measure', not any(w in top for w in ('Assess', 'Disposition', 'Document')) and top.count('NO-GO') == 1, top)
    check('no "GO and current" line on Home', 'GO and current' not in home and not re.search(r'\d of \d (tasks|available)', home), home[:300])
    more = pg.locator('#dMore li')
    check('the other four tasks are cards, neediest first', more.count() == 4 and [re.sub(r'.*#task-', '', h) for h in more.locator('a').evaluate_all('e=>e.map(x=>x.getAttribute("href"))')][0::3] == ['tele-0167', 'derm-0125'], txt(pg, '#dMore'))
    check('each card has one status', [x.strip() for x in pg.locator('#dMore .htag').all_inner_texts()] == ['Due soon', 'Not started', 'Not started', 'GO'], pg.locator('#dMore .htag').all_inner_texts())
    check('All tasks link opens Tasks', pg.locator('#dMore a[href="#catalog"]').count() == 1 and 'All tasks' in txt(pg, '#dMore'))
    check('no link to My training on the page (it is in the menu)', pg.locator('#v-dashboard a[href="#records"]').count() == 0)
    act = txt(pg, '#dAct')
    check('recent activity: result, task, date', all(s in act for s in ('Recent activity', 'Practice', 'NO-GO', 'GO', long(NOW - DAY), long(NOW - 2 * DAY), long(NOW - 4 * DAY))), act)
    check('recent activity: a pass is one row, not two', pg.locator('#dAct li').count() == 3 and pg.locator('#dAct li:has-text("Dermatological")').count() == 1, act)
    check('dates on Home are month first even in a day-first browser', not re.search(r'\b\d{1,2} (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)', home), home)
    check('greeting in the top bar, still the page heading', 'SPC Example' in txt(pg, '#crumbs') and 'SPC Example' in pg.text_content('#dGreeting') and pg.locator('#v-dashboard h1').count() == 1)
    wk = txt(pg, '#dGame')
    check('this week: runs, days in a row, badges', 'This week' in wk and re.search(r'\d of 3 runs', wk) and '2 days in a row' in wk and re.search(r'\d of \d badges', wk), wk)
    check('habit wording: not a measure of clinical competence', 'not a measure of clinical competence' in wk.lower(), wk)
    check('badges open from the count', not pg.is_visible('#dGame .badgeshelf')); pg.click('#dGame summary'); check('badges: list shown after a click', pg.is_visible('#dGame .badgeshelf') and pg.locator('#dGame .badgeshelf li').count() >= 6)
    pg.click('#dGame summary'); shot(pg, 'missed')
    check('laptop: nothing wider than the screen', fits(pg))
    pg.click('#dMore li a >> nth=0'); pg.wait_for_function("()=>location.hash==='#task-tele-0167'", timeout=8000); check('a card opens its task', True)
    pg.goto(URL + '#records'); pg.wait_for_selector('#recTable table')
    rec = txt(pg, '#v-records'); shot(pg, 'records')
    check('My training: readiness figures live here now', pg.locator('#v-records #dKpis .kpi').count() >= 4 and '2 of 5 tasks in VITAL' in txt(pg, '#dReadyTxt') and 'GO and current' not in txt(pg, '#dReadyTxt'), rec[:400])
    pg.goto(URL + '#dashboard'); pg.wait_for_selector('#dNext h2'); pg.click('#dNext [data-mode=instructional]'); pg.wait_for_function("()=>location.hash.startsWith('#ict-gi-0239')", timeout=15000)
    check('Practice again starts the task', True); check('no page errors', not errs, errs); ctx.close()

    # ---------- nobody's record yet: any task ----------
    ctx, pg, errs = open_home(b, RECORDS['new']); top = txt(pg, '#dNext'); bs = btns(pg)
    check('no runs: a live task is offered', bs and bs[0][0] in LIVE and bs[0][1:] == ['instructional', 'Practice'] and 'Not started' in top, (top, bs))
    check('no runs: the top task is not repeated below', pg.locator('#dMore li').count() == 4 and pg.locator(f'#dMore a[href="#task-{bs[0][0]}"]').count() == 0)
    check('no runs: recent activity says so', 'No training yet' in txt(pg, '#dAct'))
    seen = set()
    for d in range(5):
        pg.evaluate("d=>{const R=Date,t=R.now()+d*864e5;window.Date=class extends R{constructor(...a){a.length?super(...a):super(t)}static now(){return t}};location.hash='#about'}", d); pg.wait_for_timeout(120)
        pg.evaluate("()=>{location.hash='#dashboard'}"); pg.wait_for_timeout(200); seen.add(btns(pg)[0][0]); pg.reload(); pg.wait_for_selector('#dNext h2')
    check('no runs: a different task each day, all five in five days', seen == set(LIVE), seen); shot(pg, 'new'); check('no page errors (new)', not errs, errs); ctx.close()

    # ---------- the other states ----------
    for key, want in {'practiced': ('gyn-0165', 'evaluation', 'Take the test', 'You practiced this on'), 'due': ('tele-0167', 'instructional', 'Practice again', 'Sustain by'), 'all': ('gi-0239', 'instructional', 'Practice again', 'You have a GO on every task in VITAL.')}.items():
        ctx, pg, errs = open_home(b, RECORDS[key]); top = txt(pg, '#dNext'); bs = btns(pg)
        check(f'{key}: right task, button and wording', bs[0] == [want[0], want[1], want[2]] and want[3] in top, (bs, top)); shot(pg, key); check(f'no page errors ({key})', not errs, errs); ctx.close()

    # ---------- phone, tablet, dark ----------
    for name, vp, theme in (('phone', (390, 844), 'light'), ('small phone', (320, 640), 'light'), ('tablet', (820, 1100), 'light'), ('dark', (1440, 900), 'dark')):
        ctx, pg, errs = open_home(b, RECORDS['missed'], vp, theme)
        check(f'{name}: nothing wider than the screen', fits(pg)); bx = pg.locator('#dNext [data-launch]').first.bounding_box()
        check(f'{name}: the main button shows without scrolling', bx and bx['y'] + bx['height'] <= vp[1] and bx['height'] >= 44, bx); shot(pg, name.replace(' ', '-')); check(f'no page errors ({name})', not errs, errs); ctx.close()
    b.close()

print(f'\n{len(fails)} failed: {fails}' if fails else '\nall Home checks passed'); sys.exit(1 if fails else 0)
