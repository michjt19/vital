# sideways_ui.py — the step panel of every sick-call task on a phone held sideways, at the sizes phones really give a page: with and without the
# browser's own bar, and beside a camera notch. On every screen of a run, coached and test: the buttons at the bottom are whole and can be pressed, the
# step has most of the panel, every choice can be scrolled to and pressed, nothing scrolls under the algorithm button, and the panel stays clear of the tray and the notch.
# upright = the same panel's messages on a phone held upright. tablet = the top line of the wide note on tablets and small windows.
# turned = the view follows when the device is turned. Mocked Supabase REST (no network). Always tests dist/.
# Run from repo root after a build: python ict-sim-engine/tests/sideways_ui.py [derm dental gi gyn tele upright tablet turned]   (exit code = result)
import functools, http.server, os, pathlib, sys, threading
sys.stdout.reconfigure(encoding='utf-8'); sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from playwright.sync_api import sync_playwright
from eng_common import ARGS, login_stub, skip_onb, set_mos, ONBOARDED_ROWS
SHOTS = os.environ.get('SIDEWAYS_SHOTS')  # folder for pictures (optional)
TASKS = {'derm': 'derm-0125', 'dental': 'dental-0168', 'gi': 'gi-0239', 'gyn': 'gyn-0165', 'tele': 'tele-0167'}
SIZES = ((844, 390, 0), (844, 340, 47), (750, 340, 0), (667, 331, 0), (640, 300, 0))  # width, height, notch
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
class Files(http.server.ThreadingHTTPServer):
    def handle_error(self, *a): pass
srv = Files(('127.0.0.1', 0), functools.partial(Quiet, directory=str(pathlib.Path(__file__).resolve().parent.parent / 'engine' / 'dist'))); threading.Thread(target=srv.serve_forever, daemon=True).start()
SITE = f'http://127.0.0.1:{srv.server_port}/ict_sim_engine.html'
fails = []
def check(name, cond, extra=''):
    print(('PASS ' if cond else 'FAIL ') + name + (f'  [{str(extra)[:300]}]' if extra != '' and not cond else ''), flush=True)
    if not cond: fails.append(name)
# What is wrong with the screen that is open, in words; an empty list is a good screen.
LOOK = """([name,notch])=>{const bad=[],P=document.querySelector('#cpPanel'),T=document.querySelector('#cpTray'),box=(e)=>e.getBoundingClientRect(),p=box(P),f=P.querySelector('footer');
  const whole=(e,by=3)=>{const b=box(e);return [[b.left+by,(b.top+b.bottom)/2],[b.right-by,(b.top+b.bottom)/2],[(b.left+b.right)/2,b.top+by],[(b.left+b.right)/2,b.bottom-by]].every(([x,y])=>{const at=document.elementFromPoint(x,y);return at&&(e===at||e.contains(at))})};
  const foot=()=>[...f.querySelectorAll('button')].filter((e)=>!whole(e)).map((e)=>e.textContent);
  P.scrollTop=0;if(foot().length)bad.push('cut off: '+foot());const top=[...P.querySelectorAll('header button,header .chip')].filter((e)=>!whole(e)).map((e)=>e.textContent);if(top.length)bad.push('top line covered: '+top);const room=Math.round(box(f).top-Math.max(p.top,0)),scroller=[P,P.querySelector('.cp-body')].find((e)=>e.scrollHeight>e.clientHeight+1&&getComputedStyle(e).overflowY==='auto');
  const seen=!scroller?room:scroller===P?room:scroller.clientHeight;if(seen<innerHeight*0.6)bad.push('room '+seen+' of '+innerHeight);
  if(P.scrollWidth>P.clientWidth+1)bad.push('wider than the panel');if(p.left<notch||p.right>innerWidth-notch||p.bottom>innerHeight)bad.push('panel off the edge or under the notch');
  if(!T.hidden){const t=box(T);if(Math.min(p.right,t.right)-Math.max(p.left,t.left)>0.5&&Math.min(p.bottom,t.bottom)-Math.max(p.top,t.top)>0.5)bad.push('under the tray');if(t.right>innerWidth-notch)bad.push('tray under the notch')}
  const lost=[];for(const e of P.querySelectorAll('.cp-body button,.cp-body select,.cp-body label,.cp-body summary')){if(!e.getClientRects().length)continue;e.scrollIntoView({block:'center'});const b=box(e),at=document.elementFromPoint(b.left+Math.min(b.width/2,60),b.top+b.height/2);if(!(at&&(e===at||e.contains(at)||at.contains(e)&&at.closest('label'))))lost.push(e.textContent.trim().slice(0,30))}
  if(lost.length)bad.push('out of reach: '+lost.join(' | '));if(foot().length&&!bad[0]?.startsWith('cut'))bad.push('cut off once scrolled: '+foot());const A=document.querySelector('#cpAlgo');if(!A.hidden){const a=box(A),over=(e)=>{const b=box(e);return Math.min(b.right,a.right)-Math.max(b.left,a.left)>1&&Math.min(b.bottom,a.bottom)-Math.max(b.top,a.top)>1},hid=new Set();
    if(over(P))for(const s of [P,P.querySelector('.cp-body')])for(let y=0;y<=s.scrollHeight-s.clientHeight+20;y+=20){s.scrollTop=y;for(const e of P.querySelectorAll('.cp-body button,.cp-body select,.cp-body label,.cp-body p,.cp-body li,.cp-body h2,.cp-body legend,header button,header .chip'))if(e.getClientRects().length&&over(e))hid.add(e.textContent.trim().slice(0,24));if(s.scrollHeight<=s.clientHeight)break}
    P.scrollTop=0;if(hid.size)bad.push('under the algorithm button: '+[...hid].slice(0,4).join(' | '))}
  P.scrollTop=0;return bad.length?name+': '+bad.join('; '):''}"""
def open_(b, task, mode, upright=False):
    ctx = b.new_context(viewport={'width': 390, 'height': 700} if upright else {'width': 844, 'height': 390}, has_touch=True, is_mobile=True, reduced_motion='reduce'); login_stub(ctx)
    ctx.route('**/rest/v1/**', lambda r: r.fulfill(status=204, body='') if r.request.method != 'GET' else r.fulfill(status=200, content_type='application/json', body=ONBOARDED_ROWS if 'training_events' in r.request.url else '[]'))
    pg = ctx.new_page(); skip_onb(pg, 'light'); set_mos(pg); pg.errs = []; pg.on('pageerror', lambda e: pg.errs.append(str(e))); pg.cdp = ctx.new_cdp_session(pg)
    pg.goto(SITE + '#task-' + TASKS[task]); pg.click(f'#taskBody [data-mode="{mode}"]', timeout=60000); pg.wait_for_selector('#cpPanel [data-cp="begin"]', timeout=60000); return ctx, pg
def size(pg, w, h, notch):
    pg.set_viewport_size({'width': w, 'height': h}); pg.cdp.send('Emulation.setSafeAreaInsetsOverride', {'insets': {'left': notch, 'right': notch, 'bottom': 21 if notch else 0, 'top': 0}}); pg.wait_for_timeout(250)
press = lambda pg, sel: pg.evaluate('(s)=>document.querySelector("#cpPanel "+s).click()', sel)
def step(pg, i): pg.evaluate('(i)=>{__ICT.casePlayer.run.step=i}', i); press(pg, '[data-cp="exit"]'); press(pg, '[data-cp="stay"]')
def asks(pg): # Exit asks first: its question and both answers are on screen without a scroll
    press(pg, '[data-cp="exit"]'); r = pg.evaluate("()=>[...document.querySelectorAll('#cpPanel .cp-leave button')].filter((e)=>{const b=e.getBoundingClientRect();return [b.top+3,b.bottom-3].some((y)=>document.elementFromPoint(b.left+b.width/2,y)!==e)}).map((e)=>e.textContent)"); press(pg, '[data-cp="stay"]'); return r
def shot(pg, name):
    for w, h, notch in SIZES if SHOTS else (): size(pg, w, h, notch); pg.wait_for_timeout(700); pg.screenshot(path=os.path.join(SHOTS, f'{name}-{w}x{h}{"-notch" if notch else ""}.png'))
# The patient is in the open: no part a learner taps or drags to is behind the panel, the tray or the algorithm button, from the front and close up.
OPEN = "(names)=>names.filter((k)=>{let at;try{at=__ICT.casePlayer.scene.screenOf(k)}catch{return false}return document.elementFromPoint(...at)?.id!=='gl'})"
still = lambda pg: (pg.wait_for_function('()=>!__ICT.casePlayer.scene.moving', timeout=30000), pg.wait_for_function('()=>!__ICT.R.tweening', timeout=30000), pg.wait_for_timeout(60))
def patient(pg):
    bad = []
    for w, h, notch in SIZES:
        size(pg, w, h, notch); pg.evaluate("()=>{__ICT.casePlayer.scene.posture?.('sitting');__ICT.R.flyTo('full')}"); still(pg); front = pg.evaluate(OPEN, ['head', 'mouth', 'torso', 'belly', 'arm', 'hand'])
        pg.evaluate("()=>{__ICT.casePlayer.scene.posture?.('lying');__ICT.R.flyTo('site')}"); still(pg); front += pg.evaluate(OPEN, ['site']); front and bad.append((w, h, notch, front))
    pg.evaluate("()=>{__ICT.casePlayer.scene.posture?.('sitting');__ICT.R.flyTo('full')}"); still(pg); return bad

def sideways(b, task):
    for mode in ('instructional', 'evaluation'):
        ctx, pg = open_(b, task, mode); names = {}
        def every(name):
            for w, h, notch in SIZES: size(pg, w, h, notch); r = pg.evaluate(LOOK, [name, notch]); r and names.setdefault((w, h, notch), []).append(r)
        every('start'); pg.click('#cpPanel [data-cp="begin"]'); pg.wait_for_selector('#cpPanel footer [data-cp]')
        if mode == 'instructional':
            n = pg.evaluate("()=>document.querySelectorAll('#cpPanel .cp-rail li').length")
            for i in range(n): step(pg, i); every(f'step {i + 1}'); i in (0, 3) and shot(pg, f'{task}-step{i + 1}')
        else:
            views = pg.evaluate("()=>[...document.querySelectorAll('#cpPanel [data-view]')].map((e)=>e.dataset.view)"); n = len(views); every('list of actions'); shot(pg, f'{task}-actions')
            for v in views: press(pg, f'[data-view="{v}"]'); every(v); press(pg, '[data-cp="menu"]')
            size(pg, 667, 331, 0); low = []
            for v in views: # a new screen opens at its top, however far down the last one was
                for sel in (f'[data-view="{v}"]', '[data-cp="menu"]'): pg.evaluate("()=>{const p=document.querySelector('#cpPanel');p.scrollTop=9999}"); press(pg, sel); pg.evaluate("()=>document.querySelector('#cpPanel').scrollTop") and low.append(v + sel[6:10])
            check(f'{task}: every action opens at its top', not low, low); bad = patient(pg); check(f'{task}: the whole patient is in the open', not bad, bad)
        for w, h, notch in SIZES: at = f'{w}x{h}' + (' with a notch' if notch else ''); bad = names.get((w, h, notch), []); check(f'{task} {mode} {at}: all {n} screens can be read and used', not bad, f'{len(bad)} bad. ' + ' // '.join(bad[:3]))
        if mode == 'instructional':
            step(pg, 0); lost = []
            for w, h, notch in SIZES: size(pg, w, h, notch); r = asks(pg); r and lost.append((w, h, r))
            check(f'{task}: Exit shows its question whole', not lost, lost)
            size(pg, 844, 390, 0); x, y = 200, 250; pg.evaluate("()=>{document.querySelector('#cpPanel').scrollTop=0}") # a finger scrolls the step
            for kind, at in (('touchStart', y), ('touchMove', y - 40), ('touchMove', y - 120), ('touchMove', y - 180), ('touchEnd', None)): pg.cdp.send('Input.dispatchTouchEvent', {'type': kind, 'touchPoints': [] if at is None else [{'x': x, 'y': at}]}); pg.wait_for_timeout(30)
            pg.wait_for_timeout(300); check(f'{task}: a finger scrolls the step', pg.evaluate("()=>document.querySelector('#cpPanel').scrollTop") > 40)
        check(f'{task} {mode}: no page errors', not pg.errs, pg.errs); ctx.close()

def upright(b):
    ctx, pg = open_(b, 'gi', 'instructional', True); pg.click('#cpPanel [data-cp="begin"]'); pg.wait_for_selector('#cpPanel [data-cp="next"]'); lost = []
    for i in range(pg.evaluate("()=>document.querySelectorAll('#cpPanel .cp-rail li').length")): step(pg, i); r = asks(pg); r and lost.append((i + 1, r))
    check('upright: Exit shows its question whole on every step', not lost, lost); check('upright: no page errors', not pg.errs, pg.errs); ctx.close()

def turned(b): # turning the phone or tablet moves the view to suit the new shape at once, unless the learner has turned the patient themselves
    ctx, pg = open_(b, 'derm', 'instructional', True); pg.click('#cpPanel [data-cp="begin"]'); pg.wait_for_selector('#cpPanel [data-cp="next"]'); still(pg); pg.mouse.click(30, 60); still(pg); size(pg, 667, 331, 0); still(pg); bad = pg.evaluate(OPEN, ['head', 'mouth', 'torso', 'arm', 'hand']); check('tapped, then turned sideways: the whole patient is in the open', not bad, bad)
    at = "()=>[...__ICT.R.camera.position.toArray(),...__ICT.R.controls.target.toArray()].map((v)=>+v.toFixed(3))"; fresh = "(n)=>{__ICT.R.flyTo(n,null,true)}"
    for w, h, to in ((768, 1024, (1024, 768)), (1024, 768, (768, 1024))): # close up on both feet, on a tablet
        size(pg, w, h, 0); pg.evaluate(fresh, 'site'); size(pg, *to, 0); still(pg); now = pg.evaluate(at); pg.evaluate(fresh, 'site'); check(f'tablet turned from {w}x{h}: the close-up is the one for the new shape', now == pg.evaluate(at), (now, pg.evaluate(at)))
    pg.mouse.move(700, 200); pg.mouse.down(); pg.mouse.move(640, 200, steps=5); pg.mouse.up(); pg.wait_for_timeout(1500); mine = pg.evaluate(at); size(pg, 1024, 768, 0); still(pg); now = pg.evaluate(at); pg.evaluate(fresh, 'site'); far = lambda a, b: max(abs(x - y) for x, y in zip(a, b)); check('a view the learner turned stays where they put it', far(now, mine) < 0.02 and far(pg.evaluate(at), mine) > 0.05, (mine, now, pg.evaluate(at))); check('turned: no page errors', not pg.errs, pg.errs); ctx.close()

def tablet(b):
    for task, views in (('gi', ['note']), ('dental', ['note']), ('tele', ['script', 'call', 'note'])):
        ctx, pg = open_(b, task, 'evaluation'); pg.click('#cpPanel [data-cp="begin"]'); pg.wait_for_selector('#cpPanel [data-view="note"]'); bad = []
        for v in views:
            press(pg, f'[data-view="{v}"]')
            for w, h in ((744, 1133), (820, 1180), (912, 1368), (1000, 700), (1024, 768)): size(pg, w, h, 0); r = pg.evaluate(LOOK, [v, 0]); ('top line' in r or 'algorithm' in r) and bad.append((w, h, r))
            press(pg, '[data-cp="menu"]')
        check(f'tablet: {task}: the algorithm button covers nothing on its wide screens', not bad, bad); ctx.close()

with sync_playwright() as p:
    b = p.chromium.launch(args=ARGS)
    for name in sys.argv[1:] or [*TASKS, 'upright', 'tablet', 'turned']: upright(b) if name == 'upright' else tablet(b) if name == 'tablet' else turned(b) if name == 'turned' else sideways(b, name)
    b.close()
print(f'\n{len(fails)} FAILED' if fails else '\nALL PASS'); sys.exit(1 if fails else 0)
