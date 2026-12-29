// validation-reminders — Phase 3.5 daily email reminders for Soldier-reported ICT expirations (30 and 7 days out).
// Deployed with --no-verify-jwt (guarded by CRON_SECRET instead); scheduled daily by migration 20261212212238.
// Sends nothing until these Edge Function secrets exist:
//   RESEND_API_KEY   — Resend API key
//   REMINDER_FROM    — verified sender, e.g. "VITAL <reminders@your-domain>"
//   CRON_SECRET      — shared secret; the scheduler must send header  x-cron-secret: <value>
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided by the Edge runtime.
// Schedule once a day (pg_cron + pg_net, or any scheduler) — running it more than once a day sends duplicates.
// Behavior (spec 3.5): finds entries whose expiration_date is exactly today+30 or today+7 (UTC date); a deleted entry
// is simply not found, so no further reminder goes out. Additional-skill entries (SKILL_IDS, incl. their pre-D4 aliases)
// carry no expiry (decisions.md D15) and are excluded. Only approved accounts are emailed. Reference-only wording; no clinical claims.
import { createClient } from 'npm:@supabase/supabase-js@2';

const DAYS = [30, 7];
// Task names for validation_entries.ict_id. Deno cannot import the app source, so these are INLINE COPIES — keep them in
// step with ict-sim-engine/engine/src:
//   ALIASES  = src/engine/aliases.js PKG_ALIASES (D4 id migration; append-only — old ids resolve, never rewritten)
//   NAMES    = package ids (src/ict/*) + every SL1 ICT as 'ictl:<task number>' (src/ictl-sl1.js, from the ICTL 08 Apr 2026),
//              titles as displayed: ictlTitle() applies the D15 typo display map (src/ictl-sl1.js DISPLAY_FIX)
//   SKILL_IDS = src/catalog.js ADDITIONAL_SKILLS package ids (src/validation.js VAL_SKILL_IDS)
// Id formats are documented in src/validation.js.
const ALIASES: Record<string, string> = { 'io-0237': 'io-0238', 'tq-tfc': 'skill-tourniquet', 'nd-ncd': 'skill-ncd' };
const SKILL_IDS = ['skill-tourniquet', 'skill-ncd'];
const NAMES: Record<string, string> = {
  'derm-0125': '081-68W-0125 Treat a Patient With Dermatological Complaint',
  'gyn-0165': '081-68W-0165 Treat a Patient with Gynecological Complaint',
  'tele-0167': '081-68W-0167 Employ Telemedicine',
  'dental-0168': '081-68W-0168 Treat Dental Emergencies',
  'gi-0239': '081-68W-0239 Treat a Patient With Gastrointestinal Complaint',
  'io-0238': '081-000-0238 Place an Intraosseous Device',
  'mh-0125': '081-000-0125 Treat Massive Hemorrhage',
  'ci-0037': '081-000-0037 Treat a Patient With Chest Injury',
  'skill-tourniquet': 'Limb Tourniquet (Two-Handed Windlass)',
  'skill-ncd': 'Needle Chest Decompression',
  "ictl:081-68W-0125": "081-68W-0125 Treat a Patient With Dermatological Complaint",
  "ictl:081-68W-0165": "081-68W-0165 Treat a Patient with Gynecological Complaint",
  "ictl:081-68W-0167": "081-68W-0167 Employ Telemedicine",
  "ictl:081-68W-0168": "081-68W-0168 Treat Dental Emergencies",
  "ictl:081-68W-0239": "081-68W-0239 Treat a Patient With Gastrointestinal Complaint",
  "ictl:081-68W-0240": "081-68W-0240 Treat a Patient With Eye, Ear, Nose, Throat Complaint",
  "ictl:081-68W-0245": "081-68W-0245 Treat a Patient With Cardiorespiratory Complaint",
  "ictl:081-68W-0246": "081-68W-0246 Manage a Patient with a Behavioral Health Emergency",
  "ictl:081-68W-0248": "081-68W-0248 Treat a Patient With Toxicological Emergency",
  "ictl:081-68W-0249": "081-68W-0249 Treat a Patient With Musculoskeletal Complaint",
  "ictl:081-68W-0250": "081-68W-0250 Treat a Patient With General Medical Complaint",
  "ictl:081-68W-0251": "081-68W-0251 Treat Infectious Diseases",
  "ictl:081-68W-1059": "081-68W-1059 Treat a Patient With Neuropsychiatric Complaint",
  "ictl:081-68W-0005": "081-68W-0005 Conduct Unit Field Sanitation Measures",
  "ictl:081-68W-0283": "081-68W-0283 Conduct Patient Transfer",
  "ictl:081-000-1020": "081-000-1020 Perform Prolonged Casualty Care",
  "ictl:081-000-0003": "081-000-0003 Treat a Casualty With Environmental Injury",
  "ictl:081-000-0037": "081-000-0037 Treat a Patient With Chest Injury",
  "ictl:081-000-0040": "081-000-0040 Treat a Patient With Head Injury",
  "ictl:081-000-0044": "081-000-0044 Treat a Patient With Burn Injuries",
  "ictl:081-000-0049": "081-000-0049 Perform Tactical Combat Casualty Care",
  "ictl:081-000-0055": "081-000-0055 Perform Casualty Triage",
  "ictl:081-000-0108": "081-000-0108 Treat an Expectant Patient",
  "ictl:081-000-0118": "081-000-0118 Treat a Casualty With Chemical Biological Radiation Nuclear",
  "ictl:081-000-0120": "081-000-0120 Perform a Simple (Finger) Thoracostomy",
  "ictl:081-000-0122": "081-000-0122 Perform a Surgical Cricothyroidotomy",
  "ictl:081-000-0125": "081-000-0125 Treat Massive Hemorrhage",
  "ictl:081-000-0127": "081-000-0127 Treat an Open Abdominal Wound",
  "ictl:081-000-0231": "081-000-0231 Treat a Patient Suspected Of Shock",
  "ictl:081-000-0238": "081-000-0238 Place an Intraosseous Device",
  "ictl:081-000-1025": "081-000-1025 Administer Blood Products",
  "ictl:081-000-1653": "081-000-1653 Perform K9 Tactical Combat Casualty Care",
};
const own = (o: Record<string, string>, k: string) => Object.prototype.hasOwnProperty.call(o, k);
const label = (id: string) => {
  const cur = own(ALIASES, id) ? ALIASES[id] : id;
  if (own(NAMES, cur)) return NAMES[cur];
  return id.startsWith('cat:') ? id.slice(4).replace(/-/g, ' ').replace(/^./, (c) => c.toUpperCase()) : id;
};
const canon = (id: string) => (own(ALIASES, id) ? ALIASES[id] : id);
const isSkill = (id: string) => SKILL_IDS.includes(canon(id));
const iso = (d: Date) => d.toISOString().slice(0, 10);
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

// Constant-time secret check (SECURITY_AUDIT.md VITAL-21): compare SHA-256 digests byte by byte without early exit,
// so response timing reveals nothing about how much of the secret matched (or its length).
async function sameSecret(given: string, expected: string): Promise<boolean> {
  const enc = new TextEncoder();
  const [a, b] = await Promise.all([given, expected].map((v) => crypto.subtle.digest('SHA-256', enc.encode(v))));
  const x = new Uint8Array(a), y = new Uint8Array(b);
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
  return diff === 0;
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 });
  const secret = Deno.env.get('CRON_SECRET');
  if (!secret || !(await sameSecret(req.headers.get('x-cron-secret') ?? '', secret))) return new Response('Forbidden', { status: 403 });
  const key = Deno.env.get('RESEND_API_KEY'), from = Deno.env.get('REMINDER_FROM');
  // Not configured yet: report it plainly and send nothing (no silent partial behavior).
  if (!key || !from) return Response.json({ skipped: 'email not configured: set RESEND_API_KEY and REMINDER_FROM' });

  const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
  const today = new Date(), targets = DAYS.map((n) => iso(new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() + n))));
  const { data: rows, error } = await sb.from('validation_entries').select('user_id,ict_id,expiration_date').in('expiration_date', targets);
  if (error) return new Response('Query failed', { status: 500 });

  const byUser = new Map<string, { ict_id: string; expiration_date: string }[]>();
  for (const r of (rows ?? []).filter((x) => !isSkill(x.ict_id))) byUser.set(r.user_id, [...(byUser.get(r.user_id) ?? []), r]);
  // Approved accounts only: the service role reads past RLS, so a suspended or waiting account has to be left out here.
  if (byUser.size) {
    const { data: ok, error: stErr } = await sb.from('account_status').select('user_id').eq('status', 'approved').in('user_id', [...byUser.keys()]);
    if (stErr) return new Response('Query failed', { status: 500 });
    const approved = new Set((ok ?? []).map((r) => r.user_id));
    for (const uid of [...byUser.keys()]) if (!approved.has(uid)) byUser.delete(uid);
  }

  let sent = 0, failed = 0;
  for (const [uid, list] of byUser) {
    const { data: u } = await sb.auth.admin.getUserById(uid);
    const to = u?.user?.email; if (!to) { failed++; continue; }
    const items = list.map((e) => `<li><b>${esc(label(e.ict_id))}</b>: expires ${esc(e.expiration_date)}</li>`).join('');
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST', headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from, to, subject: 'VITAL reminder: ICT validation date coming up',
        html: `<p>These ICT validation expiration dates you entered in VITAL are coming up:</p><ul>${items}</ul>
<p>Coordinate re-validation with your trainer. These dates are self-reported reference only, not official validation records. VITAL is a training aid that supplements hands-on training.</p>
<p style="color:#666;font-size:12px">You get this because you added these dates in VITAL. Delete an entry in My training to stop its reminders.</p>` }),
    });
    res.ok ? sent++ : failed++;
  }
  return Response.json({ users: byUser.size, sent, failed });
});
