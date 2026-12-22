// nudge.js — one dashboard line pointing at the most useful next action (design 2026-12-12 §4). Pure.
// First match wins; returns null when nothing useful applies (no nagging).
import { weekProgress } from './gamify.js';

// ctx: { events, today (YYYY-MM-DD), status(id) → progress status, name(id) → short title,
//        ids: playable ICT ids, goal, dismissed: { [kind]: 'YYYY-MM-DD' } }
export function nudge(ctx) {
  const { events = [], today, status, name, ids = [], goal = 3, dismissed = {} } = ctx;
  const ok = (kind) => dismissed[kind] !== today;
  const notCurrent = (id) => !['complete', 'due'].includes(status(id));

  if (ok('overdue')) { const t = ids.find((id) => status(id) === 'overdue'); if (t) return { kind: 'overdue', ict: t, text: `${name(t)} is overdue for sustainment.`, cta: 'Evaluate', mode: 'evaluation' }; }
  if (ok('goal')) { const w = weekProgress(events, today, goal); if (w.goal - w.done === 1) { const t = ids.find(notCurrent) || ids[0]; if (t) return { kind: 'goal', ict: t, text: 'One more sim this week meets your weekly goal.', cta: 'Practice', mode: 'instructional' }; } }
  return null;
}
