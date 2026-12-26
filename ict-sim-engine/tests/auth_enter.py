"""auth_enter.py — pressing Enter in a field sends the sign-in, register, forgot-password and reset forms, exactly once,
the same as clicking the button. Supabase is mocked (no network). Run after a build:
  python ict-sim-engine/tests/auth_enter.py
"""
import base64, json, os, sys, time
sys.stdout.reconfigure(encoding='utf-8')
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(__file__))
from eng_common import URL, ARGS

EMAIL, PHRASE = 'medic.example@example.com', 'copper lantern river nine'  # made-up test values
fails = []
def check(name, cond, extra=''):
    print(('PASS ' if cond else 'FAIL ') + name + (f'  [{extra}]' if extra and not cond else ''))
    if not cond: fails.append(name)

def b64(o): return base64.urlsafe_b64encode(json.dumps(o).encode()).decode().rstrip('=')
USER = {'id': '00000000-0000-4000-8000-000000000001', 'aud': 'authenticated', 'role': 'authenticated', 'email': EMAIL,
        'app_metadata': {}, 'user_metadata': {}, 'created_at': '2026-12-11T00:00:00Z'}
TOKEN = '.'.join([b64({'alg': 'HS256', 'typ': 'JWT'}), b64({'sub': USER['id'], 'exp': int(time.time()) + 3600}), 'c2ln'])

def open_page(b, tail):
    """A fresh signed-out page plus the list of writes it sends to the auth server: (method, endpoint, body)."""
    ctx = b.new_context(viewport={'width': 1280, 'height': 900}); sent, errs = [], []
    def auth(route):
        r = route.request; end = r.url.split('/auth/v1/')[1].split('?')[0]
        if r.method != 'GET': sent.append((r.method, end, json.loads(r.post_data or '{}')))
        if end == 'user': return route.fulfill(status=200, content_type='application/json', body=json.dumps(USER))
        if end == 'recover': return route.fulfill(status=200, content_type='application/json', body='{}')
        time.sleep(.3)  # slow enough that a second Enter lands while the first is still in flight
        route.fulfill(status=400, content_type='application/json', body=json.dumps({'code': 'invalid_credentials', 'message': 'Invalid login credentials'}))
    ctx.route('**/auth/v1/**', auth)
    ctx.route('**/rest/v1/**', lambda r: r.fulfill(status=200, content_type='application/json', body='[]'))
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(URL + tail); pg.wait_for_selector('#boot', state='detached', timeout=60000)
    return ctx, pg, sent, errs

def enter(pg, sel, times=1):
    pg.focus(sel)
    for _ in range(times): pg.keyboard.press('Enter')
    pg.wait_for_timeout(900)

with sync_playwright() as p:
    b = p.chromium.launch(args=ARGS)

    ctx, pg, sent, errs = open_page(b, '#login')
    enter(pg, '#authPassword')
    check('sign in: Enter on empty fields shows our message and sends nothing', not sent and pg.inner_text('#authError') == 'Email and password are required.', f'{sent} {pg.text_content("#authError")!r}')
    pg.fill('#authEmail', EMAIL); pg.fill('#authPassword', PHRASE); enter(pg, '#authPassword', times=2)
    check('sign in: Enter sends one request with the email and password', [(m, e, d.get('email'), d.get('password')) for m, e, d in sent] == [('POST', 'token', EMAIL, PHRASE)], sent)
    check('sign in: a refused sign-in still shows its message', pg.is_visible('#authError') and pg.inner_text('#authError') != '')
    check('sign in: the address never holds the email or password', EMAIL not in pg.url and '?' not in pg.url and pg.evaluate('location.hash') == '#login', pg.url)
    sent.clear(); pg.click('#authSubmit'); pg.wait_for_timeout(700)
    check('sign in: clicking the button still sends one request', [(m, e) for m, e, _ in sent] == [('POST', 'token')], sent)

    sent.clear(); pg.click('#forgotLink'); pg.fill('#forgotEmail', EMAIL); enter(pg, '#forgotEmail')
    check('forgot password: Enter asks for the reset link, not a sign-in', [(m, e, d.get('email')) for m, e, d in sent] == [('POST', 'recover', EMAIL)], sent)
    check('forgot password: the confirmation shows', 'If an account exists' in (pg.text_content('#forgotMsg') or ''))
    check('no page errors (sign in)', not errs, '; '.join(errs)); ctx.close()

    ctx, pg, sent, errs = open_page(b, '#register')
    pg.fill('#regName', 'Test Medic'); pg.select_option('#regRank', 'SPC'); pg.select_option('#regMos', '68W'); pg.fill('#regUnit', 'Test unit')
    pg.fill('#regEmail', EMAIL); pg.fill('#regPassword', PHRASE); pg.fill('#regConfirm', PHRASE[:-1]); enter(pg, '#regConfirm')
    check('register: Enter with two different passwords sends nothing and says why', not sent and pg.inner_text('#regError') == 'Passwords do not match.', f'{sent} {pg.text_content("#regError")!r}')
    pg.fill('#regConfirm', PHRASE); enter(pg, '#regConfirm')
    check('register: Enter sends one request with the details', [(m, e, d.get('email'), d.get('password'), d.get('data')) for m, e, d in sent]
          == [('POST', 'signup', EMAIL, PHRASE, {'full_name': 'Test Medic', 'rank': 'SPC', 'mos': '68W', 'unit': 'Test unit'})], sent)
    check('no page errors (register)', not errs, '; '.join(errs)); ctx.close()

    # Without a valid reset link the button is off, and Enter must not get round it.
    ctx, pg, sent, errs = open_page(b, '#reset-password')
    pg.fill('#resetPw', PHRASE); pg.fill('#resetPwConfirm', PHRASE); enter(pg, '#resetPwConfirm')
    check('new password: Enter does nothing without a valid reset link', pg.is_disabled('#resetSubmit') and not sent, sent); ctx.close()

    ctx, pg, sent, errs = open_page(b, f'?type=recovery&access_token={TOKEN}&refresh_token=r')
    check('new password: a valid reset link turns the button on', pg.is_visible('#v-reset-password') and pg.is_enabled('#resetSubmit'))
    pg.fill('#resetPw', PHRASE); pg.fill('#resetPwConfirm', PHRASE); enter(pg, '#resetPwConfirm')
    check('new password: Enter sends one update', [(m, e, d.get('password')) for m, e, d in sent] == [('PUT', 'user', PHRASE)], sent)
    check('no page errors (new password)', not errs, '; '.join(errs)); ctx.close()
    b.close()

print('auth_enter:', 'FAIL ' + str(fails) if fails else 'PASS')
sys.exit(1 if fails else 0)
