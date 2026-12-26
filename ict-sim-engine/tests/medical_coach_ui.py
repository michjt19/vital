# medical_coach_ui.py — plays medical lane 1 in Instruction, against a mocked REST API (no real account, no network). Checks: the whole lane is
# coached to the end from the start page, a wrong answer is explained and costs nothing, a mistake is stopped before it happens, Show me
# leaves the patient and the run exactly as they were, and every later stage can be started once it is reached.
# Needs the same test build as medical_lane_ui.py. Run from repo root:
#   python ict-sim-engine/tests/medical_coach_ui.py [run|hands|hands:<stage>|show|fix|phone|keys|stages]   (no word = all). LANE_SHOTS=<dir> also saves pictures.
import os
os.environ['LANE_KIND'] = 'medical'
from lane_coach import *

# Only time is measured by these codes: the 5 and 15 minute limits, which Instruction does not have.
TIMED = {'ML1-7H', 'ML1-STD15'}
Coach.card = lambda s: {'problem': 'severe', 'done': ['epi1', 'epi2', 'oxygen', 'flat', 'iv', 'dph', 'stinger'], 'plan': 'er'}

# Everything Show me could leave behind: the run log, what has been done to him, how he sits or lies, what is on him, the saved records.
SNAP = """()=>{const l=window.__ICT.medicalLane.lane,plain=(o)=>Object.fromEntries(Object.entries(o).filter(([,v])=>v===null||typeof v!=='object').map(([k,v])=>[k,typeof v==='number'?Math.round(v*100)/100:v]));
  return JSON.stringify({log:l.state.log,flags:plain(l.flags),things:Object.keys(l.flags).filter((k)=>l.flags[k]&&typeof l.flags[k]==='object').sort(),pose:l.him.pose(),
    shapes:(()=>{let n=0;l.stage.scene.traverseVisible((o)=>{if(o.isMesh)n++});return n})(),records:JSON.parse(localStorage.getItem('ictse.events.v1')||'{}').events?.length||0})}"""

# A wrong answer or a mistake is explained and costs nothing: the log holds only what was done right.
def fix(b):
    said = "()=>[...document.querySelectorAll('#coCard .co-no')].map((q)=>q.innerText).join(' ')"; r = Coach(b, reached=STAGES); r.teach(3)
    log = lambda t: r.pg.evaluate(f"(t)=>{LANE}.lane.state.log.filter((e)=>e.type===t).length", t)
    stop = lambda a: r.pg.evaluate(f"()=>!!{COACH}.check({a})")
    r.to('ask', 'what'); w = r.pg.evaluate(f"()=>{COACH}.step.ask.a.find((x)=>x[2]!==true)[0]"); r.pg.click(f'#coCard [data-co=answer][data-v="{w}"]'); r.pg.wait_for_timeout(300)
    check('a wrong answer is explained, and the question stays', len(r.pg.evaluate(said)) > 20 and r.ph()[:2] == ['ask', 'what'], r.pg.evaluate(said)); r.shot('f-ask')
    r.to('tray', 'epi'); r.pg.wait_for_timeout(300); wrong = r.pg.evaluate(f"()=>{COACH}.step.parts[{COACH}.part].kit.by[0]"); r.pg.click(f'#coCard [data-co=kit][data-v="{wrong}"]'); r.pg.wait_for_timeout(300)
    check('a wrong pick from the tray says what that thing is for', len(r.pg.evaluate(said)) > 30 and r.ph()[0] == 'tray', r.pg.evaluate(said)); r.shot('f-tray')
    # the injector in the wrong place, and let go too early
    r.to('do', 'epi'); r.pg.wait_for_timeout(600)
    for site, word in (('hand', 'Never there'), ('buttock', 'Never there'), ('thighIn', 'inside of his thigh'), ('armR', 'outer thigh')):
        bad = stop(f"{{type:'epi',site:'{site}'}}"); r.pg.wait_for_timeout(150); check(f'the injector on the wrong place is stopped: {site}', bad and word in r.pg.evaluate(said) and log('epi') == 0, r.pg.evaluate(said))
    r.shot('f-site'); bad = stop("{type:'epi',site:'thigh',heldSec:1.1}"); r.pg.wait_for_timeout(150); check('the injector let go early is stopped and explained', bad and '3 full seconds' in r.pg.evaluate(said) and log('epi') == 0, r.pg.evaluate(said))
    r.one(); check('and can then be done again', log('epi') == 1, r.ph())
    r.to('do', 'oxygen'); r.pg.wait_for_timeout(300); bad = stop("{type:'oxygen',device:'nrb',flow:15,bagFull:false}"); r.pg.wait_for_timeout(150); check('a mask with a flat bag is stopped', bad and 'bag' in r.pg.evaluate(said) and log('oxygen') == 0, r.pg.evaluate(said)); r.shot('f-bag')
    # diphenhydramine pushed in too fast, by hand
    r.to('do', 'dph'); r.pg.wait_for_function(f"()=>!{LANE}.lane.stage.moving()&&!{LANE}.lane.busy"); r.pg.wait_for_timeout(900)
    for _ in range(40):
        m = r.pg.evaluate(r.MARK)
        if m.get('slow'): break
        r.pg.wait_for_timeout(100)
    M = r.pg.mouse; M.move(m['x'], m['y']); M.down()
    for i in range(12): M.move(m['x'], min(716, m['y'] + 30 * i)); r.pg.wait_for_timeout(16)
    M.up(); r.pg.wait_for_timeout(500); check('diphenhydramine pushed in too fast is stopped and explained', 'fast' in r.pg.evaluate(said) and log('med') == 0, (r.pg.evaluate(said), log('med'), m)); r.shot('f-dph'); r.one(); check('and can then be done again', log('med') == 1, r.ph())
    # the note
    r.to('do', 'note'); r.pg.wait_for_selector('#tlSheet form'); r.step({'problem': 'hives', 'done': [], 'plan': 'quarters'}); r.pg.wait_for_timeout(300); t = r.pg.inner_text('#lane'); check('a note that says simple hives is sent back', 'severe allergic reaction' in t and log('note') == 0, t[-300:])
    r.step({'problem': 'severe', 'done': ['epi1'], 'plan': 'er'}); r.pg.wait_for_timeout(300); t = r.pg.inner_text('#lane'); check('a note with things missing names them', 'Not on the note yet' in t and 'second dose' in t and log('note') == 0, t[-300:]); r.shot('f-note')
    r.to('end'); r.pg.wait_for_timeout(800); check('nothing wrong was counted: no score, no result record', not [e for e in r.events() if e['type'] in ('lane.completed', 'lane.started', 'lane.abandoned')]); r.shot('f-end'); check('no errors on the page', not r.errs, r.errs[:3]); r.pg.context.close()

SHOW = ((2, ['airway', 'listen']), (3, ['epi', 'oxygen']), (4, ['skin', 'bleeding', 'cover']), (6, ['bp', 'ox', 'temp', 'iv', 'dph', 'stinger']), (7, ['gear']), (8, ['litter', 'straps'])) # every step that offers it
PHONE = ((1, ['gloves']), (2, ['airway', 'listen']), (3, ['epi', 'oxygen']), (4, ['skin', 'cover']), (6, ['bp', 'iv', 'dph', 'stinger']), (7, ['gear']), (8, ['note', 'litter', 'straps']))
if __name__ == '__main__': main(TIMED, SHOW, (2, 'listen'), SNAP, fix, PHONE)
