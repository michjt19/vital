// onboarding_unit.mjs — the welcome tour opens once per account, after the account's cloud record is read. Run from repo root.
import { onboardDue, ONBOARD_EVENT } from '../engine/src/onboarding.js';

let n = 0, fail = 0;
const t = (name, cond) => { n++; if (!cond) { fail++; console.error('FAIL ' + name); } };
const base = { signedIn: true, gate: 'allow', syncState: 'idle', lastSync: '2026-12-13T00:00:00Z', events: [], hash: '#dashboard' };

t('new account, record pulled: tour opens', onboardDue(base));
t('already onboarded (event synced from any device): no tour', !onboardDue({ ...base, events: [{ type: ONBOARD_EVENT }] }));
t('existing account with training records: no tour', !onboardDue({ ...base, events: [{ type: 'run.completed' }] }));
t('signed out: no tour', !onboardDue({ ...base, signedIn: false }));
t('awaiting approval: no tour', !onboardDue({ ...base, gate: 'pending' }));
t('pull never succeeded: no tour', !onboardDue({ ...base, lastSync: null }));
t('offline: no tour', !onboardDue({ ...base, syncState: 'offline' }));
t('sync error: no tour', !onboardDue({ ...base, syncState: 'error' }));
t('paused (other account on device): no tour', !onboardDue({ ...base, syncState: 'paused-other-account' }));
t('deep link into a task: no tour', !onboardDue({ ...base, hash: '#ict-skill-tourniquet' }));
t('deep link into a practice lane: no tour', ['#lane-trauma', '#lane-medical'].every((h) => !onboardDue({ ...base, hash: h })));
t('the Practice lanes page and a lane review: tour opens', ['#lanes', '#lanes-1234'].every((h) => onboardDue({ ...base, hash: h })));
t('auth screens: no tour', ['#login', '#register', '#landing', '#reset-password'].every((h) => !onboardDue({ ...base, hash: h })));
t('password recovery: no tour', !onboardDue({ ...base, recovery: true }));
t('already open: not reopened', !onboardDue({ ...base, open: true }));

console.log(`onboarding_unit: ${n - fail}/${n} passed`);
process.exit(fail ? 1 : 0);
