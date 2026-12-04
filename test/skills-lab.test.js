// Solves the sample skills-competition task and checks the grader gives full marks.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createNetwork, runCommands, openTerminal } from '../src/index.js';
import { grade } from '../src/grader/index.js';

const lab = JSON.parse(readFileSync(new URL('../labs/skills-2026.json', import.meta.url), 'utf8'));
const conf = (net, d, text) => runCommands(net, d, ['conf t', ...text.trim().split('\n').map((x) => x.trim()).filter(Boolean), 'end']);

const SOLUTION = {
  SW1: `hostname SW1
    vtp mode server
    vtp domain SKILLS
    vtp password skills
    vlan 10
    name SALES
    vlan 20
    name ENG
    vlan 99
    name MGMT
    interface range fa0/1 - 10
    switchport mode access
    switchport access vlan 10
    interface range fa0/11 - 19
    switchport mode access
    switchport access vlan 20
    interface range fa0/1 - 19
    switchport port-security
    switchport port-security maximum 2
    switchport port-security mac-address sticky
    interface fa0/20
    switchport mode access
    switchport access vlan 99
    interface range fa0/23 - 24
    channel-group 1 mode active
    interface port-channel 1
    switchport mode trunk
    interface g0/1
    switchport mode trunk`,
  SW2: `hostname SW2
    vtp mode client
    vtp domain SKILLS
    vtp password skills
    interface range fa0/1 - 10
    switchport mode access
    switchport access vlan 10
    interface range fa0/11 - 19
    switchport mode access
    switchport access vlan 20
    interface range fa0/23 - 24
    channel-group 1 mode active
    interface port-channel 1
    switchport mode trunk
    interface g0/1
    switchport mode trunk`,
  MLS1: `hostname MLS1
    ip routing
    vtp mode transparent
    vlan 10
    vlan 20
    vlan 99
    spanning-tree vlan 1,10,20,99 root primary
    interface range fa0/1 - 2
    switchport trunk encapsulation dot1q
    switchport mode trunk
    interface g0/1
    no switchport
    ip address 10.0.1.2 255.255.255.252
    interface vlan 10
    ip address 192.168.10.1 255.255.255.0
    ip helper-address 10.0.1.1
    interface vlan 20
    ip address 192.168.20.1 255.255.255.0
    ip helper-address 10.0.1.1
    interface vlan 99
    ip address 192.168.99.1 255.255.255.0
    router ospf 1
    network 10.0.1.0 0.0.0.3 area 0
    network 192.168.0.0 0.0.255.255 area 0
    passive-interface vlan 10
    passive-interface vlan 20
    passive-interface vlan 99`,
  R1: `hostname R1
    ip domain-name skills.kr
    username admin secret Skills2026!
    crypto key generate rsa modulus 1024
    ip ssh version 2
    ip dhcp excluded-address 192.168.10.1 192.168.10.9
    ip dhcp excluded-address 192.168.20.1 192.168.20.9
    ip dhcp pool V10
    network 192.168.10.0 255.255.255.0
    default-router 192.168.10.1
    dns-server 192.168.99.100
    ip dhcp pool V20
    network 192.168.20.0 255.255.255.0
    default-router 192.168.20.1
    dns-server 192.168.99.100
    interface g0/1
    ip address 10.0.1.1 255.255.255.252
    no shutdown
    interface g0/0
    ip address 10.0.12.1 255.255.255.252
    no shutdown
    access-list 10 permit 192.168.99.0 0.0.0.255
    line vty 0 15
    login local
    transport input ssh
    access-class 10 in
    router ospf 1
    network 10.0.1.0 0.0.0.3 area 0
    network 10.0.12.0 0.0.0.3 area 0`,
  R2: `hostname R2
    interface g0/0
    ip address 10.0.12.2 255.255.255.252
    ip nat inside
    no shutdown
    interface s0/1/0
    ip address 203.0.113.1 255.255.255.252
    ip nat outside
    no shutdown
    access-list 1 permit 192.168.0.0 0.0.255.255
    ip nat inside source list 1 interface s0/1/0 overload
    ip route 0.0.0.0 0.0.0.0 203.0.113.2
    router ospf 1
    network 10.0.12.0 0.0.0.3 area 0
    default-information originate`,
};

test('unconfigured lab scores low', () => {
  const net = createNetwork(lab);
  const g = grade(net, lab.checks);
  assert.ok(g.percent < 20, `got ${g.percent}%`);
});

test('reference solution scores 100%', () => {
  const net = createNetwork(lab);
  for (const [d, text] of Object.entries(SOLUTION)) conf(net, d, text);
  const srv = net.devices.get('SRV1').host;
  Object.assign(srv, { ip: 0xc0a86364, prefix: 24, gateway: 0xc0a86301 });
  srv.services.dns.enabled = true;
  srv.services.dns.records = [{ name: 'www.skills.kr', type: 'A', addr: 0x08080808 }];
  net.changed();
  const g = grade(net, lab.checks);
  const failed = g.results.filter((r) => !r.ok);
  assert.deepEqual(failed, [], JSON.stringify(failed, null, 1));
  assert.equal(g.percent, 100);
  // SSH from the management server actually logs in
  const t = openTerminal(net, 'SRV1');
  t.input('ssh -l admin 10.0.1.1');
  t.input('Skills2026!');
  assert.match(t.prompt(), /^R1[>#]$/);
});
