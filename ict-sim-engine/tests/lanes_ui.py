# lanes_ui.py — practice lanes (self-built quick lanes) and the dashboard nudge, against a mocked Supabase REST API
# (no real account, no network). Section lanes built by trainers were removed; older section-lane records still read back.
# Run from repo root after a build: python ict-sim-engine/tests/lanes_ui.py   (exit code = result)
import json, os, sys, time, urllib.parse
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(__file__))
from eng_common import URL, login_stub, skip_onb, ARGS

DAY = 86400000; NOW = int(time.time() * 1000)

fails = []
def check(name, cond, extra=''):
    print(('PASS ' if cond else 'FAIL ') + name + (f'  [{extra}]' if extra and not cond else ''))
    if not cond: fails.append(name)

def mock(ctx):
    calls = []
    def h(route):
        r = route.request; u = urllib.parse.urlparse(r.url); path = u.path.split('/rest/v1/')[-1]
        calls.append((r.method, path, urllib.parse.unquote(u.query)))
        if r.method != 'GET': return route.fulfill(status=204, body='')
        route.fulfill(status=200, content_type='application/json', body='[]')
    ctx.route('**/rest/v1/**', h)
    return calls

def open_ctx(b, init_events=None):
    ctx = b.new_context(viewport={'width': 1280, 'height': 900}); login_stub(ctx); calls = mock(ctx)
    if init_events is not None:
        ctx.add_init_script('localStorage.setItem("ictse.events.v1", %s)' % json.dumps(json.dumps({'schema': 1, 'learner': {'id': 'L-TEST', 'name': 'Tester', 'unit': '', 'rank': ''}, 'events': init_events})))
    pg = ctx.new_page(); skip_onb(pg, 'light'); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    return ctx, pg, errs, calls

# A lane run from a section lane before section lanes were removed (source 'unit'), plus one idle practice run.
# Pre-D4 ids on purpose (legacy id: alias test): old1 holds two tasks that are now Additional skills; old2 an old IO id.
LEGACY = [{'id': 1, 'uuid': 'u1', 'type': 'run.completed', 'ict': 'tq-tfc', 'mode': 'instructional', 'go': False, 'time': 50, 'errors': 0, 'ts': NOW - 9 * DAY},
          {'id': 2, 'uuid': 'u2', 'type': 'lane.started', 'session': 'old1', 'lane': 'L1', 'title': 'Bleed + airway lane', 'order': ['tq-tfc', 'nd-ncd'], 'limit': 600, 'randomize': False, 'seed': 1, 'source': 'unit', 'ts': NOW - 10 * DAY},
          {'id': 3, 'uuid': 'u3', 'type': 'run.completed', 'ict': 'tq-tfc', 'mode': 'evaluation', 'go': True, 'time': 60, 'errors': 0, 'lane': 'old1', 'ts': NOW - 10 * DAY + 1000},
          {'id': 4, 'uuid': 'u4', 'type': 'run.completed', 'ict': 'nd-ncd', 'mode': 'evaluation', 'go': True, 'time': 70, 'errors': 0, 'lane': 'old1', 'ts': NOW - 10 * DAY + 2000},
          {'id': 5, 'uuid': 'u5', 'type': 'lane.completed', 'session': 'old1', 'lane': 'L1', 'title': 'Bleed + airway lane', 'source': 'unit', 'go': True, 'time': 130, 'limit': 600, 'tasks': [], 'ts': NOW - 10 * DAY + 3000},
          {'id': 6, 'uuid': 'u6', 'type': 'lane.started', 'session': 'old2', 'lane': 'L2', 'title': 'IO lane', 'order': ['io-0237'], 'limit': 600, 'randomize': False, 'seed': 1, 'source': 'unit', 'ts': NOW - 11 * DAY},
          {'id': 7, 'uuid': 'u7', 'type': 'run.completed', 'ict': 'io-0237', 'mode': 'evaluation', 'go': True, 'time': 80, 'errors': 0, 'lane': 'old2', 'ts': NOW - 11 * DAY + 1000}]

with sync_playwright() as p:
    b = p.chromium.launch(args=ARGS)
    ctx, pg, errs, calls = open_ctx(b, init_events=LEGACY)

    # ---------- 1. nudge ----------
    pg.goto(URL + '#dashboard'); pg.wait_for_selector('#dNudge:not([hidden])', timeout=15000)
    check('nudge: idle 9 days', '9 days' in pg.inner_text('#dNudge'), pg.inner_text('#dNudge'))
    pg.click('[data-nudge-x]')
    check('nudge: "Not today" hides it and remembers today', pg.locator('#dNudge').is_hidden() and pg.evaluate("JSON.parse(localStorage.getItem('ictse.prefs.v1')).nudgeX.idle") == time.strftime('%Y-%m-%d'))

    # ---------- 2. legacy section-lane record still reads back ----------
    pg.goto(URL + '#lanes'); pg.wait_for_selector('#lnHist .vlist', timeout=10000)
    check('lanes: practice-only notice, self-built wording', 'not official Medic Tables' in pg.inner_text('#v-lanes') and 'unit-built' not in pg.inner_text('#v-lanes'))
    check('legacy lane: listed in history as GO with Review link', 'Bleed + airway lane' in pg.inner_text('#lnHist') and pg.locator('#lnHist a[href="#lanes-old1"]').count() == 1, pg.inner_text('#lnHist'))
    pg.click('#lnHist a[href="#lanes-old1"]'); pg.wait_for_selector('#lnAar:not([hidden])', timeout=10000)
    check('legacy lane: AAR renders both tasks, lane GO', 'Lane GO' in pg.inner_text('#lnAar') and pg.locator('#lnAar tbody tr').count() == 2, pg.inner_text('#lnAar')[:300])
    check('legacy lane with skills: tasks labelled "(Additional skill)"', pg.inner_text('#lnAar').count('(Additional skill)') == 2, pg.inner_text('#lnAar')[:300])
    check('legacy lane with skills: cannot be run again (ICTs only), says why', pg.locator('#lnAar [data-lane-again]').count() == 0 and 'ICTs only' in pg.inner_text('#lnNoAgain'))

    # ---------- 3. quick lane end to end ----------
    pg.goto(URL + '#lanes'); pg.wait_for_selector('#lqTasks label', timeout=10000)
    check('lanes: picker offers ICTs only (no Additional skills)', pg.locator('#lqTasks [data-lq="io-0238"]').count() == 1 and pg.locator('#lqTasks [data-lq^="skill-"]').count() == 0 and 'Additional skills' not in pg.inner_text('#lqTasks'), pg.inner_text('#lqTasks'))
    pg.click('#lqStart'); check('lanes: quick lane needs a task', 'at least one task' in pg.inner_text('#lqMsg'))
    pg.check('[data-lq="io-0238"]'); pg.click('#lqStart')
    pg.wait_for_selector('#s-intro:not([hidden]) .lanestrip', timeout=60000)
    check('lane intro: strip, evaluation only, no confidence question', 'task 1 of 1' in pg.inner_text('.lanestrip') and pg.locator('input[name=mode]').count() == 1 and pg.locator('#confPre').count() == 0)
    st = pg.evaluate("__ICT.store.events.filter(e=>e.type==='lane.started').pop()")
    check('lane: lane.started recorded as a self-built lane', st and st.get('source') == 'self' and st.get('session') != 'old1', st)
    sess = st['session']
    pg.click('#iStart'); pg.wait_for_selector('#hud:not([hidden])', timeout=30000)
    pg.click('#dbgBtn')
    for i in range(40):
        if not pg.evaluate("!!(__ICT.S && __ICT.S.running)"): break
        pg.click('#dbgSkip'); pg.wait_for_timeout(60)
    pg.wait_for_selector('#s-debrief:not([hidden]) [data-a="lanenext"]', timeout=20000)
    check('lane debrief: Finish lane button, no confidence row', 'Finish lane' in pg.inner_text('#debriefBody [data-a="lanenext"]') and pg.locator('#confPost').count() == 0)
    run = pg.evaluate("__ICT.store.events.filter(e=>e.type==='run.completed').pop()")
    check('lane: run tagged with lane session, no confidence field', run.get('lane') == sess and 'confidence_pre' not in run, run)
    pg.click('#debriefBody [data-a="lanenext"]'); pg.wait_for_selector('#lnAar:not([hidden])', timeout=10000)
    aar = pg.inner_text('#lnAar')
    check('lane AAR: verdict NO-GO (instructor overrides), table, practice action, disclaimer', 'Lane NO-GO' in aar and 'not an official medic table' in aar.lower() and pg.locator('#lnAar [data-launch="io-0238"]').count() == 1, aar[:400])
    lc = pg.evaluate("__ICT.store.events.filter(e=>e.type==='lane.completed' && e.session !== 'old1')")
    check('lane: lane.completed recorded once with summary only', len(lc) == 1 and lc[0]['session'] == sess and lc[0]['go'] is False and 'errorLog' not in lc[0]['tasks'][0], lc)
    pg.click('#lnAar a[href="#lanes"]'); pg.wait_for_selector('#lnHist .vlist')
    check('lane history: shows the run with Review link', 'Quick lane' in pg.inner_text('#lnHist') and pg.locator(f'#lnHist a[href="#lanes-{sess}"]').count() == 1)

    # ---------- 4. re-running the legacy section lane starts it as a self-built lane; leaving records lane.abandoned ----------
    pg.goto(URL + '#lanes-old2'); pg.wait_for_selector('#lnAar [data-lane-again]', timeout=10000)
    pg.click('#lnAar [data-lane-again]'); pg.wait_for_selector('#s-intro:not([hidden]) .lanestrip', timeout=60000)
    again = pg.evaluate("__ICT.store.events.filter(e=>e.type==='lane.started').pop()")
    check('legacy lane re-run: same tasks in order (current ids), recorded as self', 'task 1 of 1' in pg.inner_text('.lanestrip') and again.get('order') == ['io-0238'] and again.get('source') == 'self' and again.get('limit') == 600, again)
    pg.click('#introBody [data-a="back"]'); pg.wait_for_selector('#v-lanes:not([hidden])', timeout=10000)
    check('lane: leaving records lane.abandoned and returns to lanes', pg.evaluate("__ICT.store.events.filter(e=>e.type==='lane.abandoned').length") == 1 and 'Left early' in pg.inner_text('#lnHist'))

    removed = [c for c in calls if c[1] == 'training_lanes']
    check('lanes: no request for section lanes', not removed, removed)
    check('no page errors', not errs, errs)
    ctx.close()
    b.close()

print(f'\n{len(fails)} failure(s)' if fails else '\nALL PASS'); sys.exit(1 if fails else 0)
