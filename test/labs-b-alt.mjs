// [labs-b] Second solutions for the PTSA and campus labs, written from the task text only
// (by a separate solver that did not see labs/src, the reference solutions or the checks).
// They differ from the reference answers in command choice and order: per-interface PortFast/BPDU Guard,
// option 82 turned off on the access switches instead of trusting relay information, static NAT by address
// instead of by interface, "line console 0", "general-keys", explicit exits, and so on.
// Used by test/labs-b.test.js. Format:
// 'lab-id': {
//   config: { DEVICE: `IOS config-mode lines, one per line (applied inside "configure terminal")` },
//   hosts: { PC: { ip: 'a.b.c.d/len', gw: 'a.b.c.d', dns: 'a.b.c.d', ipv6: 'x::y/64', gw6: 'fe80::1' } | { dhcp: true } },
//   servers: { SRV: { http: true, dns: [{ name, value }], dhcp: [{ name, gateway, dns, start, mask, max }], ntp: true, syslog: true } },
// }

// 공통 기본 보안 + SSH (na-10a)
const base1 = (host) => `
hostname ${host}
enable secret NuriEnable1
service password-encryption
banner motd #Unauthorized access is prohibited#
no ip domain-lookup
ip domain-name hq.nurimarket.example
username netadmin secret NuriAdm1n
crypto key generate rsa general-keys modulus 1024
ip ssh version 2
line console 0
 password NuriCon1
 login
line vty 0 15
 login local
 transport input ssh
exit
`;

// na-10b 공통: VLAN 다섯 개, Rapid PVST+, 트렁크 조건
const vlans2 = `
spanning-tree mode rapid-pvst
vlan 10
 name SALES
vlan 20
 name DEV
vlan 99
 name MGMT
vlan 999
 name NATIVE
vlan 998
 name PARKING
exit
`;
const trunk2 = `
 switchport mode trunk
 switchport trunk native vlan 999
 switchport trunk allowed vlan 10,20,99,999
`;
const mgmt2 = (n) => `
interface Vlan99
 ip address 10.20.99.${n} 255.255.255.0
 no shutdown
exit
ip default-gateway 10.20.99.1
`;
// S2/S3 access 포트(공통 부분)
const access2 = `
interface range FastEthernet0/5 - 10
 switchport mode access
 switchport access vlan 10
interface range FastEthernet0/11 - 15
 switchport mode access
 switchport access vlan 20
interface range FastEthernet0/5 - 15
 switchport port-security
 switchport port-security maximum 2
 switchport port-security mac-address sticky
 switchport port-security violation restrict
 spanning-tree portfast
 spanning-tree bpduguard enable
interface range FastEthernet0/16 - 23
 switchport mode access
 switchport access vlan 998
 shutdown
exit
`;

// nd-02a 공통
const vlansC = `
vtp mode transparent
spanning-tree mode rapid-pvst
vlan 10
 name OFFICE
vlan 20
 name WAREHOUSE
vlan 100
 name SERVER
vlan 99
 name MGMT
vlan 999
 name NATIVE
exit
`;
const trunkC = `
 switchport mode trunk
 switchport trunk native vlan 999
 switchport trunk allowed vlan 10,20,99,100,999
`;
// 코어(L3 스위치): 캡슐화 먼저
const trunkCore = `
 switchport trunk encapsulation dot1q
${trunkC}`;
const coreC1 = (rootPri, rootSec) => vlansC + `
spanning-tree vlan ${rootPri} root primary
spanning-tree vlan ${rootSec} root secondary
interface range FastEthernet0/1 - 3
${trunkCore}
interface range FastEthernet0/23 - 24
${trunkCore}
 channel-group 1 mode active
interface Port-channel1
${trunkCore}
exit
`;
const accC1 = (n, access) => vlansC + access + `
interface range GigabitEthernet0/1 - 2
${trunkC}
interface Vlan99
 ip address 10.80.99.${n} 255.255.255.0
 no shutdown
exit
ip default-gateway 10.80.99.1
`;
const accUser = `
interface range FastEthernet0/1 - 10
 switchport mode access
 switchport access vlan 10
 spanning-tree portfast
interface range FastEthernet0/11 - 20
 switchport mode access
 switchport access vlan 20
 spanning-tree portfast
exit
`;
const accSrv = `
interface range FastEthernet0/1 - 10
 switchport mode access
 switchport access vlan 100
 spanning-tree portfast
interface FastEthernet0/24
 switchport mode access
 switchport access vlan 99
 spanning-tree portfast
exit
`;

// nd-03a: 코어 L3 (n = 2 또는 3, hi = 우선순위 110 그룹)
const svi2 = (v, n, hi) => `
interface Vlan${v}
 ip address 10.80.${v}.${n} 255.255.255.0
 standby ${v} ip 10.80.${v}.1
${hi.includes(v) ? ` standby ${v} priority 110\n` : ''} standby ${v} preempt
 no shutdown
`;
const core2 = (n, hi, gi, transit, rid) => `
ip routing
vlan 900
 name TRANSIT
exit
interface Port-channel1
 switchport trunk allowed vlan add 900
${[10, 20, 99, 100].map((v) => svi2(v, n, hi)).join('')}
interface Vlan900
 ip address ${transit} 255.255.255.252
 no shutdown
interface GigabitEthernet0/1
 no switchport
 ip address ${gi} 255.255.255.252
 no shutdown
exit
router ospf 1
 router-id ${rid}
 network 10.80.0.0 0.0.255.255 area 0
 passive-interface Vlan10
 passive-interface Vlan20
 passive-interface Vlan100
 passive-interface Vlan99
exit
`;

// nd-04a: NTP·Syslog 공통
const mgmt3 = `
service timestamps log datetime msec
ntp server 10.80.100.10
logging host 10.80.100.10
logging trap notifications
`;
const helper3 = `
interface Vlan10
 ip helper-address 10.80.100.10
interface Vlan20
 ip helper-address 10.80.100.10
exit
`;

// nd-05a: 관리 접근 (다섯 스위치 공통)
const mgmt4 = `
ip domain-name campus.nurimarket.example
username netadmin secret Campus2026
crypto key generate rsa general-keys modulus 1024
ip ssh version 2
ip access-list standard MGMT-ONLY
 permit 10.80.99.0 0.0.0.255
exit
line vty 0 15
 login local
 transport input ssh
 access-class MGMT-ONLY in
exit
`;
// ACC1·ACC2: 포트 보안, BPDU Guard, DHCP 스누핑(옵션 82 끔 = 방법 나), DAI
const acc4 = mgmt4 + `
interface range FastEthernet0/1 - 20
 switchport port-security
 switchport port-security maximum 2
 switchport port-security mac-address sticky
 switchport port-security violation restrict
 spanning-tree bpduguard enable
exit
ip dhcp snooping
ip dhcp snooping vlan 10,20
no ip dhcp snooping information option
ip arp inspection vlan 10,20
interface range GigabitEthernet0/1 - 2
 ip dhcp snooping trust
 ip arp inspection trust
exit
`;
const core4 = mgmt4 + `
ip access-list extended WAREHOUSE-POLICY
 deny ip 10.80.20.0 0.0.0.255 10.80.10.0 0.0.0.255
 deny ip 10.80.20.0 0.0.0.255 10.80.99.0 0.0.0.255
 permit ip any any
exit
interface Vlan20
 ip access-group WAREHOUSE-POLICY in
exit
`;

export default {
  // 10.20.200.0/26 = LAN-A (.1 R1, .2 S1, .62 PC-A), 10.20.200.64/26 = LAN-B (.65 R1, .66 S2, .126 PC-B)
  'na-10a-basics-assessment': {
    config: {
      R1: base1('HQ-R1') + `
ipv6 unicast-routing
interface GigabitEthernet0/0
 description Link to LAN-A
 ip address 10.20.200.1 255.255.255.192
 ipv6 address FE80::1 link-local
 ipv6 address 2001:db8:20:200::1/64
 no shutdown
interface GigabitEthernet0/1
 description Link to LAN-B
 ip address 10.20.200.65 255.255.255.192
 ipv6 address FE80::1 link-local
 ipv6 address 2001:db8:20:201::1/64
 no shutdown
exit
do copy running-config startup-config
`,
      S1: base1('HQ-S1') + `
interface Vlan1
 ip address 10.20.200.2 255.255.255.192
 no shutdown
exit
ip default-gateway 10.20.200.1
do copy running-config startup-config
`,
      S2: base1('HQ-S2') + `
interface Vlan1
 ip address 10.20.200.66 255.255.255.192
 no shutdown
exit
ip default-gateway 10.20.200.65
do copy running-config startup-config
`,
    },
    hosts: {
      'PC-A': { ip: '10.20.200.62/26', gw: '10.20.200.1', ipv6: '2001:db8:20:200::10/64', gw6: 'fe80::1' },
      'PC-B': { ip: '10.20.200.126/26', gw: '10.20.200.65', ipv6: '2001:db8:20:201::10/64', gw6: 'fe80::1' },
    },
  },

  'na-10b-switching-assessment': {
    config: {
      R1: `
ip dhcp excluded-address 10.20.10.1 10.20.10.50
ip dhcp excluded-address 10.20.20.1 10.20.20.50
ip dhcp pool SALES-POOL
 network 10.20.10.0 255.255.255.0
 default-router 10.20.10.1
 dns-server 10.20.100.10
 domain-name hq.nurimarket.example
ip dhcp pool DEV-POOL
 network 10.20.20.0 255.255.255.0
 default-router 10.20.20.1
 dns-server 10.20.100.10
 domain-name hq.nurimarket.example
interface GigabitEthernet0/0
 no shutdown
interface GigabitEthernet0/0.10
 encapsulation dot1Q 10
 ip address 10.20.10.1 255.255.255.0
interface GigabitEthernet0/0.20
 encapsulation dot1Q 20
 ip address 10.20.20.1 255.255.255.0
interface GigabitEthernet0/0.99
 encapsulation dot1Q 99
 ip address 10.20.99.1 255.255.255.0
interface GigabitEthernet0/1
 ip address 10.20.100.1 255.255.255.0
 no shutdown
exit
do write memory
`,
      S1: vlans2 + mgmt2(11) + `
spanning-tree vlan 10,20,99 root primary
interface GigabitEthernet0/1
${trunk2}
interface FastEthernet0/3
${trunk2}
 switchport nonegotiate
interface range FastEthernet0/1 - 2
${trunk2}
 channel-group 1 mode active
interface Port-channel1
${trunk2}
exit
do write memory
`,
      S2: vlans2 + mgmt2(12) + access2 + `
interface FastEthernet0/24
 switchport mode access
 switchport access vlan 99
 spanning-tree portfast
 spanning-tree bpduguard enable
spanning-tree vlan 10,20,99 priority 28672
interface FastEthernet0/4
${trunk2}
 switchport nonegotiate
interface range FastEthernet0/1 - 2
${trunk2}
 channel-group 1 mode active
interface Port-channel1
${trunk2}
exit
do write memory
`,
      S3: vlans2 + mgmt2(13) + access2 + `
interface range FastEthernet0/3 - 4
${trunk2}
 switchport nonegotiate
exit
do write memory
`,
    },
  },

  'nb-10b-routing-security-assessment': {
    config: {
      R1: `
interface GigabitEthernet0/0
 ip address 10.20.10.1 255.255.255.0
 no shutdown
interface Serial0/1/0
 ip address 10.255.0.1 255.255.255.252
 clock rate 128000
 no shutdown
interface GigabitEthernet0/2
 ip address 10.255.0.9 255.255.255.252
 ip ospf network point-to-point
 no shutdown
router ospf 10
 router-id 10.0.20.1
 auto-cost reference-bandwidth 1000
 passive-interface GigabitEthernet0/0
 network 10.20.0.0 0.0.255.255 area 0
 network 10.255.0.0 0.0.255.255 area 0
exit
`,
      R2: `
interface GigabitEthernet0/0
 ip address 10.20.100.1 255.255.255.0
 ip nat inside
 no shutdown
interface Serial0/1/0
 ip address 10.255.0.2 255.255.255.252
 ip nat inside
 no shutdown
interface Serial0/1/1
 ip address 10.255.0.5 255.255.255.252
 clock rate 128000
 ip nat inside
 no shutdown
interface GigabitEthernet0/1
 ip address 203.0.113.2 255.255.255.248
 ip nat outside
 no shutdown
exit
ip route 0.0.0.0 0.0.0.0 203.0.113.1
router ospf 10
 router-id 10.0.20.2
 auto-cost reference-bandwidth 1000
 passive-interface GigabitEthernet0/0
 network 10.20.0.0 0.0.255.255 area 0
 network 10.255.0.0 0.0.255.255 area 0
 default-information originate
exit
ip nat inside source static 10.20.100.10 203.0.113.5
ip nat pool NAT-POOL 203.0.113.3 203.0.113.4 netmask 255.255.255.248
access-list 1 permit 10.20.0.0 0.0.255.255
ip nat inside source list 1 pool NAT-POOL overload
username netops secret Ops2026
ip access-list standard VTY-ADMIN
 permit host 10.20.10.11
exit
line vty 0 15
 login local
 access-class VTY-ADMIN in
exit
access-list 10 deny host 10.20.10.12
access-list 10 permit any
interface GigabitEthernet0/0
 ip access-group 10 out
exit
`,
      R3: `
interface GigabitEthernet0/0
 ip address 10.20.30.1 255.255.255.0
 no shutdown
interface Serial0/1/1
 ip address 10.255.0.6 255.255.255.252
 no shutdown
interface GigabitEthernet0/2
 ip address 10.255.0.10 255.255.255.252
 ip ospf network point-to-point
 no shutdown
router ospf 10
 router-id 10.0.20.3
 auto-cost reference-bandwidth 1000
 passive-interface GigabitEthernet0/0
 network 10.20.0.0 0.0.255.255 area 0
 network 10.255.0.0 0.0.255.255 area 0
exit
ip access-list extended LAN30-IN
 permit tcp 10.20.30.0 0.0.0.255 host 10.20.100.10 eq 80
 deny ip 10.20.30.0 0.0.0.255 10.20.100.0 0.0.0.255
 permit ip any any
exit
interface GigabitEthernet0/0
 ip access-group LAN30-IN in
exit
`,
    },
  },

  'nd-02a-layer2': {
    config: {
      CORE1: coreC1('10,99', '20,100'),
      CORE2: coreC1('20,100', '10,99'),
      ACC1: accC1(11, accUser),
      ACC2: accC1(12, accUser),
      ACC3: accC1(13, accSrv),
    },
  },

  'nd-03a-layer3': {
    config: {
      CORE1: core2(2, [10, 99], '10.80.0.2', '10.80.0.9', '10.0.80.2'),
      CORE2: core2(3, [20, 100], '10.80.0.6', '10.80.0.10', '10.0.80.3'),
      EDGE: `
interface GigabitEthernet0/0
 ip address 10.80.0.1 255.255.255.252
 no shutdown
interface GigabitEthernet0/1
 ip address 10.80.0.5 255.255.255.252
 no shutdown
exit
router ospf 1
 router-id 10.0.80.1
 network 10.80.0.0 0.0.0.3 area 0
 network 10.80.0.4 0.0.0.3 area 0
exit
`,
    },
  },

  'nd-04a-services': {
    config: {
      CORE1: helper3 + mgmt3,
      CORE2: helper3 + mgmt3,
      ACC1: mgmt3,
      ACC2: mgmt3,
      ACC3: mgmt3,
      EDGE: mgmt3 + `
interface GigabitEthernet0/0
 ip nat inside
interface GigabitEthernet0/1
 ip nat inside
interface GigabitEthernet0/2
 ip address 203.0.113.2 255.255.255.252
 ip nat outside
 no shutdown
exit
ip route 0.0.0.0 0.0.0.0 203.0.113.1
router ospf 1
 default-information originate
exit
ip access-list standard NAT-INSIDE
 permit 10.80.0.0 0.0.255.255
exit
ip nat inside source list NAT-INSIDE interface GigabitEthernet0/2 overload
ip nat inside source static tcp 10.80.100.20 80 203.0.113.2 80
`,
    },
    hosts: {
      'PC-ST1': { dhcp: true },
      'PC-ST2': { dhcp: true },
      'PC-SU1': { dhcp: true },
      'PC-SU2': { dhcp: true },
    },
    servers: {
      SRV1: {
        dhcp: [
          { name: 'OFFICE', gateway: '10.80.10.1', dns: '10.80.100.10', start: '10.80.10.101', mask: '255.255.255.0', max: 100 },
          { name: 'WAREHOUSE', gateway: '10.80.20.1', dns: '10.80.100.10', start: '10.80.20.101', mask: '255.255.255.0', max: 100 },
        ],
        dns: [
          { name: 'www.campus.nurimarket.example', value: '10.80.100.20' },
          { name: 'srv1.campus.nurimarket.example', value: '10.80.100.10' },
        ],
        ntp: true,
        syslog: true,
      },
    },
  },

  'nd-05a-security': {
    config: {
      CORE1: core4,
      CORE2: core4,
      ACC1: acc4,
      ACC2: acc4,
      ACC3: mgmt4 + `
interface range FastEthernet0/1 - 10
 spanning-tree bpduguard enable
interface FastEthernet0/24
 spanning-tree bpduguard enable
exit
`,
    },
    // ipconfig /renew 에 해당: DHCP 로 다시 받게 한다
    hosts: {
      'PC-ST1': { dhcp: true },
      'PC-ST2': { dhcp: true },
      'PC-SU1': { dhcp: true },
      'PC-SU2': { dhcp: true },
    },
  },
};
