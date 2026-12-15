"""eng_tol_override.py — VITAL-02 regression: an instructor tolerance override applies only to the current run.
It must never change the package's tolerances (a later run would otherwise grade with loosened values and still
be GO-eligible), and it must be impossible while no run is active."""
import sys
import os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from eng_common import *
from playwright.sync_api import sync_playwright
errs=[]; fails=[]
def check(name, cond):
    print(('ok   ' if cond else 'FAIL ')+name); (None if cond else fails.append(name))
with sync_playwright() as p:
    b=p.chromium.launch(args=ARGS); pg=b.new_page(viewport={'width':1280,'height':800}); skip_onb(pg,'dark'); login_stub(pg)
    pg.on('pageerror', lambda e: errs.append('PE '+str(e)))
    pg.goto(URL+'#ict-skill-tourniquet'); pg.wait_for_timeout(2500)
    key=pg.evaluate("()=>Object.keys(__ICT.pkg.MODES.evaluation.tol)[0]")
    base=pg.evaluate("k=>__ICT.pkg.MODES.evaluation.tol[k]", key)

    # 1) No active run: the debug inputs are disabled and a forced change does nothing.
    pg.evaluate("()=>document.querySelector('#dbgBtn').click()"); pg.wait_for_timeout(200)
    check('inputs disabled with no run', pg.evaluate("()=>[...document.querySelectorAll('#dbgTol input')].every(i=>i.disabled)"))
    pg.evaluate("k=>{const i=document.querySelector(`#dbgTol input[data-k='${k}']`);i.disabled=false;i.value='999';i.dispatchEvent(new Event('change',{bubbles:true}))}", key)
    check('package tol unchanged with no run', pg.evaluate("k=>__ICT.pkg.MODES.evaluation.tol[k]", key)==base)

    # 2) During a run: the change applies to this run only and counts as an override.
    pg.evaluate("()=>__ICT.runner.startSim('evaluation')"); pg.wait_for_timeout(500)
    pg.evaluate("k=>{const i=document.querySelector(`#dbgTol input[data-k='${k}']`);i.value='999';i.dispatchEvent(new Event('change',{bubbles:true}))}", key)
    r=pg.evaluate("k=>({run:__ICT.S.tol[k], ov:__ICT.S.overrides, pkg:__ICT.pkg.MODES.evaluation.tol[k], T:__ICT.runner && __ICT.S.tol[k]})", key)
    check('run copy changed', r['run']==999)
    check('override counted', r['ov']>=1)
    check('package tol unchanged during run', r['pkg']==base)

    # 3) Next run starts from the package values with zero overrides.
    pg.evaluate("()=>__ICT.runner.startSim('evaluation')"); pg.wait_for_timeout(500)
    r=pg.evaluate("k=>({run:__ICT.S.tol[k], ov:__ICT.S.overrides})", key)
    check('next run uses package value', r['run']==base)
    check('next run has no overrides', r['ov']==0)
    b.close()
print('ERRORS', errs)
if errs or fails: sys.exit(1)
