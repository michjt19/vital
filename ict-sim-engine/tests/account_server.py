# account_server.py — a pretend account server and a few helpers for the browser tests that sign in with the real form (tabs_ui.py, session_ui.py).
# Sign-in, profiles and the add-only training record, all in memory: no real account, no network. Always tests dist/ (or TABS_DIST).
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

class Server:  # the account server: sign-in, profiles and the add-only training record. ended = it no longer renews a sign-in, down = sign-in answers 503, mute = sign-in never answers
    def __init__(s): s.ended = s.down = s.mute = False; s.rows = {u: [{'payload': {'ts': 1796000000000, 'type': 'onboarding.completed', 'uuid': 'onb-' + u[-1], 'skipped': True}, 'created_at': '2026-12-01T00:00:00Z'}] for u in ID.values()}
    def has(s, email, uuid): return any(r['payload']['uuid'] == uuid for r in s.rows[ID[email]])
    def __call__(s, route):
        q = route.request; path = urllib.parse.urlparse(q.url).path; reply = lambda o, status=200: route.fulfill(status=status, content_type='application/json', body=json.dumps(o), headers=CORS)
        if q.method == 'OPTIONS' or path.endswith('/logout'): return reply({})
        if path.endswith('/token'):
            if s.mute: return
            if s.down: return reply({'message': 'Service unavailable'}, 503)
            b = json.loads(q.post_data)
            if s.ended and 'email' not in b: return reply({'code': 'refresh_token_not_found', 'error_code': 'refresh_token_not_found', 'msg': 'Invalid Refresh Token: Refresh Token Not Found'}, 400)
            e = b.get('email') or b['refresh_token'][2:]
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
CHROME = ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] if sys.platform == 'win32' else []
