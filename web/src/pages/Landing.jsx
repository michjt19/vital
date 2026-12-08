import { Link } from 'react-router-dom';
import NavPublic from '../components/NavPublic';
import '../styles/landing.css';

const FEATURES = [
  {
    title: '3D Simulation',
    desc: 'Practice procedural tasks on a realistic 3D casualty model — tourniquet, IO, needle decompression, and more. Immediate feedback on every action.',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 2L2 7l10 5 10-5-10-5z"/>
        <path d="M2 17l10 5 10-5"/>
        <path d="M2 12l10 5 10-5"/>
      </svg>
    ),
  },
  {
    title: 'Doctrine-Aligned',
    desc: 'Every task maps to an Army task number. Evaluation mode scores you against the standard. Instructional mode walks you through each step.',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
        <polyline points="9 12 11 14 15 10"/>
      </svg>
    ),
  },
  {
    title: 'Track Readiness',
    desc: 'Your training record follows you. Know your GO/NO-GO status and when sustainment is due — without paperwork or spreadsheets.',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
        <line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/>
        <line x1="6" y1="20" x2="6" y2="14"/>
        <polyline points="2 20 22 20"/>
      </svg>
    ),
  },
];

const PREVIEW_TASKS = [
  { title: 'Apply a limb tourniquet (two-handed windlass, TFC)', mos: 'ALL', status: 'available' },
  { title: 'Place an intraosseous device', mos: '68W', status: 'available' },
  { title: 'Perform needle chest decompression', mos: '68W', status: 'available' },
  { title: 'Apply a pressure dressing to an extremity', mos: 'ALL', status: 'coming-soon' },
  { title: 'Insert a nasopharyngeal airway', mos: '68W', status: 'coming-soon' },
];

export default function Landing() {
  return (
    <>
      <NavPublic />

      {/* ── Hero ── */}
      <section className="hero">
        <div className="hero__content">
          <span className="hero__eyebrow">DHA Innovation Fellowship</span>
          <h1 className="hero__title">
            Train Anywhere.<br /><em>Stay Ready.</em>
          </h1>
          <p className="hero__subtitle">
            VITAL brings Army Individual Critical Task training to any browser —
            no skills lab, no travel, no scheduling conflicts.
          </p>
          <div className="hero__ctas">
            <Link to="/register" className="btn-hero-primary">Get Access — Free</Link>
            <a href="#what" className="btn-hero-secondary">See How It Works ↓</a>
          </div>
        </div>
        <div className="hero__scroll-hint">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <polyline points="6 9 12 15 18 9"/>
          </svg>
        </div>
      </section>

      {/* ── What is VITAL ── */}
      <section className="section-what" id="what">
        <div className="section__inner">
          <p className="section__label">What is VITAL</p>
          <h2 className="section__title">Skills that save lives,<br />practiced on demand.</h2>
          <p className="section__subtitle">
            Soldiers lose procedural proficiency between training cycles. VITAL
            closes that gap with browser-based 3D simulation — available anywhere,
            on any device.
          </p>
          <div className="features-grid">
            {FEATURES.map(f => (
              <div className="feature-card" key={f.title}>
                <div className="feature-card__icon">{f.icon}</div>
                <h3>{f.title}</h3>
                <p>{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Task preview strip ── */}
      <section className="section-tasks">
        <div className="section__inner">
          <p className="section__label">Tasks available now</p>
          <h2 className="section__title">Start with what matters most.</h2>
          <p className="section__subtitle">
            Three fully playable TCCC tasks today. More added each cycle as content
            is verified against doctrine.
          </p>
          <div className="tasks-strip">
            {PREVIEW_TASKS.map(t => (
              <div className="task-preview-card" key={t.title}>
                <span className="task-preview-card__mos">{t.mos}</span>
                <h4>{t.title}</h4>
                <span className={`st ${t.status === 'available' ? 'st-not-started' : 'st-planned'}`}>
                  {t.status === 'available' ? 'Available' : 'Coming soon'}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── CTA banner ── */}
      <section className="section-cta">
        <div className="section__inner">
          <h2>Ready to train?</h2>
          <p>Create your free account — takes 30 seconds. No unit approval required.</p>
          <Link to="/register" className="btn-cta">Get Access</Link>
        </div>
      </section>

      {/* ── Footer ── */}
      <footer className="landing-footer">
        <div className="landing-footer__inner">
          <div className="landing-footer__brand">
            <span className="wordmark">VITAL</span>
            <p>Virtual Individual Task Assessment &amp; Learning — a proof of concept for the Defense Health Agency Innovation Fellowship Program.</p>
          </div>
          <div className="landing-footer__disclaimer">
            <strong>Training aid only.</strong> Real care follows current guidelines and unit SOPs. ICT content is verified against doctrine before release.
          </div>
        </div>
        <div className="landing-footer__inner">
          <p className="landing-footer__copy">© {new Date().getFullYear()} VITAL Platform. Army use only.</p>
        </div>
      </footer>
    </>
  );
}
