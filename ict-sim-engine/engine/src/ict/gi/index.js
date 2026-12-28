// ict/gi/index.js — package 'gi-0239' (player: 'case'). Data, grading and this task's own screens; engine/caseplayer.js runs it.
import * as C from './config.js';
import { MISSED, rightPicks } from './practice.js';
import { newAnswers, stageErrors, allErrors, judge, stepDone, remaining, revealed, milestones, forCase, partsOf, coachText, vitalsEntry, settle, record, reading, nowText, paint } from './logic.js';
import { screens } from './screens.js';
import { giThumb } from './thumb.js';

const mode = (label) => ({ label, tol: {} });
export default {
  id: 'gi-0239', kind: 'ict', player: 'case', version: C.VERSION,
  TASK: C.TASK, MEASURES: C.MEASURES, STEPS: C.STEPS, OBJECTIVES: C.OBJECTIVES, ERRORS: C.ERRORS,
  MODES: { instructional: mode('Instruction'), evaluation: mode('Evaluation') }, QUESTION_BANK: [], TOOLS: [],
  heroTool: 'exam', toolModel: giThumb, toolView: { exam: [0.15, 0.2, 1] },
  CASES: C.CASES, CONTENT: C, MISSED, rightPicks, newAnswers, stageErrors, allErrors, judge, stepDone, remaining, revealed, milestones, forCase, partsOf, coachText, vitalsEntry,
  screens, settle, record, reading, nowText, paint,
};
