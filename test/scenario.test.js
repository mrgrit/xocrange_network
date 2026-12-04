import test from 'node:test';
import assert from 'node:assert/strict';
import { createNetwork, runCommands, pingIp, fmtIPv4 } from '../src/index.js';

function build() {
  const net = createNetwork();
  net.batch(() => {
    for (const [t, n] of [['router', 'R1'], ['router', 'R2'], ['router', 'ISP'], ['switch', 'SW1'], ['switch', 'SW2'], ['pc', 'PC1'], ['pc', 'PC2'], ['pc', 'PC3'], ['server', 'WEB']]) net.addDevice(t, n);
    net.connect('R1', 'Gi0/0', 'SW1', 'Gi0/1');
    net.connect('SW1', 'Fa0/24', 'SW2', 'Fa0/24');
    net.connect('PC1', 'Fa0', 'SW1', 'Fa0/1');
    net.connect('PC2', 'Fa0', 'SW1', 'Fa0/2');
    net.connect('PC3', 'Fa0', 'SW2', 'Fa0/1');
    net.connect('R1', 'Gi0/1', 'R2', 'Gi0/0');
    net.connect('R2', 'Se0/1/0', 'ISP', 'Se0/1/0');
    net.connect('ISP', 'Gi0/0', 'WEB', 'Fa0');
  });
  const cfg = (d, text) => runCommands(net, d, ['conf t', ...text.trim().split('\n').map((x) => x.trim()), 'end']);
  cfg('SW1', `
    hostname SW1
    vtp domain SKILLS
    vtp password cisco
    vlan 10
    name SALES
    vlan 20
    name ENG
    interface fa0/1
    switchport mode access
    switchport access vlan 10
    interface fa0/2
    switchport mode access
    switchport access vlan 20
    interface g0/1
    switchport mode trunk
    interface fa0/24
    switchport mode trunk`);
  cfg('SW2', `
    hostname SW2
    vtp mode client
    vtp domain SKILLS
    vtp password cisco
    interface fa0/1
    switchport mode access
    switchport access vlan 10`);
  cfg('R1', `
    hostname R1
    ip dhcp excluded-address 192.168.10.1 192.168.10.9
    ip dhcp excluded-address 192.168.20.1 192.168.20.9
    ip dhcp pool V10
    network 192.168.10.0 255.255.255.0
    default-router 192.168.10.1
    dns-server 8.8.8.8
    ip dhcp pool V20
    network 192.168.20.0 255.255.255.0
    default-router 192.168.20.1
    interface g0/0
    no shutdown
    interface g0/0.10
    encapsulation dot1Q 10
    ip address 192.168.10.1 255.255.255.0
    interface g0/0.20
    encapsulation dot1Q 20
    ip address 192.168.20.1 255.255.255.0
    interface g0/1
    ip address 10.0.12.1 255.255.255.252
    no shutdown
    router ospf 1
    router-id 1.1.1.1
    network 192.168.10.0 0.0.0.255 area 0
    network 192.168.20.0 0.0.0.255 area 0
    network 10.0.12.0 0.0.0.3 area 0
    passive-interface g0/0.10
    passive-interface g0/0.20`);
  cfg('R2', `
    hostname R2
    ip domain-name skills.local
    username admin privilege 15 secret Pa55w0rd
    crypto key generate rsa modulus 1024
    ip ssh version 2
    line vty 0 4
    login local
    transport input ssh
    interface lo0
    ip address 2.2.2.2 255.255.255.255
    interface g0/0
    ip address 10.0.12.2 255.255.255.252
    ip nat inside
    no shutdown
    interface s0/1/0
    ip address 203.0.113.1 255.255.255.252
    ip nat outside
    clock rate 64000
    no shutdown
    access-list 1 permit 192.168.0.0 0.0.255.255
    ip nat inside source list 1 interface s0/1/0 overload
    ip route 0.0.0.0 0.0.0.0 203.0.113.2
    router ospf 1
    router-id 2.2.2.2
    network 10.0.12.0 0.0.0.3 area 0
    network 2.2.2.2 0.0.0.0 area 0
    default-information originate`);
  cfg('ISP', `
    hostname ISP
    interface s0/1/0
    ip address 203.0.113.2 255.255.255.252
    no shutdown
    interface g0/0
    ip address 8.8.8.1 255.255.255.0
    no shutdown`);
  for (const p of ['PC1', 'PC2', 'PC3']) net.devices.get(p).host.ipMode = 'dhcp';
  const web = net.devices.get('WEB').host;
  Object.assign(web, { ip: (8 << 24) + (8 << 16) + (8 << 8) + 8, prefix: 24, gateway: (8 << 24) + (8 << 16) + (8 << 8) + 1 });
  web.services.dns.enabled = true;
  web.services.dns.records.push({ name: 'www.skills.kr', type: 'A', addr: web.ip });
  net.changed();
  return net;
}

test('VTP client learns VLANs', () => {
  const net = build();
  assert.ok(net.devices.get('SW2').cfg.vlans.has(20));
  assert.match(runCommands(net, 'SW2', ['show vlan brief']), /20\s+ENG/);
});

test('DHCP over router-on-a-stick', () => {
  const net = build();
  const h1 = net.devices.get('PC1').host;
  const h3 = net.devices.get('PC3').host;
  assert.equal(fmtIPv4(h1.ip), '192.168.10.10');
  assert.equal(fmtIPv4(h3.ip), '192.168.10.11');
  assert.equal(fmtIPv4(net.devices.get('PC2').host.ip), '192.168.20.10');
});

test('inter-VLAN, OSPF, NAT reachability', () => {
  const net = build();
  assert.deepEqual(pingIp(net, 'PC1', '192.168.20.10'), ['!', '!', '!', '!']);
  const nb = runCommands(net, 'R1', ['show ip ospf neighbor']);
  assert.match(nb, /2\.2\.2\.2\s+1\s+FULL\/(DR|BDR)/);
  const rt = runCommands(net, 'R1', ['show ip route']);
  assert.match(rt, /O\*E2\s+0\.0\.0\.0\/0 \[110\/1\] via 10\.0\.12\.2/);
  assert.match(rt, /O\s+2\.2\.2\.2\/32 \[110\/2\]/);
  assert.deepEqual(pingIp(net, 'PC1', '8.8.8.8'), ['!', '!', '!', '!']);
  assert.match(runCommands(net, 'R2', ['show ip nat translations']), /icmp 203\.0\.113\.1:\d+\s+192\.168\.10\.10/);
});

test('PC command prompt + DNS', () => {
  const net = build();
  const out = runCommands(net, 'PC1', ['ping www.skills.kr']);
  assert.match(out, /Reply from 8\.8\.8\.8: bytes=32 time<1ms TTL=125/);
});

test('ACL blocks traffic and counts matches', () => {
  const net = build();
  runCommands(net, 'R1', ['conf t', 'ip access-list extended BLOCK', 'deny icmp 192.168.20.0 0.0.0.255 host 2.2.2.2', 'permit ip any any', 'int g0/0.20', 'ip access-group BLOCK in', 'end']);
  assert.deepEqual(pingIp(net, 'PC2', '2.2.2.2'), ['U', 'U', 'U', 'U']);
  assert.deepEqual(pingIp(net, 'PC1', '2.2.2.2'), ['!', '!', '!', '!']);
  assert.match(runCommands(net, 'R1', ['show access-lists']), /10 deny icmp 192\.168\.20\.0 0\.0\.0\.255 host 2\.2\.2\.2 \(4 match\(es\)\)/);
});

test('SSH login from PC', () => {
  const net = build();
  const { openTerminal } = { openTerminal: null };
  void openTerminal;
  const out = runCommands(net, 'PC1', ['ssh -l admin 10.0.12.2', 'Pa55w0rd', 'show run | include hostname']);
  assert.match(out, /hostname R2/);
});

test('running-config round trip', () => {
  const net = build();
  const json = net.toJSON();
  const net2 = createNetwork(json);
  for (const id of ['R1', 'R2', 'SW1']) {
    assert.equal(runCommands(net2, id, ['show run']), runCommands(net, id, ['show run']));
  }
  assert.deepEqual(pingIp(net2, 'PC1', '8.8.8.8'), ['!', '!', '!', '!']);
});

test('CLI errors look like IOS', () => {
  const net = build();
  const out = runCommands(net, 'R1', ['conf t', 'ip adress 1.1.1.1']);
  assert.match(out, /\n\s+\^\n% Invalid input detected at '\^' marker\./);
  assert.match(runCommands(net, 'R1', ['sh ip int br']), /GigabitEthernet0\/0\.10\s+192\.168\.10\.1/);
  assert.match(runCommands(net, 'SW1', ['conf t', 'int fa0/3', 'switchport port-security']), /dynamic port/);
});
