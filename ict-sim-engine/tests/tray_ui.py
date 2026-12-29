# tray_ui.py — the tray in every sick-call task, on tablets, a phone held sideways and the narrowest laptop: every item is on screen without scrolling
# (a finger cannot scroll the tray: a touch on an item picks it up), no name runs into the next one, the tray stays clear of the step panel, and the
# patient can still be reached above it. derm_ui.py app covers a phone held upright.
# Mocked Supabase REST (no network). Run from repo root with the all-tasks build: ICT_URL=<dist-test page> python ict-sim-engine/tests/tray_ui.py [task ...]
import functools, http.server, os, sys, threading, urllib.parse, urllib.request
sys.stdout.reconfigure(encoding='utf-8')
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from playwright.sync_api import sync_playwright
from eng_common import URL, ARGS, login_stub, skip_onb, set_mos, ONBOARDED_ROWS
SHOTS = os.environ.get('TRAY_SHOTS')  # folder for pictures (optional)
TASKS = {'derm': 'derm-0125', 'dental': 'dental-0168', 'gi': 'gi-0239', 'gyn': 'gyn-0165', 'tele': 'tele-0167'}
SIZES = ((744, 1133), (820, 1180), (912, 1368), (1024, 768), (1180, 820), (1273, 800), (1274, 800), (844, 390), (750, 340), (667, 331), (640, 300))
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
class Files(http.server.ThreadingHTTPServer):
    def handle_error(self, *a): pass
DIST, PAGE = os.path.split(urllib.request.url2pathname(urllib.parse.urlparse(URL).path)) # over a web server: some patients are a separate file
srv = Files(('127.0.0.1', 0), functools.partial(Quiet, directory=DIST)); threading.Thread(target=srv.serve_forever, daemon=True).start(); SITE = f'http://127.0.0.1:{srv.server_port}/{PAGE}'
fails = []
def check(name, cond, extra=''):
    print(('PASS ' if cond else 'FAIL ') + name + (f'  [{extra}]' if extra and not cond else ''), flush=True)
    if not cond: fails.append(name)
LOOK = """()=>{const q=(s)=>document.querySelector(s),box=(e)=>e.getBoundingClientRect(),tray=q('#cpTray'),T=box(tray),P=box(q('#cpPanel')),items=[...tray.querySelectorAll('[data-tool]')];
  const words=(e)=>{const r=document.createRange(),w=document.createTreeWalker(e,NodeFilter.SHOW_TEXT),out=[];for(let n;n=w.nextNode();)if(n.data.trim()){r.selectNodeContents(n);out.push(...[...r.getClientRects()].filter(b=>b.width>2))}return out};
  const all=items.map((e)=>({name:e.textContent.trim(),b:box(e),w:words(e)})),hit=(a,b)=>Math.min(a.right,b.right)-Math.max(a.left,b.left)>0.5&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>0.5;
  const gone=items.filter((e)=>{const b=box(e),at=document.elementFromPoint(b.left+b.width/2,b.top+b.height/2);return at?.closest('[data-tool]')!==e||b.left<T.left-1||b.right>T.right+1||b.top<T.top||b.bottom>T.bottom+1}).map((e)=>e.textContent.trim());
  const run=[];all.forEach((a,i)=>all.slice(i+1).forEach((c)=>{if(a.w.some((x)=>c.w.some((y)=>hit(x,y))))run.push(a.name+' / '+c.name)}));all.forEach((a)=>{if(a.w.some((x)=>x.left<T.left||x.right>T.right||x.bottom>T.bottom))run.push(a.name+' / edge')});
  const s=__ICT.casePlayer.scene,covered=['head','mouth','torso','belly','arm','hand'].filter((k)=>{try{return !!document.elementFromPoint(...s.screenOf(k))?.closest('#cpTray')}catch{return false}});
  return {n:items.length,gone,run,scrolls:tray.scrollWidth>tray.clientWidth+1,small:all.filter((a)=>a.b.width<44||a.b.height<44).length,onPanel:hit(T,P),covered,height:Math.round(T.height)}}"""

with sync_playwright() as p:
    b = p.chromium.launch(args=ARGS)
    for t in (sys.argv[1:] or TASKS):
        ctx = b.new_context(viewport={'width': 1280, 'height': 800}, has_touch=True, reduced_motion='reduce'); login_stub(ctx)
        ctx.route('**/rest/v1/**', lambda r: r.fulfill(status=204, body='') if r.request.method != 'GET' else r.fulfill(status=200, content_type='application/json', body=ONBOARDED_ROWS if 'training_events' in r.request.url else '[]'))
        pg = ctx.new_page(); skip_onb(pg, 'light'); set_mos(pg); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto(SITE + '#task-' + TASKS[t]); pg.click('#taskBody [data-mode="instructional"]', timeout=60000); pg.click('#cpPanel [data-cp="begin"]', timeout=60000); pg.wait_for_selector('#cpTray [data-tool]')
        for w, h in SIZES:
            pg.set_viewport_size({'width': w, 'height': h}); pg.wait_for_timeout(700); pg.wait_for_function('()=>!__ICT.R.tweening&&!__ICT.casePlayer.scene?.moving', timeout=30000); r = pg.evaluate(LOOK); at = f'{t} {w}x{h}: '
            check(at + 'every item is on screen, without scrolling', r['n'] == 12 and not r['gone'] and not r['scrolls'], r)
            check(at + 'no name runs into another', not r['run'], r['run']); check(at + 'items are big enough to touch', not r['small'], r['small'])
            check(at + 'clear of the step panel and the patient', not r['onPanel'] and not r['covered'], r)
            pg.evaluate("()=>{const s=__ICT.casePlayer.scene;s.posture?.('lying');__ICT.R.flyTo('site')}"); pg.wait_for_function('()=>!__ICT.casePlayer.scene.moving', timeout=30000); pg.wait_for_function('()=>!__ICT.R.tweening', timeout=30000); pg.wait_for_timeout(150) # the view the app moves to for looking at and treating the site
            check(at + 'the tray does not cover the site when the view moves in on it', pg.evaluate("()=>!document.elementFromPoint(...__ICT.casePlayer.scene.screenOf('site'))?.closest('#cpTray')")); pg.evaluate("()=>{__ICT.casePlayer.scene.posture?.('sitting');__ICT.R.flyTo('full')}"); pg.wait_for_function('()=>!__ICT.R.tweening&&!__ICT.casePlayer.scene.moving', timeout=30000)
            if SHOTS: pg.screenshot(path=os.path.join(SHOTS, f'{t}-{w}x{h}.png'))
        if t == 'derm': # by finger, on a tablet: the gloves, which were out of reach at this size
            pg.set_viewport_size({'width': 1024, 'height': 768}); pg.wait_for_timeout(500); g = pg.locator('#cpTray [data-tool="gloves"]').bounding_box(); x, y = pg.evaluate('()=>__ICT.casePlayer.scene.screenOf("torso")'); cdp = ctx.new_cdp_session(pg)
            for kind, at in (('touchStart', [(g['x'] + g['width'] / 2, g['y'] + g['height'] / 2)]), ('touchMove', [(g['x'], g['y'] - 60)]), ('touchMove', [(x, y)]), ('touchEnd', [])): cdp.send('Input.dispatchTouchEvent', {'type': kind, 'touchPoints': [{'x': a, 'y': c} for a, c in at]})
            pg.wait_for_timeout(200); check('derm 1024x768: a finger drags the gloves onto the patient', pg.evaluate('()=>__ICT.casePlayer.run.a.gloves') is True)
        check(t + ': no page errors', not errs, '; '.join(errs)); ctx.close()
    b.close()
print(f'\n{len(fails)} FAILED' if fails else '\nALL PASS'); sys.exit(1 if fails else 0)
