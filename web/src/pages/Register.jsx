import { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { supabase } from '../supabase';
import { useAuth } from '../AuthContext';
import { MOS } from '../data/catalog';
import '../styles/auth.css';

const RANKS = [
  'PVT', 'PV2', 'PFC', 'SPC', 'CPL',
  'SGT', 'SSG', 'SFC', 'MSG', '1SG', 'SGM', 'CSM',
  '2LT', '1LT', 'CPT', 'MAJ', 'LTC', 'COL',
  'WO1', 'CW2', 'CW3', 'CW4', 'CW5',
];

export default function Register() {
  const { session } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    full_name: '', rank: '', mos: '', unit: '',
    email: '', password: '', confirmPassword: '',
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (session) navigate('/app', { replace: true });
  }, [session, navigate]);

  const set = (k) => (e) => setForm(f => ({ ...f, [k]: e.target.value }));

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');

    if (form.password !== form.confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    if (form.password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }

    setLoading(true);

    const { data, error: signUpError } = await supabase.auth.signUp({
      email: form.email,
      password: form.password,
    });

    if (signUpError) {
      setError(signUpError.message);
      setLoading(false);
      return;
    }

    const user = data.user;
    if (user) {
      const { error: profileError } = await supabase.from('profiles').upsert({
        id: user.id,
        full_name: form.full_name,
        rank: form.rank,
        mos: form.mos,
        unit: form.unit,
      });

      if (profileError) {
        setError('Account created but profile save failed: ' + profileError.message);
        setLoading(false);
        return;
      }
    }

    navigate('/app', { replace: true });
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
          <p>Every task mapped to a task number. Every attempt recorded. Every record follows the soldier.</p>
          <cite>DHA Innovation Fellowship · 2026</cite>
        </div>

        <div className="auth-page__brand-foot">Army use only · v2.4</div>
      </aside>

      <main className="auth-page__form-pane">
        <div className="auth-card">
          <p className="auth-card__kicker">Request access</p>
          <h1>Create your account.</h1>
          <p className="auth-subtitle">
            Free for Army personnel. No unit approval required. Your training
            record belongs to you.
          </p>

          {error && <div className="auth-error">{error}</div>}

          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label htmlFor="full_name">Full name</label>
              <input
                id="full_name"
                type="text"
                value={form.full_name}
                onChange={set('full_name')}
                required
                placeholder="John Smith"
              />
            </div>

            <div className="form-row">
              <div className="form-group">
                <label htmlFor="rank">Rank</label>
                <select id="rank" value={form.rank} onChange={set('rank')} required>
                  <option value="">Select rank</option>
                  {RANKS.map(r => <option key={r} value={r}>{r}</option>)}
                </select>
              </div>
              <div className="form-group">
                <label htmlFor="mos">MOS</label>
                <select id="mos" value={form.mos} onChange={set('mos')} required>
                  <option value="">Select MOS</option>
                  {MOS.filter(m => m.code !== 'ALL').map(m => (
                    <option key={m.code} value={m.code}>{m.code} — {m.name}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="unit">Unit</label>
              <input
                id="unit"
                type="text"
                value={form.unit}
                onChange={set('unit')}
                required
                placeholder="2-7 CAV, 1st Cav Div"
              />
            </div>

            <hr className="auth-divider" />

            <div className="form-group">
              <label htmlFor="email">Email address</label>
              <input
                id="email"
                type="email"
                value={form.email}
                onChange={set('email')}
                required
                autoComplete="email"
                placeholder="soldier@army.mil"
              />
            </div>
            <div className="form-row">
              <div className="form-group">
                <label htmlFor="password">Password</label>
                <input
                  id="password"
                  type="password"
                  value={form.password}
                  onChange={set('password')}
                  required
                  autoComplete="new-password"
                  placeholder="Minimum 8 characters"
                />
              </div>
              <div className="form-group">
                <label htmlFor="confirmPassword">Confirm</label>
                <input
                  id="confirmPassword"
                  type="password"
                  value={form.confirmPassword}
                  onChange={set('confirmPassword')}
                  required
                  autoComplete="new-password"
                />
              </div>
            </div>

            <button type="submit" className="btn-primary" disabled={loading}>
              {loading ? 'Creating account…' : 'Create account'}
            </button>
          </form>

          <div className="auth-footer">
            Already enrolled? <Link to="/login">Sign in</Link>.
          </div>
        </div>
      </main>
    </div>
  );
}
