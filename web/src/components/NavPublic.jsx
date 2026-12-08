import { Link } from 'react-router-dom';
import { useAuth } from '../AuthContext';

export default function NavPublic() {
  const { session } = useAuth();

  return (
    <nav className="nav-public">
      <div className="nav-public__inner">
        <Link to="/" className="nav-public__brand">
          <span className="nav-public__wordmark">VITAL</span>
          <span className="nav-public__sub">Army ICT Training</span>
        </Link>
        <div className="nav-public__actions">
          {session ? (
            <Link to="/dashboard" className="btn-nav-primary">Go to Dashboard</Link>
          ) : (
            <>
              <Link to="/login" className="btn-nav-ghost">Sign In</Link>
              <Link to="/register" className="btn-nav-primary">Get Access</Link>
            </>
          )}
        </div>
      </div>
    </nav>
  );
}
