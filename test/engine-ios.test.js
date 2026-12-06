// IOS behaviour fixes found while writing the labs: merge vs boot, Port-channel inheritance,
// reload reason across save/load, HSRP tracking and show standby arguments, show output fidelity,
// parser forms, CDP from a port with "no cdp enable".
import test from 'node:test';
import assert from 'node:assert/strict';
import { createNetwork, runCommands, openTerminal, powerCycle, sendBreak } from '../src/index.js';
import { kit } from '../tools/lab-kit.mjs';
import { tftpStore } from '../src/engine/storage.js';
import { runningConfig } from '../src/ios/runconfig.js';

const run = (net, id, cmds) => runCommands(net, id, cmds);
const cfg = (net, id, text) => run(net, id, ['configure terminal', ...text.trim().split('\n').map((x) => x.trim()), 'end']);
const brief = (net, id, ifn) => run(net, id, ['show ip interface brief']).split('\n').find((l) => l.startsWith(ifn)) || '';

// R1 Gi0/0 -- SW1 -- SRV (TFTP), R1 Gi0/1 -- R2 Gi0/0
function opsNet() {
  const net = createNetwork();
  const L = kit(net);
  L.dev('router', 'R1'); L.dev('router', 'R2'); L.dev('switch', 'SW1'); L.dev('server', 'SRV');
  L.link('R1', 'Gi0/0', 'SW1', 'Fa0/1'); L.link('SRV', 'Fa0', 'SW1', 'Fa0/2'); L.link('R1', 'Gi0/1', 'R2', 'Gi0/0');
  L.cfg('R1', 'hostname R1\ninterface g0/0\n ip address 10.0.0.1 255.255.255.0\n no shutdown\ninterface g0/1\n ip address 10.1.0.1 255.255.255.252\n no shutdown');
  L.cfg('R2', 'hostname R2\ninterface g0/0\n ip address 10.1.0.2 255.255.255.252\n no shutdown\nip route 0.0.0.0 0.0.0.0 10.1.0.1');
  L.host('SRV', { ip: '10.0.0.10/24', gw: '10.0.0.1' });
  return net;
}

function console_(net, id, lines) {
  const t = openTerminal(net, id);
  const out = [t.start() || ''];
  for (const l of lines) { out.push(t.prompt() + l); out.push(t.input(l)); }
  return out.join('\n');
}

test('merge into running-config leaves interfaces as they are; boot brings listed interfaces up', () => {
  const net = opsNet();
  // a backup that lists Gi0/2 without "shutdown" (it was up when saved)
  tftpStore(net.devices.get('SRV')).files.push({ name: 'r1.cfg', size: 80, kind: 'text', content: 'interface GigabitEthernet0/2\n description LAB\n ip address 10.9.9.1 255.255.255.0\n!\nip domain-name lab.test\n' });
  run(net, 'R1', ['copy tftp: running-config', '10.0.0.10', 'r1.cfg', '']);
  assert.match(runningConfig(net, net.devices.get('R1')), /^interface GigabitEthernet0\/2\n description LAB\n ip address 10\.9\.9\.1 255\.255\.255\.0\n shutdown$/m);
  assert.match(brief(net, 'R1', 'GigabitEthernet0/2'), /administratively down down/);
  // a merge with "no shutdown" opens it, one with "shutdown" closes an open one
  tftpStore(net.devices.get('SRV')).files.push({ name: 'up.cfg', size: 40, kind: 'text', content: 'interface GigabitEthernet0/2\n no shutdown\ninterface GigabitEthernet0/1\n shutdown\n' });
  run(net, 'R1', ['copy tftp: running-config', '10.0.0.10', 'up.cfg', '']);
  assert.match(brief(net, 'R1', 'GigabitEthernet0/1'), /administratively down/);
  assert.doesNotMatch(brief(net, 'R1', 'GigabitEthernet0/2'), /administratively/);
  // configure memory is a merge too
  cfg(net, 'R2', 'interface g0/1\nip address 10.2.0.1 255.255.255.0\nno shutdown');
  run(net, 'R2', ['write memory']);
  cfg(net, 'R2', 'interface g0/1\nshutdown');
  run(net, 'R2', ['configure memory']);
  assert.match(brief(net, 'R2', 'GigabitEthernet0/1'), /administratively down/);
  // a reload loads the saved config at boot: interfaces without "shutdown" come up
  run(net, 'R2', ['reload', 'no', '']);
  // (enabled but no cable on Gi0/1: down/down, not administratively down)
  assert.match(brief(net, 'R2', 'GigabitEthernet0/1'), /^GigabitEthernet0\/1\s+10\.2\.0\.1\s+YES \S+\s+down\s+down/);
});

test('password recovery: copy startup-config running-config after 0x2142 needs no shutdown', () => {
  const net = opsNet();
  run(net, 'R2', ['write memory']);
  powerCycle(net, 'R2');
  sendBreak(net, 'R2');
  console_(net, 'R2', ['confreg 0x2142', 'reset']);
  const out = console_(net, 'R2', ['no', '', 'enable', 'copy startup-config running-config', '', 'show ip interface brief']);
  assert.match(out, /GigabitEthernet0\/0\s+10\.1\.0\.2\s+YES \S+\s+administratively down down/);
  assert.match(run(net, 'R2', ['ping 10.1.0.1']), /Success rate is 0 percent/);
  cfg(net, 'R2', 'interface g0/0\nno shutdown');
  assert.match(run(net, 'R2', ['ping 10.1.0.1']), /Success rate is (80|100) percent/);
});

test('a Port-channel made by channel-group takes the first member\'s switchport nonegotiate', () => {
  const net = createNetwork();
  net.addDevice('l3switch', 'D1'); net.addDevice('l3switch', 'D2');
  net.connect('D1', 'Fa0/23', 'D2', 'Fa0/23');
  for (const id of ['D1', 'D2']) cfg(net, id, 'interface Fa0/23\nswitchport trunk encapsulation dot1q\nswitchport mode trunk\nswitchport nonegotiate\nswitchport trunk native vlan 999\nchannel-group 1 mode active');
  assert.match(runningConfig(net, net.devices.get('D1')), /^interface Port-channel1\n(?: .*\n)*? switchport nonegotiate$/m);
  assert.match(run(net, 'D1', ['show interfaces port-channel 1 switchport']), /Negotiation of Trunking: Off/);
  // a member without it gives a Port-channel that negotiates
  cfg(net, 'D1', 'interface Fa0/24\nswitchport mode trunk\nchannel-group 2 mode on');
  assert.doesNotMatch(runningConfig(net, net.devices.get('D1')), /^interface Port-channel2\n(?: .*\n)*? switchport nonegotiate$/m);
});

test('the reload reason survives save and load', () => {
  const net = opsNet();
  assert.match(run(net, 'R1', ['show version']), /System returned to ROM by power-on\nSystem image file is "flash:[^"]+"\nLast reload type: Normal Reload\nLast reload reason: power-on/);
  run(net, 'R1', ['write memory']);
  run(net, 'R1', ['reload', '']);
  const before = run(net, 'R1', ['show version']);
  assert.match(before, /System returned to ROM by reload\n[\s\S]*Last reload reason: Reload Command/);
  const copy = createNetwork(JSON.parse(JSON.stringify(net.toJSON())));
  assert.match(run(copy, 'R1', ['show version']), /System returned to ROM by reload\n[\s\S]*Last reload reason: Reload Command/);
  assert.match(run(copy, 'R2', ['show version']), /System returned to ROM by power-on/);
  // devices that never restarted add nothing to the saved file
  assert.equal(net.toJSON().devices.find((d) => d.id === 'R2' || d.name === 'R2')?.ops, undefined);
});

test('HSRP: interface tracking with "decrement", track objects, show standby arguments', () => {
  const net = createNetwork();
  net.addDevice('router', 'R1'); net.addDevice('router', 'R2'); net.addDevice('router', 'R3');
  net.connect('R1', 'Gi0/0', 'R2', 'Gi0/0');
  net.connect('R1', 'Gi0/1', 'R3', 'Gi0/1');
  cfg(net, 'R1', `interface g0/1
    ip address 10.1.0.1 255.255.255.0
    no shutdown
    track 5 interface GigabitEthernet0/1 line-protocol
    interface g0/0
    ip address 10.0.0.1 255.255.255.0
    standby 1 ip 10.0.0.254
    standby 1 priority 120
    standby 1 preempt
    standby 1 track GigabitEthernet0/1 decrement 15
    standby 1 track 5 decrement 10
    no shutdown`);
  cfg(net, 'R2', 'interface g0/0\nip address 10.0.0.2 255.255.255.0\nstandby 1 ip 10.0.0.254\nstandby 1 priority 100\nstandby 1 preempt\nno shutdown');
  cfg(net, 'R3', 'interface g0/1\nip address 10.1.0.3 255.255.255.0\nno shutdown');
  const rc = run(net, 'R1', ['show running-config interface g0/0']);
  assert.match(rc, /^ standby 1 track GigabitEthernet0\/1 decrement 15\n standby 1 track 5 decrement 10$/m);
  assert.doesNotMatch(rc, /undefined/);
  assert.match(run(net, 'R1', ['show standby brief']), /^Gi0\/0\s+1\s+120 P Active/m);
  // both decrements apply when the uplink goes down: 120 - 15 - 10 = 95 < 100, R2 preempts
  cfg(net, 'R3', 'interface g0/1\nshutdown');
  const st = run(net, 'R1', ['show standby GigabitEthernet0/0 1']);
  assert.match(st, /State is Standby/);
  assert.match(st, /Priority 95 \(configured 120\)\n    Track interface GigabitEthernet0\/1 state Down decrement 15\n    Track object 5 state Down decrement 10/);
  assert.match(run(net, 'R2', ['show standby brief']), /^Gi0\/0\s+1\s+100 P Active/m);
  // the older form without the keyword still works
  cfg(net, 'R1', 'interface g0/0\nno standby 1 track GigabitEthernet0/1 decrement 15\nstandby 1 track GigabitEthernet0/1 30');
  assert.match(run(net, 'R1', ['show running-config interface g0/0']), /^ standby 1 track GigabitEthernet0\/1 30$/m);
  // show standby <iface> [group] [brief]
  assert.match(run(net, 'R1', ['show standby g0/0 brief']), /^Gi0\/0\s+1\s+/m);
  assert.doesNotMatch(run(net, 'R1', ['show standby g0/0 2']), /Group 1/);
  assert.doesNotMatch(run(net, 'R1', ['show standby g0/1']), /Group/);
  assert.match(run(net, 'R1', ['show standby g0/9']), /% Invalid input/);
});

test('show ip route <addr> covered only by the default route: % Network not in table; EIGRP AS in Known via', () => {
  const net = createNetwork();
  net.addDevice('router', 'R1'); net.addDevice('router', 'R2');
  net.connect('R1', 'Gi0/0', 'R2', 'Gi0/0');
  cfg(net, 'R1', 'interface g0/0\nip address 10.0.12.1 255.255.255.0\nno shutdown\nip route 0.0.0.0 0.0.0.0 10.0.12.2\nrouter eigrp 100\nnetwork 10.0.0.0');
  cfg(net, 'R2', 'interface g0/0\nip address 10.0.12.2 255.255.255.0\nno shutdown\ninterface lo0\nip address 2.2.2.2 255.255.255.255\nrouter eigrp 100\nnetwork 10.0.0.0\nnetwork 2.0.0.0');
  assert.match(run(net, 'R1', ['show ip route 8.8.8.8']), /% Network not in table/);
  assert.match(run(net, 'R1', ['show ip route 0.0.0.0']), /Routing entry for 0\.0\.0\.0\/0\n  Known via "static"/);
  assert.match(run(net, 'R1', ['show ip route 2.2.2.2']), /Routing entry for 2\.2\.2\.2\/32\n  Known via "eigrp 100", distance 90/);
});

test('show ip protocols lists interfaces enabled with "ip ospf <pid> area"', () => {
  const net = createNetwork();
  net.addDevice('router', 'R1');
  cfg(net, 'R1', 'interface lo0\nip address 1.1.1.1 255.255.255.255\nip ospf 1 area 0\ninterface g0/0\nip address 10.0.0.1 255.255.255.0\nip ospf 1 area 0\nno shutdown\ninterface g0/1\nip address 10.5.0.1 255.255.255.0\nip ospf 1 area 5\nno shutdown\nrouter ospf 1\nnetwork 10.9.0.0 0.0.255.255 area 0');
  const out = run(net, 'R1', ['show ip protocols']);
  assert.match(out, /  Routing for Networks:\n    10\.9\.0\.0 0\.0\.255\.255 area 0\n  Routing on Interfaces Configured Explicitly \(Area 0\):\n    (GigabitEthernet0\/0|Loopback0)\n    (GigabitEthernet0\/0|Loopback0)\n  Routing on Interfaces Configured Explicitly \(Area 5\):\n    GigabitEthernet0\/1\n/);
});

test('OSPF point-to-point neighbours show priority 0; show ip ospf interface shows authentication', () => {
  const net = createNetwork();
  net.addDevice('router', 'R1'); net.addDevice('router', 'R2');
  net.connect('R1', 'Gi0/0', 'R2', 'Gi0/0');
  net.connect('R1', 'Gi0/1', 'R2', 'Gi0/1');
  for (const [id, n] of [['R1', 1], ['R2', 2]]) {
    cfg(net, id, `interface g0/0
      ip address 10.0.12.${n} 255.255.255.0
      ip ospf 1 area 0
      ip ospf network point-to-point
      ip ospf authentication message-digest
      ip ospf message-digest-key 1 md5 K1
      no shutdown
      interface g0/1
      ip address 10.0.21.${n} 255.255.255.0
      ip ospf 1 area 0
      ip ospf priority 5
      ip ospf authentication
      ip ospf authentication-key PW
      no shutdown`);
  }
  const nb = run(net, 'R1', ['show ip ospf neighbor']);
  assert.match(nb, /^\S+\s+0\s+FULL\/  -\s+\S+\s+10\.0\.12\.2\s+GigabitEthernet0\/0$/m);
  assert.match(nb, /^\S+\s+5\s+FULL\/(DR|BDR)\s+\S+\s+10\.0\.21\.2\s+GigabitEthernet0\/1$/m);
  assert.match(run(net, 'R1', ['show ip ospf interface g0/0']), /Adjacent neighbor count is 1\n  Message digest authentication enabled\n    Youngest key id is 1$/);
  assert.match(run(net, 'R1', ['show ip ospf interface g0/1']), /  Simple password authentication enabled$/);
  // area-wide authentication counts too
  cfg(net, 'R1', 'interface g0/1\nno ip ospf authentication\nrouter ospf 1\narea 0 authentication message-digest');
  assert.match(run(net, 'R1', ['show ip ospf interface g0/1']), /  Message digest authentication enabled\n    No key configured, using default key id 0/);
});

test('show access-lists: wildcard bits for standard entries, remarks hidden and unnumbered, match counts', () => {
  const net = createNetwork();
  net.addDevice('router', 'R1');
  cfg(net, 'R1', `access-list 10 remark management hosts
    access-list 10 permit 10.1.1.0 0.0.0.255
    access-list 10 remark one more
    access-list 10 permit host 10.2.2.2
    access-list 10 deny any
    ip access-list standard NAMED
    remark first
    permit 10.3.0.0 0.0.255.255`);
  const out = run(net, 'R1', ['show access-lists']);
  assert.match(out, /^Standard IP access list 10\n    10 permit 10\.1\.1\.0, wildcard bits 0\.0\.0\.255\n    20 permit 10\.2\.2\.2\n    30 deny any$/m);
  assert.match(out, /^Standard IP access list NAMED\n    10 permit 10\.3\.0\.0, wildcard bits 0\.0\.255\.255$/m);
  assert.doesNotMatch(out, /remark/);
  // the running-config keeps the remarks in place and the wildcard form
  assert.match(runningConfig(net, net.devices.get('R1')), /^access-list 10 remark management hosts\naccess-list 10 permit 10\.1\.1\.0 0\.0\.0\.255\naccess-list 10 remark one more\naccess-list 10 permit 10\.2\.2\.2\naccess-list 10 deny any$/m);
  assert.match(runningConfig(net, net.devices.get('R1')), /^ip access-list standard NAMED\n remark first\n permit 10\.3\.0\.0 0\.0\.255\.255$/m);
  // inserting by number still works next to remarks
  cfg(net, 'R1', 'ip access-list standard 10\n15 deny 10.1.1.5');
  assert.match(run(net, 'R1', ['show access-lists 10']), /10 permit 10\.1\.1\.0, wildcard bits 0\.0\.0\.255\n    15 deny 10\.1\.1\.5\n    20 permit/);
  const acl = net.devices.get('R1').cfg.acls['10'];
  acl.entries.find((e) => e.seq === 20).hits = 1;
  acl.entries.find((e) => e.seq === 30).hits = 4;
  assert.match(run(net, 'R1', ['show access-lists 10']), /20 permit 10\.2\.2\.2 \(1 match\)\n    30 deny any \(4 matches\)/);
});

test('show ip bgp: a long prefix puts the next hop on the next line', () => {
  const net = createNetwork();
  net.addDevice('router', 'R1');
  cfg(net, 'R1', 'interface lo0\nip address 1.1.1.1 255.255.255.255\nip route 192.168.100.128 255.255.255.128 Null0\nip route 10.0.0.0 255.255.255.0 Null0\nrouter bgp 65001\nnetwork 192.168.100.128 mask 255.255.255.128\nnetwork 10.0.0.0 mask 255.255.255.0');
  const out = run(net, 'R1', ['show ip bgp']);
  assert.match(out, /^ \*>  10\.0\.0\.0\/24      0\.0\.0\.0 /m);
  assert.match(out, /^ \*>  192\.168\.100\.128\/25\n {22}0\.0\.0\.0 +0 +32768 i$/m);
});

test('NTP authentication key is shown encrypted with type 7, as IOS does', () => {
  const net = createNetwork();
  net.addDevice('router', 'R1');
  cfg(net, 'R1', 'ntp authentication-key 1 md5 TimeKey');
  const rc = runningConfig(net, net.devices.get('R1'));
  const m = /^ntp authentication-key 1 md5 ([0-9A-F]+) 7$/m.exec(rc);
  assert.ok(m, rc);
  // the encrypted form reads back to the same key
  const copy = createNetwork(JSON.parse(JSON.stringify(net.toJSON())));
  assert.equal(copy.devices.get('R1').cfg.mgmt.ntp.keys[1], 'TimeKey');
});

test('parser: default-information originate keywords in any order; DHCP pool network /prefix', () => {
  const net = createNetwork();
  net.addDevice('router', 'R1');
  const out = cfg(net, 'R1', 'router ospf 1\ndefault-information originate metric-type 1 metric 20\nexit\nip dhcp pool P\nnetwork 10.1.1.0 /24\nexit\nip dhcp pool Q\nnetwork 10.2.0.0 /33');
  assert.equal((out.match(/% Invalid/g) || []).length, 1, out);
  const rc = runningConfig(net, net.devices.get('R1'));
  assert.match(rc, /^ default-information originate metric 20 metric-type 1$/m);
  assert.match(rc, /^ip dhcp pool P\n network 10\.1\.1\.0 255\.255\.255\.0$/m);
  cfg(net, 'R1', 'router ospf 1\ndefault-information originate metric 5 always');
  assert.match(runningConfig(net, net.devices.get('R1')), /^ default-information originate always metric 5$/m);
  assert.match(cfg(net, 'R1', 'router ospf 1\ndefault-information originate metric-type 3'), /% Invalid input/);
});

test('CDP: a port with "no cdp enable" is not listed by the neighbour either', () => {
  const net = createNetwork();
  net.addDevice('router', 'R1'); net.addDevice('switch', 'SW1');
  net.connect('R1', 'Gi0/0', 'SW1', 'Gi0/1');
  cfg(net, 'R1', 'hostname R1\ninterface g0/0\nno shutdown');
  cfg(net, 'SW1', 'hostname SW1');
  assert.match(run(net, 'SW1', ['show cdp neighbors']), /^R1\s+Gig 0\/1|^R1\s+Gi0\/1/m);
  cfg(net, 'R1', 'interface g0/0\nno cdp enable');
  assert.match(run(net, 'SW1', ['show cdp neighbors']), /Total cdp entries displayed : 0/);
  assert.doesNotMatch(run(net, 'SW1', ['show cdp neighbors detail']), /Device ID: R1/);
  assert.match(run(net, 'R1', ['show cdp neighbors']), /Total cdp entries displayed : 0/);
  // LLDP: "no lldp transmit" on one side hides it from the other side only
  cfg(net, 'R1', 'lldp run\ninterface g0/0\nno lldp transmit');
  cfg(net, 'SW1', 'lldp run');
  assert.doesNotMatch(run(net, 'SW1', ['show lldp neighbors']), /^R1\s/m);
  assert.match(run(net, 'R1', ['show lldp neighbors']), /^SW1\s/m);
});
