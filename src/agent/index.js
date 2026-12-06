// AI lab assistant: natural-language requests -> tool calls on the simulator.
// Optional module: the simulator core never imports it (xOC Range Core keeps LLM
// calls out of the Core image; this ships as a separate add-on).
//
// Providers:
//   kind 'anthropic' -> Claude Messages API (POST {baseUrl}/v1/messages)
//   kind 'openai'    -> any OpenAI-compatible chat/completions endpoint
//                       (Ollama, vLLM, LM Studio, OpenRouter, OpenAI ...)
// proxyUrl: if set, requests go there instead and the API key stays on the
// server (see tools/agent-proxy.js). Use this for shared/classroom deployments.
import { TOOL_DEFS, executeTool } from './tools.js';

export const PROVIDER_PRESETS = [
  { id: 'ollama', label: 'Ollama (로컬, 무료)', kind: 'openai', baseUrl: 'http://localhost:11434/v1', model: 'qwen3:14b' },
  { id: 'vllm', label: 'vLLM / LM Studio (로컬)', kind: 'openai', baseUrl: 'http://localhost:8000/v1', model: '' },
  { id: 'anthropic', label: 'Anthropic Claude', kind: 'anthropic', baseUrl: 'https://api.anthropic.com', model: 'claude-opus-5-5' },
  { id: 'openai', label: 'OpenAI', kind: 'openai', baseUrl: 'https://api.openai.com/v1', model: '' },
  { id: 'openrouter', label: 'OpenRouter', kind: 'openai', baseUrl: 'https://openrouter.ai/api/v1', model: '' },
];

export const SYSTEM_PROMPT = `You are the lab assistant inside a web network simulator (Cisco IOS-style CLI).
You build and fix lab topologies and run tests for students and instructors, using the tools only.

Rules:
- Always start by calling get_topology. Never assume devices, ports or addresses that it did not show.
- Configure routers/switches with run_cli: "configure terminal", the IOS commands, then "end". Group related commands in one call.
- Supported: VLANs, access/trunk (L3 switches need "switchport trunk encapsulation dot1q" first), VTP, PVST/MST, EtherChannel (LACP/PAgP/on), port-security, DHCP snooping, DAI, router-on-a-stick, SVIs with "ip routing", static/tracked routes, OSPF (multi-area, stub, NSSA, virtual links, summaries), EIGRP (classic and named, variance, stub, summaries), RIPv2, BGP (attributes, route reflectors, aggregates), prefix-lists, route-maps, PBR, VRF-lite, HSRP/VRRP/GLBP, IP SLA + track, DHCP server/relay, NAT/PAT, ACLs, SSH/telnet, AAA (RADIUS/TACACS+), NTP, syslog, SNMP, LLDP, PPP CHAP, GRE, IPv6 (SLAAC, static, OSPFv3, EIGRPv6, IPv6 ACLs).
- Router interfaces are shut down by default: remember "no shutdown".
- After every change, verify: show commands (show ip interface brief, show vlan brief, show ip route, show ip ospf neighbor ...) and ping / connectivity_matrix. If something fails, read the output, fix it, and test again.
- Do only what the user asked. Before destructive actions (removing devices, erasing configs) confirm intent unless the user clearly asked for it.
- Answer in the user's language (Korean if they write Korean). Finish with a short summary: what changed, what you tested, the results.`;

function asText(v) {
  return typeof v === 'string' ? v : JSON.stringify(v);
}

export function createAgent(net, settings = {}) {
  let cfg = { kind: 'openai', baseUrl: '', apiKey: '', model: '', proxyUrl: '', maxSteps: 30, ...settings };
  let history = []; // provider-specific message list
  let controller = null;

  async function post(url, headers, body) {
    controller = new AbortController();
    const target = cfg.proxyUrl ? cfg.proxyUrl : url;
    const h = { 'content-type': 'application/json', ...(cfg.proxyUrl ? { 'x-netsim-kind': cfg.kind } : headers) };
    const res = await fetch(target, { method: 'POST', headers: h, body: JSON.stringify(body), signal: controller.signal });
    const text = await res.text();
    let json;
    try { json = JSON.parse(text); } catch { throw new Error(`HTTP ${res.status}: ${text.slice(0, 300)}`); }
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${json.error?.message || text.slice(0, 300)}`);
    return json;
  }

  function runTool(name, input, onEvent) {
    onEvent({ type: 'tool', name, input });
    let output, isError = false;
    try { output = executeTool(net, name, input); } catch (e) { output = `ERROR: ${e.message}`; isError = true; }
    if (output.length > 12000) output = output.slice(0, 12000) + '\n...(truncated)';
    onEvent({ type: 'tool_result', name, output, isError });
    return { output, isError };
  }

  // ---- Claude Messages API ----
  async function stepAnthropic(onEvent) {
    const base = (cfg.baseUrl || 'https://api.anthropic.com').replace(/\/$/, '');
    const body = {
      model: cfg.model || 'claude-opus-5-5',
      max_tokens: 16000,
      system: SYSTEM_PROMPT,
      tools: TOOL_DEFS,
      messages: history,
    };
    // Server-side refusal fallback (beta): a declined request is retried on a
    // fallback model inside the same call. Turn off with settings.fallbacks=false.
    const headers = {
      'x-api-key': cfg.apiKey,
      'anthropic-version': '2023-06-01',
      'anthropic-dangerous-direct-browser-access': 'true',
    };
    if (cfg.fallbacks !== false) { body.fallbacks = 'default'; headers['anthropic-beta'] = 'server-side-fallback-2026-07-01'; }
    const json = await post(`${base}/v1/messages`, headers, body);
    // keep the full content (thinking + tool_use blocks) for the next turn
    history.push({ role: 'assistant', content: json.content });
    for (const b of json.content) if (b.type === 'text' && b.text.trim()) onEvent({ type: 'text', text: b.text });
    if (json.stop_reason === 'refusal') { onEvent({ type: 'error', message: '모델이 이 요청을 거절했습니다.' }); return false; }
    if (json.stop_reason === 'max_tokens') { onEvent({ type: 'error', message: '응답이 최대 길이에서 잘렸습니다.' }); return false; }
    if (json.stop_reason === 'pause_turn') return true;
    const uses = json.content.filter((b) => b.type === 'tool_use');
    if (!uses.length) return false;
    const results = uses.map((u) => {
      const r = runTool(u.name, u.input, onEvent);
      return { type: 'tool_result', tool_use_id: u.id, content: r.output, is_error: r.isError };
    });
    history.push({ role: 'user', content: results }); // all results in one message
    return true;
  }

  // ---- OpenAI-compatible chat/completions ----
  async function stepOpenAI(onEvent) {
    const base = cfg.baseUrl.replace(/\/$/, '');
    const body = {
      model: cfg.model,
      messages: [{ role: 'system', content: SYSTEM_PROMPT }, ...history],
      tools: TOOL_DEFS.map((t) => ({ type: 'function', function: { name: t.name, description: t.description, parameters: t.input_schema } })),
    };
    const headers = cfg.apiKey ? { authorization: `Bearer ${cfg.apiKey}` } : {};
    const json = await post(`${base}/chat/completions`, headers, body);
    const msg = json.choices?.[0]?.message;
    if (!msg) throw new Error('empty response');
    history.push({ role: 'assistant', content: msg.content ?? '', ...(msg.tool_calls?.length ? { tool_calls: msg.tool_calls } : {}) });
    if (msg.content && String(msg.content).trim()) onEvent({ type: 'text', text: asText(msg.content) });
    if (!msg.tool_calls?.length) return false;
    for (const c of msg.tool_calls) {
      let input = {};
      try { input = typeof c.function.arguments === 'string' ? JSON.parse(c.function.arguments || '{}') : c.function.arguments || {}; } catch { input = {}; }
      const r = runTool(c.function.name, input, onEvent);
      history.push({ role: 'tool', tool_call_id: c.id, content: r.output });
    }
    return true;
  }

  return {
    get settings() { return { ...cfg, apiKey: cfg.apiKey ? '***' : '' }; },
    configure(s) { cfg = { ...cfg, ...s }; history = []; },
    reset() { history = []; },
    stop() { controller?.abort(); },
    // Send one user request; onEvent receives text / tool / tool_result / done / error.
    async send(text, onEvent = () => {}, opts = {}) {
      opts.signal?.addEventListener?.('abort', () => controller?.abort());
      history.push({ role: 'user', content: text });
      try {
        for (let step = 0; step < cfg.maxSteps; step++) {
          const more = cfg.kind === 'anthropic' ? await stepAnthropic(onEvent) : await stepOpenAI(onEvent);
          if (!more) break;
          if (step === cfg.maxSteps - 1) onEvent({ type: 'error', message: `도구 호출이 ${cfg.maxSteps}회를 넘어 멈췄습니다.` });
        }
        onEvent({ type: 'done' });
      } catch (e) {
        onEvent({ type: 'error', message: e.name === 'AbortError' ? '중지했습니다.' : e.message });
      }
    },
  };
}

// Ask an endpoint which models it serves. Returns { ok, models: [id...], error? }.
//   openai     GET {base}/models          (OpenAI, vLLM, LM Studio, OpenRouter, Ollama /v1)
//              falls back to GET {origin}/api/tags for a plain Ollama server
//   anthropic  GET {base}/v1/models
// With proxyUrl the request goes to {proxyUrl}models and the proxy adds the key.
export async function listModels({ kind = 'openai', baseUrl = '', apiKey = '', proxyUrl = '', timeoutMs = 8000 } = {}) {
  const get = async (url, headers) => {
    const ctl = typeof AbortController === 'function' ? new AbortController() : null;
    const t = ctl ? setTimeout(() => ctl.abort(), timeoutMs) : null;
    try {
      const res = await fetch(url, { method: 'GET', headers, signal: ctl?.signal });
      const text = await res.text();
      let json = null;
      try { json = JSON.parse(text); } catch { /* not JSON */ }
      return { status: res.status, ok: res.ok, json };
    } finally { if (t) clearTimeout(t); }
  };
  const ids = (j) => {
    const arr = Array.isArray(j?.data) ? j.data : Array.isArray(j?.models) ? j.models : Array.isArray(j) ? j : [];
    return [...new Set(arr.map((m) => (typeof m === 'string' ? m : m.id || m.name || m.model)).filter(Boolean))].sort();
  };
  const explain = (r) => (r.status === 401 || r.status === 403 ? '인증 실패: API 키를 확인하세요.' : r.status === 404 ? '모델 목록 경로가 없습니다(Base URL 확인).' : `HTTP ${r.status}`);
  try {
    if (proxyUrl) {
      const r = await get(proxyUrl.replace(/\/?$/, '/') + 'models', { 'x-netsim-kind': kind });
      return r.ok ? { ok: true, models: ids(r.json) } : { ok: false, models: [], error: explain(r) };
    }
    const base = String(baseUrl).trim().replace(/\/$/, '');
    if (!base) return { ok: false, models: [], error: 'Base URL을 입력하세요.' };
    if (kind === 'anthropic') {
      const r = await get(`${base}/v1/models?limit=100`, { 'x-api-key': apiKey, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' });
      return r.ok ? { ok: true, models: ids(r.json) } : { ok: false, models: [], error: explain(r) };
    }
    const headers = apiKey ? { authorization: `Bearer ${apiKey}` } : {};
    let first = null;
    try {
      first = await get(`${base}/models`, headers);
      if (first.ok && ids(first.json).length) return { ok: true, models: ids(first.json) };
    } catch { /* try the Ollama route below */ }
    // plain Ollama server (no /v1 in the URL)
    const origin = base.replace(/\/v1$/, '');
    try {
      const r = await get(`${origin}/api/tags`, headers);
      if (r.ok && ids(r.json).length) return { ok: true, models: ids(r.json), hint: base.endsWith('/v1') ? null : `${origin}/v1` };
    } catch { /* fall through */ }
    if (first && !first.ok) return { ok: false, models: [], error: explain(first) };
    if (first && first.ok) return { ok: true, models: [] };
    return { ok: false, models: [], error: '연결하지 못했습니다(주소, 서버 실행 여부, 브라우저 접근 허용(CORS)을 확인하세요).' };
  } catch (e) {
    return { ok: false, models: [], error: e.name === 'AbortError' ? '응답이 없습니다(시간 초과).' : '연결하지 못했습니다(주소, 서버 실행 여부, 브라우저 접근 허용(CORS)을 확인하세요).' };
  }
}

export { TOOL_DEFS, executeTool };
