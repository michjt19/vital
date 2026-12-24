import sys, math
import os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from eng_common import *
from playwright.sync_api import sync_playwright
errs=[]
def off(pt,dx,dy): return (pt[0]+dx, pt[1]+dy)
def add(a,b): return [a[0]+b[0],a[1]+b[1],a[2]+b[2]]
def scl(a,k): return [a[0]*k,a[1]*k,a[2]*k]
with sync_playwright() as p:
    b=p.chromium.launch(args=ARGS); pg=b.new_page(viewport={'width':1280,'height':800}); skip_onb(pg,'dark'); login_stub(pg)
    pg.on('pageerror', lambda e: errs.append('PE '+str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type=='error' else None)
    # ---- TQ (evaluation) ----
    pg.goto(URL+'#ict-skill-tourniquet'); pg.wait_for_timeout(2500); pg.click('#iStart'); pg.wait_for_timeout(500); wt(pg)
    tool(pg,'gloves',lambda: off(ctr(pg,'.zone[data-zone=hands]'),20,-14)); at(pg,'TQ S1 24px off','S2')
    wt(pg); wp=pg.evaluate("()=>__ICT.A.woundPos"); x,y=proj(pg,wp); pg.mouse.click(x+38,y-22); pg.wait_for_timeout(400); at(pg,'TQ S2 tap 44px off','S3')
    tx=wp[0]-4.3*0.0254; ty=pg.evaluate("x=>__ICT.A.axisY(x)+__ICT.A.ryAt(x)",tx); tz=pg.evaluate("x=>__ICT.A.zcAt(x)",tx)
    tool(pg,'tq',lambda: off(proj(pg,[tx,ty,tz]),0,-30)); at(pg,'TQ S3 at 4.3in, 30px off','S4'); d=pg.evaluate("()=>(__ICT.A.woundX-__ICT.S.tqX)/0.0254"); ok('TQ S3: seated 2.5 in above the wound', abs(d-2.5)<0.01, d)
    wt(pg); t=H(pg,'tail'); drag(pg,proj(pg,t),proj(pg,[t[0],t[1],t[2]+0.07]),18); pg.wait_for_timeout(400); at(pg,'TQ S4 short pull','S5'); ok('TQ S4: tension set to 0.92', abs(pg.evaluate("()=>__ICT.S.tension")-0.92)<1e-6)
    # ---- IO 081-000-0238 (practice of HU3 clean + HU6 driver placement, right humerus) ----
    pg.goto(URL+'#about'); pg.wait_for_timeout(500); pg.goto(URL+'#ict-io-0238'); pg.wait_for_timeout(2500)
    pg.evaluate("()=>{const ix=(id)=>__ICT.pkg.STEPS.findIndex(s=>s.id===id);__ICT.runner.startSim('evaluation',[ix('HU3'),ix('HU6')])}"); wt(pg)
    site=pg.evaluate("()=>__ICT.A.siteGeom('R_HU',__ICT.S.pose).pos")
    tool(pg,'alcohol',lambda: off(proj(pg,site),48,20)); at(pg,'IO HU3 52px off','HU6')
    tool(pg,'driver',lambda: off(proj(pg,site),-40,30)); at(pg,'IO HU6 50px off','HU6'); ok('IO HU6: needle seated on the site', pg.evaluate("s=>{const p=__ICT.S.seatPos;return !!p&&Math.hypot(p[0]-s[0],p[1]-s[1],p[2]-s[2])<1e-6}",site))
    # ---- ND (evaluation, fast-forward to S4) ----
    pg.goto(URL+'#about'); pg.wait_for_timeout(500); pg.goto(URL+'#ict-skill-ncd'); pg.wait_for_timeout(2500)
    pg.evaluate("()=>__ICT.runner.startSim('evaluation',[3,4,5])"); wt(pg)
    lat=pg.evaluate("()=>__ICT.A.AN.sites.lat")
    tool(pg,'alcohol',lambda: off(proj(pg,lat['pos']),42,-36)); at(pg,'ND S4 55px off','S5'); ok('ND S4: lateral site taken', pg.evaluate("()=>__ICT.S.site")=='lat')
    tool(pg,'n14',lambda: off(proj(pg,lat['pos']),-45,25)); at(pg,'ND S5 51px off','S6')
    wt(pg); seat=pg.evaluate("()=>__ICT.S.seatPos"); top=H(pg,'needleTop')
    n=lat['normal']; tilt=add(scl(n,math.cos(math.radians(18))),scl([1,0,0],math.sin(math.radians(18))))
    drag(pg,proj(pg,top),proj(pg,add(seat,scl(tilt,0.12))),24); pg.wait_for_timeout(300)
    at(pg,'ND S6 about 18 degrees off','S6'); ok('ND S6: snapped to perpendicular', pg.evaluate("()=>__ICT.pkg.debugState({S:__ICT.S}).perpErr")==0)
    b.close()
finish(errs)
