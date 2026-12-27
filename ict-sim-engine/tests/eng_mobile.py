import sys
import os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from eng_common import *
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(args=ARGS); pg=b.new_page(viewport={'width':390,'height':844}, device_scale_factor=1, has_touch=True, is_mobile=True)
    skip_onb(pg); set_mos(pg); login_stub(pg)
    errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
    # nothing may be wider than the phone screen, on any page
    fits=lambda where: ok(f'{where}: fits the screen width', pg.evaluate("()=>{const m=document.querySelector('#shellMain');return document.documentElement.scrollWidth<=innerWidth&&m.scrollWidth<=m.clientWidth}"))
    pg.goto(URL); pg.wait_for_timeout(2500); fits('Home'); ok('Home: next task and other tasks shown', pg.is_visible('#dNext [data-launch]') and pg.locator('#dMore li').count()==4); pg.screenshot(path=OUT_DIR+'engm_dash.png'); pg.screenshot(path=OUT_DIR+'engm_dash_full.png', full_page=False)
    pg.evaluate("()=>document.querySelector('#shellMain').scrollTo(0,900)"); pg.wait_for_timeout(400); pg.screenshot(path=OUT_DIR+'engm_dash2.png')
    pg.evaluate("()=>{location.hash='#catalog-68w'}"); pg.wait_for_timeout(600); fits('Tasks'); ok('Tasks: cards shown', pg.locator('.tcard:visible').count()>0); pg.screenshot(path=OUT_DIR+'engm_cat.png')
    pg.evaluate("()=>{location.hash='#ict-io-0238'}"); pg.wait_for_timeout(2500); ok('task intro opens', pg.is_visible('#iStart')); pg.screenshot(path=OUT_DIR+'engm_intro.png')
    pg.evaluate("()=>__ICT.runner.startSim('instructional',[4])"); wt(pg); pg.wait_for_timeout(300); s=st(pg); ok('simulation runs, tools reachable', s['run'] and pg.locator('.tool:visible').count()>0, s); pg.screenshot(path=OUT_DIR+'engm_sim.png')
    b.close()
finish(errs)
