import { h, icon } from '../ui.js';
import { D, WATERMARK } from '../data.js';

export async function mount(root) {
  const q = D.questions, v = D.vocab;
  const n = (f) => q.filter(f).length;
  const flagged = n((x) => x.reviewFlag), derived = n((x) => x.answerSource === 'derived'), student = n((x) => x.answerSource === 'student-note');
  const ai = h('span', { class: 'badge' }, 'checking…');
  fetch('/api/health').then((r) => r.json()).then((j) => { ai.className = 'badge ' + (j.ai === 'live' ? 'easy' : 'medium'); ai.textContent = j.ai === 'live' ? `Live · ${j.model}` : 'Demo mode (no API key on the server)'; }).catch(() => { ai.className = 'badge hard'; ai.textContent = 'Server unreachable'; });

  root.append(
    h('div', { class: 'page-head' }, h('div', null, h('h1', null, 'About Lexora'), h('p', null, 'A practice platform built from your four ECL PDFs: phrasal verbs, grammar, and the vocabulary and questions recalled from real tests.'))),
    h('div', { class: 'card pad-lg', style: { textAlign: 'center', background: 'linear-gradient(135deg, var(--primary-soft), var(--surface))' } },
      h('div', { class: 'eyebrow' }, 'Branding'), h('div', { class: 'wm', style: { fontSize: 'clamp(20px, 4vw, 30px)', color: 'var(--text)', margin: '8px 0' } }, WATERMARK)),
    h('div', { class: 'grid g3', style: { marginTop: '16px' } },
      st('Questions', q.length, 'target'), st('Vocabulary items', v.length, 'book'), st('Flagged for review', flagged, 'flag')),
    h('div', { class: 'card', style: { marginTop: '16px' } }, h('h2', null, 'Where the content comes from'),
      h('div', { class: 'col', style: { marginTop: '12px' } }, D.meta.sources.map((s) => {
        const c = n((x) => x.source === s.file), w = v.filter((x) => x.source === s.file).length;
        return h('div', { class: 'row between wrap', style: { padding: '10px 0', borderBottom: '1px solid var(--line)' } }, h('div', null, h('b', null, s.title), h('div', { class: 'xs muted' }, `${s.file} · ${s.kind}`)), h('div', { class: 'row' }, c ? h('span', { class: 'badge primary' }, `${c} questions`) : null, w ? h('span', { class: 'badge' }, `${w} words`) : null));
      }))),
    h('div', { class: 'card', style: { marginTop: '16px' } }, h('h2', null, 'How answers and explanations were made — honestly'),
      h('div', { class: 'col small', style: { marginTop: '10px', lineHeight: 1.65 } },
        h('p', null, h('b', null, `${derived} questions`), ' (phrasal verbs and grammar) came without an answer key. Their answers were worked out from standard English usage; the question wording and options are preserved exactly as printed.'),
        h('p', null, h('b', null, `${student} items`), ' were recalled by students after a real exam (or are handwritten notes). The answer is the student’s recollection, and unclear ones are marked.'),
        h('p', null, h('b', null, `${flagged} items`), ' carry a ', h('span', { class: 'badge flag' }, icon('flag', 12), 'review'), ' flag with a precise note — for example two defensible answers, a PDF typo, a damaged layout, or a garbled recall. They are never silently “fixed”. You can hide them in Settings.'),
        h('p', null, 'Explanations were written for each question individually. The AI Tutor can go deeper on any of them, and it is told when a key is doubtful.'))),
    h('div', { class: 'card', style: { marginTop: '16px' } }, h('div', { class: 'row between wrap' }, h('h2', null, 'AI Tutor'), ai),
      h('p', { class: 'small muted', style: { marginTop: '8px', lineHeight: 1.65 } }, 'The tutor runs through a secure server route — the API key never reaches your browser. When no key is configured the tutor works in a clearly labelled demo mode that reuses the stored explanations instead of pretending to be an AI.')),
    h('div', { class: 'card', style: { marginTop: '16px' } }, h('h2', null, 'Keyboard shortcuts'),
      h('div', { class: 'col small', style: { marginTop: '10px' } },
        h('div', null, h('kbd', null, 'A'), ' – ', h('kbd', null, 'D'), '  choose an option · ', h('kbd', null, 'Enter'), ' submit / continue'),
        h('div', null, h('kbd', null, 'Space'), ' flip a flashcard · ', h('kbd', null, '←'), ' still learning · ', h('kbd', null, '→'), ' know it'))),
    h('div', { class: 'wm', style: { textAlign: 'center', margin: '30px 0 0' } }, '✦ ' + WATERMARK + ' ✦'));
}
const st = (l, v, ic) => h('div', { class: 'card stat' }, h('div', { class: 'l' }, icon(ic, 15), l), h('div', { class: 'v' }, v));
