// [threat] Test host ("시험 단말", type 'testhost'): every scenario has a visible effect without the
// defence and none with it. src/host/threat-sim.js, src/engine/threat.js, hooks in forward.js / l2.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createNetwork, runCommands, fmtIPv4, parseIPv4 } from '../src/index.js';
import { grade } from '../src/grader/index.js';
import { runThreat } from '../src/host/threat-sim.js';
import { CAM_LIMIT } from '../src/engine/threat.js';
import { kit } from '../tools/lab-kit.mjs';

// R1 (gateway + DHCP pool) - SW1 - PC1, PC2 (DHCP), TH1 (10.20.10.66), SW1 Gi0/2 trunk SW2 - PC20 (VLAN 20)
function lan(extra = '') {
  const net = createNetwork();
  const L = kit(net);
  net.batch(() => {
    L.dev('router', 'R1'); L.dev('switch', 'SW1'); L.dev('switch', 'SW2');
    L.dev('pc', 'PC1'); L.dev('pc', 'PC2'); L.dev('testhost', 'TH1'); L.dev('pc', 'PC20');
    L.link('R1', 'Gi0/0', 'SW1', 'Gi0/1'); L.link('SW1', 'Gi0/2', 'SW2', 'Gi0/2');
    L.link('PC1', 'Fa0', 'SW1', 'Fa0/1'); L.link('PC2', 'Fa0', 'SW1', 'Fa0/2'); L.link('TH1', 'Fa0', 'SW1', 'Fa0/5');
    L.link('PC20', 'Fa0', 'SW2', 'Fa0/1');
    L.cfg('R1', `ip dhcp excluded-address 10.20.10.1 10.20.10.99
      ip dhcp pool SALES
      network 10.20.10.0 255.255.255.0
      default-router 10.20.10.1
      exit
      interface g0/0
      ip address 10.20.10.1 255.255.255.0
      no shutdown`);
    for (const sw of ['SW1', 'SW2']) L.cfg(sw, `vlan 10
      vlan 20
      interface range fa0/1 - 24
      switchport access vlan 10
      interface g0/1
      switchport access vlan 10
      interface g0/2
      switchport mode trunk
      switchport trunk native vlan 10`);
    L.cfg('SW2', 'interface fa0/1\nswitchport access vlan 20');
    L.host('PC1', { dhcp: true }); L.host('PC2', { dhcp: true });
    L.host('TH1', { ip: '10.20.10.66/24', gw: '10.20.10.1' });
    L.host('PC20', { ip: '10.20.20.10/24', gw: '10.20.20.1' });
    if (extra) L.cfg('SW1', extra);
  });
  return net;
}
const cfg = (net, d, text) => kit(net).cfg(d, text);
const sim = (net, line) => runCommands(net, 'TH1', [line]);
const ipOf = (net, id) => fmtIPv4(net.devices.get(id).host.ip);
const swLogs = (net, id = 'SW1') => net.devices.get(id).rt.logs.map((e) => e.msg).join('\n');

const SNOOP = `ip dhcp snooping
  ip dhcp snooping vlan 10
  no ip dhcp snooping information option
  interface g0/1
  ip dhcp snooping trust`;

test('threatsim: the test host is a PC-like host with the sim commands in its help', () => {
  const net = lan();
  const th = net.devices.get('TH1');
  assert.equal(th.isHost, true);
  assert.deepEqual(th.ports, ['FastEthernet0']);
  assert.equal(net.nextName('testhost'), 'TH2');
  assert.match(runCommands(net, 'TH1', ['help']), /sim dhcp-server on\|off .*DHCP 스누핑/);
  assert.match(runCommands(net, 'PC1', ['help']), /^(?![\s\S]*sim dhcp-server)/);
  assert.match(runCommands(net, 'PC1', ['sim status']), /Invalid Command/);
  assert.match(runCommands(net, 'TH1', ['ping 10.20.10.1']), /Received = 4/);
});

test('threatsim 1: second DHCP server hands out its own gateway; DHCP snooping drops its offers', () => {
  const net = lan();
  assert.equal(ipOf(net, 'PC1'), '10.20.10.100');
  const out = sim(net, 'sim dhcp-server on');
  assert.match(out, /2대 중 2대가 이 단말의 임대를 받았다/);
  const pc = net.devices.get('PC1').host;
  assert.equal(fmtIPv4(pc.gateway), '10.20.10.66');
  assert.match(runCommands(net, 'PC1', ['ipconfig /all']), /DHCP Servers[.: ]+10\.20\.10\.66/);
  // off-subnet traffic of the victim passes the test host (relayed, recorded, visible in tracert)
  assert.match(runCommands(net, 'PC1', ['tracert 10.20.20.10']), /1 {3}0 ms.*10\.20\.10\.66/);
  assert.match(sim(net, 'sim capture'), /10\.20\.10\.200 +-> 10\.20\.20\.10 .*가짜 게이트웨이/);
  sim(net, 'sim dhcp-server off');
  assert.equal(fmtIPv4(pc.gateway), '10.20.10.1');

  const hard = lan(SNOOP);
  const o2 = sim(hard, 'sim dhcp-server on');
  assert.match(o2, /2대 중 0대/);
  assert.match(o2, /%DHCP_SNOOPING-5-DHCP_SNOOPING_UNTRUSTED_PORT: .*DHCPOFFER.* on Fa0\/5 vlan 10/);
  assert.equal(fmtIPv4(hard.devices.get('PC1').host.gateway), '10.20.10.1');
});

test('threatsim 2: DHCP pool exhaustion; port security max MACs or the snooping rate limit stops it', () => {
  const net = lan();
  const out = sim(net, 'sim dhcp-exhaust');
  assert.match(out, /임대 15[34]개를 받았다[\s\S]*풀이 바닥났다/);
  net.addDevice('pc', 'NEW'); net.connect('NEW', 'Fa0', 'SW1', 'Fa0/9');
  kit(net).host('NEW', { dhcp: true });
  assert.match(ipOf(net, 'NEW'), /^169\.254\./);

  const ps = lan('interface fa0/5\nswitchport mode access\nswitchport port-security\nswitchport port-security maximum 2');
  const o2 = sim(ps, 'sim dhcp-exhaust');
  assert.match(o2, /포트 보안이 새 MAC을 막았다\(SW1 Fa0\/5, err-disabled\)/);
  assert.match(o2, /%PORT_SECURITY-2-PSECURE_VIOLATION/);
  assert.equal(ps.devices.get('SW1').iface('FastEthernet0/5').rt.err, 'psecure-violation');
  assert.ok(ps.devices.get('R1').rt.dhcpBindings.length <= 4);

  const rl = lan(`${SNOOP}\ninterface fa0/5\nip dhcp snooping limit rate 15`);
  const o3 = sim(rl, 'sim dhcp-exhaust');
  assert.match(o3, /요청 15개를 보냈고 임대 15개[\s\S]*속도 제한/);
  assert.match(swLogs(rl), /%PM-4-ERR_DISABLE: dhcp-rate-limit error detected on Fa0\/5/);
  assert.equal(rl.devices.get('SW1').iface('FastEthernet0/5').rt.err, 'dhcp-rate-limit');
});

test('threatsim 3: forged ARP answer for the gateway; DAI drops it', () => {
  const net = lan();
  const mac = net.devices.get('TH1').cfg.interfaces.get('FastEthernet0').mac;
  const out = sim(net, 'sim arp-claim 10.20.10.1');
  assert.match(out, /ARP 표가 바뀐 장비: PC1, PC2\./);
  assert.match(runCommands(net, 'PC1', ['ping -n 2 10.20.10.1']), /Received = 2/); // relayed: still works
  assert.match(runCommands(net, 'PC1', ['arp -a']), new RegExp(`10\\.20\\.10\\.1 +${mac}`));
  assert.match(sim(net, 'sim capture'), /10\.20\.10\.100 +-> 10\.20\.10\.1 .*ARP 위장, PC1/);
  sim(net, 'sim arp-claim off');
  runCommands(net, 'PC1', ['ping -n 1 10.20.10.1']);
  assert.doesNotMatch(runCommands(net, 'PC1', ['arp -a']), new RegExp(`10\\.20\\.10\\.1 +${mac}`));

  const hard = lan(`${SNOOP}\nip arp inspection vlan 10\ninterface g0/1\nip arp inspection trust`);
  runCommands(hard, 'PC1', ['ipconfig /renew']);
  const o2 = sim(hard, 'sim arp-claim 10.20.10.1');
  assert.match(o2, /ARP 표가 바뀐 장비가 없다/);
  assert.match(o2, /%SW_DAI-4-DHCP_SNOOPING_DENY: ARP from .*\/10\.20\.10\.1 on Fa0\/5 vlan 10/);
  assert.match(runCommands(hard, 'PC1', ['ping -n 1 10.20.10.1']), /Received = 1/);
  assert.doesNotMatch(runCommands(hard, 'PC1', ['arp -a']), new RegExp(mac));
  assert.match(sim(hard, 'sim capture'), /기록한 패킷이 없다/);
});

test('threatsim 4: claiming another host\'s IP; IP Source Guard drops it', () => {
  const net = lan();
  const mac = net.devices.get('TH1').cfg.interfaces.get('FastEthernet0').mac;
  const out = sim(net, 'sim ip-claim 10.20.10.100');
  assert.match(out, /받는 쪽 R1 Gi0\/0에 도착했다. 받는 쪽은 출발지가 10\.20\.10\.100인 패킷으로 처리/);
  assert.equal(net.devices.get('TH1').host.ip, parseIPv4('10.20.10.66'));
  assert.doesNotMatch(runCommands(net, 'R1', ['show ip arp']), new RegExp(`10\\.20\\.10\\.100 .*${mac}`)); // plain IP packets: no ARP
  // DAI alone does not look at IP packets
  const dai = lan(`${SNOOP}\nip arp inspection vlan 10\ninterface g0/1\nip arp inspection trust`);
  assert.equal(runThreat(dai, 'TH1', 'ip-claim', ['10.20.10.100']).effect, true);

  const hard = lan(`${SNOOP}\ninterface fa0/5\nip verify source`);
  const o2 = sim(hard, 'sim ip-claim 10.20.10.100');
  assert.match(o2, /스위치가 버렸다/);
  assert.match(o2, /%IPSG-4-DENY: traffic from 10\.20\.10\.100 \(\S+\) on Fa0\/5/);
  // IP Source Guard alone does not judge the forged ARP answer (that is DAI's job)
  assert.equal(runThreat(hard, 'TH1', 'arp-claim', ['10.20.10.1']).effect, true);
});

test('threatsim 5: MAC table fill floods unicast to the test host; port security stops it', () => {
  const net = lan();
  const out = sim(net, 'sim mac-table-fill');
  assert.match(out, new RegExp(`MAC 주소 표: ${CAM_LIMIT}/${CAM_LIMIT}개`));
  assert.equal(net.devices.get('SW1').rt.mac.size, CAM_LIMIT);
  runCommands(net, 'PC2', ['ping -n 1 10.20.10.1']);
  assert.match(sim(net, 'sim capture'), /10\.20\.10\.101 +-> 10\.20\.10\.1 .*MAC 표 범람, SW1 VLAN 10/);
  assert.match(sim(net, 'sim status'), /SW1 MAC 주소 표 가득 참/);

  const hard = lan('interface fa0/5\nswitchport mode access\nswitchport port-security');
  const o2 = sim(hard, 'sim mac-table-fill');
  assert.match(o2, /포트 보안이 막았다\(SW1 Fa0\/5, err-disabled\)/);
  assert.ok(hard.devices.get('SW1').rt.mac.size < 20);
  runCommands(hard, 'PC2', ['ping -n 1 10.20.10.1']);
  assert.match(sim(hard, 'sim capture'), /기록한 패킷이 없다/);
  // restrict: the port stays up, the extra addresses are dropped
  const rs = lan('interface fa0/5\nswitchport mode access\nswitchport port-security\nswitchport port-security violation restrict');
  assert.match(sim(rs, 'sim mac-table-fill'), /위반 프레임 버림/);
  assert.equal(rs.devices.get('SW1').iface('FastEthernet0/5').rt.status, 'up');
});

test('threatsim 6: superior BPDUs move the root; BPDU Guard err-disables, root guard blocks', () => {
  const net = lan();
  const th = net.devices.get('TH1');
  const out = sim(net, 'sim stp-priority 0');
  assert.match(out, /VLAN 10의 루트 브리지가 SW\d에서 이 단말로 바뀌었다/);
  for (const sw of ['SW1', 'SW2']) assert.equal(net.devices.get(sw).rt.stp[10].root.mac, th.baseMac);
  assert.match(runCommands(net, 'SW2', ['show spanning-tree vlan 10']), new RegExp(`Root ID +Priority +10\\n +Address +${th.baseMac}`));
  assert.equal(net.devices.get('SW1').rt.stp[10].rootPort, 'FastEthernet0/5');
  sim(net, 'sim stp-priority off');
  assert.notEqual(net.devices.get('SW1').rt.stp[10].root.mac, th.baseMac);
  // an inferior BPDU changes nothing
  assert.match(sim(net, 'sim stp-priority 61440'), /루트가 바뀌지 않았다/);

  const bg = lan('interface fa0/5\nspanning-tree portfast\nspanning-tree bpduguard enable');
  const o2 = sim(bg, 'sim stp-priority 0');
  assert.match(o2, /BPDU Guard가 .*err-disabled/);
  assert.match(o2, /%SPANTREE-2-BLOCK_BPDUGUARD: Received BPDU on port FastEthernet0\/5/);
  assert.notEqual(bg.devices.get('SW2').rt.stp[10].root.mac, th.baseMac);

  const rg = lan('interface fa0/5\nspanning-tree guard root');
  const o3 = sim(rg, 'sim stp-priority 4096');
  assert.match(o3, /root guard가 .*ROOT_Inc/);
  assert.match(o3, /%SPANTREE-2-ROOTGUARD_BLOCK: Root guard blocking port FastEthernet0\/5 on VLAN0010\./);
  assert.match(runCommands(rg, 'SW1', ['show spanning-tree vlan 10']), /Fa0\/5 +Desg BKN\*.*\*ROOT_Inc/);
  assert.match(runCommands(rg, 'TH1', ['ping 10.20.10.1']), /Received = 0/);
  assert.match(runCommands(rg, 'SW1', ['show running-config']), /interface FastEthernet0\/5\n(?: .*\n)*? spanning-tree guard root\n/);
  sim(rg, 'sim stp-priority off');
  assert.match(swLogs(rg), /ROOTGUARD_UNBLOCK: Root guard unblocking port FastEthernet0\/5 on VLAN0010/);
  assert.match(runCommands(rg, 'TH1', ['ping 10.20.10.1']), /Received = 4/);
});

test('threatsim 7: trunk request on a dynamic port; mode access / nonegotiate keep it an access port', () => {
  const net = lan();
  const out = sim(net, 'sim trunk-request');
  assert.match(out, /트렁크가 되었다[\s\S]*VLAN 1, 10, 20/);
  assert.match(runCommands(net, 'SW1', ['show interfaces trunk']), /Fa0\/5/);
  sim(net, 'sim trunk-request off');
  assert.doesNotMatch(runCommands(net, 'SW1', ['show interfaces trunk']), /Fa0\/5/);
  for (const fix of ['switchport mode access', 'switchport mode access\nswitchport nonegotiate']) {
    const hard = lan(`interface fa0/5\n${fix}`);
    assert.match(sim(hard, 'sim trunk-request'), /access로 남았다/, fix);
    assert.equal(hard.devices.get('SW1').iface('FastEthernet0/5').rt.op, 'access');
  }
});

test('threatsim 7b: double tagging reaches the inner VLAN only through a trunk whose native VLAN is the access VLAN', () => {
  const net = lan();
  const out = sim(net, 'sim double-tag 10 20');
  assert.match(out, /VLAN 20에서 이 프레임을 받은 장비: PC20\./);
  assert.match(sim(net, 'sim double-tag 20 10'), /access VLAN\(10\)과 바깥 태그가 달라/);
  const hard = lan();
  for (const sw of ['SW1', 'SW2']) cfg(hard, sw, 'vlan 999\nname NATIVE\ninterface g0/2\nswitchport trunk native vlan 999');
  assert.match(sim(hard, 'sim double-tag 10 20'), /native VLAN이 10인 트렁크가 없어/);
});

test('threatsim: effects are runtime only (gone after save/load) and sim stop clears them', () => {
  const net = lan();
  sim(net, 'sim dhcp-server on');
  sim(net, 'sim stp-priority 0');
  sim(net, 'sim trunk-request');
  const copy = createNetwork(JSON.parse(JSON.stringify(net.toJSON())));
  assert.equal(copy.devices.get('TH1').type, 'testhost');
  assert.equal(fmtIPv4(copy.devices.get('PC1').host.gateway), '10.20.10.1');
  assert.notEqual(copy.devices.get('SW1').rt.stp[10].root.mac, copy.devices.get('TH1').baseMac);
  assert.equal(copy.devices.get('SW1').iface('FastEthernet0/5').rt.op, 'access');
  assert.match(sim(net, 'sim status'), /가짜 DHCP 서버[\s\S]*BPDU 우선순위 0[\s\S]*트렁크 요청/);
  sim(net, 'sim stop');
  assert.match(sim(net, 'sim status'), /없음/);
  assert.equal(fmtIPv4(net.devices.get('PC1').host.gateway), '10.20.10.1');
  assert.equal(net.devices.get('SW1').iface('FastEthernet0/5').rt.op, 'access');
});

test('threatsim: grader check runs the scenario on a copy', () => {
  const net = lan();
  const checks = [
    { id: 'dhcp', type: 'threatSim', from: 'TH1', scenario: 'dhcp-server' },
    { id: 'arp', type: 'threatSim', from: 'TH1', scenario: 'arp-claim' },
    { id: 'ip', type: 'threatSim', from: 'TH1', scenario: 'ip-claim', victim: 'PC1' },
    { id: 'dtag', type: 'threatSim', from: 'TH1', scenario: 'double-tag', args: [10, 20], expect: 'effect' },
    { id: 'bad', type: 'threatSim', from: 'PC1', scenario: 'dhcp-server' },
  ];
  const r = grade(net, checks).results;
  assert.deepEqual(r.map((x) => x.ok), [false, false, false, true, false]);
  assert.match(r[4].detail, /시험 단말이 아니다/);
  assert.equal(net.devices.get('TH1').rt.threat, undefined); // the learner's network is untouched
  assert.equal(fmtIPv4(net.devices.get('PC1').host.gateway), '10.20.10.1');
  cfg(net, 'SW1', `${SNOOP}\nip arp inspection vlan 10\ninterface g0/1\nip arp inspection trust\ninterface fa0/5\nip verify source`);
  assert.deepEqual(grade(net, checks.slice(0, 3)).results.map((x) => x.ok), [true, true, true]);
  assert.equal(runThreat(net, 'TH1', 'nope').error, '모르는 시나리오: nope');
});
