# roles_ui.py — roles after the trainer/leadership removal: admin is the only granted role; the app never calls the
# removed trainer, plan, lane, section, leaderboard or metrics endpoints. Mocked Supabase REST API (no network).
# Run from repo root after a build: python ict-sim-engine/tests/roles_ui.py   (exit code = result)
import json, sys, urllib.parse
from playwright.sync_api import sync_playwright
sys.path.insert(0, __import__('os').path.dirname(__file__))
from eng_common import URL, login_stub, skip_onb, ONBOARDED_ROWS

UID = '00000000-0000-4000-8000-000000000001'
# Tables and functions dropped by migration remove_trainer_features: no request may reach them.
REMOVED = {'org_units', 'role_requests', 'training_plans', 'plan_tasks', 'plan_attendees', 'training_lanes', 'section_settings',
           'rpc/section_leaderboard', 'rpc/unit_metrics', 'rpc/set_my_section', 'rpc/save_training_plan', 'rpc/review_role_request'}
fails = []
def check(name, cond, extra=''):
    print(('PASS ' if cond else 'FAIL ') + name + (f'  [{extra}]' if extra and not cond else ''))
    if not cond: fails.append(name)

def mock(ctx, state):
    """state: roles (own user_roles rows), accounts (admin RPC rows), seen (every REST call: method, path, query)."""
    def h(route):
        req = route.request; u = urllib.parse.urlparse(req.url); path = u.path.split('/rest/v1/')[-1]
        state['seen'].append((req.method, path, urllib.parse.unquote(u.query)))
        if path == 'user_roles': return route.fulfill(status=200, content_type='application/json', body=json.dumps(state['roles']))
        if path == 'rpc/admin_list_accounts': return route.fulfill(status=200, content_type='application/json', body=json.dumps(state['accounts']))
        if path == 'training_events' and req.method == 'GET': return route.fulfill(status=200, content_type='application/json', body=ONBOARDED_ROWS)
        if path in ('issue_reports', 'content_flags', 'validation_entries', 'training_events', 'profiles'): return route.fulfill(status=200, content_type='application/json', body='[]')
        route.abort()
    ctx.route('**/rest/v1/**', h)

def page_for(b, state, vp=None):
    ctx = b.new_context(viewport=vp or {'width': 1280, 'height': 860})
    login_stub(ctx)
    if state is not None: mock(ctx, state)  # registered after login_stub → matched first
    pg = ctx.new_page(); skip_onb(pg, 'light'); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    return ctx, pg, errs

def no_removed_calls(tag, st):
    bad = [s for s in st['seen'] if s[1] in REMOVED or (s[1] == 'profiles' and 'leaderboard' in s[2])]
    check(f'{tag}: no request to a removed table or function', not bad, bad)
    roles_q = [s[2] for s in st['seen'] if s[1] == 'user_roles']
    check(f'{tag}: user_roles read selects role only', roles_q and all('select=role&' in q + '&' and 'unit_id' not in q for q in roles_q), roles_q)

with sync_playwright() as p:
    b = p.chromium.launch()

    # --- A. Soldier: no trainer, metrics, section or leaderboard UI anywhere ---
    st = {'roles': [], 'accounts': [], 'seen': []}
    ctx, pg, errs = page_for(b, st)
    pg.goto(URL + '#dashboard'); pg.wait_for_selector('#dGreeting', timeout=15000); pg.wait_for_timeout(800)
    check('soldier: admin nav hidden', pg.locator('#navAdmin').is_hidden())
    check('soldier: no trainer or metrics nav links', pg.locator('[data-nav="trainer"], [data-nav="metrics"], #navTrainer, #navMetrics').count() == 0)
    check('soldier: no trainer/metrics views in the page', pg.locator('#v-trainer, #v-metrics').count() == 0)
    check('soldier: no plans card or leaderboard on Home', pg.locator('#dPlans, ol.lb').count() == 0)
    for h in ('trainer', 'metrics'):
        pg.goto(URL + '#' + h); pg.wait_for_timeout(300)
        check(f'soldier: #{h} falls back to Home', pg.locator('#v-dashboard').is_visible() and pg.locator('#v-dashboard').count() == 1)
    pg.goto(URL + '#settings'); pg.wait_for_timeout(300)
    check('soldier: Settings has no section/access card', pg.locator('#setRoles, #sSection, #reqTrainer, #reqLeader, #sLb').count() == 0)
    check('soldier: no View-as switch or Soldier-view bar', pg.locator('#sViewAsRow').is_hidden() and pg.locator('#viewAsBar').is_hidden())
    pg.goto(URL + '#lanes'); pg.wait_for_selector('#lnPick', timeout=8000)
    check('soldier: Practice lanes has the two lanes, no section lanes', pg.locator('#lnUnit').count() == 0 and pg.locator('.ln-lane').count() == 2)
    check('soldier: lanes copy has no unit-built lanes', 'unit-built' not in pg.inner_text('#v-lanes'))
    pg.goto(URL + '#admin'); pg.wait_for_timeout(500)
    check('soldier: #admin shows role-required, no data', 'Admin role required' in pg.inner_text('#admAccts'), pg.inner_text('#admAccts'))
    check('soldier: admin page has no role-request or org cards', pg.locator('#admReqs, #admUnits, #admUnitForm').count() == 0)
    no_removed_calls('soldier', st)
    check('soldier: no page errors', not errs, errs); ctx.close()

    # --- B. Admin: account requests, issues and flags remain; Refresh reloads ---
    st = {'roles': [{'role': 'admin'}], 'seen': [], 'accounts': [
        {'user_id': 'u-new', 'email': 'new.soldier@army.mil', 'status': 'pending', 'requested_at': '2026-12-12T10:00:00Z', 'full_name': 'New Soldier', 'rank': 'PV2', 'mos': '68W', 'unit': 'HHC'}]}
    ctx, pg, errs = page_for(b, st)
    pg.goto(URL + '#dashboard'); pg.wait_for_selector('#navAdmin:not([hidden])', timeout=15000)
    check('admin: nav visible with pending count', pg.locator('#navAdmin').is_visible() and pg.inner_text('#navAdminCount') == '1', pg.inner_text('#navAdminCount'))
    pg.click('#navAdmin'); pg.wait_for_selector('[data-acct="u-new"][data-do="approve"]', timeout=8000)
    check('admin: account request listed', 'new.soldier@army.mil' in pg.inner_text('#admAccts'))
    check('admin: issues and flags cards present', pg.locator('#admIssuesCard').is_visible() and pg.locator('#admFlags').count() == 1)
    check('admin: sub-heading no longer mentions trainer access', 'trainer' not in pg.inner_text('#v-admin .pagehead').lower(), pg.inner_text('#v-admin .pagehead'))
    n0 = len([s for s in st['seen'] if s[1] == 'rpc/admin_list_accounts'])
    pg.click('#admRefresh'); pg.wait_for_timeout(600)
    check('admin: Refresh reloads the account list', len([s for s in st['seen'] if s[1] == 'rpc/admin_list_accounts']) > n0)
    pg.set_viewport_size({'width': 390, 'height': 844}); pg.wait_for_timeout(200)
    ow = pg.evaluate("document.documentElement.scrollWidth - innerWidth")
    check('admin: no page-level horizontal overflow at 390px', ow <= 1, ow)
    pg.screenshot(path=__import__('os').path.join(__import__('os').path.dirname(__file__), 'out', 'roles_admin_mobile.png'), full_page=True)
    pg.set_viewport_size({'width': 1280, 'height': 860})
    # View as Soldier: the switch lives in Settings (admins only); the bar and the admin page lead back.
    pg.goto(URL + '#settings'); pg.wait_for_timeout(300)
    check('admin: View-as switch shown, Admin selected', pg.locator('#sViewAsRow').is_visible() and pg.get_attribute('#sViewAs [data-v="admin"]', 'aria-pressed') == 'true')
    check('admin: no Soldier-view bar in admin view', pg.locator('#viewAsBar').is_hidden())
    pg.click('#sViewAs [data-v="soldier"]'); pg.wait_for_timeout(200)
    check('soldier view: admin nav hidden', pg.locator('#navAdmin').is_hidden())
    check('soldier view: bar shown', pg.locator('#viewAsBar').is_visible() and 'Soldier view' in pg.inner_text('#viewAsBar'))
    check('soldier view: choice saved on the device', pg.evaluate("JSON.parse(localStorage.getItem('ictse.prefs.v1')).viewAs") == 'soldier')
    pg.reload(); pg.wait_for_selector('#viewAsBar:not([hidden])', timeout=15000)
    check('soldier view: survives reload', pg.locator('#navAdmin').is_hidden())
    pg.goto(URL + '#admin'); pg.wait_for_selector('[data-viewas]', timeout=8000)
    check('soldier view: #admin shows no account data', 'new.soldier@army.mil' not in pg.inner_text('#v-admin'))
    pg.click('[data-viewas]'); pg.wait_for_selector('[data-acct="u-new"]', timeout=8000)
    check('admin page button: back to admin view, queue loads', pg.locator('#navAdmin').is_visible() and pg.locator('#viewAsBar').is_hidden())
    pg.goto(URL + '#settings'); pg.click('#sViewAs [data-v="soldier"]'); pg.wait_for_timeout(200)
    pg.click('#viewAsBack'); pg.wait_for_timeout(200)
    check('bar button: back to admin view', pg.locator('#navAdmin').is_visible() and pg.locator('#viewAsBar').is_hidden() and pg.get_attribute('#sViewAs [data-v="admin"]', 'aria-pressed') == 'true')
    pg.click('#sViewAs [data-v="soldier"]'); pg.click('[data-act="signout"]'); pg.wait_for_timeout(800)
    check('sign-out: Soldier-view bar gone with the admin role', pg.locator('#viewAsBar').is_hidden())
    no_removed_calls('admin', st)
    check('admin: no page errors', not errs, errs); ctx.close()

    # --- C. Offline: everything degrades, nothing breaks ---
    ctx, pg, errs = page_for(b, None)
    pg.goto(URL + '#settings'); pg.wait_for_timeout(1500)
    check('offline: admin nav hidden', pg.locator('#navAdmin').is_hidden())
    check('offline: no page errors', not errs, errs); ctx.close()
    b.close()

print('FAILED: ' + ', '.join(fails) if fails else 'ALL PASS'); sys.exit(1 if fails else 0)
