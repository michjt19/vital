import { Link } from 'react-router-dom';
import NavPublic from '../components/NavPublic';
import '../styles/landing.css';

const FEATURES = [
  {
    facet: 'Practice',
    title: 'A casualty, in your browser.',
    body: 'A 3D casualty model responds to your hands — tourniquets, IO needles, chest decompression. Every action is scored against the task standard in real time.',
  },
  {
    facet: 'Doctrine',
    title: 'Mapped to task numbers.',
    body: 'Each simulation corresponds to an Army Individual Critical Task. Instructional mode walks the performance steps; evaluation mode scores GO or NO-GO.',
  },
  {
    facet: 'Record',
    title: 'A training log that moves with you.',
    body: 'Every attempt is logged. Sustainment windows are tracked. Your readiness status is one page, not a spreadsheet.',
  },
];

const PREVIEW_TASKS = [
  { title: 'Apply a tourniquet to an extremity', num: '081-COM-1005', mos: 'ALL',  status: 'available'   },
  { title: 'Insert an intraosseous device',       num: '081-833-0263', mos: '68W',  status: 'available'   },
  { title: 'Perform needle chest decompression',  num: '081-833-0019', mos: '68W',  status: 'available'   },
  { title: 'Apply a pressure dressing',           num: '081-COM-1001', mos: 'ALL',  status: 'coming-soon' },
  { title: 'Insert a nasopharyngeal airway',      num: '081-833-0018', mos: '68W',  status: 'coming-soon' },
];

export default function Landing() {
  return (
    <>
      <NavPublic />

      {/* ── Hero ───────────────────────────────────────────── */}
      <section className="hero">
        <div className="hero__grid">
          <div>
            <p className="hero__tasknum">Task 081-833-0019 · Needle chest decompression</p>
            <h1 className="hero__title">Train the hands.</h1>
            <p className="hero__title-trail">
              Eighty-seven individual critical tasks, kept current — practiced in a browser, scored to the standard.
            </p>

            <div className="hero__meta">
              <span>Version 2.4</span>
              <span>DHA Innovation Fellowship</span>
              <span>Army use only</span>
            </div>

            <p className="hero__lede">
              VITAL is a browser-based simulator for the Army&rsquo;s Individual
              Critical Task list. No skills lab, no scheduler, no travel — the
              task runs anywhere the soldier does.
            </p>

            <div className="hero__ctas">
              <Link to="/register" className="btn-primary-solid">Get access</Link>
              <a href="#what" className="hero__link-secondary">See how it works</a>
            </div>
          </div>
        </div>
      </section>

      {/* ── What is VITAL ──────────────────────────────────── */}
      <section className="section section--inset" id="what">
        <div className="section__inner">
          <div className="section__head">
            <p className="section__kicker">Overview</p>
            <div>
              <h2 className="section__title">Skills that save lives, kept current.</h2>
              <p className="section__intro">
                Procedural proficiency decays between training cycles. VITAL
                closes the gap with simulation that lives where the soldier is —
                on a laptop, in the chow hall, between rotations.
              </p>
            </div>
          </div>

          <div className="features">
            {FEATURES.map(f => (
              <article className="feature" key={f.title}>
                <p className="feature__num">{f.facet}</p>
                <h3 className="feature__title">{f.title}</h3>
                <p className="feature__body">{f.body}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* ── Task preview ───────────────────────────────────── */}
      <section className="section">
        <div className="section__inner">
          <div className="section__head">
            <p className="section__kicker">Task catalog</p>
            <div>
              <h2 className="section__title">Three fully playable tasks today. More every cycle.</h2>
              <p className="section__intro">
                Each task is verified against current doctrine before release.
                Everything else is marked clearly.
              </p>
            </div>
          </div>

          <div className="task-list">
            {PREVIEW_TASKS.map(t => (
              <div className="task-row" key={t.num}>
                <span className="task-row__mos">{t.mos}</span>
                <span className="task-row__title">{t.title}</span>
                <span className="task-row__num">{t.num}</span>
                <span className="task-row__status">
                  <span className={`st ${t.status === 'available' ? 'st-available' : 'st-planned'}`}>
                    {t.status === 'available' ? 'Available' : 'In development'}
                  </span>
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── CTA band ───────────────────────────────────────── */}
      <section className="section-cta">
        <div className="section-cta__inner">
          <p className="section-cta__kicker">Get access</p>
          <div>
            <h2 className="section-cta__title">Free for Army personnel. No unit approval required.</h2>
            <p className="section-cta__body">
              Create an account in under a minute. Training records are yours;
              they move with you between units.
            </p>
            <div className="section-cta__action">
              <Link to="/register" className="btn-cta-on-dark">Create account</Link>
            </div>
          </div>
        </div>
      </section>

      {/* ── Footer ─────────────────────────────────────────── */}
      <footer className="landing-footer">
        <div className="landing-footer__inner">
          <div>
            <div className="landing-footer__wordmark">VITAL</div>
            <p className="landing-footer__brand-note">
              Virtual Individual Task Assessment &amp; Learning. A proof of
              concept built for the Defense Health Agency Innovation Fellowship.
            </p>
          </div>

          <p className="landing-footer__disclaimer">
            <strong>Training aid only.</strong> Real care follows current clinical
            guidelines and unit SOPs. Task content is verified against doctrine
            before release.
          </p>

          <div className="landing-footer__meta">
            <div>Version 2.4</div>
            <div>Updated {new Date().toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}</div>
            <div>Army use only</div>
          </div>
        </div>
        <div className="landing-footer__rule">
          © {new Date().getFullYear()} VITAL Platform
        </div>
      </footer>
    </>
  );
}
