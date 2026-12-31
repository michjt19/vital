// account_delete_unit.mjs — self-service account deletion helpers (plan 2026-12-21). Run from repo root.
import { DELETE_WORD, deleteConfirmed, deleteAccountText, deleteAccount } from '../engine/src/signout.js';

let n = 0, fail = 0;
const t = (name, cond) => { n++; if (!cond) { fail++; console.error('FAIL ' + name); } };

// confirmation gate: exact word, case-sensitive, surrounding spaces ignored
t('word is DELETE', DELETE_WORD === 'DELETE');
t('exact word confirms', deleteConfirmed('DELETE'));
t('spaces ignored', deleteConfirmed('  DELETE '));
t('lower case refused', !deleteConfirmed('delete'));
t('partial refused', !deleteConfirmed('DELET'));
t('empty refused', !deleteConfirmed(''));
t('null refused', !deleteConfirmed(null));
t('extra text refused', !deleteConfirmed('DELETE ME'));

// dialog copy
t('copy says permanent', /cannot be undone/.test(deleteAccountText(0)));
t('copy names the security log', /security log, which adds entries and never changes them, keeps a note under your account ID/.test(deleteAccountText(0)));
t('copy says what the log keeps, report text included', /earlier entries: your account request and approval, any admin role you held and actions you took as an administrator, and changes administrators made to reports you sent, including the report's text/.test(deleteAccountText(0)));
t('copy says replies go with the reports', /, and reports with their replies/.test(deleteAccountText(0)));
t('no unsynced warning at 0', !/will be lost/.test(deleteAccountText(0)));
t('unsynced warning plural', /3 records on this device have not reached your account yet and will be lost/.test(deleteAccountText(3)));
t('unsynced warning singular', /1 record on this device has not/.test(deleteAccountText(1)));

// flow: cleanup runs only after the server confirms
let cleaned = 0;
const r1 = await deleteAccount(async () => ({}), () => { cleaned++; });
t('success returns {}', r1 && !r1.error);
t('success runs cleanup once', cleaned === 1);
cleaned = 0;
const r2 = await deleteAccount(async () => ({ error: { message: 'You are the only VITAL admin.' } }), () => { cleaned++; });
t('server refusal returned', r2.error && /only VITAL admin/.test(r2.error.message));
t('server refusal: no cleanup', cleaned === 0);
const r3 = await deleteAccount(async () => { throw new Error('Failed to fetch'); }, () => { cleaned++; });
t('network error returned', r3.error && r3.error.message === 'Failed to fetch');
t('network error: no cleanup', cleaned === 0);

console.log(fail ? `account_delete_unit: ${fail} of ${n} failed` : `account_delete_unit: all ${n} passed`);
process.exit(fail ? 1 : 0);
