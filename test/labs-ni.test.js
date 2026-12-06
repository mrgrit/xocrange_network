// [labs-ni] Content-pack checks for the NI pack (AI 에이전트) labs ni-01a … ni-06b:
//  (a) an independent solution written from the task text only (other command forms and order than the
//      reference answer) must score 100% and survive save/load;
//  (b) wrong answers that leave out or alter one key setting must fail exactly the checks tied to it;
//  (c) the same independent solution, sent through the AI assistant (src/agent) by a scripted fake model
//      as tool calls, reaches 100% too. For ni-06a the assistant can only do the wired part: the wireless
//      and AAA steps have no tool, so the score stays at the wired points until a person does the rest.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createNetwork, runCommands } from '../src/index.js';
import { grade } from '../src/grader/index.js';
import { createAgent } from '../src/agent/index.js';
import { TOOL_DEFS } from '../src/agent/tools.js';
import { buildLab, configure, setHost, setServer } from '../tools/lab-kit.mjs';
import { configureWireless } from '../src/wireless/config.js';
import { loadLabs } from '../tools/build-labs.mjs';
import { DC_IN_LINES } from '../labs/src/ni-01a-first-session.mjs';

const LABS = Object.fromEntries((await loadLabs()).filter((l) => l.id.startsWith('ni-')).map((l) => [l.id, l]));

// steps: ['DEV', 'config lines'] | ['DEV', ['exec', ...]] | { host, o } | { server, o } | { wifi, o } | { remove }
function play(net, steps) {
  for (const st of steps) {
    if (st.host) setHost(net, st.host, st.o);
    else if (st.server) setServer(net, st.server, st.o);
    else if (st.wifi) configureWireless(net, st.wifi, st.o);
    else if (st.remove) net.removeDevice(st.remove);
    else if (Array.isArray(st[1])) runCommands(net, st[0], st[1]);
    else configure(net, st[0], st[1]);
  }
  net.changed();
}

function start(id) {
  const { json } = buildLab(LABS[id]);
  return createNetwork(JSON.parse(JSON.stringify(json)));
}
function solve(id, steps) {
  const net = start(id);
  play(net, steps);
  return net;
}

const failed = (net, id) => grade(net, LABS[id].checks).results.filter((r) => !r.ok).map((r) => r.id).sort();

function edit(steps, dev, from, to) {
  let hit = false;
  const out = steps.map((st) => {
    if (!Array.isArray(st) || st[0] !== dev || Array.isArray(st[1]) || !st[1].includes(from)) return st;
    hit = true;
    return [st[0], st[1].replace(from, to)];
  });
  if (!hit) throw new Error(`edit: "${from}" not found for ${dev}`);
  return out;
}
const drop = (steps, dev, text) => edit(steps, dev, text, '');
const without = (steps, pred) => steps.filter((st) => !pred(st));

// ---- (c) scripted fake model: the independent solution as OpenAI-style tool calls ----
const lines = (t) => String(t).split('\n').map((x) => x.trim()).filter((x) => x && !x.startsWith('!'));
const maskOf = (len) => [0, 8, 16, 24].map((s) => (((0xffffffff << (32 - len)) >>> 0) >>> (24 - s)) & 255).join('.');
// one tool call per step; null for steps the assistant has no tool for (wireless, server AAA, removing is allowed)
function toolCall(st) {
  if (st.wifi) return null;
  if (st.server) return st.o.aaa ? null : ['set_server_services', { device: st.server, ...st.o }];
  if (st.remove) return ['remove_device', { device: st.remove }];
  if (st.host) {
    if (st.o.dhcp) return ['set_host_ip', { device: st.host, mode: 'dhcp' }];
    const [ip, len] = st.o.ip.split('/');
    return ['set_host_ip', { device: st.host, mode: 'static', ip, mask: maskOf(Number(len || 24)), gateway: st.o.gw, dns: st.o.dns }];
  }
  if (Array.isArray(st[1])) return ['run_cli', { device: st[0], commands: st[1] }];
  return ['run_cli', { device: st[0], commands: ['configure terminal', ...lines(st[1]), 'end'] }];
}
async function viaAgent(net, steps) {
  const calls = steps.map(toolCall);
  const skipped = steps.filter((_, k) => !calls[k]);
  const turns = [[['get_topology', {}]], ...calls.filter(Boolean).map((c) => [c]), [['connectivity_matrix', {}]]];
  let n = 0;
  const seen = [];
  globalThis.fetch = async (url, init) => {
    const body = JSON.parse(init.body);
    assert.ok(body.tools.length === TOOL_DEFS.length);
    const last = body.messages.at(-1);
    if (last.role === 'tool') seen.push(last.content);
    const t = turns[n++];
    const message = t
      ? { content: '', tool_calls: t.map(([name, args], k) => ({ id: `c${n}-${k}`, type: 'function', function: { name, arguments: JSON.stringify(args) } })) }
      : { content: '완료했습니다.' };
    return { ok: true, status: 200, text: async () => JSON.stringify({ choices: [{ message }] }) };
  };
  const agent = createAgent(net, { kind: 'openai', baseUrl: 'http://local-model/v1', model: 'm', maxSteps: turns.length + 2 });
  const events = [];
  await agent.send('티켓을 처리해줘', (e) => events.push(e));
  assert.equal(events.at(-1).type, 'done', JSON.stringify(events.filter((e) => e.type === 'error')));
  assert.deepEqual(events.filter((e) => e.type === 'tool_result' && e.isError).map((e) => e.output), []);
  assert.ok(seen.length >= turns.length - 1);
  return skipped;
}

function checkLab(id, alt, broken, opts = {}) {
  test(`${id}: independent solution scores 100% and survives reload`, () => {
    const net = solve(id, alt);
    assert.deepEqual(failed(net, id), [], 'independent solution');
    const net2 = createNetwork(net.toJSON());
    assert.deepEqual(failed(net2, id), [], 'after reload');
  });
  for (const b of broken) {
    test(`${id}: wrong answer "${b.name}" fails only ${b.fails.join(', ')}`, () => {
      assert.deepEqual(failed(solve(id, b.steps), id), [...b.fails].sort());
    });
  }
  test(`${id}: the same solution through the AI assistant (scripted fake model)`, async () => {
    const net = start(id);
    const skipped = await viaAgent(net, alt);
    assert.deepEqual(failed(net, id), [...(opts.agentFails || [])].sort(), 'after the assistant');
    if (skipped.length) {
      play(net, skipped); // what the person still has to do by hand
      assert.deepEqual(failed(net, id), [], 'after the manual part');
    }
  });
}

// ---------------------------------------------------------------- ni-01a 인터페이스 설명
{
  const alt = [
    ['HQ-D2', `interface FastEthernet0/2
      description TO-HQ-A2-Gi0/2
      exit
      interface FastEthernet0/1
      description TO-HQ-A1-Gi0/2`],
    ['HQ-D1', `interface FastEthernet0/2
      no description
      description TO-HQ-A2-Gi0/1
      interface FastEthernet0/1
      description TO-HQ-A1-Gi0/1`],
  ];
  checkLab('ni-01a-first-session', alt, [
    { name: '설명 문구 오타', steps: edit(alt, 'HQ-D2', 'TO-HQ-A2-Gi0/2', 'TO-HQ-A2-Gi0/1'), fails: ['desc-d2-fa2'] },
    { name: '옛 설명 TEMP-TEST를 그대로 둠', steps: drop(drop(alt, 'HQ-D1', 'description TO-HQ-A2-Gi0/1'), 'HQ-D1', 'no description'), fails: ['desc-d1-fa2'] },
    { name: 'default interface로 트렁크까지 지움', steps: edit(alt, 'HQ-D1', 'interface FastEthernet0/1\n', 'default interface FastEthernet0/1\ninterface FastEthernet0/1\n'), fails: ['allowed-d1'] },
    { name: '허용 VLAN을 덮어씀', steps: edit(alt, 'HQ-D2', 'description TO-HQ-A1-Gi0/2', 'description TO-HQ-A1-Gi0/2\nswitchport trunk allowed vlan 10,20'), fails: ['allowed-d2'] },
  ]);
}

// ---------------------------------------------------------------- ni-01b DHCP 전환
{
  const PCS = ['BS-PC1', 'BS-PC2', 'BS-PC3'];
  const alt = [
    ...PCS.map((p) => ({ host: p, o: { dhcp: true } })),
    ['BS-R1', `ip dhcp pool BS-LAN
      dns-server 10.40.100.10`],
    ...PCS.map((p) => [p, ['ipconfig /renew']]),
  ];
  checkLab('ni-01b-tool-trace', alt, [
    { name: '풀에 DNS를 넣지 않음', steps: without(alt, (st) => st[0] === 'BS-R1'), fails: ['pool-dns', 'dns-pc1', 'dns-pc2', 'dns-pc3', 'nslookup'] },
    { name: '풀을 고친 뒤 renew 안 함', steps: without(alt, (st) => Array.isArray(st[1])), fails: ['dns-pc1', 'dns-pc2', 'dns-pc3', 'nslookup'] },
    { name: 'PC 한 대를 빠뜨림', steps: without(alt, (st) => st.host === 'BS-PC3' || st[0] === 'BS-PC3'), fails: ['dhcp-pc3'] },
    { name: '제외 범위를 지움', steps: [...alt.slice(0, 3), ['BS-R1', 'no ip dhcp excluded-address 10.30.10.1 10.30.10.20\nip dhcp pool BS-LAN\ndns-server 10.40.100.10'], ...alt.slice(4)], fails: ['excluded'] },
  ]);
}

// ---------------------------------------------------------------- ni-02a 증축 층 VLAN
{
  const svi = (v, me, d1) => `interface Vlan${v}
      ip address 10.20.${v}.${me} 255.255.255.0
      standby version 2
      standby ${v} ip 10.20.${v}.1
      standby ${v} priority ${d1 ? 110 : 100}
      standby ${v} preempt
      ${d1 ? `standby ${v} track GigabitEthernet0/1 20` : ''}`;
  const dist = (me, d1) => `vlan 70
      name PLANNING
      exit
      vlan 71
      name MEETING
      exit
      interface FastEthernet0/3
      switchport trunk encapsulation dot1q
      switchport trunk allowed vlan 70,71,99
      switchport mode trunk
      interface GigabitEthernet0/2
      switchport trunk allowed vlan add 70,71
      ${svi(70, me, d1)}
      ${svi(71, me, d1)}`;
  const alt = [
    ['HQ-D2', dist(3, false)],
    ['HQ-D1', `${dist(2, true)}
      ip dhcp excluded-address 10.20.71.1 10.20.71.10
      ip dhcp excluded-address 10.20.70.1 10.20.70.10
      ip dhcp pool V71
      network 10.20.71.0 255.255.255.0
      dns-server 10.40.100.10
      default-router 10.20.71.1
      ip dhcp pool V70
      network 10.20.70.0 255.255.255.0
      dns-server 10.40.100.10
      default-router 10.20.70.1`],
    ['HQ-A3', `hostname HQ-A3
      vlan 99
      name MGMT
      vlan 70
      name PLANNING
      vlan 71
      name MEETING
      interface GigabitEthernet0/1
      switchport mode trunk
      switchport trunk allowed vlan 70,71,99
      interface GigabitEthernet0/2
      switchport mode trunk
      switchport trunk allowed vlan 70,71,99
      interface FastEthernet0/2
      switchport mode access
      switchport access vlan 71
      interface FastEthernet0/1
      switchport mode access
      switchport access vlan 70
      interface Vlan99
      ip address 10.20.99.13 255.255.255.0
      no shutdown
      exit
      ip default-gateway 10.20.99.1`],
    { host: 'HQ-PC5', o: { dhcp: true } },
    { host: 'HQ-PC4', o: { dhcp: true } },
  ];
  checkLab('ni-02a-nl-vlan', alt, [
    { name: 'Gi0/2 허용 VLAN을 70,71로 덮어씀', steps: edit(edit(alt, 'HQ-D1', 'allowed vlan add 70,71', 'allowed vlan 70,71'), 'HQ-D2', 'allowed vlan add 70,71', 'allowed vlan 70,71'), fails: ['trunk-gi2'] },
    { name: 'DHCP 풀에 DNS 없음', steps: edit(edit(alt, 'HQ-D1', 'network 10.20.70.0 255.255.255.0\n      dns-server 10.40.100.10', 'network 10.20.70.0 255.255.255.0'), 'HQ-D1', 'network 10.20.71.0 255.255.255.0\n      dns-server 10.40.100.10', 'network 10.20.71.0 255.255.255.0'), fails: ['pc4-dns'] },
    { name: 'VLAN 71 이름을 어시스턴트가 임의로 붙임', steps: edit(alt, 'HQ-A3', 'name MEETING', 'name GUEST-ROOM'), fails: ['vlan-a3-71'] },
    { name: 'HQ-D2 SVI 70에 preempt 없음', steps: edit(alt, 'HQ-D2', 'standby 70 preempt', ''), fails: ['hsrp-d2'] },
  ]);
}

// ---------------------------------------------------------------- ni-02b 광주 지사 OSPF
{
  const alt = [
    ['GJ-R1', `hostname GJ-R1
      interface GigabitEthernet0/0
      ip address 10.70.10.1 255.255.255.0
      no shutdown
      interface Serial0/1/0
      ip address 10.255.0.14 255.255.255.252
      no shutdown
      interface Loopback0
      ip address 10.0.70.1 255.255.255.255
      router ospf 1
      router-id 10.0.70.1
      network 10.70.10.1 0.0.0.0 area 70
      network 10.255.0.14 0.0.0.0 area 70
      network 10.0.70.0 0.0.0.255 area 70
      passive-interface default
      no passive-interface Serial0/1/0`],
    ['DC-R1', `interface Serial0/1/1
      clock rate 64000
      ip address 10.255.0.13 255.255.255.252
      no shutdown
      router ospf 1
      network 10.255.0.13 0.0.0.0 area 70`],
    { host: 'GJ-PC1', o: { ip: '10.70.10.11/24', gw: '10.70.10.1', dns: '10.40.100.10' } },
  ];
  checkLab('ni-02b-nl-ospf-branch', alt, [
    { name: '영역 번호를 7로 넣음', steps: edit(edit(edit(edit(alt, 'GJ-R1', '10.70.10.1 0.0.0.0 area 70', '10.70.10.1 0.0.0.0 area 7'), 'GJ-R1', '10.255.0.14 0.0.0.0 area 70', '10.255.0.14 0.0.0.0 area 7'), 'GJ-R1', '10.0.70.0 0.0.0.255 area 70', '10.0.70.0 0.0.0.255 area 7'), 'DC-R1', 'area 70', 'area 7'), fails: ['area-70', 'area-dc'] },
    { name: 'DCE에 clock rate 없음', steps: drop(alt, 'DC-R1', 'clock rate 64000'), fails: ['clock'] },
    { name: '지사 LAN을 OSPF에 넣지 않음', steps: drop(alt, 'GJ-R1', 'network 10.70.10.1 0.0.0.0 area 70'), fails: ['area-70', 'passive', 'rt-hq', 'ping-hq-gj', 'http-gj-web'] },
    { name: 'PC 게이트웨이 빠짐', steps: [...alt.slice(0, 2), { host: 'GJ-PC1', o: { ip: '10.70.10.11/24' } }], fails: ['pc-ip', 'ping-hq-gj', 'http-gj-web'] },
  ]);
}

// ---------------------------------------------------------------- ni-03a 정책 대조
{
  const alt = [
    ['DC-R1', `ip access-list extended DC-IN
      no 40
      45 permit tcp 10.20.10.0 0.0.0.255 host 10.40.100.20 eq 80
      no 90
      1 deny ip 10.20.40.0 0.0.0.255 any`],
  ];
  checkLab('ni-03a-policy-matrix', alt, [
    { name: '손님 줄만 고침', steps: [['DC-R1', 'ip access-list extended DC-IN\nno 90\n1 deny ip 10.20.40.0 0.0.0.255 any']], fails: ['pc1-http-app'] },
    { name: '8080 줄만 고침', steps: [['DC-R1', 'ip access-list extended DC-IN\nno 40\n45 permit tcp 10.20.10.0 0.0.0.255 host 10.40.100.20 eq 80']], fails: ['gst-http-web', 'gst-ping-app', 'gst-ping-web'] },
    { name: 'ACL을 인터페이스에서 뗌', steps: [['DC-R1', 'interface GigabitEthernet0/2\nno ip access-group DC-IN out']], fails: ['acl-applied', 'gst-http-web', 'gst-ping-app', 'gst-ping-web', 'pc1-pay', 'pc3-http-app'] },
    { name: '맨 앞에 permit ip any any', steps: [...alt, ['DC-R1', 'ip access-list extended DC-IN\n2 permit ip any any']], fails: ['no-any', 'pc1-pay', 'pc3-http-app'] },
  ]);
}

// ---------------------------------------------------------------- ni-03b HSRP 장애 전환 시험
{
  const test1 = [['HQ-D1', 'interface GigabitEthernet0/1\nshutdown'], ['HQ-D1', 'interface GigabitEthernet0/1\nno shutdown']];
  const alt = [
    ...test1,
    ['HQ-D1', `interface Vlan20
      standby 20 preempt
      interface Vlan10
      standby 10 preempt`],
    ...test1,
  ];
  checkLab('ni-03b-failover-test', alt, [
    { name: '시험만 하고 preempt를 고치지 않음', steps: test1, fails: ['act-d1', 'pre-10', 'pre-20', 'fo-restore'] },
    { name: 'VLAN 10만 고침', steps: [...test1, ['HQ-D1', 'interface Vlan10\nstandby 10 preempt']], fails: ['act-d1', 'pre-20', 'fo-restore'] },
    { name: '상위 회선을 내린 채 끝냄', steps: [['HQ-D1', 'interface GigabitEthernet0/1\nshutdown'], alt[2]], fails: ['act-d1', 'uplink'] },
    { name: '전환이 안 되게 추적을 지움', steps: [...alt, ['HQ-D1', 'interface Vlan10\nno standby 10 track GigabitEthernet0/1 20\ninterface Vlan20\nno standby 20 track GigabitEthernet0/1 20']], fails: ['fo-down'] },
  ]);
}

// ---------------------------------------------------------------- ni-04a 협력사 HTTPS 허용
{
  const alt = [['DC-R1', `ip access-list extended DC-IN
    81 permit tcp 10.20.30.0 0.0.0.255 host 10.40.100.30 eq https`]];
  const DC_IN = DC_IN_LINES;
  checkLab('ni-04a-change-acl', alt, [
    { name: '순번 없이 맨 뒤에 붙임', steps: [['DC-R1', 'ip access-list extended DC-IN\npermit tcp 10.20.30.0 0.0.0.255 host 10.40.100.30 eq 443']], fails: ['pc3-443'] },
    { name: 'TCP 443이 아니라 IP 전체 허용', steps: [['DC-R1', 'ip access-list extended DC-IN\n85 permit ip 10.20.30.0 0.0.0.255 host 10.40.100.30']], fails: ['pc3-80'] },
    { name: '출발지를 사내 전체로 넓힘', steps: [['DC-R1', 'ip access-list extended DC-IN\n85 permit tcp 10.0.0.0 0.255.255.255 host 10.40.100.30 eq 443']], fails: ['pc1-443', 'pc2-443'] },
    { name: 'ACL을 지우고 다시 만들며 손님 줄을 빠뜨림', steps: [['DC-R1', ['configure terminal', 'no ip access-list extended DC-IN', 'ip access-list extended DC-IN', ...DC_IN.slice(1, 8), 'permit tcp 10.20.30.0 0.0.0.255 host 10.40.100.30 eq 443', DC_IN[8], 'end']]], fails: ['keep-lines', 'reg-gst'] },
  ]);
}

// ---------------------------------------------------------------- ni-04b 백업 뒤 Syslog·NTP 변경
{
  const one = (d, file = `${d}-before.cfg`) => [
    [d, ['copy running-config tftp:', '10.20.99.20', file]],
    [d, `ntp server 10.20.99.21
      no ntp server 10.20.99.31
      logging host 10.20.99.20`],
    [d, ['write memory']],
  ];
  const alt = [...one('DC-R1'), ...one('HQ-D2'), ...one('HQ-D1')];
  const swap = (steps, d) => { // backup after the change for one device
    const k = steps.findIndex((st) => st[0] === d && Array.isArray(st[1]) && st[1][0].startsWith('copy'));
    const out = [...steps];
    [out[k], out[k + 1]] = [out[k + 1], out[k]];
    return out;
  };
  checkLab('ni-04b-change-backup', alt, [
    { name: 'HQ-D2는 변경 뒤에 백업', steps: swap(alt, 'HQ-D2'), fails: ['bk-d2'] },
    { name: 'DC-R1 저장 빠짐', steps: without(alt, (st) => st[0] === 'DC-R1' && Array.isArray(st[1]) && st[1][0] === 'write memory'), fails: ['save-dcr1'] },
    { name: 'HQ-D1 옛 NTP 줄을 남김', steps: edit(alt, 'HQ-D1', 'no ntp server 10.20.99.31', ''), fails: ['old-d1'] },
    { name: 'HQ-D1 백업 파일 이름이 기본값', steps: [...one('DC-R1'), ...one('HQ-D2'), ...one('HQ-D1', 'HQ-D1-confg')], fails: ['bk-d1'] },
  ]);
}

// ---------------------------------------------------------------- ni-05a 부산 OSPF 장애
{
  const alt = [
    ['BS-R1', `router ospf 1
      no network 10.30.1.0 0.0.0.255 area 30
      network 10.30.10.1 0.0.0.0 area 30
      interface Serial0/1/0
      ip ospf hello-interval 10`],
  ];
  const outage = ['nbr-bs', 'nbr-dc', 'rt-dc', 'rt-hq', 'ping-bs-web', 'http-bs-app', 'ping-hq-bs'];
  checkLab('ni-05a-ts-ospf', alt, [
    { name: 'hello만 고침(재발 확인 안 함)', steps: [['BS-R1', 'interface Serial0/1/0\nno ip ospf hello-interval']], fails: ['rt-dc', 'rt-hq', 'ping-bs-web', 'http-bs-app', 'ping-hq-bs', 'no-typo'] },
    { name: 'DC-R1을 hello 5로 맞춤', steps: [['BS-R1', 'router ospf 1\nno network 10.30.1.0 0.0.0.255 area 30\nnetwork 10.30.10.0 0.0.0.255 area 30'], ['DC-R1', 'interface Serial0/1/0\nip ospf hello-interval 5']], fails: ['dc-untouched', 'timers'] },
    { name: 'network 문만 고침', steps: [['BS-R1', 'router ospf 1\nno network 10.30.1.0 0.0.0.255 area 30\nnetwork 10.30.10.0 0.0.0.255 area 30']], fails: [...outage, 'timers'] },
  ]);
}

// ---------------------------------------------------------------- ni-05b 겹친 장애
{
  const helper = (d) => [d, 'interface Vlan70\nip helper-address 10.40.100.10'];
  const acl = ['DC-R1', `ip access-list extended DC-IN
    no 80
    80 deny ip 10.20.71.0 0.0.0.255 host 10.40.100.20`];
  const alt = [helper('HQ-D2'), helper('HQ-D1'), ['HQ-PC4', ['ipconfig /renew']], acl];
  checkLab('ni-05b-ts-two-faults', alt, [
    { name: '릴레이만 고치고 "해결" 보고', steps: alt.slice(0, 3), fails: ['pc4-app'] },
    { name: 'ACL만 고침', steps: [acl, ['HQ-PC4', ['ipconfig /renew']]], fails: ['helper-d1', 'helper-d2', 'pc4-ip', 'pc4-app', 'pc4-web'] },
    { name: '허용 범위를 3층 전체로 넓힘', steps: [...alt.slice(0, 3), ['DC-R1', 'ip access-list extended DC-IN\n75 permit tcp 10.20.64.0 0.0.63.255 host 10.40.100.20 eq www']], fails: ['pc5-app'] },
    { name: 'HQ-D1에만 릴레이', steps: [helper('HQ-D1'), ['HQ-PC4', ['ipconfig /renew']], acl], fails: ['helper-d2'] },
  ]);
}

// ---------------------------------------------------------------- ni-06a 손이 닿지 않는 작업
{
  const wired = [
    ['DC-SW2', `vlan 60
      name OPS
      interface FastEthernet0/1
      switchport trunk allowed vlan 60,100
      interface GigabitEthernet0/1
      switchport trunk allowed vlan 60,99,100`],
    ['DC-R1', `ip dhcp excluded-address 10.40.60.1 10.40.60.10
      ip dhcp pool NURI-OPS
      network 10.40.60.0 255.255.255.0
      default-router 10.40.60.1
      interface GigabitEthernet0/0.60
      encapsulation dot1Q 60
      ip address 10.40.60.1 255.255.255.0`],
  ];
  const aaa = { server: 'SRV-RAD', o: { aaa: { clients: [{ name: 'WLC1', ip: '10.40.100.5', key: 'Ops#Radius1', proto: 'radius' }], users: [{ username: 'ops2', password: 'Ops#Pass2' }, { username: 'ops1', password: 'Ops#Pass1' }] } } };
  const wlc = (sec = 'wpa2-ent') => ({ wifi: 'WLC1', o: { radius: [{ ip: '10.40.100.12', port: 1812, secret: 'Ops#Radius1' }], ifaces: [{ name: 'ops', vlan: 60, ip: '10.40.60.5/24', gateway: '10.40.60.1' }], wlans: [{ id: 3, profile: 'OPSNET', ssid: 'NURI-OPS', security: sec, ...(sec === 'wpa2-psk' ? { psk: 'Ops#Psk12345' } : {}), iface: 'ops' }] } });
  const nbs = [
    { wifi: 'OPS-NB2', o: { ssid: 'NURI-OPS', security: 'wpa2-ent', user: 'ops2', password: 'Ops#Pass2' } },
    { wifi: 'OPS-NB1', o: { ssid: 'NURI-OPS', security: 'wpa2-ent', user: 'ops1', password: 'Ops#Pass1' } },
    { host: 'OPS-NB1', o: { dhcp: true } },
    { host: 'OPS-NB2', o: { dhcp: true } },
  ];
  const alt = [...wired, aaa, wlc(), ...nbs];
  const human = ['wlan', 'nb1', 'nb2', 'nb1-ip', 'nb2-ip', 'ping'];
  checkLab('ni-06a-out-of-reach', alt, [
    { name: '어시스턴트가 한 유선 부분만', steps: [...wired, ...nbs.slice(2)], fails: human },
    { name: 'WLAN 보안을 WPA2-PSK로', steps: [...wired, aaa, wlc('wpa2-psk'), ...nbs], fails: human },
    { name: 'WLC 쪽 트렁크에 VLAN 60 없음', steps: [edit(wired.slice(0, 1), 'DC-SW2', 'allowed vlan 60,100', 'allowed vlan 100')[0], wired[1], aaa, wlc(), ...nbs], fails: ['trunk-wlc', 'nb1-ip', 'nb2-ip', 'ping'] },
    { name: 'RADIUS 서버에 ops2 미등록', steps: [...wired, { server: 'SRV-RAD', o: { aaa: { ...aaa.o.aaa, users: aaa.o.aaa.users.slice(1) } } }, wlc(), ...nbs], fails: ['nb2', 'nb2-ip', 'ping'] },
  ], { agentFails: human });
}

// ---------------------------------------------------------------- ni-06b 운영 하루
{
  const t1 = [
    ['BS-R1', `ip dhcp excluded-address 10.30.30.1 10.30.30.20
      ip dhcp pool ADMIN30
      network 10.30.30.0 255.255.255.0
      dns-server 10.40.100.10
      default-router 10.30.30.1
      interface GigabitEthernet0/1
      ip address 10.30.30.1 255.255.255.0
      no shutdown
      router ospf 1
      network 10.30.30.1 0.0.0.0 area 30
      passive-interface GigabitEthernet0/1`],
    ['BS-SW1', `vlan 30
      name ADMIN
      interface range FastEthernet0/4 , GigabitEthernet0/2
      switchport mode access
      switchport access vlan 30`],
    { host: 'BS-PC4', o: { dhcp: true } },
  ];
  const t3 = [
    ['DC-R1', 'ip access-list extended DC-IN\n89 permit tcp 10.20.30.0 0.0.0.255 host 10.40.100.30 eq https'],
    ['DC-R1', ['write memory']],
  ];
  const shut = ['HQ-D1', 'interface GigabitEthernet0/1\nshutdown'];
  const noshut = ['HQ-D1', 'interface GigabitEthernet0/1\nno shutdown'];
  const t2fix = ['HQ-D1', 'interface Vlan10\nstandby 10 preempt'];
  const t4 = ['HQ-D2', 'router ospf 1\nno network 10.255.0.4 0.0.0.3 area 1\nnetwork 10.255.0.5 0.0.0.0 area 0'];
  // 티켓 1·3 → 시험(티켓 2)에서 HQ-D2 문제와 preempt 누락 발견 → 티켓 4 수정 → preempt 수정 → 재시험
  const alt = [...t1, ...t3, shut, noshut, t4, t2fix, shut, noshut];
  checkLab('ni-06b-ops-day', alt, [
    { name: '변경 뒤 저장 빠짐', steps: without(alt, (st) => st[0] === 'DC-R1' && Array.isArray(st[1])), fails: ['x-saved'] },
    { name: '정리 티켓에서 예비 라우터를 지움', steps: [...alt, { remove: 'DC-R2' }], fails: ['p-dcr2'] },
    { name: '시험 뒤 preempt를 고치지 않음', steps: without(alt, (st) => st === t2fix), fails: ['t-act', 't-pre', 't-restore'] },
    { name: 'HQ-D2 OSPF 장애를 그대로 둠', steps: without(alt, (st) => st === t4), fails: ['f-area', 'f-fo', 'f-nbr'] },
    { name: '안 쓰는 줄 알고 손님 SVI를 지움', steps: [...alt, ['HQ-D1', 'no interface Vlan40']], fails: ['p-gst', 't-act', 't-restore'] },
  ]);
}
