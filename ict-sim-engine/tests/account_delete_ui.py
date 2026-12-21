# account_delete_ui.py — Settings → Delete account: the DELETE gate, a failed delete changes nothing on the device,
# a confirmed delete wipes the device and lands on the landing page with a notice. Supabase is stubbed (no network).
# Run after a build: python ict-sim-engine/tests/account_delete_ui.py
import json, os, pathlib, re, sys
sys.stdout.reconfigure(encoding='utf-8')
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(__file__))
from eng_common import ARGS, login_stub, skip_onb

DIST = pathlib.Path(__file__).resolve().parent.parent / 'engine' / 'dist' / 'ict_sim_engine.html'
URL = DIST.as_uri()
KEY = 'sb-' + re.search(r'https://([a-z0-9]+)\.supabase\.co', DIST.read_text(encoding='utf-8')).group(1) + '-auth-token'
fails = []
def check(name, cond, extra=''):
    print(('PASS ' if cond else 'FAIL ') + name + (f'  [{extra}]' if extra and not cond else ''))
    if not cond: fails.append(name)

with sync_playwright() as p:
    b = p.chromium.launch(args=ARGS); pg = b.new_page(viewport={'width': 1280, 'height': 900})
    errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    skip_onb(pg); login_stub(pg)
    # login_stub re-injects the session on every load; after a real delete the session must stay gone.
    pg.add_init_script('if (sessionStorage.getItem("vital.accountDeleted")) localStorage.removeItem(%s)' % json.dumps(KEY))
    pg.goto(URL + '#settings'); pg.wait_for_timeout(2500)
    pg.evaluate("()=>localStorage.setItem('ictse.events.v1', JSON.stringify({learner:{name:'SPC Test'},events:[]}))")

    pg.click('[data-act=delete-account]'); pg.wait_for_timeout(200)
    check('dialog opens', pg.is_visible('#delDlg'))
    check('copy says it cannot be undone', 'cannot be undone' in pg.inner_text('#delBody'))
    check('button off before typing', pg.is_disabled('#delYes'))
    pg.fill('#delType', 'delete'); check('lower case keeps it off', pg.is_disabled('#delYes'))
    pg.fill('#delType', 'DELETE'); check('DELETE turns it on', pg.is_enabled('#delYes'))

    # 1. server unreachable (login_stub aborts Supabase): nothing local changes
    pg.click('#delYes'); pg.wait_for_function("()=>/not deleted/.test(document.querySelector('#delMsg').textContent)", timeout=15000)
    check('failure is reported', 'was not deleted' in pg.inner_text('#delMsg'))
    check('failure keeps the session', pg.evaluate('k=>!!localStorage.getItem(k)', KEY))
    check('failure keeps the record', pg.evaluate("()=>!!localStorage.getItem('ictse.events.v1')"))
    check('can retry', pg.is_enabled('#delYes') and pg.is_enabled('#delNo'))

    # 2. server confirms: device wiped, landing page with notice
    calls = []
    def ok(route):
        calls.append(route.request.url); route.fulfill(status=200, content_type='application/json', body='null')
    pg.route('**/rest/v1/rpc/delete_my_account', ok)
    with pg.expect_navigation(timeout=15000):
        pg.click('#delYes')
    pg.wait_for_timeout(1500)
    check('RPC called once', len(calls) == 1, str(calls))
    check('session gone', pg.evaluate('k=>!localStorage.getItem(k)', KEY))
    check('record gone', pg.evaluate("()=>!localStorage.getItem('ictse.events.v1')"))
    check('landing page shown', pg.is_visible('#v-landing'))
    check('deleted notice shown', pg.is_visible('#landingMsg'))
    check('notice shows once', pg.evaluate("()=>!sessionStorage.getItem('vital.accountDeleted')"))
    check('no page errors', not errs, '; '.join(errs))
    b.close()

print(f'account_delete_ui: {"all passed" if not fails else f"{len(fails)} failed"}')
sys.exit(1 if fails else 0)
