# landing_ui.py — the signed-out landing page and the public privacy/accessibility page: honest framing, both buttons, both
# pages usable from the keyboard, the structure a screen reader follows, and layout from 1440 down to 320 px.
# No network. Run after a build: python ict-sim-engine/tests/landing_ui.py   (exit code = result)
import os, sys
sys.stdout.reconfigure(encoding='utf-8')
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(__file__))
from eng_common import URL, ARGS

fails = []
def check(name, cond, extra=''):
    print(('PASS ' if cond else 'FAIL ') + name + (f'  [{extra}]' if extra != '' and not cond else ''))
    if not cond: fails.append(name)

LEVELS = "s=>[...document.querySelectorAll(s+' h1,'+s+' h2,'+s+' h3')].map(x=>+x.tagName[1])"
SIDEWAYS = "s=>[...document.querySelectorAll(s+' *')].filter(e=>e.tagName!='IMG'&&e.getBoundingClientRect().right>innerWidth+1).length"
FOCUSED = "()=>{const e=document.activeElement,s=getComputedStyle(e);return {name:e.textContent.trim()||e.getAttribute('aria-label'),ring:s.boxShadow!=='none'||s.outlineStyle!=='none'}}"
def levels_ok(lv): return lv.count(1) == 1 and lv[0] == 1 and all(y <= x + 1 for x, y in zip(lv, lv[1:]))
def visible(pg, v): return pg.is_visible(v)

with sync_playwright() as p:
    b = p.chromium.launch(args=ARGS)
    pg = b.new_page(viewport={'width': 1440, 'height': 900}); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.route('**/*supabase*/**', lambda r: r.abort())
    pg.goto(URL); pg.wait_for_selector('#v-landing:not([hidden])', timeout=30000); pg.wait_for_timeout(400)

    # framing: a prototype must not read as a government site, a result must not read as a qualification
    txt = pg.inner_text('#v-landing'); low = txt.lower()
    check('says prototype, not an official U.S. government website', 'prototype' in low and 'not an official u.s. government website' in low)
    check('training-aid notice, once', low.count('training aid') == 1 and 'supplements hands-on training' in low and 'never replaces' in low, low.count('training aid'))
    check('scores are called practice', 'practice go or no-go' in low)
    check('the account-deleted note stays hidden on a normal visit', not pg.is_visible('#landingMsg'))
    check('fits one desktop screen', pg.evaluate("()=>{const e=document.querySelector('#v-landing');return e.scrollHeight<=e.clientHeight}"))
    check('the patient picture loads and is described', pg.evaluate("()=>{const i=document.querySelector('#v-landing .vp-pt');return i.naturalWidth>0&&i.alt.length>10}"))

    # what a screen reader is given
    tree = pg.locator('#v-landing').aria_snapshot()
    for part in ('- banner', '- main', 'navigation "Site information"', 'heading "More practice between', 'img "VITAL Simulation Platform"', 'button "Log in"', 'button "Request access"', 'link "Privacy"', 'link "Accessibility"'):
        check(f'screen reader finds: {part.strip("- ")}', part in tree, tree[:400])
    check('landing: one main heading, no skipped levels', levels_ok(pg.evaluate(LEVELS, '#v-landing')), pg.evaluate(LEVELS, '#v-landing'))

    # keyboard: everything in reading order, always with a visible ring
    order = []
    for _ in range(8):
        pg.keyboard.press('Tab'); f = pg.evaluate(FOCUSED)
        if f['name'] in ('Privacy', 'Accessibility', 'Log in', 'Request access'): order.append(f)
        if f['name'] == 'Request access': break
    check('Tab goes Privacy, Accessibility, Log in, Request access', [f['name'] for f in order] == ['Privacy', 'Accessibility', 'Log in', 'Request access'], order)
    check('each shows where the keyboard is', all(f['ring'] for f in order), order)
    pg.keyboard.press('Enter'); pg.wait_for_timeout(200)
    check('Enter on Request access opens the sign-up form', visible(pg, '#v-register'))

    # sign-up form -> privacy details -> back, without losing what was typed
    pg.fill('#regName', 'Pat Example'); pg.click('#regPrivacy a'); pg.wait_for_timeout(200)
    check('the sign-up form opens the privacy page without an account', visible(pg, '#v-info') and not visible(pg, '#v-register'))
    check('focus lands on its heading', pg.evaluate('document.activeElement.id') == 'infoTitle')
    check('it shows the same privacy text as About', pg.evaluate("()=>document.querySelector('#infoPrivacy').textContent.replace(/\\s+/g,' ').trim()===document.querySelector('#abPrivacyAll dl').textContent.replace(/\\s+/g,' ').trim()") and 'except the log entries' in pg.inner_text('#infoPrivacy'))
    check('it shows the accessibility statement', 'Section 508' in pg.inner_text('#infoAccess'))
    check('privacy page: one main heading, no skipped levels', levels_ok(pg.evaluate(LEVELS, '#v-info')), pg.evaluate(LEVELS, '#v-info'))
    check('privacy page: logo is drawn', pg.evaluate("()=>document.querySelector('#v-info .vp-wm use').getBBox().width>100"))
    check('back link names the form', pg.inner_text('#infoBack') == 'Back to your request'); pg.click('#infoBack'); pg.wait_for_timeout(200)
    check('back to the form with the name still there', visible(pg, '#v-register') and pg.input_value('#regName') == 'Pat Example')

    pg.goto(URL + '#landing'); pg.wait_for_selector('#v-landing:not([hidden])'); pg.click('#v-landing a[href="#accessibility"]'); pg.wait_for_timeout(200)
    check('Accessibility opens the page at that section', visible(pg, '#v-info') and pg.evaluate('document.activeElement.id') == 'infoAccessTitle')
    pg.go_back(); pg.wait_for_timeout(200); check('browser Back returns to the landing page', visible(pg, '#v-landing'))
    pg.click('#authToLogin'); pg.wait_for_timeout(200); check('Log in opens sign-in', visible(pg, '#v-login'))
    pg.evaluate("location.hash='#catalog'"); pg.wait_for_timeout(300); check('signed out, app pages still lead to the landing page', visible(pg, '#v-landing'))

    # a link straight to the page works on a first visit
    pg2 = b.new_page(viewport={'width': 1440, 'height': 900}); pg2.route('**/*supabase*/**', lambda r: r.abort())
    pg2.goto(URL + '#privacy'); pg2.wait_for_selector('#v-info:not([hidden])', timeout=30000); pg2.wait_for_timeout(1500)
    check('a direct link to #privacy stays there', visible(pg2, '#v-info')); pg2.close()

    # layout, with Text size: Large
    pg.evaluate("document.documentElement.dataset.text='lg'")
    for w in (1024, 768, 390, 320):
        pg.set_viewport_size({'width': w, 'height': 800})
        for h, v in (('landing', '#v-landing'), ('privacy', '#v-info')):
            pg.evaluate("h=>{location.hash='#'+h}", h); pg.wait_for_selector(v + ':not([hidden])'); pg.wait_for_timeout(150)
            check(f'{h} {w}px, large text: nothing runs off the side', pg.evaluate(SIDEWAYS, v) == 0, pg.evaluate(SIDEWAYS, v))
            if h == 'landing':
                tops = pg.evaluate("()=>[...document.querySelectorAll('.vp-how li')].map(e=>Math.round(e.querySelector('p').getBoundingClientRect().top-e.getBoundingClientRect().top))")
                check(f'{w}px: the three steps line up', max(tops) - min(tops) <= 1, tops)
                if w < 700: check(f'{w}px: headline and buttons come before the picture', pg.evaluate("()=>document.querySelector('.vp-who').getBoundingClientRect().bottom<=document.querySelector('#v-landing .vp-pt').getBoundingClientRect().top"))
    check('no page errors', not errs, '; '.join(errs))
    b.close()

print('\nALL PASS' if not fails else f'\n{len(fails)} FAILED: ' + ', '.join(fails)); sys.exit(1 if fails else 0)
