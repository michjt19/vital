"""auth_reset.py — forgot/reset password UI checks against the built HTML (Supabase aborted).
Run from repo root: python ict-sim-engine/tests/auth_reset.py
"""
import sys, pathlib, re, json, time
from playwright.sync_api import sync_playwright

_dist = pathlib.Path(__file__).resolve().parent.parent / 'engine' / 'dist' / 'ict_sim_engine.html'
base = _dist.as_uri()
html = _dist.read_text(encoding='utf-8')
results = []
def check(name, ok):
    results.append(ok); print(('PASS ' if ok else 'FAIL ') + name)

def open_page(b, frag, offline=False):
    ctx = b.new_context()
    pg = ctx.new_page()
    pg.route('**/*supabase*/**', lambda r: r.abort())
    pg.route('**/auth/**', lambda r: r.abort())
    pg.goto(base + frag)
    pg.wait_for_timeout(1500)
    if offline:
        ctx.set_offline(True)
        pg.wait_for_timeout(300)
    return ctx, pg

with sync_playwright() as p:
    b = p.chromium.launch()

    ctx, pg = open_page(b, '#login')
    pg.click('#forgotLink')
    check('forgot toggles', pg.is_visible('#v-forgot'))
    ctx.close()

    ctx, pg = open_page(b, '#login', offline=True)
    check('navigator.onLine false', pg.evaluate('navigator.onLine') is False)
    pg.click('#forgotLink')
    check('forgot offline', pg.is_disabled('#forgotSubmit') and 'requires a network connection' in pg.inner_text('#forgotMsg'))
    ctx.close()

    ctx, pg = open_page(b, '#reset-password')
    check('reset view without session',
          pg.is_visible('#v-reset-password') and pg.is_disabled('#resetSubmit')
          and 'Forgot password?' in pg.inner_text('#resetMsg') and pg.evaluate('location.hash') == '#reset-password')
    ctx.close()

    ctx, pg = open_page(b, '#dashboard')
    check('landing gate intact', pg.is_visible('#v-landing:not([hidden])'))
    ctx.close()
    ctx, pg = open_page(b, '#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid')
    check('expired link', pg.evaluate('location.hash') == '#reset-password' and 'error_code' not in pg.evaluate('location.href')
          and 'expired' in pg.inner_text('#resetMsg') and pg.is_disabled('#resetSubmit'))
    ctx.close()

    # Non-recovery auth-link error: params stripped, generic message on Sign in (not the reset view).
    ctx, pg = open_page(b, '#error=access_denied&error_code=otp_expired&type=signup&error_description=x')
    check('non-recovery link error', pg.evaluate('location.hash') == '#login' and 'error' not in pg.evaluate('location.href')
          and 'invalid or has expired' in pg.inner_text('#authError') and pg.is_visible('#v-login'))
    ctx.close()

    # Ordinary (non-recovery) session: the reset form must stay disabled.
    m = re.search(r'https://([a-z0-9]+)\.supabase\.co', html)
    if m:
        key = 'sb-' + m.group(1) + '-auth-token'
        sess = {'access_token': 'x.y.z', 'refresh_token': 'r', 'token_type': 'bearer', 'expires_in': 3600,
                'expires_at': int(time.time()) + 3600, 'user': {'id': '00000000-0000-4000-8000-000000000001', 'aud': 'authenticated', 'role': 'authenticated', 'email': 't@example.com', 'app_metadata': {}, 'user_metadata': {}, 'created_at': '2026-12-11T00:00:00Z'}}
        ctx = b.new_context(); ctx.add_init_script('localStorage.setItem(%s, %s)' % (json.dumps(key), json.dumps(json.dumps(sess))))
        pg = ctx.new_page(); pg.route('**/*supabase*/**', lambda r: r.abort()); pg.route('**/auth/**', lambda r: r.abort())
        pg.goto(base + '#reset-password'); pg.wait_for_timeout(1500)
        check('ordinary session: reset disabled', pg.evaluate('location.hash') == '#reset-password' and pg.is_disabled('#resetSubmit')
              and 'Forgot password?' in pg.inner_text('#resetMsg'))
        pg.evaluate("location.hash = '#settings'"); pg.wait_for_timeout(300)
        check('ordinary session: session really active (shell shown)', pg.is_visible('#shell') and pg.evaluate('location.hash') == '#settings')
        ctx.close()
        # Token-less #type=recovery with an ordinary session must not enable the reset form.
        ctx = b.new_context(); ctx.add_init_script('localStorage.setItem(%s, %s)' % (json.dumps(key), json.dumps(json.dumps(sess))))
        pg = ctx.new_page(); pg.route('**/*supabase*/**', lambda r: r.abort()); pg.route('**/auth/**', lambda r: r.abort())
        pg.goto(base + '#type=recovery'); pg.wait_for_timeout(1500)
        check('tokenless #type=recovery: reset disabled', pg.is_disabled('#resetSubmit'))
        ctx.close()
        ctx = b.new_context(); ctx.add_init_script('localStorage.setItem(%s, %s)' % (json.dumps(key), json.dumps(json.dumps(sess))))
        pg = ctx.new_page(); pg.route('**/*supabase*/**', lambda r: r.abort()); pg.route('**/auth/**', lambda r: r.abort())
        pg.goto(base + '#type=recovery&access_token=junk&refresh_token=x'); pg.wait_for_timeout(1500)
        check('crafted fragment tokens: reset disabled', pg.is_disabled('#resetSubmit'))
    else:
        check('ordinary session: supabase URL found in build', False)
    b.close()

ok = all(results)
print('auth_reset:', 'PASS' if ok else 'FAIL')
sys.exit(0 if ok else 1)
