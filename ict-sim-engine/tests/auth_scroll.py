"""auth_scroll.py: every signed-out screen can be scrolled to its last control with the wheel, on short and small windows,
starts at its top, and brings an error message into view. (The page itself never scrolls; each screen scrolls its own content.)
Run from repo root, after a build: python ict-sim-engine/tests/auth_scroll.py
"""
import os, sys, pathlib
from playwright.sync_api import sync_playwright

URL = os.environ.get('ICT_URL', (pathlib.Path(__file__).resolve().parent.parent / 'engine' / 'dist' / 'ict_sim_engine.html').as_uri())
SIZES = ((1366, 650), (1280, 480), (375, 667), (1440, 1000))
SCREENS = {'landing': ('.vp-wm', '#landingNotice'), 'privacy': ('.vp-wm', '.vp-foot a >> nth=-1'), 'accessibility': ('.vp-wm', '.vp-foot a >> nth=-1'), 'login': ('.vp-wm', '.vp-foot a >> nth=-1'), 'register': ('.vp-wm', '.vp-foot a >> nth=-1')}
fails = []
def check(name, cond, extra=''):
    print(('PASS ' if cond else 'FAIL ') + name + (f'  [{extra}]' if extra and not cond else ''))
    if not cond: fails.append(name)

with sync_playwright() as p:
    b = p.chromium.launch()
    for w, h in SIZES:
        pg = b.new_page(viewport={'width': w, 'height': h})
        pg.route('**/*supabase*/**', lambda r: r.abort()); pg.route('**/auth/**', lambda r: r.abort())
        def seen(sel):
            q = pg.locator(sel).first.bounding_box(); return bool(q) and q['y'] >= 0 and q['y'] + q['height'] <= h
        for v, (first, last) in SCREENS.items():
            pg.goto(URL + '#' + v); box = {'privacy': '#v-info', 'accessibility': '#v-info'}.get(v, f'#v-{v}'); pg.wait_for_selector(f'{box}:not([hidden])', timeout=20000)
            check(f'{v} {w}x{h}: opens at its top', seen(f'{box} {first}'))
            pg.mouse.move(w * 0.7, h * 0.6); pg.mouse.wheel(0, 4000); pg.wait_for_timeout(200)
            check(f'{v} {w}x{h}: the wheel reaches the last control', seen(f'{box} {last}'), str(pg.locator(f'{box} {last}').first.bounding_box()))
            check(f'{v} {w}x{h}: no sideways scroll', pg.evaluate('()=>[...document.querySelectorAll("html,.auth-view,.auth-main,#v-landing,#v-info")].every(e=>e.scrollWidth<=e.clientWidth)'))
        pg.click('#regSubmit'); pg.wait_for_timeout(150)
        check(f'register {w}x{h}: a missing field is said where it can be seen', pg.inner_text('#regNameErr') == 'Enter your full name.' and seen('#regNameErr') and seen('#regName'))
        pg.close()
    b.close()
print('auth_scroll:', 'FAIL ' + str(fails) if fails else 'PASS')
sys.exit(1 if fails else 0)
