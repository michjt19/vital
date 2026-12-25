// clocks.js — the three graded clocks (SCORE 2; D38, D39). Pure: no DOM. Times are run seconds, which already stand still
// while the Simulation Guide is open (D4); guide pauses are only reported. Exactly on a limit passes (overLimit).
//   30 minutes  step 8b (else first touch) → handoff. Never pauses for tension.
//   7 minutes   same start → both wrists felt with both wounds sealed. Held from the first sign until that needle is out.
//   3 minutes   first sign → a good needle at the hub. A burp does not pause it.
// marks: { start, stop7, sign, hub, needleOut, handoff, guide: [{ t, sec }] }; anything not happened is null.
import { overLimit } from '../engine/scoring.js';
import { LIMITS } from './content.js';

// Seconds of the 7 minutes held up to time `at`.
export const heldAt = (m, at) => (m.sign == null || m.start == null ? 0 : Math.max(0, Math.min(m.needleOut ?? Infinity, at) - Math.max(m.sign, m.start)));

// The run time at which the 7 minutes run out. Infinity while they are still held.
export function deadline7(m) {
  if (m.start == null) return Infinity;
  const end = m.start + LIMITS.life;
  return m.sign != null && m.sign < end ? end + (m.needleOut ?? Infinity) - Math.max(m.sign, m.start) : end;
}

// Stored timer shape, as runner.js writes it: { active, paused, limit, over, done } (lane7 also `held`).
export function clocks(m, now) {
  const out = {}, last = m.handoff ?? now;
  const timer = (from, stop, limit, held = 0) => {
    const end = stop ?? last, active = end - from - held;
    const paused = (m.guide || []).filter((g) => g.t >= from && g.t < end).reduce((a, g) => a + g.sec, 0);
    return { active: +active.toFixed(1), paused: +paused.toFixed(1), limit, over: overLimit(active, limit), done: stop != null };
  };
  if (m.start != null) {
    out.lane30 = timer(m.start, m.handoff, LIMITS.total);
    const held = heldAt(m, m.stop7 ?? last);
    out.lane7 = { ...timer(m.start, m.stop7, LIMITS.life, held), held: +held.toFixed(1) };
  }
  if (m.sign != null) out.needle3 = timer(m.sign, m.hub, LIMITS.needle);
  return out;
}
