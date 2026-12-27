// ict/tele/practice.js — "Practice what you missed" (engine/missed.js). Nothing here is graded.
import * as C from './config.js';
import { okIds } from '../../engine/casekit.js';
import { takeSigns, askNow, tickAll, tickRight } from '../../engine/missed.js';
import { path, fieldOptions } from './logic.js';

// Where each error that can fail a measure is practiced. Something done too early is practiced at that step, with the ones before it done.
export const MISSED = {
  TELE_NOT_ASKED: ['ask'], TELE_NO_ALLERGY: ['ask'], // allergies are asked with the complaint, before any medicine
  TELE_NOT_EXAMINED: ['look'],
  TELE_NO_VITALS: ['vitals'],
  TELE_PRIORITY: ['priority'], TELE_PRIORITY_LATE: ['priority'],
  TELE_NO_LINE: ['pace'], TELE_PACE_ORDER: ['pace'], TELE_NOT_SECURE: ['pace'], TELE_OPEN_LINE: ['pace'],
  TELE_MODE: ['mode'],
  TELE_SCRIPT: ['script'], TELE_OPSEC: ['script', 'call'], // it can be given away in the script or in the opening of the call
  TELE_PHOTO: ['photos'], TELE_PHOTO_ID: ['photos'],
  TELE_NO_CONSULT: ['call'], TELE_UNFINISHED: ['call'], TELE_LEFT_PATIENT: ['call'], TELE_ANSWER: ['call'], TELE_LIMITS: ['call'], TELE_READBACK: ['call'],
  TELE_TREATMENT: ['treat'], TELE_DOSE: ['treat'], TELE_EVAC: ['treat'],
  TELE_NO_RECHECK: ['recheck'], TELE_FOLLOWUP: ['recheck'],
  TELE_DOC_MISSING: ['note'], TELE_DOC_WRONG: ['note'], TELE_ORDER_NOTE: ['note'],
};

const right = (list) => okIds(list)[0];
// The note is always written by the soldier: it is the last step, so it is never one to fill in.
export const rightPicks = (id, c) => ({
  ask: () => [['ask', C.OPENER.id], ...C.QUESTIONS.filter((q) => q.need).map((q) => ['ask', q.id])],
  look: () => [['tool', 'gloves'], ...c.expose.map((x) => ['remove', x]), ['look']],
  vitals: () => takeSigns(C, c),
  priority: () => [['priority', c.protocol]],
  pace: () => [...path(c).map((v) => ['line', v]), ['secure', c.line]],
  mode: () => [['mode', c.mode]],
  script: () => C.FIELDS.map((f) => [`script.${f.id}`, right(fieldOptions(f, c))]),
  photos: () => [...tickAll('photo', C.PHOTOS.filter((p) => p.need).map((p) => p.v)), ['geo', 'off', true]],
  call: () => [['specialty', c.specialty], ...tickRight('opening', C.OPENING), ...(c.mode === 'message' ? [] : [['caller', 'stay']]), ['connect', 'go'],
    ['reply', 'ok'], ['limits', right(c.consult.limits)], ['readback', right(c.consult.readbacks)]],
  treat: () => [...c.advised.map((v) => ['treatment', v]), ['sig', c.sig], ['evac', c.evac]],
  recheck: () => [...takeSigns(C, c), askNow(C), ['followup', c.followup]],
})[id]();
