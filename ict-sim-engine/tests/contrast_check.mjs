// WCAG 2.1 AA contrast checker for VITAL Clinical tokens
// Usage: node tests/contrast_check.mjs
// Exits 1 if any pair fails its required ratio.

function hex(h) {
  h = h.replace('#', '');
  if (h.length === 3) h = h.split('').map(c => c + c).join('');
  return [parseInt(h.slice(0,2),16), parseInt(h.slice(2,4),16), parseInt(h.slice(4,6),16)];
}
function lin(c) { const s = c / 255; return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; }
function lum([r,g,b]) { return 0.2126*lin(r) + 0.7152*lin(g) + 0.0722*lin(b); }
function cr(c1, c2) { const L1 = lum(hex(c1)), L2 = lum(hex(c2)); const hi = Math.max(L1,L2), lo = Math.min(L1,L2); return (hi+0.05)/(lo+0.05); }
function check(label, fg, bg, minRatio) {
  const r = cr(fg, bg);
  const pass = r >= minRatio;
  const mark = pass ? '✓' : '✗';
  console.log(`${mark} ${label}: ${r.toFixed(2)}:1 (need ${minRatio}:1) [${fg} on ${bg}]`);
  return pass;
}

// Light (Clinical) theme tokens
const BG   = '#F7F6F2';
const BG2  = '#EFECE4';
const SURF = '#FFFFFF';
const TEXT      = '#141413'; // body text
const TEXT2     = '#55534D'; // secondary
const TEXT3     = '#6E6B63'; // tertiary / captions
const ACCT_TEXT = '#7A5B00'; // gold text / links  — MUST pass 4.5:1 on BG and SURF
const GO        = '#0F7042';
const NOGO      = '#B82E26';
const WARN      = '#905708';
const INFO      = '#1F6FC4';
const ACCENT    = '#B38600'; // graphic only — NOT tested as text

let failures = 0;
function chk(label, fg, bg, min) { if (!check(label, fg, bg, min)) failures++; }

console.log('\n=== VITAL Clinical — WCAG 2.1 AA contrast check ===\n');

// Body text ≥ 4.5:1
chk('--text on --bg',       TEXT,      BG,   4.5);
chk('--text on --surface',  TEXT,      SURF, 4.5);
chk('--text-2 on --bg',     TEXT2,     BG,   4.5);
chk('--text-2 on --surface',TEXT2,     SURF, 4.5);
// Tertiary ≥ 4.5:1 (captions, table headers — small text)
chk('--text-3 on --bg',     TEXT3,     BG,   4.5);
chk('--text-3 on --surface',TEXT3,     SURF, 4.5);
chk('--text-3 on --bg-2',   TEXT3,     BG2,  4.5);

// Accent text — gold on white/warm-white — MUST be --accent-text, not --accent
chk('--accent-text on --bg',      ACCT_TEXT, BG,   4.5);
chk('--accent-text on --surface', ACCT_TEXT, SURF, 4.5);
chk('--accent-text on --accent-soft (#FBF3DC)', ACCT_TEXT, '#FBF3DC', 4.5);

// Status label text on soft backgrounds
chk('--go on --go-soft',        GO,   '#E6F4EC', 4.5);
chk('--nogo on --nogo-soft',    NOGO, '#FBEAE8', 4.5);
chk('--warn on --warn-soft',    WARN, '#FBF0E1', 4.5);
chk('--info on --info-soft',    INFO, '#EDF3FC', 4.5);

// Status text on plain bg (chips with no soft bg)
chk('--go on --bg',    GO,   BG,   4.5);
chk('--nogo on --bg',  NOGO, BG,   4.5);
chk('--warn on --bg',  WARN, BG,   4.5);

// Landing and About banners (sage), light then dark theme, and the prototype strip (same in both)
chk('--text on --sage',              TEXT,      '#DDE7E2', 4.5);
chk('--sage-text on --sage',         '#33423C', '#DDE7E2', 4.5);
chk('--sage-ink on --sage',          '#26382F', '#DDE7E2', 4.5);
chk('dark --text on --sage',         '#e9edf2', '#1F2C27', 4.5);
chk('dark --sage-text on --sage',    '#C2D1CA', '#1F2C27', 4.5);
chk('dark --sage-ink on --sage',     '#DCE8E2', '#1F2C27', 4.5);
chk('prototype strip',               '#EEF4F1', '#26382F', 4.5);

// Status tags on Home (.htag) and the outline of a secondary button, light then dark theme
chk('NO-GO tag',                     '#FFFFFF', '#B3261E', 4.5);
chk('Due soon tag',                  '#6B4200', '#FFE9AE', 4.5);
chk('Overdue tag',                   WARN, SURF, 4.5);
chk('dark Overdue tag',              '#f2a73b', '#141920', 4.5);
for (const [n, c] of Object.entries({ bg: '#0b0e12', 'bg-2': '#0f1318', surface: '#141920', 'surface-2': '#192029', raised: '#1e2631', hover: '#222b37' })) chk(`dark --text-3 on --${n}`, '#8792a0', c, 4.5);
chk('dark NO-GO tag',                '#FFFFFF', '#C5362D', 4.5);
chk('dark Due soon tag',             '#FFD97A', '#4A3608', 4.5);
chk('--ctl outline on --surface',    '#8C877B', SURF, 3);
chk('dark --ctl outline on --surface', '#6b7888', '#141920', 3);
for (const [n, c] of Object.entries({ bg: BG, 'bg-2': BG2, hover: '#F2EFE7', sage: '#DDE7E2', surface: SURF })) chk(`focus ring on --${n}`, '#8A6800', c, 3);
for (const [n, c] of Object.entries({ bg: '#0b0e12', 'bg-2': '#0f1318', hover: '#222b37', sage: '#1F2C27', surface: '#141920', raised: '#1e2631' })) chk(`dark focus ring on --${n}`, '#f2b705', c, 3);

// Primary button: white on ink (#141413) ≥ 4.5:1
chk('--primary-ink on --primary', '#FFFFFF', TEXT, 4.5);

// Gold accent as a graphic fill (not text) — only need 3:1 against white/bg for non-text
// Brief says "graphic use only" so we just log, not gate
const acrRaw = cr(ACCENT, SURF).toFixed(2);
console.log(`ℹ  --accent (#B38600) on --surface: ${acrRaw}:1 (graphic/icon use only — not gated)`);

console.log(`\n${ failures === 0 ? '✓ All text contrast pairs pass AA.' : `✗ ${failures} failure(s). Fix before shipping.` }\n`);
process.exit(failures > 0 ? 1 : 0);
