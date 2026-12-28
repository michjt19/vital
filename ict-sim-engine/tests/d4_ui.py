# d4_ui.py — decisions.md D4 in the built app: old-id records show under the renamed packages (records, catalog,
# dashboard), old deep links redirect, new events use new ids, no orientation entry points, and the Simulation Guide
# (label, modal, pause of clock + physiology, Esc / Close, focus return, paused time on graded runs and in the lane AAR).
# Mocked Supabase REST (no network). Run from repo root after a build: python ict-sim-engine/tests/d4_ui.py  (exit code)
import json, os, sys, time
sys.stdout.reconfigure(encoding='utf-8')
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(__file__))
from eng_common import URL, login_stub, skip_onb, set_mos, ARGS

DAY = 86400000; NOW = int(time.time() * 1000)
fails = []
def check(name, cond, extra=''):
    print(('PASS ' if cond else 'FAIL ') + name + (f'  [{extra}]' if extra and not cond else ''))
    if not cond: fails.append(name)

def open_ctx(b, events):
    ctx = b.new_context(viewport={'width': 1280, 'height': 900}); login_stub(ctx)
    ctx.route('**/rest/v1/**', lambda r: r.fulfill(status=204, body='') if r.request.method != 'GET' else r.fulfill(status=200, content_type='application/json', body='[]'))
    ctx.add_init_script('localStorage.setItem("ictse.events.v1", %s)' % json.dumps(json.dumps({'schema': 1, 'learner': {'id': 'L-TEST', 'name': 'Tester', 'unit': 'A Co', 'rank': ''}, 'events': events})))
    pg = ctx.new_page(); skip_onb(pg, 'light'); set_mos(pg); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    return ctx, pg, errs

# Records written before D4, under the old ids (as synced: never rewritten).
OLD = [{'id': 1, 'uuid': 'o1', 'type': 'run.completed', 'ict': 'tq-tfc', 'mode': 'evaluation', 'go': True, 'time': 61, 'errors': 0, 'ts': NOW - 3 * DAY},  # legacy id: alias test
       {'id': 2, 'uuid': 'o2', 'type': 'test.submitted', 'ict': 'tq-tfc', 'correct': 10, 'total': 10, 'pass': True, 'ts': NOW - 3 * DAY + 1000},
       {'id': 3, 'uuid': 'o3', 'type': 'ict.completed', 'ict': 'tq-tfc', 'version': '1.0.0', 'ts': NOW - 3 * DAY + 2000},
       {'id': 4, 'uuid': 'o4', 'type': 'run.completed', 'ict': 'io-0237', 'mode': 'evaluation', 'go': False, 'time': 95, 'errors': 2, 'reason': 'NO_BSI', 'ts': NOW - 2 * DAY},
       {'id': 5, 'uuid': 'o5', 'type': 'orientation.completed', 'ict': 'orient-101', 'time': 120, 'ts': NOW - 4 * DAY},
       # after that completion: a new skill GO + passed check, so the skill is eligible for its practice record (done screen)
       {'id': 6, 'uuid': 'o6', 'type': 'run.completed', 'ict': 'skill-tourniquet', 'mode': 'evaluation', 'go': True, 'time': 58, 'errors': 0, 'ts': NOW - DAY},
       {'id': 7, 'uuid': 'o7', 'type': 'test.submitted', 'ict': 'skill-tourniquet', 'correct': 10, 'total': 10, 'pass': True, 'ts': NOW - DAY + 1000}]

def sim(pg, k): return pg.evaluate(f"()=>__ICT.S && __ICT.S.{k}")

with sync_playwright() as p:
    b = p.chromium.launch(args=ARGS)
    ctx, pg, errs = open_ctx(b, OLD)

    # ---------- records / catalog / dashboard read old ids through the alias table ----------
    pg.goto(URL + '#records'); pg.wait_for_selector('#recTable table', timeout=60000)
    check('records: ICT transcript lists only the ICT (081-000-0238)', '081-000-0238' in pg.inner_text('#recTable') and 'tourniquet' not in pg.inner_text('#recTable').lower())
    sk = pg.inner_text('#recSkillsCard')
    check('records: Additional skills (Non-ICTs) section shows the old tq-tfc completion', 'Additional skills (Non-ICTs)' in sk and 'Complete · GO' in sk and 'Additional skill' in sk, sk[:300])
    check('records: skills table has no "Sustain by" / due status (D4 addendum)', 'sustain' not in sk.lower() and 'GO · current' not in sk and 'Overdue' not in sk, sk[:300])
    check('records: ICT transcript keeps its Sustain by column', 'sustain by' in pg.inner_text('#recTable').lower())
    check('records: no Orientation row', 'Orientation' not in pg.inner_text('#recLearner'))
    act = pg.inner_text('#recAct')
    check('records: activity names old-id events by the new packages', 'Limb tourniquet' in act and 'Place an IO device' in act and 'tq-tfc' not in act and 'io-0237' not in act, act[:300])
    check('records: stored events keep their original ids (append-only)', sorted(pg.evaluate("()=>__ICT.store.events.map(e=>e.uuid+':'+e.ict)")) == sorted(f"{e['uuid']}:{e['ict']}" for e in OLD))
    check('records: orientation.completed not shown in the activity feed, but still stored', 'Orientation' not in act and pg.evaluate("()=>__ICT.store.events.some(e=>e.type==='orientation.completed')"), act[:300])
    check('records: orientation.completed still in the xAPI export', pg.evaluate("()=>__ICT.store.toXapi({}).some(x=>x.context.extensions['urn:ictse:event']==='orientation.completed')"))
    check('my training: ICT readiness counts only the ICT (skill GO not counted)', '0 of 8' in pg.inner_text('#dReadyTxt'), pg.inner_text('#dReadyTxt'))
    kp = pg.inner_text('#dKpis')
    check('my training: GO-rate, knowledge and hands-on tiles say ICTs only', kp.count('ICTs only') >= 3, kp)
    pg.goto(URL + '#dashboard'); pg.wait_for_selector('#dNext h2', timeout=20000); pg.click('#dGame summary')
    pg.goto(URL + '#task-skill-tourniquet'); pg.wait_for_selector('#taskBody .factrow .htag', timeout=20000); check('skill task page: a passed skill reads Complete · GO', pg.inner_text('#taskBody .factrow .htag').strip() == 'Complete · GO'); pg.goto(URL + '#dashboard'); pg.wait_for_selector('#dAct .cardhead', timeout=20000)
    check('dashboard: activity feed has no orientation row', 'Orientation' not in pg.inner_text('#dAct'), pg.inner_text('#dAct')[:300])
    check('dashboard: no orientation card', pg.locator('#dOrient').count() == 0 and 'orientation' not in pg.inner_text('#v-dashboard').lower().replace('orientation complete', ''))
    check('dashboard: Orientation Complete badge still earned from the old record', 'Orientation Complete' in pg.inner_text('#dGame') and pg.locator('#dGame li.got:has-text("Orientation Complete")').count() == 1)

    # ---------- old deep links redirect; new events use new ids ----------
    pg.goto(URL + '#ict-tq-tfc'); pg.wait_for_selector('#iStart', timeout=60000)  # legacy id: alias test
    check('deep link #ict-tq-tfc opens skill-tourniquet', pg.evaluate('location.hash') == '#ict-skill-tourniquet' and pg.evaluate("()=>__ICT.runner.pkg.id") == 'skill-tourniquet')
    check('intro kicker says Additional skill (no task number)', 'additional skill' in pg.inner_text('#introBody .kicker').lower() and 'TCCC-TQ' not in pg.inner_text('#introBody'))
    pg.click('#iStart'); pg.wait_for_selector('#hud:not([hidden])', timeout=30000); pg.wait_for_timeout(1500)
    check('HUD: task label is "Additional skill"', pg.inner_text('#hTask') == 'Additional skill', pg.inner_text('#hTask'))
    started = pg.evaluate("()=>__ICT.store.events.filter(e=>e.type==='run.started').pop()")
    check('new events use the new id', started and started['ict'] == 'skill-tourniquet', started)

    # ---------- Simulation Guide ----------
    btn = pg.locator('#simGuideBtn')
    check('guide: button visible, label exactly "Simulation Guide"', btn.is_visible() and btn.inner_text().strip() == 'Simulation Guide')
    btn.focus(); pg.keyboard.press('Enter'); pg.wait_for_selector('#simGuideDlg:not([hidden])', timeout=5000)
    check('guide: modal dialog lists the controls', pg.get_attribute('#simGuideDlg', 'role') == 'dialog' and 'Orbit' in pg.inner_text('#sgList') and 'Recenter' in pg.inner_text('#sgList') and 'Hold' in pg.inner_text('#sgList'))
    check('guide: focus moves into the dialog', pg.evaluate("()=>document.activeElement && document.activeElement.id") == 'sgClose')
    t0, bl0 = sim(pg, 'simTime'), sim(pg, 'bloodLoss'); pg.wait_for_timeout(2000); t1, bl1 = sim(pg, 'simTime'), sim(pg, 'bloodLoss')
    check('guide: sim clock paused', t1 == t0, f'{t0} -> {t1}')
    check('guide: bleeding / physiology paused', bl1 == bl0, f'{bl0} -> {bl1}')
    pg.keyboard.press('r'); pg.keyboard.press('d'); pg.wait_for_timeout(200)
    check('guide: simulator shortcuts ignored while open', pg.locator('#dbg').is_hidden())
    pg.keyboard.press('Escape'); pg.wait_for_timeout(300)
    check('guide: Esc closes it and focus returns to the run', pg.locator('#simGuideDlg').is_hidden() and pg.evaluate("()=>document.activeElement && document.activeElement.id") == 'simGuideBtn')
    pg.wait_for_timeout(1000)
    check('guide: clock resumes after closing', sim(pg, 'simTime') > t1)
    btn.click(); pg.wait_for_timeout(1200); pg.click('#sgClose'); pg.wait_for_timeout(200)
    check('guide: Close button closes it', pg.locator('#simGuideDlg').is_hidden())
    # finish the evaluation run quickly with instructor skips (voids GO; still a graded-mode run.completed)
    pg.click('#dbgBtn')
    for i in range(40):
        if not pg.evaluate("!!(__ICT.S && __ICT.S.running)"): break
        pg.click('#dbgSkip'); pg.wait_for_timeout(60)
    pg.wait_for_selector('#s-debrief:not([hidden])', timeout=20000)
    rc = pg.evaluate("()=>__ICT.store.events.filter(e=>e.type==='run.completed').pop()")
    check('graded run records guidePausedSec (≈3.2 s)', rc and rc['ict'] == 'skill-tourniquet' and 2.5 <= rc.get('guidePausedSec', 0) <= 6, rc and rc.get('guidePausedSec'))
    check('AAR shows the paused time', 'Simulation Guide open:' in pg.inner_text('#debriefBody') and '(clock paused)' in pg.inner_text('#debriefBody'), pg.inner_text('#guidePaused') if pg.locator('#guidePaused').count() else '')
    check('AAR kicker: Additional skill, no number', pg.inner_text('#debriefBody .kicker').lower().startswith('additional skill'))
    pg.click('#debriefBody [data-a="back"]'); pg.wait_for_timeout(800)

    # ---------- instructional runs: paused too, but nothing recorded ----------
    pg.goto(URL + '#ict-io-0238'); pg.wait_for_selector('#iStart', timeout=60000)
    check('IO intro kicker shows 081-000-0238', '081-000-0238' in pg.inner_text('#introBody .kicker'))
    pg.check('input[name=mode][value=instructional]'); pg.click('#iStart'); pg.wait_for_selector('#hud:not([hidden])', timeout=30000); pg.wait_for_timeout(800)
    pg.click('#simGuideBtn'); t0 = sim(pg, 'simTime'); pg.wait_for_timeout(1200)
    check('guide: practice run also paused', sim(pg, 'simTime') == t0); pg.click('#sgClose')
    pg.click('#dbgBtn')
    for i in range(40):
        if not pg.evaluate("!!(__ICT.S && __ICT.S.running)"): break
        pg.click('#dbgSkip'); pg.wait_for_timeout(60)
    pg.wait_for_selector('#s-debrief:not([hidden])', timeout=20000)
    rc = pg.evaluate("()=>__ICT.store.events.filter(e=>e.type==='run.completed').pop()")
    check('practice run.completed has no guidePausedSec field', rc and rc['mode'] == 'instructional' and 'guidePausedSec' not in rc, rc)
    pg.click('#debriefBody [data-a="back"]'); pg.wait_for_timeout(800)

    # ---------- lanes: guide paused time in the lane AAR; lane time limit unaffected ---------- (older Quick lane page: VITAL_LANES=0 build)
    pg.goto(URL + '#lanes'); pg.wait_for_selector('#v-lanes:not([hidden])', timeout=10000)
    if not pg.locator('#lnQuick').count(): print('SKIP quick lane checks: that page is not in this build (D37, D44)')
    else:
        pg.goto(URL + '#lanes'); pg.wait_for_selector('#lqTasks label', timeout=10000)
        check('lanes: picker offers ICTs only (D4 addendum)', 'ICTs' in pg.inner_text('#lqTasks') and 'Additional skills' not in pg.inner_text('#lqTasks') and pg.locator('#lqTasks [data-lq^="skill-"]').count() == 0)
        pg.check('[data-lq="io-0238"]'); pg.click('#lqStart'); pg.wait_for_selector('#s-intro:not([hidden]) .lanestrip', timeout=60000)
        pg.click('#iStart'); pg.wait_for_selector('#hud:not([hidden])', timeout=30000); pg.wait_for_timeout(800)
        check('lane: guide button visible', pg.locator('#simGuideBtn').is_visible())
        pg.click('#simGuideBtn'); pg.wait_for_timeout(2000); pg.click('#sgClose')
        pg.click('#dbgBtn')
        for i in range(40):
            if not pg.evaluate("!!(__ICT.S && __ICT.S.running)"): break
            pg.click('#dbgSkip'); pg.wait_for_timeout(60)
        pg.wait_for_selector('#s-debrief:not([hidden]) [data-a="lanenext"]', timeout=20000)
        pg.click('#debriefBody [data-a="lanenext"]'); pg.wait_for_selector('#lnAar:not([hidden])', timeout=10000)
        check('lane AAR: Simulation Guide paused time shown', 'Simulation Guide open:' in pg.inner_text('#lnAar') and 'clock paused' in pg.inner_text('#lnAar'), pg.inner_text('#lnAar')[:400])

    # ---------- catalog / help: skills section, no orientation entry points ----------
    pg.goto(URL + '#catalog'); pg.wait_for_selector('#catSkills .tcard', timeout=10000)
    check('catalog: skills section labelled, no task numbers on skill cards', pg.inner_text('#catSkillsT') == 'Additional skills (Non-ICTs)' and '081-' not in pg.inner_text('#catSkills'))
    pg.goto(URL + '#help'); pg.wait_for_selector('#helpTour', timeout=10000)
    check('help: no orientation link, tour still offered', pg.locator('#v-help a[href*="orient"]').count() == 0 and pg.locator('#helpTour [data-act="tour"]').count() == 1)
    check('help: no description of the orientation', 'orientation' not in pg.inner_text('#v-help').lower(), pg.inner_text('#v-help')[:300])
    hc = pg.inner_text('#helpCtl')
    check('help: controls list includes Hints and Exit (same list as the Simulation Guide)', 'Hints' in hc and 'Exit' in hc and pg.inner_html('#helpCtl') == pg.evaluate("()=>{const d=document.getElementById('sgList');return d.innerHTML}") , hc[:200])
    pg.goto(URL + '#ict-orient-101'); pg.wait_for_timeout(1500)
    check('old ICT-style orientation route no longer opens it', not pg.evaluate("()=>__ICT.runner.active") and pg.evaluate('location.hash') != '#ict-orient-101')
    pg.goto(URL + '#instructor'); pg.wait_for_timeout(800)
    check('Instructor page is gone: no menu item, and an old link opens Home', pg.locator('[data-nav="instructor"], #v-instructor').count() == 0 and pg.is_visible('#v-dashboard'))
    # ---------- Additional skill: practice record (D4 addendum) ----------
    pg.goto(URL + '#task-skill-tourniquet'); pg.wait_for_selector('#taskBody .tdhead', timeout=20000)
    check('skill task page: no "Sustain by", and the NO-GO just run is the status (the latest test counts, as on Home)', 'Sustain' not in pg.inner_text('#taskBody') and pg.inner_text('#taskBody .factrow .htag').strip() == 'NO-GO', pg.inner_text('#taskBody .factrow .htag'))
    check('procedure heading says "N steps" (not "validated")', 'validated steps' not in pg.inner_text('#taskBody') and 'Procedure · 8 steps' in pg.inner_text('#taskBody'))
    pg.goto(URL + '#ict-skill-tourniquet'); pg.wait_for_selector('#iStart', timeout=60000)
    check('skill intro: no Sustain by', 'Sustain' not in pg.inner_text('#introBody'))
    pg.evaluate("()=>{window.print=()=>{}; const b=document.createElement('button'); b.dataset.r='done'; b.id='tDone'; document.getElementById('s-results').appendChild(b); b.click();}")
    pg.wait_for_selector('#s-done:not([hidden])', timeout=10000); dn = pg.inner_text('#doneBody')
    check('skill done screen: SKILL PRACTICE COMPLETE · GO, no Sustain by', 'SKILL PRACTICE COMPLETE · GO' in dn and 'TASK COMPLETE' not in dn and 'Sustain' not in dn, dn[:400])
    check('skill done screen: practise-with-a-trainer callout, no sign-off wording', 'Supplements hands-on training; practise with a qualified trainer.' in dn and 'sign' not in dn.lower(), dn[:400])
    pg.click('#doneBody [data-d="print"]'); pr = pg.inner_text('#printRec')
    check('skill print: Additional Skill Practice Record, no trainer GO/NO-GO, signature or date block', 'Additional Skill Practice Record' in pr and 'NO-GO' not in pr and 'Signature' not in pr and 'Trainer name' not in pr and 'Sustain' not in pr, pr[:500])
    check('skill print: practice-record note', 'Additional skill (Non-ICT) practice record — training aid. Not an ICT, not Table credit, not an official training record. Simulator and knowledge-check results only.' in pr)
    check('no page errors', not errs, '; '.join(errs))
    b.close()

print('FAILED: ' + ', '.join(fails) if fails else 'ALL PASS'); sys.exit(1 if fails else 0)
