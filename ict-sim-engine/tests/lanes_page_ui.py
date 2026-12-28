# lanes_page_ui.py — the new Practice lanes page (D37), against a mocked Supabase REST API (no real account, no network).
# Needs the test build:  VITAL_ALL_TASKS=1 npm run build   (writes dist-test/)
# Run from repo root:  python ict-sim-engine/tests/lanes_page_ui.py   (exit code = result). LANES_SHOTS=<dir> also saves pictures.
import json, os, sys, time, pathlib
HERE = pathlib.Path(__file__).resolve().parent
os.environ.setdefault('ICT_URL', (HERE.parent / 'engine/dist-test/ict_sim_engine.html').as_uri())
from playwright.sync_api import sync_playwright
sys.path.insert(0, str(HERE))
from eng_common import URL, login_stub, skip_onb, ARGS, ONBOARDED_ROWS

DAY = 86400000; NOW = int(time.time() * 1000); SHOTS = os.environ.get('LANES_SHOTS')
fails = []
def check(name, cond, extra=''):
    print(('PASS ' if cond else 'FAIL ') + name + (f'  [{extra}]' if extra and not cond else ''))
    if not cond: fails.append(name)

def lane(i, days, go, title='Quick lane', done=True):
    a = [{'id': i * 10, 'uuid': f's{i}', 'type': 'lane.started', 'session': f'L{i}', 'lane': 'quick', 'title': title, 'order': ['io-0238'], 'limit': 600, 'randomize': False, 'seed': 1, 'source': 'self', 'ts': NOW - days * DAY}]
    if done: a += [{'id': i * 10 + 1, 'uuid': f'r{i}', 'type': 'run.completed', 'ict': 'io-0238', 'mode': 'evaluation', 'go': go, 'time': 80, 'errors': 0, 'lane': f'L{i}', 'ts': NOW - days * DAY + 1000},
                   {'id': i * 10 + 2, 'uuid': f'c{i}', 'type': 'lane.completed', 'session': f'L{i}', 'lane': 'quick', 'title': title, 'source': 'self', 'go': go, 'time': 80, 'limit': 600, 'tasks': [], 'ts': NOW - days * DAY + 2000}]
    return a
OLD = lane(1, 2, True) + lane(2, 5, False) + lane(3, 6, True, '<b>Odd</b> title') + lane(4, 9, True) + lane(5, 12, False, done=False)

def open_ctx(b, events=None, size=(1440, 900)):
    ctx = b.new_context(viewport={'width': size[0], 'height': size[1]}); login_stub(ctx)
    ctx.route('**/rest/v1/**', lambda r: r.fulfill(status=204, body='') if r.request.method != 'GET' else r.fulfill(status=200, content_type='application/json', body=ONBOARDED_ROWS if 'training_events' in r.request.url else '[]'))
    if events is not None: ctx.add_init_script('localStorage.setItem("ictse.events.v1", %s)' % json.dumps(json.dumps({'schema': 1, 'learner': {'id': 'L-TEST', 'name': 'Tester', 'unit': '', 'rank': ''}, 'events': events})))
    pg = ctx.new_page(); skip_onb(pg, 'light'); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(URL + '#lanes'); pg.wait_for_selector('#v-lanes:not([hidden]) #lnPick', timeout=20000)
    pg.wait_for_function("()=>[...document.querySelectorAll('#lnPick img')].every(i=>i.complete)")
    return ctx, pg, errs
def shot(pg, n):
    if SHOTS: pg.screenshot(path=os.path.join(SHOTS, n + '.png'))

with sync_playwright() as p:
    b = p.chromium.launch(args=ARGS)
    ctx, pg, errs = open_ctx(b)
    txt = pg.inner_text('#v-lanes')
    check('two cards, trauma first', pg.locator('.ln-lane h2').all_inner_texts() == ['Trauma lane', 'Medical lanes'])
    check('cards open the lanes', [a.get_attribute('href') for a in pg.locator('.ln-act a').all()] == ['#lane-trauma', '#lane-medical'])
    check('limits and grade sheets', all(s in txt for s in ['30 minutes', 'DA 7742', '15 minutes', 'DA 7741']))
    check('training-aid line, no Table credit', 'Training aid. Supplements hands-on training.' in txt and 'no Table credit' in txt)
    check('quick lane form is gone', pg.locator('#lnQuick, #lqTasks').count() == 0 and 'Quick lane' not in txt)
    check('photos loaded from our own site, with descriptions', pg.evaluate("[...document.querySelectorAll('#lnPick img')].every(i=>i.naturalWidth>0&&i.alt&&new URL(i.src).protocol===location.protocol)"))
    check('new medic: sent to a single task first', 'New to VITAL?' in txt and pg.locator('#lnHist a[href="#catalog"]').count() == 1)
    check('one page heading, focusable', pg.locator('#v-lanes h1').count() == 1 and pg.locator('#lnTitle[tabindex="-1"]').count() == 1)
    shot(pg, 'desktop-first')
    for w in (1440, 1180, 1000, 760, 390):
        pg.set_viewport_size({'width': w, 'height': 900}); pg.wait_for_timeout(60)
        r = pg.evaluate("()=>{const q=(s)=>[...document.querySelectorAll(s)].map(e=>e.getBoundingClientRect()).map(x=>[x.left,x.top,x.width,x.height]);return{b:q('.ln-act a'),c:q('.ln-lane'),over:document.documentElement.scrollWidth>innerWidth+1}}")
        side = abs(r['c'][0][1] - r['c'][1][1]) < 1
        same = abs((r['b'][0][0] - r['c'][0][0]) - (r['b'][1][0] - r['c'][1][0])) < 1 and abs(r['b'][0][2] - r['b'][1][2]) < 1 and (not side or abs(r['b'][0][1] - r['b'][1][1]) < 1)
        check(f'{w} px: buttons line up, nothing runs off the side, buttons big enough', same and not r['over'] and all(x[3] >= 40 for x in r['b']), r)
        if w == 390: check('phone: cards stack, trauma first', r['c'][0][1] < r['c'][1][1])
        if w in (760, 390): shot(pg, f'w{w}')
    check('no page errors (first visit)', not errs, errs); ctx.close()

    ctx, pg, errs = open_ctx(b, OLD)
    check('returning medic: last three lanes, newest first', pg.locator('.ln-rec li').count() == 3 and 'Recent lanes' in pg.inner_text('#lnHist'), pg.inner_text('#lnHist'))
    check('titles are shown as text, not markup', '<b>Odd</b> title' in pg.inner_text('#lnHist'))
    pg.locator('#lnHist').scroll_into_view_if_needed(); shot(pg, 'desktop-returning')
    pg.click('[data-ln-all]')
    check('show all lists every lane, unfinished one has no Review', pg.locator('.ln-rec li').count() == 5 and pg.locator('.ln-rec a').count() == 4 and 'Not finished' in pg.inner_text('#lnHist'))
    pg.click('.ln-rec a[href="#lanes-L1"]'); pg.wait_for_selector('#lnAar:not([hidden])')
    check('older lane still opens for review, page hidden behind it', 'Lane GO' in pg.inner_text('#lnAar') and pg.locator('#lnMain').is_hidden())
    check('old lanes cannot be run again (quick lanes removed)', pg.locator('[data-lane-again], #lnNoAgain').count() == 0)
    pg.click('#lnAar a[href="#lanes"]'); pg.wait_for_selector('#lnMain:not([hidden])')
    check('back to the page, three lanes again', pg.locator('.ln-rec li').count() == 3)
    pg.goto(URL + '#about'); pg.wait_for_selector('#v-about:not([hidden])')
    check('About credits the photographers', all(s in pg.inner_text('#v-about .vp-cred') for s in ['Jesus Menchaca', 'Emily Held', 'does not imply or constitute DoD endorsement']))
    pg.goto(URL + '#help'); pg.wait_for_selector('#v-help:not([hidden])'); check('Help says what makes a lane a NO-GO', 'only a missed critical step or harmful treatment makes a NO-GO' in pg.inner_text('#v-help'))
    check('no page errors (returning)', not errs, errs); ctx.close(); b.close()

print(f"\n{'ALL PASS' if not fails else str(len(fails)) + ' FAILED: ' + ', '.join(fails)}"); sys.exit(1 if fails else 0)
