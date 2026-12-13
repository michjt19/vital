# plans_ui.py — Phase 2.5 plan builder, calendar, print and Soldier dashboard card against a mocked Supabase REST API.
import sys as _s; _s.stdout.reconfigure(encoding="utf-8")
# Run from repo root after a build: python ict-sim-engine/tests/plans_ui.py   (exit code = result)
import datetime as dt, json, os, sys, time, urllib.parse
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(__file__))
from eng_common import URL, login_stub, skip_onb, OUT_DIR

DAY = 86400000; NOW = int(time.time() * 1000)
TODAY = dt.date.today(); D = lambda n: (TODAY + dt.timedelta(days=n)).isoformat()
UNITS = [{'id': 'u1', 'parent_id': None, 'name': 'HESD', 'kind': 'unit'}, {'id': 's1', 'parent_id': 'u1', 'name': 'Section A', 'kind': 'section'}]
PROFILES = [{'id': 'a', 'full_name': 'Able', 'rank': 'SPC', 'mos': '68W', 'unit': ''}, {'id': 'b', 'full_name': 'Baker', 'rank': 'SGT', 'mos': '68W', 'unit': ''}]
EVENTS = [{'user_id': 'a', 'payload': {'type': 'ict.completed', 'ict': 'tq-tfc', 'ts': NOW - 10 * DAY}}]  # a current on TQ; b has nothing
fails = []
def check(name, cond, extra=''):
    print(('PASS ' if cond else 'FAIL ') + name + (f'  [{extra}]' if extra and not cond else ''))
    if not cond: fails.append(name)

def mock(ctx, st):
    def h(route):
        r = route.request; u = urllib.parse.urlparse(r.url); path = u.path.split('/rest/v1/')[-1]; q = urllib.parse.unquote(u.query)
        if r.method != 'GET':
            st['log'].append((r.method, path, q, r.post_data))
            if path == 'rpc/save_training_plan':
                b = json.loads(r.post_data); pid = b['p_id'] or f'p{len(st["plans"]) + 1}'
                st['plans'] = [p for p in st['plans'] if p['id'] != pid] + [{'id': pid, 'unit_id': b['p_unit'], 'title': b['p_title'].strip(), 'event_date': b['p_date'], 'event_time': (b['p_time'] + ':00') if b['p_time'] else None, 'location': b['p_location'], 'duration_min': b['p_duration'], 'notes': b['p_notes'], 'status': 'published', 'created_by': 'me', 'plan_tasks': [{'ict_id': t} for t in b['p_tasks']], 'plan_attendees': [{'user_id': x} for x in b['p_attendees']]}]
                return route.fulfill(status=200, content_type='application/json', body=json.dumps(pid))
            if path == 'training_plans' and r.method == 'DELETE':
                st['plans'] = [p for p in st['plans'] if f"id=eq.{p['id']}" not in q]
                return route.fulfill(status=200, content_type='application/json', body='[{"id":"p1"}]')
            return route.fulfill(status=204, body='')
        if path == 'user_roles': data = st['members'] if 'role=eq.soldier' in q else st['roles']
        elif path == 'org_units': data = UNITS
        elif path == 'role_requests': data = []
        elif path == 'profiles': data = PROFILES
        elif path == 'training_events': data = EVENTS if 'user_id=in.' in q else []
        elif path == 'training_plans': data = st['mine'] if 'plan_attendees.user_id=eq.' in q else st['plans']
        else: return route.abort()
        route.fulfill(status=200, content_type='application/json', body=json.dumps(data))
    ctx.route('**/rest/v1/**', h)

def open_ctx(b, st, vp=None):
    ctx = b.new_context(viewport=vp or {'width': 1280, 'height': 1000}); login_stub(ctx); mock(ctx, st)
    pg = ctx.new_page(); skip_onb(pg, 'light'); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.add_init_script('window.print = () => { window.__printed = (window.__printed || 0) + 1; };')
    return ctx, pg, errs

with sync_playwright() as p:
    b = p.chromium.launch()
    st = {'roles': [{'role': 'trainer', 'unit_id': 's1'}], 'members': [{'user_id': 'a', 'unit_id': 's1'}, {'user_id': 'b', 'unit_id': 's1'}], 'plans': [], 'mine': [], 'log': []}
    ctx, pg, errs = open_ctx(b, st)
    pg.goto(URL + '#trainer'); pg.wait_for_selector('#trRoster tr[data-uid]', timeout=15000)
    pg.click('#trTabs [data-v="plans"]'); pg.wait_for_selector('#trCal .cal', timeout=8000)
    check('plans: 30-day calendar shows 1–2 months', pg.locator('#trCal .cal').count() in (1, 2), pg.locator('#trCal .cal').count())
    pg.click('#trHorizon [data-v="90"]'); check('plans: 90-day calendar shows 3–4 months', pg.locator('#trCal .cal').count() in (3, 4))
    check('plans: empty state', 'No plans yet' in pg.inner_text('#trPlanList'))
    pg.click('#trNewPlan'); pg.wait_for_selector('#trPlanForm:not([hidden])')
    check('form: calendar hidden while editing', pg.locator('#trPlansCard').is_hidden())
    check('form: single section → section picker hidden', pg.locator('#pfUnitWrap').is_hidden())
    pg.click('#pfSubmit'); check('form: validation blocks empty title', 'Title is required' in pg.inner_text('#pfMsg'))
    pg.fill('#pfName', 'Sergeants Time — TQ lane'); pg.fill('#pfDate', D(-1)); pg.click('#pfSubmit')
    check('form: past date rejected', 'past' in pg.inner_text('#pfMsg'), pg.inner_text('#pfMsg'))
    pg.fill('#pfDate', D(5)); pg.fill('#pfTime', '09:30'); pg.fill('#pfLoc', 'Bldg 2'); pg.fill('#pfDur', '90')
    pg.click('#pfSubmit'); check('form: needs a task', 'at least one task' in pg.inner_text('#pfMsg'))
    pg.check('[data-pf-task="tq-tfc"]')
    sel = pg.eval_on_selector_all('#pfRoster [data-pf-sol]', 'es=>es.filter(e=>e.checked).map(e=>e.dataset.pfSol)')
    check('roster: only Soldier who has not started TQ pre-checked', sel == ['b'], sel)
    check('roster: "Needs it" tag on suggested Soldier', 'Needs it' in pg.inner_text('#pfRoster label:has([data-pf-sol="b"])'))
    eq = pg.locator('#pfEquip li').all_inner_texts(); check('equipment: TQ kit listed', 'Tourniquet' in eq, eq)
    pg.check('[data-pf-sol="a"]')  # manual add
    pg.check('[data-pf-task="io-0237"]')  # a hasn't started IO → suggested, but a was hand-set → stays as set (checked)
    sel = pg.eval_on_selector_all('#pfRoster [data-pf-sol]', 'es=>es.filter(e=>e.checked).map(e=>e.dataset.pfSol)')
    check('roster: manual choice kept when tasks change', sorted(sel) == ['a', 'b'], sel)
    eq = pg.locator('#pfEquip li').all_inner_texts(); check('equipment: union, no duplicate Gloves', eq.count('Gloves') == 1 and 'Sharps container' in eq, eq)
    pg.click('#pfSubmit'); pg.wait_for_function("()=>document.querySelector('#trPlanMsg').textContent.includes('Published')", timeout=5000)
    rpc = [json.loads(l[3]) for l in st['log'] if l[1] == 'rpc/save_training_plan']
    check('publish: one atomic RPC with fields, tasks, roster', len(rpc) == 1 and rpc[0]['p_id'] is None and rpc[0]['p_unit'] == 's1' and rpc[0]['p_date'] == D(5) and rpc[0]['p_time'] == '09:30' and rpc[0]['p_duration'] == 90 and rpc[0]['p_tasks'] == ['tq-tfc', 'io-0237'] and sorted(rpc[0]['p_attendees']) == ['a', 'b'], rpc)
    pg.wait_for_selector('#trPlanList .plancard')
    t = pg.inner_text('#trPlanList'); check('calendar: selected day lists the new plan with roster names', 'Sergeants Time' in t and 'SGT Baker' in t and 'Roster (2)' in t, t)
    check('calendar: event day has a dot', pg.locator(f'#trCal button.d.has[data-date="{D(5)}"]').count() == 1)
    pg.click('[data-plan-print]'); check('print: window.print called with plan sheet', pg.evaluate('window.__printed') == 1 and 'Roster (2)' in pg.inner_text('#printRec') and 'Initials' in pg.inner_text('#printRec'))
    pg.click('[data-plan-edit]'); pg.wait_for_selector('#trPlanForm:not([hidden])')
    check('edit: form prefilled', pg.input_value('#pfName') == 'Sergeants Time — TQ lane' and pg.input_value('#pfTime') == '09:30')
    sel = pg.eval_on_selector_all('#pfRoster [data-pf-sol]', 'es=>es.filter(e=>e.checked).map(e=>e.dataset.pfSol)')
    check('edit: saved roster restored (not re-suggested)', sorted(sel) == ['a', 'b'], sel)
    pg.uncheck('[data-pf-sol="a"]'); pg.fill('#pfLoc', 'Range 4'); pg.click('#pfSubmit'); pg.wait_for_function("()=>document.querySelector('#trPlanMsg').textContent.includes('Changes saved')", timeout=5000)
    rpc = [json.loads(l[3]) for l in st['log'] if l[1] == 'rpc/save_training_plan']
    check('edit: same id, roster updated', rpc[-1]['p_id'] == 'p1' and rpc[-1]['p_attendees'] == ['b'] and rpc[-1]['p_location'] == 'Range 4', rpc[-1])
    # I1 regression: opening plan B's editor after A's must show B's saved roster, not A's leftover checkboxes
    st['plans'].append({'id': 'pB', 'unit_id': 's1', 'title': 'Plan B', 'event_date': D(5), 'event_time': None, 'location': None, 'duration_min': None, 'notes': None, 'status': 'published', 'created_by': 'me', 'plan_tasks': [{'ict_id': 'nd-ncd'}], 'plan_attendees': [{'user_id': 'a'}]})
    pg.click('#trRefresh'); pg.click('#trTabs [data-v="plans"]'); pg.wait_for_selector('[data-plan-edit="pB"]')
    pg.click('[data-plan-edit="p1"]'); pg.wait_for_selector('#trPlanForm:not([hidden])'); pg.click('#pfCancel')
    pg.click('[data-plan-edit="pB"]'); pg.wait_for_selector('#trPlanForm:not([hidden])')
    sel = pg.eval_on_selector_all('#pfRoster [data-pf-sol]', 'es=>es.filter(e=>e.checked).map(e=>e.dataset.pfSol)')
    check('edit: second plan shows its own roster (no leftover from the first)', sel == ['a'], sel)
    pg.click('#pfCancel'); st['plans'] = [p for p in st['plans'] if p['id'] != 'pB']; pg.click('#trRefresh'); pg.click('#trTabs [data-v="plans"]'); pg.wait_for_selector('[data-plan-del="p1"]')
    pg.click('[data-plan-del]'); check('delete: first click arms confirm, nothing sent', 'Confirm delete' in pg.inner_text('#trPlanList') and not any(l[0] == 'DELETE' for l in st['log']))
    pg.click('[data-plan-del]'); pg.wait_for_function("()=>document.querySelector('#trPlanMsg').textContent.includes('deleted')", timeout=5000)
    check('delete: request sent, list empty', any(l[0] == 'DELETE' and l[1] == 'training_plans' for l in st['log']) and pg.locator('#trPlanList .plancard').count() == 0, pg.inner_text('#trPlanList'))
    pg.set_viewport_size({'width': 390, 'height': 844}); pg.click('#trNewPlan'); pg.wait_for_timeout(200)
    ow = pg.evaluate('document.documentElement.scrollWidth - innerWidth'); check('mobile: form fits 390px', ow <= 1, ow)
    pg.screenshot(path=OUT_DIR + 'plans_form_mobile.png', full_page=True)
    check('trainer: no page errors', not errs, errs); ctx.close()

    # Soldier dashboard card
    plan = lambda i, d, t: {'id': i, 'unit_id': 's1', 'title': t, 'event_date': d, 'event_time': '08:00:00', 'location': 'Bldg 2', 'duration_min': 60, 'notes': None, 'status': 'published', 'plan_tasks': [{'ict_id': 'tq-tfc'}, {'ict_id': 'nd-ncd'}], 'plan_attendees': [{'user_id': 'x'}]}
    st = {'roles': [{'role': 'soldier', 'unit_id': 's1'}], 'members': [], 'plans': [], 'log': [], 'mine': [plan('p3', D(20), 'Third'), plan('p1', D(2), 'First'), plan('p2', D(9), 'Second')]}
    ctx, pg, errs = open_ctx(b, st)
    pg.goto(URL + '#dashboard'); pg.wait_for_selector('#dPlans:not([hidden]) .plancard', timeout=15000)
    titles = pg.locator('#dPlans .plancard h3').all_inner_texts()
    check('dashboard: next 2 upcoming, soonest first', titles == ['First', 'Second'], titles)
    check('dashboard: task links', pg.locator('#dPlans a[href="#task-tq-tfc"]').count() == 2)
    prep = pg.locator('#dPlans [data-launch]').first
    check('dashboard: Prep launches a task in practice mode', prep.get_attribute('data-mode') == 'instructional' and prep.get_attribute('data-launch') in ('tq-tfc', 'nd-ncd'))
    check('soldier: trainer nav hidden', pg.locator('#navTrainer').is_hidden())
    check('soldier: no page errors', not errs, errs); ctx.close()

    st = {'roles': [], 'members': [], 'plans': [], 'mine': [], 'log': []}
    ctx, pg, errs = open_ctx(b, st); pg.goto(URL + '#dashboard'); pg.wait_for_timeout(1500)
    check('dashboard: card hidden with no plans', pg.locator('#dPlans').is_hidden()); ctx.close()
    b.close()

print('FAILED: ' + ', '.join(fails) if fails else 'ALL PASS'); sys.exit(1 if fails else 0)
