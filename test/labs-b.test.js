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

const IDS = ['ptsa-1-basics', 'ptsa-2-switching', 'ptsa-3-routing-security', 'campus-1-l2', 'campus-2-l3', 'campus-3-services', 'campus-4-security'];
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
  ['ptsa-1-basics', 'no password encryption on R1', (s) => drop(s, 'R1', 'service password-encryption'), ['r1-enc']],
  ['ptsa-1-basics', 'no IPv6 routing', (s) => drop(s, 'R1', 'ipv6 unicast-routing'), ['p-ab-v6', 'r1-v6rt']],
  ['ptsa-1-basics', 'no link-local FE80::1', (s) => drop(s, 'R1', 'ipv6 address fe80::1 link-local'), ['p-ab-v6', 'p-b-r1v6', 'r1-g0-v6', 'r1-g1-v6']],
  ['ptsa-1-basics', 'S2 without default gateway', (s) => drop(s, 'S2', 'ip default-gateway 192.168.72.65'), ['p-s2-pca', 's2-gw']],
  ['ptsa-1-basics', 'R1 vty still allows telnet', (s) => drop(s, 'R1', 'transport input ssh'), ['telnet-r1']],
  ['ptsa-1-basics', 'S1 not saved', (s) => drop(s, 'S1', 'do write memory'), ['s1-saved']],
  ['ptsa-1-basics', 'PC-B wrong mask', (s) => { s.hosts['PC-B'].ip = '192.168.72.126/24'; return s; }, ['p-ab-v4', 'p-s1-pcb', 'pcb-v4']],
  ['ptsa-2-switching', 'S1 not root', (s) => drop(s, 'S1', 'spanning-tree vlan 20,30,50 root primary'), ['root20', 'root30', 'root50', 's3-altn']],
  ['ptsa-2-switching', 'no DHCP domain name', (s) => drop(s, 'R1', 'domain-name corp.ptsa.lab'), ['dhcp-domain']],
  ['ptsa-2-switching', 'S3 trunks negotiate', (s) => drop(s, 'S3', 'switchport nonegotiate'), ['nonego-s3']],
  ['ptsa-2-switching', 'S2 port security default violation mode', (s) => drop(s, 'S2', 'switchport port-security violation restrict'), ['psec-s2']],
  ['ptsa-2-switching', 'no DHCP exclusions', (s) => drop(s, 'R1', 'ip dhcp excluded-address 10.62.20.1 10.62.20.50', 'ip dhcp excluded-address 10.62.30.1 10.62.30.50'), ['dhcp-excl']],
  ['ptsa-2-switching', 'S3 unused ports left up', (s) => drop(s, 'S3', 'shutdown'), ['s3-shut']],
  ['ptsa-2-switching', 'S3 without BPDU Guard', (s) => drop(s, 'S3', 'spanning-tree bpduguard enable'), ['bpdug-s3']],
  ['ptsa-3-routing-security', 'R1 Gi0/2 left broadcast', (s) => drop(s, 'R1', 'ip ospf network point-to-point'), ['p2p']],
  ['ptsa-3-routing-security', 'vty without access-class', (s) => drop(s, 'R2', 'access-class VTY-ADMIN in'), ['vty-acl', 'vty-deny']],
  ['ptsa-3-routing-security', 'ACL 10 not applied', (s) => drop(s, 'R2', 'ip access-group 10 out'), ['std-deny', 'std-where']],
  ['ptsa-3-routing-security', 'LAN30-IN without the HTTP permit', (s) => drop(s, 'R3', 'permit tcp 10.73.30.0 0.0.0.255 host 10.73.20.10 eq 80'), ['ext-http']],
  ['ptsa-3-routing-security', 'no static NAT for WEB', (s) => drop(s, 'R2', 'ip nat inside source static 10.73.20.10 203.0.113.5'), ['inet-http', 'inet-web', 'static']],
  ['ptsa-3-routing-security', 'R3 default reference bandwidth', (s) => drop(s, 'R3', 'auto-cost reference-bandwidth 1000'), ['refbw-r3']],
  ['ptsa-3-routing-security', 'default route not originated', (s) => drop(s, 'R2', 'default-information originate'), ['def-r1', 'def-r3', 'inet-11', 'inet-31', 'pat', 'std-inet']],
  ['campus-1-l2', 'CORE2 not root for 20/30', (s) => drop(s, 'CORE2', 'spanning-tree vlan 20,30 root primary'), ['blk20', 'root20', 'root30']],
  ['campus-1-l2', 'ACC2 VTP server mode', (s) => drop(s, 'ACC2', 'vtp mode transparent'), ['vtp-acc2']],
  ['campus-1-l2', 'ACC2 without default gateway', (s) => drop(s, 'ACC2', 'ip default-gateway 172.16.99.1'), ['gw-acc2']],
  ['campus-1-l2', 'ACC3 without PortFast', (s) => drop(s, 'ACC3', 'spanning-tree portfast'), ['pf-acc3']],
  ['campus-1-l2', 'ACC2 trunks keep native VLAN 1', (s) => drop(s, 'ACC2', 'switchport trunk native vlan 999'), ['native-acc2']],
  ['campus-2-l3', 'user SVIs not passive', (s) => drop(drop(s, 'CORE1', 'passive-interface vlan 10'), 'CORE2', 'passive-interface vlan 10'), ['passive-core1', 'passive-core2']],
  ['campus-2-l3', 'CORE1 VLAN 10 default priority', (s) => drop(s, 'CORE1', 'standby 10 priority 110'), ['prio10']],
  ['campus-2-l3', 'VLAN 900 not added on CORE1 Po1', (s) => drop(s, 'CORE1', 'switchport trunk allowed vlan add 900'), ['nbr-core1', 'nbr-core2', 'passive-core1', 'passive-core2', 'transit-svi']],
  ['campus-2-l3', 'CORE2 router-id not set', (s) => drop(s, 'CORE2', 'router-id 3.3.3.3'), ['rid-core2']],
  ['campus-3-services', 'CORE2 without DHCP relay', (s) => drop(s, 'CORE2', 'ip helper-address 172.16.30.10'), ['helper-c2-10', 'helper-c2-20']],
  ['campus-3-services', 'no DNS records', (s) => { s.servers.SRV1.dns = []; return s; }, ['dns-srv1', 'dns-www']],
  ['campus-3-services', 'no port forwarding', (s) => drop(s, 'EDGE', 'ip nat inside source static tcp 172.16.30.20 80 interface gi0/2 80'), ['pf', 'web-out']],
  ['campus-3-services', 'ACC2 without syslog host', (s) => drop(s, 'ACC2', 'logging host 172.16.30.10'), ['log-acc2']],
  ['campus-3-services', 'EDGE without NTP server', (s) => drop(s, 'EDGE', 'ntp server 172.16.30.10'), ['ntp-edge']],
  ['campus-3-services', 'NTP service off on SRV1', (s) => { delete s.servers.SRV1.ntp; return s; }, ['ntp-acc1', 'ntp-acc3', 'ntp-core1', 'ntp-core2', 'ntp-edge']],
  ['campus-4-security', 'relay drops option 82', (s) => drop(drop(s, 'CORE1', 'ip dhcp relay information trust-all'), 'CORE2', 'ip dhcp relay information trust-all'), ['bind-acc1', 'bind-acc2', 'dai-st', 'dai-web', 'lease-st1', 'lease-su2', 'pol-inet', 'pol-staff', 'pol-web']],
  ['campus-4-security', 'CORE2 policy ACL not applied', (s) => drop(s, 'CORE2', 'ip access-group STUDENT-POLICY in'), ['pol-core2', 'pol-mgmt', 'pol-st']],
  ['campus-4-security', 'ACC2 vty without access-class', (s) => drop(s, 'ACC2', 'access-class MGMT-ONLY in'), ['acl-acc2']],
  ['campus-4-security', 'ACC1 port security default violation mode', (s) => drop(s, 'ACC1', 'switchport port-security violation restrict'), ['psec-acc1']],
  ['campus-4-security', 'ACC1 uplinks not DAI-trusted', (s) => drop(s, 'ACC1', 'ip arp inspection trust'), ['dai-st', 'dai-trust-acc1', 'dai-web', 'pol-staff']],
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
  const net = fresh(LABS['campus-4-security']);
  applySolution(net, STAGES[3]);
  // (stages 1-2 are left out: their checks use the static PC addresses and the Po1 VLAN list, which later stages change,
  // and STAFF to STUDENT replies are dropped by the stage 4 policy)
  for (const id of ['campus-3-services']) assert.deepEqual(failed(net, LABS[id]), [], id);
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
