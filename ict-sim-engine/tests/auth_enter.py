"""auth_enter.py — pressing Enter in a field sends the sign-in, register, forgot-password and reset forms, exactly once,
the same as clicking the button. Also: every empty field says so under itself, Show reveals the password, one password box, and
each page fits. Supabase is mocked (no network). Set AUTH_SHOTS to a folder for pictures. Run after a build:
  python ict-sim-engine/tests/auth_enter.py
"""
import base64, json, os, sys, time
sys.stdout.reconfigure(encoding='utf-8')
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(__file__))
from eng_common import URL, ARGS, skip_onb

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
        if end == 'recover': # the first link is sent; a second one too soon is refused, which the server does only for an email with an account
            again = sum(1 for m, e, _ in sent if e == 'recover') > 1
            return route.fulfill(status=429 if again else 200, content_type='application/json', body=json.dumps({'code': 'over_email_send_rate_limit', 'message': 'For security purposes, you can only request this after 40 seconds.'}) if again else '{}')
        time.sleep(.3)  # slow enough that a second Enter lands while the first is still in flight
        route.fulfill(status=400, content_type='application/json', body=json.dumps({'code': 'invalid_credentials', 'message': 'Invalid login credentials'}))
    ctx.route('**/auth/v1/**', auth)
    ctx.route('**/rest/v1/**', lambda r: r.fulfill(status=200, content_type='application/json', body='[]'))
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(URL + tail); pg.wait_for_selector('#boot', state='detached', timeout=60000)
    return ctx, pg, sent, errs

SHOTS = os.environ.get('AUTH_SHOTS')
def shot(pg, name):
    if SHOTS: pg.wait_for_timeout(200); pg.screenshot(path=os.path.join(SHOTS, name + '.png'))
# What each field says is wrong with it: only fields marked invalid whose message is on screen and tied to the field for a screen reader.
def said(pg, view): return pg.evaluate("""v=>Object.fromEntries([...document.querySelectorAll('#v-'+v+' [aria-invalid=true]')].map(e=>{const m=document.getElementById(e.id+'Err');return [e.id,m&&m.offsetParent&&(e.getAttribute('aria-describedby')||'').split(' ').includes(m.id)?m.textContent:null]}))""", view)
def focused(pg): return pg.evaluate('document.activeElement.id')
def show_works(pg, field):
    b = f'[data-show="{field}"]'; kind = lambda: (pg.get_attribute('#' + field, 'type'), pg.inner_text(b), pg.get_attribute(b, 'aria-label'))
    a = kind(); pg.click(b); m = kind(); pg.click(b); z = kind()
    return a == z == ('password', 'Show', 'Show password') and m == ('text', 'Hide', 'Hide password'), [a, m, z]

def enter(pg, sel, times=1):
    pg.focus(sel)
    for _ in range(times): pg.keyboard.press('Enter')
    pg.wait_for_timeout(900)

with sync_playwright() as p:
    b = p.chromium.launch(args=ARGS)

    ctx, pg, sent, errs = open_page(b, '#login')
    enter(pg, '#authPassword')
    check('sign in: Enter on empty fields names each one and sends nothing', not sent and said(pg, 'login') == {'authEmail': 'Enter your email address.', 'authPassword': 'Enter your password.'} and focused(pg) == 'authEmail', f'{sent} {said(pg, "login")} {focused(pg)}')
    pg.fill('#authEmail', 'medic.example'); check('sign in: typing clears that field only', list(said(pg, 'login')) == ['authPassword'], said(pg, 'login'))
    pg.fill('#authPassword', 'x'); enter(pg, '#authPassword'); check('sign in: half an email address is caught here, not by the server', not sent and said(pg, 'login') == {'authEmail': 'Enter a full email address, like soldier@army.mil.'}, said(pg, 'login'))
    r = show_works(pg, 'authPassword'); check('sign in: Show and Hide the password', *r)
    pg.fill('#authEmail', EMAIL); pg.fill('#authPassword', PHRASE); pg.click('[data-show="authPassword"]'); enter(pg, '#authPassword', times=2)
    check('sign in: a shown password is hidden again once it is sent', pg.get_attribute('#authPassword', 'type') == 'password')
    check('sign in: Enter sends one request with the email and password', [(m, e, d.get('email'), d.get('password')) for m, e, d in sent] == [('POST', 'token', EMAIL, PHRASE)], sent)
    check('sign in: a refused sign-in still shows its message', pg.is_visible('#authError') and pg.inner_text('#authError') != '')
    check('sign in: the address never holds the email or password', EMAIL not in pg.url and '?' not in pg.url and pg.evaluate('location.hash') == '#login', pg.url)
    sent.clear(); pg.click('#authSubmit'); pg.wait_for_timeout(700)
    check('sign in: clicking the button still sends one request', [(m, e) for m, e, _ in sent] == [('POST', 'token')], sent)

    sent.clear(); pg.click('#forgotLink'); check('forgot password: takes the place of the sign-in form, with the email carried over', pg.is_visible('#v-forgot h1') and not pg.is_visible('#loginForm') and pg.input_value('#forgotEmail') == EMAIL and focused(pg) == 'forgotEmail', focused(pg))
    pg.fill('#forgotEmail', ''); enter(pg, '#forgotEmail'); check('forgot password: an empty email says so', not sent and said(pg, 'login') == {'forgotEmail': 'Enter your email address.'}, said(pg, 'login'))
    pg.fill('#forgotEmail', EMAIL); enter(pg, '#forgotEmail')
    check('forgot password: Enter asks for the reset link, not a sign-in', [(m, e, d.get('email')) for m, e, d in sent] == [('POST', 'recover', EMAIL)], sent)
    first = pg.text_content('#forgotMsg') or ''; check('forgot password: the confirmation shows', 'If an account exists' in first)
    enter(pg, '#forgotEmail'); check('forgot password: asking again too soon reads the same, so it never says whether the email has an account', len(sent) == 2 and pg.text_content('#forgotMsg') == first, pg.text_content('#forgotMsg'))
    pg.click('#forgotBack'); check('Back to sign in brings the form back', pg.is_visible('#loginForm') and not pg.is_visible('#v-forgot') and focused(pg) == 'authEmail', focused(pg))
    pg.click('#forgotLink'); pg.evaluate("location.hash='#register'"); pg.wait_for_selector('#v-register:not([hidden])'); pg.click('#registerToLogin'); pg.wait_for_selector('#v-login:not([hidden])'); check('Sign in always opens the sign-in form', pg.is_visible('#loginForm') and not pg.is_visible('#v-forgot'))
    check('no page errors (sign in)', not errs, '; '.join(errs)); ctx.close()

    ctx, pg, sent, errs = open_page(b, '#register')
    enter(pg, '#regName'); every = {'regName': 'Enter your full name.', 'regRank': 'Choose your rank.', 'regMos': 'Choose your MOS.', 'regUnit': 'Enter your unit.', 'regEmail': 'Enter your email address.', 'regPassword': 'Choose a password.'}
    check('register: an empty form names every missing field, in order, and starts at the first', not sent and said(pg, 'register') == every and focused(pg) == 'regName', said(pg, 'register')); shot(pg, 'missing-laptop')
    pg.fill('#regName', 'Test Medic'); pg.select_option('#regRank', 'SPC'); pg.select_option('#regMos', '68W'); pg.fill('#regUnit', 'Test unit')
    pg.fill('#regEmail', EMAIL); check('register: one password box, with its rule in view', pg.locator('#v-register [autocomplete="new-password"]').count() == 1 and 'At least 12 characters' in pg.inner_text('#regPasswordHint'))
    pg.fill('#regPassword', 'short'); enter(pg, '#regPassword')
    check('register: a password that is too short says so under the field and sends nothing', not sent and 'at least 12 characters' in (said(pg, 'register').get('regPassword') or '') and focused(pg) == 'regPassword', said(pg, 'register'))
    r = show_works(pg, 'regPassword'); check('register: Show and Hide the password', *r)
    pg.fill('#regPassword', PHRASE); enter(pg, '#regPassword')
    check('register: Enter sends one request with the details', [(m, e, d.get('email'), d.get('password'), d.get('data')) for m, e, d in sent]
          == [('POST', 'signup', EMAIL, PHRASE, {'full_name': 'Test Medic', 'rank': 'SPC', 'mos': '68W', 'unit': 'Test unit'})], sent)
    check('no page errors (register)', not errs, '; '.join(errs)); ctx.close()

    # Without a valid reset link the button is off, and Enter must not get round it.
    ctx, pg, sent, errs = open_page(b, '#reset-password')
    pg.fill('#resetPw', PHRASE); enter(pg, '#resetPw')
    gap = pg.evaluate("()=>document.querySelector('#resetForm').getBoundingClientRect().top-document.querySelector('#resetMsg').getBoundingClientRect().bottom"); check('a message above the form has room below it', gap >= 12, gap)
    check('new password: Enter does nothing without a valid reset link', pg.is_disabled('#resetSubmit') and not sent, sent); ctx.close()

    ctx, pg, sent, errs = open_page(b, f'?type=recovery&access_token={TOKEN}&refresh_token=r')
    check('new password: a valid reset link turns the button on', pg.is_visible('#v-reset-password') and pg.is_enabled('#resetSubmit'))
    enter(pg, '#resetPw'); check('new password: empty says so', not sent and said(pg, 'reset-password') == {'resetPw': 'Choose a password.'}, said(pg, 'reset-password'))
    r = show_works(pg, 'resetPw'); check('new password: Show and Hide, one box', r[0] and pg.locator('#v-reset-password input').count() == 1, r[1])
    pg.fill('#resetPw', PHRASE); enter(pg, '#resetPw')
    check('new password: Enter sends one update', [(m, e, d.get('password')) for m, e, d in sent] == [('PUT', 'user', PHRASE)], sent)
    check('no page errors (new password)', not errs, '; '.join(errs)); ctx.close()

    # Each page fits, its heading and links say the same thing as the buttons that lead here, and nothing is cut off.
    for w, h, th in ((1440, 900, 'light'), (390, 844, 'light'), (320, 640, 'light'), (1024, 700, 'dark')):
        ctx = b.new_context(viewport={'width': w, 'height': h}); skip_onb(ctx, th); pg = ctx.new_page(); pg.goto(URL + '#login'); pg.wait_for_selector('#boot', state='detached', timeout=60000)
        for view, title, words in (('login', 'Sign in', ['Forgot password?', 'Request access']), ('register', 'Request access', ['The Site Administrator approves each request before you can train.', 'Free for Army personnel.', 'Already have an account? Sign in', 'Read full privacy details']), ('reset-password', 'Choose a new password', ['At least 12 characters'])):
            pg.evaluate(f"location.hash='#{view}'"); pg.wait_for_selector(f'#v-{view}:not([hidden])'); v = f'#v-{view} '
            fit = pg.evaluate("v=>{const m=document.querySelector(v+'main');return m.parentElement.scrollWidth<=innerWidth&&[...m.querySelectorAll('button,input,select')].filter(e=>e.offsetParent).every(e=>{const r=e.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&(e.tagName!=='BUTTON'||e.scrollWidth<=e.clientWidth)})}", v)
            text = ' '.join(pg.inner_text(v + 'main').split()); check(f'{w} {view}: fits, one heading, the right words', fit and pg.locator(v + 'h1:visible').all_inner_texts() == [title] and all(x in text for x in words), [fit, text[:300]])
            check(f'{w} {view}: no picture, no slogan', pg.locator(v + 'main img').count() == 0 and not any(x in text for x in ('Stay Ready', 'Welcome back', 'Back on mission', 'yours to keep')), text[:200]); shot(pg, f'{view}-{w}')
        ctx.close()
    b.close()

print('auth_enter:', 'FAIL ' + str(fails) if fails else 'PASS')
sys.exit(1 if fails else 0)
