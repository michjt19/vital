# trauma_coach_ui.py — plays trauma lane 1 in Instruction, against a mocked REST API (no real account, no network). Checks: the whole lane is
# coached to the end from the start page, a wrong answer is explained and costs nothing, a mistake is stopped before it happens, Show me
# leaves the casualty and the run exactly as they were, and every later stage can be started once it is reached.
# Needs the same test build as trauma_lane_ui.py. Run from repo root:
#   python ict-sim-engine/tests/trauma_coach_ui.py [run|hands|hands:<stage>|show|fix|phone|keys|stages]   (no word = all). LANE_SHOTS=<dir> also saves pictures.
from lane_coach import *

# Only time is measured by these codes; Instruction has no time limit. Whether both seals and the needle were done at all is lines 9e(2) and 9e(5).
TIMED = {'TL1-12A-7MIN', 'TL1-12A-SEAL', 'TL1-12A-NDC', 'TL1-12G', 'TL1-9E5-HOLD'}
Coach.card = lambda s: {'rr': [str(i) for i in range(s.pg.locator('#tlSheet [data-f=rr]').count())], 'done': ['seal1', 'seal2', 'needle', 'dressing', 'lock'], 'meds': ['txa', 'ketamine', 'acetaminophen', 'meloxicam', 'suzetrigine', 'cefadroxil']}

# Everything Show me could leave behind: the run log, what has been done to him, how he lies, his clothes, the saved records.
SNAP = """()=>{const l=window.__ICT.traumaLane.lane,plain=(o)=>Object.fromEntries(Object.entries(o).filter(([,v])=>v===null||typeof v!=='object').map(([k,v])=>[k,typeof v==='number'?Math.round(v*100)/100:v]));
  return JSON.stringify({log:l.state.log,flags:plain(l.flags),things:Object.keys(l.flags).filter((k)=>l.flags[k]&&typeof l.flags[k]==='object').sort(),pose:l.him.pose(),cloth:l.him.cloth,armor:l.him.armor,seals:Object.keys(l.seals).filter((k)=>l.seals[k]),blood:l.him.marks.blood.value,
    shapes:(()=>{let n=0;l.stage.scene.traverse((o)=>{if(o.isMesh&&o.visible)n++});return n})(),records:JSON.parse(localStorage.getItem('ictse.events.v1')||'{}').events?.length||0})}"""
# A wrong answer or a mistake is explained and costs nothing: the log holds only what was done right.
def fix(b):
    said = "()=>[...document.querySelectorAll('#coCard .co-no')].map((q)=>q.innerText).join(' ')"; r = Coach(b, reached=9); r.teach(3); n = 0
    log = lambda t: r.pg.evaluate(f"(t)=>{LANE}.lane.state.log.filter((e)=>e.type===t).length", t)
    r.to('tray', 'seal1'); r.pg.wait_for_timeout(300); wrong = r.pg.evaluate(f"()=>{COACH}.step.parts[{COACH}.part].kit.by[0]"); r.pg.click(f'#coCard [data-co=kit][data-v="{wrong}"]'); r.pg.wait_for_timeout(300)
    check('a wrong pick from the bag says what that thing is for', len(r.pg.evaluate(said)) > 30 and r.ph()[0] == 'tray', r.pg.evaluate(said)); r.shot('f-tray')
    r.to('do', 'seal1'); r.pg.wait_for_timeout(600); a = log('seal')
    bad = r.pg.evaluate(f"()=>{COACH}.check({{type:'seal',wound:1,wiped:false,onExhale:true}})"); r.pg.wait_for_timeout(200); check('a seal on skin that was not wiped is stopped and explained', bad and 'wipe' in r.pg.evaluate(said).lower() and log('seal') == a, r.pg.evaluate(said)); r.shot('f-seal')
    r.to('ask'); st = r.ph()[1]; w = r.pg.evaluate(f"()=>{COACH}.step.ask.a.find((x)=>x[2]!==true)[0]"); r.pg.click(f'#coCard [data-co=answer][data-v="{w}"]'); r.pg.wait_for_timeout(300)
    check('a wrong answer is explained, and the question stays', len(r.pg.evaluate(said)) > 20 and r.ph()[0] == 'ask' and r.ph()[1] == st, r.pg.evaluate(said)); r.shot('f-ask')
    # TXA pushed in too fast, by hand
    r.to('do', 'txa'); r.pg.wait_for_function(f"()=>!{LANE}.lane.stage.moving()&&!{LANE}.lane.busy"); r.pg.wait_for_timeout(900); m = r.pg.evaluate(r.MARK); M = r.pg.mouse; M.move(m['x'], m['y']); M.down()
    for i in range(12): M.move(m['x'], min(716, m['y'] + 30 * i)); r.pg.wait_for_timeout(16)
    M.up(); r.pg.wait_for_timeout(500); check('TXA pushed in too fast is stopped and explained', 'fast' in r.pg.evaluate(said) and log('med') == 0, (r.pg.evaluate(said), log('med'))); r.shot('f-txa'); r.one(); check('and can then be done again', log('med') == 1, r.ph())
    # the needle pulled out too soon, and in the wrong place
    r.to('do', 'needle'); before = log('needleHub'); bad = r.pg.evaluate(f"()=>{COACH}.check({{type:'needleSet',side:'R',site:'AAL5',offCm:0}})"); r.pg.wait_for_timeout(200); check('the needle on the wrong side is stopped', bad and 'right side' in r.pg.evaluate(said), r.pg.evaluate(said)); r.shot('f-needle')
    while not (r.ph()[1] == 'needle' and r.ph()[2] == 4): r.one()
    r.pg.evaluate(f"()=>{{{LANE}.lane.act.spots()[0].run().catch(()=>{{}})}}"); r.pg.wait_for_timeout(500); check('the needle pulled out too soon is stopped', log('needleOut') == 0 and 'soon' in r.pg.evaluate(said).lower(), r.pg.evaluate(said))
    r.one(); check('and comes out after the hold, catheter left in', log('needleOut') == 1); r.to('do', 'card'); r.pg.wait_for_selector('#tlSheet form'); r.pg.click('#tlSheet [data-send]'); r.pg.wait_for_timeout(300); t = r.pg.inner_text('#tlSheet'); check('an empty casualty card names what is missing', 'Not on the card yet' in t, t[-300:]); r.shot('f-card')
    r.to('end'); r.pg.wait_for_timeout(800); check('nothing wrong was counted: no score, no result record', not [e for e in r.events() if e['type'] in ('lane.completed', 'lane.started', 'lane.abandoned')]); r.shot('f-end'); check('no errors on the page', not r.errs, r.errs[:3]); r.pg.context.close()

SHOW = ((1, ['fire', 'limbs', 'drag']), (2, ['gloves', 'sweep']), (3, ['openFront', 'seal1', 'seal2']), (4, ['lock', 'txa']), (6, ['burp', 'clean', 'needle']), (8, ['dress']), (9, ['litter', 'secure']))
PHONE = ((1, ['fire', 'limbs', 'drag']), (2, ['sweep']), (3, ['openFront', 'seal1', 'check1']), (4, ['lock', 'txa']), (6, ['needle']), (8, ['examHead', 'examTrunk', 'examLegs']), (9, ['secure', 'card']))
if __name__ == '__main__': main(TIMED, SHOW, (3, 'check2'), SNAP, fix, PHONE)
