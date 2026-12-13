// Roles. VITAL has one granted role: admin (account approval, issue queue, content flags). Pure — no DOM, no network.
// Server is the authority (RLS); this only decides what the UI shows.

// rows: user_roles rows for the signed-in user ({ role }), or null when they could not be loaded.
export function rolesState(rows) {
  const list = Array.isArray(rows) ? rows : [];
  return { loaded: Array.isArray(rows), isAdmin: list.some((x) => x.role === 'admin') };
}

// Which role-gated sidebar links to show. Unknown (not loaded) shows nothing extra.
export const navVisibility = (st) => ({ admin: !!st.isAdmin });
