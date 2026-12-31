# tour_ui.py — first-run guided tour: opens once for a new account, walks the real pages with a spotlight, requires the
# Settings profile before finishing, records onboarding.completed, can be skipped (Esc / Skip) and replayed from Help.
# Mocked Supabase REST (no network). Run after a build: python ict-sim-engine/tests/tour_ui.py   (exit code = result)
import json, os, sys, urllib.parse
sys.stdout.reconfigure(encoding='utf-8')
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(__file__))
from eng_common import URL, ARGS, login_stub, skip_onb, OUT_DIR

fails = []
def check(name, cond, extra=''):
    print(('PASS ' if cond else 'FAIL ') + name + (f'  [{extra}]' if extra and not cond else ''))
    if not cond: fails.append(name)

def mock(ctx, st):
    def h(route):
        req = route.request; path = urllib.parse.urlparse(req.url).path.split('/rest/v1/')[-1]
        if path == 'training_events' and req.method == 'POST': st['pushed'] += json.loads(req.post_data or '[]'); return route.fulfill(status=201, body='')
        if req.method != 'GET': return route.fulfill(status=204, body='')
        if path == 'training_events': return route.fulfill(status=200, content_type='application/json', body=json.dumps(st['rows']))
        route.fulfill(status=200, content_type='application/json', body='[]')
    ctx.route('**/rest/v1/**', h)

def page(b, st, vp):
    ctx = b.new_context(viewport=vp); login_stub(ctx); mock(ctx, st)
    pg = ctx.new_page(); skip_onb(pg, 'light'); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    return ctx, pg, errs

def title(pg): return pg.inner_text('#tourT')
def nxt(pg, wait=700): pg.click('#tourNext'); pg.wait_for_timeout(wait)
def hole_on(pg, sel):
    return pg.evaluate("""s=>{const h=document.getElementById('tourHole');if(h.hidden)return false;const a=h.getBoundingClientRect(),e=document.querySelector(s);if(!e)return false;const b=e.getBoundingClientRect();
      return a.left<=b.left+1&&a.top<=b.top+1&&a.right>=b.right-1&&a.bottom>=b.bottom-1}""", sel)
def pushed_onb(st): return [e for e in st['pushed'] if (e.get('payload') or e).get('type') == 'onboarding.completed']

with sync_playwright() as p:
    b = p.chromium.launch(args=ARGS)

    # --- A. full walkthrough, desktop ---
    st = {'rows': [], 'pushed': []}
    ctx, pg, errs = page(b, st, {'width': 1280, 'height': 860})
    pg.goto(URL + '#dashboard'); pg.wait_for_selector('#tour:not([hidden]) #tourT', timeout=60000); pg.wait_for_timeout(500)
    check('new account: tour opens on its own', 'Train the tasks' in title(pg))
    check('welcome: training-aid framing', 'training aid' in pg.inner_text('#tourCard') and 'It supplements hands-on training.' in pg.inner_text('#tourCard') and 'never replaces' not in pg.inner_text('#tourCard'))
    check('welcome: card is a labelled modal dialog', pg.get_attribute('#tourCard', 'role') == 'dialog' and pg.get_attribute('#tourCard', 'aria-modal') == 'true')
    pg.screenshot(path=OUT_DIR + 'tour_0welcome.png')
    nxt(pg)
    check('overview: lists the seven stops', pg.locator('.tc-route li').count() == 7 and 'Settings' in pg.inner_text('.tc-route'))
    check('overview: stops use the sidebar icons', pg.locator('.tc-route .tc-node svg').count() == 7)
    pg.screenshot(path=OUT_DIR + 'tour_1overview.png')
    walk = [('#dashboard', '#dNext', 'Your next task'), ('#dashboard', '#dMore', 'Where each task stands'), ('#catalog', '#catList', 'Individual Critical Tasks'),
            ('#task-', '#taskBody .launch', 'Practice, then evaluate'), ('#records', '#recTable', 'training record'), ('#records', '#recValCard', 'validation dates'),
            ('#lanes', '#lnPick', 'Practice lanes'), ('#help', '#helpTour', 'Help'), ('#settings', '#setProfile', 'your profile')]
    nxt(pg, 1400)
    for k, (h, sel, ttl) in enumerate(walk):
        if k: nxt(pg, 1400)
        check(f'step {k + 1}: on {h}', pg.evaluate('location.hash').startswith(h), pg.evaluate('location.hash'))
        check(f'step {k + 1}: title "{ttl}"', ttl in title(pg), title(pg))
        check(f'step {k + 1}: counter {k + 1} of 9', f'{k + 1} of 9' in pg.inner_text('.tc-count'))
        check(f'step {k + 1}: spotlight covers the feature', hole_on(pg, sel))
        if k == 0: check('the ring pulses for under 5 seconds, then rests (WCAG 2.2.2)', (lambda ms: 0 < ms < 5000)(pg.evaluate("()=>{const a=document.querySelector('#tourHole').getAnimations({subtree:true}).find((x)=>x.animationName==='tourPulse');return a?a.effect.getComputedTiming().endTime:0}")))
        pg.screenshot(path=OUT_DIR + f'tour_step{k + 1}.png')
    # Settings: gated on the profile
    check('settings: Save and finish disabled until the profile is filled', pg.is_disabled('#tourNext') and 'Still needed' in pg.inner_text('#tourGate'))
    pg.fill('#sName', 'SPC Rivera'); pg.fill('#sUnit', 'HHC, 1st BN')
    check('settings: still needs MOS', 'MOS' in pg.inner_text('#tourGate') and pg.is_disabled('#tourNext'))
    pg.select_option('#sMos', '68W'); pg.wait_for_timeout(150)
    check('settings: unlocked once complete', pg.is_enabled('#tourNext') and 'All set' in pg.inner_text('#tourGate'))
    pg.screenshot(path=OUT_DIR + 'tour_step9_filled.png')
    nxt(pg, 900)
    check('finish: greets by name', 'You are set, SPC Rivera' in title(pg))
    check('profile saved to the device', pg.evaluate("()=>{const p=JSON.parse(localStorage.getItem('ictse.prefs.v1'));return p.mos}") == '68W' and pg.input_value('#sName') == 'SPC Rivera' and pg.is_hidden('#meCard'))
    pg.screenshot(path=OUT_DIR + 'tour_finish.png')
    nxt(pg, 2500)
    check('finish: Start orientation opens it on its own route (one-time, D4)', pg.evaluate('location.hash') == '#orientation' and pg.evaluate("()=>__ICT.runner.pkg&&__ICT.runner.pkg.id") == 'orient-101')
    pg.wait_for_timeout(1500)
    o = pushed_onb(st)
    check('onboarding.completed pushed once, not skipped', len(o) == 1 and (o[0].get('payload') or o[0]).get('skipped') is False, o)
    check('no page errors (walkthrough)', not errs, '; '.join(errs)); ctx.close()

    # --- B. skip with Esc, then replay from Help ---
    st = {'rows': [], 'pushed': []}
    ctx, pg, errs = page(b, st, {'width': 1280, 'height': 860})
    pg.goto(URL + '#dashboard'); pg.wait_for_selector('#tour:not([hidden]) #tourT', timeout=60000); pg.wait_for_timeout(300)
    nxt(pg); nxt(pg, 1400); pg.keyboard.press('Escape'); pg.wait_for_timeout(1500)
    check('Esc closes the tour', pg.locator('#tour').is_hidden() and pg.evaluate('location.hash') == '#dashboard')
    o = pushed_onb(st)
    check('skip recorded with the step it stopped at', len(o) == 1 and (o[0].get('payload') or o[0]).get('skipped') is True and (o[0].get('payload') or o[0]).get('step') == 'home-next', o)
    pg.goto(URL + '#help'); pg.click('[data-act="tour"]'); pg.wait_for_timeout(500)
    check('Help: Take the tour replays it', pg.locator('#tour').is_visible() and 'Train the tasks' in title(pg))
    pg.click('[data-tour="skip"]'); pg.wait_for_timeout(1200)
    check('replay does not write a second record', len(pushed_onb(st)) == 1)
    pg.goto(URL + '#orientation'); pg.wait_for_timeout(1500)
    check('orientation route without the first-run tour goes Home (D4)', pg.evaluate('location.hash') == '#dashboard' and not pg.evaluate("()=>__ICT.runner.active"))
    check('Help has no orientation link (D4)', pg.locator('#v-help a[href*="orient"]').count() == 0)
    check('no page errors (skip/replay)', not errs, '; '.join(errs)); ctx.close()

    # --- C. existing account (has records): no tour ---
    st = {'rows': [{'payload': {'ts': 1765000000000, 'type': 'run.completed', 'uuid': 'r-1', 'ict': 'skill-tourniquet', 'mode': 'instructional', 'go': False, 'time': 30, 'errors': 0}, 'created_at': '2026-12-01T00:00:00Z'}], 'pushed': []}
    ctx, pg, errs = page(b, st, {'width': 1280, 'height': 860})
    pg.goto(URL + '#dashboard'); pg.wait_for_selector('#dGreeting', timeout=60000); pg.wait_for_timeout(2500)
    check('existing account: no tour', pg.locator('#tour').is_hidden()); ctx.close()

    # --- C2. a new account whose first page is a practice lane: the tour must not cover it ---
    st = {'rows': [], 'pushed': []}; ctx, pg, errs = page(b, st, {'width': 1280, 'height': 860})
    pg.goto(URL + '#lane-medical'); pg.wait_for_selector('#lane', timeout=60000); pg.wait_for_function("()=>document.querySelector('#syncStatus').textContent.startsWith('Synced')", timeout=20000); pg.wait_for_timeout(600)
    check('new account on a practice lane: no tour over it', pg.locator('#tour').is_hidden() and pg.locator('#lane').count() == 1); ctx.close()

    # --- D. phone: card docks, spotlight still tracks ---
    st = {'rows': [], 'pushed': []}
    ctx, pg, errs = page(b, st, {'width': 390, 'height': 844})
    pg.goto(URL + '#dashboard'); pg.wait_for_selector('#tour:not([hidden]) #tourT', timeout=60000); pg.wait_for_timeout(400)
    pg.screenshot(path=OUT_DIR + 'tour_m0welcome.png')
    nxt(pg); nxt(pg, 1500)
    check('phone: card docked', pg.get_attribute('#tourCard', 'data-side') in ('dock-bottom', 'dock-top'))
    check('phone: card fits on screen', pg.evaluate("()=>{const r=document.getElementById('tourCard').getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight}"))
    pg.screenshot(path=OUT_DIR + 'tour_m1home.png')
    for _ in range(8): nxt(pg, 1300)
    check('phone: reaches the profile step', 'your profile' in title(pg))
    pg.screenshot(path=OUT_DIR + 'tour_m9settings.png')
    check('no page errors (phone)', not errs, '; '.join(errs)); ctx.close()
    # --- E. short screens: the whole overview is reachable and the buttons stay on screen ---
    for vp, tag in (({'width': 1366, 'height': 600}, 'laptop'), ({'width': 390, 'height': 640}, 'phone')):
        st = {'rows': [], 'pushed': []}
        ctx, pg, errs = page(b, st, vp)
        pg.goto(URL + '#dashboard'); pg.wait_for_selector('#tour:not([hidden]) #tourT', timeout=60000); pg.wait_for_timeout(300)
        nxt(pg, 600)
        fits = pg.evaluate("()=>{const r=document.getElementById('tourCard').getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight&&r.left>=0&&r.right<=innerWidth}")
        check(f'{tag}: overview card fits on screen', fits)
        btn = pg.evaluate("()=>{const r=document.getElementById('tourNext').getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight}")
        check(f'{tag}: Start the tour button visible without scrolling the page', btn)
        pg.locator('.tc-route li').last.scroll_into_view_if_needed()
        check(f'{tag}: last stop (Settings) reachable', pg.locator('.tc-route li').last.is_visible() and 'Settings' in pg.inner_text('.tc-route li >> nth=6'))
        pg.screenshot(path=OUT_DIR + f'tour_short_{tag}.png')
        check(f'no page errors ({tag} short)', not errs, '; '.join(errs)); ctx.close()
    b.close()

print(f'\n{len(fails)} failed' if fails else '\nall tour checks passed')
sys.exit(1 if fails else 0)
