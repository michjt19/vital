// ict/derm/practice.js — "Practice what you missed" (engine/missed.js). Nothing here is graded.
import * as C from './config.js';
import { forCase } from '../../engine/casekit.js';
import { askAll, takeSigns, askNow, tickRight } from '../../engine/missed.js';

// Where each error that can fail a measure is practiced. Something done too early is practiced at that step, with the ones before it done.
export const MISSED = {
  DERM_NOT_ASKED: ['ask'], DERM_NO_ALLERGY: ['ask'], // allergies are asked with the complaint, before any medicine
  DERM_PROTOCOL: ['protocol'],
  DERM_NOT_LOOKED: ['look'], DERM_RED_FLAG_MISSED: ['look'],
  DERM_NO_VITALS: ['vitals'],
  DERM_TREATMENT: ['treat'], DERM_RELIEF: ['treat'], DERM_ORDER_TREAT: ['treat'],
  DERM_NO_RECHECK: ['recheck'], DERM_INTERVAL: ['recheck'],
  DERM_DISPOSITION: ['disposition'], DERM_NO_REVIEW: ['disposition'], DERM_RTD: ['disposition'], DERM_ORDER_DISPO: ['disposition'],
  DERM_DOC_MISSING: ['note'], DERM_DOC_WRONG: ['note'], DERM_ORDER_NOTE: ['note'],
};

// The note is always written by the soldier: it is the last step, so it is never one to fill in.
export const rightPicks = (id, c) => ({
  ask: () => [['ask', C.OPENER.id], ...askAll(C, c, ['M1', 'M2'])],
  protocol: () => [['protocol', c.protocol]],
  gloves: () => [['tool', 'gloves']],
  look: () => [...askAll(C, c, ['flag']), ...c.expose.map((x) => ['remove', x]), ['look']],
  vitals: () => takeSigns(C, c),
  treat: () => [['treatment', c.treatment], ...(c.sig ? [['sig', c.sig]] : []), ...tickRight('relief', forCase(C.RELIEF, c))],
  recheck: () => [...takeSigns(C, c), askNow(C), ['interval', c.interval]],
  disposition: () => [['disposition', c.disposition], ...(c.disposition === 'rtd' ? [['review', 'nco'], ...tickRight('returnIf', C.RETURN_IF), ['activity', 'none']] : [])],
})[id]();
