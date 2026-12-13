// account.js — account-approval gate (SECURITY_AUDIT.md VITAL-01 replacement). Pure: no DOM, no network.
// Every new account is a request an admin approves in VITAL. The SERVER is the authority: until approved, RLS
// (public.account_status + restrictive policies) gives the account no data at all. This module only decides what the
// page shows, so an unreachable server never locks anyone out of the offline single file.

export const ACCOUNT_KEY = 'ictse.account.v1';
export const STATUSES = ['pending', 'approved', 'denied'];

// server: 'approved' | 'pending' | 'denied' | null (unknown: offline, error, or approval not deployed yet).
// cached: { uid, status } last seen on this device, or null.
// Returns 'allow' | 'pending' | 'denied'. Unknown and never seen → 'allow' (the server still denies data).
export function accountGate(uid, server, cached) {
  if (!uid) return 'allow';
  const s = STATUSES.includes(server) ? server : (cached && cached.uid === uid && STATUSES.includes(cached.status) ? cached.status : null);
  return s === 'pending' || s === 'denied' ? s : 'allow';
}

// Value to store after a server answer; unknown answers keep what was there.
export const nextCache = (uid, server, cached) => (uid && STATUSES.includes(server) ? { uid, status: server } : cached || null);

// Admin table actions per row status. Admins never act on their own account (the server refuses too).
export function accountActions(row, selfId) {
  if (!row || row.user_id === selfId) return [];
  if (row.status === 'pending') return ['approve', 'deny'];
  if (row.status === 'approved') return ['suspend'];
  if (row.status === 'denied') return ['approve'];
  return [];
}
export const ACCOUNT_STATUS_LABEL = { pending: 'Pending', approved: 'Approved', denied: 'Not approved' };
