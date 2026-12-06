// [asa] Lab nh-04d-asa-edge: the factory-default ASA fails every check (deny checks are paired with their allow
// partner so they are not free), the reference solution and a second solution written from the task text score
// 100% and survive save/load, and wrong answers fail exactly the checks tied to the mistake.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createNetwork } from '../src/index.js';
import { grade } from '../src/grader/index.js';
import { buildLab, applySolution } from '../tools/lab-kit.mjs';
import lab from '../labs/src/nh-04d-asa-edge.mjs';

const fresh = () => createNetwork(JSON.parse(JSON.stringify(buildLab(lab).json)));
const failed = (net) => grade(net, lab.checks).results.filter((r) => !r.ok).map((r) => r.id).sort();
const reload = (net) => createNetwork(JSON.parse(JSON.stringify(net.toJSON())));
const clone = (sol) => JSON.parse(JSON.stringify(sol));
function swap(sol, from, to) {
  assert.ok(sol.config['HQ-FW1'].includes(from), `"${from}" not found`);
  sol.config['HQ-FW1'] = sol.config['HQ-FW1'].replace(from, to);
  return sol;
}

test('labs-asa nh-04d: the factory-default ASA scores 0 (no free points for deny checks)', () => {
  const net = fresh();
  const r = grade(net, lab.checks);
  assert.equal(r.score, 0);
  assert.deepEqual(failed(net), lab.checks.map((c) => c.id).sort());
});

test('labs-asa nh-04d: reference solution scores 100% and survives save/load', () => {
  const net = fresh();
  applySolution(net, lab.solution);
  assert.deepEqual(failed(net), []);
  assert.deepEqual(failed(reload(net)), []);
});

// second solution from the task text: security levels left to the nameif defaults where they match (inside 100,
// outside 0), interfaces in another order, PAT as an after-auto twice NAT, static NAT to a named object,
// object-groups and "eq 80" / any4 in the ACL, an RSA key of another size, copy running-config startup-config.
const ALT = {
  config: {
    'HQ-FW1': `interface Management1/1
      ip address 10.20.99.1 255.255.255.0
      nameif management
      security-level 100
      no shutdown
      interface GigabitEthernet1/3
      ip address 10.20.100.1 255.255.255.0
      nameif dmz
      security-level 50
      no shutdown
      interface GigabitEthernet1/1
      nameif outside
      ip address 203.0.113.2 255.255.255.252
      no shutdown
      interface GigabitEthernet1/2
      nameif inside
      ip address 10.20.10.1 255.255.255.0
      no shutdown
      exit
      route outside 0 0 203.0.113.1 1
      object network SALES-LAN
      subnet 10.20.10.0 255.255.255.0
      object network WEB-PUBLIC
      host 192.0.2.10
      object network WEB-REAL
      host 10.20.100.10
      nat (dmz,outside) static WEB-PUBLIC
      exit
      nat (inside,outside) after-auto source dynamic SALES-LAN interface
      object-group network PUBLIC-SRV
      network-object object WEB-REAL
      object-group service WEB-PORT tcp
      port-object eq 80
      access-list FROM-NET remark public web only
      access-list FROM-NET extended permit tcp any4 object-group PUBLIC-SRV object-group WEB-PORT
      access-group FROM-NET in interface outside
      policy-map global_policy
      class inspection_default
      inspect icmp
      exit
      exit
      crypto key generate rsa modulus 4096
      username admin password Nuri#Fw26 privilege 15
      ssh 10.20.99.10 255.255.255.255 management
      ssh version 2
      aaa authentication ssh console LOCAL
      copy running-config startup-config`,
  },
};

test('labs-asa nh-04d: alternative solution scores 100% and survives save/load', () => {
  const net = fresh();
  applySolution(net, ALT);
  const r = grade(net, lab.checks);
  assert.deepEqual(r.results.filter((x) => !x.ok).map((x) => `${x.id}: ${x.detail}`), []);
  assert.equal(r.percent, 100);
  assert.deepEqual(failed(reload(net)), []);
});

const MUTATIONS = [
  // since 8.3 the access-group sees the real address (un-NAT runs first): the public address never matches
  ['outside ACL names the mapped (public) address', (s) => swap(s, 'permit tcp any host 10.20.100.10 eq www', 'permit tcp any host 192.0.2.10 eq www'),
    ['acl-real', 'conn', 'out-ftp', 'out-ping', 'out-web', 'pt-allow', 'reload']],
  // without ICMP inspection the echo-reply has no connection and comes from a lower security level
  ['no inspect icmp', (s) => swap(s, 'class inspection_default\n        inspect icmp\n', 'class inspection_default\n'),
    ['in-ping', 'inspect']],
  // management access from the whole inside LAN instead of the admin PC only
  ['ssh allowed from the inside LAN', (s) => swap(s, 'ssh 10.20.99.10 255.255.255.255 management', 'ssh 10.20.99.10 255.255.255.255 management\n        ssh 10.20.10.0 255.255.255.0 inside'),
    ['ssh-only']],
];

for (const [what, mutate, expected] of MUTATIONS) {
  test(`labs-asa nh-04d: wrong answer (${what}) fails only its checks`, () => {
    const net = fresh();
    applySolution(net, mutate(clone(lab.solution)));
    assert.deepEqual(failed(net), [...expected].sort());
  });
}
