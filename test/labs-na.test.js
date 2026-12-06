// [labs-na] Content-pack NA new labs (na-01b … na-10d):
//  (a) an independent solution written from the task text only (different commands, order or
//      valid values from the reference answer) must score 100% and survive save/load;
//  (b) wrong answers that leave out or alter one key setting must fail exactly the checks tied to it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createNetwork, runCommands } from '../src/index.js';
import { grade } from '../src/grader/index.js';
import { buildLab, configure, setHost } from '../tools/lab-kit.mjs';
import { configureWireless } from '../src/wireless/config.js';

const IDS = ['na-01b-save-reload', 'na-02a-mac-arp', 'na-02b-broadcast-domain', 'na-03a-subnet-split', 'na-04b-dtp-native', 'na-05c-hq-svi', 'na-06b-root-cost', 'na-07b-channel-mismatch', 'na-09a-slaac-linklocal', 'na-10c-hq-l2-build', 'na-10d-hq-l3-complete'];
const LABS = Object.fromEntries(await Promise.all(IDS.map(async (id) => [id, (await import(`../labs/src/${id}.mjs`)).default])));

// steps: ['DEV', 'config lines'] | ['DEV', ['exec', 'commands']] | { host: 'PC', o: {...} } | { wifi: 'DEV', o: {...} }
function play(net, steps) {
  for (const st of steps) {
    if (st.host) setHost(net, st.host, st.o);
    else if (st.wifi) configureWireless(net, st.wifi, st.o);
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
    if (st.host || st.wifi || st[0] !== dev || Array.isArray(st[1]) || !st[1].includes(from)) return st;
    hit = true;
    return [st[0], st[1].replace(from, to)];
  });
  if (!hit) throw new Error(`edit: "${from}" not found for ${dev}`);
  return out;
}
const drop = (steps, dev, text) => edit(steps, dev, text, '');
const without = (steps, pred) => {
  const out = steps.filter((st) => !pred(st));
  if (out.length === steps.length) throw new Error('without: nothing removed');
  return out;
};
const hostSet = (steps, id, o) => steps.map((st) => (st.host === id ? { host: id, o } : st));
const isSave = (dev) => (st) => st[0] === dev && Array.isArray(st[1]) && /^(write memory|copy run)/.test(st[1][0]);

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

const TRUNK = `switchport mode trunk
      switchport nonegotiate
      switchport trunk native vlan 999
      switchport trunk allowed vlan 10,20
      switchport trunk allowed vlan add 30,40,99`;

// ---------------------------------------------------------------- na-01b save and reload
{
  const alt = [
    ['HQ-A1', `hostname HQ-A1
      interface Vlan1
      no shutdown
      ip address 10.20.10.2 255.255.255.0
      exit
      line console 0
      login
      password Con#Pass1
      exit
      enable secret Nuri#En1`],
    ['HQ-A1', ['write memory']],
    ['HQ-A1', 'interface fa0/24\ndescription TEMP-TEST'],
    ['HQ-A1', ['reload', 'n', 'y']],
  ];
  const id = 'na-01b-save-reload';
  checkLab(id, alt, [
    { name: 'never saved, then reloaded (everything is lost)', steps: [alt[0], alt[2], ['HQ-A1', ['reload', '']]], fails: ['enable', 'login', 'ping', 'saved', 'st-con', 'st-host', 'st-secret', 'st-vlan1', 'survive'] },
    { name: 'console without login', steps: drop(alt, 'HQ-A1', '\n      login'), fails: ['login', 'st-con', 'survive'] },
    { name: 'Vlan1 left shut down', steps: drop(alt, 'HQ-A1', '\n      no shutdown'), fails: ['ping', 'st-vlan1', 'survive'] },
    { name: 'saved but not reloaded (TEMP-TEST still running)', steps: alt.slice(0, 3), fails: ['reloaded', 'saved', 'temp-gone'] },
  ]);
}

// ---------------------------------------------------------------- na-02a ARP and MAC table
{
  const alt = [
    { host: 'PC4', o: { ip: '10.20.10.14/24' } },
    ['PC1', ['ping 10.20.10.10']],
    { host: 'PC3', o: { ip: '10.20.10.33/24' } },
    ['PC1', ['ping 10.20.10.33', 'arp -a']],
  ];
  const id = 'na-02a-mac-arp';
  checkLab(id, alt, [
    { name: 'PC3 mask left at /28', steps: hostSet(alt, 'PC3', { ip: '10.20.10.33/28' }), fails: ['arp-pc3', 'p-3prn', 'p-pc3', 'pc3-mask'] },
    { name: 'PC4 left without an address', steps: without(alt, (s) => s.host === 'PC4'), fails: ['arp-pc4', 'mac-pc4', 'p-pc4', 'pc4-ip'] },
    { name: 'PC3 given a /16 mask', steps: hostSet(alt, 'PC3', { ip: '10.20.10.33/16' }), fails: ['pc3-mask'] },
  ]);
}

// ---------------------------------------------------------------- na-02b broadcast domain
{
  // no observation steps; interfaces in the other order; the direct link is never opened
  const alt = [
    ['R1', `interface g0/1
      no shutdown
      ip address 10.20.20.1 255.255.255.0
      interface g0/0
      no shutdown
      ip address 10.20.10.1 255.255.255.0`],
    { host: 'PC6', o: { ip: '10.20.20.16/24', gw: '10.20.20.1' } },
    { host: 'PC5', o: { ip: '10.20.20.15/24', gw: '10.20.20.1' } },
    { host: 'PC2', o: { ip: '10.20.10.12/24', gw: '10.20.10.1' } },
    { host: 'PC1', o: { ip: '10.20.10.11/24', gw: '10.20.10.1' } },
  ];
  const id = 'na-02b-broadcast-domain';
  checkLab(id, alt, [
    { name: 'direct link left open', steps: [['HQ-A1', 'interface g0/2\nno shutdown'], ...alt], fails: ['boundary'] },
    { name: 'PC5 without a gateway', steps: hostSet(alt, 'PC5', { ip: '10.20.20.15/24' }), fails: ['gw-pc5', 'p-1-5'] },
    { name: 'R1 Gi0/1 left shut down', steps: edit(alt, 'R1', 'interface g0/1\n      no shutdown', 'interface g0/1'), fails: ['arp-r1', 'p-1-5', 'p-6-2', 'r1-g1'] },
  ]);
  // closing the link from the HQ-A2 side is just as good
  test(`${id}: direct link closed from the HQ-A2 side also scores 100%`, () => {
    assert.deepEqual(failed(solve(id, [['HQ-A1', 'interface g0/2\nno shutdown'], ['HQ-A2', 'interface g0/2\nshutdown'], ...alt]), id), []);
  });
}

// ---------------------------------------------------------------- na-03a equal-size subnets (another valid layout)
{
  // OUT .0/26, IN .128/26, OFF .192/26 (.64/26 kept spare)
  const alt = [
    ['R1', `interface GigabitEthernet0/1
      ip address 10.20.200.1 255.255.255.192
      no shutdown
      interface GigabitEthernet0/0
      ip address 10.20.200.129 255.255.255.192
      no shutdown
      interface GigabitEthernet0/2
      ip address 10.20.200.193 255.255.255.192
      no shutdown`],
    { host: 'PC-IN1', o: { ip: '10.20.200.130/26', gw: '10.20.200.129' } },
    { host: 'PC-IN2', o: { ip: '10.20.200.190/26', gw: '10.20.200.129' } },
    { host: 'PC-OUT1', o: { ip: '10.20.200.2/26', gw: '10.20.200.1' } },
    { host: 'PC-OUT2', o: { ip: '10.20.200.62/26', gw: '10.20.200.1' } },
    { host: 'PC-OFF1', o: { ip: '10.20.200.200/26', gw: '10.20.200.193' } },
    { host: 'PC-OFF2', o: { ip: '10.20.200.254/26', gw: '10.20.200.193' } },
  ];
  const id = 'na-03a-subnet-split';
  checkLab(id, alt, [
    { name: 'OFF as /27 (60 hosts do not fit)', steps: edit(hostSet(hostSet(alt, 'PC-OFF1', { ip: '10.20.200.200/27', gw: '10.20.200.193' }), 'PC-OFF2', { ip: '10.20.200.201/27', gw: '10.20.200.193' }), 'R1', '10.20.200.193 255.255.255.192', '10.20.200.193 255.255.255.224'), fails: ['sub-off'] },
    { name: 'OUT router on the last usable address', steps: edit(hostSet(hostSet(alt, 'PC-OUT1', { ip: '10.20.200.2/26', gw: '10.20.200.62' }), 'PC-OUT2', { ip: '10.20.200.3/26', gw: '10.20.200.62' }), 'R1', '10.20.200.1 255.255.255.192', '10.20.200.62 255.255.255.192'), fails: ['sub-out'] },
    { name: 'IN outside the block', steps: edit(hostSet(hostSet(alt, 'PC-IN1', { ip: '10.20.201.2/26', gw: '10.20.201.1' }), 'PC-IN2', { ip: '10.20.201.3/26', gw: '10.20.201.1' }), 'R1', '10.20.200.129 255.255.255.192', '10.20.201.1 255.255.255.192'), fails: ['sub-in'] },
    { name: 'PC-OUT2 with the wrong gateway', steps: hostSet(alt, 'PC-OUT2', { ip: '10.20.200.62/26', gw: '10.20.200.129' }), fails: ['ip-pc-out2'] }, // R1 proxy-ARPs for its own off-subnet address: pings work, the gateway check fails
  ]);
}

// ---------------------------------------------------------------- na-04b DTP and native VLAN
{
  const alt = [
    ['HQ-A2', `interface Vlan99
      ip address 10.20.99.12 255.255.255.0
      no shutdown
      interface GigabitEthernet0/1
      ${TRUNK}`],
    ['HQ-A1', `interface GigabitEthernet0/1
      ${TRUNK}
      interface Vlan99
      ip address 10.20.99.11 255.255.255.0
      no shutdown`],
  ];
  const id = 'na-04b-dtp-native';
  checkLab(id, alt, [
    { name: 'HQ-A2 left dynamic auto while HQ-A1 stops negotiating', steps: [alt[1], ['HQ-A2', 'interface Vlan99\nip address 10.20.99.12 255.255.255.0\nno shutdown']], fails: ['allowed-a2', 'native-a2', 'nonego-a2', 'p-10', 'p-20', 'p-mgmt', 'trunk-a2'] },
    { name: 'HQ-A1 native VLAN left at 1', steps: drop(alt, 'HQ-A1', 'switchport trunk native vlan 999\n'), fails: ['native-a1'] },
    { name: 'VLAN 99 not allowed on HQ-A1', steps: edit(alt, 'HQ-A1', 'add 30,40,99', 'add 30,40'), fails: ['allowed-a1', 'mgmt-a1', 'p-mgmt'] },
    { name: 'HQ-A2 still negotiates', steps: edit(alt, 'HQ-A2', 'switchport nonegotiate\n', ''), fails: ['nonego-a2'] },
  ]);
}

// ---------------------------------------------------------------- na-05c HQ-D1 SVI gateways
{
  const pcs = [];
  for (const f of [1, 2]) for (const v of [10, 20, 30]) pcs.push({ host: `PC${v}-${f}`, o: { ip: `10.20.${v}.2${f}/24`, gw: `10.20.${v}.1` } });
  const alt = [
    ...pcs,
    ['HQ-A1', `ip default-gateway 10.20.99.1
      interface Vlan99
      ip address 10.20.99.11 255.255.255.0
      no shutdown
      interface GigabitEthernet0/1
      ${TRUNK}`],
    ['HQ-A2', `ip default-gateway 10.20.99.1
      interface Vlan99
      ip address 10.20.99.12 255.255.255.0
      no shutdown
      interface GigabitEthernet0/1
      ${TRUNK}`],
    ['HQ-D1', `vlan 999
      name NATIVE
      vlan 99
      name MGMT
      vlan 40
      name GUEST
      vlan 30
      name ADMIN
      vlan 20
      name DEV
      vlan 10
      name SALES
      interface Vlan99
      ip address 10.20.99.1 255.255.255.0
      interface Vlan40
      ip address 10.20.40.1 255.255.255.0
      interface Vlan30
      ip address 10.20.30.1 255.255.255.0
      interface Vlan20
      ip address 10.20.20.1 255.255.255.0
      interface Vlan10
      ip address 10.20.10.1 255.255.255.0
      exit
      ip routing
      interface GigabitEthernet0/2
      switchport trunk encapsulation dot1q
      ${TRUNK}
      interface GigabitEthernet0/1
      switchport trunk encapsulation dot1q
      ${TRUNK}`],
  ];
  const id = 'na-05c-hq-svi';
  checkLab(id, alt, [
    { name: 'no ip routing on HQ-D1', steps: drop(alt, 'HQ-D1', 'ip routing\n'), fails: ['p-10-20', 'p-20-30', 'p-30-10', 'p-a1', 'p-a2', 'routing'] },
    { name: 'HQ-A2 without a default gateway', steps: drop(alt, 'HQ-A2', 'ip default-gateway 10.20.99.1\n'), fails: ['mgmt-a2', 'p-a2'] },
    { name: 'HQ-D1 Gi0/2 without trunk encapsulation (trunk mode refused)', steps: edit(alt, 'HQ-D1', 'interface GigabitEthernet0/2\n      switchport trunk encapsulation dot1q\n', 'interface GigabitEthernet0/2\n'), fails: ['allowed-d1', 'nonego-d1', 'p-10-20', 'p-20-30', 'p-30-10', 'p-a1', 'p-a2', 'trunk-d1'] },
    { name: 'no Vlan40 SVI', steps: drop(alt, 'HQ-D1', 'interface Vlan40\n      ip address 10.20.40.1 255.255.255.0\n'), fails: ['svi40'] },
  ]);
}

// ---------------------------------------------------------------- na-06b root placement and link cost
{
  const alt = [
    // priorities instead of the macros; per-VLAN cost on the non-root end only for the VLANs it needs
    ['HQ-D2', `spanning-tree vlan 30,40 priority 24576
      spanning-tree vlan 10,20,99 priority 28672
      interface FastEthernet0/23
      spanning-tree vlan 10,20,99 cost 2
      exit
      spanning-tree mode rapid-pvst`],
    ['HQ-D1', `spanning-tree vlan 10,20,99 priority 24576
      spanning-tree vlan 30,40 priority 28672
      interface FastEthernet0/23
      spanning-tree vlan 30,40 cost 2
      exit
      spanning-tree mode rapid-pvst`],
    // HQ-A2 with the global defaults, HQ-A1 per port
    ['HQ-A2', `spanning-tree portfast default
      spanning-tree portfast bpduguard default
      spanning-tree mode rapid-pvst`],
    ['HQ-A1', `spanning-tree mode rapid-pvst
      interface range fa0/1 - 6
      spanning-tree bpduguard enable
      spanning-tree portfast
      interface range fa0/7 - 18
      spanning-tree bpduguard enable
      spanning-tree portfast`],
  ];
  const id = 'na-06b-root-cost';
  checkLab(id, alt, [
    { name: 'Fa0/23 cost left at 19 on both ends', steps: drop(drop(alt, 'HQ-D2', '\n      spanning-tree vlan 10,20,99 cost 2'), 'HQ-D1', '\n      spanning-tree vlan 30,40 cost 2'), fails: ['a1-alt10', 'a2-alt30', 'd1-rp30', 'd2-rp10'] },
    { name: 'cost only on HQ-D2', steps: drop(alt, 'HQ-D1', '\n      spanning-tree vlan 30,40 cost 2'), fails: ['a2-alt30', 'd1-rp30'] },
    { name: 'HQ-A2 left on PVST', steps: drop(alt, 'HQ-A2', '\n      spanning-tree mode rapid-pvst'), fails: ['mode-all'] },
    { name: 'HQ-A1 without BPDU Guard', steps: edit(edit(alt, 'HQ-A1', 'fa0/1 - 6\n      spanning-tree bpduguard enable\n', 'fa0/1 - 6\n'), 'HQ-A1', 'fa0/7 - 18\n      spanning-tree bpduguard enable\n', 'fa0/7 - 18\n'), fails: ['errdis'] },
  ]);
}

// ---------------------------------------------------------------- na-07b EtherChannel mode mismatch
{
  const alt = [
    ['HQ-D1', `interface FastEthernet0/23
      no channel-group 1 mode on
      channel-group 1 mode active
      interface FastEthernet0/24
      no channel-group 1 mode on
      channel-group 1 mode active
      interface Port-channel1
      spanning-tree vlan 30,40 cost 3`],
    ['HQ-D2', `interface Port-channel1
      spanning-tree vlan 10,20,99 cost 3`],
  ];
  const id = 'na-07b-channel-mismatch';
  checkLab(id, alt, [
    { name: 'HQ-D1 set to passive (passive-passive never bundles)', steps: edit(edit(alt, 'HQ-D1', 'channel-group 1 mode active', 'channel-group 1 mode passive'), 'HQ-D1', 'channel-group 1 mode active', 'channel-group 1 mode passive'), fails: ['allowed-po', 'd1-rp30', 'd2-rp10', 'ec-d1', 'ec-d2', 'member-down', 'trunk-po'] },
    { name: 'no Port-channel cost', steps: drop(drop(alt, 'HQ-D1', '\n      spanning-tree vlan 30,40 cost 3'), 'HQ-D2', '\n      spanning-tree vlan 10,20,99 cost 3'), fails: ['a1-alt10', 'd1-rp30', 'd2-rp10', 'member-down'] },
    { name: 'cost only on HQ-D1', steps: drop(alt, 'HQ-D2', '\n      spanning-tree vlan 10,20,99 cost 3'), fails: ['a1-alt10', 'd2-rp10', 'member-down'] },
    // Po1 inherits nonegotiate from its first member; turning negotiation back on breaks the company standard
    { name: 'HQ-D2 Port-channel set back to negotiate', steps: [...alt, ['HQ-D2', 'interface Port-channel1\nno switchport nonegotiate']], fails: ['nonego-d2'] },
  ]);
}

// ---------------------------------------------------------------- na-09a SVI IPv6 and SLAAC (also the L3 switch SVI IPv6 test)
{
  const alt = [
    ['HQ-D1', `interface Vlan30
      ipv6 address 2001:DB8:20:30::1/64
      ipv6 address FE80::1 link-local
      interface Vlan20
      ipv6 address 2001:DB8:20:20::1/64
      ipv6 address FE80::1 link-local
      interface Vlan10
      ipv6 address 2001:DB8:20:10::1/64
      ipv6 address FE80::1 link-local
      exit
      ipv6 unicast-routing`],
    { host: 'FS1', o: { ipv6: '2001:db8:20:30::10/64', gw6: 'FE80::1' } },
    ...['PC30-2', 'PC20-2', 'PC10-2', 'PC30-1', 'PC20-1', 'PC10-1'].map((pc) => ({ host: pc, o: { ipv6: 'auto' } })),
  ];
  const id = 'na-09a-slaac-linklocal';
  checkLab(id, alt, [
    { name: 'no ipv6 unicast-routing (no RA, no SLAAC, no routing)', steps: drop(alt, 'HQ-D1', '\n      ipv6 unicast-routing'), fails: ['gw6-10-2', 'p6-10-fs1', 'p6-20-fs1', 'p6-30-2', 'slaac-10-1', 'slaac-20-2', 'slaac-30-1', 'v6routing'] },
    { name: 'Vlan20 keeps its EUI-64 link-local address', steps: edit(alt, 'HQ-D1', '2001:DB8:20:20::1/64\n      ipv6 address FE80::1 link-local', '2001:DB8:20:20::1/64'), fails: ['svi20'] },
    { name: 'FS1 on the wrong prefix', steps: hostSet(alt, 'FS1', { ipv6: '2001:db8:20:31::10/64', gw6: 'fe80::1' }), fails: ['fs1-v6', 'nd-d1', 'p6-10-fs1', 'p6-20-fs1', 'p6-30-2', 'p6-fs1-gw10'] },
    { name: 'PC10-1 IPv6 left off', steps: without(alt, (s) => s.host === 'PC10-1'), fails: ['p6-10-fs1', 'slaac-10-1'] },
  ]);
}

// ---------------------------------------------------------------- na-10c HQ layer 2 build
{
  const floor = (ip) => `vlan 10,20,30,40,99,999
      vlan 10
      name SALES
      vlan 20
      name DEV
      vlan 30
      name ADMIN
      vlan 40
      name GUEST
      vlan 99
      name MGMT
      vlan 999
      name NATIVE
      exit
      spanning-tree mode rapid-pvst
      interface range fa0/19 - 23
      shutdown
      interface range fa0/1 - 6
      switchport access vlan 10
      switchport mode access
      interface range fa0/7 - 12
      switchport access vlan 20
      switchport mode access
      interface range fa0/13 - 18
      switchport access vlan 30
      switchport mode access
      interface fa0/24
      switchport access vlan 99
      switchport mode access
      interface gi0/1
      ${TRUNK}
      interface gi0/2
      ${TRUNK}
      interface vlan 99
      ip address ${ip} 255.255.255.0
      exit
      ip default-gateway 10.20.99.1
      spanning-tree portfast default
      spanning-tree portfast bpduguard default`;
  // (the global PortFast defaults go last: given while the uplinks are still dynamic access ports,
  //  BPDU Guard err-disables them, as on a real switch)
  const dist = (root, backup, ip, mode) => `vlan 10
      name SALES
      vlan 20
      name DEV
      vlan 30
      name ADMIN
      vlan 40
      name GUEST
      vlan 99
      name MGMT
      vlan 999
      name NATIVE
      exit
      spanning-tree mode rapid-pvst
      spanning-tree vlan ${root} priority 24576
      spanning-tree vlan ${backup} priority 28672
      interface range gi0/1 - 2
      switchport trunk encapsulation dot1q
      ${TRUNK}
      interface range fa0/23 - 24
      switchport trunk encapsulation dot1q
      ${TRUNK}
      channel-group 1 mode ${mode}
      interface port-channel 1
      switchport nonegotiate
      spanning-tree cost 3
      interface vlan 99
      ip address ${ip} 255.255.255.0`;
  const alt = [
    ['HQ-A2', floor('10.20.99.12')],
    ['HQ-A1', floor('10.20.99.11')],
    ['HQ-D2', `${dist('30,40', '10,20,99', '10.20.99.3', 'passive')}
      exit
      ip default-gateway 10.20.99.1`],
    ['HQ-D1', dist('10,20,99', '30,40', '10.20.99.1', 'active')],
    ['HQ-A2', ['write memory']],
    ['HQ-A1', ['write memory']],
    ['HQ-D2', ['write memory']],
    ['HQ-D1', ['copy run start', '']],
  ];
  const id = 'na-10c-hq-l2-build';
  checkLab(id, alt, [
    { name: 'HQ-A2 not saved', steps: without(alt, isSave('HQ-A2')), fails: ['saved-a2'] },
    { name: 'no Port-channel cost', steps: drop(drop(alt, 'HQ-D1', '\n      spanning-tree cost 3'), 'HQ-D2', '\n      spanning-tree cost 3'), fails: ['alt-a1', 'alt-a2', 'po-rp10', 'po-rp30'] },
    // cost 6 is below the floor path (8), but the floor switch (root cost 4) keeps the designated port toward HQ-D2 (6): the block lands on HQ-D2
    { name: 'Port-channel cost 6 (blocks the HQ-D2 side instead of the floor uplink)', steps: edit(edit(alt, 'HQ-D1', 'spanning-tree cost 3', 'spanning-tree cost 6'), 'HQ-D2', 'spanning-tree cost 3', 'spanning-tree cost 6'), fails: ['alt-a1', 'alt-a2'] },
    { name: 'HQ-A1 unused ports left up', steps: drop(alt, 'HQ-A1', 'interface range fa0/19 - 23\n      shutdown\n'), fails: ['unused-a1'] },
    { name: 'VLAN 99 not allowed on the HQ-A2 uplinks', steps: edit(edit(alt, 'HQ-A2', 'add 30,40,99', 'add 30,40'), 'HQ-A2', 'add 30,40,99', 'add 30,40'), fails: ['allowed-a2', 'p-nms-a2'] },
  ]);
}

// ---------------------------------------------------------------- na-10d HQ layer 3, wireless, IPv6
{
  const alt = [
    { wifi: 'WLC1', o: {
      mgmt: { ip: '10.20.99.5/24', gateway: '10.20.99.1', vlan: 99 },
      ifaces: [
        { name: 'wl-guest', vlan: 40, ip: '10.20.40.5/24', gateway: '10.20.40.1' },
        { name: 'wl-staff', vlan: 10, ip: '10.20.10.5/24', gateway: '10.20.10.1' },
      ],
      radius: [{ ip: '10.20.99.10', port: 1812, secret: 'Radius#Key1' }],
      wlans: [
        { id: 3, profile: 'GUEST-WLAN', ssid: 'NURI-GUEST', security: 'wpa2-psk', psk: 'NuriGuest2026', iface: 'wl-guest' },
        { id: 7, profile: 'STAFF-WLAN', ssid: 'NURI-STAFF', security: 'wpa2-ent', iface: 'wl-staff' },
      ],
    } },
    { wifi: 'LAP2', o: { mode: 'static', ip: '10.20.99.22/24', gateway: '10.20.99.1', wlcIp: '10.20.99.5' } },
    { wifi: 'LAP1', o: { mode: 'static', ip: '10.20.99.21/24', gateway: '10.20.99.1', wlcIp: '10.20.99.5' } },
    ['HQ-A2', 'interface fa0/19\nspanning-tree bpduguard enable\nspanning-tree portfast\nswitchport access vlan 99\nno shutdown'],
    ['HQ-A1', 'interface fa0/19\nspanning-tree bpduguard enable\nspanning-tree portfast\nswitchport access vlan 99\nno shutdown'],
    ['HQ-D1', `interface fa0/1
      switchport trunk encapsulation dot1q
      switchport mode trunk
      switchport nonegotiate
      switchport trunk native vlan 999
      switchport trunk allowed vlan 99
      switchport trunk allowed vlan add 10,40
      exit
      ipv6 unicast-routing
      interface vlan 30
      ip address 10.20.30.1 255.255.255.0
      ipv6 address 2001:db8:20:30::1/64
      ipv6 address fe80::1 link-local
      interface vlan 20
      ip address 10.20.20.1 255.255.255.0
      ipv6 address 2001:db8:20:20::1/64
      ipv6 address fe80::1 link-local
      interface vlan 10
      ip address 10.20.10.1 255.255.255.0
      ipv6 address 2001:db8:20:10::1/64
      ipv6 address fe80::1 link-local
      interface vlan 40
      ip address 10.20.40.1 255.255.255.0
      exit
      ip routing`],
    ...['PC10-1', 'PC20-1', 'PC30-1', 'PC10-2', 'PC20-2', 'PC30-2'].map((pc) => ({ host: pc, o: { ipv6: 'auto' } })),
    ['HQ-A1', ['write memory']],
    ['HQ-A2', ['write memory']],
    ['HQ-D1', ['write memory']],
  ];
  const id = 'na-10d-hq-l3-complete';
  checkLab(id, alt, [
    { name: 'no ip routing on HQ-D1', steps: drop(alt, 'HQ-D1', '\n      exit\n      ip routing'), fails: ['p4-10-20', 'p4-nms-30', 'p4-staff-srv', 'routing'] },
    { name: 'VLAN 99 not allowed to WLC1 (APs cannot reach the controller)', steps: edit(alt, 'HQ-D1', 'switchport trunk allowed vlan 99\n      switchport trunk allowed vlan add 10,40', 'switchport trunk allowed vlan 10,40'), fails: ['guest1', 'guest1-ip', 'lap1', 'lap2', 'p4-guest-gw', 'p4-staff-srv', 'staff1', 'staff1-ip', 'wlc-allowed'] },
    { name: 'LAP2 port left shut down', steps: edit(alt, 'HQ-A2', 'switchport access vlan 99\nno shutdown', 'switchport access vlan 99'), fails: ['guest1', 'guest1-ip', 'lap2', 'p4-guest-gw'] },
    { name: 'HQ-A1 not saved', steps: without(alt, isSave('HQ-A1')), fails: ['saved-a1'] },
  ]);
}
