// Loads the extracted question/vocabulary dataset and exposes indexes.
export const WATERMARK = 'Made by The son of the hero Hany Gad';
export const D = { questions: [], vocab: [], qById: new Map(), vById: new Map(), meta: {}, ready: false };

export async function loadData() {
  const res = await fetch('/data/content.json', { cache: 'no-cache' });
  if (!res.ok) throw new Error('Could not load the learning content (HTTP ' + res.status + ').');
  const j = await res.json();
  D.questions = j.questions; D.vocab = j.vocab; D.meta = j.meta;
  D.qById = new Map(D.questions.map((q) => [q.id, q]));
  D.vById = new Map(D.vocab.map((v) => [v.id, v]));
  D.ready = true;
  return D;
}

export const FAMILY_LABEL = { phrasal: 'Phrasal Verbs', grammar: 'Grammar', recall: 'ECL Recall' };
export const shortCat = (c) => c.replace(/^Grammar:\s*/, '').replace(/^ECL Recall:\s*/, 'Recall · ');

export function categories(kind = 'q') {
  const src = kind === 'q' ? D.questions : D.vocab;
  const m = new Map();
  for (const x of src) m.set(x.category, (m.get(x.category) || 0) + 1);
  return [...m].map(([name, count]) => ({ name, count })).sort((a, b) => a.name.localeCompare(b.name));
}

// Blank a vocabulary word inside an example sentence. Returns {text, answer} or null.
export function blankExample(v) {
  const forms = [...new Set([...(v.blankForms || []), v.word])].sort((a, b) => b.length - a.length);
  const order = v.examples.map((e, i) => i).sort(() => Math.random() - 0.5);
  for (const i of order) {
    const ex = v.examples[i];
    for (const f of forms) {
      const re = new RegExp(`(^|[^A-Za-z])(${f.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})(?![A-Za-z])`, 'i');
      const m = ex.match(re);
      if (m) {
        const start = m.index + m[1].length;
        return { before: ex.slice(0, start), after: ex.slice(start + m[2].length), answer: m[2], forms: forms.map((x) => x.toLowerCase()) };
      }
    }
  }
  return null;
}
