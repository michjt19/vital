# issues_ui.py — Phase 3.4 report-an-issue (task page, step panel, quiz), offline outbox, admin queue + flags.
# Mocked Supabase REST (no network). Run from repo root after a build: python ict-sim-engine/tests/issues_ui.py
import json, os, sys, urllib.parse
sys.stdout.reconfigure(encoding='utf-8')
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(__file__))
from eng_common import URL, ARGS, login_stub, skip_onb, set_mos, ONBOARDED_ROWS

fails = []
def check(name, cond, extra=''):
    print(('PASS ' if cond else 'FAIL ') + name + (f'  [{extra}]' if extra and not cond else ''))
    if not cond: fails.append(name)

def mock(ctx, st):
    def h(route):
        req = route.request; u = urllib.parse.urlparse(req.url); path = u.path.split('/rest/v1/')[-1]; m = req.method; body = req.post_data or ''
        if path == 'issue_reports' and m == 'POST':
            if st['down']: return route.abort()
            row = json.loads(body); st['sent'].append(row)
            if row['client_id'] in st['seen']: return route.fulfill(status=409, content_type='application/json', body='{"code":"23505","message":"duplicate"}')
            st['seen'].add(row['client_id']); return route.fulfill(status=201, body='')
        if path == 'issue_reports' and m == 'PATCH':
            st['log'].append((m, path, u.query, body)); return route.fulfill(status=200, content_type='application/json', body='[{"id":"i1"}]')
        if path == 'content_flags' and m == 'POST':
            st['log'].append((m, path, u.query, body)); r = json.loads(body); st['flags'][r['ict_id']] = r['under_review']; return route.fulfill(status=201, body='')
        if m != 'GET': return route.fulfill(status=204, body='')
        if path == 'content_flags': data = [{'ict_id': k, 'under_review': v} for k, v in st['flags'].items()]
        elif path == 'issue_reports': st['adminQuery'] = u.query; data = st['queue']
        elif path == 'user_roles': data = st['roles']
        elif path == 'training_events': return route.fulfill(status=200, content_type='application/json', body=ONBOARDED_ROWS)  # tour already seen
        elif path == 'profiles': data = []
        else: return route.abort()
        route.fulfill(status=200, content_type='application/json', body=json.dumps(data))
    ctx.route('**/rest/v1/**', h)

def page(b, st):
    ctx = b.new_context(viewport={'width': 1280, 'height': 900}); login_stub(ctx); mock(ctx, st)
    pg = ctx.new_page(); skip_onb(pg, 'light'); set_mos(pg); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    return ctx, pg, errs

with sync_playwright() as p:
    b = p.chromium.launch(args=ARGS)
    st = {'down': False, 'sent': [], 'seen': set(), 'log': [], 'flags': {'tq-tfc': True}, 'queue': [], 'roles': []}  # legacy id: alias test
    ctx, pg, errs = page(b, st)
    # task page: flag badge + report
    pg.goto(URL + '#task-tq-tfc'); pg.wait_for_selector('[data-issue-ict="skill-tourniquet"]', timeout=60000); pg.wait_for_timeout(600); pg.goto(URL + '#catalog'); pg.goto(URL + '#task-tq-tfc'); pg.wait_for_selector('[data-issue-ict]')  # legacy id: alias test
    check('task page: under-review badge from server flag', 'Under review' in pg.inner_text('#taskBody'))
    pg.goto(URL + '#catalog'); pg.wait_for_selector('.tcard.live')
    check('catalog: under-review badge on card', 'Under review' in pg.inner_text('.tcard.live >> nth=0') or 'Under review' in pg.inner_text('#v-catalog'))
    pg.goto(URL + '#task-tq-tfc'); pg.wait_for_selector('[data-issue-ict]')  # legacy id: alias test
    pg.click('[data-issue-ict="skill-tourniquet"]'); pg.wait_for_selector('#issueDlg:not([hidden])')
    check('dialog: shows what is being reported', pg.inner_text('#issueWhere') != '' and 'step' not in pg.inner_text('#issueWhere'))
    check('dialog: privacy line', 'without your name' in pg.inner_text('#issueDlg'))
    pg.fill('#issueNote', 'x' * 600)
    check('dialog: note capped at 500', len(pg.input_value('#issueNote')) == 500 and '500 / 500' in pg.inner_text('#issueCount'))
    pg.fill('#issueNote', 'Standard text cites wrong table')
    pg.click('#issueSend'); pg.wait_for_function("()=>document.getElementById('issueMsg').textContent.length>0", timeout=8000)
    check('send: confirmation', 'Received' in pg.inner_text('#issueMsg'), pg.inner_text('#issueMsg'))
    check('send: row has context + note, no uid/ts', len(st['sent']) == 1 and st['sent'][0]['ict_id'] == 'skill-tourniquet' and st['sent'][0]['note'] == 'Standard text cites wrong table' and 'uid' not in st['sent'][0] and 'ts' not in st['sent'][0], st['sent'])
    pg.wait_for_selector('#issueDlg', state='hidden', timeout=5000)
    check('send: outbox emptied', pg.evaluate("JSON.parse(localStorage.getItem('ictse.issues.v1')||'[]').length") == 0)
    # step panel in the runner
    pg.evaluate("()=>{location.hash='#ict-tq-tfc'}"); pg.wait_for_selector('#iStart', timeout=60000); pg.click('#iStart')  # legacy id: alias test
    pg.wait_for_selector('#inst [data-issue]', timeout=20000); step = pg.evaluate('__ICT.S.stepId || __ICT.pkg.STEPS[__ICT.S.stepIdx].id')
    pg.click('#inst [data-issue]'); pg.wait_for_selector('#issueDlg:not([hidden])')
    check('runner: step report names the step', ('step ' + step) in pg.inner_text('#issueWhere'), pg.inner_text('#issueWhere'))
    # offline → queued, then delivered on reconnect; duplicate resend counts as delivered
    st['down'] = True; pg.click('#issueSend'); pg.wait_for_function("()=>document.getElementById('issueMsg').textContent.length>0", timeout=8000)
    check('offline: saved on device message', 'when your connection returns' in pg.inner_text('#issueMsg'), pg.inner_text('#issueMsg'))
    q = pg.evaluate("JSON.parse(localStorage.getItem('ictse.issues.v1')||'[]')")
    check('offline: queued with step id, empty note → null', len(q) == 1 and q[0]['step_id'] == step and q[0]['note'] is None, q)
    check('runner: still running after report', pg.evaluate('__ICT.S.running') is True)
    st['down'] = False; st['seen'].add(q[0]['client_id'])  # server already has it (lost ack) → 23505 must count as delivered
    pg.evaluate("()=>window.dispatchEvent(new Event('online'))"); pg.wait_for_function("()=>JSON.parse(localStorage.getItem('ictse.issues.v1')||'[]').length===0", timeout=8000)
    check('reconnect: duplicate treated as delivered, outbox empty', True)
    check('no page errors (soldier)', not errs, errs); ctx.close()

    # admin queue
    st = {'down': False, 'sent': [], 'seen': set(), 'log': [], 'flags': {}, 'roles': [{'role': 'admin', 'unit_id': None}],
          'queue': [{'id': 'i1', 'ict_id': 'tq-tfc', 'step_id': 'S3', 'question_id': None, 'note': '<b>bold</b> claim', 'status': 'open', 'created_at': '2026-12-12T01:00:00Z'},  # legacy id: alias test
                    {'id': 'i2', 'ict_id': 'io-0237', 'step_id': None, 'question_id': 'q7', 'note': None, 'status': 'under_review', 'created_at': '2026-12-11T01:00:00Z'}]}  # legacy id: alias test
    ctx, pg, errs = page(b, st)
    pg.goto(URL + '#admin'); pg.wait_for_selector('#admIssues .issues li', timeout=30000)
    t = pg.inner_text('#admIssues')
    check('admin: reports listed pseudonymously', t.count('Soldier (pseudonymous)') == 2 and 'step S3' in t and 'question q7' in t, t[:300])
    check('admin: query never selects user_id', 'user_id' not in st.get('adminQuery', '') and 'status=in.' in st.get('adminQuery', ''), st.get('adminQuery'))
    check('admin: note escaped', pg.locator('#admIssues b:text("bold")').count() == 0 and '<b>bold</b>' in t)
    pg.click('[data-iss="i1"][data-st="under_review"]'); pg.wait_for_function("()=>document.getElementById('admIssueMsg').textContent.includes('under review')", timeout=5000)
    check('admin: mark under review PATCHes status', any(l[1] == 'issue_reports' and 'id=eq.i1' in l[2] and json.loads(l[3]) == {'status': 'under_review'} for l in st['log']), st['log'])
    pg.click('[data-iss="i2"][data-st="resolved"]'); pg.wait_for_function("()=>!document.querySelector('[data-iss=\"i2\"]')", timeout=5000)
    check('admin: resolved report leaves the list', pg.locator('#admIssues .issues li').count() == 1)
    pg.click('[data-flag="skill-tourniquet"] [data-v="on"]'); pg.wait_for_function("()=>document.querySelector('[data-flag=\"skill-tourniquet\"] [data-v=on]').getAttribute('aria-pressed')==='true'", timeout=5000)
    check('admin: flag upserted', st['flags'].get('skill-tourniquet') is True, st['log'])
    pg.goto(URL + '#task-tq-tfc'); pg.wait_for_selector('#taskBody .tdhead')  # legacy id: alias test
    check('admin flag shows on task page immediately', 'Under review' in pg.inner_text('#taskBody'))
    check('no page errors (admin)', not errs, errs)
    b.close()

print('FAILED: ' + ', '.join(fails) if fails else 'ALL PASS'); sys.exit(1 if fails else 0)
