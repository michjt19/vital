# tabs_ui.py — VITAL open in two tabs, in the built page, against a fake account server (no real account, no network). Checks: a tab that was on
# the sign-in page when another tab signed in saves to the account like any other; nobody's records reach the next soldier's account on a shared
# computer; records made offline in two tabs are all kept. The rules themselves are in tabs_unit.mjs.
# Run from repo root after a build: python ict-sim-engine/tests/tabs_ui.py   (exit code = result)
import sys
from account_server import *

def second_tab(b):
    ctx, server = start(b); a = tab(ctx, '#login'); c = tab(ctx, '#login'); sign_in(a, 'one@example.com')
    check('signed in on one tab: the other opens with the soldier\'s name', shown(c, 'Soldier One'), c.evaluate("()=>[location.hash,__ICT.store.learner.name]"))
    u = c.evaluate(RECORD, 'in the second tab'); check('a run done in the second tab reaches the account', until(lambda: server.has('one@example.com', u)))
    check('Settings in the second tab says it is synced', until(lambda: c.evaluate("()=>document.querySelector('#syncStatus').textContent").startswith('Synced')), c.evaluate("()=>document.querySelector('#syncStatus').textContent"))
    check('the first tab has that run too', until(lambda: 'in the second tab' in a.evaluate(NOTES)), a.evaluate(NOTES)); ctx.close()

def shared_computer(b):
    ctx, server = start(b); a = tab(ctx, '#login'); sign_in(a, 'one@example.com'); u = a.evaluate(RECORD, 'soldier one'); until(lambda: server.has('one@example.com', u))
    c = tab(ctx, '#dashboard'); shown(c, 'Soldier One'); a.evaluate("()=>document.querySelector('[data-act=signout]').click()")
    a.wait_for_function("()=>!document.querySelector('#v-landing').hidden&&!localStorage.getItem('ictse.sync.v1')", timeout=15000); ready(a)
    gone = lambda: c.evaluate("()=>!!window.__ICT&&!document.querySelector('#v-landing').hidden&&!__ICT.store.events.length&&!__ICT.store.learner.name")
    check('signed out on one tab: the other forgets the soldier too', until(gone), c.evaluate("()=>[location.hash,window.__ICT?.store.learner.name]"))
    sign_in(a, 'two@example.com'); check('soldier two signs in: the other tab shows soldier two', shown(c, 'Soldier Two'), c.evaluate("()=>[location.hash,__ICT.store.learner.name]"))
    check('and none of soldier one\'s runs', c.evaluate(NOTES) == [], c.evaluate(NOTES))
    v = c.evaluate(RECORD, 'soldier two'); check('soldier two\'s run in the other tab reaches soldier two\'s account', until(lambda: server.has('two@example.com', v)))
    c.reload(); ready(c); shown(c, 'Soldier Two'); c.wait_for_timeout(1500)
    check('soldier one\'s run is never sent to soldier two\'s account', not server.has('two@example.com', u)); ctx.close()

def offline(b):
    ctx, server = start(b); a = tab(ctx, '#login'); sign_in(a, 'one@example.com'); c = tab(ctx, '#dashboard'); shown(c, 'Soldier One')
    ctx.set_offline(True); v = c.evaluate(RECORD, 'offline in tab two'); u = a.evaluate(RECORD, 'offline in tab one'); c.close(); pages.remove(c); ctx.set_offline(False)
    check('back online: both tabs\' offline runs reach the account', until(lambda: server.has('one@example.com', u) and server.has('one@example.com', v)), (server.has('one@example.com', u), server.has('one@example.com', v)))
    a.reload(); ready(a); check('and both are on the device', a.evaluate(NOTES) == ['offline in tab one', 'offline in tab two'], a.evaluate(NOTES)); ctx.close()

# Soldier one's sign-in ran out without a sign-out, so the device still holds their record when soldier two signs in: sync is paused until "Start fresh".
def start_fresh(b):
    ctx, server = start(b); a = tab(ctx, '#login'); sign_in(a, 'one@example.com'); u = a.evaluate(RECORD, 'soldier one'); until(lambda: server.has('one@example.com', u))
    a.evaluate("(k)=>localStorage.removeItem(k)", f'sb-{REF}-auth-token'); a.goto('about:blank'); a.goto(URL + '#login'); ready(a)
    a.fill('#authEmail', 'two@example.com'); a.fill('#authPassword', 'made-up-value-9'); a.click('#authSubmit'); a.wait_for_function("()=>!document.querySelector('#shell').hidden")
    c = tab(ctx, '#settings'); paused = lambda pg: pg.evaluate("()=>document.querySelector('#syncStatus').textContent").startswith('Cloud sync paused')
    check('someone else\'s record on the device: sync is paused in both tabs', until(lambda: paused(a) and paused(c)))
    a.evaluate("()=>{document.querySelector('[data-act=reset]').click();document.querySelector('#resetYes').click()}")
    check('Start fresh on one tab: both show soldier two', shown(a, 'Soldier Two') and shown(c, 'Soldier Two'), c.evaluate("()=>__ICT.store.learner.name"))
    v = c.evaluate(RECORD, 'soldier two'); check('a run in the other tab reaches soldier two\'s account', until(lambda: server.has('two@example.com', v)))
    check('and soldier one\'s run does not', not server.has('two@example.com', u) and a.evaluate(NOTES) == ['soldier two'], a.evaluate(NOTES)); ctx.close()

with sync_playwright() as p:
    b = p.chromium.launch(args=CHROME)
    for part in (second_tab, shared_computer, offline, start_fresh):
        if len(sys.argv) < 2 or sys.argv[1] == part.__name__: pages.clear(); part(b)
    b.close()
print(f'{len(fails)} failure(s)'); sys.exit(1 if fails else 0)
