# about_ui.py — the About page: says what other screens promise it says, true counts and dates, working links, no
# repeated notices, readable line lengths, follows Settings > Text size, no sideways scroll on a phone.
# Mocked Supabase REST (no network). Run after a build: python ict-sim-engine/tests/about_ui.py   (exit code = result)
import datetime, os, re, sys
sys.stdout.reconfigure(encoding='utf-8')
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(__file__))
from eng_common import URL, ARGS, login_stub, skip_onb, set_mos, ONBOARDED_ROWS, OUT_DIR

fails = []
def check(name, cond, extra=''):
    print(('PASS ' if cond else 'FAIL ') + name + (f'  [{extra}]' if extra and not cond else ''))
    if not cond: fails.append(name)

def rest(route):
    if route.request.method != 'GET': return route.fulfill(status=204, body='')
    route.fulfill(status=200, content_type='application/json', body=ONBOARDED_ROWS if 'training_events' in route.request.url else '[]')

def about(b, vp, theme='light'):
    ctx = b.new_context(viewport=vp); login_stub(ctx); ctx.route('**/rest/v1/**', rest)
    pg = ctx.new_page(); skip_onb(pg, theme); set_mos(pg); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(URL + '#about'); pg.wait_for_selector('#v-about:not([hidden]) #abVer:not(:empty)', timeout=60000); pg.wait_for_timeout(300)
    return ctx, pg, errs

# widest text line in average characters (0.5em each), over every paragraph and list entry
LINE = "()=>Math.max(...[...document.querySelectorAll('#v-about p,#v-about li,#v-about dd')].filter(e=>e.offsetParent).map(e=>{const s=getComputedStyle(e);return e.clientWidth/(parseFloat(s.fontSize)*.5)}))"
# narrowest text column in px: catches a side-by-side layout that failed to stack on a phone
NARROW = "()=>Math.min(...[...document.querySelectorAll('.abrow p,.abrow li,.abrow dd')].map(e=>e.parentElement.clientWidth))"
SIDEWAYS = "()=>[...document.querySelectorAll('#v-about *')].filter(e=>e.getBoundingClientRect().right>innerWidth+1).length"

with sync_playwright() as p:
    b = p.chromium.launch(args=ARGS)
    ctx, pg, errs = about(b, {'width': 1280, 'height': 860})
    txt = pg.inner_text('#v-about'); low = txt.lower(); heads = [h.strip() for h in pg.locator('#v-about h2').all_inner_texts()]
    ver = pg.inner_text('#abVer')

    # what other screens send people here for: "Details: About → Privacy" (sign-up form, delete-account dialog)
    check('a section is headed exactly "Privacy"', 'Privacy' in heads, heads)
    priv = pg.inner_text('#abPrivacy').lower()
    for what in ('name', 'rank', 'mos', 'unit', 'email', 'training record', 'validation dates', 'content reports', 'security log', 'united states'):
        check(f'privacy names: {what}', what in priv)

    check('privacy: deletion is not described as removing everything', 'except the log entries' in priv)

    # true status line
    m = re.search(r'Updated (\d{1,2} \w{3} \d{4})', ver)
    check('update date is not in the future for this reader', bool(m) and datetime.datetime.strptime(m[1], '%d %b %Y').date() <= datetime.date.today(), ver)
    check('says how many of the 32 tasks are out', re.search(r'\b\d+ of 32\b', ver) is not None, ver)

    # framing, once each
    notice = pg.inner_text('#abNotice').lower()
    check('notice: training aid, supplements, never replaces', all(w in notice for w in ('training aid', 'supplements', 'never replaces')))
    check('not official, not endorsed', 'not an official' in low and 'not endorsed' in low)
    check('training-aid notice is not repeated', low.count('training aid') == 1, low.count('training aid'))
    check('licensing line is not repeated', len(re.findall(r'not reproduce', low)) == 1)
    check('says where VITAL comes from', 'innovation fellowship' in low)

    # links work and go to real pages
    hrefs = pg.eval_on_selector_all('#v-about a', 'a=>a.map(x=>x.getAttribute("href"))')
    check('links to Settings and the task catalog', '#settings' in hrefs and '#catalog' in hrefs, hrefs)
    check('every link stays inside VITAL', all(h and h.startswith('#') for h in hrefs), hrefs)
    if '#settings' in hrefs:
        pg.click('#v-about a[href="#settings"]'); pg.wait_for_timeout(300)
        check('Settings link opens Settings', pg.is_visible('#v-settings') and not pg.is_visible('#v-about'))
        pg.go_back(); pg.wait_for_selector('#v-about:not([hidden])')

    # layout
    check('lines stay readable on desktop (at most 80 characters)', pg.evaluate(LINE) <= 80, round(pg.evaluate(LINE)))
    size = "()=>parseFloat(getComputedStyle(document.querySelector('#abPrivacy p, #abPrivacy dd')).fontSize)"
    s0 = pg.evaluate(size); pg.evaluate("document.documentElement.dataset.text='lg'"); s1 = pg.evaluate(size)
    check('Text size: Large makes this page larger', s1 > s0, f'{s0} -> {s1}')
    check('no page errors (desktop)', not errs, '; '.join(errs)); ctx.close()

    for w in (390, 320):
        ctx, pg, errs = about(b, {'width': w, 'height': 800}, 'dark')
        pg.evaluate("document.documentElement.dataset.text='lg'"); pg.wait_for_timeout(150)
        check(f'{w}px, large text: nothing runs off the side', pg.evaluate(SIDEWAYS) == 0, pg.evaluate(SIDEWAYS))
        check(f'{w}px: every section stacks to the full width', pg.evaluate(NARROW) >= w * .7, pg.evaluate(NARROW))
        check(f'no page errors ({w}px)', not errs, '; '.join(errs)); ctx.close()
    b.close()

print('\nALL PASS' if not fails else f'\n{len(fails)} FAILED: ' + ', '.join(fails)); sys.exit(1 if fails else 0)
