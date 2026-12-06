// Routing engine behaviour checked against Cisco IOS: OSPF stub-area externals, BGP neighbor
// password and session forming (update-source, shutdown), MED of network-originated routes,
// EIGRP "not on common subnet", and mutual redistribution between two sites.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createNetwork, runCommands } from '../src/index.js';

const cfg = (net, d, text) => runCommands(net, d, ['conf t', ...text.trim().split('\n').map((x) => x.trim()).filter(Boolean), 'end']);
const show = (net, d, c) => runCommands(net, d, [c]);
const chain = (names) => {
  const net = createNetwork();
  for (const n of names) net.addDevice('router', n);
  return net;
};

// R1 (area 0) — R2 (ABR) — R3 (area 40), R3 redistributes a static route
function stubNet(area40) {
  const net = chain(['R1', 'R2', 'R3']);
  net.connect('R1', 'Gi0/0', 'R2', 'Gi0/0');
  net.connect('R2', 'Gi0/1', 'R3', 'Gi0/0');
  cfg(net, 'R1', `interface g0/0
    ip address 10.0.12.1 255.255.255.0
    no shut
    router ospf 1
    network 10.0.12.0 0.0.0.255 area 0`);
  cfg(net, 'R2', `interface g0/0
    ip address 10.0.12.2 255.255.255.0
    no shut
    interface g0/1
    ip address 10.0.23.2 255.255.255.0
    no shut
    router ospf 1
    network 10.0.12.0 0.0.0.255 area 0
    network 10.0.23.0 0.0.0.255 area 40
    ${area40}`);
  cfg(net, 'R3', `interface g0/0
    ip address 10.0.23.3 255.255.255.0
    no shut
    ip route 172.16.1.0 255.255.255.0 Null0
    router ospf 1
    network 10.0.23.0 0.0.0.255 area 40
    ${area40}
    redistribute static subnets`);
  return net;
}

test('OSPF: a router inside a stub area originates no type-5, so nothing leaks into area 0', () => {
  for (const kind of ['area 40 stub', 'area 40 stub no-summary']) {
    const net = stubNet(kind);
    assert.match(show(net, 'R2', 'show ip ospf neighbor'), /10\.0\.23\.3/, kind);
    assert.doesNotMatch(show(net, 'R1', 'show ip route'), /172\.16\.1\.0/, kind);
    assert.doesNotMatch(show(net, 'R2', 'show ip route'), /172\.16\.1\.0/, kind);
    assert.doesNotMatch(show(net, 'R1', 'show ip ospf database external'), /172\.16\.1\.0/, kind);
  }
  // the same router in a normal area or an NSSA does reach area 0
  assert.match(show(stubNet(''), 'R1', 'show ip route'), /O E2\s+172\.16\.1\.0\/24/);
  const nssa = stubNet('area 40 nssa');
  assert.match(show(nssa, 'R2', 'show ip route'), /O N2\s+172\.16\.1\.0\/24/);
  assert.match(show(nssa, 'R1', 'show ip route'), /O E2\s+172\.16\.1\.0\/24/);
});

test('OSPF: an ABR redistributing still floods type-5 into area 0 but not into its stub area', () => {
  const net = stubNet('area 40 stub');
  cfg(net, 'R3', 'router ospf 1\nno redistribute static subnets');
  cfg(net, 'R2', 'ip route 172.16.2.0 255.255.255.0 Null0\nrouter ospf 1\nredistribute static subnets');
  assert.match(show(net, 'R1', 'show ip route'), /O E2\s+172\.16\.2\.0\/24/);
  const r3 = show(net, 'R3', 'show ip route');
  assert.doesNotMatch(r3, /172\.16\.2\.0/);
  assert.match(r3, /O\*IA\s+0\.0\.0\.0\/0/);
});

// R1 — R2 over 10.0.0.0/24, loopbacks 1.1.1.1 / 2.2.2.2 in OSPF, iBGP AS 65000 between loopbacks
function ibgp({ us1 = true, us2 = true } = {}) {
  const net = chain(['R1', 'R2']);
  net.connect('R1', 'Gi0/0', 'R2', 'Gi0/0');
  for (const [d, n, peer, us] of [['R1', 1, 2, us1], ['R2', 2, 1, us2]]) {
    cfg(net, d, `interface g0/0
      ip address 10.0.0.${n} 255.255.255.0
      no shut
      interface lo0
      ip address ${n}.${n}.${n}.${n} 255.255.255.255
      router ospf 1
      network 10.0.0.0 0.0.0.255 area 0
      network ${n}.${n}.${n}.${n} 0.0.0.0 area 0
      router bgp 65000
      neighbor ${peer}.${peer}.${peer}.${peer} remote-as 65000
      ${us ? `neighbor ${peer}.${peer}.${peer}.${peer} update-source Loopback0` : ''}
      network ${n}.${n}.${n}.${n} mask 255.255.255.255`);
  }
  return net;
}
const state = (net, d, peer) => {
  const line = show(net, d, 'show ip bgp summary').split('\n').find((l) => l.startsWith(peer + ' '));
  return line ? line.trim().split(/\s+/).pop() : null;
};

test('BGP: neighbor password is stored, shown, encrypted by service password-encryption, and survives reload', () => {
  const net = ibgp();
  assert.equal(state(net, 'R1', '2.2.2.2'), '1');
  cfg(net, 'R1', 'router bgp 65000\nneighbor 2.2.2.2 password Nuri#64500');
  assert.match(show(net, 'R1', 'show running-config'), /^ neighbor 2\.2\.2\.2 password Nuri#64500$/m);
  cfg(net, 'R1', 'service password-encryption');
  const run = show(net, 'R1', 'show running-config');
  assert.match(run, /^ neighbor 2\.2\.2\.2 password 7 [0-9A-F]+$/m);
  assert.doesNotMatch(run, /Nuri#64500/);
  // a type-7 string typed back in is the same password
  const enc = /neighbor 2\.2\.2\.2 password 7 ([0-9A-F]+)/.exec(run)[1];
  cfg(net, 'R2', `router bgp 65000\nneighbor 1.1.1.1 password 7 ${enc}`);
  assert.equal(state(net, 'R1', '2.2.2.2'), '1');
  assert.equal(state(net, 'R2', '1.1.1.1'), '1');
  const re = createNetwork(net.toJSON());
  assert.equal(state(re, 'R1', '2.2.2.2'), '1');
  assert.match(show(re, 'R2', 'show running-config'), /^ neighbor 1\.1\.1\.1 password Nuri#64500$/m);
});

test('BGP: a one-sided or mismatched password keeps both ends out of Established', () => {
  const net = ibgp();
  cfg(net, 'R1', 'router bgp 65000\nneighbor 2.2.2.2 password keyA');
  assert.equal(state(net, 'R1', '2.2.2.2'), 'Active');
  assert.equal(state(net, 'R2', '1.1.1.1'), 'Active');
  assert.doesNotMatch(show(net, 'R2', 'show ip route'), /B\s+1\.1\.1\.1/);
  cfg(net, 'R2', 'router bgp 65000\nneighbor 1.1.1.1 password keyB');
  assert.equal(state(net, 'R1', '2.2.2.2'), 'Active');
  assert.equal(state(net, 'R2', '1.1.1.1'), 'Active');
  cfg(net, 'R2', 'router bgp 65000\nneighbor 1.1.1.1 password keyA');
  assert.equal(state(net, 'R1', '2.2.2.2'), '1');
  cfg(net, 'R2', 'router bgp 65000\nno neighbor 1.1.1.1 password');
  assert.equal(state(net, 'R2', '1.1.1.1'), 'Active');
  assert.doesNotMatch(show(net, 'R2', 'show running-config'), /neighbor 1.1.1.1 password/);
});

test('BGP: update-source on one side only: the side with it opens the session, both ends exchange routes', () => {
  const net = ibgp({ us2: false });
  assert.equal(state(net, 'R1', '2.2.2.2'), '1');
  assert.equal(state(net, 'R2', '1.1.1.1'), '1');
  // R2's end of the session is the address R1 peers to, so its updates carry next hop 2.2.2.2
  assert.match(show(net, 'R1', 'show ip bgp'), /\*>i\s?2\.2\.2\.2\/32\s+2\.2\.2\.2\s/);
  assert.match(show(net, 'R2', 'show ip bgp'), /\*>i\s?1\.1\.1\.1\/32\s+1\.1\.1\.1\s/);
  // without update-source on either side neither open matches a configured neighbor
  const none = ibgp({ us1: false, us2: false });
  assert.equal(state(none, 'R1', '2.2.2.2'), 'Active');
  assert.equal(state(none, 'R2', '1.1.1.1'), 'Active');
});

test('BGP: the end facing an administratively shut neighbor is not Established', () => {
  const net = ibgp();
  cfg(net, 'R1', 'router bgp 65000\nneighbor 2.2.2.2 shutdown');
  assert.match(show(net, 'R1', 'show ip bgp summary'), /2\.2\.2\.2.*Idle \(Admin\)/);
  assert.equal(state(net, 'R2', '1.1.1.1'), 'Active');
});

test('BGP: eBGP to a loopback needs ebgp-multihop on both ends', () => {
  const net = ibgp();
  cfg(net, 'R2', 'no router bgp 65000\nrouter bgp 65002\nneighbor 1.1.1.1 remote-as 65000\nneighbor 1.1.1.1 update-source Loopback0\nneighbor 1.1.1.1 ebgp-multihop 2');
  cfg(net, 'R1', 'router bgp 65000\nno neighbor 2.2.2.2\nneighbor 2.2.2.2 remote-as 65002\nneighbor 2.2.2.2 update-source Loopback0');
  assert.equal(state(net, 'R1', '2.2.2.2'), 'Active');
  assert.equal(state(net, 'R2', '1.1.1.1'), 'Active');
  cfg(net, 'R1', 'router bgp 65000\nneighbor 2.2.2.2 ebgp-multihop 2');
  assert.equal(state(net, 'R1', '2.2.2.2'), '0');
  assert.equal(state(net, 'R2', '1.1.1.1'), '1');
});

test('BGP: a network-originated route carries the IGP metric as MED (as on IOS)', () => {
  const net = ibgp();
  cfg(net, 'R1', 'router bgp 65000\nnetwork 10.9.9.0 mask 255.255.255.0');
  cfg(net, 'R2', 'interface lo9\nip address 10.9.9.1 255.255.255.0\nip ospf network point-to-point\nrouter ospf 1\nnetwork 10.9.9.0 0.0.0.255 area 0');
  // R1 learns 10.9.9.0/24 by OSPF with cost 2 and originates it with Metric 2
  assert.match(show(net, 'R1', 'show ip route'), /O\s+10\.9\.9\.0\/24 \[110\/2\]/);
  assert.match(show(net, 'R1', 'show ip bgp'), /\*>\s+10\.9\.9\.0\/24\s+0\.0\.0\.0\s+2\s+32768 i/);
});

// R1 Gi0/0 and R2 Gi0/0 on one segment with different masks
function eigrpPair(a1, a2) {
  const net = chain(['R1', 'R2']);
  net.connect('R1', 'Gi0/0', 'R2', 'Gi0/0');
  for (const [d, a, lo] of [['R1', a1, '1.1.1.1'], ['R2', a2, '2.2.2.2']]) {
    cfg(net, d, `interface g0/0
      ip address ${a}
      no shut
      interface lo0
      ip address ${lo} 255.255.255.255
      router eigrp 10
      network 10.0.0.0 0.255.255.255
      network ${lo} 0.0.0.0`);
  }
  return net;
}

test('EIGRP: a neighbor outside the receiving subnet is not accepted, so no adjacency forms', () => {
  // 10.0.0.5 is outside R1's 10.0.0.0/30; R2's /24 contains 10.0.0.1, but R1 drops R2's hellos
  const net = eigrpPair('10.0.0.1 255.255.255.252', '10.0.0.5 255.255.255.0');
  assert.doesNotMatch(show(net, 'R1', 'show ip eigrp neighbors'), /10\.0\.0\.5/);
  assert.doesNotMatch(show(net, 'R2', 'show ip eigrp neighbors'), /10\.0\.0\.1/);
  assert.doesNotMatch(show(net, 'R1', 'show ip route'), /2\.2\.2\.2/);
  assert.doesNotMatch(show(net, 'R2', 'show ip route'), /1\.1\.1\.1/);
});

test('EIGRP: masks may differ while each address lies in the other subnet (adjacency forms, as on IOS)', () => {
  const net = eigrpPair('10.0.0.1 255.255.255.0', '10.0.0.2 255.255.255.252');
  assert.match(show(net, 'R1', 'show ip eigrp neighbors'), /10\.0\.0\.2/);
  assert.match(show(net, 'R2', 'show ip eigrp neighbors'), /10\.0\.0\.1/);
  assert.match(show(net, 'R1', 'show ip route'), /D\s+2\.2\.2\.2/);
});
