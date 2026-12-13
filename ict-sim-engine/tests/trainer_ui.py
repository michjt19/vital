# trainer_ui.py — Phase 2.2–2.4 trainer views against a mocked Supabase REST API (no real account, no network).
# Run from repo root after a build: python ict-sim-engine/tests/trainer_ui.py   (exit code = result)
import json, os, sys, time, urllib.parse
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(__file__))
from eng_common import URL, login_stub, skip_onb, OUT_DIR

DAY = 86400000; NOW = int(time.time() * 1000)
def ev(t, ict, days, **k): return {'type': t, 'ict': ict, 'ts': NOW - int(days * DAY), **k}
def run(ict, days, go, log=None, **k):
    d = {'mode': 'evaluation', 'go': go, 'time': 90, 'errors': len(log or []), **k}
    if log is not None: d['errorLog'] = log
    return ev('run.completed', ict, days, **d)
UNITS = [{'id': 'm1', 'parent_id': None, 'name': 'BACH', 'kind': 'mtf'}, {'id': 'u1', 'parent_id': 'm1', 'name': 'HESD', 'kind': 'unit'},
         {'id': 's1', 'parent_id': 'u1', 'name': 'Section A', 'kind': 'section'}]
PROFILES = [{'id': 'a', 'full_name': 'Able', 'rank': 'SPC', 'mos': '68W', 'unit': 'HESD'},
            {'id': 'b', 'full_name': 'Baker-Longname-Smith', 'rank': 'SGT', 'mos': '68W', 'unit': 'HESD'}]
EVENTS = {
    'a': [ev('ict.completed', 'tq-tfc', 20), run('tq-tfc', 3, False, [{'step': 'S3', 'code': 'X'}]), run('tq-tfc', 1, False, [{'step': 'S3', 'code': 'X'}]),
          ev('test.submitted', 'tq-tfc', 1, correct=8, total=10, pass_=False),
          ev('test.submitted', 'tq-tfc', 0.5, correct='<img src=x onerror="window.__xss=1">', total='<b>9</b>', pass_=False),
          run('tq-tfc', 0.4, False, [None, {'step': 7}, {'step': 'S3', 'code': 'X'}], errors='<i>x</i>')],
    'b': [ev('ict.completed', 'tq-tfc', 400), ev('ict.completed', 'io-0237', 350), run('io-0237', 2, True, []), run('tq-tfc', 5, False)],  # tq overdue; legacy run
}
fails = []
def check(name, cond, extra=''):
    print(('PASS ' if cond else 'FAIL ') + name + (f'  [{extra}]' if extra and not cond else ''))
    if not cond: fails.append(name)

def mock(ctx, roles, members, fail_events=False):
    calls = []
    def h(route):
        u = urllib.parse.urlparse(route.request.url); path = u.path.split('/rest/v1/')[-1]; q = urllib.parse.unquote(u.query); calls.append((route.request.method, path, q))
        if route.request.method != 'GET': return route.fulfill(status=204, body='')
        if path == 'user_roles': data = members if 'role=eq.soldier' in q else roles
        elif path == 'org_units': data = UNITS
        elif path == 'role_requests': data = []
        elif path == 'profiles': data = PROFILES
        elif path == 'training_events':
            if fail_events: return route.fulfill(status=500, content_type='application/json', body='{"message":"boom"}')
            data = [{'user_id': uid, 'payload': {**e, **({'pass': e.pop('pass_')} if 'pass_' in e else {})}} for uid, es in EVENTS.items() for e in [dict(x) for x in es]]
        else: return route.abort()
        route.fulfill(status=200, content_type='application/json', body=json.dumps(data))
    ctx.route('**/rest/v1/**', h)
    return calls

def open_ctx(b, roles, members, vp=None, **k):
    ctx = b.new_context(viewport=vp or {'width': 1280, 'height': 900}); login_stub(ctx); calls = mock(ctx, roles, members, **k)
    pg = ctx.new_page(); skip_onb(pg, 'light'); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    return ctx, pg, errs, calls

MEMBERS = [{'user_id': 'a', 'unit_id': 's1'}, {'user_id': 'b', 'unit_id': 's1'}]
with sync_playwright() as p:
    b = p.chromium.launch()
    ctx, pg, errs, calls = open_ctx(b, [{'role': 'trainer', 'unit_id': 's1'}], MEMBERS)
    pg.goto(URL + '#dashboard'); pg.wait_for_selector('#navTrainer:not([hidden])', timeout=15000)
    check('trainer: nav visible, admin nav hidden', pg.locator('#navTrainer').is_visible() and pg.locator('#navAdmin').is_hidden())
    ids = pg.evaluate("__ICT.registry.ids().filter(id=>__ICT.registry.get(id).validation.ok && __ICT.registry.get(id).pkg.kind!=='orientation')")
    pg.click('#navTrainer'); pg.wait_for_selector('#trRoster tr[data-uid]', timeout=10000)
    q = [c for c in calls if c[1] == 'training_events' and 'user_id=in.' in c[2]]  # own-record sync uses user_id=eq.
    check('trainer: events fetched for section members only, ict.opened excluded', q and 'user_id=in.(a,b)' in q[0][2] and 'event_type=neq.ict.opened' in q[0][2], q)
    check('trainer: status line names section', 'BACH › HESD › Section A' in pg.inner_text('#trMsg') and '2 Soldiers' in pg.inner_text('#trMsg'), pg.inner_text('#trMsg'))
    first = pg.locator('#trRoster tbody tr').first.get_attribute('data-uid')
    check('roster: default sort = most overdue first (Baker)', first == 'b', first)
    rb = pg.locator('#trRoster tr[data-uid="b"] td').all_inner_texts()
    check('roster: Baker counts (current 1, due 1, overdue 1)', rb[2:5] == ['1', '1', '1'], rb)
    pg.click('[data-sort="name"]'); first = pg.locator('#trRoster tbody tr').first.get_attribute('data-uid')
    check('roster: sort by name ascending', first == 'b', first)  # "SGT Baker…" < "SPC Able"
    pg.click('[data-sort="name"]'); first = pg.locator('#trRoster tbody tr').first.get_attribute('data-uid')
    check('roster: sort toggles', first == 'a', first)
    pg.click('#trRoster tr[data-uid="a"]'); pg.wait_for_selector('#trDetailCard:not([hidden])')
    check('roster: detail opens read-only transcript', pg.inner_text('#trDetailName') == 'SPC Able' and 'GO · current' in pg.inner_text('#trDetail'), pg.inner_text('#trDetail')[:200])
    # heat map
    pg.click('#trTabs [data-v="heat"]'); pg.wait_for_selector('#trHeat td.hc')
    cell = lambda u, i: pg.locator(f'#trHeat td.hc[data-uid="{u}"][data-ict="{i}"]')
    check('heat: one row per ICT', pg.locator('#trHeat tbody tr').count() == len(ids), (pg.locator('#trHeat tbody tr').count(), ids))
    check('heat: Able tq red (2 consecutive NO-GOs)', 'hc-red' in cell('a', 'tq-tfc').get_attribute('class'))
    check('heat: Baker tq red (overdue), io due', 'hc-red' in cell('b', 'tq-tfc').get_attribute('class') and 'hc-due' in cell('b', 'io-0237').get_attribute('class'))
    check('heat: no-data cell gray', 'hc-none' in cell('a', 'io-0237').get_attribute('class'))
    tip = cell('a', 'tq-tfc').get_attribute('title')
    check('heat: tooltip has last eval, counts, most-missed step', 'Last eval:' in tip and 'GO 0 / NO-GO 3' in tip and 'Most-missed step:' in tip, tip)
    hdr = pg.locator('#trHeat th.sn').all_inner_texts()
    check('heat: names truncated to 12 chars', any(h.endswith('…') and len(h) == 13 for h in hdr), hdr)
    cell('a', 'tq-tfc').click(); pg.wait_for_selector('#trCell:not([hidden])')
    check('security: untrusted payload fields never render as HTML', pg.evaluate('window.__xss') is None and pg.locator('#trCell img, #trCell b b, #trCell i').count() == 0 and '(0/0)' in pg.inner_text('#trCell'), pg.inner_html('#trCell')[:300])
    t = pg.inner_text('#trCell'); check('heat: cell drawer lists attempts', 'NO-GO' in t and 'Knowledge check' in t, t)
    # weak spots
    pg.click('#trTabs [data-v="weak"]'); pg.wait_for_selector('#trWeakCard:not([hidden])')
    t = pg.inner_text('#trWeak'); n = pg.inner_text('#trWeakNote')
    check('weak: S3 miss in tq at 100% (2/2 tracked runs)', '100%' in t, t)
    check('weak: thin-data and legacy footnotes', 'Fewer than 3 Soldiers' in n and '1 older run' in n, n)
    pg.select_option('#trWeakIct', 'io-0237'); t = pg.inner_text('#trWeak')
    check('weak: filter by task (io has no misses)', 'No missed steps' in t, t)
    pg.set_viewport_size({'width': 390, 'height': 844}); pg.click('#trTabs [data-v="heat"]'); pg.wait_for_timeout(200)
    ow = pg.evaluate('document.documentElement.scrollWidth - innerWidth'); check('mobile: heat map scrolls inside its card, not the page', ow <= 1, ow)
    pg.screenshot(path=OUT_DIR + 'trainer_heat_mobile.png', full_page=True)
    check('trainer: no page errors', not errs, errs); ctx.close()

    # events request fails → error state, no stale data
    ctx, pg, errs, calls = open_ctx(b, [{'role': 'trainer', 'unit_id': 's1'}], MEMBERS, fail_events=True)
    pg.goto(URL + '#trainer'); pg.wait_for_function("()=>document.querySelector('#trMsg').textContent.includes('Could not load')", timeout=15000)
    check('error: roster hidden on failure', pg.locator('#trRosterCard').is_hidden())
    check('error: no page errors', not errs, errs); ctx.close()

    # Soldier: no trainer nav; #trainer says role required
    ctx, pg, errs, calls = open_ctx(b, [{'role': 'soldier', 'unit_id': 's1'}], [])
    pg.goto(URL + '#trainer'); pg.wait_for_function("()=>document.querySelector('#trMsg').textContent.includes('Trainer role required')", timeout=15000)
    check('soldier: trainer nav hidden', pg.locator('#navTrainer').is_hidden())
    check('soldier: no section records requested', not any(c[1] == 'training_events' and 'user_id=in.' in c[2] for c in calls))
    check('soldier: no page errors', not errs, errs); ctx.close()
    b.close()

print('FAILED: ' + ', '.join(fails) if fails else 'ALL PASS'); sys.exit(1 if fails else 0)
