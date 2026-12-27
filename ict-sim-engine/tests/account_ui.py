# account_ui.py — account-approval gate + admin account queue (SECURITY_AUDIT.md VITAL-01/04) against a mocked
# Supabase REST API. Run from repo root after a build: python ict-sim-engine/tests/account_ui.py  (exit code = result)
import pathlib, re, json, sys, urllib.parse
from playwright.sync_api import sync_playwright
sys.path.insert(0, __import__('os').path.dirname(__file__))
from eng_common import URL, login_stub, skip_onb, ONBOARDED_ROWS

UID = '00000000-0000-4000-8000-000000000001'
XSS = '<img src=x onerror="window.__pwned=1">'
fails = []
def check(name, cond, extra=''):
    print(('PASS ' if cond else 'FAIL ') + name + (f'  [{extra}]' if extra and not cond else ''))
    if not cond: fails.append(name)

def mock(ctx, state):
    def h(route):
        req = route.request; u = urllib.parse.urlparse(req.url); path = u.path.split('/rest/v1/')[-1]; m = req.method
        if path == 'account_status':
            if state['status'] is None: return route.abort()
            row = {'status': state['status']}
            obj = 'vnd.pgrst.object' in (req.headers.get('accept') or '')
            return route.fulfill(status=200, content_type='application/json', body=json.dumps(row if obj else [row]))
        if path == 'rpc/admin_list_accounts':
            want = json.loads(req.post_data or '{}').get('p_status')
            rows = [a for a in state['accounts'] if not want or a['status'] == want]
            return route.fulfill(status=200, content_type='application/json', body=json.dumps(rows))
        if path == 'rpc/admin_review_account':
            b = json.loads(req.post_data); state['log'].append(b)
            for a in state['accounts']:
                if a['user_id'] == b['p_user']: a['status'] = 'approved' if b['p_approve'] else 'denied'
            return route.fulfill(status=204, body='')
        if path == 'user_roles': return route.fulfill(status=200, content_type='application/json', body=json.dumps(state['roles']))
        if path == 'training_events' and m == 'GET': return route.fulfill(status=200, content_type='application/json', body=ONBOARDED_ROWS)
        if path in ('issue_reports', 'content_flags', 'validation_entries', 'profiles', 'training_events'):
            return route.fulfill(status=200, content_type='application/json', body='[]')
        if m in ('POST', 'PATCH'): return route.fulfill(status=201, body='')
        return route.abort()
    ctx.route('**/rest/v1/**', h)

def page(b, state):
    ctx = b.new_context(viewport={'width': 1280, 'height': 860}); login_stub(ctx); skip_onb(ctx, 'light')
    ctx.add_init_script("localStorage.removeItem('ictse.account.v1')")
    mock(ctx, state); pg = ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e))); return ctx, pg, errs

with sync_playwright() as p:
    b = p.chromium.launch()
    # 1) Pending: approval screen only; the shell stays hidden; "Check again" lets them in once approved.
    st = {'status': 'pending', 'roles': [], 'accounts': [], 'log': []}
    ctx, pg, errs = page(b, st); pg.goto(URL + '#dashboard'); pg.wait_for_timeout(1500)
    check('pending: approval screen shown', pg.is_visible('#v-pending'))
    check('pending: app shell hidden', not pg.is_visible('#shell'))
    check('pending: deep link to a task still gated', (pg.evaluate("()=>{location.hash='#records'}"), pg.wait_for_timeout(400), pg.is_visible('#v-pending'))[2])
    bar = lambda v: pg.evaluate("v=>[...document.querySelectorAll(v+' [role=banner] a,'+v+' [role=banner] button')].map(e=>[e.textContent.trim(),e.getAttribute('href')||e.dataset.act])", v)
    check('pending: header with Sign out (no Sign in), and the footer', bar('#v-pending') == [['', '#dashboard'], ['Sign out', 'signout']] and pg.locator('#v-pending .vp-foot a').count() == 2 and pg.locator('#v-pending [data-act="signout"]').count() == 1, bar('#v-pending'))
    pg.click('#v-pending .vp-foot a[href="#privacy"]'); pg.wait_for_timeout(300); check('pending: the privacy page can be read, and it still offers Sign out', pg.is_visible('#v-info') and bar('#v-info') == [['', '#dashboard'], ['Sign out', 'signout']], bar('#v-info'))
    pg.click('#v-info .vp-wm'); pg.wait_for_timeout(300); check('pending: the logo returns to the approval screen', pg.is_visible('#v-pending')); pg.evaluate("()=>{location.hash='#privacy'}"); pg.wait_for_timeout(300)
    pg.click('#infoBack'); pg.wait_for_timeout(400); check('pending: its back link returns to the approval screen', pg.is_visible('#v-pending') and not pg.is_visible('#v-landing'))
    words = lambda: ' '.join(pg.inner_text('#v-pending main').split())
    check('pending: when the request came in (month first), that no email is sent, and nothing about who is checking', re.search(r'We received your request on December (10|11), 2026\. Your first patient will be here as soon as your account is approved\. VITAL does not email you about approval yet, so come back and check\.', words()) and words().lower().count('administrator') == 1, words())  # once: the contact Sam asked for (December 27, 2026)
    check('pending: who to ask', pg.inner_text('#pendHelp').strip() == 'Questions? Contact the Site Administrator.')
    pg.click('#pendCheck'); pg.wait_for_function("()=>/^Checked at/.test(document.querySelector('#pendResult').textContent)", timeout=8000)
    check('Check again gives an answer, read out by a screen reader', re.search(r'^Checked at \d{1,2}:\d\d [AP]M\. Not approved yet\.$', pg.inner_text('#pendResult').strip()) and pg.get_attribute('#pendResult', 'role') == 'status', pg.inner_text('#pendResult'))
    st['status'] = None; pg.click('#pendCheck'); pg.wait_for_function("()=>/could not/i.test(document.querySelector('#pendResult').textContent)", timeout=15000)
    check('a check that did not go through never says "not approved"', 'Not approved' not in pg.inner_text('#pendResult') and pg.is_enabled('#pendCheck'), pg.inner_text('#pendResult'))
    for w, h in ((1440, 900), (1024, 700), (768, 1024), (390, 844), (320, 640)):
        pg.set_viewport_size({'width': w, 'height': h}); pg.wait_for_timeout(80)
        check(f'waiting page {w}x{h}: fits, words clear of the bed, button at least 44px tall', pg.evaluate("()=>{const v=document.querySelector('#v-pending'),t=document.querySelector('.pend-t').getBoundingClientRect(),m=document.querySelector('#v-pending main').getBoundingClientRect();return v.scrollWidth<=v.clientWidth&&t.right<=innerWidth&&(innerWidth<=900?m.bottom-t.bottom>=200:t.right<=m.left+m.width*.49)&&document.querySelector('#pendCheck').offsetHeight>=44}"), pg.evaluate("()=>{const r=document.querySelector('.pend-t').getBoundingClientRect();return [r.left,r.right,r.bottom]}"))
    pg.set_viewport_size({'width': 1280, 'height': 860})
    check('the room picture is one of our own files, one for light and one for dark', all((pathlib.Path(__file__).resolve().parent.parent / 'engine/dist/assets/landing' / n).exists() for n in ('room.webp', 'room-dark.webp')) and [pg.evaluate("t=>{document.documentElement.dataset.theme=t;return getComputedStyle(document.querySelector('#v-pending main')).backgroundImage.split('/').pop().slice(0,-2)}", t) for t in ('dark', 'light')] == ['room-dark.webp', 'room.webp'])
    st['status'] = 'approved'; pg.click('#pendCheck'); pg.wait_for_timeout(800)
    check('approved after check: dashboard shown', pg.is_visible('#shell') and not pg.is_visible('#v-pending'))
    check('no page errors (pending)', not errs, '; '.join(errs)); ctx.close()

    # 1b) Turned down while waiting: Check again shows the new screen and never says "No change".
    st = {'status': 'pending', 'roles': [], 'accounts': [], 'log': []}
    ctx, pg, errs = page(b, st); pg.goto(URL + '#dashboard'); pg.wait_for_selector('#pendCheck', timeout=20000); pg.wait_for_timeout(800); st['status'] = 'denied'; pg.click('#pendCheck'); pg.wait_for_function("()=>/not approved/.test(document.querySelector('#pendTitle').textContent)", timeout=8000); pg.wait_for_timeout(200)
    check('turned down while waiting: the page says so, without "No change"', pg.inner_text('#pendResult').strip() == '', pg.inner_text('#pendResult')); ctx.close()

    # 2) Denied: different copy, still gated. The contact is in the sentence, so it is not said twice.
    st = {'status': 'denied', 'roles': [], 'accounts': [], 'log': []}
    ctx, pg, errs = page(b, st); pg.goto(URL + '#dashboard'); pg.wait_for_timeout(1500)
    check('denied: approval screen shown', pg.is_visible('#v-pending'))
    check('denied: says not approved', 'not approved' in pg.inner_text('#pendTitle').lower()); check('denied: no promise of a patient', 'first patient' not in pg.inner_text('#v-pending main') and not pg.is_visible('#pendMail')); pg.click('#pendCheck'); pg.wait_for_function("()=>/^Checked at .* No change\\.$/.test(document.querySelector('#pendResult').textContent)", timeout=8000); check('denied: Check again gives an answer too', True); ctx.close()

    # 3) Unknown (offline / not deployed): never locks the offline app.
    st = {'status': None, 'roles': [], 'accounts': [], 'log': []}
    ctx, pg, errs = page(b, st); pg.goto(URL + '#dashboard'); pg.wait_for_timeout(1500)
    check('unknown status: app usable', pg.is_visible('#shell') and not pg.is_visible('#v-pending')); ctx.close()

    # 4) Admin queue: pending count in nav, email shown, hostile names render as text, approve calls the RPC.
    st = {'status': 'approved', 'roles': [{'role': 'admin', 'unit_id': None}], 'log': [], 'accounts': [
        {'user_id': 'u-new', 'email': 'new.soldier@army.mil', 'status': 'pending', 'requested_at': '2026-12-12T10:00:00Z', 'full_name': XSS, 'rank': 'SPC', 'mos': '68W', 'unit': XSS},
        {'user_id': 'u-two', 'email': 'two@army.mil', 'status': 'pending', 'requested_at': '2026-12-12T11:00:00Z', 'full_name': 'Two Person', 'rank': 'PFC', 'mos': '68W', 'unit': 'HHC'},
        {'user_id': UID, 'email': 'me@army.mil', 'status': 'approved', 'requested_at': '2026-12-01T00:00:00Z', 'full_name': 'Me Admin', 'rank': 'SSG', 'mos': '68W', 'unit': 'HHC'}]}
    ctx, pg, errs = page(b, st); pg.goto(URL + '#dashboard'); pg.wait_for_timeout(1500)
    check('admin: nav count = 2', pg.inner_text('#navAdminCount').strip() == '2', pg.inner_text('#navAdminCount'))
    pg.goto(URL + '#admin'); pg.wait_for_timeout(1200)
    txt = pg.inner_text('#admAccts')
    check('admin: email shown', 'new.soldier@army.mil' in txt)
    check('admin: hostile name is inert text', '<img' in txt and pg.evaluate('()=>!window.__pwned && !document.querySelector("#admAccts img")'))
    pg.click('[data-acct="u-new"][data-do="approve"]'); pg.wait_for_timeout(800)
    check('admin: approve calls admin_review_account', st['log'] and st['log'][-1] == {'p_user': 'u-new', 'p_approve': True, 'p_note': None}, str(st['log']))
    check('admin: approved row leaves pending list', 'new.soldier@army.mil' not in pg.inner_text('#admAccts'))
    pg.click('#admAcctFilter button[data-v="approved"]'); pg.wait_for_timeout(600)
    check('admin: no actions on own account', pg.locator(f'[data-acct="{UID}"]').count() == 0)
    check('admin: can suspend another approved account', pg.locator('[data-acct="u-new"][data-do="suspend"]').count() == 1)
    check('no page errors (admin)', not errs, '; '.join(errs)); ctx.close()
    b.close()
print(f'{len(fails)} failure(s)'); sys.exit(1 if fails else 0)
