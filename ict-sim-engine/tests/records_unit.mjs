// records_unit.mjs — which training records are well formed and which may be sent (SECURITY_AUDIT.md VITAL-12/05/31). Run from repo root.
import { wellFormed, sendable, createStore } from '../engine/src/engine/store.js';
import { createSync, syncText } from '../engine/src/sync.js';

let n = 0, fail = 0;
const t = (name, cond) => { n++; if (!cond) { fail++; console.error('FAIL ' + name); } };
const mem = new Map();
globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };
const bus = { emit() {} };
const NOW = Date.now();
const good = { ts: NOW, type: 'run.completed', ict: 'skill-tourniquet', uuid: 'u-1', go: true };

t('good event', wellFormed(good) && sendable(good));
t('legacy event (tiny ts, no uuid) is well formed', wellFormed({ ts: 5, type: 'run.completed', ict: 'x' }));
t('legacy event is not sent', !sendable({ ts: 5, type: 'run.completed', ict: 'x', uuid: 'legacy:5:run.completed:x' }));
for (const [name, e] of [['null', null], ['array', []], ['string', 'x'], ['no type', { ts: 1 }], ['bad type', { ts: 1, type: '<img src=x>' }],
  ['upper type', { ts: 1, type: 'Run' }], ['NaN ts', { ts: NaN, type: 'a' }], ['string ts', { ts: '1', type: 'a' }], ['neg ts', { ts: -1, type: 'a' }],
  ['long ict', { ts: 1, type: 'a', ict: 'x'.repeat(65) }], ['long uuid', { ts: 1, type: 'a', uuid: 'x'.repeat(81) }], ['numeric ict', { ts: 1, type: 'a', ict: 5 }],
  ['huge payload', { ts: 1, type: 'a', note: 'x'.repeat(13000) }]]) t(`reject ${name}`, !wellFormed(e));

const s = createStore(bus);
t('learner id from CSPRNG format', /^L-[0-9A-F]{6}$/.test(s.learner.id));

// Sync: unsendable records stay local, are counted, and never block a batch
const sent = []; mem.clear(); // fresh device for the sync case
const s2 = createStore(bus);
s2.mergeEvents([{ ts: NOW, type: 'run.completed', uuid: 'a' }, { ts: 5, type: 'run.completed', uuid: 'old' }]);
const sync = createSync({ store: s2, storage: localStorage, isOnline: () => true, setTimer: () => {},
  api: { refresh: async () => true, pushEvents: async (_u, rows) => { sent.push(...rows); }, pullEvents: async () => ({ rows: [] }) } });
sync.setUser('user-1');
t('status splits queued/skipped', sync.status.queued === 1 && sync.status.skipped === 1);
await sync.push();
t('only sendable pushed', sent.length === 1 && sent[0].client_uuid === 'a');
t('skipped still counted after push', sync.status.queued === 0 && sync.status.skipped === 1);
t('status text mentions kept-on-device', /kept on this device only/.test(syncText(sync.status, () => 'now')));

console.log(fail ? `records_unit: ${fail} of ${n} failed` : `records_unit: all ${n} passed`);
process.exit(fail ? 1 : 0);
