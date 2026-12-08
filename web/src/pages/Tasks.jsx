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

  const liveCount = tasks.filter(t => t.pkg).length;

  return (
    <div className="tasks-page">
      <header className="page-head">
        <div>
          <p className="page-head__kicker">Catalog</p>
          <h1>Tasks</h1>
          {profile?.mos && (
            <p className="page-head__sub">
              Tasks required of MOS {profile.mos} and all soldiers.
            </p>
          )}
        </div>
        <div className="page-head__meta">
          <div>{tasks.length} total</div>
          <div>{liveCount} playable</div>
        </div>
      </header>

      <div className="tasks-grid" role="table">
        <div className="tasks-grid__thead" role="row">
          <span>MOS</span>
          <span>Task</span>
          <span>Task&nbsp;№</span>
          <span>Status</span>
          <span>Action</span>
        </div>
        {tasks.map(task => {
          const status = task.pkg ? 'not-started' : 'planned';
          const num = task.number || task.id || '—';
          return (
            <div className="task-card" key={task.title} role="row">
              <span className="task-card__mos">{task.mosCode}</span>
              <span className="task-card__title">{task.title}</span>
              <span className="task-card__num">{num}</span>
              <span>
                <span className={`chip ${task.pkg ? 'chip--live' : 'chip--planned'}`}>
                  {task.pkg ? 'Live' : 'In development'}
                </span>
              </span>
              <div className="task-card__footer">
                <button
                  className={`btn-launch ${task.pkg ? 'btn-launch--active' : 'btn-launch--disabled'}`}
                  disabled={!task.pkg}
                  title={task.pkg ? 'Launch simulation' : 'Coming soon'}
                  onClick={task.pkg ? () => setActivePkg(task.pkg) : undefined}
                >
                  {task.pkg ? 'Launch' : 'Soon'}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
