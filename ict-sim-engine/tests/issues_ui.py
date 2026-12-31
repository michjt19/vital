# issues_ui.py — Phase 3.4 report-an-issue (task page, step panel, quiz), offline outbox, admin queue + flags.
# Mocked Supabase REST (no network). Run from repo root after a build: python ict-sim-engine/tests/issues_ui.py
import json, os, sys, urllib.parse
sys.stdout.reconfigure(encoding='utf-8')
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(__file__))
from eng_common import URL, ARGS, login_stub, skip_onb, set_mos, ONBOARDED_ROWS

fails = []
def check(name, cond, extra=''):
    print(('PASS ' if cond else 'FAIL ') + name + (f'  [{extra}]' if extra and not cond else ''))
    if not cond: fails.append(name)

CLOSED = ('fixed', 'no_change', 'resolved')
def mock(ctx, st, who='soldier'):
    """st['reports'] is shared by everyone signed in. The replies follow the rules of migration 20261230044344."""
    def h(route):
        req = route.request; u = urllib.parse.urlparse(req.url); path = u.path.split('/rest/v1/')[-1]; m = req.method; body = req.post_data or ''; q = urllib.parse.parse_qs(u.query)
        say = lambda status, o='': route.fulfill(status=status, content_type='application/json', body=json.dumps(o) if o != '' else '')
        find = lambda i: next((r for r in st['reports'] if r['id'] == i), None)
        if st['down'] and ('issue' in path): return route.abort()
        if path == 'issue_reports' and m == 'POST':
            row = json.loads(body); st['sent'].append(row)
            if row['client_id'] in st['seen']: return say(409, {'code': '23505', 'message': 'duplicate'})
            st['seen'].add(row['client_id']); st['n'] += 1
            st['reports'].append({'id': f"r{st['n']}", 'who': who, 'accessibility': False, 'status': 'open', 'created_at': f"2026-12-29T{10 + st['n']}:00:00Z", 'issue_messages': [], **{k: row.get(k) for k in ('ict_id', 'step_id', 'question_id', 'note')}, **({'accessibility': True} if row.get('accessibility') else {})}); return say(201)
        if path == 'issue_reports' and m == 'PATCH':
            st['log'].append((m, path, u.query, body)); r = find(q['id'][0][3:]); to = json.loads(body)['status']
            if r['status'] not in ('open', 'under_review'): return say(200, [])  # a reply was sent already: no row matches
            if to not in ('open', 'under_review', 'resolved'): return say(403, {'code': '42501', 'message': 'not allowed'})
            if r['accessibility'] and to == 'resolved': return say(400, {'code': '23514', 'message': 'needs a reply'})
            r['status'] = to; return say(200, [{'id': r['id']}])
        if path.startswith('rpc/') and 'issue' in path:
            a = json.loads(body); st['log'].append((m, path, u.query, body))
            if path == 'rpc/read_issue_replies':
                for r in st['reports']:
                    for x in r['issue_messages']:
                        if r['who'] == who and x['by_admin'] and x['id'] <= a['p_through']: x['read_at'] = '2026-12-29T20:00:00Z'
                return say(204)
            r = find(a['p_report']); admin = path == 'rpc/admin_reply_issue'
            if not r or (not admin and r['who'] != who): return say(400, {'code': 'P0002', 'message': 'This report no longer exists.'})
            if admin and who != 'admin': return say(403, {'code': '42501', 'message': 'admin only'})
            if not 1 <= len(a['p_body'].strip()) <= 500 or (admin and a['p_kind'] not in ('question', 'fixed', 'no_change')): return say(400, {'code': '22023', 'message': 'bad reply'})
            if admin and r['status'] in CLOSED: return say(400, {'code': '55000', 'message': 'This report is already closed.'})
            if not admin and (r['status'] != 'question' or not r['issue_messages'][-1]['by_admin']): return say(400, {'code': '55000', 'message': 'There is no question to answer on this report.'})
            st['m'] += 1; r['issue_messages'].append({'id': st['m'], 'by_admin': admin, 'body': a['p_body'].strip(), 'created_at': '2026-12-29T15:00:00Z', 'read_at': None})
            if admin: r['status'] = a['p_kind']
            return say(204)
        if path == 'content_flags' and m == 'POST':
            st['log'].append((m, path, u.query, body)); r = json.loads(body); st['flags'][r['ict_id']] = r['under_review']; return say(201)
        if path == 'rpc/admin_list_accounts': return say(200, [])
        if m != 'GET': return say(204)
        if path == 'content_flags': data = [{'ict_id': k, 'under_review': v} for k, v in st['flags'].items()]
        elif path == 'issue_reports':
            own = 'user_id' in q; st['myQuery' if own else 'adminQuery'] = u.query
            data = [{k: v for k, v in r.items() if k != 'who'} for r in st['reports'] if (r['who'] == who if own else r['status'] in q['status'][0][4:-1].replace('"', '').split(','))]
        elif path == 'user_roles': data = [{'role': 'admin'}] if who == 'admin' else []
        elif path == 'training_events': return route.fulfill(status=200, content_type='application/json', body=ONBOARDED_ROWS)  # tour already seen
        elif path == 'profiles': data = []
        else: return route.abort()
        say(200, data)
    ctx.route('**/rest/v1/**', h)

def page(b, st, who='soldier', w=1280):
    ctx = b.new_context(viewport={'width': w, 'height': 900}); login_stub(ctx); mock(ctx, st, who)
    pg = ctx.new_page(); skip_onb(pg, 'light'); set_mos(pg); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    return ctx, pg, errs
def world(**kw): return {'down': False, 'sent': [], 'seen': set(), 'log': [], 'flags': {}, 'reports': [], 'n': 0, 'm': 0, **kw}
def shown(pg, js, arg=None, ms=8000):
    try: pg.wait_for_function(js, arg=arg, timeout=ms); return True
    except Exception: return False
def says(pg, sel, text): return shown(pg, "([s,t])=>(document.querySelector(s)?.innerText||'').includes(t)", [sel, text])
def fresh(pg, h): pg.goto(URL + '#' + h); pg.reload(); pg.wait_for_selector('#boot', state='detached', timeout=60000)

with sync_playwright() as p:
    b = p.chromium.launch(args=ARGS)
    st = world(flags={'tq-tfc': True})  # legacy id: alias test
    ctx, pg, errs = page(b, st)
    # task page: flag badge + report
    pg.goto(URL + '#task-tq-tfc'); pg.wait_for_selector('[data-issue-ict="skill-tourniquet"]', timeout=60000); pg.wait_for_timeout(600); pg.goto(URL + '#catalog'); pg.goto(URL + '#task-tq-tfc'); pg.wait_for_selector('[data-issue-ict]')  # legacy id: alias test
    check('task page: under-review badge from server flag', 'Under review' in pg.inner_text('#taskBody'))
    pg.goto(URL + '#catalog'); pg.wait_for_selector('.tcard.live')
    check('catalog: under-review badge on card', 'Under review' in pg.inner_text('.tcard.live >> nth=0') or 'Under review' in pg.inner_text('#v-catalog'))
    pg.goto(URL + '#task-tq-tfc'); pg.wait_for_selector('[data-issue-ict]')  # legacy id: alias test
    pg.click('[data-issue-ict="skill-tourniquet"]'); pg.wait_for_selector('#issueDlg:not([hidden])')
    check('dialog: shows what is being reported', pg.inner_text('#issueWhere') != '' and 'step' not in pg.inner_text('#issueWhere'))
    check('dialog: privacy line', 'without your name' in pg.inner_text('#issueDlg'))
    pg.fill('#issueNote', 'x' * 600)
    check('dialog: note capped at 500', len(pg.input_value('#issueNote')) == 500 and '500 / 500' in pg.inner_text('#issueCount'))
    pg.fill('#issueNote', 'Standard text cites wrong table')
    pg.click('#issueSend'); says(pg, '#issueDone', 'Received')
    check('send: confirmation says where a reply will be', all(t in pg.inner_text('#issueDone') for t in ('Received', 'Home page', 'My reports')) and pg.is_hidden('#issueForm'), pg.inner_text('#issueDlg'))
    check('send: row has context + note, no uid/ts', len(st['sent']) == 1 and st['sent'][0]['ict_id'] == 'skill-tourniquet' and st['sent'][0]['note'] == 'Standard text cites wrong table' and 'uid' not in st['sent'][0] and 'ts' not in st['sent'][0] and 'accessibility' not in st['sent'][0], st['sent'])
    SAID = "()=>{const e=document.activeElement,t=(a,n)=>(n.getAttribute(a)||'').split(' ').map(i=>document.getElementById(i)?.innerText||'').join(' ');return [t('aria-labelledby',e.closest('[role=dialog]')),t('aria-describedby',e)]}"
    got = pg.evaluate(SAID); check('send: a screen reader is told it was received', got[0] == 'Received' and 'Home page' in got[1], got)
    check('send: Done has focus and closes it', pg.evaluate('document.activeElement.id') == 'issueOk'); pg.click('#issueOk'); pg.wait_for_selector('#issueDlg', state='hidden', timeout=5000)
    check('My reports is in the menu once there is a report', shown(pg, "()=>!document.querySelector('#navReports').hidden"))
    check('send: outbox emptied', pg.evaluate("JSON.parse(localStorage.getItem('ictse.issues.v1')||'[]').length") == 0)
    # step panel in the runner
    pg.evaluate("()=>{location.hash='#ict-tq-tfc'}"); pg.wait_for_selector('#iStart', timeout=60000); pg.click('#iStart')  # legacy id: alias test
    pg.wait_for_selector('#inst [data-issue]', timeout=20000); step = pg.evaluate('__ICT.S.stepId || __ICT.pkg.STEPS[__ICT.S.stepIdx].id')
    pg.click('#inst [data-issue]'); pg.wait_for_selector('#issueDlg:not([hidden])')
    check('runner: step report names the step', ('step ' + step) in pg.inner_text('#issueWhere'), pg.inner_text('#issueWhere'))
    # offline → queued, then delivered on reconnect; duplicate resend counts as delivered
    st['down'] = True; pg.click('#issueSend'); says(pg, '#issueDone', 'Saved')
    check('offline: saved on device message', 'when your connection returns' in pg.inner_text('#issueDone') and 'Received' not in pg.inner_text('#issueDone'), pg.inner_text('#issueDone')); got = pg.evaluate(SAID); check('offline: a screen reader is told it was saved, not sent', got[0] == 'Saved on this device' and 'Not sent yet' in got[1], got); pg.click('#issueOk')
    q = pg.evaluate("JSON.parse(localStorage.getItem('ictse.issues.v1')||'[]')")
    check('offline: queued with step id, empty note → null', len(q) == 1 and q[0]['step_id'] == step and q[0]['note'] is None, q)
    check('runner: still running after report', pg.evaluate('__ICT.S.running') is True)
    st['down'] = False; st['seen'].add(q[0]['client_id'])  # server already has it (lost ack) → 23505 must count as delivered
    pg.evaluate("()=>window.dispatchEvent(new Event('online'))"); pg.wait_for_function("()=>JSON.parse(localStorage.getItem('ictse.issues.v1')||'[]').length===0", timeout=8000)
    check('reconnect: duplicate treated as delivered, outbox empty', True)
    check('no page errors (soldier)', not errs, errs); ctx.close()

    # admin queue
    st = world(reports=[{'id': 'i1', 'who': 'x', 'ict_id': 'tq-tfc', 'step_id': 'S3', 'question_id': None, 'accessibility': False, 'note': '<b>bold</b> claim', 'status': 'open', 'created_at': '2026-12-12T01:00:00Z', 'issue_messages': []},  # legacy id: alias test
                        {'id': 'i2', 'who': 'x', 'ict_id': 'io-0237', 'step_id': None, 'question_id': 'q7', 'accessibility': False, 'note': None, 'status': 'under_review', 'created_at': '2026-12-11T01:00:00Z', 'issue_messages': []},  # legacy id: alias test
                        {'id': 'i3', 'who': 'x', 'ict_id': None, 'step_id': None, 'question_id': None, 'accessibility': True, 'note': 'could not reach it', 'status': 'under_review', 'created_at': '2026-12-10T01:00:00Z', 'issue_messages': []}])
    ctx, pg, errs = page(b, st, 'admin')
    pg.goto(URL + '#admin'); pg.wait_for_selector('#admIssues .issues > li', timeout=30000)
    t = pg.inner_text('#admIssues')
    check('admin: reports listed pseudonymously', t.count('Soldier (pseudonymous)') == 3 and 'step S3' in t and 'question q7' in t and 'Whole site' in t, t[:300])
    check('admin: query never selects user_id', 'user_id' not in st.get('adminQuery', '') and 'status=in.' in st.get('adminQuery', ''), st.get('adminQuery'))
    check('admin: note escaped', pg.locator('#admIssues b:text("bold")').count() == 0 and '<b>bold</b>' in t)
    check('admin: number on the menu counts reports to look at', shown(pg, "()=>document.querySelector('#navAdminCount').textContent==='1'"), pg.inner_text('#navAdminCount'))
    check('admin: an accessibility problem cannot be closed without a reply', pg.locator('[data-iss="i3"][data-st="resolved"]').count() == 0 and pg.locator('[data-write="i3"]').count() == 1 and pg.locator('[data-iss="i2"][data-st="resolved"]').count() == 1)
    pg.click('[data-iss="i1"][data-st="under_review"]'); says(pg, '#admIssueMsg', 'under review')
    check('admin: mark under review PATCHes status', any(l[1] == 'issue_reports' and 'id=eq.i1' in l[2] and json.loads(l[3]) == {'status': 'under_review'} for l in st['log']), st['log'])
    pg.click('[data-iss="i2"][data-st="resolved"]'); shown(pg, "()=>!document.querySelector('[data-iss=\"i2\"]')")
    check('admin: closed report leaves the list', pg.locator('#admIssues .issues > li').count() == 2)
    pg.click('#admIssueFilter [data-v="closed"]'); check('admin: and is under Closed', says(pg, '#admIssues', 'Closed, no reply') and 'question q7' in pg.inner_text('#admIssues') and pg.locator('#admIssues button').count() == 0, pg.inner_text('#admIssues')); pg.click('#admIssueFilter [data-v="open"]')
    pg.click('[data-write="i1"]'); pg.fill('#repText', 'half a reply'); pg.click('[data-flag="skill-tourniquet"] [data-v="on"]'); says(pg, '#admIssueMsg', 'flagged')
    check('admin: flagging a task keeps a half-written reply', pg.locator('#repText').count() == 1 and pg.input_value('#repText') == 'half a reply'); pg.click('[data-reply-cancel]'); pg.click('[data-flag="skill-tourniquet"] [data-v="off"]'); says(pg, '#admIssueMsg', 'cleared')
    pg.click('[data-flag="skill-tourniquet"] [data-v="on"]'); pg.wait_for_function("()=>document.querySelector('[data-flag=\"skill-tourniquet\"] [data-v=on]').getAttribute('aria-pressed')==='true'", timeout=5000)
    check('admin: flag upserted', st['flags'].get('skill-tourniquet') is True, st['log'])
    pg.goto(URL + '#task-tq-tfc'); pg.wait_for_selector('#taskBody .tdhead')  # legacy id: alias test
    check('admin flag shows on task page immediately', 'Under review' in pg.inner_text('#taskBody'))
    check('no page errors (admin)', not errs, errs); ctx.close()

    # a whole exchange: one Soldier, one admin, one server
    st = world(reports=[{'id': 'other', 'who': 'someone else', 'ict_id': 'gi-0239', 'step_id': None, 'question_id': None, 'accessibility': False, 'note': 'not yours', 'status': 'open', 'created_at': '2026-12-20T01:00:00Z', 'issue_messages': []}])
    cs, s, e1 = page(b, st); ca, a, e2 = page(b, st, 'admin')
    fresh(s, 'dashboard'); check('no reports: no menu link and no notice', s.is_hidden('#navReports') and s.inner_text('#dReply') == '')
    fresh(s, 'reports'); check('My reports: says so when there are none, and how to send one', says(s, '#rpMine', 'You have not sent any reports'), s.inner_text('#rpMine'))
    fresh(s, 'accessibility'); s.click('#accReport'); check('Accessibility page: the box is ticked and about the whole site', s.is_checked('#issueAccess') and s.inner_text('#issueWhere') == 'Whole site' and s.is_visible('#issueTip') and s.inner_text('#issueLbl') == 'What happened?')
    s.click('#issueSend'); check('an accessibility report needs words', 'Say what happened' in s.inner_text('#issueMsg') and not st['sent'] and s.evaluate('document.activeElement.id') == 'issueNote')
    s.fill('#issueNote', 'Could <i>not</i> reach the button'); s.click('#issueSend'); says(s, '#issueDone', 'Received'); s.click('#issueOk')
    check('it is sent as an accessibility problem', st['sent'][-1].get('accessibility') is True and st['sent'][-1]['ict_id'] is None, st['sent'])
    fresh(s, 'reports'); says(s, '#rpMine', 'Whole site'); t = s.inner_text('#rpMine')
    check('My reports: only my own, as text, with its status', s.locator('.rp-list > li').count() == 1 and 'Could <i>not</i> reach the button' in t and 'Sent' in t and 'Accessibility problem' in t and 'not yours' not in t, t)
    check('My reports: asks only for my own', 'user_id=eq.' in st['myQuery'], st['myQuery'])
    fresh(a, 'admin'); says(a, '#admIssues', 'Whole site'); check('admin: two reports to look at', shown(a, "()=>document.querySelector('#navAdminCount').textContent==='2'"), a.inner_text('#navAdminCount'))
    a.click('[data-write="r1"]'); check('reply: starts on Question, cursor in the box', a.get_attribute('[data-kind=question]', 'aria-pressed') == 'true' and a.evaluate('document.activeElement.id') == 'repText')
    a.click('[data-reply] [type=submit]'); check('reply: an empty one is refused', 'Write a reply first' in a.inner_text('#repMsg') and not any('reply' in l[1] for l in st['log']))
    a.fill('#repText', 'Which <b>page</b>?'); a.click('[data-kind=no_change]'); check('reply: changing the kind keeps the words and says it closes', a.input_value('#repText') == 'Which <b>page</b>?' and 'closes the report' in a.inner_text('#repHelp')); a.click('[data-kind=question]')
    st['down'] = True; a.click('[data-reply] [type=submit]'); check('reply: no connection keeps the words', says(a, '#repMsg', 'Could not send') and a.input_value('#repText') == 'Which <b>page</b>?'); st['down'] = False
    a.click('[data-reply] [type=submit]'); check('reply: sent, and now waiting for the Soldier', says(a, '#admIssues', 'Waiting for their answer') and 'Question sent' in a.inner_text('#admIssueMsg'), a.inner_text('#admIssues'))
    check('admin: one fewer to look at', shown(a, "()=>document.querySelector('#navAdminCount').textContent==='1'"))
    fresh(s, 'dashboard'); check('Home: a notice with the way to it', says(s, '#dReply', 'You have a reply to your report') and 'Whole site. The VITAL admin has a question.' in s.inner_text('#dReply') and s.inner_text('#navReportsCount') == '1', s.inner_text('#dReply'))
    s.click('#dReply a'); says(s, '#rpMine', 'Question for you'); check('My reports: the question, as text, marked new', all(t in s.inner_text('#rpMine') for t in ('Which <b>page</b>?', 'VITAL admin', 'New reply')), s.inner_text('#rpMine'))
    check('reading it clears the number', shown(s, "()=>document.querySelector('#navReportsCount').hidden") and any('read_issue_replies' in l[1] for l in st['log']))
    s.click('[data-answer] [type=submit]'); check('answer: an empty one is refused', says(s, '#rpMine', 'Write an answer first'))
    s.fill('[data-answer] textarea', 'half an answer'); s.click('#side a[href="#dashboard"]'); s.wait_for_timeout(200); check('Home: no notice once it was read', s.inner_text('#dReply') == ''); s.click('#navReports'); says(s, '#rpMine', 'Question for you'); check('answer: half-written words are kept', s.input_value('[data-answer] textarea') == 'half an answer')
    st['down'] = True; s.click('[data-answer] [type=submit]'); check('answer: no connection keeps the words', says(s, '#rpMine', 'Could not send') and s.input_value('[data-answer] textarea') == 'half an answer'); st['down'] = False
    s.fill('[data-answer] textarea', 'The note page'); s.click('[data-answer] [type=submit]'); check('answer: sent, and the box is gone', says(s, '#rpMine', 'Answer sent') and s.locator('[data-answer]').count() == 0 and 'The note page' in s.inner_text('#rpMine'), s.inner_text('#rpMine'))
    fresh(a, 'admin'); check('admin: sees the answer, first in the list', says(a, '#admIssues', 'They answered') and all(t in a.inner_text('#admIssues .issues > li >> nth=0') for t in ('They answered', 'The note page')), a.inner_text('#admIssues'))
    a.click('[data-write="r1"]'); check('reply: after an answer it starts on Fixed', a.get_attribute('[data-kind=fixed]', 'aria-pressed') == 'true'); a.fill('#repText', 'Fixed now'); a.click('[data-reply] [type=submit]')
    check('reply: Fixed closes it', says(a, '#admIssueMsg', 'closed') and shown(a, "()=>!document.querySelector('#admIssues').innerText.includes('Whole site')")); a.click('#admIssueFilter [data-v="closed"]'); check('admin: under Closed with the whole exchange', says(a, '#admIssues', 'Fixed now') and all(t in a.inner_text('#admIssues') for t in ('Could <i>not</i>', 'Which <b>page</b>?', 'The note page')))
    fresh(s, 'dashboard'); check('Home: says it is fixed', says(s, '#dReply', 'Marked fixed.')); s.click('#navReports'); check('My reports: the whole exchange stays', says(s, '#rpMine', 'Fixed now') and s.locator('.rp-thread li').count() == 4 and s.locator('[data-answer]').count() == 0, s.inner_text('#rpMine'))
    # the same report open on two admin screens
    a.click('#admIssueFilter [data-v="open"]'); says(a, '#admIssues', 'not yours'); o = st['reports'][0]; o['status'] = 'question'; o['issue_messages'].append({'id': 99, 'by_admin': True, 'body': 'Asked on another screen', 'created_at': '2026-12-29T15:00:00Z', 'read_at': None})
    a.click('[data-iss="other"][data-st="resolved"]'); check('admin: a report answered on another screen is not closed by an old one', says(a, '#admIssueMsg', 'changed on another screen') and says(a, '#admIssues', 'Asked on another screen') and o['status'] == 'question', a.inner_text('#admIssueMsg'))
    # an admin's own My reports, no connection, and leaving nothing behind
    fresh(a, 'reports'); check("an admin's My reports shows only their own", says(a, '#rpMine', 'You have not sent any reports'), a.inner_text('#rpMine'))
    s.click('#side a[href="#dashboard"]'); st['down'] = True; s.click('#navReports'); check('no connection: says so, offers another try and keeps what was loaded', says(s, '#rpMine', 'Could not load your reports') and 'Fixed now' in s.inner_text('#rpMine'), s.inner_text('#rpMine')); st['down'] = False; s.click('[data-reports-again]'); check('Try again works', shown(s, "()=>!document.querySelector('[data-reports-again]')&&document.querySelector('#rpMine').innerText.includes('Fixed now')"))
    check('replies are never kept on the device', s.evaluate("()=>!JSON.stringify({...localStorage}).includes('Fixed now')"))
    st['down'] = True; s.goto(URL + '#task-derm-0125'); s.click('[data-issue-ict]'); s.fill('#issueNote', 'Written with no signal'); s.click('#issueSend'); says(s, '#issueDone', 'Saved'); s.click('#issueOk'); s.click('#navReports'); check('My reports: one written with no connection waits there', says(s, '#rpMine', 'Waiting to send') and 'Written with no signal' in s.inner_text('#rpMine'), s.inner_text('#rpMine'))
    st['down'] = False; s.evaluate("()=>window.dispatchEvent(new Event('online'))"); check('and turns to Sent once it is', shown(s, "()=>!document.querySelector('#rpMine').innerText.includes('Waiting to send')&&document.querySelector('#rpMine').innerText.includes('Written with no signal')"), s.inner_text('#rpMine'))
    for w in (390, 320):
        s.set_viewport_size({'width': w, 'height': 800}); s.wait_for_timeout(150); check(f'{w}px: My reports fits', s.evaluate('document.documentElement.scrollWidth') <= w and s.evaluate("()=>[...document.querySelectorAll('#v-reports *')].every(e=>e.getBoundingClientRect().right<=innerWidth+1)"))
    check('no page errors (exchange)', not e1 and not e2, e1 + e2)
    b.close()

print('FAILED: ' + ', '.join(fails) if fails else 'ALL PASS'); sys.exit(1 if fails else 0)
