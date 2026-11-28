// Leitner-style spaced repetition for vocabulary. Words you forget come back sooner and more often.
import { S, save } from './store.js';
import { D } from './data.js';

const DAY = 86400000;
export const INTERVALS = [0, 1, 2, 4, 8, 16]; // days per box
export const MASTERED_BOX = 4;

export const vstate = (id) => S.vocab[id] || { box: 0, due: 0, seen: 0, known: 0, lapses: 0, last: 0 };
export function status(id) {
  const s = S.vocab[id];
  if (!s || !s.seen) return 'new';
  if (s.box >= MASTERED_BOX) return 'mastered';
  return 'learning';
}
export const isDue = (id, now = Date.now()) => { const s = S.vocab[id]; return !!(s && s.seen && s.due <= now && s.box < 6); };

export function grade(id, known) {
  const s = (S.vocab[id] ||= { box: 0, due: 0, seen: 0, known: 0, lapses: 0, last: 0 });
  const now = Date.now();
  s.seen++; s.last = now;
  if (known) {
    s.known++;
    s.box = Math.min(5, s.box + 1);
    s.due = now + INTERVALS[s.box] * DAY;
  } else {
    s.lapses++;
    s.box = Math.max(0, s.box - 2);
    s.due = now + 10 * 60000; // see it again this session / soon
  }
  save({ silent: true });
  return s;
}

// A word that keeps slipping has several lapses relative to successes.
export const struggling = (id) => { const s = S.vocab[id]; return !!(s && s.lapses >= 2 && s.lapses >= s.known * 0.6); };

export function counts() {
  const now = Date.now();
  let mastered = 0, learning = 0, due = 0;
  for (const v of D.vocab) {
    const st = status(v.id);
    if (st === 'mastered') mastered++; else if (st === 'learning') learning++;
    if (isDue(v.id, now)) due++;
  }
  return { total: D.vocab.length, mastered, learning, fresh: D.vocab.length - mastered - learning, due };
}

// Build a study deck: due words first (struggling ones on top), then unseen words.
export function buildDeck(words, size = 15) {
  const now = Date.now();
  const due = words.filter((w) => isDue(w.id, now)).sort((a, b) => (struggling(b.id) - struggling(a.id)) || (vstate(a.id).due - vstate(b.id).due));
  const fresh = words.filter((w) => status(w.id) === 'new').sort(() => Math.random() - 0.5);
  const rest = words.filter((w) => status(w.id) !== 'new' && !isDue(w.id, now)).sort((a, b) => vstate(a.id).due - vstate(b.id).due);
  return [...due, ...fresh, ...rest].slice(0, size);
}
