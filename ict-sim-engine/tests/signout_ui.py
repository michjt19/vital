# signout_ui.py — sign-out wipes the device; unsynced records are never discarded without asking (SECURITY_AUDIT.md VITAL-14).
# Run from repo root after a build: python ict-sim-engine/tests/signout_ui.py   (exit code = result)
import json, os, re, sys, time, pathlib
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from eng_common import URL, skip_onb
from playwright.sync_api import sync_playwright

HTML = (pathlib.Path(__file__).resolve().parent.parent / 'engine' / 'dist' / 'ict_sim_engine.html').read_text(encoding='utf-8')
REF = re.search(r'https://([a-z0-9]+)\.supabase\.co', HTML).group(1)
KEY = f'sb-{REF}-auth-token'
UID = '00000000-0000-4000-8000-000000000001'
SESS = {'access_token': 'x.y.z', 'refresh_token': 'r', 'token_type': 'bearer', 'expires_in': 3600, 'expires_at': int(time.time()) + 3600,
        'user': {'id': UID, 'aud': 'authenticated', 'role': 'authenticated', 'email': 't@example.com', 'app_metadata': {}, 'user_metadata': {}, 'created_at': '2026-12-11T00:00:00Z'}}
NOW = int(time.time() * 1000)
EVENTS = {'schema': 1, 'learner': {'id': 'L-ABC123', 'name': 'SPC Private Person', 'unit': 'HHC 1-1', 'rank': 'SPC'},
          'events': [{'id': 1, 'ts': NOW, 'type': 'run.completed', 'ict': 'tq-tfc', 'mode': 'evaluation', 'go': True, 'time': 60, 'errors': 0, 'uuid': 'ev-1'}]}
fails = []
def check(name, cond, extra=''):
    print(('PASS ' if cond else 'FAIL ') + name + (f'  [{extra}]' if extra and not cond else ''))
    if not cond: fails.append(name)

def seed(ctx, synced):
    sync = {'userId': UID, 'pushed': ['ev-1'] if synced else [], 'cursor': None, 'lastSync': None}
    # Seed once per tab (sessionStorage survives the reload that sign-out does, so nothing is re-injected after it).
    ctx.add_init_script(f"""if(!sessionStorage.getItem('seeded')){{sessionStorage.setItem('seeded','1');
      localStorage.setItem({json.dumps(KEY)}, {json.dumps(json.dumps(SESS))});
      localStorage.setItem('ictse.events.v1', {json.dumps(json.dumps(EVENTS))});
      localStorage.setItem('ictse.sync.v1', {json.dumps(json.dumps(sync))});
      localStorage.setItem('ictse.account.v1', {json.dumps(json.dumps({'uid': UID, 'status': 'approved'}))});}}""")
    ctx.route('**/*supabase*/**', lambda r: r.abort())

STATE = "()=>({keys:Object.keys(localStorage).sort(), prefs:JSON.parse(localStorage.getItem('ictse.prefs.v1')||'{}'), landing:!document.querySelector('#v-landing').hidden})"
def sign_out(pg): pg.evaluate("()=>document.querySelector('[data-act=signout]').click()")

with sync_playwright() as p:
    b = p.chromium.launch()
    # 1) Everything synced: sign-out wipes personal data and the session, keeps display prefs, lands on the gate.
    ctx = b.new_context(); skip_onb(ctx, 'dark'); seed(ctx, synced=True); pg = ctx.new_page()
    pg.goto(URL + '#dashboard'); pg.wait_for_timeout(1500)
    check('signed in before', pg.is_visible('#shell'))
    sign_out(pg); pg.wait_for_timeout(3000)
    st = pg.evaluate(STATE)
    check('session removed', KEY not in st['keys'], st['keys'])
    check('training record + sync binding + account cache removed', not any(k in st['keys'] for k in ['ictse.events.v1', 'ictse.sync.v1', 'ictse.account.v1']) or
          'SPC Private Person' not in (pg.evaluate("()=>localStorage.getItem('ictse.events.v1')") or ''), st['keys'])
    check('name no longer on the device', 'Private Person' not in pg.evaluate("()=>JSON.stringify(localStorage)"))
    check('display prefs kept', st['prefs'].get('theme') == 'dark' and st['prefs'].get('onboarded') is True, st['prefs'])
    check('back on the sign-in gate', st['landing'])
    ctx.close()

    # 2) Offline with an unsynced record: asks first; "Stay signed in" keeps everything; confirming wipes.
    ctx = b.new_context(); skip_onb(ctx, 'dark'); seed(ctx, synced=False); pg = ctx.new_page()
    pg.goto(URL + '#dashboard'); pg.wait_for_timeout(1500)
    ctx.set_offline(True)
    sign_out(pg); pg.wait_for_timeout(800)
    check('unsynced: confirmation shown', pg.is_visible('#soDlg'))
    check('unsynced: says how many', '1 record' in pg.inner_text('#soBody'), pg.inner_text('#soBody'))
    pg.click('#soNo'); pg.wait_for_timeout(300)
    check('stay signed in keeps the record', 'Private Person' in pg.evaluate("()=>localStorage.getItem('ictse.events.v1')") and pg.is_visible('#shell'))
    sign_out(pg); pg.wait_for_timeout(800); pg.click('#soYes'); pg.wait_for_timeout(6500)
    check('confirmed sign-out wipes', 'Private Person' not in pg.evaluate("()=>JSON.stringify(localStorage)") and KEY not in pg.evaluate("()=>Object.keys(localStorage)"))
    ctx.close(); b.close()
print(f'{len(fails)} failure(s)'); sys.exit(1 if fails else 0)
