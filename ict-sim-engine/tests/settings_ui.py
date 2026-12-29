# settings_ui.py — the profile in Settings, in the built page, against a fake profile server (no real account, no network): a detail the soldier
# empties stays empty after a reload and on another device, also when it was emptied offline, and a page that has not loaded the saved profile yet
# never erases it. The rules themselves are in sync_unit.mjs.
# Run from repo root after a build: python ict-sim-engine/tests/settings_ui.py   (exit code = result)
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from playwright.sync_api import sync_playwright
from eng_common import URL, ONBOARDED_ROWS
import pathlib, re, time

REF = re.search(r'https://([a-z0-9]+)\.supabase\.co', (pathlib.Path(__file__).resolve().parent.parent / 'engine' / 'dist' / 'ict_sim_engine.html').read_text(encoding='utf-8')).group(1)
UID = '00000000-0000-4000-8000-000000000001'
SIGNUP = {'full_name': 'Soldier One', 'rank': 'SPC', 'mos': '68W', 'unit': 'Unit One'} # typed at registration; travels with the account
SESSION = {'access_token': 'x.y.z', 'refresh_token': 'r', 'token_type': 'bearer', 'expires_in': 3600, 'expires_at': int(time.time()) + 3600,
           'user': {'id': UID, 'aud': 'authenticated', 'role': 'authenticated', 'email': 't@example.com', 'app_metadata': {}, 'user_metadata': SIGNUP, 'created_at': '2026-12-11T00:00:00Z'}}
fails = []
def check(name, cond, extra=''):
    print(('PASS ' if cond else 'FAIL ') + name + (f'  [{extra}]' if extra and not cond else ''), flush=True)
    if not cond: fails.append(name)

def device(b, server):  # one browser, signed in; server['row'] is the saved profile, server['slow'] holds its answer back
    ctx = b.new_context(viewport={'width': 1280, 'height': 860}, reduced_motion='reduce')
    def rest(route):
        q = route.request; table = q.url.split('/rest/v1/')[-1].split('?')[0]; give = lambda o: route.fulfill(status=200, content_type='application/json', body=json.dumps(o))
        if table == 'profiles' and q.method == 'POST': server['row'].update({k: v for k, v in json.loads(q.post_data).items() if k != 'id'}); return route.fulfill(status=201, body='')
        if table == 'profiles' and server.get('slow'): server['held'].append(route); return
        if table == 'profiles': return give(server['row'])
        if table == 'account_status': return give({'status': 'approved'})
        if table == 'training_events' and q.method == 'GET': return route.fulfill(status=200, content_type='application/json', body=ONBOARDED_ROWS)
        return route.fulfill(status=200, content_type='application/json', body='[]')
    ctx.route('**/auth/v1/**', lambda r: r.fulfill(status=200, content_type='application/json', body=json.dumps(SESSION))); ctx.route('**/rest/v1/**', rest)
    ctx.add_init_script(f"if(!localStorage.getItem('sb-{REF}-auth-token'))localStorage.setItem('sb-{REF}-auth-token',{json.dumps(json.dumps(SESSION))})")
    return ctx, open_settings(ctx.new_page(), first=True)
def open_settings(pg, first=False):
    pg.goto(URL + '#settings') if first else pg.reload()
    pg.wait_for_selector('#boot', state='detached', timeout=60000); pg.wait_for_timeout(1500); return pg
SHOWN = "()=>[document.querySelector('#sName').value,document.querySelector('#sUnit').value,document.querySelector('#sMos').value]"
def save(pg): pg.click('#setProfile button[type=submit]'); pg.wait_for_timeout(700)

with sync_playwright() as p:
    b = p.chromium.launch()
    srv = {'row': dict(SIGNUP)}; ctx, pg = device(b, srv); check('the saved profile loads', pg.evaluate(SHOWN) == ['Soldier One', 'Unit One', '68W'], pg.evaluate(SHOWN))
    other, pg2 = device(b, srv)
    pg.fill('#sUnit', ''); save(pg); check('an emptied unit is emptied on the account, and nothing else is', srv['row'] == {**SIGNUP, 'unit': ''}, srv['row'])
    open_settings(pg); check('it stays empty after a reload', pg.evaluate(SHOWN) == ['Soldier One', '', '68W'], pg.evaluate(SHOWN))
    open_settings(pg2); check('and on another device that still had it', pg2.evaluate(SHOWN) == ['Soldier One', '', '68W'], pg2.evaluate(SHOWN)); other.close()
    pg.fill('#sUnit', 'Unit Two'); save(pg); open_settings(pg); check('a new unit is saved as before', srv['row']['unit'] == 'Unit Two' and pg.evaluate(SHOWN)[1] == 'Unit Two', srv['row'])
    pg.fill('#sUnit', ''); pg.select_option('#sMos', ''); save(pg); open_settings(pg)
    check('unit and MOS can both be emptied', srv['row'] == {**SIGNUP, 'mos': '', 'unit': ''} and pg.evaluate(SHOWN) == ['Soldier One', '', ''], (srv['row'], pg.evaluate(SHOWN)))
    pg.fill('#sName', '   '); save(pg); open_settings(pg); check('a name of only spaces does not blank the name', srv['row']['full_name'] == 'Soldier One' and pg.evaluate(SHOWN)[0] == 'Soldier One', (srv['row'], pg.evaluate(SHOWN))); ctx.close()

    srv = {'row': dict(SIGNUP)}; ctx, pg = device(b, srv); ctx.set_offline(True); pg.fill('#sUnit', ''); save(pg); ctx.set_offline(False); pg.wait_for_timeout(1500)
    open_settings(pg); check('emptied offline: it reaches the account later', srv['row'] == {**SIGNUP, 'unit': ''} and pg.evaluate(SHOWN)[1] == '', (srv['row'], pg.evaluate(SHOWN))); ctx.close()

    srv = {'row': dict(SIGNUP), 'slow': True, 'held': []}; ctx, pg = device(b, srv); check('(the saved profile has not arrived yet)', pg.evaluate(SHOWN) == ['', '', ''] and srv['held'], pg.evaluate(SHOWN))
    pg.fill('#sName', 'SPC One'); save(pg); check('saving before the profile has loaded erases nothing', srv['row'] == {**SIGNUP, 'full_name': 'SPC One'}, srv['row'])
    srv['slow'] = False
    for r in srv['held']: r.fulfill(status=200, content_type='application/json', body=json.dumps(SIGNUP)) # the answer from before the save
    pg.wait_for_timeout(1500); check('a late answer does not undo the new name, and the rest arrives', pg.evaluate("()=>[__ICT.store.learner.name,__ICT.store.learner.unit]") == ['SPC One', 'Unit One'], pg.evaluate("()=>[__ICT.store.learner.name,__ICT.store.learner.unit]")); ctx.close()
    b.close()
print(f'{len(fails)} failure(s)'); sys.exit(1 if fails else 0)
