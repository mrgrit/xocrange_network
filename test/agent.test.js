import test from 'node:test';
import assert from 'node:assert/strict';
import { createNetwork, pingIp } from '../src/index.js';
import { createAgent } from '../src/agent/index.js';

// Scripted fake model: checks the tool loop end to end without any network calls.
function fakeFetch(script) {
  let step = 0;
  return async (url, init) => {
    const body = JSON.parse(init.body);
    const reply = script[step++](body);
    return { ok: true, status: 200, text: async () => JSON.stringify(reply) };
  };
}

test('agent builds a small LAN with tool calls (OpenAI-compatible)', async () => {
  const net = createNetwork();
  const call = (id, name, args) => ({ id, type: 'function', function: { name, arguments: JSON.stringify(args) } });
  globalThis.fetch = fakeFetch([
    () => ({ choices: [{ message: { content: '', tool_calls: [call('1', 'get_topology', {})] } }] }),
    () => ({ choices: [{ message: { content: '', tool_calls: [call('2', 'add_device', { type: 'switch', name: 'SW1' }), call('3', 'add_device', { type: 'pc', name: 'PC1' }), call('4', 'add_device', { type: 'pc', name: 'PC2' })] } }] }),
    () => ({ choices: [{ message: { content: '', tool_calls: [call('5', 'connect_devices', { a: 'PC1', b: 'SW1' }), call('6', 'connect_devices', { a: 'PC2', b: 'SW1' })] } }] }),
    () => ({ choices: [{ message: { content: '', tool_calls: [call('7', 'set_host_ip', { device: 'PC1', mode: 'static', ip: '10.1.1.1', mask: '255.255.255.0' }), call('8', 'set_host_ip', { device: 'PC2', mode: 'static', ip: '10.1.1.2', mask: '255.255.255.0' })] } }] }),
    (body) => {
      assert.equal(body.messages.at(-1).role, 'tool');
      return { choices: [{ message: { content: '', tool_calls: [call('9', 'connectivity_matrix', {})] } }] };
    },
    (body) => {
      assert.match(body.messages.at(-1).content, /PC1 -> PC2 \(10\.1\.1\.2\): OK/);
      return { choices: [{ message: { content: '완료: PC1과 PC2가 통신합니다.' } }] };
    },
  ]);
  const agent = createAgent(net, { kind: 'openai', baseUrl: 'http://x/v1', model: 'm' });
  const events = [];
  await agent.send('PC 두 대를 스위치로 연결하고 테스트해줘', (e) => events.push(e));
  assert.equal(events.at(-1).type, 'done');
  assert.ok(events.some((e) => e.type === 'text' && /완료/.test(e.text)));
  assert.deepEqual(pingIp(net, 'PC1', '10.1.1.2'), ['!', '!', '!', '!']);
});

test('agent drives IOS CLI via Claude tool_use blocks', async () => {
  const net = createNetwork();
  net.addDevice('router', 'R1');
  globalThis.fetch = fakeFetch([
    (body) => {
      assert.equal(body.model, 'claude-opus-5-5');
      assert.ok(body.tools.find((t) => t.name === 'run_cli').input_schema);
      return { stop_reason: 'tool_use', content: [{ type: 'tool_use', id: 't1', name: 'run_cli', input: { device: 'R1', commands: ['configure terminal', 'hostname EDGE', 'interface lo0', 'ip address 1.1.1.1 255.255.255.255', 'end', 'show ip interface brief'] } }] };
    },
    (body) => {
      const last = body.messages.at(-1);
      assert.equal(last.content[0].type, 'tool_result');
      assert.match(last.content[0].content, /Loopback0\s+1\.1\.1\.1/);
      return { stop_reason: 'end_turn', content: [{ type: 'text', text: '설정했습니다.' }] };
    },
  ]);
  const agent = createAgent(net, { kind: 'anthropic', apiKey: 'k' });
  const ev = [];
  await agent.send('R1 이름을 EDGE로 바꾸고 루프백 만들어줘', (e) => ev.push(e));
  assert.equal(net.devices.get('R1').cfg.hostname, 'EDGE');
  assert.equal(ev.at(-1).type, 'done');
});
