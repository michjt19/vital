// ict/dental/practice.js — "Practice what you missed" (engine/missed.js). Nothing here is graded.
import * as C from './config.js';
import { okIds, forCase } from '../../engine/casekit.js';
import { takeSigns, askNow, tickAll, tickRight } from '../../engine/missed.js';

// Where each error that can fail a measure is practiced. Something done too early is practiced at that step, with the ones
// before it done, except DENT_ORDER_LIFE: care given before the airway and bleeding check is practiced at that check, the step passed over.
export const MISSED = {
  DENT_AIRWAY: ['airway'], DENT_BLEEDING: ['airway'], DENT_POSITION: ['airway'], DENT_ORDER_LIFE: ['airway'],
  DENT_NO_VITALS: ['vitals'],
  DENT_NOT_ASKED: ['ask'], DENT_NO_ALLERGY: ['ask'], DENT_NO_NSAID_CHECK: ['ask'], DENT_NO_ACET_CHECK: ['ask'], // the safety questions are asked before any medicine
  DENT_NOT_EXAMINED: ['look'],
  DENT_PROBLEM: ['identify'],
  DENT_NO_PAIN_MED: ['treat'], DENT_MEDICINE: ['treat'], DENT_NO_ANTIBIOTIC: ['treat'], DENT_DOSE: ['treat'], DENT_ORDER_TREAT: ['treat'],
  DENT_NO_FILLING: ['filling'], DENT_FILL_STEPS: ['filling'], DENT_ORDER_FILL: ['filling'],
  DENT_FILL_WRONG: ['treat'], // a patient who needs no filling has no filling step: what he does need is chosen here
  DENT_TOOTH: ['tooth'], DENT_REPLANT: ['tooth'],
  DENT_EVAC: ['evac'], DENT_ESCORT: ['evac'], DENT_NO_REVIEW: ['evac'], DENT_ORDER_EVAC: ['evac'],
  DENT_NO_RECHECK: ['recheck'],
  DENT_DOC_MISSING: ['note'], DENT_DOC_WRONG: ['note'], DENT_ORDER_NOTE: ['note'],
};

// The note is always written by the soldier: it is the last step, so it is never one to fill in.
export const rightPicks = (id, c) => ({
  airway: () => [['tool', 'gloves'], ...tickAll('airway', C.AIRWAY.map((x) => x.v)), ...(c.bleeds ? [['airway', 'gauze', true], ['position', 'lean']] : [])],
  vitals: () => takeSigns(C, c),
  ask: () => [['ask', C.OPENER.id], ...forCase(C.QUESTIONS, c).filter((q) => q.need).map((q) => ['ask', q.id])],
  look: () => tickAll('exam', C.EXAM.map((x) => x.v)),
  identify: () => tickAll('problem', c.problems),
  treat: () => [...c.gives.map((v) => ['treatment', v]), ['sig', 'prn6'], ...(c.gives.includes('antibiotic') ? [['absig', 'q8']] : [])],
  filling: () => [...tickAll('fill', C.FILL.map((x) => x.v)), ...tickRight('aftercare', C.AFTERCARE)],
  tooth: () => [['hold', okIds(C.HOLDS)[0]], ['store', okIds(C.STORES)[0]]],
  evac: () => [['evac', c.evac], ...(c.evac === 'now' ? [['escort', 'medic']] : [['review', 'nco'], ...tickRight('returnIf', C.RETURN_IF)])],
  recheck: () => [...takeSigns(C, c), askNow(C)],
})[id]();
