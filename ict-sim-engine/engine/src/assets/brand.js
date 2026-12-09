// VITAL brand assets — Pulse V mark, wordmark, favicon.
// Strokes use currentColor for trace/arms so dark/light themes work from one SVG.
// The V-stroke and live dot use var(--logo-accent), set per-theme in CSS tokens.

export const MARK_LIGHT = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160" aria-hidden="true">
  <path d="M14 78H36L52 42" stroke="currentColor" fill="none" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M110 34L123 78H131" stroke="currentColor" fill="none" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M52 42L77 120L110 34" stroke="var(--logo-accent)" fill="none" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/>
  <circle cx="145" cy="78" r="8" fill="var(--logo-accent)"/>
</svg>`;

export const WORDMARK_LIGHT = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 100" aria-hidden="true">
  <path d="M6 12L32 74L58 12" fill="none" stroke="currentColor" stroke-width="13" stroke-linecap="butt" stroke-linejoin="miter" stroke-miterlimit="4"/>
  <path d="M84 12V88" fill="none" stroke="currentColor" stroke-width="13" stroke-linecap="butt" stroke-linejoin="miter" stroke-miterlimit="4"/>
  <path d="M104 12H158M131 12V88" fill="none" stroke="currentColor" stroke-width="13" stroke-linecap="butt" stroke-linejoin="miter" stroke-miterlimit="4"/>
  <path d="M172 88L198 25L224 88" fill="none" stroke="currentColor" stroke-width="13" stroke-linecap="butt" stroke-linejoin="miter" stroke-miterlimit="4"/>
  <path d="M184 64H191L196 51L202 77L207 64H212" fill="none" stroke="var(--logo-accent)" stroke-width="9.4" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M246 12V88H288" fill="none" stroke="currentColor" stroke-width="13" stroke-linecap="butt" stroke-linejoin="miter" stroke-miterlimit="4"/>
</svg>`;

export const FAVICON = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160">
  <rect width="160" height="160" rx="32" fill="#121821"/>
  <path d="M14 78H36L52 42" stroke="#E9EDF2" fill="none" stroke-width="17" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M110 34L123 78H131" stroke="#E9EDF2" fill="none" stroke-width="17" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M52 42L77 120L110 34" stroke="#F2B705" fill="none" stroke-width="17" stroke-linecap="round" stroke-linejoin="round"/>
  <circle cx="145" cy="78" r="8" fill="#F2B705"/>
</svg>`;
