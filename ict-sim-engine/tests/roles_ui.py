# roles_ui.py — Phase 2.1/2.6 UI against a mocked Supabase REST API (no real account, no network).
# Run from repo root after a build: python ict-sim-engine/tests/roles_ui.py   (exit code = result)
import json, sys, urllib.parse
from playwright.sync_api import sync_playwright
sys.path.insert(0, __import__('os').path.dirname(__file__))
from eng_common import URL, login_stub, skip_onb

UID = '00000000-0000-4000-8000-000000000001'
UNITS = [
    {'id': 'm1', 'parent_id': None, 'name': 'BACH', 'kind': 'mtf'},
    {'id': 'u1', 'parent_id': 'm1', 'name': 'HESD', 'kind': 'unit'},
    {'id': 's1', 'parent_id': 'u1', 'name': 'Section A', 'kind': 'section'},
    {'id': 's2', 'parent_id': 'u1', 'name': 'Section B', 'kind': 'section'},
]
fails = []
def check(name, cond, extra=''):
    print(('PASS ' if cond else 'FAIL ') + name + (f'  [{extra}]' if extra and not cond else ''))
    if not cond: fails.append(name)

def mock(ctx, state):
    """state: roles (list), reqs (own requests), pending (admin queue), log (writes)."""
    def h(route):
        req = route.request; u = urllib.parse.urlparse(req.url); path = u.path.split('/rest/v1/')[-1]; m = req.method
        if path == 'rpc/section_leaderboard': return route.fulfill(status=200, content_type='application/json', body='[]')  # a read, not a write
        if m in ('POST', 'PATCH', 'DELETE'):
            body = req.post_data or ''
            state['log'].append((m, path, u.query, body))
            if path == 'role_requests' and m == 'POST': state['reqs'].insert(0, {**json.loads(body), 'id': 'r9', 'status': 'pending', 'created_at': '2026-12-12T00:00:00Z'})
            if path == 'user_roles' and m == 'POST': state['roles'].append(json.loads(body))
            if path == 'rpc/review_role_request': rid = json.loads(body)['p_request']; state['pending'] = [q for q in state['pending'] if q['id'] != rid]
            if path == 'rpc/set_my_section':
                st_u = json.loads(body)['p_unit']; state['roles'] = [r for r in state['roles'] if r['role'] != 'soldier'] + ([{'user_id': UID, 'role': 'soldier', 'unit_id': st_u}] if st_u else [])
            if path == 'user_roles' and m == 'DELETE': state['roles'] = [r for r in state['roles'] if r['role'] != 'soldier']
            if m in ('PATCH', 'DELETE'): return route.fulfill(status=200, content_type='application/json', body='[{"id":"x"}]')
            return route.fulfill(status=204 if m != 'POST' or path.startswith('rpc/') else 201, body='')
        data = {'user_roles': state['roles'], 'org_units': UNITS, 'profiles': [{'id': 'u-x', 'full_name': 'Jane Doe', 'rank': 'SGT', 'mos': '68W', 'unit': 'HESD'}]}.get(path)
        if path == 'role_requests':
            data = state['pending'] if 'status=eq.pending' in u.query else state['reqs']
        if data is None: return route.abort()
        route.fulfill(status=200, content_type='application/json', body=json.dumps(data))
    ctx.route('**/rest/v1/**', h)

def page_for(b, state, vp=None):
    ctx = b.new_context(viewport=vp or {'width': 1280, 'height': 860})
    login_stub(ctx)
    if state is not None: mock(ctx, state)  # registered after login_stub → matched first
    pg = ctx.new_page(); skip_onb(pg, 'light'); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    return ctx, pg, errs

with sync_playwright() as p:
    b = p.chromium.launch()

    # --- A. Soldier: join a section, request trainer access ---
    st = {'roles': [], 'reqs': [], 'pending': [], 'log': []}
    ctx, pg, errs = page_for(b, st)
    pg.goto(URL + '#settings'); pg.wait_for_function("()=>document.querySelectorAll('#sSection option').length >= 3", timeout=15000)
    check('soldier: admin nav hidden', pg.locator('#navAdmin').is_hidden())
    opts = pg.locator('#sSection option').all_inner_texts()
    check('soldier: sections listed with path', opts == ['— No section —', 'BACH › HESD › Section A', 'BACH › HESD › Section B'], opts)
    check('soldier: request enabled', pg.locator('#reqTrainer').is_enabled())
    pg.click('#reqTrainer'); pg.wait_for_timeout(300)
    check('soldier: request without section blocked locally', 'Choose your section first' in pg.inner_text('#reqMsg') and not any(l[1] == 'role_requests' for l in st['log']), pg.inner_text('#reqMsg'))
    pg.select_option('#sSection', 's2'); pg.click('#sSectionSave'); pg.wait_for_function("()=>document.querySelector('#sSectionMsg').textContent.includes('Section saved')", timeout=5000)
    w = [(l[0], l[1]) for l in st['log']]
    check('soldier: save = one atomic set_my_section call', w == [('POST', 'rpc/set_my_section')], w)
    check('soldier: RPC carries the chosen section', json.loads(st['log'][0][3]) == {'p_unit': 's2'}, st['log'][0][3])
    check('soldier: roles line shows Soldier', pg.inner_text('#rolesNow') == 'Soldier', pg.inner_text('#rolesNow'))
    pg.click('#reqTrainer'); pg.wait_for_function("()=>document.querySelector('#reqMsg').textContent.includes('Request sent')", timeout=5000)
    rq = [json.loads(l[3]) for l in st['log'] if l[1] == 'role_requests']
    check('soldier: request posted for trainer @ s2', len(rq) == 1 and rq[0]['role'] == 'trainer' and rq[0]['unit_id'] == 's2' and rq[0]['user_id'] == UID, rq)
    check('soldier: button disabled while pending', pg.locator('#reqTrainer').is_disabled())
    pg.goto(URL + '#admin'); pg.wait_for_timeout(800)
    check('soldier: #admin shows role-required, no data', 'Admin role required' in pg.inner_text('#admReqs') and pg.locator('#admUnitForm').is_hidden(), pg.inner_text('#admReqs'))
    check('soldier: no page errors', not errs, errs); ctx.close()

    # --- B. Admin: approve a request, add a section ---
    st = {'roles': [{'role': 'admin', 'unit_id': None}], 'reqs': [], 'log': [],
          'pending': [{'id': 'q1', 'user_id': 'u-x', 'role': 'trainer', 'unit_id': 's1', 'note': 'Sergeants time lead', 'created_at': '2026-12-10T12:00:00Z'}]}
    ctx, pg, errs = page_for(b, st)
    pg.goto(URL + '#dashboard'); pg.wait_for_selector('#navAdmin:not([hidden])', timeout=15000)
    check('admin: nav visible', pg.locator('#navAdmin').is_visible())
    pg.click('#navAdmin'); pg.wait_for_selector('[data-req="q1"][data-do="approve"]', timeout=8000)
    t = pg.inner_text('#admReqs')
    check('admin: request row shows profile + note', 'SGT Jane Doe' in t and 'Sergeants time lead' in t, t)
    check('admin: section preselected from request', pg.eval_on_selector('[data-req-unit="q1"]', 'e=>e.value') == 's1')
    pg.click('[data-req="q1"][data-do="approve"]'); pg.wait_for_function("()=>document.querySelector('#admReqMsg').textContent.includes('Approved')", timeout=5000)
    rpc = [l for l in st['log'] if l[1] == 'rpc/review_role_request']
    check('admin: approve calls review_role_request once', len(rpc) == 1 and json.loads(rpc[0][3]) == {'p_request': 'q1', 'p_approve': True, 'p_unit': 's1', 'p_note': None}, rpc)
    check('admin: row removed after approve', 'No pending requests' in pg.inner_text('#admReqs'), pg.inner_text('#admReqs'))
    tree = pg.locator('#admUnits input').evaluate_all('es=>es.map(e=>e.value)')
    check('admin: org tree in order', tree == ['BACH', 'HESD', 'Section A', 'Section B'], tree)
    pg.select_option('#auKind', 'section'); pg.fill('#auName', 'Section C'); pg.click('#admUnitForm button[type=submit]')
    pg.wait_for_function("()=>document.querySelector('#auMsg').textContent.includes('Added')", timeout=5000)
    ou = [json.loads(l[3]) for l in st['log'] if l[1] == 'org_units' and l[0] == 'POST']
    check('admin: section created under unit', ou == [{'name': 'Section C', 'kind': 'section', 'parent_id': 'u1'}], ou)
    pg.select_option('#auKind', 'unit'); pg.fill('#auName', '   '); pg.click('#admUnitForm button[type=submit]'); pg.wait_for_timeout(200)
    check('admin: blank name rejected locally', 'required' in pg.inner_text('#auMsg') and len([l for l in st['log'] if l[1] == 'org_units']) == 1)
    check('admin: approved request stays gone after reload', 'No pending requests' in pg.inner_text('#admReqs'), pg.inner_text('#admReqs'))
    pg.set_viewport_size({'width': 390, 'height': 844}); pg.wait_for_timeout(200)
    ow = pg.evaluate("document.documentElement.scrollWidth - innerWidth")
    check('admin: no page-level horizontal overflow at 390px', ow <= 1, ow)
    pg.screenshot(path=__import__('os').path.join(__import__('os').path.dirname(__file__), 'out', 'roles_admin_mobile.png'), full_page=True)
    check('admin: no page errors', not errs, errs); ctx.close()

    # --- C. Offline: everything degrades, nothing breaks ---
    ctx, pg, errs = page_for(b, None)
    pg.goto(URL + '#settings'); pg.wait_for_timeout(1500)
    check('offline: section control disabled with message', pg.locator('#sSection').is_disabled() and 'Unavailable offline' in pg.inner_text('#sSection'))
    check('offline: request disabled', pg.locator('#reqTrainer').is_disabled())
    check('offline: admin nav hidden', pg.locator('#navAdmin').is_hidden())
    check('offline: no page errors', not errs, errs); ctx.close()
    b.close()

print('FAILED: ' + ', '.join(fails) if fails else 'ALL PASS'); sys.exit(1 if fails else 0)
