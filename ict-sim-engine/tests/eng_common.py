import math
import os, pathlib, re, json, time
from urllib.parse import urlparse
from urllib.request import url2pathname
# Points at ../engine/dist/ict_sim_engine.html relative to this file (override with ICT_URL env var)
URL=os.environ.get('ICT_URL', (pathlib.Path(__file__).resolve().parent.parent/'engine'/'dist'/'ict_sim_engine.html').as_uri())
# Software GL (SwiftShader) runs the 3D scene at ~4 fps; a real GPU runs it at 60. Use the GPU on a Windows desktop, software on CI/Linux
# or when ICT_SOFT_GL=1 (same pages either way, only the frame rate differs).
SOFT=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']
ARGS=SOFT if (os.environ.get('CI') or os.environ.get('ICT_SOFT_GL') or os.name!='nt') else ['--use-angle=d3d11','--ignore-gpu-blocklist','--enable-gpu']
def wt(pg): pg.wait_for_function('()=>!__ICT.R.tweening', timeout=90000); pg.wait_for_timeout(150)
def proj(pg,v): return pg.evaluate("v=>{const R=__ICT.R;const p=R.project(v);const r=R.canvas.getBoundingClientRect();return [p.x+r.left,p.y+r.top]}", v)
def ctr(pg,sel):
    b=pg.locator(sel).first.bounding_box(); return (b['x']+b['width']/2,b['y']+b['height']/2)
def drag_path(pg,pts):
    pg.mouse.move(*pts[0]); pg.mouse.down()
    for q in pts[1:]: pg.mouse.move(*q)
    pg.mouse.up()
def drag(pg,a,b,n=16): drag_path(pg,[(a[0]+(b[0]-a[0])*i/n, a[1]+(b[1]-a[1])*i/n) for i in range(n+1)])
def H(pg,k): return pg.evaluate("k=>__ICT.scene.handles(__ICT.S)[k]",k)
def st(pg): return pg.evaluate("()=>{const S=__ICT.S;if(!S)return null;return {step:__ICT.pkg.STEPS[S.stepIdx].id,err:S.totalErrors,failed:S.failed&&S.failed.code,run:S.running}}")
def tool(pg,tid,target):
    wt(pg); t=target() if callable(target) else target; drag(pg, ctr(pg,f'.tool[data-tool={tid}]'), t); pg.wait_for_timeout(250)
# Pass/fail for the walkthroughs. ok() prints one line and remembers a failure; finish() turns failures and page errors
# into the exit code. at() is the usual check: the run stands at this step with this many errors and has not failed.
_failed=[]
def ok(name, cond, detail=''):
    print(('PASS  ' if cond else 'FAIL  ')+name+('' if cond else f'  -> {detail}'), flush=True)
    if not cond: _failed.append(name)
    return bool(cond)
def at(pg, name, step, err=0):
    s=st(pg); return ok(f'{name}: now at {step}, {err} error(s)', s and s['step']==step and s['err']==err and not s['failed'], s)
def failed_as(pg, name, code):
    s=st(pg); return ok(f'{name}: NO-GO with {code}', s and s['failed']==code, s)
def finish(errs=()):
    # login_stub aborts the account server on purpose, so the browser logs a failed load for each of those calls
    real=[e for e in errs if 'Failed to load resource' not in e]
    ok('no page errors', not real, real[:5])
    print(f'{len(_failed)} failed' if _failed else 'all passed'); raise SystemExit(1 if _failed else 0)
def quiz_all_correct(pg):
    for i in range(10):
        a=pg.evaluate("()=>{const q=document.querySelector('#quizBody');return null}")
        ans=pg.evaluate("""()=>{const items=[...document.querySelectorAll('.choice')];return null}""")
        # read correct index via engine bank: find question text
        qa=pg.evaluate("""()=>{const t=document.querySelector('#qh').textContent;const q=__ICT.pkg.QUESTION_BANK.find(x=>x.q===t);return q.a}""")
        pg.click('.choice[data-c="%d"]'%qa); pg.click('[data-q=%s]'%('submit' if i==9 else 'next'))

# Cloud pull reply for an account that has already seen the welcome tour (it is shown once per account; see
# engine/src/onboarding.js). Mocks that answer training_events with [] model a brand-new account, which gets the tour.
ONBOARDED_ROWS=json.dumps([{'payload':{'ts':1765000000000,'type':'onboarding.completed','uuid':'test-onboarded-0001','skipped':True},'created_at':'2026-12-01T00:00:00Z'}])
def skip_onb(pg, theme='dark'): pg.add_init_script("try{const k='ictse.prefs.v1';const p=JSON.parse(localStorage.getItem(k)||'{}');p.onboarded=true;p.theme='%s';localStorage.setItem(k,JSON.stringify(p))}catch(e){}" % theme)
# The task catalog lists only the profile MOS's delivered tasks (none without an MOS); tests that browse it set one.
def set_mos(pg, mos='68W'): pg.add_init_script("try{const k='ictse.prefs.v1';const p=JSON.parse(localStorage.getItem(k)||'{}');p.mos='%s';localStorage.setItem(k,JSON.stringify(p))}catch(e){}" % mos)

OUT_DIR=str(pathlib.Path(__file__).resolve().parent/'out')+os.sep
os.makedirs(OUT_DIR, exist_ok=True)

def login_stub(target):
    """Boot past the auth gate offline: inject a fake Supabase session into localStorage
    (same key derivation as auth_reset.py) and abort Supabase network. target = page or context."""
    page=pathlib.Path(url2pathname(urlparse(URL).path)) if URL.startswith('file:') else pathlib.Path(__file__).resolve().parent.parent/'engine'/'dist'/'ict_sim_engine.html' # the build under test
    html=page.read_text(encoding='utf-8')
    m=re.search(r'https://([a-z0-9]+)\.supabase\.co', html)
    if not m: raise RuntimeError('no supabase ref found in built HTML (build with .env.local first)')
    key='sb-'+m.group(1)+'-auth-token'
    sess={'access_token':'x.y.z','refresh_token':'r','token_type':'bearer','expires_in':3600,'expires_at':int(time.time())+3600,
          'user':{'id':'00000000-0000-4000-8000-000000000001','aud':'authenticated','role':'authenticated','email':'t@example.com','app_metadata':{},'user_metadata':{},'created_at':'2026-12-11T00:00:00Z'}}
    target.add_init_script('localStorage.setItem(%s, %s)'%(json.dumps(key),json.dumps(json.dumps(sess))))
    target.route('**/*supabase*/**', lambda r: r.abort())
    target.route('**/auth/**', lambda r: r.abort())

def graded(pg):
    """End a sick-call Evaluation run, then open every folded part of the results so tests can read them."""
    pg.click('#cpPanel [data-cp="go"]'); pg.evaluate("()=>document.querySelectorAll('#cpPanel details').forEach(d=>{d.open=true})")
