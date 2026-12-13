# lanes_metrics_ui.py — unit metrics, plan-build timing, practice lanes and the dashboard nudge, against a mocked
# Supabase REST API (no real account, no network). Design: docs/superpowers/specs/2026-12-12-content-free-build-design.md
# Run from repo root after a build: python ict-sim-engine/tests/lanes_metrics_ui.py   (exit code = result)
import json, os, sys, time, urllib.parse
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(__file__))
from eng_common import URL, login_stub, skip_onb, ARGS

DAY = 86400000; NOW = int(time.time() * 1000)
ME = '00000000-0000-4000-8000-000000000001'
UNITS = [{'id': 'm1', 'parent_id': None, 'name': 'BACH', 'kind': 'mtf'}, {'id': 'u1', 'parent_id': 'm1', 'name': 'HESD', 'kind': 'unit'},
         {'id': 's1', 'parent_id': 'u1', 'name': 'Section A', 'kind': 'section'}, {'id': 's2', 'parent_id': 'u1', 'name': 'Section B', 'kind': 'section'}]
PROFILES = [{'id': 'a', 'full_name': 'Able', 'rank': 'SPC', 'mos': '68W', 'unit': 'HESD'}, {'id': 'b', 'full_name': 'Baker', 'rank': 'SGT', 'mos': '68W', 'unit': 'HESD'}]
MEMBERS = [{'user_id': 'a', 'unit_id': 's1'}, {'user_id': 'b', 'unit_id': 's1'}]
LANES = [{'id': 'L1', 'unit_id': 's1', 'title': 'Bleed + airway lane', 'tasks': ['tq-tfc', 'nd-ncd'], 'time_limit_sec': 600, 'randomize': False, 'notes': 'Sergeant\'s Time'}]
EVENTS = {'a': [{'type': 'lane.completed', 'lane': 'L1', 'go': True, 'time': 300, 'ts': NOW - DAY, 'session': 'x1'},
                {'type': 'run.completed', 'ict': 'tq-tfc', 'mode': 'evaluation', 'go': True, 'time': 60, 'errors': 0, 'ts': NOW - DAY}],
          'b': [{'type': 'lane.completed', 'lane': 'L1', 'go': False, 'time': 700, 'ts': NOW - 20 * DAY, 'session': 'x2'},
                {'type': 'run.completed', 'ict': 'tq-tfc', 'mode': 'evaluation', 'go': False, 'time': 60, 'errors': 1, 'ts': NOW - 20 * DAY}]}
METRICS = {'enrolled': 10, 'sections': 1, 'months': [
    {'month': '2026-11', 'active': 6, 'eval_runs': 20, 'eval_go': 12, 'conf_pairs': 4, 'conf_sum': 6, 'plans': 2, 'plan_sec_median': 700, 'plans_under_target': 1},
    {'month': '2026-12', 'active': 9, 'eval_runs': 10, 'eval_go': 8, 'conf_pairs': 5, 'conf_sum': 4, 'plans': 1, 'plan_sec_median': 1300, 'plans_under_target': 0}]}

fails = []
def check(name, cond, extra=''):
    print(('PASS ' if cond else 'FAIL ') + name + (f'  [{extra}]' if extra and not cond else ''))
    if not cond: fails.append(name)

def mock(ctx, roles, metrics=METRICS, metrics_fail=False):
    calls = []
    def h(route):
        r = route.request; u = urllib.parse.urlparse(r.url); path = u.path.split('/rest/v1/')[-1]; q = urllib.parse.unquote(u.query)
        calls.append((r.method, path, q, r.post_data))
        if path == 'rpc/unit_metrics':
            if metrics_fail: return route.fulfill(status=500, content_type='application/json', body='{"message":"boom"}')
            return route.fulfill(status=200, content_type='application/json', body=json.dumps(metrics))
        if path == 'rpc/save_training_plan': return route.fulfill(status=200, content_type='application/json', body=json.dumps('plan-123'))
        if r.method == 'POST' and path == 'training_lanes': return route.fulfill(status=201, body='')
        if r.method != 'GET': return route.fulfill(status=204, body='')
        if path == 'user_roles': data = MEMBERS if 'role=eq.soldier' in q else roles
        elif path == 'org_units': data = UNITS
        elif path == 'profiles': data = PROFILES
        elif path == 'training_lanes': data = LANES
        elif path == 'training_events':
            data = [] if 'user_id=eq.' in q else [{'user_id': uid, 'payload': e} for uid, es in EVENTS.items() for e in es]
        else: data = []
        route.fulfill(status=200, content_type='application/json', body=json.dumps(data))
    ctx.route('**/rest/v1/**', h)
    return calls

def open_ctx(b, roles, init_events=None, **k):
    ctx = b.new_context(viewport={'width': 1280, 'height': 900}); login_stub(ctx); calls = mock(ctx, roles, **k)
    if init_events is not None:
        ctx.add_init_script('localStorage.setItem("ictse.events.v1", %s)' % json.dumps(json.dumps({'schema': 1, 'learner': {'id': 'L-TEST', 'name': 'Tester', 'unit': '', 'rank': ''}, 'events': init_events})))
    pg = ctx.new_page(); skip_onb(pg, 'light'); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    return ctx, pg, errs, calls

with sync_playwright() as p:
    b = p.chromium.launch(args=ARGS)

    # ---------- 1. unit metrics: trainer ----------
    ctx, pg, errs, calls = open_ctx(b, [{'role': 'trainer', 'unit_id': 's1'}])
    pg.goto(URL + '#dashboard'); pg.wait_for_selector('#navMetrics:not([hidden])', timeout=15000)
    check('metrics: nav shown for trainer', pg.locator('#navMetrics').is_visible())
    pg.click('#navMetrics'); pg.wait_for_selector('#mxTiles .kpi', timeout=10000)
    tiles = pg.inner_text('#mxTiles')
    check('metrics: MAU tile 90% with 80% target met', '90' in tiles and '9 of 10 Soldiers' in tiles and pg.locator('#mxTiles .tgt.met').count() >= 1, tiles)
    check('metrics: GO rate 80% with trend vs prior month', '80' in tiles and '8 of 10 evaluation runs' in tiles and '▲ 20 pts' in tiles, tiles)
    check('metrics: confidence gain +0.8', '+0.8' in tiles, tiles)
    check('metrics: plan build median 21 min 40 s, target missed', '21 min 40 s' in tiles and pg.locator('#mxTiles .tgt.miss').count() == 1, tiles)
    check('metrics: month table newest first', pg.locator('#mxTable tbody tr').count() == 2 and 'Dec' in pg.locator('#mxTable tbody tr').first.inner_text(), pg.inner_text('#mxTable'))
    check('metrics: training-aid footnote', 'not a measure of clinical competence' in pg.inner_text('#mxNote'))
    rpc = [c for c in calls if c[1] == 'rpc/unit_metrics']
    check('metrics: rpc called with 6 months, no unit', rpc and json.loads(rpc[-1][3]) == {'p_months': 6, 'p_unit': None}, rpc[-1:] )
    opts = pg.locator('#mxUnit option').all_inner_texts()
    check('metrics: scope = trainer section only', opts == ['All my sections', 'BACH › HESD › Section A'], opts)
    pg.click('#mxMonths [data-v="12"]'); pg.wait_for_timeout(300)
    check('metrics: months toggle re-queries', json.loads([c for c in calls if c[1] == 'rpc/unit_metrics'][-1][3])['p_months'] == 12)
    with pg.expect_download() as dl: pg.click('#mxCsv')
    csv = open(dl.value.path(), encoding='utf-8').read()
    check('metrics: CSV download', csv.startswith('# VITAL unit metrics') and '2026-12,10,9,90.0' in csv, csv[:200])

    # ---------- 2. plan-build timing ----------
    pg.click('#navTrainer'); pg.wait_for_selector('#trRoster tr[data-uid]', timeout=10000)
    row_b = pg.inner_text('#trRoster tr[data-uid="b"]')
    check('roster: inactive 14 d+ tag on a Soldier idle 20 days', 'Inactive 14 d+' in row_b and 'Inactive' not in pg.inner_text('#trRoster tr[data-uid="a"]'), row_b)
    pg.click('#trTabs [data-v="plans"]'); pg.click('#trNewPlan')
    pg.fill('#pfName', 'Sergeant\'s Time'); pg.fill('#pfDate', time.strftime('%Y-%m-%d', time.localtime(time.time() + 3 * 86400)))
    pg.check('[data-pf-task="tq-tfc"]'); pg.wait_for_timeout(1200)
    pg.click('#pfSubmit'); pg.wait_for_selector('#trPlansCard:not([hidden])', timeout=10000)
    ev = pg.evaluate("__ICT.store.events.filter(e=>e.type==='plan.built')")
    check('plan timer: plan.built event with plan id, section and whole seconds', len(ev) == 1 and ev[0]['plan'] == 'plan-123' and ev[0]['unit'] == 's1' and isinstance(ev[0]['sec'], int) and ev[0]['sec'] >= 1, ev)
    check('plan timer: publish message shows build time', 'Built in' in pg.inner_text('#trPlanMsg'), pg.inner_text('#trPlanMsg'))
    pg.click('#trNewPlan'); pg.click('#pfCancel')
    check('plan timer: cancel records nothing', pg.evaluate("__ICT.store.events.filter(e=>e.type==='plan.built').length") == 1)

    # ---------- 3. trainer lanes tab ----------
    pg.click('#trTabs [data-v="lanes"]'); pg.wait_for_selector('#trLanes .lanelist')
    t = pg.inner_text('#trLanes')
    check('trainer lanes: lane listed with tasks, limit and results', 'Bleed + airway lane' in t and 'limit 10:00' in t and '2 attempts · lane GO 1 of 2' in t, t)
    check('trainer lanes: per-Soldier latest result', 'SPC Able' in t and 'SGT Baker' in t and 'NO-GO' in t, t)
    pg.click('#trNewLane'); pg.wait_for_selector('#trLaneForm:not([hidden])')
    check('trainer lanes: list hidden while editing', pg.locator('#trLanesCard').is_hidden())
    pg.click('#lfSubmit'); check('trainer lanes: validation (title)', 'Title' in pg.inner_text('#lfMsg'), pg.inner_text('#lfMsg'))
    pg.fill('#lfName', 'New lane'); pg.click('#lfSubmit'); check('trainer lanes: validation (tasks)', 'at least one task' in pg.inner_text('#lfMsg'))
    pg.check('[data-lf-task="nd-ncd"]'); pg.check('[data-lf-task="tq-tfc"]')
    check('trainer lanes: order number follows checking', pg.locator('label:has([data-lf-task="nd-ncd"])').inner_text().startswith('1.') and pg.locator('label:has([data-lf-task="tq-tfc"])').inner_text().startswith('2.'), pg.inner_text('#lfTasks'))
    pg.fill('#lfLimit', '0.5'); pg.click('#lfSubmit'); check('trainer lanes: validation (limit)', 'Time limit' in pg.inner_text('#lfMsg'))
    pg.fill('#lfLimit', '12'); pg.click('#lfSubmit'); pg.wait_for_selector('#trLanesCard:not([hidden])')
    post = [c for c in calls if c[0] == 'POST' and c[1] == 'training_lanes']
    body = json.loads(post[-1][3]) if post else {}
    check('trainer lanes: insert body', body.get('unit_id') == 's1' and body.get('tasks') == ['nd-ncd', 'tq-tfc'] and body.get('time_limit_sec') == 720 and body.get('randomize') is False, body)
    pg.click('[data-lane-del="L1"]'); check('trainer lanes: delete asks to confirm', pg.locator('[data-lane-del="L1"]').inner_text() == 'Confirm delete')
    check('metrics/lanes: no page errors (trainer)', not errs, errs)
    ctx.close()

    # ---------- 4. leadership-only and soldier visibility; failure ----------
    ctx, pg, errs, calls = open_ctx(b, [{'role': 'leadership', 'unit_id': 'u1'}], metrics_fail=True)
    pg.goto(URL + '#metrics'); pg.wait_for_selector('#navMetrics:not([hidden])', timeout=15000); pg.wait_for_function("()=>document.querySelector('#mxMsg').textContent.includes('Could not')", timeout=10000)
    check('leadership: metrics nav, no trainer nav', pg.locator('#navTrainer').is_hidden())
    check('leadership: scope lists unit and both sections', pg.locator('#mxUnit option').count() == 4, pg.locator('#mxUnit option').all_inner_texts())
    check('metrics: failure says so (never silent)', 'Could not load metrics' in pg.inner_text('#mxMsg') and pg.locator('#mxTiles .kpi').count() == 0)
    pg.goto(URL + '#settings'); pg.wait_for_selector('#reqLeader')
    check('leadership: request button disabled when already leadership', pg.locator('#reqLeader').is_disabled() and 'leadership access' in pg.inner_text('#reqLeaderMsg'))
    ctx.close()

    ctx, pg, errs, calls = open_ctx(b, [{'role': 'soldier', 'unit_id': 's1'}], init_events=[{'id': 1, 'uuid': 'u1', 'type': 'run.completed', 'ict': 'tq-tfc', 'mode': 'instructional', 'go': False, 'time': 50, 'errors': 0, 'ts': NOW - 9 * DAY}])
    pg.goto(URL + '#settings'); pg.wait_for_function("()=>!document.querySelector('#reqLeader').disabled", timeout=15000)
    check('soldier: no metrics nav', pg.locator('#navMetrics').is_hidden())
    pg.click('#reqLeader'); pg.wait_for_timeout(500)
    rq = [c for c in calls if c[0] == 'POST' and c[1] == 'role_requests']
    check('soldier: leadership request posted with no unit', rq and json.loads(rq[-1][3]).get('role') == 'leadership' and json.loads(rq[-1][3]).get('unit_id') is None, rq[-1:])
    pg.goto(URL + '#metrics'); pg.wait_for_timeout(500)
    check('soldier: metrics view refuses', 'access required' in pg.inner_text('#mxMsg') and not [c for c in calls if c[1] == 'rpc/unit_metrics'], pg.inner_text('#mxMsg'))

    # ---------- 5. nudge ----------
    pg.goto(URL + '#dashboard'); pg.wait_for_selector('#dNudge:not([hidden])', timeout=10000)
    check('nudge: idle 9 days', '9 days' in pg.inner_text('#dNudge'), pg.inner_text('#dNudge'))
    pg.click('[data-nudge-x]')
    check('nudge: "Not today" hides it and remembers today', pg.locator('#dNudge').is_hidden() and pg.evaluate("JSON.parse(localStorage.getItem('ictse.prefs.v1')).nudgeX.idle") == time.strftime('%Y-%m-%d'))

    # ---------- 6. Soldier practice lanes ----------
    pg.goto(URL + '#lanes'); pg.wait_for_selector('#lnUnit .lanelist', timeout=10000)
    check('lanes: section lane listed with practice-only notice', 'Bleed + airway lane' in pg.inner_text('#lnUnit') and 'not official Medic Tables' in pg.inner_text('#v-lanes'))
    pg.click('#lqStart'); check('lanes: quick lane needs a task', 'at least one task' in pg.inner_text('#lqMsg'))
    pg.check('[data-lq="tq-tfc"]'); pg.click('#lqStart')
    pg.wait_for_selector('#s-intro:not([hidden]) .lanestrip', timeout=60000)
    check('lane intro: strip, evaluation only, no confidence question', 'task 1 of 1' in pg.inner_text('.lanestrip') and pg.locator('input[name=mode]').count() == 1 and pg.locator('#confPre').count() == 0)
    check('lane: lane.started recorded', pg.evaluate("__ICT.store.events.filter(e=>e.type==='lane.started').length") == 1)
    pg.click('#iStart'); pg.wait_for_selector('#hud:not([hidden])', timeout=30000)
    pg.click('#dbgBtn')
    for i in range(40):
        if not pg.evaluate("!!(__ICT.S && __ICT.S.running)"): break
        pg.click('#dbgSkip'); pg.wait_for_timeout(60)
    pg.wait_for_selector('#s-debrief:not([hidden]) [data-a="lanenext"]', timeout=20000)
    check('lane debrief: Finish lane button, no confidence row', 'Finish lane' in pg.inner_text('#debriefBody [data-a="lanenext"]') and pg.locator('#confPost').count() == 0)
    run = pg.evaluate("__ICT.store.events.filter(e=>e.type==='run.completed').pop()")
    sess = pg.evaluate("__ICT.store.events.find(e=>e.type==='lane.started').session")
    check('lane: run tagged with lane session, no confidence field', run.get('lane') == sess and 'confidence_pre' not in run, run)
    pg.click('#debriefBody [data-a="lanenext"]'); pg.wait_for_selector('#lnAar:not([hidden])', timeout=10000)
    aar = pg.inner_text('#lnAar')
    check('lane AAR: verdict NO-GO (instructor overrides), table, practice action, disclaimer', 'Lane NO-GO' in aar and 'Not an official Medic Table'.lower() in aar.lower() and pg.locator('#lnAar [data-launch="tq-tfc"]').count() == 1, aar[:400])
    lc = pg.evaluate("__ICT.store.events.filter(e=>e.type==='lane.completed')")
    check('lane: lane.completed recorded once with summary only', len(lc) == 1 and lc[0]['session'] == sess and lc[0]['go'] is False and 'errorLog' not in lc[0]['tasks'][0], lc)
    pg.click('#lnAar a[href="#lanes"]'); pg.wait_for_selector('#lnHist .vlist')
    check('lane history: shows the run with Review link', 'Quick lane' in pg.inner_text('#lnHist') and pg.locator(f'#lnHist a[href="#lanes-{sess}"]').count() == 1)
    # leaving a lane from the intro records lane.abandoned
    pg.click('[data-lane-start="L1"]'); pg.wait_for_selector('#s-intro:not([hidden]) .lanestrip', timeout=60000)
    check('unit lane: 2 tasks, in listed order', 'task 1 of 2' in pg.inner_text('.lanestrip') and pg.evaluate("__ICT.pkg.id") == 'tq-tfc')
    pg.click('#introBody [data-a="back"]'); pg.wait_for_selector('#v-lanes:not([hidden])', timeout=10000)
    check('lane: leaving records lane.abandoned and returns to lanes', pg.evaluate("__ICT.store.events.filter(e=>e.type==='lane.abandoned').length") == 1 and 'Left early' in pg.inner_text('#lnHist'))
    check('no page errors (soldier)', not errs, errs)
    ctx.close()
    b.close()

print(f'\n{len(fails)} failure(s)' if fails else '\nALL PASS'); sys.exit(1 if fails else 0)
