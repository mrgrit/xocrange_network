import test from 'node:test';
import assert from 'node:assert/strict';
import { createNetwork, runCommands, pingIp } from '../src/index.js';
import { ping6, traceroute6 } from '../src/engine/forward6.js';
import { hostV6 } from '../src/engine/l3v6.js';
import { parseIPv6, fmtIPv6, eui64 } from '../src/util/ip.js';

const v6 = parseIPv6;
const cfg = (net, d, text) => runCommands(net, d, ['conf t', ...text.trim().split('\n').map((x) => x.trim()), 'end']);
const marks = (res) => res.map((r) => r.r).join('');
// routers drop the probe that triggers neighbor discovery (as with ARP): warm the caches first
const warm = (net, from, to) => ping6(net, net.devices.get(from), v6(to), { count: 5 });

// PC1 - R1 =(area 1)= R2 =(area 0)= R3 - SW1 - PC2 (SLAAC), PC3 (static)
function build() {
  const net = createNetwork();
  net.batch(() => {
    for (const [t, n] of [['router', 'R1'], ['router', 'R2'], ['router', 'R3'], ['switch', 'SW1'], ['pc', 'PC1'], ['pc', 'PC2'], ['pc', 'PC3']]) net.addDevice(t, n);
    net.connect('PC1', 'Fa0', 'R1', 'Gi0/0');
    net.connect('R1', 'Gi0/1', 'R2', 'Gi0/0');
    net.connect('R2', 'Se0/1/0', 'R3', 'Se0/1/0');
    net.connect('R3', 'Gi0/0', 'SW1', 'Gi0/1');
    net.connect('PC2', 'Fa0', 'SW1', 'Fa0/1');
    net.connect('PC3', 'Fa0', 'SW1', 'Fa0/2');
  });
  cfg(net, 'R1', `
    hostname R1
    ipv6 unicast-routing
    interface g0/0
    ip address 192.168.1.1 255.255.255.0
    ipv6 address fe80::1 link-local
    ipv6 address 2001:db8:1::1/64
    ipv6 ospf 1 area 1
    no shutdown
    interface g0/1
    ip address 10.0.12.1 255.255.255.252
    ipv6 address 2001:db8:12::1/64
    ipv6 ospf 1 area 1
    no shutdown
    ipv6 router ospf 1
    router-id 1.1.1.1
    passive-interface g0/0`);
  cfg(net, 'R2', `
    hostname R2
    ipv6 unicast-routing
    interface lo0
    ip address 2.2.2.2 255.255.255.255
    ipv6 address 2001:db8:2::2/128
    ipv6 ospf 1 area 0
    interface g0/0
    ip address 10.0.12.2 255.255.255.252
    ipv6 address 2001:db8:12::2/64
    ipv6 ospf 1 area 1
    no shutdown
    interface s0/1/0
    ip address 10.0.23.1 255.255.255.252
    ipv6 enable
    ipv6 ospf 1 area 0
    clock rate 64000
    no shutdown`);
  cfg(net, 'R3', `
    hostname R3
    ipv6 unicast-routing
    interface s0/1/0
    ip address 10.0.23.2 255.255.255.252
    ipv6 enable
    ipv6 ospf 1 area 0
    no shutdown
    interface g0/0
    ip address 192.168.3.1 255.255.255.0
    ipv6 address 2001:db8:3::/64 eui-64
    ipv6 ospf 1 area 0
    no shutdown
    ipv6 router ospf 1
    router-id 3.3.3.3`);
  const h1 = net.devices.get('PC1').host;
  Object.assign(h1, { ipv6Mode: 'static', ipv6: v6('2001:db8:1::10'), ipv6Len: 64, ipv6Gateway: v6('fe80::1') });
  net.devices.get('PC2').host.ipv6Mode = 'auto';
  Object.assign(net.devices.get('PC3').host, { ipv6Mode: 'static', ipv6: v6('2001:db8:3::30'), ipv6Len: 64, ipv6Gateway: null });
  net.changed();
  return net;
}

test('OSPFv3: adjacencies, router-id fallback, intra/inter-area routes', () => {
  const net = build();
  const nb = runCommands(net, 'R1', ['show ipv6 ospf neighbor']);
  assert.match(nb, /OSPFv3 Router with ID \(1\.1\.1\.1\) \(Process ID 1\)/);
  // R2 has no router-id: highest IPv4 loopback address is used
  assert.match(nb, /2\.2\.2\.2\s+1\s+FULL\/(DR|BDR)\s+\S+\s+\d+\s+GigabitEthernet0\/1/);
  assert.match(runCommands(net, 'R3', ['show ipv6 ospf neighbor']), /2\.2\.2\.2\s+\d+\s+FULL\/  -\s+\S+\s+\d+\s+Serial0\/1\/0/);
  const r1 = runCommands(net, 'R1', ['show ipv6 route']);
  assert.match(r1, /OI  2001:DB8:3::\/64 \[110\/66\]\n\s+via FE80::[0-9A-F:]+, GigabitEthernet0\/1/);
  assert.match(r1, /OI  2001:DB8:2::2\/128 \[110\/2\]/);
  assert.match(r1, /C   2001:DB8:1::\/64 \[0\/0\]\n\s+via GigabitEthernet0\/0, directly connected/);
  assert.match(r1, /L   2001:DB8:1::1\/128 \[0\/0\]\n\s+via GigabitEthernet0\/0, receive/);
  const r3 = runCommands(net, 'R3', ['show ipv6 route ospf']);
  assert.match(r3, /OI  2001:DB8:1::\/64 \[110\/66\]/);
  assert.match(r3, /O   2001:DB8:2::2\/128 \[110\/65\]/);
  const r2 = runCommands(net, 'R2', ['show ipv6 protocols']);
  assert.match(r2, /"ospf 1"\n  Router ID 2\.2\.2\.2\n  Area border router/);
  assert.match(runCommands(net, 'R1', ['show ipv6 ospf interface brief']), /Gi0\/1\s+1\s+1\s+\d+\s+1\s+(DR|BDR)\s+1\/1/);
});

test('OSPFv3 needs a router-id', () => {
  const net = createNetwork();
  net.addDevice('router', 'R9');
  const out = runCommands(net, 'R9', ['conf t', 'ipv6 unicast-routing', 'interface g0/0', 'ipv6 address 2001:db8:9::1/64', 'ipv6 ospf 5 area 0', 'end', 'show ipv6 ospf']);
  assert.match(out, /process 5 is not running, please configure a router-id/);
  assert.ok(net.devices.get('R9').rt.logs.some((l) => /NORTRID/.test(l.msg)));
});

test('dual-stack end-to-end ping, traceroute and PC prompt', () => {
  const net = build();
  const pc1 = net.devices.get('PC1');
  // RFC 4861 7.2.2: routers queue the packet while neighbor discovery runs, so even the first ping succeeds
  assert.equal(marks(ping6(net, pc1, v6('2001:db8:3::30'))), '!!!!');
  assert.equal(marks(ping6(net, pc1, v6('2001:db8:3::30'))), '!!!!');
  const tr = traceroute6(net, pc1, v6('2001:db8:3::30'));
  assert.deepEqual(tr.map((h) => fmtIPv6(h.from)), ['2001:DB8:1::1', '2001:DB8:12::2', fmtIPv6(eui64(v6('2001:db8:3::'), net.devices.get('R3').iface('GigabitEthernet0/0').mac)), '2001:DB8:3::30']);
  const out = runCommands(net, 'PC1', ['ping 2001:db8:3::30', 'tracert 2001:db8:3::30', 'ipconfig']);
  assert.match(out, /Reply from 2001:DB8:3::30: time<1ms/);
  assert.match(out, /Trace complete\./);
  assert.match(out, /IPv6 Address\.+: 2001:DB8:1::10/);
  assert.match(out, /Default Gateway\.+: FE80::1/);
  // pingIp (used by the grader) takes IPv6 targets too
  assert.deepEqual(pingIp(net, 'PC3', '2001:db8:1::10'), ['!', '!', '!', '!']);
  // the IPv4 side still works next to it
  assert.match(runCommands(net, 'R1', ['ping 10.0.12.2']), /Success rate is (80|100) percent/);
  const rp = runCommands(net, 'R1', ['ping ipv6 2001:db8:2::2', 'ping 2001:DB8:2::2', 'traceroute 2001:db8:3::30']);
  assert.match(rp, /Sending 5, 100-byte ICMP Echos to 2001:DB8:2::2/);
  assert.match(rp, /Success rate is 100 percent \(5\/5\)/);
  assert.match(rp, /  1 2001:DB8:12::2 0 msec/);
  assert.match(runCommands(net, 'R1', ['show ipv6 neighbors']), /2001:DB8:1::10\s+0 [0-9a-f.]+\s+REACH Gi0\/0|FE80::[0-9A-F:]+\s+0 [0-9a-f.]+\s+REACH Gi0\/1/);
});

test('SLAAC host gets a prefix from the router and reaches a remote host', () => {
  const net = build();
  const pc2 = net.devices.get('PC2');
  const h = hostV6(pc2);
  const nic = pc2.iface('FastEthernet0');
  assert.equal(fmtIPv6(h.addr), fmtIPv6(eui64(v6('2001:db8:3::'), nic.mac)));
  const r3ll = runCommands(net, 'R3', ['show ipv6 interface g0/0']).match(/link-local address is (\S+)/)[1];
  assert.equal(fmtIPv6(h.gw), r3ll);
  warm(net, 'PC2', '2001:db8:1::10');
  assert.equal(marks(ping6(net, pc2, v6('2001:db8:1::10'))), '!!!!');
  const ip = runCommands(net, 'PC2', ['ipv6config']);
  assert.match(ip, /Autoconfiguration/);
  assert.match(ip, new RegExp(`IPv6 Address\\.+: ${fmtIPv6(h.addr).replace(/\./g, '\\.')}`));
  // a router with "ipv6 address autoconfig" learns the prefix the same way
  net.addDevice('router', 'R4');
  net.connect('R4', 'Gi0/0', 'SW1', 'Fa0/3');
  runCommands(net, 'R4', ['conf t', 'int g0/0', 'ipv6 address autoconfig default', 'no shut', 'end']);
  const br = runCommands(net, 'R4', ['show ipv6 interface brief', 'show ipv6 route']);
  assert.match(br, /GigabitEthernet0\/0\s+\[up\/up\]\n\s+FE80::\S+\n\s+2001:DB8:3:0:/);
  assert.match(br, /ND  ::\/0 \[2\/0\]\n\s+via FE80::/);
  warm(net, 'R4', '2001:db8:3::30');
  assert.equal(marks(ping6(net, net.devices.get('R4'), v6('2001:db8:3::30'))), '!!!!!');
  // RA suppression: no prefix, no address
  runCommands(net, 'R3', ['conf t', 'int g0/0', 'ipv6 nd ra suppress', 'end']);
  assert.equal(hostV6(pc2).addr, null);
});

test('static routes: ::/0 default, link-local next hop, floating distance', () => {
  const net = createNetwork();
  net.batch(() => {
    for (const [t, n] of [['router', 'A'], ['router', 'B'], ['pc', 'H1'], ['pc', 'H2']]) net.addDevice(t, n);
    net.connect('H1', 'Fa0', 'A', 'Gi0/0');
    net.connect('A', 'Gi0/1', 'B', 'Gi0/1');
    net.connect('B', 'Gi0/0', 'H2', 'Fa0');
  });
  cfg(net, 'A', `
    ipv6 unicast-routing
    int g0/0
    ipv6 address 2001:db8:a::1/64
    no shut
    int g0/1
    ipv6 address 2001:db8:ab::1/64
    no shut
    ipv6 route ::/0 2001:db8:ab::2
    ipv6 route ::/0 Null0 250`);
  cfg(net, 'B', `
    ipv6 unicast-routing
    int g0/1
    ipv6 address 2001:db8:ab::2/64
    ipv6 address fe80::b link-local
    no shut
    int g0/0
    ipv6 address 2001:db8:b::1/64
    no shut
    ipv6 route 2001:db8:a::/64 g0/1 fe80::1:1`);
  Object.assign(net.devices.get('H1').host, { ipv6Mode: 'auto' });
  Object.assign(net.devices.get('H2').host, { ipv6Mode: 'auto' });
  net.changed();
  const rt = runCommands(net, 'A', ['show ipv6 route static']);
  assert.match(rt, /S   ::\/0 \[1\/0\]\n\s+via 2001:DB8:AB::2$/);
  // B's link-local next hop does not exist yet: route installed but unusable
  const h2 = hostV6(net.devices.get('H2')).addr;
  assert.equal(marks(ping6(net, net.devices.get('H1'), h2)), '....');
  runCommands(net, 'A', ['conf t', 'int g0/1', 'ipv6 address fe80::1:1 link-local', 'end']);
  warm(net, 'H1', fmtIPv6(h2));
  assert.equal(marks(ping6(net, net.devices.get('H1'), h2)), '!!!!');
  assert.match(runCommands(net, 'B', ['show ipv6 route 2001:db8:a::5']), /Known via "static", distance 1/);
  // primary default disappears -> floating Null0 route takes over
  runCommands(net, 'B', ['conf t', 'int g0/1', 'shutdown', 'end']);
  assert.match(runCommands(net, 'A', ['show ipv6 route']), /S   ::\/0 \[250\/0\]\n\s+via Null0, directly connected/);
  assert.match(runCommands(net, 'A', ['conf t', 'ipv6 route 2001:db8:c::/64 fe80::9', 'end']), /link-local nexthop/);
});

test('IPv6 ACL blocks ICMPv6 and counts matches', () => {
  const net = build();
  warm(net, 'PC1', '2001:db8:3::30');
  warm(net, 'PC1', fmtIPv6(hostV6(net.devices.get('PC2')).addr));
  cfg(net, 'R3', `
    ipv6 access-list NO-PING
    deny icmp any host 2001:db8:3::30 echo-request
    permit ipv6 any any
    interface s0/1/0
    ipv6 traffic-filter NO-PING in`);
  const pc1 = net.devices.get('PC1');
  assert.equal(marks(ping6(net, pc1, v6('2001:db8:3::30'))), 'UUUU');
  const pc2 = hostV6(net.devices.get('PC2')).addr;
  assert.equal(marks(ping6(net, pc1, pc2)), '!!!!');
  const acl = runCommands(net, 'R3', ['show ipv6 access-list']);
  assert.match(acl, /IPv6 access list NO-PING\n    deny icmp any host 2001:DB8:3::30 echo-request \(4 matches\) sequence 10\n    permit ipv6 any any \(4 matches\) sequence 20/);
  assert.match(runCommands(net, 'PC1', ['ping 2001:db8:3::30']), /Destination host unreachable/);
  // outbound filter on R1's LAN port
  cfg(net, 'R1', `
    ipv6 access-list OUT
    sequence 5 deny ipv6 2001:db8:3::/64 any
    permit ipv6 any any
    interface g0/0
    ipv6 traffic-filter OUT out`);
  // the echo reply is dropped on the way back: PC1 just times out
  assert.equal(marks(ping6(net, pc1, pc2)), '....');
  assert.match(runCommands(net, 'R1', ['show ipv6 access-list OUT']), /deny ipv6 2001:DB8:3::\/64 any \(4 matches\) sequence 5/);
  assert.match(runCommands(net, 'R1', ['show run | include traffic-filter|sequence']), /ipv6 traffic-filter OUT out\n sequence 5 deny ipv6 2001:DB8:3::\/64 any/);
});

test('ipv6 unicast-routing off: no forwarding, no RAs, no OSPFv3', () => {
  const net = build();
  warm(net, 'PC1', '2001:db8:3::30');
  runCommands(net, 'R2', ['conf t', 'no ipv6 unicast-routing', 'end']);
  const pc1 = net.devices.get('PC1');
  // OSPFv3 on R2 stops: R1 loses the route and answers unreachable itself
  assert.doesNotMatch(runCommands(net, 'R1', ['show ipv6 route']), /^OI /m);
  assert.equal(marks(ping6(net, pc1, v6('2001:db8:3::30'))), 'UUUU');
  // with a static route R1 forwards to R2, which silently drops the packet
  runCommands(net, 'R1', ['conf t', 'ipv6 route 2001:db8:3::/64 2001:db8:12::2', 'end']);
  assert.equal(marks(ping6(net, pc1, v6('2001:db8:3::30'))), '....');
  assert.equal(runCommands(net, 'R1', ['show ipv6 ospf neighbor']).match(/FULL/g), null);
  // the router itself still answers on its own addresses
  assert.match(marks(ping6(net, net.devices.get('R1'), v6('2001:db8:12::2'))), /!!!!$/);
  runCommands(net, 'R3', ['conf t', 'no ipv6 unicast-routing', 'end']);
  assert.equal(hostV6(net.devices.get('PC2')).addr, null);
});

test('default-information originate gives OE2 default; EIGRP for IPv6', () => {
  const net = build();
  cfg(net, 'R3', `
    ipv6 route ::/0 Null0
    ipv6 router ospf 1
    default-information originate`);
  assert.match(runCommands(net, 'R1', ['show ipv6 route']), /OE2 ::\/0 \[110\/1\]\n\s+via FE80::/);
  // EIGRP between R1 and a new router R5
  net.addDevice('router', 'R5');
  net.connect('R1', 'Gi0/2', 'R5', 'Gi0/0');
  cfg(net, 'R1', `
    int g0/2
    ipv6 address 2001:db8:15::1/64
    ipv6 eigrp 10
    no shut
    ipv6 router eigrp 10
    eigrp router-id 1.1.1.1`);
  cfg(net, 'R5', `
    ipv6 unicast-routing
    int g0/0
    ipv6 address 2001:db8:15::5/64
    ipv6 eigrp 10
    no shut
    int lo0
    ipv6 address 2001:db8:55::5/64
    ipv6 eigrp 10
    ipv6 router eigrp 10`);
  // R5 has no IPv4 address and no eigrp router-id: process cannot start
  assert.doesNotMatch(runCommands(net, 'R1', ['show ipv6 route eigrp']), /2001:DB8:55::/);
  cfg(net, 'R5', `
    ipv6 router eigrp 10
    eigrp router-id 5.5.5.5`);
  assert.match(runCommands(net, 'R1', ['show ipv6 route eigrp']), /D   2001:DB8:55::\/64 \[90\/130816\]\n\s+via FE80::/);
  assert.match(runCommands(net, 'R1', ['show ipv6 eigrp neighbors']), /Link-local address:\s+Gi0\/2/);
  runCommands(net, 'R5', ['conf t', 'ipv6 route ::/0 2001:db8:15::1', 'end']);
  warm(net, 'R5', '2001:db8:1::10');
  assert.equal(marks(ping6(net, net.devices.get('R5'), v6('2001:db8:1::10'))), '!!!!!');
});

test('IPv6 config round trip', () => {
  const net = build();
  cfg(net, 'R1', `
    ipv6 access-list WEB
    permit tcp 2001:db8:1::/64 any eq 80
    deny ipv6 any any log
    ipv6 route 2001:db8:99::/48 2001:db8:12::2 200
    interface g0/1
    ipv6 ospf cost 7
    interface g0/2
    ipv6 traffic-filter WEB in
    ipv6 router ospf 1
    default-information originate always metric 5`);
  const json = JSON.parse(JSON.stringify(net.toJSON()));
  assert.equal(json.devices.find((d) => d.id === 'PC1').host.ipv6, '2001:DB8:1::10');
  const net2 = createNetwork(json);
  for (const id of ['R1', 'R2', 'R3']) assert.equal(runCommands(net2, id, ['show run']), runCommands(net, id, ['show run']));
  const run = runCommands(net2, 'R1', ['show run']);
  assert.match(run, /ipv6 route 2001:DB8:99::\/48 2001:DB8:12::2 200/);
  assert.match(run, / permit tcp 2001:DB8:1::\/64 any eq www/);
  assert.match(run, /ipv6 router ospf 1\n router-id 1\.1\.1\.1\n log-adjacency-changes\n passive-interface GigabitEthernet0\/0\n default-information originate always metric 5/);
  assert.equal(hostV6(net2.devices.get('PC2')).addr, hostV6(net.devices.get('PC2')).addr);
  warm(net2, 'PC2', '2001:db8:1::10');
  assert.equal(marks(ping6(net2, net2.devices.get('PC2'), v6('2001:db8:1::10'))), '!!!!');
});
