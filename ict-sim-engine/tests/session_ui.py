# session_ui.py — what the open page does when the account changes under it, in the built page against a pretend account server (account_server.py).
#   home      signing in on a clean device: Home shows the record as soon as it has downloaded
#   open      a record made on another device shows on whichever page is open: Tasks, a task, My training, Practice lanes
#   kept      that redraw leaves the soldier's place alone: the button they are on, the search box, a half-filled form, an open list, a run
#   task, trauma, medical   the sign-in ends during a run: the run closes, the start page can be used, and signing in again works
#   wiped     another tab signs out during a run: nothing of the soldier is written back to the device
#   down      the sign-in server is down when VITAL opens: the start page comes up in a few seconds and says so, and the page asked for opens by itself later
# Run from repo root after a build: python ict-sim-engine/tests/session_ui.py [part ...]   (exit code = result)
import json, sys, time
sys.stdout.reconfigure(encoding='utf-8')
from account_server import *

ONE = 'one@example.com'; NOW = int(time.time() * 1000)
def missed(uuid, ict='derm-0125', ago=3600000): # a test failed on another device
    return {'payload': {'id': 9, 'uuid': uuid, 'type': 'run.completed', 'ts': NOW - ago, 'ict': ict, 'mode': 'evaluation', 'go': False, 'time': 240, 'errors': 2, 'errorLog': [{'step': 'P1', 'code': c, 'critical': True} for c in ('DERM_PROTOCOL', 'DERM_RTD')],
            'measures': {'M1': 'NO-GO', 'M2': 'GO', 'M3': 'NO-GO', 'M4': 'GO'}, 'info': {'case': 'A'}}, 'created_at': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime(NOW / 1000 - ago / 1000))}
def lane(session, ago): return [{'payload': {'uuid': f'{session}-{t}', 'type': t, 'ts': NOW - ago + i, 'session': session, 'lane': 'trauma-01', 'kind': 'trauma', 'v': 1, 'title': 'Trauma lane', 'order': ['lane'], **({'go': False, 'time': 600, 'errors': 3} if i else {})}, 'created_at': '2026-12-20T00:00:00Z'} for i, t in enumerate(('lane.started', 'lane.completed'))]
def arrives(pg, server, *rows): # it reached the account; this device asks the account again, as it does on reconnecting or coming back into view
    n = pg.evaluate('()=>__ICT.store.events.length'); server.rows[ID[ONE]].extend(rows); pg.evaluate("()=>window.dispatchEvent(new Event('online'))"); pg.wait_for_function('(n)=>__ICT.store.events.length>n', arg=n, timeout=8000); pg.wait_for_timeout(300)
text = lambda pg, sel: ' '.join(pg.inner_text(sel).split())
def go(pg, at, sel): pg.evaluate('(h)=>{location.hash=h}', at); pg.wait_for_selector(sel)
def signed_in(b): ctx, server = start(b); pg = tab(ctx, '#login'); sign_in(pg, ONE); pg.errs = []; pg.on('pageerror', lambda e: pg.errs.append(str(e))); return ctx, server, pg

def home(b):
    ctx, server = start(b); server.rows[ID[ONE]].append(missed('there-1')); pg = tab(ctx, '#login'); sign_in(pg, ONE); pg.wait_for_function('()=>__ICT.store.events.length>1', timeout=8000); pg.wait_for_timeout(300)
    check('signing in: Home shows the NO-GO already in the account', 'NO-GO' in text(pg, '#dNext') and 'Practice what you missed' in text(pg, '#dNext'), text(pg, '#dNext'))
    check('and lists it under Recent activity', 'No training yet' not in text(pg, '#dAct') and 'NO-GO' in text(pg, '#dAct'), text(pg, '#dAct'))
    c = tab(ctx, '#dashboard'); shown(c, 'Soldier One'); pg.evaluate(RECORD, 'here'); c.wait_for_timeout(600)
    check('a pass in one tab shows on Home in the other', c.locator('#dAct .hacts li').count() == 2, text(c, '#dAct')); ctx.close()

def open_(b):
    ctx, server, pg = signed_in(b)
    go(pg, '#catalog', '#catList .tcard'); arrives(pg, server, missed('a')); check('Tasks shows it', text(pg, '#catList').count('NO-GO') == 1, text(pg, '#catList')[:200])
    go(pg, '#records', '#recTable td'); arrives(pg, server, missed('b', 'gi-0239')); check('My training shows it', text(pg, '#recTable').count('NO-GO') == 2 and pg.locator('#recAct li').count() == 2, text(pg, '#recTable')[:300])
    go(pg, '#lanes', '#lnPick'); arrives(pg, server, *lane('s1', 7200000)); check('Practice lanes shows it', 'Practice NO-GO' in text(pg, '#lnHist'), text(pg, '#lnHist')); ctx.close()
    ctx, server, pg = signed_in(b); go(pg, '#task-derm-0125', '#taskBody .launch'); arrives(pg, server, missed('d')); check("a task's own page offers Practice what you missed", 'Practice what you missed' in text(pg, '#taskBody .launch'), text(pg, '#taskBody .launch'))
    check('no page errors', not pg.errs, pg.errs); ctx.close()

def kept(b):
    ctx, server, pg = signed_in(b); at = "()=>{const a=document.activeElement;return a.id||a.getAttribute('href')||a.dataset.mode||a.dataset.cattab||a.localName}"
    # Home puts a different task on top each day (home.js, homeOrder), so take a card that is in the list today. Not derm-0125: the record that arrives moves it to the top.
    pg.wait_for_selector('#dMore li a'); card = next(h for h in pg.locator('#dMore li a').evaluate_all("e=>e.map(a=>a.getAttribute('href'))") if h != '#task-derm-0125')
    pg.focus(f'#dMore a[href="{card}"]'); arrives(pg, server, missed('a')); check('Home: the keyboard stays on the same card', pg.evaluate(at) == card, (card, pg.evaluate(at)))
    go(pg, '#catalog', '#catList .tcard'); pg.click('#catTabs [data-cattab="work"]'); pg.fill('#topSearch', 'dent'); pg.focus('#topSearch'); arrives(pg, server, missed('b', 'gyn-0165'))
    check('Tasks: still typing in the search box, same search', pg.evaluate(at) == 'topSearch' and pg.input_value('#topSearch') == 'dent' and pg.locator('#catList .tcard').count() == 1, (pg.evaluate(at), pg.locator('#catList .tcard').count()))
    go(pg, '#task-tele-0167', '#taskBody .launch'); pg.focus('#taskBody [data-mode="evaluation"]'); arrives(pg, server, missed('c', 'gyn-0165', 60000)); check("a task's page: the keyboard stays on the button", pg.evaluate(at) == 'evaluation', pg.evaluate(at))
    go(pg, '#records', '#recTable td'); pg.select_option('#vIct', 'gi-0239'); pg.fill('#vNote', 'half typed'); pg.focus('#vNote'); y = pg.evaluate("()=>{const m=document.querySelector('#shellMain');m.scrollTop=300;return m.scrollTop}"); arrives(pg, server, missed('e', 'dental-0168'))
    check('My training: a half-filled date form is left alone', pg.evaluate(at) == 'vNote' and pg.input_value('#vNote') == 'half typed' and pg.input_value('#vIct') == 'gi-0239', (pg.evaluate(at), pg.input_value('#vNote')))
    check('and the page does not jump', y > 0 and pg.evaluate("()=>document.querySelector('#shellMain').scrollTop") == y, (y, pg.evaluate("()=>document.querySelector('#shellMain').scrollTop")))
    go(pg, '#settings', '#sName'); pg.fill('#sUnit', 'New unit'); arrives(pg, server, missed('f', 'dental-0168', 50000)); check('Settings: a half-typed profile is left alone', pg.input_value('#sUnit') == 'New unit', pg.input_value('#sUnit'))
    arrives(pg, server, *lane('s1', 9000000), *lane('s2', 8000000), *lane('s3', 7000000), *lane('s4', 6000000)); go(pg, '#lanes', '#lnHist [data-ln-all]'); pg.click('#lnHist [data-ln-all]'); arrives(pg, server, *lane('s5', 5000000)); check('Practice lanes: an opened list stays open', pg.locator('#lnHist li').count() == 5, pg.locator('#lnHist li').count())
    go(pg, '#task-derm-0125', '#taskBody .launch'); pg.click('#taskBody [data-mode="evaluation"]'); pg.click('#cpPanel [data-cp="begin"]', timeout=60000); pg.wait_for_selector('#cpTray [data-tool]'); arrives(pg, server, missed('g', 'gi-0239', 40000))
    check('a run that is open goes on', pg.evaluate('()=>!!__ICT.casePlayer.run&&!document.querySelector("#cpTray").hidden')); check('no page errors', not pg.errs, pg.errs); ctx.close()

def begin(pg, what):
    if what == 'task': go(pg, '#task-derm-0125', '#taskBody .launch'); pg.click('#taskBody [data-mode="evaluation"]'); pg.click('#cpPanel [data-cp="begin"]', timeout=60000); pg.wait_for_selector('#cpTray [data-tool]'); return
    pg.evaluate('(h)=>{location.hash=h}', '#lane-' + what); pg.wait_for_function("()=>document.querySelector('[data-tl=test]')?.disabled===false", timeout=60000); pg.click('[data-tl=test]'); pg.click('[data-tl=begin]'); pg.wait_for_selector('#tlDock [data-tab]')
RUNNING = '()=>!!(__ICT.casePlayer.active||__ICT.traumaLane.active||__ICT.medicalLane.active)'
def ends(what):
    def part(b):
        ctx, server, pg = signed_in(b); begin(pg, what); n = pg.evaluate('()=>__ICT.store.events.length'); server.ended = True
        pg.evaluate("(k)=>{const s=JSON.parse(localStorage[k]);s.expires_at=Math.floor(Date.now()/1000)-10;s.expires_in=0;localStorage[k]=JSON.stringify(s);window.dispatchEvent(new Event('online'))}", f'sb-{REF}-auth-token')
        pg.wait_for_function("()=>location.hash==='#landing'", timeout=20000); pg.wait_for_timeout(500)
        check(f'{what}: the sign-in ended, so the run closed', not pg.evaluate(RUNNING) and pg.locator('#lane').count() == 0)
        check(f'{what}: the page says why', pg.locator('#toast').is_visible() and 'sign-in ended' in text(pg, '#toast'), pg.locator('#toast').inner_text() if pg.locator('#toast').is_visible() else 'nothing')
        check(f'{what}: the soldier\'s record is still on the device', pg.evaluate('()=>JSON.parse(localStorage["ictse.events.v1"]).events.length') >= n)
        server.ended = False
        try: pg.click('#authToLogin', timeout=4000); pg.fill('#authEmail', ONE); pg.fill('#authPassword', 'made-up-value-9'); pg.click('#authSubmit'); back = shown(pg, 'Soldier One')
        except Exception as e: back = str(e).split('\n')[0]
        check(f'{what}: the start page works and signing in again opens Home', back is True and pg.evaluate('()=>location.hash') == '#dashboard', back)
        if back is True: begin(pg, what); check(f'{what}: a new run can be started', pg.evaluate(RUNNING))
        check(f'{what}: no page errors', not pg.errs, pg.errs); ctx.close()
    part.__name__ = what; return part

def wiped(b):
    ctx, server, pg = signed_in(b); begin(pg, 'task'); c = tab(ctx, '#dashboard'); shown(c, 'Soldier One'); c.evaluate("()=>document.querySelector('[data-act=signout]').click()")
    c.wait_for_function("()=>!document.querySelector('#v-landing').hidden&&!localStorage.getItem('ictse.sync.v1')", timeout=15000); ready(c); c.wait_for_timeout(1500); ready(pg)
    left = c.evaluate("()=>{try{return JSON.parse(localStorage['ictse.events.v1']||'{}').events||[]}catch{return 'unreadable'}}"); check('another tab signed out during a run: no record is left on the device', left == [], left)
    check('and this tab is on the start page with nothing of the soldier', pg.evaluate("()=>!document.querySelector('#v-landing').hidden&&!__ICT.store.learner.name&&!__ICT.casePlayer.active")); ctx.close()

def down(b):
    note = lambda pg: text(pg, '#landingWait') if pg.locator('#landingWait').count() and pg.locator('#landingWait').is_visible() else ''
    def reopened(how): # the soldier comes back later, when the saved sign-in has run out and the server is in trouble
        ctx, server, pg = signed_in(b); pg.evaluate("(k)=>{const s=JSON.parse(localStorage[k]);s.expires_at=Math.floor(Date.now()/1000)-10;s.expires_in=0;localStorage[k]=JSON.stringify(s)}", f'sb-{REF}-auth-token')
        pg.goto('about:blank'); setattr(server, how, True); t = time.time(); pg.goto(URL + '#task-derm-0125'); ready(pg); return ctx, server, pg, time.time() - t
    ctx, server, pg, took = reopened('mute'); check('sign-in server gives no answer: VITAL still opens within 12 seconds', took < 12, f'{took:.1f} s')
    check('and the start page says why', pg.locator('#v-landing').is_visible() and "can't reach the sign-in server" in note(pg), note(pg) or 'nothing'); check('no page errors', not pg.errs, pg.errs); ctx.close()
    ctx, server, pg, took = reopened('down'); check('sign-in server is down: VITAL still opens within 12 seconds', took < 12, f'{took:.1f} s'); check('and says so', "can't reach the sign-in server" in note(pg), note(pg) or 'nothing')
    check('the soldier is still signed in on this device', pg.evaluate("(k)=>!!localStorage.getItem(k)&&JSON.parse(localStorage['ictse.events.v1']).events.length>0", f'sb-{REF}-auth-token')); server.down = False
    try: pg.wait_for_function("()=>location.hash==='#task-derm-0125'&&!document.querySelector('#v-task').hidden", timeout=30000); back = shown(pg, 'Soldier One')
    except Exception: back = pg.evaluate('()=>location.hash')
    check('when the server answers, the page they asked for opens by itself', back is True, back); check('no page errors', not pg.errs, pg.errs); ctx.close()
    ctx, server, pg, took = reopened('down'); server.ended = True; server.down = False # it answers after all, and the sign-in is over
    try: pg.wait_for_function("(k)=>!localStorage.getItem(k)", arg=f'sb-{REF}-auth-token', timeout=30000); pg.wait_for_timeout(300)
    except Exception: pass
    check('if the server then ends the sign-in, the start page no longer says they are signed in', pg.locator('#v-landing').is_visible() and not note(pg), note(pg)); ctx.close()

PARTS = {'home': home, 'open': open_, 'kept': kept, 'task': ends('task'), 'trauma': ends('trauma'), 'medical': ends('medical'), 'wiped': wiped, 'down': down}
with sync_playwright() as p:
    b = p.chromium.launch(args=CHROME)
    for name in sys.argv[1:] or PARTS: pages.clear(); PARTS[name](b)
    b.close()
print(f'{len(fails)} failure(s)'); sys.exit(1 if fails else 0)
