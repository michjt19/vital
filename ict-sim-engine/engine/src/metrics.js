// metrics.js — fellowship measures (design 2026-12-12 §1–2). Pure: no DOM, no network.
// The server (public.unit_metrics) returns monthly aggregates only; this turns them into rates and a CSV.

export const PLAN_TARGET_SEC = 900;     // fellowship measure: trainer builds a plan in under 15 minutes
export const MAU_TARGET = 0.8;          // fellowship measure: 80%+ of enrolled Soldiers active each month
export const METRIC_MIN_SOLDIERS = 3;   // below this, rates carry a "not representative" footnote (never hidden)
export const METRIC_MONTHS = [3, 6, 12];

// Plan-build timer: counts only while the page is visible. now() is injected so tests can drive it.
// start(hidden) → begins; visible(hidden) → call on every visibilitychange; seconds() → whole seconds so far.
export function buildTimer(now = () => Date.now()) {
  let acc = 0, since = null, on = false;
  return {
    start(hidden = false) { acc = 0; on = true; since = hidden ? null : now(); },
    visible(hidden) { if (!on) return; if (hidden && since != null) { acc += now() - since; since = null; } else if (!hidden && since == null) since = now(); },
    seconds() { return on ? Math.round((acc + (since != null ? now() - since : 0)) / 1000) : null; },
    stop() { const s = this.seconds(); on = false; since = null; acc = 0; return s; },
    get running() { return on; },
  };
}

// "6 min 12 s", "45 s", "1 h 3 min".
export function fmtDur(sec) {
  if (sec == null || !Number.isFinite(+sec)) return '—';
  const s = Math.max(0, Math.round(+sec)), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
  return h ? `${h} h ${m} min` : m ? `${m} min${r ? ` ${r} s` : ''}` : `${r} s`;
}

const num = (v) => (Number.isFinite(+v) ? +v : 0);
const rate = (a, b) => (b > 0 ? a / b : null);

// data: server jsonb { enrolled, sections, months: [{ month, active, eval_runs, eval_go, conf_pairs, conf_sum, plans, plan_sec_median, plans_under_target }] }
// → { enrolled, sections, thin, months: [...with mau, goRate, confAvg, planMedian, planUnder], current }
export function summarize(data) {
  if (!data || !Array.isArray(data.months)) return null;
  const enrolled = num(data.enrolled);
  const months = data.months.map((m) => {
    const active = num(m.active), evalRuns = num(m.eval_runs), evalGo = num(m.eval_go), pairs = num(m.conf_pairs), plans = num(m.plans);
    return {
      month: String(m.month || ''), active, evalRuns, evalGo, pairs, plans,
      mau: rate(active, enrolled), goRate: rate(evalGo, evalRuns), confAvg: pairs ? num(m.conf_sum) / pairs : null,
      planMedian: m.plan_sec_median == null ? null : num(m.plan_sec_median), planUnder: rate(num(m.plans_under_target), plans),
    };
  });
  return { enrolled, sections: num(data.sections), thin: enrolled < METRIC_MIN_SOLDIERS, months, current: months[months.length - 1] || null };
}

// "2026-12" → "Dec 2026"
export const monthLabel = (ym) => { const [y, m] = String(ym).split('-').map(Number); return y && m ? new Date(y, m - 1, 1).toLocaleDateString(undefined, { month: 'short', year: 'numeric' }) : String(ym); };

const pct = (v) => (v == null ? '' : (v * 100).toFixed(1));
const csvCell = (v) => { const s = String(v ?? ''); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
export function toCsv(sum, scopeLabel = '') {
  const head = ['month', 'enrolled', 'active', 'active_pct', 'eval_runs', 'eval_go', 'eval_go_pct', 'confidence_pairs', 'confidence_gain_avg', 'plans_built', 'plan_build_median_sec', 'plans_under_15min_pct'];
  const rows = sum.months.map((m) => [m.month, sum.enrolled, m.active, pct(m.mau), m.evalRuns, m.evalGo, pct(m.goRate), m.pairs, m.confAvg == null ? '' : m.confAvg.toFixed(2), m.plans, m.planMedian == null ? '' : Math.round(m.planMedian), pct(m.planUnder)]);
  const note = [`# VITAL unit metrics${scopeLabel ? ' — ' + scopeLabel : ''}. Training-aid usage measures; not a measure of clinical competence. Months are UTC calendar months.`];
  return [...note, head.join(','), ...rows.map((r) => r.map(csvCell).join(','))].join('\n') + '\n';
}
