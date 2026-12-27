# lane_coach.py — shared by the two lanes' Instruction tests: a player that goes by what the coach's card, ring and arrow say, and the checks that
# are the same for every lane. Each lane's own steps, forms and mistakes are in trauma_coach_ui.py and medical_coach_ui.py.
import math, subprocess
from lane_common import *

COACH = LANE + '.lane.coach'
# The coached run, scored by Evaluation's own rules: doing exactly what Instruction teaches has to leave no step missed there. Instruction has no
# time limit (reading the cards and the film cuts count in its clock), so the codes that only measure time are left out by each lane (timed).
SCORE = """import {finalize} from './ict-sim-engine/engine/src/%s/score.js';let s='';for await(const c of process.stdin)s+=c;const r=finalize(JSON.parse(s));console.log(JSON.stringify({go:r.record?.result??r.result,missed:(r.lines||[]).filter(l=>l.verdict==='NO-GO').map(l=>[l.id,...(l.reasons||[])]),errors:(r.errorLog||r.record?.errorLog||[]).map(e=>e.code)}))""".replace('%s', KIND)
def graded(state): return json.loads(subprocess.run(['node', '--input-type=module', '-e', SCORE], input=state, capture_output=True, text=True, encoding='utf-8', check=True).stdout)
class Coach(Run):
    rows = []
    def ph(s): return s.pg.evaluate(f"()=>{{const c={COACH};return [c.phase,c.step?.id||'',c.part]}}")
    def teach(s, stage=1):
        t = time.time()
        if s.pg.locator('#tlFrom').count(): s.pg.select_option('#tlFrom', str(stage))
        s.pg.click('[data-tl=teach]')
        if stage == 1: s.pg.click('[data-tl=go]')
        s.pg.wait_for_function(f"()=>!{LANE}.lane.rush&&['ask','tray','do'].includes({COACH}?.phase)", timeout=120000); print(f'     stage {stage} ready in {time.time() - t:.1f} s')
    def change(s, was, timeout=60000):
        try: s.pg.wait_for_function(f"(w)=>{{const l={LANE}.lane,c=l?.coach;return !c||JSON.stringify([c.phase,c.step?.id||'',c.part])!==w}}", arg=json.dumps(was, separators=(',', ':')), timeout=timeout)
        except Exception: raise SystemExit(f'stuck at {was}: ' + s.pg.evaluate(f"()=>JSON.stringify({{act:{LANE}.lane.pick,busy:{LANE}.lane.busy,t:{LANE}.lane.t,log:{LANE}.lane.state.log.slice(-4),card:document.querySelector('#coCard').innerText}})") + ' ' + ' | '.join(s.errs))
    # What the ring and arrow on the screen say to do right now, in page coordinates.
    MARK = """()=>{const l=window.__ICT.%sLane.lane,c=l?.coach;if(!c||c.phase!=='do')return {over:true};const st=c.step,p=st.parts[c.part],a=l.act;
      if(!a||l.busy||l.stage.moving()||l.him.moving())return {wait:true};const ok=(x)=>!p.pick||p.pick.some((q)=>x.startsWith(q)),free=(p.only||[]).find((id)=>document.querySelector(`#coCard [data-co=chip][data-v="${id}"]:not([disabled])`));
      if(p.go&&document.querySelector('#coCard [data-co=go]'))return {press:'#coCard [data-co=go]'};if(free)return {press:`#coCard [data-co=chip][data-v="${free}"]`};if(p.sheet&&document.querySelector('#tlSheet form'))return {card:true};if(document.querySelector('#tlSheet [data-f=n]'))return {count:true};
      const m=a.mark?.(ok);if(!m)return {wait:true};const at=m.screen?{x:m.screen[0]*innerWidth,y:m.screen[1]*innerHeight}:l.stage.onScreen(m.at),way=(m.path||(m.to?[m.to]:[])).map((q)=>l.stage.onScreen(q)).filter(Boolean).map((q)=>[q.x,q.y]);return {x:at?.x,y:at?.y,to:way.length?way:null,dir:m.dir||null,hold:!!m.hold,round:!!m.round,both:!!m.both,held:m.wait!=null&&m.wait<1&&!m.slow,slow:m.slow||0,breath:!!m.breath,shown:!document.querySelector('#coMark').hidden}}""".replace('%sLane', KIND + 'Lane')
    # Plays a part with the mouse, going only by the ring and the arrow.
    def by_hand(s):
        try: s.by_hand1()
        except SystemExit as e:
            if PART != 'hands-all': raise
            print('  FAULT ' + str(e)[:700], flush=True); fails.append(str(e)[:60]); s.pg.evaluate(f"()=>{{{COACH}.play().catch(()=>{{}})}}"); s.pg.mouse.up(); s.change(s.ph())
    def by_hand1(s):
        M = s.pg.mouse; was = s.ph(); t = time.time(); tries = 0; key = lambda m: (round(m.get('x') or 0) // 12, round(m.get('y') or 0) // 12)
        while s.ph() == was:
            if time.time() - t > (20 if PART == 'hands-all' else 45): s.shot('stuck-' + was[1]); raise SystemExit(f'by hand, stuck at {was}: {m}, tries {tries}, last log ' + s.pg.evaluate(f"()=>JSON.stringify({LANE}.lane.state.log.slice(-3))"))
            m = s.pg.evaluate(s.MARK)
            if m.get('over'): break
            if m.get('wait') or m.get('held'): s.pg.wait_for_timeout(80); continue
            if m.get('press'): s.pg.click(m['press']); s.pg.wait_for_timeout(120); continue
            if m.get('count'): s.pg.fill('#tlSheet [data-f=n]', '9'); s.pg.click('#tlSheet [data-send]'); s.pg.wait_for_timeout(150); continue
            if m.get('card'): s.fill_card(); continue
            if m.get('x') is None or not (0 < m['x'] < 1280 and 0 < m['y'] < 720): s.off.append((was[1], was[2], m.get('x') and round(m['x']), m.get('y') and round(m['y']))); s.pg.wait_for_timeout(150); tries += 1; (tries > 20) and s.shot('off-' + was[1]); 
            if tries > 20 and m.get('x') is None: raise SystemExit(f'the ring is off the screen at {was}')
            if m.get('x') is None: continue
            tries += 1; x, y = m['x'], m['y']; M.move(x, y); s.pg.wait_for_timeout(40)
            if m['breath']: s.pg.wait_for_function(f"()=>{{const w={LANE}.lane.breath;return w>0.45&&w<0.8}}")
            M.down()
            if m['round']:
                for k in range(54): M.move(x + 34 * math.cos(k / 2.2), y + 34 * math.sin(k / 2.2)); s.pg.wait_for_timeout(16)
            elif m['to'] or m['dir']:
                l = math.hypot(*(m['dir'] or [1, 0])); way = [[x, y]] + (m['to'] or [[x + m['dir'][0] / l * 330, y + m['dir'][1] / l * 330]]); way += (way[-2::-1] + way[1:]) * 2 * m['both']
                for (ax, ay), (bx, by) in zip(way, way[1:]):
                    n = max(4, int(math.hypot(bx - ax, by - ay) / 24))
                    for k in range(1, n + 1): M.move(max(3, min(1277, ax + (bx - ax) * k / n)), max(3, min(717, ay + (by - ay) * k / n))); s.pg.wait_for_timeout(18 if not m['slow'] else int(1300 * m['slow'] / SPEED / n))
                if m['hold']: s.pg.wait_for_timeout(900)
            if m['hold'] and not m['to'] and not m['dir']:
                for k in range(90):
                    s.pg.wait_for_timeout(50); n = s.pg.evaluate(s.MARK)
                    if n.get('over') or n.get('wait') or n.get('press') or key(n) != key(m) and k > 6: break
            M.up(); s.pg.wait_for_timeout(90)
        s.tries[f'{was[1]}/{was[2]}'] = tries
    off = []; tries = {}
    def fill_card(s): s.step(s.card()); s.pg.wait_for_timeout(150) # card: each lane's own form, filled in right
    # does whatever the card asks, the right way
    def one(s, hands=False):
        was = s.ph(); k, step, part = was
        if k == 'end': return
        if k == 'ask': s.pg.evaluate(f"()=>{{const st={COACH}.step,a=st.ask.a.find((x)=>x[2]===true);document.querySelector(`#coCard [data-co=answer][data-v=\"${{a[0]}}\"]`).click()}}")
        elif k == 'tray': s.pg.evaluate(f"()=>{{const c={COACH};document.querySelector(`#coCard [data-co=kit][data-v=\"${{c.step.parts[c.part].kit.need}}\"]`).click()}}")
        elif k == 'right': s.pg.click('#coCard [data-co=next]')
        elif k == 'title': s.pg.evaluate("()=>document.querySelector('#coTitle:not([hidden]) [data-co=skip]')?.click()")
        elif k == 'do' and hands: s.by_hand(); return
        elif k == 'do': s.pg.evaluate(f"()=>{{window.__no=null;{COACH}.play().catch((e)=>{{window.__no=String(e)}})}}")
        s.change(was)
    def to(s, phase, step=None):
        while True:
            k, st, _ = s.ph()
            if k == phase and (step is None or st == step): return
            if k == 'end': raise SystemExit(f'ended before {phase} {step}')
            s.one()

def whole(b, timed, hands=False, first=1):
    r = Coach(b, reached=first - 1); check('the start page offers Instruction and Evaluation', r.pg.locator('[data-tl=teach]').is_enabled() and r.pg.locator('[data-tl=test]').is_enabled()); r.shot('c00-start'); r.teach(first); seen, t0 = [], time.time();
    while True:
        k, st, part = r.ph()
        if k == 'end': break
        if (k, st, part) not in seen:
            seen.append((k, st, part)); print(f'  {time.time() - t0:6.1f} {k} {st} {part}', flush=True)
            if k in ('ask', 'tray', 'do', 'right'): r.pg.wait_for_timeout(350); r.shot(f'c{len(seen):03d}-{st}-{k}{part}')
        r.one(hands)
    if hands: print('  tries:', r.tries); print('  ring off the screen:', r.off); check('the ring is always on the screen', not r.off, r.off)
    r.pg.wait_for_selector('#coEnd:not([hidden])'); r.pg.wait_for_timeout(400); r.shot('c999-end')
    ev = [e for e in r.events() if e['type'].startswith('lane.') and e.get('session') != 'old']; check('every stage saved, the last one finished', [(e['type'], e['stage'], e['finished']) for e in ev] == [('lane.coached', n, n == STAGES) for n in range(first, STAGES + 1)], ev)
    if first == 1: g = graded(r.pg.evaluate(f"()=>JSON.stringify({LANE}.lane.state)")); check('doing what Instruction teaches misses no step in Evaluation', set(c for m in g['missed'] for c in m[1:]) | set(g['errors']) <= timed, g)
    check('no errors on the page', not r.errs, r.errs); return r

# Show me leaves nothing behind: the run log, what has been done to him, how he lies, his clothes, the saved records.
# plan: (stage, steps) to try Show me on. halfway: (stage, step) to stop in the middle of. SNAP: a script that lists all of that for the lane.
def show(b, plan, halfway, SNAP):
    for first, steps in plan:
        r = Coach(b, reached=STAGES); r.teach(first)
        for st in steps:
            r.to('do', st); r.pg.wait_for_function(f"()=>!{LANE}.lane.stage.moving()&&!{LANE}.lane.busy&&!{LANE}.lane.him.moving()"); r.pg.wait_for_timeout(500)
            if not r.pg.locator('#coCard [data-co=show]').count(): print(f'     {st}: no Show me here'); continue
            a, t = r.pg.evaluate(SNAP), time.time(); r.pg.click('#coCard [data-co=show]'); r.pg.wait_for_function(f"()=>{COACH}.phase==='demo'"); r.pg.wait_for_timeout(700); r.shot(f's-{st}')
            r.pg.wait_for_function(f"()=>{COACH}.phase==='do'&&!document.querySelector('.co').classList.contains('dip')", timeout=60000); r.pg.wait_for_timeout(900); z = r.pg.evaluate(SNAP); A, Z = json.loads(a), json.loads(z)
            check(f'Show me leaves everything as it was: {st} ({time.time() - t:.1f} s)', A == Z, {k: (A[k], Z[k]) for k in A if A[k] != Z[k]}); r.shot(f's-{st}-after')
        # stopping it half way leaves nothing either
        if first == halfway[0]:
            r.to('do', halfway[1]); r.pg.wait_for_timeout(1200)
            if r.pg.locator('#coCard [data-co=show]').count(): a = r.pg.evaluate(SNAP); r.pg.click('#coCard [data-co=show]'); r.pg.wait_for_timeout(400); r.pg.click('#coWatch [data-co=stop]'); r.pg.wait_for_function(f"()=>{COACH}.phase==='do'&&!document.querySelector('.co').classList.contains('dip')"); r.pg.wait_for_timeout(900); A, Z = json.loads(a), json.loads(r.pg.evaluate(SNAP)); check('Show me stopped half way leaves everything as it was', A == Z, {k: (A[k], Z[k]) for k in A if A[k] != Z[k]})
        r.one(); check(f'the step after Show me still works (stage {first})', not r.errs, r.errs[:3]); r.pg.context.close()

# The same coach on a phone: nothing runs off the side, the ring stays clear of the card.
def phone(b, plan):
    r = Coach(b, size=(390, 844), reached=STAGES); wide = "()=>document.documentElement.scrollWidth<=innerWidth+1&&document.querySelector('#lane').scrollLeft===0"; r.pg.wait_for_timeout(500); r.shot('p-start'); check('phone: the start page fits', r.pg.evaluate(wide)); r.teach(1); hidden = []
    for first, steps in plan:
        if first > 1: r.pg.click('#coBar [data-co=list]'); r.pg.wait_for_timeout(200); first == 3 and r.shot('p-list'); r.pg.click(f'#coList [data-co=again][data-v="{first}"]'); r.pg.wait_for_function(f"()=>!{LANE}.lane?.rush&&{COACH}?.stage==={first}&&['ask','tray','do'].includes({COACH}.phase)", timeout=90000)
        for st in steps:
            r.to('do', st); r.pg.wait_for_function(f"()=>!{LANE}.lane.stage.moving()&&!{LANE}.lane.busy"); r.pg.wait_for_timeout(1300); r.shot(f'p-{st}')
            q = r.pg.evaluate("()=>{const m=document.querySelector('#coMark'),c=document.querySelector('#coCard').getBoundingClientRect(),g=m.querySelector('.co-ring').getBoundingClientRect();return {on:!m.hidden,x:g.x+g.width/2,y:g.y+g.height/2,card:c.top,w:c.width}}")
            if q['on'] and not (10 < q['x'] < 380 and 60 < q['y'] < q['card']): hidden.append((st, q))
            if not r.pg.evaluate(wide): hidden.append((st, 'too wide'))
    check('phone: the ring is on the screen and clear of the card', not hidden, hidden); check('no errors on the page', not r.errs, r.errs[:3]); r.pg.context.close()

# The first two stages with the keyboard alone.
def keys(b):
    r = Coach(b); K = r.pg.keyboard; r.pg.focus('[data-tl=teach]'); K.press('Enter'); r.pg.wait_for_timeout(300); r.pg.wait_for_function("()=>document.activeElement?.dataset.tl==='go'"); K.press('Enter'); r.pg.wait_for_function(f"()=>['ask','tray','do'].includes({COACH}?.phase)", timeout=90000); t = time.time(); lost = []
    here = "()=>{const a=document.activeElement;return {co:a?.dataset?.co||'',v:a?.dataset?.v||'',tag:a?.tagName,inside:!!a?.closest?.('#coCard,#tlSheet')}}"
    def go(test):
        for _ in range(24):
            q = r.pg.evaluate(here)
            if test(q): K.press('Enter'); return True
            K.press('Tab')
        return False
    while r.pg.evaluate(f"()=>{COACH}.stage") < 3 and r.ph()[0] != 'end':
        if time.time() - t > 300: raise SystemExit(f'keyboard: stuck at {r.ph()}')
        was = r.ph(); k = was[0]
        if k in ('settle', 'title', 'demo'): r.pg.wait_for_timeout(100); continue
        q = r.pg.evaluate(here)
        if not q['inside'] and k in ('ask', 'tray', 'right', 'do'): lost.append((was, q)); r.pg.evaluate("()=>document.querySelector('#coCard h2')?.focus()")
        if k == 'ask': v = r.pg.evaluate(f"()=>{COACH}.step.ask.a.find((x)=>x[2]===true)[0]"); go(lambda q: q['co'] == 'answer' and q['v'] == v); r.change(was); continue
        if k == 'tray': v = r.pg.evaluate(f"()=>{COACH}.step.parts[{COACH}.part].kit.need"); go(lambda q: q['co'] == 'kit' and q['v'] == v); r.change(was); continue
        if k == 'right': go(lambda q: q['co'] == 'next'); r.change(was); continue
        if k != 'do' or r.js('LANE.busy||LANE.stage.moving()'): r.pg.wait_for_timeout(120); continue
        if r.pg.locator('#tlSheet [data-f=n]').count(): r.pg.focus('#tlSheet [data-f=n]'); K.type('9'); K.press('Enter'); r.pg.wait_for_timeout(200); continue
        have = r.pg.evaluate("()=>[...document.querySelectorAll('#coCard [data-co]:not([disabled])')].map((q)=>q.dataset.co)")
        if 'chip' in have: go(lambda q: q['co'] == 'chip')
        elif 'go' in have: go(lambda q: q['co'] == 'go')
        elif 'spot' in have: go(lambda q: q['co'] == 'spot')
        elif 'buttons' in have: go(lambda q: q['co'] == 'buttons')
        r.pg.wait_for_timeout(250)
    check('two stages done with the keyboard alone', r.pg.evaluate(f"()=>{COACH}.stage") >= 3); check('the keyboard is never lost', not lost, lost[:4]); check('no errors on the page', not r.errs, r.errs[:3]); r.pg.context.close()

# Every later stage can be started once it is reached, from the start page.
def stages(b):
    for n in range(2, STAGES + 1): r = Coach(b, reached=STAGES); r.teach(n); check(f'stage {n} can be started on its own', r.pg.evaluate(f"()=>{COACH}.stage") == n and not r.errs, r.errs[:3]); r.pg.context.close()

def main(timed, show_plan, halfway, snap, fix, phone_plan):
    with sync_playwright() as p:
        b = p.chromium.launch(args=ARGS)
        if PART in ('', 'run'): whole(b, timed)
        if PART in ('', 'hands'): whole(b, timed, hands=True)
        for name, part in (('show', lambda b: show(b, show_plan, halfway, snap)), ('fix', fix), ('phone', lambda b: phone(b, phone_plan)), ('keys', keys), ('stages', stages)):
            if PART in ('', name): part(b)
        if PART == 'hands-all': whole(b, timed, hands=True, first=int(os.environ.get('FIRST', 1))) # goes on past a part that cannot be done by hand, and lists them all
        if PART.startswith('hands:'): whole(b, timed, hands=True, first=int(PART[6:]))
        b.close()
    print('ALL PASS' if not fails else f'{len(fails)} FAILED: ' + '; '.join(fails)); sys.exit(1 if fails else 0)
