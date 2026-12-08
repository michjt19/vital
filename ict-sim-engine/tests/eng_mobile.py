import sys
sys.path.insert(0,'/home/claude/tests')
from eng_common import *
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(args=ARGS); pg=b.new_page(viewport={'width':390,'height':844}, device_scale_factor=1, has_touch=True, is_mobile=True)
    errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(URL); pg.wait_for_timeout(2500); pg.screenshot(path='/home/claude/tests/engm_dash.png'); pg.screenshot(path='/home/claude/tests/engm_dash_full.png', full_page=False)
    pg.evaluate("()=>document.querySelector('#shellMain').scrollTo(0,900)"); pg.wait_for_timeout(400); pg.screenshot(path='/home/claude/tests/engm_dash2.png')
    pg.evaluate("()=>{location.hash='#catalog-68w'}"); pg.wait_for_timeout(600); pg.screenshot(path='/home/claude/tests/engm_cat.png')
    pg.evaluate("()=>{location.hash='#ict-io-0237'}"); pg.wait_for_timeout(2500); pg.screenshot(path='/home/claude/tests/engm_intro.png')
    pg.evaluate("()=>__ICT.runner.startSim('instructional',[4])"); wt(pg); pg.wait_for_timeout(300); pg.screenshot(path='/home/claude/tests/engm_sim.png')
    print('errs',errs); b.close()
