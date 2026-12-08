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
      <aside className="auth-aside">
        <div className="auth-aside__top">
          <Link to="/" className="auth-aside__brand">
            <span className="auth-aside__wordmark">VITAL</span>
            <span className="auth-aside__tagline">Army ICT Training</span>
          </Link>
        </div>

        <div className="auth-aside__mid">
          <p className="auth-aside__kicker">Train Anywhere</p>
          <h2 className="auth-aside__headline">Stay <em>Ready.</em></h2>
          <p className="auth-aside__body">
            Browser-based simulation for the Army Individual Critical Task list.
            Practice to standard, get scored, keep a record.
          </p>
        </div>

        <div className="auth-aside__foot">
          <span>DHA Innovation Fellowship</span>
          <span>v2.4</span>
        </div>
      </aside>

      <main className="auth-main">
        <div className="auth-card">
          <p className="auth-card__kicker">Sign in</p>
          <h1>Welcome back.</h1>
          <p className="auth-subtitle">Access your training dashboard.</p>

          {error && <div className="auth-error">{error}</div>}

          <form onSubmit={handleSubmit} noValidate>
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
            Don&apos;t have an account? <Link to="/register">Get access</Link>
          </div>
        </div>
      </main>
    </div>
  );
}
