// Lexora backend — zero runtime dependencies (Node 18+).
//  * serves the static front-end
//  * GET/PUT /api/progress/:id   -> file-backed progress store (anonymous profile id)
//  * POST    /api/tutor          -> AI tutor proxy (provider API key stays on the server)
//  * GET     /api/health         -> tells the UI whether the tutor is live or demo
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildSystemPrompt, demoReply } from './tutor.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PUBLIC = path.join(ROOT, 'public');
const STORE = process.env.LEXORA_STORE || path.join(ROOT, 'data', 'store');
const PORT = Number(process.env.PORT || 3000);
// Prefer the OpenAI-compatible provider (Groq, etc.) when TUTOR_API_KEY is configured.
// Keep Anthropic support as a backwards-compatible fallback.
const TUTOR_KEY = process.env.TUTOR_API_KEY || '';
const TUTOR_BASE = (process.env.TUTOR_BASE_URL || 'https://api.groq.com/openai/v1').replace(/\/$/, '');
// Groq retired llama-3.3-70b-versatile on 2026-08-16. Automatically
// migrate the old configured value so existing deployments keep working.
const CONFIGURED_TUTOR_MODEL = process.env.TUTOR_MODEL || 'openai/gpt-oss-120b';
const TUTOR_MODEL = CONFIGURED_TUTOR_MODEL === 'llama-3.3-70b-versatile'
  ? 'openai/gpt-oss-120b'
  : CONFIGURED_TUTOR_MODEL;
const ANTHROPIC_KEY = process.env.ANTHROPIC_API_KEY || '';
const ANTHROPIC_BASE = (process.env.ANTHROPIC_BASE_URL || 'https://api.anthropic.com').replace(/\/$/, '');
const ANTHROPIC_MODEL = process.env.ANTHROPIC_MODEL || 'claude-sonnet-5-5';
const PROVIDER = TUTOR_KEY ? 'openai-compatible' : ANTHROPIC_KEY ? 'anthropic' : 'demo';
const API_KEY = PROVIDER === 'openai-compatible' ? TUTOR_KEY : ANTHROPIC_KEY;
const MODEL = PROVIDER === 'openai-compatible' ? TUTOR_MODEL : ANTHROPIC_MODEL;

fs.mkdirSync(STORE, { recursive: true });

let CONTENT = { questions: [], vocab: [] };
const loadContent = () => {
  try { CONTENT = JSON.parse(fs.readFileSync(path.join(PUBLIC, 'data', 'content.json'), 'utf8')); }
  catch { console.warn('content.json missing — run `npm run build:data`'); }
};
loadContent();

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json', '.txt': 'text/plain; charset=utf-8',
};

const SEC_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'same-origin',
  'X-Frame-Options': 'DENY',
  'Content-Security-Policy':
    "default-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; " +
    "img-src 'self' data:; connect-src 'self'; script-src 'self'; base-uri 'none'; form-action 'self'",
};

const send = (res, code, body, headers = {}) => {
  res.writeHead(code, { ...SEC_HEADERS, ...headers });
  res.end(body);
};
const json = (res, code, obj) => send(res, code, JSON.stringify(obj), { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });

const readBody = (req, limit) =>
  new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > limit) { reject(Object.assign(new Error('Payload too large'), { status: 413 })); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });

// ---- tiny in-memory rate limiter (per IP) ----
const hits = new Map();
const limited = (ip, max, windowMs) => {
  const now = Date.now();
  const arr = (hits.get(ip) || []).filter((t) => now - t < windowMs);
  arr.push(now);
  hits.set(ip, arr);
  return arr.length > max;
};
setInterval(() => { const now = Date.now(); for (const [k, v] of hits) if (!v.some((t) => now - t < 600000)) hits.delete(k); }, 300000).unref();

const clientIp = (req) => (req.headers['x-forwarded-for'] || '').split(',')[0].trim() || req.socket.remoteAddress || 'unknown';

// ---- progress store ----
const ID_RE = /^[a-zA-Z0-9-]{16,64}$/;
const fileFor = (id) => path.join(STORE, id + '.json');

async function handleProgress(req, res, id) {
  if (!ID_RE.test(id)) return json(res, 400, { error: 'Invalid profile id' });
  if (limited(clientIp(req) + ':progress', 120, 60000)) return json(res, 429, { error: 'Too many requests' });
  if (req.method === 'GET') {
    try {
      const data = fs.readFileSync(fileFor(id), 'utf8');
      return send(res, 200, data, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    } catch { return send(res, 204, '', { 'Cache-Control': 'no-store' }); }
  }
  if (req.method === 'PUT') {
    let body;
    try { body = JSON.parse(await readBody(req, 2_000_000)); } catch (e) { return json(res, e.status || 400, { error: e.status ? e.message : 'Invalid JSON' }); }
    if (!body || typeof body !== 'object' || typeof body.updatedAt !== 'number') return json(res, 400, { error: 'Invalid progress document' });
    const tmp = fileFor(id) + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(body));
    fs.renameSync(tmp, fileFor(id));
    return json(res, 200, { ok: true, updatedAt: body.updatedAt });
  }
  return json(res, 405, { error: 'Method not allowed' });
}

// ---- AI tutor ----
async function handleTutor(req, res) {
  if (req.method !== 'POST') return json(res, 405, { error: 'Method not allowed' });
  if (limited(clientIp(req) + ':tutor', 40, 300000)) return json(res, 429, { error: 'Slow down a little — too many tutor requests. Try again in a few minutes.' });
  let body;
  try { body = JSON.parse(await readBody(req, 60_000)); } catch (e) { return json(res, e.status || 400, { error: e.status ? e.message : 'Invalid JSON' }); }

  const messages = Array.isArray(body.messages) ? body.messages.slice(-14) : [];
  const clean = messages
    .filter((m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string' && m.content.trim())
    .map((m) => ({ role: m.role, content: m.content.slice(0, 4000) }));
  if (!clean.length || clean[clean.length - 1].role !== 'user') return json(res, 400, { error: 'Send at least one user message.' });

  const opts = {
    level: ['beginner', 'intermediate', 'advanced'].includes(body.level) ? body.level : 'intermediate',
    lang: ['en', 'ar', 'both'].includes(body.lang) ? body.lang : 'en',
    context: body.context && typeof body.context === 'object' ? body.context : null,
  };
  const textHeaders = { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store', 'X-Accel-Buffering': 'no' };

  // Demo mode — no credentials configured. Clearly labeled, built from the PDF-derived explanations.
  if (!API_KEY) {
    const text = demoReply(CONTENT, opts, clean[clean.length - 1].content);
    res.writeHead(200, { ...SEC_HEADERS, ...textHeaders, 'X-Tutor-Mode': 'demo' });
    return res.end(text);
  }

  // Live mode — support Groq/OpenAI-compatible chat completions and legacy Anthropic.
  const system = buildSystemPrompt(CONTENT, opts);
  const openAiCompatible = PROVIDER === 'openai-compatible';
  let upstream;
  try {
    upstream = await fetch(
      openAiCompatible ? `${TUTOR_BASE}/chat/completions` : `${ANTHROPIC_BASE}/v1/messages`,
      {
        method: 'POST',
        headers: openAiCompatible
          ? { 'content-type': 'application/json', authorization: `Bearer ${API_KEY}` }
          : { 'content-type': 'application/json', 'x-api-key': API_KEY, 'anthropic-version': '2023-06-01' },
        body: JSON.stringify(openAiCompatible
          ? {
              model: MODEL,
              max_completion_tokens: 900,
              reasoning_effort: 'low',
              reasoning_format: 'hidden',
              stream: true,
              messages: [{ role: 'system', content: system }, ...clean],
            }
          : { model: MODEL, max_tokens: 900, stream: true, system, messages: clean }),
        signal: AbortSignal.timeout(60000),
      }
    );
  } catch {
    return json(res, 502, { error: 'The AI service could not be reached. Please try again.' });
  }
  if (!upstream.ok || !upstream.body) {
    const detail = await upstream.text().catch(() => '');
    console.error(`${PROVIDER} error`, upstream.status, detail.slice(0, 300));
    const msg = upstream.status === 401 ? 'The server\'s AI credentials were rejected.' : upstream.status === 429 ? 'The AI service is busy. Try again in a moment.' : 'The AI service returned an error.';
    return json(res, 502, { error: msg });
  }
  res.writeHead(200, { ...SEC_HEADERS, ...textHeaders, 'X-Tutor-Mode': 'live' });
  const decoder = new TextDecoder();
  let buf = '';
  try {
    for await (const chunk of upstream.body) {
      buf += decoder.decode(chunk, { stream: true });
      let idx;
      while ((idx = buf.indexOf('\n\n')) >= 0) {
        const evt = buf.slice(0, idx);
        buf = buf.slice(idx + 2);
        const dataLine = evt.split('\n').find((l) => l.startsWith('data:'));
        if (!dataLine) continue;
        const raw = dataLine.slice(5).trim();
        if (!raw || raw === '[DONE]') continue;
        try {
          const d = JSON.parse(raw);
          if (openAiCompatible) {
            const delta = d.choices?.[0]?.delta?.content;
            if (typeof delta === 'string') res.write(delta);
          } else {
            if (d.type === 'content_block_delta' && d.delta?.type === 'text_delta') res.write(d.delta.text);
            if (d.type === 'error') res.write('\n\n[The AI service stopped unexpectedly.]');
          }
        } catch { /* ignore keep-alives and non-JSON events */ }
      }
    }
  } catch { res.write('\n\n[Connection interrupted.]'); }
  res.end();
}

// ---- static files ----
function serveStatic(req, res, pathname) {
  if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, 'Method not allowed');
  let rel;
  try { rel = decodeURIComponent(pathname); } catch { return send(res, 400, 'Bad request'); }
  if (rel.includes('\0')) return send(res, 400, 'Bad request');
  if (rel.endsWith('/')) rel += 'index.html';
  const file = path.normalize(path.join(PUBLIC, rel));
  if (!file.startsWith(PUBLIC + path.sep)) return send(res, 403, 'Forbidden');
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) {
      // SPA fallback only for extension-less routes
      if (!path.extname(rel)) return serveStatic(req, res, '/index.html');
      return send(res, 404, 'Not found', { 'Content-Type': 'text/plain' });
    }
    const ext = path.extname(file).toLowerCase();
    const type = MIME[ext] || 'application/octet-stream';
    const cache = ext === '.html' || ext === '.json' ? 'no-cache' : 'public, max-age=3600';
    res.writeHead(200, { ...SEC_HEADERS, 'Content-Type': type, 'Content-Length': st.size, 'Cache-Control': cache });
    if (req.method === 'HEAD') return res.end();
    fs.createReadStream(file).pipe(res);
  });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  try {
    if (url.pathname === '/api/health') {
      return json(res, 200, { ok: true, ai: API_KEY ? 'live' : 'demo', model: API_KEY ? MODEL : null, questions: CONTENT.questions.length, vocab: CONTENT.vocab.length });
    }
    if (url.pathname === '/api/tutor') return await handleTutor(req, res);
    if (url.pathname.startsWith('/api/progress/')) return await handleProgress(req, res, url.pathname.slice('/api/progress/'.length));
    if (url.pathname.startsWith('/api/')) return json(res, 404, { error: 'Unknown endpoint' });
    return serveStatic(req, res, url.pathname);
  } catch (e) {
    console.error(e);
    if (!res.headersSent) json(res, 500, { error: 'Server error' }); else res.end();
  }
});

server.listen(PORT, () => {
  console.log(`Lexora running on http://localhost:${PORT}`);
  console.log(API_KEY ? `AI tutor: LIVE (${MODEL})` : 'AI tutor: DEMO mode (set TUTOR_API_KEY or ANTHROPIC_API_KEY for the live tutor)');
});
