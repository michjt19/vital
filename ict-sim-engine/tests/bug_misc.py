import sys
sys.path.insert(0,'/home/claude/tests')
from eng_common import *
from playwright.sync_api import sync_playwright
errs=[]
with sync_playwright() as p:
    b=p.chromium.launch(args=ARGS); d=b.new_page(viewport={'width':1280,'height':560}); skip_onb(d)
    d.on('pageerror', lambda e: errs.append('PE '+str(e))); d.on('console', lambda x: errs.append(x.text) if x.type=='error' else None)
    d.goto(URL+'#ict-skill-tourniquet'); d.wait_for_timeout(2500)
    print('short-window begin visible', d.evaluate("()=>{const b=document.querySelector('#iStart').getBoundingClientRect();const e=document.elementFromPoint(b.x+5,b.y+5);return b.y+b.height<=innerHeight && e.id==='iStart'}"))
    d.click('#iStart'); d.wait_for_timeout(800)
    tool(d,'tq',lambda: ctr(d,'.zone[data-zone=hands]')); print('wrong tool', st(d))
    tool(d,'gloves',lambda: (640,120)); print('gloves dropped off-target', st(d), d.evaluate("()=>document.querySelector('#toast').textContent"))
    d.keyboard.press('d'); d.wait_for_timeout(200); print('debug panel', not d.is_hidden('#dbg')); d.keyboard.press('d')
    d.click('#hExit'); d.wait_for_timeout(200); d.keyboard.press('Escape'); print('exit dlg closed by Esc', d.is_hidden('#exitDlg'))
    d.goto(URL+'#instructor'); d.wait_for_timeout(1500); d.select_option('#insPkg','io-0238'); d.wait_for_timeout(300); print('ins q items', d.locator('#insQ li').count())
    d.goto(URL+'#records'); d.wait_for_timeout(1500); print('records status after only opening', d.evaluate("()=>__ICT.store.progress('skill-tourniquet').status"))
    b.close()
print('ERRORS', errs)
