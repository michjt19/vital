// ict/derm/index.js — package 'derm-0125' (player: 'case'). Data only; engine/caseplayer.js runs it.
import * as C from './config.js';
import { MISSED, rightPicks } from './practice.js';
import { newAnswers, stageErrors, allErrors, judge, stepDone, remaining, revealed, milestones, forCase, partsOf, coachText, vitalsEntry } from './logic.js';
import { dermThumb } from './thumb.js';

const mode = (label) => ({ label, tol: {} });
export default {
  id: 'derm-0125', kind: 'ict', player: 'case', version: C.VERSION,
  TASK: C.TASK, MEASURES: C.MEASURES, STEPS: C.STEPS, OBJECTIVES: C.OBJECTIVES, ERRORS: C.ERRORS,
  MODES: { instructional: mode('Instruction'), evaluation: mode('Evaluation') }, QUESTION_BANK: [], TOOLS: [],
  heroTool: 'exam', toolModel: dermThumb, toolView: { exam: [0.15, 0.2, 1] },
  CASES: C.CASES, CONTENT: C, MISSED, rightPicks, newAnswers, stageErrors, allErrors, judge, stepDone, remaining, revealed, milestones, forCase, partsOf, coachText, vitalsEntry,
};
