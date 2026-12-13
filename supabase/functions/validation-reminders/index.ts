// validation-reminders — Phase 3.5 daily email reminders for Soldier-reported ICT expirations (30 and 7 days out).
// Deployed with --no-verify-jwt (guarded by CRON_SECRET instead); scheduled daily by migration 20261212000010.
// Sends nothing until these Edge Function secrets exist:
//   RESEND_API_KEY   — Resend API key
//   REMINDER_FROM    — verified sender, e.g. "VITAL <reminders@your-domain>"
//   CRON_SECRET      — shared secret; the scheduler must send header  x-cron-secret: <value>
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided by the Edge runtime.
// Schedule once a day (pg_cron + pg_net, or any scheduler) — running it more than once a day sends duplicates.
// Behavior (spec 3.5): finds entries whose expiration_date is exactly today+30 or today+7 (UTC date); a deleted entry
// is simply not found, so no further reminder goes out. Reference-only wording; no clinical claims.
import { createClient } from 'npm:@supabase/supabase-js@2';

const DAYS = [30, 7];
const NAMES: Record<string, string> = { 'tq-tfc': 'Apply a limb tourniquet', 'io-0237': 'Place an intraosseous device', 'nd-ncd': 'Perform needle chest decompression' };
const label = (id: string) => NAMES[id] ?? (id.startsWith('cat:') ? id.slice(4).replace(/-/g, ' ').replace(/^./, (c) => c.toUpperCase()) : id);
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
  for (const r of rows ?? []) byUser.set(r.user_id, [...(byUser.get(r.user_id) ?? []), r]);

  let sent = 0, failed = 0;
  for (const [uid, list] of byUser) {
    const { data: u } = await sb.auth.admin.getUserById(uid);
    const to = u?.user?.email; if (!to) { failed++; continue; }
    const items = list.map((e) => `<li><b>${esc(label(e.ict_id))}</b>: expires ${esc(e.expiration_date)}</li>`).join('');
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST', headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from, to, subject: 'VITAL reminder: ICT validation expiring soon',
        html: `<p>These ICT validation dates you entered in VITAL are coming up:</p><ul>${items}</ul>
<p>Coordinate re-validation with your trainer. These dates are self-reported reference only, not official validation records. VITAL is a training aid that supplements hands-on training.</p>
<p style="color:#666;font-size:12px">You get this because you added these dates in VITAL. Delete an entry in My training to stop its reminders.</p>` }),
    });
    res.ok ? sent++ : failed++;
  }
  return Response.json({ users: byUser.size, sent, failed });
});
