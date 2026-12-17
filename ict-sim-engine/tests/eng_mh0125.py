# eng_mh0125.py — ICT 081-000-0125 Treat Massive Hemorrhage (content 081-000-0125.md, decisions D11, D14, D16, D17, D19, D20)
# in the built app. Real input routes (tray drags, step-card buttons, panels, canvas gestures, hold button); the camera is
# placed by script so each target is on screen. No instructor skip is used except to finish runs that are already NO-GO.
#   A. Every offered wound type V1–V8 (and the V5 gauze path) is completed by hand to a GO. V1/V3 convert (Profile A),
#      V2 keeps (Profile B).
#   B. A missed NON-critical checklist step is a NO-GO for its measure (D20), stored with nogo, shown as a NO-GO item.
#   C. A critical miss fixes NO-GO and the run continues to the end; Evaluation shows no error notice during the run.
#   D. Sourced 3:00 tourniquet timer: exactly 180 s active passes, 180.1 s is MH_E_TQ3_TIME; Simulation Guide time excluded.
#   E. Convert-or-keep against the frozen key: converting in Profile B and keeping in Profile A are both NO-GO.
# Run from repo root after a build: python ict-sim-engine/tests/eng_mh0125.py [case ...]   (exit code = result)
import math, os, sys, time
sys.stdout.reconfigure(encoding='utf-8')
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from eng_common import *
from playwright.sync_api import sync_playwright

ONLY = sys.argv[1:]
def want(name): return not ONLY or name in ONLY
fails = []
def check(name, cond, extra=''):
    print(('PASS ' if cond else 'FAIL ') + name + (f'  [{extra}]' if extra and not cond else ''), flush=True)
    if not cond: fails.append(name)

T0 = time.time()
def trace(*a):
    if os.environ.get('MH_TRACE'): print(f'   .. {time.time()-T0:6.1f}', *a, flush=True)
def js(pg, expr, arg=None): return pg.evaluate(expr, arg) if arg is not None else pg.evaluate(expr)
def S(pg, k): return pg.evaluate(f"()=>__ICT.S.{k}")
def sid(pg): return pg.evaluate("()=>__ICT.S && __ICT.pkg.STEPS[__ICT.S.stepIdx].id")
def sa(pg, a): trace('sa', a); pg.wait_for_selector(f'#inst [data-sa="{a}"]', timeout=20000); pg.click(f'#inst [data-sa="{a}"]'); pg.wait_for_timeout(120)
def pp(pg, a): trace('pp', a); pg.wait_for_selector(f'#panel:not([hidden]) [data-p="{a}"]', timeout=20000); pg.click(f'#panel [data-p="{a}"]'); pg.wait_for_timeout(120)
def cam(pg, p, off=(0.02, 0.85, 0.03)):
    wt(pg); pg.evaluate("a=>{const R=__ICT.R,p=a[0],o=a[1];R.controls.target.set(...p);R.camera.position.set(p[0]+o[0],p[1]+o[1],p[2]+o[2]);R.controls.update();}", [list(p), list(off)]); pg.wait_for_timeout(220)
def site(pg): return js(pg, "()=>__ICT.A.site(__ICT.S.variant).pos")
def active(pg): return js(pg, "()=>__ICT.A.site(__ICT.S.variant).active")
def joint(pg, b): return js(pg, "b=>__ICT.A.AN.joints[b]", b)
def posed(pg, b): return js(pg, "b=>__ICT.scene.casualty.jointWorld(b).toArray()", b)
def top(pg, p): return js(pg, "p=>__ICT.scene.casualty.probe([p[0],1.2,p[2]],[0,-1,0])", list(p))
def lerp(a, b, t): return [a[i] + (b[i] - a[i]) * t for i in range(3)]
def view(pg, p):
    # camera offset: from above, or along the skin normal for the wounds that face sideways
    n = js(pg, "()=>__ICT.A.site(__ICT.S.variant).n"); v = S(pg, 'variant')
    near = sum((p[i] - site(pg)[i]) ** 2 for i in range(3)) < 0.03 ** 2
    if near and v in ('V4', 'V6'): return (n[0] * 0.6 + 0.01, n[1] * 0.6 + 0.12, n[2] * 0.6)
    return (0.02, 0.85, 0.03)
def drop(pg, tid, p, off=None):
    trace('drop', tid); cam(pg, p, off or view(pg, p)); loc = pg.locator(f'.tool[data-tool={tid}]'); loc.scroll_into_view_if_needed()
    drag(pg, ctr(pg, f'.tool[data-tool={tid}]'), proj(pg, p), 6); pg.wait_for_timeout(160)
def gloves(pg):
    wt(pg); pg.locator('.tool[data-tool=gloves]').scroll_into_view_if_needed(); drag(pg, ctr(pg, '.tool[data-tool=gloves]'), ctr(pg, '.zone[data-zone=hands]'), 6); pg.wait_for_timeout(160)
def handle(pg, key): return js(pg, "k=>{const h=__ICT.scene.handles(__ICT.S)[k];return Array.isArray(h&&h[0])?h[0]:h}", key)
def hold(pg, cond):
    trace('hold', cond); wt(pg); c = ctr(pg, '#holdBtn'); pg.mouse.move(*c); pg.mouse.down()
    pg.wait_for_function(cond, timeout=240000, polling=60); pg.mouse.up(); pg.wait_for_timeout(160)
def start(pg, mode, setup, seed=7):
    pg.evaluate("a=>__ICT.runner.startSim(a[0],null,{seed:a[2],setup:a[1]})", [mode, setup, seed]); pg.wait_for_timeout(400); wt(pg)
def debrief(pg): pg.wait_for_selector('#s-debrief:not([hidden])', timeout=60000); return pg.inner_text('#debriefBody')
def last_run(pg): return pg.evaluate("()=>__ICT.store.events.filter(e=>e.type==='run.completed').pop()")
def skip_to_end(pg):
    for _ in range(80):
        if not pg.evaluate("()=>__ICT.S.running"): return
        pg.keyboard.press('d'); pg.click('#dbgSkip'); pg.keyboard.press('d'); pg.wait_for_timeout(100)
def settle(pg, seconds):
    # move the scenario clock on, as the in-app "keep holding" button does (test shortcut for waiting)
    pg.evaluate("s=>{__ICT.S.simTime+=s}", seconds); pg.wait_for_timeout(150)

# ---------- shared phases ----------
def sweep_and_shock(pg):
    v = S(pg, 'variant'); j = lambda b: joint(pg, b)
    pts = [top(pg, lerp(j('neck_01'), j('head'), 0.25)), top(pg, j('upperarm_l')), js(pg, "()=>__ICT.A.site('V5').pos"),
           top(pg, lerp(j('upperarm_l'), j('thigh_l'), 0.5)[:2] + [j('neck_01')[2]]), top(pg, lerp(j('calf_r'), j('foot_r'), 0.4))]
    for p in pts: drop(pg, 'sweep', p, (0.02, 0.85, 0.03))
    sa(pg, 'sweepBack')
    swept = S(pg, 'swept')
    check(f'{v}: six-region blood sweep recorded', len(swept) == 6, swept)
    sa(pg, 'talk'); drop(pg, 'palpate', top(pg, j('hand_l')))
    check(f'{v}: shock check = mental status + radial pulse', S(pg, 'shock.mental') and S(pg, 'shock.radial'), S(pg, 'shock'))
def core(pg, klass, mat, expose=True, sweep=True):
    v = S(pg, 'variant'); gloves(pg)
    if sweep: sweep_and_shock(pg)
    if v == 'V7':
        a = handle(pg, 'armLift'); cam(pg, a, (0.02, 1.3, 0.03)); q = proj(pg, a); drag(pg, q, (q[0] + 230, q[1] + 120), 12); pg.wait_for_timeout(700)
        check('V7: the arm is lifted by dragging the hand', S(pg, 'armLift') >= 0.8, S(pg, 'armLift'))
    if expose: drop(pg, 'shears', site(pg)); check(f'{v}: wound exposed with the shears', S(pg, 'exposed'))
    drop(pg, 'press', site(pg)); check(f'{v}: direct pressure on the wound', S(pg, 'bridged'))
    sa(pg, 'classify'); pp(pg, 'class:' + klass); pp(pg, 'mat:' + mat)
def place_tq(pg, tool):
    A = js(pg, "()=>{const A=__ICT.A,v=__ICT.S.variant,L=A.limbOf(v);return A.axisPoint(v,L.woundS-0.0635)}")
    drop(pg, tool, top(pg, A))
def set_band(pg):
    # slide the band with the handle until it sits 2.5 in above the wound
    for _ in range(8):
        x = js(pg, "()=>__ICT.A.proxIn(__ICT.S.variant,__ICT.S.tq.s)")
        if abs(x - 2.5) < 0.3: break
        h = handle(pg, 'band'); cam(pg, h, (0.02, 0.6, 0.03))
        t = js(pg, "()=>{const A=__ICT.A,v=__ICT.S.variant,L=A.limbOf(v);return [A.axisPoint(v,__ICT.S.tq.s),A.axisPoint(v,L.woundS-0.0635)]}")
        q = proj(pg, h); a = proj(pg, t[0]); b = proj(pg, t[1])
        drag(pg, q, (q[0] + b[0] - a[0], q[1] + b[1] - a[1]), 6); pg.wait_for_timeout(200)
    sa(pg, 'seat')
def slack(pg):
    h = handle(pg, 'tail'); cam(pg, h, (0.02, 0.6, 0.03)); q = proj(pg, h); drag(pg, q, (q[0] + 200, q[1] + 60), 8); pg.wait_for_timeout(200)
    sa(pg, 'slack')
def twist_to(pg, key, turns):
    k = 'tq2' if key == 'rod2' else 'tq'
    for _ in range(6):
        if S(pg, k + '.turns') >= turns: break
        h = handle(pg, key); c = handle(pg, key + 'Center'); cam(pg, c, (0.001, 0.55, 0.012))
        r = 0.055; a0 = math.atan2(h[0] - c[0], h[2] - c[2])
        pts = [proj(pg, [c[0] + math.sin(a0 + i * 0.75) * r, c[1], c[2] + math.cos(a0 + i * 0.75) * r]) for i in range(int((turns + 0.25) * 8.4) + 2)]
        drag_path(pg, pts); pg.wait_for_timeout(200)
def ratchet_to(pg, clicks):
    for _ in range(6):
        if S(pg, 'tq.clicks') >= clicks: break
        h = handle(pg, 'lever'); cam(pg, h, (0.02, 0.6, 0.03)); q = proj(pg, h)
        drag_path(pg, [q] + [(q[0], q[1] - (60 if i % 2 else 0)) for i in range(1, 9)]); pg.wait_for_timeout(200)
def mark_forehead(pg): drop(pg, 'marker', top(pg, joint(pg, 'head')))
def distal(pg, bone):
    j = joint(pg, bone); drop(pg, 'palpate', top(pg, j))
def pressure(pg, action, waits=6):
    sa(pg, action)
    for _ in range(waits): pp(pg, 'wait')
    pp(pg, 'lift')
def pack(pg, pfx, open_, at, fill, press, look):
    v = S(pg, 'variant'); sa(pg, f'agent:{pfx}-{open_}'); pp(pg, 'agent:Combat Gauze')
    if v == 'V7': sa(pg, 'do:V7-05')
    drop(pg, 'gauze', active(pg)); check(f'{v}: packing starts on the most active bleed', S(pg, 'pack.onSource'))
    hold(pg, '()=>__ICT.S.pack.heightIn>=1.15'); sa(pg, f'packed:{pfx}-{fill}')
    pressure(pg, f'press:{pfx}-{press}')
    if look: drop(pg, 'look', site(pg))
def bandage(pg, pad_after, wrap_id):
    drop(pg, 'bandage', site(pg))
    check(f'{S(pg, "variant")}: pad on the wound', sid(pg) == wrap_id, sid(pg))
    h = handle(pg, 'wrapTail'); cam(pg, h, view(pg, site(pg))); q = proj(pg, h); drag(pg, q, (q[0] + 140, q[1]), 6); pg.wait_for_timeout(200)
    hold(pg, '()=>__ICT.S.wrap && __ICT.S.wrap.turns>=3.3'); sa(pg, 'wrapped:' + wrap_id)
def release(pg):
    sa(pg, 'release')
    pp(pg, 'loosen')
    for _ in range(4): pp(pg, 'wait'); pp(pg, 'loosen')
    pp(pg, 'done')
def conversion(pg):
    sa(pg, 'agent:CV-02'); pp(pg, 'agent:Combat Gauze')
    drop(pg, 'gauze', active(pg)); hold(pg, '()=>__ICT.S.pack && __ICT.S.pack.heightIn>=1.15'); sa(pg, 'packed:CV-04')
    pressure(pg, 'press:CV-05'); sa(pg, 'do:CV-06'); bandage(pg, 'CV-07', 'CV-08'); sa(pg, 'do:CV-09'); release(pg)
def document(pg, typ, agent):
    sa(pg, 'entry'); v = S(pg, 'variant')
    t = js(pg, "()=>__ICT.A.clockString(__ICT.S.appliedAt)")
    rel = js(pg, "()=>__ICT.S.conv&&__ICT.S.conv.released?__ICT.A.clockString(__ICT.S.conv.t1):'none'")
    for k, val in (('type', typ), ('location', v), ('time', t), ('agent', agent), ('release', rel)): pg.select_option(f'#panel [data-f={k}]', val)
    pp(pg, 'submit')
def attach(pg):
    drop(pg, 'dd1380', top(pg, lerp(joint(pg, 'upperarm_l'), joint(pg, 'thigh_l'), 0.45)[:2] + [joint(pg, 'neck_01')[2]]), (0.02, 0.85, 0.03))
def finish(pg, name):
    wt(pg); sa(pg, '__end') if pg.locator('#inst [data-sa=__end]').count() else None
    t = debrief(pg); return t, last_run(pg)
GO4 = {'PM1': 'GO', 'PM2': 'GO', 'PM3': 'GO', 'PM4': 'GO'}
def expect_go(pg, name):
    t, rc = finish(pg, name)
    check(f'{name}: completed by hand to GO, all four measures GO', rc['go'] is True and rc.get('measures') == GO4, {k: rc.get(k) for k in ('go', 'measures', 'errorLog')})
    return t, rc

def run_v1(pg, profile='A', decide='convert', skip_v112=False, timer_end=None, guide=False, expose=True):
    start(pg, 'evaluation', {'variant': 'V1', 'profile': profile})
    core(pg, 'limb', 'windlass', expose)
    if not expose: sa(pg, 'do:V1-04') if pg.locator('#inst [data-sa="do:V1-04"]').count() else None
    else: sa(pg, 'do:V1-04')
    place_tq(pg, 'tq'); set_band(pg)
    slack(pg); sa(pg, 'fasten'); pp(pg, 'clear'); twist_to(pg, 'rod', 1.75 if expose else 2.9); sa(pg, 'stop'); sa(pg, 'do:V1-11')
    if not skip_v112: sa(pg, 'do:V1-12')
    sa(pg, 'do:V1-13')   # with V1-12 left out this is the skip-forward that logs it
    if guide:
        pg.click('#simGuideBtn'); pg.wait_for_timeout(200); t0 = S(pg, 'simTime'); pg.wait_for_timeout(1500); t1 = S(pg, 'simTime'); pg.click('#sgClose'); pg.wait_for_timeout(200)
        check('guide: sim clock stopped while the Simulation Guide was open', abs(t1 - t0) < 1e-9, (t0, t1))
    if timer_end is None: mark_forehead(pg)
    else:
        # the marker drop is dispatched in the same task that sets the timer window, so the elapsed time is exact
        p = top(pg, joint(pg, 'head')); cam(pg, p); q = proj(pg, p)
        js(pg, """a=>{const S=__ICT.S,b=document.querySelector('.tool[data-tool=marker]');b.setPointerCapture=()=>{};
          const T=Math.ceil(S.simTime);S.simTime=T;S.lastT=T;S.timers.tq3.t0=T-a[0];
          const ev=(t)=>b.dispatchEvent(new PointerEvent(t,{pointerId:1,clientX:a[1],clientY:a[2],bubbles:true,cancelable:true,button:0,isPrimary:true,pointerType:'mouse'}));
          ev('pointerdown');ev('pointerup');}""", [timer_end, q[0], q[1]]); pg.wait_for_timeout(250)
    distal(pg, 'foot_l'); sa(pg, 'radone'); sa(pg, 'decide6'); pp(pg, decide)
    if decide == 'convert': conversion(pg)
    document(pg, 'windlass', 'Combat Gauze' if decide == 'convert' else 'None'); attach(pg)

def run_v2(pg):
    start(pg, 'evaluation', {'variant': 'V2', 'profile': 'B'})
    core(pg, 'limb', 'ratchet'); sa(pg, 'do:V2-04'); place_tq(pg, 'ratchet'); set_band(pg); slack(pg)
    ratchet_to(pg, 10); sa(pg, 'stop'); sa(pg, 'do:V2-10'); sa(pg, 'do:V2-11'); mark_forehead(pg)
    distal(pg, 'hand_r'); sa(pg, 'radone'); sa(pg, 'decide6'); pp(pg, 'keep'); document(pg, 'ratchet', 'None'); attach(pg)
def run_v3(pg):
    start(pg, 'evaluation', {'variant': 'V3', 'profile': 'A'})
    core(pg, 'limb', 'improvised'); sa(pg, 'materials'); pp(pg, 'strap:cravat'); pp(pg, 'rod:wood'); place_tq(pg, 'cravat'); set_band(pg)
    sa(pg, 'do:V3-07'); sa(pg, 'do:V3-08'); twist_to(pg, 'rod', 1.75); sa(pg, 'stop'); sa(pg, 'do:V3-10'); sa(pg, 'do:V3-11'); mark_forehead(pg)
    sa(pg, 'decide6'); pp(pg, 'convert'); conversion(pg); document(pg, 'improvised', 'Combat Gauze'); attach(pg)
def gauze_and_bandage(pg, distal_bone):
    pack(pg, 'V4', '04', '05', '06', '07', look=True); sa(pg, 'do:V4-10'); bandage(pg, 'V4-11', 'V4-12'); sa(pg, 'do:V4-13')
    distal(pg, distal_bone); sa(pg, 'pulsedone')
def run_v4(pg):
    start(pg, 'evaluation', {'variant': 'V4', 'profile': 'A'})
    core(pg, 'pack', 'gauze'); gauze_and_bandage(pg, 'hand_r'); document(pg, 'packing', 'Combat Gauze'); attach(pg)
def run_v5(pg):
    start(pg, 'evaluation', {'variant': 'V5', 'profile': 'A'})
    core(pg, 'narrow', 'xstat'); sa(pg, 'applicator'); pp(pg, 'xs12'); drop(pg, 'xstat', active(pg)); sa(pg, 'do:V5-06')
    hold(pg, '()=>__ICT.S.xstat.heightIn>=0.29'); sa(pg, 'deployed')
    drop(pg, 'xstat', site(pg)); drop(pg, 'xstat', site(pg)); sa(pg, 'filled8'); sa(pg, 'filled')
    drop(pg, 'bandage', site(pg)); document(pg, 'xstat', 'XSTAT'); attach(pg)
def run_v5g(pg):
    start(pg, 'evaluation', {'variant': 'V5', 'profile': 'B'})
    core(pg, 'pack', 'gauze'); check('V5: choosing gauze plans the CL section 4 items', sid(pg) == 'V4-04', sid(pg))
    gauze_and_bandage(pg, 'foot_l'); document(pg, 'packing', 'Combat Gauze'); attach(pg)
def run_v6(pg):
    start(pg, 'evaluation', {'variant': 'V6', 'profile': 'A'})
    core(pg, 'pack', 'gauze'); pack(pg, 'V6', '04', '05', '07', '08', look=True); sa(pg, 'do:V6-11')
    drop(pg, 'bandage', site(pg)); drop(pg, 'bandage', top(pg, joint(pg, 'upperarm_r'))); drop(pg, 'bandage', top(pg, joint(pg, 'upperarm_l'))); sa(pg, 'do:V6-15')
    drop(pg, 'tape', site(pg)); drop(pg, 'cravat', top(pg, lerp(joint(pg, 'upperarm_l'), joint(pg, 'lowerarm_l'), 0.5))); drop(pg, 'look', site(pg))
    document(pg, 'packing', 'Combat Gauze'); attach(pg)
def run_v7(pg):
    start(pg, 'evaluation', {'variant': 'V7', 'profile': 'B'})
    core(pg, 'junctional', 'gauze'); pack(pg, 'V7', '04', '06', '08', '09', look=True)
    drop(pg, 'bandage', top(pg, joint(pg, 'upperarm_r'))); drop(pg, 'bandage', top(pg, joint(pg, 'upperarm_l'))); sa(pg, 'do:V7-14')
    drop(pg, 'tape', top(pg, joint(pg, 'upperarm_l'))); drop(pg, 'cravat', top(pg, lerp(posed(pg, 'upperarm_r'), posed(pg, 'lowerarm_r'), 0.5))); drop(pg, 'look', site(pg))
    document(pg, 'packing', 'Combat Gauze'); attach(pg)
def run_v8(pg):
    start(pg, 'evaluation', {'variant': 'V8', 'profile': 'A'})
    core(pg, 'junctional', 'gauze'); pack(pg, 'V8', '04', '05', '07', '08', look=True)
    drop(pg, 'pdd', site(pg)); sa(pg, 'hiptq'); pp(pg, 'two'); drop(pg, 'tq', site(pg))
    slack(pg); twist_to(pg, 'rod', 1.75); sa(pg, 'stop'); drop(pg, 'look', site(pg)); mark_forehead(pg)
    document(pg, 'pdd', 'Combat Gauze'); attach(pg)

with sync_playwright() as p:
    b = p.chromium.launch(args=ARGS)
    ctx = b.new_context(viewport={'width': 1024, 'height': 768}); login_stub(ctx)
    ctx.route('**/rest/v1/**', lambda r: r.fulfill(status=204, body='') if r.request.method != 'GET' else r.fulfill(status=200, content_type='application/json', body='[]'))
    pg = ctx.new_page(); skip_onb(pg, 'light'); set_mos(pg); errs = []
    pg.on('pageerror', lambda e: errs.append('PAGEERROR ' + str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
    pg.goto(URL + '#ict-mh-0125'); pg.wait_for_selector('#iStart', timeout=120000)
    pg.evaluate("()=>{const r=__ICT.R.renderer;r.shadowMap.enabled=false;r.setPixelRatio(0.35);__ICT.R.resize()}")  # software GL: keep frames cheap

    if want('intro'):
        opts = pg.locator('#introBody select[data-f=variant] option').evaluate_all('o=>o.map(x=>x.value)')
        check('intro: wound type can be random or picked; only the built types are offered', opts == ['', 'V1', 'V2', 'V3', 'V4', 'V5', 'V6', 'V7', 'V8'], opts)
        check('intro: the start profile is not offered', 'profile' not in pg.inner_html('#introBody').lower())
        pg.select_option('#introBody select[data-f=variant]', 'V6'); pg.click('#iStart'); pg.wait_for_timeout(500)
        check('intro: the picked wound type starts', S(pg, 'variant') == 'V6')
        check('evaluation: no finding shown before assessment (D11)', S(pg, 'findings.length') == 0)

    # ---------- A. every offered variant, by hand ----------
    runs = [('V1', lambda pg: run_v1(pg)), ('V2', run_v2), ('V3', run_v3), ('V4', run_v4), ('V5', run_v5), ('V5g', run_v5g), ('V6', run_v6), ('V7', run_v7), ('V8', run_v8)]
    for name, fn in runs:
        if not want(name): continue
        try:
            fn(pg); t, rc = expect_go(pg, name)
            if name == 'V1':
                check('V1: conversion performed and recorded in the run', 'you chose to convert' in t)
                check('V1: both tourniquet timers reported in the AAR', set(rc.get('timers', {})) == {'tq1', 'tq3'}, rc.get('timers'))
            if name == 'V2': check('V2: keep is the GO answer for a casualty in shock', 'you chose to keep' in t)
            if name in ('V6', 'V7', 'V8'): check(f'{name}: 90-second packing timer ran and passed', rc['timers']['pack90']['over'] is False and rc['timers']['pack90']['done'] is True, rc.get('timers'))
        except Exception as e:
            pg.screenshot(path=OUT_DIR + f'engmh_fail_{name}.png')
            info = js(pg, "()=>__ICT.S&&{step:__ICT.pkg.STEPS[__ICT.S.stepIdx].id,errs:__ICT.S.errorLog,finds:__ICT.S.findings.slice(-4)}")
            check(f'{name}: run driven to the end', False, f'{type(e).__name__}: {str(e)[:400]} | {info}')

    # ---------- B. non-critical miss is a NO-GO (D20) ----------
    if want('nonC'):
        run_v1(pg, profile='B', decide='keep', skip_v112=True); t, rc = finish(pg, 'nonC')
        check('D20: one missed non-critical step (V1-12) = NO-GO on Measure 2 only', rc['go'] is False and rc['measures'] == {**GO4, 'PM2': 'NO-GO'}, {k: rc.get(k) for k in ('measures', 'errorLog')})
        check('D20: the stored entry is non-critical with nogo', rc['errorLog'] == [{'step': 'V1-12', 'code': 'MH_E_STEP_OMITTED', 'critical': False, 'nogo': True}], rc['errorLog'])
        check('D20: the AAR labels it a NO-GO item, not critical', '(NO-GO item)' in t and '(critical)' not in t, t[:700])

    # ---------- C. critical miss continues to the end ----------
    if want('critical'):
        start(pg, 'evaluation', {'variant': 'V1', 'profile': 'B'})
        core(pg, 'limb', 'windlass', expose=False, sweep=False)
        place_tq(pg, 'tq'); set_band(pg)
        check('critical: tourniquet over clothing is logged and the run keeps going (D17 L2(b))', S(pg, 'running') is True and any(e['code'] == 'MH_E_TQ_OVER_CLOTHING' and e['critical'] for e in S(pg, 'errorLog')), S(pg, 'errorLog'))
        check('critical: result already fixed as NO-GO', bool(S(pg, 'failed')))
        check('evaluation: no error notice or error count during the run', pg.inner_text('#hErr').strip() == '—' and pg.locator('#toast.error:visible').count() == 0, pg.inner_text('#hErr'))
        slack(pg); sa(pg, 'fasten'); pp(pg, 'clear'); twist_to(pg, 'rod', 2.9); sa(pg, 'stop'); sa(pg, 'do:V1-11'); sa(pg, 'do:V1-12'); sa(pg, 'do:V1-13'); mark_forehead(pg)
        distal(pg, 'foot_l'); sa(pg, 'radone'); sa(pg, 'decide6'); pp(pg, 'keep'); document(pg, 'windlass', 'None')
        sa(pg, 'noattach'); t, rc = finish(pg, 'critical')
        codes = {e['code'] for e in rc['errorLog']}
        check('critical: run reached the end and every miss is listed', {'MH_E_TQ_OVER_CLOTHING', 'MH_E_NOT_EXPOSED', 'MH_E_CARD_NOT_ATTACHED'} <= codes and rc['go'] is False and rc['measures']['PM2'] == 'NO-GO' and rc['measures']['PM4'] == 'NO-GO', rc)
        check('closing items: sweep and shock check missed are scored (Measure 1)', {'MH_E_SWEEP_INCOMPLETE', 'MH_E_SHOCK_MISSING'} <= codes and rc['measures']['PM1'] == 'NO-GO', codes)

    # ---------- D. 3:00 boundary, guide pause excluded ----------
    if want('timer'):
        for sec, over in ((180, False), (180.1, True)):
            start(pg, 'evaluation', {'variant': 'V1', 'profile': 'B'})
            core(pg, 'limb', 'windlass', sweep=sec == 180)
            sa(pg, 'do:V1-04'); place_tq(pg, 'tq'); set_band(pg); slack(pg); sa(pg, 'fasten'); pp(pg, 'clear'); twist_to(pg, 'rod', 1.75); sa(pg, 'stop'); sa(pg, 'do:V1-11'); sa(pg, 'do:V1-12'); sa(pg, 'do:V1-13')
            if sec == 180:
                pg.click('#simGuideBtn'); pg.wait_for_timeout(200); t0 = S(pg, 'simTime'); pg.wait_for_timeout(1500); t1 = S(pg, 'simTime'); pg.click('#sgClose'); pg.wait_for_timeout(200)
                check('guide: sim clock stopped while the Simulation Guide was open', abs(t1 - t0) < 1e-9, (t0, t1))
            js(pg, "()=>{__ICT.S.timers.tq1.t1=__ICT.S.timers.tq1.t0+40;__ICT.S.timers.tq1.over=false}")
            check(f'{sec}s: no tourniquet time is displayed during the run', 'limit' not in pg.inner_text('#hud').lower())
            q = top(pg, joint(pg, 'head')); cam(pg, q); xy = proj(pg, q)
            js(pg, """a=>{const S=__ICT.S,b=document.querySelector('.tool[data-tool=marker]');b.setPointerCapture=()=>{};
              const T=Math.ceil(S.simTime);S.simTime=T;S.lastT=T;S.timers.tq3.t0=T-a[0];
              const ev=(t)=>b.dispatchEvent(new PointerEvent(t,{pointerId:1,clientX:a[1],clientY:a[2],bubbles:true,cancelable:true,button:0,isPrimary:true,pointerType:'mouse'}));
              ev('pointerdown');ev('pointerup');}""", [sec, xy[0], xy[1]]); pg.wait_for_timeout(250)
            codes = [e['code'] for e in S(pg, 'errorLog')]
            check(f'3:00 boundary: {sec} s active {"is MH_E_TQ3_TIME" if over else "passes"}', ('MH_E_TQ3_TIME' in codes) is over and S(pg, 'timers.tq3.t1') is not None, codes)
            distal(pg, 'foot_l'); sa(pg, 'radone'); sa(pg, 'decide6'); pp(pg, 'keep'); document(pg, 'windlass', 'None'); attach(pg)
            t, rc = finish(pg, 'timer'); tm = rc['timers']['tq3']
            if over:
                check('3:01: timer record over, Measure 2 NO-GO', tm['over'] is True and rc['measures']['PM2'] == 'NO-GO', rc)
            else:
                check('3:00: GO with exactly 180 s active', rc['go'] is True and tm['active'] == 180 and tm['over'] is False, {k: rc.get(k) for k in ('go', 'measures', 'errorLog', 'timers')})
                check('timer: Simulation Guide pause reported separately, not counted', tm.get('paused', 0) >= 1.0 and 'not counted' in pg.inner_text('#timerLines'), tm)

    # ---------- E. convert / keep against the frozen key ----------
    if want('decision'):
        for profile, choice, code in (('B', 'convert', 'MH_E_CONVERT_CONTRA'), ('A', 'keep', 'MH_E_CONVERT_MISSED')):
            start(pg, 'evaluation', {'variant': 'V1', 'profile': profile})
            for _ in range(40):
                if sid(pg) == 'RA-06': break
                pg.keyboard.press('d'); pg.click('#dbgSkip'); pg.keyboard.press('d'); pg.wait_for_timeout(100)
            sa(pg, 'decide6'); pp(pg, choice); pg.wait_for_timeout(200)
            check(f'profile {profile} + {choice}: {code} (critical), run continues', any(e['code'] == code and e['critical'] for e in S(pg, 'errorLog')) and S(pg, 'running') is True, S(pg, 'errorLog'))
            check(f'profile {profile} + {choice}: next step is {"the conversion" if choice == "convert" else "documentation"}', sid(pg) == ('CV-02' if choice == 'convert' else 'DOC-02'), sid(pg))
            skip_to_end(pg); t = debrief(pg); rc = last_run(pg)
            check(f'profile {profile} + {choice}: Measure 3 NO-GO', rc['go'] is False and rc['measures']['PM3'] == 'NO-GO', rc.get('measures'))

    real = [e for e in errs if 'net::' not in e and 'Failed to load resource' not in e and 'supabase' not in e.lower()]
    check('no page errors', not real, real[:5])
    b.close()

print(f'{len(fails)} FAILED' if fails else 'ALL PASSED')
sys.exit(1 if fails else 0)
