import { Link, useNavigate } from 'react-router-dom';
import { supabase } from '../supabase';
import { useAuth } from '../AuthContext';

export default function NavApp({ profile }) {
  const { user } = useAuth();
  const navigate = useNavigate();

  async function handleSignOut() {
    await supabase.auth.signOut();
    navigate('/', { replace: true });
  }

  const displayName = profile
    ? `${profile.rank} ${profile.full_name}`
    : user?.email ?? '';

  return (
    <nav className="nav-app">
      <div className="nav-app__inner">
        <Link to="/" className="nav-app__brand">
          <span className="nav-app__wordmark">VITAL</span>
        </Link>
        <div className="nav-app__links">
          <Link to="/dashboard" className="nav-app__link">Dashboard</Link>
        </div>
        <div className="nav-app__user">
          <span className="nav-app__name">{displayName}</span>
          <button className="nav-app__signout" onClick={handleSignOut}>
            Sign Out
          </button>
        </div>
      </div>
    </nav>
  );
}
