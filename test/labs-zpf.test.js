// [zpf] Lab nh-04c-zone-firewall: the starting network fails the blocking checks (they are not vacuous), the
// reference solution and a second solution written from the task text score 100% and survive save/load, and
// wrong answers fail exactly the checks tied to the mistake.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createNetwork } from '../src/index.js';
import { grade } from '../src/grader/index.js';
import { buildLab, applySolution } from '../tools/lab-kit.mjs';
import lab from '../labs/src/nh-04c-zone-firewall.mjs';

const fresh = () => createNetwork(JSON.parse(JSON.stringify(buildLab(lab).json)));
const failed = (net) => grade(net, lab.checks).results.filter((r) => !r.ok).map((r) => r.id).sort();
const reload = (net) => createNetwork(JSON.parse(JSON.stringify(net.toJSON())));
const clone = (sol) => JSON.parse(JSON.stringify(sol));
function swap(sol, from, to) {
  assert.ok(sol.config['HQ-R1'].includes(from), `"${from}" not found`);
  sol.config['HQ-R1'] = sol.config['HQ-R1'].replace(from, to);
  return sol;
}

test('labs-zpf nh-04c: starting network passes the open paths and fails every blocking check', () => {
  const net = fresh();
  assert.deepEqual(failed(net), ['drop-log', 'https', 'in-other', 'out-dmz-ftp', 'out-dmz-ping', 'out-in', 'dmz-out', 'self-telnet', 'sessions',
    'z-dmz', 'z-in', 'z-out', 'zp-in-out', 'zp-out-dmz', 'zp-self'].sort());
});

test('labs-zpf nh-04c: reference solution scores 100% and survives save/load', () => {
  const net = fresh();
  applySolution(net, lab.solution);
  assert.deepEqual(failed(net), []);
  assert.deepEqual(failed(reload(net)), []);
});

// second solution from the task text: other names, numbered ACL, interfaces placed before the zone-pairs,
// match-all for the single-protocol self class, pass for the self ICMP (one-way is enough: the router's replies
// go self -> OUTSIDE, which has no zone-pair), explicit OUTSIDE -> INSIDE zone-pair that only drops.
const ALT = {
  config: {
    'HQ-R1': `zone security INSIDE
      description Sales LAN
      zone security OUTSIDE
      zone security DMZ
      description Public servers 10.20.100.0/24
      interface GigabitEthernet0/1
      zone-member security OUTSIDE
      interface GigabitEthernet0/0
      zone-member security INSIDE
      interface GigabitEthernet0/2
      zone-member security DMZ
      exit
      access-list 150 permit tcp any host 10.20.100.10 eq 80
      class-map type inspect match-any WEB-DNS-PING
      match protocol icmp
      match protocol dns
      match protocol https
      match protocol http
      class-map type inspect match-any STAFF-TO-SRV
      match protocol ftp
      match protocol http
      class-map type inspect match-all PUBLIC-WEB
      match protocol http
      match access-group 150
      class-map type inspect match-all PING-ONLY
      match protocol icmp
      policy-map type inspect PM-INSIDE-OUT
      class type inspect WEB-DNS-PING
      inspect
      class class-default
      drop log
      policy-map type inspect PM-INSIDE-SRV
      class type inspect STAFF-TO-SRV
      inspect
      class class-default
      drop
      policy-map type inspect PM-PUBLIC
      class type inspect PUBLIC-WEB
      inspect
      policy-map type inspect PM-TO-ROUTER
      class type inspect PING-ONLY
      pass
      class class-default
      drop log
      policy-map type inspect PM-DENY
      class class-default
      drop
      zone-pair security ZP-I-O source INSIDE destination OUTSIDE
      description inside users to the internet
      service-policy type inspect PM-INSIDE-OUT
      zone-pair security ZP-I-D source INSIDE destination DMZ
      service-policy type inspect PM-INSIDE-SRV
      zone-pair security ZP-O-D source OUTSIDE destination DMZ
      service-policy type inspect PM-PUBLIC
      zone-pair security ZP-O-S source OUTSIDE destination self
      service-policy type inspect PM-TO-ROUTER
      zone-pair security ZP-O-I source OUTSIDE destination INSIDE
      service-policy type inspect PM-DENY`,
  },
};

test('labs-zpf nh-04c: alternative solution scores 100% and survives save/load', () => {
  const net = fresh();
  applySolution(net, ALT);
  const r = grade(net, lab.checks);
  assert.deepEqual(r.results.filter((x) => !x.ok).map((x) => `${x.id}: ${x.detail}`), []);
  assert.equal(r.percent, 100);
  assert.deepEqual(failed(reload(net)), []);
});

const MUTATIONS = [
  // pass is one-way: echo-reply, SYN-ACK and DNS answers have no session and no OUTSIDE -> INSIDE zone-pair
  ['pass instead of inspect for INSIDE -> OUTSIDE', (s) => swap(s, 'class type inspect IN-OUT-CM\n        inspect', 'class type inspect IN-OUT-CM\n        pass'),
    ['in-dns', 'in-ping', 'in-static', 'in-web', 'sessions']],
  // the firewall runs after NAT outside -> inside: the class ACL must name the real address
  ['DMZ class ACL names the public (NAT) address', (s) => swap(s, 'permit tcp any host 10.20.100.10 eq www', 'permit tcp any host 192.0.2.10 eq www'),
    ['out-dmz-web']],
  // a zone member and a non-member never talk
  ['DMZ interface left out of every zone', (s) => swap(s, 'interface GigabitEthernet0/2\n        zone-member security DMZ\n', ''),
    ['in-dmz-ftp', 'in-dmz-web', 'out-dmz-web', 'z-dmz']],
  // without a self zone-pair the router accepts everything from the outside
  ['no OUTSIDE -> self zone-pair', (s) => swap(s, 'zone-pair security OUT-SELF source OUTSIDE destination self\n        service-policy type inspect OUT-SELF-PM\n', ''),
    ['self-telnet', 'zp-self']],
];

for (const [what, mutate, expected] of MUTATIONS) {
  test(`labs-zpf nh-04c: wrong answer (${what}) fails only its checks`, () => {
    const net = fresh();
    applySolution(net, mutate(clone(lab.solution)));
    assert.deepEqual(failed(net), [...expected].sort());
  });
}
