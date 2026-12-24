# validation_ui.py — Phase 3.5 validation tracker: My training entries and the Home card (owner-only).
# Mocked Supabase REST (no network). Run from repo root after a build: python ict-sim-engine/tests/validation_ui.py
import datetime as dt, json, os, sys, urllib.parse
sys.stdout.reconfigure(encoding='utf-8')
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(__file__))
from eng_common import URL, login_stub, skip_onb, ONBOARDED_ROWS

fails = []
def check(name, cond, extra=''):
    print(('PASS ' if cond else 'FAIL ') + name + (f'  [{extra}]' if extra and not cond else ''))
    if not cond: fails.append(name)
D = lambda n: (dt.date.today() + dt.timedelta(days=n)).isoformat()

def mock(ctx, st):
    def h(route):
        req = route.request; u = urllib.parse.urlparse(req.url); path = u.path.split('/rest/v1/')[-1]; m = req.method; body = req.post_data or ''
        if path == 'validation_entries':
            if m == 'POST': r = json.loads(body); st['n'] += 1; st['vals'].append({**r, 'id': f'v{st["n"]}'}); st['log'].append((m, body)); return route.fulfill(status=201, body='')
            if m == 'PATCH':
                vid = u.query.split('id=eq.')[1].split('&')[0]; r = json.loads(body); st['log'].append((m, body))
                st['vals'] = [{**v, **{k: r[k] for k in r if k != 'updated_at'}} if v['id'] == vid else v for v in st['vals']]
                return route.fulfill(status=200, content_type='application/json', body=json.dumps([{'id': vid}]))
            if m == 'DELETE':
                vid = u.query.split('id=eq.')[1].split('&')[0]; st['vals'] = [v for v in st['vals'] if v['id'] != vid]; st['log'].append((m, vid))
                return route.fulfill(status=200, content_type='application/json', body=json.dumps([{'id': vid}]))
            st['vq'] = u.query; data = st['vals']
        elif m != 'GET': return route.fulfill(status=204, body='')
        elif path == 'user_roles': data = st['roles']
        elif path == 'training_events': return route.fulfill(status=200, content_type='application/json', body=ONBOARDED_ROWS)  # tour already seen
        elif path in ('content_flags', 'profiles'): data = []
        else: return route.abort()
        route.fulfill(status=200, content_type='application/json', body=json.dumps(data))
    ctx.route('**/rest/v1/**', h)

with sync_playwright() as p:
    b = p.chromium.launch()
    st = {'vals': [], 'log': [], 'n': 0, 'roles': []}
    ctx = b.new_context(viewport={'width': 1280, 'height': 900}); login_stub(ctx); mock(ctx, st)
    pg = ctx.new_page(); skip_onb(pg, 'light'); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(URL + '#records'); pg.wait_for_function("()=>!document.getElementById('vSave').disabled", timeout=60000)
    check('records: empty state + reference-only copy', 'No entries yet' in pg.inner_text('#recVal') and 'not official validation records' in pg.inner_text('#recValCard'))
    check('records: no retired (cat:) tasks offered', pg.locator('#vIct option[value^="cat:"]').count() == 0)
    check('records: 32 SL1 ICTs offered in the "ICTs (Skill Level 1)" group', pg.locator('#vIct optgroup[label="ICTs (Skill Level 1)"] option').count() == 32)
    check('records: packaged ICT offered under its package id, others as ictl:<number>', pg.locator('#vIct option[value="io-0238"]').count() == 1 and pg.locator('#vIct option[value="mh-0125"]').count() == 1 and pg.locator('#vIct option[value="ci-0037"]').count() == 1 and pg.locator('#vIct option[value^="ictl:"]').count() == 24 and pg.locator('#vIct option[value="derm-0125"]').count() == 1 and pg.locator('#vIct option[value="gyn-0165"]').count() == 1 and pg.locator('#vIct option[value="tele-0167"]').count() == 1 and pg.locator('#vIct option[value="dental-0168"]').count() == 1 and pg.locator('#vIct option[value="gi-0239"]').count() == 1
          and pg.inner_text('#vIct option[value="ictl:081-000-0127"]') == '081-000-0127 Treat an Open Abdominal Wound')
    check('records: Additional skills group', sorted(pg.eval_on_selector_all('#vIct optgroup[label="Additional skills (Non-ICTs)"] option', 'els=>els.map(e=>e.value)')) == ['skill-ncd', 'skill-tourniquet'])
    pg.click('#vSave'); check('validate: task required', pg.inner_text('#vMsg') == 'Choose a task.')
    pg.select_option('#vIct', 'io-0238'); pg.click('#vSave'); check('validate: a date required', 'expiration date' in pg.inner_text('#vMsg'))
    check('ICT selected: Expires field shown', pg.is_visible('#vExp'))
    pg.fill('#vDate', D(-340)); pg.fill('#vExp', D(20)); pg.fill('#vNote', 'Validated at the clinic'); pg.click('#vSave')
    pg.wait_for_function("()=>document.getElementById('vMsg').textContent==='Entry added.'", timeout=5000)
    ins = json.loads(st['log'][0][1])
    check('add: row sent without user_id (server stamps it)', 'user_id' not in ins and ins['ict_id'] == 'io-0238' and ins['expiration_date'] == D(20) and ins['note'] == 'Validated at the clinic', ins)
    pg.wait_for_function("()=>document.querySelectorAll('#recVal [data-val-del]').length===1", timeout=5000)  # list re-renders after the refetch
    check('add: listed as expiring ≤30 days', 'Expires ≤30 days' in pg.inner_text('#recVal'))
    pg.select_option('#vIct', 'ictl:081-000-0127'); pg.fill('#vExp', D(-2)); pg.click('#vSave'); pg.wait_for_function("()=>document.querySelectorAll('#recVal [data-val-del]').length===2", timeout=5000)
    check('past expiration shows Expired immediately', 'Expired' in pg.inner_text('#recVal'))
    # edit first entry
    pg.click('[data-val-edit="v1"]'); check('edit: form filled', pg.input_value('#vExp') == D(20) and pg.inner_text('#vSave') == 'Save changes')
    pg.fill('#vExp', D(200)); pg.click('#vSave'); pg.wait_for_function("()=>document.getElementById('vMsg').textContent==='Entry updated.'&&document.getElementById('recVal').innerText.includes('Current')", timeout=5000)  # the list re-renders after the message
    check('edit: PATCH applied, now Current', st['log'][-1][0] == 'PATCH' and 'Current' in pg.inner_text('#recVal'), st['log'][-1])
    # Home card: only the expired one is within 60 days now
    pg.goto(URL + '#dashboard'); pg.wait_for_selector('#dVal:not([hidden])', timeout=10000)
    check('home: expirations card lists the expired entry only', pg.locator('#dVal .vlist li').count() == 1 and 'Expired' in pg.inner_text('#dVal'), pg.inner_text('#dVal'))
    # delete (two clicks)
    pg.goto(URL + '#records'); pg.wait_for_selector('[data-val-del="v2"]')
    pg.click('[data-val-del="v2"]'); check('delete: first click arms', pg.inner_text('[data-val-del="v2"]') == 'Confirm delete' and len(st['vals']) == 2)
    pg.click('[data-val-del="v2"]'); pg.wait_for_function("()=>document.getElementById('vMsg').textContent==='Entry deleted.'", timeout=5000)
    check('delete: removed', len(st['vals']) == 1 and pg.locator('[data-val-del]').count() == 1)
    pg.goto(URL + '#dashboard'); pg.wait_for_timeout(800); check('home: card hidden when nothing due', pg.locator('#dVal').is_hidden())
    # D15: Additional-skill entries record a date observed, carry no expiry, never reach the Home expirations card
    pg.goto(URL + '#records'); pg.wait_for_function("()=>!document.getElementById('vSave').disabled", timeout=20000)
    pg.select_option('#vIct', 'skill-ncd'); check('skill selected: Expires field hidden', pg.is_hidden('#vExp'))
    pg.click('#vSave'); check('skill: date observed required', 'date observed' in pg.inner_text('#vMsg'), pg.inner_text('#vMsg'))
    pg.fill('#vDate', D(-5)); pg.click('#vSave'); pg.wait_for_function("()=>document.getElementById('vMsg').textContent==='Entry added.'", timeout=5000)
    ins = json.loads(st['log'][-1][1])
    check('skill: saved with no expiry', ins['ict_id'] == 'skill-ncd' and ins['expiration_date'] is None and ins['validated_date'] == D(-5), ins)
    pg.wait_for_function("()=>document.querySelectorAll('#recVal [data-val-del]').length===2", timeout=5000)
    check('skill: listed as Additional skill · no expiry', 'Additional skill · no expiry' in pg.inner_text('#recVal') and 'Observed ' + D(-5) in pg.inner_text('#recVal'), pg.inner_text('#recVal'))
    st['vals'].append({'id': 'sk9', 'ict_id': 'nd-ncd', 'validated_date': D(-400), 'expiration_date': D(-1), 'note': None})  # legacy id: alias test
    pg.reload(); pg.wait_for_selector('[data-val-edit="sk9"]', timeout=20000)
    rv = pg.inner_text('#recVal')
    check('older skill entry with a past expiry: no Expired chip, stored date still readable', 'Expired' not in rv and 'Stored expiry ' + D(-1) in rv, rv)
    pg.goto(URL + '#dashboard'); pg.wait_for_timeout(1200); check('home: skill entries never on the expirations card', pg.locator('#dVal').is_hidden(), pg.inner_text('#dVal'))
    pg.goto(URL + '#records'); pg.wait_for_selector('[data-val-edit="sk9"]', timeout=20000)
    pg.click('[data-val-edit="sk9"]'); check('edit skill: Expires hidden', pg.is_hidden('#vExp'))
    pg.fill('#vNote', 'obs'); pg.click('#vSave'); pg.wait_for_function("()=>document.getElementById('vMsg').textContent==='Entry updated.'", timeout=5000)
    sent = json.loads(st['log'][-1][1]); check('edit skill: stored expiry kept unchanged, id kept', sent.get('expiration_date') == D(-1) and sent.get('ict_id') == 'nd-ncd', sent)
    st['vals'] = [v for v in st['vals'] if v['id'] not in ('v3', 'sk9')]
    # editing an older entry keeps its stored id: retired cat: id and pre-D4 alias (shown disabled + selected, saved unchanged)
    st['vals'] += [{'id': 'old1', 'ict_id': 'cat:apply-a-pelvic-binder', 'validated_date': D(-300), 'expiration_date': D(300), 'note': None},
                   {'id': 'old2', 'ict_id': 'tq-tfc', 'validated_date': D(-300), 'expiration_date': D(300), 'note': None}]  # legacy id: alias test
    pg.goto(URL + '#records'); pg.reload(); pg.wait_for_selector('[data-val-edit="old1"]', timeout=20000)  # entries load at sign-in
    check('older entries listed by name', 'Apply a pelvic binder' in pg.inner_text('#recVal') and 'Limb Tourniquet (Two-Handed Windlass)' in pg.inner_text('#recVal'), pg.inner_text('#recVal'))
    for vid, sid in (('old1', 'cat:apply-a-pelvic-binder'), ('old2', 'tq-tfc')):
        pg.click(f'[data-val-edit="{vid}"]')
        kept = pg.locator(f'#vIct option[value="{sid}"]')
        check(f'edit {sid}: shown as a disabled selected option with its name', pg.input_value('#vIct') == sid and kept.count() == 1 and kept.is_disabled() and 'no longer offered' in kept.inner_text(), pg.input_value('#vIct'))
        pg.fill('#vNote', 'kept'); pg.click('#vSave'); pg.wait_for_function("()=>document.getElementById('vMsg').textContent==='Entry updated.'", timeout=5000)
        sent = json.loads(st['log'][-1][1])
        check(f'edit {sid}: PATCH keeps the stored id', st['log'][-1][0] == 'PATCH' and sent.get('ict_id') == sid and next(v for v in st['vals'] if v['id'] == vid)['ict_id'] == sid, sent)
    check('after saving, the kept option is gone from the picker', pg.locator('#vIct option[data-kept]').count() == 0)
    check('soldier: validation reads are own rows only', 'user_id=eq.' in st.get('vq', ''), st.get('vq'))
    check('soldier: no page errors', not errs, errs); ctx.close()

    b.close()

print('FAILED: ' + ', '.join(fails) if fails else 'ALL PASS'); sys.exit(1 if fails else 0)
