// Runs before the page draws, so it never flashes the wrong theme. The choice stays on this device.
(() => {
  const dark = matchMedia('(prefers-color-scheme: dark)');
  const read = () => { try { return localStorage.getItem('tracklifts-theme') || 'auto'; } catch { return 'auto'; } };
  const apply = () => { const t = read(); document.documentElement.dataset.theme = t === 'auto' ? (dark.matches ? 'dark' : 'light') : t; };
  window.theme = { get: read, set(t) { try { localStorage.setItem('tracklifts-theme', t); } catch { /* private mode */ } apply(); } };
  dark.addEventListener('change', apply); apply();
})();
