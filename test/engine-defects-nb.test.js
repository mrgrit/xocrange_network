// Engine defects found while writing the NB textbook (content-pack/nb-routing/editorial/engine-defects.md).
// Numbers continue the NA list (D-01..D-16). Each test is the reproduction from that list, checked
// against Cisco IOS documentation, RFCs and Microsoft documentation as cited there.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createNetwork, runCommands, startSim, openTerminal } from '../src/index.js';
import { buildLab, applySolution } from '../tools/lab-kit.mjs';

const cfg = (net, d, text) => runCommands(net, d, ['enable', 'conf t', ...text.trim().split('\n').map((x) => x.trim()), 'end']);
const run = (net, d, lines) => runCommands(net, d, ['enable', ...lines]);
const has = (e, re) => e.decisions.some((d) => re.test(d));
const LABS = {};
async function lab(id) {
  if (!LABS[id]) LABS[id] = (await import(`../labs/src/${id}.mjs`)).default;
  return LABS[id];
}
const fresh = (L) => createNetwork(JSON.parse(JSON.stringify(buildLab(L).json)));
async function solved(id) {
  const L = await lab(id);
  const net = fresh(L);
  applySolution(net, L.solution);
  return net;
}

function devs(list, links = []) {
  const net = createNetwork();
  net.batch(() => {
    for (const [t, n] of list) net.addDevice(t, n);
    for (const l of links) net.connect(...l);
  });
  return net;
}

// ---- static routes ------------------------------------------------------------------
test('D-17 a next-hop-only static route does not resolve its next hop through a route of the same prefix', async () => {
  const net = await solved('nb-01b-static-routing');
  cfg(net, 'DC', `no ip route 0.0.0.0 0.0.0.0 GigabitEthernet0/1 10.255.0.1
    ip route 0.0.0.0 0.0.0.0 10.255.0.1`);
  assert.match(run(net, 'DC', ['show ip route static']), /S\*\s+0\.0\.0\.0\/0 \[1\/0\] via 10\.255\.0\.1/);
  cfg(net, 'HQ', 'interface GigabitEthernet0/1\nshutdown');
  const out = run(net, 'DC', ['show ip route static']);
  assert.match(out, /S\*\s+0\.0\.0\.0\/0 \[20\/0\] via 10\.255\.0\.5/);
  assert.doesNotMatch(out, /\[1\/0\] via 10\.255\.0\.1/);
});

test('D-20 a permanent static route stays in the table when its interface goes down', async () => {
  const net = await solved('nb-01a-route-lookup');
  cfg(net, 'R1', `ip route 10.30.20.0 255.255.255.0 Serial0/1/0 permanent
    interface Serial0/1/0
    shutdown`);
  assert.match(run(net, 'R1', ['show ip route static']), /S\s+10\.30\.20\.0\/24 is directly connected, Serial0\/1\/0/);
});

// ---- traceroute -----------------------------------------------------------------------
test('D-18 IOS traceroute: a probe lost to ARP is one "*" on the hop line, the hop is not shifted', async () => {
  const net = await solved('nb-01a-route-lookup');
  const out = run(net, 'R1', ['traceroute 10.30.100.10']);
  assert.match(out, /\n\s*1 10\.255\.0\.10 /);
  assert.match(out, /\n\s*2 10\.30\.100\.10 (\* +)*0 msec/);
  assert.doesNotMatch(out, /\*\s+\*\s+\*/);
  assert.doesNotMatch(out, /\n\s*3 /);
});

test('D-19 Windows tracert sends three echo requests per hop', async () => {
  const net = await solved('nb-01b-static-routing');
  runCommands(net, 'PC-HQ', ['ping 10.30.200.10']);
  const t = startSim(net);
  const out = runCommands(net, 'PC-HQ', ['tracert 10.30.200.10']);
  const hops = out.split('\n').filter((l) => /^\s+\d+\s{2,}/.test(l));
  assert.equal(hops.length, 3);
  const sent = t.events.filter((e) => e.at.dev === 'PC-HQ' && e.result === 'create' && /에코 요청/.test(e.info || ''));
  assert.equal(sent.length, 3 * hops.length);
});

// ---- RIP ------------------------------------------------------------------------------
test('D-21 RIP without a version (send v1, receive v1/v2) keeps the masks carried in v2 updates', async () => {
  const net = await solved('nb-02a-ripv2');
  const rip = () => run(net, 'R-B', ['show ip route rip']).split('\n').filter((l) => /^R/.test(l)).map((l) => l.split(/\s+\[/)[0]).sort();
  const before = rip();
  assert.ok(before.length > 0);
  cfg(net, 'R-B', 'router rip\nno version');
  assert.deepEqual(rip(), before);
});

test('D-22 a passive interface still receives updates and lists the sender in Routing Information Sources', async () => {
  const net = await solved('nb-02a-ripv2');
  cfg(net, 'R-B', 'router rip\npassive-interface default');
  assert.match(run(net, 'R-B', ['show ip route rip']), /via 10\.255\.0\.9/);
  assert.match(run(net, 'R-B', ['show ip protocols']), /Routing Information Sources:[\s\S]*\n\s+10\.255\.0\.9\s+120/);
});

test('D-23 no shutdown logs %LINK-3-UPDOWN (state up), shutdown %LINK-5-CHANGED (administratively down)', async () => {
  const net = await solved('nb-01b-static-routing');
  cfg(net, 'HQ', 'interface GigabitEthernet0/0\nshutdown');
  cfg(net, 'HQ', 'interface GigabitEthernet0/0\nno shutdown');
  const log = run(net, 'HQ', ['show logging']);
  assert.match(log, /%LINK-5-CHANGED: Interface GigabitEthernet0\/0, changed state to administratively down/);
  assert.match(log, /%LINK-3-UPDOWN: Interface GigabitEthernet0\/0, changed state to up/);
});

// ---- OSPF -----------------------------------------------------------------------------
test('D-24 OSPF neighbor lost to a hello/dead mismatch: Neighbor Down: Dead timer expired', async () => {
  const net = await solved('nb-03a-ospf-single-area');
  cfg(net, 'SOUTH', 'interface GigabitEthernet0/0\nip ospf hello-interval 5');
  const logs = ['NORTH', 'SOUTH'].map((d) => run(net, d, ['show logging'])).join('\n');
  assert.match(logs, /%OSPF-5-ADJCHG: Process \d+, Nbr \S+ on GigabitEthernet0\/0 from FULL to DOWN, Neighbor Down: Dead timer expired/);
  assert.doesNotMatch(logs, /FULL to DOWN, Neighbor Down: Interface down or detached/);
  // an interface that really goes down keeps the other reason
  cfg(net, 'SOUTH', 'interface GigabitEthernet0/0\nno ip ospf hello-interval 5');
  cfg(net, 'SOUTH', 'interface GigabitEthernet0/0\nshutdown');
  assert.match(run(net, 'SOUTH', ['show logging']), /Neighbor Down: Interface down or detached/);
});

function ospfPair({ serial = false } = {}) {
  const [a, b] = serial ? ['Serial0/1/0', 'Serial0/1/0'] : ['GigabitEthernet0/0', 'GigabitEthernet0/0'];
  const net = devs([['router', 'R1'], ['router', 'R2']], [serial ? ['R1', a, 'R2', b, { dce: 'a' }] : ['R1', a, 'R2', b]]);
  for (const [r, n] of [['R1', 1], ['R2', 2]]) {
    cfg(net, r, `interface ${a}
      ip address 10.0.12.${n} 255.255.255.252
      no shutdown
      interface Loopback0
      ip address ${n}.${n}.${n}.${n} 255.255.255.255
      router ospf 1
      network 0.0.0.0 255.255.255.255 area 0`);
  }
  return net;
}

test('D-25 router LSA link count counts link entries (a point-to-point serial link is two)', () => {
  const net = ospfPair({ serial: true });
  // R1: point-to-point to R2 + stub for the serial subnet + stub for Loopback0 = 3
  assert.match(run(net, 'R1', ['show ip ospf database']), /\n1\.1\.1\.1\s+1\.1\.1\.1\s+\d+\s+0x8\w+ 0x\w+ 3\n/);
});

test('D-26 OSPF network type mismatch (point-to-point vs broadcast): adjacency but no SPF routes', () => {
  const net = ospfPair();
  assert.match(run(net, 'R1', ['show ip route ospf']), /2\.2\.2\.2/);
  cfg(net, 'R1', 'interface GigabitEthernet0/0\nip ospf network point-to-point');
  assert.doesNotMatch(run(net, 'R1', ['show ip route ospf']), /2\.2\.2\.2/);
  assert.doesNotMatch(run(net, 'R2', ['show ip route ospf']), /1\.1\.1\.1/);
});

// ---- DHCP -----------------------------------------------------------------------------
test('D-27 an L3 switch in the flood that does not relay the DISCOVER is a drop event (kind not blank)', async () => {
  const net = await solved('nb-04b-dhcp-relay');
  const t = startSim(net);
  runCommands(net, 'PC-30', ['ipconfig /renew']);
  assert.ok(t.events.length > 0);
  for (const e of t.events) assert.ok(e.result, `event ${e.seq} at ${e.at.dev} has no result`);
  assert.ok(t.events.some((e) => e.at.dev === 'HQ-D2' && e.result === 'drop' && has(e, /DHCP 서버가 아님/)));
});

test('D-28 a server without a pool for the giaddr does not answer: the relay forwards, no reply is relayed back', async () => {
  const net = await solved('nb-04a-dhcp');
  applySolution(net, { servers: { SRV: { dhcp: [{ name: 'FLOOR2', gateway: '10.20.20.1', dns: '10.20.100.5', start: '10.20.30.100', mask: '255.255.255.0', max: 50 }] } } });
  const t = startSim(net);
  runCommands(net, 'PC-B1', ['ipconfig /release', 'ipconfig /renew']);
  assert.ok(t.events.some((e) => e.at.dev === 'GW' && e.result === 'forward' && has(e, /ip helper-address 10\.20\.100\.5 → 서버로 유니캐스트 중계/)));
  assert.ok(!t.events.some((e) => e.last?.dev === 'SRV'), 'the server sends nothing back');
  assert.ok(t.events.some((e) => e.at.dev === 'PC-B1' && e.info === 'DHCP 응답 없음'));
});

test('D-29 D-30 show ip dhcp pool <name>, binding <address>, conflict, server statistics', async () => {
  const net = await solved('nb-04b-dhcp-relay');
  for (const pc of ['PC-30', 'PC-40']) runCommands(net, pc, ['ipconfig /renew']);
  const all = run(net, 'HQ-R1', ['show ip dhcp pool']);
  const pools = [...all.matchAll(/^Pool (\S+) :/gm)].map((m) => m[1]);
  assert.ok(pools.length > 1);
  const one = run(net, 'HQ-R1', [`show ip dhcp pool ${pools[0]}`]);
  assert.deepEqual([...one.matchAll(/^Pool (\S+) :/gm)].map((m) => m[1]), [pools[0]]);
  const bind = run(net, 'HQ-R1', ['show ip dhcp binding']);
  const addrs = [...bind.matchAll(/^(\d+\.\d+\.\d+\.\d+)\s/gm)].map((m) => m[1]);
  assert.ok(addrs.length >= 2);
  const num = (a) => a.split('.').reduce((x, y) => x * 256 + Number(y), 0);
  assert.deepEqual(addrs, [...addrs].sort((x, y) => num(x) - num(y)), 'binding table in address order');
  const only = run(net, 'HQ-R1', [`show ip dhcp binding ${addrs[0]}`]);
  assert.match(only, new RegExp(`^${addrs[0].replace(/\./g, '\\.')}\\s`, 'm'));
  assert.doesNotMatch(only, new RegExp(addrs[1].replace(/\./g, '\\.')));
  assert.match(run(net, 'HQ-R1', ['show ip dhcp conflict']), /IP address\s+Detection method/);
  const st = run(net, 'HQ-R1', ['show ip dhcp server statistics']);
  assert.doesNotMatch(st, /Invalid input/);
  assert.match(st, /DHCPDISCOVER\s+[1-9]/);
  assert.match(st, /DHCPACK\s+[1-9]/);
  const term = openTerminal(net, 'HQ-R1');
  term.start();
  term.input('enable');
  const h = term.help('show ip dhcp ');
  for (const k of ['binding', 'conflict', 'pool', 'server']) assert.match(h, new RegExp(`^ {2}${k} +\\S`, 'm'));
});

test('D-31 ipconfig /release sends DHCPRELEASE: the server removes the binding', async () => {
  const net = await solved('nb-04b-dhcp-relay');
  const got = runCommands(net, 'PC-30', ['ipconfig /renew']).match(/IPv4 Address\.+: (\S+)/)[1];
  assert.match(run(net, 'HQ-R1', ['show ip dhcp binding']), new RegExp(got.replace(/\./g, '\\.')));
  runCommands(net, 'PC-30', ['ipconfig /release']);
  assert.doesNotMatch(run(net, 'HQ-R1', ['show ip dhcp binding']), new RegExp(`^${got.replace(/\./g, '\\.')}\\s`, 'm'));
  assert.match(run(net, 'HQ-R1', ['show ip dhcp server statistics']), /DHCPRELEASE\s+1/);
});

// ---- ICMP, NAT ------------------------------------------------------------------------
test('D-32 a routing loop ends when the TTL runs out: ICMP time exceeded back to the sender', () => {
  const net = devs([['router', 'R1'], ['router', 'R2'], ['pc', 'PC1']], [['PC1', 'Fa0', 'R1', 'Gi0/0'], ['R1', 'Gi0/1', 'R2', 'Gi0/1']]);
  cfg(net, 'R1', `interface g0/0
    ip address 10.1.0.1 255.255.255.0
    no shutdown
    interface g0/1
    ip address 10.0.0.1 255.255.255.252
    no shutdown
    ip route 0.0.0.0 0.0.0.0 10.0.0.2`);
  cfg(net, 'R2', `interface g0/1
    ip address 10.0.0.2 255.255.255.252
    no shutdown
    ip route 0.0.0.0 0.0.0.0 10.0.0.1`);
  Object.assign(net.devices.get('PC1').host, { ipMode: 'static', ip: 0x0a010014, prefix: 24, gateway: 0x0a010001 });
  net.changed();
  runCommands(net, 'PC1', ['ping 10.0.0.2']);
  const t = startSim(net);
  const out = runCommands(net, 'PC1', ['ping -n 1 8.8.8.8']);
  assert.match(out, /Reply from 10\.0\.0\.\d: TTL expired in transit\./);
  assert.ok(t.events.some((e) => has(e, /TTL이 0이 됨/)));
  assert.ok(t.events.some((e) => e.at.dev === 'PC1' && /시간 초과/.test(e.info || '')));
});

test('D-33 D-34 one ping run uses one ICMP identifier (one NAT entry); show ip nat statistics has the IOS lines', async () => {
  const net = await solved('nb-05a-nat');
  runCommands(net, 'PC1', ['ping 198.51.100.10']);
  const tr = run(net, 'BORDER', ['show ip nat translations']);
  assert.equal(tr.split('\n').filter((l) => /^icmp .*10\.20\.10\.11:/.test(l)).length, 1);
  const st = run(net, 'BORDER', ['show ip nat statistics']);
  assert.match(st, /^Total active translations: \d+ \(\d+ static, \d+ dynamic; \d+ extended\)$/m);
  assert.match(st, /^Outside interfaces:\n  \S+/m);
  assert.match(st, /^Inside interfaces:\n  \S+/m);
  assert.match(st, /^Hits: [1-9]\d*  Misses: \d+$/m);
  assert.match(st, /^Dynamic mappings:$/m);
});

test('D-35 ICMP unreachable is recorded in simulation and translated back through PAT to the inside host', async () => {
  // nb-01a start state: R3 has no route back to 10.20.10.0/24
  const a = fresh(await lab('nb-01a-route-lookup'));
  runCommands(a, 'PC-R1', ['ping 10.30.4.10']);
  const t = startSim(a);
  runCommands(a, 'PC-R1', ['ping -n 1 10.30.4.10']);
  assert.ok(t.events.some((e) => e.at.dev === 'R3' && e.result === 'create' && /목적지 도달 불가/.test(e.info || '')));
  assert.ok(t.events.some((e) => e.at.dev === 'PC-R3' && /목적지 도달 불가/.test(e.info || '')));
  const b = await solved('nb-08b-branch-gre');
  cfg(b, 'HQ-R1', 'router ospf 1\nnetwork 203.0.113.0 0.0.0.3 area 0');
  const t2 = startSim(b);
  assert.match(runCommands(b, 'PC-BS1', ['ping -n 1 10.20.10.11']), /Destination host unreachable/);
  const last = t2.events[t2.events.length - 1];
  assert.equal(last.at.dev, 'PC-BS1');
  assert.match(last.info, /목적지 도달 불가 .* → 10\.30\.10\.21/);
});

// ---- ACL ------------------------------------------------------------------------------
test('D-36 ACL entries written with 0.0.0.0 255.255.255.255 / a 0.0.0.0 wildcard show as any / host', () => {
  const net = devs([['router', 'R1']]);
  cfg(net, 'R1', `access-list 5 permit 0.0.0.0 255.255.255.255
    access-list 105 permit ip 10.20.10.70 0.0.0.0 0.0.0.0 255.255.255.255`);
  const out = run(net, 'R1', ['show access-lists']);
  assert.match(out, /10 permit any/);
  assert.match(out, /10 permit ip host 10\.20\.10\.70 any/);
  assert.doesNotMatch(out, /wildcard bits 255\.255\.255\.255/);
});

test('D-37 D-38 named ACL: a used sequence number is refused; ip access-list resequence renumbers', () => {
  const net = devs([['router', 'R1']]);
  const out = cfg(net, 'R1', `ip access-list extended WEB
    10 permit tcp any any eq 80
    20 permit tcp any any eq 443
    10 deny ip any any`);
  assert.match(out, /% Duplicate sequence number/);
  let sh = run(net, 'R1', ['show access-lists WEB']);
  assert.match(sh, /10 permit tcp any any eq www/);
  assert.doesNotMatch(sh, /deny ip any any/);
  assert.doesNotMatch(cfg(net, 'R1', 'ip access-list resequence WEB 100 5'), /Invalid input/);
  sh = run(net, 'R1', ['show access-lists WEB']);
  assert.match(sh, /100 permit tcp any any eq www/);
  assert.match(sh, /105 permit tcp any any eq 443/);
  assert.match(cfg(net, 'R1', 'ip access-list resequence NONE 10 10'), /%Access list NONE does not exist/);
});

test('D-39 a packet dropped by an inbound ACL on an SVI names the list, the line and the SVI', async () => {
  const net = await solved('nb-06c-guest-acl');
  runCommands(net, 'PC-40', ['ipconfig /renew']);
  const t = startSim(net);
  runCommands(net, 'PC-40', ['ping -n 1 10.20.10.11']);
  assert.ok(t.events.some((e) => e.result === 'drop' && has(e, /입력 ACL GUEST-IN \d+번 줄 "deny .*"에 걸려 버림 \(Vl40\)/)));
});

// ---- HSRP -----------------------------------------------------------------------------
function hsrp(v2 = [true, true]) {
  const net = devs([['router', 'GA'], ['router', 'GB'], ['switch', 'SW']], [['GA', 'Gi0/0', 'SW', 'Fa0/1'], ['GB', 'Gi0/0', 'SW', 'Fa0/2']]);
  for (const [r, n, pri] of [['GA', 2, 110], ['GB', 3, 100]]) {
    cfg(net, r, `interface g0/0
      ip address 10.20.10.${n} 255.255.255.0
      ${v2[n - 2] ? 'standby version 2' : ''}
      standby 10 ip 10.20.10.1
      standby 10 priority ${pri}
      standby 10 preempt
      no shutdown`);
  }
  return net;
}

test('D-40 HSRP state changes are logged as %HSRP-5-STATECHANGE', () => {
  const net = hsrp();
  assert.match(run(net, 'GA', ['show logging']), /%HSRP-5-STATECHANGE: GigabitEthernet0\/0 Grp 10 state Standby -> Active/);
  cfg(net, 'GA', 'interface g0/0\nshutdown');
  assert.match(run(net, 'GB', ['show logging']), /%HSRP-5-STATECHANGE: GigabitEthernet0\/0 Grp 10 state Standby -> Active/);
  assert.match(run(net, 'GA', ['show logging']), /%HSRP-5-STATECHANGE: GigabitEthernet0\/0 Grp 10 state Active -> Init/);
});

test('D-41 HSRP version 1 and version 2 routers do not form one group', () => {
  const net = hsrp([true, false]);
  for (const r of ['GA', 'GB']) assert.match(run(net, r, ['show standby brief']), /Gi0\/0\s+10\s+\d+\s+P?\s*Active/);
});

test('D-42 show standby: Hello time from standby timers, Group name, Local virtual MAC', () => {
  const net = hsrp([false, false]);
  cfg(net, 'GA', 'interface g0/0\nstandby 10 timers 1 4\nstandby 10 name CORE-GW');
  const out = run(net, 'GA', ['show standby']);
  assert.match(out, /Local virtual MAC address is 0000\.0c07\.ac0a \(v1 default\)/);
  assert.match(out, /Hello time 1 sec, hold time 4 sec/);
  assert.match(out, /Group name is "CORE-GW" \(cfgd\)/);
  assert.match(run(net, 'GB', ['show standby']), /Group name is "hsrp-Gi0\/0-10" \(default\)/);
  assert.match(run(net, 'GA', ['show running-config']), / standby 10 timers 1 4\n[\s\S]* standby 10 name CORE-GW/);
});

// ---- GRE ------------------------------------------------------------------------------
test('D-43 a GRE tunnel is up/down without a route to its destination, and RECURDOWN on recursive routing', async () => {
  const a = await solved('nb-08a-ppp-chap-gre');
  assert.match(run(a, 'HQ', ['show ip interface brief']), /Tunnel0\s+\S+\s+YES \S+\s+up\s+up/);
  cfg(a, 'HQ', 'no ip route 0.0.0.0 0.0.0.0 203.0.113.1');
  assert.match(run(a, 'HQ', ['show ip interface brief']), /Tunnel0\s+\S+\s+YES \S+\s+up\s+down/);
  const b = await solved('nb-08b-branch-gre');
  cfg(b, 'HQ-R1', 'router ospf 1\nnetwork 203.0.113.0 0.0.0.3 area 0');
  const logs = [...b.devices.values()].filter((d) => !d.isHost).map((d) => run(b, d.id, ['show logging'])).join('\n');
  assert.match(logs, /%TUN-5-RECURDOWN: Tunnel0 temporarily disabled due to recursive routing/);
});

// ---- switching ------------------------------------------------------------------------
test('D-44 show mac address-table interface / vlan filter the table', async () => {
  const net = await solved('nb-09a-voip-cucme');
  for (const pc of ['PC1', 'PC2']) runCommands(net, pc, ['ipconfig /renew']);
  const all = run(net, 'SW1', ['show mac address-table']).split('\n').filter((l) => /^\s*\d+\s+\w{4}\.\w{4}\.\w{4}/.test(l));
  assert.ok(all.length > 2);
  const port = all[0].trim().split(/\s+/).pop();
  const byPort = run(net, 'SW1', [`show mac address-table interface ${port}`]).split('\n').filter((l) => /^\s*\d+\s+\w{4}\.\w{4}\.\w{4}/.test(l));
  assert.ok(byPort.length > 0 && byPort.length < all.length);
  for (const l of byPort) assert.equal(l.trim().split(/\s+/).pop(), port);
  const vlan = all[0].trim().split(/\s+/)[0];
  const byVlan = run(net, 'SW1', [`show mac address-table vlan ${vlan}`]).split('\n').filter((l) => /^\s*\d+\s+\w{4}\.\w{4}\.\w{4}/.test(l));
  for (const l of byVlan) assert.equal(l.trim().split(/\s+/)[0], vlan);
  assert.match(run(net, 'SW1', ['show mac address-table interface Foo9']), /Invalid input/);
});

test('D-45 show spanning-tree summary (NA B-06, summary part)', () => {
  const net = devs([['switch', 'S1'], ['switch', 'S2']], [['S1', 'Gi0/1', 'S2', 'Gi0/1']]);
  const out = run(net, 'S1', ['show spanning-tree summary']);
  assert.doesNotMatch(out, /Invalid input/);
  assert.match(out, /^Switch is in pvst mode/m);
  assert.match(out, /^Root bridge for: /m);
  assert.match(out, /^VLAN0001\s+\d+\s+\d+\s+\d+\s+\d+\s+\d+$/m);
});
