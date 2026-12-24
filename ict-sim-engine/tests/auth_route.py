"""auth_route.py — verifies the built HTML gates the app when session is null.
Run from repo root: python ict-sim-engine/tests/auth_route.py
"""
import sys, pathlib
from playwright.sync_api import sync_playwright

html_path = pathlib.Path(__file__).resolve().parent.parent / 'engine' / 'dist' / 'ict_sim_engine.html'
file_url = html_path.as_uri() + '#dashboard'

with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_page()

    # Block all Supabase network so getSession() resolves to null
    pg.route('**/*supabase*/**', lambda r: r.abort())
    pg.route('**/auth/**', lambda r: r.abort())

    pg.goto(file_url)
    pg.wait_for_timeout(3000)

    landing_visible = pg.is_visible('#v-landing:not([hidden])')
    dash_hidden = pg.is_hidden('#v-dashboard')
    shell_hidden = pg.is_hidden('#shell')

    print('landing visible:', landing_visible)
    print('dashboard hidden:', dash_hidden)
    print('shell hidden:', shell_hidden)

    passed = landing_visible and dash_hidden
    print('auth_route:', 'PASS' if passed else 'FAIL')
    b.close()

sys.exit(0 if passed else 1)
