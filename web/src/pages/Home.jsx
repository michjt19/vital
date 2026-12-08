import { Link, useOutletContext } from 'react-router-dom';
import { useAuth } from '../AuthContext';

export default function Home() {
  const { profile } = useOutletContext();
  const { user } = useAuth();
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const name = profile ? `${profile.rank} ${profile.full_name}` : user?.email ?? '';

  return (
    <div className="home-page">
      <div className="home-welcome">
        <div className="home-welcome__text">
          <p className="home-welcome__greeting">{greeting},</p>
          <h1 className="home-welcome__name">{name}</h1>
          <p className="home-welcome__platform">
            Welcome to the <strong>VITAL Simulation Platform</strong>
            <span className="home-welcome__expand"> — Virtual Individual Task Assessment &amp; Learning</span>
          </p>
        </div>
        <div className="home-welcome__shield" aria-hidden="true">
          <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.25">
            <path d="M12 2l-8 4v5c0 5.25 3.4 10.14 8 11.08C16.6 21.14 20 16.25 20 11V6z"/>
            <polyline points="9 12 11 14 15 10"/>
          </svg>
        </div>
      </div>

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
          <div className="home-card__icon">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 2L2 7l10 5 10-5-10-5z"/>
              <path d="M2 17l10 5 10-5"/>
              <path d="M2 12l10 5 10-5"/>
            </svg>
          </div>
          <div className="home-card__body">
            <h2>My Tasks</h2>
            <p>Practice and evaluate your individual critical tasks. 3D simulation with GO/NO-GO scoring.</p>
          </div>
          <span className="home-card__arrow">→</span>
        </Link>

        <Link to="/app/records" className="home-card">
          <div className="home-card__icon">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
              <line x1="18" y1="20" x2="18" y2="10"/>
              <line x1="12" y1="20" x2="12" y2="4"/>
              <line x1="6" y1="20" x2="6" y2="14"/>
              <polyline points="2 20 22 20"/>
            </svg>
          </div>
          <div className="home-card__body">
            <h2>Training Records</h2>
            <p>View your GO/NO-GO history, evaluation scores, and sustainment due dates.</p>
          </div>
          <span className="home-card__arrow">→</span>
        </Link>
      </div>

      <div className="home-disclaimer">
        <strong>Training aid only.</strong> Real care follows current guidelines and unit SOPs.
        ICT content is verified against doctrine before release.
      </div>
    </div>
  );
}
