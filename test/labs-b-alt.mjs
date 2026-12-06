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

// 공통 기본 보안 + SSH (ptsa-1)
const base1 = (host) => `
hostname ${host}
enable secret ptsaClass1
service password-encryption
banner motd #Unauthorized access is prohibited#
no ip domain-lookup
ip domain-name hq.ptsa.lab
username netadmin secret ptsaAdm1n
crypto key generate rsa general-keys modulus 1024
ip ssh version 2
line console 0
 password ptsaCon1
 login
line vty 0 15
 login local
 transport input ssh
exit
`;

// ptsa-2 공통: VLAN 다섯 개, Rapid PVST+, 트렁크 조건
const vlans2 = `
spanning-tree mode rapid-pvst
vlan 20
 name ACCT
vlan 30
 name ENG
vlan 50
 name MGMT
vlan 99
 name NATIVE
vlan 999
 name PARKING
exit
`;
const trunk2 = `
 switchport mode trunk
 switchport trunk native vlan 99
 switchport trunk allowed vlan 20,30,50,99
`;
const mgmt2 = (n) => `
interface Vlan50
 ip address 10.62.50.${n} 255.255.255.0
 no shutdown
exit
ip default-gateway 10.62.50.1
`;
// S2/S3 access 포트(공통 부분)
const access2 = `
interface range FastEthernet0/5 - 10
 switchport mode access
 switchport access vlan 20
interface range FastEthernet0/11 - 15
 switchport mode access
 switchport access vlan 30
interface range FastEthernet0/5 - 15
 switchport port-security
 switchport port-security maximum 2
 switchport port-security mac-address sticky
 switchport port-security violation restrict
 spanning-tree portfast
 spanning-tree bpduguard enable
interface range FastEthernet0/16 - 23
 switchport mode access
 switchport access vlan 999
 shutdown
exit
`;

// campus-1 공통
const vlansC = `
vtp mode transparent
spanning-tree mode rapid-pvst
vlan 10
 name STAFF
vlan 20
 name STUDENT
vlan 30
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
 switchport trunk allowed vlan 10,20,30,99,999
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
 ip address 172.16.99.${n} 255.255.255.0
 no shutdown
exit
ip default-gateway 172.16.99.1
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
 switchport access vlan 30
 spanning-tree portfast
interface FastEthernet0/24
 switchport mode access
 switchport access vlan 99
 spanning-tree portfast
exit
`;

// campus-2: 코어 L3 (n = 2 또는 3, hi = 우선순위 110 그룹)
const svi2 = (v, n, hi) => `
interface Vlan${v}
 ip address 172.16.${v}.${n} 255.255.255.0
 standby ${v} ip 172.16.${v}.1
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
${[10, 20, 30, 99].map((v) => svi2(v, n, hi)).join('')}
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
 network 172.16.0.0 0.0.255.255 area 0
 passive-interface Vlan10
 passive-interface Vlan20
 passive-interface Vlan30
 passive-interface Vlan99
exit
`;

// campus-3: NTP·Syslog 공통
const mgmt3 = `
service timestamps log datetime msec
ntp server 172.16.30.10
logging host 172.16.30.10
logging trap notifications
`;
const helper3 = `
interface Vlan10
 ip helper-address 172.16.30.10
interface Vlan20
 ip helper-address 172.16.30.10
exit
`;

// campus-4: 관리 접근 (다섯 스위치 공통)
const mgmt4 = `
ip domain-name campus.lab
username netadmin secret Campus2026
crypto key generate rsa general-keys modulus 1024
ip ssh version 2
ip access-list standard MGMT-ONLY
 permit 172.16.99.0 0.0.0.255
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
ip access-list extended STUDENT-POLICY
 deny ip 172.16.20.0 0.0.0.255 172.16.10.0 0.0.0.255
 deny ip 172.16.20.0 0.0.0.255 172.16.99.0 0.0.0.255
 permit ip any any
exit
interface Vlan20
 ip access-group STUDENT-POLICY in
exit
`;

export default {
  // 192.168.72.0/26 = LAN-A (.1 R1, .2 S1, .62 PC-A), 192.168.72.64/26 = LAN-B (.65 R1, .66 S2, .126 PC-B)
  'ptsa-1-basics': {
    config: {
      R1: base1('HQ-R1') + `
ipv6 unicast-routing
interface GigabitEthernet0/0
 description Link to LAN-A
 ip address 192.168.72.1 255.255.255.192
 ipv6 address FE80::1 link-local
 ipv6 address 2001:db8:72:a::1/64
 no shutdown
interface GigabitEthernet0/1
 description Link to LAN-B
 ip address 192.168.72.65 255.255.255.192
 ipv6 address FE80::1 link-local
 ipv6 address 2001:db8:72:b::1/64
 no shutdown
exit
do copy running-config startup-config
`,
      S1: base1('HQ-S1') + `
interface Vlan1
 ip address 192.168.72.2 255.255.255.192
 no shutdown
exit
ip default-gateway 192.168.72.1
do copy running-config startup-config
`,
      S2: base1('HQ-S2') + `
interface Vlan1
 ip address 192.168.72.66 255.255.255.192
 no shutdown
exit
ip default-gateway 192.168.72.65
do copy running-config startup-config
`,
    },
    hosts: {
      'PC-A': { ip: '192.168.72.62/26', gw: '192.168.72.1', ipv6: '2001:db8:72:a::10/64', gw6: 'fe80::1' },
      'PC-B': { ip: '192.168.72.126/26', gw: '192.168.72.65', ipv6: '2001:db8:72:b::10/64', gw6: 'fe80::1' },
    },
  },

  'ptsa-2-switching': {
    config: {
      R1: `
ip dhcp excluded-address 10.62.20.1 10.62.20.50
ip dhcp excluded-address 10.62.30.1 10.62.30.50
ip dhcp pool ACCT-POOL
 network 10.62.20.0 255.255.255.0
 default-router 10.62.20.1
 dns-server 172.31.62.10
 domain-name corp.ptsa.lab
ip dhcp pool ENG-POOL
 network 10.62.30.0 255.255.255.0
 default-router 10.62.30.1
 dns-server 172.31.62.10
 domain-name corp.ptsa.lab
interface GigabitEthernet0/0
 no shutdown
interface GigabitEthernet0/0.20
 encapsulation dot1Q 20
 ip address 10.62.20.1 255.255.255.0
interface GigabitEthernet0/0.30
 encapsulation dot1Q 30
 ip address 10.62.30.1 255.255.255.0
interface GigabitEthernet0/0.50
 encapsulation dot1Q 50
 ip address 10.62.50.1 255.255.255.0
interface GigabitEthernet0/1
 ip address 172.31.62.1 255.255.255.0
 no shutdown
exit
do write memory
`,
      S1: vlans2 + mgmt2(11) + `
spanning-tree vlan 20,30,50 root primary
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
 switchport access vlan 50
 spanning-tree portfast
 spanning-tree bpduguard enable
spanning-tree vlan 20,30,50 priority 28672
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

  'ptsa-3-routing-security': {
    config: {
      R1: `
interface GigabitEthernet0/0
 ip address 10.73.10.1 255.255.255.0
 no shutdown
interface Serial0/1/0
 ip address 10.73.0.1 255.255.255.252
 clock rate 128000
 no shutdown
interface GigabitEthernet0/2
 ip address 10.73.0.9 255.255.255.252
 ip ospf network point-to-point
 no shutdown
router ospf 10
 router-id 1.1.1.1
 auto-cost reference-bandwidth 1000
 passive-interface GigabitEthernet0/0
 network 10.73.0.0 0.0.255.255 area 0
exit
`,
      R2: `
interface GigabitEthernet0/0
 ip address 10.73.20.1 255.255.255.0
 ip nat inside
 no shutdown
interface Serial0/1/0
 ip address 10.73.0.2 255.255.255.252
 ip nat inside
 no shutdown
interface Serial0/1/1
 ip address 10.73.0.5 255.255.255.252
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
 router-id 2.2.2.2
 auto-cost reference-bandwidth 1000
 passive-interface GigabitEthernet0/0
 network 10.73.0.0 0.0.255.255 area 0
 default-information originate
exit
ip nat inside source static 10.73.20.10 203.0.113.5
ip nat pool NAT-POOL 203.0.113.3 203.0.113.4 netmask 255.255.255.248
access-list 1 permit 10.73.0.0 0.0.255.255
ip nat inside source list 1 pool NAT-POOL overload
username netops secret Ops2026
ip access-list standard VTY-ADMIN
 permit host 10.73.10.11
exit
line vty 0 15
 login local
 access-class VTY-ADMIN in
exit
access-list 10 deny host 10.73.10.12
access-list 10 permit any
interface GigabitEthernet0/0
 ip access-group 10 out
exit
`,
      R3: `
interface GigabitEthernet0/0
 ip address 10.73.30.1 255.255.255.0
 no shutdown
interface Serial0/1/1
 ip address 10.73.0.6 255.255.255.252
 no shutdown
interface GigabitEthernet0/2
 ip address 10.73.0.10 255.255.255.252
 ip ospf network point-to-point
 no shutdown
router ospf 10
 router-id 3.3.3.3
 auto-cost reference-bandwidth 1000
 passive-interface GigabitEthernet0/0
 network 10.73.0.0 0.0.255.255 area 0
exit
ip access-list extended LAN30-IN
 permit tcp 10.73.30.0 0.0.0.255 host 10.73.20.10 eq 80
 deny ip 10.73.30.0 0.0.0.255 10.73.20.0 0.0.0.255
 permit ip any any
exit
interface GigabitEthernet0/0
 ip access-group LAN30-IN in
exit
`,
    },
  },

  'campus-1-l2': {
    config: {
      CORE1: coreC1('10,99', '20,30'),
      CORE2: coreC1('20,30', '10,99'),
      ACC1: accC1(11, accUser),
      ACC2: accC1(12, accUser),
      ACC3: accC1(13, accSrv),
    },
  },

  'campus-2-l3': {
    config: {
      CORE1: core2(2, [10, 99], '172.16.0.2', '172.16.0.9', '2.2.2.2'),
      CORE2: core2(3, [20, 30], '172.16.0.6', '172.16.0.10', '3.3.3.3'),
      EDGE: `
interface GigabitEthernet0/0
 ip address 172.16.0.1 255.255.255.252
 no shutdown
interface GigabitEthernet0/1
 ip address 172.16.0.5 255.255.255.252
 no shutdown
exit
router ospf 1
 router-id 1.1.1.1
 network 172.16.0.0 0.0.0.3 area 0
 network 172.16.0.4 0.0.0.3 area 0
exit
`,
    },
  },

  'campus-3-services': {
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
 ip address 198.51.100.2 255.255.255.252
 ip nat outside
 no shutdown
exit
ip route 0.0.0.0 0.0.0.0 198.51.100.1
router ospf 1
 default-information originate
exit
ip access-list standard NAT-INSIDE
 permit 172.16.0.0 0.0.255.255
exit
ip nat inside source list NAT-INSIDE interface GigabitEthernet0/2 overload
ip nat inside source static tcp 172.16.30.20 80 198.51.100.2 80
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
          { name: 'STAFF', gateway: '172.16.10.1', dns: '172.16.30.10', start: '172.16.10.101', mask: '255.255.255.0', max: 100 },
          { name: 'STUDENT', gateway: '172.16.20.1', dns: '172.16.30.10', start: '172.16.20.101', mask: '255.255.255.0', max: 100 },
        ],
        dns: [
          { name: 'www.campus.lab', value: '172.16.30.20' },
          { name: 'srv1.campus.lab', value: '172.16.30.10' },
        ],
        ntp: true,
        syslog: true,
      },
    },
  },

  'campus-4-security': {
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
