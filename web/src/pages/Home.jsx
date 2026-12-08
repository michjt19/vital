import { Link, useOutletContext } from 'react-router-dom';
import { useAuth } from '../AuthContext';

export default function Home() {
  const { profile } = useOutletContext();
  const { user } = useAuth();
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const name = profile ? `${profile.rank} ${profile.full_name}` : user?.email ?? '';
  const today = new Date().toLocaleDateString('en-US', {
    weekday: 'short', month: 'short', day: 'numeric',
  });

  return (
    <div className="home-page">
      <header className="home-greeting">
        <div>
          <p className="home-greeting__kicker">{greeting} · {today}</p>
          <h1 className="home-greeting__name">{name}</h1>
        </div>
        <div className="home-greeting__meta">
          {profile && <div>{profile.mos} · {profile.unit}</div>}
          <div>Status · Active</div>
        </div>
      </header>

      <section className="stats-strip" aria-label="Readiness summary">
        <div className="stat">
          <span className="stat__label">Tasks assigned</span>
          <span className="stat__value">—</span>
          <span className="stat__detail">Based on your MOS</span>
        </div>
        <div className="stat">
          <span className="stat__label">GO this cycle</span>
          <span className="stat__value stat__value--go">—</span>
          <span className="stat__detail">No evaluations yet</span>
        </div>
        <div className="stat">
          <span className="stat__label">Due for sustainment</span>
          <span className="stat__value stat__value--due">—</span>
          <span className="stat__detail">Next 30 days</span>
        </div>
        <div className="stat">
          <span className="stat__label">Last attempt</span>
          <span className="stat__value">—</span>
          <span className="stat__detail">Start a task to begin</span>
        </div>
      </section>

      <section className="resume-card" aria-label="Recommended next task">
        <div>
          <p className="resume-card__kicker">Recommended · Tactical Field Care</p>
          <p className="resume-card__tasknum">081-833-0019</p>
          <h2 className="resume-card__title">Perform needle chest decompression.</h2>
          <p className="resume-card__meta">
            12 performance steps · ~6 min · Instructional and evaluation modes available.
          </p>
        </div>
        <Link to="/app/tasks" className="resume-card__cta">
          Go to task
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/>
          </svg>
        </Link>
      </section>

      <section className="quick-links" aria-label="Sections">
        <Link to="/app/tasks" className="quick-link">
          <div className="quick-link__row">
            <span className="quick-link__title">All tasks</span>
            <span className="quick-link__count">Catalog</span>
          </div>
          <p className="quick-link__body">
            Practice and evaluate your Individual Critical Tasks. Each attempt is scored to standard.
          </p>
        </Link>
        <Link to="/app/records" className="quick-link">
          <div className="quick-link__row">
            <span className="quick-link__title">Training records</span>
            <span className="quick-link__count">History</span>
          </div>
          <p className="quick-link__body">
            GO/NO-GO history, evaluation scores, and sustainment windows. Portable between units.
          </p>
        </Link>
      </section>

      <p className="home-disclaimer">
        <strong>Training aid only.</strong> Real care follows current clinical
        guidelines and unit SOPs. Task content is verified against doctrine
        before release.
      </p>
    </div>
  );
}
