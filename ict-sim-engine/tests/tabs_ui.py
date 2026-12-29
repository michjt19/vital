# tabs_ui.py — VITAL open in two tabs, in the built page, against a fake account server (no real account, no network). Checks: a tab that was on
# the sign-in page when another tab signed in saves to the account like any other; nobody's records reach the next soldier's account on a shared
# computer; records made offline in two tabs are all kept. The rules themselves are in tabs_unit.mjs.
# Run from repo root after a build: python ict-sim-engine/tests/tabs_ui.py   (exit code = result)
import functools, http.server, json, os, pathlib, re, sys, threading, time, urllib.parse
from playwright.sync_api import sync_playwright

DIST = pathlib.Path(os.environ.get('TABS_DIST') or pathlib.Path(__file__).resolve().parent.parent / 'engine' / 'dist')
REF = re.search(r'https://([a-z0-9]+)\.supabase\.co', (DIST / 'ict_sim_engine.html').read_text(encoding='utf-8')).group(1)
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
class Files(http.server.ThreadingHTTPServer):
    def handle_error(self, *a): pass # a tab that starts again drops its downloads
srv = Files(('127.0.0.1', 0), functools.partial(Quiet, directory=str(DIST))); threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = f'http://127.0.0.1:{srv.server_port}/ict_sim_engine.html'
ID = {'one@example.com': '00000000-0000-4000-8000-000000000001', 'two@example.com': '00000000-0000-4000-8000-000000000002'}
NAME = {ID['one@example.com']: 'Soldier One', ID['two@example.com']: 'Soldier Two'}
CORS = {'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*'}
fails = []
def check(name, cond, extra=''):
    print(('PASS ' if cond else 'FAIL ') + name + (f'  [{extra}]' if extra and not cond else ''), flush=True)
    if not cond: fails.append(name)

class Server:  # the account server: sign-in, profiles and the add-only training record
    def __init__(s): s.rows = {u: [{'payload': {'ts': 1796000000000, 'type': 'onboarding.completed', 'uuid': 'onb-' + u[-1], 'skipped': True}, 'created_at': '2026-12-01T00:00:00Z'}] for u in ID.values()}
    def has(s, email, uuid): return any(r['payload']['uuid'] == uuid for r in s.rows[ID[email]])
    def __call__(s, route):
        q = route.request; path = urllib.parse.urlparse(q.url).path; reply = lambda o, status=200: route.fulfill(status=status, content_type='application/json', body=json.dumps(o), headers=CORS)
        if q.method == 'OPTIONS' or path.endswith('/logout'): return reply({})
        if path.endswith('/token'):
            b = json.loads(q.post_data); e = b.get('email') or b['refresh_token'][2:]
            return reply({'access_token': f'tok.{ID[e]}.x', 'refresh_token': 'r-' + e, 'token_type': 'bearer', 'expires_in': 3600, 'expires_at': int(time.time()) + 3600,
                          'user': {'id': ID[e], 'aud': 'authenticated', 'role': 'authenticated', 'email': e, 'app_metadata': {}, 'user_metadata': {}, 'created_at': '2026-12-11T00:00:00Z'}})
        who = (q.headers.get('authorization') or '..').split('.')[1]; table = path.split('/')[-1]; one = 'pgrst.object' in (q.headers.get('accept') or '')
        if table == 'training_events' and q.method == 'POST':
            for r in json.loads(q.post_data): s.rows[r['user_id']].append({'payload': r['payload'], 'created_at': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime())})
            return reply([], 201)
        got = {'training_events': s.rows.get(who, []), 'account_status': [{'status': 'approved'}], 'profiles': [{'full_name': NAME.get(who), 'rank': 'SPC', 'mos': '68W', 'unit': 'Unit'}]}.get(table, [])
        return reply(got[0] if one and got else got)

RECORD = "(note)=>__ICT.store.append('run.completed',{ict:'derm-0125',mode:'evaluation',go:true,time:60,errors:0,note}).uuid"
NOTES = "()=>__ICT.store.events.filter(e=>e.type==='run.completed').map(e=>e.note).sort()"
def until(what, sec=8):
    end = time.time() + sec
    while time.time() < end:
        if what(): return True
        pages[0].wait_for_timeout(100)
    return False
def ready(pg): pg.wait_for_selector('#boot', state='detached', timeout=60000)
def tab(ctx, at): pg = ctx.new_page(); pages.insert(0, pg); pg.goto(URL + at); ready(pg); return pg
def sign_in(pg, email): pg.evaluate("()=>{location.hash='#login'}"); pg.fill('#authEmail', email); pg.fill('#authPassword', 'made-up-value-9'); pg.click('#authSubmit'); shown(pg, NAME[ID[email]])
def shown(pg, name):
    try: pg.wait_for_function("(n)=>!document.querySelector('#shell').hidden&&__ICT.store.learner.name===n", arg=name, timeout=8000); return True
    except Exception: return False
def start(b): ctx = b.new_context(viewport={'width': 1280, 'height': 860}, reduced_motion='reduce'); server = Server(); ctx.route('**/*.supabase.co/**', server); return ctx, server
pages = []

def second_tab(b):
    ctx, server = start(b); a = tab(ctx, '#login'); c = tab(ctx, '#login'); sign_in(a, 'one@example.com')
    check('signed in on one tab: the other opens with the soldier\'s name', shown(c, 'Soldier One'), c.evaluate("()=>[location.hash,__ICT.store.learner.name]"))
    u = c.evaluate(RECORD, 'in the second tab'); check('a run done in the second tab reaches the account', until(lambda: server.has('one@example.com', u)))
    check('Settings in the second tab says it is synced', until(lambda: c.evaluate("()=>document.querySelector('#syncStatus').textContent").startswith('Synced')), c.evaluate("()=>document.querySelector('#syncStatus').textContent"))
    check('the first tab has that run too', until(lambda: 'in the second tab' in a.evaluate(NOTES)), a.evaluate(NOTES)); ctx.close()

def shared_computer(b):
    ctx, server = start(b); a = tab(ctx, '#login'); sign_in(a, 'one@example.com'); u = a.evaluate(RECORD, 'soldier one'); until(lambda: server.has('one@example.com', u))
    c = tab(ctx, '#dashboard'); shown(c, 'Soldier One'); a.evaluate("()=>document.querySelector('[data-act=signout]').click()")
    a.wait_for_function("()=>!document.querySelector('#v-landing').hidden&&!localStorage.getItem('ictse.sync.v1')", timeout=15000); ready(a)
    gone = lambda: c.evaluate("()=>!!window.__ICT&&!document.querySelector('#v-landing').hidden&&!__ICT.store.events.length&&!__ICT.store.learner.name")
    check('signed out on one tab: the other forgets the soldier too', until(gone), c.evaluate("()=>[location.hash,window.__ICT?.store.learner.name]"))
    sign_in(a, 'two@example.com'); check('soldier two signs in: the other tab shows soldier two', shown(c, 'Soldier Two'), c.evaluate("()=>[location.hash,__ICT.store.learner.name]"))
    check('and none of soldier one\'s runs', c.evaluate(NOTES) == [], c.evaluate(NOTES))
    v = c.evaluate(RECORD, 'soldier two'); check('soldier two\'s run in the other tab reaches soldier two\'s account', until(lambda: server.has('two@example.com', v)))
    c.reload(); ready(c); shown(c, 'Soldier Two'); c.wait_for_timeout(1500)
    check('soldier one\'s run is never sent to soldier two\'s account', not server.has('two@example.com', u)); ctx.close()

def offline(b):
    ctx, server = start(b); a = tab(ctx, '#login'); sign_in(a, 'one@example.com'); c = tab(ctx, '#dashboard'); shown(c, 'Soldier One')
    ctx.set_offline(True); v = c.evaluate(RECORD, 'offline in tab two'); u = a.evaluate(RECORD, 'offline in tab one'); c.close(); pages.remove(c); ctx.set_offline(False)
    check('back online: both tabs\' offline runs reach the account', until(lambda: server.has('one@example.com', u) and server.has('one@example.com', v)), (server.has('one@example.com', u), server.has('one@example.com', v)))
    a.reload(); ready(a); check('and both are on the device', a.evaluate(NOTES) == ['offline in tab one', 'offline in tab two'], a.evaluate(NOTES)); ctx.close()

# Soldier one's sign-in ran out without a sign-out, so the device still holds their record when soldier two signs in: sync is paused until "Start fresh".
def start_fresh(b):
    ctx, server = start(b); a = tab(ctx, '#login'); sign_in(a, 'one@example.com'); u = a.evaluate(RECORD, 'soldier one'); until(lambda: server.has('one@example.com', u))
    a.evaluate("(k)=>localStorage.removeItem(k)", f'sb-{REF}-auth-token'); a.goto('about:blank'); a.goto(URL + '#login'); ready(a)
    a.fill('#authEmail', 'two@example.com'); a.fill('#authPassword', 'made-up-value-9'); a.click('#authSubmit'); a.wait_for_function("()=>!document.querySelector('#shell').hidden")
    c = tab(ctx, '#settings'); paused = lambda pg: pg.evaluate("()=>document.querySelector('#syncStatus').textContent").startswith('Cloud sync paused')
    check('someone else\'s record on the device: sync is paused in both tabs', until(lambda: paused(a) and paused(c)))
    a.evaluate("()=>{document.querySelector('[data-act=reset]').click();document.querySelector('#resetYes').click()}")
    check('Start fresh on one tab: both show soldier two', shown(a, 'Soldier Two') and shown(c, 'Soldier Two'), c.evaluate("()=>__ICT.store.learner.name"))
    v = c.evaluate(RECORD, 'soldier two'); check('a run in the other tab reaches soldier two\'s account', until(lambda: server.has('two@example.com', v)))
    check('and soldier one\'s run does not', not server.has('two@example.com', u) and a.evaluate(NOTES) == ['soldier two'], a.evaluate(NOTES)); ctx.close()

with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] if sys.platform == 'win32' else [])
    for part in (second_tab, shared_computer, offline, start_fresh):
        if len(sys.argv) < 2 or sys.argv[1] == part.__name__: pages.clear(); part(b)
    b.close()
print(f'{len(fails)} failure(s)'); sys.exit(1 if fails else 0)
