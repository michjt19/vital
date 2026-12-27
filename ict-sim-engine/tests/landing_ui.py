# landing_ui.py — the signed-out landing page and the public privacy/accessibility page: honest framing, the ways in, real
# pictures of the simulator, both pages usable from the keyboard, the structure a screen reader follows, and layout from 1440 down to 320 px.
# No network. Run after a build: python ict-sim-engine/tests/landing_ui.py   (exit code = result)
import os, re, sys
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
    pg = b.new_page(viewport={'width': 1440, 'height': 900}); errs = []; pg.on('pageerror', lambda e: errs.append(str(e))); pg.set_default_timeout(8000)
    pg.route('**/*supabase*/**', lambda r: r.abort())
    pg.goto(URL); pg.wait_for_selector('#v-landing:not([hidden])', timeout=30000); pg.wait_for_timeout(400)

    # framing: a prototype must not read as a government site, a result must not read as a qualification
    low = pg.inner_text('#v-landing').replace('\u2011', '-').lower()  # non-breaking hyphens read as plain ones
    check('says prototype, not an official U.S. government website', 'prototype' in low and 'not an official u.s. government website' in low)
    check('the opening line calls it a training aid that supplements hands-on training', all(x in pg.inner_text('#v-landing .vp-lead').replace('\u2011', '-').lower() for x in ('training aid', 'supplements your hands-on training')))
    note = pg.inner_text('#landingNotice').lower(); check('the notice says what VITAL is not', all(x in note for x in ('supplements hands-on training', 'never replaces', 'not proof of currency or qualification')), note)
    check('"Training aid only" is nowhere on the site (Sam, 2026-12-26)', not re.search(r'training[- ]aid[- ]only', pg.content(), re.I))
    links = pg.evaluate("()=>['#v-landing','#v-info'].map(v=>[...document.querySelectorAll(v+' a[href=\"#privacy\"],'+v+' a[href=\"#accessibility\"]')].map(a=>a.closest('footer')?'bottom':'top'))"); check('Privacy and Accessibility links: once, at the bottom, on the landing page and the privacy page', links == [['bottom', 'bottom'], ['bottom', 'bottom']], links)
    check('says the vital signs in the picture are simulated', 'vital signs are simulated' in low)
    check('no section about getting an account (Sam, 26 Dec 2026)', 'getting an account' not in low and 'short form' not in low)
    check('scores are called practice', 'practice go or no-go' in low)
    check('the account-deleted note stays hidden on a normal visit', not pg.is_visible('#landingMsg'))
    check('the banner, its button and its whole picture fit the first desktop screen', pg.evaluate("()=>['#authToRegister','#v-landing .vp-shot img'].every(s=>document.querySelector(s).getBoundingClientRect().bottom<=innerHeight)"))
    check('the simulator picture loads and is described', pg.evaluate("()=>{const i=document.querySelector('#v-landing .vp-shot img');return !!i&&i.naturalWidth>0&&i.alt.length>10}"))
    pg.evaluate("()=>document.querySelectorAll('#v-landing .vp-how img').forEach(i=>i.loading='eager')"); pg.wait_for_timeout(300)
    check('the three step pictures load', pg.evaluate("()=>{const a=[...document.querySelectorAll('#v-landing .vp-how img')];return a.length===3&&a.every(i=>i.naturalWidth>0)}"))
    check('every picture is one of our own files', pg.evaluate("()=>[...document.querySelectorAll('#v-landing img')].every(i=>i.getAttribute('src').startsWith('assets/landing/'))"))

    # what a screen reader is given
    tree = pg.locator('#v-landing').aria_snapshot()
    for part in ('- banner', '- main', 'navigation "Footer"', 'heading "Practice medic tasks on a 3D patient"', 'heading "Learn it"', 'heading "Test yourself"', 'heading "Fix what you missed"', 'img "VITAL Simulation Platform"', 'button "Sign in"', 'button "Request access"', 'link "Sign in"', 'link "Privacy"', 'link "Accessibility"', '- contentinfo'):
        check(f'screen reader finds: {part.strip("- ")}', part in tree, tree[:400])
    check('landing: one main heading, no skipped levels', levels_ok(pg.evaluate(LEVELS, '#v-landing')), pg.evaluate(LEVELS, '#v-landing'))

    # keyboard: everything in reading order, always with a visible ring
    order = []; WANT = ['Sign in', 'Request access', 'Sign in', 'Privacy', 'Accessibility']
    for _ in range(10):
        pg.keyboard.press('Tab'); f = pg.evaluate(FOCUSED)
        if f['name'] in WANT: order.append(f)
        if len(order) == len(WANT): break
    check('Tab goes top bar, Request access, Sign in, then the footer links', [f['name'] for f in order] == WANT, order)
    check('each shows where the keyboard is', all(f['ring'] for f in order), order)
    pg.focus('#authToRegister'); pg.keyboard.press('Enter'); pg.wait_for_timeout(200)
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
    pg.click('#authToLogin'); pg.wait_for_timeout(200); check('Sign in in the top bar opens sign-in', visible(pg, '#v-login'))
    pg.go_back(); pg.wait_for_selector('#v-landing:not([hidden])'); pg.click('#v-landing .vp-who a'); pg.wait_for_timeout(200); check('Sign in beside Request access opens sign-in', visible(pg, '#v-login'))
    pg.evaluate("location.hash='#catalog'"); pg.wait_for_timeout(300); check('signed out, app pages still lead to the landing page', visible(pg, '#v-landing'))

    # a link straight to the page works on a first visit
    pg2 = b.new_page(viewport={'width': 1440, 'height': 900}); pg2.route('**/*supabase*/**', lambda r: r.abort())
    pg2.goto(URL + '#privacy'); pg2.wait_for_selector('#v-info:not([hidden])', timeout=30000); pg2.wait_for_timeout(1500)
    check('a direct link to #privacy stays there', visible(pg2, '#v-info')); pg2.close()

    # the same header and footer on every signed-out page (setAuthMode in main.js fills them from the start page)
    notice = pg.evaluate("()=>document.querySelector('#landingNotice').textContent")
    for h, v, go in (('privacy', '#v-info', 'Sign in'), ('accessibility', '#v-info', 'Sign in'), ('login', '#v-login', 'Request access'), ('register', '#v-register', 'Sign in'), ('reset-password', '#v-reset-password', 'Sign in')):
        pg.evaluate("h=>{location.hash='#'+h}", h); pg.wait_for_selector(v + ':not([hidden])'); pg.wait_for_timeout(100)
        got = pg.evaluate("v=>{const q=s=>[...document.querySelectorAll(v+' '+s)];return [q('[role=banner]').length,q('[role=banner] .vp-proto').map(e=>e.textContent.trim()),q('[role=banner] a').map(e=>[(e.textContent.trim()||e.getAttribute('aria-label')),e.getAttribute('href')]),q('[role=contentinfo]').length,q('[role=contentinfo] p').map(e=>e.textContent),q('[role=contentinfo] a').map(e=>e.getAttribute('href')),q('h1').filter(e=>e.offsetParent).length]}", v)
        check(f'{h}: header with the logo, the prototype line and one way on', got[0] == 1 and got[1] == ['Prototype. This is not an official U.S. government website.'] and got[2] == [['VITAL Simulation Platform home', '#landing'], [go, '#register' if go == 'Request access' else '#login']], got)
        check(f'{h}: footer with the notice, Privacy and Accessibility; one main heading', got[3:] == [1, [notice], ['#privacy', '#accessibility'], 1], got[3:])
    check('no id is used twice', pg.evaluate("()=>{const a=[...document.querySelectorAll('[id]')].map(e=>e.id);return a.filter((x,i)=>a.indexOf(x)!==i)}") == [])
    for h, label in (('login', 'Back to sign in'), ('reset-password', 'Back to your new password')):
        pg.evaluate("h=>{location.hash='#'+h}", h); pg.wait_for_timeout(100); pg.click(f'#v-{h} .vp-foot a[href="#privacy"]'); pg.wait_for_timeout(150); pg.click('#v-info .vp-foot a[href="#accessibility"]'); pg.wait_for_timeout(150)
        check(f'from {h}: the footer opens the page, and its back link returns', pg.inner_text('#infoBack') == label and (pg.click('#infoBack'), pg.wait_for_timeout(150), visible(pg, f'#v-{h}'))[2], pg.inner_text('#infoBack'))
    pg.evaluate("()=>{location.hash='#privacy'}"); pg.wait_for_timeout(150); pg.click('#v-info .vp-bar a.vp-go'); pg.wait_for_timeout(150); check('Sign in works from the privacy page', visible(pg, '#v-login'))

    # layout, with Text size: Large
    pg.evaluate("document.documentElement.dataset.text='lg'")
    for w in (1024, 768, 390, 320):
        pg.set_viewport_size({'width': w, 'height': 800})
        for h, v in (('landing', '#v-landing'), ('privacy', '#v-info'), ('login', '#v-login'), ('register', '#v-register')):
            pg.evaluate("h=>{location.hash='#'+h}", h); pg.wait_for_selector(v + ':not([hidden])'); pg.wait_for_timeout(150)
            check(f'{h} {w}px, large text: nothing runs off the side', pg.evaluate(SIDEWAYS, v) == 0, pg.evaluate(SIDEWAYS, v))
            if h == 'landing':
                tops = pg.evaluate("()=>[...document.querySelectorAll('.vp-how li')].map(e=>Math.round(e.querySelector('h2').getBoundingClientRect().top-e.getBoundingClientRect().top))")
                check(f'{w}px: the three steps line up', len(tops) == 3 and max(tops) - min(tops) <= 1, tops)
                check(f'{w}px: Sign in, Privacy and Accessibility can all be reached', pg.is_visible('#authToLogin') and pg.is_visible('.vp-foot a[href="#privacy"]') and pg.is_visible('.vp-foot a[href="#accessibility"]'))
                small = pg.evaluate("()=>[...document.querySelectorAll('#v-landing button,.vp-foot a')].filter(e=>e.offsetParent&&e.getBoundingClientRect().height<24).map(e=>e.textContent)")
                check(f'{w}px: buttons and footer links are big enough to tap', not small, small)
                if w < 700: check(f'{w}px: headline and buttons come before the picture', pg.evaluate("()=>document.querySelector('.vp-who').getBoundingClientRect().bottom<=document.querySelector('#v-landing .vp-shot').getBoundingClientRect().top"))
    check('no page errors', not errs, '; '.join(errs))
    b.close()

print('\nALL PASS' if not fails else f'\n{len(fails)} FAILED: ' + ', '.join(fails)); sys.exit(1 if fails else 0)
