import sys
import os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from eng_common import *
from playwright.sync_api import sync_playwright
VW,VH=(int(sys.argv[1]),int(sys.argv[2])) if len(sys.argv)>2 else (1280,800)
OUT=OUT_DIR+'end_'+(sys.argv[3] if len(sys.argv)>3 else 'desk')
errs=[]
def add(a,b): return [a[0]+b[0],a[1]+b[1],a[2]+b[2]]
def scl(a,k): return [a[0]*k,a[1]*k,a[2]*k]
def site(pg,k): return pg.evaluate(f"()=>__ICT.A.AN.sites['{k}']")
def run_to(pg, upto, site_key='lat', medial=False, side_choice='ndcR'):  # stops after step `upto`; the caller checks a stop that should fail
    pg.click('#iStart'); pg.wait_for_timeout(500); wt(pg)
    tool(pg,'gloves',lambda: ctr(pg,'.zone[data-zone=hands]')); at(pg,'S1 gloves','S2')
    wt(pg); t=H(pg,'sealTab'); n=pg.evaluate("()=>__ICT.A.AN.woundNormal"); drag(pg,proj(pg,t),proj(pg,add(t,scl(n,0.07))),22); pg.wait_for_timeout(300); at(pg,'S2 burp the seal','S3')
    wt(pg); tool(pg,'steth',lambda: proj(pg,pg.evaluate("()=>__ICT.A.AN.nipple"))); pg.wait_for_timeout(300); pg.click(f'#panel [data-p={side_choice}]'); pg.wait_for_timeout(400)
    if upto<=3: return
    at(pg,'S3 pick the side','S4')
    s=site(pg,site_key); wt(pg); tool(pg,'alcohol',lambda: proj(pg,s['pos'])); at(pg,'S4 clean the site','S5')
    wt(pg)
    tgt=s['pos'] if not medial else pg.evaluate("()=>{const a=__ICT.A.AN;return [a.sites.ant.pos[0],a.sites.ant.pos[1],a.nipple[2]-0.03]}")
    if medial:  # put the medial point onto the skin surface
        tgt=pg.evaluate("p=>{const h=__ICT.scene;return p}",tgt)
    tool(pg,'n14',lambda: proj(pg,tgt))
    if upto<=5: return
    at(pg,'S5 place the needle','S6')
    wt(pg); seat=pg.evaluate("()=>__ICT.S.seatPos"); top=H(pg,'needleTop'); drag(pg,proj(pg,top),proj(pg,add(seat,scl(s['normal'],0.12))),24); pg.wait_for_timeout(300); at(pg,'S6 aim','S7'); ok('S6: snapped to perpendicular', pg.evaluate("()=>__ICT.pkg.debugState({S:__ICT.S}).perpErr")==0)
    wt(pg); h=H(pg,'needleHub'); u=H(pg,'u'); drag(pg,proj(pg,h),proj(pg,add(h,scl(u,-0.09))),26); pg.wait_for_timeout(300); at(pg,'S7 insert','S8'); ok('S7: needle fully in', pg.evaluate("()=>__ICT.S.depth")==1)
    pg.screenshot(path=OUT+'_7inserted.png')
    wt(pg); c=ctr(pg,'#holdBtn'); pg.mouse.move(*c); pg.mouse.down(); pg.wait_for_function('()=>__ICT.S.holdT>=5.3', timeout=60000); pg.mouse.up(); pg.wait_for_timeout(300); at(pg,'S8 hold 5 seconds','S9')
    wt(pg); cp=H(pg,'needleCap'); u=H(pg,'u'); drag(pg,proj(pg,cp),proj(pg,add(cp,scl(u,0.12))),24); pg.wait_for_timeout(300); at(pg,'S9 needle out, catheter stays','S10')
    wt(pg); a=H(pg,'needleCarry'); bsh=H(pg,'sharps'); drag(pg,proj(pg,a),proj(pg,bsh),24); pg.wait_for_timeout(300); at(pg,'S10 sharps','S12')
    wt(pg); tool(pg,'steth',lambda: proj(pg,pg.evaluate("()=>__ICT.A.AN.nipple"))); pg.wait_for_timeout(300); pg.screenshot(path=OUT+'_12reassess.png'); pg.click('#panel [data-p=monitor]'); pg.wait_for_timeout(300); at(pg,'S12 reassess','S13')
    wt(pg); tool(pg,'dd1380',lambda: ctr(pg,'.zone[data-zone=record]')); pg.wait_for_timeout(300)
    pg.select_option('#fSide','R'); pg.select_option('#fSite',site_key); pg.select_option('#fNeedle','n14'); pg.click('#panel [data-p=submit]'); pg.wait_for_timeout(500); ok('S13 record: run finished, 0 errors', (lambda s: s['err']==0 and not s['run'] and not s['failed'])(st(pg)), st(pg))
with sync_playwright() as p:
    b=p.chromium.launch(args=ARGS); pg=b.new_page(viewport={'width':VW,'height':VH}); skip_onb(pg,'dark'); login_stub(pg)
    pg.on('pageerror', lambda e: errs.append('PE '+str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type=='error' else None)
    pg.goto(URL+'#task-skill-ncd'); pg.wait_for_timeout(2500); pg.screenshot(path=OUT+'_0task.png')
    pg.click('#taskBody [data-launch="skill-ncd"][data-mode=evaluation]'); pg.wait_for_timeout(2500); pg.screenshot(path=OUT+'_1intro.png')
    if 'crit' not in sys.argv: run_to(pg, 99, 'lat')
    if 'crit' not in sys.argv:
     pg.wait_for_selector('#s-debrief:not([hidden])', timeout=20000); pg.wait_for_timeout(300); ok('debrief says GO', pg.inner_text('#debriefBody .verdict').strip()=='GO', pg.inner_text('#debriefBody .verdict')); pg.screenshot(path=OUT+'_2debrief.png')
     pg.click('#debriefBody [data-a=quiz]'); pg.wait_for_timeout(300); quiz_all_correct(pg); pg.wait_for_timeout(400); ok('knowledge check passed', pg.inner_text('#resultsBody .verdict').strip()=='PASS')
     pg.click('#resultsBody [data-r=done]'); pg.wait_for_timeout(500); ok('done screen: GO', 'SKILL PRACTICE COMPLETE · GO' in pg.inner_text('#doneBody .verdict'))
    # critical: wrong side
    pg.goto(URL+'#about'); pg.wait_for_timeout(800); pg.goto(URL+'#ict-skill-ncd'); pg.wait_for_timeout(2500)
    run_to(pg, 3, side_choice='ndcL'); pg.wait_for_timeout(2500); failed_as(pg,'wrong side','WRONG_SIDE'); ok('wrong side: debrief says NO-GO', pg.is_visible('#s-debrief') and pg.inner_text('#debriefBody .verdict').strip()=='NO-GO')
    # critical: anterior site, needle medial to the nipple line
    pg.goto(URL+'#about'); pg.wait_for_timeout(800); pg.goto(URL+'#ict-skill-ncd'); pg.wait_for_timeout(2500)
    run_to(pg, 5, 'ant', medial=True); pg.wait_for_timeout(2500); failed_as(pg,'needle medial to the nipple line','MEDIAL_TO_NIPPLE')
    b.close()
finish(errs)
