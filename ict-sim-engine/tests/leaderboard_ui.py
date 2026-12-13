# leaderboard_ui.py — Phase 3.3 opt-in section leaderboard against a mocked Supabase REST API (no network).
# Run from repo root after a build: python ict-sim-engine/tests/leaderboard_ui.py   (exit code = result)
import json, os, sys, urllib.parse
sys.stdout.reconfigure(encoding='utf-8')
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(__file__))
from eng_common import URL, login_stub, skip_onb

UID = '00000000-0000-4000-8000-000000000001'
UNITS = [{'id': 'm1', 'parent_id': None, 'name': 'BACH', 'kind': 'mtf'}, {'id': 'u1', 'parent_id': 'm1', 'name': 'HESD', 'kind': 'unit'},
         {'id': 's1', 'parent_id': 'u1', 'name': 'Section A', 'kind': 'section'}]
fails = []
def check(name, cond, extra=''):
    print(('PASS ' if cond else 'FAIL ') + name + (f'  [{extra}]' if extra and not cond else ''))
    if not cond: fails.append(name)

def mock(ctx, st):
    def h(route):
        req = route.request; u = urllib.parse.urlparse(req.url); path = u.path.split('/rest/v1/')[-1]; m = req.method; body = req.post_data or ''
        if path == 'rpc/section_leaderboard':
            return route.fulfill(status=200, content_type='application/json', body=json.dumps(st['board'] if st['opt'] else []))
        if m in ('POST', 'PATCH'):
            st['log'].append((m, path, u.query, body))
            if path == 'profiles' and m == 'PATCH': st['opt'] = json.loads(body)['leaderboard_opt_in']; return route.fulfill(status=200, content_type='application/json', body='[{"id":"%s"}]' % UID)
            if path == 'section_settings': st['sec'] = json.loads(body)['leaderboard']; return route.fulfill(status=201, body='')
            return route.fulfill(status=204, body='')
        if path == 'profiles' and 'leaderboard_opt_in' in u.query: data = [{'leaderboard_opt_in': st['opt']}]
        elif path == 'section_settings': data = [{'unit_id': 's1', 'leaderboard': st['sec']}]
        elif path == 'user_roles': data = st['roles']
        elif path == 'org_units': data = UNITS
        elif path in ('role_requests', 'training_plans', 'training_events', 'profiles'): data = []
        else: return route.abort()
        route.fulfill(status=200, content_type='application/json', body=json.dumps(data))
    ctx.route('**/rest/v1/**', h)

with sync_playwright() as p:
    b = p.chromium.launch()
    # --- Soldier: opt in from Settings, then see the board on Home ---
    st = {'opt': False, 'sec': True, 'log': [], 'roles': [{'role': 'soldier', 'unit_id': 's1'}],
          'board': [{'pos': 1, 'label': 'Bob B.', 'me': False}, {'pos': 2, 'label': '<img src=x onerror=window.__x=1>', 'me': False}, {'pos': 3, 'label': 'Ann A.', 'me': True}, {'pos': 4, 'label': 'Dee D.', 'me': False}]}
    ctx = b.new_context(viewport={'width': 1280, 'height': 900}); login_stub(ctx); mock(ctx, st)
    pg = ctx.new_page(); skip_onb(pg, 'light'); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(URL + '#dashboard'); pg.wait_for_selector('#dGame .streak', timeout=60000); pg.wait_for_timeout(800)
    check('home: no leaderboard when not opted in', pg.locator('#dGame .lb').count() == 0)
    pg.goto(URL + '#settings'); pg.wait_for_function("()=>!document.querySelector('#sLb button').disabled", timeout=15000)
    check('settings: opt-in defaults to Off', pg.get_attribute('#sLb [data-v="off"]', 'aria-pressed') == 'true')
    pg.click('#sLb [data-v="on"]'); pg.wait_for_function("()=>document.querySelector('#sLb [data-v=on]').getAttribute('aria-pressed')==='true'", timeout=5000)
    w = [l for l in st['log'] if l[1] == 'profiles']
    check('settings: opt-in PATCHes own profile only', len(w) == 1 and f'id=eq.{UID}' in w[0][2] and json.loads(w[0][3]) == {'leaderboard_opt_in': True}, w)
    check('settings: confirmation explains the 4-Soldier rule', '4+' in pg.inner_text('#sLbMsg'))
    pg.click('#sTheme [data-v="light"]')
    check('settings: theme change does not clear opt-in state', pg.get_attribute('#sLb [data-v="on"]', 'aria-pressed') == 'true')
    pg.goto(URL + '#dashboard'); pg.wait_for_selector('#dGame .lb li', timeout=10000)
    items = pg.locator('#dGame .lb li').all_inner_texts()
    check('home: ranked list with rank + short name only', len(items) == 4 and items[0].startswith('1') and 'Bob B.' in items[0], items)
    check('home: own row marked', pg.locator('#dGame .lb li.me').count() == 1 and '(you)' in pg.inner_text('#dGame .lb li.me'))
    check('home: names are escaped', pg.evaluate('window.__x') is None and pg.locator('#dGame .lb img').count() == 0)
    pg.goto(URL + '#settings'); pg.wait_for_function("()=>!document.querySelector('#sLb button').disabled", timeout=15000)
    pg.click('#sLb [data-v="off"]'); pg.wait_for_timeout(500); pg.goto(URL + '#dashboard'); pg.wait_for_timeout(1200)
    check('home: opting out removes the board', pg.locator('#dGame .lb').count() == 0)
    check('soldier: no page errors', not errs, errs)
    ctx.close()

    # --- Trainer: section switch ---
    st = {'opt': False, 'sec': False, 'log': [], 'board': [], 'roles': [{'role': 'trainer', 'unit_id': 's1'}]}
    ctx = b.new_context(viewport={'width': 1280, 'height': 900}); login_stub(ctx); mock(ctx, st)
    pg = ctx.new_page(); skip_onb(pg, 'light'); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(URL + '#trainer'); pg.wait_for_selector('#trLb [data-lb-unit="s1"]', timeout=20000)
    check('trainer: switch shows section path, Off', 'BACH › HESD › Section A' in pg.inner_text('#trLb') and pg.get_attribute('#trLb [data-v="off"]', 'aria-pressed') == 'true', pg.inner_text('#trLb'))
    pg.click('#trLb [data-v="on"]'); pg.wait_for_function("()=>document.querySelector('#trLb [data-v=on]').getAttribute('aria-pressed')==='true'", timeout=5000)
    w = [l for l in st['log'] if l[1] == 'section_settings']
    check('trainer: upserts section_settings for own section', len(w) == 1 and json.loads(w[0][3])['unit_id'] == 's1' and json.loads(w[0][3])['leaderboard'] is True, w)
    check('trainer: confirmation shown', 'on for this section' in pg.inner_text('#trLbMsg'))
    check('trainer: no page errors', not errs, errs)
    b.close()

print('FAILED: ' + ', '.join(fails) if fails else 'ALL PASS'); sys.exit(1 if fails else 0)
