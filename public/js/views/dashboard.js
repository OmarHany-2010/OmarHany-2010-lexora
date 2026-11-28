import { h, icon, ring, bar, empty, timeAgo, tone, pct } from '../ui.js';
import { S, currentStreak, levelInfo, todayStats } from '../store.js';
import { D, WATERMARK, shortCat } from '../data.js';
import { counts } from '../srs.js';
import { recommend, catStats } from '../adaptive.js';
import { totals, week } from '../analytics.js';
import { openTutor, setContext } from '../tutor.js';

function greeting() {
  const hr = new Date().getHours();
  const part = hr < 5 ? 'Still up' : hr < 12 ? 'Good morning' : hr < 18 ? 'Good afternoon' : 'Good evening';
  return S.profile.name ? `${part}, ${S.profile.name}` : part;
}

export function mount(root) {
  const t = totals(), vc = counts(), td = todayStats(), lv = levelInfo(), streak = currentStreak();
  const recs = recommend();
  const primary = recs[0];
  const isNew = !t.solved && !vc.learning && !vc.mastered;

  root.append(
    h('section', { class: 'hero' },
      h('div', { class: 'eyebrow', style: { color: 'rgba(255,255,255,.7)' } }, streak ? `🔥 ${streak}-day streak` : 'Ready when you are'),
      h('h1', { style: { marginTop: '8px' } }, greeting()),
      h('p', null, isNew
        ? `Your ECL practice library is loaded: ${D.questions.length} questions and ${D.vocab.length} vocabulary items from your PDFs. Start with a short session — every answer comes with a detailed explanation.`
        : primary ? primary.desc : 'Keep going — consistent practice is what moves the needle.'),
      h('div', { class: 'row wrap', style: { marginTop: '20px' } },
        h('a', { class: 'btn primary lg', href: primary?.go || '#/practice' }, primary ? (isNew ? 'Start learning' : 'Continue learning') : 'Continue learning', icon('arrow-right', 18)),
        h('button', { class: 'btn ghost lg', type: 'button', onclick: () => { setContext(null); openTutor(); } }, icon('sparkles', 18), 'Ask AI Tutor')),
      h('div', { class: 'xp-line' }, h('b', null, `Level ${lv.level} · ${lv.name}`), bar(lv.into, lv.span), h('span', null, `${lv.into}/${lv.span} XP`))),

    h('div', { class: 'grid g4', style: { marginTop: '18px' } },
      stat('Questions completed', t.solved.toLocaleString(), 'check', t.solved ? `${t.unique} different questions` : 'None yet'),
      stat('Accuracy rate', t.acc == null ? '—' : t.acc + '%', 'target', t.solved ? `${t.correct} correct · ${t.wrong} incorrect` : 'Answer a question to see this'),
      stat('Current streak', streak + (streak === 1 ? ' day' : ' days'), 'flame', S.streak.best ? `Best: ${S.streak.best}` : 'Learn today to start'),
      stat('Vocabulary mastery', `${vc.mastered}/${vc.total}`, 'book', vc.due ? `${vc.due} due for review` : `${vc.learning} in progress`)),

    h('div', { class: 'grid g2', style: { marginTop: '16px' } },
      h('div', { class: 'card' }, h('h2', null, 'Daily learning goal'),
        h('div', { class: 'row', style: { marginTop: '14px', gap: '20px' } },
          ring(td.q, S.settings.dailyGoal, { size: 108, label: `${Math.min(td.q, S.settings.dailyGoal)}/${S.settings.dailyGoal}`, sub: 'questions' }),
          h('div', { class: 'grow col' },
            h('div', null, h('div', { class: 'row between small' }, h('span', null, 'Flashcards'), h('b', null, `${td.vocab}/${S.settings.vocabGoal}`)), bar(td.vocab, S.settings.vocabGoal, td.vocab >= S.settings.vocabGoal ? 'ok' : '')),
            h('div', { class: 'small muted' }, td.q >= S.settings.dailyGoal ? '🎉 Goal complete — anything more is a bonus.' : `${S.settings.dailyGoal - td.q} more question${S.settings.dailyGoal - td.q === 1 ? '' : 's'} to reach today's goal.`)))),
      h('div', { class: 'card' }, h('div', { class: 'row between' }, h('h2', null, 'This week'), h('span', { class: 'small muted' }, `${week().reduce((a, d) => a + d.q, 0)} questions`)), weekChart())),

    h('h2', { style: { margin: '26px 0 12px' } }, 'Recommended next'),
    h('div', { class: 'grid g3 rec-grid' }, recs.map((r) => h('a', { class: 'card hover rec', href: r.go, style: { color: 'inherit', textDecoration: 'none' } },
      h('div', { class: 'ri' }, icon(r.icon, 22)), h('div', null, h('h3', null, r.title), h('p', { class: 'small muted', style: { margin: '4px 0 10px' } }, r.desc), h('span', { class: 'small', style: { color: 'var(--primary)', fontWeight: 650 } }, r.cta + ' →'))))),

    h('div', { class: 'grid g2', style: { marginTop: '26px' } },
      h('div', { class: 'card' }, h('h2', { style: { marginBottom: '8px' } }, 'Topic mastery'), topics()),
      h('div', { class: 'card' }, h('h2', { style: { marginBottom: '8px' } }, 'Recent activity'), activity())),

    h('div', { class: 'wm', style: { textAlign: 'center', margin: '30px 0 0', fontSize: '13px', opacity: .8 } }, '✦ ' + WATERMARK + ' ✦'));
}

function stat(label, value, ic, sub) {
  return h('div', { class: 'card stat' }, h('div', { class: 'l' }, icon(ic, 16), label), h('div', { class: 'v' }, value), h('div', { class: 'xs muted', style: { marginTop: '4px' } }, sub));
}

function weekChart() {
  const days = week();
  const max = Math.max(5, ...days.map((d) => d.q));
  return h('div', { class: 'week', style: { marginTop: '14px' }, role: 'img', 'aria-label': 'Questions answered in the last 7 days' },
    days.map((d) => h('div', { class: 'd' + (d.today ? ' today' : ''), title: `${d.label}: ${d.q} questions, ${d.correct} correct` },
      h('span', { class: 'xs' }, d.q || ''),
      h('div', { class: 'col-bar' + (d.q ? '' : ' zero'), style: { height: Math.max(4, (d.q / max) * 100) + '%' } }, d.q ? h('div', { class: 'acc', style: { height: pct(d.correct, d.q) + '%' } }) : null),
      h('span', null, d.label))));
}

function topics() {
  const stats = [...catStats().values()].sort((a, b) => a.smooth - b.smooth);
  if (!stats.length) return empty({ icon: 'target', title: 'No topic data yet', text: 'Complete a practice session and your strongest and weakest topics will appear here.', action: h('a', { class: 'btn primary sm', href: '#/practice/start?mode=quick' }, 'Quick Practice') });
  return h('div', null, stats.slice(0, 7).map((c) => h('div', { class: 'cat-row' }, h('span', null, shortCat(c.cat)), bar(c.acc, 100, tone(c.acc)), h('b', null, c.acc + '%'))),
    h('p', { class: 'xs muted', style: { marginTop: '8px' } }, 'Sorted weakest first. Accuracy is based on all your attempts.'));
}

function activity() {
  const items = S.activity.slice(0, 7);
  if (!items.length) return empty({ icon: 'clock', title: 'Nothing here yet', text: 'Your answers and flashcard reviews will show up here.' });
  return h('div', { class: 'activity' }, items.map((a) => h('div', { class: 'a' },
    h('span', { class: 'dot ' + (a.kind === 'v' ? 'v' : a.ok ? 'ok' : 'no') }),
    h('div', { class: 'grow', style: { minWidth: 0 } }, h('div', { class: 'small', style: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, a.kind === 'v' ? `${a.ok ? 'Knew' : 'Reviewing'}: ${a.text}` : a.text), h('div', { class: 'xs muted' }, (a.kind === 'v' ? 'Flashcard' : a.ok ? 'Correct' : 'Incorrect') + ' · ' + timeAgo(a.ts))))));
}
