// signout_unit.mjs — local wipe on sign-out (SECURITY_AUDIT.md VITAL-14). Run from repo root.
import { keysToWipe, scrubPrefs, wipeLocal, signOutText, PREF_KEY } from '../engine/src/signout.js';

let n = 0, fail = 0;
const t = (name, cond) => { n++; if (!cond) { fail++; console.error('FAIL ' + name); } };
const mem = (o) => { const m = new Map(Object.entries(o)); return { get length() { return m.size; }, key: (i) => [...m.keys()][i] ?? null,
  getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), _m: m }; };

const s = mem({ 'ictse.events.v1': '{"learner":{"name":"SPC Doe"}}', 'ictse.events.v1.unreadable.123': 'x', 'ictse.sync.v1': '{}',
  'ictse.issues.v1': '[]', 'ictse.account.v1': '{}', 'ictse.flags.v1': '{}', 'sb-abcdef-auth-token': '{}', 'sb-abcdef-auth-token-code-verifier': 'v',
  [PREF_KEY]: JSON.stringify({ theme: 'dark', text: 'lg', mos: '68W', creditUrl: 'https://x', goal: '5', profileDirty: '1', nudgeX: { a: 1 }, onboarded: true }),
  'unrelated.app': 'keep' });
const gone = wipeLocal(s);
for (const k of ['ictse.events.v1', 'ictse.events.v1.unreadable.123', 'ictse.sync.v1', 'ictse.issues.v1', 'ictse.account.v1', 'sb-abcdef-auth-token', 'sb-abcdef-auth-token-code-verifier'])
  t(`removes ${k}`, !s._m.has(k) && gone.includes(k));
t('keeps content flags cache (not personal)', s._m.has('ictse.flags.v1'));
t('keeps other apps\' keys', s._m.get('unrelated.app') === 'keep');
const p = JSON.parse(s.getItem(PREF_KEY));
t('keeps display prefs', p.theme === 'dark' && p.text === 'lg' && p.onboarded === true);
t('drops personal prefs, keeps unit credit link', !('mos' in p) && p.creditUrl === 'https://x' && !('goal' in p) && !('nudgeX' in p) && !('profileDirty' in p));
t('keysToWipe ignores look-alikes', keysToWipe(['sb-x-auth', 'ictse.events.v2', 'my-sb-abc-auth-token']).length === 0);
t('scrubPrefs on null', JSON.stringify(scrubPrefs(null)) === '{}');
t('dialog copy singular', /1 record on this device has/.test(signOutText(1, true)));
t('dialog copy offline', /offline/.test(signOutText(3, false)) && /3 records/.test(signOutText(3, false)));

console.log(fail ? `signout_unit: ${fail} of ${n} failed` : `signout_unit: all ${n} passed`);
process.exit(fail ? 1 : 0);
