# landing_ui.py — the signed-out landing page and the public Privacy and Accessibility pages: honest framing, the ways in, real
# pictures of the simulator, every page usable from the keyboard, the structure a screen reader follows, and layout from 1440 down to 320 px.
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

LEVELS = "s=>[...document.querySelectorAll(s+' h1,'+s+' h2,'+s+' h3')].filter(x=>x.offsetParent).map(x=>+x.tagName[1])"
SIDEWAYS = "s=>[...document.querySelectorAll(s+' *')].filter(e=>e.tagName!='IMG'&&e.getBoundingClientRect().right>innerWidth+1).length"
FOCUSED = "()=>{const e=document.activeElement,s=getComputedStyle(e);return {name:e.textContent.trim()||e.getAttribute('aria-label'),ring:s.boxShadow!=='none'||(s.outlineStyle!=='none'&&!/, 0\\)$/.test(s.outlineColor))}}" # a see-through outline (it is there for Windows high contrast) is not a ring
def levels_ok(lv): return lv.count(1) == 1 and lv[0] == 1 and all(y <= x + 1 for x, y in zip(lv, lv[1:]))
def visible(pg, v): return pg.is_visible(v)
SHAPE = "s=>{const e=[...document.querySelectorAll(s+' h2,'+s+' p')].filter(x=>x.offsetParent),h=e.find(x=>x.tagName=='H2'),p=e.find(x=>x.tagName=='P'),g=x=>getComputedStyle(x);return {edges:new Set(e.map(x=>Math.round(x.getBoundingClientRect().left))).size,left:Math.round(h.getBoundingClientRect().left),width:Math.round(p.getBoundingClientRect().width),h2:g(h).fontSize+' '+g(h).marginTop+' '+g(h).marginBottom,p:g(p).fontSize+' '+g(p).lineHeight+' '+g(p).color}}"
HEADS = "()=>[...document.querySelectorAll('#v-info h1,#v-info h2')].filter(x=>x.offsetParent).map(x=>x.textContent)"
# the headline and the row under it: [space between text and button, how far the button ends from the end of the headline, how far the text starts from its start, same row]
BLOCK = "()=>{const t=s=>{const r=document.createRange();r.selectNodeContents(document.querySelector('#v-landing '+s));return r.getBoundingClientRect()},h=t('h1'),l=t('.vp-lead'),b=document.querySelector('#authToRegister').getBoundingClientRect();return [Math.round(b.left-l.right),Math.round(b.right-h.right),Math.round(l.left-h.left),b.top<l.bottom&&b.bottom>l.top]}"
def one_block(g): return 24 <= g[0] <= 80 and abs(g[1]) <= 2 and abs(g[2]) <= 2 and g[3]
# the three steps: the screen in front must be flat, whole and on top, the two behind must still show, and the words sit clear of all of them
FRONT = "()=>+document.querySelector('.vp-how').dataset.on"
STACK = "()=>{const s=[...document.querySelectorAll('.vp-scr')],n=+document.querySelector('.vp-how').dataset.on,r=s.map(e=>e.getBoundingClientRect()),f=r[n];if(!s.every(e=>getComputedStyle(e).position==='absolute'))return 'not stacked';const seen=i=>{let c=0;for(let k=1;k<40;k++){const x=r[i].left+r[i].width*k/40;if(s[i].contains(document.elementFromPoint(x,r[i].top+r[i].height*.4)))c++}return c/39};return [Math.abs(f.width/f.height-1.6)<.02,f.left>=16,f.right<=innerWidth-16,seen(n)===1,...[0,1,2].filter(i=>i!==n).map(i=>seen(i)>.12)]}"
CLEAR = "()=>{const wide=getComputedStyle(document.querySelector('.vp-scr')).position==='absolute',low=Math.max(...[...document.querySelectorAll('.vp-scr')].map(e=>e.getBoundingClientRect().bottom));return [...document.querySelectorAll('.vp-how li')].every(e=>{const h=e.querySelector('h2').getBoundingClientRect(),p=e.querySelector('p').getBoundingClientRect(),s=e.querySelector('.vp-scr').getBoundingClientRect();return wide?low+16<=h.top:p.bottom+12<=s.top})}"
EDGE = "()=>{const t=e=>{const r=document.createRange();r.selectNodeContents(e);return r.getBoundingClientRect()},v=document.querySelector('#v-landing'),q=s=>[...v.querySelectorAll(s)],col=q('.vp-act')[0].getBoundingClientRect();return {left:[...q('h1,.vp-lead,.vp-how h2,.vp-how p,.vp-note,.vp-foot p,.vp-foot nav').map(e=>t(e).left),col.left].map(Math.round),fill:q('h1,.vp-lead').map(e=>+(t(e).width/col.width).toFixed(2)),tap:Math.min(...q('.vp-foot a').map(e=>e.getBoundingClientRect().height))}}"
def point(pg, sel): # the mouse arrives and moves a little, as a hand does
    b = pg.locator(sel).bounding_box(); x, y = b['x'] + b['width'] / 2, b['y'] + b['height'] / 2; pg.mouse.move(x - 8, y); pg.mouse.move(x, y, steps=3); pg.wait_for_timeout(1250)

with sync_playwright() as p:
    b = p.chromium.launch(args=ARGS)
    pg = b.new_page(viewport={'width': 1440, 'height': 900}); errs = []; pg.on('pageerror', lambda e: errs.append(str(e))); pg.set_default_timeout(8000)
    pg.route('**/*supabase*/**', lambda r: r.abort())
    pg.add_init_script("addEventListener('DOMContentLoaded',()=>{const b=document.querySelector('.vp-how');window.__run=[];if(b)new MutationObserver(()=>__run.push(b.dataset.on)).observe(b,{attributes:true})})")
    pg.goto(URL); pg.wait_for_selector('#v-landing:not([hidden])', timeout=30000); pg.wait_for_timeout(3500)
    check('the first screen comes forward once, by itself, and stays', pg.evaluate('()=>__run') in (['1', '0'], ['0']) and pg.evaluate(FRONT) == 0, pg.evaluate('()=>__run'))

    # framing: a prototype must not read as a government site, a result must not read as a qualification
    low = pg.inner_text('#v-landing').replace('\u2011', '-').lower()  # non-breaking hyphens read as plain ones
    check('says prototype, not an official U.S. government website', 'prototype' in low and 'not an official u.s. government website' in low)
    check('the opening line calls it a training aid that supplements hands-on training', all(x in pg.inner_text('#v-landing .vp-lead').replace('\u2011', '-').lower() for x in ('individual critical tasks', 'training aid', 'supplements hands-on training')))
    note = pg.inner_text('#landingNotice').lower(); check('the notice says what VITAL is not', note.startswith('vital supplements hands-on training. ') and 'not proof of currency or qualification' in note, note)
    check('"never replaces it" is nowhere on the site (Sam, 2026-12-29)', 'never replaces it' not in pg.content())
    check('"Training aid only" is nowhere on the site (Sam, 2026-12-26)', not re.search(r'training[- ]aid[- ]only', pg.content(), re.I))
    links = pg.evaluate("()=>['#v-landing','#v-info'].map(v=>[...document.querySelectorAll(v+' a[href=\"#privacy\"],'+v+' a[href=\"#accessibility\"]')].map(a=>a.closest('footer')?'bottom':'top'))"); check('Privacy and Accessibility links: once, at the bottom, on the landing page and the privacy page', links == [['bottom', 'bottom'], ['bottom', 'bottom']], links)
    check('says the vital signs in the picture are simulated', 'vital signs are simulated' in low)
    check('no section about getting an account (Sam, 26 Dec 2026)', 'getting an account' not in low and 'short form' not in low)
    check('scores are called practice', 'practice go or no-go' in low)
    check('the account-deleted note stays hidden on a normal visit', not pg.is_visible('#landingMsg'))
    check('the button and the whole front screen fit the first desktop screen', pg.evaluate("()=>['#authToRegister','.vp-how li:first-child .vp-scr'].every(s=>document.querySelector(s).getBoundingClientRect().bottom<=innerHeight)"))
    check('the headline takes one line and the text under it no more than two', pg.evaluate("()=>{const n=s=>{const e=document.querySelector('#v-landing '+s);return Math.round(e.getBoundingClientRect().height/parseFloat(getComputedStyle(e).lineHeight))};const h=document.querySelector('#v-landing h1');return n('h1')===1&&n('.vp-lead')<=2&&h.scrollWidth<=h.clientWidth}"))
    got = pg.evaluate(BLOCK); check('Request access stands beside the text and ends where the headline ends (Sam, 29 Dec 2026)', one_block(got), got)
    pg.evaluate("()=>{document.querySelector('#landingWait').hidden=false}"); got = pg.evaluate(BLOCK); check('a message above the headline does not move the button', one_block(got) and pg.evaluate("()=>document.querySelector('#landingWait').getBoundingClientRect().width>600"), got); pg.evaluate("()=>{document.querySelector('#landingWait').hidden=true}")
    check('no picture beside the headline (Sam, 29 Dec 2026)', pg.locator('#v-landing .vp-hero img').count() == 0)
    check('the three step pictures load and are described', pg.evaluate("()=>{const a=[...document.querySelectorAll('#v-landing .vp-how img')];return a.length===3&&a.every(i=>i.naturalWidth>0&&i.alt.length>10)}"))
    check('the step pictures are whole computer screens (Sam, 29 Dec 2026)', pg.evaluate("()=>[...document.querySelectorAll('#v-landing .vp-how img')].every(i=>Math.abs(i.naturalWidth/i.naturalHeight-1.6)<.01&&i.naturalWidth>=1400)"))
    check('the words stand clear of the screens', pg.evaluate(CLEAR))

    # pointing, clicking and the Tab key each bring a screen forward
    for n, name in ((1, 'Test yourself'), (2, 'Fix what you missed'), (0, 'Learn it')):
        point(pg, f'.vp-how li:nth-child({n + 1}) h2'); check(f'pointing at the words "{name}" brings its screen forward', pg.evaluate(FRONT) == n, pg.evaluate(FRONT)); got = pg.evaluate(STACK); check(f'{name}: its screen is flat and whole, and the two behind still show', got == [True] * 6, got)
    box = pg.locator('.vp-how li:nth-child(2) .vp-scr').bounding_box(); x, y = box['x'] + box['width'] * .7, box['y'] + box['height'] * .4; pg.mouse.move(x - 8, y); pg.mouse.move(x, y, steps=3); pg.wait_for_timeout(1250); check('pointing at a screen behind brings it forward', pg.evaluate(FRONT) == 1, pg.evaluate(FRONT)); pg.wait_for_timeout(800); check('and it stays there under a resting mouse', pg.evaluate(FRONT) == 1)
    # a hand is never quite still: the screen must not wait for the mouse to stop, and a tremor must not bring a second one forward (Sam, 29 Dec 2026)
    pg.evaluate("()=>{const b=document.querySelector('.vp-how');window.__on=[];new MutationObserver(()=>__on.push([performance.now(),b.dataset.on])).observe(b,{attributes:true});b.children[1].addEventListener('pointerenter',()=>{window.__in=performance.now()})}")
    pg.click('.vp-how li:nth-child(1) h2'); pg.wait_for_timeout(1100); box = pg.locator('.vp-how li:nth-child(2) h2').bounding_box(); pg.evaluate('()=>{__on.length=0}')
    for i in range(50): pg.mouse.move(box['x'] + 4 + i * 4, box['y'] + 10); pg.wait_for_timeout(12)
    got = pg.evaluate('()=>__on.map(e=>[Math.round(e[0]-__in),e[1]])'); check('a screen comes forward while the mouse is still moving', len(got) == 1 and got[0][1] == '1' and got[0][0] < 250, got)
    pg.mouse.move(5, 5); pg.click('.vp-how li:nth-child(1) h2'); pg.mouse.move(5, 5); pg.wait_for_timeout(1100); box = pg.locator('.vp-how li:nth-child(2) .vp-scr').bounding_box(); pg.evaluate('()=>{__on.length=0}')
    for i in range(8): pg.mouse.move(box['x'] + box['width'] - 14 + i % 2 * 3, box['y'] + box['height'] * .5); pg.wait_for_timeout(150)
    got = pg.evaluate('()=>__on.map(e=>e[1])'); check('a hand resting near the edge of a screen brings forward that one only', got == ['1'], got)
    pg.click('.vp-how li:nth-child(3) h2'); check('a click does it at once', pg.evaluate(FRONT) == 2); pg.mouse.move(5, 5)
    pg.focus('#authToRegister'); got = []
    for _ in range(3): pg.keyboard.press('Tab'); got.append([pg.evaluate(FRONT), pg.evaluate("()=>document.activeElement.classList.contains('vp-scr')"), pg.evaluate(FOCUSED)['ring']])
    check('Tab goes through the three screens in order, each comes forward with a visible ring', got == [[0, True, True], [1, True, True], [2, True, True]], got); pg.evaluate('()=>document.activeElement.blur()')
    b_calm = p.chromium.launch(args=ARGS); calm = b_calm.new_page(viewport={'width': 1440, 'height': 900}, reduced_motion='reduce'); calm.route('**/*supabase*/**', lambda r: r.abort()); calm.goto(URL); calm.wait_for_selector('#v-landing:not([hidden])'); seen = set()
    for _ in range(15): seen.add(calm.evaluate(FRONT)); calm.wait_for_timeout(100)
    calm.click('.vp-how li:nth-child(3) h2'); check('with reduced motion nothing moves by itself, and a click still works', seen == {0} and calm.evaluate(STACK) == [True] * 6, seen); b_calm.close()
    check('every picture is one of our own files', pg.evaluate("()=>[...document.querySelectorAll('#v-landing img')].every(i=>i.getAttribute('src').startsWith('assets/landing/'))"))

    # what a screen reader is given
    tree = pg.locator('#v-landing').aria_snapshot()
    for part in ('- banner', '- main', 'navigation "Footer"', 'heading "A new approach to ICT training"', 'heading "Learn it"', 'heading "Test yourself"', 'heading "Fix what you missed"', 'img "VITAL Simulation Platform"', 'button "Sign in"', 'button "Request access"', 'link "Privacy"', 'link "Accessibility"', '- contentinfo'):
        check(f'screen reader finds: {part.strip("- ")}', part in tree, tree[:400])
    check('one Sign in on the landing page, in the top bar (Sam, 29 Dec 2026)', pg.evaluate("()=>[...document.querySelectorAll('#v-landing a,#v-landing button')].filter(e=>e.textContent.trim()==='Sign in').map(e=>e.id)") == ['authToLogin'])
    check('landing: one main heading, no skipped levels', levels_ok(pg.evaluate(LEVELS, '#v-landing')), pg.evaluate(LEVELS, '#v-landing'))

    # keyboard: everything in reading order, always with a visible ring
    pg.goto('about:blank'); pg.goto(URL); pg.wait_for_selector('#v-landing:not([hidden])', timeout=30000); pg.wait_for_timeout(400) # from the top of a fresh page
    order = []; WANT = ['Sign in', 'Request access', 'Privacy', 'Accessibility']
    for _ in range(10):
        pg.keyboard.press('Tab'); f = pg.evaluate(FOCUSED)
        if f['name'] in WANT: order.append(f)
        if len(order) == len(WANT): break
    check('Tab goes top bar, Request access, past the screens, then the footer links', [f['name'] for f in order] == WANT, order)
    check('each shows where the keyboard is', all(f['ring'] for f in order), order)
    pg.focus('#authToRegister'); pg.keyboard.press('Enter'); pg.wait_for_timeout(200)
    check('Enter on Request access opens the sign-up form', visible(pg, '#v-register'))

    # sign-up form -> privacy details -> back, without losing what was typed
    pg.fill('#regName', 'Pat Example'); pg.click('#regPrivacy a'); pg.wait_for_timeout(200)
    check('the sign-up form opens the privacy page without an account', visible(pg, '#v-info') and not visible(pg, '#v-register'))
    check('focus lands on its heading', pg.evaluate('document.activeElement.id') == 'infoTitle')
    check('it shows the same privacy text as About', pg.evaluate("()=>document.querySelector('#infoPrivacy').textContent.replace(/\\s+/g,'')===[...document.querySelectorAll('#abPrivacyAll dl,#abPrivacyAll dl+p')].map(e=>e.textContent).join('').replace(/\\s+/g,'')") and 'except the log entries' in pg.inner_text('#infoPrivacy'))
    check('the privacy page says when it was last updated', 'Last updated' in pg.inner_text('#infoPagePrivacy'))
    check('the privacy page is only about privacy', pg.evaluate(HEADS)[0] == 'Privacy' and 'Accessibility' not in pg.evaluate(HEADS) and not visible(pg, '#infoAccess'), pg.evaluate(HEADS))
    check('each privacy topic is a heading', pg.evaluate(HEADS)[1:] == pg.evaluate("()=>[...document.querySelectorAll('#abPrivacyAll dt')].map(e=>e.textContent)"), pg.evaluate(HEADS)); privShape = pg.evaluate(SHAPE, '#infoPrivacy')
    check('privacy page: one main heading, no skipped levels', levels_ok(pg.evaluate(LEVELS, '#v-info')), pg.evaluate(LEVELS, '#v-info'))
    check('privacy page: logo is drawn', pg.evaluate("()=>document.querySelector('#v-info .vp-wm use').getBBox().width>100"))
    check('back link names the form', pg.inner_text('#infoBack') == 'Back to your request'); pg.click('#infoBack'); pg.wait_for_timeout(200)
    check('back to the form with the name still there', visible(pg, '#v-register') and pg.input_value('#regName') == 'Pat Example')

    pg.goto(URL + '#landing'); pg.wait_for_selector('#v-landing:not([hidden])'); pg.click('#v-landing a[href="#accessibility"]'); pg.wait_for_timeout(200)
    check('Accessibility opens its own page, with focus on its heading', visible(pg, '#v-info') and pg.evaluate('document.activeElement.id') == 'infoAccessTitle')
    check('the accessibility page is only about accessibility', pg.evaluate(HEADS)[0] == 'Accessibility' and 'Privacy' not in pg.evaluate(HEADS) and not visible(pg, '#infoPrivacy'), pg.evaluate(HEADS))
    check('Privacy and Accessibility share one layout: one column, same edge, width, sizes and spacing (Sam, 2026-12-29)', privShape == pg.evaluate(SHAPE, '#infoAccess') and privShape['edges'] == 1, (privShape, pg.evaluate(SHAPE, '#infoAccess')))
    said = pg.inner_text('#infoAccess'); check('it names the standard, what works, what does not, what is needed and how to report a problem', all(w in said for w in ('WCAG', 'Section 508', 'The standard', 'What works', 'What does not work yet', 'What you need', 'Report a problem', 'Last updated')), said[:300])
    check('accessibility page: one main heading, no skipped levels', levels_ok(pg.evaluate(LEVELS, '#v-info')), pg.evaluate(LEVELS, '#v-info'))
    pg.go_back(); pg.wait_for_timeout(200); check('browser Back returns to the landing page', visible(pg, '#v-landing'))
    pg.click('#authToLogin'); pg.wait_for_timeout(200); check('Sign in in the top bar opens sign-in', visible(pg, '#v-login'))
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
        for h, v in (('landing', '#v-landing'), ('privacy', '#v-info'), ('accessibility', '#v-info'), ('login', '#v-login'), ('register', '#v-register')):
            pg.evaluate("h=>{location.hash='#'+h}", h); pg.wait_for_selector(v + ':not([hidden])'); pg.wait_for_timeout(150)
            check(f'{h} {w}px, large text: nothing runs off the side', pg.evaluate(SIDEWAYS, v) == 0, pg.evaluate(SIDEWAYS, v))
            if h == 'landing':
                tops = pg.evaluate("()=>[...document.querySelectorAll('.vp-how li')].map(e=>Math.round(e.querySelector('h2').getBoundingClientRect().top-e.getBoundingClientRect().top))")
                check(f'{w}px: the steps line up', len(tops) == 3 and max(tops) - min(tops) <= 1, tops)
                check(f'{w}px: the words stand clear of the screens', pg.evaluate(CLEAR))
                if w >= 900: got = pg.evaluate(BLOCK); check(f'{w}px, large text: the button still ends where the headline ends', one_block(got), got)
                for n in range(3): pg.click(f'.vp-how li:nth-child({n + 1}) h2'); pg.wait_for_timeout(1100 if w >= 720 else 50); got = pg.evaluate(STACK); check(f'{w}px: screen {n + 1} ' + ('is whole in front, the others show' if w >= 720 else 'sits under its own words, not in a stack'), got == ([True] * 6 if w >= 720 else 'not stacked'), got)
                check(f'{w}px: the headline is not cut off', pg.evaluate("()=>{const h=document.querySelector('#v-landing h1');return h.scrollWidth<=h.clientWidth}")); check(f'{w}px: the page does not scroll sideways', pg.evaluate("()=>{const e=document.querySelector('#v-landing');return e.scrollWidth<=e.clientWidth}"))
                check(f'{w}px: Sign in, Privacy and Accessibility can all be reached', pg.is_visible('#authToLogin') and pg.is_visible('.vp-foot a[href="#privacy"]') and pg.is_visible('.vp-foot a[href="#accessibility"]'))
                small = pg.evaluate("()=>[...document.querySelectorAll('#v-landing button,.vp-foot a')].filter(e=>e.offsetParent&&e.getBoundingClientRect().height<24).map(e=>e.textContent)")
                check(f'{w}px: buttons and footer links are big enough to tap', not small, small)
                if w < 700: # one left edge down the whole phone page, and the words fill the column instead of leaving a strip on the right (Sam, 29 Dec 2026)
                    got = pg.evaluate(EDGE); check(f'{w}px: headline, text, button, steps and footer share one left edge', max(got['left']) - min(got['left']) <= 2, got)
                    check(f'{w}px: the headline and the text under it fill the column', min(got['fill']) >= .84, got)
                    check(f'{w}px: Privacy and Accessibility are 44px tall for a thumb', got['tap'] >= 44, got)
                if w < 700: check(f'{w}px: headline and button come before the picture', pg.evaluate("()=>document.querySelector('#authToRegister').getBoundingClientRect().bottom<=document.querySelector('#v-landing .vp-how').getBoundingClientRect().top"))
    check('no page errors', not errs, '; '.join(errs))
    b.close()

print('\nALL PASS' if not fails else f'\n{len(fails)} FAILED: ' + ', '.join(fails)); sys.exit(1 if fails else 0)
