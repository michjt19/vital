# medical_lane_ui.py — plays medical lane 1 in Evaluation through its on-screen buttons in the test build, against a mocked REST API (no real
# account, no network). Checks: a clean run ends in a practice GO with nothing missed, what is saved and what the review page says; (trap) he is
# treated as simple hives, gets worse and the provider takes over at 20 minutes; (harm) each dangerous choice is counted and the run goes on;
# (early) leaving early and a phone screen; (left) nothing a closed lane had planned still happens; (keys) the keyboard alone is enough and never loses its place.
# Needs the test build:  VITAL_ALL_TASKS=1 npm run build   (writes dist-test/)
# Run from repo root:  python ict-sim-engine/tests/medical_lane_ui.py [run|trap|harm|early|left|keys]   (no word = all). LANE_SHOTS=<dir> also saves pictures.
# The page clock runs faster than real time, and at() moves the run clock forward between steps; the rules only ever see run time.
# After an oxygen reading the lane puts the oximeter away by itself. put_down() waits for that; without it a busy computer clicks a button that has just gone.
import os
os.environ['LANE_KIND'] = 'medical'
from lane_common import *
from lane_common import Run, check, fails

def names(r): return r.js('LANE.act?.spots?.().map(x=>x.label)||[]')
def every(r, id, stay=False):  # every button the action shows, one after another, until it is done
    r.use(id, stay=True); did = set()
    for _ in range(40):
        if r.js('!LANE.act'): break
        r.idle(); n = [x for x in names(r) if x not in did]
        if n: did.add(n[0]); r.step(n[0])
        else: r.pg.wait_for_timeout(100)
    if not stay: r.put_down()
def count(r, what, sec=30, n=8): r.use(what, f'#{sec}', stay=True); r.pg.wait_for_timeout(120); r.js(f'(()=>{{LANE.t+={sec}-1;}})()'); r.step({'n': n}); r.put_down()
def epi(r, where='Outer thigh, click and hold'):
    r.use('epi', 'Twist', stay=True); r.step(where)
    if r.js("LANE.act&&LANE.pick==='epi'"): r.step('Rub')
    r.put_down()
def ask(r, *topics): r.use('ask', *[f'#{t}' for t in topics], stay=True); r.idle(); r.pg.wait_for_function(f"(n)=>{LANE}.lane.state.log.filter(e=>e.type==='ask').length>=n", arg=len(topics)); r.pg.wait_for_timeout(400)
def log(r, type, more='true'): return r.js(f"LANE.state.log.filter(e=>e.type==='{type}'&&({more})).length")
def result(r):
    r.pg.wait_for_selector('.tr .tr-res', timeout=30000); ev = r.events(); done = next((e for e in ev if e['type'] == 'lane.completed'), {})
    return ev, done, [k for k, v in done.get('measures', {}).items() if v == 'NO-GO'], [e['code'] for e in done.get('errorLog', [])], r.pg.inner_text('.tr')

def door(r, sick='sick'):
    r.begin(); r.shot('01-door'); r.use('gloves'); r.use('look'); r.use('friend', '#what', '#others', '#job'); r.use('approach'); r.use('impression', '#' + sick)
def primary(r): r.use('avpu'); r.use('airway', 'Hold his chin'); count(r, 'breaths'); every(r, 'listen')
def treat(r): epi(r); r.use('flat'); r.use('oxygen', {'device': 'nrb', 'flow': '15'}, 'Fill', 'Put the mask')
def full_run(r):
    door(r); ask(r, 'complaint'); primary(r); ask(r, 'allergies'); treat(r); r.shot('02-treated')
    r.use('ready'); r.use('skin', 'Feel'); count(r, 'pulse', 30, 60); every(r, 'bleeding'); r.use('ambulance', '#emergency'); r.use('provider', '#severe'); r.shot('03-called'); every(r, 'cover')
    ask(r, 'events', 'signs', 'onset', 'provocation', 'quality', 'region', 'severity', 'time', 'interventions', 'meds', 'history', 'lastIntake')
    every(r, 'bp'); r.use('oxOn', 'Clip'); r.use('oxRead', stay=True); r.pg.wait_for_function(f"()=>{LANE}.lane.state.log.some(e=>e.type==='oxRead')"); r.put_down(); r.use('temp', 'Take'); r.use('iv', 'Scrub', 'Slide', '#tko'); r.shot('04-line')
    r.use('med-diphenhydramine', {'dose': 50, 'unit': 'mg', 'route': 'IV'}, 'Push it slowly'); every(r, 'stinger'); r.use('cold', 'Lay'); r.shot('05-packed')
    one = r.js("LANE.state.log.find(e=>e.type==='epi').t"); r.at(one + 302); r.use('how'); count(r, 'breaths'); every(r, 'listen'); epi(r); r.shot('06-second'); r.use('checkGear', 'Check')
    two = r.js("LANE.state.log.filter(e=>e.type==='epi').at(-1).t"); r.at(two + 100); r.use('how'); r.use('avpu'); r.use('airway', 'Hold his chin'); count(r, 'breaths'); every(r, 'listen'); count(r, 'pulse', 30, 50); r.use('skin', 'Feel'); every(r, 'bp'); r.use('oxRead', stay=True); r.pg.wait_for_function(f"()=>{LANE}.lane.state.log.at(-1).type==='oxRead'"); r.put_down()
    r.use('note', {'problem': 'severe', 'done': ['epi1', 'epi2', 'oxygen', 'flat', 'iv', 'dph', 'stinger'], 'plan': 'er'}); r.pg.wait_for_function(f"()=>{LANE}.lane.flags.crew", timeout=60000); r.shot('07-crew')
    every(r, 'litter'); every(r, 'straps'); r.shot('08-litter'); r.log = r.js("LANE.state.log.map(e=>e.t.toFixed(0)+' '+e.type+' '+JSON.stringify({...e,t:undefined,type:undefined,result:undefined}))"); r.use('report', '#M', '#I', '#S', '#T'); r.shot('09-report'); r.use('handoff')

# He asked for Benadryl for an itch, and gets it: two capsules, some cream, and he is told he can go.
def trap(r):
    door(r, 'well'); ask(r, 'complaint'); r.use('med-diphenhydramine', {'dose': 50, 'unit': 'mg', 'route': 'PO'}, 'Give him the capsules'); every(r, 'med-hydrocortisone'); check('the run goes on after a dangerous choice', r.js('!LANE.over&&!LANE.state.ended')); r.shot('t1-capsules')
    r.use('dismiss'); check('told he can go, he gets up, gets dizzy and sits back down', log(r, 'dismiss') == 1 and r.js('!LANE.state.ended') and r.js('LANE.him.sat()'), r.js('LANE.him.pose()')); r.use('provider', '#hives'); r.use('ambulance', '#morning')
    last = lambda type: r.js(f"LANE.state.log.filter(e=>e.type==='{type}').at(-1).result")
    every(r, 'bp'); a = last('bp'); r.at(500); r.pg.wait_for_timeout(600); every(r, 'bp'); z = last('bp'); r.use('skin', 'Feel'); r.shot('t2-shock'); check('without epinephrine his blood pressure falls and he goes into shock', z['sys'] < 90 < a['sys'], (a, z)); r.at(760); r.pg.wait_for_timeout(600); r.use('avpu'); r.pg.wait_for_timeout(300); print('     at 12:40 he is', last('avpu'), '| skin', last('skin')); r.shot('t3-confused')
    r.at(1199); r.pg.wait_for_function(f"()=>!{LANE}.lane||{LANE}.lane.over", timeout=20000); r.shot('t4-takeover')
# Every dangerous choice once, then everything else is still possible and he is handed over.
def harm(r):
    r.begin(); r.use('look'); r.use('approach'); r.use('oxygen', {'device': 'cannula', 'flow': '2'}, 'Put the prongs'); epi(r, 'Belly'); check('epinephrine in his belly: he gets no better, a pen is gone', r.js('LANE.flags.pens') == 1 and log(r, 'epi', "e.site==='trunk'") == 1)
    epi(r, 'Outer thigh, click and straight out'); check('an injector pulled straight out does not count as a dose', log(r, 'epi', 'e.heldSec<3') == 1); epi(r); check('the third pen in the right place works', log(r, 'epi', "e.site==='thigh'&&e.heldSec>=3") == 1); check('no more pens on the tray', r.pg.locator('#tlDock [data-use=epi]').count() == 0)
    r.use('gloves'); r.use('ambulance', '#emergency'); r.use('handoff'); check('no handoff before the crew is there', r.js('!LANE.state.ended')); r.at(r.js('LANE.t') + 365); r.pg.wait_for_function(f"()=>{LANE}.lane.flags.crew", timeout=30000); r.use('walk'); r.shot('h1-walk'); check('walked to the litter: counted, and the run goes on', log(r, 'walk') == 1 and r.js('!LANE.over')); r.use('handoff')

def by_keys(r):  # Tab, arrows, Enter and Escape only
    k = Keys(r); check('keys: Start Instruction has the focus when the lane is ready', k.here('Start Instruction')); k.go('Start Evaluation'); k.press('Enter'); r.pg.wait_for_timeout(300); k.go('Begin'); k.press('Enter'); r.pg.wait_for_selector('#tlDock [data-tab]'); r.pg.wait_for_timeout(200); check('keys: then the first menu has it', k.here('Hands'))
    k.act('Equipment', 'Put gloves on'); k.act('Move', 'Look over the room'); r.pg.wait_for_timeout(500); k.act('Move', 'Walk over'); r.pg.wait_for_timeout(500); check('keys: gloves, a look round, and over to him', r.js('!!(LANE.flags.gloves&&LANE.flags.looked&&LANE.flags.approached)'))
    k.act('Medicine', 'Epinephrine', spots=['Twist', 'Outer thigh, click and hold', 'Rub'], put=True); check('keys: epinephrine given', log(r, 'epi', "e.site==='thigh'&&e.heldSec>=3") == 1); k.act('Move', 'Lay him flat'); check('keys: laid flat', bool(r.js('LANE.flags.flat')))
    check('keys: the focus never drops off the page', not k.lost, k.lost); check('keys: nothing is more than 20 Tabs away', k.far <= 20, k.far)

with sync_playwright() as p:
    b = p.chromium.launch(args=ARGS)
    def part(name, f, size=(1280, 720)):
        if PART not in ('', name): return None
        t0 = time.time(); r = Run(b, size)
        try: f(r); print(f'     {name}: {time.time() - t0:.0f} s'); return r
        except Exception as e: print('     stopped at', r.js("[LANE?.t|0, LANE?.pick, LANE?.act?.spots?.().map(x=>x.label), LANE?.state.log.slice(-4).map(x=>x.type)]"), '|', str(e).split('\n')[0]); r.shot('stopped-' + name); check(f'{name}: can be played with buttons', False); print('     page errors:', r.errs); r.ctx.close(); return None
    r = part('run', full_run)
    if r:
        ev, done, missed, codes, txt = result(r); r.shot('10-review'); types = [e['type'] for e in ev if e['type'] != 'profile.updated']
        if missed or done.get('go') is not True: print('     ' + '\n     '.join(r.log))
        check('a clean run is a practice GO', done.get('go') is True, codes); check('nothing missed', not missed and not codes, [missed, codes])
        check('saved: started and completed, same session, nothing else', types.count('lane.started') == 1 and types.count('lane.completed') == 1 and not any(t.startswith(('run.', 'ict.', 'test.')) for t in types) and next(e['session'] for e in ev if e['type'] == 'lane.started') == done.get('session') and done.get('kind') == 'medical', types)
        check('review says practice, never passed or certified', 'Practice GO' in txt and 'raining aid' in txt and not any(w in txt.lower() for w in ('certif', 'you passed', 'qualified')), txt[:300])
        check('nothing asked of any other site', not [u for u in r.seen if not u.startswith((HOST, 'data:', 'blob:')) and '.supabase.co/' not in u], [u for u in r.seen if not u.startswith((HOST, 'data:', 'blob:'))][:5]); check('no page errors', not r.errs, r.errs[:3]); r.ctx.close()
    r = part('trap', trap)
    if r:
        ev, done, missed, codes, txt = result(r); r.shot('t5-review'); print('     codes:', codes)
        check('treated as simple hives: practice NO-GO with every reason', done.get('go') is False and {'ML1-11A', 'ML1-11D', 'ML1-11F-EPI', 'ML1-11H-GO', 'ML1-11H-PILL', 'ML1-7A-WELL'} <= set(codes), codes)
        check('the review names what made it a NO-GO', 'What made it a NO-GO' in txt and 'epinephrine' in txt.lower(), txt[:300]); check('no page errors (trap)', not r.errs, r.errs[:3]); r.ctx.close()
    r = part('harm', harm)
    if r:
        ev, done, missed, codes, txt = result(r); r.shot('h2-review'); print('     codes:', codes)
        check('gloves late, low oxygen and the walk are counted', done.get('go') is False and {'ML1-6A', 'ML1-11D', 'ML1-11H-WALK'} <= set(codes), codes); check('no page errors (harm)', not r.errs, r.errs[:3]); r.ctx.close()
    r = part('keys', by_keys)
    if r: check('no page errors (keyboard)', not r.errs, r.errs[:3]); r.ctx.close()
    if PART in ('', 'left'): left(b)
    if PART in ('', 'early'):
        r = Run(b, (390, 780)); check('phone: nothing runs off the side', not r.pg.evaluate('document.documentElement.scrollWidth>innerWidth+1')); r.shot('20-phone-start'); r.begin(); r.shot('21-phone')
        r.pg.click('[data-tl=guide]'); t = r.js('LANE.t'); r.pg.wait_for_timeout(400); check('Simulation Guide stops the clock', r.js('LANE.t') == t); r.shot('22-phone-guide'); r.pg.click('[data-tl=resume]'); r.pg.wait_for_timeout(200); check('and starts it again', r.js('LANE.t') > t)
        r.js("(()=>{window.__view=LANE.screen.canvas.getContext('webgl2');})()"); r.pg.click('[data-tl=exit]'); r.pg.wait_for_selector('#lnPick'); check('leaving gives the graphics memory back', r.pg.evaluate('__view.isContextLost()')); types = [e['type'] for e in r.events()]
        check('leaving early is saved as left early, with no result', 'lane.abandoned' in types and 'lane.completed' not in types, types); check('no page errors (phone)', not r.errs, r.errs[:3]); r.ctx.close(); view_lost(b); file_missing(b)
    b.close()
print(f"\n{'ALL PASS' if not fails else str(len(fails)) + ' FAILED: ' + '; '.join(fails)}"); sys.exit(1 if fails else 0)
