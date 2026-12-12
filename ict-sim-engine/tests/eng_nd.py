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
def run_to(pg, upto, site_key='lat', medial=False, side_choice='ndcR'):
    pg.click('#iStart'); pg.wait_for_timeout(500); wt(pg)
    tool(pg,'gloves',lambda: ctr(pg,'.zone[data-zone=hands]')); print('S1',st(pg))
    wt(pg); t=H(pg,'sealTab'); n=pg.evaluate("()=>__ICT.A.AN.woundNormal"); drag(pg,proj(pg,t),proj(pg,add(t,scl(n,0.07))),22); pg.wait_for_timeout(300); print('S2',st(pg))
    wt(pg); tool(pg,'steth',lambda: proj(pg,pg.evaluate("()=>__ICT.A.AN.nipple"))); pg.wait_for_timeout(300); pg.click(f'#panel [data-p={side_choice}]'); pg.wait_for_timeout(400); print('S3',st(pg))
    if upto<=3: return
    s=site(pg,site_key); wt(pg); tool(pg,'alcohol',lambda: proj(pg,s['pos'])); print('S4',st(pg))
    wt(pg)
    tgt=s['pos'] if not medial else pg.evaluate("()=>{const a=__ICT.A.AN;return [a.sites.ant.pos[0],a.sites.ant.pos[1],a.nipple[2]-0.03]}")
    if medial:  # put the medial point onto the skin surface
        tgt=pg.evaluate("p=>{const h=__ICT.scene;return p}",tgt)
    tool(pg,'n14',lambda: proj(pg,tgt)); print('S5',st(pg))
    if upto<=5: return
    wt(pg); seat=pg.evaluate("()=>__ICT.S.seatPos"); top=H(pg,'needleTop'); drag(pg,proj(pg,top),proj(pg,add(seat,scl(s['normal'],0.12))),24); pg.wait_for_timeout(300); print('S6',st(pg), pg.evaluate("()=>__ICT.pkg.debugState({S:__ICT.S}).perpErr"))
    wt(pg); h=H(pg,'needleHub'); u=H(pg,'u'); drag(pg,proj(pg,h),proj(pg,add(h,scl(u,-0.09))),26); pg.wait_for_timeout(300); print('S7',st(pg), pg.evaluate("()=>__ICT.S.depth"))
    pg.screenshot(path=OUT+'_7inserted.png')
    wt(pg); c=ctr(pg,'#holdBtn'); pg.mouse.move(*c); pg.mouse.down(); pg.wait_for_function('()=>__ICT.S.holdT>=5.3', timeout=60000); pg.mouse.up(); pg.wait_for_timeout(300); print('S8',st(pg))
    wt(pg); cp=H(pg,'needleCap'); u=H(pg,'u'); drag(pg,proj(pg,cp),proj(pg,add(cp,scl(u,0.12))),24); pg.wait_for_timeout(300); print('S9',st(pg))
    wt(pg); a=H(pg,'needleCarry'); bsh=H(pg,'sharps'); drag(pg,proj(pg,a),proj(pg,bsh),24); pg.wait_for_timeout(300); print('S10',st(pg))
    wt(pg); tool(pg,'tape',lambda: proj(pg,H(pg,'hub'))); print('S11',st(pg))
    wt(pg); tool(pg,'steth',lambda: proj(pg,pg.evaluate("()=>__ICT.A.AN.nipple"))); pg.wait_for_timeout(300); pg.screenshot(path=OUT+'_12reassess.png'); pg.click('#panel [data-p=monitor]'); pg.wait_for_timeout(300); print('S12',st(pg))
    wt(pg); tool(pg,'dd1380',lambda: ctr(pg,'.zone[data-zone=record]')); pg.wait_for_timeout(300)
    pg.select_option('#fSide','R'); pg.select_option('#fSite',site_key); pg.select_option('#fNeedle','n14'); pg.click('#panel [data-p=submit]'); pg.wait_for_timeout(500); print('S13',st(pg))
with sync_playwright() as p:
    b=p.chromium.launch(args=ARGS); pg=b.new_page(viewport={'width':VW,'height':VH}); skip_onb(pg,'dark'); login_stub(pg)
    pg.on('pageerror', lambda e: errs.append('PE '+str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type=='error' else None)
    pg.goto(URL+'#task-nd-ncd'); pg.wait_for_timeout(2500); pg.screenshot(path=OUT+'_0task.png')
    pg.click('#taskBody [data-launch="nd-ncd"][data-mode=evaluation]'); pg.wait_for_timeout(2500); pg.screenshot(path=OUT+'_1intro.png')
    if 'crit' not in sys.argv: run_to(pg, 99, 'lat')
    if 'crit' not in sys.argv:
     pg.wait_for_selector('#s-debrief:not([hidden])', timeout=20000); pg.wait_for_timeout(300); print('debrief', pg.inner_text('#debriefBody .verdict')); pg.screenshot(path=OUT+'_2debrief.png')
     pg.click('#debriefBody [data-a=quiz]'); pg.wait_for_timeout(300); quiz_all_correct(pg); pg.wait_for_timeout(400); print('results', pg.inner_text('#resultsBody .verdict'))
     pg.click('#resultsBody [data-r=done]'); pg.wait_for_timeout(500); print('done', pg.inner_text('#doneBody .verdict'))
    # critical: wrong side
    pg.goto(URL+'#about'); pg.wait_for_timeout(800); pg.goto(URL+'#ict-nd-ncd'); pg.wait_for_timeout(2500)
    run_to(pg, 3, side_choice='ndcL'); pg.wait_for_timeout(2500); print('wrong side', st(pg), pg.inner_text('#debriefBody .verdict') if pg.is_visible('#s-debrief') else '-')
    # critical: anterior site, needle medial to the nipple line
    pg.goto(URL+'#about'); pg.wait_for_timeout(800); pg.goto(URL+'#ict-nd-ncd'); pg.wait_for_timeout(2500)
    run_to(pg, 5, 'ant', medial=True); pg.wait_for_timeout(2500); print('medial', st(pg))
    b.close()
print('ERRORS', errs)
