# catalog_ui.py — Task catalog shows only delivered ICTs for the profile MOS (68W is the only MOS for now);
# no MOS → prompt only. Dashboard has no task map and no "Progress by MOS" card.
# Mocked Supabase REST (no network). Run after a build: python ict-sim-engine/tests/catalog_ui.py
import os, sys
sys.stdout.reconfigure(encoding='utf-8')
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(__file__))
from eng_common import URL, ARGS, login_stub, skip_onb, set_mos, ONBOARDED_ROWS

fails = []
def check(name, cond, extra=''):
    print(('PASS ' if cond else 'FAIL ') + name + (f'  [{extra}]' if extra and not cond else ''))
    if not cond: fails.append(name)

def mock(ctx):
    def h(route):
        if route.request.method != 'GET': return route.fulfill(status=204, body='')
        if '/rest/v1/training_events' in route.request.url: return route.fulfill(status=200, content_type='application/json', body=ONBOARDED_ROWS)  # tour already seen
        route.fulfill(status=200, content_type='application/json', body='[]')
    ctx.route('**/rest/v1/**', h)

def page(b, mos):
    ctx = b.new_context(viewport={'width': 1280, 'height': 900}); login_stub(ctx); mock(ctx)
    pg = ctx.new_page(); skip_onb(pg, 'light'); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    if mos is not None: set_mos(pg, mos)
    return ctx, pg, errs

with sync_playwright() as p:
    b = p.chromium.launch(args=ARGS)

    ctx, pg, errs = page(b, None)
    pg.goto(URL + '#catalog'); pg.wait_for_selector('#catNoMos', timeout=60000)
    check('no MOS: heading is Individual Critical Tasks', pg.inner_text('#catTitle') == 'Individual Critical Tasks')
    check('no MOS: prompt only, no task cards', pg.locator('#catList .tcard').count() == 0 and 'Choose your MOS' in pg.inner_text('#catList'))
    check('no MOS: prompt links to Settings', pg.locator('#catNoMos a[href="#settings"]').count() == 1)
    check('no MOS: sidebar count is 0', pg.inner_text('#navCount').strip() == '0')
    pg.goto(URL + '#settings'); pg.wait_for_selector('#sMos option[value="68W"]', state='attached')
    check('settings: 68W is the only MOS choice', pg.evaluate("()=>[...document.querySelectorAll('#sMos option')].map(o=>o.value).filter(Boolean)") == ['68W'])
    check('no page errors (no MOS)', not errs, '; '.join(errs)); ctx.close()

    ctx, pg, errs = page(b, '68W')
    pg.goto(URL + '#catalog'); pg.wait_for_selector('#catList .tcard', timeout=60000)
    cards = pg.locator('#catList .tcard')
    check('68W: the delivered ICTs (D4): 0238, 0125, 0037, 68W-0125, 68W-0165, 68W-0167, 68W-0168 and 68W-0239', cards.count() == 8 and all(n in pg.inner_text('#catList') for n in ('081-68W-0125', '081-68W-0165', '081-68W-0168', '081-68W-0239', '081-68W-0167', '081-000-0238', '081-000-0125', '081-000-0037')), str(cards.count()))
    check('68W: Additional skills (Non-ICTs) in their own section after the ICTs', pg.locator('#catSkills .tcard').count() == 2 and pg.inner_text('#catSkillsT') == 'Additional skills (Non-ICTs)'
          and pg.evaluate("()=>!!(document.getElementById('catList').compareDocumentPosition(document.getElementById('catSkillsSec')) & Node.DOCUMENT_POSITION_FOLLOWING)") and '081-' not in pg.inner_text('#catSkills'))
    check('68W: no in-development cards or filters', pg.locator('.tcard.planned, #catFilters, #mosNav').count() == 0 and 'in development' not in pg.inner_text('#v-catalog').lower())
    check('68W: every card opens', pg.locator('#v-catalog .tcard a[href^="#task-"]').count() == 10)
    pg.click('#catTabs [data-cattab="new"]'); check('68W: the tabs sort ICTs only, so the skills show under All', pg.locator('#catList .tcard').count() == 8 and not pg.is_visible('#catSkillsSec')); pg.click('#catTabs [data-cattab="all"]'); check('68W: All shows the skills again', pg.is_visible('#catSkillsSec'))
    check('68W: sidebar count is the ICT count (8)', pg.inner_text('#navCount').strip() == '8')
    pg.fill('#topSearch', 'needle'); pg.wait_for_timeout(200)
    check('68W: search narrows the list', pg.locator('#catList .tcard').count() == 0 and pg.locator('#catSkills .tcard').count() == 1 and '1 matching' in pg.inner_text('#catSummary'))
    pg.fill('#topSearch', '')
    pg.goto(URL + '#catalog-68c'); pg.wait_for_timeout(300)
    check('68W: old #catalog-<mos> links still show your tasks', pg.locator('#catList .tcard').count() == 8)
    pg.goto(URL + '#dashboard'); pg.wait_for_selector('#dAct .cardhead', timeout=60000)
    check('dashboard: no task map, no Progress by MOS', pg.locator('#bodyMap, #dMos').count() == 0 and 'Progress by MOS' not in pg.inner_text('#v-dashboard'))
    # Typing in the search box from another page opens Tasks and keeps every letter (key by key, the way a person types).
    for start, ready in (('#dashboard', '#dAct .cardhead'), ('#records', '#v-records h1')):
        pg.goto(URL + start); pg.wait_for_selector(ready, timeout=60000); pg.wait_for_timeout(200)
        pg.click('#topSearch'); pg.keyboard.type('needle', delay=60); pg.wait_for_timeout(300)
        got = pg.evaluate("()=>[document.getElementById('topSearch').value, document.activeElement.id, location.hash]")
        check(f'search from {start}: every letter kept, cursor stays in the box', got == ['needle', 'topSearch', '#catalog'], got)
        check(f'search from {start}: list is narrowed', pg.locator('#v-catalog .tcard').count() == 1 and '1 matching' in pg.inner_text('#catSummary'), pg.inner_text('#catSummary'))
        pg.fill('#topSearch', '')
    pg.goto(URL + '#dashboard'); pg.wait_for_selector('#dAct .cardhead', timeout=60000); pg.click('#side a[data-nav="catalog"]'); pg.wait_for_timeout(200)
    check('opening Tasks from the menu still moves focus to the page heading', pg.evaluate('document.activeElement.id') == 'catTitle')
    check('no page errors (68W)', not errs, '; '.join(errs)); ctx.close()

    ctx, pg, errs = page(b, '68C')
    pg.goto(URL + '#catalog'); pg.wait_for_selector('#catNoMos', timeout=60000)
    check('legacy 68C profile: told VITAL supports 68W only', 'supports 68W only' in pg.inner_text('#catList') and pg.locator('#catList .tcard').count() == 0)
    check('no page errors (68C)', not errs, '; '.join(errs)); ctx.close()
    b.close()

print(f'\n{len(fails)} failed' if fails else '\nall catalog checks passed')
sys.exit(1 if fails else 0)
