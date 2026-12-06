// [labs-ne] NE 기능경기 4-hour task labs ne-e02 … ne-e12 (content-pack/ne-worldskills):
//  (a) a second solution written differently from the reference (other command forms, order, valid values)
//      scores 100% and survives save/load;
//  (b) wrong answers that remove or alter one key setting fail exactly the listed checks;
//  plus the task conventions: 100 points in parts, score table in the task text, level 3, 240 minutes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createNetwork, runCommands } from '../src/index.js';
import { grade } from '../src/grader/index.js';
import { buildLab, applySolution } from '../tools/lab-kit.mjs';

const load = async (id) => (await import(`../labs/src/${id}.mjs`)).default;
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
// replace the first occurrence of `from` in a device's config text
function edit(sol, dev, from, to) {
  const text = sol.config[dev];
  assert.ok(text != null && text.includes(from), `${dev}: "${from}" not found`);
  sol.config[dev] = text.replace(from, to);
  return sol;
}
// alt: a second solution object ({config, hosts, servers, wireless, steps});
// wrongs: [[name, (clone of reference solution) => mutated solution, [failing check ids]]]
function checkLab(id, alt, wrongs) {
  test(`labs-ne ${id}: second solution scores 100% and survives reload`, async () => {
    const lab = await load(id);
    const net = fresh(lab);
    applySolution(net, alt);
    assert.deepEqual(failed(net, lab), []);
    assert.deepEqual(failed(createNetwork(net.toJSON()), lab), [], 'after reload');
  });
  for (const [name, mut, fails] of wrongs) {
    test(`labs-ne ${id}: wrong answer "${name}" fails ${fails.join(', ')}`, async () => {
      const lab = await load(id);
      const net = fresh(lab);
      applySolution(net, mut(clone(lab.solution)));
      assert.deepEqual(failed(net, lab), [...fails].sort());
    });
  }
}
// lab conventions: 100 points, unique ids, every check has a part, score table in the task
function checkTable(id) {
  test(`labs-ne ${id}: 100 points, parts, score table`, async () => {
    const lab = await load(id);
    assert.equal(lab.checks.reduce((a, c) => a + (c.points ?? 1), 0), 100, id);
    assert.equal(new Set(lab.checks.map((c) => c.id)).size, lab.checks.length, 'duplicate check ids');
    for (const c of lab.checks) assert.ok(c.part, `${c.id} has no part`);
    const rows = [...lab.task.matchAll(/^\| (\d\. [^|]+) \| (\d+) \|$/gm)];
    assert.ok(rows.length >= 4);
    assert.equal(rows.reduce((a, r) => a + Number(r[2]), 0), 100);
    assert.match(lab.task, /\| 합계 \| 100 \|/);
    assert.equal(lab.minutes, 240);
    assert.equal(lab.level, 3);
    assert.equal(lab.track, 'NE 기능경기');
  });
}

// BEGIN ne-e02-hq-branch
checkTable('ne-e02-hq-branch');
{
  // second answer: interface-mode OSPF on the branches, named standard ACLs for PAT and VTY,
  // passive-interface default, other ACL forms; DHCP pools written network-first, then PCs renew
  const vty = (name) => `ip access-list standard ${name}
    permit 172.16.99.0 0.0.0.255
    line vty 0 15
    transport input ssh
    login local
    access-class ${name} in`;
  const sec = `ip domain-name ws.example
    username netadmin privilege 1 secret Adm1nPass
    enable secret En4ble26
    ip ssh version 2
    crypto key generate rsa general-keys modulus 1024`;
  checkLab('ne-e02-hq-branch', {
    config: {
      'HQ-MLS': `vlan 100
        name SERVER
        vlan 99
        name MGMT
        vlan 10
        name USER
        ip routing
        int g0/1
        no switchport
        ip address 172.16.255.2 255.255.255.252
        int fa0/1
        switchport trunk encapsulation dot1q
        switchport mode trunk
        int fa0/10
        switchport access vlan 100
        int fa0/11
        switchport access vlan 100
        int vlan 10
        ip address 172.16.10.1 255.255.255.0
        ip helper-address 172.16.255.1
        int vlan 99
        ip address 172.16.99.1 255.255.255.0
        int vlan 100
        ip address 172.16.100.1 255.255.255.0
        router ospf 1
        router-id 2.2.2.2
        passive-interface default
        no passive-interface GigabitEthernet0/1
        network 172.16.10.0 0.0.0.255 area 0
        network 172.16.99.0 0.0.0.255 area 0
        network 172.16.100.0 0.0.0.255 area 0
        network 172.16.255.0 0.0.0.3 area 0
        end
        copy running-config startup-config`,
      'HQ-SW': `vlan 10
        name USER
        vlan 99
        name MGMT
        vlan 100
        name SERVER
        int g0/1
        switchport mode trunk
        int fa0/1
        switchport access vlan 10
        int fa0/2
        switchport access vlan 99`,
      'HQ-R': `${sec}
        username BR1-R password 0 WanLink26
        int s0/1/0
        encapsulation ppp
        ppp authentication chap
        ip address 10.0.12.1 255.255.255.252
        clock rate 128000
        no shut
        int g0/0
        ip address 172.16.255.1 255.255.255.252
        no shut
        int g0/1
        ip address 203.0.113.2 255.255.255.248
        no shut
        ip route 0.0.0.0 0.0.0.0 GigabitEthernet0/1 203.0.113.1
        int tunnel 0
        tunnel source 203.0.113.2
        tunnel destination 198.51.100.2
        ip address 10.0.13.1 255.255.255.252
        router ospf 1
        router-id 1.1.1.1
        network 10.0.12.1 0.0.0.0 area 0
        network 10.0.13.1 0.0.0.0 area 0
        network 172.16.255.1 0.0.0.0 area 0
        default-information originate
        ip dhcp excluded-address 172.16.10.1 172.16.10.10
        ip dhcp pool HQ-USER
        network 172.16.10.0 255.255.255.0
        default-router 172.16.10.1
        dns-server 172.16.100.10
        domain-name ws.example
        ip access-list standard NAT-SRC
        permit 172.16.0.0 0.0.255.255
        permit 192.168.0.0 0.0.255.255
        ip nat inside source static 172.16.100.20 203.0.113.5
        ip nat inside source list NAT-SRC interface g0/1 overload
        int g0/0
        ip nat inside
        int s0/1/0
        ip nat inside
        int tunnel0
        ip nat inside
        int g0/1
        ip nat outside
        ip access-group INET-IN in
        ip access-list extended INET-IN
        permit icmp any 203.0.113.0 0.0.0.7 echo-reply
        permit tcp any any established
        permit tcp any host 203.0.113.5 eq www
        permit gre any host 203.0.113.2
        ${vty('VTY-MGMT')}
        end
        write memory`,
      'BR1-R': `${sec}
        username HQ-R password WanLink26
        int s0/1/0
        ip address 10.0.12.2 255.255.255.252
        encapsulation ppp
        ppp authentication chap
        no shut
        ip ospf 1 area 0
        int g0/0
        ip address 192.168.1.1 255.255.255.0
        no shut
        ip ospf 1 area 0
        ip access-group BLOCK-MGMT in
        router ospf 1
        router-id 3.3.3.3
        passive-interface g0/0
        ip dhcp excluded-address 192.168.1.1 192.168.1.10
        ip dhcp pool BR1-LAN
        network 192.168.1.0 255.255.255.0
        default-router 192.168.1.1
        dns-server 172.16.100.10
        domain-name ws.example
        ip access-list extended BLOCK-MGMT
        deny ip any 172.16.99.0 0.0.0.255
        permit ip any any
        ${vty('VTY-MGMT')}
        end
        write memory`,
      'BR2-R': `${sec}
        int g0/1
        ip address 198.51.100.2 255.255.255.252
        no shut
        int g0/0
        ip address 192.168.2.1 255.255.255.0
        no shut
        ip access-group BLOCK-MGMT in
        ip route 203.0.113.2 255.255.255.255 GigabitEthernet0/1 198.51.100.1
        int tun0
        ip address 10.0.13.2 255.255.255.252
        tunnel source g0/1
        tunnel destination 203.0.113.2
        ip ospf 1 area 0
        int g0/0
        ip ospf 1 area 0
        router ospf 1
        router-id 4.4.4.4
        passive-interface GigabitEthernet0/0
        ip dhcp excluded-address 192.168.2.1 192.168.2.10
        ip dhcp pool BR2-LAN
        network 192.168.2.0 255.255.255.0
        dns-server 172.16.100.10
        default-router 192.168.2.1
        domain-name ws.example
        ip access-list extended BLOCK-MGMT
        deny ip 192.168.2.0 0.0.0.255 172.16.99.0 0.0.0.255
        permit ip any any
        ${vty('VTY-MGMT')}
        end
        copy running-config startup-config`,
    },
    servers: { DNS: { dns: [{ name: 'inet.ws.example', value: '192.0.2.100' }, { name: 'www.ws.example', value: '172.16.100.20' }] } },
    // ipconfig /renew after the pools are complete
    steps: ['HQ-PC', 'BR1-PC1', 'BR1-PC2', 'BR2-PC1', 'BR2-PC2'].map((h) => ({ host: h, dhcp: true })),
  }, [
    ['CHAP password differs on BR1-R', (s) => edit(s, 'BR1-R', 'username HQ-R password WanLink26', 'username HQ-R password WanLink62'), ['def-br1', 'name-www', 'nbr-hqr', 'rt-br1-br2', 'ser-up']],
    ['INET-IN without established', (s) => drop(s, 'HQ-R', 'permit tcp any any established'), ['web-out']],
    ['INET-IN without the GRE permit', (s) => drop(s, 'HQ-R', 'permit gre host 198.51.100.2 host 203.0.113.2'), ['br-web-ok', 'def-br2', 'inet-br2', 'name-inet', 'nbr-hqr', 'nbr-tun', 'pat', 'rt-br1-br2', 'rt-hq-br2', 'ssh-br2', 'tun-ping']],
    ['HQ-R VTY without access-class', (s) => drop(s, 'HQ-R', 'access-class 10 in'), ['ssh-deny-hq']],
    ['no static NAT for WEB', (s) => drop(s, 'HQ-R', 'ip nat inside source static 172.16.100.20 203.0.113.5'), ['inet-http', 'static']],
  ]);
}
// END ne-e02-hq-branch

// BEGIN ne-e03-wireless
checkTable('ne-e03-wireless');
checkLab('ne-e03-wireless', {
  config: {
    MLS1: `ip dhcp pool LAP
      network 172.16.99.0 255.255.255.0
      default-router 172.16.99.1
      option 43 hex f104ac106405
      ip dhcp excluded-address 172.16.99.1 172.16.99.20
      access-list 120 deny ip 172.16.20.0 0.0.0.255 172.16.0.0 0.0.255.255
      access-list 120 permit ip any any
      interface range vlan 10 , vlan 30
      ip helper-address 172.16.100.10
      int vlan 20
      ip helper-address 172.16.100.10
      ip access-group 120 in
      int fa0/1
      switchport trunk encapsulation dot1q
      switchport trunk allowed vlan 10,20,100
      switchport mode trunk`,
    SW2: `vlan 99
      name AP-MGMT
      vlan 30
      name CONF
      vlan 10
      name STAFF
      int fa0/1
      switchport trunk native vlan 99
      switchport trunk allowed vlan 10,30
      switchport trunk allowed vlan add 99
      switchport mode trunk
      int g0/1
      switchport mode trunk`,
    SW1: `int g0/1
      switchport mode trunk
      vlan 99
      name AP-MGMT
      int fa0/1
      switchport access vlan 99
      switchport mode access
      int fa0/2
      switchport access vlan 99
      switchport mode access`,
  },
  wireless: {
    WLC1: {
      mgmt: { ip: '172.16.100.5/24', gateway: '172.16.100.1', vlan: 100 },
      ifaces: [
        { name: 'wl-guest', vlan: 20, ip: '172.16.20.5/24', gateway: '172.16.20.1' },
        { name: 'wl-staff', vlan: 10, ip: '172.16.10.5/24', gateway: '172.16.10.1' },
      ],
      radius: [{ ip: '172.16.100.10', port: 1812, secret: 'WsRad#2026' }],
      wlans: [
        { id: 5, profile: 'GST', ssid: 'WS-GUEST', security: 'wpa2-psk', psk: 'Guest#2026', iface: 'wl-guest' },
        { id: 7, profile: 'EMP', ssid: 'WS-STAFF', security: 'wpa2-ent', iface: 'wl-staff' },
      ],
    },
    AP1: {
      mgmt: { mode: 'static', ip: '172.16.99.10/24', gateway: '172.16.99.1' },
      channel: 11,
      ssids: [
        { ssid: 'WS-BOARD', security: 'wpa2-psk', psk: 'Board#2026', vlan: 10, hidden: true },
        { ssid: 'WS-CONF', security: 'wpa2-ent', vlan: 30 },
      ],
      radius: { ip: '172.16.100.10', secret: 'WsRad#2026' },
    },
    'WR-SHOP': {
      wan: { mode: 'static', ip: '203.0.113.6/30', gateway: '203.0.113.5', dns: '198.51.100.100' },
      lan: { ip: '192.168.10.1/24' },
      dhcp: { enabled: true, start: '192.168.10.50', count: 30, dns: '198.51.100.100' },
      radio: { ssid: 'WS-SHOP', security: 'wpa2-psk', psk: 'Shop#2026', channel: 1 },
    },
    'GUEST-NB': { ssid: 'WS-GUEST', security: 'wpa2-psk', psk: 'Guest#2026' },
    'STAFF-NB': { ssid: 'WS-STAFF', security: 'wpa2-ent', user: 'hong', password: 'Hong#2026' },
    'BOARD-NB': { ssid: 'WS-BOARD', security: 'wpa2-psk', psk: 'Board#2026' },
    'CONF-NB': { ssid: 'WS-CONF', security: 'wpa2-ent', user: 'choi', password: 'Choi#2026' },
    'SHOP-NB': { ssid: 'WS-SHOP', security: 'wpa2-psk', psk: 'Shop#2026' },
  },
  servers: {
    SRV1: {
      aaa: {
        clients: [{ name: 'AP-CONF', ip: '172.16.99.10', key: 'WsRad#2026', proto: 'radius' }, { name: 'CTRL', ip: '172.16.100.5', key: 'WsRad#2026', proto: 'radius' }],
        users: [{ username: 'choi', password: 'Choi#2026' }, { username: 'hong', password: 'Hong#2026' }],
      },
      dhcp: [
        { name: 'V30', gateway: '172.16.30.1', dns: '198.51.100.100', start: '172.16.30.100', max: 100 },
        { name: 'V20', gateway: '172.16.20.1', dns: '198.51.100.100', start: '172.16.20.100', max: 100 },
        { name: 'V10', gateway: '172.16.10.1', dns: '198.51.100.100', start: '172.16.10.100', max: 100 },
      ],
    },
  },
  hosts: Object.fromEntries(['GUEST-NB', 'STAFF-NB', 'BOARD-NB', 'CONF-NB', 'SHOP-NB', 'SHOP-PC'].map((h) => [h, { dhcp: true }])),
  steps: [
    { device: 'MLS1', exec: ['copy running-config startup-config', ''] },
    { device: 'SW1', exec: ['copy running-config startup-config', ''] },
    { device: 'SW2', exec: ['write'] },
  ],
}, [
  ['SW2 Fa0/1 native VLAN left at 1', (s) => drop(s, 'SW2', 'switchport trunk native vlan 99'), ['sw2-native', 'ap-mgmt', 'conf-nb', 'conf-nb-ip', 'conf-srv']],
  ['no option 43 in the AP pool', (s) => drop(s, 'MLS1', 'option 43 hex f104.ac10.6405'), ['opt43', 'lap1', 'lap2', 'staff-nb', 'guest-nb', 'staff-nb-ip', 'guest-nb-ip', 'staff-srv', 'staff-range', 'staff-dns', 'staff-web', 'guest-web', 'guest-dns']],
  ['guest ACL not applied', (s) => drop(s, 'MLS1', 'ip access-group GUEST-IN in'), ['guest-deny-srv', 'guest-deny-conf', 'guest-acl-where']],
  ['AP1 not a RADIUS client', (s) => { s.servers.SRV1.aaa.clients = s.servers.SRV1.aaa.clients.filter((c) => c.name !== 'AP1'); return s; }, ['conf-nb', 'conf-nb-ip', 'conf-srv']],
]);
// END ne-e03-wireless

// BEGIN ne-e04-voip
checkTable('ne-e04-voip');
checkLab('ne-e04-voip', {
  config: {
    'HQ-SW': `vlan 110
      name VOICE
      vlan 10
      name DATA
      int fa0/24
      power inline never
      int fa0/1
      switchport access vlan 10
      switchport voice vlan 110
      auto qos voip cisco-phone
      int fa0/2
      switchport access vlan 10
      switchport voice vlan 110
      auto qos voip cisco-phone
      int fa0/3
      switchport access vlan 10
      switchport voice vlan 110
      auto qos voip cisco-phone
      int fa0/5
      switchport access vlan 10
      int g0/1
      switchport mode trunk`,
    'BR-SW': `vlan 120
      name VOICE
      vlan 20
      name DATA
      int range fa0/1 - 2
      switchport voice vlan 120
      switchport access vlan 20
      auto qos voip cisco-phone
      int fa0/24
      power inline never
      int g0/1
      switchport mode trunk`,
    'HQ-CME': `int g0/0.110
      encapsulation dot1q 110
      ip add 192.168.110.1 255.255.255.0
      int g0/0.10
      encapsulation dot1q 10
      ip add 192.168.10.1 255.255.255.0
      int g0/0
      no shut
      int s0/1/0
      clock rate 2000000
      ip dhcp excluded-address 192.168.110.1 192.168.110.10
      ip dhcp excluded-address 192.168.10.1 192.168.10.10
      ip dhcp pool PHONES
      network 192.168.110.0 255.255.255.0
      option 150 ip 192.168.110.1
      default-router 192.168.110.1
      ip dhcp pool USERS
      network 192.168.10.0 255.255.255.0
      default-router 192.168.10.1
      ip route 192.168.20.0 255.255.255.0 10.0.12.2
      ip route 192.168.120.0 255.255.255.0 10.0.12.2
      telephony-service
      ip source-address 192.168.110.1 port 2000
      max-dn 4
      max-ephones 4
      auto assign 1 to 4
      ephone-dn 4
      number 1004
      ephone-dn 3
      number 1003
      ephone-dn 2
      number 1002
      ephone-dn 1
      number 1001
      dial-peer voice 200 voip
      session target ipv4:192.168.120.1
      destination-pattern 2...
      codec g711ulaw`,
    'BR-CME': `int g0/0
      no shut
      int g0/0.120
      encapsulation dot1q 120
      ip add 192.168.120.1 255.255.255.0
      int g0/0.20
      encapsulation dot1q 20
      ip add 192.168.20.1 255.255.255.0
      ip dhcp excluded-address 192.168.120.1 192.168.120.10
      ip dhcp excluded-address 192.168.20.1 192.168.20.10
      ip dhcp pool PHONES
      network 192.168.120.0 255.255.255.0
      default-router 192.168.120.1
      option 150 ip 192.168.120.1
      ip dhcp pool USERS
      network 192.168.20.0 255.255.255.0
      default-router 192.168.20.1
      ip route 192.168.10.0 255.255.255.0 10.0.12.1
      ip route 192.168.110.0 255.255.255.0 10.0.12.1
      telephony-service
      max-ephones 2
      max-dn 2
      ip source-address 192.168.120.1 port 2000
      auto assign 1 to 2
      ephone-dn 1
      number 2001
      ephone-dn 2
      number 2002
      dial-peer voice 100 voip
      destination-pattern 1...
      codec g711ulaw
      session target ipv4:192.168.110.1`,
  },
  hosts: { 'HQ-PC2': { dhcp: true, cipc: { tftp: '192.168.110.1' } }, 'HQ-PC1': { dhcp: true }, 'BR-PC1': { dhcp: true } },
  steps: [
    { device: 'HQ-SW', exec: ['copy running-config startup-config', ''] },
    { device: 'BR-SW', exec: ['write'] },
    { device: 'HQ-CME', exec: ['copy running-config startup-config', ''] },
    { device: 'BR-CME', exec: ['copy running-config startup-config', ''] },
  ],
}, [
  ['HQ voice pool without option 150', (s) => drop(s, 'HQ-CME', 'option 150 ip 192.168.110.1'), ['hq-opt150', 'hq-p1', 'hq-p2', 'hq-p3', 'hq-local', 'hq-br', 'br-hq', 'busy', 'no-3xxx']],
  ['BR dial-peer keeps the default codec', (s) => drop(s, 'BR-CME', 'codec g711ulaw'), ['br-codec', 'hq-br', 'br-hq', 'cipc-br', 'br-cipc']],
  ['HQ-SW Fa0/24 still powers devices', (s) => drop(s, 'HQ-SW', 'power inline never'), ['hq-poe']],
  ['BR-CME limited to one directory number', (s) => edit(s, 'BR-CME', 'max-dn 2', 'max-dn 1'), ['br-max', 'br-dn2', 'br-p2', 'br-local', 'br-hq', 'cipc-br']],
]);
// END ne-e04-voip

// BEGIN ne-e05-vpn
checkTable('ne-e05-vpn');
{
  // second answer: numbered crypto/NAT ACLs, other keyword order, interface-mode OSPF with passive default,
  // next-hop static routes over the VTI, tunnel source as an address, named standard PAT ACLs
  const pol = (peer, key) => `license boot module c2900 technology-package securityk9
    crypto isakmp key ${key} address ${peer}
    crypto isakmp policy 10
    group 14
    authentication pre-share
    hash sha256
    encr aes 256`;
  checkLab('ne-e05-vpn', {
    config: {
      'HQ-R': `${pol('198.51.100.9', 'Br3Key2026')}
        crypto isakmp key Br1Key2026 address 198.51.100.1
        crypto isakmp key Br2Key2026 address 198.51.100.5
        crypto ipsec transform-set TS-VTI esp-sha256-hmac esp-aes 256
        crypto ipsec profile PROF-VTI
        set transform-set TS-VTI
        int tunnel3
        ip address 172.31.3.1 255.255.255.252
        tunnel mode ipsec ipv4
        tunnel source g0/1
        tunnel destination 198.51.100.9
        tunnel protection ipsec profile PROF-VTI
        ip route 10.13.1.0 255.255.255.0 172.31.3.2
        crypto ipsec transform-set TS-GRE esp-sha256-hmac esp-aes 256
        mode transport
        crypto ipsec profile PROF-GRE
        set transform-set TS-GRE
        int tunnel2
        ip address 172.31.2.1 255.255.255.252
        tunnel source 203.0.113.1
        tunnel destination 198.51.100.5
        tunnel protection ipsec profile PROF-GRE
        ip ospf 1 area 0
        int g0/0
        ip ospf 1 area 0
        router ospf 1
        passive-interface default
        no passive-interface Tunnel2
        crypto ipsec transform-set TS-BR1 esp-aes 256 esp-sha256-hmac
        access-list 110 permit ip 10.10.10.0 0.0.0.255 10.11.1.0 0.0.0.255
        crypto map VPN-MAP 10 ipsec-isakmp
        match address 110
        set transform-set TS-BR1
        set peer 198.51.100.1
        int g0/1
        crypto map VPN-MAP
        access-list 120 deny ip 10.10.10.0 0.0.0.255 10.11.1.0 0.0.0.255
        access-list 120 permit ip 10.10.10.0 0.0.0.255 any
        ip nat inside source list 120 interface g0/1 overload
        no ip nat inside source list 1 interface g0/1 overload
        end
        clear ip nat translation *
        copy running-config startup-config`,
      'BR1-R': `${pol('203.0.113.1', 'Br1Key2026')}
        crypto ipsec transform-set TS-BR1 esp-aes 256 esp-sha256-hmac
        access-list 110 permit ip 10.11.1.0 0.0.0.255 10.10.10.0 0.0.0.255
        crypto map VPN-MAP 10 ipsec-isakmp
        set peer 203.0.113.1
        match address 110
        set transform-set TS-BR1
        ip access-list extended OUTSIDE-IN
        permit esp any any
        permit udp any any eq 500
        access-list 120 deny ip 10.11.1.0 0.0.0.255 10.10.10.0 0.0.0.255
        access-list 120 permit ip 10.11.1.0 0.0.0.255 any
        ip nat inside source list 120 interface g0/1 overload
        int g0/0
        ip nat inside
        int g0/1
        ip nat outside
        crypto map VPN-MAP
        end
        write memory`,
      'BR2-R': `${pol('203.0.113.1', 'Br2Key2026')}
        crypto ipsec transform-set TS-GRE esp-sha256-hmac esp-aes 256
        mode transport
        crypto ipsec profile PROF-GRE
        set transform-set TS-GRE
        int tunnel0
        ip address 172.31.2.2 255.255.255.252
        tunnel source 198.51.100.5
        tunnel destination 203.0.113.1
        tunnel protection ipsec profile PROF-GRE
        ip ospf 1 area 0
        int g0/0
        ip ospf 1 area 0
        ip nat inside
        int s0/1/0
        ip nat outside
        router ospf 1
        passive-interface g0/0
        ip access-list standard LAN2
        permit 10.12.1.0 0.0.0.255
        ip nat inside source list LAN2 interface s0/1/0 overload
        end
        write memory`,
      'BR3-R': `${pol('203.0.113.1', 'Br3Key2026')}
        crypto ipsec transform-set TS-VTI esp-sha256-hmac esp-aes 256
        mode tunnel
        crypto ipsec profile PROF-VTI
        set transform-set TS-VTI
        int tunnel0
        ip address 172.31.3.2 255.255.255.252
        tunnel source s0/1/0
        tunnel destination 203.0.113.1
        tunnel mode ipsec ipv4
        tunnel protection ipsec profile PROF-VTI
        ip route 10.10.10.0 255.255.255.0 172.31.3.1
        ip access-list standard LAN3
        permit 10.13.1.0 0.0.0.255
        ip nat inside source list LAN3 interface s0/1/0 overload
        int g0/0
        ip nat inside
        int s0/1/0
        ip nat outside
        end
        write memory`,
    },
  }, [
    ['BR1-R PAT without the NAT exemption', (s) => drop(s, 'BR1-R', 'deny ip 10.11.1.0 0.0.0.255 10.10.10.0 0.0.0.255'), ['br1-back', 'br1-nonat-br', 'br1-ping', 'br1-sa-br', 'br1-sa-hq']],
    ['BR1-R OUTSIDE-IN without ESP', (s) => drop(s, 'BR1-R', 'permit esp host 203.0.113.1 host 198.51.100.1'), ['br1-back', 'br1-ping', 'br1-sa-br']],
    ['BR2-R transform-set in tunnel mode', (s) => edit(s, 'BR2-R', 'mode transport', 'mode tunnel'), ['br2-back', 'br2-mode', 'br2-nbr', 'br2-ping', 'br2-rt-br', 'br2-rt-hq', 'br2-sa']],
    ['BR3-R tunnel left in GRE mode', (s) => drop(s, 'BR3-R', 'tunnel mode ipsec ipv4'), ['br3-back', 'br3-http', 'br3-ident', 'br3-ike', 'br3-mode-br', 'br3-ping', 'br3-sa']],
  ]);
}
// END ne-e05-vpn

// BEGIN ne-e06-device-mgmt
{
  const NEW = 'c2900-universalk9-mz.SPA.155-3.M4a.bin';
  const OLD = 'c2900-universalk9-mz.SPA.151-4.M4.bin';
  // find the one solution step of a device whose text (config or joined exec/input lines) contains `text`
  const e06step = (s, dev, text) => {
    const st = s.steps.find((x) => x.device === dev && [x.config, ...(x.exec || []), ...(x.input || [])].some((t) => t && t.includes(text)));
    assert.ok(st, `${dev}: no step with "${text}"`);
    return st;
  };
  const e06drop = (s, dev, text) => {
    const st = e06step(s, dev, text);
    if (st.config != null) st.config = st.config.split('\n').filter((l) => !l.includes(text)).join('\n');
    else s.steps.splice(s.steps.indexOf(st), 1);
    return s;
  };
  const e06input = (s, dev, line) => {
    const st = e06step(s, dev, line);
    st.input = st.input.filter((l) => l !== line);
    return s;
  };
  checkTable('ne-e06-device-mgmt');
  checkLab('ne-e06-device-mgmt', {
    steps: [
      // services first, then switches, then routers
      { server: 'SRV-MGMT', ntp: true, syslog: true },
      { device: 'SW2', config: 'ip ftp username ftpadmin\nip ftp password Ftp#2026\nlogging 172.16.10.20\nntp server 172.16.10.20\nservice timestamps log datetime msec' },
      { device: 'SW2', exec: ['write memory'] },
      { device: 'SW2', exec: ['copy running-config ftp:', '172.16.10.10', 'SW2-run.cfg'] },
      { device: 'SW1', action: 'power-cycle' },
      { device: 'SW1', action: 'break' },
      { device: 'SW1', input: ['flash_init', 'dir flash:', 'rename flash:config.text flash:config.old', 'boot', 'no', '', 'enable',
        'rename flash:config.old flash:config.text', '', 'copy startup-config running-config', '',
        'configure terminal', 'line console 0', 'password ConSw1', 'login', 'exit', 'enable secret WsSw1#2026', 'interface vlan 1', 'no shutdown', 'exit',
        'ntp server 172.16.10.20', 'logging host 172.16.10.20', 'service timestamps log datetime msec', 'end', 'write memory'] },
      { device: 'SW1', exec: ['copy startup-config tftp:', '172.16.10.10', 'SW1-start.cfg'] },
      { device: 'R2', action: 'power-cycle' },
      { device: 'R2', action: 'break' },
      { device: 'R2', input: ['confreg 0x2142', 'reset'] },
      { device: 'R2', input: ['no', '', 'enable', 'copy startup-config running-config', '',
        'configure terminal', 'config-register 0x2102', 'interface range GigabitEthernet0/0 - 1', 'no shutdown', 'exit',
        'enable secret WsR2#2026', 'line console 0', 'password ConR2', 'login', 'exit',
        'ntp server 172.16.10.20', 'logging host 172.16.10.20', 'service timestamps log datetime msec', 'snmp-server community WsRead RO',
        'ip ftp username ftpadmin', 'ip ftp password Ftp#2026', 'end', 'write memory'] },
      { device: 'R2', exec: ['copy startup-config ftp:', '172.16.10.10', 'R2-start.cfg'] },
      { device: 'R1', config: 'ntp server 172.16.10.20\nlogging host 172.16.10.20\nsnmp-server community WsRead RO' },
      { device: 'R1', exec: ['copy running-config tftp:', '172.16.10.10', 'R1-run.cfg'] },
      { device: 'R1', exec: ['copy tftp: flash:', '172.16.10.10', NEW, ''] },
      { device: 'R1', config: `boot system flash:${NEW}\nboot system flash:${OLD}` },
      { device: 'R1', exec: ['write memory'] },
      { device: 'R1', exec: ['reload', ''] },
      { device: 'R1', exec: ['copy running-config tftp:', '172.16.10.10', 'R1-after.cfg'] },
    ],
  }, [
    ['R1 without the fallback boot system', (s) => { const st = e06step(s, 'R1', `boot system flash:${OLD}`); st.config = st.config.replace(`boot system flash:${OLD}`, ''); return s; }, ['boot-order']],
    ['R2 left on register 0x2142', (s) => e06input(s, 'R2', 'config-register 0x2102'), ['r2-confreg', 'r2-no2142']],
    // copy startup-config running-config is a merge: the interfaces stay administratively down
    ['R2 interfaces left shut after the merge', (s) => e06input(s, 'R2', 'no shutdown'), ['bk-r2', 'bk-sw1', 'log-r2', 'log-sw1', 'ntp-r2', 'ntp-sw1', 'p-sw1']],
    // the switch boots without config.text: Vlan1 is shut by default and the merge does not open it
    ['SW1 Vlan1 left shut after the merge', (s) => e06input(s, 'SW1', 'no shutdown'), ['bk-sw1', 'log-sw1', 'ntp-sw1', 'p-sw1']],
    ['R2 without the FTP account', (s) => e06drop(s, 'R2', 'ip ftp password Ftp#2026'), ['bk-r2']],
    ['SW1 without NTP server', (s) => e06drop(s, 'SW1', 'ntp server 172.16.10.20'), ['ntp-sw1']],
    ['SW2 not saved', (s) => e06drop(s, 'SW2', 'copy running-config startup-config'), ['saved-sw2']],
  ]);
}
// END ne-e06-device-mgmt

// BEGIN ne-e07-ipv6
checkTable('ne-e07-ipv6');
checkLab('ne-e07-ipv6', {
  config: {
    'R-BR': `ipv6 unicast-routing
      ipv6 router ospf 6
      router-id 10.255.255.3
      passive-interface g0/0
      int g0/1
      ipv6 add 2001:DB8:10:FF02::2/64
      ipv6 ospf 6 area 1
      int g0/0
      ipv6 add 2001:db8:10:50::/64 eui-64
      ipv6 add FE80::1 link-local
      ipv6 ospf 6 area 1
      do copy running-config startup-config`,
    MLS: `ipv6 unicast-routing
      ipv6 router ospf 6
      router-id 10.255.255.2
      passive-interface default
      no passive-interface GigabitEthernet0/1
      ipv6 access-list GUEST6-IN
      deny ipv6 any 2001:db8:10:100::/64
      permit ipv6 any any
      ip access-list extended GUEST4-IN
      deny ip any 172.16.100.0 0.0.0.255
      permit ip any any
      int g0/1
      ipv6 add 2001:db8:10:ff01::2/64
      ipv6 ospf 6 area 0
      int vlan 10
      ipv6 add 2001:db8:10:10::1/64
      ipv6 add fe80::1 link-local
      ipv6 ospf 6 area 0
      int vlan 20
      ipv6 add 2001:db8:10:20::1/64
      ipv6 add fe80::1 link-local
      ipv6 ospf 6 area 0
      ipv6 traffic-filter GUEST6-IN in
      ip access-group GUEST4-IN in
      int vlan 100
      ipv6 add 2001:db8:10:100::1/64
      ipv6 add fe80::1 link-local
      ipv6 ospf 6 area 0
      do copy running-config startup-config`,
    'R-HQ': `ipv6 unicast-routing
      int g0/2
      ipv6 add 2001:db8:f0::2/64
      int s0/1/0
      ipv6 add 2001:db8:f1::2/64
      int g0/0
      ipv6 add 2001:db8:10:ff01::1/64
      ipv6 ospf 6 area 0
      int g0/1
      ipv6 add 2001:db8:10:ff02::1/64
      ipv6 ospf 6 area 1
      ipv6 route ::/0 Serial0/1/0 2001:db8:f1::1 200
      ipv6 route ::/0 2001:db8:f0::1
      ipv6 router ospf 6
      router-id 10.255.255.1
      default-information originate metric 20
      do copy running-config startup-config`,
  },
  hosts: {
    SRV: { ipv6: '2001:db8:10:100::100/64', gw6: 'fe80::1' },
    'PC-BR2': { ipv6: 'auto' },
    'PC-BR1': { ipv6: 'auto' },
    'PC-GU': { ipv6: 'auto' },
    'PC-ST': { ipv6: 'auto' },
  },
}, [
  ['MLS VLAN 10 keeps an automatic link-local address', (s) => edit(s, 'MLS', 'ipv6 address fe80::1 link-local', ''), ['gw-st', 'mls-v10']],
  ['R-HQ does not originate the default into OSPFv3', (s) => drop(s, 'R-HQ', 'default-information originate'), ['ext-br1', 'fo-float', 'gu-ext6', 'oe2-br', 'oe2-mls']],
  ['R-HQ without the floating default', (s) => drop(s, 'R-HQ', 'ipv6 route ::/0 2001:db8:f1::1 200'), ['float-cfg', 'fo-float']],
  ['GUEST6-IN not applied', (s) => drop(s, 'MLS', 'ipv6 traffic-filter GUEST6-IN in'), ['acl6-where', 'gu-srv6']],
  ['R-BR LAN not passive', (s) => drop(s, 'R-BR', 'passive-interface GigabitEthernet0/0'), ['pas-br']],
]);
// END ne-e07-ipv6

// BEGIN ne-e08-servers
{
  const e08aaa = `username localadm privilege 15 secret Local#2026
    ip domain-name ws.example
    aaa new-model
    radius server RAD1
    address ipv4 192.168.100.40 auth-port 1812
    key Rad#Key26
    exit
    aaa authentication login default group radius local
    crypto key generate rsa modulus 1024
    ip ssh version 2
    line vty 0 4
    transport input ssh
    line vty 5 15
    transport input ssh
    exit
    logging host 192.168.100.40
    ntp server 192.168.100.40`;
  checkTable('ne-e08-servers');
  checkLab('ne-e08-servers', {
    config: {
      EDGE: `${e08aaa}
        access-list 101 permit tcp any host 203.0.113.5 eq www
        access-list 101 permit tcp any host 203.0.113.5 eq 443
        access-list 101 permit tcp any host 203.0.113.2 established
        access-list 101 permit icmp any host 203.0.113.2 echo-reply
        ip access-list standard NAT-SRC
        permit 192.168.0.0 0.0.255.255
        int g0/1
        ip nat outside
        ip access-group 101 in
        int g0/0
        ip nat inside
        ip nat inside source list NAT-SRC interface g0/1 overload
        ip nat inside source static 192.168.100.20 203.0.113.5`,
      MLS1: `${e08aaa}
        access-list 110 deny ip any host 192.168.100.40
        access-list 110 permit ip any any
        interface vlan 30
        ip helper-address 192.168.100.10
        interface vlan 20
        ip helper-address 192.168.100.10
        ip access-group 110 in
        interface vlan 10
        ip helper-address 192.168.100.10
        ip access-group 110 in`,
    },
    servers: {
      'SRV-MGMT': {
        aaa: { clients: [{ ip: '192.168.100.1', key: 'Rad#Key26', proto: 'radius' }, { ip: '10.10.0.1', key: 'Rad#Key26', proto: 'radius' }], users: [{ username: 'netadmin', password: 'Net#2026', privilege: 15 }] },
        syslog: true, ntp: true,
      },
      'SRV-FILE': { tftp: { enabled: true }, ftp: { enabled: true, users: [{ username: 'fileuser', password: 'File#2026' }] } },
      'SRV-WEB': { ftp: { enabled: false }, http: true },
      'SRV-DNS': {
        dhcp: [
          { name: 'ADMIN', gateway: '192.168.30.1', dns: '192.168.100.10', start: '192.168.30.101', max: 10 },
          { name: 'USER-B', gateway: '192.168.20.1', dns: '192.168.100.10', start: '192.168.20.101', max: 50 },
          { name: 'USER-A', gateway: '192.168.10.1', dns: '192.168.100.10', start: '192.168.10.101', max: 50 },
        ],
        dns: [
          { name: 'web.ws.example', type: 'CNAME', value: 'www.ws.example' },
          { name: 'mgmt.ws.example', value: '192.168.100.40' },
          { name: 'ftp.ws.example', value: '192.168.100.30' },
          { name: 'www.ws.example', value: '192.168.100.20' },
        ],
      },
    },
    steps: [
      { device: 'EDGE', exec: ['write memory'] },
      { device: 'MLS1', exec: ['write memory'] },
      { device: 'EDGE', exec: ['copy running-config tftp:', '192.168.100.30', 'EDGE.cfg'] },
      { device: 'MLS1', exec: ['copy running-config tftp:', '192.168.100.30', 'MLS1.cfg'] },
    ],
  }, [
    ['no CNAME record', (s) => { s.servers['SRV-DNS'].dns = s.servers['SRV-DNS'].dns.filter((r) => r.type !== 'CNAME'); return s; }, ['dns-cname']],
    ['WEB FTP left on', (s) => { s.servers['SRV-WEB'].ftp.enabled = true; return s; }, ['ftp-web-off']],
    ['inbound ACL without echo-reply', (s) => drop(s, 'EDGE', 'permit icmp any host 203.0.113.2 echo-reply'), ['pc-inet']],
    ['RADIUS client MLS1 missing', (s) => { s.servers['SRV-MGMT'].aaa.clients = s.servers['SRV-MGMT'].aaa.clients.filter((c) => c.ip !== '192.168.100.1'); return s; }, ['rad-mls1']],
    ['no static NAT', (s) => drop(s, 'EDGE', 'ip nat inside source static 192.168.100.20 203.0.113.5'), ['inet-80', 'inet-443', 'static-nat']],
  ]);
}
// END ne-e08-servers

// BEGIN ne-e09-redundancy
checkTable('ne-e09-redundancy');
{
  const e09mst = (root) => `spanning-tree mst configuration
    instance 2 vlan 30,40
    instance 1 vlan 10,20
    revision 3
    name CAMPUS
    exit
    spanning-tree mode mst
    ${root}`;
  checkLab('ne-e09-redundancy', {
    config: {
      ACC1: `${e09mst('')}
        spanning-tree portfast default
        spanning-tree portfast bpduguard default
        end
        copy running-config startup-config`,
      ACC2: `${e09mst('')}
        spanning-tree portfast default
        spanning-tree portfast bpduguard default`,
      ACC3: `${e09mst('')}
        int range fa0/21 - 22
        channel-group 2 mode desirable
        int po2
        switchport mode trunk
        int fa0/1
        spanning-tree portfast
        spanning-tree bpduguard enable
        do copy running-config startup-config`,
      CORE1: `${e09mst('spanning-tree mst 0 priority 24576\nspanning-tree mst 1 priority 24576\nspanning-tree mst 2 priority 28672')}
        int range fa0/23 - 24
        channel-group 1 mode passive
        int po1
        switchport trunk encapsulation dot1q
        switchport mode trunk
        int range fa0/3 - 4
        channel-group 2 mode desirable
        int po2
        switchport trunk encapsulation dot1q
        switchport mode trunk
        int vlan 10
        standby version 2
        standby 10 ip 172.16.10.1
        standby 10 preempt
        standby 10 priority 110
        standby 10 track GigabitEthernet0/1 20
        int vlan 20
        standby version 2
        standby 20 ip 172.16.20.1
        standby 20 preempt
        standby 20 priority 110
        standby 20 track GigabitEthernet0/1 20
        int vlan 30
        vrrp 30 ip 172.16.30.1
        vrrp 30 priority 100
        int vlan 40
        vrrp 40 ip 172.16.40.1
        do wr`,
      CORE2: `${e09mst('spanning-tree mst 2 priority 24576\nspanning-tree mst 1 priority 28672')}
        int range fa0/23 - 24
        channel-group 1 mode active
        int po1
        switchport trunk encapsulation dot1q
        switchport mode trunk
        track 2 interface Gi0/1 line-protocol
        int vlan 30
        vrrp 30 ip 172.16.30.1
        vrrp 30 priority 110
        vrrp 30 track 2 decrement 20
        int vlan 40
        vrrp 40 ip 172.16.40.1
        vrrp 40 priority 110
        vrrp 40 track 2 decrement 20
        int vlan 10
        standby version 2
        standby 10 ip 172.16.10.1
        standby 10 preempt
        int vlan 20
        standby version 2
        standby 20 ip 172.16.20.1
        standby 20 preempt
        do wr`,
      EDGE1: `track 10 ip sla 10 reachability
        ip sla 10
        icmp-echo 203.0.113.1 source-interface Gi0/2
        frequency 5
        exit
        ip sla schedule 10 start-time now life forever
        ip route 0.0.0.0 0.0.0.0 203.0.113.1 track 10
        int g0/1
        standby 100 ip 172.16.100.1
        standby 100 preempt
        standby 100 priority 110
        standby 100 track 10 decrement 20
        router ospf 1
        default-information originate
        do wr`,
      EDGE2: `int g0/1
        standby 100 ip 172.16.100.1
        standby 100 preempt
        router ospf 1
        default-information originate
        exit
        ip route 0.0.0.0 0.0.0.0 198.51.100.1 200
        do wr`,
    },
  }, [
    ['CORE1 HSRP without uplink tracking', (s) => drop(s, 'CORE1', 'standby 10 track GigabitEthernet0/1 20', 'standby 20 track GigabitEthernet0/1 20'), ['hsrp-track', 'fo-c1-hsrp', 'fo-c1-ping']],
    ['EDGE2 backup default route with AD 1', (s) => edit(s, 'EDGE2', 'ip route 0.0.0.0 0.0.0.0 198.51.100.1 200', 'ip route 0.0.0.0 0.0.0.0 198.51.100.1'), ['def-e2', 'float-e2', 'fo-isp-route']],
    ['EDGE1 DMZ HSRP without track 10', (s) => drop(s, 'EDGE1', 'standby 100 track 10 decrement 20'), ['dmz-track', 'fo-isp-dmz']],
    ['EDGE1 default route not tied to track 10', (s) => edit(s, 'EDGE1', 'ip route 0.0.0.0 0.0.0.0 203.0.113.1 track 10', 'ip route 0.0.0.0 0.0.0.0 203.0.113.1'), ['def-e1', 'fo-isp-route', 'fo-isp-ping']],
    ['ACC3 PAgP auto on both ends', (s) => edit(s, 'ACC3', 'channel-group 2 mode desirable', 'channel-group 2 mode auto'), ['po2', 'po2-desir']],
  ]);
}
// END ne-e09-redundancy

// BEGIN ne-e10-bgp
checkTable('ne-e10-bgp');
checkLab('ne-e10-bgp', {
  config: {
    CE2: `int g0/0
      ip nat inside
      int g0/1
      ip add 198.51.100.2 255.255.255.252
      ip nat outside
      no shut
      ip route 192.0.2.0 255.255.255.0 null 0
      ip prefix-list TO-ISP permit 192.0.2.0/24
      route-map ISP2-OUT permit 10
      set as-path prepend 65010 65010 65010
      ip access-list standard INSIDE
      permit 10.10.0.0 0.0.255.255
      ip nat pool CE2-PAT 192.0.2.2 192.0.2.2 prefix-length 24
      ip nat inside source list INSIDE pool CE2-PAT overload
      router ospf 1
      default-information originate metric 50 metric-type 2
      router bgp 65010
      bgp router-id 10.10.0.2
      neighbor 10.10.0.1 remote-as 65010
      neighbor 10.10.0.1 update-source lo0
      neighbor 198.51.100.1 remote-as 64602
      address-family ipv4
      network 192.0.2.0 mask 255.255.255.0
      neighbor 10.10.0.1 next-hop-self
      neighbor 198.51.100.1 route-map ISP2-OUT out
      neighbor 198.51.100.1 prefix-list TO-ISP out
      exit-address-family
      do copy running-config startup-config`,
    CE1: `int g0/1
      ip add 203.0.113.2 255.255.255.252
      no shut
      ip nat outside
      int g0/0
      ip nat inside
      ip route 192.0.2.0 255.255.255.0 Null0
      ip prefix-list TO-ISP seq 10 permit 192.0.2.0/24
      route-map LP200 permit 10
      set local-preference 200
      ip access-list standard INSIDE
      permit 10.10.0.0 0.0.255.255
      ip nat pool CE1-PAT 192.0.2.1 192.0.2.1 prefix-length 24
      ip nat inside source list INSIDE pool CE1-PAT overload
      router ospf 1
      default-information originate metric 10 metric-type 2
      router bgp 65010
      bgp router-id 10.10.0.1
      neighbor 10.10.0.2 remote-as 65010
      neighbor 10.10.0.2 update-source Loopback0
      neighbor 10.10.0.2 next-hop-self
      neighbor 203.0.113.1 remote-as 64601
      neighbor 203.0.113.1 route-map LP200 in
      neighbor 203.0.113.1 prefix-list TO-ISP out
      network 192.0.2.0 mask 255.255.255.0
      do copy running-config startup-config`,
  },
}, [
  ['CE2 without the outbound prefix-list (transit AS)', (s) => drop(s, 'CE2', 'neighbor 198.51.100.1 prefix-list TO-ISP out'), ['no-transit', 'pl-ce2']],
  ['CE1 without local-preference 200', (s) => drop(s, 'CE1', 'neighbor 203.0.113.1 route-map FROM-ISP1 in'), ['lp-ce1', 'lp-ce2']],
  ['CE2 without AS-path prepend', (s) => drop(s, 'CE2', 'neighbor 198.51.100.1 route-map PREPEND-ISP2 out'), ['prepend', 'in-isp1', 'fo-in', 'ping-pc1', 'ping-pc2']],
  ['CE1 without next-hop-self', (s) => drop(s, 'CE1', 'neighbor 10.10.0.2 next-hop-self'), ['lp-ce2', 'nhs-ce1']],
  ['CE2 does not originate a default into OSPF', (s) => drop(s, 'CE2', 'default-information originate metric 50'), ['dio-ce2', 'fo-mls', 'fo-ping']],
]);
// END ne-e10-bgp

// BEGIN ne-e11-security
checkTable('ne-e11-security');
{
  const e11base = `service password-encryption
    enable secret En@ble2026
    banner motd ^Authorized access only - violators will be prosecuted^
    username netadmin privilege 15 secret Net#Adm1n
    ip domain-name ws.example
    crypto key generate rsa modulus 2048
    ip ssh version 2
    ip access-list standard VTY-MGMT
    permit 172.16.99.0 0.0.0.255
    line vty 0 4
    access-class VTY-MGMT in
    transport input ssh
    line vty 5 15
    access-class VTY-MGMT in
    transport input ssh
    exit
    aaa new-model`;
  const e11radius = `radius-server host 172.16.100.10 key Rad!Key26
    aaa authentication login default group radius local`;
  const e11acc = (extra) => `${e11base}
    ${e11radius}
    errdisable recovery interval 120
    errdisable recovery cause psecure-violation
    spanning-tree portfast default
    spanning-tree portfast bpduguard default
    ip dhcp snooping vlan 10,20
    ip dhcp snooping
    ip arp inspection vlan 10,20
    int g0/1
    ip arp inspection trust
    ip dhcp snooping trust
    int range fa0/1 - 2
    switchport port-security maximum 2
    switchport port-security violation restrict
    switchport port-security mac-address sticky
    switchport port-security
    ip verify source
    ip dhcp snooping limit rate 10
    ${extra}`;
  checkLab('ne-e11-security', {
    config: {
      MLS: `${e11base}
        ${e11radius}
        ip dhcp relay information trust-all
        do wr`,
      ACC1: e11acc(`int fa0/6
        switchport port-security mac-address 0050.56aa.0606
        switchport port-security
        exit
        arp access-list PRN-ARP
        permit ip host 172.16.10.50 mac host 00ca.a158.1601
        exit
        ip arp inspection filter PRN-ARP vlan 10`),
      ACC2: e11acc(''),
      EDGE: `${e11base}
        tacacs-server host 172.16.100.10 key Tac!Key26
        aaa authentication login default group tacacs+ local
        ip access-list extended INET-IN
        permit tcp any any established
        permit icmp any any echo-reply
        permit tcp any host 203.0.113.5 eq www
        deny ip any any
        int g0/1
        ip access-group INET-IN in
        end
        write memory`,
    },
    hosts: { 'PC-B2': { dhcp: true }, 'PC-B1': { dhcp: true }, 'PC-A2': { dhcp: true }, 'PC-A1': { dhcp: true } },
    steps: [{ device: 'ACC2', exec: ['write memory'] }, { device: 'ACC1', exec: ['write memory'] }],
  }, [
    ['ACC2 trusts the rogue DHCP port', (s) => edit(s, 'ACC2', 'interface GigabitEthernet0/1\n', 'interface FastEthernet0/9\n  ip dhcp snooping trust\n  interface GigabitEthernet0/1\n'), ['rogue-untrusted', 'ip-a1', 'ip-b1', 'dhcp-srv', 'p-a1', 'ipsg', 'out-web', 'fo-kiosk']],
    ['EDGE INET-IN without established', (s) => drop(s, 'EDGE', 'permit tcp any any established'), ['acl-est', 'out-web']],
    ['ACC1 ARP ACL not applied to VLAN 10', (s) => drop(s, 'ACC1', 'ip arp inspection filter PRN-ARP vlan 10'), ['dai-acc1', 'p-prn']],
    ['MLS RADIUS key mistyped', (s) => edit(s, 'MLS', 'key Rad!Key26', 'key RadKey26'), ['aaa-mls', 'aaa-reject']],
    ['ACC1 Fa0/6 without the static MAC', (s) => drop(s, 'ACC1', 'switchport port-security mac-address 0050.56aa.0606'), ['kiosk', 'fo-kiosk']],
    ['ACC2 still inserts option 82', (s) => drop(s, 'ACC2', 'no ip dhcp snooping information option'), ['ip-b1', 'ip-b2', 'dhcp-srv', 'bind-acc2', 'out-ping']],
  ]);
}
// END ne-e11-security

// BEGIN ne-e12-troubleshoot
checkTable('ne-e12-troubleshoot');
checkLab('ne-e12-troubleshoot', {
  steps: [
    // layer by layer, other command forms: add instead of a full list, priority value instead of "no", ACL rebuilt in order
    { host: 'SRV1', ip: '172.16.100.10/24', gw: '172.16.100.1', dns: '172.16.100.10' },
    { device: 'SW2', config: 'int fa0/2\n sw acc vlan 20\n int g0/1\n sw trunk native vlan 999' },
    { device: 'SW1', config: 'int g0/2\n switchport trunk allowed vlan add 20\n exit\n spanning-tree vlan 10 priority 32768' },
    { device: 'MLS1', config: 'interface range fa0/23 - 24\n channel-group 1 mode active\n interface vlan 10\n standby 10 preempt\n interface vlan 20\n ip helper-address 172.16.100.10' },
    { device: 'MLS2', config: 'router ospf 1\n no passive-interface g0/1\n interface vlan 20\n ip helper-address 172.16.100.10' },
    { device: 'BR-R', config: 'router ospf 1\n no network 10.1.1.8 0.0.0.3 area 1\n network 10.1.1.10 0.0.0.0 area 0' },
    { device: 'BR-R', config: `no ip access-list extended BR-IN
      ip access-list extended BR-IN
      deny ip 192.168.50.0 0.0.0.255 172.16.99.0 0.0.0.255
      permit tcp 192.168.50.0 0.0.0.255 host 172.16.100.10 eq www
      deny ip 192.168.50.0 0.0.0.255 172.16.100.0 0.0.0.255
      permit ip any any` },
    { device: 'EDGE', config: 'int g0/1\n no ip nat inside\n ip nat outside\n int range g0/0 , g0/2\n no ip nat outside\n ip nat inside\n int s0/1/0\n no ip nat outside\n ip nat inside' },
    ...['SW1', 'SW2', 'MLS1', 'MLS2', 'EDGE', 'BR-R'].map((d) => ({ device: d, exec: ['copy running-config startup-config', ''] })),
  ],
}, [
  ['ACL fixed by deleting the server-VLAN deny', (s) => edit(s, 'BR-R', 'no 30\n        15 permit tcp 192.168.50.0 0.0.0.255 host 172.16.100.10 eq 80', 'no 20'), ['br-srv-ping', 'keep-acl']],
  ['HSRP preempt not restored on MLS1', (s) => drop(s, 'MLS1', 'standby 10 preempt'), ['hsrp10']],
  ['VLAN 20 relay restored on MLS1 only', (s) => drop(s, 'MLS2', 'ip helper-address 172.16.100.10'), ['relay-mls2']],
  ['SW2 native VLAN left at 1', (s) => drop(s, 'SW2', 'switchport trunk native vlan 999'), ['native-sw2']],
  ['branch default route by a static route instead of the OSPF area fix', (s) => edit(s, 'BR-R', 'router ospf 1\n        no network 10.1.1.8 0.0.0.3 area 1\n        network 10.1.1.8 0.0.0.3 area 0', 'ip route 0.0.0.0 0.0.0.0 10.1.1.9'), ['area0-br', 'br-pc1', 'br-web', 'def-br', 'edge-br', 'inet-br', 'no-static-br', 'ospf-edge']],
]);
// END ne-e12-troubleshoot
