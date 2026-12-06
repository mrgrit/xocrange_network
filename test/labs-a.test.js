// [labs-a] Content-pack checks for labs na-04c … ng-03d (docs/labs-research.md §5):
//  (a) an independent solution written from the task text only (different commands and order
//      from the reference answer) must score 100% and survive save/load;
//  (b) wrong answers that leave out one key setting must fail exactly the checks tied to it.
// Plus regression tests for the simulator fixes made while building these labs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createNetwork, runCommands, pingIp } from '../src/index.js';
import { grade } from '../src/grader/index.js';
import { buildLab, configure, setHost } from '../tools/lab-kit.mjs';
import { loadLabs } from '../tools/build-labs.mjs';

const LABS = Object.fromEntries((await loadLabs()).map((l) => [l.id, l]));

// steps: ['DEV', 'config lines'] | ['DEV', ['exec', 'commands']] | { host: 'PC', o: {...} }
function play(net, steps) {
  for (const st of steps) {
    if (st.host) setHost(net, st.host, st.o);
    else if (Array.isArray(st[1])) runCommands(net, st[0], st[1]);
    else configure(net, st[0], st[1]);
  }
}

function solve(id, steps) {
  const { json } = buildLab(LABS[id]);
  const net = createNetwork(JSON.parse(JSON.stringify(json)));
  play(net, steps);
  return net;
}

const failed = (net, id) => grade(net, LABS[id].checks).results.filter((r) => !r.ok).map((r) => r.id).sort();

// copy of steps with a text substitution in the config steps of one device
function edit(steps, dev, from, to) {
  let hit = false;
  const out = steps.map((st) => {
    if (st.host || st[0] !== dev || Array.isArray(st[1]) || !st[1].includes(from)) return st;
    hit = true;
    return [st[0], st[1].replace(from, to)];
  });
  if (!hit) throw new Error(`edit: "${from}" not found for ${dev}`);
  return out;
}
const drop = (steps, dev, text) => edit(steps, dev, text, '');
const without = (steps, pred) => steps.filter((st) => !pred(st));

function checkLab(id, alt, broken) {
  test(`${id}: independent solution scores 100% and survives reload`, () => {
    const net = solve(id, alt);
    assert.deepEqual(failed(net, id), [], 'independent solution');
    const net2 = createNetwork(net.toJSON());
    assert.deepEqual(failed(net2, id), [], 'after reload');
  });
  for (const b of broken) {
    test(`${id}: wrong answer "${b.name}" fails only ${b.fails.join(', ')}`, () => {
      assert.deepEqual(failed(solve(id, b.steps), id), [...b.fails].sort());
    });
  }
}

// ---------------------------------------------------------------- na-04c VTP
{
  const alt = [
    ['SW-TEST', `vtp domain NURI-HQ
      vtp mode transparent
      vtp password vtpKey26
      vlan 900
      name TESTBED
      vlan 99
      name MGMT
      vlan 20
      name DEV
      vlan 10
      name SALES
      interface FastEthernet0/10
      switchport mode access
      switchport access vlan 900`],
    ['SW-CORE', `vtp domain NURI-HQ
      vtp password vtpKey26
      vlan 99
      name MGMT
      vlan 20
      name DEV
      vlan 10
      name SALES`],
    ['SW-ACC2', `vtp password vtpKey26
      vtp domain NURI-HQ`],
    ['SW-ACC1', `vtp password vtpKey26
      vtp domain NURI-HQ`],
    // reset the revision by renaming the domain away and back, then client
    ['SW-NEW', `vtp domain TEMP-RESET
      vtp domain NURI-HQ
      vtp mode client`],
    ['SW-ACC2', `interface GigabitEthernet0/2
      no shutdown`],
    ['SW-NEW', `interface FastEthernet0/1
      switchport access vlan 10`],
  ];
  const id = 'na-04c-vtp';
  checkLab(id, alt, [
    // the VTP bomb: client mode alone keeps revision 22, which overwrites the whole domain
    { name: 'SW-NEW set to client without resetting the revision', steps: edit(alt, 'SW-NEW', 'vtp domain TEMP-RESET\n      vtp domain NURI-HQ\n      vtp mode client', 'vtp mode client'), fails: ['core-kept', 'no-old', 'acc1-learned', 'acc2-learned', 'acc2-mgmt', 'new-learned', 'ping-10', 'ping-20', 'ping-new'] },
    { name: 'SW-ACC1 without the VTP password', steps: edit(alt, 'SW-ACC1', 'vtp password vtpKey26\n      vtp domain NURI-HQ', 'vtp domain NURI-HQ'), fails: ['acc1-learned', 'ping-10', 'ping-20', 'ping-new'] },
    { name: 'VLAN 10 missing on the transparent switch', steps: drop(alt, 'SW-TEST', '\n      vlan 10\n      name SALES'), fails: ['ping-10', 'ping-new'] },
    { name: 'SW-TEST left in server mode', steps: drop(alt, 'SW-TEST', '\n      vtp mode transparent'), fails: ['test-transparent', 'no-900'] },
    { name: 'SW-CORE VLANs created before the domain (revision back to 0)', steps: [['SW-CORE', 'vlan 10\nname SALES\nvlan 20\nname DEV\nvlan 99\nname MGMT\nvtp domain NURI-HQ\nvtp password vtpKey26'], ...alt.filter((s) => s[0] !== 'SW-CORE')], fails: ['acc1-learned', 'acc2-learned', 'acc2-mgmt', 'new-learned', 'ping-10', 'ping-20', 'ping-new'] },
  ]);
}

// ---------------------------------------------------------------- nb-08a PPP CHAP + GRE (OSPF over the tunnel)
{
  const alt = [
    ['BR', `interface Tunnel0
      ip address 10.255.0.2 255.255.255.252
      tunnel source 203.0.113.6
      tunnel destination 203.0.113.2
      tunnel mode gre ip
      exit
      ip route 0.0.0.0 0.0.0.0 203.0.113.5
      router ospf 10
      network 10.255.0.0 0.0.0.3 area 0
      network 10.30.10.0 0.0.0.255 area 0
      passive-interface GigabitEthernet0/1`],
    ['HQ', `interface Serial0/1/0
      encapsulation ppp
      ppp authentication chap
      exit
      username ISP password chapLink7
      ip route 0.0.0.0 0.0.0.0 203.0.113.1
      interface Tunnel0
      ip address 10.255.0.1 255.255.255.252
      tunnel source 203.0.113.2
      tunnel destination 203.0.113.6
      router ospf 10
      network 10.20.10.0 0.0.0.255 area 0
      network 10.255.0.0 0.0.0.3 area 0`],
  ];
  const id = 'nb-08a-ppp-chap-gre';
  checkLab(id, alt, [
    { name: 'one-way CHAP (HQ does not authenticate ISP)', steps: drop(alt, 'HQ', '\n      ppp authentication chap'), fails: ['chap-2way'] },
    { name: 'username with secret (CHAP cannot answer)', steps: edit(alt, 'HQ', 'username ISP password chapLink7', 'username ISP secret chapLink7'), fails: ['serial-up', 'hq-default', 'hq-tunnel', 'tunnel-ping', 'hq-route', 'br-route', 'pc-pc', 'pc-pc2'] }, // no route to the tunnel destination: Tunnel0 up/down (Cisco 118361)
    { name: 'BR without a default route', steps: drop(alt, 'BR', '\n      ip route 0.0.0.0 0.0.0.0 203.0.113.5'), fails: ['br-default', 'br-tunnel', 'tunnel-ping', 'hq-route', 'br-route', 'pc-pc', 'pc-pc2'] }, // Tunnel0 up/down without a route (Cisco 118361)
    { name: 'tunnel destination wrong on BR', steps: edit(alt, 'BR', 'tunnel destination 203.0.113.2', 'tunnel destination 203.0.113.1'), fails: ['tunnel-ping', 'hq-route', 'br-route', 'pc-pc', 'pc-pc2'] },
  ]);
}

// ---------------------------------------------------------------- na-03b VLSM (a second valid design)
{
  // LAN-B 10.20.200.0/25, LAN-C .128/26, LAN-D .192/27, LAN-E .224/28, WAN-1 .240/30, WAN-2 .252/30, LAN-A 10.20.201.0/24
  const alt = [
    ['R-WEST', `interface Serial0/1/0
      ip address 10.20.200.254 255.255.255.252
      no shutdown
      interface GigabitEthernet0/0
      ip address 10.20.200.225 255.255.255.240
      no shutdown
      router ospf 1
      network 10.20.200.224 0.0.0.15 area 0
      network 10.20.200.252 0.0.0.3 area 0`],
    ['R-EAST', `interface GigabitEthernet0/1
      ip address 10.20.200.193 255.255.255.224
      no shutdown
      interface GigabitEthernet0/0
      ip address 10.20.200.129 255.255.255.192
      no shutdown
      interface Serial0/1/0
      ip address 10.20.200.242 255.255.255.252
      no shutdown
      router ospf 1
      network 10.20.200.128 0.0.0.63 area 0
      network 10.20.200.192 0.0.0.31 area 0
      network 10.20.200.240 0.0.0.3 area 0`],
    ['R-MAIN', `interface GigabitEthernet0/1
      ip address 10.20.200.1 255.255.255.128
      no shutdown
      interface GigabitEthernet0/0
      ip address 10.20.201.1 255.255.255.0
      no shutdown
      interface Serial0/1/0
      ip address 10.20.200.241 255.255.255.252
      no shutdown
      interface Serial0/1/1
      ip address 10.20.200.253 255.255.255.252
      no shutdown
      router ospf 1
      network 10.20.200.0 0.0.0.127 area 0
      network 10.20.201.0 0.0.0.255 area 0
      network 10.20.200.240 0.0.0.3 area 0
      network 10.20.200.252 0.0.0.3 area 0`],
    { host: 'PC-A', o: { ip: '10.20.201.100/24', gw: '10.20.201.1' } },
    { host: 'PC-B', o: { ip: '10.20.200.50/25', gw: '10.20.200.1' } },
    { host: 'PC-C', o: { ip: '10.20.200.130/26', gw: '10.20.200.129' } },
    { host: 'PC-D', o: { ip: '10.20.200.200/27', gw: '10.20.200.193' } },
    { host: 'PC-E', o: { ip: '10.20.200.230/28', gw: '10.20.200.225' } },
  ];
  const id = 'na-03b-vlsm';
  const pcC = (o) => alt.map((s) => (s.host === 'PC-C' ? { host: 'PC-C', o } : s));
  checkLab(id, alt, [
    { name: 'LAN-C as /27 (62 hosts do not fit)', steps: edit(pcC({ ip: '10.20.200.130/27', gw: '10.20.200.129' }), 'R-EAST', 'ip address 10.20.200.129 255.255.255.192', 'ip address 10.20.200.129 255.255.255.224'), fails: ['sub-c'] },
    { name: 'LAN-E router not on the first usable address', steps: edit(alt.map((s) => (s.host === 'PC-E' ? { host: 'PC-E', o: { ip: '10.20.200.230/28', gw: '10.20.200.226' } } : s)), 'R-WEST', '10.20.200.225 255.255.255.240', '10.20.200.226 255.255.255.240'), fails: ['sub-e'] },
    { name: 'LAN-D placed outside the block', steps: edit(edit(alt.map((s) => (s.host === 'PC-D' ? { host: 'PC-D', o: { ip: '10.20.202.20/27', gw: '10.20.202.1' } } : s)), 'R-EAST', 'ip address 10.20.200.193 255.255.255.224', 'ip address 10.20.202.1 255.255.255.224'), 'R-EAST', 'network 10.20.200.192 0.0.0.31 area 0', 'network 10.20.202.0 0.0.0.31 area 0'), fails: ['sub-d'] },
    { name: 'LAN-E overlapping LAN-D', steps: edit(edit(alt.map((s) => (s.host === 'PC-E' ? { host: 'PC-E', o: { ip: '10.20.200.210/28', gw: '10.20.200.209' } } : s)), 'R-WEST', '10.20.200.225 255.255.255.240', '10.20.200.209 255.255.255.240'), 'R-WEST', 'network 10.20.200.224 0.0.0.15', 'network 10.20.200.208 0.0.0.15'), fails: ['overlap', 'ping-d-e'] },
    { name: 'PC-B with the wrong mask', steps: alt.map((s) => (s.host === 'PC-B' ? { host: 'PC-B', o: { ip: '10.20.200.50/24', gw: '10.20.200.1' } } : s)), fails: ['pc-b'] }, // IOS proxy ARP answers for PC-C, so the ping works; only the address check fails
    { name: 'R-WEST without OSPF', steps: drop(alt, 'R-WEST', '\n      router ospf 1\n      network 10.20.200.224 0.0.0.15 area 0\n      network 10.20.200.252 0.0.0.3 area 0'), fails: ['ospf', 'ping-a-e', 'ping-d-e'] },
  ]);
}

// ---------------------------------------------------------------- nb-02a RIPv2
{
  const alt = [
    ['R-B', `router rip
      no auto-summary
      version 2
      network 172.16.3.0
      network 10.255.0.8
      passive-interface GigabitEthernet0/0`],
    ['R-A', `router rip
      version 2
      passive-interface default
      no passive-interface Serial0/1/0
      network 172.16.1.0
      network 10.255.0.4
      no auto-summary`],
    ['R-CORE', `router rip
      version 2
      network 10.20.100.0
      network 10.0.0.0
      no auto-summary
      passive-interface GigabitEthernet0/0`],
    ['R-EDGE', `router rip
      version 2
      network 10.255.0.0
      no auto-summary
      default-information originate
      exit
      ip route 0.0.0.0 0.0.0.0 203.0.113.1`],
  ];
  const id = 'nb-02a-ripv2';
  checkLab(id, alt, [
    { name: 'R-B keeps auto-summary (discontiguous 172.16.0.0)', steps: drop(alt, 'R-B', '\n      no auto-summary'), fails: ['nosum-b', 'core-b', 'no-summary-route'] },
    { name: 'R-B keeps auto-summary and so does R-A', steps: drop(drop(alt, 'R-B', '\n      no auto-summary'), 'R-A', '\n      no auto-summary'), fails: ['nosum-a', 'nosum-b', 'core-a1', 'core-a2', 'core-b', 'no-summary-route', 'ping-a1-b'] },
    { name: 'R-A LAN interfaces not passive', steps: drop(alt, 'R-A', '\n      passive-interface default\n      no passive-interface Serial0/1/0'), fails: ['passive-a'] },
    { name: 'no default-information originate', steps: drop(alt, 'R-EDGE', '\n      default-information originate'), fails: ['default-a', 'ping-inet'] },
    { name: 'INET link advertised into RIP', steps: edit(alt, 'R-EDGE', 'network 10.255.0.0', 'network 10.255.0.0\n      network 203.0.113.0'), fails: ['no-public'] },
    { name: 'R-B left on RIP version 1', steps: drop(alt, 'R-B', '\n      version 2'), fails: ['core-b', 'ping-a1-b', 'ping-inet'] },
  ]);
}

// ---------------------------------------------------------------- ng-02b STP / EtherChannel troubleshooting
{
  const alt = [
    ['AS2', `interface GigabitEthernet0/1
      switchport trunk allowed vlan add 10
      interface GigabitEthernet0/2
      switchport trunk allowed vlan add 10`],
    ['DS2', `interface range fa0/23 - 24
      no channel-group
      channel-group 1 mode passive
      interface GigabitEthernet0/1
      switchport mode trunk`],
    ['AS1', `spanning-tree vlan 10,20,99 priority 32768
      interface GigabitEthernet0/2
      switchport mode trunk`],
  ];
  const id = 'ng-02b-ts-stp-etherchannel';
  checkLab(id, alt, [
    { name: 'PAgP left on DS2', steps: drop(alt, 'DS2', '\n      no channel-group\n      channel-group 1 mode passive'), fails: ['po1', 'po1-ds2'] },
    { name: 'AS1 priority left at 4096', steps: drop(alt, 'AS1', 'spanning-tree vlan 10,20,99 priority 32768\n      '), fails: ['root-10', 'root-20', 'root-99', 'as1-prio', 'as1-rootport'] },
    { name: 'VLAN 10 still missing on AS2 uplinks', steps: alt.filter((s) => s[0] !== 'AS2'), fails: ['allowed-as2', 'p-sales'] },
    { name: 'only the DS2 end set to trunk', steps: drop(alt, 'AS1', '\n      interface GigabitEthernet0/2\n      switchport mode trunk'), fails: ['mode-as1'] },
  ]);
}

// ---------------------------------------------------------------- ng-03c DHCP / NAT troubleshooting
{
  const alt = [
    ['BR', `interface GigabitEthernet0/1
      ip helper-address 10.255.0.1
      no ip helper-address 10.255.0.5`],
    ['EDGE', `no ip dhcp excluded-address 10.20.10.1 10.20.10.254
      ip dhcp excluded-address 10.20.10.1 10.20.10.20
      ip dhcp pool LAN-B
      no default-router 10.20.20.254
      default-router 10.20.20.1
      exit
      ip access-list standard 1
      no 20
      permit 10.20.20.0 0.0.0.255
      exit
      interface GigabitEthernet0/2
      ip nat outside`],
    ['EDGE', ['clear ip dhcp binding *']],
    ['PC-A1', ['ipconfig /renew']],
    ['PC-A2', ['ipconfig /renew']],
    ['PC-B1', ['ipconfig /renew']],
  ];
  const id = 'ng-03c-ts-dhcp-nat';
  checkLab(id, alt, [
    { name: 'exclusion range left covering LAN-A', steps: drop(alt, 'EDGE', 'no ip dhcp excluded-address 10.20.10.1 10.20.10.254\n      '), fails: ['dhcp-a1', 'dhcp-a2', 'excluded', 'web-a1', 'ping-a2', 'internal'] },
    { name: 'stale leases not cleared', steps: without(alt, (s) => s[0] === 'EDGE' && Array.isArray(s[1])), fails: ['excluded'] },
    { name: 'helper address left wrong', steps: alt.filter((s) => s[0] !== 'BR'), fails: ['dhcp-b1', 'helper', 'gw-b1', 'ping-b1', 'xlate-b', 'internal'] },
    { name: 'LAN-B gateway option left wrong', steps: drop(alt, 'EDGE', '\n      no default-router 10.20.20.254\n      default-router 10.20.20.1'), fails: ['gw-b1', 'ping-b1', 'xlate-b', 'internal'] },
    { name: 'NAT ACL left without LAN-B', steps: drop(alt, 'EDGE', '\n      no 20\n      permit 10.20.20.0 0.0.0.255'), fails: ['ping-b1', 'xlate-b'] },
    { name: 'ISP side left as NAT inside', steps: drop(alt, 'EDGE', '\n      interface GigabitEthernet0/2\n      ip nat outside'), fails: ['nat-outside', 'web-a1', 'ping-a2', 'ping-b1', 'xlate-b'] },
  ]);
}

// ---------------------------------------------------------------- ng-03b OSPF adjacency troubleshooting
{
  const alt = [
    ['R5', `router ospf 32
      router-id 10.0.80.1`],
    ['R5', ['clear ip ospf 32 process', 'yes']],
    ['R4', `router ospf 32
      passive-interface default
      no passive-interface Serial0/1/0`],
    ['R3', `interface GigabitEthernet0/0
      no ip ospf message-digest-key 1 md5 os32md5
      ip ospf message-digest-key 1 md5 Os32Md5`],
    ['R2', `interface GigabitEthernet0/0
      ip ospf hello-interval 10`],
    ['R1', `router ospf 32
      no network 10.255.1.0 0.0.0.7 area 1
      network 10.255.1.2 0.0.0.0 area 0
      interface GigabitEthernet0/0
      ip address 10.255.1.2 255.255.255.252`],
  ];
  const id = 'ng-03b-ts-ospf-adjacency';
  checkLab(id, alt, [
    { name: 'R1 area fixed but /29 mask left', steps: drop(alt, 'R1', '\n      interface GigabitEthernet0/0\n      ip address 10.255.1.2 255.255.255.252'), fails: ['core-nbrs', 'full-r1', 'r1-area', 'route-1', 'ping-r1-r5'] },
    { name: 'R2 hello left at 5', steps: alt.filter((s) => s[0] !== 'R2'), fails: ['core-nbrs', 'full-r2', 'r2-timers', 'ping-r2-r4'] },
    { name: 'R3 key left wrong', steps: alt.filter((s) => s[0] !== 'R3'), fails: ['core-nbrs', 'full-r3', 'route-3'] },
    { name: 'R4 serial left passive', steps: alt.filter((s) => s[0] !== 'R4'), fails: ['core-nbrs', 'full-r4', 'r4-active', 'ping-r2-r4'] },
    { name: 'R5 router-id left duplicate', steps: alt.filter((s) => s[0] !== 'R5'), fails: ['core-nbrs', 'full-r5', 'r5-rid', 'route-5', 'ping-r1-r5'] },
  ]);
}

// ---------------------------------------------------------------- ng-03d ACL troubleshooting
{
  const alt = [
    ['R-GW', `ip access-list extended GUEST-IN
      no 10
      35 deny ip 10.20.40.0 0.0.0.255 10.0.0.0 0.255.255.255
      exit
      ip access-list standard 20
      permit any
      exit
      interface GigabitEthernet0/1
      ip access-group GUEST-IN in
      interface GigabitEthernet0/0
      no ip access-group GUEST-IN in
      line vty 0 4
      access-class 5 in
      no access-class 5 out`],
  ];
  const id = 'ng-03d-ts-acl-order';
  checkLab(id, alt, [
    { name: 'line order left (deny first)', steps: drop(alt, 'R-GW', '\n      no 10\n      35 deny ip 10.20.40.0 0.0.0.255 10.0.0.0 0.255.255.255'), fails: ['guest-web', 'guest-dns'] },
    { name: 'GUEST-IN left on the staff interface', steps: drop(alt, 'R-GW', '\n      interface GigabitEthernet0/1\n      ip access-group GUEST-IN in\n      interface GigabitEthernet0/0\n      no ip access-group GUEST-IN in'), fails: ['guest-staff', 'guest-icmp', 'guest-on-gi01', 'gi00-clean'] },
    { name: 'implicit deny left in ACL 20', steps: drop(alt, 'R-GW', '\n      ip access-list standard 20\n      permit any\n      exit'), fails: ['staff-web', 'staff-dns', 'guest-web', 'guest-dns'] },
    { name: 'access-class left as out', steps: drop(alt, 'R-GW', '\n      access-class 5 in\n      no access-class 5 out'), fails: ['vty-in', 'vty-staff'] },
    { name: 'quarantine line removed instead of adding permit any', steps: edit(alt, 'R-GW', 'ip access-list standard 20\n      permit any\n      exit', 'no access-list 20\n      access-list 20 permit any'), fails: ['quar-blocked', 'quar-web'] },
  ]);
}

// ================================================================ simulator regressions
function net0(types, links) {
  const net = createNetwork();
  net.batch(() => {
    for (const [t, n] of types) net.addDevice(t, n);
    for (const l of links) net.connect(...l);
  });
  return net;
}
const cfg = (net, d, text) => configure(net, d, text);

test('[labs-a] RIPv2 auto-summary across a major-network boundary, split horizon, no auto-summary', () => {
  const net = net0([['router', 'A'], ['router', 'H'], ['router', 'B']], [['A', 'Gi0/0', 'H', 'Gi0/0'], ['B', 'Gi0/0', 'H', 'Gi0/1']]);
  cfg(net, 'A', 'interface g0/0\nip address 10.0.1.1 255.255.255.252\nno shut\ninterface lo1\nip address 172.16.1.1 255.255.255.0\nrouter rip\nversion 2\nnetwork 10.0.0.0\nnetwork 172.16.0.0');
  cfg(net, 'B', 'interface g0/0\nip address 10.0.2.1 255.255.255.252\nno shut\ninterface lo1\nip address 172.16.2.1 255.255.255.0\nrouter rip\nversion 2\nnetwork 10.0.0.0\nnetwork 172.16.0.0');
  cfg(net, 'H', 'interface g0/0\nip address 10.0.1.2 255.255.255.252\nno shut\ninterface g0/1\nip address 10.0.2.2 255.255.255.252\nno shut\nrouter rip\nversion 2\nnetwork 10.0.0.0');
  const h = runCommands(net, 'H', ['show ip route rip']);
  assert.match(h, /R\s+172\.16\.0\.0\/16 \[120\/1\] via 10\.0\.1\.1[^\n]*\n\s+\[120\/1\] via 10\.0\.2\.1/);
  // learned from both sides: split horizon keeps H from sending the summary back to either
  assert.doesNotMatch(runCommands(net, 'A', ['show ip route rip']), /172\.16\.0\.0/);
  for (const r of ['A', 'B']) cfg(net, r, 'router rip\nno auto-summary');
  const h2 = runCommands(net, 'H', ['show ip route rip']);
  assert.match(h2, /R\s+172\.16\.1\.0\/24 \[120\/1\] via 10\.0\.1\.1/);
  assert.match(h2, /R\s+172\.16\.2\.0\/24 \[120\/1\] via 10\.0\.2\.1/);
  // H still summarizes 172.16.2.0/24 toward A at its own classful boundary until it also has no auto-summary
  assert.match(runCommands(net, 'A', ['show ip route rip']), /R\s+172\.16\.0\.0\/16 \[120\/2\]/);
  cfg(net, 'H', 'router rip\nno auto-summary');
  assert.match(runCommands(net, 'A', ['show ip route rip']), /R\s+172\.16\.2\.0\/24 \[120\/2\]/);
  assert.match(runCommands(net, 'A', ['show ip protocols']), /Automatic network summarization is not in effect/);
});

test('[labs-a] saved config keeps " version 2" under router rip; show ip protocols lists passive-interface default', () => {
  const net = net0([['router', 'A'], ['router', 'B'], ['router', 'C']], [['A', 'Gi0/0', 'B', 'Gi0/0'], ['A', 'Gi0/1', 'C', 'Gi0/0']]);
  for (const r of ['B', 'C']) cfg(net, r, 'interface g0/0\nno shut');
  cfg(net, 'A', 'interface g0/0\nip address 10.0.0.1 255.255.255.0\nno shut\ninterface g0/1\nip address 10.1.0.1 255.255.255.0\nno shut\nrouter rip\nversion 2\npassive-interface default\nno passive-interface g0/0\nnetwork 10.0.0.0');
  const n2 = createNetwork(net.toJSON());
  const p = runCommands(n2, 'A', ['show ip protocols']);
  assert.match(p, /send version 2, receive version 2/);
  assert.match(p, /Passive Interface\(s\):\n\s+GigabitEthernet0\/1/);
});

test('[labs-a] VTP: domain/mode/password survive save/load; equal revision does not overwrite', () => {
  const net = net0([['switch', 'S1'], ['switch', 'S2']], [['S1', 'Gi0/1', 'S2', 'Gi0/1']]);
  cfg(net, 'S1', 'vtp domain D1\nvtp password pw1\ninterface g0/1\nswitchport mode trunk\nvlan 10\nname TEN');
  cfg(net, 'S2', 'vtp mode client\nvtp domain D1\nvtp password pw1\ninterface g0/1\nswitchport mode trunk');
  assert.match(runCommands(net, 'S2', ['show vlan brief']), /^10\s+TEN/m);
  const n2 = createNetwork(net.toJSON());
  const st = runCommands(n2, 'S2', ['show vtp status', 'show vtp password']);
  assert.match(st, /VTP Domain Name\s+: D1/);
  assert.match(st, /VTP Operating Mode\s+: Client/);
  assert.match(st, /VTP Password: pw1/);
  // a server whose VLANs were made before the domain has revision 0: a revision-0 client does not sync
  const n3 = net0([['switch', 'S1'], ['switch', 'S2']], [['S1', 'Gi0/1', 'S2', 'Gi0/1']]);
  cfg(n3, 'S1', 'vlan 20\nname TWENTY\nvtp domain D2\ninterface g0/1\nswitchport mode trunk');
  cfg(n3, 'S2', 'vtp mode client\nvtp domain D2\ninterface g0/1\nswitchport mode trunk');
  assert.doesNotMatch(runCommands(n3, 'S2', ['show vlan brief']), /^20\s/m);
  cfg(n3, 'S1', 'vlan 21');
  assert.match(runCommands(n3, 'S2', ['show vlan brief']), /^20\s+TWENTY/m);
});

test('[labs-a] PPP CHAP needs "username … password" (a secret cannot answer); show interfaces shows LCP state', () => {
  const net = net0([['router', 'A'], ['router', 'B']], [['A', 'Se0/1/0', 'B', 'Se0/1/0']]);
  cfg(net, 'A', 'username B secret k1\ninterface s0/1/0\nip address 10.0.0.1 255.255.255.252\nencapsulation ppp\nppp authentication chap\nno shut');
  cfg(net, 'B', 'username A password k1\ninterface s0/1/0\nip address 10.0.0.2 255.255.255.252\nencapsulation ppp\nppp authentication chap\nno shut');
  assert.match(runCommands(net, 'A', ['show interfaces serial 0/1/0']), /line protocol is down[\s\S]*Encapsulation PPP, LCP Listen/);
  cfg(net, 'A', 'username B password k1');
  assert.match(runCommands(net, 'A', ['show interfaces serial 0/1/0']), /line protocol is up[\s\S]*Encapsulation PPP, LCP Open\n\s+Open: IPCP/);
});

test('[labs-a] GRE: first-packet ARP miss on the transport path is retried; tracert shows the tunnel hop; show interfaces tunnel', () => {
  const { json, solution } = buildLab(LABS['nb-08a-ppp-chap-gre']);
  const net = createNetwork(JSON.parse(JSON.stringify(json)));
  for (const [d, t] of Object.entries(solution.config)) configure(net, d, t);
  const tr = runCommands(net, 'PC-HQ', ['tracert 10.30.10.10']);
  assert.match(tr, /2\s+\d+ ms\s+\d+ ms\s+\d+ ms\s+10\.255\.0\.2/);
  assert.match(runCommands(net, 'HQ', ['show interfaces tunnel 0']), /Tunnel source 203\.0\.113\.2 \(Serial0\/1\/0\), destination 203\.0\.113\.6\n\s+Tunnel protocol\/transport GRE\/IP/);
});

test('[labs-a] OSPF forms an adjacency over a GRE tunnel only while the transport route exists', () => {
  const { json, solution } = buildLab(LABS['nb-08a-ppp-chap-gre']);
  const net = createNetwork(JSON.parse(JSON.stringify(json)));
  // solution config minus the static LAN routes; OSPF over Tunnel0 instead
  for (const [d, t] of Object.entries(solution.config)) configure(net, d, t.split('\n').filter((l) => !/ip route 10\./.test(l)).join('\n'));
  configure(net, 'HQ', 'router ospf 1\nnetwork 10.255.0.0 0.0.0.3 area 0\nnetwork 10.20.10.0 0.0.0.255 area 0');
  configure(net, 'BR', 'router ospf 1\nnetwork 10.255.0.0 0.0.0.3 area 0\nnetwork 10.30.10.0 0.0.0.255 area 0');
  assert.match(runCommands(net, 'HQ', ['show ip ospf neighbor']), /10\.255\.0\.2\s+Tunnel0/);
  assert.match(runCommands(net, 'HQ', ['show ip route ospf']), /O\s+10\.30\.10\.0\/24 \[110\/\d+\] via 10\.255\.0\.2[^\n]*Tunnel0/);
  assert.equal(pingIp(net, 'PC-HQ', '10.30.10.10', 2).join('').slice(-1), '!');
  // without a transport route to the far end the tunnel carries nothing, so no neighbour
  configure(net, 'BR', 'no ip route 0.0.0.0 0.0.0.0 203.0.113.5');
  assert.doesNotMatch(runCommands(net, 'HQ', ['show ip ospf neighbor']), /Tunnel0/);
});

test('[labs-a] access-class out is kept apart from in: it does not filter incoming telnet', () => {
  const net = net0([['router', 'R'], ['pc', 'P']], [['R', 'Gi0/0', 'P', 'Fa0']]);
  cfg(net, 'R', 'access-list 5 permit host 10.0.0.99\ninterface g0/0\nip address 10.0.0.1 255.255.255.0\nno shut\nline vty 0 4\npassword x\nlogin\naccess-class 5 out');
  setHost(net, 'P', { ip: '10.0.0.10/24', gw: '10.0.0.1' });
  assert.match(runCommands(net, 'P', ['telnet 10.0.0.1']), /Open/);
  assert.match(runCommands(net, 'R', ['show running-config']), /line vty 0 4\n access-class 5 out/);
  cfg(net, 'R', 'line vty 0 4\nno access-class 5 out\naccess-class 5 in');
  assert.doesNotMatch(runCommands(net, 'P', ['telnet 10.0.0.1']), /Open/);
});

test('[labs-a] "no ip ospf hello-interval" without a value; debug ip ospf shows why neighbours do not form', () => {
  const net = net0([['router', 'A'], ['router', 'B']], [['A', 'Gi0/0', 'B', 'Gi0/0']]);
  cfg(net, 'A', 'interface g0/0\nip address 10.0.0.1 255.255.255.0\nno shut\nrouter ospf 1\nnetwork 10.0.0.0 0.0.0.255 area 0');
  cfg(net, 'B', 'interface g0/0\nip address 10.0.0.2 255.255.255.0\nip ospf hello-interval 5\nno shut\nrouter ospf 1\nnetwork 10.0.0.0 0.0.0.255 area 0');
  assert.match(runCommands(net, 'A', ['debug ip ospf hello']), /Mismatched hello parameters from 10\.0\.0\.2\n.*Dead R 20 C 40, Hello R 5 C 10/);
  cfg(net, 'B', 'interface g0/0\nno ip ospf hello-interval\nip ospf authentication message-digest\nip ospf message-digest-key 1 md5 k');
  assert.match(runCommands(net, 'A', ['debug ip ospf adj']), /Mismatched Authentication type/);
  cfg(net, 'A', 'interface g0/0\nip ospf authentication message-digest\nip ospf message-digest-key 1 md5 K');
  assert.match(runCommands(net, 'A', ['debug ip ospf adj']), /Mismatched Authentication Key - Message Digest Key 1/);
  cfg(net, 'A', 'interface g0/0\nip ospf message-digest-key 1 md5 k\nrouter ospf 1\nnetwork 10.0.0.0 0.0.0.255 area 1');
  assert.match(runCommands(net, 'B', ['debug ip ospf adj']), /%OSPF-4-ERRRCV: Received invalid packet: mismatched area ID from 10\.0\.0\.1/);
});

test('[labs-a] clear ip dhcp binding: the next renew takes a fresh address outside the exclusions', () => {
  const net = net0([['router', 'R'], ['pc', 'P']], [['R', 'Gi0/0', 'P', 'Fa0']]);
  cfg(net, 'R', 'ip dhcp pool L\nnetwork 10.0.0.0 255.255.255.0\ndefault-router 10.0.0.1\ninterface g0/0\nip address 10.0.0.1 255.255.255.0\nno shut');
  setHost(net, 'P', { dhcp: true });
  assert.match(runCommands(net, 'P', ['ipconfig']), /IPv4 Address[. ]*: 10\.0\.0\.2/);
  cfg(net, 'R', 'ip dhcp excluded-address 10.0.0.1 10.0.0.9');
  assert.match(runCommands(net, 'P', ['ipconfig /renew']), /10\.0\.0\.2/);
  runCommands(net, 'R', ['clear ip dhcp binding *']);
  assert.match(runCommands(net, 'P', ['ipconfig /renew']), /IPv4 Address[. ]*: 10\.0\.0\.10/);
});

test('[labs-a] grader: tcp, subnet, noOverlap, ping toHost, hostIp gwIface, vlan number as "vlan"', () => {
  const net = net0([['router', 'R'], ['pc', 'P'], ['server', 'W']], [['R', 'Gi0/0', 'P', 'Fa0'], ['R', 'Gi0/1', 'W', 'Fa0']]);
  cfg(net, 'R', 'interface g0/0\nip address 192.168.1.1 255.255.255.192\nno shut\ninterface g0/1\nip address 192.168.1.65 255.255.255.224\nno shut');
  setHost(net, 'P', { ip: '192.168.1.20/26', gw: '192.168.1.1' });
  setHost(net, 'W', { ip: '192.168.1.70/27', gw: '192.168.1.65' });
  net.devices.get('W').host.services.http = { enabled: true };
  net.changed();
  const ok = (c) => grade(net, [{ id: 'x', ...c }]).results[0].ok;
  assert.ok(ok({ type: 'tcp', from: 'P', to: '192.168.1.70', port: 80 }));
  assert.ok(ok({ type: 'tcp', from: 'P', to: '192.168.1.70', port: 25, expect: false }));
  assert.ok(ok({ type: 'subnet', device: 'R', port: 'Gi0/0', hosts: 50, block: '192.168.1.0/24', first: true }));
  assert.ok(!ok({ type: 'subnet', device: 'R', port: 'Gi0/0', hosts: 62 + 1, block: '192.168.1.0/24' }), '63 hosts need /25');
  assert.ok(!ok({ type: 'subnet', device: 'R', port: 'Gi0/1', hosts: 20, block: '192.168.1.0/26' }), 'outside the block');
  assert.ok(ok({ type: 'noOverlap', ifaces: [{ device: 'R', port: 'Gi0/0' }, { device: 'R', port: 'GigabitEthernet0/1' }] }));
  assert.ok(ok({ type: 'ping', from: 'P', toHost: 'W' }));
  assert.ok(ok({ type: 'hostIp', device: 'P', gwIface: { device: 'R', port: 'Gi0/0' } }));
  assert.ok(!ok({ type: 'hostIp', device: 'W', gwIface: { device: 'R', port: 'Gi0/0' } }));
  const s = net0([['switch', 'S']], []);
  configure(s, 'S', 'vlan 30\nname THIRTY');
  assert.deepEqual(grade(s, [{ id: 'named-check', type: 'vlan', device: 'S', vlan: 30, name: 'THIRTY' }]).results.map((r) => [r.id, r.ok]), [['named-check', true]]);
  assert.equal(pingIp(net, 'P', '192.168.1.70', 2).join(''), '!!');
});
