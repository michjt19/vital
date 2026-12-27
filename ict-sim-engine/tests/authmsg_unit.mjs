// authmsg_unit.mjs — password policy + generic auth messages (SECURITY_AUDIT.md VITAL-09/10).
// Run from repo root: node ict-sim-engine/tests/authmsg_unit.mjs
import { passwordProblem, authErrorText, PW_MIN, RESET_SENT, resetRequestText } from '../engine/src/authmsg.js';

let n = 0, fail = 0;
const t = (name, cond) => { n++; if (!cond) { fail++; console.error('FAIL ' + name); } };

// refused
for (const pw of ['short', 'elevenchars', 'Password1234!', 'password1234', 'P@ssw0rd2024!!', 'aaaaaaaaaaaaaa', 'abababababab',
  '123456789012', '1234567890ab', 'qwertyuiop12', 'Qwerty123456!', 'zyxwvutsrqpo', 'armyarmyarmy', 'Medic2024!!!',
  'hooah1234567', 'Vital2026!!!', 'welcome12345', 'iloveyou2024', '!!!!!!!!!!!!1', '0987654321!!'])
  t(`refuse ${JSON.stringify(pw)}`, passwordProblem(pw) !== null);
t('refuse email local part', passwordProblem('jsmith.medic-77-river', 'j.smith@army.mil') !== null);
t('refuse > 72 bytes', passwordProblem('correct horse battery staple '.repeat(3)) !== null);
t('short message names the minimum', passwordProblem('abc').includes(String(PW_MIN)));

// accepted
for (const pw of ['correct horse battery staple', 'tan boots under the cot', 'Kettle-Ridge-Orbit-41', 'my 3 dogs hate mondays',
  'Patrol base at grid 4471', 'ZpQ7!m2vX9kd'])
  t(`accept ${JSON.stringify(pw)}`, passwordProblem(pw, 'someone@army.mil') === null);

// generic auth errors: never echo server text, never reveal whether an account exists
const exists = { status: 422, code: 'user_already_exists', message: 'User already registered' };
const badCreds = { status: 400, code: 'invalid_credentials', message: 'Invalid login credentials' };
const unconfirmed = { status: 400, code: 'email_not_confirmed', message: 'Email not confirmed' };
t('signin: invalid creds generic', authErrorText('signin', badCreds) === 'Email or password is incorrect.');
t('signin: unconfirmed same as invalid', authErrorText('signin', unconfirmed) === authErrorText('signin', badCreds));
t('signup: exists is generic', !/registered|exists/i.test(authErrorText('signup', exists)) && authErrorText('signup', exists).length > 0);
t('rate limit told apart', /Too many attempts/.test(authErrorText('signin', { status: 429, message: 'x' })));
t('network told apart', /reach the server/.test(authErrorText('signin', { status: 0, name: 'AuthRetryableFetchError', message: 'Failed to fetch' })));
t('no error -> empty', authErrorText('signin', null) === '');
t('reset request neutral text', /If an account exists/.test(RESET_SENT));
// The server refuses a second email too soon only when the address has an account, so that refusal must read like a success.
t('reset request: sent, no such account, and asked again too soon all read the same', [null, { status: 400, code: 'user_not_found' }, { status: 429, code: 'over_email_send_rate_limit', message: 'For security purposes, you can only request this after 40 seconds.' }].every((e) => resetRequestText(e) === RESET_SENT));
t('reset request: no connection says so', /reach the server/.test(resetRequestText({ status: 0, name: 'AuthRetryableFetchError', message: 'Failed to fetch' })));
t('reset request: the limit every visitor shares says so', /Too many attempts/.test(resetRequestText({ status: 429, code: 'over_request_rate_limit', message: 'Request rate limit reached' })));
for (const f of ['signin', 'signup', 'reset-update', 'other']) t(`${f}: never raw text`, !authErrorText(f, { status: 400, message: 'SECRET_SERVER_DETAIL' }).includes('SECRET'));

console.log(fail ? `authmsg_unit: ${fail} of ${n} failed` : `authmsg_unit: all ${n} passed`);
process.exit(fail ? 1 : 0);
