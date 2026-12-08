import { useState, useEffect } from 'react';
import { Outlet, NavLink, useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../AuthContext';
import { supabase } from '../supabase';
import '../styles/dashboard.css';

export default function AppShell() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    supabase
      .from('profiles')
      .select('*')
      .eq('id', user.id)
      .single()
      .then(({ data, error }) => {
        if (!error) setProfile(data);
        setLoading(false);
      });
  }, [user]);

  async function handleSignOut() {
    await supabase.auth.signOut();
    navigate('/', { replace: true });
  }

  if (loading) {
    return (
      <div className="loading-screen">
        <span className="wordmark">VITAL</span>
      </div>
    );
  }

  const displayName = profile
    ? `${profile.rank} ${profile.full_name}`
    : user?.email ?? '';

  return (
    <div className="app-shell">
      <nav className="nav-app">
        <div className="nav-app__inner">
          <Link to="/app" className="nav-app__brand">
            <span className="nav-app__mark" aria-hidden="true">V</span>
            <span className="nav-app__wordmark">Vital</span>
          </Link>
          <div className="nav-app__links">
            <NavLink to="/app" end className={({ isActive }) => 'nav-app__link' + (isActive ? ' active' : '')}>
              Home
            </NavLink>
            <NavLink to="/app/tasks" className={({ isActive }) => 'nav-app__link' + (isActive ? ' active' : '')}>
              Tasks
            </NavLink>
            <NavLink to="/app/records" className={({ isActive }) => 'nav-app__link' + (isActive ? ' active' : '')}>
              Records
            </NavLink>
          </div>
          <div className="nav-app__user">
            <span className="nav-app__name">{displayName}</span>
            <button className="nav-app__signout" onClick={handleSignOut}>
              Sign out
            </button>
          </div>
        </div>
      </nav>

      <main className="app-shell__main">
        <Outlet context={{ profile }} />
      </main>

      <footer className="dashboard-footer">
        <span><strong>Training aid only.</strong> Real care follows current clinical guidelines and unit SOPs.</span>
        <span>v2.4 · Army use only</span>
      </footer>
    </div>
  );
}
