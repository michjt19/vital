// ict/tele/index.js — package 'tele-0167' (player: 'case'). Data, grading and this task's own screens; engine/caseplayer.js runs it.
import * as C from './config.js';
import { MISSED, rightPicks } from './practice.js';
import { newAnswers, stageErrors, allErrors, judge, stepDone, remaining, revealed, milestones, forCase, partsOf, coachText, vitalsEntry, blocked, record, reading, nowText, noteFields, noteRight, honestNote, paint } from './logic.js';
import { screens } from './screens.js';
import { teleThumb } from './thumb.js';

const mode = (label) => ({ label, tol: {} });
export default {
  id: 'tele-0167', kind: 'ict', player: 'case', version: C.VERSION,
  TASK: C.TASK, MEASURES: C.MEASURES, STEPS: C.STEPS, OBJECTIVES: C.OBJECTIVES, ERRORS: C.ERRORS,
  MODES: { instructional: mode('Instruction'), evaluation: mode('Evaluation') }, QUESTION_BANK: [], TOOLS: [],
  heroTool: 'exam', toolModel: teleThumb, toolView: { exam: [0.35, 0.25, 1] },
  CASES: C.CASES, CONTENT: C, MISSED, rightPicks, newAnswers, stageErrors, allErrors, judge, stepDone, remaining, revealed, milestones, forCase, partsOf, coachText, vitalsEntry,
  screens, blocked, record, reading, nowText, noteFields, noteRight, honestNote, paint,
};
