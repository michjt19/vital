import { Link } from 'react-router-dom';
import { useAuth } from '../AuthContext';

export default function NavPublic() {
  const { session } = useAuth();

  return (
    <nav className="nav-public">
      <div className="nav-public__inner">
        <Link to="/" className="nav-public__brand">
          <span className="nav-public__mark" aria-hidden="true">V</span>
          <span className="nav-public__wordmark">Vital</span>
          <span className="nav-public__sub">Army ICT training</span>
        </Link>
        <div />
        <div className="nav-public__actions">
          {session ? (
            <Link to="/app" className="btn-nav-primary">Open app</Link>
          ) : (
            <>
              <Link to="/login" className="btn-nav-ghost">Sign in</Link>
              <Link to="/register" className="btn-nav-primary">Start free</Link>
            </>
          )}
        </div>
      </div>
    </nav>
  );
}
