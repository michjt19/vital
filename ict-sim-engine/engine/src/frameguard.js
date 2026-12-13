// frameguard.js — imported FIRST by main.js (SECURITY_AUDIT.md VITAL-08). The inline head script in template.html
// hides the page and sets window.__vitalFramed when the hosted https site is framed by another origin (meta CSP
// cannot set frame-ancestors and GitHub Pages cannot send X-Frame-Options). Here we replace the page with a link
// that opens VITAL in its own tab, then stop the bundle so nothing interactive is ever rendered inside the frame.
if (typeof window !== 'undefined' && window.__vitalFramed) {
  const main = document.createElement('main');
  main.style.cssText = 'font:16px system-ui,sans-serif;padding:24px;max-width:480px';
  const p = document.createElement('p');
  p.textContent = 'For your security, VITAL cannot be shown inside another website.';
  const a = document.createElement('a');
  a.href = location.href; a.target = '_top'; a.rel = 'noopener'; a.textContent = 'Open VITAL in its own tab';
  main.append(p, a);
  document.body.replaceChildren(main);
  document.documentElement.style.display = '';
  throw new Error('VITAL refused to render inside a cross-origin frame');
}
