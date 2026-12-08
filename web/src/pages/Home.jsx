import { Link, useOutletContext } from 'react-router-dom';
import { useAuth } from '../AuthContext';

export default function Home() {
  const { profile } = useOutletContext();
  const { user } = useAuth();
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const name = profile ? `${profile.rank} ${profile.full_name}` : user?.email ?? '';
  const today = new Date().toLocaleDateString('en-US', {
    weekday: 'long', month: 'short', day: 'numeric',
  });

  return (
    <div className="home-page">
      <header className="home-welcome">
        <div className="home-welcome__meta">
          <div>{today}</div>
          <div>Platform v2.4</div>
          <div>Army use only</div>
        </div>
        <div className="home-welcome__text">
          <p className="home-welcome__greeting">{greeting}.</p>
          <h1 className="home-welcome__name">{name}</h1>
          <p className="home-welcome__platform">
            Welcome to <strong>VITAL</strong>
            <span className="home-welcome__expand"> — Virtual Individual Task Assessment &amp; Learning.</span>
          </p>
        </div>
      </header>

      {profile && (
        <div className="home-profile-strip">
          <div className="home-profile-strip__item">
            <span className="home-profile-strip__label">MOS</span>
            <span className="home-profile-strip__value">{profile.mos}</span>
          </div>
          <div className="home-profile-strip__item">
            <span className="home-profile-strip__label">Unit</span>
            <span className="home-profile-strip__value">{profile.unit}</span>
          </div>
          <div className="home-profile-strip__item">
            <span className="home-profile-strip__label">Status</span>
            <span className="home-profile-strip__value home-profile-strip__value--active">Active</span>
          </div>
        </div>
      )}

      <div className="home-cards">
        <Link to="/app/tasks" className="home-card home-card--primary">
          <div className="home-card__body">
            <h2>My tasks</h2>
            <p>Practice and evaluate your individual critical tasks. Simulation runs in the browser; every attempt is scored GO or NO-GO against the standard.</p>
          </div>
          <span className="home-card__arrow">Open tasks →</span>
        </Link>

        <Link to="/app/records" className="home-card">
          <div className="home-card__body">
            <h2>Training records</h2>
            <p>Your attempts, scores, and sustainment windows. The record moves with you — not the unit.</p>
          </div>
          <span className="home-card__arrow">Open records →</span>
        </Link>
      </div>

      <p className="home-disclaimer">
        <strong>Training aid only.</strong> Real care follows current clinical
        guidelines and unit SOPs. Task content is verified against doctrine before release.
      </p>
    </div>
  );
}
