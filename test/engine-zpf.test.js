// [zpf] Zone-Based Policy Firewall: zones, zone-pairs, class-map/policy-map type inspect, stateful inspect vs
// one-way pass, default drop, member/non-member, self zone, NAT order (real addresses), interface ACL order,
// show output, running-config order and save/load.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createNetwork, runCommands, pingIp, tcpConnect, parseIPv4 } from '../src/index.js';
import { runningConfig } from '../src/ios/runconfig.js';
import { dnsResolve } from '../src/engine/forward.js';

const cfg = (net, d, text) => runCommands(net, d, ['conf t', ...text.trim().split('\n').map((x) => x.trim()).filter(Boolean), 'end']);
const sh = (net, d, c) => runCommands(net, d, [c]);
const host = (net, id, ip, gw, dns) => {
  Object.assign(net.devices.get(id).host, { ip: parseIPv4(ip.split('/')[0]), prefix: Number(ip.split('/')[1] || 24), gateway: parseIPv4(gw), dns: dns ? parseIPv4(dns) : null });
  net.changed();
};
const ok = (net, from, to) => pingIp(net, from, to, 3).includes('!');
const tcp = (net, from, to, port) => tcpConnect(net, net.devices.get(from), parseIPv4(to), port).ok;

// PC (INSIDE, 10.20.10.0/24) -- R1 Gi0/0
// SRV (DMZ, 10.20.100.10, static NAT 192.0.2.10) -- R1 Gi0/2
// LAB (no zone, 10.20.200.0/24) -- R1 Gi0/3
// R1 Gi0/1 (OUTSIDE, 203.0.113.2/30) -- ISP1 -- INET 203.0.113.200/26
function topo() {
  const net = createNetwork();
  net.addDevice('router', 'R1', { ports: ['GigabitEthernet0/0', 'GigabitEthernet0/1', 'GigabitEthernet0/2', 'GigabitEthernet0/3'] });
  net.addDevice('router', 'ISP1');
  for (const n of ['PC', 'LAB']) net.addDevice('pc', n);
  for (const n of ['SRV', 'INET']) net.addDevice('server', n);
  net.connect('PC', 'FastEthernet0', 'R1', 'GigabitEthernet0/0');
  net.connect('R1', 'GigabitEthernet0/1', 'ISP1', 'GigabitEthernet0/0');
  net.connect('R1', 'GigabitEthernet0/2', 'SRV', 'FastEthernet0');
  net.connect('R1', 'GigabitEthernet0/3', 'LAB', 'FastEthernet0');
  net.connect('ISP1', 'GigabitEthernet0/1', 'INET', 'FastEthernet0');
  cfg(net, 'ISP1', `int g0/0
    ip address 203.0.113.1 255.255.255.252
    no shut
    int g0/1
    ip address 203.0.113.193 255.255.255.192
    no shut
    ip route 192.0.2.0 255.255.255.0 203.0.113.2
    ip route 10.20.0.0 255.255.0.0 203.0.113.2
    line vty 0 4
    password x
    login`);
  cfg(net, 'R1', `int g0/0
    ip address 10.20.10.1 255.255.255.0
    ip nat inside
    no shut
    int g0/2
    ip address 10.20.100.1 255.255.255.0
    ip nat inside
    no shut
    int g0/3
    ip address 10.20.200.1 255.255.255.0
    no shut
    int g0/1
    ip address 203.0.113.2 255.255.255.252
    ip nat outside
    no shut
    ip route 0.0.0.0 0.0.0.0 203.0.113.1
    access-list 1 permit 10.20.10.0 0.0.0.255
    ip nat inside source list 1 interface GigabitEthernet0/1 overload
    ip nat inside source static 10.20.100.10 192.0.2.10
    line vty 0 4
    password x
    login`);
  host(net, 'PC', '10.20.10.10/24', '10.20.10.1', '203.0.113.200');
  host(net, 'LAB', '10.20.200.10/24', '10.20.200.1');
  host(net, 'SRV', '10.20.100.10/24', '10.20.100.1');
  host(net, 'INET', '203.0.113.200/26', '203.0.113.193');
  const s = net.devices.get('SRV').host.services;
  s.http = { enabled: true };
  s.ftp = { enabled: true };
  const i = net.devices.get('INET').host.services;
  i.http = { enabled: true };
  i.dns = { enabled: true, records: [{ name: 'www.partner.example', type: 'A', addr: parseIPv4('203.0.113.200') }] };
  net.changed();
  return net;
}

const ZONES = `zone security INSIDE
  zone security OUTSIDE
  zone security DMZ
  interface g0/0
  zone-member security INSIDE
  interface g0/1
  zone-member security OUTSIDE
  interface g0/2
  zone-member security DMZ`;

const POLICY = `ip access-list extended DMZ-WEB
  permit tcp any host 10.20.100.10 eq www
  class-map type inspect match-any IN-OUT-CM
  match protocol http
  match protocol dns
  match protocol icmp
  class-map type inspect match-all OUT-DMZ-CM
  match access-group name DMZ-WEB
  match protocol http
  policy-map type inspect IN-OUT-PM
  class type inspect IN-OUT-CM
  inspect
  class class-default
  drop log
  policy-map type inspect OUT-DMZ-PM
  class type inspect OUT-DMZ-CM
  inspect
  zone-pair security IN-OUT source INSIDE destination OUTSIDE
  service-policy type inspect IN-OUT-PM
  zone-pair security OUT-DMZ source OUTSIDE destination DMZ
  service-policy type inspect OUT-DMZ-PM`;

test('zpf: baseline without zones everything passes', () => {
  const net = topo();
  assert.ok(ok(net, 'PC', '203.0.113.200'));
  assert.ok(tcp(net, 'INET', '192.0.2.10', 21));
  assert.ok(ok(net, 'LAB', '10.20.10.10'));
  assert.ok(ok(net, 'INET', '10.20.10.10'), 'ISP1 routes 10.20.0.0/16 to R1 (an outside host can try the inside)');
  assert.ok(tcp(net, 'INET', '10.20.100.10', 21));
});

test('zpf: zones without zone-pairs drop inter-zone traffic, same zone and self pass', () => {
  const net = topo();
  cfg(net, 'R1', ZONES);
  assert.ok(!ok(net, 'PC', '203.0.113.200'), 'INSIDE -> OUTSIDE without a zone-pair is dropped');
  assert.ok(!tcp(net, 'INET', '192.0.2.10', 80), 'OUTSIDE -> DMZ dropped');
  assert.ok(!ok(net, 'PC', '10.20.100.10'), 'INSIDE -> DMZ dropped');
  // the router itself (self zone) is reachable from every zone until a self zone-pair exists
  assert.ok(ok(net, 'PC', '10.20.10.1'));
  assert.ok(ok(net, 'PC', '203.0.113.2'), 'to another router address is still self');
  assert.ok(tcp(net, 'INET', '203.0.113.2', 23), 'telnet to the router from OUTSIDE (no self zone-pair)');
  assert.ok(ok(net, 'R1', '203.0.113.200'), 'router-originated traffic passes');
  // a member and a non-member never talk
  assert.ok(!ok(net, 'LAB', '10.20.10.10'), 'non-member -> INSIDE dropped');
  assert.ok(!ok(net, 'PC', '10.20.200.10'), 'INSIDE -> non-member dropped');
  assert.ok(ok(net, 'LAB', '10.20.200.1'), 'non-member -> router passes');
  // the zone-drop is silent (no ICMP unreachable as an ACL would send)
  assert.deepEqual(pingIp(net, 'PC', '203.0.113.200', 2), ['.', '.']);
});

test('zpf: two interfaces in the same zone pass without a zone-pair', () => {
  const net = topo();
  cfg(net, 'R1', `${ZONES}
    interface g0/3
    zone-member security INSIDE`);
  assert.ok(ok(net, 'LAB', '10.20.10.10'));
  assert.ok(!ok(net, 'LAB', '203.0.113.200'));
});

test('zpf: inspect is stateful (return traffic passes), outside -> inside is dropped', () => {
  const net = topo();
  cfg(net, 'R1', `${ZONES}\n${POLICY}`);
  assert.ok(ok(net, 'PC', '203.0.113.200'), 'ICMP inspected');
  assert.ok(tcp(net, 'PC', '203.0.113.200', 80), 'HTTP inspected, SYN-ACK returns through the session');
  assert.ok(tcp(net, 'PC', '203.0.113.200', 53), 'DNS over TCP');
  assert.equal(dnsResolve(net, net.devices.get('PC'), 'www.partner.example').ip, parseIPv4('203.0.113.200'), 'DNS over UDP returns');
  assert.ok(!tcp(net, 'PC', '203.0.113.200', 21), 'FTP is not in the class: class-default drop');
  assert.ok(!tcp(net, 'PC', '203.0.113.200', 23));
  // outside -> DMZ: web only, through static NAT (class ACL names the real address 10.20.100.10)
  assert.ok(tcp(net, 'INET', '192.0.2.10', 80), 'OUTSIDE -> DMZ web');
  assert.ok(!tcp(net, 'INET', '192.0.2.10', 21), 'OUTSIDE -> DMZ ftp dropped');
  assert.ok(!ok(net, 'INET', '192.0.2.10'), 'OUTSIDE -> DMZ ping dropped');
  // the DMZ server cannot start connections to the outside (no DMZ -> OUTSIDE zone-pair)
  assert.ok(!tcp(net, 'SRV', '203.0.113.200', 80));
  // outside -> inside: nothing (no zone-pair), not even to the PAT address
  assert.ok(!ok(net, 'INET', '10.20.10.10'));
  assert.ok(!tcp(net, 'INET', '10.20.100.10', 21), 'OUTSIDE -> DMZ ftp by the real address');
  assert.ok(tcp(net, 'INET', '10.20.100.10', 80), 'OUTSIDE -> DMZ web by the real address');
  // drop log on class-default
  assert.ok(net.devices.get('R1').rt.logs.some((e) => /%FW-6-DROP_PKT: Dropping tcp session 10\.20\.10\.10:\d+ 203\.0\.113\.200:21 on zone-pair IN-OUT class class-default/.test(e.msg)));
});

test('zpf: pass is one-way (return needs its own zone-pair)', () => {
  const net = topo();
  cfg(net, 'R1', `${ZONES}\n${POLICY}
    policy-map type inspect IN-OUT-PM
    class type inspect IN-OUT-CM
    pass`);
  assert.ok(!ok(net, 'PC', '203.0.113.200'), 'echo passes, echo-reply has no session and no OUTSIDE -> INSIDE pair');
  assert.ok(!tcp(net, 'PC', '203.0.113.200', 80));
  cfg(net, 'R1', `class-map type inspect match-any RETURN-CM
    match protocol icmp
    match protocol tcp
    policy-map type inspect OUT-IN-PM
    class type inspect RETURN-CM
    pass
    zone-pair security OUT-IN source OUTSIDE destination INSIDE
    service-policy type inspect OUT-IN-PM`);
  assert.ok(ok(net, 'PC', '203.0.113.200'), 'with pass in both directions it works (stateless)');
  assert.ok(tcp(net, 'PC', '203.0.113.200', 80));
});

test('zpf: zone-pair without service-policy drops; policy-map/class-map checks', () => {
  const net = topo();
  cfg(net, 'R1', `${ZONES}
    zone-pair security IN-OUT source INSIDE destination OUTSIDE`);
  assert.ok(!ok(net, 'PC', '203.0.113.200'));
  const out = cfg(net, 'R1', `zone-pair security X source INSIDE destination NOWHERE
    zone-pair security IN-OUT source INSIDE destination OUTSIDE
    service-policy type inspect MISSING
    policy-map type inspect P
    class type inspect MISSING`);
  assert.match(out, /% Zone NOWHERE does not exist/);
  assert.match(out, /% Policy map MISSING not configured/);
  assert.match(out, /% Class Map MISSING not configured/);
  assert.match(cfg(net, 'R1', 'interface g0/3\nzone-member security NOWHERE'), /% Zone NOWHERE does not exist/);
  assert.match(cfg(net, 'R1', 'class-map type inspect match-any C\nmatch protocol bogus'), /Invalid input/);
});

test('zpf: self zone-pair restricts traffic to the router; inspect lets router replies back', () => {
  const net = topo();
  cfg(net, 'R1', `${ZONES}\n${POLICY}
    class-map type inspect match-any MGMT-CM
    match protocol icmp
    policy-map type inspect OUT-SELF-PM
    class type inspect MGMT-CM
    inspect
    zone-pair security OUT-SELF source OUTSIDE destination self
    service-policy type inspect OUT-SELF-PM`);
  assert.ok(ok(net, 'INET', '203.0.113.2'), 'ICMP to self inspected');
  assert.ok(!tcp(net, 'INET', '203.0.113.2', 23), 'telnet to self dropped by class-default');
  assert.ok(tcp(net, 'PC', '10.20.10.1', 23), 'INSIDE -> self has no zone-pair: allowed');
  // router-originated traffic to OUTSIDE: self -> OUTSIDE has no pair (allowed), but the reply OUTSIDE -> self
  // now meets the OUT-SELF policy: ICMP replies match MGMT-CM, telnet replies are dropped
  assert.ok(ok(net, 'R1', '203.0.113.200'));
  assert.ok(!tcp(net, 'R1', '203.0.113.1', 23), 'reply to router telnet hits OUT-SELF class-default');
  cfg(net, 'R1', `class-map type inspect match-any SELF-OUT-CM
    match protocol telnet
    policy-map type inspect SELF-OUT-PM
    class type inspect SELF-OUT-CM
    inspect
    zone-pair security SELF-OUT source self destination OUTSIDE
    service-policy type inspect SELF-OUT-PM`);
  assert.ok(tcp(net, 'R1', '203.0.113.1', 23), 'inspected self -> OUTSIDE telnet: reply allowed by the session');
});

test('zpf: interface ACL is checked before the firewall; NAT inside->outside after it', () => {
  const net = topo();
  cfg(net, 'R1', `${ZONES}\n${POLICY}
    access-list 101 deny tcp any any eq www
    access-list 101 permit ip any any
    interface g0/0
    ip access-group 101 in`);
  assert.ok(!tcp(net, 'PC', '203.0.113.200', 80), 'input ACL drops before inspection');
  assert.ok(ok(net, 'PC', '203.0.113.200'));
  // the session table keeps the inside local (real) address, PAT translated it on the way out
  const s = sh(net, 'R1', 'show policy-map type inspect zone-pair IN-OUT sessions');
  assert.match(s, /\(10\.20\.10\.10:0\)=>\(203\.0\.113\.200:0\) icmp SIS_OPEN/);
  assert.match(sh(net, 'R1', 'show ip nat translations'), /icmp 203\.0\.113\.2:\d+ +10\.20\.10\.10:\d+/);
  // an outside ACL still sees return traffic (ZPF does not open holes in interface ACLs)
  cfg(net, 'R1', `access-list 102 deny icmp any any echo-reply
    access-list 102 permit ip any any
    interface g0/1
    ip access-group 102 in`);
  assert.ok(!ok(net, 'PC', '203.0.113.200'));
});

test('zpf: show commands', () => {
  const net = topo();
  cfg(net, 'R1', `${ZONES}\n${POLICY}`);
  tcp(net, 'PC', '203.0.113.200', 80);
  tcp(net, 'INET', '192.0.2.10', 80);
  tcp(net, 'PC', '203.0.113.200', 21);
  const z = sh(net, 'R1', 'show zone security');
  assert.match(z, /zone self\n  Description: System defined zone/);
  assert.match(z, /zone INSIDE\n  Member Interfaces:\n    GigabitEthernet0\/0/);
  assert.match(z, /zone DMZ\n  Member Interfaces:\n    GigabitEthernet0\/2/);
  const zp = sh(net, 'R1', 'show zone-pair security');
  assert.match(zp, /Zone-pair name IN-OUT\n    Source-Zone INSIDE  Destination-Zone OUTSIDE \n    service-policy IN-OUT-PM/);
  assert.match(zp, /Zone-pair name OUT-DMZ\n    Source-Zone OUTSIDE  Destination-Zone DMZ \n    service-policy OUT-DMZ-PM/);
  const cm = sh(net, 'R1', 'show class-map type inspect');
  assert.match(cm, /Class Map type inspect match-any IN-OUT-CM \(id \d+\)\n   Match protocol http\n   Match protocol dns\n   Match protocol icmp/);
  assert.match(cm, /Class Map type inspect match-all OUT-DMZ-CM \(id \d+\)\n   Match access-group name DMZ-WEB\n   Match protocol http/);
  const pm = sh(net, 'R1', 'show policy-map type inspect IN-OUT-PM');
  assert.match(pm, /Policy Map type inspect IN-OUT-PM\n    Class IN-OUT-CM\n      Inspect\n    Class class-default\n      Drop log/);
  const sess = sh(net, 'R1', 'show policy-map type inspect zone-pair sessions');
  assert.match(sess, /policy exists on zp IN-OUT/);
  assert.match(sess, /Session [0-9A-F]+ \(10\.20\.10\.10:\d+\)=>\(203\.0\.113\.200:80\) http:tcp SIS_OPEN/);
  assert.match(sess, /Session [0-9A-F]+ \(203\.0\.113\.200:\d+\)=>\(10\.20\.100\.10:80\) http:tcp SIS_OPEN/);
  assert.match(sess, /Class-map: class-default \(match-any\)\n      Match: any \n      Drop log\n        1 packets/);
  const one = sh(net, 'R1', 'show policy-map type inspect zone-pair OUT-DMZ');
  assert.doesNotMatch(one, /IN-OUT/);
  assert.match(one, /Current session counts \(estab\/half-open\/terminating\) \[1:0:0\]/);
  runCommands(net, 'R1', ['clear zone-pair inspect sessions']);
  assert.match(sh(net, 'R1', 'show policy-map type inspect zone-pair sessions'), /Number of Established Sessions = 0/);
  // QoS class-map / policy-map commands still parse alongside the inspect ones
  assert.doesNotMatch(cfg(net, 'R1', 'class-map match-any VOICE\nmatch dscp ef\npolicy-map QOS\nclass VOICE\npriority percent 10'), /Invalid|Incomplete/);
});

test('zpf: running-config order and save/load round trip', () => {
  const net = topo();
  cfg(net, 'R1', `${ZONES}\n${POLICY}`);
  const rc = runningConfig(net, net.devices.get('R1'));
  assert.match(rc, /class-map type inspect match-any IN-OUT-CM\n match protocol http\n match protocol dns\n match protocol icmp\n!\nclass-map type inspect match-all OUT-DMZ-CM\n match access-group name DMZ-WEB\n match protocol http\n!/);
  assert.match(rc, /policy-map type inspect IN-OUT-PM\n class type inspect IN-OUT-CM\n  inspect\n class class-default\n  drop log\n!\npolicy-map type inspect OUT-DMZ-PM\n class type inspect OUT-DMZ-CM\n  inspect\n class class-default\n  drop\n!/);
  assert.match(rc, /zone security INSIDE\nzone security OUTSIDE\nzone security DMZ\nzone-pair security IN-OUT source INSIDE destination OUTSIDE\n service-policy type inspect IN-OUT-PM\nzone-pair security OUT-DMZ source OUTSIDE destination DMZ\n service-policy type inspect OUT-DMZ-PM\n!/);
  assert.match(rc, /interface GigabitEthernet0\/0\n ip address 10\.20\.10\.1 255\.255\.255\.0\n ip nat inside\n zone-member security INSIDE\n/);
  assert.ok(rc.indexOf('zone-pair security') < rc.indexOf('interface GigabitEthernet0/0'), 'zones before interfaces');
  const net2 = createNetwork(JSON.parse(JSON.stringify(net.toJSON())));
  assert.equal(runningConfig(net2, net2.devices.get('R1')), rc);
  assert.ok(tcp(net2, 'PC', '203.0.113.200', 80));
  assert.ok(!tcp(net2, 'PC', '203.0.113.200', 21));
  assert.ok(tcp(net2, 'INET', '192.0.2.10', 80));
  assert.ok(!ok(net2, 'INET', '192.0.2.10'));
});

test('zpf: removing configuration', () => {
  const net = topo();
  cfg(net, 'R1', `${ZONES}\n${POLICY}`);
  assert.match(cfg(net, 'R1', 'no policy-map type inspect IN-OUT-PM'), /being used by zone-pair IN-OUT/);
  assert.match(cfg(net, 'R1', 'no class-map type inspect IN-OUT-CM'), /being used by policy-map IN-OUT-PM/);
  cfg(net, 'R1', `interface g0/0
    no zone-member security INSIDE`);
  assert.ok(!ok(net, 'PC', '203.0.113.200'), 'g0/0 left INSIDE: non-member -> OUTSIDE member is dropped');
  cfg(net, 'R1', `interface g0/1
    no zone-member security
    interface g0/2
    no zone-member security DMZ`);
  assert.ok(ok(net, 'PC', '203.0.113.200'), 'no members left: plain routing');
  cfg(net, 'R1', 'no zone security OUTSIDE');
  const rc = runningConfig(net, net.devices.get('R1'));
  assert.doesNotMatch(rc, /zone security OUTSIDE|zone-pair security IN-OUT/);
  assert.doesNotMatch(rc, /zone-pair security OUT-DMZ/, "zone-pairs using the removed zone go with it");
  assert.match(rc, /zone security DMZ/);
});
