// ict/gyn/index.js — package 'gyn-0165' (player: 'case'). Data only; engine/caseplayer.js runs it.
import * as C from './config.js';
import { MISSED, rightPicks } from './practice.js';
import { newAnswers, settle, stageErrors, allErrors, judge, stepDone, remaining, revealed, milestones, forCase, partsOf, coachText, vitalsEntry } from './logic.js';
import { gynThumb } from './thumb.js';

const mode = (label) => ({ label, tol: {} });
export default {
  id: 'gyn-0165', kind: 'ict', player: 'case', version: C.VERSION,
  TASK: C.TASK, MEASURES: C.MEASURES, STEPS: C.STEPS, OBJECTIVES: C.OBJECTIVES, ERRORS: C.ERRORS,
  MODES: { instructional: mode('Instruction'), evaluation: mode('Evaluation') }, QUESTION_BANK: [], TOOLS: [],
  heroTool: 'exam', toolModel: gynThumb, toolView: { exam: [0.15, 0.2, 1] },
  BODY: 'assets/human-f.json', // her 3D body, fetched from our own site when the task opens
  CASES: C.CASES, CONTENT: C, MISSED, rightPicks, newAnswers, settle, stageErrors, allErrors, judge, stepDone, remaining, revealed, milestones, forCase, partsOf, coachText, vitalsEntry,
};
