// [asa] Cisco ASA 9.x firewall device: CLI modes, nameif / security levels, stateful default policy, ICMP
// inspection, access-group with real (untranslated) addresses, object / twice NAT, object-groups,
// management access (ssh / telnet / http / icmp), syslog, packet-tracer, show output, save / reload,
// save/load (toJSON) and grader checks (failover included).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createNetwork, runCommands, pingIp, tcpConnect, parseIPv4, fmtIPv4, openTerminal, traceroute, powerCycle } from '../src/index.js';
import { runningConfig } from '../src/ios/runconfig.js';
import { sendPacket, dnsResolve } from '../src/engine/forward.js';
import { grade } from '../src/grader/index.js';

const cfg = (net, d, text) => runCommands(net, d, ['configure terminal', ...text.trim().split('\n').map((x) => x.trim()).filter(Boolean), 'end']);
const sh = (net, d, c) => runCommands(net, d, [c]);
const ok = (net, from, to) => pingIp(net, from, to, 3).includes('!');
const tcp = (net, from, to, port) => tcpConnect(net, net.devices.get(from), parseIPv4(to), port);
const host = (net, id, ip, len, gw, dns) => {
  Object.assign(net.devices.get(id).host, { ip: parseIPv4(ip), prefix: len, gateway: parseIPv4(gw), dns: dns ? parseIPv4(dns) : null });
  net.changed();
};

// PC (10.20.10.11) -- Gi1/2 inside(100)          ADMIN (10.20.99.10) -- Management1/1 management(100)
// WEB (10.20.100.10, static NAT 192.0.2.10) -- Gi1/3 dmz(50)     LAB (10.20.200.10) -- Gi1/4 lab(100)
// Gi1/1 outside(0) 203.0.113.2/30 -- ISP1 203.0.113.1 -- INET 203.0.113.200/26 (web, DNS, syslog)
const BASE = `hostname HQ-FW1
  interface GigabitEthernet1/1
  nameif outside
  ip address 203.0.113.2 255.255.255.252
  no shutdown
  interface GigabitEthernet1/2
  nameif inside
  ip address 10.20.10.1 255.255.255.0
  no shutdown
  interface GigabitEthernet1/3
  nameif dmz
  security-level 50
  ip address 10.20.100.1 255.255.255.0
  no shutdown
  interface GigabitEthernet1/4
  nameif lab
  security-level 100
  ip address 10.20.200.1 255.255.255.0
  no shutdown
  interface Management1/1
  nameif management
  security-level 100
  ip address 10.20.99.1 255.255.255.0
  no shutdown
  route outside 0.0.0.0 0.0.0.0 203.0.113.1
  object network INSIDE-NET
  subnet 10.20.10.0 255.255.255.0
  nat (inside,outside) dynamic interface
  object network WEB-SRV
  host 10.20.100.10
  nat (dmz,outside) static 192.0.2.10`;

function topo({ asa = BASE } = {}) {
  const net = createNetwork();
  net.addDevice('asa', 'FW');
  net.addDevice('router', 'ISP1');
  for (const n of ['PC', 'ADMIN', 'LAB']) net.addDevice('pc', n);
  for (const n of ['WEB', 'INET']) net.addDevice('server', n);
  net.connect('FW', 'GigabitEthernet1/1', 'ISP1', 'GigabitEthernet0/0');
  net.connect('FW', 'GigabitEthernet1/2', 'PC', 'FastEthernet0');
  net.connect('FW', 'GigabitEthernet1/3', 'WEB', 'FastEthernet0');
  net.connect('FW', 'GigabitEthernet1/4', 'LAB', 'FastEthernet0');
  net.connect('FW', 'Management1/1', 'ADMIN', 'FastEthernet0');
  net.connect('ISP1', 'GigabitEthernet0/1', 'INET', 'FastEthernet0');
  cfg(net, 'ISP1', `interface g0/0
    ip address 203.0.113.1 255.255.255.252
    no shutdown
    interface g0/1
    ip address 203.0.113.193 255.255.255.192
    no shutdown
    ip route 192.0.2.0 255.255.255.240 203.0.113.2
    line vty 0 4
    password isp
    login`);
  host(net, 'PC', '10.20.10.11', 24, '10.20.10.1', '203.0.113.200');
  host(net, 'ADMIN', '10.20.99.10', 24, '10.20.99.1');
  host(net, 'LAB', '10.20.200.10', 24, '10.20.200.1');
  host(net, 'WEB', '10.20.100.10', 24, '10.20.100.1');
  host(net, 'INET', '203.0.113.200', 26, '203.0.113.193');
  const S = net.devices.get('INET').host.services;
  S.dns = { enabled: true, records: [{ name: 'www.partner.example', type: 'A', addr: parseIPv4('203.0.113.200') }] };
  S.syslog = { enabled: true };
  net.changed();
  if (asa) cfg(net, 'FW', asa);
  return net;
}

test('asa: modes, prompts, enable, nameif default security levels, ERROR format', () => {
  const net = topo({ asa: null });
  const t = openTerminal(net, 'FW');
  assert.equal(t.start(), '');
  assert.equal(t.prompt(), 'FW> ');
  t.input('enable');
  assert.equal(t.prompt(), 'Password: ');
  assert.ok(t.isSecret());
  t.input(''); // no enable password set yet: an empty password is accepted
  assert.equal(t.prompt(), 'FW# ');
  t.input('configure terminal');
  assert.equal(t.prompt(), 'FW(config)# ');
  t.input('interface g1/2');
  assert.equal(t.prompt(), 'FW(config-if)# ');
  assert.match(t.input('nameif inside'), /INFO: Security level for "inside" set to 100 by default\./);
  t.input('interface g1/1');
  assert.match(t.input('nameif outside'), /set to 0 by default/);
  assert.match(t.input('nameiff x'), /\^\nERROR: % Invalid input detected at '\^' marker\./);
  assert.match(t.input('show nameif'), /GigabitEthernet1\/2\s+inside\s+100/); // privileged commands work in config mode
  t.input('exit');
  assert.equal(t.prompt(), 'FW(config)# ');
  t.input('enable password Fw#Enable26');
  t.input('end');
  t.input('disable');
  assert.equal(t.prompt(), 'FW> ');
  t.input('enable');
  assert.equal(t.input('wrong'), 'Invalid password');
  t.input('Fw#Enable26');
  assert.equal(t.prompt(), 'FW# ');
  assert.match(runningConfig(net, net.devices.get('FW')), /^enable password \S+ pbkdf2$/m);
});

test('asa: default config has the 9.x modular policy without inspect icmp; unnamed interfaces pass no traffic', () => {
  const net = topo({ asa: null });
  const run = runningConfig(net, net.devices.get('FW'));
  assert.match(run, /^class-map inspection_default\n match default-inspection-traffic$/m);
  assert.match(run, /^policy-map global_policy\n class inspection_default\n  inspect dns preset_dns_map $/m);
  assert.doesNotMatch(run, /inspect icmp/);
  assert.match(run, /^service-policy global_policy global$/m);
  assert.match(run, /^interface Management1\/1\n shutdown\n management-only$/m);
  // an interface with an address but no nameif does not answer ARP
  cfg(net, 'FW', 'interface g1/2\nip address 10.20.10.1 255.255.255.0\nno shutdown');
  assert.equal(ok(net, 'PC', '10.20.10.1'), false);
  cfg(net, 'FW', 'interface g1/2\nnameif inside');
  assert.equal(ok(net, 'PC', '10.20.10.1'), true);
});

test('asa: stateful default policy by security level, same-security-traffic', () => {
  const net = topo();
  assert.equal(tcp(net, 'PC', '203.0.113.200', 80).ok, true, 'inside(100) -> outside(0): connection built, reply returns');
  assert.equal(tcp(net, 'PC', '10.20.100.10', 80).ok, true, 'inside(100) -> dmz(50)');
  assert.equal(tcp(net, 'WEB', '10.20.10.11', 80).ok, false, 'dmz(50) -> inside(100) denied');
  assert.equal(tcp(net, 'WEB', '203.0.113.200', 80).ok, true, 'dmz(50) -> outside(0)');
  assert.equal(tcp(net, 'INET', '192.0.2.10', 80).ok, false, 'outside -> dmz denied without an access rule');
  const r = dnsResolve(net, net.devices.get('PC'), 'www.partner.example');
  assert.equal(fmtIPv4(r.ip), '203.0.113.200', 'DNS over UDP returns through the connection');
  // inside and lab share level 100
  assert.equal(tcp(net, 'PC', '10.20.200.10', 21).reason, 'timeout');
  cfg(net, 'FW', 'same-security-traffic permit inter-interface');
  assert.equal(tcp(net, 'PC', '10.20.200.10', 21).reason, 'refused', 'now delivered (the PC has no FTP server)');
  assert.match(runningConfig(net, net.devices.get('FW')), /^same-security-traffic permit inter-interface$/m);
});

test('asa: ICMP echo replies need inspect icmp (or an access rule); the ASA does not answer for its far interface', () => {
  const net = topo();
  assert.equal(ok(net, 'PC', '203.0.113.200'), false, 'echo goes out, echo-reply is dropped (outside -> inside)');
  cfg(net, 'FW', 'policy-map global_policy\nclass inspection_default\ninspect icmp');
  assert.equal(ok(net, 'PC', '203.0.113.200'), true);
  assert.match(runningConfig(net, net.devices.get('FW')), /^  inspect icmp $/m);
  assert.match(sh(net, 'FW', 'show conn'), /ICMP outside 203\.0\.113\.200:0 inside 10\.20\.10\.11:\d+/);
  cfg(net, 'FW', 'policy-map global_policy\nclass inspection_default\nno inspect icmp');
  assert.equal(ok(net, 'PC', '203.0.113.200'), false);
  // an access rule for the replies works too (stateless)
  cfg(net, 'FW', 'access-list OUTSIDE_IN extended permit icmp any any echo-reply\naccess-group OUTSIDE_IN in interface outside');
  assert.equal(ok(net, 'PC', '203.0.113.200'), true);
  // to the box: the interface the packet arrives on answers, the far one does not
  assert.equal(ok(net, 'PC', '10.20.10.1'), true);
  assert.equal(ok(net, 'PC', '203.0.113.2'), false);
  assert.equal(ok(net, 'INET', '203.0.113.2'), true, 'access-groups do not filter traffic to the box');
  cfg(net, 'FW', 'icmp deny any outside');
  assert.equal(ok(net, 'INET', '203.0.113.2'), false);
});

test('asa: access-group uses real addresses (8.3+), hit counts, object expansion, implicit deny replaces the default', () => {
  const net = topo();
  cfg(net, 'FW', 'access-list OUTSIDE_IN extended permit tcp any host 192.0.2.10 eq www\naccess-group OUTSIDE_IN in interface outside');
  assert.equal(tcp(net, 'INET', '192.0.2.10', 80).ok, false, 'the mapped address does not match');
  cfg(net, 'FW', 'no access-list OUTSIDE_IN extended permit tcp any host 192.0.2.10 eq www');
  assert.doesNotMatch(runningConfig(net, net.devices.get('FW')), /access-group OUTSIDE_IN/, 'removing the last entry removes the ACL and its access-group');
  cfg(net, 'FW', 'access-list OUTSIDE_IN extended permit tcp any object WEB-SRV eq www\naccess-group OUTSIDE_IN in interface outside');
  assert.equal(tcp(net, 'INET', '192.0.2.10', 80).ok, true);
  assert.equal(tcp(net, 'INET', '192.0.2.10', 80).ok, true);
  assert.equal(tcp(net, 'INET', '192.0.2.10', 21).ok, false);
  const out = sh(net, 'FW', 'show access-list OUTSIDE_IN');
  assert.match(out, /^access-list OUTSIDE_IN line 1 extended permit tcp any object WEB-SRV eq www \(hitcnt=2\) 0x[0-9a-f]{8}$/m);
  assert.match(out, /^  access-list OUTSIDE_IN line 1 extended permit tcp any host 10\.20\.100\.10 eq www \(hitcnt=2\)/m);
  assert.match(sh(net, 'FW', 'show conn'), /TCP outside 203\.0\.113\.200:\d+ dmz 10\.20\.100\.10:80, .*flags UIOB/);
  // an access-group on the inside replaces "higher to lower allowed" for that direction
  cfg(net, 'FW', 'access-list INSIDE_IN extended permit tcp any any eq www\naccess-group INSIDE_IN in interface inside');
  assert.equal(tcp(net, 'PC', '203.0.113.200', 80).ok, true);
  assert.equal(dnsResolve(net, net.devices.get('PC'), 'www.partner.example').fail, 'timeout');
  // object-groups
  cfg(net, 'FW', `object-group service WEB-PORTS tcp
    port-object eq www
    port-object eq https
    object-group network PUBLIC-SRV
    network-object object WEB-SRV
    access-list OUTSIDE_IN line 1 extended permit tcp any object-group PUBLIC-SRV object-group WEB-PORTS`);
  assert.equal(tcp(net, 'INET', '192.0.2.10', 443).ok, true);
  assert.match(sh(net, 'FW', 'show access-list OUTSIDE_IN'), /line 1 extended permit tcp any host 10\.20\.100\.10 eq https \(hitcnt=1\)/);
  assert.match(cfg(net, 'FW', 'no object network WEB-SRV'), /ERROR: unable to delete object \(WEB-SRV\)\. Object is being used\./);
});

test('asa: object NAT (PAT, static both ways), twice NAT ahead of object NAT, show xlate / show nat', () => {
  const net = topo();
  const r = tcp(net, 'PC', '203.0.113.200', 80);
  assert.equal(fmtIPv4(r.srcIp), '203.0.113.2', 'PAT to the outside interface');
  assert.match(sh(net, 'FW', 'show xlate'), /^TCP PAT from inside:10\.20\.10\.11\/\d+ to outside:203\.0\.113\.2\/\d+ flags ri/m);
  assert.match(sh(net, 'FW', 'show xlate'), /^NAT from dmz:10\.20\.100\.10 to outside:192\.0\.2\.10\n    flags s /m);
  assert.equal(fmtIPv4(tcp(net, 'WEB', '203.0.113.200', 80).srcIp), '192.0.2.10', 'static NAT also translates connections the server starts');
  assert.match(sh(net, 'FW', 'show nat'), /^Auto NAT Policies \(Section 2\)\n1 \(dmz\) to \(outside\) source static WEB-SRV 192\.0\.2\.10\n    translate_hits = 1, untranslate_hits = 0\n2 \(inside\) to \(outside\) source dynamic INSIDE-NET interface\n    translate_hits = 1/m);
  // twice NAT (section 1) wins over the object NAT
  cfg(net, 'FW', `object network PAT-ADDR
    host 192.0.2.5
    exit
    nat (inside,outside) source dynamic INSIDE-NET PAT-ADDR`);
  assert.equal(fmtIPv4(tcp(net, 'PC', '203.0.113.200', 80).srcIp), '192.0.2.5');
  assert.match(sh(net, 'FW', 'show nat'), /^Manual NAT Policies \(Section 1\)\n1 \(inside\) to \(outside\) source dynamic INSIDE-NET PAT-ADDR/m);
  // identity twice NAT with a destination (NAT exemption): the partner sees the real address
  cfg(net, 'ISP1', 'ip route 10.20.0.0 255.255.0.0 203.0.113.2');
  cfg(net, 'FW', `object network PARTNER
    host 203.0.113.200
    exit
    nat (inside,outside) 1 source static INSIDE-NET INSIDE-NET destination static PARTNER PARTNER`);
  assert.equal(fmtIPv4(tcp(net, 'PC', '203.0.113.200', 80).srcIp), '10.20.10.11');
  assert.match(runningConfig(net, net.devices.get('FW')), /^nat \(inside,outside\) source static INSIDE-NET INSIDE-NET destination static PARTNER PARTNER\nnat \(inside,outside\) source dynamic INSIDE-NET PAT-ADDR\n!\nobject network INSIDE-NET\n nat \(inside,outside\) dynamic interface$/m);
  // static PAT (port forward) on the interface address
  cfg(net, 'FW', 'object network WEB-SSH\nhost 10.20.100.10\nnat (dmz,outside) static interface service tcp ssh 2222\naccess-list OUTSIDE_IN extended permit tcp any host 10.20.100.10 eq ssh\naccess-group OUTSIDE_IN in interface outside');
  const pt = sh(net, 'FW', 'packet-tracer input outside tcp 203.0.113.200 1234 203.0.113.2 2222');
  assert.match(pt, /Untranslate 203\.0\.113\.2\/2222 to 10\.20\.100\.10\/22/);
  assert.match(pt, /Action: allow/);
});

test('asa: proxy ARP for a static mapped address inside the outside subnet', () => {
  const net = topo();
  cfg(net, 'ISP1', 'interface g0/0\nip address 203.0.113.1 255.255.255.248');
  cfg(net, 'FW', `interface g1/1
    ip address 203.0.113.2 255.255.255.248
    object network WEB-SRV
    nat (dmz,outside) static 203.0.113.5
    access-list OUTSIDE_IN extended permit tcp any host 10.20.100.10 eq www
    access-group OUTSIDE_IN in interface outside`);
  assert.equal(tcp(net, 'INET', '203.0.113.5', 80).ok, true);
  cfg(net, 'FW', 'object network WEB-SRV\nnat (dmz,outside) static 203.0.113.5 no-proxy-arp');
  assert.equal(tcp(net, 'INET', '203.0.113.5', 80).ok, false);
});

test('asa: TCP needs a connection for non-SYN packets; the ASA does not decrement the TTL', () => {
  const net = topo();
  cfg(net, 'FW', 'access-list OUTSIDE_IN extended permit ip any any\naccess-group OUTSIDE_IN in interface outside');
  const r = sendPacket(net, net.devices.get('INET'), { src: parseIPv4('203.0.113.200'), dst: parseIPv4('192.0.2.10'), proto: 'tcp', sport: 80, dport: 4000, ack: true, ttl: 64, id: 0 }, { ignoreArpMiss: true });
  assert.equal(r.fail, 'asa');
  assert.match(r.asa, /without a connection/);
  cfg(net, 'FW', 'policy-map global_policy\nclass inspection_default\ninspect icmp\ninspect icmp error');
  const hops = traceroute(net, net.devices.get('PC'), parseIPv4('203.0.113.200'), { maxHops: 5, ignoreArpMiss: true });
  assert.deepEqual(hops.map((h) => fmtIPv4(h.from)), ['203.0.113.1', '203.0.113.200'], 'the ASA is not a hop');
});

test('asa: management access — ssh list + aaa + key, telnet not to the lowest level, http, login log', () => {
  const net = topo();
  assert.equal(tcp(net, 'ADMIN', '10.20.99.1', 22).ok, false);
  cfg(net, 'FW', `username admin password Adm1n#26 privilege 15
    ssh 10.20.99.10 255.255.255.255 management
    crypto key generate rsa modulus 2048`);
  assert.equal(tcp(net, 'ADMIN', '10.20.99.1', 22).reason, 'refused', 'no aaa authentication ssh console LOCAL');
  cfg(net, 'FW', 'aaa authentication ssh console LOCAL\nlogging enable\nlogging buffered informational');
  assert.equal(tcp(net, 'ADMIN', '10.20.99.1', 22).ok, true);
  assert.equal(tcp(net, 'PC', '10.20.10.1', 22).ok, false, 'not on the ssh list');
  assert.equal(tcp(net, 'ADMIN', '10.20.10.1', 22).ok, false, 'management-only: no through traffic to another interface address');
  const t = openTerminal(net, 'ADMIN');
  t.input('ssh -l admin 10.20.99.1');
  assert.match(t.prompt(), /admin@10\.20\.99\.1's password: $/);
  assert.match(t.input('Adm1n#26'), /Type help/);
  assert.equal(t.prompt(), 'HQ-FW1> ');
  t.input('enable'); t.input('');
  assert.equal(t.prompt(), 'HQ-FW1# ');
  assert.match(sh(net, 'FW', 'show ssh sessions'), /10\.20\.99\.10\s+2\.0 .*admin/);
  assert.match(sh(net, 'FW', 'show logging'), /%ASA-6-605005: Login permitted from 10\.20\.99\.10\/\d+ to management:10\.20\.99\.1\/ssh for user "admin"/);
  // telnet: refused on the lowest-security interface even when listed
  cfg(net, 'FW', 'telnet 0.0.0.0 0.0.0.0 outside\ntelnet 10.20.10.0 255.255.255.0 inside\npasswd Tel#26');
  assert.equal(tcp(net, 'INET', '203.0.113.2', 23).ok, false);
  assert.equal(tcp(net, 'PC', '10.20.10.1', 23).ok, true);
  const p = openTerminal(net, 'PC');
  p.input('telnet 10.20.10.1');
  assert.equal(p.prompt(), 'Password: ');
  p.input('Tel#26');
  assert.equal(p.prompt(), 'HQ-FW1> ');
  // ASDM / https
  assert.equal(tcp(net, 'ADMIN', '10.20.99.1', 443).ok, false);
  cfg(net, 'FW', 'http server enable\nhttp 10.20.99.0 255.255.255.0 management');
  assert.equal(tcp(net, 'ADMIN', '10.20.99.1', 443).ok, true);
});

test('asa: syslog to a server (302013 built, 106023 deny), show logging', () => {
  const net = topo();
  cfg(net, 'FW', `logging enable
    logging timestamp
    logging buffered informational
    logging trap informational
    logging host outside 203.0.113.200
    access-list OUTSIDE_IN extended permit tcp any object WEB-SRV eq www
    access-group OUTSIDE_IN in interface outside`);
  tcp(net, 'PC', '203.0.113.200', 80);
  tcp(net, 'INET', '192.0.2.10', 21);
  const box = net.devices.get('INET').rt.syslog || [];
  assert.ok(box.some((e) => /%ASA-6-302013: Built outbound TCP connection \d+ for outside:203\.0\.113\.200\/80 \(203\.0\.113\.200\/80\) to inside:10\.20\.10\.11\/\d+ \(203\.0\.113\.2\/\d+\)/.test(e.msg)), JSON.stringify(box.map((e) => e.msg)));
  assert.ok(box.some((e) => /%ASA-4-106023: Deny tcp src outside:203\.0\.113\.200\/\d+ dst dmz:10\.20\.100\.10\/21 by access-group "OUTSIDE_IN"/.test(e.msg)));
  assert.match(sh(net, 'FW', 'show logging'), /Trap logging: level informational/);
  assert.match(runningConfig(net, net.devices.get('FW')), /^logging enable\nlogging timestamp\nlogging buffered informational\nlogging trap informational\nlogging host outside 203\.0\.113\.200$/m);
});

test('asa: packet-tracer phases and results (no state change)', () => {
  const net = topo();
  cfg(net, 'FW', 'access-list OUTSIDE_IN extended permit tcp any object WEB-SRV eq www\naccess-group OUTSIDE_IN in interface outside');
  const a = sh(net, 'FW', 'packet-tracer input outside tcp 203.0.113.200 1234 192.0.2.10 www');
  assert.match(a, /Phase: 1\nType: UN-NAT\nSubtype: static\nResult: ALLOW\nConfig:\nobject network WEB-SRV\n nat \(dmz,outside\) static 192\.0\.2\.10/);
  assert.match(a, /Type: ACCESS-LIST\nSubtype: log\nResult: ALLOW\nConfig:\naccess-group OUTSIDE_IN in interface outside\naccess-list OUTSIDE_IN extended permit tcp any object WEB-SRV eq www/);
  assert.match(a, /output-interface: dmz[\s\S]*Action: allow$/);
  const b = sh(net, 'FW', 'packet-tracer input outside tcp 203.0.113.200 1234 192.0.2.10 21');
  assert.match(b, /Result: DROP\nConfig:\naccess-group OUTSIDE_IN in interface outside\nImplicit Rule/);
  assert.match(b, /Action: drop\nDrop-reason: \(acl-drop\) Flow is denied by configured rule$/);
  const c = sh(net, 'FW', 'packet-tracer input inside icmp 10.20.10.11 8 0 203.0.113.200');
  assert.match(c, /Type: NAT[\s\S]*Dynamic translate 10\.20\.10\.11\/1 to 203\.0\.113\.2\/1/);
  assert.match(sh(net, 'FW', 'packet-tracer input inside tcp 10.20.10.11 1234 10.99.0.1 80'), /found next-hop 203\.0\.113\.1 using egress ifc  outside/);
  assert.match(sh(net, 'FW', 'show conn'), /^0 in use/m, 'packet-tracer builds no connection');
  assert.match(sh(net, 'FW', 'show access-list'), /hitcnt=0/);
});

test('asa: show nameif / interface ip brief / route / running-config sections', () => {
  const net = topo();
  assert.match(sh(net, 'FW', 'show nameif'), /^GigabitEthernet1\/3\s+dmz\s+50$/m);
  assert.match(sh(net, 'FW', 'show interface ip brief'), /^GigabitEthernet1\/1\s+203\.0\.113\.2\s+YES CONFIG up\s+up$/m);
  assert.match(sh(net, 'FW', 'show interface ip brief'), /^GigabitEthernet1\/5\s+unassigned\s+YES unset\s+administratively down down$/m);
  const rt = sh(net, 'FW', 'show route');
  assert.match(rt, /^Gateway of last resort is 203\.0\.113\.1 to network 0\.0\.0\.0$/m);
  assert.match(rt, /^S\*\s+0\.0\.0\.0 0\.0\.0\.0 \[1\/0\] via 203\.0\.113\.1, outside$/m);
  assert.match(rt, /^C\s+10\.20\.10\.0 255\.255\.255\.0 is directly connected, inside$/m);
  assert.equal(sh(net, 'FW', 'show running-config route').split('\n').slice(1).join('\n'), 'route outside 0.0.0.0 0.0.0.0 203.0.113.1 1');
  assert.match(sh(net, 'FW', 'show running-config nat'), /^object network WEB-SRV\n nat \(dmz,outside\) static 192\.0\.2\.10$/m);
  assert.match(sh(net, 'FW', 'show run object network'), /^object network INSIDE-NET\n subnet 10\.20\.10\.0 255\.255\.255\.0$/m);
  assert.match(sh(net, 'FW', 'show running-config interface GigabitEthernet1/3'), /^interface GigabitEthernet1\/3\n nameif dmz\n security-level 50\n ip address 10\.20\.100\.1 255\.255\.255\.0\n!$/m);
  assert.match(sh(net, 'FW', 'show failover'), /^Failover Off$/m);
  assert.match(sh(net, 'FW', 'show version'), /Cisco Adaptive Security Appliance Software Version 9\.8\(4\)/);
});

test('asa: write memory, reload drops unsaved changes, power cycle', () => {
  const net = topo();
  assert.match(sh(net, 'FW', 'write memory'), /Cryptochecksum: [0-9a-f ]+\n\n\d+ bytes copied in [\d.]+ secs\n\[OK\]/);
  cfg(net, 'FW', 'route outside 198.51.100.0 255.255.255.0 203.0.113.1');
  assert.match(sh(net, 'FW', 'show route'), /198\.51\.100\.0/);
  runCommands(net, 'FW', ['reload noconfirm']);
  assert.doesNotMatch(sh(net, 'FW', 'show route'), /198\.51\.100\.0/);
  assert.equal(tcp(net, 'PC', '203.0.113.200', 80).ok, true, 'saved configuration is back after the reload');
  cfg(net, 'FW', 'hostname CHANGED');
  powerCycle(net, 'FW');
  assert.equal(net.devices.get('FW').cfg.hostname, 'HQ-FW1');
  runCommands(net, 'FW', ['write erase', '']);
  runCommands(net, 'FW', ['reload noconfirm']);
  assert.equal(net.devices.get('FW').cfg.hostname, 'ciscoasa');
});

test('asa: save/load keeps running-config and behaviour', () => {
  const net = topo();
  cfg(net, 'FW', `same-security-traffic permit inter-interface
    object-group network PUBLIC-SRV
    network-object object WEB-SRV
    object service WEB
    service tcp destination eq www
    access-list OUTSIDE_IN remark public web only
    access-list OUTSIDE_IN extended permit object WEB any object-group PUBLIC-SRV
    access-group OUTSIDE_IN in interface outside
    object network PAT-ADDR
    host 192.0.2.5
    exit
    nat (any,outside) after-auto source dynamic any PAT-ADDR
    policy-map global_policy
    class inspection_default
    inspect icmp
    exit
    exit
    username admin password Adm1n#26 privilege 15
    aaa authentication ssh console LOCAL
    crypto key generate rsa modulus 2048
    ssh 10.20.99.10 255.255.255.255 management
    logging enable
    logging host outside 203.0.113.200
    logging trap warnings`);
  const d = net.devices.get('FW');
  const before = runningConfig(net, d);
  const n2 = createNetwork(JSON.parse(JSON.stringify(net.toJSON())));
  assert.equal(runningConfig(n2, n2.devices.get('FW')), before);
  assert.equal(tcp(n2, 'INET', '192.0.2.10', 80).ok, true);
  assert.equal(tcp(n2, 'INET', '192.0.2.10', 21).ok, false);
  assert.equal(ok(n2, 'PC', '203.0.113.200'), true);
  assert.equal(tcp(n2, 'ADMIN', '10.20.99.1', 22).ok, true, 'RSA key is kept outside the running-config');
  assert.equal(tcp(n2, 'LAB', '203.0.113.200', 80).ok, true, 'section 3 NAT for other sources');
  assert.equal(fmtIPv4(tcp(n2, 'LAB', '203.0.113.200', 80).srcIp), '192.0.2.5');
});

test('asa: grader checks (ping, tcp, config, show, failover) work on the ASA', () => {
  const net = topo();
  cfg(net, 'FW', 'policy-map global_policy\nclass inspection_default\ninspect icmp\nexit\nexit\naccess-list OUTSIDE_IN extended permit tcp any object WEB-SRV eq www\naccess-group OUTSIDE_IN in interface outside');
  const checks = [
    { id: 'ping', type: 'ping', from: 'PC', to: '203.0.113.200' },
    { id: 'web', type: 'tcp', from: 'INET', to: '192.0.2.10', port: 80 },
    { id: 'ftp', type: 'tcp', from: 'INET', to: '192.0.2.10', port: 21, expect: false },
    { id: 'cfg', type: 'config', device: 'FW', match: '^access-group OUTSIDE_IN in interface outside$' },
    { id: 'show', type: 'show', device: 'FW', command: 'show xlate', match: 'NAT from dmz:10\\.20\\.100\\.10 to outside:192\\.0\\.2\\.10' },
    { id: 'fo', type: 'failover', fault: [{ device: 'FW', config: 'interface GigabitEthernet1/1\n shutdown' }], checks: [{ id: 'down', type: 'tcp', from: 'INET', to: '192.0.2.10', port: 80, expect: false }, { id: 'inside', type: 'tcp', from: 'PC', to: '10.20.100.10', port: 80 }] },
  ];
  const r = grade(net, checks);
  assert.deepEqual(r.results.filter((x) => !x.ok).map((x) => `${x.id}: ${x.detail}`), []);
  assert.equal(net.devices.get('FW').iface('GigabitEthernet1/1').shutdown, false, 'the fault ran on a copy');
});
