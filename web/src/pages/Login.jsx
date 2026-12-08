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
    <div className="auth-page">
      <aside className="auth-page__brand-pane">
        <Link to="/" className="auth-page__brand-top" style={{ textDecoration: 'none' }}>
          <span className="wordmark">VITAL</span>
          <span className="tagline">Virtual Individual Task Assessment &amp; Learning</span>
        </Link>

        <div className="auth-page__brand-quote">
          <div className="auth-page__brand-quote-rule" />
          <p>Train the hands. Keep the standard. Carry the record with the soldier, not the clipboard.</p>
          <cite>DHA Innovation Fellowship · 2026</cite>
        </div>

        <div className="auth-page__brand-foot">Army use only · v2.4</div>
      </aside>

      <main className="auth-page__form-pane">
        <div className="auth-card">
          <p className="auth-card__kicker">Sign in</p>
          <h1>Return to training.</h1>
          <p className="auth-subtitle">
            Pick up where you left off. Your records are tied to your account,
            not your unit.
          </p>

          {error && <div className="auth-error">{error}</div>}

          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label htmlFor="email">Email address</label>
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
            <button type="submit" className="btn-primary" disabled={loading}>
              {loading ? 'Signing in…' : 'Sign in'}
            </button>
          </form>

          <div className="auth-footer">
            New here? <Link to="/register">Request access</Link>.
          </div>
        </div>
      </main>
    </div>
  );
}
