// Read-only statistics derived from the student's saved attempts (no fake numbers).
import { S, dayKey } from './store.js';
import { avg, median, pct } from './ui.js';

export function totals() {
  const solved = S.attempts.length;
  const correct = S.attempts.filter((a) => a.correct).length;
  return { solved, correct, wrong: solved - correct, acc: solved ? pct(correct, solved) : null, unique: Object.keys(S.qstats).length };
}

export function week(n = 7) {
  const out = [];
  for (let i = n - 1; i >= 0; i--) {
    const t = Date.now() - i * 86400000;
    const k = dayKey(t);
    const d = S.days[k] || { q: 0, correct: 0, vocab: 0, xp: 0 };
    out.push({ key: k, label: new Date(t).toLocaleDateString(undefined, { weekday: 'short' }), today: i === 0, ...d });
  }
  return out;
}

export function timing(list = S.attempts) {
  const t = list.filter((a) => a.ms > 0);
  if (!t.length) return null;
  const sorted = [...t].sort((a, b) => a.ms - b.ms);
  return { avg: avg(t.map((a) => a.ms)), median: median(t.map((a) => a.ms)), fastest: sorted[0], slowest: sorted[sorted.length - 1], n: t.length };
}

export function byKey(list, keyFn) {
  const m = new Map();
  for (const a of list) {
    const k = keyFn(a);
    const e = m.get(k) || { key: k, n: 0, correct: 0, ms: 0 };
    e.n++; if (a.correct) e.correct++; e.ms += a.ms;
    m.set(k, e);
  }
  return [...m.values()].map((e) => ({ ...e, acc: pct(e.correct, e.n), avgMs: e.ms / e.n })).sort((a, b) => b.n - a.n);
}

// Accuracy compared with solving speed, in time buckets.
export function speedBuckets(list = S.attempts) {
  const defs = [['< 10s', 0, 10000], ['10–20s', 10000, 20000], ['20–40s', 20000, 40000], ['40s +', 40000, Infinity]];
  return defs.map(([label, lo, hi]) => {
    const g = list.filter((a) => a.ms >= lo && a.ms < hi);
    return { label, n: g.length, acc: g.length ? pct(g.filter((a) => a.correct).length, g.length) : null };
  });
}

export function trend(days = 14) {
  const out = [];
  for (let i = days - 1; i >= 0; i--) {
    const k = dayKey(Date.now() - i * 86400000), d = S.days[k];
    out.push({ key: k, acc: d && d.q ? pct(d.correct, d.q) : null, q: d ? d.q : 0 });
  }
  return out;
}
