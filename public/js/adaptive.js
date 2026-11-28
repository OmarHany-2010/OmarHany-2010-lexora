// Adaptive learning engine: finds weak topics, picks questions from mistakes, raises difficulty with performance.
import { S, todayStats } from './store.js';
import { D, shortCat } from './data.js';
import { counts as vocabCounts } from './srs.js';
import { shuffle } from './ui.js';

export const practicable = (q) => q.practicable && (S.settings.includeFlagged || !q.reviewFlag);

export function catStats() {
  const m = new Map();
  for (const a of S.attempts) {
    const c = m.get(a.cat) || { cat: a.cat, seen: 0, correct: 0, ms: 0, recent: [] };
    c.seen++; if (a.correct) c.correct++; c.ms += a.ms; c.recent.push(a.correct ? 1 : 0);
    m.set(a.cat, c);
  }
  for (const c of m.values()) {
    c.acc = c.seen ? Math.round((c.correct / c.seen) * 100) : 0;
    c.avgMs = c.seen ? c.ms / c.seen : 0;
    const r = c.recent.slice(-10);
    c.recentAcc = r.length ? r.reduce((a, b) => a + b, 0) / r.length : 0;
    c.smooth = (c.correct + 1) / (c.seen + 2);
  }
  return m;
}

export function weakCategories(min = 3) {
  return [...catStats().values()].filter((c) => c.seen >= min).sort((a, b) => a.smooth - b.smooth);
}

// Desired difficulty rises when recent accuracy in that category is high.
export function targetDifficulty(cat, stats = catStats()) {
  const c = stats.get(cat);
  if (!c || c.recent.length < 4) return 'easy';
  return c.recentAcc >= 0.8 ? 'hard' : c.recentAcc >= 0.55 ? 'medium' : 'easy';
}
const DIFF_W = { easy: { easy: 3, medium: 1, hard: 0.3 }, medium: { easy: 1, medium: 3, hard: 1 }, hard: { easy: 0.3, medium: 1.5, hard: 3 } };

function weight(q, stats) {
  const st = S.qstats[q.id];
  let w = DIFF_W[targetDifficulty(q.category, stats)][q.difficulty];
  if (!st) w *= 1.8;
  else {
    if (st.lastWrong) w *= 3.5;
    if (Date.now() - st.last < 2 * 86400000 && !st.lastWrong) w *= 0.35;
  }
  const c = stats.get(q.category);
  if (c && c.seen >= 3 && c.smooth < 0.6) w *= 1.5;
  return w;
}

export function weightedSample(pool, n, wf) {
  const items = pool.map((q) => ({ q, w: wf(q) }));
  const out = [];
  while (out.length < n && items.length) {
    const total = items.reduce((a, b) => a + b.w, 0);
    let r = Math.random() * total, i = 0;
    for (; i < items.length - 1; i++) { r -= items[i].w; if (r <= 0) break; }
    out.push(items.splice(i, 1)[0].q);
  }
  return out;
}

export const allQuestions = () => D.questions.filter(practicable);
export const mistakePool = () => allQuestions().filter((q) => S.qstats[q.id]?.lastWrong);

// Build a question queue for a practice mode.
export function buildQueue({ mode, n = 10, cat = null, diff = null, family = null, ids = null }) {
  let pool = allQuestions();
  if (ids) pool = ids.map((id) => D.qById.get(id)).filter(Boolean);
  if (cat) pool = pool.filter((q) => q.category === cat);
  if (family) pool = pool.filter((q) => q.family === family);
  if (diff) pool = pool.filter((q) => q.difficulty === diff);
  const stats = catStats();
  const adaptive = (q) => weight(q, stats);
  switch (mode) {
    case 'mistakes': return shuffle(mistakePool().filter((q) => !cat || q.category === cat)).slice(0, n);
    case 'challenge': {
      const hard = shuffle(pool.filter((q) => q.difficulty === 'hard'));
      const med = shuffle(pool.filter((q) => q.difficulty === 'medium'));
      return [...hard, ...med].slice(0, n);
    }
    case 'mixed': {
      const by = new Map();
      for (const q of shuffle(pool)) (by.get(q.category) || by.set(q.category, []).get(q.category)).push(q);
      const lists = shuffle([...by.values()]), out = [];
      while (out.length < n && lists.some((l) => l.length)) for (const l of lists) if (l.length && out.length < n) out.push(l.shift());
      return out;
    }
    case 'topic': case 'full': case 'timed': case 'quick': default:
      return mode === 'topic' && n >= pool.length ? shuffle(pool) : weightedSample(pool, n, adaptive);
  }
}

// "What should I do next?" — returns up to 3 suggestions, the first is the primary one.
export function recommend() {
  const out = [];
  const vc = vocabCounts();
  const mistakes = mistakePool().length;
  const solved = S.attempts.length;
  const weak = weakCategories()[0];
  if (vc.due > 0) out.push({ id: 'vdue', icon: 'repeat', tone: 'a', title: `Review ${vc.due} word${vc.due > 1 ? 's' : ''} due today`, desc: 'Spaced repetition brings back words right before you forget them.', go: '#/vocab/flashcards?deck=due', cta: 'Start review' });
  if (mistakes > 0) out.push({ id: 'mist', icon: 'refresh', tone: 'c', title: `Fix ${mistakes} mistake${mistakes > 1 ? 's' : ''}`, desc: 'Redo questions you missed — turning errors into wins earns the Comeback badge.', go: '#/practice/start?mode=mistakes&go=1', cta: 'Review mistakes' });
  if (weak && weak.smooth < 0.75) out.push({ id: 'weak', icon: 'target', tone: '', title: `Strengthen: ${shortCat(weak.cat)}`, desc: `Your accuracy here is ${weak.acc}% — a focused set will lift it.`, go: `#/practice/start?mode=topic&go=1&cat=${encodeURIComponent(weak.cat)}`, cta: 'Practice topic' });
  if (!solved) out.push({ id: 'first', icon: 'rocket', tone: '', title: 'Take your first Quick Practice', desc: '10 questions with detailed explanations after every answer.', go: '#/practice/start?mode=quick&go=1', cta: 'Start practice' });
  if (vc.fresh > 0 && vc.learning + vc.mastered < 10) out.push({ id: 'vnew', icon: 'layers', tone: 'b', title: 'Learn your first words', desc: `${vc.fresh} words are waiting. Flip, listen, and mark what you know.`, go: '#/vocab/flashcards?deck=new', cta: 'Open flashcards' });
  if (solved && !out.length || solved && out.length < 3) out.push({ id: 'quick', icon: 'zap', tone: 'b', title: 'Quick Practice', desc: 'A fresh adaptive set that raises difficulty as you improve.', go: '#/practice/start?mode=quick&go=1', cta: 'Go' });
  if (out.length < 3) out.push({ id: 'chal', icon: 'brain', tone: 'c', title: 'Challenge Mode', desc: 'Only the hardest questions. Big XP for each win.', go: '#/practice/start?mode=challenge', cta: 'Accept challenge' });
  const dayStats = todayStats();
  if (dayStats.vocab < S.settings.vocabGoal && out.length < 3 && vc.fresh) out.push({ id: 'vgoal', icon: 'layers', tone: 'b', title: 'Reach your vocabulary goal', desc: `${S.settings.vocabGoal - dayStats.vocab} more flashcards today.`, go: '#/vocab/flashcards', cta: 'Open flashcards' });
  return out.slice(0, 3);
}
