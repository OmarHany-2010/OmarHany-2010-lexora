// Persistent student state: progress, XP, streaks, badges. localStorage is the source of truth on the
// device; the backend mirrors it (keyed by an anonymous profile id) so progress survives a cleared browser.
import { D } from './data.js';

const KEY = 'lexora.v1';
const DAY = 86400000;

const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : 'p-' + Math.random().toString(16).slice(2) + Date.now().toString(16) + Math.random().toString(16).slice(2));

const fresh = () => ({
  v: 1, updatedAt: 0,
  profile: { id: uuid(), name: '', created: Date.now(), onboarded: false },
  settings: { theme: 'system', level: 'intermediate', tutorLang: 'en', showArabic: true, dailyGoal: 10, vocabGoal: 10, includeFlagged: true },
  xp: 0, days: {}, attempts: [], qstats: {}, vocab: {}, badges: {}, sessions: [], activity: [],
  streak: { current: 0, best: 0, last: '' },
  counters: { fixed: 0, flash: 0, tutor: 0, fastRun: 0, perfect: 0, goalDays: 0 },
});

export let S = fresh();
const subs = new Set();
export const subscribe = (fn) => { subs.add(fn); return () => subs.delete(fn); };
const notify = () => subs.forEach((f) => { try { f(S); } catch (e) { console.error(e); } });

function merge(base, extra) {
  const out = { ...base, ...extra };
  for (const k of ['profile', 'settings', 'streak', 'counters']) out[k] = { ...base[k], ...(extra[k] || {}) };
  return out;
}

export function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) S = merge(fresh(), JSON.parse(raw));
  } catch (e) { console.warn('Could not read saved progress', e); }
  return S;
}

let saveTimer = null;
function persistLocal() {
  try { localStorage.setItem(KEY, JSON.stringify(S)); return true; } catch { return false; }
}

export const sync = { status: 'local', lastAt: 0 };
let pushTimer = null;
function setSync(status) { sync.status = status; if (status === 'synced') sync.lastAt = Date.now(); subs.forEach((f) => f(S, 'sync')); }

export function save({ silent = false } = {}) {
  S.updatedAt = Date.now();
  clearTimeout(saveTimer);
  saveTimer = setTimeout(persistLocal, 150);
  persistLocal();
  schedulePush();
  if (!silent) notify();
}

function schedulePush() {
  clearTimeout(pushTimer);
  pushTimer = setTimeout(pushNow, 2500);
}
export async function pushNow() {
  try {
    setSync('syncing');
    const r = await fetch('/api/progress/' + S.profile.id, { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(S) });
    setSync(r.ok ? 'synced' : 'offline');
  } catch { setSync('offline'); }
}
export async function pullInitial() {
  try {
    const r = await fetch('/api/progress/' + S.profile.id, { cache: 'no-store' });
    if (r.status === 204 || r.status === 404) { await pushNow(); return; }
    if (!r.ok) { setSync('offline'); return; }
    const remote = await r.json();
    if (remote.updatedAt > S.updatedAt) { S = merge(fresh(), remote); persistLocal(); notify(); }
    setSync('synced');
  } catch { setSync('offline'); }
}
// Use progress from another device via its profile code.
export async function linkProfile(code) {
  const r = await fetch('/api/progress/' + encodeURIComponent(code.trim()), { cache: 'no-store' });
  if (r.status === 204 || r.status === 404) throw new Error('No progress found for that code.');
  if (!r.ok) throw new Error('Could not reach the server.');
  S = merge(fresh(), await r.json());
  S.profile.id = code.trim();
  persistLocal(); notify(); setSync('synced');
}
window.addEventListener('beforeunload', () => { try { persistLocal(); } catch { /* ignore */ } });

// ---------- dates / streak ----------
export const dayKey = (ts = Date.now()) => { const d = new Date(ts); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
export const todayStats = () => S.days[dayKey()] || { q: 0, correct: 0, vocab: 0, xp: 0, ms: 0 };
export function currentStreak() {
  const { last, current } = S.streak;
  if (!last) return 0;
  if (last === dayKey() || last === dayKey(Date.now() - DAY)) return current;
  return 0;
}
function markActive() {
  const t = dayKey();
  if (S.streak.last === t) return;
  S.streak.current = S.streak.last === dayKey(Date.now() - DAY) ? S.streak.current + 1 : 1;
  S.streak.best = Math.max(S.streak.best, S.streak.current);
  S.streak.last = t;
}
function day() { const k = dayKey(); return (S.days[k] ||= { q: 0, correct: 0, vocab: 0, xp: 0, ms: 0 }); }

// ---------- levels ----------
const LEVEL_NAMES = ['Newcomer', 'Learner', 'Explorer', 'Practitioner', 'Scholar', 'Adept', 'Expert', 'Master', 'Sage', 'Luminary'];
export function levelInfo(xp = S.xp) {
  const level = Math.floor((1 + Math.sqrt(1 + (8 * xp) / 100)) / 2);
  const base = 50 * level * (level - 1), next = 50 * (level + 1) * level;
  return { level, name: LEVEL_NAMES[Math.min(level - 1, LEVEL_NAMES.length - 1)], base, next, into: xp - base, span: next - base };
}

// ---------- badges ----------
const cnt = () => ({
  solved: Object.values(S.qstats).reduce((a, s) => a + s.seen, 0),
  correctTotal: Object.values(S.qstats).reduce((a, s) => a + s.correct, 0),
});
const correctWhere = (fn) => S.attempts.filter((a) => a.correct && fn(a)).length;
const masteredCount = () => Object.values(S.vocab).filter((v) => v.box >= 4).length;
export const BADGES = [
  { id: 'first', name: 'First Steps', desc: 'Answer your first question', icon: 'rocket', prog: () => [cnt().solved, 1] },
  { id: 'ten', name: 'First 10 Questions', desc: 'Answer 10 questions', icon: 'target', prog: () => [cnt().solved, 10] },
  { id: 'hundred', name: 'Century', desc: 'Answer 100 questions', icon: 'trophy', prog: () => [cnt().solved, 100] },
  { id: 'vocab25', name: 'Vocabulary Master', desc: 'Master 25 words (reviewed on 4+ separate boxes)', icon: 'book', prog: () => [masteredCount(), 25] },
  { id: 'flash100', name: 'Flashcard Fan', desc: 'Review 100 flashcards', icon: 'layers', prog: () => [S.counters.flash, 100] },
  { id: 'perfect', name: 'Perfect Score', desc: 'Finish a session of 5+ questions with 100%', icon: 'star', prog: () => [S.counters.perfect, 1] },
  { id: 'streak3', name: '3-Day Streak', desc: 'Learn 3 days in a row', icon: 'flame', prog: () => [S.streak.best, 3] },
  { id: 'streak7', name: '7-Day Streak', desc: 'Learn 7 days in a row', icon: 'flame', prog: () => [S.streak.best, 7] },
  { id: 'streak30', name: '30-Day Streak', desc: 'Learn 30 days in a row', icon: 'flame', prog: () => [S.streak.best, 30] },
  { id: 'comeback', name: 'Comeback Champion', desc: 'Correctly redo 5 questions you got wrong before', icon: 'refresh', prog: () => [S.counters.fixed, 5] },
  { id: 'hard10', name: 'Hard Question Solver', desc: 'Answer 10 hard questions correctly', icon: 'brain', prog: () => [correctWhere((a) => a.diff === 'hard'), 10] },
  { id: 'phrasal25', name: 'Phrasal Pro', desc: '25 correct phrasal-verb answers', icon: 'zap', prog: () => [correctWhere((a) => a.fam === 'phrasal'), 25] },
  { id: 'grammar25', name: 'Grammar Guru', desc: '25 correct grammar answers', icon: 'award', prog: () => [correctWhere((a) => a.fam === 'grammar'), 25] },
  { id: 'quick', name: 'Quick Thinker', desc: '5 correct answers in a row, each under 15 seconds', icon: 'clock', prog: () => [S.counters.fastRun, 5] },
  { id: 'goal', name: 'Goal Getter', desc: 'Hit your daily goal 3 times', icon: 'calendar', prog: () => [S.counters.goalDays, 3] },
  { id: 'tutor', name: 'Curious Mind', desc: 'Ask the AI Tutor for help', icon: 'sparkles', prog: () => [S.counters.tutor, 1] },
];

function checkBadges() {
  const fresh = [];
  for (const b of BADGES) {
    if (S.badges[b.id]) continue;
    const [cur, max] = b.prog();
    if (cur >= max) { S.badges[b.id] = Date.now(); fresh.push(b); }
  }
  return fresh;
}
function checkGoal() {
  const t = day();
  if (!t.goalHit && (t.q >= S.settings.dailyGoal)) { t.goalHit = true; S.counters.goalDays++; return true; }
  return false;
}
function addXP(n) {
  const before = levelInfo().level;
  S.xp += n; day().xp += n;
  return levelInfo().level > before;
}
function pushActivity(a) { S.activity.unshift({ ...a, ts: Date.now() }); S.activity.length = Math.min(S.activity.length, 40); }

const XP = { easy: 10, medium: 15, hard: 25 };

// Record one answered question. Returns reward info for the UI to celebrate.
export function recordAttempt({ q, sel, correct, ms, mode }) {
  const st = (S.qstats[q.id] ||= { seen: 0, correct: 0, wrong: 0, lastWrong: false, last: 0, best: null });
  const wasWrong = st.lastWrong;
  st.seen++; st.last = Date.now();
  if (correct) { st.correct++; st.lastWrong = false; st.best = st.best == null ? ms : Math.min(st.best, ms); if (wasWrong) S.counters.fixed++; }
  else { st.wrong++; st.lastWrong = true; }
  S.attempts.push({ qid: q.id, sel: sel ?? null, correct, ms: Math.round(ms), ts: Date.now(), mode, cat: q.category, fam: q.family, diff: q.difficulty, type: q.type });
  if (S.attempts.length > 4000) S.attempts.splice(0, S.attempts.length - 4000);
  const d = day(); d.q++; if (correct) d.correct++; d.ms += Math.round(ms);
  const xp = correct ? XP[q.difficulty] || 10 : 3;
  const levelUp = addXP(xp);
  if (correct && ms < 15000) S.counters.fastRun++; else S.counters.fastRun = 0;
  markActive();
  pushActivity({ kind: 'q', ok: correct, text: q.stem.slice(0, 70), qid: q.id, ms: Math.round(ms) });
  const goal = checkGoal();
  const badges = checkBadges();
  save();
  return { xp, levelUp, level: levelInfo(), badges, goal };
}

export function recordVocab({ id, kind, ok, xp = 0 }) {
  const d = day(); d.vocab++;
  if (kind === 'flash') S.counters.flash++;
  const levelUp = xp ? addXP(xp) : false;
  markActive();
  const w = D.vById.get(id);
  pushActivity({ kind: 'v', ok, text: w ? w.word : id, wid: id });
  const badges = checkBadges();
  save();
  return { xp, levelUp, level: levelInfo(), badges };
}

export function recordSession(sum) {
  S.sessions.unshift({ ...sum, ts: Date.now() });
  S.sessions.length = Math.min(S.sessions.length, 150);
  if (sum.kind === 'practice' && sum.answered >= 5 && sum.correct === sum.answered) S.counters.perfect++;
  const bonus = sum.kind === 'practice' && sum.answered >= 5 ? Math.round((sum.correct / sum.answered) * 20) : 0;
  const levelUp = bonus ? addXP(bonus) : false;
  const badges = checkBadges();
  save();
  return { bonus, levelUp, badges };
}
export function bumpCounter(name) { S.counters[name] = (S.counters[name] || 0) + 1; const b = checkBadges(); save(); return b; }

export function setSetting(k, v) { S.settings[k] = v; save(); }
export function setName(name) { S.profile.name = name.trim().slice(0, 40); S.profile.onboarded = true; save(); }

export function exportJSON() { return JSON.stringify(S, null, 1); }
export function importJSON(text) {
  const j = JSON.parse(text);
  if (!j || typeof j !== 'object' || !j.profile || !j.settings) throw new Error('This file is not a Lexora progress export.');
  const id = S.profile.id;
  S = merge(fresh(), j); S.profile.id = id; save();
}
export function resetAll() {
  const id = S.profile.id;
  S = fresh(); S.profile.id = id; S.profile.onboarded = true; save();
}
