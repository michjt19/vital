# landing_pictures.py — retakes the three step pictures on the landing page (engine/src/assets/landing/learn, test, missed .webp) from the
# skin task in the shipped build. Run it after a design change, from the repo root, after npm run build:
#   python ict-sim-engine/tests/landing_pictures.py [folder]     (no folder = straight into the assets)
# Each is a plain cut of a real screen, 748 x 376. Lines that the edge would cut in half are left out: the buttons above and the "Why" box
# below in the first picture, and the sentence under "Wrong treatment" in the last.
import base64, os, pathlib, sys
HERE = pathlib.Path(__file__).resolve().parent; OUT = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else HERE.parent / 'engine/src/assets/landing'
os.environ['ICT_URL'] = (HERE.parent / 'engine/dist/ict_sim_engine.html').as_uri(); sys.argv = [sys.argv[0], 'none']
exec((HERE / 'derm_ui.py').read_text(encoding='utf-8').split('with sync_playwright()')[0]) # the skin task's own test drives the run
W, H = 748, 376

def screen(b, w, h, wide): # wide = how many page pixels the picture covers, so it comes out W pixels wide
    ctx = b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=W / wide, reduced_motion='reduce'); login_stub(ctx); mock(ctx); pg = ctx.new_page(); skip_onb(pg, 'light'); return pg
def save(pg, name, x, y, wide):
    png = pg.screenshot(clip={'x': x, 'y': y, 'width': wide, 'height': wide * H / W}); t = pg.context.new_page()
    url = t.evaluate("async ([b,w,h])=>{const i=new Image();i.src='data:image/png;base64,'+b;await i.decode();const c=document.createElement('canvas');c.width=w;c.height=h;c.getContext('2d').drawImage(i,0,0,w,h);return c.toDataURL('image/webp',0.9)}", [base64.b64encode(png).decode(), W, H])
    data = base64.b64decode(url.split(',')[1]); (OUT / f'{name}.webp').write_bytes(data); print(f'{name}.webp {len(data)} bytes'); t.close()
def box(pg, sel): return pg.locator(sel).first.bounding_box()

with sync_playwright() as p:
    b = p.chromium.launch(args=ARGS)
    pg = screen(b, 1440, 900, 374); launch(pg, 'instructional', 'A'); pg.wait_for_timeout(500)
    rail, how = box(pg, '#cpPanel .cp-rail'), box(pg, '#cpPanel .cp-how'); pg.add_style_tag(content='#cpPanel header,#cpPanel .cp-why{visibility:hidden}')
    save(pg, 'learn', rail['x'] + rail['width'] / 2 - 187, (rail['y'] + how['y'] + how['height']) / 2 - 94, 374); pg.context.close()
    pg = screen(b, 1440, 900, 374); launch(pg, 'evaluation', 'B'); pg.wait_for_timeout(500); first = box(pg, '#cpPanel [data-cp="open"]')
    save(pg, 'test', first['x'] + first['width'] / 2 - 187, 22, 374); pg.context.close()
    pg = screen(b, 1440, 900, 356); evaluate_run(pg, 'B', 'antibiotic'); finish_eval(pg, 'antibiotic', 'provider', FOUND['B']) # one measure missed: wrong treatment
    pg.set_viewport_size({'width': 374, 'height': 844}); pg.wait_for_timeout(500); pg.evaluate("()=>{document.querySelectorAll('#cpPanel details').forEach(d=>{d.open=false});document.querySelector('#cpPanel .cp-body').scrollTop=0}"); pg.add_style_tag(content='#cpPanel .cp-fixes p{visibility:hidden}'); pg.wait_for_timeout(200) # phone width: the lines fit the picture
    panel, name = box(pg, '#cpPanel'), box(pg, '#cpPanel .cp-fixes b'); save(pg, 'missed', panel['x'] + panel['width'] / 2 - 178, name['y'] + name['height'] + 17 - 356 * H / W, 356); b.close()
if fails: sys.exit('the run did not go as planned: ' + '; '.join(fails))
