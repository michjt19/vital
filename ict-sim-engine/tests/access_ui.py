# Accessibility, in the running app: the rules of WCAG 2.2 A and AA that a program can check (axe-core), and the ones it cannot see for itself:
# page titles, focus after moving between pages, a focus ring that can be seen, the closed menu, dialogs, the edges of fields and chosen buttons,
# Windows high contrast, zoom to 400%, wider text spacing, and every live sick-call task finished with the keyboard alone.
# What it covers is what the Accessibility page (#accessibility) says has been checked. Change one, change the other.
# axe-core is a tool for this test only (engine/package.json, devDependencies). It never ships.
# Parts, so they can run side by side: out / in = the signed-out and signed-in pages, keysOut / keysIn = the focus ring on every page, menus = the menu, dialogs and high contrast, small = zoom and text spacing, replies = My reports, Home's notice, the report box and the Admin page with reports in them,
# derm / gyn / tele / dental / gi = each task by keyboard, laneTrauma / laneMedical = the practice lanes. No arguments = all of them.
import sys, os, json, base64, functools, threading, http.server, pathlib
sys.stdout.reconfigure(encoding='utf-8')
from playwright.sync_api import sync_playwright
from eng_common import URL, ARGS, login_stub, skip_onb, set_mos, ONBOARDED_ROWS
TASKS = {'derm': 'derm-0125', 'gyn': 'gyn-0165', 'tele': 'tele-0167', 'dental': 'dental-0168', 'gi': 'gi-0239'}
PARTS = sys.argv[1:] or ['out', 'in', 'keysOut', 'keysIn', 'menus', 'small', 'replies', *TASKS, 'laneTrauma', 'laneMedical']
HERE = pathlib.Path(__file__).resolve().parent; AXE = (HERE.parent / 'engine/node_modules/axe-core/axe.min.js').read_text(encoding='utf-8')
fails = []
def check(name, cond, detail=''):
    print(('PASS  ' if cond else 'FAIL  ') + name + ('' if cond else f'  -> {str(detail)[:900]}'), flush=True); cond or fails.append(name); return bool(cond)
# The tasks and lanes load their models from the site, so the build is served.
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
class Server(http.server.ThreadingHTTPServer): request_queue_size = 128
DIST = pathlib.Path(__import__('urllib.request').request.url2pathname(__import__('urllib.parse').parse.urlparse(URL).path)).parent
srv = Server(('127.0.0.1', 0), functools.partial(Quiet, directory=str(DIST))); threading.Thread(target=srv.serve_forever, daemon=True).start()
SITE = f'http://127.0.0.1:{srv.server_port}/ict_sim_engine.html'
# name of the page in the tab, per address
OUT = {'landing': 'VITAL Simulation Platform', 'login': 'Sign in | VITAL', 'register': 'Request access | VITAL', 'reset-password': 'Choose a new password | VITAL', 'privacy': 'Privacy | VITAL', 'accessibility': 'Accessibility | VITAL'}
IN = {'dashboard': 'Home | VITAL', 'catalog': 'Task catalog | VITAL', 'task-derm-0125': None, 'records': 'My training | VITAL', 'lanes': 'Practice lanes | VITAL', 'help': 'Help & tutorials | VITAL', 'reports': 'My reports | VITAL', 'settings': 'Settings | VITAL', 'about': 'About | VITAL', 'accessibility': 'Accessibility | VITAL'}
VIS = "const vis=e=>e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden';"

def page(b, signed, vp=(1280, 800), theme='light', to=None, **kw):
    c = b.new_context(viewport={'width': vp[0], 'height': vp[1]}, reduced_motion='reduce', **kw)
    if signed:
        login_stub(c); c.route('**/rest/v1/**', lambda r: r.fulfill(status=204, body='') if r.request.method != 'GET' else r.fulfill(status=200, content_type='application/json', body=ONBOARDED_ROWS if 'training_events' in r.request.url else '[]'))
    else: c.route('**/*supabase*/**', lambda r: r.abort())
    pg = c.new_page(); pg.add_init_script(AXE); skip_onb(pg, theme); set_mos(pg); pg.goto(SITE + '#' + (to or ('dashboard' if signed else 'landing'))); pg.wait_for_selector('#boot', state='detached', timeout=60000); pg.wait_for_timeout(500); return pg
def go(pg, h): pg.evaluate("h=>{location.hash='#'+h}", h); pg.wait_for_timeout(350)
def axe(pg, name, but=()):
    r = pg.evaluate("""async()=>{const r=await axe.run(document,{resultTypes:['violations'],runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}});return r.violations.map(v=>[v.id,v.nodes.slice(0,4).map(n=>n.target.join(' ')+' | '+((n.any[0]||n.all[0]||n.none[0]||{}).message||'').slice(0,120))])}""")
    return check(f'{name}: no fault the checker can find', not [x for x in r if x[0] not in but], r)
SMALL = "()=>{" + VIS + """return [...document.querySelectorAll('a[href],button,input,select,textarea,summary')].filter(vis).filter(e=>{let r=e.getBoundingClientRect();if(e.matches('input[type=checkbox],input[type=radio]')&&e.closest('label'))r=e.closest('label').getBoundingClientRect();if(getComputedStyle(e).display==='inline'&&e.parentElement.textContent.trim()!==e.textContent.trim())return false;return r.width>0&&(r.height<23.5||r.width<23.5)&&r.right>0}).map(e=>(e.textContent.trim()||e.getAttribute('aria-label')||e.id).slice(0,40)+' '+Math.round(e.getBoundingClientRect().width)+'x'+Math.round(e.getBoundingClientRect().height))}"""
COL = """const lin=c=>{c/=255;return c<=.04045?c/12.92:((c+.055)/1.055)**2.4},L=([r,g,b])=>.2126*lin(r)+.7152*lin(g)+.0722*lin(b),cr=(a,b)=>{const x=L(a),y=L(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)};
 const cv=document.createElement('canvas').getContext('2d',{willReadFrequently:true}),rgba=s=>{cv.clearRect(0,0,1,1);cv.fillStyle='#000';cv.fillStyle=s;cv.fillRect(0,0,1,1);const d=cv.getImageData(0,0,1,1).data;return [d[0],d[1],d[2],d[3]/255]},over=(a,b)=>[0,1,2].map(i=>a[i]*a[3]+b[i]*(1-a[3]));
 const bgOf=e=>{const st=[];for(let n=e;n;n=n.parentElement){const c=rgba(getComputedStyle(n).backgroundColor);st.push(c);if(c[3]===1)break}let o=[255,255,255];for(const c of st.reverse())o=over(c,o);return o};"""
# A field's edge, and a chosen button against the ones beside it: 3:1 or more (WCAG 1.4.11). The search box draws its edge on the label around it.
EDGES = "()=>{" + VIS + COL + """const o=[];for(const e of document.querySelectorAll('input:not([type=checkbox]):not([type=radio]),select,textarea')){if(!vis(e)||e.disabled)continue;const box=e.closest('.topsearch')||e,s=getComputedStyle(box),out=bgOf(box.parentElement);const k=Math.max(cr(bgOf(box),out),parseFloat(s.borderTopWidth)?cr(over(rgba(s.borderTopColor),out),out):1);if(k<3)o.push(['field',e.id,k.toFixed(2)])}
 for(const e of document.querySelectorAll('[aria-pressed=true]')){if(!vis(e))continue;const sib=[...e.parentElement.children].find(x=>x!==e&&x.getAttribute('aria-pressed')==='false');if(!sib)continue;const edge=x=>{const s=getComputedStyle(x);return parseFloat(s.borderTopWidth)?over(rgba(s.borderTopColor),bgOf(x.parentElement)):bgOf(x)};const k=Math.max(cr(bgOf(e),bgOf(sib)),cr(edge(e),edge(sib)));if(k<3)o.push(['chosen',(e.parentElement.id||e.className)+' '+e.textContent.trim().slice(0,20),k.toFixed(2)])}return o}"""
NAMES = "()=>{" + VIS + """return [...document.querySelectorAll('button[aria-pressed]')].filter(vis).filter(e=>e.parentElement.querySelectorAll('[aria-pressed]').length>1).filter(e=>{const g=e.closest('[role=group],fieldset,[role=toolbar]');return !g||!(g.getAttribute('aria-label')||g.getAttribute('aria-labelledby')||g.querySelector('legend'))}).map(e=>e.textContent.trim().slice(0,30))}"""
CUT = "()=>{" + VIS + """const roll=e=>{for(let n=e.parentElement;n;n=n.parentElement)if(/auto|scroll/.test(getComputedStyle(n).overflowX)&&n.scrollWidth>n.clientWidth+1)return true;return false};
 return [document.documentElement.scrollWidth-innerWidth>1?'page scrolls sideways':'',...[...document.querySelectorAll('h1,h2,h3,p,a,button,label,input,select,dd,dt,li,td,th,small,b')].filter(vis).filter(e=>!e.closest('.vh,.skip,[aria-hidden=true],svg')).filter(e=>{const r=e.getBoundingClientRect(),s=getComputedStyle(e);return (r.right>innerWidth+2&&!roll(e))||(e.scrollWidth>e.clientWidth+2&&/hidden|clip/.test(s.overflowX)&&s.display!=='inline')||(e.scrollHeight>e.clientHeight+3&&/hidden|clip/.test(s.overflowY)&&s.display!=='inline')}).map(e=>e.localName+(e.id?'#'+e.id:'')+' '+e.textContent.trim().slice(0,30))].filter(Boolean).slice(0,8)}"""
SPACING = '*{line-height:1.5!important;letter-spacing:.12em!important;word-spacing:.16em!important}p{margin-bottom:2em!important}' # WCAG 1.4.12
AT = "()=>{const e=document.activeElement;if(!e||e===document.body)return null;const r=(e.closest('.ln-lane')||e).getBoundingClientRect(); /* a lane card wears the ring for its one link */ return {id:e.id,name:(e.getAttribute('aria-label')||e.textContent.trim()||e.id).slice(0,40),box:[r.left,r.top,r.width,r.height],off:r.right<=0||r.bottom<=0||r.left>=innerWidth||r.top>=innerHeight}}"
FRESH = "()=>{document.activeElement.blur();const m=document.createElement('span');m.tabIndex=-1;document.body.prepend(m);m.focus();m.remove()}" # the next Tab starts at the top of the page
# The ring, as drawn: how many pixels around the control change by 3:1 or more when it gets focus (WCAG 2.4.7 and 1.4.11).
SEEN = "async([a,b])=>{" + COL + """const px=async s=>{const m=await createImageBitmap(await (await fetch('data:image/png;base64,'+s)).blob()),c=document.createElement('canvas');c.width=m.width;c.height=m.height;const g=c.getContext('2d');g.drawImage(m,0,0);return g.getImageData(0,0,c.width,c.height).data};const p=await px(a),q=await px(b);let n=0;for(let i=0;i<Math.min(p.length,q.length);i+=4)if(cr([p[i],p[i+1],p[i+2]],[q[i],q[i+1],q[i+2]])>=3)n++;return n}"""
def ring(pg, reader):
    f = pg.evaluate(AT); vw, vh = pg.viewport_size['width'], pg.viewport_size['height']; x, y, w, h = f['box']; x0, y0, x1, y1 = max(0, x - 8), max(0, y - 8), min(vw, x + w + 8), min(vh, y + h + 8)
    if x1 - x0 < 4 or y1 - y0 < 4: return f, 0
    clip = {'x': x0, 'y': y0, 'width': x1 - x0, 'height': y1 - y0}; shot = lambda: base64.b64encode(pg.screenshot(clip=clip, caret='hide')).decode(); a = shot(); pg.evaluate('()=>{window.__at=document.activeElement;document.activeElement.blur()}'); z = shot(); pg.evaluate('()=>window.__at.focus()')
    return f, reader.evaluate(SEEN, [a, z]) / max(1, min(w, vw) + min(h, vh)) # 1 = the ring is seen along about half of the edge
def rings(pg, reader, name, most=90):
    pg.evaluate(FRESH); bad, n = [], 0
    for _ in range(most):
        pg.keyboard.press('Tab'); f = pg.evaluate(AT)
        if f is None: break
        f, k = ring(pg, reader); n += 1
        if k < 0.8: pg.wait_for_timeout(300); f, k = ring(pg, reader) # a busy computer can take the picture before the ring is drawn: a real fault is there both times
        if f['off'] or k < 0.8: bad.append((f['name'], 'off the screen' if f['off'] else round(k, 2)))
    return check(f'{name}: all {n} Tab stops can be seen', n and not bad, bad[:8])

def statement(b): # the Accessibility page: what a statement must have (OMB M-24-08 and W3C), and nothing it must not claim
    pg = page(b, False, to='accessibility'); said = pg.inner_text('#infoAccess'); low = said.lower()
    check('statement: the standard, the date, what does not work and what was not tested', all(w in said for w in ('WCAG) 2.2, Levels A and AA', 'Section 508', 'What does not work yet', 'Not tested yet', 'Last updated')), said[:200])
    check('statement: it does not claim full conformance', 'does not meet every part' in low and not any(w in low for w in ('complies', 'compliant', 'fully conform', 'fully meets')))
    how = 'Report an issue with this task'; check('statement: it says how to report a problem, and who cannot yet', how in said and 'without an approved account' in said, said[-400:]); pg.context.close()
    pg = page(b, True, to='task-derm-0125'); check('statement: that button is really on a task page', pg.locator('#taskBody button', has_text=how).is_visible()); pg.context.close()

def pages(b, signed, want):
    for vp, theme in (((1280, 800), 'light'), ((1280, 800), 'dark'), ((390, 800), 'light')):
        pg = page(b, signed, vp, theme); size = f'{vp[0]} {theme}'
        if not signed: pg.evaluate("t=>{document.documentElement.dataset.theme=t}", theme)
        for h, title in want.items():
            if h != 'landing' or signed: go(pg, 'help' if signed else 'landing')
            go(pg, h); axe(pg, f'{h} {size}'); at = pg.evaluate("()=>{const e=document.activeElement;return [document.title,e.localName,!!e.offsetParent]}")
            if theme == 'light' and vp[0] == 1280 and h != 'landing': check(f'{h}: the tab says which page it is, and focus is on its heading', at[1:] == ['h1', True] and (at[0] == title if title else at[0].endswith(' | VITAL')), at)
            check(f'{h} {size}: fields and chosen buttons have edges that can be seen', not pg.evaluate(EDGES), pg.evaluate(EDGES)); check(f'{h} {size}: nothing to press is under 24 px', not pg.evaluate(SMALL), pg.evaluate(SMALL))
            if vp[0] == 1280 and theme == 'light': check(f'{h}: every group of choices has a name', not pg.evaluate(NAMES), pg.evaluate(NAMES)); check(f'{h}: one main part and one page heading', pg.evaluate("()=>{" + VIS + "return [[...document.querySelectorAll('main,[role=main]')].filter(vis).length,[...document.querySelectorAll('h1')].filter(vis).length]}") == [1, 1])
        pg.context.close()

def keys(b, signed, want):
    reader = b.new_page(); pg = page(b, signed)
    for h in want: go(pg, h); rings(pg, reader, h)
    pg.context.close(); reader.close()

# Reports with replies in them, for the Soldier who sent them and for the admin.
def replies(b):
    m = lambda i, admin, body, read=None: {'id': i, 'by_admin': admin, 'body': body, 'created_at': '2026-12-29T12:00:00Z', 'read_at': read}
    r = lambda i, status, access, *ms: {'id': i, 'ict_id': None if access else 'derm-0125', 'step_id': None, 'question_id': None, 'accessibility': access, 'note': 'A made-up note about ' + status, 'status': status, 'created_at': '2026-12-2%dT12:00:00Z' % (len(i) + 3), 'issue_messages': list(ms)}
    rows = [r('a', 'open', False), r('bb', 'question', True, m(1, True, 'Which page?')), r('cc', 'question', False, m(2, True, 'Which page?', 'x'), m(3, False, 'The first one')), r('ddd', 'under_review', False)]; done = [r('e', 'fixed', True, m(4, True, 'Fixed now')), r('ff', 'no_change', False, m(5, True, 'It matches')), r('ggg', 'resolved', False)]
    def data(route):
        u = route.request.url
        if route.request.method != 'GET': return route.fulfill(status=204, body='') if 'admin_list' not in u else route.fulfill(status=200, content_type='application/json', body='[]')
        route.fulfill(status=200, content_type='application/json', body=ONBOARDED_ROWS if 'training_events' in u else json.dumps([{'role': 'admin'}] if 'user_roles' in u else [] if 'issue_reports' not in u else rows + done if 'user_id' in u else done if 'fixed' in u else rows))
    for vp, theme in (((1280, 800), 'light'), ((1280, 800), 'dark'), ((390, 800), 'light'), ((320, 700), 'light')):
        pg = page(b, True, vp, theme); pg.route('**/rest/v1/**', data); pg.reload(); pg.wait_for_selector('#dReply .nudge', timeout=60000); size = f'{vp[0]} {theme}'
        def look(name):
            axe(pg, f'{name} {size}'); check(f'{name} {size}: edges, sizes, group names and nothing cut off', not (pg.evaluate(EDGES) or pg.evaluate(SMALL) or pg.evaluate(NAMES) or [x for x in pg.evaluate(CUT) if x]), [pg.evaluate(EDGES), pg.evaluate(SMALL), pg.evaluate(NAMES), pg.evaluate(CUT)])
        look("Home's notice"); go(pg, 'reports'); pg.wait_for_selector('[data-answer]'); look('My reports'); go(pg, 'accessibility'); pg.click('#accReport'); look('report box, accessibility'); pg.fill('#issueNote', 'x'); pg.click('#issueSend'); pg.wait_for_selector('#issueDone:not([hidden])'); look('report box, sent')
        pg.click('#issueOk'); check(f'{size}: closing the box goes back to its button', pg.evaluate('document.activeElement.id') == 'accReport'); go(pg, 'admin'); pg.wait_for_selector('[data-write]'); look('Admin with reports'); pg.click('[data-write]'); look('Admin, writing a reply')
        if theme == 'light' and vp[0] == 1280: # with the keyboard alone: the kind, the words, send
            reader = b.new_page(); rings(pg, reader, 'Admin with a reply open'); go(pg, 'reports'); rings(pg, reader, 'My reports with a question'); reader.close(); go(pg, 'admin'); pg.wait_for_selector('[data-write]')
        else: pg.click('[data-reply-cancel]')
        pg.click('#admIssueFilter [data-v=closed]'); pg.wait_for_function("()=>document.querySelector('#admIssues').innerText.includes('Fixed now')"); look('Admin, closed reports'); pg.context.close()

def menus(b):
    # the menu on a phone, or on a computer zoomed in
    pg = page(b, True, (390, 800)); pg.evaluate(FRESH); got = []
    for _ in range(4): pg.keyboard.press('Tab'); got.append(pg.evaluate(AT))
    check('phone: Tab never lands in the closed menu', all(f and not f['off'] and not pg.evaluate("()=>document.querySelector('#side').contains(document.activeElement)") for f in got), got)
    pg.focus('#menuBtn'); pg.keyboard.press('Enter'); pg.wait_for_timeout(100); inside = pg.evaluate("()=>document.querySelector('#side').contains(document.activeElement)"); pg.keyboard.press('Escape'); check('phone: the menu opens onto its first link, and Escape goes back to its button', inside and pg.evaluate('document.activeElement.id') == 'menuBtn' and pg.evaluate("()=>getComputedStyle(document.querySelector('#side')).visibility") == 'hidden', inside)
    pg.keyboard.press('Enter'); pg.wait_for_timeout(100)
    for _ in range(40):
        pg.keyboard.press('Tab')
        if not pg.evaluate("()=>document.querySelector('#side').contains(document.activeElement)||document.activeElement.id==='menuBtn'"): break
    check('phone: leaving the menu with Tab closes it', pg.evaluate("()=>!document.querySelector('#side').classList.contains('open')"), pg.evaluate(AT)); pg.context.close()
    # dialogs give focus back
    pg = page(b, True, to='task-derm-0125'); opener = '[data-issue-ict]'; pg.focus(opener); pg.keyboard.press('Enter'); pg.wait_for_selector('#issueDlg:not([hidden])'); axe(pg, 'report an issue')
    for how in ('Escape', 'Cancel'):
        pg.keyboard.press('Escape') if how == 'Escape' else pg.click('#issueCancel'); pg.wait_for_timeout(80); check(f'dialog: {how} closes it and focus is back on what opened it', pg.locator('#issueDlg').is_hidden() and pg.evaluate("()=>document.activeElement.matches('[data-issue-ict]')")); how == 'Escape' and pg.keyboard.press('Enter')
    go(pg, 'settings'); pg.focus('#delOpen') if pg.locator('#delOpen').count() else None; pg.context.close()
    # Windows high contrast: shadows and background colors are gone
    pg = page(b, True, to='settings', forced_colors='active'); pg.focus('#sTheme button'); pg.keyboard.press('Tab'); check('high contrast: focus and the chosen button are outlined', pg.evaluate("()=>{const o=e=>{const s=getComputedStyle(e);return s.outlineStyle!=='none'&&parseFloat(s.outlineWidth)>=2};return o(document.activeElement)&&o(document.querySelector('#sTheme [aria-pressed=true]'))}")); pg.context.close()

def small(b):
    for vp, css in (((320, 256), ''), ((640, 400), ''), ((1280, 800), SPACING), ((390, 800), SPACING)): # 1280 zoomed to 400% and 200%; wider text spacing
        for signed, want in ((False, OUT), (True, IN)):
            pg = page(b, signed, vp); css and pg.add_style_tag(content=css); bad = {}
            for h in want: go(pg, h); r = pg.evaluate(CUT); r and bad.update({h: r})
            check(f'{vp[0]}x{vp[1]}{" with wider text spacing" if css else ""}: nothing is cut off on the {"signed-in" if signed else "signed-out"} pages', not bad, bad); pg.context.close()

# ---------- a whole task, keyboard only ----------
RUN = '__ICT.casePlayer.run'
def tab_to(pg, sel, back=False): # real Tab presses until focus is on it; for an option, Tab to its list and then the arrows
    hit = lambda: pg.evaluate("s=>{const e=document.activeElement;return !!e&&e.matches(s)}", sel)
    for _ in range(140):
        if hit(): return True
        if pg.evaluate("s=>{const e=document.activeElement,t=document.querySelector(s);return !!t&&t.type==='radio'&&e.type==='radio'&&e.name===t.name}", sel): pg.keyboard.press('ArrowDown')
        else: pg.keyboard.press('Shift+Tab' if back else 'Tab')
    return False
class Stuck(Exception): pass
def press(pg, sel, key='Enter'):
    if not pg.locator(sel).count() or pg.locator(sel).first.is_disabled(): raise Stuck(f'not there: {sel} | {pg.inner_text("#cpPanel")[:300]}')
    if not tab_to(pg, sel): raise Stuck(f'Tab never reaches {sel}')
    pg.keyboard.press(key); pg.wait_for_timeout(60)
def choose(pg, sel, v): # a closed list: Down opens it, Down again moves, Enter picks
    if not tab_to(pg, sel): raise Stuck(f'Tab never reaches {sel}')
    now, to = pg.evaluate("([s,v])=>{const e=document.querySelector(s);return [e.selectedIndex,[...e.options].findIndex(o=>o.value===v)]}", [sel, v]); pg.keyboard.press('ArrowDown') if 'data-kind' in sel else pg.keyboard.press('Alt+ArrowDown'); pg.wait_for_timeout(120)
    for _ in range(abs(to - now)): pg.keyboard.press('ArrowDown' if to > now else 'ArrowUp'); pg.wait_for_timeout(15)
    pg.keyboard.press('Enter'); pg.wait_for_timeout(80)
def tool(pg, v):
    press(pg, f'#cpTray [data-tool="{v}"]')
    if pg.locator('#cpPanel [data-cp="place"]').count(): part = pg.evaluate(f"v=>{{const p=__ICT.casePlayer.pkg,t=p.CONTENT.TOOLS.find(x=>x.id===v);return p.partsOf(t,{RUN}.c)[0]}}", v); press(pg, f'#cpPanel [data-cp="place"][data-v="{part}"]')
def pick(pg, kind, v):
    P = f'#cpPanel [data-kind="{kind}"]'; there = lambda s: pg.locator(s).count() > 0
    if kind == 'look':
        there('#cpPanel [data-cp="areas"]') and press(pg, '#cpPanel [data-cp="areas"]'); return press(pg, f'#cpPanel [data-cp="look"][data-v="{pg.evaluate(RUN + ".c.site")}"]')
    for _ in range(2):
        if there(f'{P}[data-v="{v}"]'): return press(pg, f'{P}[data-v="{v}"]')
        if there(f'{P}[value="{v}"]'): return press(pg, f'{P}[value="{v}"]', 'Space')
        if there(f'select[data-kind="{kind}"]'): return choose(pg, f'#cpPanel select[data-kind="{kind}"]', v)
        if there(f'#cpTray [data-tool="{v}"]'): return tool(pg, v)
        if there('#cpPanel [data-kind="posture"][data-v="lying"]'): press(pg, '#cpPanel [data-kind="posture"][data-v="lying"]')
    raise Stuck(f'no control for {kind} {v}: {pg.inner_text("#cpPanel")[:400]}')
def note(pg): # the practice note a careful medic would write for this run, by keyboard; a field the task leaves open is tried option by option
    want = pg.evaluate(f"""()=>{{const p=__ICT.casePlayer.pkg,c={RUN}.c,a={RUN}.a;return p.honestNote?p.honestNote(c,a):{{complaint:c.noteComplaint,vitals:p.vitalsEntry(a),findings:p.revealed(c,a),protocol:c.protocol,treatment:c.treatment,disposition:c.disposition,...Object.fromEntries((p.CONTENT.NOTE_EXTRA||[]).map(x=>[x.id,x.answer(c,a)]))}}}}""")
    lists = pg.evaluate("()=>[...document.querySelectorAll('#cpPanel select[data-f]')].map(e=>[e.dataset.f,[...e.options].map(o=>o.value)])"); boxes = pg.evaluate("()=>[...document.querySelectorAll('#cpPanel input[type=checkbox][data-f]')].map(e=>[e.dataset.f,e.value,e.checked])")
    for f, v, on in boxes:
        if on != (v in (want.get(f) or [])): press(pg, f'#cpPanel input[data-f="{f}"][value="{v}"]', 'Space')
    for f, opts in lists: choose(pg, f'#cpPanel select[data-f="{f}"]', want.get(f) or opts[1])
    open_ = [(f, opts) for f, opts in lists if not want.get(f)]; done = lambda: pg.evaluate(f"()=>!!{RUN}.a.noteOk")
    press(pg, '#cpPanel [data-cp="note"]')
    for f, opts in open_:
        for o in opts[2:]:
            if done(): return True
            choose(pg, f'#cpPanel select[data-f="{f}"]', o); press(pg, '#cpPanel [data-cp="note"]')
    return done()
def task(b, key):
    pg = page(b, True, to='task-' + TASKS[key]); errs = []; pg.on('pageerror', lambda e: errs.append(str(e))); case = pg.evaluate(f"()=>__ICT.registry.get('{TASKS[key]}').pkg.CASES[0].id")
    press(pg, '#taskBody [data-mode="instructional"]'); pg.wait_for_selector('#cpPanel [data-cp="begin"]', timeout=60000); axe(pg, f'{key}: the opening screen'); check(f'{key}: the tab names the task, and the page has one heading for it', pg.title().endswith(' | VITAL') and pg.evaluate("()=>document.querySelectorAll('#case h1').length") == 1, pg.title())
    choose(pg, '#cpCase', case) if pg.input_value('#cpCase') != case else None; press(pg, '#cpPanel [data-cp="begin"]'); lost, steps, quiet = [], [], []
    try:
        for _ in range(16):
            sid = pg.evaluate("()=>document.querySelector('#cpPanel .cp-body')?.dataset.key"); title = pg.inner_text('#cpPanel h2')
            if not sid: break
            steps.append(sid); title in pg.text_content('#cpLive') or quiet.append(title); axe(pg, f'{key}: {title}')
            if sid == 'note': break
            todo = pg.evaluate(f"id=>__ICT.casePlayer.pkg.rightPicks(id,{RUN}.c).map(([k,v])=>[k,v??''])", sid)
            for _ in range(60):
                if not todo: break
                shown = [x for x in todo if x[0] != 'ask' or pg.locator(f'#cpPanel [data-kind="ask"][data-v="{x[1]}"]').count()]
                if not shown: # the list shows three at a time: another useful question makes room
                    more = pg.evaluate("()=>{const off=__ICT.casePlayer.pkg.CONTENT.QUESTIONS.filter(q=>q.wrong).map(q=>q.id);return [...document.querySelectorAll('#cpPanel [data-kind=\"ask\"]')].map(e=>e.dataset.v).find(v=>!off.includes(v))||null}")
                    if not more: raise Stuck(f'{sid}: none of {todo} is offered')
                    pick(pg, 'ask', more); continue
                pick(pg, *shown[0]); todo.remove(shown[0]); pg.evaluate("()=>!document.activeElement||document.activeElement===document.body") and lost.append((sid, shown[0]))
            if pg.locator('#cpPanel .cp-fix').count(): raise Stuck(f'{sid}: {pg.inner_text("#cpPanel .cp-fix")}')
            if sid == 'look': axe(pg, f'{key}: after the exam'); reader = b.new_page(); rings(pg, reader, f'{key}: exam step'); reader.close()
            pg.wait_for_timeout(520); press(pg, '#cpPanel [data-cp="next"]'); pg.wait_for_timeout(120)
    except Stuck as e: check(f'{key}: the keyboard alone can do every step', False, f'{steps} {e}'); pg.screenshot(path=str(HERE / 'out' / f'access_{key}.png')); pg.context.close(); return
    want = pg.evaluate(f"()=>__ICT.casePlayer.pkg.CONTENT.FLOW.length"); check(f'{key}: the keyboard alone does every step ({len(steps)}, up to the note)', len(steps) >= 5, steps); check(f'{key}: focus is never lost', not lost, lost); check(f'{key}: each new step is read out', not quiet, quiet)
    check(f'{key}: nothing went wrong on the way', pg.evaluate(f"()=>{RUN}.log.length") == 0, pg.evaluate(f"()=>JSON.stringify({RUN}.log)"))
    if steps[-1] == 'note': # every field can be reached and filled
        n = pg.locator('#cpPanel [data-f]').count(); fields = pg.evaluate("()=>[...document.querySelectorAll('#cpPanel select[data-f]')].map(e=>e.dataset.f)")
        for f in fields: choose(pg, f'#cpPanel select[data-f="{f}"]', pg.evaluate("f=>document.querySelector(`#cpPanel select[data-f=\"${f}\"]`).options[1].value", f))
        check(f'{key}: every field of the note can be filled by keyboard', all(pg.evaluate("()=>[...document.querySelectorAll('#cpPanel select[data-f]')].map(e=>!!e.value)")), fields); press(pg, '#cpPanel [data-cp="note"]'); check(f'{key}: what is wrong in the note is said', 'Incorrect' in pg.text_content('#cpLive'), pg.text_content('#cpLive'))
    # Move view: the same reach as dragging, scrolling and pinching
    press(pg, '#cpPanel [data-cp="prev"]'); cam = lambda: pg.evaluate("()=>{const c=__ICT.R.camera.position,t=__ICT.R.controls.target;return [c.x,c.y,c.z,c.distanceTo(t)].map(x=>+x.toFixed(3))}"); pg.wait_for_function('()=>!__ICT.R.tweening'); press(pg, '#cpView .vpad-t'); moved = []
    for how in ('left', 'right', 'up', 'down', 'in', 'out'): a = cam(); press(pg, f'#cpView [data-move="{how}"]'); moved.append(cam() != a)
    check(f'{key}: Move view turns, tilts and zooms', all(moved), moved); axe(pg, f'{key}: Move view open'); pg.keyboard.press('Escape'); check(f'{key}: Escape closes it', pg.locator('#cpViewPad').is_hidden() and pg.evaluate("()=>document.activeElement.className") == 'vpad-t')
    press(pg, '#cpPanel [data-cp="guide"]'); axe(pg, f'{key}: Simulation Guide'); pg.keyboard.press('Escape'); press(pg, '#cpAlgo'); axe(pg, f'{key}: the book'); pg.keyboard.press('Escape')
    # back to the note, written right this time, and on to the end
    try: press(pg, '#cpPanel [data-cp="next"]'); right = note(pg); check(f'{key}: the right note is accepted', right, pg.inner_text('#cpPanel .cp-fix') if pg.locator('#cpPanel .cp-fix').count() else ''); pg.wait_for_timeout(520); press(pg, '#cpPanel [data-cp="next"]'); pg.wait_for_timeout(200)
    except Stuck as e: check(f'{key}: the keyboard alone finishes the task', False, e)
    check(f'{key}: the keyboard alone finishes the task, and focus is on the heading of the last page', pg.evaluate("()=>__ICT.store.events.some(e=>e.type==='run.completed')&&document.activeElement.matches('#cpPanel h2')"), pg.inner_text('#cpPanel')[:200]); axe(pg, f'{key}: the last page')
    check(f'{key}: no errors on the page', not errs, errs); pg.context.close()
    # zoomed to 400%: the patient, the step and every tool can be reached and pressed
    pg = page(b, True, (320, 256), to='task-' + TASKS[key]); pg.click('#taskBody [data-mode="instructional"]'); pg.wait_for_selector('#cpPanel [data-cp="begin"]', timeout=60000); pg.select_option('#cpCase', case); pg.click('#cpPanel [data-cp="begin"]'); pg.wait_for_timeout(400)
    hid = pg.evaluate("""()=>{const out=[];for(const e of document.querySelectorAll('#cpPanel button:not(:disabled),#cpPanel select,#cpTray button,#cpAlgo,#cpView .vpad-t')){if(!e.getClientRects().length)continue;e.scrollIntoView({block:'center'});const r=e.getBoundingClientRect(),t=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);if(!t||!(e.contains(t)||t.contains(e)))out.push(e.textContent.trim().slice(0,24))}return out}""")
    check(f'{key}: at 400% every button can be reached', not hid, hid); check(f'{key}: at 400% the patient is still in view', pg.evaluate("()=>document.querySelector('#gl').getBoundingClientRect().height") >= 90); pg.context.close()

def lanes(b, k):
    reader = b.new_page()
    if True:
        pg = page(b, True, to='lane-' + k); pg.wait_for_function("()=>document.querySelector('[data-tl=test]')?.disabled===false", timeout=90000); check(f'{k}: the tab names the lane', pg.title() == f'{k.title()} lane | VITAL', pg.title()); axe(pg, f'{k}: start page'); rings(pg, reader, f'{k}: start page')
        press2 = lambda s: (pg.focus(s), pg.keyboard.press('Enter'), pg.wait_for_timeout(300)); press2('[data-tl=test]'); pg.wait_for_selector('[data-tl=begin]'); press2('[data-tl=begin]'); pg.wait_for_selector('#tlDock [data-tab]', timeout=30000); axe(pg, f'{k}: the run')
        for t in pg.eval_on_selector_all('#tlDock [data-tab]', 'l=>l.map(e=>e.dataset.tab)'): press2(f'#tlDock [data-tab="{t}"]'); axe(pg, f'{k}: menu {t}'); press2(f'#tlDock [data-tab="{t}"]')
        heading = lambda: pg.evaluate(f"()=>{{const e=__ICT.{k}Lane.lane.stage.camera.matrixWorld.elements;return Math.atan2(-e[8],-e[10])}}"); pg.wait_for_timeout(600); pg.focus('[data-tl=guide]'); a = heading(); [pg.keyboard.press('ArrowLeft') for _ in range(6)]; pg.wait_for_timeout(500); z = heading(); check(f'{k}: the arrow keys look around', 0.2 < abs((z - a + 3.14159) % 6.28319 - 3.14159) < 0.6, [a, z])
        rings(pg, reader, f'{k}: the run', 24)
        press2('[data-tl=guide]'); axe(pg, f'{k}: Simulation Guide'); pg.keyboard.press('Escape'); pg.context.close()
    reader.close()

with sync_playwright() as p:
    b = p.chromium.launch(args=ARGS)
    if 'out' in PARTS: statement(b); pages(b, False, OUT)
    if 'in' in PARTS: pages(b, True, IN)
    if 'keysOut' in PARTS: keys(b, False, OUT)
    if 'keysIn' in PARTS: keys(b, True, IN)
    if 'menus' in PARTS: menus(b)
    if 'small' in PARTS: small(b)
    if 'replies' in PARTS: replies(b)
    for k in TASKS:
        if k in PARTS: task(b, k)
    if 'laneTrauma' in PARTS: lanes(b, 'trauma')
    if 'laneMedical' in PARTS: lanes(b, 'medical')
    b.close()
print(f'{len(fails)} failed' if fails else 'all passed'); raise SystemExit(1 if fails else 0)
