// [labs-b] Verification of the PTSA-style assessments and the campus build series
// (docs/labs-research.md section 5):
//   (a) a second solution written from the task text alone scores 100% (and survives save/load),
//   (b) wrong answers that leave out one key setting fail exactly the checks for that setting,
//   plus series continuity, score tables, and regression tests for the simulator fixes made for these labs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createNetwork, runCommands } from '../src/index.js';
import { grade } from '../src/grader/index.js';
import { buildLab, applySolution, kit } from '../tools/lab-kit.mjs';
import { buildStage, STAGES } from '../labs/lib/campus.mjs';
import ALT from './labs-b-alt.mjs';

const IDS = ['na-10a-basics-assessment', 'na-10b-switching-assessment', 'nb-10b-routing-security-assessment', 'nd-02a-layer2', 'nd-03a-layer3', 'nd-04a-services', 'nd-05a-security'];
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

// ---------------------------------------------------------------- (a) second solutions
for (const id of IDS) {
  test(`labs-b ${id}: second solution from the task text scores 100% and survives reload`, () => {
    const lab = LABS[id];
    const net = fresh(lab);
    applySolution(net, ALT[id]);
    assert.deepEqual(failed(net, lab), []);
    assert.deepEqual(failed(createNetwork(net.toJSON()), lab), [], 'after reload');
  });
}

// ---------------------------------------------------------------- (b) wrong answers
// [lab id, description, (solution clone) => mutated solution, expected failing check ids]
const MUTATIONS = [
  ['na-10a-basics-assessment', 'no password encryption on R1', (s) => drop(s, 'R1', 'service password-encryption'), ['r1-enc']],
  ['na-10a-basics-assessment', 'no IPv6 routing', (s) => drop(s, 'R1', 'ipv6 unicast-routing'), ['p-ab-v6', 'r1-v6rt']],
  ['na-10a-basics-assessment', 'no link-local FE80::1', (s) => drop(s, 'R1', 'ipv6 address fe80::1 link-local'), ['p-ab-v6', 'p-b-r1v6', 'r1-g0-v6', 'r1-g1-v6']],
  ['na-10a-basics-assessment', 'S2 without default gateway', (s) => drop(s, 'S2', 'ip default-gateway 10.20.200.65'), ['p-s2-pca', 's2-gw']],
  ['na-10a-basics-assessment', 'R1 vty still allows telnet', (s) => drop(s, 'R1', 'transport input ssh'), ['telnet-r1']],
  ['na-10a-basics-assessment', 'S1 not saved', (s) => drop(s, 'S1', 'do write memory'), ['s1-saved']],
  // IOS proxy ARP (on by default) answers PC-B's ARP for the other subnets, so its pings still work; only the address check fails
  ['na-10a-basics-assessment', 'PC-B wrong mask', (s) => { s.hosts['PC-B'].ip = '10.20.200.126/24'; return s; }, ['pcb-v4']],
  ['na-10b-switching-assessment', 'S1 not root', (s) => drop(s, 'S1', 'spanning-tree vlan 10,20,99 root primary'), ['root10', 'root20', 'root99', 's3-altn']],
  ['na-10b-switching-assessment', 'no DHCP domain name', (s) => drop(s, 'R1', 'domain-name hq.nurimarket.example'), ['dhcp-domain']],
  ['na-10b-switching-assessment', 'S3 trunks negotiate', (s) => drop(s, 'S3', 'switchport nonegotiate'), ['nonego-s3']],
  ['na-10b-switching-assessment', 'S2 port security default violation mode', (s) => drop(s, 'S2', 'switchport port-security violation restrict'), ['psec-s2']],
  ['na-10b-switching-assessment', 'no DHCP exclusions', (s) => drop(s, 'R1', 'ip dhcp excluded-address 10.20.10.1 10.20.10.50', 'ip dhcp excluded-address 10.20.20.1 10.20.20.50'), ['dhcp-excl']],
  ['na-10b-switching-assessment', 'S3 unused ports left up', (s) => drop(s, 'S3', 'shutdown'), ['s3-shut']],
  ['na-10b-switching-assessment', 'S3 without BPDU Guard', (s) => drop(s, 'S3', 'spanning-tree bpduguard enable'), ['bpdug-s3']],
  ['nb-10b-routing-security-assessment', 'R1 Gi0/2 left broadcast', (s) => drop(s, 'R1', 'ip ospf network point-to-point'), ['p2p']],
  ['nb-10b-routing-security-assessment', 'vty without access-class', (s) => drop(s, 'R2', 'access-class VTY-ADMIN in'), ['vty-acl', 'vty-deny']],
  ['nb-10b-routing-security-assessment', 'ACL 10 not applied', (s) => drop(s, 'R2', 'ip access-group 10 out'), ['std-deny', 'std-where']],
  ['nb-10b-routing-security-assessment', 'LAN30-IN without the HTTP permit', (s) => drop(s, 'R3', 'permit tcp 10.20.30.0 0.0.0.255 host 10.20.100.10 eq 80'), ['ext-http']],
  ['nb-10b-routing-security-assessment', 'no static NAT for WEB', (s) => drop(s, 'R2', 'ip nat inside source static 10.20.100.10 203.0.113.5'), ['inet-http', 'inet-web', 'static']],
  ['nb-10b-routing-security-assessment', 'R3 default reference bandwidth', (s) => drop(s, 'R3', 'auto-cost reference-bandwidth 1000'), ['refbw-r3']],
  // the R1 check reads the serial cost (647 with 1000, 64 with the default 100): leaving R1 out now fails it
  ['nb-10b-routing-security-assessment', 'R1 default reference bandwidth', (s) => drop(s, 'R1', 'auto-cost reference-bandwidth 1000'), ['refbw-r1']],
  ['nb-10b-routing-security-assessment', 'default route not originated', (s) => drop(s, 'R2', 'default-information originate'), ['def-r1', 'def-r3', 'inet-11', 'inet-31', 'pat', 'std-inet']],
  ['nd-02a-layer2', 'CORE2 not root for 20/100', (s) => drop(s, 'CORE2', 'spanning-tree vlan 20,100 root primary'), ['blk20', 'root100', 'root20']],
  ['nd-02a-layer2', 'ACC2 VTP server mode', (s) => drop(s, 'ACC2', 'vtp mode transparent'), ['vtp-acc2']],
  ['nd-02a-layer2', 'ACC2 without default gateway', (s) => drop(s, 'ACC2', 'ip default-gateway 10.80.99.1'), ['gw-acc2']],
  ['nd-02a-layer2', 'ACC3 without PortFast', (s) => drop(s, 'ACC3', 'spanning-tree portfast'), ['pf-acc3']],
  ['nd-02a-layer2', 'ACC2 trunks keep native VLAN 1', (s) => drop(s, 'ACC2', 'switchport trunk native vlan 999'), ['native-acc2']],
  ['nd-03a-layer3', 'user SVIs not passive', (s) => drop(drop(s, 'CORE1', 'passive-interface vlan 10'), 'CORE2', 'passive-interface vlan 10'), ['passive-core1', 'passive-core2']],
  ['nd-03a-layer3', 'CORE1 VLAN 10 default priority', (s) => drop(s, 'CORE1', 'standby 10 priority 110'), ['prio10']],
  ['nd-03a-layer3', 'VLAN 900 not added on CORE1 Po1', (s) => drop(s, 'CORE1', 'switchport trunk allowed vlan add 900'), ['nbr-core1', 'nbr-core2', 'passive-core1', 'passive-core2', 'transit-svi']],
  ['nd-03a-layer3', 'CORE2 router-id not set', (s) => drop(s, 'CORE2', 'router-id 10.0.80.3'), ['rid-core2']],
  ['nd-04a-services', 'CORE2 without DHCP relay', (s) => drop(s, 'CORE2', 'ip helper-address 10.80.100.10'), ['helper-c2-10', 'helper-c2-20']],
  ['nd-04a-services', 'no DNS records', (s) => { s.servers.SRV1.dns = []; return s; }, ['dns-srv1', 'dns-www']],
  ['nd-04a-services', 'no port forwarding', (s) => drop(s, 'EDGE', 'ip nat inside source static tcp 10.80.100.20 80 interface gi0/2 80'), ['pf', 'web-out']],
  ['nd-04a-services', 'ACC2 without syslog host', (s) => drop(s, 'ACC2', 'logging host 10.80.100.10'), ['log-acc2']],
  ['nd-04a-services', 'EDGE without NTP server', (s) => drop(s, 'EDGE', 'ntp server 10.80.100.10'), ['ntp-edge']],
  ['nd-04a-services', 'NTP service off on SRV1', (s) => { delete s.servers.SRV1.ntp; return s; }, ['ntp-acc1', 'ntp-acc3', 'ntp-core1', 'ntp-core2', 'ntp-edge']],
  ['nd-05a-security', 'relay drops option 82', (s) => drop(drop(s, 'CORE1', 'ip dhcp relay information trust-all'), 'CORE2', 'ip dhcp relay information trust-all'), ['bind-acc1', 'bind-acc2', 'dai-st', 'dai-web', 'lease-st1', 'lease-su2', 'pol-inet', 'pol-staff', 'pol-web']],
  ['nd-05a-security', 'CORE2 policy ACL not applied', (s) => drop(s, 'CORE2', 'ip access-group WAREHOUSE-POLICY in'), ['pol-core2', 'pol-mgmt', 'pol-st']],
  ['nd-05a-security', 'ACC2 vty without access-class', (s) => drop(s, 'ACC2', 'access-class MGMT-ONLY in'), ['acl-acc2']],
  ['nd-05a-security', 'ACC1 port security default violation mode', (s) => drop(s, 'ACC1', 'switchport port-security violation restrict'), ['psec-acc1']],
  ['nd-05a-security', 'ACC1 uplinks not DAI-trusted', (s) => drop(s, 'ACC1', 'ip arp inspection trust'), ['dai-st', 'dai-trust-acc1', 'dai-web', 'pol-staff']],
];

for (const [id, what, mutate, expected] of MUTATIONS) {
  test(`labs-b ${id}: wrong answer (${what}) fails only its checks`, () => {
    const lab = LABS[id];
    const net = fresh(lab);
    applySolution(net, mutate(clone(lab.solution)));
    const got = failed(net, lab);
    if (process.env.LABS_B_PRINT) console.log(JSON.stringify([id, what, got]));
    assert.deepEqual(got, [...expected].sort());
  });
}

// ---------------------------------------------------------------- series and score tables
test('labs-b campus series: each stage starts from the previous stage solved', () => {
  for (let n = 2; n <= 4; n++) {
    const start = createNetwork(JSON.parse(JSON.stringify(buildLab(LABS[IDS[n + 2]]).json)));
    const prev = fresh(LABS[IDS[n + 1]]);
    applySolution(prev, STAGES[n - 2]);
    for (const d of start.devices.values()) {
      if (d.isHost) continue;
      assert.equal(runCommands(start, d.id, ['show running-config']), runCommands(prev, d.id, ['show running-config']), `stage ${n} ${d.id}`);
    }
  }
});

test('labs-b campus series: the finished network still passes the stage 3 checks', () => {
  const net = fresh(LABS['nd-05a-security']);
  applySolution(net, STAGES[3]);
  // (stages 1-2 are left out: their checks use the static PC addresses and the Po1 VLAN list, which later stages change,
  // and OFFICE to WAREHOUSE replies are dropped by the stage 4 policy)
  for (const id of ['nd-04a-services']) assert.deepEqual(failed(net, LABS[id]), [], id);
});

test('labs-b score tables: 100 points, every check in a listed part, table matches the checks', () => {
  for (const id of IDS) {
    const lab = LABS[id];
    assert.equal(lab.checks.reduce((a, c) => a + (c.points ?? 1), 0), 100, id);
    assert.equal(new Set(lab.checks.map((c) => c.id)).size, lab.checks.length, `${id} duplicate check ids`);
    const rows = [...lab.task.matchAll(/^\| (\d\. [^|]+) \| (\d+) \|$/gm)];
    assert.ok(rows.length >= 4, id);
    assert.equal(rows.reduce((a, r) => a + Number(r[2]), 0), 100, id);
    for (const c of lab.checks) assert.ok(c.part, `${id} ${c.id} has no part`);
    assert.match(lab.task, /\| 합계 \| 100 \|/);
  }
});

// ---------------------------------------------------------------- simulator fixes made for these labs
function smallLan() {
  const net = createNetwork();
  const L = kit(net);
  L.dev('switch', 'A', 0, 0); L.dev('l3switch', 'B', 0, 0); L.dev('router', 'R', 0, 0); L.dev('pc', 'P', 0, 0);
  L.link('A', 'Gi0/1', 'B', 'Fa0/1');
  L.link('R', 'Gi0/0', 'A', 'Fa0/2');
  L.link('P', 'Fa0', 'A', 'Fa0/3');
  return { net, L };
}

test('labs-b sim: a Gi port linked to a Fa port runs at 100 Mbps (STP cost 19, status a-100)', () => {
  const { net } = smallLan();
  assert.match(runCommands(net, 'A', ['show spanning-tree']), /^Gi0\/1\s+\S+ \S+ 19\s/m);
  assert.match(runCommands(net, 'A', ['show interfaces status']), /^Gi0\/1\s+connected\s+1\s+auto\s+a-100\s/m);
  assert.match(runCommands(net, 'A', ['show interfaces status']), /^Gi0\/2\s+notconnect\s+1\s+auto\s+a-1000\s/m);
});

test('labs-b sim: DHCP DISCOVER is learnt by the switch and by a sticky secure port', () => {
  const { net, L } = smallLan();
  L.cfg('R', 'interface g0/0\nip address 10.9.0.1 255.255.255.0\nno shutdown\nip dhcp pool P\nnetwork 10.9.0.0 255.255.255.0\ndefault-router 10.9.0.1');
  L.cfg('A', 'interface fa0/3\nswitchport mode access\nswitchport port-security\nswitchport port-security mac-address sticky');
  L.host('P', { dhcp: true });
  assert.match(runCommands(net, 'P', ['ipconfig']), /IPv4 Address[.]+: 10\.9\.0\.2$/m);
  assert.match(runCommands(net, 'A', ['show running-config interface fa0/3']), /switchport port-security mac-address sticky [0-9A-F]{4}\.[0-9A-F]{4}\.[0-9A-F]{4}/);
  assert.match(runCommands(net, 'A', ['show mac address-table']), /Fa0\/3/);
});

test('labs-b sim: OSPF show outputs (POINT_TO_POINT, Known via "ospf <pid>")', () => {
  const net = createNetwork();
  const L = kit(net);
  L.dev('router', 'R1', 0, 0); L.dev('router', 'R2', 0, 0);
  L.link('R1', 'Gi0/0', 'R2', 'Gi0/0');
  L.cfg('R1', 'interface g0/0\nip address 10.0.0.1 255.255.255.252\nip ospf network point-to-point\nno shutdown\ninterface lo0\nip address 1.1.1.1 255.255.255.255\nrouter ospf 7\nnetwork 0.0.0.0 255.255.255.255 area 0');
  L.cfg('R2', 'interface g0/0\nip address 10.0.0.2 255.255.255.252\nip ospf network point-to-point\nno shutdown\nrouter ospf 7\nnetwork 0.0.0.0 255.255.255.255 area 0');
  assert.match(runCommands(net, 'R1', ['show ip ospf interface GigabitEthernet0/0']), /Network Type POINT_TO_POINT, Cost: 1/);
  assert.match(runCommands(net, 'R2', ['show ip route 1.1.1.1']), /Known via "ospf 7", distance 110, metric 2/);
});

test('labs-b sim: NAT and ACL displays, PC telnet to a TCP port', () => {
  const net = createNetwork();
  const L = kit(net);
  L.dev('router', 'R', 0, 0); L.dev('server', 'S', 0, 0); L.dev('server', 'O', 0, 0);
  L.link('R', 'Gi0/0', 'S', 'Fa0'); L.link('R', 'Gi0/1', 'O', 'Fa0');
  L.cfg('R', `interface g0/0
    ip address 10.1.1.1 255.255.255.0
    ip nat inside
    no shutdown
    interface g0/1
    ip address 198.51.100.2 255.255.255.0
    ip nat outside
    no shutdown
    ip nat inside source static tcp 10.1.1.20 80 interface g0/1 80
    ip access-list standard ONE
    permit host 10.1.1.5
    access-list 5 permit host 10.1.1.6`);
  L.host('S', { ip: '10.1.1.20/24', gw: '10.1.1.1' });
  L.server('S', { http: true });
  L.host('O', { ip: '198.51.100.9/24', gw: '198.51.100.2' });
  assert.match(runCommands(net, 'R', ['show ip nat translations']), /^tcp\s+198\.51\.100\.2:80\s+10\.1\.1\.20:80\s/m);
  const acl = runCommands(net, 'R', ['show access-lists']);
  assert.match(acl, /Standard IP access list ONE\n\s+10 permit 10\.1\.1\.5$/m);
  assert.match(acl, /Standard IP access list 5\n\s+10 permit 10\.1\.1\.6$/m);
  assert.match(runCommands(net, 'R', ['show running-config']), /^ip access-list standard ONE\n permit 10\.1\.1\.5$/m);
  // HTTP through the port forward, tested from a PC/server command prompt
  assert.match(runCommands(net, 'O', ['telnet 198.51.100.2 80']), /Trying 198\.51\.100\.2 \.\.\.Open/);
  assert.match(runCommands(net, 'O', ['telnet 198.51.100.2 8080']), /Connection (refused|timed out)/);
});

test('labs-b grader: tcp, syslog and saved checks', () => {
  const net = createNetwork();
  const L = kit(net);
  L.dev('router', 'R', 0, 0); L.dev('server', 'S', 0, 0);
  L.link('R', 'Gi0/0', 'S', 'Fa0');
  L.cfg('R', 'interface g0/0\nip address 10.2.2.1 255.255.255.0\nno shutdown');
  L.host('S', { ip: '10.2.2.10/24', gw: '10.2.2.1' });
  L.server('S', { http: false });
  const C = [
    { id: 'http', type: 'tcp', from: 'R', to: '10.2.2.10', port: 80 },
    { id: 'log', type: 'syslog', device: 'R', server: 'S' },
    { id: 'saved', type: 'saved', device: 'R' },
  ];
  const ok = () => Object.fromEntries(grade(net, C).results.map((r) => [r.id, r.ok]));
  assert.deepEqual(ok(), { http: false, log: false, saved: false });
  L.server('S', { http: true, syslog: true });
  L.cfg('R', 'logging host 10.2.2.10\ndo write memory');
  assert.deepEqual(ok(), { http: true, log: true, saved: true });
  L.cfg('R', 'logging trap warnings'); // a notifications message is now filtered, and the change is unsaved
  assert.deepEqual(ok(), { http: true, log: false, saved: false });
  assert.equal(grade(net, [{ type: 'syslog', device: 'R', server: 'S', sev: 4 }]).score, 1);
});
