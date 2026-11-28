// Runs before first paint (kept external so the CSP can forbid inline scripts).
(function () {
  try {
    var s = JSON.parse(localStorage.getItem('lexora.v1') || '{}');
    var t = (s.settings && s.settings.theme) || 'system';
    if (t === 'system') t = window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', t);
  } catch (e) {}
})();
