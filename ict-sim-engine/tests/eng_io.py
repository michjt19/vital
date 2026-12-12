import sys, math
import os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from eng_common import *
from playwright.sync_api import sync_playwright
VW,VH=(int(sys.argv[1]),int(sys.argv[2])) if len(sys.argv)>2 else (960,600)
OUT=OUT_DIR+'engio_'+(sys.argv[3] if len(sys.argv)>3 else 'desk')
errs=[]
with sync_playwright() as p:
    b=p.chromium.launch(args=ARGS); pg=b.new_page(viewport={'width':VW,'height':VH})
    skip_onb(pg,'light'); login_stub(pg); pg.on('console', lambda m: errs.append(m.text) if m.type=='error' else None); pg.on('pageerror', lambda e: errs.append('PAGEERROR '+str(e)))
    pg.goto(URL+'#ict-io-0237'); pg.wait_for_timeout(3000); pg.screenshot(path=OUT+'_0intro.png')
    pg.click('#iStart'); pg.wait_for_timeout(800)
    tool(pg,'gloves',lambda: ctr(pg,'.zone[data-zone=hands]')); tool(pg,'eyepro',lambda: ctr(pg,'.zone[data-zone=eyes]')); print('S1',st(pg))
    wt(pg); pts=[proj(pg,pg.evaluate("p=>__ICT.A.handPos(p)",i/20)) for i in range(21)]; drag_path(pg,pts); pg.wait_for_timeout(300); print('S2',st(pg))
    tool(pg,'alcohol',lambda: proj(pg,pg.evaluate("()=>__ICT.A.sitePos()"))); print('S3',st(pg))
    tool(pg,'drv45',lambda: proj(pg,pg.evaluate("()=>__ICT.A.sitePos()"))); print('S4',st(pg))
    wt(pg); seat=pg.evaluate("()=>__ICT.S.seatPos"); tgt=pg.evaluate("s=>{const A=__ICT.A;return A.add(s,A.scl(A.TARGET_DIR,-0.13))}",seat)
    drag(pg,proj(pg,H(pg,'driverTop')),proj(pg,tgt),20); pg.wait_for_timeout(300); print('S5',st(pg), pg.evaluate("()=>__ICT.A.aimErrDeg(__ICT.S.aimDir)"))
    wt(pg); c=ctr(pg,'#holdBtn'); pg.mouse.move(*c); pg.mouse.down()
    for i in range(400):
        d=pg.evaluate("()=>[__ICT.S.depthMm,__ICT.S.cortexMm]")
        if d[0]>=d[1]+1.0: break
        pg.wait_for_timeout(40)
    pg.mouse.up(); pg.wait_for_timeout(300); print('S6',st(pg),d); pg.screenshot(path=OUT+'_1drilled.png')
    wt(pg); bd=H(pg,'driverBody'); u=H(pg,'u'); drag(pg,proj(pg,bd),proj(pg,[bd[i]+u[i]*0.09 for i in range(3)])); pg.wait_for_timeout(300); print('S7',st(pg))
    wt(pg); hub=H(pg,'hub'); u=H(pg,'u'); cap=H(pg,'stylet'); e1=[u[2],0,-u[0]]; l=math.hypot(*e1); e1=[x/l for x in e1]; e2=[u[1]*e1[2]-u[2]*e1[1], u[2]*e1[0]-u[0]*e1[2], u[0]*e1[1]-u[1]*e1[0]]
    circ=[proj(pg,[hub[k]+(e1[k]*math.cos(a)+e2[k]*math.sin(a))*0.02 for k in range(3)]) for a in [i*0.25 for i in range(0,48)]]
    drag_path(pg,[proj(pg,cap)]+circ); pg.wait_for_timeout(300); print('S8',st(pg))
    wt(pg); drag(pg,proj(pg,H(pg,'styletCarry')),proj(pg,H(pg,'sharps')),20); pg.wait_for_timeout(300); print('S9',st(pg))
    tool(pg,'stab',lambda: proj(pg,H(pg,'hub'))); print('S10',st(pg))
    tool(pg,'extP',lambda: proj(pg,H(pg,'hub'))); print('S11',st(pg))
    tool(pg,'syringe',lambda: proj(pg,H(pg,'port'))); print('S12a',st(pg))
    wt(pg); a=proj(pg,H(pg,'plunger')); bb=proj(pg,H(pg,'plungerFull')); drag(pg,a,(bb[0]+(bb[0]-a[0])*0.15, bb[1]+(bb[1]-a[1])*0.15),20); pg.wait_for_timeout(300); print('S12',st(pg))
    tool(pg,'palpate',lambda: proj(pg,H(pg,'hub'))); pg.wait_for_timeout(300); pg.click('[data-p=patent]'); pg.wait_for_timeout(300); print('S13',st(pg))
    tool(pg,'sf600',lambda: ctr(pg,'.zone[data-zone=record]')); pg.select_option('#fSite','R proximal humerus'); pg.select_option('#fNeedle','drv45'); pg.click('[data-p=submit]')
    pg.wait_for_selector('#s-debrief:not([hidden])', timeout=30000); print('debrief', pg.inner_text('#debriefBody .verdict')); pg.screenshot(path=OUT+'_2debrief.png')
    # failed test path -> remediation -> practice -> retake
    pg.click('#debriefBody [data-a=quiz]')
    for i in range(10):
        qa=pg.evaluate("""()=>{const t=document.querySelector('#qh').textContent;const q=__ICT.pkg.QUESTION_BANK.find(x=>x.q===t);return q.a}""")
        pick = (1 if qa==0 else 0) if i<1 else qa
        pg.click('.choice[data-c="%d"]'%pick); pg.click('[data-q=%s]'%('submit' if i==9 else 'next'))
    print('results', pg.inner_text('#resultsBody .verdict')); pg.click('[data-r=remed]'); print('retake disabled', pg.is_disabled('[data-m=retake]'))
    pg.click('[data-m=practice]'); pg.wait_for_timeout(800); print('practice', pg.inner_text('#hStep'))
    pg.keyboard.press('d'); pg.click('#dbgSkip'); pg.keyboard.press('d')
    pg.wait_for_selector('#s-remed:not([hidden])', timeout=30000); print('retake enabled', not pg.is_disabled('[data-m=retake]'))
    pg.click('[data-m=retake]'); quiz_all_correct(pg); print('results2', pg.inner_text('#resultsBody .verdict'))
    pg.click('[data-r=done]'); pg.wait_for_timeout(400); print('done', pg.inner_text('#doneBody .verdict'))
    pg.click('#doneBody [data-d=dash]'); pg.wait_for_timeout(2000); print('kpi', pg.inner_text('#dKpis').replace('\n',' | '))
    # overdrill NO-GO via hash relaunch
    pg.evaluate("()=>{location.hash='#ict-io-0237'}"); pg.wait_for_timeout(1500); pg.evaluate("()=>__ICT.runner.startSim('evaluation',[5])"); wt(pg)
    c=ctr(pg,'#holdBtn'); pg.mouse.move(*c); pg.mouse.down()
    for i in range(400):
        if not pg.evaluate("()=>__ICT.S.running"): break
        pg.wait_for_timeout(50)
    pg.mouse.up(); pg.wait_for_timeout(2600); print('overdrill', st(pg), pg.inner_text('#debriefBody .verdict'))
    b.close()
print('ERRORS', errs)
