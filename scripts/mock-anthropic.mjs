// Minimal stand-in for the Anthropic Messages API (SSE streaming) used by the automated tests.
import http from 'node:http';
export function startMock(port = 0) {
  const calls = [];
  const srv = http.createServer((req, res) => {
    let body = '';
    req.on('data', (c) => (body += c));
    req.on('end', () => {
      calls.push({ url: req.url, headers: req.headers, body: JSON.parse(body || '{}') });
      if (req.headers['x-api-key'] !== 'test-key') { res.writeHead(401, { 'content-type': 'application/json' }); return res.end('{"error":"bad key"}'); }
      res.writeHead(200, { 'content-type': 'text/event-stream' });
      const send = (type, data) => res.write(`event: ${type}\ndata: ${JSON.stringify({ type, ...data })}\n\n`);
      send('message_start', { message: { id: 'm1' } });
      for (const t of ['Think about ', 'the **meaning** ', 'of "postpone".']) send('content_block_delta', { index: 0, delta: { type: 'text_delta', text: t } });
      send('message_stop', {});
      res.end();
    });
  });
  return new Promise((resolve) => srv.listen(port, () => resolve({ srv, calls, port: srv.address().port })));
}
