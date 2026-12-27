# gamify_ui.py — Phase 3.3 streak, weekly goal, badges on Home + Settings goal + one-time badge toast.
# Run from repo root after a build: python ict-sim-engine/tests/gamify_ui.py   (exit code = result)
import os, sys, time
sys.stdout.reconfigure(encoding='utf-8')
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(__file__))
from eng_common import URL, ARGS, skip_onb, login_stub

fails = []
def check(name, cond, extra=''):
    print(('PASS ' if cond else 'FAIL ') + name + (f'  [{extra}]' if extra and not cond else ''))
    if not cond: fails.append(name)

DAY = 86400000
now = int(time.time() * 1000)
# runs today, yesterday, 2 days ago → 3-day streak; one GO evaluation; first-run already announced
seed = [
    {'id': 1, 'ts': now - 2 * DAY, 'type': 'run.completed', 'ict': 'io-0238', 'mode': 'instructional', 'go': False, 'time': 60, 'errors': 0, 'uuid': 'u1'},
    {'id': 2, 'ts': now - 2 * DAY + 1000, 'type': 'achievement.earned', 'badge': 'first-run', 'uuid': 'u2'},
    {'id': 3, 'ts': now - DAY, 'type': 'run.completed', 'ict': 'io-0238', 'mode': 'evaluation', 'go': True, 'time': 60, 'errors': 0, 'uuid': 'u3'},
    {'id': 4, 'ts': now - DAY + 1000, 'type': 'achievement.earned', 'badge': 'first-go', 'uuid': 'u4'},
    {'id': 5, 'ts': now, 'type': 'run.completed', 'ict': 'io-0238', 'mode': 'instructional', 'go': False, 'time': 60, 'errors': 0, 'uuid': 'u5'},
]

with sync_playwright() as p:
    b = p.chromium.launch(args=ARGS); ctx = b.new_context(viewport={'width': 1280, 'height': 900}); login_stub(ctx)
    pg = ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    skip_onb(pg, 'light')
    pg.add_init_script("""(()=>{ if (sessionStorage.getItem('seeded')) return; sessionStorage.setItem('seeded','1');
      const k = 'ictse.events.v1';
      const cur = JSON.parse(localStorage.getItem(k) || '{}');
      localStorage.setItem(k, JSON.stringify({ schema: 1, learner: cur.learner || { id: 'L-TEST', name: '', unit: '', rank: '' }, events: %s })); })()""" % __import__('json').dumps(seed))
    pg.goto(URL + '#dashboard'); pg.wait_for_selector('#dGame .streak', timeout=60000)
    t = pg.inner_text('#dGame')
    check('home: 3-day streak', pg.inner_text('#dGame .streak b') == '3', t[:200])
    check('home: weekly progress shows goal 3', ' of 3' in pg.inner_text('#dGame .week'), pg.inner_text('#dGame .week'))
    check('home: First Run + First GO earned', pg.locator('#dGame .badgeshelf li.got').count() == 2, pg.locator('#dGame .badgeshelf li.got').all_inner_texts())
    check('home: training-aid framing on habits card', 'not a measure of clinical competence' in t)
    # settings goal
    pg.goto(URL + '#settings'); pg.wait_for_selector('#sGoal')
    check('settings: default goal 3 pressed', pg.get_attribute('#sGoal [data-v="3"]', 'aria-pressed') == 'true')
    pg.click('#sGoal [data-v="5"]')
    pg.goto(URL + '#dashboard'); pg.wait_for_selector('#dGame .week')
    check('home: goal change reflected', ' of 5' in pg.inner_text('#dGame .week'), pg.inner_text('#dGame .week'))
    # new badge announced once: two more GO evals on io-0238 (an ICT: Sharpshooter counts ICTs only) → Sharpshooter (3 in a row)
    n0 = pg.evaluate("()=>__ICT.store.events.filter(e=>e.type==='achievement.earned').length")
    pg.evaluate("()=>{__ICT.store.append('run.completed',{ict:'io-0238',mode:'evaluation',go:true,time:50,errors:0});}")
    check('no toast before the badge condition is met', pg.locator('#toast').is_hidden() or 'New badge' not in pg.inner_text('#toast'))
    pg.evaluate("()=>{__ICT.store.append('run.completed',{ict:'io-0238',mode:'evaluation',go:true,time:50,errors:0});}")
    check('toast announces Sharpshooter', 'New badge: Sharpshooter' in pg.inner_text('#toast'), pg.inner_text('#toast'))
    got = pg.evaluate("()=>__ICT.store.events.filter(e=>e.type==='achievement.earned').map(e=>e.badge)")
    check('achievement.earned written once', got.count('sharpshooter') == 1 and len(got) == n0 + 1, got)
    pg.evaluate("()=>{__ICT.store.append('run.completed',{ict:'io-0238',mode:'evaluation',go:true,time:50,errors:0});}")
    got2 = pg.evaluate("()=>__ICT.store.events.filter(e=>e.type==='achievement.earned').map(e=>e.badge)")
    check('no repeat on the next run', got2 == got, got2)
    # D4 addendum: the Orientation Complete badge is shown only to accounts that earned it
    check('orientation badge hidden when not earned', 'Orientation Complete' not in pg.text_content('#dGame'))
    check('achievements stay out of Recent activity', 'achievement' not in pg.inner_text('#dAct').lower())
    # phone layout: card fits
    pg.set_viewport_size({'width': 390, 'height': 844}); pg.goto(URL + '#dashboard'); pg.click('#dGame summary'); pg.wait_for_selector('#dGame .badgeshelf')
    check('phone: no horizontal overflow', pg.evaluate("()=>document.documentElement.scrollWidth<=innerWidth+1"))
    pg.locator('#dGame').screenshot(path=os.path.join(os.path.dirname(__file__), 'out', 'gamify_phone.png'))
    check('no page errors', not errs, errs)
    b.close()

print('FAILED: ' + ', '.join(fails) if fails else 'ALL PASS'); sys.exit(1 if fails else 0)
