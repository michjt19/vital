// Roles. VITAL has one granted role: admin (account approval, issue queue, content flags). Pure — no DOM, no network.
// Server is the authority (RLS); this only decides what the UI shows.

// rows: user_roles rows for the signed-in user ({ role }), or null when they could not be loaded.
export function rolesState(rows) {
  const list = Array.isArray(rows) ? rows : [];
  return { loaded: Array.isArray(rows), isAdmin: list.some((x) => x.role === 'admin') };
}

// Which role-gated sidebar links to show. Unknown (not loaded) shows nothing extra.
// viewAs = the admin's own display choice ('admin' | 'soldier'), saved on the device. 'soldier' hides admin tools so the
// admin sees VITAL as a Soldier does. Display only: the admin role and every server check are unchanged.
export const VIEW_AS = ['admin', 'soldier'];
export const navVisibility = (st, viewAs) => {
  const soldierView = !!st.isAdmin && viewAs === 'soldier';
  return { admin: !!st.isAdmin && !soldierView, viewSwitch: !!st.isAdmin, soldierView };
};
