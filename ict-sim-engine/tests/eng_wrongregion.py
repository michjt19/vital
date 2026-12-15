import sys
import os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from eng_common import *
from playwright.sync_api import sync_playwright
errs=[]
with sync_playwright() as p:
    b=p.chromium.launch(args=ARGS); pg=b.new_page(viewport={'width':1280,'height':800}); skip_onb(pg,'dark'); login_stub(pg); pg.goto(URL+'#dashboard'); pg.wait_for_timeout(2000)
    pg.on('pageerror', lambda e: errs.append('PE '+str(e)))
    def tq_at(label, ptfn):
        pg.evaluate("()=>{location.hash='#about'}"); pg.wait_for_timeout(500); pg.evaluate("()=>{location.hash='#ict-skill-tourniquet'}"); pg.wait_for_timeout(2000)
        pg.evaluate("()=>__ICT.runner.startSim('evaluation',[2])"); wt(pg)
        tool(pg,'tq',lambda: proj(pg,ptfn())); print(label, pg.evaluate("()=>({err:__ICT.S.totalErrors, last:(__ICT.S.errorLog||[]).slice(-1)[0]?.code, placed:__ICT.S.tqPlaced})"))
    leg=lambda x: [x, pg.evaluate("x=>__ICT.A.axisY(x)+__ICT.A.ryAt(x)",x), pg.evaluate("x=>__ICT.A.zcAt(x)",x)]
    wx=lambda: pg.evaluate("()=>__ICT.A.woundX")
    tq_at('below wound (distal)', lambda: leg(wx()+0.06))
    tq_at('over the knee', lambda: leg(pg.evaluate("()=>__ICT.A.AN.knee.x")))
    tq_at('on the wound', lambda: leg(wx()-0.005))
    # left thigh sits under the HUD in the S3 camera, so resolve + validate directly (same code path the runner uses)
    pg.evaluate("()=>__ICT.runner.startSim('evaluation',[2])"); wt(pg)
    q=pg.evaluate("x=>[x,__ICT.A.axisY(x)+__ICT.A.ryAt(x),__ICT.A.zcAt(x)-0.16]", wx()-0.065); x,y=proj(pg,q)
    print('left leg (unit)', pg.evaluate("([x,y])=>{const T=__ICT.pkg.MODES.evaluation.tol;const ev=__ICT.scene.resolveDrop({S:__ICT.S,T},x,y);return __ICT.pkg.STEPS[2].onDrop(ev,__ICT.S,T,__ICT.A)}",[x,y]))
    b.close()
print('ERRORS', errs)
