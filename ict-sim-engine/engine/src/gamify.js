// gamify.js — Phase 3.3 streaks, weekly goal and badges. Pure: computed from the event log on demand (no stored state
// beyond the one-time achievement.earned events that stop a badge toast from repeating).
import { progressFrom } from './engine/progress.js';
import { isoDate, addDays } from './dates.js';

export const WEEKLY_GOAL_DEFAULT = 3, WEEKLY_GOAL_MIN = 1, WEEKLY_GOAL_MAX = 7;
// A "completed run" (spec 3.3): a finished sim run in any mode, or a finished targeted-practice session.
const isRun = (e) => e.type === 'run.completed' || e.type === 'practice.completed';
const dayOf = (ts) => isoDate(new Date(ts));

export const activeDays = (events) => new Set(events.filter(isRun).map((e) => dayOf(e.ts)));

// Consecutive active days ending today — or ending yesterday when nothing is logged yet today (the streak is still alive).
export function streak(events, today) {
  const days = activeDays(events);
  let d = days.has(today) ? today : addDays(today, -1), n = 0;
  while (days.has(d)) { n++; d = addDays(d, -1); }
  return n;
}
export function longestStreak(events) {
  const days = [...activeDays(events)].sort(); let best = 0, run = 0, prev = null;
  for (const d of days) { run = prev && addDays(prev, 1) === d ? run + 1 : 1; best = Math.max(best, run); prev = d; }
  return best;
}

// Week = Monday–Sunday (local). Returns { done, goal, start, end }.
export function weekProgress(events, today, goal = WEEKLY_GOAL_DEFAULT) {
  const [y, m, d] = today.split('-').map(Number), dow = (new Date(y, m - 1, d).getDay() + 6) % 7; // Mon = 0
  const start = addDays(today, -dow), end = addDays(start, 6);
  const done = events.filter((e) => isRun(e) && dayOf(e.ts) >= start && dayOf(e.ts) <= end).length;
  return { done, goal, start, end };
}
export const clampGoal = (v) => { const n = Math.round(+v); return Number.isFinite(n) ? Math.min(WEEKLY_GOAL_MAX, Math.max(WEEKLY_GOAL_MIN, n)) : WEEKLY_GOAL_DEFAULT; };

// Badges named for ICTs count ICTs only (decisions.md D4 addendum): ctx.ictIds = the ICT package ids (registry kind
// 'ict'); events are read with old ids already mapped (store.view, aliases.js), so a pre-D4 io-0237 run counts as io-0238
// and a pre-D4 tq-tfc / nd-ncd run (now an Additional skill) does not count. Habit badges (first run, first GO, streaks,
// active days) count all practice, so nothing already earned is lost.
const ictOnly = (ctx) => { const ids = new Set(ctx?.ictIds || []); return (e) => ids.has(e.ict); };
function sharpshooter(events, ctx) {
  const runs = new Map(), isIct = ictOnly(ctx);
  for (const e of events) if (e.type === 'run.completed' && e.mode === 'evaluation' && isIct(e)) { const k = e.ict; const n = e.go ? (runs.get(k) || 0) + 1 : 0; runs.set(k, n); if (n >= 3) return true; }
  return false;
}

// Badge list in display order. ids are stable (stored in achievement.earned events).
export const BADGES = [
  { id: 'first-run', label: 'First Run', desc: 'Finish your first run of any kind.', test: (ev) => ev.some(isRun) },
  { id: 'first-go', label: 'First GO', desc: 'Earn your first evaluation GO.', test: (ev) => ev.some((e) => e.type === 'run.completed' && e.mode === 'evaluation' && e.go) },
  { id: 'orientation', label: 'Orientation Complete', desc: 'Finish the simulator orientation.', test: (ev) => ev.some((e) => e.type === 'orientation.completed') },
  { id: 'streak-5', label: '5-Day Streak', desc: 'Train 5 days in a row.', test: (ev) => longestStreak(ev) >= 5 },
  { id: 'active-30', label: '30-Day Active', desc: 'Train on 30 different days.', test: (ev) => activeDays(ev).size >= 30 },
  { id: 'task-complete', label: 'First ICT Checked Off', desc: 'Get your first ICT checked off.', test: (ev, ctx) => { const isIct = ictOnly(ctx); return ev.some((e) => e.type === 'ict.completed' && isIct(e)); } },
  // "All 68W ICTs Complete": every 68W ICT available in this build is GO and current (complete or due-for-sustainment).
  { id: 'all-68w', label: 'All 68W ICTs Complete', desc: 'You have checked off every 68W ICT in VITAL.', test: (ev, ctx) => ctx.ids68W.length > 0 && ctx.ids68W.every((id) => ['complete', 'due'].includes(progressFrom(ev, id, ctx.now, ctx.cycleDays ? ctx.cycleDays(id) : null).status)) },
  { id: 'sharpshooter', label: 'Sharpshooter', desc: '3 evaluation GOs in a row on the same ICT.', test: sharpshooter },
];

// ctx: { ids68W: [], ictIds: [], now, cycleDays(id) }. Returns [{ id, label, desc, earned, earnedAt }].
export function badges(events, ctx) {
  const at = new Map(events.filter((e) => e.type === 'achievement.earned').map((e) => [e.badge, e.ts]));
  return BADGES.map((b) => { const earned = b.test(events, ctx); return { id: b.id, label: b.label, desc: b.desc, earned, earnedAt: earned ? at.get(b.id) ?? null : null }; });
}
// Earned now but never announced: the caller appends achievement.earned for each and shows one toast.
export const newlyEarned = (list, events) => { const seen = new Set(events.filter((e) => e.type === 'achievement.earned').map((e) => e.badge)); return list.filter((b) => b.earned && !seen.has(b.id)); };
