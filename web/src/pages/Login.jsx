import { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { supabase } from '../supabase';
import { useAuth } from '../AuthContext';
import '../styles/auth.css';

export default function Login() {
  const { session } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (session) navigate('/app', { replace: true });
  }, [session, navigate]);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      setError(error.message);
      setLoading(false);
    } else {
      navigate('/app', { replace: true });
    }
  }

  return (
    <div className="auth-shell">
      <header className="auth-shell__head">
        <Link to="/" className="auth-shell__brand">
          <span className="auth-shell__mark" aria-hidden="true">V</span>
          <span className="auth-shell__wordmark">Vital</span>
        </Link>
        <Link to="/" className="auth-shell__back">← Back to home</Link>
      </header>

      <main className="auth-page">
        <div className="auth-card">
          <p className="auth-card__kicker">Sign in</p>
          <h1>Welcome back.</h1>
          <p className="auth-subtitle">
            Pick up where you left off. Your records are tied to your account,
            not your unit.
          </p>

          {error && <div className="auth-error">{error}</div>}

          <form onSubmit={handleSubmit} noValidate>
            <div className="form-section">
              <div className="form-group">
                <label htmlFor="email">Email</label>
                <input
                  id="email"
                  type="email"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  required
                  autoComplete="email"
                  placeholder="soldier@army.mil"
                />
              </div>
              <div className="form-group">
                <label htmlFor="password">Password</label>
                <input
                  id="password"
                  type="password"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  required
                  autoComplete="current-password"
                />
              </div>
            </div>

            <button type="submit" className="auth-btn-primary" disabled={loading}>
              {loading ? 'Signing in…' : 'Sign in'}
            </button>
          </form>

          <div className="auth-footer">
            New to VITAL? <Link to="/register">Create an account</Link>.
          </div>
        </div>
      </main>

      <footer className="auth-shell__foot">
        <span>Army use only · v2.4</span>
        <span>DHA Innovation Fellowship</span>
      </footer>
    </div>
  );
}
