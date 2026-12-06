// [threat] Labs built on the test host (NH 2-3, NH 3-4): the start scores < 100%, the reference solution and a
// second solution written from the task text score 100% (also after save/load), and wrong answers that leave out
// or alter one defence fail exactly the checks tied to it (the threatSim check of that scenario among them).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createNetwork } from '../src/index.js';
import { grade } from '../src/grader/index.js';
import { buildLab, applySolution } from '../tools/lab-kit.mjs';

const IDS = ['nh-02c-threat-sim-access', 'nh-03d-threat-sim-dhcp-arp'];
const LABS = Object.fromEntries(await Promise.all(IDS.map(async (id) => [id, (await import(`../labs/src/${id}.mjs`)).default])));

const fresh = (lab) => createNetwork(JSON.parse(JSON.stringify(buildLab(lab).json)));
const failed = (net, lab) => grade(net, lab.checks).results.filter((r) => !r.ok).map((r) => r.id).sort();
const clone = (sol) => JSON.parse(JSON.stringify(sol));
function drop(sol, dev, ...lines) {
  const set = new Set(lines);
  const text = sol.config[dev];
  const out = text.split('\n').filter((l) => !set.has(l.trim()));
  assert.ok(out.length < text.split('\n').length, `${dev}: nothing removed for ${lines.join(' | ')}`);
  sol.config[dev] = out.join('\n');
  return sol;
}
function swap(sol, dev, from, to) {
  assert.ok(sol.config[dev]?.includes(from), `${dev}: "${from}" not found`);
  sol.config[dev] = sol.config[dev].replace(from, to);
  return sol;
}

const ALT = {
  // root guard instead of BPDU Guard, PortFast and the port security limit in another order, violation restrict
  'nh-02c-threat-sim-access': {
    config: {
      'HQ-D1': `vlan 999
        name NATIVE
        interface Gi0/1
        switchport trunk native vlan 999`,
      'HQ-A1': `vlan 999
        name NATIVE
        exit
        interface Gi0/1
        switchport trunk native vlan 999
        interface range Fa0/1 - 24
        switchport mode access
        switchport port-security maximum 2
        switchport port-security violation restrict
        switchport port-security
        spanning-tree guard root
        spanning-tree portfast`,
    },
  },
  // option 82 trusted on the server side, IP Source Guard in two ranges, binding written with Fa0/10 and upper-case MAC
  'nh-03d-threat-sim-dhcp-arp': {
    config: {
      'HQ-D1': `interface vlan 10
        ip dhcp relay information trusted`,
      'HQ-A1': `interface Gi0/1
        ip arp inspection trust
        ip dhcp snooping trust
        exit
        ip dhcp snooping vlan 10
        ip dhcp snooping
        ip arp inspection vlan 10
        interface range Fa0/1 - 12
        ip verify source
        interface range Fa0/13 - 24
        ip verify source
        exit
        ip source binding 000E.9C4F.1801 vlan 10 10.20.10.20 interface Fa0/10`,
    },
    hosts: { TH1: { dhcp: true }, 'SALES-2': { dhcp: true }, 'SALES-1': { dhcp: true } },
  },
};

for (const id of IDS) {
  test(`labs-threatsim ${id}: start < 100%, solution and second solution 100%, also after reload`, () => {
    const lab = LABS[id];
    assert.ok(grade(fresh(lab), lab.checks).percent < 100);
    for (const [name, sol] of [['solution', lab.solution], ['alt', ALT[id]]]) {
      const net = fresh(lab);
      applySolution(net, clone(sol));
      assert.deepEqual(failed(net, lab), [], `${name}`);
      const again = createNetwork(JSON.parse(JSON.stringify(net.toJSON())));
      assert.deepEqual(failed(again, lab), [], `${name} after reload`);
    }
  });
}

const MUTATIONS = [
  ['nh-02c-threat-sim-access', 'no BPDU Guard', (s) => drop(s, 'HQ-A1', 'spanning-tree bpduguard enable'), ['stp-1', 'ts-stp']],
  ['nh-02c-threat-sim-access', 'native VLAN left at 10', (s) => drop(drop(s, 'HQ-A1', 'switchport trunk native vlan 999'), 'HQ-D1', 'switchport trunk native vlan 999'), ['native-a1', 'native-d1', 'ts-dtag']],
  ['nh-02c-threat-sim-access', 'port security allows 100 addresses (more than the pool)', (s) => swap(s, 'HQ-A1', 'switchport port-security maximum 2', 'switchport port-security maximum 100'), ['psec-1', 'ts-dhcp']],
  ['nh-02c-threat-sim-access', 'no port security', (s) => drop(s, 'HQ-A1', 'switchport port-security', 'switchport port-security maximum 2'), ['psec-1', 'ts-dhcp', 'ts-mac']],
  // port security is refused on a dynamic port (as on IOS), so the port-security checks fail as well
  ['nh-02c-threat-sim-access', 'ports left dynamic', (s) => drop(s, 'HQ-A1', 'switchport mode access', 'switchport nonegotiate'), ['access-1', 'psec-1', 'ts-dhcp', 'ts-mac', 'ts-trunk']],
  ['nh-03d-threat-sim-dhcp-arp', 'TH1 port trusted for snooping', (s) => { s.config['HQ-A1'] += '\ninterface FastEthernet0/24\nip dhcp snooping trust'; return s; }, ['ts-dhcp', 'untrusted-th']],
  ['nh-03d-threat-sim-dhcp-arp', 'no DAI', (s) => drop(s, 'HQ-A1', 'ip arp inspection vlan 10'), ['dai-on', 'ts-arp']],
  ['nh-03d-threat-sim-dhcp-arp', 'IP Source Guard only up to Fa0/23', (s) => swap(s, 'HQ-A1', 'interface range FastEthernet0/1 - 24', 'interface range FastEthernet0/1 - 23'), ['ipsg', 'ts-ip']],
  ['nh-03d-threat-sim-dhcp-arp', 'no binding for the printer', (s) => drop(s, 'HQ-A1', 'ip source binding 000e.9c4f.1801 vlan 10 10.20.10.20 interface FastEthernet0/10'), ['p-prn', 'static-bind']],
];

for (const [id, what, mutate, expected] of MUTATIONS) {
  test(`labs-threatsim ${id}: wrong answer (${what}) fails only its checks`, () => {
    const lab = LABS[id];
    const net = fresh(lab);
    applySolution(net, mutate(clone(lab.solution)));
    const got = failed(net, lab);
    if (process.env.LABS_PRINT) console.log(JSON.stringify([id, what, got]));
    assert.deepEqual(got, [...expected].sort());
  });
}
