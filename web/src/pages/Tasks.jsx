import { useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { MOS } from '../data/catalog';
import SimOverlay from '../components/SimOverlay';

function getTasksForProfile(profile) {
  if (!profile?.mos) return [];
  const groups = MOS.filter(m => m.code === 'ALL' || m.code === profile.mos);
  const seen = new Set();
  const tasks = [];
  groups.forEach(g => {
    g.items.forEach(item => {
      if (!seen.has(item.title)) {
        seen.add(item.title);
        tasks.push({ ...item, mosCode: g.code });
      }
    });
  });
  return tasks;
}

export default function Tasks() {
  const { profile } = useOutletContext();
  const [activePkg, setActivePkg] = useState(null);
  const tasks = getTasksForProfile(profile);

  if (activePkg) {
    return <SimOverlay pkgId={activePkg} onClose={() => setActivePkg(null)} />;
  }

  return (
    <div className="tasks-page">
      <header className="tasks-page__header">
        <p className="tasks-page__kicker">Catalog</p>
        <div>
          <h1>My tasks</h1>
          {profile?.mos && (
            <p className="tasks-page__subtitle">
              Showing tasks for <strong>MOS {profile.mos}</strong> and tasks required of all soldiers.
            </p>
          )}
        </div>
      </header>

      <div className="tasks-grid">
        {tasks.map(task => {
          const status = task.pkg ? 'not-started' : 'planned';
          return (
            <div className={`task-card task-card--${status}`} key={task.title}>
              <span className="task-card__mos">{task.mosCode}</span>
              <span className="task-card__title">{task.title}</span>
              <span className={`st st-${status}`}>
                {status === 'not-started' ? 'Not started' : 'In development'}
              </span>
              <button
                className={`btn-launch ${task.pkg ? 'btn-launch--active' : 'btn-launch--disabled'}`}
                disabled={!task.pkg}
                title={task.pkg ? 'Launch simulation' : 'Coming soon'}
                onClick={task.pkg ? () => setActivePkg(task.pkg) : undefined}
              >
                {task.pkg ? 'Launch' : 'Coming soon'}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
