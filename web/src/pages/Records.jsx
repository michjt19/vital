export default function Records() {
  return (
    <div className="records-page">
      <header className="tasks-page__header">
        <p className="tasks-page__kicker">Record of training</p>
        <div>
          <h1>Training records</h1>
          <p className="tasks-page__subtitle">
            Your attempts, scores, and sustainment windows. The record is yours — it moves with you between units.
          </p>
        </div>
      </header>
      <div className="records-empty">
        <h2>Nothing recorded yet.</h2>
        <p>Complete a task simulation to see your training history here. Attempts, GO/NO-GO outcomes, and sustainment due dates will populate as you train.</p>
      </div>
    </div>
  );
}
