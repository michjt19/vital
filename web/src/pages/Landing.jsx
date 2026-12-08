import { Link } from 'react-router-dom';
import NavPublic from '../components/NavPublic';
import '../styles/landing.css';

const PILLARS = [
  {
    facet: 'Practice',
    title: 'A casualty in your browser.',
    body: 'A real-time 3D casualty model responds to hands-on actions — tourniquets, IO, chest decompression. Every step is scored against the task standard.',
  },
  {
    facet: 'Doctrine',
    title: 'Mapped to task numbers.',
    body: 'Each simulation corresponds to an Individual Critical Task. Instructional mode walks the steps; evaluation mode scores GO or NO-GO against the standard.',
  },
  {
    facet: 'Record',
    title: 'A training log, kept.',
    body: 'Every attempt is logged. Sustainment windows are tracked. Readiness is one page — portable between units, not stuck in a binder.',
  },
];

const CATALOG = [
  { mos: 'ALL', title: 'Apply a tourniquet to an extremity',           num: '081-COM-1005', status: 'live',    last: 'Sep 2026' },
  { mos: '68W', title: 'Insert an intraosseous device',                num: '081-833-0263', status: 'live',    last: 'Sep 2026' },
  { mos: '68W', title: 'Perform needle chest decompression',           num: '081-833-0019', status: 'live',    last: 'Oct 2026' },
  { mos: 'ALL', title: 'Apply a pressure dressing',                    num: '081-COM-1001', status: 'planned', last: '—' },
  { mos: '68W', title: 'Insert a nasopharyngeal airway',               num: '081-833-0018', status: 'planned', last: '—' },
  { mos: '68W', title: 'Initiate a saline lock',                       num: '081-833-0033', status: 'planned', last: '—' },
];

export default function Landing() {
  return (
    <>
      <NavPublic />

      {/* ── Hero: real task exhibit as the memorable moment ──── */}
      <section className="hero">
        <div className="hero__wrap">
          <div className="hero__copy">
            <div className="hero__eyebrow">Army ICT training · v2.4</div>
            <h1 className="hero__title">
              Critical skills, <em>practiced&nbsp;cold.</em>
            </h1>
            <p className="hero__lede">
              VITAL is a browser-based simulator for the Army&rsquo;s
              Individual Critical Task list. Practice to standard, get scored,
              and keep a record that moves with you.
            </p>
            <div className="hero__ctas">
              <Link to="/register" className="btn-primary">Create account</Link>
              <a href="#catalog" className="btn-link">See the catalog</a>
            </div>
          </div>

          <aside className="hero__exhibit" aria-label="Example task">
            <div className="exhibit__row">
              <span className="exhibit__tasknum">081-833-0019</span>
              <span className="chip chip--none" style={{ background: 'var(--surface-inset)', color: 'var(--ink)' }}>68W</span>
              <span className="chip chip--live">Live</span>
            </div>
            <h2 className="exhibit__title">
              Perform needle chest decompression.
            </h2>
            <div className="exhibit__meta">
              <span>Tactical Field Care</span>
              <span className="exhibit__meta-sep">·</span>
              <span>12 performance steps</span>
              <span className="exhibit__meta-sep">·</span>
              <span>~6&nbsp;min</span>
            </div>
            <div className="exhibit__footer">
              <span className="exhibit__modes">Instructional · Evaluation</span>
              <Link to="/register" className="exhibit__launch">
                Launch task
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/>
                </svg>
              </Link>
            </div>
          </aside>
        </div>
      </section>

      {/* ── What you get ─────────────────────────────────────── */}
      <section className="section section--inset" id="what">
        <div className="section__inner">
          <p className="section__kicker">What VITAL is</p>
          <h2 className="section__title">
            Skills that save lives, kept current.
          </h2>
          <p className="section__intro">
            Procedural proficiency decays between training cycles. VITAL closes
            the gap with simulation that runs wherever the soldier is — laptop,
            tablet, or phone.
          </p>
          <div className="pillars">
            {PILLARS.map(p => (
              <article className="pillar" key={p.title}>
                <p className="pillar__facet">{p.facet}</p>
                <h3 className="pillar__title">{p.title}</h3>
                <p className="pillar__body">{p.body}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* ── Catalog ──────────────────────────────────────────── */}
      <section className="section" id="catalog">
        <div className="section__inner">
          <div className="catalog-head">
            <div>
              <p className="section__kicker">Task catalog</p>
              <h2 className="section__title">Three playable today. More each cycle.</h2>
              <p className="catalog-head__lede">
                Every task is verified against current doctrine before release.
                Everything in development is marked clearly and dated.
              </p>
            </div>
          </div>

          <table className="task-table">
            <thead>
              <tr>
                <th style={{ width: '64px' }}>MOS</th>
                <th>Task</th>
                <th style={{ width: '140px' }}>Task&nbsp;№</th>
                <th style={{ width: '120px' }}>Status</th>
                <th style={{ width: '120px' }}>Last update</th>
              </tr>
            </thead>
            <tbody>
              {CATALOG.map(t => (
                <tr key={t.num}>
                  <td><span className="task-table__mos">{t.mos}</span></td>
                  <td><span className="task-table__title">{t.title}</span></td>
                  <td><span className="task-table__num">{t.num}</span></td>
                  <td>
                    <span className={`chip ${t.status === 'live' ? 'chip--live' : 'chip--planned'}`}>
                      {t.status === 'live' ? 'Live' : 'In development'}
                    </span>
                  </td>
                  <td><span className="task-table__num">{t.last}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* ── CTA panel ────────────────────────────────────────── */}
      <section className="cta-panel">
        <div className="cta-panel__inner">
          <div className="cta-panel__card">
            <div>
              <h2 className="cta-panel__title">Free for Army personnel.</h2>
              <p className="cta-panel__body">
                Create an account in under a minute. No unit approval required.
                Your training record is yours — it moves with you between units.
              </p>
            </div>
            <Link to="/register" className="btn-cta-light">
              Create account
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/>
              </svg>
            </Link>
          </div>
        </div>
      </section>

      {/* ── Footer ───────────────────────────────────────────── */}
      <footer className="landing-footer">
        <div className="landing-footer__inner">
          <div className="landing-footer__brand">
            <div className="wordmark">VITAL</div>
            <p>Virtual Individual Task Assessment &amp; Learning. A proof of concept for the Defense Health Agency Innovation Fellowship.</p>
          </div>

          <p className="landing-footer__disclaimer">
            <strong>Training aid only.</strong> Real care follows current clinical
            guidelines and unit SOPs. Task content is verified against doctrine
            before release.
          </p>

          <div className="landing-footer__meta">
            <div>v2.4 · updated {new Date().toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}</div>
            <div>Army use only</div>
          </div>
        </div>
        <div className="landing-footer__rule">
          <span>© {new Date().getFullYear()} VITAL</span>
          <span>DHA Innovation Fellowship</span>
        </div>
      </footer>
    </>
  );
}
