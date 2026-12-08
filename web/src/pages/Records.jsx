export default function Records() {
  return (
    <div className="records-page">
      <div className="tasks-page__header">
        <h1>Training Records</h1>
        <p className="tasks-page__subtitle">Your GO/NO-GO history and sustainment status</p>
      </div>
      <div className="records-empty">
        <div className="records-empty__icon" aria-hidden="true">
          <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.25">
            <line x1="18" y1="20" x2="18" y2="10"/>
            <line x1="12" y1="20" x2="12" y2="4"/>
            <line x1="6" y1="20" x2="6" y2="14"/>
            <polyline points="2 20 22 20"/>
          </svg>
        </div>
        <h2>No records yet</h2>
        <p>Complete a task simulation to see your training history here.</p>
      </div>
    </div>
  );
}
