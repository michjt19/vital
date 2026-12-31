# eng_ci0037.py — ICT 081-000-0037 Treat a Patient With Chest Injury (content 081-000-0037.md, variant b) in the built app.
# Real input routes (tray drags, step-card buttons, panels); the camera is placed by script so each target is on screen,
# and the scenario clock is moved on by script where a learner would use the wait button repeatedly.
#   A. Full run by hand to a GO: survey, seal on the out-breath, tension after the seal, burp, reassess, decompression,
#      reassess and call, circulation, card, TACEVAC, final reassessment, hand-over. All six measures GO.
#   B. Critical NO-GO: no burp and a right-side needle. Evaluation shows nothing during the run, continues to hand-over,
#      and stores CIE-06/07/08 with Measure 2 NO-GO.
# Run from repo root after a build: python ict-sim-engine/tests/eng_ci0037.py   (exit code = result)
import os, sys
sys.stdout.reconfigure(encoding='utf-8')
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from eng_common import *
from playwright.sync_api import sync_playwright

fails = []
def check(name, cond, extra=''):
    print(('PASS ' if cond else 'FAIL ') + name + (f'  [{extra}]' if extra and not cond else ''), flush=True)
    if not cond: fails.append(name)

def js(pg, expr, arg=None): return pg.evaluate(expr, arg) if arg is not None else pg.evaluate(expr)
def S(pg, k): return pg.evaluate(f"()=>__ICT.S.{k}")
def sa(pg, a): pg.wait_for_selector(f'#inst [data-sa="{a}"]', timeout=20000); pg.locator(f'#inst [data-sa="{a}"]').dispatch_event('click'); pg.wait_for_timeout(120)
def pp(pg, a): pg.wait_for_selector(f'#panel:not([hidden]) [data-p="{a}"]', timeout=20000); pg.locator(f'#panel [data-p="{a}"]').dispatch_event('click'); pg.wait_for_timeout(120)
def cam(pg, p, off):
    wt(pg); pg.evaluate("a=>{const R=__ICT.R,p=a[0],o=a[1];R.controls.target.set(...p);R.camera.position.set(p[0]+o[0],p[1]+o[1],p[2]+o[2]);R.controls.update();}", [list(p), list(off)]); pg.wait_for_timeout(220)
def top(pg, p): return js(pg, "p=>__ICT.scene.casualty.probe([p[0],1.2,p[2]],[0,-1,0])", list(p))
def an(pg, expr): return js(pg, "()=>__ICT.A.AN." + expr)
def joint(pg, b): return an(pg, f"joints.{b}")
UP = (0.02, 0.75, 0.03)
def side_off(pg, p):
    dz = p[2] - an(pg, 'midZ')
    return (0.02, 0.45, 0.6 if dz > 0 else -0.6)
def drop(pg, tid, p, off=UP):
    cam(pg, p, off); loc = pg.locator(f'.tool[data-tool={tid}]'); loc.scroll_into_view_if_needed()
    drag(pg, ctr(pg, f'.tool[data-tool={tid}]'), proj(pg, p), 6); pg.wait_for_timeout(180)
def gloves(pg):
    wt(pg); pg.locator('.tool[data-tool=gloves]').scroll_into_view_if_needed(); drag(pg, ctr(pg, '.tool[data-tool=gloves]'), ctr(pg, '.zone[data-zone=hands]'), 6); pg.wait_for_timeout(160)
def start(pg):
    pg.evaluate("()=>__ICT.runner.startSim('evaluation',null,{seed:7})"); pg.wait_for_timeout(400); wt(pg)
def done(pg, i): return pg.evaluate("i=>!!__ICT.S.completed[i]", i)
def clock(pg, seconds): pg.evaluate("s=>{__ICT.S.simTime+=s}", seconds); pg.wait_for_timeout(150)
def chest(pg, side): return an(pg, f"sites.{side}.ant.pos")
def listen(pg, side): drop(pg, 'steth', chest(pg, side))
def radial(pg): drop(pg, 'palpate', top(pg, joint(pg, 'hand_l')))
def seal(pg):
    drop(pg, 'seal', an(pg, 'wound')); check('seal positioned on the wound, not yet pressed', S(pg, 'seal') is not None and S(pg, 'sealAt') is None, S(pg, 'seal'))
    check('breathing cue shown while the seal is held', pg.wait_for_selector('#ciBreath', timeout=10000) is not None)
    # press at a moment in the breathing-out half of the cycle (RR 20: 3 s cycle, falling from 0.75 s to 2.25 s)
    js(pg, """()=>{const S=__ICT.S;S.simTime=Math.ceil(S.simTime/3)*3+1.5;document.querySelector('#inst [data-sa="press-seal"]').click();}"""); pg.wait_for_timeout(250)
    check('seal pressed on the out-breath', S(pg, 'sealAt') is not None and S(pg, 'sealOk') is True, S(pg, 'errorLog'))
def circulation(pg):
    sa(pg, 'circ'); radial(pg); sa(pg, 'talk'); sa(pg, 'shock'); pp(pg, 'noshock')
    j = lambda b: joint(pg, b); a, b = j('lowerarm_r'), j('hand_r')
    drop(pg, 'iv', top(pg, [(a[i] + b[i]) / 2 for i in range(3)])); check('saline lock placed', S(pg, 'access') == 'iv', S(pg, 'findings.slice(-2)'))
    sa(pg, 'txa'); pp(pg, 'txa:2g-push'); sa(pg, 'fluids'); pp(pg, 'fluids:none')
def card(pg, pause_check=False):
    sa(pg, 'entry')
    f = js(pg, """()=>{const S=__ICT.S,A=__ICT.A,last=k=>[...S.rev].reverse().find(r=>r.k===k)?.v;
      return {mechanism:'gsw',time:A.clockString(S.simTime),pulse:last('radial')?String(last('radial').hr):'none',rr:last('rr')?String(last('rr').rr):'none',spo2:last('spo2')?String(last('spo2').spo2):'none',avpu:last('mental')?'A':'none',
        seal:S.sealAt!=null?'left':'none',ndc:S.withdrawn?S.ndc.side:'none',site:S.withdrawn?(S.ndc.site||'other'):'none',txa:S.txa||'none',txaTime:S.txaAt!=null?A.clockString(S.txaAt):'none'}}""")
    for k, v in f.items(): pg.select_option(f'#panel [data-f={k}]', v)
    pg.locator('#panel input[data-f=wounds][value=chestL]').evaluate('e=>{e.checked=true}')
    pp(pg, 'submit')
    drop(pg, 'dd1380', an(pg, 'front'))
def final(pg):
    sa(pg, 'tacevac'); sa(pg, 'rr'); listen(pg, 'L'); sa(pg, 'spo2'); radial(pg); sa(pg, 'handover')
    pg.wait_for_selector('#s-debrief:not([hidden])', timeout=60000)
    return pg.inner_text('#debriefBody'), pg.evaluate("()=>__ICT.store.events.filter(e=>e.type==='run.completed').pop()")

with sync_playwright() as p:
    b = p.chromium.launch(args=ARGS)
    ctx = b.new_context(viewport={'width': 1024, 'height': 768}); login_stub(ctx)
    ctx.route('**/rest/v1/**', lambda r: r.fulfill(status=204, body='') if r.request.method != 'GET' else r.fulfill(status=200, content_type='application/json', body='[]'))
    pg = ctx.new_page(); skip_onb(pg, 'light'); set_mos(pg); errs = []
    pg.on('pageerror', lambda e: errs.append('PAGEERROR ' + str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
    pg.goto(URL + '#ict-ci-0037'); pg.wait_for_selector('#iStart', timeout=120000)
    pg.evaluate("()=>{const r=__ICT.R.renderer;r.shadowMap.enabled=false;r.setPixelRatio(0.35);__ICT.R.resize()}")  # software GL: keep frames cheap
    check('intro: task number and training-aid framing', '081-000-0037' in pg.inner_text('#introBody') and 'VITAL supplements hands-on training.' in pg.inner_text('#introBody'))

    # ---------- A. GO ----------
    try:
        start(pg)
        check('evaluation: no finding before assessment (D11)', S(pg, 'findings.length') == 0)
        gloves(pg); sa(pg, 'carrier')
        drop(pg, 'shears', an(pg, 'wound'))
        for k in ('axillaL', 'axillaR'):
            q = an(pg, k); drop(pg, 'shears', q, side_off(pg, q))
        sa(pg, 'logroll')
        check('torso exposed: front, both armpits, back', done(pg, 'CI-03'), S(pg, 'exposed'))
        drop(pg, 'look', an(pg, 'wound')); check('wound looked at and heard', S(pg, 'looked'))
        sa(pg, 'rr'); listen(pg, 'L'); listen(pg, 'R'); check('both sides auscultated', done(pg, 'CI-06'), S(pg, 'rev'))
        drop(pg, 'oximeter', top(pg, joint(pg, 'hand_l'))); check('pulse oximeter read', done(pg, 'CI-07'), S(pg, 'findings.slice(-2)'))
        sa(pg, 'classify'); pp(pg, 'open-L'); check('classified with no miss', done(pg, 'CI-08') and S(pg, 'totalErrors') == 0, S(pg, 'errorLog'))
        drop(pg, 'wipe', an(pg, 'wound')); check('site wiped', S(pg, 'wiped'))
        seal(pg)
        sa(pg, 'adhesion'); sa(pg, 'watchseal'); sa(pg, 'rake'); sa(pg, 'pos-seal'); pp(pg, 'pos:comfort')
        listen(pg, 'L'); check('left sounds present right after the seal', S(pg, "rev.at(-1).v.bsL") == 'present')
        clock(pg, 150)
        listen(pg, 'L'); check('tension found on reassessment: left markedly decreased', S(pg, "rev.at(-1).v.bsL") == 'markedly decreased' and S(pg, 'winL') is not None, S(pg, 'rev.at(-1)'))
        pg.click('#simGuideBtn'); pg.wait_for_timeout(200); t0 = S(pg, 'simTime'); pg.wait_for_timeout(1200); t1 = S(pg, 'simTime'); pg.click('#sgClose'); pg.wait_for_timeout(200)
        check('guide: sim clock stopped while the Simulation Guide was open', abs(t1 - t0) < 1e-9, (t0, t1))
        sa(pg, 'burp'); listen(pg, 'L'); sa(pg, 'rr'); check('burp does not resolve it', S(pg, "rev.at(-1).v.rr") > 20)
        lat = an(pg, 'sites.L.lat.pos'); drop(pg, 'prep', lat, side_off(pg, lat)); drop(pg, 'n14', lat, side_off(pg, lat))
        check('unit at the left 5th ICS AAL with no miss', S(pg, 'ndc') is not None and S(pg, 'ndc.side') == 'L' and S(pg, 'ndc.site') == 'lat' and S(pg, 'totalErrors') == 0, (S(pg, 'ndc'), S(pg, 'errorLog')))
        sa(pg, 'insert'); pp(pg, 'rib:over'); pp(pg, 'angle:90'); pp(pg, 'depth:hub')
        check('hiss on a correct insertion under tension', S(pg, 'tech.hiss') is True, S(pg, 'tech'))
        sa(pg, 'withdraw'); pp(pg, 'hold'); pp(pg, 'hold'); pp(pg, 'hold'); pp(pg, 'out')
        check('needle out, catheter left, relief started', S(pg, 'withdrawn') == 'out' and S(pg, 'reliefAt') is not None)
        sa(pg, 'result'); pp(pg, 'worked'); check('a call before the 30 s reassessment does not count', not done(pg, 'CI-40'))
        pg.click('#panel [data-p=cancel]') if pg.locator('#panel:not([hidden]) [data-p=cancel]').count() else None
        clock(pg, 70)
        sa(pg, 'rr'); listen(pg, 'L'); check('improved: left sounds present after decompression', S(pg, "rev.at(-1).v.bsL") == 'present')
        sa(pg, 'result'); pp(pg, 'worked'); check('success call counted', done(pg, 'CI-40'))
        circulation(pg); card(pg)
        check('card attached', S(pg, 'attached'))
        t, rc = final(pg)
        GO = {f'PM{i}': 'GO' for i in range(1, 7)}
        check('A: GO, all six measures GO', rc['go'] is True and rc.get('measures') == GO and rc['ict'] == 'ci-0037', {k: rc.get(k) for k in ('go', 'measures', 'errorLog')})
        check('A: AAR shows the decompression time and training-aid framing', 'to needle out' in t and 'training aid' in t.lower())
    except Exception as e:
        pg.screenshot(path=OUT_DIR + 'engci_fail_A.png')
        info = js(pg, "()=>__ICT.S&&{step:__ICT.pkg.STEPS[__ICT.S.stepIdx].id,errs:__ICT.S.errorLog,finds:__ICT.S.findings.slice(-4)}")
        check('A: run driven to the end', False, f'{type(e).__name__}: {str(e)[:500]} | {info}')

    # ---------- B. critical NO-GO: no burp, wrong side ----------
    try:
        start(pg)
        gloves(pg); sa(pg, 'carrier'); drop(pg, 'shears', an(pg, 'wound'))
        drop(pg, 'wipe', an(pg, 'wound')); seal(pg)
        sa(pg, 'burp'); check('B: a burp before tension onset leaves the burp step open', S(pg, 'burpAt') is not None and not done(pg, 'CI-20'))
        clock(pg, 160); listen(pg, 'L')
        check('B: tension revealed', S(pg, 'tensionSeen') is True)
        codes = js(pg, """()=>{const S=__ICT.S,A=__ICT.A,st=__ICT.pkg.STEPS.find(x=>x.id==='CI-34');
          return st.onDrop({target:'body',part:'torso',point:A.AN.sites.L.lat.pos},S,S.tol,A,'n14').misses.map(m=>m.code)}""")
        check('B: an early burp plus a later reassessment does not satisfy CIE-06', 'CIE-06' in codes, codes)
        r = js(pg, """()=>{const S=__ICT.S,A=__ICT.A,p=A.AN.sites.L.ant.pos,z=p[2]+Math.sign(A.AN.midZ-p[2])*0.006;
          return [A.classifyChest({point:p},S.tol),A.classifyChest({point:[p[0],p[1],z]},S.tol)]}""")
        check('B: a point just medial to the nipple line is medial and at no site', r[0]['site'] == 'ant' and not r[0]['medial'] and r[1]['medial'] and r[1]['site'] is None, r)
        ok = js(pg, """()=>{const S=__ICT.S,st=__ICT.pkg.STEPS.find(x=>x.id==='CI-40');
          return !!st.onDecision('failed',{...S,withdrawn:'both',withdrawnAt:S.simTime-60,catheterAt:null,rev:[{k:'rr',t:S.simTime,v:{}}]}).ok}""")
        check('B: a call can count after needle and catheter came out together', ok)
        q = an(pg, 'sites.R.lat.pos'); drop(pg, 'n14', q, side_off(pg, q))
        codes = {e['code'] for e in S(pg, 'errorLog')}
        check('B: right-side needle is logged critical and the run keeps going', {'CIE-08', 'CIE-27', 'CIE-10'} <= codes and S(pg, 'running') is True and bool(S(pg, 'failed')), codes)
        check('B: no error notice or error count during an Evaluation run', pg.inner_text('#hErr').strip() == '—' and pg.locator('#toast.error:visible').count() == 0)
        sa(pg, 'tacevac'); sa(pg, 'circ'); sa(pg, 'handover')
        pg.wait_for_selector('#s-debrief:not([hidden])', timeout=60000); t = pg.inner_text('#debriefBody')
        rc = pg.evaluate("()=>__ICT.store.events.filter(e=>e.type==='run.completed').pop()")
        codes = {e['code'] for e in rc['errorLog']}
        check('B: NO-GO with the untreated tension, missing survey and missing reassessment listed', rc['go'] is False and {'CIE-07', 'CIE-08', 'CIE-16', 'CIE-29', 'CIE-30', 'CIE-33'} <= codes, sorted(codes))
        check('B: measures 1, 2, 5, 6 NO-GO', all(rc['measures'][m] == 'NO-GO' for m in ('PM1', 'PM2', 'PM5', 'PM6')), rc.get('measures'))
        check('B: no 3-minute timer miss for a needle that was never withdrawn', 'CIE-18' not in codes, sorted(codes))
    except Exception as e:
        pg.screenshot(path=OUT_DIR + 'engci_fail_B.png')
        info = js(pg, "()=>__ICT.S&&{step:__ICT.pkg.STEPS[__ICT.S.stepIdx].id,errs:__ICT.S.errorLog,finds:__ICT.S.findings.slice(-4)}")
        check('B: run driven to the end', False, f'{type(e).__name__}: {str(e)[:500]} | {info}')

    real = [e for e in errs if 'net::' not in e and 'Failed to load resource' not in e and 'supabase' not in e.lower()]
    check('no page errors', not real, real[:5])
    b.close()

print(f'{len(fails)} FAILED' if fails else 'ALL PASSED')
sys.exit(1 if fails else 0)
