// [labs-nh] Verification of the NH (network security) pack labs written from the content-pack synopses:
//   (a) a second solution written from the task text alone (other command forms, order and values where the task
//       allows) scores 100% and survives save/load,
//   (b) wrong answers that leave out or alter one key setting fail exactly the checks tied to it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createNetwork } from '../src/index.js';
import { grade } from '../src/grader/index.js';
import { buildLab, applySolution } from '../tools/lab-kit.mjs';

const IDS = [
  'nh-01a-device-passwords', 'nh-01b-mgmt-access', 'nh-02b-access-edge-hardening', 'nh-03b-ip-source-guard',
  'nh-03c-snooping-relay', 'nh-04a-acl-established', 'nh-04b-control-plane-auth', 'nh-05b-tacacs-fallback',
  'nh-06c-vti', 'nh-06d-ipsec-troubleshoot', 'nh-07a-wlan-enterprise', 'nh-07b-guest-isolation', 'nh-08a-security-audit',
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
// replace one text fragment in a device's config
function swap(sol, dev, from, to) {
  assert.ok(sol.config[dev]?.includes(from), `${dev}: "${from}" not found`);
  sol.config[dev] = sol.config[dev].replace(from, to);
  return sol;
}

// ---------------------------------------------------------------- (a) second solutions
const ALT = {
  'nh-01a-device-passwords': {
    steps: ['HQ-D1', 'HQ-A1'].flatMap((d) => [
      { device: d, config: `banner motd ^Authorized personnel only - Nurimarket. Disconnect now if you are not.^
        service password-encryption
        line console 0
        login local
        exit
        username netadmin secret Adm1n#2026
        no enable password
        enable secret Nuri#Enable26` },
      { device: d, exec: ['copy running-config startup-config', ''] },
    ]),
  },
  'nh-01b-mgmt-access': {
    config: {
      'HQ-R1': `ip access-list standard MGMT-ONLY
        10 permit 10.20.99.0 0.0.0.255
        20 deny any
        exit
        interface GigabitEthernet0/1
        no cdp enable
        exit
        ip domain-name hq.nurimarket.example
        crypto key generate rsa modulus 2048
        ip ssh version 2
        line vty 0 4
        transport input ssh
        login local
        access-class MGMT-ONLY in
        line vty 5 15
        transport input ssh
        login local
        access-class MGMT-ONLY in`,
      'HQ-D1': `ip domain-name hq.nurimarket.example
        crypto key generate rsa modulus 1024
        ip ssh version 2
        ip access-list standard MGMT-ONLY
        permit 10.20.99.0 0.0.0.255
        exit
        line vty 0 15
        access-class MGMT-ONLY in
        login local
        transport input ssh`,
    },
  },
  'nh-02b-access-edge-hardening': {
    config: {
      'HQ-A1': `interface range FastEthernet0/11 - 12
        switchport protected
        exit
        errdisable recovery cause bpduguard
        errdisable recovery interval 60
        vlan 999
        name PARKING
        exit
        interface range FastEthernet0/3 - 10
        switchport access vlan 999
        shutdown
        interface range FastEthernet0/13 - 24
        switchport access vlan 999
        shutdown
        interface GigabitEthernet0/2
        switchport mode access
        switchport access vlan 999
        shutdown
        interface range FastEthernet0/1 - 2
        spanning-tree portfast
        spanning-tree bpduguard enable
        switchport port-security violation restrict
        switchport port-security maximum 2
        switchport port-security
        interface range FastEthernet0/11 - 12
        spanning-tree portfast
        spanning-tree bpduguard enable
        switchport port-security
        switchport port-security maximum 2
        switchport port-security violation restrict`,
    },
  },
  'nh-03b-ip-source-guard': {
    config: {
      'HQ-A1': `ip source binding 000E.9C4F.1801 vlan 10 10.20.10.20 interface Fa0/10
        interface range fa0/1 - 12
        ip verify source
        interface range fa0/13 - 24
        ip verify source`,
    },
  },
  'nh-03c-snooping-relay': {
    // option 82 handled on the access switches instead of the relay
    config: Object.fromEntries(['HQ-A1', 'HQ-A2'].map((sw) => [sw, `interface GigabitEthernet0/1
      ip dhcp snooping trust
      ip arp inspection trust
      exit
      ip dhcp snooping vlan 10
      ip dhcp snooping vlan 20
      no ip dhcp snooping information option
      ip dhcp snooping
      ip arp inspection vlan 10
      ip arp inspection vlan 20`])),
    hosts: { 'DEV-21': { dhcp: true }, 'SALES-21': { dhcp: true }, 'DEV-11': { dhcp: true }, 'SALES-11': { dhcp: true } },
  },
  'nh-04a-acl-established': {
    config: {
      'HQ-R1': `ip access-list extended OUTSIDE-IN
        no 50
        no 40
        12 permit tcp any host 192.0.2.10 eq 80
        1 remark audit findings 10 and 11 - only replies and public web come in
        permit tcp any host 203.0.113.2 established
        permit icmp any host 203.0.113.2 unreachable`,
    },
  },
  'nh-04b-control-plane-auth': {
    servers: { SRV: { ntp: { keyId: 1, key: 'Nuri#Time26' } } },
    config: {
      ...Object.fromEntries(['HQ-D1', 'HQ-D2'].map((d) => [d, `router ospf 1
        area 0 authentication message-digest
        exit
        interface vlan 99
        ip ospf message-digest-key 1 md5 Nuri#Ospf26
        exit
        ntp server 10.20.100.10 key 1
        ntp authenticate
        ntp authentication-key 1 md5 Nuri#Time26
        ntp trusted-key 1`])),
      'HQ-R1': `router ospf 1
        area 0 authentication message-digest
        exit
        interface g0/0
        ip ospf message-digest-key 1 md5 Nuri#Ospf26
        exit
        ntp authenticate
        ntp authentication-key 1 md5 Nuri#Time26
        ntp trusted-key 1
        ntp server 10.20.100.10 key 1`,
    },
  },
  'nh-05b-tacacs-fallback': {
    servers: Object.fromEntries(['TAC1', 'TAC2'].map((s) => [s, { aaa: {
      clients: [{ ip: '10.0.30.1', key: 'Nuri#Tac26', proto: 'tacacs' }, { ip: '10.0.20.1', key: 'Nuri#Tac26', proto: 'tacacs' }],
      users: [{ username: 'netadmin', password: 'Tac#Admin26', privilege: 15 }],
    } }])),
    config: Object.fromEntries(['BS-R1', 'HQ-R1'].map((d) => [d, `username breakglass privilege 15 secret Em3rgency!
      aaa authentication login CONSOLE local
      line console 0
      login authentication CONSOLE
      exit
      tacacs server TAC-2
      address ipv4 10.20.100.12
      key Nuri#Tac26
      exit
      aaa group server tacacs+ NURI-TAC
      server name TAC-1
      server name TAC-2
      exit
      ip tacacs source-interface Loopback0
      aaa authentication login default group NURI-TAC local`])),
    steps: [
      { device: 'HQ-SW', config: 'interface FastEthernet0/1\nshutdown' },
      { device: 'BS-R1', exec: ['test aaa group NURI-TAC netadmin Tac#Admin26 legacy'] },
      { device: 'HQ-SW', config: 'interface FastEthernet0/2\nshutdown' },
      { device: 'HQ-SW', config: 'interface FastEthernet0/1\nno shutdown\ninterface FastEthernet0/2\nno shutdown' },
    ],
  },
  'nh-06c-vti': {
    config: Object.fromEntries([['BS-R1', '203.0.113.2'], ['HQ-R1', '198.51.100.2']].map(([d, peer]) => [d, `crypto ipsec transform-set NURI-VTI esp-sha256-hmac esp-aes 256
      exit
      crypto ipsec profile NURI-PROF
      set transform-set NURI-VTI
      exit
      crypto isakmp policy 20
      authentication pre-share
      encr aes 256
      group 14
      hash sha256
      exit
      crypto isakmp key Nuri#Vti26 address ${peer}
      interface Tunnel0
      tunnel protection ipsec profile NURI-PROF
      tunnel mode ipsec ipv4`])),
  },
  'nh-06d-ipsec-troubleshoot': {
    // a new crypto ACL for BRANCH and a named NAT ACL for HQ
    config: {
      BRANCH: `ip access-list extended VPN-TRAFFIC
        permit ip 10.30.10.0 0.0.0.255 10.20.10.0 0.0.0.255
        exit
        crypto map BR-MAP 10 ipsec-isakmp
        match address VPN-TRAFFIC
        exit
        crypto isakmp policy 10
        group 14`,
      HQ: `ip access-list extended NAT-EXEMPT
        deny ip 10.20.10.0 0.0.0.255 10.30.10.0 0.0.0.255
        permit ip 10.20.10.0 0.0.0.255 any
        exit
        no ip nat inside source list 1 interface GigabitEthernet0/1 overload
        ip nat inside source list NAT-EXEMPT interface GigabitEthernet0/1 overload`,
    },
    steps: [{ device: 'HQ', exec: ['clear ip nat translation *'] }],
  },
  'nh-07a-wlan-enterprise': {
    servers: { 'BS-SRV': { aaa: { clients: [{ ip: '10.30.10.5', key: 'Nuri#Rad26', proto: 'radius' }], users: [{ username: 'jung', password: 'Jung#2026' }, { username: 'choi', password: 'Choi#2026' }] } } },
    wireless: {
      'BS-NB2': { ssid: 'NURI-BS', security: 'wpa2-ent', user: 'jung', password: 'Jung#2026' },
      'BS-NB1': { ssid: 'NURI-BS', security: 'wpa2-ent', user: 'choi', password: 'Choi#2026' },
      AP1: { radius: { ip: '10.30.100.10', port: 1812, secret: 'Nuri#Rad26' }, ssids: [{ ssid: 'NURI-BS', security: 'wpa2-ent' }] },
    },
  },
  'nh-07b-guest-isolation': {
    config: {
      R1: `interface GigabitEthernet0/0.40
        ip access-group GUEST-IN in
        exit
        ip access-list extended GUEST-IN
        10 permit udp any any eq 67
        20 permit udp any any eq 53
        30 deny ip any 10.20.0.0 0.0.255.255
        40 permit tcp any any eq 80
        50 permit tcp any any eq 443`,
    },
    hosts: { 'GUEST-1': { dhcp: true } },
  },
};

// nh-08a: written from the task text with other choices (passive-interface default, option 82 off on the switch,
// parking VLAN, rebuilt OUTSIDE-IN, copy run start)
{
  const ssh = `enable secret Nuri#Enable26
    no enable password
    ip domain-name hq.nurimarket.example
    crypto key generate rsa modulus 2048
    ip ssh version 2
    username breakglass privilege 15 secret Em3rgency!
    ip access-list standard MGMT-ONLY
    permit 10.20.99.0 0.0.0.255
    exit
    line vty 0 4
    access-class MGMT-ONLY in
    transport input ssh
    line vty 5 15
    access-class MGMT-ONLY in
    transport input ssh
    exit
    aaa new-model
    radius server RAD
    address ipv4 10.20.100.10 auth-port 1812 acct-port 1813
    key Nuri#Radius
    exit
    aaa authentication login default group radius local`;
  const vpn = (peer) => `crypto isakmp policy 5
    encr aes 256
    hash sha256
    authentication pre-share
    group 14
    exit
    crypto isakmp key Nuri#Vpn26 address ${peer}
    crypto ipsec transform-set TS esp-aes 256 esp-sha256-hmac
    mode transport
    exit
    crypto ipsec profile P
    set transform-set TS
    exit
    interface Tunnel0
    tunnel protection ipsec profile P`;
  const save = (d) => ({ device: d, exec: ['copy running-config startup-config', ''] });
  ALT['nh-08a-security-audit'] = {
    steps: [
      { device: 'HQ-A1', config: `vlan 999
        name PARKING
        exit
        ip dhcp snooping
        ip dhcp snooping vlan 10,40
        no ip dhcp snooping information option
        ip arp inspection vlan 10,40
        interface GigabitEthernet0/1
        ip dhcp snooping trust
        ip arp inspection trust
        interface range FastEthernet0/1 - 2
        switchport port-security
        switchport port-security maximum 2
        switchport port-security violation restrict
        interface FastEthernet0/5
        switchport port-security
        switchport port-security maximum 2
        switchport port-security violation restrict
        interface FastEthernet0/15
        switchport port-security
        switchport port-security maximum 2
        switchport port-security violation restrict
        interface range FastEthernet0/3 - 4 , FastEthernet0/6 - 14 , FastEthernet0/16 - 24
        switchport access vlan 999
        shutdown
        interface GigabitEthernet0/2
        shutdown` },
      { host: 'SALES-1', dhcp: true }, { host: 'SALES-2', dhcp: true }, { host: 'GUEST-PC', dhcp: true },
      { device: 'HQ-D1', config: `${ssh}
        router ospf 1
        passive-interface default
        no passive-interface GigabitEthernet0/1
        exit
        interface GigabitEthernet0/1
        ip ospf message-digest-key 1 md5 Nuri#Ospf26
        ip ospf authentication message-digest
        exit
        ip access-list extended GUEST-IN
        permit udp any any eq 67
        deny ip any 10.0.0.0 0.255.255.255
        permit ip any any
        exit
        interface vlan 40
        ip access-group GUEST-IN in` },
      { device: 'HQ-R1', config: `${ssh}
        interface GigabitEthernet0/0
        ip ospf message-digest-key 1 md5 Nuri#Ospf26
        ip ospf authentication message-digest
        exit
        no ip access-list extended OUTSIDE-IN
        ip access-list extended OUTSIDE-IN
        permit esp host 203.0.113.6 host 203.0.113.2
        permit udp host 203.0.113.6 host 203.0.113.2 eq 500
        permit tcp any host 203.0.113.2 established
        permit icmp any host 203.0.113.2 echo-reply
        permit icmp any host 203.0.113.2 unreachable
        exit
        ${vpn('203.0.113.6')}` },
      { device: 'BS-R1', config: vpn('203.0.113.2') },
      save('HQ-A1'), save('HQ-D1'), save('HQ-R1'), save('BS-R1'),
    ],
  };
}

for (const id of IDS) {
  test(`labs-nh ${id}: second solution from the task text scores 100% and survives reload`, () => {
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
  ['nh-01a-device-passwords', 'HQ-A1 keeps the plain enable password', (s) => drop(s, 'HQ-A1', 'no enable password'), ['nopw-HQ-A1']],
  ['nh-01a-device-passwords', 'HQ-D1 console uses line login', (s) => swap(s, 'HQ-D1', 'login local', 'login'), ['banner-HQ-D1', 'con-HQ-D1', 'login-HQ-D1']],
  ['nh-01a-device-passwords', 'HQ-A1 without password encryption', (s) => drop(s, 'HQ-A1', 'service password-encryption'), ['enc-HQ-A1']],
  ['nh-01a-device-passwords', 'HQ-D1 not saved', (s) => drop(s, 'HQ-D1', 'do write memory'), ['saved-HQ-D1']],
  ['nh-01b-mgmt-access', 'HQ-R1 vty still allows telnet', (s) => drop(s, 'HQ-R1', 'transport input ssh'), ['telnet-r1']],
  ['nh-01b-mgmt-access', 'HQ-D1 without access-class', (s) => drop(s, 'HQ-D1', 'access-class MGMT-ONLY in'), ['acl-d1', 'sales-d1']],
  ['nh-01b-mgmt-access', 'MGMT-ONLY permits the sales VLAN instead', (s) => swap(s, 'HQ-R1', 'permit 10.20.99.0 0.0.0.255', 'permit 10.20.10.0 0.0.0.255'), ['sales-r1', 'ssh-r1']],
  ['nh-01b-mgmt-access', 'CDP turned off globally', (s) => swap(s, 'HQ-R1', 'interface GigabitEthernet0/1\n      no cdp enable', 'no cdp run'), ['cdp-cfg', 'cdp-in']],
  ['nh-02b-access-edge-hardening', 'unused ports left on', (s) => drop(s, 'HQ-A1', 'shutdown'), ['all-shut', 'park-20']],
  ['nh-02b-access-edge-hardening', 'no protected ports', (s) => drop(s, 'HQ-A1', 'switchport protected'), ['kiosk-kiosk', 'prot-cfg']],
  ['nh-02b-access-edge-hardening', 'port security default violation mode', (s) => drop(s, 'HQ-A1', 'switchport port-security violation restrict'), ['psec-1', 'psec-12']],
  ['nh-02b-access-edge-hardening', 'no bpduguard recovery', (s) => drop(s, 'HQ-A1', 'errdisable recovery cause bpduguard'), ['recovery']],
  ['nh-03b-ip-source-guard', 'no static binding for the printer', (s) => drop(s, 'HQ-A1', 'ip source binding 000e.9c4f.1801 vlan 10 10.20.10.20 interface FastEthernet0/10'), ['p-prn', 'p-sales-prn', 'static-bind']],
  ['nh-03b-ip-source-guard', 'IP Source Guard on the uplink too', (s) => swap(s, 'HQ-A1', 'interface range FastEthernet0/1 - 24', 'interface range FastEthernet0/1 - 24 , GigabitEthernet0/1'), ['p-prn', 'p-sales1', 'p-sales2', 'vs-uplink']],
  ['nh-03b-ip-source-guard', 'binding on the wrong port', (s) => swap(s, 'HQ-A1', 'interface FastEthernet0/10', 'interface FastEthernet0/11'), ['p-prn', 'p-sales-prn', 'static-bind']],
  ['nh-03c-snooping-relay', 'relay drops option 82', (s) => drop(s, 'HQ-D1', 'ip dhcp relay information trust-all'), ['bind-HQ-A1', 'bind-HQ-A2', 'ip-DEV-11', 'ip-DEV-21', 'ip-SALES-11', 'ip-SALES-21', 'p-cross', 'p-gw', 'p-srv']],
  ['nh-03c-snooping-relay', 'HQ-A2 uplink not trusted for snooping', (s) => drop(s, 'HQ-A2', 'ip dhcp snooping trust'), ['bind-HQ-A2', 'ip-DEV-21', 'ip-SALES-21', 'p-cross', 'p-gw', 'trust-HQ-A2']],
  ['nh-03c-snooping-relay', 'HQ-A1 uplink not DAI-trusted', (s) => drop(s, 'HQ-A1', 'ip arp inspection trust'), ['daitrust-HQ-A1', 'p-cross', 'p-srv']],
  ['nh-04a-acl-established', 'no established entry', (s) => drop(s, 'HQ-R1', '60 permit tcp any any established'), ['est', 'out-web']],
  ['nh-04a-acl-established', 'permit ip any any kept', (s) => drop(s, 'HQ-R1', 'no 50'), ['no-any', 'pub-ftp', 'vty']],
  ['nh-04a-acl-established', 'public web entry appended at the end', (s) => swap(s, 'HQ-R1', '15 permit tcp any host 192.0.2.10 eq www', '80 permit tcp any host 192.0.2.10 eq www'), ['seq']],
  ['nh-04b-control-plane-auth', 'HQ-D2 without the OSPF key', (s) => drop(s, 'HQ-D2', 'ip ospf message-digest-key 1 md5 Nuri#Ospf26'), ['nbr-d2', 'nbr-r1', 'ntp-sync-HQ-D2', 'p-pcs', 'route-ok']],
  ['nh-04b-control-plane-auth', 'NTP authentication not enforced on HQ-D2', (s) => drop(s, 'HQ-D2', 'ntp authenticate'), ['ntp-cfg-HQ-D2', 'ntp-enforced']],
  ['nh-04b-control-plane-auth', 'NTP server key left out', (s) => { delete s.servers; return s; }, ['ntp-sync-HQ-D1', 'ntp-sync-HQ-D2', 'ntp-sync-HQ-R1']],
  ['nh-05b-tacacs-fallback', 'no local fallback', (s) => { for (const d of ['HQ-R1', 'BS-R1']) swap(s, d, 'aaa authentication login default group NURI-TAC local', 'aaa authentication login default group NURI-TAC'); return s; }, ['both-down', 'method-BS-R1', 'method-HQ-R1']],
  ['nh-05b-tacacs-fallback', 'TAC-2 not in the group', (s) => { for (const d of ['HQ-R1', 'BS-R1']) drop(s, d, 'server name TAC-2'); return s; }, ['group-BS-R1', 'group-HQ-R1', 'tac2-only']],
  ['nh-05b-tacacs-fallback', 'source interface not fixed on BS-R1', (s) => drop(s, 'BS-R1', 'ip tacacs source-interface Loopback0'), ['src-BS-R1', 'tac2-only', 'test-BS-R1']],
  ['nh-05b-tacacs-fallback', 'ports left down after the test', (s) => { s.steps = s.steps.slice(0, 2); return s; }, ['port1', 'port2', 'reject', 'tac2-only', 'test-BS-R1', 'test-HQ-R1', 'vty-noLocal', 'vty-tac']],
  ['nh-06c-vti', 'only HQ-R1 turned into a VTI', (s) => drop(s, 'BS-R1', 'tunnel mode ipsec ipv4'), ['ident', 'ospf', 'p2', 'ping', 'ping-back', 'route', 'sa-bs', 'sa-hq', 'vti-bs']],
  ['nh-06c-vti', 'GRE kept on both ends (tunnel protection only)', (s) => drop(drop(s, 'BS-R1', 'tunnel mode ipsec ipv4'), 'HQ-R1', 'tunnel mode ipsec ipv4'), ['ident', 'vti-bs', 'vti-hq']],
  ['nh-06c-vti', 'DH group 5 on BS-R1', (s) => swap(s, 'BS-R1', 'group 14', 'group 5'), ['ident', 'ospf', 'p1-bs', 'p2', 'ping', 'ping-back', 'route', 'sa-bs', 'sa-hq']],
  ['nh-06d-ipsec-troubleshoot', 'DH group left at 5', (s) => drop(s, 'BRANCH', 'group 14'), ['ike', 'p1-br', 'sa-br', 'sa-hq', 'vpn-br-hq', 'vpn-hq-br']],
  ['nh-06d-ipsec-troubleshoot', 'crypto ACL typo left', (s) => drop(s, 'BRANCH', 'no access-list 110', 'access-list 110 permit ip 10.30.10.0 0.0.0.255 10.20.10.0 0.0.0.255'), ['acl-br', 'sa-br', 'sa-hq', 'vpn-br-hq', 'vpn-hq-br']],
  ['nh-06d-ipsec-troubleshoot', 'NAT exemption not restored', (s) => { delete s.config.HQ; return s; }, ['no-nat', 'sa-br', 'sa-hq', 'vpn-br-hq', 'vpn-hq-br']],
  ['nh-07a-wlan-enterprise', 'AP left on WPA2-PSK', (s) => { delete s.wireless.AP1; return s; }, ['ap-ent', 'clients', 'nb1', 'nb1-ip', 'nb1-srv', 'nb2', 'nb2-ip', 'nb2-srv', 'old']],
  ['nh-07a-wlan-enterprise', 'wrong RADIUS secret on the AP', (s) => { s.wireless.AP1.radius.secret = 'Wrong'; return s; }, ['clients', 'nb1', 'nb1-ip', 'nb1-srv', 'nb2', 'nb2-ip', 'nb2-srv']],
  ['nh-07a-wlan-enterprise', 'jung not registered', (s) => { s.servers['BS-SRV'].aaa.users = s.servers['BS-SRV'].aaa.users.filter((u) => u.username !== 'jung'); return s; }, ['clients', 'nb2', 'nb2-ip', 'nb2-srv']],
  // (DHCP is not filtered by interface ACLs in the simulator, src/engine/forward.js dhcpAcquire, so a missing bootps
  //  entry cannot be shown as a failure)
  ['nh-07b-guest-isolation', 'web not permitted', (s) => drop(s, 'R1', 'permit tcp any any eq www'), ['g-web']],
  ['nh-07b-guest-isolation', 'no bootps entry: DHCP blocked by GUEST-IN', (s) => drop(s, 'R1', 'permit udp any any eq bootps'), ['g-ip', 'g-renew', 'g-web']],
  ['nh-07b-guest-isolation', 'no DNS entry', (s) => drop(s, 'R1', 'permit udp any any eq domain'), ['dns']],
  ['nh-07b-guest-isolation', 'internal range not denied', (s) => drop(s, 'R1', 'deny ip any 10.20.0.0 0.0.255.255'), ['g-srv-web']],
  ['nh-07b-guest-isolation', 'ACL applied outbound', (s) => swap(s, 'R1', 'ip access-group GUEST-IN in', 'ip access-group GUEST-IN out'), ['applied', 'g-gw', 'g-web', 'g-wlc']],
  ['nh-08a-security-audit', 'HQ-D1 keeps the plain enable password', (s) => drop(s, 'HQ-D1', 'no enable password'), ['d1-nopw']],
  ['nh-08a-security-audit', 'unused ports left on', (s) => drop(s, 'HQ-A1', 'shutdown'), ['all-shut', 'stray-off']],
  ['nh-08a-security-audit', 'relay drops option 82', (s) => drop(s, 'HQ-D1', 'ip dhcp relay information trust-all'), ['binding', 'g-web', 'ip-g', 'ip-s1', 'ip-s2', 'out-web', 'p-bs', 'p-s1-srv', 'sa-bs', 'sa-r1']],
  ['nh-08a-security-audit', 'HQ-A1 uplink not DAI-trusted', (s) => drop(s, 'HQ-A1', 'ip arp inspection trust'), ['dai-trust', 'g-web', 'out-web', 'p-bs', 'p-s1-srv', 'sa-bs', 'sa-r1']],
  ['nh-08a-security-audit', 'OUTSIDE-IN without established', (s) => drop(s, 'HQ-R1', 'permit tcp any any established'), ['est', 'g-web', 'out-web']],
  ['nh-08a-security-audit', 'GUEST-IN not applied', (s) => drop(s, 'HQ-D1', 'ip access-group GUEST-IN in'), ['g-acl', 'g-admin', 'g-srv']],
  ['nh-08a-security-audit', 'management VLAN SVI not passive', (s) => drop(s, 'HQ-D1', 'passive-interface Vlan99'), ['rogue-nbr', 'rogue-route']],
  ['nh-08a-security-audit', 'no local fallback on HQ-R1', (s) => swap(s, 'HQ-R1', 'aaa authentication login default group radius local', 'aaa authentication login default group radius'), ['aaa-down', 'method-r1']],
  ['nh-08a-security-audit', 'ESP not permitted in OUTSIDE-IN', (s) => drop(s, 'HQ-R1', 'permit esp host 203.0.113.6 host 203.0.113.2'), ['nbr-r1', 'p-bs', 'route-bs', 'sa-bs', 'sa-r1']],
  ['nh-08a-security-audit', 'BS-R1 not saved', (s) => drop(s, 'BS-R1', 'do write memory'), ['saved-BS-R1']],
];

for (const [id, what, mutate, expected] of MUTATIONS) {
  test(`labs-nh ${id}: wrong answer (${what}) fails only its checks`, () => {
    const lab = LABS[id];
    const net = fresh(lab);
    applySolution(net, mutate(clone(lab.solution)));
    const got = failed(net, lab);
    if (process.env.LABS_NH_PRINT) console.log(JSON.stringify([id, what, got]));
    assert.deepEqual(got, [...expected].sort());
  });
}
