// Routing convergence order. Two-point mutual redistribution (OSPF <-> EIGRP) has more than one
// stable state: the border router that learns an EIGRP external first redistributes it into
// OSPF, and the other border router then prefers that O E2 (AD 110) over its own D EX (AD 170).
// Real routers process updates one after the other and settle in one of those states; the
// engine reproduces that deterministically (routers in hostname order) instead of flipping
// both border routers together forever.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createNetwork, runCommands } from '../src/index.js';
import { converge } from '../src/engine/l3.js';

const cfg = (net, d, text) => runCommands(net, d, ['conf t', ...text.trim().split('\n').map((x) => x.trim()).filter(Boolean), 'end']);
const show = (net, d, c) => runCommands(net, d, [c]);
const knownVia = (net, d, p) => show(net, d, `show ip route ${p}`).match(/Known via "([^"]+)", distance (\d+)/)?.slice(1).join(' ') ?? null;

// HQ (OSPF area 0) — B1, B2 (OSPF + EIGRP 50, mutual redistribution) — AQ (EIGRP 50).
// AQ redistributes its Lo1 172.16.50.0/24 (not in EIGRP), so the borders see it as D EX.
function twoPoint({ tags = true, names = {} } = {}) {
  const net = createNetwork();
  for (const n of ['HQ', 'B1', 'B2', 'AQ']) net.addDevice('router', n);
  net.connect('HQ', 'Gi0/0', 'B1', 'Gi0/0');
  net.connect('HQ', 'Gi0/1', 'B2', 'Gi0/0');
  net.connect('B1', 'Gi0/1', 'AQ', 'Gi0/0');
  net.connect('B2', 'Gi0/1', 'AQ', 'Gi0/1');
  cfg(net, 'HQ', `interface g0/0
    ip address 10.0.1.1 255.255.255.252
    no shut
    interface g0/1
    ip address 10.0.2.1 255.255.255.252
    no shut
    interface lo0
    ip address 10.20.0.1 255.255.255.0
    ip ospf network point-to-point
    router ospf 1
    router-id 1.1.1.1
    network 10.0.0.0 0.0.255.255 area 0
    network 10.20.0.0 0.0.255.255 area 0`);
  const rm = tags ? ' route-map O2E' : '';
  const rm2 = tags ? ' route-map E2O' : '';
  for (const [b, n] of [['B1', 1], ['B2', 2]]) {
    cfg(net, b, `${names[b] ? `hostname ${names[b]}` : ''}
      interface g0/0
      ip address 10.0.${n}.2 255.255.255.252
      no shut
      interface g0/1
      ip address 10.0.${n + 2}.2 255.255.255.252
      no shut
      route-map O2E deny 10
      match tag 90
      route-map O2E permit 20
      set tag 110
      route-map E2O deny 10
      match tag 110
      route-map E2O permit 20
      set tag 90
      router ospf 1
      router-id ${n + 1}.${n + 1}.${n + 1}.${n + 1}
      network 10.0.${n}.0 0.0.0.3 area 0
      redistribute eigrp 50 subnets${rm2}
      router eigrp 50
      network 10.0.${n + 2}.0 0.0.0.3
      no auto-summary
      redistribute ospf 1 metric 10000 100 255 1 1500${rm}`);
  }
  cfg(net, 'AQ', `interface g0/0
    ip address 10.0.3.1 255.255.255.252
    no shut
    interface g0/1
    ip address 10.0.4.1 255.255.255.252
    no shut
    interface lo1
    ip address 172.16.50.1 255.255.255.0
    router eigrp 50
    network 10.0.3.0 0.0.0.3
    network 10.0.4.0 0.0.0.3
    no auto-summary
    redistribute connected`);
  return net;
}

test('two-point redistribution settles: the first border router keeps D EX, the other takes O E2 through the OSPF side', () => {
  const net = twoPoint();
  assert.equal(net.rt.l3conv.converged, true);
  assert.deepEqual(net.rt.l3conv.flapping, []);
  assert.equal(knownVia(net, 'B1', '172.16.50.0'), 'eigrp 50 170');
  assert.equal(knownVia(net, 'B2', '172.16.50.0'), 'ospf 1 110');
  assert.match(show(net, 'B2', 'show ip route 172.16.50.0'), /\* 10\.0\.2\.1, via GigabitEthernet0\/0/);
  // suboptimal path: B2 -> HQ -> B1 -> AQ instead of straight to AQ
  const tr = show(net, 'B2', 'traceroute 172.16.50.1');
  // a probe dropped while a router resolves ARP shows "*" (IOS "encapsulation failed", Cisco 12778)
  assert.match(tr, /\n\s*1 10\.0\.2\.1 [^\n]*\n\s*2 10\.0\.1\.2 [\s\S]*172\.16\.50\.1 (\* +)*\d+ msec/);
  // HQ learns one E2, from B1 only (B2 no longer has an EIGRP route to redistribute)
  assert.match(show(net, 'HQ', 'show ip route 172.16.50.0'), /\* 10\.0\.1\.2, via GigabitEthernet0\/0/);
  assert.doesNotMatch(show(net, 'HQ', 'show ip route 172.16.50.0'), /10\.0\.2\.2/);
  // the same state after save and reload
  const again = createNetwork(net.toJSON());
  assert.equal(knownVia(again, 'B1', '172.16.50.0'), 'eigrp 50 170');
  assert.equal(knownVia(again, 'B2', '172.16.50.0'), 'ospf 1 110');
});

test('two-point redistribution: which border router wins follows the update order (hostname)', () => {
  const net = twoPoint({ names: { B2: 'A-B2' } });
  assert.equal(net.rt.l3conv.converged, true);
  assert.equal(knownVia(net, 'B2', '172.16.50.0'), 'eigrp 50 170');
  assert.equal(knownVia(net, 'B1', '172.16.50.0'), 'ospf 1 110');
});

test('two-point redistribution without tags settles the same way (the origin AQ keeps its own route)', () => {
  const net = twoPoint({ tags: false });
  assert.equal(net.rt.l3conv.converged, true);
  assert.equal(knownVia(net, 'B1', '172.16.50.0'), 'eigrp 50 170');
  assert.equal(knownVia(net, 'B2', '172.16.50.0'), 'ospf 1 110');
  assert.equal(knownVia(net, 'AQ', '172.16.50.0'), 'connected 0');
});

test('distance ospf external 171 on both border routers: both keep D EX and go straight to AQ', () => {
  const net = twoPoint();
  for (const b of ['B1', 'B2']) cfg(net, b, 'router ospf 1\ndistance ospf external 171');
  assert.equal(net.rt.l3conv.converged, true);
  assert.equal(knownVia(net, 'B1', '172.16.50.0'), 'eigrp 50 170');
  assert.equal(knownVia(net, 'B2', '172.16.50.0'), 'eigrp 50 170');
  assert.match(show(net, 'B2', 'traceroute 172.16.50.1'), /\n\s*1 172\.16\.50\.1 (\* +)*\d+ msec/); // AQ is the next hop
  // both redistribute now: HQ has the E2 from both borders, OSPF internal AD stays 110
  assert.match(show(net, 'HQ', 'show ip ospf database external'), /2\.2\.2\.2[\s\S]*3\.3\.3\.3|3\.3\.3\.3[\s\S]*2\.2\.2\.2/);
  assert.equal(knownVia(net, 'B2', '10.20.0.0'), 'ospf 1 110');
  // only one border fixed: the other one (whichever learns later) still prefers O E2
  const half = twoPoint();
  cfg(half, 'B2', 'router ospf 1\ndistance ospf external 171');
  assert.equal(knownVia(half, 'B1', '172.16.50.0'), 'ospf 1 110');
  assert.equal(knownVia(half, 'B2', '172.16.50.0'), 'eigrp 50 170');
});

test('a network without feedback converges in synchronous passes (unchanged result)', () => {
  const net = twoPoint({ tags: true });
  for (const b of ['B1', 'B2']) cfg(net, b, 'router ospf 1\nno redistribute eigrp 50 subnets route-map E2O');
  assert.equal(net.rt.l3conv.mode, 'sync');
  assert.equal(net.rt.l3conv.converged, true);
  assert.equal(knownVia(net, 'HQ', '172.16.50.0'), null);
  assert.equal(knownVia(net, 'AQ', '10.20.0.0'), 'eigrp 50 170');
});

// ---- converge() with synthetic passes
const devs = (names) => names.map(([id, hostname]) => ({ id, hostname }));
const ribs = (o) => new Map(Object.entries(o).map(([k, v]) => [k, new Map([['', v]])]));
const val = (m, id) => m.get(id).get('')[0];

test('converge(): two routers that each redistribute only while the other does not -> one wins, by hostname', () => {
  // "own" = keeps its own route and redistributes it; "other" = prefers the other's redistribution
  const step = (cur) => {
    const next = new Map();
    for (const [me, peer] of [['a', 'b'], ['b', 'a']]) next.set(me, new Map([['', [val(cur, peer) === 'own' ? 'other' : 'own']]]));
    return { next, results: {} };
  };
  const r = converge(devs([['a', 'R1'], ['b', 'R2']]), ribs({ a: ['none'], b: ['none'] }), step);
  assert.equal(r.mode, 'sequential');
  assert.equal(r.converged, true);
  assert.equal(val(r.ribs, 'a'), 'own');
  assert.equal(val(r.ribs, 'b'), 'other');
  const r2 = converge(devs([['a', 'R9'], ['b', 'R2']]), ribs({ a: ['none'], b: ['none'] }), step);
  assert.equal(val(r2.ribs, 'b'), 'own');
  assert.equal(val(r2.ribs, 'a'), 'other');
});

test('converge(): a router that flips itself every update is reported as flapping, in bounded time', () => {
  const step = (cur) => ({ next: new Map([['x', new Map([['', [val(cur, 'x') === 1 ? 2 : 1]]])], ['y', cur.get('y')]]), results: {} });
  const r = converge(devs([['x', 'X'], ['y', 'Y']]), ribs({ x: [1], y: [0] }), step);
  assert.equal(r.converged, false);
  assert.equal(r.mode, 'flapping');
  assert.deepEqual(r.flapping, ['x']);
  assert.ok(r.passes < 20, `passes ${r.passes}`);
  // no stable state: the snapshot is the state after six synchronous passes (1 2 1 2 1 2 1)
  assert.equal(val(r.ribs, 'x'), 1);
  const r3 = converge(devs([['x', 'X'], ['y', 'Y']]), ribs({ x: [2], y: [0] }), step);
  assert.equal(val(r3.ribs, 'x'), 2);
});

test('converge(): a monotone network stays synchronous and stops at the fixed point', () => {
  // y learns from x one pass later
  const step = (cur) => ({ next: ribs({ x: [5], y: [val(cur, 'x')] }), results: { tag: 'last' } });
  const r = converge(devs([['x', 'X'], ['y', 'Y']]), ribs({ x: [0], y: [0] }), step);
  assert.equal(r.mode, 'sync');
  assert.equal(r.converged, true);
  assert.equal(val(r.ribs, 'y'), 5);
  assert.equal(r.passes, 3);
  assert.equal(r.results.tag, 'last');
});
