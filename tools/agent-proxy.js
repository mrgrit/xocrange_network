// Minimal proxy so the browser never holds an LLM API key.
//   ANTHROPIC_API_KEY=... OPENAI_BASE_URL=http://localhost:11434/v1 node tools/agent-proxy.js
// The UI sets "proxy URL" to http://<host>:8781/ ; the header x-netsim-kind picks the upstream.
import http from 'node:http';

const PORT = Number(process.env.PORT || 8781);
const ALLOW_ORIGIN = process.env.ALLOW_ORIGIN || '*';
const UP = {
  anthropic: { url: (process.env.ANTHROPIC_BASE_URL || 'https://api.anthropic.com') + '/v1/messages', headers: () => ({ 'x-api-key': process.env.ANTHROPIC_API_KEY || '', 'anthropic-version': '2023-06-01' }) },
  openai: { url: (process.env.OPENAI_BASE_URL || 'http://localhost:11434/v1') + '/chat/completions', headers: () => (process.env.OPENAI_API_KEY ? { authorization: `Bearer ${process.env.OPENAI_API_KEY}` } : {}) },
};

http.createServer(async (req, res) => {
  res.setHeader('access-control-allow-origin', ALLOW_ORIGIN);
  res.setHeader('access-control-allow-headers', 'content-type, x-netsim-kind');
  if (req.method === 'OPTIONS') { res.writeHead(204); res.end(); return; }
  const kind = req.headers['x-netsim-kind'] === 'anthropic' ? 'anthropic' : 'openai';
  if (req.method === 'GET' && /\/models\/?$/.test(req.url)) {
    // model list for the "연결" button
    const url = kind === 'anthropic' ? UP.anthropic.url.replace(/\/messages$/, '/models') : UP.openai.url.replace(/\/chat\/completions$/, '/models');
    try {
      const up = await fetch(url, { headers: UP[kind].headers() });
      res.writeHead(up.status, { 'content-type': 'application/json' });
      res.end(Buffer.from(await up.arrayBuffer()));
    } catch (e) { res.writeHead(502, { 'content-type': 'application/json' }); res.end(JSON.stringify({ error: { message: String(e.message) } })); }
    return;
  }
  if (req.method !== 'POST') { res.writeHead(405); res.end(); return; }
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const body = Buffer.concat(chunks);
  if (body.length > 4_000_000) { res.writeHead(413); res.end(); return; }
  try {
    const up = await fetch(UP[kind].url, { method: 'POST', headers: { 'content-type': 'application/json', ...UP[kind].headers() }, body });
    res.writeHead(up.status, { 'content-type': 'application/json' });
    res.end(Buffer.from(await up.arrayBuffer()));
  } catch (e) {
    res.writeHead(502, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ error: { message: String(e.message) } }));
  }
}).listen(PORT, () => console.log(`netsim agent proxy on :${PORT}`));
