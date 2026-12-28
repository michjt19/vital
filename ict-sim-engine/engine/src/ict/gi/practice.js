// ict/gi/practice.js — "Practice what you missed" (engine/missed.js). Nothing here is graded.
import * as C from './config.js';
import { forCase } from '../../engine/casekit.js';
import { askAll, takeSigns, askNow, tickAll, tickRight } from '../../engine/missed.js';

// Where each error that can fail a measure is practiced. Something done too early is practiced at that step, with the ones before it done.
export const MISSED = {
  GI_NOT_ASKED: ['ask'], GI_NO_ALLERGY: ['ask'], GI_NO_SALICYLATE: ['ask'], // both safety questions are asked with the complaint
  GI_PROTOCOL: ['protocol'],
  GI_RED_FLAG_MISSED: ['look'], GI_BELLY_NOT_CHECKED: ['look'],
  GI_NO_VITALS: ['vitals'],
  GI_TREATMENT: ['treat'], GI_RELIEF: ['treat'], GI_ORDER_TREAT: ['treat'],
  GI_NO_RECHECK: ['recheck'], GI_INTERVAL: ['recheck'],
  GI_DISPOSITION: ['disposition'], GI_NO_REVIEW: ['disposition'], GI_RTD: ['disposition'], GI_ORDER_DISPO: ['disposition'],
  GI_DOC_MISSING: ['note'], GI_DOC_WRONG: ['note'], GI_ORDER_NOTE: ['note'],
};

// The note is always written by the soldier: it is the last step, so it is never one to fill in.
export const rightPicks = (id, c) => ({
  ask: () => [['ask', C.OPENER.id], ...askAll(C, c, ['M1', 'M2', 'job'])],
  protocol: () => [['protocol', c.protocol]],
  gloves: () => [['tool', 'gloves']],
  look: () => [...askAll(C, c, ['flag']), ...tickAll('exam', C.EXAM.map((x) => x.v)), ...tickAll('belly', C.AREAS.map((x) => x.v))],
  vitals: () => takeSigns(C, c),
  treat: () => [['treatment', c.treatment], ...(c.sig ? [['sig', c.sig]] : []), ...tickRight('relief', forCase(C.RELIEF, c))],
  recheck: () => [...takeSigns(C, c), askNow(C), ['interval', c.intervals.at(-1)]],
  disposition: () => [['disposition', c.disposition], ...(c.disposition === 'rtd' ? [['review', 'nco'], ...tickRight('returnIf', C.RETURN_IF), ['activity', c.activity]] : [])],
})[id]();
