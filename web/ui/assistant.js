// "AI 어시스턴트" side panel. Loads ../../src/agent/index.js lazily; if that module is
// missing or broken the panel stays hidden. Settings live in localStorage; the API key
// is stored only when "이 브라우저에 저장" is checked.
import { h } from './dom.js';

const LS = 'xoc-netsim:ai';
const CHIPS = ['VLAN 10/20 만들고 PC를 나눠줘', '모든 PC끼리 ping 테스트 해줘', 'OSPF로 라우터들 연결해줘', '현재 토폴로지를 설명해줘'];

const load = () => { try { return JSON.parse(localStorage.getItem(LS)) || {}; } catch { return {}; } };
const save = (c) => {
  try {
    const o = { ...c };
    if (!o.remember) delete o.apiKey;
    localStorage.setItem(LS, JSON.stringify(o));
  } catch { /* storage unavailable (private mode / sandbox) */ }
};
const clip = (v, n = 4000) => { const t = typeof v === 'string' ? v : JSON.stringify(v, null, 2); return t && t.length > n ? `${t.slice(0, n)}\n…` : t ?? ''; };

// Builds the panel into `panel` (initially hidden). Resolves to null if the agent module is unavailable.
export async function createAssistant(ed, panel) {
  let mod;
  try { mod = await import('../../src/agent/index.js'); } catch { return null; }
  if (typeof mod.createAgent !== 'function') return null;
  const presets = Array.isArray(mod.PROVIDER_PRESETS) ? mod.PROVIDER_PRESETS : [];
  const cfg = load();

  // ---- settings form ----
  const preset = h('select', { 'aria-label': '제공자' }, presets.map((p) => h('option', { value: p.id }, p.label)), h('option', { value: '' }, '직접 입력'));
  const baseUrl = h('input', { placeholder: 'https://…/v1' });
  const model = h('input', { placeholder: '모델 이름' });
  const apiKey = h('input', { type: 'password', autocomplete: 'off', placeholder: '로컬 모델은 비워 두세요' });
  const proxy = h('input', { placeholder: '(선택) CORS 프록시 URL' });
  const remember = h('input', { type: 'checkbox' });
  const kind = () => presets.find((p) => p.id === preset.value)?.kind || cfg.kind || 'openai';
  // "연결": ask the endpoint for its models and offer them in a list (free text stays possible)
  const connectBtn = h('button', { type: 'button', class: 'ns-mini', title: '서버에 연결해 모델 목록을 가져옵니다' }, '연결');
  const modelSel = h('select', { 'aria-label': '모델 선택', hidden: true });
  const status = h('div', { class: 'ns-msg-line', 'aria-live': 'polite' });
  const CUSTOM = '__custom__';
  function fillModels(list) {
    modelSel.replaceChildren(...list.map((m) => h('option', { value: m }, m)), h('option', { value: CUSTOM }, '직접 입력…'));
    const cur = model.value.trim();
    if (cur && list.includes(cur)) modelSel.value = cur;
    else { modelSel.value = list[0]; model.value = list[0]; }
    modelSel.hidden = false;
    model.hidden = true;
  }
  function clearModels() { modelSel.hidden = true; model.hidden = false; status.textContent = ''; status.classList.remove('err'); }
  modelSel.addEventListener('change', () => {
    if (modelSel.value === CUSTOM) { model.hidden = false; model.value = ''; model.focus(); }
    else { model.hidden = true; model.value = modelSel.value; }
    persist();
  });
  connectBtn.addEventListener('click', async () => {
    const c = current();
    connectBtn.disabled = true;
    status.classList.remove('err');
    status.textContent = '연결 중…';
    let r;
    try { r = await mod.listModels({ kind: c.kind, baseUrl: c.baseUrl, apiKey: c.apiKey, proxyUrl: c.proxyUrl }); } catch (e) { r = { ok: false, error: e.message }; }
    connectBtn.disabled = false;
    if (r.ok && r.models.length) {
      if (r.hint) baseUrl.value = r.hint; // a plain Ollama address: chat goes through its /v1 route
      fillModels(r.models);
      status.textContent = `연결됨 · 모델 ${r.models.length}개${r.hint ? ' (Base URL을 /v1 주소로 맞췄습니다)' : ''}`;
      cfg.models = r.models;
    } else if (r.ok) {
      clearModels();
      status.textContent = '연결됐지만 모델 목록이 비어 있습니다. 모델 이름을 직접 입력하세요.';
    } else {
      clearModels();
      status.classList.add('err');
      status.textContent = r.error || '연결하지 못했습니다.';
    }
    persist();
  });

  preset.value = cfg.preset ?? presets[0]?.id ?? '';
  baseUrl.value = cfg.baseUrl ?? presets[0]?.baseUrl ?? '';
  model.value = cfg.model ?? presets[0]?.model ?? '';
  apiKey.value = cfg.apiKey || '';
  proxy.value = cfg.proxyUrl || '';
  remember.checked = !!cfg.remember;

  const current = () => ({ preset: preset.value, kind: kind(), baseUrl: baseUrl.value.trim(), model: model.value.trim(), apiKey: apiKey.value.trim(), proxyUrl: proxy.value.trim(), remember: remember.checked, models: modelSel.hidden ? undefined : cfg.models });
  const persist = () => save(current());
  preset.addEventListener('change', () => {
    const p = presets.find((x) => x.id === preset.value);
    if (p) { baseUrl.value = p.baseUrl || ''; model.value = p.model || ''; }
    cfg.models = undefined;
    clearModels();
    persist();
  });
  for (const i of [model, apiKey, proxy, remember]) i.addEventListener('change', persist);
  baseUrl.addEventListener('change', () => { cfg.models = undefined; clearModels(); persist(); });
  if (Array.isArray(cfg.models) && cfg.models.length) fillModels(cfg.models); // list from the last "연결"

  const settings = h('details', { class: 'ns-ai-set', open: !cfg.baseUrl },
    h('summary', {}, '연결 설정'),
    h('label', { class: 'ns-field' }, h('span', {}, '제공자'), preset),
    h('div', { class: 'ns-field' }, h('span', {}, 'Base URL'), h('div', { class: 'ns-urlrow' }, baseUrl, connectBtn)),
    h('div', { class: 'ns-field' }, h('span', {}, '모델'), h('div', { class: 'ns-urlrow' }, modelSel, model)),
    status,
    h('label', { class: 'ns-field' }, h('span', {}, 'API 키'), apiKey),
    h('label', { class: 'ns-field' }, h('span', {}, '프록시'), proxy),
    h('label', { class: 'ns-check' }, remember, ' 이 브라우저에 저장'));

  // ---- transcript & input ----
  const log = h('div', { class: 'ns-ai-log', 'aria-live': 'polite' });
  const input = h('textarea', { rows: 2, placeholder: '무엇을 도와드릴까요? (Enter 전송, Shift+Enter 줄바꿈)' });
  const sendBtn = h('button', { type: 'button', class: 'ns-primary' }, '보내기');
  const resetBtn = h('button', { type: 'button', title: '대화 초기화' }, '초기화');
  const chips = h('div', { class: 'ns-chips' }, CHIPS.map((c) => h('button', { type: 'button', onclick: () => send(c) }, c)));

  let agent = null, agentKey = '', running = false, gen = 0, ctrl = null, bubble = null;
  const add = (node) => { log.append(node); log.scrollTop = log.scrollHeight; return node; };
  const setRunning = (v) => { running = v; sendBtn.textContent = v ? '중지' : '보내기'; panel.classList.toggle('busy', v); };

  function getAgent() {
    const c = current();
    const key = JSON.stringify(c);
    if (!agent || key !== agentKey) {
      agent = mod.createAgent(ed.net, { kind: c.kind, baseUrl: c.baseUrl, apiKey: c.apiKey, model: c.model, proxyUrl: c.proxyUrl || undefined });
      agentKey = key;
    }
    return agent;
  }

  async function send(text) {
    text = (text ?? input.value).trim();
    if (!text || running) return;
    input.value = '';
    add(h('div', { class: 'ns-msg user' }, text));
    bubble = null;
    const my = ++gen;
    setRunning(true);
    ctrl = typeof AbortController === 'function' ? new AbortController() : null;
    const onEvent = (ev) => {
      if (my !== gen || !ev) return; // stopped / superseded
      if (ev.type === 'text') {
        bubble ||= add(h('div', { class: 'ns-msg bot' }));
        bubble.textContent += (bubble.textContent ? '\n' : '') + (ev.text ?? '');
        log.scrollTop = log.scrollHeight;
      } else if (ev.type === 'tool') {
        bubble = null;
        add(h('details', { class: 'ns-tool', 'data-name': ev.name }, h('summary', {}, `도구 실행: ${ev.name}`), h('pre', {}, clip(ev.input))));
      } else if (ev.type === 'tool_result') {
        const t = [...log.querySelectorAll('.ns-tool')].reverse().find((d) => d.dataset.name === ev.name && !d.dataset.done);
        const pre = h('pre', { class: 'res' }, clip(ev.output));
        if (t) { t.dataset.done = '1'; t.append(pre); } else add(h('details', { class: 'ns-tool' }, h('summary', {}, `결과: ${ev.name}`), pre));
      } else if (ev.type === 'error') {
        add(h('div', { class: 'ns-msg err' }, `오류: ${ev.message || ev.error || '알 수 없는 오류'}`));
      } else if (ev.type === 'done') setRunning(false);
    };
    try {
      await getAgent().send(text, onEvent, { signal: ctrl?.signal });
    } catch (e) {
      if (my === gen) onEvent({ type: 'error', message: e?.message || String(e) });
    }
    if (my === gen) setRunning(false);
  }

  function stop() {
    gen++;
    try { ctrl?.abort(); agent?.stop?.(); } catch { /* ignore */ }
    add(h('div', { class: 'ns-msg sys' }, '중지했습니다.'));
    setRunning(false);
  }

  sendBtn.addEventListener('click', () => (running ? stop() : send()));
  resetBtn.addEventListener('click', () => { if (running) stop(); agent?.reset?.(); log.replaceChildren(); bubble = null; });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); send(); }
  });

  panel.querySelector('.ns-ai-body').append(settings, log, chips, h('div', { class: 'ns-ai-input' }, input, h('div', { class: 'ns-row' }, resetBtn, sendBtn)));
  panel.hidden = false;
  return { send, stop };
}
