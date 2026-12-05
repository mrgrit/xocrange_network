// CCNP-level routing: policy, BGP attributes, OSPF NSSA/VL, EIGRP FS/variance/stub,
// FHRP, IP SLA tracking, VRF-lite.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createNetwork, runCommands, pingIp } from '../src/index.js';

const cfg = (net, d, text) => runCommands(net, d, ['conf t', ...text.trim().split('\n').map((x) => x.trim()).filter(Boolean), 'end']);
const routes = (net, d, extra = '') => runCommands(net, d, [`show ip route${extra}`]);
const chain = (names, type = 'router') => {
  const net = createNetwork();
  for (const n of names) net.addDevice(type, n);
  return net;
};
const host = (net, id, ip, gw) => {
  const n = (x) => x.split('.').reduce((a, b) => a * 256 + Number(b), 0);
  Object.assign(net.devices.get(id).host, { ip: n(ip), prefix: 24, gateway: gw ? n(gw) : null });
  net.changed();
};

test('route-map + prefix-list on redistribution, distribute-list in', () => {
  const net = chain(['R1', 'R2']);
  net.connect('R1', 'Gi0/0', 'R2', 'Gi0/0');
  cfg(net, 'R1', `interface g0/0
    ip address 10.0.0.1 255.255.255.0
    no shut
    ip route 172.16.1.0 255.255.255.0 Null0
    ip route 172.16.2.0 255.255.255.0 Null0
    ip route 172.16.3.0 255.255.255.0 Null0
    ip prefix-list ONLY12 seq 5 permit 172.16.1.0/24
    ip prefix-list ONLY12 seq 10 permit 172.16.2.0/24
    route-map STATIC2OSPF permit 10
    match ip address prefix-list ONLY12
    set metric 50
    set metric-type type-1
    set tag 777
    router ospf 1
    network 10.0.0.0 0.0.0.255 area 0
    redistribute static subnets route-map STATIC2OSPF`);
  cfg(net, 'R2', `interface g0/0
    ip address 10.0.0.2 255.255.255.0
    no shut
    router ospf 1
    network 10.0.0.0 0.0.0.255 area 0`);
  let rt = routes(net, 'R2');
  assert.match(rt, /O E1\s+172\.16\.1\.0\/24 \[110\/51\]/);
  assert.match(rt, /O E1\s+172\.16\.2\.0\/24/);
  assert.doesNotMatch(rt, /172\.16\.3\.0/);
  cfg(net, 'R2', `access-list 5 deny 172.16.2.0 0.0.0.255
    access-list 5 permit any
    router ospf 1
    distribute-list 5 in`);
  rt = routes(net, 'R2');
  assert.doesNotMatch(rt, /172\.16\.2\.0/);
  assert.match(rt, /172\.16\.1\.0/);
  assert.match(runCommands(net, 'R1', ['show route-map STATIC2OSPF']), /route-map STATIC2OSPF, permit, sequence 10[\s\S]*prefix-lists: ONLY12[\s\S]*tag 777/);
  assert.match(runCommands(net, 'R1', ['show ip prefix-list']), /seq 10 permit 172\.16\.2\.0\/24/);
});

test('policy-based routing overrides the routing table', () => {
  const net = chain(['R1', 'A', 'B', 'R4']);
  net.addDevice('pc', 'PC1'); net.addDevice('pc', 'PC2');
  net.connect('PC1', 'Fa0', 'R1', 'Gi0/2');
  net.connect('R1', 'Gi0/0', 'A', 'Gi0/0');
  net.connect('R1', 'Gi0/1', 'B', 'Gi0/0');
  net.connect('A', 'Gi0/1', 'R4', 'Gi0/0');
  net.connect('B', 'Gi0/1', 'R4', 'Gi0/1');
  net.connect('PC2', 'Fa0', 'R4', 'Gi0/2');
  cfg(net, 'R1', `interface g0/2
    ip address 192.168.1.1 255.255.255.0
    no shut
    ip policy route-map VIA-B
    interface g0/0
    ip address 10.1.0.1 255.255.255.0
    no shut
    interface g0/1
    ip address 10.2.0.1 255.255.255.0
    no shut
    access-list 101 permit icmp host 192.168.1.10 any
    route-map VIA-B permit 10
    match ip address 101
    set ip next-hop 10.2.0.2
    ip route 192.168.4.0 255.255.255.0 10.1.0.2`);
  cfg(net, 'A', 'interface g0/0\nip address 10.1.0.2 255.255.255.0\nno shut\ninterface g0/1\nip address 10.3.0.1 255.255.255.0\nno shut\nip route 192.168.4.0 255.255.255.0 10.3.0.2\nip route 192.168.1.0 255.255.255.0 10.1.0.1');
  cfg(net, 'B', 'interface g0/0\nip address 10.2.0.2 255.255.255.0\nno shut\ninterface g0/1\nip address 10.4.0.1 255.255.255.0\nno shut\nip route 192.168.4.0 255.255.255.0 10.4.0.2\nip route 192.168.1.0 255.255.255.0 10.2.0.1');
  cfg(net, 'R4', 'interface g0/0\nip address 10.3.0.2 255.255.255.0\nno shut\ninterface g0/1\nip address 10.4.0.2 255.255.255.0\nno shut\ninterface g0/2\nip address 192.168.4.1 255.255.255.0\nno shut\nip route 192.168.1.0 255.255.255.0 10.3.0.1');
  host(net, 'PC1', '192.168.1.10', '192.168.1.1');
  host(net, 'PC2', '192.168.4.10', '192.168.4.1');
  const out = runCommands(net, 'PC1', ['tracert 192.168.4.10']);
  assert.match(out, /2\s.*10\.2\.0\.2/);
  assert.match(runCommands(net, 'R1', ['show route-map VIA-B']), /Policy routing matches: [1-9]/);
});

test('BGP: local-preference, prepend, weight, route reflector, aggregate', () => {
  // AS100: R1 (RR) with clients R2, R3; R2 and R3 each peer with ISP routers that both announce 8.8.8.0/24
  const net = chain(['R1', 'R2', 'R3', 'X', 'Y']);
  net.connect('R1', 'Gi0/0', 'R2', 'Gi0/0');
  net.connect('R1', 'Gi0/1', 'R3', 'Gi0/0');
  net.connect('R2', 'Gi0/1', 'X', 'Gi0/0');
  net.connect('R3', 'Gi0/1', 'Y', 'Gi0/0');
  net.connect('X', 'Gi0/1', 'Y', 'Gi0/1');
  cfg(net, 'R1', `interface g0/0\nip address 10.12.0.1 255.255.255.0\nno shut\ninterface g0/1\nip address 10.13.0.1 255.255.255.0\nno shut
    interface lo0\nip address 172.20.1.1 255.255.255.0\ninterface lo1\nip address 172.20.2.1 255.255.255.0
    router ospf 1\nnetwork 10.0.0.0 0.255.255.255 area 0
    router bgp 100\nneighbor 10.12.0.2 remote-as 100\nneighbor 10.12.0.2 route-reflector-client\nneighbor 10.13.0.3 remote-as 100\nneighbor 10.13.0.3 route-reflector-client
    network 172.20.1.0 mask 255.255.255.0\nnetwork 172.20.2.0 mask 255.255.255.0\naggregate-address 172.20.0.0 255.255.0.0 summary-only`);
  for (const [r, a, b, ext, peer, pas] of [['R2', '10.12.0.2', '10.12.0.1', '10.2.0.2', '10.2.0.9', 200], ['R3', '10.13.0.3', '10.13.0.1', '10.3.0.3', '10.3.0.9', 300]]) {
    cfg(net, r, `interface g0/0\nip address ${a} 255.255.255.0\nno shut\ninterface g0/1\nip address ${ext} 255.255.255.0\nno shut
      router ospf 1\nnetwork 10.0.0.0 0.255.255.255 area 0\npassive-interface g0/1
      router bgp 100\nneighbor ${b} remote-as 100\nneighbor ${b} next-hop-self\nneighbor ${peer} remote-as ${pas}`);
  }
  cfg(net, 'X', 'interface g0/0\nip address 10.2.0.9 255.255.255.0\nno shut\ninterface g0/1\nip address 10.9.0.1 255.255.255.0\nno shut\ninterface lo0\nip address 8.8.8.1 255.255.255.0\nrouter bgp 200\nneighbor 10.2.0.2 remote-as 100\nneighbor 10.9.0.2 remote-as 300\nnetwork 8.8.8.0 mask 255.255.255.0');
  cfg(net, 'Y', 'interface g0/0\nip address 10.3.0.9 255.255.255.0\nno shut\ninterface g0/1\nip address 10.9.0.2 255.255.255.0\nno shut\nrouter bgp 300\nneighbor 10.3.0.3 remote-as 100\nneighbor 10.9.0.1 remote-as 200');
  // R1 learns 8.8.8.0/24 from both clients; equal path length (R2: 200, R3: 300 200) -> via R2
  let t = runCommands(net, 'R1', ['show ip bgp']);
  assert.match(t, /\*>i\s?8\.8\.8\.0\/24\s+10\.12\.0\.2/);
  // RR reflects to R3: R3 has both its eBGP path (300 200) and the reflected one (200, LP 100)
  assert.match(runCommands(net, 'R3', ['show ip bgp']), /8\.8\.8\.0\/24[\s\S]*10\.12\.0\.2/);
  // raise local-preference on R3's eBGP routes -> everyone in AS100 exits via R3
  cfg(net, 'R3', 'route-map LP permit 10\nset local-preference 300\nrouter bgp 100\nneighbor 10.3.0.9 route-map LP in');
  t = runCommands(net, 'R1', ['show ip bgp']);
  assert.match(t, /\*>i\s?8\.8\.8\.0\/24\s+10\.13\.0\.3\s+300\s+0 300 200 i/);
  // weight on R2 makes R2 prefer its own eBGP path again
  cfg(net, 'R2', 'router bgp 100\nneighbor 10.2.0.9 weight 500');
  assert.match(runCommands(net, 'R2', ['show ip bgp']), /\*>\s+10\.2\.0\.9\s+0\s+500 200 i/);
  // aggregate summary-only: X sees only 172.20.0.0/16
  const x = runCommands(net, 'X', ['show ip bgp']);
  assert.match(x, /172\.20\.0\.0\s/);
  assert.doesNotMatch(x, /172\.20\.1\.0/);
  assert.match(runCommands(net, 'R1', ['show ip bgp']), /s\*>\s+172\.20\.1\.0\/24/);
  // prepend from Y makes its paths look longer to X
  cfg(net, 'Y', 'route-map PRE permit 10\nset as-path prepend 300 300\nrouter bgp 300\nneighbor 10.9.0.1 route-map PRE out');
  assert.match(runCommands(net, 'X', ['show ip bgp']), /\*>\s+172\.20\.0\.0\s+10\.2\.0\.2\s+0 100 i\n\s+\*\s+10\.9\.0\.2\s+0 300 300 300 100 i/);
  assert.match(runCommands(net, 'R1', ['show ip bgp neighbors 10.13.0.3']), /Route-Reflector Client/);
});

test('OSPF NSSA (N2 inside, E2 outside), virtual link, ASBR summary', () => {
  const net = chain(['R1', 'R2', 'R3', 'R4']);
  net.connect('R1', 'Gi0/0', 'R2', 'Gi0/0'); // area 0
  net.connect('R2', 'Gi0/1', 'R3', 'Gi0/0'); // area 1 (NSSA)
  net.connect('R3', 'Gi0/1', 'R4', 'Gi0/0'); // area 2 behind area 1 -> needs virtual link R2<->R3
  cfg(net, 'R1', 'interface g0/0\nip address 10.0.12.1 255.255.255.0\nno shut\nrouter ospf 1\nrouter-id 1.1.1.1\nnetwork 10.0.12.0 0.0.0.255 area 0');
  cfg(net, 'R2', 'interface g0/0\nip address 10.0.12.2 255.255.255.0\nno shut\ninterface g0/1\nip address 10.1.23.2 255.255.255.0\nno shut\nrouter ospf 1\nrouter-id 2.2.2.2\nnetwork 10.0.12.0 0.0.0.255 area 0\nnetwork 10.1.23.0 0.0.0.255 area 1');
  cfg(net, 'R3', 'interface g0/0\nip address 10.1.23.3 255.255.255.0\nno shut\ninterface g0/1\nip address 10.2.34.3 255.255.255.0\nno shut\nrouter ospf 1\nrouter-id 3.3.3.3\nnetwork 10.1.23.0 0.0.0.255 area 1\nnetwork 10.2.34.0 0.0.0.255 area 2');
  cfg(net, 'R4', 'interface g0/0\nip address 10.2.34.4 255.255.255.0\nno shut\ninterface lo0\nip address 4.4.4.4 255.255.255.255\nrouter ospf 1\nrouter-id 4.4.4.4\nnetwork 10.2.34.0 0.0.0.255 area 2\nnetwork 4.4.4.4 0.0.0.0 area 2');
  // area 2 is not attached to area 0 yet
  assert.doesNotMatch(routes(net, 'R1'), /4\.4\.4\.4/);
  cfg(net, 'R2', 'router ospf 1\narea 1 virtual-link 3.3.3.3');
  cfg(net, 'R3', 'router ospf 1\narea 1 virtual-link 2.2.2.2');
  assert.match(routes(net, 'R1'), /O IA\s+4\.4\.4\.4\/32 \[110\/4\]/);
  assert.match(runCommands(net, 'R2', ['show ip ospf virtual-links']), /Virtual Link OSPF_VL0 to router 3\.3\.3\.3 is up/);
  // turn the VL off, make area 1 an NSSA with R3 redistributing statics
  cfg(net, 'R2', 'router ospf 1\nno area 1 virtual-link 3.3.3.3\narea 1 nssa');
  cfg(net, 'R3', `router ospf 1\nno area 1 virtual-link 2.2.2.2\narea 1 nssa
    ip route 192.168.50.0 255.255.255.0 Null0
    ip route 192.168.51.0 255.255.255.0 Null0
    router ospf 1\nredistribute static subnets\nsummary-address 192.168.50.0 255.255.254.0`);
  assert.match(routes(net, 'R2'), /O N2\s+192\.168\.50\.0\/23 \[110\/20\]/);
  assert.match(routes(net, 'R1'), /O E2\s+192\.168\.50\.0\/23 \[110\/20\]/);
  assert.doesNotMatch(routes(net, 'R1'), /192\.168\.51\.0/);
  assert.match(routes(net, 'R3'), /O\s+192\.168\.50\.0\/23 is a summary, 00:00:10, Null0/);
  assert.match(runCommands(net, 'R2', ['show ip ospf database nssa-external']), /Type-7 AS External Link States \(Area 1\)[\s\S]*192\.168\.50\.0\s+3\.3\.3\.3/);
});

test('EIGRP feasible successor, variance, stub, interface summary', () => {
  // R1 reaches R4's LAN via R2 (fast) or R3 (slower)
  const net = chain(['R1', 'R2', 'R3', 'R4']);
  net.connect('R1', 'Gi0/0', 'R2', 'Gi0/0');
  net.connect('R1', 'Gi0/1', 'R3', 'Gi0/0');
  net.connect('R2', 'Gi0/1', 'R4', 'Gi0/0');
  net.connect('R3', 'Gi0/1', 'R4', 'Gi0/1');
  const e = (r, lines) => cfg(net, r, `${lines}\nrouter eigrp 10\nnetwork 10.0.0.0\nno auto-summary`);
  e('R1', 'interface g0/0\nip address 10.0.12.1 255.255.255.0\nno shut\ninterface g0/1\nip address 10.0.13.1 255.255.255.0\nno shut\ndelay 30');
  e('R2', 'interface g0/0\nip address 10.0.12.2 255.255.255.0\nno shut\ninterface g0/1\nip address 10.0.24.2 255.255.255.0\nno shut');
  e('R3', 'interface g0/0\nip address 10.0.13.3 255.255.255.0\nno shut\ninterface g0/1\nip address 10.0.34.3 255.255.255.0\nno shut');
  e('R4', 'interface g0/0\nip address 10.0.24.4 255.255.255.0\nno shut\ninterface g0/1\nip address 10.0.34.4 255.255.255.0\nno shut\ninterface lo0\nip address 10.4.4.4 255.255.255.0');
  const topo = runCommands(net, 'R1', ['show ip eigrp topology']);
  assert.match(topo, /P 10\.4\.4\.0\/24, 1 successors, FD is \d+\s+via 10\.0\.12\.2 \(\d+\/\d+\), GigabitEthernet0\/0\s+via 10\.0\.13\.3/);
  assert.doesNotMatch(routes(net, 'R1'), /\[90\/138496\]/);
  cfg(net, 'R1', 'router eigrp 10\nvariance 2');
  const rt = routes(net, 'R1');
  assert.match(rt, /D\s+10\.4\.4\.0\/24 \[90\/\d+\] via 10\.0\.12\.2[^\n]*\n\s+\[90\/\d+\] via 10\.0\.13\.3/);
  // stub R4: R1 must not use R4 as transit between R2 and R3
  cfg(net, 'R4', 'router eigrp 10\neigrp stub');
  assert.match(routes(net, 'R2'), /D\s+10\.0\.13\.0\/24 \[90\/\d+\] via 10\.0\.12\.1/);
  assert.doesNotMatch(routes(net, 'R2'), /10\.0\.13\.0\/24[^\n]*via 10\.0\.24\.4/);
  assert.match(routes(net, 'R2'), /10\.4\.4\.0\/24/);
  // interface summary on R4 towards R2
  cfg(net, 'R4', 'interface lo1\nip address 10.4.5.4 255.255.255.0\ninterface g0/0\nip summary-address eigrp 10 10.4.0.0 255.255.0.0');
  const r2 = routes(net, 'R2');
  assert.match(r2, /D\s+10\.4\.0\.0\/16/);
  assert.doesNotMatch(r2, /10\.4\.4\.0\/24 \[90[^\n]*via 10\.0\.24\.4/);
  assert.match(routes(net, 'R4'), /D\s+10\.4\.0\.0\/16 is a summary, 00:00:10, Null0|D\s+10\.4\.0\.0\/16 is directly connected, Null0/);
});

test('VRRP, GLBP, HSRP object tracking with IP SLA, tracked floating static', () => {
  const net = createNetwork();
  net.addDevice('router', 'GW1'); net.addDevice('router', 'GW2'); net.addDevice('router', 'ISP');
  net.addDevice('switch', 'SW'); net.addDevice('pc', 'PC1'); net.addDevice('pc', 'PC2');
  net.connect('GW1', 'Gi0/0', 'SW', 'Gi0/1');
  net.connect('GW2', 'Gi0/0', 'SW', 'Gi0/2');
  net.connect('PC1', 'Fa0', 'SW', 'Fa0/1');
  net.connect('PC2', 'Fa0', 'SW', 'Fa0/2');
  net.connect('GW1', 'Gi0/1', 'ISP', 'Gi0/0');
  net.connect('GW2', 'Gi0/1', 'ISP', 'Gi0/1');
  cfg(net, 'ISP', 'interface g0/0\nip address 100.1.0.2 255.255.255.0\nno shut\ninterface g0/1\nip address 100.2.0.2 255.255.255.0\nno shut\ninterface lo0\nip address 8.8.8.8 255.255.255.255\nip route 192.168.1.0 255.255.255.0 100.1.0.1\nip route 192.168.1.0 255.255.255.0 100.2.0.1 5');
  cfg(net, 'GW1', `interface g0/0\nip address 192.168.1.2 255.255.255.0\nno shut\nvrrp 1 ip 192.168.1.1\nvrrp 1 priority 120\nvrrp 1 track 1 decrement 30
    interface g0/1\nip address 100.1.0.1 255.255.255.0\nno shut
    ip sla 1\nicmp-echo 100.1.0.2 source-interface g0/1\nfrequency 5\nexit\nip sla schedule 1 life forever start-time now
    track 1 ip sla 1 reachability
    ip route 0.0.0.0 0.0.0.0 100.1.0.2 track 1
    ip route 0.0.0.0 0.0.0.0 192.168.1.3 10`);
  cfg(net, 'GW2', 'interface g0/0\nip address 192.168.1.3 255.255.255.0\nno shut\nvrrp 1 ip 192.168.1.1\ninterface g0/1\nip address 100.2.0.1 255.255.255.0\nno shut\nip route 0.0.0.0 0.0.0.0 100.2.0.2');
  host(net, 'PC1', '192.168.1.10', '192.168.1.1');
  assert.match(runCommands(net, 'GW1', ['show vrrp brief']), /Gi0\/0\s+1\s+120\s+\d+\s+Y\s+Master\s+192\.168\.1\.2\s+192\.168\.1\.1/);
  assert.match(runCommands(net, 'GW1', ['show track 1']), /Reachability is Up/);
  assert.match(routes(net, 'GW1'), /S\*\s+0\.0\.0\.0\/0 \[1\/0\] via 100\.1\.0\.2/);
  assert.deepEqual(pingIp(net, 'PC1', '8.8.8.8'), ['!', '!', '!', '!']);
  // ISP link of GW1 fails: SLA down -> track down -> static withdrawn, VRRP priority 90 -> GW2 master
  cfg(net, 'ISP', 'interface g0/0\nshutdown');
  assert.match(runCommands(net, 'GW1', ['show track 1']), /Reachability is Down/);
  assert.match(routes(net, 'GW1'), /S\*\s+0\.0\.0\.0\/0 \[10\/0\] via 192\.168\.1\.3/);
  assert.match(runCommands(net, 'GW2', ['show vrrp brief']), /Master/);
  assert.deepEqual(pingIp(net, 'PC1', '8.8.8.8'), ['!', '!', '!', '!']);
  assert.match(runCommands(net, 'GW1', ['show logging']), /%TRACK-6-STATE: 1 ip sla 1 reachability Up -> Down/);
  // GLBP shares the load: two PCs get different forwarder MACs
  cfg(net, 'ISP', 'interface g0/0\nno shutdown');
  cfg(net, 'GW1', 'interface g0/0\nno vrrp 1\nglbp 1 ip 192.168.1.254\nglbp 1 priority 150\nglbp 1 preempt');
  cfg(net, 'GW2', 'interface g0/0\nno vrrp 1\nglbp 1 ip 192.168.1.254');
  host(net, 'PC1', '192.168.1.10', '192.168.1.254');
  host(net, 'PC2', '192.168.1.11', '192.168.1.254');
  assert.deepEqual(pingIp(net, 'PC1', '8.8.8.8'), ['!', '!', '!', '!']);
  assert.deepEqual(pingIp(net, 'PC2', '8.8.8.8'), ['!', '!', '!', '!']);
  const vip = 0xc0a801fe; // 192.168.1.254
  const macs = ['PC1', 'PC2'].map((p) => [...net.devices.get(p).rt.arp.values()].find((e) => e.ip === vip)?.mac || '');
  assert.ok(macs.every((m) => m.startsWith('0007.b400.01')));
  assert.match(runCommands(net, 'GW1', ['show glbp brief']), /Gi0\/0\s+1\s+-\s+150 Active\s+192\.168\.1\.254\s+local/);
});

test('VRF-lite keeps overlapping customers apart', () => {
  const net = chain(['PE', 'A1', 'B1']);
  net.connect('PE', 'Gi0/0', 'A1', 'Gi0/0');
  net.connect('PE', 'Gi0/1', 'B1', 'Gi0/0');
  const out = cfg(net, 'PE', `ip vrf CUST-A\nrd 100:1\nvrf definition CUST-B\nrd 100:2\naddress-family ipv4\nexit-address-family
    interface g0/0\nip address 10.0.0.1 255.255.255.0\nip vrf forwarding CUST-A\nip address 10.0.0.1 255.255.255.0\nno shut
    interface g0/1\nvrf forwarding CUST-B\nip address 10.0.0.1 255.255.255.0\nno shut
    ip route vrf CUST-A 172.16.0.0 255.255.0.0 10.0.0.2
    router ospf 2 vrf CUST-B\nnetwork 10.0.0.0 0.0.0.255 area 0`);
  assert.match(out, /removed due to enabling VRF CUST-A/);
  cfg(net, 'A1', 'interface g0/0\nip address 10.0.0.2 255.255.255.0\nno shut\ninterface lo0\nip address 172.16.1.1 255.255.255.0\nip route 0.0.0.0 0.0.0.0 10.0.0.1');
  cfg(net, 'B1', 'interface g0/0\nip address 10.0.0.2 255.255.255.0\nno shut\ninterface lo0\nip address 172.17.1.1 255.255.255.0\nrouter ospf 1\nnetwork 0.0.0.0 255.255.255.255 area 0');
  assert.match(routes(net, 'PE', ' vrf CUST-A'), /Routing Table: CUST-A[\s\S]*S\s+172\.16\.0\.0\/16 \[1\/0\] via 10\.0\.0\.2/);
  assert.match(routes(net, 'PE', ' vrf CUST-B'), /O\s+172\.17\.1\.1\/32 \[110\/2\] via 10\.0\.0\.2/);
  assert.doesNotMatch(routes(net, 'PE'), /10\.0\.0\.0|172\.1[67]/);
  assert.match(runCommands(net, 'PE', ['ping vrf CUST-A 172.16.1.1']), /!!!!|\.!!!!/);
  assert.match(runCommands(net, 'PE', ['ping vrf CUST-B 172.17.1.1']), /Success rate is [89]0 percent|Success rate is 100 percent/);
  assert.match(runCommands(net, 'PE', ['ping 172.16.1.1']), /Success rate is 0 percent/);
  assert.match(runCommands(net, 'PE', ['show ip vrf']), /CUST-A\s+100:1\s+ipv4\s+Gi0\/0/);
});

test('running-config round trip with all new features', () => {
  const net = chain(['R1']);
  cfg(net, 'R1', `ip vrf RED\nrd 1:1\ninterface g0/0\nip vrf forwarding RED\nip address 10.1.1.1 255.255.255.0\nvrrp 5 ip 10.1.1.254\nvrrp 5 priority 110\nip policy route-map PBR
    ip prefix-list PL seq 5 permit 10.0.0.0/8 le 24
    route-map PBR permit 10\nmatch ip address 100\nset ip next-hop 10.1.1.9
    route-map RM deny 20\nmatch ip address prefix-list PL\nset tag 5
    access-list 100 permit ip any any
    ip sla 3\nicmp-echo 10.1.1.9 source-interface g0/0\nfrequency 10\nexit\nip sla schedule 3 life forever start-time now
    track 7 ip sla 3 reachability
    ip route vrf RED 0.0.0.0 0.0.0.0 10.1.1.9 track 7
    router ospf 1\narea 1 nssa no-summary default-information-originate\narea 1 virtual-link 2.2.2.2\nsummary-address 172.16.0.0 255.255.0.0\nredistribute static subnets route-map RM\ndistribute-list prefix PL in
    router eigrp 20\neigrp stub connected static\nvariance 3\ndistribute-list 100 out g0/1
    router eigrp CORE\naddress-family ipv4 unicast autonomous-system 30\nnetwork 10.9.0.0 0.0.0.255\naf-interface g0/1\nsummary-address 10.9.0.0 255.255.0.0\nexit-af-interface\ntopology base\nvariance 2\nexit-af-topology\nexit-address-family
    router bgp 65000\nneighbor 1.1.1.1 remote-as 65001\nneighbor 1.1.1.1 route-map RM in\nneighbor 1.1.1.1 weight 50\nneighbor 1.1.1.1 route-reflector-client\naggregate-address 10.0.0.0 255.0.0.0 summary-only\nbgp default local-preference 150`);
  const json = net.toJSON();
  const net2 = createNetwork(json);
  assert.equal(runCommands(net2, 'R1', ['show run']), runCommands(net, 'R1', ['show run']));
});
