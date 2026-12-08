import { useEffect } from 'react';

export default function SimOverlay({ pkgId, onClose }) {
  // Lock body scroll while overlay is open
  useEffect(() => {
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = ''; };
  }, []);

  // Close on Escape
  useEffect(() => {
    const handler = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [onClose]);

  const simUrl = `${import.meta.env.BASE_URL}sim/index.html#ict-${pkgId}`;

  return (
    <div className="sim-overlay" role="dialog" aria-modal="true" aria-label="VITAL Simulation">
      <div className="sim-overlay__bar">
        <span className="sim-overlay__title">VITAL Simulation</span>
        <button className="sim-overlay__back" onClick={onClose}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
            <polyline points="15 18 9 12 15 6"/>
          </svg>
          Back to Dashboard
        </button>
      </div>
      <iframe
        className="sim-overlay__frame"
        src={simUrl}
        title="VITAL Simulation Engine"
        allow="fullscreen"
      />
    </div>
  );
}
