// download.js — fetches one of our own JSON files and counts how much of it has arrived, so the screen can show it.
// The full sizes come from the build (build.mjs): the site sends these files compressed, and the browser only knows the compressed size.
const BYTES = typeof __PATIENT_BYTES__ === 'undefined' ? {} : __PATIENT_BYTES__;
const got = new Map(); // url → bytes so far

export async function fetchJson(url) {
  got.set(url, 0);
  try {
    const r = await fetch(url); if (!r.ok) throw new Error(`${url}: ${r.status}`);
    const parts = [], reader = r.body.getReader();
    for (;;) { const { done, value } = await reader.read(); if (done) break; parts.push(value); got.set(url, got.get(url) + value.length); }
    return JSON.parse(await new Blob(parts).text());
  } catch (e) { got.delete(url); throw e; } // starts from zero when it is tried again
}

// How much of these files is here, 0 to 1. bytes = the full sizes (tests pass their own).
export function arrived(urls, bytes = BYTES) {
  const all = urls.reduce((n, u) => n + (bytes[u] || 0), 0); if (!all) return 0;
  return Math.min(1, urls.reduce((n, u) => n + Math.min(got.get(u) || 0, bytes[u] || 0), 0) / all);
}
