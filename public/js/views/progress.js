import { h, icon, bar, ring, empty, fmtSecs, fmtClock, pct, tone, timeAgo, clear } from '../ui.js';
import { S, BADGES, levelInfo, currentStreak, setSetting } from '../store.js';
import { D, shortCat, FAMILY_LABEL } from '../data.js';
import { catStats, targetDifficulty } from '../adaptive.js';
import { counts } from '../srs.js';
import { totals, week, timing, byKey, speedBuckets, trend } from '../analytics.js';

export function mount(root) {
  const t = totals(), lv = levelInfo(), vc = counts(), tm = timing();
  root.append(h('div', { class: 'page-head' }, h('div', null, h('h1', null, 'My Progress'), h('p', null, 'Everything here is computed from your real attempts — nothing is estimated.'))));

  // level + goals
  const goalIn = (key, label) => h('div', { class: 'field' }, h('label', null, label), h('input', { class: 'input', type: 'number', min: '1', max: '200', value: S.settings[key], onchange: (e) => { setSetting(key, Math.max(1, Math.min(200, +e.target.value || 1))); } }));
  root.append(h('div', { class: 'grid g2' },
    h('div', { class: 'card' }, h('div', { class: 'row', style: { gap: '18px' } }, ring(lv.into, lv.span, { size: 104, label: lv.level, sub: 'level' }),
      h('div', { class: 'grow' }, h('div', { class: 'eyebrow' }, lv.name), h('div', { style: { font: '600 28px var(--font-display)' } }, S.xp.toLocaleString() + ' XP'), h('p', { class: 'small muted' }, `${lv.span - lv.into} XP to level ${lv.level + 1}`),
        h('div', { class: 'row wrap', style: { marginTop: '8px' } }, h('span', { class: 'chip-stat' }, icon('flame', 15), `${currentStreak()}-day streak`), h('span', { class: 'chip-stat' }, 'Best ', h('b', null, S.streak.best)))))),
    h('div', { class: 'card' }, h('h2', null, 'Personal learning goals'), h('p', { class: 'small muted', style: { margin: '4px 0 12px' } }, 'Set targets you can hit every day — consistency beats cramming.'),
      h('div', { class: 'grid g2' }, goalIn('dailyGoal', 'Questions per day'), goalIn('vocabGoal', 'Flashcards per day')))));

  root.append(h('div', { class: 'grid g4', style: { marginTop: '16px' } },
    s('Questions solved', t.solved, 'check'), s('Accuracy', t.acc == null ? '—' : t.acc + '%', 'target'), s('Correct / incorrect', `${t.correct} / ${t.wrong}`, 'award'), s('Words mastered', `${vc.mastered}/${vc.total}`, 'book')));

  if (!t.solved) {
    root.append(h('div', { class: 'card', style: { marginTop: '16px' } }, empty({ icon: 'chart', title: 'Your analytics will appear here', text: 'Answer a few questions to see timing, accuracy by topic and your weekly progress.', action: h('a', { class: 'btn primary', href: '#/practice/start?mode=quick&go=1' }, 'Start a Quick Practice') })));
  } else {
    // timing
    root.append(h('h2', { style: { margin: '26px 0 12px' } }, 'Solving speed'),
      h('div', { class: 'grid g4' }, s('Average time', fmtSecs(tm.avg), 'clock'), s('Median time', fmtSecs(tm.median), 'clock'), s('Fastest', fmtSecs(tm.fastest.ms), 'zap', qs(tm.fastest.qid)), s('Slowest', fmtSecs(tm.slowest.ms), 'clock', qs(tm.slowest.qid))));

    // weekly + trend
    const wk = week(14), maxQ = Math.max(5, ...wk.map((d) => d.q));
    root.append(h('div', { class: 'grid g2', style: { marginTop: '16px' } },
      h('div', { class: 'card' }, h('h2', null, 'Last 14 days'), h('p', { class: 'small muted' }, 'Questions answered (green = share correct)'),
        h('div', { class: 'week', style: { gridTemplateColumns: 'repeat(14,1fr)', gap: '4px', marginTop: '12px' } }, wk.map((d) => h('div', { class: 'd' + (d.today ? ' today' : ''), title: `${d.key}: ${d.q} questions` }, h('div', { class: 'col-bar' + (d.q ? '' : ' zero'), style: { height: Math.max(4, (d.q / maxQ) * 100) + '%' } }, d.q ? h('div', { class: 'acc', style: { height: pct(d.correct, d.q) + '%' } }) : null), h('span', { style: { fontSize: '10px' } }, d.label[0]))))),
      h('div', { class: 'card' }, h('h2', null, 'Accuracy vs. speed'), h('p', { class: 'small muted', style: { marginBottom: '8px' } }, 'How often you are right, by time taken.'),
        speedBuckets().map((b) => h('div', { class: 'cat-row' }, h('span', null, b.label, h('span', { class: 'xs muted' }, ` · ${b.n}`)), bar(b.acc ?? 0, 100, b.acc == null ? '' : tone(b.acc)), h('b', null, b.acc == null ? '—' : b.acc + '%'))))));

    // categories (+ adaptive level)
    const stats = catStats();
    const rows = [...stats.values()].sort((a, b) => a.smooth - b.smooth);
    root.append(h('div', { class: 'card', style: { marginTop: '16px', overflowX: 'auto' } }, h('h2', null, 'Topics — weakest first'), h('p', { class: 'small muted', style: { margin: '4px 0 8px' } }, 'The “next level” column is what the adaptive engine will serve you next in that topic.'),
      h('table', { class: 'table' }, h('thead', null, h('tr', null, ['Topic', 'Attempts', 'Accuracy', 'Avg time', 'Next level', ''].map((x) => h('th', null, x)))),
        h('tbody', null, rows.map((c) => h('tr', null, h('td', null, shortCat(c.cat)), h('td', null, c.seen), h('td', null, h('span', { class: 'badge ' + (c.acc >= 75 ? 'easy' : c.acc >= 50 ? 'medium' : 'hard') }, c.acc + '%')), h('td', null, fmtSecs(c.avgMs)), h('td', null, h('span', { class: 'badge ' + targetDifficulty(c.cat, stats) }, targetDifficulty(c.cat, stats))),
          h('td', null, h('a', { class: 'btn sm', href: `#/practice/start?mode=topic&go=1&cat=${encodeURIComponent(c.cat)}` }, 'Practice'))))))));

    // by type
    const fam = byKey(S.attempts, (a) => a.fam);
    root.append(h('div', { class: 'card', style: { marginTop: '16px' } }, h('h2', null, 'Time and accuracy by question type'),
      h('div', { class: 'grid g3', style: { marginTop: '12px' } }, fam.map((f) => h('div', { class: 'card flat' }, h('div', { class: 'eyebrow' }, FAMILY_LABEL[f.key] || f.key), h('div', { style: { font: '600 26px var(--font-display)', margin: '6px 0' } }, fmtSecs(f.avgMs), h('span', { class: 'small muted', style: { fontFamily: 'var(--font)' } }, ' avg')), bar(f.acc, 100, tone(f.acc)), h('div', { class: 'xs muted', style: { marginTop: '6px' } }, `${f.acc}% correct · ${f.n} answered`))))));
  }

  // achievements
  root.append(h('h2', { style: { margin: '28px 0 12px' } }, `Achievements · ${Object.keys(S.badges).length}/${BADGES.length}`),
    h('div', { class: 'badge-grid' }, BADGES.map((b) => {
      const got = S.badges[b.id], [cur, max] = b.prog();
      return h('div', { class: 'ach' + (got ? '' : ' locked') }, h('div', { class: 'ai' }, icon(got ? b.icon : 'lock', 22)), h('div', { class: 'grow' }, h('b', null, b.name), h('div', { class: 'xs muted' }, b.desc), got ? h('div', { class: 'xs', style: { color: 'var(--success)', marginTop: '4px' } }, 'Unlocked ' + timeAgo(got)) : h('div', { style: { marginTop: '6px' } }, bar(Math.min(cur, max), max), h('div', { class: 'xs muted' }, `${Math.min(cur, max)} / ${max}`))));
    })));

  // sessions
  if (S.sessions.length) {
    root.append(h('h2', { style: { margin: '28px 0 12px' } }, 'Recent sessions'), h('div', { class: 'card' }, h('div', { class: 'activity' }, S.sessions.slice(0, 8).map((x) => h('div', { class: 'a' },
      h('span', { class: 'dot ' + (x.kind === 'vocab' ? 'v' : x.correct / Math.max(1, x.answered) >= .6 ? 'ok' : 'no') }),
      h('div', { class: 'grow' }, h('div', { class: 'small' }, (x.label || x.mode) + ` — ${x.correct}/${x.answered} correct`), h('div', { class: 'xs muted' }, `${fmtClock(x.ms)} · ${timeAgo(x.ts)}`)),
      x.avgMs ? h('span', { class: 'xs muted' }, fmtSecs(x.avgMs) + ' avg') : null)))));
  }
}
const s = (l, v, ic, sub) => h('div', { class: 'card stat' }, h('div', { class: 'l' }, icon(ic, 15), l), h('div', { class: 'v' }, v), sub ? h('div', { class: 'xs muted', style: { marginTop: '4px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, sub) : null);
const qs = (id) => (D.qById.get(id)?.stem || '').replace(/\s+/g, ' ').slice(0, 44);
