# about_ui.py — the About page: says what other screens promise it says, no repeated notices, privacy details open in
# place (mouse and keyboard), working links, columns that fold as the window narrows, follows Settings > Text size.
# Mocked Supabase REST (no network). Run after a build: python ict-sim-engine/tests/about_ui.py   (exit code = result)
import os, sys
sys.stdout.reconfigure(encoding='utf-8')
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(__file__))
from eng_common import URL, ARGS, login_stub, skip_onb, set_mos, ONBOARDED_ROWS

fails = []
def check(name, cond, extra=''):
    print(('PASS ' if cond else 'FAIL ') + name + (f'  [{extra}]' if extra != '' and not cond else ''))
    if not cond: fails.append(name)

def rest(route):
    if route.request.method != 'GET': return route.fulfill(status=204, body='')
    route.fulfill(status=200, content_type='application/json', body=ONBOARDED_ROWS if 'training_events' in route.request.url else '[]')

def about(b, vp, theme='light'):
    ctx = b.new_context(viewport=vp); login_stub(ctx); ctx.route('**/rest/v1/**', rest)
    pg = ctx.new_page(); skip_onb(pg, theme); set_mos(pg); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(URL + '#about'); pg.wait_for_selector('#v-about:not([hidden])', timeout=60000); pg.wait_for_timeout(400)
    return ctx, pg, errs

# widest text line in average characters (0.5em each); the full-width notice and credits lines are two lines at most
LINE = "()=>Math.max(...[...document.querySelectorAll('.vp-lead,.vp-cols p,.vp-cols li,.vp-cols dd,.vp-facts dd')].filter(e=>e.offsetParent&&e.closest('#v-about')).map(e=>e.clientWidth/(parseFloat(getComputedStyle(e).fontSize)*.5)))"
COLS = "()=>getComputedStyle(document.querySelector('#v-about .vp-cols')).gridTemplateColumns.split(' ').length"
SIDEWAYS = "()=>[...document.querySelectorAll('#v-about *')].filter(e=>e.tagName!='IMG'&&e.getBoundingClientRect().right>innerWidth+1).length"

with sync_playwright() as p:
    b = p.chromium.launch(args=ARGS)
    ctx, pg, errs = about(b, {'width': 1440, 'height': 900})
    heads = [h.strip() for h in pg.locator('#v-about h2').all_inner_texts()]

    # what other screens send people here for: "Details: About → Privacy" (delete-account dialog)
    check('a section is headed exactly "Privacy"', 'Privacy' in heads, heads)
    check('the full privacy details start closed', not pg.is_visible('#abPrivacyAll') and pg.get_attribute('#abPrivacyMore', 'aria-expanded') == 'false')
    short = pg.inner_text('#abPrivacy').lower()
    check('the short version already says log entries stay after deletion', 'security log entries remain' in short)
    pg.click('#abPrivacyMore')
    check('the short version does not promise deletion before approval', 'once approved' in short)
    check('one click opens them in place', pg.is_visible('#abPrivacyAll') and pg.get_attribute('#abPrivacyMore', 'aria-expanded') == 'true' and pg.inner_text('#abPrivacyMore') == 'Hide full privacy details')
    priv = pg.inner_text('#abPrivacyAll').lower()
    for what in ('name', 'rank', 'mos', 'unit', 'email', 'password', 'training record', 'validation dates and notes', 'reports you send about a task or an accessibility problem, with their replies', 'reply to your reports', 'they can also read', 'does not hold the replies or your answers', 'security log', 'united states', 'ip address', 'approximate location', 'github', 'supabase', 'cookies', 'display settings'):
        check(f'privacy names: {what}', what in priv)
    check('privacy: says who cannot delete their own account yet', 'waiting, was not approved or is suspended cannot be deleted in vital yet' in priv)
    check('privacy: the date it was last updated', 'last updated' in priv)
    check('privacy: no cookies, as it says (nothing in the page reads or sets one)', 'document.cookie' not in pg.content())
    check('privacy: deletion is not described as removing everything', 'except the log entries' in priv)
    check('lines stay readable with everything open (at most 80 characters)', pg.evaluate(LINE) <= 80, round(pg.evaluate(LINE)))
    pg.focus('#abPrivacyMore'); pg.keyboard.press('Enter')
    check('Enter closes them and keeps focus on the button', not pg.is_visible('#abPrivacyAll') and pg.evaluate("document.activeElement.id") == 'abPrivacyMore')

    # framing, once each
    low = pg.inner_text('#v-about').lower(); notice = pg.inner_text('#abNotice').lower()
    check('notice opens with the one short line, nothing after it (Sam, 2026-12-29)', notice.startswith('vital supplements hands-on training. ') and 'never replaces' not in low)
    check('the notice is not repeated', low.count('supplements hands-on training') == 1, low.count('supplements hands-on training'))
    check('results are not proof of currency, certification or qualification', 'not proof of task currency, certification or qualification' in notice)
    check('prototype, not official, not endorsed', all(w in low for w in ('prototype', 'not an official', 'not endorsed')))
    whole = pg.content().lower(); check('the fellowship is named nowhere in the site (Sam, 2026-12-21)', 'fellowship' not in whole and 'defense health' not in whole)
    check('accessibility is stated without claiming compliance', 'does not meet every part yet' in low and 'complies' not in low and 'compliant' not in low)

    # links work and stay inside VITAL
    hrefs = pg.eval_on_selector_all('#v-about a', 'a=>a.map(x=>x.getAttribute("href"))')
    check('every link stays inside VITAL', hrefs == ['#accessibility', '#settings'], hrefs)
    pg.click('#v-about a[href="#accessibility"]'); pg.wait_for_timeout(300); check('the accessibility link opens the full page, signed in', pg.is_visible('#infoAccess') and pg.inner_text('#infoBack') == 'Back to About' and pg.inner_text('#v-info .vp-go') == 'Home', pg.inner_text('#infoBack'))
    pg.click('#infoBack'); pg.wait_for_timeout(300); check('and back to About', pg.is_visible('#v-about') and not pg.is_visible('#v-info'))
    pg.click('#v-about a[href="#settings"]'); pg.wait_for_timeout(300)
    check('Settings link opens Settings', pg.is_visible('#v-settings') and not pg.is_visible('#v-about'))
    pg.evaluate("location.hash='#privacy'"); pg.wait_for_selector('#v-about:not([hidden])')
    check('a signed-in reader who opens the public privacy page gets About', not pg.is_visible('#v-info') and pg.is_visible('#shell'))

    # Help says the same about deletion, and points here
    pg.evaluate("location.hash='#help'"); pg.wait_for_selector('#v-help:not([hidden])'); hlp = pg.locator('#v-help').text_content()
    check('Help says the security log keeps entries after deletion', 'security log keeps some entries after that' in hlp and pg.locator('#v-help a[href="#about"]').count() == 1)
    pg.evaluate("location.hash='#about'"); pg.wait_for_selector('#v-about:not([hidden])')

    # structure a screen reader follows
    lv = pg.eval_on_selector_all('#v-about h1,#v-about h2,#v-about h3', 'h=>h.map(x=>+x.tagName[1])')
    check('one main heading, no skipped heading levels', lv.count(1) == 1 and lv[0] == 1 and all(y <= x + 1 for x, y in zip(lv, lv[1:])), lv)

    # layout
    check('the patient picture loads', pg.evaluate("()=>document.querySelector('#v-about .vp-pt').naturalWidth>0"))
    check('three columns on a desktop', pg.evaluate(COLS) == 3, pg.evaluate(COLS))
    size = "()=>parseFloat(getComputedStyle(document.querySelector('#abPrivacy dd')).fontSize)"
    s0 = pg.evaluate(size); pg.evaluate("document.documentElement.dataset.text='lg'"); s1 = pg.evaluate(size)
    check('Text size: Large makes this page larger', s1 > s0, f'{s0} -> {s1}')
    check('no page errors (desktop)', not errs, '; '.join(errs)); ctx.close()

    ctx, pg, errs = about(b, {'width': 390, 'height': 800}, 'dark')
    pg.evaluate("document.documentElement.dataset.text='lg'"); pg.click('#abPrivacyMore')
    for w, cols in ((1100, 2), (768, 2), (390, 1), (320, 1)):
        pg.set_viewport_size({'width': w, 'height': 800}); pg.wait_for_timeout(200)
        check(f'{w}px, large text: nothing runs off the side', pg.evaluate(SIDEWAYS) == 0, pg.evaluate(SIDEWAYS))
        check(f'{w}px: {cols} column(s)', pg.evaluate(COLS) == cols, pg.evaluate(COLS))
    check('no page errors (narrow)', not errs, '; '.join(errs)); ctx.close()
    b.close()

print('\nALL PASS' if not fails else f'\n{len(fails)} FAILED: ' + ', '.join(fails)); sys.exit(1 if fails else 0)
