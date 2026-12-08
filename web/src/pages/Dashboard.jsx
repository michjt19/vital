import { useState, useEffect } from 'react';
import { useAuth } from '../AuthContext';
import { supabase } from '../supabase';
import { MOS } from '../data/catalog';
import NavApp from '../components/NavApp';
import SimOverlay from '../components/SimOverlay';
import '../styles/dashboard.css';

function getTasksForProfile(profile) {
  if (!profile?.mos) return [];
  const groups = MOS.filter(m => m.code === 'ALL' || m.code === profile.mos);
  const seen = new Set();
  const tasks = [];
  groups.forEach(g => {
    g.items.forEach(item => {
      const key = item.title;
      if (!seen.has(key)) {
        seen.add(key);
        tasks.push({ ...item, mosCode: g.code });
      }
    });
  });
  return tasks;
}

function statusForTask(task) {
  return task.pkg ? 'not-started' : 'planned';
}

export default function Dashboard() {
  const { user } = useAuth();
  const [profile, setProfile] = useState(null);
  const [profileLoading, setProfileLoading] = useState(true);
  const [activePkg, setActivePkg] = useState(null);

  useEffect(() => {
    if (!user) return;
    supabase
      .from('profiles')
      .select('*')
      .eq('id', user.id)
      .single()
      .then(({ data, error }) => {
        if (!error) setProfile(data);
        setProfileLoading(false);
      });
  }, [user]);

  const tasks = getTasksForProfile(profile);
  const playableTasks = tasks.filter(t => t.pkg);

  const kpis = [
    { value: tasks.length || '—', label: 'Tasks Available' },
    { value: 0, label: 'Completed' },
    { value: '—', label: 'GO Rate' },
    { value: 0, label: 'Min. Trained' },
  ];

  if (profileLoading) {
    return (
      <div className="loading-screen">
        <span className="wordmark">VITAL</span>
      </div>
    );
  }

  if (activePkg) {
    return <SimOverlay pkgId={activePkg} onClose={() => setActivePkg(null)} />;
  }

  return (
    <div className="dashboard">
      <NavApp profile={profile} />

      <div className="dashboard__main">
        {/* Profile header */}
        <div className="profile-header">
          <div className="profile-header__info">
            <div className="profile-header__rank-name">
              {profile ? `${profile.rank} ${profile.full_name}` : user.email}
            </div>
            <div className="profile-header__meta">
              {profile?.mos && (
                <span className="profile-header__badge">
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                    <path d="M12 2l-8 4v5c0 5.25 3.4 10.14 8 11.08C16.6 21.14 20 16.25 20 11V6z"/>
                  </svg>
                  MOS {profile.mos}
                </span>
              )}
              {profile?.unit && (
                <span className="profile-header__badge">
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                    <path d="M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/>
                  </svg>
                  {profile.unit}
                </span>
              )}
            </div>
          </div>
          <div className="profile-header__shield" aria-hidden="true">
            <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
              <path d="M12 2l-8 4v5c0 5.25 3.4 10.14 8 11.08C16.6 21.14 20 16.25 20 11V6z"/>
              <polyline points="9 12 11 14 15 10"/>
            </svg>
          </div>
        </div>

        {/* KPI strip */}
        <div className="kpi-strip">
          {kpis.map(k => (
            <div className="kpi-tile" key={k.label}>
              <div className="kpi-tile__value">{k.value}</div>
              <div className="kpi-tile__label">{k.label}</div>
            </div>
          ))}
        </div>

        {/* Task catalog */}
        <div className="catalog-section">
          <div className="catalog-section__header">
            <h2 className="catalog-section__title">My Tasks</h2>
            {profile?.mos && (
              <span className="catalog-section__mos">
                Showing tasks for <strong>MOS {profile.mos}</strong> + All Soldiers
              </span>
            )}
          </div>

          <div className="tasks-grid">
            {tasks.map(task => {
              const status = statusForTask(task);
              return (
                <div className={`task-card task-card--${status}`} key={task.title}>
                  <div className="task-card__header">
                    <span className="task-card__title">{task.title}</span>
                    <span className="task-card__mos">{task.mosCode}</span>
                  </div>
                  <div className="task-card__footer">
                    <span className={`st st-${status}`}>
                      {status === 'not-started' ? 'Not started' : 'In development'}
                    </span>
                    <button
                      className={`btn-launch ${task.pkg ? 'btn-launch--active' : 'btn-launch--disabled'}`}
                      disabled={!task.pkg}
                      title={task.pkg ? 'Launch simulation' : 'Coming soon'}
                      onClick={task.pkg ? () => setActivePkg(task.pkg) : undefined}
                    >
                      {task.pkg ? 'Launch →' : 'Coming Soon'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <footer className="dashboard-footer">
        <strong>Training aid only.</strong> Real care follows current guidelines and unit SOPs.
        ICT content is verified against doctrine before release. For emergencies, follow your
        unit's standing operating procedures.
      </footer>
    </div>
  );
}
