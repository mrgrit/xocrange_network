// Engine defects found while writing the NA textbook (content-pack/na-switching/editorial/engine-defects.md).
// Each test is the reproduction from that list, checked against the behaviour of Cisco IOS / RFC 4861.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createNetwork, runCommands, openTerminal, pingIp, startSim, sendPdu, parseIPv4, parseIPv6, ping6 } from '../src/index.js';
import { runningConfig } from '../src/ios/runconfig.js';

const cfg = (net, d, text) => runCommands(net, d, ['conf t', ...text.trim().split('\n').map((x) => x.trim()), 'end']);
const ip = parseIPv4;
const host = (net, id, addr, prefix, gw) => Object.assign(net.devices.get(id).host, { ipMode: 'static', ip: ip(addr), prefix, gateway: gw ? ip(gw) : null });
const has = (e, re) => e.decisions.some((d) => re.test(d));

function devs(list, links = []) {
  const net = createNetwork();
  net.batch(() => {
    for (const [t, n] of list) net.addDevice(t, n);
    for (const l of links) net.connect(...l);
  });
  return net;
}

function term(net, id, lines) {
  const t = openTerminal(net, id);
  t.start();
  for (const l of lines) t.input(l);
  return t;
}

// ---- prompts --------------------------------------------------------------------
test('D-01 interface range prompt is (config-if-range)#, a subinterface (config-subif)#', () => {
  const net = devs([['switch', 'S1'], ['router', 'R1']]);
  const s = term(net, 'S1', ['enable', 'configure terminal', 'interface range FastEthernet0/1 - 2']);
  assert.equal(s.prompt(), 'S1(config-if-range)#');
  s.input('exit');
  s.input('interface FastEthernet0/1');
  assert.equal(s.prompt(), 'S1(config-if)#');
  const r = term(net, 'R1', ['enable', 'configure terminal', 'interface GigabitEthernet0/1.20']);
  assert.equal(r.prompt(), 'R1(config-subif)#');
  r.input('encapsulation dot1Q 20');
  assert.equal(r.prompt(), 'R1(config-subif)#');
  r.input('interface GigabitEthernet0/1');
  assert.equal(r.prompt(), 'R1(config-if)#');
});

// ---- show ip route without ip routing ------------------------------------------------
test('D-02 show ip route on a switch with IP routing off shows the default gateway', () => {
  const net = devs([['switch', 'S1'], ['l3switch', 'D1']]);
  cfg(net, 'S1', 'interface vlan 1\nip address 10.1.1.2 255.255.255.0\nno shutdown\nip default-gateway 10.1.1.1');
  const out = runCommands(net, 'S1', ['show ip route']);
  assert.match(out, /^Default gateway is 10\.1\.1\.1$/m);
  assert.match(out, /^Host {15}Gateway {11}Last Use {4}Total Uses {2}Interface$/m);
  assert.match(out, /ICMP redirect cache is empty/);
  assert.doesNotMatch(out, /Gateway of last resort|S\*/);
  assert.match(runCommands(net, 'D1', ['show ip route']), /^Default gateway is not set$/m);
  cfg(net, 'D1', 'ip routing');
  assert.match(runCommands(net, 'D1', ['show ip route']), /Gateway of last resort is not set/);
});

// ---- help ---------------------------------------------------------------------------
test('D-03 "?" shows the description of the keyword in this command', () => {
  const net = devs([['switch', 'S1'], ['router', 'R1']]);
  const s = term(net, 'S1', ['enable', 'configure terminal', 'interface range FastEthernet0/21 - 22']);
  const h = s.help('channel-group 1 mode ');
  assert.match(h, /^ {2}active +Enable LACP unconditionally$/m);
  assert.match(h, /^ {2}auto +Enable PAgP only if a PAgP device is detected$/m);
  assert.match(h, /^ {2}desirable +Enable PAgP unconditionally$/m);
  assert.match(h, /^ {2}on +Enable Etherchannel only$/m);
  assert.match(h, /^ {2}passive +Enable LACP only if a LACP device is detected$/m);
  assert.match(s.help('switchport mode '), /access +Set trunking mode to ACCESS unconditionally/);
  assert.match(s.help(''), /passive-interface|switchport +Set switching mode characteristics/); // others keep their text
  const r = term(net, 'R1', ['enable', 'configure terminal', 'ip dhcp pool AP', 'network 10.1.1.0 255.255.255.0']);
  const o = r.help('option 43 ');
  assert.match(o, /^ {2}ip +Data is one or more IP addresses$/m);
  assert.match(o, /^ {2}hex +Data is in hexadecimal$/m);
  assert.doesNotMatch(o, /Global IP configuration/);
  r.input('exit');
  assert.match(r.help('ip '), /Global IP|dhcp/); // "ip" after nothing is still the global command
});

// ---- output filter --------------------------------------------------------------------
test('D-04 "| include" is case-sensitive, as on IOS', () => {
  const net = devs([['switch', 'S1'], ['switch', 'S2']], [['S1', 'Fa0/1', 'S2', 'Fa0/1']]);
  const lower = runCommands(net, 'S1', ['show spanning-tree | include root']);
  assert.doesNotMatch(lower, /Root ID/);
  assert.match(runCommands(net, 'S1', ['show spanning-tree | include Root']), /Root ID/);
  assert.match(runCommands(net, 'S1', ['show running-config | include hostname']), /hostname S1/);
  assert.equal(runCommands(net, 'S1', ['show running-config | include HOSTNAME']).split('\n').filter((l) => /^hostname/.test(l)).length, 0);
});

// ---- STP --------------------------------------------------------------------------------
test('D-05 spanning-tree vlan <list> port-priority changes only the listed VLANs', () => {
  const net = devs([['switch', 'S1'], ['switch', 'S2']], [['S1', 'Fa0/1', 'S2', 'Fa0/1'], ['S1', 'Fa0/2', 'S2', 'Fa0/2']]);
  for (const d of ['S1', 'S2']) cfg(net, d, 'vlan 10\nvlan 30\ninterface range fa0/1 - 2\nswitchport mode trunk');
  cfg(net, 'S1', 'interface fa0/2\nspanning-tree vlan 10 port-priority 64');
  const prio = (v) => runCommands(net, 'S1', [`show spanning-tree vlan ${v}`]).split('\n').find((l) => l.startsWith('Fa0/2'));
  assert.match(prio(10), /64\.2 /);
  assert.match(prio(30), /128\.2 /);
  assert.match(runningConfig(net, net.devices.get('S1')), /interface FastEthernet0\/2\n(?: .*\n)* spanning-tree vlan 10 port-priority 64/);
  // the non-root switch picks the port whose sender port ID is lower: Fa0/2 for VLAN 10 only
  cfg(net, 'S1', 'spanning-tree vlan 10,30 priority 4096');
  const role = (v, p) => runCommands(net, 'S2', [`show spanning-tree vlan ${v}`]).split('\n').find((l) => l.startsWith(p));
  assert.match(role(10, 'Fa0/2'), /Root FWD/);
  assert.match(role(30, 'Fa0/1'), /Root FWD/);
  cfg(net, 'S1', 'interface fa0/2\nno spanning-tree vlan 10 port-priority 64');
  assert.match(prio(10), /128\.2 /);
});

test('D-06 spanning-tree vlan N root primary looks at the current root priority', () => {
  const net = devs([['switch', 'S1'], ['switch', 'S2'], ['switch', 'S3']], [['S1', 'Gi0/1', 'S2', 'Gi0/1'], ['S2', 'Gi0/2', 'S3', 'Gi0/1']]);
  for (const d of ['S1', 'S2', 'S3']) cfg(net, d, 'vlan 200\ninterface range gi0/1 - 2\nswitchport mode trunk');
  // every switch at 32768: 24576 is enough
  cfg(net, 'S2', 'spanning-tree vlan 200 root primary');
  assert.match(runningConfig(net, net.devices.get('S2')), /^spanning-tree vlan 200 priority 24576$/m);
  // the root at 4096: 4096 less than that
  cfg(net, 'S3', 'spanning-tree vlan 200 priority 4096');
  cfg(net, 'S1', 'spanning-tree vlan 200 root primary');
  assert.match(runningConfig(net, net.devices.get('S1')), /^spanning-tree vlan 200 priority 0$/m);
  assert.match(runCommands(net, 'S1', ['show spanning-tree vlan 200']), /This bridge is the root/);
  // secondary stays 28672
  cfg(net, 'S2', 'spanning-tree vlan 200 root secondary');
  assert.match(runningConfig(net, net.devices.get('S2')), /^spanning-tree vlan 200 priority 28672$/m);
});

// ---- VLAN / VTP / switchport output ------------------------------------------------------
test('D-07 vtp domain names the previous domain', () => {
  const net = devs([['switch', 'S1']]);
  const t = term(net, 'S1', ['enable', 'configure terminal']);
  assert.equal(t.input('vtp domain NURI-HQ'), 'Changing VTP domain name from NULL to NURI-HQ');
  assert.equal(t.input('vtp domain OTHER'), 'Changing VTP domain name from NURI-HQ to OTHER');
});

test('D-08 a static access port shows Negotiation of Trunking: Off and native encapsulation', () => {
  const net = devs([['switch', 'S1'], ['pc', 'PC1']], [['PC1', 'Fa0', 'S1', 'Fa0/5']]);
  cfg(net, 'S1', 'interface fa0/5\nswitchport mode access\ninterface fa0/6\nswitchport mode trunk');
  const sp = (p) => runCommands(net, 'S1', [`show interfaces ${p} switchport`]);
  assert.match(sp('fa0/5'), /Operational Mode: static access\nAdministrative Trunking Encapsulation: dot1q\nOperational Trunking Encapsulation: native\nNegotiation of Trunking: Off/);
  assert.match(sp('fa0/6'), /Negotiation of Trunking: On/);
  assert.match(sp('fa0/7'), /Administrative Mode: dynamic auto\nOperational Mode: down\nAdministrative Trunking Encapsulation: dot1q\nNegotiation of Trunking: On/);
});

test('D-10 show ip dhcp pool counts excluded addresses inside the pool', () => {
  const net = devs([['router', 'R1']]);
  cfg(net, 'R1', 'ip dhcp excluded-address 10.20.100.1 10.20.100.10\nip dhcp excluded-address 10.20.100.254\nip dhcp excluded-address 10.30.0.1 10.30.0.99\nip dhcp pool AP\nnetwork 10.20.100.0 255.255.255.0');
  const out = runCommands(net, 'R1', ['show ip dhcp pool']);
  assert.match(out, /Excluded addresses {13}: 11$/m);
  assert.match(out, /0 \/ 11 \/ 254$/m);
});

// ---- proxy ARP ------------------------------------------------------------------------------
function proxyNet() {
  const net = devs([['router', 'R1'], ['switch', 'SA'], ['switch', 'SB'], ['pc', 'PA'], ['pc', 'PB']],
    [['R1', 'Gi0/0', 'SA', 'Gi0/1'], ['R1', 'Gi0/1', 'SB', 'Gi0/1'], ['PA', 'Fa0', 'SA', 'Fa0/1'], ['PB', 'Fa0', 'SB', 'Fa0/1']]);
  cfg(net, 'R1', 'interface g0/0\nip address 10.20.200.1 255.255.255.192\nno shutdown\ninterface g0/1\nip address 10.20.200.65 255.255.255.192\nno shutdown');
  host(net, 'PA', '10.20.200.11', 24, '10.20.200.1'); // mask too wide: 10.20.200.74 looks local
  host(net, 'PB', '10.20.200.74', 26, '10.20.200.65');
  net.changed();
  return net;
}

test('D-11 IOS proxy ARP is on by default and "no ip proxy-arp" turns it off', () => {
  const net = proxyNet();
  assert.deepEqual(pingIp(net, 'PA', '10.20.200.74'), ['!', '!', '!', '!']);
  const arp = runCommands(net, 'PA', ['arp -a']);
  const r1mac = net.devices.get('R1').iface('GigabitEthernet0/0').mac;
  assert.ok(arp.includes(r1mac), 'PA learned R1 Gi0/0 MAC for 10.20.200.74');
  // simulation mode names the proxy answer
  runCommands(net, 'PA', ['arp -d']);
  const t = startSim(net);
  sendPdu(net, 'PA', '10.20.200.74');
  assert.ok(t.events.some((e) => e.proto === 'ARP' && e.at.dev === 'R1' && has(e, /proxy ARP/)));
  // off on the receiving interface: no answer
  const net2 = proxyNet();
  cfg(net2, 'R1', 'interface g0/0\nno ip proxy-arp');
  assert.deepEqual(pingIp(net2, 'PA', '10.20.200.74'), ['.', '.', '.', '.']);
  // the router does not answer for an address of the receiving subnet
  const net3 = proxyNet();
  host(net3, 'PA', '10.20.200.11', 24, '10.20.200.1');
  assert.deepEqual(pingIp(net3, 'PA', '10.20.200.30'), ['.', '.', '.', '.']);
});

// ---- simulation records ------------------------------------------------------------------------
function lanNet() {
  const net = devs([['router', 'R1'], ['switch', 'SW1'], ['switch', 'SW2'], ['pc', 'PC1'], ['pc', 'PC2'], ['pc', 'PC3'], ['pc', 'PC9']],
    [['PC1', 'Fa0', 'SW1', 'Fa0/1'], ['PC2', 'Fa0', 'SW1', 'Fa0/2'], ['PC3', 'Fa0', 'SW1', 'Fa0/3'], ['R1', 'Gi0/0', 'SW1', 'Gi0/1'], ['SW1', 'Gi0/2', 'SW2', 'Gi0/1'], ['R1', 'Gi0/1', 'PC9', 'Fa0']]);
  cfg(net, 'R1', 'interface g0/0\nip address 192.168.1.1 255.255.255.0\nno shutdown\ninterface g0/1\nip address 10.9.9.1 255.255.255.0\nno shutdown');
  host(net, 'PC1', '192.168.1.11', 24, '192.168.1.1');
  host(net, 'PC2', '192.168.1.12', 24, '192.168.1.1');
  host(net, 'PC3', '192.168.1.13', 24, '192.168.1.1');
  host(net, 'PC9', '10.9.9.9', 24, '10.9.9.1');
  net.changed();
  return net;
}

test('D-12 unknown unicast: the switch event is a flood and names every port the copies leave by', () => {
  const net = lanNet();
  pingIp(net, 'PC1', '192.168.1.12', 1);
  runCommands(net, 'SW1', ['clear mac address-table dynamic']);
  const t = startSim(net);
  sendPdu(net, 'PC1', '192.168.1.12');
  const sw = t.events.find((e) => e.at.dev === 'SW1' && e.proto === 'ICMP');
  assert.equal(sw.result, 'flood');
  assert.ok(has(sw, /VLAN 1의 다른 포트로 플러딩 \(Fa0\/2, Fa0\/3, Gi0\/1, Gi0\/2\)$/), sw.decisions.join(' / '));
  assert.ok(has(sw, /^Fa0\/2, Fa0\/3, Gi0\/1, Gi0\/2로 태그 없이 보냄$/));
  // SW2 has no host: its copy is shown too
  assert.ok(t.events.some((e) => e.last?.dev === 'SW1' && e.at.dev === 'SW2' && e.proto === 'ICMP'));
});

test('D-13 a broadcast names the ports toward switches without hosts, and a dead end is recorded', () => {
  const net = lanNet();
  const t = startSim(net);
  sendPdu(net, 'PC1', '192.168.1.12');
  const bc = t.events.find((e) => e.proto === 'ARP' && e.at.dev === 'SW1');
  assert.ok(has(bc, /브로드캐스트 → VLAN 1의 다른 포트로 플러딩 \(Fa0\/2, Fa0\/3, Gi0\/1, Gi0\/2\)/), bc.decisions.join(' / '));
  const sw2 = t.events.find((e) => e.proto === 'ARP' && e.at.dev === 'SW2');
  assert.equal(sw2.result, 'drop');
  assert.ok(has(sw2, /VLAN 1에 내보낼 다른 포트가 없음 → 버림/));
  // a PC alone in its VLAN: the ARP request still reaches the switch, which drops it
  const net2 = lanNet();
  cfg(net2, 'SW1', 'vlan 20\ninterface fa0/3\nswitchport mode access\nswitchport access vlan 20');
  const t2 = startSim(net2);
  sendPdu(net2, 'PC3', '192.168.1.12');
  const ev = t2.events.find((e) => e.last?.dev === 'PC3' && e.at.dev === 'SW1');
  assert.ok(ev, t2.events.map((e) => `${e.last?.dev}>${e.at.dev} ${e.proto} ${e.result}`).join('\n'));
  assert.equal(ev.result, 'drop');
  assert.ok(has(ev, /VLAN 20에 내보낼 다른 포트가 없음 → 버림/));
});

test('D-14 the router event that starts next-hop ARP carries the drop (no empty result)', () => {
  const net = lanNet();
  pingIp(net, 'PC1', '192.168.1.1', 1); // PC1 knows R1; R1 does not know PC9 yet
  const t = startSim(net);
  sendPdu(net, 'PC1', '10.9.9.9');
  const atR1 = t.events.find((e) => e.at.dev === 'R1' && e.proto === 'ICMP' && e.last);
  assert.equal(atR1.result, 'drop');
  assert.ok(has(atR1, /ARP 표에 10\.9\.9\.9 없음 → ARP 요청 브로드캐스트/));
  assert.ok(has(atR1, /ARP 해석 전이라 이 패킷은 버림/));
  assert.ok(t.events.every((e) => e.result), 'every event has a result');
  assert.equal(t.events.filter((e) => e.proto === 'ICMP' && e.result === 'drop').length, 1, 'one drop event for the packet');
});

// ---- EtherChannel -------------------------------------------------------------------------------
function ecNet() {
  return devs([['switch', 'A'], ['switch', 'B']], [['A', 'Fa0/21', 'B', 'Fa0/21'], ['A', 'Fa0/22', 'B', 'Fa0/22']]);
}
const summaryLine = (net, d) => runCommands(net, d, ['show etherchannel summary']).split('\n').find((l) => /^1 /.test(l)) || '';

test('D-15 EtherChannel: members whose settings differ are suspended (s), compatible ones bundle', () => {
  let net = ecNet();
  cfg(net, 'A', 'interface range fa0/21 - 22\nchannel-group 1 mode active');
  cfg(net, 'B', 'interface range fa0/21 - 22\nchannel-group 1 mode passive');
  assert.match(summaryLine(net, 'A'), /Po1\(SU\) +LACP +Fa0\/21\(P\) Fa0\/22\(P\)/);
  // speed/duplex differ from the other member
  net = ecNet();
  cfg(net, 'A', 'interface fa0/22\nspeed 10\nduplex half\ninterface range fa0/21 - 22\nchannel-group 1 mode active');
  cfg(net, 'B', 'interface range fa0/21 - 22\nchannel-group 1 mode passive');
  assert.match(summaryLine(net, 'A'), /Fa0\/21\(P\) Fa0\/22\(s\)/);
  assert.match(summaryLine(net, 'B'), /Fa0\/21\(P\) Fa0\/22\(I\)/);
  assert.match(runCommands(net, 'A', ['show interfaces status']), /^Fa0\/22 .* half +10 /m);
  // access VLAN differs from the Port-channel (made from the first member)
  net = ecNet();
  cfg(net, 'A', 'interface fa0/21\nswitchport mode access\nswitchport access vlan 10\ninterface fa0/22\nswitchport mode access\nswitchport access vlan 20\ninterface range fa0/21 - 22\nchannel-group 1 mode active');
  cfg(net, 'B', 'interface range fa0/21 - 22\nswitchport mode access\nswitchport access vlan 10\nchannel-group 1 mode passive');
  assert.match(summaryLine(net, 'A'), /Fa0\/21\(P\) Fa0\/22\(s\)/);
  // trunk vs access on the other side
  net = ecNet();
  cfg(net, 'A', 'interface range fa0/21 - 22\nchannel-group 1 mode active');
  cfg(net, 'B', 'interface fa0/22\nswitchport mode trunk\nswitchport trunk allowed vlan 20\ninterface range fa0/21 - 22\nchannel-group 1 mode passive');
  assert.match(summaryLine(net, 'B'), /Fa0\/21\(P\) Fa0\/22\(s\)/);
  // members configured through the Port-channel only (older saved labs): still bundled
  net = ecNet();
  for (const d of ['A', 'B']) cfg(net, d, 'interface range fa0/21 - 22\nchannel-group 1 mode on\ninterface port-channel 1\nswitchport mode trunk');
  assert.match(summaryLine(net, 'A'), /Fa0\/21\(P\) Fa0\/22\(P\)/);
  assert.match(runCommands(net, 'A', ['show interfaces trunk']), /^Po1 +on/m);
});

// ---- IPv6 neighbor discovery ----------------------------------------------------------------------
test('D-16 NS source is the address of the prompting packet; a router queues the first packet (RFC 4861 7.2.2)', () => {
  const net = devs([['router', 'R1'], ['pc', 'PA'], ['pc', 'PB']], [['PA', 'Fa0', 'R1', 'Gi0/0'], ['PB', 'Fa0', 'R1', 'Gi0/1']]);
  cfg(net, 'R1', 'ipv6 unicast-routing\ninterface g0/0\nipv6 address 2001:db8:1::1/64\nno shutdown\ninterface g0/1\nipv6 address 2001:db8:2::1/64\nno shutdown');
  Object.assign(net.devices.get('PA').host, { ipv6Mode: 'static', ipv6: parseIPv6('2001:db8:1::10'), ipv6Len: 64, ipv6Gateway: parseIPv6('2001:db8:1::1') });
  Object.assign(net.devices.get('PB').host, { ipv6Mode: 'static', ipv6: parseIPv6('2001:db8:2::10'), ipv6Len: 64, ipv6Gateway: parseIPv6('2001:db8:2::1') });
  net.changed();
  const t = startSim(net);
  runCommands(net, 'PA', ['ping -n 1 2001:db8:1::1']);
  const ns = t.events.find((e) => e.proto === 'ND' && e.last?.dev === 'PA');
  assert.ok(ns, t.events.map((e) => `${e.proto} ${e.last?.dev}>${e.at.dev}`).join('\n'));
  assert.equal(ns.in.find((l) => l.layer === 'L3').src, '2001:DB8:1::10');
  t.clear();
  assert.deepEqual(ping6(net, net.devices.get('PA'), parseIPv6('2001:db8:2::10')).map((r) => r.r), ['!', '!', '!', '!']);
});
