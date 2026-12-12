"""auth_reset.py — forgot/reset password UI checks against the built HTML (Supabase aborted).
Run from repo root: python ict-sim-engine/tests/auth_reset.py
"""
import sys, pathlib
from playwright.sync_api import sync_playwright

base = pathlib.Path('ict-sim-engine/engine/dist/ict_sim_engine.html').resolve().as_uri()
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
          and 'expired' in pg.inner_text('#resetMsg') and pg.evaluate('location.hash') == '#reset-password')
    ctx.close()

    ctx, pg = open_page(b, '#dashboard')
    check('landing gate intact', pg.is_visible('#v-landing:not([hidden])'))
    ctx.close()
    ctx, pg = open_page(b, '#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid')
    check('expired link', pg.evaluate('location.hash') == '#reset-password' and 'error_code' not in pg.evaluate('location.href')
          and 'expired' in pg.inner_text('#resetMsg') and pg.is_disabled('#resetSubmit'))
    ctx.close()
    b.close()

ok = all(results)
print('auth_reset:', 'PASS' if ok else 'FAIL')
sys.exit(0 if ok else 1)
