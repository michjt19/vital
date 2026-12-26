import sys, math
import os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from eng_common import *
from playwright.sync_api import sync_playwright
VW,VH=(int(sys.argv[1]),int(sys.argv[2])) if len(sys.argv)>2 else (1280,800)
OUT=OUT_DIR+'eng_'+(sys.argv[3] if len(sys.argv)>3 else 'desk')
errs=[]
with sync_playwright() as p:
    b=p.chromium.launch(args=ARGS); pg=b.new_page(viewport={'width':VW,'height':VH})
    skip_onb(pg); set_mos(pg); login_stub(pg); pg.on('console', lambda m: errs.append(m.text) if m.type=='error' else None); pg.on('pageerror', lambda e: errs.append('PAGEERROR '+str(e)))
    pg.goto(URL); pg.wait_for_timeout(3000); pg.screenshot(path=OUT+'_0dash.png')
    pg.click('[data-nav=catalog]'); pg.wait_for_timeout(500); pg.screenshot(path=OUT+'_1catalog.png')
    pg.click('#catSkills a[href="#task-skill-tourniquet"]'); pg.wait_for_timeout(800); pg.screenshot(path=OUT+'_2task.png')
    pg.click('#taskBody [data-launch="skill-tourniquet"][data-mode=evaluation]'); pg.wait_for_timeout(1500); pg.screenshot(path=OUT+'_2intro.png')
    pg.click('#iStart'); pg.wait_for_timeout(800)
    tool(pg,'gloves',lambda: ctr(pg,'.zone[data-zone=hands]')); at(pg,'S1 gloves','S2')
    wt(pg); wp=pg.evaluate("()=>__ICT.A.woundPos"); x,y=proj(pg,wp); pg.mouse.click(x,y); pg.wait_for_timeout(400); at(pg,'S2 find the wound','S3')
    tx=wp[0]-2.5*0.0254; ty=pg.evaluate("x=>__ICT.A.axisY(x)+__ICT.A.ryAt(x)",tx); tz=pg.evaluate("x=>__ICT.A.zcAt(x)",tx)
    tool(pg,'tq',lambda: proj(pg,[tx,ty,tz])); at(pg,'S3 place the tourniquet','S4')
    wt(pg); t=H(pg,'tail'); drag(pg,proj(pg,t),proj(pg,[t[0],t[1],t[2]+0.13]),24); pg.wait_for_timeout(400); at(pg,'S4 slack out','S5')
    def rotate_to(fn):
        wt(pg); c=H(pg,'rodCenter'); tips=H(pg,'rod'); L=math.hypot(tips[0][0]-c[0], tips[0][2]-c[2]); ang=pg.evaluate("()=>__ICT.S.rodAngle"); target=fn()
        x0,y0=proj(pg,tips[0]); off=0 if pg.evaluate("([x,y])=>document.elementFromPoint(x,y)===__ICT.R.canvas",[x0,y0]) else math.pi
        n=int(abs(target-ang)/0.15)+2; pts=[proj(pg,[c[0]+math.sin(off+ang+(target-ang)*i/n)*L, c[1], c[2]+math.cos(off+ang+(target-ang)*i/n)*L]) for i in range(n+1)]
        drag_path(pg,pts); pg.wait_for_timeout(400)
    rotate_to(lambda: (pg.evaluate("()=>__ICT.A.tBleed(__ICT.S)")+0.08)*2*math.pi); at(pg,'S5 twist and seat','S6'); ok('S5: rod locked, bleeding stopped', pg.evaluate("()=>__ICT.S.rodLocked===true&&__ICT.A.bleedFrac(__ICT.S)===0"), pg.evaluate("()=>[__ICT.S.rodLocked,__ICT.A.bleedFrac(__ICT.S)]"))
    def strap():
        wt(pg); s2=H(pg,'strap'); drag(pg, proj(pg,s2[1]), proj(pg,H(pg,'strapTarget')), 20); pg.wait_for_timeout(400); at(pg,'S6 strap','S7')
    strap()
    for loop in range(3):
        site=pg.evaluate("()=>__ICT.A.PULSE_SITES[0].pos")
        tool(pg,'palpate',lambda: proj(pg,site)); pg.wait_for_timeout(3600)
        present=pg.evaluate("()=>__ICT.A.pulsePresent(__ICT.S)"); print('pulse present', present)
        if loop==0: pg.screenshot(path=OUT+'_3pulse.png')
        pg.click('#pdec button[data-p=%s]'%('present' if present else 'absent')); pg.wait_for_timeout(500); at(pg,'S7 pulse '+('still there: twist again' if present else 'gone'),'S5' if present else 'S8')
        if not present: break
        rotate_to(lambda: (pg.evaluate("()=>__ICT.A.tPulse(__ICT.S)")+0.05)*2*math.pi); at(pg,'twist again','S6'); strap()
    tool(pg,'marker',lambda: proj(pg,H(pg,'label'))); pg.wait_for_timeout(500); pg.screenshot(path=OUT+'_4timed.png')
    pg.wait_for_selector('#s-debrief:not([hidden])', timeout=30000); ok('debrief says GO', pg.inner_text('#debriefBody .verdict').strip()=='GO', pg.inner_text('#debriefBody .verdict')); pg.screenshot(path=OUT+'_5debrief.png')
    pg.click('#debriefBody [data-a=quiz]'); quiz_all_correct(pg); ok('knowledge check passed', pg.inner_text('#resultsBody .verdict').strip()=='PASS', pg.inner_text('#resultsBody .verdict'))
    pg.click('[data-r=done]'); pg.wait_for_timeout(500); pg.screenshot(path=OUT+'_6done.png'); ok('done screen: GO', 'SKILL PRACTICE COMPLETE · GO' in pg.inner_text('#doneBody .verdict'), pg.inner_text('#doneBody .verdict'))
    pg.click('#doneBody [data-d=dash]'); pg.wait_for_timeout(2000); pg.screenshot(path=OUT+'_7dash_after.png')
    pg.click('[data-nav=records]'); pg.wait_for_timeout(500)
    kpi=pg.inner_text('#dKpis').replace('\n',' | '); ok('My training: a skill run does not count as an ICT GO', 'ICTs GO | 0/' in kpi and '0 evaluation runs' in kpi, kpi); pg.screenshot(path=OUT+'_8records.png', full_page=True)
    rec=pg.inner_text('#v-records'); ok('My training: the skill run is listed as complete', 'Limb' in rec and '1/1' in rec, rec[:600])
    b.close()
finish(errs)
