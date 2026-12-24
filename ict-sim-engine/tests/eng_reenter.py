import sys
import os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from eng_common import *
from playwright.sync_api import sync_playwright
errs=[]
with sync_playwright() as p:
    b=p.chromium.launch(args=ARGS); pg=b.new_page(viewport={'width':1280,'height':800}); skip_onb(pg,'dark'); login_stub(pg)
    pg.on('pageerror', lambda e: errs.append('PE '+str(e)))
    pg.goto(URL+'#ict-skill-tourniquet'); pg.wait_for_timeout(2500)
    for i in range(3):
        pg.evaluate("()=>__ICT.runner.startSim('evaluation',[2])"); pg.wait_for_timeout(500)
        pg.evaluate("()=>{location.hash='#about'}"); pg.wait_for_timeout(600)
        a=pg.evaluate("()=>({active:__ICT.runner.active, S:!!__ICT.S, inIct:document.body.classList.contains('in-ict')})")
        pg.evaluate("()=>{location.hash='#ict-skill-tourniquet'}"); pg.wait_for_timeout(1500)
        c=pg.evaluate("()=>({active:__ICT.runner.active, S:!!__ICT.S, intro:!document.querySelector('#s-intro').hidden})")
        ok(f'round {i+1}: leaving mid-run closes the task', not a['active'] and not a['S'] and not a['inIct'], a)
        ok(f'round {i+1}: coming back starts at the intro, no old run', c['active'] and not c['S'] and c['intro'], c)
    b.close()
finish(errs)
