// Simulation mode: packet-flow events recorded by engine/trace.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createNetwork, runCommands, pingIp, startSim, stopSim, sendPdu, untraced, parseIPv4 } from '../src/index.js';

const cfg = (net, d, text) => runCommands(net, d, ['conf t', ...text.trim().split('\n').map((x) => x.trim()), 'end']);
const ip = parseIPv4;

// PC1, PC2 -- SW1 -- R1 -- R2 -- PC3 ; R2 also NATs toward ISP -- WEB
function build() {
  const net = createNetwork();
  net.batch(() => {
    for (const [t, n] of [['router', 'R1'], ['router', 'R2'], ['router', 'ISP'], ['switch', 'SW1'], ['pc', 'PC1'], ['pc', 'PC2'], ['pc', 'PC3'], ['server', 'WEB']]) net.addDevice(t, n);
    net.connect('PC1', 'Fa0', 'SW1', 'Fa0/1');
    net.connect('PC2', 'Fa0', 'SW1', 'Fa0/2');
    net.connect('R1', 'Gi0/0', 'SW1', 'Gi0/1');
    net.connect('R1', 'Gi0/1', 'R2', 'Gi0/0');
    net.connect('R2', 'Gi0/1', 'PC3', 'Fa0');
    net.connect('R2', 'Se0/1/0', 'ISP', 'Se0/1/0');
    net.connect('ISP', 'Gi0/0', 'WEB', 'Fa0');
  });
  cfg(net, 'R1', `
    interface g0/0
    ip address 192.168.1.1 255.255.255.0
    no shutdown
    interface g0/1
    ip address 10.0.0.1 255.255.255.252
    no shutdown
    ip route 0.0.0.0 0.0.0.0 10.0.0.2`);
  cfg(net, 'R2', `
    interface g0/0
    ip address 10.0.0.2 255.255.255.252
    ip nat inside
    no shutdown
    interface g0/1
    ip address 10.1.0.1 255.255.255.0
    ip nat inside
    no shutdown
    interface s0/1/0
    ip address 203.0.113.1 255.255.255.252
    ip nat outside
    clock rate 64000
    no shutdown
    access-list 1 permit 192.168.1.0 0.0.0.255
    ip nat inside source static 192.168.1.10 203.0.113.5
    ip nat inside source list 1 interface s0/1/0 overload
    ip route 192.168.1.0 255.255.255.0 10.0.0.1
    ip route 0.0.0.0 0.0.0.0 203.0.113.2`);
  cfg(net, 'ISP', `
    interface s0/1/0
    ip address 203.0.113.2 255.255.255.252
    no shutdown
    interface g0/0
    ip address 8.8.8.1 255.255.255.0
    no shutdown
    ip route 203.0.113.5 255.255.255.255 203.0.113.1`);
  Object.assign(net.devices.get('PC1').host, { ip: ip('192.168.1.10'), prefix: 24, gateway: ip('192.168.1.1'), dns: ip('8.8.8.8') });
  Object.assign(net.devices.get('PC2').host, { ip: ip('192.168.1.11'), prefix: 24, gateway: ip('192.168.1.1') });
  Object.assign(net.devices.get('PC3').host, { ip: ip('10.1.0.10'), prefix: 24, gateway: ip('10.1.0.1') });
  const web = net.devices.get('WEB').host;
  Object.assign(web, { ip: ip('8.8.8.8'), prefix: 24, gateway: ip('8.8.8.1') });
  web.services.dns.enabled = true;
  web.services.dns.records.push({ name: 'www.skills.kr', type: 'A', addr: web.ip });
  web.services.http = { enabled: true };
  net.changed();
  return net;
}

const where = (e) => `${e.last ? e.last.dev : '-'}>${e.at.dev}`;
const has = (e, re) => e.decisions.some((d) => re.test(d));

test('routed ping: ARP before ICMP, routing and TTL decisions, reply delivered', () => {
  const net = build();
  const t = startSim(net);
  const out = runCommands(net, 'PC1', ['ping -n 3 10.1.0.10']);
  assert.match(out, /Reply from 10\.1\.0\.10/);
  const ev = t.events;
  const firstArp = ev.findIndex((e) => e.proto === 'ARP');
  const firstIcmpOnWire = ev.findIndex((e) => e.proto === 'ICMP' && e.last);
  assert.ok(firstArp > 0 && firstArp < firstIcmpOnWire, 'ARP request goes out before the first ICMP frame');
  assert.equal(ev[0].proto, 'ICMP');
  assert.equal(ev[0].result, 'create');
  assert.ok(has(ev[0], /ARP 표에 192\.168\.1\.1 없음 → ARP 요청 브로드캐스트/));
  const req = ev[firstArp];
  assert.equal(req.in[0].dst, 'ffff.ffff.ffff');
  assert.match(req.in[1].text, /ARP 요청/);
  const reply = ev.find((e) => e.proto === 'ARP' && where(e) === 'SW1>PC1');
  assert.ok(has(reply, /ARP 응답 수신 → ARP 표에 192\.168\.1\.1 =/));
  // R1 looks up the default route and decrements TTL
  const atR1 = ev.find((e) => e.proto === 'ICMP' && where(e) === 'SW1>R1' && e.result === 'forward');
  assert.ok(has(atR1, /TTL 128 → 127/));
  assert.ok(has(atR1, /라우팅 표에서 S\* 0\.0\.0\.0\/0 → Gi0\/1, 다음 홉 10\.0\.0\.2/));
  assert.equal(atR1.in[1].ttl, 128);
  assert.equal(atR1.out[1].ttl, 127);
  // the router drops the first packet while it resolves the next hop (IOS behaviour)
  assert.ok(ev.some((e) => e.result === 'drop' && e.at.dev === 'R1' && has(e, /ARP 해석 전/)));
  const done = ev.filter((e) => e.result === 'deliver' && e.proto === 'ICMP');
  assert.ok(done.some((e) => e.at.dev === 'PC3' && has(e, /에코 응답을 보냄/)));
  assert.ok(done.some((e) => e.at.dev === 'PC1' && has(e, /ping 성공/)));
  // times never go backwards and sequence numbers are 1..n
  ev.forEach((e, k) => { assert.equal(e.seq, k + 1); if (k) assert.ok(e.time >= ev[k - 1].time); });
  assert.doesNotThrow(() => JSON.stringify(ev));
  stopSim(net);
  assert.equal(net.tracer, null);
});

test('switch floods a broadcast and an unknown unicast, forwards a known one', () => {
  const net = build();
  pingIp(net, 'PC1', '192.168.1.11', 1); // ARP caches and MAC table warm
  const t = startSim(net);
  sendPdu(net, 'PC1', 'PC2');
  const known = t.events.find((e) => e.at.dev === 'SW1' && e.proto === 'ICMP');
  assert.ok(has(known, /MAC 표에서 .* → Fa0\/2 \(VLAN 1\)/));
  t.clear();
  runCommands(net, 'SW1', ['clear mac address-table dynamic']);
  sendPdu(net, 'PC1', 'PC2');
  const sw = t.events.find((e) => e.at.dev === 'SW1' && e.proto === 'ICMP');
  // an unknown unicast is flooded: the event says so and names every port the copies leave by
  assert.ok(has(sw, /MAC 표에 .* 없음 → VLAN 1의 다른 포트로 플러딩 \(Fa0\/2, Gi0\/1\)/), sw.decisions.join(' / '));
  assert.equal(sw.result, 'flood');
  const copy = t.events.find((e) => e.proto === 'ICMP' && where(e) === 'SW1>R1');
  assert.ok(copy && copy.result === 'drop' && has(copy, /자기 MAC이 아님/));
  t.clear();
  runCommands(net, 'PC1', ['arp -d']);
  net.devices.get('PC1').rt.arp.clear();
  sendPdu(net, 'PC1', 'PC2');
  const bc = t.events.find((e) => e.proto === 'ARP' && e.at.dev === 'SW1');
  assert.ok(has(bc, /브로드캐스트 → VLAN 1의 다른 포트로 플러딩 \(Fa0\/2, Gi0\/1\)/));
  assert.equal(bc.result, 'flood');
  const copies = t.events.filter((e) => e.proto === 'ARP' && e.last?.dev === 'SW1' && e.in[0].dst === 'ffff.ffff.ffff');
  assert.deepEqual(copies.map((e) => e.at.dev).sort(), ['PC2', 'R1']);
  assert.equal(copies[0].time, copies[1].time, 'flood copies leave in the same step');
  assert.ok(has(copies.find((e) => e.at.dev === 'R1'), /자기 주소가 아님/));
});

test('ACL drop names the list and the line', () => {
  const net = build();
  cfg(net, 'R1', `
    access-list 101 permit tcp any any eq 80
    access-list 101 deny icmp 192.168.1.0 0.0.0.255 host 10.1.0.10
    access-list 101 permit ip any any
    interface g0/0
    ip access-group 101 in`);
  pingIp(net, 'PC1', '10.1.0.10', 2);
  const t = startSim(net);
  const r = sendPdu(net, 'PC1', 'PC3');
  assert.equal(r.r, 'U');
  const drop = t.events.find((e) => e.result === 'drop' && e.at.dev === 'R1');
  assert.ok(has(drop, /입력 ACL 101 20번 줄 "deny icmp 192\.168\.1\.0 0\.0\.0\.255 host 10\.1\.0\.10"에 걸려 버림/), drop.decisions.join('\n'));
  // the router answers with ICMP unreachable
  assert.ok(t.events.some((e) => e.at.dev === 'R1' && e.result === 'create' && /목적지 도달 불가/.test(e.info)));
  assert.ok(t.events.some((e) => e.at.dev === 'PC1' && e.result === 'deliver' && has(e, /도달 불가 수신/)));
});

test('NAT translation shows inside local -> inside global and back', () => {
  const net = build();
  pingIp(net, 'PC1', '8.8.8.8', 2);
  const t = startSim(net);
  assert.equal(sendPdu(net, 'PC1', '8.8.8.8').r, '!');
  const out = t.events.find((e) => e.at.dev === 'R2' && e.proto === 'ICMP' && has(e, /^NAT: 192\.168\.1\.10 → 203\.0\.113\.5/));
  assert.ok(out, t.events.filter((e) => e.at.dev === 'R2').map((e) => e.decisions.join(' / ')).join('\n'));
  assert.equal(out.in[1].src, '192.168.1.10');
  assert.equal(out.out[1].src, '203.0.113.5');
  assert.equal(out.out[0].name, 'HDLC');
  const back = t.events.find((e) => e.at.dev === 'R2' && has(e, /NAT: 목적지 203\.0\.113\.5 → 192\.168\.1\.10/));
  assert.ok(back);
  // PAT for another inside host keeps the interface address
  pingIp(net, 'PC2', '8.8.8.8', 2);
  t.clear();
  sendPdu(net, 'PC2', '8.8.8.8');
  assert.ok(t.events.some((e) => e.at.dev === 'R2' && has(e, /NAT: 192\.168\.1\.11 → 203\.0\.113\.1/)));
});

test('TTL expiry and missing route are explained', () => {
  const net = build();
  pingIp(net, 'PC1', '10.1.0.10', 2);
  const t = startSim(net);
  runCommands(net, 'PC1', ['tracert 10.1.0.10']);
  assert.ok(t.events.some((e) => e.at.dev === 'R1' && has(e, /TTL이 0이 됨 → 버리고 ICMP 시간 초과/)));
  assert.ok(t.events.some((e) => e.at.dev === 'PC1' && has(e, /시간 초과 수신/)));
  t.clear();
  cfg(net, 'R1', 'no ip route 0.0.0.0 0.0.0.0 10.0.0.2');
  sendPdu(net, 'PC1', '172.16.0.1');
  assert.ok(t.events.some((e) => e.at.dev === 'R1' && has(e, /라우팅 표에 172\.16\.0\.1 경로 없음/)));
});

test('DNS, Telnet and web requests are recorded with their protocols', () => {
  const net = build();
  cfg(net, 'R1', `
    username admin secret cisco
    line vty 0 4
    login local
    transport input telnet`);
  pingIp(net, 'PC1', '8.8.8.8', 2);
  const t = startSim(net);
  assert.match(runCommands(net, 'PC1', ['nslookup www.skills.kr']), /Name:\s+www\.skills\.kr\nAddress:\s+8\.8\.8\.8/);
  assert.ok(t.events.some((e) => e.proto === 'DNS' && e.at.dev === 'WEB' && has(e, /DNS 질의 수신/)));
  t.clear();
  runCommands(net, 'PC1', ['telnet 192.168.1.1']);
  assert.ok(t.events.some((e) => e.proto === 'Telnet' && e.at.dev === 'R1' && has(e, /연결 요청\(SYN\) 수신/)));
  assert.ok(t.events.find((e) => e.proto === 'Telnet' && e.in)?.in.some((l) => l.name === 'TCP' && l.dport === 23));
  t.clear();
  const page = runCommands(net, 'PC1', ['curl http://www.skills.kr/']);
  assert.match(page, /200 OK/);
  const protos = new Set(t.events.map((e) => e.proto));
  assert.ok(protos.has('DNS') && protos.has('HTTP'));
  assert.ok(t.events.some((e) => e.proto === 'HTTP' && e.at.dev === 'WEB' && has(e, /HTTP GET \/ 수신/)));
});

test('DHCP exchange: DISCOVER, OFFER, REQUEST, ACK', () => {
  const net = build();
  cfg(net, 'R1', `
    ip dhcp excluded-address 192.168.1.1 192.168.1.20
    ip dhcp pool LAN
    network 192.168.1.0 255.255.255.0
    default-router 192.168.1.1`);
  const t = startSim(net);
  net.devices.get('PC2').host.ipMode = 'dhcp';
  runCommands(net, 'PC2', ['ipconfig /renew']);
  const names = t.events.filter((e) => e.proto === 'DHCP' && e.result === 'create' || (e.proto === 'DHCP' && e.result === 'deliver')).map((e) => e.info);
  assert.deepEqual(names, ['DHCP DISCOVER', 'DHCP OFFER', 'DHCP REQUEST', 'DHCP ACK']);
  assert.ok(t.events.some((e) => e.at.dev === 'R1' && has(e, /풀 LAN에서 192\.168\.1\.21 제안/)));
  assert.ok(t.events.some((e) => e.at.dev === 'PC2' && has(e, /DHCP ACK 수신 → IP 192\.168\.1\.21\/24, 기본 게이트웨이 192\.168\.1\.1/)));
});

test('IPv6 ping records neighbour discovery before ICMPv6', () => {
  const net = createNetwork();
  net.batch(() => { net.addDevice('router', 'R1'); net.addDevice('pc', 'PC1'); net.connect('R1', 'Gi0/0', 'PC1', 'Fa0'); });
  cfg(net, 'R1', 'ipv6 unicast-routing\ninterface g0/0\nipv6 address 2001:db8:1::1/64\nno shutdown');
  Object.assign(net.devices.get('PC1').host, { ipv6Mode: 'auto' });
  net.changed();
  const t = startSim(net);
  runCommands(net, 'R1', ['ping 2001:db8:1::1']); // own address: delivered locally
  t.clear();
  const pc = net.devices.get('PC1');
  const out = runCommands(net, 'PC1', ['ping -n 1 2001:db8:1::1']);
  assert.match(out, /Reply from 2001:db8:1::1/i);
  const nd = t.events.findIndex((e) => e.proto === 'ND');
  const v6 = t.events.findIndex((e) => e.proto === 'ICMPv6' && e.last);
  assert.ok(nd > 0 && nd < v6, t.events.map((e) => e.proto).join(','));
  assert.match(t.events[nd].in[0].dst, /^3333\.ff/);
  assert.ok(pc);
});

test('control plane and grading stay out of the record', () => {
  const net = build();
  const t = startSim(net);
  untraced(net, () => pingIp(net, 'PC1', '10.1.0.10', 2));
  assert.equal(t.events.length, 0);
  cfg(net, 'R1', 'ip sla 1\nicmp-echo 10.0.0.2\nip sla schedule 1 life forever start-time now\ntrack 1 ip sla 1 reachability');
  assert.equal(t.events.length, 0, 'IP SLA probes are not recorded');
});

test('without a tracer forwarding behaves and performs as before', () => {
  const a = build(), b = build();
  const t = startSim(b);
  const ra = [], rb = [];
  for (const dst of ['10.1.0.10', '8.8.8.8', '192.168.1.11', '172.16.0.1']) { ra.push(pingIp(a, 'PC1', dst, 3).join('')); rb.push(pingIp(b, 'PC1', dst, 3).join('')); }
  assert.deepEqual(ra, rb, 'same results with and without recording');
  assert.ok(t.events.length > 0);
  // hooks only read net.tracer when nothing is attached
  let reads = 0;
  Object.defineProperty(a, 'tracer', { get() { reads++; return null; }, configurable: true });
  pingIp(a, 'PC1', '10.1.0.10', 1);
  assert.ok(reads > 0 && reads < 100, `reads=${reads}`);
  const time = (net) => { const t0 = performance.now(); for (let k = 0; k < 40; k++) pingIp(net, 'PC1', '10.1.0.10', 4); return performance.now() - t0; };
  delete a.tracer; a.tracer = null;
  time(a); time(b); // warm up
  const plain = time(a), traced = time(b);
  assert.ok(plain < traced, `plain ${plain.toFixed(1)}ms should be below traced ${traced.toFixed(1)}ms`);
  assert.ok(plain < 2000, `160 pings took ${plain.toFixed(0)}ms`);
});

test('L3 switch learns a host MAC on the physical port, not on the SVI (fix)', () => {
  const net = createNetwork();
  net.batch(() => { net.addDevice('l3switch', 'MS'); net.addDevice('pc', 'PC1'); net.connect('PC1', 'Fa0', 'MS', 'Fa0/2'); });
  cfg(net, 'MS', 'ip routing\nvlan 20\ninterface fa0/2\nswitchport mode access\nswitchport access vlan 20\ninterface vlan 20\nip address 192.168.20.1 255.255.255.0\nno shutdown');
  Object.assign(net.devices.get('PC1').host, { ip: ip('192.168.20.10'), prefix: 24, gateway: ip('192.168.20.1') });
  net.changed();
  assert.deepEqual(pingIp(net, 'PC1', '192.168.20.1', 2), ['!', '!']);
  assert.match(runCommands(net, 'MS', ['show mac address-table']), /20\s+\S+\s+DYNAMIC\s+Fa0\/2/);
  const t = startSim(net);
  sendPdu(net, 'PC1', 'MS');
  const at = t.events.find((e) => e.at.dev === 'MS' && e.proto === 'ICMP');
  assert.ok(has(at, /Vl20의 MAC → 자기 인터페이스로 받음/), JSON.stringify(t.events.map((e) => e.decisions)));
});

test('event limit keeps memory bounded', () => {
  const net = build();
  const t = startSim(net, { limit: 30 });
  pingIp(net, 'PC1', '10.1.0.10', 10);
  assert.equal(t.events.length, 30);
  assert.ok(t.dropped > 0);
});
