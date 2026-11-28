import { h, icon, $, $$, clear, modal, toast, loading, empty } from './ui.js';
import * as store from './store.js';
import { S, subscribe, currentStreak, levelInfo, setSetting } from './store.js';
import { loadData, D, WATERMARK } from './data.js';
import { initTutor, clearContext } from './tutor.js';
import * as dashboard from './views/dashboard.js';
import * as vocab from './views/vocab.js';
import * as practice from './views/practice.js';
import * as progress from './views/progress.js';
import * as about from './views/about.js';


const ROUTES = {
  '': { view: dashboard, nav: 'home' },
  vocab: { view: vocab, nav: 'vocab' },
  practice: { view: practice, nav: 'practice' },
  progress: { view: progress, nav: 'progress' },
  about: { view: about, nav: 'about' },
};
const NAV = [
  ['home', '#/', 'Home', 'home'], ['vocab', '#/vocab', 'Vocabulary', 'book'], ['practice', '#/practice', 'Practice', 'target'],
  ['progress', '#/progress', 'Progress', 'chart'], ['about', '#/about', 'About', 'info'],
];

// ---------- theme ----------
export function applyTheme() {
  let t = S.settings.theme;
  if (t === 'system') t = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  document.documentElement.setAttribute('data-theme', t);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', t === 'dark' ? '#0d1017' : '#3a56d4');
}
matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', () => S.settings.theme === 'system' && applyTheme());

// ---------- shell ----------
let viewEl, cleanup = null, chips = {};

function buildShell() {
  const brand = () => h('a', { class: 'brand', href: '#/' }, h('span', { class: 'brand-mark' }, icon('book', 19)), 'Lexora');
  const navLinks = (cls) => NAV.map(([id, href, label, ic]) => h('a', { href, 'data-nav': id, class: cls === 'bottom' ? '' : '' , 'aria-label': label }, icon(ic, cls === 'bottom' ? 22 : 19), cls === 'bottom' ? h('span', null, label) : label));
  const lvlBar = h('i'); const lvlText = h('div', { class: 'small' }), lvlName = h('b');
  chips = { lvlBar, lvlText, lvlName };
  const sidebar = h('aside', { class: 'sidebar' }, brand(), h('nav', { class: 'nav', 'aria-label': 'Main' }, navLinks('side')),
    h('div', { class: 'side-foot' },
      h('div', { class: 'mini-level' }, h('div', { class: 'row between xs muted', style: { marginBottom: '8px' } }, lvlName, lvlText), h('div', { class: 'bar' }, lvlBar)),
      h('div', { class: 'xs wm', style: { padding: '0 6px', lineHeight: 1.4 } }, WATERMARK)));
  const streakChip = h('span', { class: 'chip-stat', title: 'Daily learning streak' }, icon('flame', 16), h('span', { id: 'chipStreak' }, '0'));
  const xpChip = h('span', { class: 'chip-stat', title: 'Total XP' }, icon('zap', 16), h('span', { id: 'chipXp' }, '0'), h('span', { class: 'hide-sm muted' }, 'XP'));
  const themeBtn = h('button', { class: 'icon-btn', type: 'button', id: 'themeBtn', 'aria-label': 'Toggle dark mode', onclick: toggleTheme });
  const setBtn = h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Settings', onclick: openSettings }, icon('settings', 19));
  const top = h('header', { class: 'topbar' }, brand(), h('div', { class: 'spacer' }), streakChip, xpChip, themeBtn, setBtn);
  viewEl = h('main', { id: 'view', tabindex: '-1' });
  const footer = h('footer', { class: 'site-footer' }, h('div', { class: 'wm', style: { fontSize: '14px' } }, WATERMARK), h('div', { style: { marginTop: '4px' } }, 'Lexora · ECL English practice · built from your uploaded PDFs'));
  const bottom = h('nav', { class: 'bottom-nav', 'aria-label': 'Main' }, navLinks('bottom'));
  const app = document.getElementById('app');
  clear(app);
  app.append(h('div', { class: 'shell' }, sidebar, h('div', { class: 'main-wrap' }, top, viewEl, footer)), bottom);
  paintChrome();
}

function paintChrome() {
  const l = levelInfo();
  $('#chipStreak') && ($('#chipStreak').textContent = currentStreak());
  $('#chipXp') && ($('#chipXp').textContent = S.xp.toLocaleString());
  if (chips.lvlBar) { chips.lvlBar.style.width = Math.round((l.into / l.span) * 100) + '%'; chips.lvlName.textContent = `Level ${l.level} · ${l.name}`; chips.lvlText.textContent = `${l.into}/${l.span} XP`; }
  const tb = $('#themeBtn');
  if (tb) { clear(tb); tb.append(icon(document.documentElement.dataset.theme === 'dark' ? 'sun' : 'moon', 19)); }
}

function toggleTheme() {
  setSetting('theme', document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
  applyTheme(); paintChrome();
}

// ---------- router ----------
function parseHash() {
  const raw = location.hash.replace(/^#\/?/, '');
  const [pathPart, q = ''] = raw.split('?');
  const [root = '', ...rest] = pathPart.split('/').filter(Boolean).length ? pathPart.split('/').filter(Boolean) : [''];
  return { root, sub: rest[0] || '', query: Object.fromEntries(new URLSearchParams(q)) };
}

async function route() {
  if (typeof cleanup === 'function') { try { cleanup(); } catch (e) { console.error(e); } }
  cleanup = null;
  const { root, sub, query } = parseHash();
  const r = ROUTES[root] || ROUTES[''];
  $$('[data-nav]').forEach((a) => a.classList.toggle('active', a.dataset.nav === r.nav));
  clearContext();
  clear(viewEl);
  viewEl.classList.remove('view-enter'); void viewEl.offsetWidth; viewEl.classList.add('view-enter');
  try {
    cleanup = (await r.view.mount(viewEl, { sub, query })) || null;
  } catch (e) {
    console.error(e);
    viewEl.append(empty({ icon: 'alert', title: 'Something went wrong', text: 'This page could not be displayed. ' + (e.message || ''), action: h('a', { class: 'btn primary', href: '#/' }, 'Back to home') }));
  }
  window.scrollTo({ top: 0 });
  viewEl.focus({ preventScroll: true });
}

// ---------- settings ----------
export function openSettings() {
  const name = h('input', { class: 'input', value: S.profile.name, maxlength: '40', placeholder: 'Your name' });
  const num = (key, min, max) => h('input', { class: 'input', type: 'number', min, max, value: S.settings[key], onchange: (e) => setSetting(key, Math.max(min, Math.min(max, +e.target.value || min))) });
  const sel = (key, opts, after) => h('select', { class: 'select', onchange: (e) => { setSetting(key, e.target.value); after?.(); } }, opts.map(([v, l]) => h('option', { value: v, selected: S.settings[key] === v }, l)));
  const chk = (key, label) => h('label', { class: 'row', style: { cursor: 'pointer' } }, h('input', { type: 'checkbox', checked: !!S.settings[key], style: { width: '18px', height: '18px' }, onchange: (e) => setSetting(key, e.target.checked) }), label);
  const status = h('span', { class: 'small muted' });
  const paintSync = () => { status.textContent = { synced: '✓ Saved to the server', syncing: 'Saving…', offline: 'Server unreachable — saved on this device only', local: 'Saved on this device' }[store.sync.status]; };
  paintSync();
  const unsub = subscribe((_, k) => k === 'sync' && paintSync());
  const code = h('input', { class: 'input', readonly: true, value: S.profile.id, onfocus: (e) => e.target.select() });
  const link = h('input', { class: 'input', placeholder: 'Paste a code from another device' });
  const file = h('input', { type: 'file', accept: 'application/json', class: 'hide', onchange: async (e) => {
    const f = e.target.files[0]; if (!f) return;
    try { store.importJSON(await f.text()); toast({ title: 'Progress imported', icon: 'check', kind: 'ok' }); applyTheme(); route(); } catch (err) { toast({ title: 'Import failed', text: err.message, icon: 'alert', kind: 'bad' }); }
  } });
  const body = h('div', { class: 'stack' },
    h('div', { class: 'field' }, h('label', null, 'Your name'), name),
    h('div', { class: 'grid g2' },
      h('div', { class: 'field' }, h('label', null, 'Theme'), sel('theme', [['system', 'Match device'], ['light', 'Light'], ['dark', 'Dark']], () => { applyTheme(); paintChrome(); })),
      h('div', { class: 'field' }, h('label', null, 'Daily question goal'), num('dailyGoal', 1, 200)),
      h('div', { class: 'field' }, h('label', null, 'Daily flashcard goal'), num('vocabGoal', 1, 200)),
      h('div', { class: 'field' }, h('label', null, 'Tutor level'), sel('level', [['beginner', 'Beginner'], ['intermediate', 'Intermediate'], ['advanced', 'Advanced']]))),
    h('div', { class: 'col' }, chk('showArabic', 'Show Arabic explanations and translations'), chk('includeFlagged', 'Include questions flagged for review in practice')),
    h('div', { class: 'card flat' }, h('div', { class: 'row between' }, h('strong', null, 'Progress backup'), status),
      h('p', { class: 'small muted', style: { margin: '6px 0 10px' } }, 'Your progress is saved on this device and mirrored to the server. Use this code to continue on another phone or computer.'),
      h('div', { class: 'row' }, code, h('button', { class: 'btn', type: 'button', onclick: () => { navigator.clipboard?.writeText(S.profile.id); toast({ title: 'Code copied', icon: 'copy', kind: 'ok' }); } }, icon('copy', 16))),
      h('div', { class: 'row', style: { marginTop: '10px' } }, link, h('button', { class: 'btn', type: 'button', onclick: async () => {
        if (!link.value.trim()) return;
        try { await store.linkProfile(link.value); toast({ title: 'Progress loaded', icon: 'check', kind: 'ok' }); applyTheme(); paintChrome(); route(); } catch (e) { toast({ title: 'Could not link', text: e.message, icon: 'alert', kind: 'bad' }); }
      } }, 'Load')),
      h('div', { class: 'row wrap', style: { marginTop: '12px' } },
        h('button', { class: 'btn sm', type: 'button', onclick: () => { const a = h('a', { href: URL.createObjectURL(new Blob([store.exportJSON()], { type: 'application/json' })), download: 'lexora-progress.json' }); document.body.append(a); a.click(); a.remove(); } }, icon('download', 15), 'Export'),
        h('button', { class: 'btn sm', type: 'button', onclick: () => file.click() }, icon('upload', 15), 'Import'), file,
        h('button', { class: 'btn sm danger-ghost', type: 'button', onclick: () => { if (confirm('Erase ALL progress on this device? This cannot be undone.')) { store.resetAll(); toast({ title: 'Progress reset', icon: 'trash' }); route(); paintChrome(); } } }, icon('trash', 15), 'Reset'))));
  modal({ title: 'Settings', body, wide: true, onClose: () => { unsub(); if (name.value.trim() !== S.profile.name) store.setName(name.value || ''); route(); }, actions: [{ label: 'Done', cls: 'primary' }] });
}

function onboarding() {
  const name = h('input', { class: 'input', placeholder: 'e.g. Ahmed', maxlength: '40', autocomplete: 'given-name' });
  const finish = (close) => { store.setName(name.value || ''); close(); route(); };
  modal({
    title: 'Welcome to Lexora 👋',
    body: h('div', { class: 'stack' }, h('p', { class: 'muted' }, 'Practice ECL vocabulary, phrasal verbs and grammar with detailed explanations, timers and an AI tutor. No sign-up needed — your progress is saved automatically.'),
      h('div', { class: 'field' }, h('label', null, 'What should we call you? (optional)'), name)),
    actions: [{ label: 'Skip', onClick: () => { store.setName(''); } }, { label: 'Start learning', cls: 'primary', onClick: finish }],
    onClose: () => { if (!S.profile.onboarded) store.setName(name.value || ''); },
  });
}

// ---------- boot ----------
async function boot() {
  store.load();
  applyTheme();
  const app = document.getElementById('app');
  try { await loadData(); } catch (e) {
    clear(app);
    app.append(h('div', { class: 'loading', style: { minHeight: '100vh' } }, icon('alert', 32), h('h2', null, 'Could not load content'), h('p', { class: 'muted' }, e.message), h('button', { class: 'btn primary', onclick: () => location.reload() }, 'Try again')));
    return;
  }
  buildShell();
  subscribe(() => paintChrome());
  await initTutor();
  window.addEventListener('hashchange', route);
  await route();
  if (!S.profile.onboarded) onboarding();
  store.pullInitial().then(() => paintChrome());
  window.__lexora = { store, D };
}
boot();
