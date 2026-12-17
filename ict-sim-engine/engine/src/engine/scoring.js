// scoring.js — measure-based GO/NO-GO scoring shared by every ICT package (decisions.md D17 L2, L4). Pure: no DOM.
//
// The rules, in one place so they are auditable:
//   * A measure is GO when no CRITICAL error attributed to it (ERRORS[code].measure) was logged in the run (D17 L2(a)).
//     Non-critical errors are logged and shown in the AAR but never fail a measure, EXCEPT an error logged with
//     `nogo: true`: the named stricter standard of an ICT whose own standard is "every step" (D17 L2(a), D20). Such a
//     miss fails its measure and is still shown as non-critical (the critical flag only sets AAR priority).
//   * A package may mark a measure 'na' (not applicable this run, e.g. no IO indicated) or 'notdone' (the run ended
//     before the measure was attempted, e.g. the access decision ruled IO out when it was indicated). 'notdone' is NO-GO.
//   * The run is GO only if every measure is GO or N/A, at least one measure is GO, there are no instructor overrides,
//     and the run is not a decision-only practice result.
//   * The critical flag of each error is read from the error entry as LOGGED (errorLog[i].critical). Older stored
//     entries without the flag fall back to the package table only when the caller asks (live runs always carry it).
// Scored task timers (D17 L4): pass when active time ≤ limit ("within 3 minutes"); over = active > limit. Simulation
// Guide pauses are excluded from active time (the sim clock does not run while the guide is open, guide.js).

export const MEASURE_GO = 'GO', MEASURE_NOGO = 'NO-GO', MEASURE_NA = 'N/A';

// Timer verdict. Exactly at the limit passes; anything over fails.
export const overLimit = (activeSec, limitSec) => Number.isFinite(activeSec) && Number.isFinite(limitSec) && activeSec > limitSec;

// measures: [{ id, title }]; errorLog: [{ code, critical, step }]; errors: package ERRORS table; status: { [id]: 'na'|'notdone' }.
// Returns [{ id, title, verdict: 'GO'|'NO-GO'|'N/A', codes: [critical codes], note }].
export function measureVerdicts(measures, errorLog, errors, status = {}) {
  return (measures || []).map((m) => {
    const st = status[m.id];
    if (st === 'na') return { id: m.id, title: m.title, verdict: MEASURE_NA, codes: [], note: 'not applicable this run' };
    const codes = [...new Set((errorLog || []).filter((e) => (e.critical === true || e.nogo === true) && errors?.[e.code]?.measure === m.id).map((e) => e.code))];
    if (st === 'notdone') return { id: m.id, title: m.title, verdict: MEASURE_NOGO, codes, note: 'not performed' };
    return { id: m.id, title: m.title, verdict: codes.length ? MEASURE_NOGO : MEASURE_GO, codes, note: '' };
  });
}

// Overall run verdict from measure verdicts (see header).
export function runGo(verdicts, { overrides = 0, decisionOnly = false } = {}) {
  if (overrides || decisionOnly || !verdicts.length) return false;
  return verdicts.every((v) => v.verdict === MEASURE_GO || v.verdict === MEASURE_NA) && verdicts.some((v) => v.verdict === MEASURE_GO);
}

// Step title for any step id a stored record may carry. Current ids → their title. Retired ids (pkg.LEGACY_STEPS) map
// either to a current step id (shown as that step's title with the old id) or to a fixed retired title. Unknown ids are
// shown as-is: a stored record always renders.
export function stepTitle(pkg, id) {
  const cur = pkg?.STEPS?.find((s) => s.id === id); if (cur) return cur.title;
  const old = pkg?.LEGACY_STEPS?.[id];
  if (old) { const to = pkg.STEPS?.find((s) => s.id === old.to); return to ? `${to.title} (former step ${id})` : old.title || String(id); }
  return String(id ?? '');
}

// Error title for a stored code; never throws on retired / unknown codes.
export const errorTitle = (pkg, code) => pkg?.ERRORS?.[code]?.title || String(code ?? '');

// "First Evaluation run" / "Repeat Evaluation run n" from the account's own count of evaluation runs of this package
// (including the one just recorded). Training-aid label only (the checklist's attempt columns; never a Table retest).
export const evalRunLabel = (n) => (n <= 1 ? 'First Evaluation run' : `Repeat Evaluation run ${n}`);
