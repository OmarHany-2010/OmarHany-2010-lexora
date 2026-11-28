import { h, icon, bar, ring, empty, modal, speak, shuffle, sample, clear, debounce, toast, fmtClock, pct, tone, esc } from '../ui.js';
import { S, recordVocab, recordSession } from '../store.js';
import { D, categories, shortCat, blankExample } from '../data.js';
import { status, vstate, isDue, grade, counts, buildDeck, struggling } from '../srs.js';
import { askButton, setContext } from '../tutor.js';
import { reward } from '../celebrate.js';
import { Stopwatch } from '../timer.js';

const TABS = [['', 'Library', 'book'], ['flashcards', 'Flashcards', 'layers'], ['quiz', 'Quiz', 'zap'], ['match', 'Matching', 'grid'], ['fill', 'Fill in the blank', 'edit']];

export function mount(root, { sub, query }) {
  const c = counts();
  const body = h('div');
  root.append(
    h('div', { class: 'page-head' }, h('div', null, h('h1', null, 'Vocabulary'), h('p', null, `${D.vocab.length} words and phrasal verbs from your PDFs, each with a definition, Arabic, examples and synonyms.`)),
      c.due ? h('a', { class: 'btn primary', href: '#/vocab/flashcards?deck=due' }, icon('repeat', 18), `Review ${c.due} due`) : null),
    h('div', { class: 'tabs', role: 'tablist', style: { marginBottom: '18px' } }, TABS.map(([id, label, ic]) => h('a', { href: '#/vocab' + (id ? '/' + id : ''), role: 'tab', class: 'tab' + (sub === id ? ' active' : ''), style: { textDecoration: 'none' } }, icon(ic, 16), label))),
    body);
  const fn = { flashcards, quiz, match, fill }[sub] || library;
  return fn(body, query);
}

// ---------- shared helpers ----------
const DIFFS = ['easy', 'medium', 'hard'];
const arabicOn = () => S.settings.showArabic;
const diffBadge = (d) => h('span', { class: 'badge ' + d }, d);
const mastery = (id) => { const b = vstate(id).box; return h('span', { class: 'mastery', title: `Memory strength ${b}/5` }, [1, 2, 3, 4, 5].map((i) => h('i', { class: i <= b ? 'on' : '' }))); };

function wordFilter(words, f) {
  const q = (f.q || '').trim().toLowerCase();
  return words.filter((w) => (!f.cat || w.category === f.cat) && (!f.diff || w.difficulty === f.diff)
    && (!f.status || (f.status === 'due' ? isDue(w.id) : f.status === 'struggling' ? struggling(w.id) : status(w.id) === f.status))
    && (!q || w.word.toLowerCase().includes(q) || w.definition.toLowerCase().includes(q) || (w.arabic || '').includes(q) || (w.synonyms || []).some((s) => s.toLowerCase().includes(q))));
}
const catSelect = (value, onchange) => h('select', { class: 'select', 'aria-label': 'Category', onchange: (e) => onchange(e.target.value) },
  h('option', { value: '' }, 'All categories'), categories('v').map((c) => h('option', { value: c.name, selected: value === c.name }, `${c.name} (${c.count})`)));

function wordModal(w) {
  const st = vstate(w.id);
  const ctxSet = () => ({ kind: 'word', id: w.id });
  const sec = (title, kids) => h('div', { class: 'xblock' }, h('h4', null, title), kids);
  modal({
    title: null, wide: true,
    body: h('div', { class: 'stack' },
      h('div', { class: 'row between wrap' }, h('div', null, h('div', { style: { font: '600 32px var(--font-display)' } }, w.word), h('div', { class: 'muted small' }, w.pos + (w.separable != null ? ` · separable: ${w.separable}` : ''))),
        h('div', { class: 'row' }, diffBadge(w.difficulty), h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Pronounce', onclick: () => speak(w.word) || toast({ title: 'Speech is not supported on this device', icon: 'volume' }) }, icon('volume', 18)))),
      sec('Definition', h('p', null, w.definition)),
      arabicOn() && w.arabic ? sec('Arabic', h('p', { class: 'ar', lang: 'ar', style: { fontSize: '20px' } }, w.arabic)) : null,
      sec('Examples', h('div', { class: 'col' }, w.examples.map((e) => h('div', { class: 'flash-ex ex', style: { padding: '8px 12px', borderLeft: '3px solid var(--primary)', background: 'var(--surface-3)', borderRadius: '0 8px 8px 0' } }, e)))),
      w.synonyms?.length || w.antonyms?.length ? h('div', { class: 'grid g2' },
        w.synonyms?.length ? sec('Synonyms', h('div', { class: 'row wrap' }, w.synonyms.map((s) => h('span', { class: 'badge primary' }, s)))) : null,
        w.antonyms?.length ? sec('Antonyms', h('div', { class: 'row wrap' }, w.antonyms.map((s) => h('span', { class: 'badge' }, s)))) : null) : null,
      w.reviewFlag ? h('div', { class: 'notice' }, icon('flag', 18), h('div', null, h('b', null, 'Flagged for review. '), w.reviewNote)) : null,
      h('div', { class: 'row between wrap small muted' }, h('span', null, `${w.category} · ${w.source} (${w.sourceRef})`), h('span', { class: 'row' }, mastery(w.id), st.seen ? `Seen ${st.seen}×` : 'Not studied yet')),
      h('div', null, askButton(ctxSet, 'Ask AI Tutor about this word'))),
    actions: [{ label: 'Close', cls: 'primary' }],
  });
}

// ---------- Library ----------
function library(root) {
  const c = counts();
  const f = { q: '', cat: '', diff: '', status: '' };
  let shown = 48;
  const list = h('div', { class: 'auto-grid' }), meta = h('div', { class: 'small muted' }), more = h('div', { style: { textAlign: 'center', marginTop: '16px' } });
  const paint = () => {
    const words = wordFilter(D.vocab, f);
    clear(list); clear(more);
    meta.textContent = `${words.length} of ${D.vocab.length} words`;
    if (!words.length) { list.append(empty({ icon: 'search', title: 'No words match', text: 'Try a different search or clear the filters.' })); list.style.display = 'block'; return; }
    list.style.display = '';
    words.slice(0, shown).forEach((w) => list.append(h('button', { class: 'card hover vcard', type: 'button', style: { textAlign: 'left', font: 'inherit', color: 'inherit' }, onclick: () => wordModal(w) },
      h('div', { class: 'row between' }, h('span', { class: 'w' }, w.word), diffBadge(w.difficulty)),
      h('div', { class: 'xs muted' }, w.pos), h('div', { class: 'def', style: { display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' } }, w.definition),
      arabicOn() && w.arabic ? h('div', { class: 'ar', lang: 'ar', style: { fontSize: '15px', color: 'var(--text-2)' } }, w.arabic) : null,
      h('div', { class: 'row between', style: { marginTop: '4px' } }, mastery(w.id), w.reviewFlag ? h('span', { class: 'badge flag' }, icon('flag', 12), 'review') : h('span', { class: 'xs muted' }, shortCat(w.category).replace('Phrasal Verbs: ', '').slice(0, 22))))));
    if (words.length > shown) more.append(h('button', { class: 'btn', type: 'button', onclick: () => { shown += 48; paint(); } }, `Show more (${words.length - shown})`));
  };
  const chip = (label, val) => h('button', { type: 'button', class: 'pill' + (f.status === val ? ' on' : ''), onclick: (e) => { f.status = f.status === val ? '' : val; shown = 48; $$pills(); paint(); } }, label);
  const pills = [['New', 'new'], ['Learning', 'learning'], ['Mastered', 'mastered'], ['Due', 'due'], ['Struggling', 'struggling']];
  const pillRow = h('div', { class: 'row wrap' });
  const $$pills = () => { clear(pillRow); pills.forEach(([l, v]) => pillRow.append(chip(l, v))); };
  $$pills();
  root.append(
    h('div', { class: 'grid g4', style: { marginBottom: '16px' } },
      mini('Mastered', c.mastered, 'award'), mini('Learning', c.learning, 'brain'), mini('New', c.fresh, 'sparkles'), mini('Due now', c.due, 'repeat')),
    h('div', { class: 'card flat', style: { marginBottom: '16px' } }, h('div', { class: 'row between small' }, h('span', null, 'Overall mastery'), h('b', null, `${pct(c.mastered, c.total)}%`)), bar(c.mastered, c.total, 'ok')),
    h('div', { class: 'filters', style: { marginBottom: '10px' } },
      h('input', { class: 'input', type: 'search', placeholder: 'Search word, meaning, Arabic or synonym…', 'aria-label': 'Search vocabulary', oninput: debounce((e) => { f.q = e.target.value; shown = 48; paint(); }, 150) }),
      catSelect('', (v) => { f.cat = v; shown = 48; paint(); }),
      h('select', { class: 'select', 'aria-label': 'Difficulty', onchange: (e) => { f.diff = e.target.value; shown = 48; paint(); } }, h('option', { value: '' }, 'All levels'), DIFFS.map((d) => h('option', { value: d }, d[0].toUpperCase() + d.slice(1))))),
    pillRow, h('div', { style: { margin: '12px 0' } }, meta), list, more);
  paint();
}
const mini = (l, v, ic) => h('div', { class: 'card stat' }, h('div', { class: 'l' }, icon(ic, 15), l), h('div', { class: 'v' }, v));

// ---------- finishing screen shared by modes ----------
function finish(root, { title, sub, score, stats, again, extra }) {
  clear(root);
  root.append(h('div', { class: 'card pad-lg report-hero view-enter' },
    h('div', { class: 'eyebrow' }, title), h('div', { class: 'score', style: { margin: '10px 0' } }, score), h('p', { class: 'muted' }, sub),
    h('div', { class: 'row wrap', style: { justifyContent: 'center', margin: '18px 0' } }, stats.map(([l, v]) => h('span', { class: 'chip-stat' }, `${l}: `, h('b', null, v)))),
    extra || null,
    h('div', { class: 'row wrap', style: { justifyContent: 'center', marginTop: '12px' } }, h('button', { class: 'btn primary', type: 'button', onclick: again }, icon('refresh', 16), 'Go again'), h('a', { class: 'btn', href: '#/vocab' }, 'Back to library'), h('a', { class: 'btn', href: '#/' }, 'Dashboard'))));
}

// ---------- Flashcards ----------
function flashcards(root, query) {
  let off = () => {};
  const setup = () => {
    off();
    const o = { deck: query.deck || 'smart', cat: '', diff: '', size: 15 };
    const c = counts();
    const decks = [['smart', 'Smart mix', 'Due words first, then new ones'], ['due', `Due (${c.due})`, 'Spaced-repetition reviews'], ['new', `New (${c.fresh})`, 'Words you have not studied'], ['struggling', 'Struggling', 'Words you keep forgetting'], ['all', 'Everything', 'All words, random order']];
    const startBtn = () => start(o);
    if (query.deck) { query = {}; return startBtn(); }
    clear(root);
    const deckEls = h('div', { class: 'auto-grid' });
    const paintDecks = () => { clear(deckEls); decks.forEach(([id, l, d]) => deckEls.append(h('button', { type: 'button', class: 'card hover', style: { textAlign: 'left', font: 'inherit', color: 'inherit', borderColor: o.deck === id ? 'var(--primary)' : '', background: o.deck === id ? 'var(--primary-soft)' : '' }, onclick: () => { o.deck = id; paintDecks(); } }, h('b', null, l), h('div', { class: 'small muted' }, d)))); };
    paintDecks();
    root.append(h('div', { class: 'card pad-lg stack' }, h('h2', null, 'Choose a deck'), deckEls,
      h('div', { class: 'grid g3' },
        h('div', { class: 'field' }, h('label', null, 'Category'), catSelect('', (v) => (o.cat = v))),
        h('div', { class: 'field' }, h('label', null, 'Difficulty'), h('select', { class: 'select', onchange: (e) => (o.diff = e.target.value) }, h('option', { value: '' }, 'All levels'), DIFFS.map((d) => h('option', { value: d }, d)))),
        h('div', { class: 'field' }, h('label', null, 'Cards'), h('select', { class: 'select', onchange: (e) => (o.size = +e.target.value) }, [10, 15, 25, 40].map((n) => h('option', { value: n, selected: n === 15 }, n))))),
      h('button', { class: 'btn primary lg', type: 'button', onclick: startBtn }, icon('play', 18), 'Start session')));
  };

  function start(o) {
    let words = wordFilter(D.vocab, { cat: o.cat, diff: o.diff });
    if (o.deck === 'due') words = words.filter((w) => isDue(w.id));
    else if (o.deck === 'new') words = words.filter((w) => status(w.id) === 'new');
    else if (o.deck === 'struggling') words = words.filter((w) => struggling(w.id));
    const queue = o.deck === 'all' ? shuffle(words).slice(0, o.size) : o.deck === 'new' ? shuffle(words).slice(0, o.size) : buildDeck(words, o.size);
    if (!queue.length) {
      clear(root);
      root.append(h('div', { class: 'card' }, empty({ icon: 'check', title: o.deck === 'due' ? 'Nothing is due right now 🎉' : o.deck === 'struggling' ? 'No struggling words' : 'No cards in this deck', text: o.deck === 'due' ? 'Come back later — reviews appear right before you would forget them.' : 'Try a different deck or filter.', action: h('button', { class: 'btn primary', type: 'button', onclick: () => { query = {}; setup(); } }, 'Choose another deck') })));
      return;
    }
    const total = queue.length, requeued = new Set();
    let done = 0, known = 0, learning = 0, xp = 0, flipped = false, cur = null, locked = false;
    const sw = new Stopwatch().start();
    const progress = h('div'), counter = h('span', { class: 'small muted' });
    const scene = h('div', { class: 'scene' }), actions = h('div', { class: 'flash-actions' });
    clear(root);
    root.append(h('div', { class: 'row between', style: { maxWidth: '640px', margin: '0 auto 12px' } }, h('span', { class: 'small muted' }, 'Tap card to flip · ← still learning · → know it'), counter), h('div', { style: { maxWidth: '640px', margin: '0 auto 16px' } }, progress), scene, actions);

    const flip = () => { flipped = !flipped; scene.firstChild?.classList.toggle('flipped', flipped); };
    const next = () => {
      if (!queue.length) return end();
      cur = queue.shift(); flipped = false; locked = false;
      clear(progress); progress.append(bar(done, total));
      counter.textContent = `${done} of ${total} done`;
      const w = cur;
      const front = h('div', { class: 'face front' }, h('span', { class: 'badge' }, w.pos), h('div', { class: 'big' }, w.word),
        h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Pronounce ' + w.word, onclick: (e) => { e.stopPropagation(); speak(w.word); } }, icon('volume', 18)), h('div', { class: 'hint' }, 'Think of the meaning, then tap to flip'));
      const back = h('div', { class: 'face back' },
        h('div', { class: 'row between' }, h('b', { style: { font: '600 22px var(--font-display)' } }, w.word), diffBadge(w.difficulty)),
        h('p', null, w.definition),
        arabicOn() && w.arabic ? h('p', { class: 'ar', lang: 'ar', style: { fontSize: '22px', textAlign: 'right' } }, w.arabic) : null,
        h('div', { class: 'col' }, w.examples.slice(0, 2).map((e) => h('div', { class: 'ex' }, e))),
        w.synonyms?.length ? h('div', { class: 'small' }, h('b', null, 'Synonyms: '), w.synonyms.slice(0, 5).join(', ')) : null,
        w.antonyms?.length ? h('div', { class: 'small' }, h('b', null, 'Antonyms: '), w.antonyms.slice(0, 4).join(', ')) : null,
        w.reviewFlag ? h('div', { class: 'notice xs' }, icon('flag', 14), w.reviewNote) : null,
        h('div', { onclick: (e) => e.stopPropagation() }, askButton(() => ({ kind: 'word', id: w.id }), 'Ask AI Tutor')));
      const card = h('div', { class: 'flash', tabindex: '0', role: 'button', 'aria-label': 'Flashcard. Press space to flip.', onclick: () => { if (!moved) flip(); } }, front, back);
      attachSwipe(card);
      clear(scene); scene.append(card);
      setContext({ kind: 'word', id: w.id });
    };
    let moved = false;
    function attachSwipe(card) {
      let x0 = null;
      card.addEventListener('pointerdown', (e) => { x0 = e.clientX; moved = false; });
      card.addEventListener('pointermove', (e) => { if (x0 == null) return; const dx = e.clientX - x0; if (Math.abs(dx) > 10) { moved = true; card.style.transform = `${flipped ? 'rotateY(180deg) ' : ''}translateX(${dx * (flipped ? -1 : 1)}px) rotate(${(dx / 30) * (flipped ? -1 : 1)}deg)`; } });
      const end = (e) => { if (x0 == null) return; const dx = e.clientX - x0; x0 = null; card.style.transform = ''; if (moved && Math.abs(dx) > 90) answer(dx > 0); setTimeout(() => (moved = false), 50); };
      card.addEventListener('pointerup', end); card.addEventListener('pointercancel', () => { x0 = null; card.style.transform = ''; });
    }
    function answer(isKnown) {
      if (locked || !cur) return; locked = true;
      const w = cur;
      grade(w.id, isKnown);
      const gain = isKnown ? 5 : 2; xp += gain;
      const res = recordVocab({ id: w.id, kind: 'flash', ok: isKnown, xp: gain });
      reward(res, document.querySelector('.flash-actions .btn'));
      if (isKnown) { known++; done++; } else { learning++; if (!requeued.has(w.id)) { requeued.add(w.id); queue.push(w); } else done++; }
      next();
    }
    function end() {
      document.removeEventListener('keydown', onKey);
      const res = recordSession({ kind: 'vocab', mode: 'flashcards', answered: known + learning, correct: known, ms: Math.round(sw.ms) });
      reward(res);
      finish(root, { title: 'Session complete', score: `${known}/${known + learning}`, sub: known === known + learning ? 'You knew every card on the first try. Brilliant!' : 'Cards you missed will return sooner thanks to spaced repetition.', stats: [['Know it', known], ['Still learning', learning], ['XP', '+' + xp], ['Time', fmtClock(sw.ms)]], again: () => { query = {}; setup(); } });
      setContext(null);
    }
    const onKey = (e) => {
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;
      if (e.key === ' ' || e.key === 'Enter') { if (document.activeElement?.tagName === 'BUTTON') return; e.preventDefault(); flip(); }
      else if (e.key === 'ArrowRight') answer(true); else if (e.key === 'ArrowLeft') answer(false);
    };
    document.addEventListener('keydown', onKey);
    off = () => { document.removeEventListener('keydown', onKey); setContext(null); };
    actions.append(h('button', { class: 'btn danger-ghost', type: 'button', onclick: () => answer(false) }, icon('refresh', 18), 'Still learning'), h('button', { class: 'btn success', type: 'button', onclick: () => answer(true) }, icon('check', 18), 'Know it'));
    next();
  }
  setup();
  return () => off();
}

// ---------- Quiz ----------
function distractors(w, n, pick) {
  const same = D.vocab.filter((x) => x.id !== w.id && x.pos === w.pos);
  const pool = shuffle([...shuffle(same).slice(0, 25), ...sample(D.vocab.filter((x) => x.id !== w.id), 12)]);
  const out = [], seen = new Set([pick(w)]);
  for (const x of pool) { const t = pick(x); if (t && !seen.has(t)) { seen.add(t); out.push(x); if (out.length === n) break; } }
  return out;
}
function makeQuizItem(w) {
  const kinds = ['def', 'word'];
  if (w.arabic && arabicOn()) kinds.push('ar');
  if (w.synonyms?.length) kinds.push('syn');
  if (blankExample(w)) kinds.push('cloze');
  const kind = kinds[Math.floor(Math.random() * kinds.length)];
  const wordOf = (x) => x.word, defOf = (x) => x.definition;
  let prompt, pickFn = wordOf, label = 'Which word matches this meaning?', extra = null;
  if (kind === 'def') prompt = w.definition;
  else if (kind === 'ar') { prompt = w.arabic; label = 'Which word means this?'; extra = 'ar'; }
  else if (kind === 'syn') { prompt = w.synonyms[0]; label = 'Which word or phrase is closest in meaning to…'; }
  else if (kind === 'cloze') { const b = blankExample(w); prompt = b.before + '______' + b.after; label = 'Choose the word that completes the sentence'; }
  else { prompt = w.word; pickFn = defOf; label = 'Choose the correct definition'; }
  const wrong = distractors(w, 3, pickFn);
  if (wrong.length < 3) return null;
  const options = shuffle([w, ...wrong]).map((x) => ({ id: x.id, text: pickFn(x) }));
  return { w, kind, prompt, label, options, extra };
}

function quiz(root) {
  let off = () => {};
  const begin = () => {
    off();
    const deck = buildDeck(D.vocab, 40), items = [];
    for (const w of shuffle(deck)) { const it = makeQuizItem(w); if (it) items.push(it); if (items.length === 10) break; }
    let i = 0, correct = 0, xp = 0, answered = false;
    const sw = new Stopwatch().start();
    const body = h('div');
    clear(root); root.append(body);
    const render = () => {
      answered = false;
      const it = items[i]; clear(body);
      const opts = h('div', { class: 'opt-grid' });
      const fb = h('div');
      const nextBtn = h('button', { class: 'btn primary', type: 'button', onclick: () => { i++; i < items.length ? render() : endQuiz(); } }, i === items.length - 1 ? 'See results' : 'Next', icon('arrow-right', 16));
      it.options.forEach((o, idx) => {
        const b = h('button', { class: 'option', type: 'button', 'data-id': o.id, onclick: () => choose(o, b) }, h('span', { class: 'k' }, 'ABCD'[idx]), h('span', { class: 't' }, o.text));
        opts.append(b);
      });
      const choose = (o) => {
        if (answered) return; answered = true;
        const ok = o.id === it.w.id; if (ok) correct++;
        opts.querySelectorAll('.option').forEach((b) => { b.disabled = true; if (b.dataset.id === it.w.id) b.classList.add('right'); else if (b.dataset.id === o.id) b.classList.add('wrong'); });
        grade(it.w.id, ok);
        const gain = ok ? 4 : 1; xp += gain;
        reward(recordVocab({ id: it.w.id, kind: 'quiz', ok, xp: gain }), opts);
        fb.append(h('div', { class: 'feedback' }, h('div', { class: 'verdict ' + (ok ? 'ok' : 'no') }, icon(ok ? 'check' : 'x', 20), ok ? 'Correct!' : 'Not quite'),
          h('div', { class: 'xblock' }, h('h4', null, 'Answer'), h('b', null, it.w.word), ' — ', it.w.definition, arabicOn() && it.w.arabic ? h('div', { class: 'ar', lang: 'ar' }, it.w.arabic) : null, h('div', { class: 'small muted', style: { marginTop: '6px' } }, '“' + it.w.examples[0] + '”')),
          h('div', { class: 'row between' }, askButton(() => ({ kind: 'word', id: it.w.id })), nextBtn)));
        setContext({ kind: 'word', id: it.w.id });
        nextBtn.focus();
      };
      body.append(h('div', { class: 'card qcard' },
        h('div', { class: 'row between' }, h('span', { class: 'badge primary' }, `Question ${i + 1} / ${items.length}`), h('span', { class: 'small muted' }, `${correct} correct`)), bar(i, items.length),
        h('div', { class: 'eyebrow', style: { marginTop: '16px' } }, it.label),
        h('div', { class: 'qstem' + (it.extra === 'ar' ? ' ar' : ''), lang: it.extra === 'ar' ? 'ar' : null }, it.prompt), opts, fb));
    };
    const keyHandler = (e) => { const idx = 'abcd'.indexOf(e.key.toLowerCase()); if (idx >= 0 && !e.metaKey && !e.ctrlKey && !['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName)) body.querySelectorAll('.option')[idx]?.click(); };
    document.addEventListener('keydown', keyHandler);
    off = () => { document.removeEventListener('keydown', keyHandler); setContext(null); };
    function endQuiz() {
      reward(recordSession({ kind: 'vocab', mode: 'quiz', answered: items.length, correct, ms: Math.round(sw.ms) }));
      finish(root, { title: 'Vocabulary quiz', score: `${correct}/${items.length}`, sub: correct === items.length ? 'Perfect round!' : 'Words you missed are scheduled to come back soon.', stats: [['Accuracy', pct(correct, items.length) + '%'], ['XP', '+' + xp], ['Time', fmtClock(sw.ms)]], again: begin });
      setContext(null);
    }
    if (items.length < 4) { root.append(empty({ title: 'Not enough words', icon: 'alert' })); return; }
    render();
  };
  begin();
  return () => off();
}

// ---------- Matching ----------
function match(root) {
  let stopTimer = () => {};
  const round = () => {
    stopTimer();
    const short = D.vocab.filter((w) => w.definition.length <= 80);
    const words = sample(buildDeck(short, 30), 6);
    const lefts = shuffle(words), rights = shuffle(words);
    let selL = null, selR = null, doneN = 0, mistakes = 0;
    const errors = new Map(), sw = new Stopwatch().start();
    const timerEl = h('span', { class: 'stopwatch' }, icon('clock', 15), '0:00'), mistakeEl = h('span', { class: 'chip-stat' }, 'Mistakes: 0');
    stopTimer = (() => { const id = setInterval(() => (timerEl.lastChild.textContent = fmtClock(sw.ms)), 500); return () => clearInterval(id); })();
    const tiles = {};
    const mk = (w, side) => { const t = h('button', { type: 'button', class: 'mtile' + (side === 'L' ? ' word' : ''), onclick: () => pick(w, side) }, side === 'L' ? w.word : w.definition); tiles[side + w.id] = t; return t; };
    function pick(w, side) {
      if (side === 'L') { if (selL) tiles['L' + selL.id].classList.remove('sel'); selL = w; tiles['L' + w.id].classList.add('sel'); }
      else { if (selR) tiles['R' + selR.id].classList.remove('sel'); selR = w; tiles['R' + w.id].classList.add('sel'); }
      if (selL && selR) {
        const a = selL, b = selR; selL = selR = null;
        const ta = tiles['L' + a.id], tb = tiles['R' + b.id];
        if (a.id === b.id) { ta.classList.remove('sel'); tb.classList.remove('sel'); ta.classList.add('done'); tb.classList.add('done'); doneN++; if (doneN === words.length) setTimeout(end, 500); }
        else { mistakes++; errors.set(a.id, (errors.get(a.id) || 0) + 1); mistakeEl.textContent = 'Mistakes: ' + mistakes; [ta, tb].forEach((t) => { t.classList.remove('sel'); t.classList.add('bad'); setTimeout(() => t.classList.remove('bad'), 450); }); }
      }
    }
    function end() {
      stopTimer(); sw.pause();
      let xp = 0;
      for (const w of words) { const clean = !errors.get(w.id); grade(w.id, clean); const g = clean ? 4 : 1; xp += g; recordVocab({ id: w.id, kind: 'match', ok: clean, xp: g }); }
      const bonus = Math.max(0, 10 - mistakes * 2); xp += bonus;
      const res = recordSession({ kind: 'vocab', mode: 'match', answered: words.length, correct: words.length - errors.size, ms: Math.round(sw.ms) });
      reward({ ...res, xp: 0 }); toast({ title: `+${xp} XP`, text: bonus ? `Includes a +${bonus} accuracy bonus` : '', icon: 'zap', kind: 'ok' });
      finish(root, { title: 'Matching complete', score: fmtClock(sw.ms), sub: mistakes ? `${mistakes} mismatch${mistakes > 1 ? 'es' : ''} — the tricky words will return in your reviews.` : 'Flawless — no mismatches!', stats: [['Mistakes', mistakes], ['Pairs', words.length], ['XP', '+' + xp]], again: round });
    }
    clear(root);
    root.append(h('div', { class: 'card' }, h('div', { class: 'row between wrap', style: { marginBottom: '14px' } }, h('div', null, h('h2', null, 'Match each word to its meaning'), h('p', { class: 'small muted' }, 'Tap a word, then tap its definition.')), h('div', { class: 'row' }, timerEl, mistakeEl)),
      h('div', { class: 'match-board' }, h('div', { class: 'match-col' }, lefts.map((w) => mk(w, 'L'))), h('div', { class: 'match-col' }, rights.map((w) => mk(w, 'R'))))));
  };
  round();
  return () => stopTimer();
}

// ---------- Fill in the blank ----------
function fill(root) {
  const begin = () => {
    const items = [];
    for (const w of shuffle(buildDeck(D.vocab, 40))) { const b = blankExample(w); if (b) items.push({ w, b }); if (items.length === 10) break; }
    let i = 0, correct = 0, xp = 0;
    const sw = new Stopwatch().start();
    const render = () => {
      const { w, b } = items[i]; let hinted = 0, answered = false;
      const input = h('input', { class: 'input recall-input', type: 'text', autocomplete: 'off', autocapitalize: 'none', spellcheck: 'false', placeholder: 'Type the missing word or phrase', 'aria-label': 'Your answer' });
      const blank = h('span', { class: 'blank' }, '    ');
      const fb = h('div'), hintBtn = h('button', { class: 'btn sm', type: 'button', onclick: () => { if (answered) return; hinted++; const a = b.answer; blank.textContent = a.slice(0, hinted) + '…'; if (hinted >= a.length) hintBtn.disabled = true; } }, icon('bulb', 15), 'Hint');
      const check = () => {
        if (answered) return;
        const v = input.value.trim().toLowerCase().replace(/\s+/g, ' ');
        if (!v) { input.focus(); return; }
        answered = true; input.disabled = true; hintBtn.disabled = true; checkBtn.disabled = true;
        const ok = b.forms.includes(v); if (ok) correct++;
        blank.textContent = b.answer; blank.classList.add(ok ? 'ok' : 'no');
        grade(w.id, ok && hinted === 0 ? true : ok && hinted > 0 ? true : false);
        const gain = ok ? (hinted ? 3 : 6) : 1; xp += gain;
        reward(recordVocab({ id: w.id, kind: 'fill', ok, xp: gain }), input);
        fb.append(h('div', { class: 'feedback' }, h('div', { class: 'verdict ' + (ok ? 'ok' : 'no') }, icon(ok ? 'check' : 'x', 20), ok ? 'Correct!' : h('span', null, 'The answer is ', h('b', null, b.answer))),
          h('div', { class: 'xblock' }, h('b', null, w.word), ' — ', w.definition),
          h('div', { class: 'row between' }, askButton(() => ({ kind: 'word', id: w.id })), nextBtn)));
        setContext({ kind: 'word', id: w.id }); nextBtn.focus();
      };
      const checkBtn = h('button', { class: 'btn primary', type: 'button', onclick: check }, 'Check');
      const nextBtn = h('button', { class: 'btn primary', type: 'button', onclick: () => { i++; i < items.length ? render() : endFill(); } }, i === items.length - 1 ? 'See results' : 'Next', icon('arrow-right', 16));
      input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); check(); } });
      clear(root);
      root.append(h('div', { class: 'card qcard' },
        h('div', { class: 'row between' }, h('span', { class: 'badge primary' }, `Sentence ${i + 1} / ${items.length}`), h('span', { class: 'small muted' }, `${correct} correct`)), bar(i, items.length),
        h('div', { class: 'eyebrow', style: { marginTop: '16px' } }, 'Complete the sentence'),
        h('p', { class: 'fill-sentence', style: { margin: '12px 0 16px' } }, b.before, blank, b.after),
        h('div', { class: 'notice info', style: { marginBottom: '14px' } }, icon('bulb', 18), h('div', null, h('b', null, 'Clue: '), w.definition, arabicOn() && w.arabic ? h('span', { class: 'ar', lang: 'ar' }, '  ·  ' + w.arabic) : null)),
        h('div', { class: 'row wrap' }, h('div', { class: 'grow' }, input), checkBtn, hintBtn), fb));
      setTimeout(() => input.focus(), 50);
    };
    function endFill() {
      reward(recordSession({ kind: 'vocab', mode: 'fill', answered: items.length, correct, ms: Math.round(sw.ms) }));
      finish(root, { title: 'Fill in the blank', score: `${correct}/${items.length}`, sub: correct >= items.length * 0.8 ? 'Excellent command of these words in context.' : 'Reading the sentences aloud helps words stick.', stats: [['Accuracy', pct(correct, items.length) + '%'], ['XP', '+' + xp], ['Time', fmtClock(sw.ms)]], again: begin });
      setContext(null);
    }
    if (items.length < 3) { clear(root); root.append(empty({ title: 'Not enough sentences', icon: 'alert' })); return; }
    render();
  };
  begin();
  return () => setContext(null);
}
