// nudge.js — one dashboard line pointing at the most useful next action (design 2026-12-12 §4). Pure.
// First match wins; returns null when nothing useful applies (no nagging).
import { addDays } from './plans.js';
import { weekProgress, activeDays } from './gamify.js';

export const NUDGE_PLAN_DAYS = 3;   // a rostered plan this close triggers a prep nudge
export const NUDGE_IDLE_DAYS = 7;   // no completed run in this many days (after at least one) triggers a come-back nudge
export const INACTIVE_DAYS = 14;    // trainer roster tag

const DAYMS = 86400000;
// ctx: { events, today (YYYY-MM-DD), plans: [{ title, event_date, tasks }], status(id) → progress status, name(id) → short title,
//        ids: playable ICT ids, goal, dismissed: { [kind]: 'YYYY-MM-DD' } }
export function nudge(ctx) {
  const { events = [], today, plans = [], status, name, ids = [], goal = 3, dismissed = {} } = ctx;
  const ok = (kind) => dismissed[kind] !== today;
  const notCurrent = (id) => !['complete', 'due'].includes(status(id));

  if (ok('plan')) {
    const soon = plans.filter((p) => p.event_date >= today && p.event_date <= addDays(today, NUDGE_PLAN_DAYS)).sort((a, b) => a.event_date.localeCompare(b.event_date));
    for (const p of soon) { const t = (p.tasks || []).find((id) => ids.includes(id) && notCurrent(id)); if (t) return { kind: 'plan', ict: t, text: `${dayWord(p.event_date, today)}: ${p.title}. Prep ${name(t)} now.`, cta: 'Prep', mode: 'instructional' }; }
  }
  if (ok('overdue')) { const t = ids.find((id) => status(id) === 'overdue'); if (t) return { kind: 'overdue', ict: t, text: `${name(t)} is overdue for sustainment.`, cta: 'Evaluate', mode: 'evaluation' }; }
  if (ok('idle')) {
    const days = [...activeDays(events)].sort(), last = days[days.length - 1];
    if (last) { const gap = Math.round((Date.parse(today + 'T00:00') - Date.parse(last + 'T00:00')) / DAYMS);
      if (gap >= NUDGE_IDLE_DAYS) { const t = ids.find(notCurrent) || ids[0]; return { kind: 'idle', ict: t, text: `It's been ${gap} days since your last run. A short practice keeps skills fresh.`, cta: 'Practice', mode: 'instructional' }; } }
  }
  if (ok('goal')) { const w = weekProgress(events, today, goal); if (w.goal - w.done === 1) { const t = ids.find(notCurrent) || ids[0]; if (t) return { kind: 'goal', ict: t, text: 'One more sim this week meets your weekly goal.', cta: 'Practice', mode: 'instructional' }; } }
  return null;
}
function dayWord(d, today) {
  if (d === today) return 'Today'; if (d === addDays(today, 1)) return 'Tomorrow';
  return new Date(d + 'T00:00').toLocaleDateString(undefined, { weekday: 'long' });
}
// Trainer roster: last activity at least INACTIVE_DAYS ago (never-active Soldiers are not tagged; "Last active —" says it).
export const isInactive = (lastActive, now = Date.now()) => !!lastActive && now - lastActive >= INACTIVE_DAYS * DAYMS;
