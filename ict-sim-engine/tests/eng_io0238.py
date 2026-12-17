# eng_io0238.py — ICT 081-000-0238 Place an Intraosseous Device (content 081-000-0238.md, decisions D11, D14, D16-D18)
# in the built app. Real input routes (tray drags, step-card buttons, panels, canvas gestures, hold button):
#   A. GO run: V1, right humerus, every step by hand; guide pause excluded from the hidden 3:00 IO timer; exactly 180 s passes.
#   B. Critical miss (bag and tubing not ready) fixes NO-GO; the run continues to the end; measures in the AAR.
#   C. Contraindicated site: the finding appears only when assessed; inserting there is CONTRA_SITE (critical, M2).
#   D. V5 / V6: correct decision = decision-only practice result (never GO); M2/M3 N/A.
#   E. 3:00 boundary: 180.1 s active is OVER_TIME (critical, M2).
#   F. Old records (io-0237, S1-S14 step ids, no critical flag) still render in Records and the lane AAR.
# Run from repo root after a build: python ict-sim-engine/tests/eng_io0238.py   (exit code = result)
import json, math, os, sys, time
sys.stdout.reconfigure(encoding='utf-8')
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from eng_common import *
from playwright.sync_api import sync_playwright

DAY = 86400000; NOW = int(time.time() * 1000)
fails = []
def check(name, cond, extra=''):
    print(('PASS ' if cond else 'FAIL ') + name + (f'  [{extra}]' if extra and not cond else ''), flush=True)
    if not cond: fails.append(name)

OLD = [{'id': 1, 'uuid': 'r1', 'type': 'lane.started', 'session': 'oldIO', 'lane': 'L9', 'title': 'Old IO lane', 'order': ['io-0237'], 'limit': 600, 'randomize': False, 'seed': 1, 'source': 'self', 'ts': NOW - 5 * DAY},
       {'id': 2, 'uuid': 'r2', 'type': 'run.completed', 'ict': 'io-0237', 'mode': 'evaluation', 'go': False, 'time': 95, 'errors': 2, 'reason': 'OVERDRILL', 'lane': 'oldIO',
        'errorLog': [{'step': 'S5', 'code': 'WRONG_ZONE'}, {'step': 'S6', 'code': 'OVERDRILL'}], 'ts': NOW - 5 * DAY + 1000},
       {'id': 3, 'uuid': 'r3', 'type': 'run.completed', 'ict': 'io-0238', 'mode': 'evaluation', 'go': False, 'time': 80, 'errors': 1, 'reason': 'NO_BSI', 'errorLog': [{'step': 'S1', 'code': 'NO_BSI'}], 'ts': NOW - 4 * DAY}]

def js(pg, expr, arg=None): return pg.evaluate(expr, arg) if arg is not None else pg.evaluate(expr)
def S(pg, k): return pg.evaluate(f"()=>__ICT.S.{k}")
def sid(pg): return pg.evaluate("()=>__ICT.S && __ICT.pkg.STEPS[__ICT.S.stepIdx].id")
def sa(pg, a): pg.wait_for_selector(f'#inst [data-sa="{a}"]', timeout=20000); pg.click(f'#inst [data-sa="{a}"]'); pg.wait_for_timeout(200)
def pp(pg, a): pg.wait_for_selector(f'#panel:not([hidden]) [data-p="{a}"]', timeout=20000); pg.click(f'#panel [data-p="{a}"]'); pg.wait_for_timeout(150)
def drop(pg, tid, world):
    wt(pg); pg.locator(f'.tool[data-tool={tid}]').scroll_into_view_if_needed(); t = world() if callable(world) else world
    drag(pg, ctr(pg, f'.tool[data-tool={tid}]'), proj(pg, t) if len(t) == 3 else t); pg.wait_for_timeout(250)
def zone(pg, z): return ctr(pg, f'.zone[data-zone={z}]')
def start(pg, mode, setup, seed=11):
    pg.evaluate("a=>__ICT.runner.startSim(a[0],null,{seed:a[2],setup:a[1]})", [mode, setup, seed]); pg.wait_for_timeout(400); wt(pg)
def debrief(pg): pg.wait_for_selector('#s-debrief:not([hidden])', timeout=60000); return pg.inner_text('#debriefBody')
def last_run(pg): return pg.evaluate("()=>__ICT.store.events.filter(e=>e.type==='run.completed').pop()")
def skip_to_end(pg):
    for _ in range(80):
        if not pg.evaluate("()=>__ICT.S.running"): return
        pg.keyboard.press('d'); pg.click('#dbgSkip'); pg.keyboard.press('d'); pg.wait_for_timeout(120)
HAND0 = "()=>__ICT.A.handPos('r',0)"
FOREARM = "()=>{const A=__ICT.A,h=A.handPos('r',0),s=A.SHOULDER.r;return A.add(h,A.scl(A.sub(s,h),0.38))}"
SITE = "id=>__ICT.A.siteGeom(id,__ICT.S.pose).pos"

def assess_and_decide(pg, choice, vein=True):
    drop(pg, 'palpate', js(pg, HAND0))                                     # N1 radial pulse (finding revealed)
    if vein: drop(pg, 'palpate', js(pg, FOREARM))                          # N3 vein check
    sa(pg, 'decide'); pp(pg, choice)                                       # N4

def prep(pg, site='R_HU', ready=True):
    sa(pg, 'kit')                                                          # P1 (IO timer starts: first M2 input)
    sa(pg, 'fluid')                                                        # P2
    for a in (['bag:NS', 'clamp', 'covers', 'spike', 'hang', 'chamber', 'prime'] if ready else ['bag:NS', 'covers', 'spike', 'prime']): pp(pg, a)
    pp(pg, 'ready'); sa(pg, 'prime')                                       # P3
    drop(pg, 'palpate', js(pg, SITE, site))                                # X1 site check (finding)
    sa(pg, 'site'); pp(pg, 'site:' + site)                                 # X2

def insert_humerus(pg):
    wt(pg); pts = [proj(pg, js(pg, "p=>__ICT.A.handPos('r',p)", i / 20)) for i in range(21)]; drag_path(pg, pts); pg.wait_for_timeout(300)   # HU1
    drop(pg, 'palpate', js(pg, SITE, 'R_HU'))                              # HU2
    drop(pg, 'alcohol', js(pg, SITE, 'R_HU'))                              # HU3
    drop(pg, 'cartY', zone(pg, 'hands'))                                   # HU4
    sa(pg, 'uncap')                                                        # HU5
    drop(pg, 'driver', js(pg, SITE, 'R_HU'))                               # HU6 driver on the site ...
    drop(pg, 'steady', js(pg, SITE, 'R_HU'))                               # ... and the steadying hand on the upper arm
    wt(pg); tgt = js(pg, "()=>{const A=__ICT.A,S=__ICT.S;return A.add(S.seatPos,A.scl(A.targetDir(S.site,S.pose,45),-0.13))}")
    drag(pg, proj(pg, H(pg, 'driverTop')), proj(pg, tgt), 20); pg.wait_for_timeout(300)                                                       # HU7 aim
    wt(pg); bd = H(pg, 'driverPush'); u = H(pg, 'u'); drag(pg, proj(pg, bd), proj(pg, [bd[i] - u[i] * 0.04 for i in range(3)]), 16); pg.wait_for_timeout(300)   # HU8

def finish_humerus(pg, timer_end=None, guide_pause=False):
    wt(pg); c = ctr(pg, '#holdBtn'); pg.mouse.move(*c); pg.mouse.down()                                                                       # HU9 drill
    for _ in range(400):
        d = js(pg, "()=>[__ICT.S.depthMm,__ICT.S.cortexMm]")
        if d[0] >= d[1] + 1.0: break
        pg.wait_for_timeout(40)
    pg.mouse.up(); pg.wait_for_timeout(300)
    wt(pg); bd = H(pg, 'driverBody'); u = H(pg, 'u'); drag(pg, proj(pg, bd), proj(pg, [bd[i] + u[i] * 0.09 for i in range(3)])); pg.wait_for_timeout(300)   # HU10 driver off
    wt(pg); hub = H(pg, 'hub'); u = H(pg, 'u'); cap = H(pg, 'stylet'); e1 = [u[2], 0, -u[0]]; l = math.hypot(*e1); e1 = [x / l for x in e1]
    e2 = [u[1] * e1[2] - u[2] * e1[1], u[2] * e1[0] - u[0] * e1[2], u[0] * e1[1] - u[1] * e1[0]]
    drag_path(pg, [proj(pg, cap)] + [proj(pg, [hub[k] + (e1[k] * math.cos(a) + e2[k] * math.sin(a)) * 0.02 for k in range(3)]) for a in [i * 0.25 for i in range(48)]]); pg.wait_for_timeout(300)   # stylet out
    wt(pg); drag(pg, proj(pg, H(pg, 'styletCarry')), proj(pg, H(pg, 'sharps')), 20); pg.wait_for_timeout(300)                              # HU11
    drop(pg, 'stab', lambda: H(pg, 'hub'))                                                                                                   # HU12
    drop(pg, 'extP', lambda: H(pg, 'hub'))                                                                                                   # HU13
    drop(pg, 'syringe', lambda: H(pg, 'port'))                                                                                               # HU14 attach ...
    wt(pg); a = H(pg, 'plunger'); e = H(pg, 'plungerEmpty'); f = H(pg, 'plungerFull')
    drag(pg, proj(pg, a), proj(pg, [e[i] + (e[i] - f[i]) * 0.15 for i in range(3)]), 16); pg.wait_for_timeout(300)                          # ... aspirate
    if guide_pause:
        pg.click('#simGuideBtn'); pg.wait_for_timeout(200); t0 = S(pg, 'simTime'); pg.wait_for_timeout(1500); t1 = S(pg, 'simTime'); pg.click('#sgClose'); pg.wait_for_timeout(200)
        check('guide: sim clock stopped while the Simulation Guide was open', abs(t1 - t0) < 1e-9, (t0, t1))
    wt(pg)
    # HU15 flush, dispatched synchronously so the timer window is exact: sim time and timer start are set in the same task.
    r = pg.evaluate("""te=>{const S=__ICT.S,R=__ICT.R,c=R.canvas,H=__ICT.scene.handles(S);c.setPointerCapture=()=>{};
      if(te){const T=Math.ceil(S.simTime);S.simTime=T;S.timers.io.t0=T-te;}
      const P=(v)=>{const p=R.project(v),b=c.getBoundingClientRect();return [p.x+b.left,p.y+b.top]};
      const a=P(H.plunger),f=H.plungerFull,e=H.plungerEmpty,z=P([f[0]+(f[0]-e[0])*0.1,f[1]+(f[1]-e[1])*0.1,f[2]+(f[2]-e[2])*0.1]);
      const ev=(t,x,y)=>c.dispatchEvent(new PointerEvent(t,{pointerId:1,clientX:x,clientY:y,bubbles:true,cancelable:true,button:0,buttons:t==='pointerup'?0:1,isPrimary:true,pointerType:'mouse'}));
      ev('pointerdown',a[0],a[1]);for(let i=1;i<=12;i++)ev('pointermove',a[0]+(z[0]-a[0])*i/12,a[1]+(z[1]-a[1])*i/12);ev('pointerup',z[0],z[1]);
      return {flush:S.flushMl,tm:S.timers.io,step:__ICT.pkg.STEPS[S.stepIdx].id};}""", timer_end)
    print('  flush', r, flush=True)
    drop(pg, 'palpate', lambda: H(pg, 'hub')); pp(pg, 'ok')                                                                                 # HU16
    sa(pg, 'next'); pp(pg, 'blood')                                                                                                         # HU17 (V1: blood on hand)
    drop(pg, 'sf600', zone(pg, 'record'))                                                                                                   # DOC1
    sa(pg, 'entry'); tm = js(pg, "()=>__ICT.A.clockString(__ICT.S.insertedAt)")                                                             # DOC2
    pg.select_option('#panel [data-f=site]', 'R_HU'); pg.select_option('#panel [data-f=time]', tm)
    pg.check('#panel input[data-f=given][value=flush]'); pg.check('#panel input[data-f=given][value=blood]'); pp(pg, 'submit')

with sync_playwright() as p:
    b = p.chromium.launch(args=ARGS)
    ctx = b.new_context(viewport={'width': 1440, 'height': 960}); login_stub(ctx)
    ctx.route('**/rest/v1/**', lambda r: r.fulfill(status=204, body='') if r.request.method != 'GET' else r.fulfill(status=200, content_type='application/json', body='[]'))
    ctx.add_init_script('localStorage.setItem("ictse.events.v1", %s)' % json.dumps(json.dumps({'schema': 1, 'learner': {'id': 'L-TEST', 'name': 'Tester', 'unit': '', 'rank': ''}, 'events': OLD})))
    pg = ctx.new_page(); skip_onb(pg, 'light'); set_mos(pg); errs = []
    pg.on('pageerror', lambda e: errs.append('PAGEERROR ' + str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)

    # ---------- F. old records ----------
    pg.goto(URL + '#records'); pg.wait_for_selector('#recAct', timeout=60000); pg.wait_for_timeout(500)
    act = pg.inner_text('#recAct')
    check('old records: io-0237 / io-0238 S-id runs listed under the current package', act.count('Place an IO device') >= 2 and 'io-0237' not in act, act[:300])
    pg.goto(URL + '#lanes-oldIO'); pg.wait_for_selector('#lnAar', timeout=20000); pg.wait_for_timeout(300); aar = pg.inner_text('#lnAar')
    check('old records: lane AAR maps S6 to the current step (former step S6) and keeps the stored code title', 'Humerus — Drill (former step S6)' in aar and 'Drilled past the give' in aar, aar[:600])
    check('old records: retired WRONG_ZONE still titled; no critical flag shown when the record has none', 'PPE placed on the wrong area' in aar and '(critical)' not in aar, aar[:600])

    pg.goto(URL + '#ict-io-0238'); pg.wait_for_selector('#iStart', timeout=60000)
    check('task page: Evaluation copy says the run continues after a critical miss', 'continues to the end' in pg.inner_text('#introBody'))

    # ---------- D. V5 decision-only ----------
    start(pg, 'evaluation', {'variant': 'V5', 'contra': {}})
    check('V5: no finding shown before assessment (D11)', S(pg, 'findings.length') == 0)
    drop(pg, 'palpate', js(pg, HAND0)); sa(pg, 'talk')
    f = js(pg, "()=>__ICT.S.findings.map(f=>f.text).join(' | ')")
    check('V5: radial pulse and mental status revealed only after the actions', '88 /min' in f and 'swallows normally' in f, f)
    sa(pg, 'decide'); pp(pg, 'none'); t = debrief(pg); rc = last_run(pg)
    check('V5: correct "no IV/IO" = decision-only practice result, never GO', rc.get('result') == 'decision-only' and rc['go'] is False and rc['measures'] == {'M1': 'GO', 'M2': 'N/A', 'M3': 'N/A'}, rc)
    check('V5: AAR heads the run as decision-only', 'decision-only' in t.lower(), t[:300])
    check('records: decision-only labelled in the activity feed', 'Decision-only practice' in pg.evaluate("()=>{location.hash='#records';return new Promise(r=>setTimeout(()=>r(document.querySelector('#recAct').innerText),1500))}"))
    pg.goto(URL + '#ict-io-0238'); pg.wait_for_selector('#iStart', timeout=60000)

    # ---------- D. V6 decision-only; wrong decision → M1 NO-GO ----------
    start(pg, 'evaluation', {'variant': 'V6', 'contra': {}}); assess_and_decide(pg, 'iv'); debrief(pg); rc = last_run(pg)
    check('V6: IV with a vein readily obtainable = decision-only', rc.get('result') == 'decision-only' and rc['go'] is False and rc['measures']['M1'] == 'GO', rc)
    start(pg, 'evaluation', {'variant': 'V6', 'contra': {}}); drop(pg, 'palpate', js(pg, HAND0)); sa(pg, 'decide'); pp(pg, 'none'); debrief(pg); rc = last_run(pg)
    check('V6: "no access" is NEED_MISSED (critical, M1) → NO-GO', rc['go'] is False and 'result' not in rc and rc['measures']['M1'] == 'NO-GO' and any(e['code'] == 'NEED_MISSED' and e['critical'] for e in rc['errorLog']), rc)

    # ---------- A. GO run (V1, right humerus), guide pause, exactly 180 s active ----------
    start(pg, 'evaluation', {'variant': 'V1', 'contra': {}})
    assess_and_decide(pg, 'io'); check('GO run: M1 done, IO decision recorded', S(pg, 'decision') == 'io' and sid(pg) == 'P1', sid(pg))
    prep(pg); check('GO run: site chosen, timer started at the first M2 action', S(pg, 'site') == 'R_HU' and js(pg, "()=>!!__ICT.S.timers.io"), sid(pg))
    insert_humerus(pg); print('  after HU8', sid(pg), S(pg, 'errorLog'), flush=True)
    finish_humerus(pg, timer_end=180, guide_pause=True); t = debrief(pg); rc = last_run(pg)
    check('GO run: GO with every measure GO and no errors', rc['go'] is True and rc['measures'] == {'M1': 'GO', 'M2': 'GO', 'M3': 'GO'} and rc['errors'] == 0, {k: rc.get(k) for k in ('go', 'measures', 'errorLog')})
    tio = (rc.get('timers') or {}).get('io', {})
    check('3:00 boundary: exactly 180 s active passes', tio.get('active') == 180 and tio.get('over') is False and tio.get('done') is True, tio)
    check('timer: Simulation Guide pause reported separately, not counted', tio.get('paused', 0) >= 1.0 and 'not counted' in pg.inner_text('#timerLines'), tio)
    check('AAR: measures table, first-run label, run notes', pg.locator('#measureTable').count() == 1 and 'Evaluation run' in pg.inner_text('#evalRunLabel') and 'Scenario: Hemorrhagic shock' in t, t[:400])
    check('record: additive fields only (variant info), stored step ids are current ids', rc.get('info', {}).get('variant') == 'V1' and rc['ict'] == 'io-0238')

    # ---------- B. critical miss continues to the end → NO-GO ----------
    start(pg, 'evaluation', {'variant': 'V1', 'contra': {}})
    assess_and_decide(pg, 'io'); prep(pg, ready=False)
    check('critical miss: result fixed NO-GO, run keeps going (D17 L2(b))', S(pg, 'running') is True and S(pg, 'failed.code') == 'TUBING_NOT_PREPARED' and sid(pg) == 'HU1', sid(pg))
    skip_to_end(pg); t = debrief(pg); rc = last_run(pg)
    check('critical miss: NO-GO, M2 NO-GO, reason stored, every miss listed', rc['go'] is False and rc['measures']['M2'] == 'NO-GO' and rc['measures']['M1'] == 'GO' and rc.get('reason') == 'TUBING_NOT_PREPARED' and 'Bag and tubing not made ready' in t, rc)

    # ---------- C. contraindicated site ----------
    start(pg, 'evaluation', {'variant': 'V2', 'contra': {'R_HU': 'fracture'}})
    assess_and_decide(pg, 'io'); prep(pg)
    f = js(pg, "()=>__ICT.S.findings.map(f=>f.text).join(' | ')")
    check('contra: finding revealed by the site check', 'Right humerus: Obvious deformity of this bone.' in f, f)
    insert_humerus(pg)
    el = S(pg, 'errorLog'); check('contra: CONTRA_SITE logged at insertion (critical, run continues)', any(e['code'] == 'CONTRA_SITE' and e['critical'] for e in el) and S(pg, 'running') is True, el)
    skip_to_end(pg); t = debrief(pg); rc = last_run(pg)
    check('contra: NO-GO on M2; AAR states the finding and the WARNING item', rc['measures']['M2'] == 'NO-GO' and 'Obvious deformity of this bone.' in t and 'fracture of the target bone' in t, t[:600])

    # ---------- E. over the 3:00 limit ----------
    start(pg, 'evaluation', {'variant': 'V1', 'contra': {}})
    assess_and_decide(pg, 'io'); sa(pg, 'kit')
    for _ in range(60):
        if sid(pg) == 'HU15': break
        pg.keyboard.press('d'); pg.click('#dbgSkip'); pg.keyboard.press('d'); pg.wait_for_timeout(120)
    wt(pg)
    r = pg.evaluate("""()=>{const S=__ICT.S,R=__ICT.R,c=R.canvas,H=__ICT.scene.handles(S);c.setPointerCapture=()=>{};const T=Math.ceil(S.simTime);S.simTime=T;S.timers.io.t0=T-180.1;
      const P=(v)=>{const p=R.project(v),b=c.getBoundingClientRect();return [p.x+b.left,p.y+b.top]};const a=P(H.plunger),f=H.plungerFull,e=H.plungerEmpty,z=P([f[0]+(f[0]-e[0])*0.1,f[1]+(f[1]-e[1])*0.1,f[2]+(f[2]-e[2])*0.1]);
      const ev=(t,x,y)=>c.dispatchEvent(new PointerEvent(t,{pointerId:1,clientX:x,clientY:y,bubbles:true,cancelable:true,button:0,buttons:t==='pointerup'?0:1,isPrimary:true,pointerType:'mouse'}));
      ev('pointerdown',a[0],a[1]);for(let i=1;i<=12;i++)ev('pointermove',a[0]+(z[0]-a[0])*i/12,a[1]+(z[1]-a[1])*i/12);ev('pointerup',z[0],z[1]);return S.errorLog.map(e=>e.code)}""")
    check('3:00 boundary: 180.1 s active is OVER_TIME (critical, M2)', 'OVER_TIME' in r, r)
    skip_to_end(pg); debrief(pg); rc = last_run(pg)
    check('over time: NO-GO, M2 NO-GO, timer record over', rc['go'] is False and rc['measures']['M2'] == 'NO-GO' and rc['timers']['io']['over'] is True, rc.get('timers'))

    pg.screenshot(path=OUT_DIR + 'engio0238_debrief.png')
    real = [e for e in errs if 'net::' not in e and 'Failed to load resource' not in e and 'supabase' not in e.lower()]
    check('no page errors', not real, real[:5])
    b.close()

print(f'{len(fails)} FAILED' if fails else 'ALL PASSED')
sys.exit(1 if fails else 0)
