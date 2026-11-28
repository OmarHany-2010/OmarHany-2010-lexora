import { h, icon, bar, empty, modal, clear, debounce, toast, fmtClock, fmtSecs, pct, tone, avg, median, shuffle } from '../ui.js';
import { S, recordAttempt, recordSession } from '../store.js';
import { D, categories, shortCat, FAMILY_LABEL } from '../data.js';
import { buildQueue, mistakePool, practicable, allQuestions, catStats, targetDifficulty } from '../adaptive.js';
import { askButton, setContext } from '../tutor.js';
import { reward } from '../celebrate.js';
import { Stopwatch, Countdown } from '../timer.js';
import { timing, byKey, speedBuckets } from '../analytics.js';

const MODES = {
  quick: { title: 'Quick Practice', icon: 'zap', tone: '', desc: 'A short adaptive set — difficulty rises as you improve.', n: [5, 10, 15, 20], def: 10 },
  topic: { title: 'Topic Practice', icon: 'target', tone: 'b', desc: 'Drill one category: phrasal verbs, a grammar point, ECL recall…', n: [10, 15, 25, 40], def: 15, cat: true, diff: true },
  challenge: { title: 'Challenge Mode', icon: 'brain', tone: 'c', desc: 'Only the hardest questions. Big XP for every win.', n: [5, 10, 15, 20], def: 10 },
  mixed: { title: 'Mixed Practice', icon: 'shuffle', tone: 'a', desc: 'Questions from every category, interleaved.', n: [10, 15, 25, 40], def: 15 },
  mistakes: { title: 'Mistake Review', icon: 'refresh', tone: 'c', desc: 'Revisit what you missed until it sticks.', n: [5, 10, 15, 25], def: 10 },
  timed: { title: 'Timed Practice', icon: 'clock', tone: 'a', desc: 'Exam simulation: countdown, no feedback until the end, auto-submit at zero.', n: [10, 20, 30, 40], def: 20, cat: true, timed: true },
  full: { title: 'Full Practice Session', icon: 'layers', tone: 'b', desc: 'A long session with a complete set of questions.', n: [25, 50, 100, 0], def: 50, cat: true },
};

let activeTeardown = null;
export function mount(root, { sub, query }) {
  activeTeardown = null;
  const c = sub === 'start' ? start(root, query) : hub(root);
  return () => { if (typeof c === 'function') c(); activeTeardown?.(); activeTeardown = null; };
}

// ======================= HUB =======================
function hub(root) {
  const mistakes = mistakePool().length;
  const total = allQuestions().length;
  root.append(h('div', { class: 'page-head' }, h('div', null, h('h1', null, 'Questions & Practice'), h('p', null, `${total} questions from your PDFs. Every answer comes with a detailed, question-specific explanation, a stopwatch and an AI tutor.`))));
  root.append(h('div', { class: 'auto-grid' }, Object.entries(MODES).map(([id, m]) => {
    const disabled = id === 'mistakes' && !mistakes;
    return h('a', { class: 'card hover mode' + (m.tone ? ' tone-' + m.tone : ''), href: disabled ? null : `#/practice/start?mode=${id}`, style: { color: 'inherit', textDecoration: 'none', opacity: disabled ? .6 : 1 }, 'aria-disabled': disabled ? 'true' : null, onclick: disabled ? (e) => { e.preventDefault(); toast({ title: 'No mistakes to review yet', text: 'Questions you answer incorrectly appear here.', icon: 'check' }); } : null },
      h('div', { class: 'mi' }, icon(m.icon, 22)), h('div', null, h('h3', null, m.title, id === 'mistakes' && mistakes ? h('span', { class: 'badge hard', style: { marginLeft: '8px' } }, mistakes) : null), h('p', { class: 'small muted', style: { marginTop: '4px' } }, m.desc)));
  })));
  root.append(h('h2', { style: { margin: '30px 0 12px' } }, 'Question bank'), bank(root));
}

function bank(root) {
  const f = { q: '', cat: '', diff: '', type: '', st: '' };
  let shown = 30;
  const list = h('div', { class: 'col' }), meta = h('div', { class: 'small muted', style: { margin: '10px 0' } }), more = h('div', { style: { textAlign: 'center', marginTop: '14px' } });
  const filtered = () => {
    const q = f.q.trim().toLowerCase();
    return D.questions.filter((x) => (!f.cat || x.category === f.cat) && (!f.diff || x.difficulty === f.diff) && (!f.type || (f.type === 'flag' ? x.reviewFlag : x.family === f.type))
      && (!f.st || (f.st === 'new' ? !S.qstats[x.id] : f.st === 'wrong' ? S.qstats[x.id]?.lastWrong : S.qstats[x.id] && !S.qstats[x.id].lastWrong))
      && (!q || x.stem.toLowerCase().includes(q) || x.options.some((o) => o.text.toLowerCase().includes(q)) || (x.subcategory || '').toLowerCase().includes(q)));
  };
  const paint = () => {
    const qs = filtered();
    clear(list); clear(more);
    meta.textContent = `${qs.length} question${qs.length === 1 ? '' : 's'}`;
    if (!qs.length) { list.append(empty({ icon: 'search', title: 'No questions match', text: 'Adjust the search or filters.' })); return; }
    qs.slice(0, shown).forEach((x, idx) => {
      const st = S.qstats[x.id];
      list.append(h('button', { class: 'qrow', type: 'button', onclick: () => {
        if (!x.practicable) return modal({ title: 'Not practicable', body: h('div', { class: 'stack' }, h('p', null, x.stem), h('div', { class: 'notice' }, icon('flag', 18), x.reviewNote || 'This item has no usable answer in the source PDF.')), actions: [{ label: 'Close', cls: 'primary' }] });
        const ids = qs.filter((y) => y.practicable).map((y) => y.id);
        launch(root, { mode: 'browse', label: 'Question bank', queue: ids.slice(ids.indexOf(x.id), ids.indexOf(x.id) + 200).map((id) => D.qById.get(id)) });
      } },
      h('span', { class: 'dot ' + (!st ? '' : st.lastWrong ? 'no' : 'ok'), style: !st ? { background: 'var(--line-strong)' } : null, title: !st ? 'Not attempted' : st.lastWrong ? 'Last attempt incorrect' : 'Last attempt correct' }),
      h('span', { class: 'qs' }, x.stem.replace(/\s+/g, ' ')),
      h('span', { class: 'badge ' + x.difficulty }, x.difficulty),
      h('span', { class: 'badge hide-sm', style: { display: innerWidth < 600 ? 'none' : '' } }, shortCat(x.category).slice(0, 24)),
      x.reviewFlag ? h('span', { class: 'badge flag', title: x.reviewNote }, icon('flag', 12)) : null));
    });
    if (qs.length > shown) more.append(h('button', { class: 'btn', type: 'button', onclick: () => { shown += 30; paint(); } }, `Show more (${qs.length - shown})`));
  };
  const sel = (opts, key, label) => h('select', { class: 'select', 'aria-label': label, onchange: (e) => { f[key] = e.target.value; shown = 30; paint(); } }, opts.map(([v, l]) => h('option', { value: v }, l)));
  const node = h('div', null,
    h('div', { class: 'filters' },
      h('input', { class: 'input', type: 'search', placeholder: 'Search questions…', 'aria-label': 'Search questions', oninput: debounce((e) => { f.q = e.target.value; shown = 30; paint(); }, 150) }),
      sel([['', 'All categories'], ...categories('q').map((c) => [c.name, `${shortCat(c.name)} (${c.count})`])], 'cat', 'Category'),
      sel([['', 'All levels'], ['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']], 'diff', 'Difficulty'),
      sel([['', 'All types'], ['phrasal', 'Phrasal verbs'], ['grammar', 'Grammar'], ['recall', 'ECL recall'], ['flag', 'Flagged for review']], 'type', 'Type'),
      sel([['', 'Any status'], ['new', 'Not attempted'], ['wrong', 'Last answer wrong'], ['right', 'Last answer right']], 'st', 'Status')),
    meta, list, more);
  paint();
  return node;
}

// ======================= SETUP / LAUNCH =======================
function start(root, query) {
  const id = query.mode in MODES || query.mode === 'single' ? query.mode : 'quick';
  if (id === 'single') {
    const q = D.qById.get(query.id);
    if (!q) { toast({ title: 'Question not found', icon: 'alert', kind: 'bad' }); location.hash = '#/practice'; return; }
    return launch(root, { mode: 'single', label: 'Question', queue: [q] });
  }
  const m = MODES[id];
  const cfg = { n: m.def, cat: query.cat || '', diff: '', mins: 0 };
  if (query.n) cfg.n = +query.n;
  if (m.timed) cfg.mins = Math.max(1, Math.round(cfg.n * 0.9));
  if (query.mins) cfg.mins = Math.max(0, +query.mins || 0);
  const go = () => {
    const pool = allQuestions().filter((q) => (!cfg.cat || q.category === cfg.cat));
    let n = cfg.n || pool.length;
    const queue = buildQueue({ mode: id, n, cat: cfg.cat || null, diff: cfg.diff || null });
    if (!queue.length) { return toast({ title: id === 'mistakes' ? 'No mistakes to review' : 'No questions match', text: 'Try different settings.', icon: 'alert', kind: 'bad' }); }
    return launch(root, { mode: id, label: m.title, queue, timeLimitMs: cfg.mins > 0 ? cfg.mins * 60000 : 0, exam: !!m.timed });
  };
  if (query.go) return go();
  const nSel = h('select', { class: 'select', onchange: (e) => { cfg.n = +e.target.value; if (m.timed) { cfg.mins = Math.max(1, Math.round(cfg.n * 0.9)); minsIn.value = cfg.mins; } } },
    m.n.map((n) => h('option', { value: n, selected: n === cfg.n }, n === 0 ? 'All questions' : n)));
  const minsIn = h('input', { class: 'input', type: 'number', min: '0', max: '240', value: cfg.mins, onchange: (e) => (cfg.mins = Math.max(0, Math.min(240, +e.target.value || 0))) });
  const catSel = h('select', { class: 'select', onchange: (e) => (cfg.cat = e.target.value) }, h('option', { value: '' }, 'All categories'),
    categories('q').map((c) => { const k = allQuestions().filter((q) => q.category === c.name).length; return k ? h('option', { value: c.name, selected: cfg.cat === c.name }, `${shortCat(c.name)} (${k})`) : null; }));
  root.append(h('div', { class: 'page-head' }, h('div', null, h('a', { href: '#/practice', class: 'small' }, '← All modes'), h('h1', { style: { marginTop: '6px' } }, m.title), h('p', null, m.desc))),
    h('div', { class: 'card pad-lg stack', style: { maxWidth: '640px' } },
      h('div', { class: 'grid g2' },
        h('div', { class: 'field' }, h('label', null, 'Number of questions'), nSel),
        m.cat ? h('div', { class: 'field' }, h('label', null, 'Category'), catSel) : null,
        m.diff ? h('div', { class: 'field' }, h('label', null, 'Difficulty'), h('select', { class: 'select', onchange: (e) => (cfg.diff = e.target.value) }, h('option', { value: '' }, 'Adaptive (recommended)'), ['easy', 'medium', 'hard'].map((d) => h('option', { value: d }, d)))) : null,
        h('div', { class: 'field' }, h('label', null, m.timed ? 'Time limit (minutes)' : 'Countdown limit (minutes, 0 = off)'), minsIn)),
      id === 'mistakes' ? h('div', { class: 'notice info' }, icon('refresh', 18), `${mistakePool().length} question(s) currently marked as incorrect.`) : null,
      m.timed ? h('div', { class: 'notice info' }, icon('clock', 18), 'Exam rules: answers are not revealed until the end. When the countdown reaches zero your session is submitted automatically.') : null,
      h('div', { class: 'row wrap' }, h('button', { class: 'btn primary lg', type: 'button', onclick: go }, icon('play', 18), 'Start'), h('a', { class: 'btn lg', href: '#/practice' }, 'Cancel'))));
  return () => {};
}

// ======================= SESSION ENGINE =======================
const norm = (s) => s.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\b(to|a|an|the)\b/g, ' ').replace(/\s+/g, ' ').trim();
const accepts = (q) => q.answer.split(/\s*(?:\/|,|;|\bor\b)\s*/).map(norm).filter(Boolean);

function sourceNote(q) {
  const t = { derived: 'The source PDF has no answer key. This answer was worked out by the platform and checked against standard English usage.', 'student-note': 'This item was recalled by a student after the exam (or taken from handwritten notes); the answer is that student\'s recollection.', pdf: 'The answer is printed in the source PDF.' }[q.answerSource] || '';
  return `${q.source} · ${q.sourceRef}. ${t}`;
}

function explainBlocks(q, sel, ok, typeAvgMs) {
  const e = q.explanation || {};
  const out = [];
  const block = (title, body, cls = '') => h('div', { class: 'xblock ' + cls }, h('h4', null, title), body);
  out.push(block(q.type === 'mcq' ? 'Why the correct answer is right' : 'The answer', h('div', null, h('p', null, h('b', null, q.type === 'mcq' ? `${q.answer}. ${q.options.find((o) => o.key === q.answer)?.text ?? ''}` : q.answer)), h('p', { style: { marginTop: '6px' } }, e.correct || ''))));
  if (q.type === 'mcq') {
    const others = q.options.filter((o) => o.key !== q.answer).sort((a, b) => (b.key === sel) - (a.key === sel));
    out.push(block('Why the other choices are wrong', h('div', { class: 'wr' }, others.map((o) => h('div', null, h('b', null, o.key), h('div', null, o.key === sel ? h('span', { class: 'badge hard', style: { marginRight: '6px' } }, 'Your answer') : null, h('b', null, o.text), ' — ', e.wrong?.[o.key] || 'It does not fit this sentence.'))))));
  }
  if (e.concept) out.push(block('Concept being tested', h('p', null, e.concept)));
  if (e.tip) out.push(block('Strategy for similar questions', h('p', null, e.tip), 'tip'));
  if (S.settings.showArabic && e.ar) out.push(block('بالعربية', h('p', { class: 'ar', lang: 'ar', style: { fontSize: '17px' } }, e.ar)));
  out.push(h('div', { class: 'xs muted' }, 'Source: ' + sourceNote(q)));
  return out;
}

function launch(root, cfg) {
  const queue = cfg.queue.slice();
  const total = queue.length;
  const results = [];                 // {q, sel, correct, ms, answered}
  const skipped = new Set();
  const sw = new Stopwatch(), qsw = new Stopwatch();
  const cd = cfg.timeLimitMs ? new Countdown(cfg.timeLimitMs) : null;
  const rewards = { xp: 0, earned: [], deferred: [], levelUp: false, goal: false, level: null };
  let cur = null, answered = false, selected = null, paused = false, ended = false, userPaused = false;
  let tick = null;
  const ui = {};

  clear(root);
  const head = h('div', { class: 'sess-head' });
  const stage = h('div');
  root.append(head, stage);

  // --- header (session timer, progress, average time, pause) ---
  ui.title = h('b', null, cfg.label); ui.prog = h('span', { class: 'small muted' }); ui.bar = h('div');
  ui.clock = h('span', null, '0:00'); ui.avg = h('span', null, '—'); ui.done = h('span', null, '0'); ui.ok = h('span', null, '0');
  ui.cd = cd ? h('span', { class: 'timer-big', 'aria-live': 'off', title: 'Time remaining' }, fmtClock(cd.left)) : null;
  ui.pauseBtn = h('button', { class: 'btn sm', type: 'button', onclick: () => setPause(true) }, icon('pause', 15), h('span', null, 'Pause'));
  const chip = (ic, label, node) => h('span', { class: 'chip-stat', title: label }, icon(ic, 15), node);
  head.append(
    h('div', { class: 'row between' }, h('div', { class: 'row' }, ui.title, ui.prog), h('div', { class: 'row' }, ui.pauseBtn, h('button', { class: 'btn sm ghost', type: 'button', onclick: endEarly }, 'End'))),
    ui.bar,
    h('div', { class: 'sess-stats' }, ui.cd ? h('span', { class: 'chip-stat', style: { background: 'var(--surface)' } }, icon('clock', 15), ui.cd, h('span', { class: 'xs muted' }, 'left')) : null,
      chip('clock', 'Session time', ui.clock), chip('zap', 'Average time per question', h('span', null, ui.avg, h('span', { class: 'muted' }, ' avg'))),
      chip('check', 'Completed', h('span', null, ui.done, ` / ${total}`)), chip('target', 'Correct', ui.ok)));

  const veil = h('div', { class: 'pause-veil', role: 'dialog', 'aria-label': 'Session paused' },
    h('div', { class: 'card pad-lg stack', style: { maxWidth: '380px' } }, h('div', { style: { font: '600 34px var(--font-display)' } }, 'Paused'), h('p', { class: 'muted' }, 'The stopwatch and countdown are stopped. Your question is hidden until you resume.'),
      h('button', { class: 'btn primary lg', type: 'button', onclick: () => setPause(false) }, icon('play', 18), 'Resume')));

  function setPause(p) {
    if (ended || paused === p) return;
    paused = p;
    if (p) { sw.pause(); qsw.pause(); cd?.pause(); document.body.append(veil); veil.querySelector('button').focus(); }
    else { veil.remove(); sw.start(); if (!answered) qsw.start(); cd?.start(); }
  }
  const onVis = () => { if (document.hidden && !paused && !ended) setPause(true); };
  document.addEventListener('visibilitychange', onVis);
  if (cfg.exam) document.body.classList.add('exam-mode');

  const pending = () => queue.length;
  function paintTop() {
    const answeredN = results.length;
    ui.prog.textContent = `Question ${Math.min(answeredN + 1, total)} of ${total}`;
    clear(ui.bar); ui.bar.append(bar(answeredN, total));
    ui.done.textContent = answeredN; ui.ok.textContent = results.filter((r) => r.correct).length;
  }
  function paintClocks() {
    ui.clock.textContent = fmtClock(sw.ms);
    const done = results.filter((r) => r.answered);
    ui.avg.textContent = done.length ? fmtSecs(avg(done.map((r) => r.ms))) : '—';
    if (ui.qtime && !answered) ui.qtime.lastChild.textContent = fmtSecs(qsw.ms);
    if (cd) { ui.cd.textContent = fmtClock(cd.left); ui.cd.classList.toggle('low', cd.left < 60000); if (cd.done && !ended && !timeUpFired) timeUp(); }
  }

  function next() {
    if (ended) return;
    if (!queue.length) return finish('done');
    cur = queue.shift(); answered = false; selected = null;
    qsw.reset(); if (!paused) qsw.start(); if (!sw.running && !paused) sw.start(); if (cd && !paused) cd.start();
    paintTop(); renderQuestion();
  }

  function renderQuestion() {
    const q = cur;
    clear(stage);
    const typeAvg = (() => { const a = S.attempts.filter((x) => x.fam === q.family && x.ms); return a.length >= 3 ? avg(a.map((x) => x.ms)) : null; })();
    ui.qtime = h('span', { class: 'stopwatch', title: 'Time on this question', 'aria-label': 'Question stopwatch' }, icon('clock', 15), '0.0s');
    const fb = h('div', { 'aria-live': 'polite' });
    const actions = h('div', { class: 'sticky-actions mobile-bar' });
    const submitBtn = h('button', { class: 'btn primary lg', type: 'button', disabled: true, onclick: () => submit() }, 'Submit answer');
    const skipBtn = h('button', { class: 'btn ghost', type: 'button', onclick: skip }, icon('skip', 16), 'Skip');
    ui.opts = h('div', { class: 'opt-grid', role: q.type === 'mcq' ? 'radiogroup' : null, 'aria-label': 'Answer choices' });
    let input = null;
    if (q.type === 'mcq') {
      q.options.forEach((o) => ui.opts.append(h('button', { class: 'option', type: 'button', role: 'radio', 'aria-checked': 'false', 'data-key': o.key, onclick: () => choose(o.key) }, h('span', { class: 'k' }, o.key), h('span', { class: 't' }, o.text))));
    } else {
      input = h('input', { class: 'input recall-input', type: 'text', autocomplete: 'off', autocapitalize: 'none', spellcheck: 'false', placeholder: 'Type your answer (or reveal it)', 'aria-label': 'Your answer', oninput: () => (submitBtn.disabled = false) });
      input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); submit(); } });
      ui.opts.append(input);
      submitBtn.disabled = false; submitBtn.textContent = 'Check answer';
    }
    ui.input = input; ui.submit = submitBtn; ui.fb = fb; ui.actions = actions;
    if (q.type === 'recall') actions.append(submitBtn, h('button', { class: 'btn', type: 'button', onclick: () => submit(true) }, icon('eye', 16), 'Reveal')); else actions.append(submitBtn);
    if (queue.length) actions.append(skipBtn);
    const tutorCtx = () => ({ kind: 'question', id: q.id, answered, selected, correct: results.find((r) => r.q.id === q.id)?.correct ?? null, timeMs: results.find((r) => r.q.id === q.id)?.ms ?? null });
    stage.append(h('div', { class: 'card qcard view-enter' },
      q.reviewFlag ? h('div', { class: 'notice review-banner' }, icon('flag', 18), h('div', null, h('b', null, 'Flagged for review. '), q.reviewNote)) : null,
      h('div', { class: 'row between wrap' }, h('div', { class: 'row wrap' }, h('span', { class: 'badge primary' }, shortCat(q.category)), q.subcategory ? h('span', { class: 'badge' }, q.subcategory.slice(0, 28)) : null, h('span', { class: 'badge ' + q.difficulty }, q.difficulty)),
        h('div', { class: 'row' }, ui.qtime, cfg.exam ? null : askButton(tutorCtx))),
      h('div', { class: 'qstem', dir: /[؀-ۿ]/.test(q.stem.slice(0, 20)) ? 'auto' : null }, q.stem), ui.opts, fb, actions));
    if (cfg.exam) { /* no tutor during an exam */ } else setContext(tutorCtx());
    ui.tutorCtx = tutorCtx;
    if (input) setTimeout(() => input.focus(), 60);
    paintClocks();
  }

  function choose(key) {
    if (answered || paused) return;
    selected = key;
    ui.opts.querySelectorAll('.option').forEach((b) => { const on = b.dataset.key === key; b.classList.toggle('sel', on); b.setAttribute('aria-checked', on); });
    ui.submit.disabled = false;
    if (!cfg.exam) setContext(ui.tutorCtx());
  }

  function skip() {
    if (answered || !queue.length) return;
    qsw.pause();
    if (skipped.has(cur.id)) { // second skip → record as unanswered
      results.push({ q: cur, sel: null, correct: false, ms: Math.round(qsw.ms), answered: false });
      return next();
    }
    skipped.add(cur.id); queue.push(cur); next();
  }

  function submit(reveal = false) {
    if (answered || paused || ended) return;
    const q = cur;
    let ok, sel = selected, manual = false;
    if (q.type === 'mcq') { if (!sel) return; ok = sel === q.answer; }
    else {
      const v = norm(ui.input.value);
      sel = ui.input.value.trim() || null;
      if (reveal || !v) ok = false;
      else ok = accepts(q).some((a) => a === v || (a.length > 3 && v.length > 3 && (a === v)));
      manual = !ok && !reveal && !!v;
    }
    qsw.pause();
    answered = true;
    const ms = qsw.ms;
    ui.submit.disabled = true; ui.qtime.lastChild.textContent = fmtSecs(ms);
    ui.opts.querySelectorAll('.option').forEach((b) => { b.disabled = true; if (!cfg.exam) { if (b.dataset.key === q.answer) b.classList.add('right'); else if (b.dataset.key === sel) b.classList.add('wrong'); } });
    if (ui.input) ui.input.disabled = true;
    if (manual && !cfg.exam) return selfGrade(q, sel, ms);
    record(q, sel, ok, ms);
  }

  function selfGrade(q, sel, ms) {
    clear(ui.actions);
    ui.fb.append(h('div', { class: 'feedback' }, h('div', { class: 'notice info' }, icon('info', 18), h('div', null, h('b', null, 'Your answer: '), `“${sel}”`, h('br'), h('b', null, 'Recorded answer: '), q.answer, h('br'), 'Free-recall answers can be phrased differently. Be honest — did you mean the same thing?')),
      h('div', { class: 'row wrap' }, h('button', { class: 'btn success', type: 'button', onclick: () => { clear(ui.fb); record(q, sel, true, ms); } }, icon('check', 16), 'Yes, count it correct'), h('button', { class: 'btn danger-ghost', type: 'button', onclick: () => { clear(ui.fb); record(q, sel, false, ms); } }, icon('x', 16), 'No, I was wrong'))));
  }

  function record(q, sel, ok, ms) {
    const res = recordAttempt({ q, sel, correct: ok, ms, mode: cfg.mode });
    results.push({ q, sel, correct: ok, ms: Math.round(ms), answered: true });
    rewards.xp += res.xp; rewards.earned.push(...res.badges); rewards.levelUp ||= res.levelUp; rewards.goal ||= res.goal; rewards.level = res.level;
    if (cfg.exam) rewards.deferred.push(...res.badges);
    paintTop(); paintClocks();
    clear(ui.actions);
    const isLast = !queue.length;
    const nextBtn = h('button', { class: 'btn primary lg', type: 'button', onclick: () => next() }, isLast ? 'Finish & see report' : 'Next question', icon('arrow-right', 18));
    if (cfg.exam) {
      ui.fb.append(h('div', { class: 'verdict', style: { background: 'var(--surface-3)', marginTop: '14px' } }, icon('check', 20), 'Answer recorded', h('span', { class: 'time' }, icon('clock', 14), fmtSecs(ms))));
      ui.actions.append(nextBtn); nextBtn.focus(); return;
    }
    reward({ xp: res.xp, badges: res.badges, levelUp: res.levelUp, level: res.level, goal: res.goal }, ui.qtime);
    const typeAvg = (() => { const a = S.attempts.filter((x) => x.fam === q.family && x.ms); return a.length >= 4 ? avg(a.map((x) => x.ms)) : null; })();
    ui.fb.append(h('div', { class: 'feedback' },
      h('div', { class: 'verdict ' + (ok ? 'ok' : 'no') }, icon(ok ? 'check' : 'x', 22), ok ? 'Correct!' : (q.type === 'mcq' ? 'Incorrect' : 'Not this time'), h('span', { class: 'time' }, icon('clock', 15), `Time: ${fmtSecs(ms)}`, typeAvg ? h('span', { class: 'muted' }, ` · your avg for ${FAMILY_LABEL[q.family]}: ${fmtSecs(typeAvg)}`) : null)),
      ...explainBlocks(q, sel, ok, typeAvg)));
    ui.actions.append(nextBtn, ui.tutorBtn = askButton(ui.tutorCtx));
    setContext(ui.tutorCtx());
    nextBtn.focus({ preventScroll: true });
    ui.fb.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  // --- keyboard: A–D select, Enter submit/next ---
  const onKey = (e) => {
    if (ended || paused || e.metaKey || e.ctrlKey || e.altKey) return;
    const tag = document.activeElement?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (!answered && cur?.type === 'mcq') {
      const idx = 'abcd'.indexOf(e.key.toLowerCase());
      if (idx >= 0 && cur.options[idx]) { choose(cur.options[idx].key); return; }
      if (e.key === 'Enter' && selected) { e.preventDefault(); submit(); }
    }
  };
  document.addEventListener('keydown', onKey);

  let timeUpFired = false;
  function timeUp() {
    if (timeUpFired || ended) return;
    timeUpFired = true;
    if (!answered && cur) {
      if (cur.type === 'mcq' && selected) submit();
      else if (cur.type === 'recall' && ui.input?.value.trim()) { const v = norm(ui.input.value); qsw.pause(); answered = true; record(cur, ui.input.value.trim(), accepts(cur).includes(v), qsw.ms); }
    }
    toast({ title: "Time's up!", text: 'Your session was submitted automatically.', icon: 'clock', kind: 'bad', ms: 6000 });
    finish('time');
  }
  function endEarly() {
    if (!results.length && !answered) { teardown(); location.hash = '#/practice'; return; }
    modal({ title: 'End this session?', body: h('p', { class: 'muted' }, `You have answered ${results.length} of ${total}. Your answers are already saved. You will see a report for what you completed.`), actions: [{ label: 'Keep going' }, { label: 'End & see report', cls: 'primary', onClick: () => finish('manual') }] });
  }

  function teardown() {
    document.body.classList.remove('exam-mode');
    ended = true; clearInterval(tick); document.removeEventListener('keydown', onKey); document.removeEventListener('visibilitychange', onVis); veil.remove(); setContext(null);
  }

  function finish(reason) {
    teardown(); sw.pause(); qsw.pause(); cd?.pause();
    const answeredList = results.filter((r) => r.answered);
    const unanswered = [...(cur && !answered && !results.find((r) => r.q.id === cur.id) ? [cur] : []), ...queue].map((q) => ({ q, unanswered: true }));
    const correct = answeredList.filter((r) => r.correct).length;
    const sess = recordSession({ kind: 'practice', mode: cfg.mode, label: cfg.label, answered: answeredList.length, total, correct, ms: Math.round(sw.ms), avgMs: answeredList.length ? Math.round(avg(answeredList.map((r) => r.ms))) : 0, reason });
    rewards.xp += sess.bonus || 0; rewards.earned.push(...sess.badges); rewards.deferred.push(...sess.badges); rewards.levelUp ||= sess.levelUp;
    report({ root, cfg, results: answeredList, unanswered, total, correct, sw, reason, rewards, sess, retry: () => launch(root, { ...cfg, queue: buildQueue({ mode: cfg.mode === 'browse' || cfg.mode === 'single' ? 'quick' : cfg.mode, n: total }) }) });
  }

  tick = setInterval(() => { if (!paused && !ended) paintClocks(); }, 200);
  sw.start();
  next();
  window.scrollTo({ top: 0 });
  activeTeardown = teardown;
  return teardown;
}

// ======================= REPORT =======================
function report({ root, cfg, results, unanswered, total, correct, sw, reason, rewards, sess }) {
  clear(root);
  const n = results.length, acc = pct(correct, n);
  const tm = timing(results);
  const badges = [...new Map(rewards.earned.map((b) => [b.id, b])).values()];
  const toToast = [...new Map(rewards.deferred.map((b) => [b.id, b])).values()];
  const headline = reason === 'time' ? "Time's up — here is how you did" : acc === 100 && n >= 5 ? 'Perfect score! 🏆' : acc >= 80 ? 'Excellent work' : acc >= 60 ? 'Good progress' : n ? 'Keep practising — this is how you improve' : 'Session ended';
  root.append(h('div', { class: 'page-head' }, h('div', null, h('div', { class: 'eyebrow' }, cfg.label + ' · performance report'), h('h1', null, headline))));

  root.append(h('div', { class: 'card pad-lg report-hero view-enter' },
    h('div', { class: 'score' }, `${correct}`, h('span', { class: 'muted', style: { fontSize: '30px' } }, ` / ${n}`)),
    h('p', { class: 'muted', style: { marginTop: '6px' } }, n ? `${acc}% accuracy` + (unanswered.length ? ` · ${unanswered.length} unanswered` : '') : 'No questions were answered.'),
    h('div', { class: 'row wrap', style: { justifyContent: 'center', marginTop: '16px' } },
      h('span', { class: 'chip-stat' }, icon('clock', 15), 'Total ', h('b', null, fmtClock(sw.ms))),
      h('span', { class: 'chip-stat' }, icon('zap', 15), 'Avg ', h('b', null, tm ? fmtSecs(tm.avg) : '—')),
      h('span', { class: 'chip-stat' }, icon('zap', 15), 'XP ', h('b', null, '+' + rewards.xp)),
      sess.bonus ? h('span', { class: 'chip-stat' }, icon('star', 15), 'Bonus ', h('b', null, '+' + sess.bonus)) : null),
    badges.length ? h('div', { class: 'row wrap', style: { justifyContent: 'center', marginTop: '14px' } }, badges.map((b) => h('span', { class: 'badge primary' }, icon(b.icon, 13), 'Unlocked: ' + b.name))) : null));
  if (toToast.length || (cfg.exam && rewards.levelUp)) reward({ badges: toToast, levelUp: cfg.exam && rewards.levelUp, level: rewards.level });

  if (n) {
    // Speed
    const fast = tm.fastest, slow = tm.slowest;
    root.append(h('div', { class: 'grid g2', style: { marginTop: '16px' } },
      h('div', { class: 'card' }, h('h2', null, 'Timing'),
        h('div', { class: 'col', style: { marginTop: '12px' } },
          timeRow('Average per question', fmtSecs(tm.avg)), timeRow('Median', fmtSecs(tm.median)),
          timeRow('Fastest', fmtSecs(fast.ms), stem(fast.q)), timeRow('Slowest', fmtSecs(slow.ms), stem(slow.q))),
        h('h3', { style: { margin: '18px 0 8px', fontSize: '14px' } }, 'Time per question'), timeStrip(results)),
      h('div', { class: 'card' }, h('h2', null, 'Accuracy vs. speed'), h('p', { class: 'small muted', style: { margin: '4px 0 10px' } }, 'Are you rushing, or taking long on the ones you miss?'),
        speedBuckets(results).map((b) => h('div', { class: 'cat-row' }, h('span', null, b.label, h('span', { class: 'xs muted' }, ` · ${b.n} q`)), bar(b.acc ?? 0, 100, b.acc == null ? '' : tone(b.acc)), h('b', null, b.acc == null ? '—' : b.acc + '%'))),
        speedInsight(results))));
    // by category
    const cats = byKey(results.map((r) => ({ cat: r.q.category, ms: r.ms, correct: r.correct })), (a) => a.cat);
    root.append(h('div', { class: 'card', style: { marginTop: '16px' } }, h('h2', null, 'By category'),
      h('table', { class: 'table', style: { marginTop: '8px' } }, h('thead', null, h('tr', null, ['Category', 'Qs', 'Accuracy', 'Avg time'].map((t) => h('th', null, t)))),
        h('tbody', null, cats.map((c) => h('tr', null, h('td', null, shortCat(c.key)), h('td', null, c.n), h('td', null, h('span', { class: 'badge ' + (c.acc >= 75 ? 'easy' : c.acc >= 50 ? 'medium' : 'hard') }, c.acc + '%')), h('td', null, fmtSecs(c.avgMs))))))));
  }

  // actions
  const wrong = results.filter((r) => !r.correct).map((r) => r.q);
  root.append(h('div', { class: 'row wrap', style: { margin: '20px 0' } },
    wrong.length ? h('button', { class: 'btn primary', type: 'button', onclick: () => launch(root, { mode: 'mistakes', label: 'Mistake Review', queue: shuffle(wrong) }) }, icon('refresh', 16), `Redo ${wrong.length} missed`) : null,
    h('a', { class: 'btn' + (wrong.length ? '' : ' primary'), href: '#/practice' }, 'New session'), h('a', { class: 'btn', href: '#/' }, 'Dashboard'), h('a', { class: 'btn', href: '#/progress' }, icon('chart', 16), 'All my stats')));

  // review every question with full explanations
  if (n || unanswered.length) {
    root.append(h('h2', { style: { margin: '24px 0 12px' } }, cfg.exam ? 'Answer review' : 'Review your answers'));
    const list = h('div', { class: 'col' });
    [...results, ...unanswered].forEach((r, i) => {
      const q = r.q;
      const d = h('details', { class: 'card', style: { padding: '0' } },
        h('summary', { style: { padding: '14px 16px', cursor: 'pointer', display: 'flex', gap: '12px', alignItems: 'center', listStyle: 'none' } },
          h('span', { class: 'dot ' + (r.unanswered ? '' : r.correct ? 'ok' : 'no'), style: r.unanswered ? { background: 'var(--line-strong)' } : null }),
          h('span', { class: 'grow small', style: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, `${i + 1}. ${q.stem.replace(/\s+/g, ' ')}`),
          h('span', { class: 'xs muted' }, r.unanswered ? 'unanswered' : fmtSecs(r.ms))),
        h('div', { class: 'stack', style: { padding: '0 16px 16px' } },
          h('p', { class: 'qstem', style: { fontSize: '17px', margin: '4px 0 0' } }, q.stem),
          q.type === 'mcq' ? h('div', { class: 'small' }, q.options.map((o) => h('div', null, `${o.key}. ${o.text}`, o.key === q.answer ? ' ✓' : '', o.key === r.sel && o.key !== q.answer ? ' ✗ (your answer)' : ''))) : (r.sel ? h('div', { class: 'small' }, 'Your answer: ', h('b', null, r.sel)) : null),
          ...explainBlocks(q, r.sel, r.correct),
          askButton(() => ({ kind: 'question', id: q.id, answered: !r.unanswered, selected: r.sel, correct: r.correct, timeMs: r.ms }))));
      list.append(d);
    });
    root.append(list);
  }
  window.scrollTo({ top: 0 });
}

const stem = (a) => { const q = D.qById.get(a.qid) || a.q; return q ? q.stem.replace(/\s+/g, ' ').slice(0, 60) : ''; };
function timeRow(label, val, sub) {
  return h('div', { class: 'row between' }, h('div', null, h('div', { class: 'small' }, label), sub ? h('div', { class: 'xs muted', style: { maxWidth: '28ch', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, sub) : null), h('b', { style: { font: '600 20px var(--font-display)' } }, val));
}
function timeStrip(results) {
  const max = Math.max(...results.map((r) => r.ms), 1000);
  return h('div', { style: { display: 'flex', alignItems: 'flex-end', gap: '3px', height: '70px' }, role: 'img', 'aria-label': 'Time spent on each question; green correct, red incorrect' },
    results.map((r, i) => h('div', { title: `Q${i + 1}: ${fmtSecs(r.ms)} — ${r.correct ? 'correct' : 'incorrect'}`, style: { flex: 1, maxWidth: '22px', minWidth: '4px', height: Math.max(6, (r.ms / max) * 100) + '%', borderRadius: '4px 4px 2px 2px', background: r.correct ? 'var(--success)' : 'var(--danger)' } })));
}
function speedInsight(results) {
  if (results.length < 4) return h('p', { class: 'xs muted', style: { marginTop: '10px' } }, 'Answer a few more questions to see a speed insight.');
  const m = median(results.map((r) => r.ms));
  const fast = results.filter((r) => r.ms <= m), slow = results.filter((r) => r.ms > m);
  const fa = pct(fast.filter((r) => r.correct).length, fast.length), sa = slow.length ? pct(slow.filter((r) => r.correct).length, slow.length) : fa;
  const msg = fa + 8 < sa ? 'You score better when you slow down — read each option fully before answering.' : sa + 8 < fa ? 'Your quicker answers are more accurate — long deliberation may be causing second-guessing. Trust your first read.' : 'Your accuracy is steady whether you answer quickly or slowly.';
  return h('p', { class: 'small', style: { marginTop: '12px', padding: '10px 12px', background: 'var(--primary-soft)', color: 'var(--primary)', borderRadius: '10px' } }, `Faster half: ${fa}% · slower half: ${sa}%. ${msg}`);
}
