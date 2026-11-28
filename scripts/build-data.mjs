// Merges the extracted source JSON files into one validated dataset served to the app.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = (f) => JSON.parse(fs.readFileSync(path.join(root, 'data/src', f), 'utf8'));

const questions = [...src('phrasal_questions.json'), ...src('grammar_questions.json'), ...src('recall_questions.json')];
const vocab = [...src('vocab_main.json'), ...src('vocab_phrasal.json')];
const problems = [];

const unusableAnswer = (a) => !a || /^\(?no answer|not recalled/i.test(a) || /^\d+$/.test(a.trim());
const arabicOnly = (s) => !/[A-Za-z]{3}/.test(s.replace(/\(.*?\)/g, ''));

for (const q of questions) {
  q.options ||= [];
  q.explanation ||= {};
  q.explanation.wrong ||= {};
  // Practicable = we can honestly grade it.
  let ok = true;
  if (q.type === 'mcq') {
    if (!q.options.some((o) => o.key === q.answer)) { ok = false; problems.push(`${q.id}: answer key not in options`); }
    for (const o of q.options) if (o.key !== q.answer && !q.explanation.wrong[o.key]) problems.push(`${q.id}: missing wrong-explanation ${o.key}`);
  } else {
    if (unusableAnswer(q.answer) || arabicOnly(q.stem)) ok = false;
    // a bare option letter with no options cannot be graded
    if (/^[A-D]$/.test(q.answer.trim())) ok = false;
  }
  if (q.reviewFlag && !q.reviewNote) problems.push(`${q.id}: flagged without note`);
  q.practicable = ok;
  q.family = q.category.startsWith('Grammar') ? 'grammar' : q.category.startsWith('Phrasal') ? 'phrasal' : 'recall';
}
const ids = new Set();
for (const x of [...questions, ...vocab]) { if (ids.has(x.id)) problems.push('duplicate id ' + x.id); ids.add(x.id); }
for (const v of vocab) {
  v.blankForms ||= [v.word];
  v.examples ||= [];
  v.synonyms ||= []; v.antonyms ||= [];
}

const meta = {
  built: new Date().toISOString(),
  sources: [
    { file: 'ECL_Two-word_verb.pdf', title: 'Two-word (phrasal) verbs', kind: 'MCQ, no answer key in PDF' },
    { file: 'Elhussieny_90_ecl.pdf', title: 'Grammar practice (90+ questions)', kind: 'MCQ, no answer key in PDF' },
    { file: 'Final_MILOB_60_1.pdf', title: 'MILOB recalled ECL items', kind: 'Student-recalled fill-ins' },
    { file: 'My_last_Ecl_.pdf', title: 'Handwritten ECL test notes', kind: 'Scanned handwritten recall' },
  ],
};
fs.writeFileSync(path.join(root, 'public/data/content.json'), JSON.stringify({ meta, questions, vocab }));
const c = (arr, f) => arr.filter(f).length;
console.log(`questions: ${questions.length} (practicable ${c(questions, (q) => q.practicable)}, flagged ${c(questions, (q) => q.reviewFlag)}), vocab: ${vocab.length}`);
if (problems.length) { console.error('PROBLEMS:\n' + problems.join('\n')); process.exit(1); }
console.log('data OK');
