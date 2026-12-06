// [labs-nb] Verification of the NB pack labs written from the content-pack synopses (content-pack/nb-routing):
//   (a) a second solution written differently from the task text scores 100% (and survives save/load),
//   (b) wrong answers that leave out or alter one key setting fail exactly the expected checks,
//   plus the 누리마켓 chain (nb-01c → nb-03c → nb-04b → nb-05b → nb-06c → nb-07b → nb-08b) and the nb-10c score table.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createNetwork, runCommands } from '../src/index.js';
import { grade } from '../src/grader/index.js';
import { buildLab, applySolution } from '../tools/lab-kit.mjs';

const IDS = [
  'nb-01a-route-lookup', 'nb-01c-hq-edge', 'nb-02b-rip-hopcount', 'nb-03b-ospf-cost-p2p', 'nb-03c-ospf-migration',
  'nb-04b-dhcp-relay', 'nb-05b-pat-portforward', 'nb-06a-acl-wildcard-seq', 'nb-06c-guest-acl', 'nb-07b-hsrp-svi',
  'nb-08b-branch-gre', 'nb-09b-phone-registration-ts', 'nb-10c-n2-assessment',
];
const LABS = Object.fromEntries(await Promise.all(IDS.map(async (id) => [id, (await import(`../labs/src/${id}.mjs`)).default])));

const fresh = (lab) => createNetwork(JSON.parse(JSON.stringify(buildLab(lab).json)));
const failed = (net, lab) => grade(net, lab.checks).results.filter((r) => !r.ok).map((r) => r.id).sort();
const clone = (sol) => JSON.parse(JSON.stringify(sol));
// remove every config line of a device whose trimmed text is one of `lines`
function drop(sol, dev, ...lines) {
  const set = new Set(lines);
  const text = sol.config[dev];
  assert.ok(text != null, `no config for ${dev}`);
  const out = text.split('\n').filter((l) => !set.has(l.trim()));
  assert.ok(out.length < text.split('\n').length, `${dev}: nothing removed for ${lines.join(' | ')}`);
  sol.config[dev] = out.join('\n');
  return sol;
}
// replace one config line (trimmed match) of a device
function swap(sol, dev, from, to) {
  const lines = sol.config[dev].split('\n');
  const i = lines.findIndex((l) => l.trim() === from);
  assert.ok(i >= 0, `${dev}: no line ${from}`);
  lines[i] = to;
  sol.config[dev] = lines.join('\n');
  return sol;
}
const add = (sol, dev, text) => { sol.config[dev] = `${sol.config[dev] || ''}\n${text}`; return sol; };

// ---------------------------------------------------------------- (a) second solutions
const VL = [10, 20, 30, 40, 99];
const ALT = {
  // default route on R3 instead of a host route, exit interface forms for the two equal-cost routes
  'nb-01a-route-lookup': {
    config: {
      R1: 'ip route 10.30.100.0 255.255.255.0 Serial0/1/0\nip route 10.30.100.0 255.255.255.0 GigabitEthernet0/2 10.255.0.6',
      R3: 'ip route 0.0.0.0 0.0.0.0 GigabitEthernet0/0 10.255.0.5',
    },
  },
  // HQ-R1 first, exit interface + next hop forms, short interface names
  'nb-01c-hq-edge': {
    config: {
      'HQ-R1': 'ip route 0.0.0.0 0.0.0.0 203.0.113.1\nip route 10.20.0.0 255.255.0.0 g0/1 10.255.0.6\nip route 10.20.0.0 255.255.0.0 g0/0 10.255.0.2',
      'HQ-D1': 'ip route 0.0.0.0 0.0.0.0 g0/1 10.255.0.1',
      'HQ-D2': 'ip route 0.0.0.0 0.0.0.0 10.255.0.5',
    },
  },
  // exit interface + next hop, and the serial shut / no shut of step 3 left in the history
  'nb-02b-rip-hopcount': {
    config: {
      R3: 'ip route 10.30.10.0 255.255.255.0 GigabitEthernet0/1 10.255.0.5',
      R1: 'interface Serial0/1/0\nshutdown\nno shutdown\nexit\nip route 10.80.10.0 255.255.255.0 GigabitEthernet0/1 10.255.0.2',
    },
  },
  // network type before area, short names, passive set first, cost before OSPF is enabled
  'nb-03b-ospf-cost-p2p': {
    config: Object.fromEntries(['R1', 'R2', 'R3'].map((r) => [r, `router ospf 1
      passive-interface g0/0
      int g0/2
      ${r === 'R2' ? '' : 'ip ospf cost 100'}
      ip ospf network point-to-point
      ip ospf 1 area 0
      int g0/1
      ip ospf network point-to-point
      ip ospf 1 area 0
      int g0/0
      ip ospf 1 area 0
      int lo0
      ip ospf 1 area 0`])),
  },
  // static routes removed first, one wide network statement, short interface names
  'nb-03c-ospf-migration': {
    config: {
      'HQ-D1': 'no ip route 0.0.0.0 0.0.0.0 10.255.0.1\nrouter ospf 1\nrouter-id 10.0.20.2\npassive-interface default\nno passive-interface g0/1\nnetwork 10.0.0.0 0.255.255.255 area 0',
      'HQ-D2': 'no ip route 0.0.0.0 0.0.0.0 10.255.0.5\nrouter ospf 1\nrouter-id 10.0.20.3\npassive-interface default\nno passive-interface g0/1\nnetwork 10.0.0.0 0.255.255.255 area 0',
      'HQ-R1': 'no ip route 10.20.0.0 255.255.0.0 10.255.0.2\nno ip route 10.20.0.0 255.255.0.0 10.255.0.6\nrouter ospf 1\nrouter-id 10.0.20.1\ndefault-information originate\npassive-interface default\nno passive-interface g0/0\nno passive-interface g0/1\nnetwork 10.0.0.0 0.255.255.255 area 0',
    },
  },
  // other pool names, exclusions split in two, domain name added, relays first and PCs switched before the pools exist
  'nb-04b-dhcp-relay': {
    hosts: { 'PC-40': { dhcp: true }, 'PC-30': { dhcp: true }, 'PC-20': { dhcp: true }, 'PC-10': { dhcp: true } },
    config: {
      'HQ-D2': [40, 30, 20, 10].map((v) => `int vlan ${v}\nip helper-address 10.0.20.1`).join('\n'),
      'HQ-D1': [10, 20, 30, 40].map((v) => `int vlan ${v}\nip helper-address 10.0.20.1`).join('\n'),
      'HQ-R1': [10, 20, 30, 40].map((v) => `ip dhcp excluded-address 10.20.${v}.1 10.20.${v}.5
        ip dhcp excluded-address 10.20.${v}.6 10.20.${v}.10
        ip dhcp pool HQ-${v}
        dns-server 203.0.113.200
        default-router 10.20.${v}.1
        domain-name hq.nurimarket.example
        network 10.20.${v}.0 255.255.255.0`).join('\n'),
    },
  },
  // straight to PAT (the final state does not keep the pool phase), port name www, short interface names
  'nb-05b-pat-portforward': {
    config: {
      'HQ-R1': `access-list 1 permit 10.20.0.0 0.0.255.255
        ip nat inside source list 1 interface g0/2 overload
        ip nat inside source static tcp 10.20.30.5 80 192.0.2.10 80
        int g0/2
        ip nat outside
        int g0/1
        ip nat inside
        int g0/0
        ip nat inside`,
    },
  },
  // explicit eq 80, permit without the host keyword, interface applied before the ACL exists
  'nb-06a-acl-wildcard-seq': {
    config: {
      R1: `interface g0/1
        ip access-group PRN-ALLOW out
        exit
        ip access-list extended SRV-IN
        no 40
        5 deny tcp host 10.20.10.70 host 10.20.100.80 eq 80
        exit
        ip access-list standard PRN-ALLOW
        remark printer policy - first 64 sales addresses and .200
        permit 10.20.10.0 0.0.0.63
        permit 10.20.10.200`,
    },
  },
  // port numbers instead of names, VTY filter first, ACL created after it is applied
  'nb-06c-guest-acl': {
    config: Object.fromEntries(['HQ-R1', 'HQ-D1', 'HQ-D2'].map((d) => [d, `line vty 0 4
      access-class MGMT-ONLY in
      exit
      ip access-list standard MGMT-ONLY
      permit 10.20.99.0 0.0.0.255
      ${d === 'HQ-R1' ? '' : `exit
      interface vlan 40
      ip access-group GUEST-IN in
      exit
      ip access-list extended GUEST-IN
      permit udp any any eq 67
      permit udp any any eq 53
      deny ip any 10.0.0.0 0.255.255.255
      permit ip any any`}`])),
  },
  // track objects with decrement, HSRP before the address change, Standby side first
  'nb-07b-hsrp-svi': {
    config: {
      'HQ-D2': `track 1 interface GigabitEthernet0/1 line-protocol
        ${VL.map((v) => `interface vlan ${v}\nstandby version 2\nstandby ${v} ip 10.20.${v}.1\nstandby ${v} preempt${[20, 40].includes(v) ? `\nstandby ${v} priority 110\nstandby ${v} track 1 decrement 20` : ''}`).join('\n')}`,
      'HQ-D1': `track 1 interface GigabitEthernet0/1 line-protocol
        ${VL.map((v) => `interface vlan ${v}\nstandby version 2\nstandby ${v} ip 10.20.${v}.1\nstandby ${v} preempt${[10, 30, 99].includes(v) ? `\nstandby ${v} priority 110\nstandby ${v} track 1 decrement 20` : ''}\nip address 10.20.${v}.2 255.255.255.0`).join('\n')}`,
    },
  },
  // tunnel source as an address, interface-mode OSPF on BS-R1, PAT ACL for the whole Busan /16
  'nb-08b-branch-gre': {
    config: {
      'HQ-R1': 'interface Tunnel0\nip address 10.255.1.1 255.255.255.252\ntunnel source 203.0.113.2\ntunnel destination 203.0.113.6\nip ospf 1 area 0\nexit\nrouter ospf 1\nno passive-interface Tunnel0',
      'BS-R1': `interface Serial0/1/0
        encapsulation ppp
        ppp authentication chap
        exit
        username ISP1 password nuriBusan30
        ip route 0.0.0.0 0.0.0.0 Serial0/1/0 203.0.113.5
        access-list 1 permit 10.30.0.0 0.0.255.255
        interface Serial0/1/0
        ip nat outside
        interface g0/0
        ip nat inside
        ip ospf 1 area 0
        interface lo0
        ip ospf 1 area 0
        interface Tunnel0
        ip address 10.255.1.2 255.255.255.252
        tunnel source 203.0.113.6
        tunnel destination 203.0.113.2
        ip ospf 1 area 0
        exit
        ip nat inside source list 1 interface Serial0/1/0 overload
        router ospf 1
        router-id 10.0.30.1
        passive-interface g0/0`,
    },
  },
  // other command forms for the three fixes
  'nb-09b-phone-registration-ts': {
    config: {
      SW1: 'interface fa0/2\ncdp enable\ninterface fa0/1\nno power inline never',
      CME: 'ip dhcp pool VOICE\noption 150 ip 10.20.50.1',
    },
  },
};

// nb-10c: a second build written differently (interface-mode OSPF on the distribution switches, track objects,
// port numbers in GUEST-IN, tunnel source as an address, BS-R1 PAT on the /16, copy run start with its prompt)
function altDist(dev, me, up, net) {
  const act = dev === 'HQ-D1' ? [10, 30, 99] : [20, 40];
  return `ip routing
    track 5 interface GigabitEthernet0/1 line-protocol
    ip access-list extended GUEST-IN
    permit udp any any eq 67
    permit udp any any eq 53
    deny ip any 10.0.0.0 0.255.255.255
    permit ip any any
    exit
    interface g0/1
    no switchport
    ip address ${up} 255.255.255.252
    ip ospf 1 area 0
    no shutdown
    interface lo0
    ip address 10.0.20.${me} 255.255.255.255
    ip ospf 1 area 0
    ${VL.map((v) => `interface vlan ${v}
      ip address 10.20.${v}.${me} 255.255.255.0
      ip ospf 1 area 0
      standby version 2
      standby ${v} ip 10.20.${v}.1
      standby ${v} preempt
      ${act.includes(v) ? `standby ${v} priority 110\nstandby ${v} track 5 decrement 20` : ''}
      ${v === 99 ? '' : 'ip helper-address 10.0.20.1'}
      ${v === 40 ? 'ip access-group GUEST-IN in' : ''}
      no shutdown`).join('\n')}
    router ospf 1
    router-id 10.0.20.${me}
    passive-interface default
    no passive-interface g0/1
    exit
    ip domain-name hq.nurimarket.example
    username netadmin secret NuriOps2026
    crypto key generate rsa modulus 1024
    ip ssh version 2
    ip access-list standard MGMT-ONLY
    permit 10.20.99.0 0.0.0.255
    line vty 0 4
    transport input ssh
    login local
    access-class MGMT-ONLY in`;
}
ALT['nb-10c-n2-assessment'] = {
  config: {
    'BS-R1': `interface lo0
      ip address 10.0.30.1 255.255.255.255
      interface g0/0
      ip address 10.30.10.1 255.255.255.0
      ip nat inside
      no shutdown
      interface s0/1/0
      ip address 203.0.113.6 255.255.255.252
      encapsulation ppp
      ppp authentication chap
      ip nat outside
      no shutdown
      exit
      username ISP1 password nuriBusan30
      ip route 0.0.0.0 0.0.0.0 203.0.113.5
      access-list 1 permit 10.30.0.0 0.0.255.255
      ip nat inside source list 1 interface s0/1/0 overload
      interface Tunnel0
      ip address 10.255.1.2 255.255.255.252
      tunnel source 203.0.113.6
      tunnel destination 203.0.113.2
      exit
      router ospf 1
      router-id 10.0.30.1
      passive-interface g0/0
      network 10.0.30.1 0.0.0.0 area 0
      network 10.30.10.0 0.0.0.255 area 0
      network 10.255.1.0 0.0.0.3 area 0`,
    'HQ-D1': altDist('HQ-D1', 2, '10.255.0.2'),
    'HQ-D2': altDist('HQ-D2', 3, '10.255.0.6'),
    'HQ-R1': `interface lo0
      ip address 10.0.20.1 255.255.255.255
      interface g0/0
      ip address 10.255.0.1 255.255.255.252
      ip nat inside
      no shutdown
      interface g0/1
      ip address 10.255.0.5 255.255.255.252
      ip nat inside
      no shutdown
      interface g0/2
      ip address 203.0.113.2 255.255.255.252
      ip nat outside
      no shutdown
      interface Tunnel0
      ip address 10.255.1.1 255.255.255.252
      tunnel source 203.0.113.2
      tunnel destination 203.0.113.6
      exit
      ip route 0.0.0.0 0.0.0.0 g0/2 203.0.113.1
      router ospf 1
      router-id 10.0.20.1
      passive-interface default
      no passive-interface g0/0
      no passive-interface g0/1
      no passive-interface Tunnel0
      network 10.255.0.0 0.0.0.3 area 0
      network 10.255.0.4 0.0.0.3 area 0
      network 10.255.1.0 0.0.0.3 area 0
      network 10.0.20.1 0.0.0.0 area 0
      default-information originate
      exit
      ip dhcp excluded-address 10.20.10.1 10.20.10.10
      ip dhcp excluded-address 10.20.20.1 10.20.20.10
      ip dhcp excluded-address 10.20.30.1 10.20.30.10
      ip dhcp excluded-address 10.20.40.1 10.20.40.10
      ${[10, 20, 30, 40].map((v) => `ip dhcp pool P${v}\nnetwork 10.20.${v}.0 255.255.255.0\ndefault-router 10.20.${v}.1\ndns-server 203.0.113.200`).join('\n')}
      exit
      access-list 1 permit 10.20.0.0 0.0.255.255
      ip nat inside source static tcp 10.20.30.5 80 192.0.2.10 80
      ip nat inside source list 1 interface g0/2 overload
      ip domain-name hq.nurimarket.example
      username netadmin secret NuriOps2026
      crypto key generate rsa modulus 1024
      ip ssh version 2
      ip access-list standard MGMT-ONLY
      permit 10.20.99.0 0.0.0.255
      line vty 0 4
      login local
      transport input ssh
      access-class MGMT-ONLY in`,
  },
  // the PCs took leases while the pools were half built (network line first): renew them, then save
  hosts: { 'PC-10': { dhcp: true }, 'PC-20': { dhcp: true }, 'PC-30': { dhcp: true }, 'PC-40': { dhcp: true } },
  steps: ['BS-R1', 'HQ-D2', 'HQ-D1', 'HQ-R1'].map((d) => ({ device: d, exec: ['copy running-config startup-config', ''] })),
};

for (const id of IDS) {
  test(`labs-nb ${id}: second solution scores 100% and survives reload`, () => {
    const lab = LABS[id];
    const net = fresh(lab);
    applySolution(net, ALT[id]);
    assert.deepEqual(failed(net, lab), []);
    assert.deepEqual(failed(createNetwork(JSON.parse(JSON.stringify(net.toJSON()))), lab), [], 'after reload');
  });
}

// ---------------------------------------------------------------- (b) wrong answers
// [lab id, description, (solution clone) => mutated solution, expected failing check ids]
const MUTATIONS = [
  ['nb-01a-route-lookup', 'no return route on R3', (s) => { delete s.config.R3; return s; }, ['p-r3', 'p-r3-back', 'p-srv']],
  ['nb-01a-route-lookup', 'server range only via R3', (s) => drop(s, 'R1', 'ip route 10.30.100.0 255.255.255.0 10.255.0.10'), ['ecmp']],
  ['nb-01a-route-lookup', 'summary route deleted', (s) => add(s, 'R1', 'no ip route 10.30.0.0 255.255.0.0 10.255.0.2'), ['keep']],
  ['nb-01c-hq-edge', 'summary with one next hop', (s) => drop(s, 'HQ-R1', 'ip route 10.20.0.0 255.255.0.0 10.255.0.6'), ['ecmp']],
  ['nb-01c-hq-edge', '/24 routes instead of the summary', (s) => { s.config['HQ-R1'] = 'ip route 10.20.10.0 255.255.255.0 10.255.0.2\nip route 10.20.10.0 255.255.255.0 10.255.0.6\nip route 10.20.20.0 255.255.255.0 10.255.0.2\nip route 10.20.20.0 255.255.255.0 10.255.0.6\nip route 0.0.0.0 0.0.0.0 203.0.113.1'; return s; }, ['ecmp', 'no-24', 'summary']],
  ['nb-01c-hq-edge', 'HQ-D2 without default route', (s) => { delete s.config['HQ-D2']; return s; }, ['d2-default', 'd2-next']],
  ['nb-01c-hq-edge', 'HQ-R1 without default route', (s) => drop(s, 'HQ-R1', 'ip route 0.0.0.0 0.0.0.0 203.0.113.1'), ['r1-default']],
  ['nb-02b-rip-hopcount', 'no static route on R3', (s) => { delete s.config.R3; return s; }, ['r3-static', 'trace-back']],
  ['nb-02b-rip-hopcount', 'R1 static route via R4', (s) => swap(s, 'R1', 'ip route 10.80.10.0 255.255.255.0 10.255.0.2', 'ip route 10.80.10.0 255.255.255.0 10.255.0.10'), ['r1-static', 'trace-go']],
  ['nb-02b-rip-hopcount', 'serial left shut down', (s) => add(s, 'R1', 'interface Serial0/1/0\nshutdown'), ['serial-up']],
  ['nb-03b-ospf-cost-p2p', 'cost raised on R1 only', (s) => drop(s, 'R3', 'ip ospf cost 100'), ['p2p-type', 'r3-path']],
  ['nb-03b-ospf-cost-p2p', 'R1–R2 link left broadcast', (s) => add(add(s, 'R1', 'interface GigabitEthernet0/1\nno ip ospf network point-to-point'), 'R2', 'interface GigabitEthernet0/1\nno ip ospf network point-to-point'), ['p2p-r1', 'p2p-r2']],
  ['nb-03b-ospf-cost-p2p', 'router-id set by hand on R1', (s) => add(s, 'R1', 'router ospf 1\nrouter-id 1.1.1.1'), ['p2p-r2', 'rid-r1']],
  ['nb-03b-ospf-cost-p2p', 'LAN not passive on R1', (s) => add(s, 'R1', 'router ospf 1\nno passive-interface GigabitEthernet0/0'), ['lan-passive']],
  ['nb-03c-ospf-migration', 'HQ-D1 static default kept', (s) => drop(s, 'HQ-D1', 'no ip route 0.0.0.0 0.0.0.0 10.255.0.1'), ['d1-def', 'd1-static-gone']],
  ['nb-03c-ospf-migration', 'default route not originated', (s) => drop(s, 'HQ-R1', 'default-information originate'), ['d1-def', 'd2-def', 'p10', 'p20']],
  ['nb-03c-ospf-migration', 'distribution SVIs not passive', (s) => drop(drop(s, 'HQ-D1', 'passive-interface default'), 'HQ-D2', 'passive-interface default'), ['pdef-d1', 'pdef-d2', 'svi-nonbr']],
  ['nb-03c-ospf-migration', 'HQ-R1 /16 static kept', (s) => drop(s, 'HQ-R1', 'no ip route 10.20.0.0 255.255.0.0 10.255.0.2', 'no ip route 10.20.0.0 255.255.0.0 10.255.0.6'), ['r1-static-gone']],
  ['nb-04b-dhcp-relay', 'HQ-D2 without the VLAN 20 relay', (s) => { s.config['HQ-D2'] = s.config['HQ-D2'].replace('interface Vlan20\nip helper-address 10.0.20.1', ''); return s; }, ['helper-d2', 'relay-d2']],
  ['nb-04b-dhcp-relay', 'pools without DNS server', (s) => { s.config['HQ-R1'] = s.config['HQ-R1'].split('\n').filter((l) => !/dns-server/.test(l)).join('\n'); return s; }, ['opts']],
  ['nb-04b-dhcp-relay', 'no VLAN 40 pool', (s) => drop(s, 'HQ-R1', 'ip dhcp pool VLAN40', 'network 10.20.40.0 255.255.255.0', 'default-router 10.20.40.1'), ['binding', 'p40-p10', 'pc40']],
  ['nb-05b-pat-portforward', 'pool NAT left without overload', (s) => drop(s, 'HQ-R1', 'no ip nat inside source list 1 pool HQ-POOL', 'ip nat inside source list 1 interface GigabitEthernet0/2 overload'), ['no-pool-rule', 'p30', 'p40', 'pat', 'xlate']],
  ['nb-05b-pat-portforward', 'no port forwarding', (s) => drop(s, 'HQ-R1', 'ip nat inside source static tcp 10.20.30.5 80 192.0.2.10 80'), ['pf-entry', 'pf-http']],
  ['nb-05b-pat-portforward', 'whole server published (static NAT)', (s) => swap(s, 'HQ-R1', 'ip nat inside source static tcp 10.20.30.5 80 192.0.2.10 80', 'ip nat inside source static 10.20.30.5 192.0.2.10'), ['pf-entry', 'pf-only80']],
  ['nb-05b-pat-portforward', 'Gi0/1 not inside', (s) => drop(s, 'HQ-R1', 'interface GigabitEthernet0/1'), ['in-g1']],
  ['nb-06a-acl-wildcard-seq', 'wildcard 0.0.0.127', (s) => swap(s, 'R1', 'permit 10.20.10.0 0.0.0.63', 'permit 10.20.10.0 0.0.0.127'), ['prn-b', 'prn-wild']],
  ['nb-06a-acl-wildcard-seq', 'deny appended as 50', (s) => swap(s, 'R1', '5 deny tcp host 10.20.10.70 host 10.20.100.80 eq www', '50 deny tcp host 10.20.10.70 host 10.20.100.80 eq www'), ['seq5', 'web-b']],
  ['nb-06a-acl-wildcard-seq', 'unreachable entry kept', (s) => drop(s, 'R1', 'no 40'), ['del40']],
  ['nb-06a-acl-wildcard-seq', 'printer ACL inbound', (s) => swap(s, 'R1', 'ip access-group PRN-ALLOW out', 'ip access-group PRN-ALLOW in'), ['prn-a', 'prn-d', 'prn-where']],
  ['nb-06c-guest-acl', 'GUEST-IN without the 10/8 deny', (s) => { for (const d of ['HQ-D1', 'HQ-D2']) drop(s, d, 'deny ip any 10.0.0.0 0.255.255.255'); return s; }, ['guest-r1', 'guest-staff', 'guest-web', 'order-d1', 'order-d2']],
  // the ACL ends with "permit ip any any", so DISCOVER (to 255.255.255.255) passes without the bootps line, as on IOS
  ['nb-06c-guest-acl', 'GUEST-IN without the bootps line', (s) => { for (const d of ['HQ-D1', 'HQ-D2']) drop(s, d, 'permit udp any any eq bootps'); return s; }, ['order-d1', 'order-d2']],
  ['nb-06c-guest-acl', 'GUEST-IN not applied on HQ-D2', (s) => drop(s, 'HQ-D2', 'ip access-group GUEST-IN in'), ['acl-d2']],
  ['nb-06c-guest-acl', 'HQ-R1 vty without access-class', (s) => drop(s, 'HQ-R1', 'access-class MGMT-ONLY in'), ['ssh-staff-r1', 'vty-r1']],
  ['nb-06c-guest-acl', 'MGMT-ONLY lists the sales VLAN', (s) => { for (const d of ['HQ-R1', 'HQ-D1', 'HQ-D2']) swap(s, d, 'permit 10.20.99.0 0.0.0.255', 'permit 10.20.10.0 0.0.0.255'); return s; }, ['ssh-mgmt-d1', 'ssh-mgmt-r1', 'ssh-staff-r1']],
  ['nb-07b-hsrp-svi', 'HQ-D1 without uplink tracking', (s) => { s.config['HQ-D1'] = s.config['HQ-D1'].split('\n').filter((l) => !/ track /.test(` ${l.trim()} `)).join('\n'); return s; }, ['fo-d1-up']],
  ['nb-07b-hsrp-svi', 'HQ-D2 VLAN 20 default priority', (s) => drop(s, 'HQ-D2', 'standby 20 priority 110'), ['act-d2-20', 'stby-d1']],
  ['nb-07b-hsrp-svi', 'HQ-D1 without preempt', (s) => { s.config['HQ-D1'] = s.config['HQ-D1'].split('\n').filter((l) => !/preempt$/.test(l.trim())).join('\n'); return s; }, ['act-d1-10', 'act-d1-30', 'act-d1-99', 'fo-back', 'fo-d2-up', 'stby-d1']],
  ['nb-07b-hsrp-svi', 'HQ-D1 keeps .1 on the SVIs', (s) => { s.config['HQ-D1'] = s.config['HQ-D1'].split('\n').filter((l) => !/^ip address/.test(l.trim())).join('\n'); return s; }, ['d1-addr', 'fo-d1-up']],
  ['nb-08b-branch-gre', 'BS-R1 without the CHAP user', (s) => drop(s, 'BS-R1', 'username ISP1 password nuriBusan30'), ['bs-default', 'bs-hq', 'bs-inet', 'bs-lcp', 'bs-pat', 'bs-serial', 'd1-bs', 'nbr-r1', 'p-bs-hq', 'p-hq-bs', 'trace', 'tun-bs', 'tun-ping']], // serial down: no route to the tunnel destination, Tunnel0 up/down (Cisco 118361)
  ['nb-08b-branch-gre', 'HQ-R1 Tunnel0 left passive', (s) => drop(s, 'HQ-R1', 'no passive-interface Tunnel0'), ['bs-hq', 'd1-bs', 'nbr-r1', 'p-bs-hq', 'p-hq-bs', 'trace']],
  ['nb-08b-branch-gre', 'Busan LAN not passive', (s) => drop(s, 'BS-R1', 'passive-interface GigabitEthernet0/0'), ['bs-passive']],
  ['nb-08b-branch-gre', 'public link put into OSPF on HQ-R1', (s) => add(s, 'HQ-R1', 'router ospf 1\nnetwork 203.0.113.0 0.0.0.3 area 0'), ['bs-hq', 'd1-bs', 'hq-nopub', 'nbr-r1', 'p-bs-hq', 'p-hq-bs', 'trace', 'tun-bs', 'tun-ping']], // recursive routing: BS-R1 Tunnel0 disabled (%TUN-5-RECURDOWN, Cisco 22327)
  ['nb-08b-branch-gre', 'no PAT on BS-R1', (s) => drop(s, 'BS-R1', 'ip nat inside source list 1 interface Serial0/1/0 overload'), ['bs-inet', 'bs-pat']],
  ['nb-09b-phone-registration-ts', 'PoE left off', (s) => drop(s, 'SW1', 'power inline auto'), ['call12', 'call31', 'pc1-ip', 'pc1-ping', 'ph1', 'ph1-ip']],
  ['nb-09b-phone-registration-ts', 'CDP left off on Fa0/2', (s) => drop(s, 'SW1', 'cdp enable'), ['call12', 'call23', 'ph2']],
  ['nb-09b-phone-registration-ts', 'option 150 not fixed', (s) => { delete s.config.CME; return s; }, ['call12', 'call23', 'call31', 'opt150', 'ph1', 'ph2', 'ph3']],
  ['nb-10c-n2-assessment', 'default route not originated', (s) => drop(s, 'HQ-R1', 'default-information originate'), ['def-d1', 'def-d2', 'fo-d1', 'fo-d2', 'guest-d1', 'guest-inet', 'inet-10', 'inet-30', 'pat', 'pf-http']],
  ['nb-10c-n2-assessment', 'GUEST-IN not applied on HQ-D2', (s) => { s.config['HQ-D2'] = s.config['HQ-D2'].split('\n').filter((l) => l.trim() !== 'ip access-group GUEST-IN in').join('\n'); return s; }, ['guest-staff', 'guest-web']],
  ['nb-10c-n2-assessment', 'HQ-D1 without uplink tracking', (s) => { s.config['HQ-D1'] = s.config['HQ-D1'].split('\n').filter((l) => !/ track /.test(` ${l.trim()} `)).join('\n'); return s; }, ['fo-d1']],
  ['nb-10c-n2-assessment', 'BS-R1 not saved', (s) => { s.steps = s.steps.filter((x) => x.device !== 'BS-R1'); return s; }, ['saved-bs']],
];

for (const [id, what, mutate, expected] of MUTATIONS) {
  test(`labs-nb ${id}: wrong answer (${what}) fails only its checks`, () => {
    const lab = LABS[id];
    const net = fresh(lab);
    applySolution(net, mutate(clone(lab.solution)));
    const got = failed(net, lab);
    if (process.env.LABS_NB_PRINT) console.log(JSON.stringify([id, what, got]));
    assert.deepEqual(got, [...expected].sort());
  });
}

// ---------------------------------------------------------------- chain and score table
const CHAIN = ['nb-01c-hq-edge', 'nb-03c-ospf-migration', 'nb-04b-dhcp-relay', 'nb-05b-pat-portforward', 'nb-06c-guest-acl', 'nb-07b-hsrp-svi', 'nb-08b-branch-gre'];

test('labs-nb 누리마켓 chain: each lab starts from the previous lab solved', () => {
  for (let i = 1; i < CHAIN.length; i++) {
    const start = fresh(LABS[CHAIN[i]]);
    const prev = fresh(LABS[CHAIN[i - 1]]);
    applySolution(prev, LABS[CHAIN[i - 1]].solution);
    for (const d of prev.devices.values()) {
      if (d.isHost) continue;
      // the next lab may add devices and settings (SSH in nb-06c, ISP1's Busan line in nb-08b), never take them away
      const before = runCommands(prev, d.id, ['show running-config']).split('\n').filter((l) => l.trim() && !/^(!|Building|Current)/.test(l));
      const after = new Set(runCommands(start, d.id, ['show running-config']).split('\n'));
      for (const l of before) assert.ok(after.has(l), `${CHAIN[i]} ${d.id}: lost "${l}"`);
    }
  }
});

test('labs-nb 누리마켓 chain: the end of the chain still passes the earlier labs\' lasting checks', () => {
  const net = fresh(LABS['nb-08b-branch-gre']);
  applySolution(net, LABS['nb-08b-branch-gre'].solution);
  // nb-06c (guest isolation, VTY) and nb-07b (HSRP, fail-over) must survive the branch build
  assert.deepEqual(failed(net, LABS['nb-06c-guest-acl']), []);
  assert.deepEqual(failed(net, LABS['nb-07b-hsrp-svi']), []);
});

test('labs-nb nb-10c score table: 100 points, every check in a listed part, table matches the checks', () => {
  const lab = LABS['nb-10c-n2-assessment'];
  assert.equal(lab.checks.reduce((a, c) => a + (c.points ?? 1), 0), 100);
  assert.equal(new Set(lab.checks.map((c) => c.id)).size, lab.checks.length);
  const rows = [...lab.task.matchAll(/^\| (\d\. [^|]+) \| (\d+) \|$/gm)];
  assert.equal(rows.length, 6);
  assert.equal(rows.reduce((a, r) => a + Number(r[2]), 0), 100);
  for (const c of lab.checks) assert.ok(c.part, `${c.id} has no part`);
  assert.match(lab.task, /\| 합계 \| 100 \|/);
});

test('labs-nb check ids are unique in every lab and task texts keep particles attached', () => {
  for (const id of IDS) {
    const lab = LABS[id];
    assert.equal(new Set(lab.checks.map((c) => c.id)).size, lab.checks.length, id);
    assert.equal(lab.track, 'NB 라우팅·서비스', id);
    assert.doesNotMatch(lab.task, /[A-Za-z0-9`] (은|는|이|가|을|를|의|에|로|으로|와|과)(\s|[,.])/, id);
  }
});
