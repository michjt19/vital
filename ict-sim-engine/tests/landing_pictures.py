# landing_pictures.py — retakes the three step pictures on the landing page (engine/src/assets/landing/learn, test, missed .webp) from
# the shipped build. Run it after a design change, from the repo root, after npm run build:
#   python ict-sim-engine/tests/landing_pictures.py [learn] [test] [missed] [folder]     (no name = all three, no folder = straight into the assets)
# Each is a whole computer screen, 1440 x 900 saved at 1400 x 875, from a different task with a different patient:
#   learn  = dental emergencies, coached: the coach corrects a mistake (gauze for a patient who is not bleeding)
#   test   = gynecological complaint, Evaluation: the action list, no hints
#   missed = dermatological complaint, results of an Evaluation with one measure missed: wrong treatment
# Each task's own test drives its run. Only a passing message, such as a new badge, is left out of the picture.
import base64, os, pathlib, sys
HERE = pathlib.Path(__file__).resolve().parent; NAMES = ('learn', 'test', 'missed'); args = sys.argv[1:]
want = [a for a in args if a in NAMES] or NAMES; OUT = pathlib.Path(next((a for a in args if a not in NAMES), HERE.parent / 'engine/src/assets/landing'))
os.environ['ICT_URL'] = (HERE.parent / 'engine/dist/ict_sim_engine.html').as_uri(); sys.path.insert(0, str(HERE)); sys.argv = [sys.argv[0], 'none']
from playwright.sync_api import sync_playwright
W, H = 1400, 875

def task(name): # the helpers of a task's own test, without running its checks
    ns = {'__file__': str(HERE / f'{name}_ui.py'), '__name__': name}; exec((HERE / f'{name}_ui.py').read_text(encoding='utf-8').split('with sync_playwright()')[0], ns); return ns
def screen(b, t):
    ctx = b.new_context(viewport={'width': 1440, 'height': 900}, device_scale_factor=2, reduced_motion='reduce'); t['login_stub'](ctx); t['mock'](ctx); pg = ctx.new_page(); t['skip_onb'](pg, 'light'); return pg
def save(pg, name):
    pg.add_style_tag(content='.toast{display:none!important}'); pg.wait_for_timeout(500); png = pg.screenshot(); t = pg.context.new_page()
    url = t.evaluate("async ([b,w,h])=>{const i=new Image();i.src='data:image/png;base64,'+b;await i.decode();const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d');g.imageSmoothingQuality='high';g.drawImage(i,0,0,w,h);return c.toDataURL('image/webp',0.86)}", [base64.b64encode(png).decode(), W, H])
    data = base64.b64decode(url.split(',')[1]); (OUT / f'{name}.webp').write_bytes(data); print(f'{name}.webp {len(data)} bytes'); pg.context.close()

bad = []
with sync_playwright() as p:
    b = p.chromium.launch(args=task('derm')['ARGS'])
    if 'learn' in want:
        t = task('dental'); pg = screen(b, t); t['start'](pg, 'instructional', 'A'); pg.click('#cpTray [data-tool="gloves"]')
        for v in ('voice', 'breath'): t['pick'](pg, 'airway', v)
        t['drag'](pg, 'gauze')
        if 'not bleeding' not in t['fix'](pg): bad.append('learn: no correction on the screen')
        save(pg, 'learn')
    if 'test' in want:
        t = task('gyn'); pg = screen(b, t); t['start'](pg, 'evaluation', 'A')
        if t['h2'](pg) != 'Choose an action': bad.append('test: not on the action list')
        save(pg, 'test')
    if 'missed' in want:
        t = task('derm'); pg = screen(b, t); t['evaluate_run'](pg, 'B', 'antibiotic'); t['finish_eval'](pg, 'antibiotic', 'provider', t['FOUND']['B']); bad += t['fails']
        if 'You missed 1 of 4 measures' not in pg.inner_text('#cpPanel'): bad.append('missed: not one missed measure')
        save(pg, 'missed')
    b.close()
if bad: sys.exit('the run did not go as planned: ' + '; '.join(bad))
