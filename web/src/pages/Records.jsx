import { Link } from 'react-router-dom';

export default function Records() {
  return (
    <div className="records-page">
      <header className="page-head">
        <div>
          <p className="page-head__kicker">History</p>
          <h1>Training records</h1>
          <p className="page-head__sub">
            GO/NO-GO history, evaluation scores, and sustainment windows. Records
            are tied to your account — they move with you between units.
          </p>
        </div>
        <div className="page-head__meta">
          <div>0 attempts</div>
          <div>No pending sustainment</div>
        </div>
      </header>

      <div className="records-empty">
        <h2>Nothing recorded yet.</h2>
        <p>
          Complete a task simulation to see your training history here. Attempts,
          GO or NO-GO outcomes, and sustainment due dates will populate as you train.
        </p>
        <Link to="/app/tasks" className="records-empty__hint">
          Go to tasks
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/>
          </svg>
        </Link>
      </div>
    </div>
  );
}
