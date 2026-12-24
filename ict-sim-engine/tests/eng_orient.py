import sys, math
import os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from eng_common import *
from playwright.sync_api import sync_playwright
VW,VH=(int(sys.argv[1]),int(sys.argv[2])) if len(sys.argv)>2 else (1280,800)
OUT=OUT_DIR+'eor_'+(sys.argv[3] if len(sys.argv)>3 else 'desk')
errs=[]
with sync_playwright() as p:
    b=p.chromium.launch(args=ARGS); pg=b.new_page(viewport={'width':VW,'height':VH})
    skip_onb(pg); login_stub(pg); pg.on('console', lambda m: errs.append(m.text) if m.type=='error' else None); pg.on('pageerror', lambda e: errs.append('PAGEERROR '+str(e)))
    # D4: the orientation launches only from the end of the first-run tour (tour_ui.py covers that path). Here the
    # orientation package itself is opened directly through the test hook to exercise its own (decoupled) scene.
    pg.goto(URL+'#dashboard'); pg.wait_for_timeout(2500)
    pg.evaluate("()=>__ICT.runner.open(__ICT.orient,{mode:'instructional'})"); pg.wait_for_timeout(2000); pg.click('#iStart'); pg.wait_for_timeout(600); wt(pg)
    # O1 orbit: drag on empty floor near the right edge
    x0,y0=VW*0.9,VH*0.25; pg.mouse.move(x0,y0); pg.mouse.down()
    for i in range(1,31): pg.mouse.move(x0-i*14,y0+i*1.0); pg.wait_for_timeout(16)
    pg.mouse.up(); pg.wait_for_timeout(500); at(pg,'O1 look around','O2')
    pg.screenshot(path=OUT+'_1orbit.png')
    # O2 zoom
    pg.mouse.move(VW*0.6,VH*0.45)
    for i in range(14): pg.mouse.wheel(0,-200); pg.wait_for_timeout(60)
    pg.wait_for_timeout(600); at(pg,'O2 zoom','O3')
    tool(pg,'gloves',lambda: ctr(pg,'.zone[data-zone=hands]')); at(pg,'O3 gloves','O4')
    wt(pg); wp=pg.evaluate("()=>__ICT.A.woundPos"); x,y=proj(pg,wp); pg.mouse.click(x,y); pg.wait_for_timeout(400); at(pg,'O4 tap the wound','O5')
    wt(pg); c=ctr(pg,'#holdBtn'); pg.mouse.move(*c); pg.mouse.down(); pg.wait_for_timeout(800); pg.screenshot(path=OUT+'_5hold.png'); pg.wait_for_function('()=>__ICT.S.pressT>=2.05', timeout=30000); pg.mouse.up(); pg.wait_for_timeout(400); at(pg,'O5 hold pressure','O6')
    tx=wp[0]-2.5*0.0254; ty=pg.evaluate("x=>__ICT.A.axisY(x)+__ICT.A.ryAt(x)",tx); tz=pg.evaluate("x=>__ICT.A.zcAt(x)",tx)
    tool(pg,'tq',lambda: proj(pg,[tx,ty,tz])); at(pg,'O6 tourniquet on','O7')
    wt(pg); t=H(pg,'tail'); drag(pg,proj(pg,t),proj(pg,[t[0],t[1],t[2]+0.13]),24); pg.wait_for_timeout(400); at(pg,'O7 slack out','O8')
    def rotate_to(fn):
        wt(pg); c=H(pg,'rodCenter'); tips=H(pg,'rod'); L=math.hypot(tips[0][0]-c[0], tips[0][2]-c[2]); ang=pg.evaluate("()=>__ICT.S.rodAngle"); target=fn()
        x0,y0=proj(pg,tips[0]); off=0 if pg.evaluate("([x,y])=>document.elementFromPoint(x,y)===__ICT.R.canvas",[x0,y0]) else math.pi
        n=int(abs(target-ang)/0.15)+2; pts=[proj(pg,[c[0]+math.sin(off+ang+(target-ang)*i/n)*L, c[1], c[2]+math.cos(off+ang+(target-ang)*i/n)*L]) for i in range(n+1)]
        drag_path(pg,pts); pg.wait_for_timeout(400)
    rotate_to(lambda: (pg.evaluate("()=>__ICT.A.tBleed(__ICT.S)")+0.08)*2*math.pi); at(pg,'O8 twist','O9'); pg.screenshot(path=OUT+'_8rod.png')
    wt(pg); s2=H(pg,'strap'); drag(pg, proj(pg,s2[1]), proj(pg,H(pg,'strapTarget')), 20); pg.wait_for_timeout(400); ok('O9 strap: finished, 0 errors', (lambda s: s['err']==0 and not s['run'] and not s['failed'])(st(pg)), st(pg))
    pg.wait_for_selector('#s-done:not([hidden])', timeout=20000); ok('done screen', "You're ready to train" in pg.inner_text('#doneBody h1'), pg.inner_text('#doneBody h1')); pg.screenshot(path=OUT+'_9done.png')
    pg.click('#doneBody [data-d=dash]'); pg.wait_for_timeout(2500); ok('Home: no orientation card', pg.locator('#dOrient').count()==0); ok('Home: the orientation is not listed as training', 'No training yet' in pg.inner_text('#dAct'), pg.inner_text('#dAct')[:200])
    pg.screenshot(path=OUT+'_home.png')
    b.close()
finish(errs)
