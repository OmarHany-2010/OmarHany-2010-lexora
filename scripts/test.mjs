// Dependency-free test suite: dataset integrity + backend API (progress store, tutor demo & live-proxy modes).
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startMock } from './mock-anthropic.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let pass = 0, fail = 0;
const ok = (cond, name, extra = '') => { cond ? pass++ : fail++; console.log(`${cond ? '  ✓' : '  ✗ FAIL'} ${name}${cond ? '' : ' ' + extra}`); };

// ---------- dataset ----------
console.log('Dataset');
const { questions, vocab } = JSON.parse(fs.readFileSync(path.join(root, 'public/data/content.json'), 'utf8'));
ok(questions.length === 310, 'has 310 questions', questions.length);
ok(vocab.length === 208, 'has 208 vocabulary items', vocab.length);
ok(new Set(questions.map((q) => q.id)).size === questions.length, 'question ids unique');
const mcq = questions.filter((q) => q.type === 'mcq');
ok(mcq.every((q) => q.options.some((o) => o.key === q.answer)), 'every MCQ answer key exists in its options');
ok(mcq.every((q) => q.options.filter((o) => o.key !== q.answer).every((o) => q.explanation.wrong[o.key])), 'every wrong option has its own explanation');
ok(questions.every((q) => q.explanation.correct && q.explanation.concept && q.explanation.tip), 'every question has correct/concept/tip explanation');
ok(questions.every((q) => !q.reviewFlag || q.reviewNote), 'every flagged question has a review note');
ok(questions.every((q) => q.source && q.sourceRef), 'every question keeps its source PDF reference');
ok(vocab.every((v) => v.definition && v.examples.length >= 2 && v.examples.some((e) => v.blankForms.some((f) => e.toLowerCase().includes(f.toLowerCase())))), 'every word has a definition and blank-able examples');
ok(vocab.every((v) => /[؀-ۿ]/.test(v.arabic || '')), 'every word has an Arabic translation');
const sources = new Set(questions.map((q) => q.source));
ok(['ECL_Two-word_verb.pdf', 'Elhussieny_90_ecl.pdf', 'Final_MILOB_60_1.pdf', 'My_last_Ecl_.pdf'].every((s) => sources.has(s) || vocab.some((v) => v.source === s)), 'all four PDFs are represented');

// ---------- server ----------
const mock = await startMock();
const store = fs.mkdtempSync(path.join(os.tmpdir(), 'lexora-'));
const boot = (port, env) => new Promise((resolve) => {
  const p = spawn('node', ['server/index.js'], { cwd: root, env: { ...process.env, PORT: port, LEXORA_STORE: store, ANTHROPIC_API_KEY: '', ...env }, stdio: ['ignore', 'pipe', 'inherit'] });
  p.stdout.on('data', (d) => { if (String(d).includes('running')) resolve(p); });
});
const demo = await boot(3201, {});
const live = await boot(3202, { ANTHROPIC_API_KEY: 'test-key', ANTHROPIC_BASE_URL: `http://localhost:${mock.port}` });
const post = (port, body) => fetch(`http://localhost:${port}/api/tutor`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });

try {
  console.log('Static + security');
  let r = await fetch('http://localhost:3201/');
  ok(r.status === 200 && (await r.text()).includes('Lexora'), 'serves the app shell');
  ok(!!r.headers.get('content-security-policy'), 'sends a Content-Security-Policy');
  r = await fetch('http://localhost:3201/..%2f..%2fserver%2findex.js');
  ok(r.status !== 200, 'path traversal is blocked', r.status);
  r = await fetch('http://localhost:3201/server/index.js');
  ok(r.status === 404 || !(await r.text()).includes('createServer'), 'server source is not exposed');
  r = await fetch('http://localhost:3201/api/health'); const hj = await r.json();
  ok(hj.ai === 'demo' && hj.questions === 310, 'health reports demo mode without a key');
  ok((await (await fetch('http://localhost:3202/api/health')).json()).ai === 'live', 'health reports live mode with a key');

  console.log('Progress store');
  const id = 'abcdef0123456789-test-profile';
  ok((await fetch(`http://localhost:3201/api/progress/${id}`)).status === 204, 'unknown profile → 204');
  r = await fetch(`http://localhost:3201/api/progress/${id}`, { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ updatedAt: 5, xp: 42 }) });
  ok(r.status === 200, 'PUT saves progress');
  ok((await (await fetch(`http://localhost:3201/api/progress/${id}`)).json()).xp === 42, 'GET returns the saved progress');
  ok((await fetch('http://localhost:3201/api/progress/../etc')).status !== 200, 'rejects odd ids');
  ok((await fetch('http://localhost:3201/api/progress/short', { method: 'PUT', body: '{}' })).status === 400, 'rejects invalid profile id');
  r = await fetch(`http://localhost:3201/api/progress/${id}`, { method: 'PUT', headers: { 'content-type': 'application/json' }, body: 'not json' });
  ok(r.status === 400, 'rejects malformed JSON');

  console.log('AI tutor — demo mode');
  const ctx = { kind: 'question', id: 'pv-001', answered: false };
  r = await post(3201, { messages: [{ role: 'user', content: 'Give me a hint' }], context: ctx });
  let t = await r.text();
  ok(r.headers.get('x-tutor-mode') === 'demo' && t.includes('Demo mode'), 'labels itself as demo');
  ok(t.includes('Hint 1'), 'gives a hint for the open question (server looked it up by id)');
  r = await post(3201, { messages: [{ role: 'user', content: 'Why is my answer wrong?' }], context: { ...ctx, answered: true, selected: 'B', correct: false } });
  t = await r.text();
  ok(t.includes("'Show off'") || t.toLowerCase().includes('show off'), 'explains the specific wrong option chosen');
  ok((await post(3201, { messages: [] })).status === 400, 'rejects empty conversations');

  console.log('AI tutor — live proxy mode');
  r = await post(3202, { messages: [{ role: 'user', content: 'Explain step by step' }], context: { kind: 'question', id: 'pv-001', answered: false }, level: 'beginner', lang: 'ar' });
  t = await r.text();
  ok(r.headers.get('x-tutor-mode') === 'live', 'reports live mode');
  ok(t === 'Think about the **meaning** of "postpone".', 'streams text deltas through', JSON.stringify(t));
  const sent = mock.calls.at(-1);
  ok(sent.headers['x-api-key'] === 'test-key', 'API key is added server-side');
  ok(/pv-001/.test(sent.body.system) && /NOT answered yet/.test(sent.body.system), 'system prompt carries the question and withholds the answer before submission');
  ok(/Arabic/.test(sent.body.system) && /beginner/i.test(sent.body.system), 'system prompt honours language and level');
  ok(sent.body.stream === true && sent.body.messages.at(-1).content === 'Explain step by step', 'forwards the conversation');
  const wrongKeyServer = await boot(3203, { ANTHROPIC_API_KEY: 'nope', ANTHROPIC_BASE_URL: `http://localhost:${mock.port}` });
  r = await post(3203, { messages: [{ role: 'user', content: 'hi' }] });
  ok(r.status === 502 && !(await r.text()).includes('nope'), 'upstream auth failure is reported without leaking the key');
  wrongKeyServer.kill();
} finally {
  demo.kill(); live.kill(); mock.srv.close();
}
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
