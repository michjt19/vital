# idle_ui.py — the page does no work nobody sees, in the built page (always dist/). Mocked Supabase REST (no network).
#   pictures  each page fetches only the photos it shows
#   task      a sick-call scene is drawn again when something happens or moves, and rests when nothing does
#   lane      the picture behind a lane's start page is drawn at a third of the rate; a running lane is drawn in full
# Run from repo root after a build: python ict-sim-engine/tests/idle_ui.py [part ...]   (exit code = result)
import functools, http.server, os, pathlib, sys, threading
sys.stdout.reconfigure(encoding='utf-8'); sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from playwright.sync_api import sync_playwright
from eng_common import ARGS, login_stub, skip_onb, set_mos, ONBOARDED_ROWS
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
class Files(http.server.ThreadingHTTPServer):
    request_queue_size = 128
    def handle_error(self, *a): pass
srv = Files(('127.0.0.1', 0), functools.partial(Quiet, directory=str(pathlib.Path(__file__).resolve().parent.parent / 'engine' / 'dist'))); threading.Thread(target=srv.serve_forever, daemon=True).start()
SITE = f'http://127.0.0.1:{srv.server_port}/ict_sim_engine.html'
fails = []
def check(name, cond, extra=''):
    print(('PASS ' if cond else 'FAIL ') + name + (f'  [{extra}]' if extra != '' and not cond else ''), flush=True)
    if not cond: fails.append(name)
# Counts the pictures drawn on the screen: a frame counts once, however many objects are in it. Drawing into an off-screen picture (a thumbnail) does not count.
COUNT = """(()=>{const P=WebGL2RenderingContext.prototype;let off=false,drew=false;window.__pictures=0;window.__frames=0;const bind=P.bindFramebuffer;P.bindFramebuffer=function(t,f){off=!!f;return bind.call(this,t,f)};
  for(const k of ['drawElements','drawArrays']){const f=P[k];P[k]=function(...a){if(!off)drew=true;return f.apply(this,a)}}
  const raf=requestAnimationFrame.bind(window),tick=()=>{window.__frames++;if(drew)window.__pictures++;drew=false;raf(tick)};raf(tick)})()"""
def page(b, at, signed_in=True):
    c = b.new_context(viewport={'width': 1280, 'height': 800}); signed_in and login_stub(c)
    c.route('**/rest/v1/**', lambda r: r.fulfill(status=204, body='') if r.request.method != 'GET' else r.fulfill(status=200, content_type='application/json', body=ONBOARDED_ROWS if 'training_events' in r.request.url else '[]'))
    pg = c.new_page(); skip_onb(pg, 'light'); set_mos(pg); pg.add_init_script(COUNT); pg.errs = []; pg.got = []; pg.on('pageerror', lambda e: pg.errs.append(str(e))); pg.on('request', lambda r: '/assets/' in r.url and pg.got.append(r.url.split('/assets/')[1]))
    pg.goto(SITE + at); pg.wait_for_selector('#boot', state='detached', timeout=60000); return pg
def rate(pg, sec=2, during=None): # pictures drawn, out of 60 the screen could show
    a = pg.evaluate('()=>[__pictures,__frames]'); during() if during else pg.wait_for_timeout(sec * 1000); z = pg.evaluate('()=>[__pictures,__frames]'); return round(60 * (z[0] - a[0]) / max(1, z[1] - a[1]), 1)

def pictures(b):
    for at in ('#dashboard', '#catalog', '#records'): pg = page(b, at); pg.wait_for_timeout(1200); check(f'{at} fetches no photo', not [x for x in pg.got if x.endswith('.webp')], pg.got); pg.context.close()
    pg = page(b, '#lanes'); shown = "()=>[...document.querySelectorAll('#lnPick img')].every(i=>i.complete&&i.naturalWidth>0)"; pg.wait_for_timeout(1500); check('#lanes shows both of its photos, and fetches no other', pg.evaluate(shown) and sorted(pg.got) == ['lanes/medical.webp', 'lanes/trauma.webp'], pg.got); pg.context.close()
    pg = page(b, '#landing', False); pg.wait_for_timeout(800); check('the start page fetches no lane photo', not [x for x in pg.got if x.startswith('lanes/')], pg.got)
    for i in range(pg.locator('#v-landing img').count()): pg.locator('#v-landing img').nth(i).scroll_into_view_if_needed(); pg.wait_for_timeout(250)
    check('and shows every photo of its own once it is reached', pg.evaluate("()=>[...document.querySelectorAll('#v-landing img')].every(i=>i.complete&&i.naturalWidth>0)"), pg.got); check('pictures: no page errors', not pg.errs, pg.errs); pg.context.close()

def task(b):
    for id_, site in (('derm-0125', 'foot'), ('gi-0239', 'belly')):
        pg = page(b, '#task-' + id_); pg.click('#taskBody [data-mode="instructional"]'); pg.wait_for_selector('#cpPanel [data-cp="begin"]', timeout=60000); pg.wait_for_timeout(3500); r = rate(pg); check(f'{id_}: before Start the empty room rests', r <= 8, r)
        pg.click('#cpPanel [data-cp="begin"]'); r = rate(pg, 0.8); check(f'{id_}: Start is drawn in full', r >= 40, r); pg.wait_for_function('()=>__ICT.casePlayer.scene?.textured()', timeout=60000); pg.wait_for_timeout(3500); r = rate(pg); check(f'{id_}: with nothing moving it rests', 2 <= r <= 8, r)
        def turn(): pg.mouse.move(900, 300); pg.mouse.down(); [(pg.mouse.move(900 + 6 * i, 300), pg.wait_for_timeout(16)) for i in range(40)]; pg.mouse.up()
        r = rate(pg, during=turn); check(f'{id_}: turning the view is drawn in full', r >= 40, r); pg.wait_for_timeout(4000)
        r = rate(pg, during=lambda: (pg.evaluate("()=>__ICT.R.flyTo('site')"), pg.wait_for_function('()=>!__ICT.R.tweening'))); check(f'{id_}: the view moving in by itself is drawn in full', r >= 40, r); pg.wait_for_timeout(4000)
        if site == 'belly': r = rate(pg, during=lambda: (pg.evaluate("()=>__ICT.casePlayer.scene.posture('lying')"), pg.wait_for_function('()=>!__ICT.casePlayer.scene.moving'))); check(f'{id_}: the patient lying back is drawn in full', r >= 40, r); pg.wait_for_timeout(3000)
        # a new size empties the picture: it has to be drawn again at once, never left blank
        n = pg.evaluate("""()=>new Promise((ok)=>{const n=__pictures;__ICT.R.resize();requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok(__pictures-n))))})"""); check(f'{id_}: a new size is drawn at once', n >= 1, n)
        pg.wait_for_timeout(3000); pg.evaluate("()=>{location.hash='#dashboard'}"); pg.wait_for_timeout(500); r = rate(pg, 1); check(f'{id_}: nothing is drawn on Home', r == 0, r); check(f'{id_}: no page errors', not pg.errs, pg.errs); pg.context.close()

def lane(b):
    for kind in ('trauma', 'medical'):
        pg = page(b, '#lane-' + kind); pg.wait_for_function("()=>document.querySelector('[data-tl=test]')?.disabled===false", timeout=60000); pg.wait_for_timeout(5000); r = rate(pg, 3); check(f'{kind}: the start page draws its background at a third of the rate', 5 <= r <= 24, r)
        sharp = pg.evaluate(f'()=>__ICT.{kind}Lane.lane.sharp'); pg.wait_for_timeout(5000); check(f'{kind}: resting does not make the picture less sharp', pg.evaluate(f'()=>__ICT.{kind}Lane.lane.sharp') <= sharp, sharp)
        pg.click('[data-tl=test]'); pg.click('[data-tl=begin]'); pg.wait_for_timeout(1500); r = rate(pg, 3); check(f'{kind}: once it runs it is drawn in full', r >= 28, r); check(f'{kind}: no page errors', not pg.errs, pg.errs); pg.context.close()

PARTS = {'pictures': pictures, 'task': task, 'lane': lane}
with sync_playwright() as p:
    b = p.chromium.launch(args=ARGS)
    for name in sys.argv[1:] or PARTS: PARTS[name](b)
    b.close()
print(f'\n{len(fails)} FAILED' if fails else '\nALL PASS'); sys.exit(1 if fails else 0)
