// ict/gyn/practice.js — "Practice what you missed" (engine/missed.js). Nothing here is graded.
import * as C from './config.js';
import { forCase } from '../../engine/casekit.js';
import { askAll, takeSigns, askNow, tickAll, tickRight } from '../../engine/missed.js';

// Where each error that can fail a measure is practiced. Something done too early is practiced at that step, with the ones before it done.
export const MISSED = {
  GYN_NOT_ASKED: ['ask'], GYN_LMP_NOT_ASKED: ['ask'], GYN_NO_ALLERGY: ['ask'], GYN_NO_NSAID_CHECK: ['ask'], // both safety questions are asked with the complaint
  GYN_PROTOCOL: ['protocol'],
  GYN_NO_TEST: ['test'],
  GYN_RED_FLAG_MISSED: ['look'], GYN_BELLY_NOT_CHECKED: ['look'],
  GYN_NO_VITALS: ['vitals'],
  GYN_TREATMENT: ['treat'], GYN_RELIEF: ['treat'], GYN_ORDER_TREAT: ['treat'],
  GYN_NO_RECHECK: ['recheck'],
  GYN_DISPOSITION: ['disposition'], GYN_NO_REVIEW: ['disposition'], GYN_RTD: ['disposition'], GYN_ORDER_DISPO: ['disposition'],
  GYN_DOC_MISSING: ['note'], GYN_DOC_WRONG: ['note'], GYN_ORDER_NOTE: ['note'],
};

// The note is always written by the soldier: it is the last step, so it is never one to fill in.
export const rightPicks = (id, c) => ({
  privacy: () => tickAll('privacy', C.PRIVACY.map((x) => x.v)),
  ask: () => [['ask', C.OPENER.id], ...askAll(C, c, ['M1', 'M2'])],
  protocol: () => [['protocol', c.protocol]],
  gloves: () => [['tool', 'gloves']],
  test: () => tickAll('test', C.TESTS.map((x) => x.v)), // the provider first, then the test
  look: () => [...askAll(C, c, ['flag']), ...tickAll('belly', C.AREAS.map((x) => x.v))],
  vitals: () => takeSigns(C, c),
  treat: () => [['treatment', c.treatment], ...(c.sig ? [['sig', c.sig]] : []), ...tickRight('relief', forCase(C.RELIEF, c))],
  recheck: () => [...takeSigns(C, c), askNow(C)],
  disposition: () => [['disposition', c.disposition], ...(c.disposition === 'rtd' ? [['review', 'nco'], ...tickRight('returnIf', C.RETURN_IF), ['activity', c.activity]] : [])],
})[id]();
