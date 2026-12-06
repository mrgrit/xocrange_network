// ND 5-2: 팩 종합 평가 — 물류센터 2단계(사무동·창고동) 캠퍼스망을 요구사항 문서만 보고 구축
// 연작(campus.mjs)과 다른 토폴로지: 코어 L3 스위치 2대(CORE-A·CORE-B), 접근 4대, EDGE, ISP·INET(미리 구성).
// 주소는 학습자가 배정 블록 10.80.128.0/22 안에서 정한다: 크기·블록·겹침은 subnet·noOverlap,
// 게이트웨이가 HSRP 가상 주소인지는 failover 검사(CORE-A 전체 고립 후에도 통신)로 본다.
import { scoreTable, lineBlock } from '../lib/util.mjs';

const BLOCK = '10.80.128.0/22';
const IN_BLOCK = '10\\.80\\.1(?:2[89]|3[01])\\.\\d+';
const PARTS = [
  ['plan', '1. 주소 설계'],
  ['l2', '2. 2계층'],
  ['l3', '3. 3계층·이중화'],
  ['svc', '4. 서비스'],
  ['sec', '5. 보안'],
  ['save', '6. 저장'],
];

const NETDEV = ['EDGE', 'CORE-A', 'CORE-B', 'OF-A1', 'OF-A2', 'WH-A1', 'WH-A2'];
const sviA = (v) => ({ device: 'CORE-A', port: `Vlan${v}` });
const stb = (v, state) => `^Vl${v}\\s+\\d+\\s+\\d+\\s+P?\\s*${state}\\s`;
const coreDown = [{ device: 'CORE-A', config: 'interface range fa0/1 - 24\n shutdown\n interface range gi0/1 - 2\n shutdown' }];
const ntpOk = `Clock is synchronized, stratum 2, reference is ${IN_BLOCK}`;

const checks = [
  // 1. 주소 설계
  { id: 'd-10', part: 'plan', title: 'OFFICE(VLAN 10) 300대를 담는 가장 작은 서브넷, 블록 안', points: 2, type: 'subnet', ...sviA(10), hosts: 300, block: BLOCK },
  { id: 'd-20', part: 'plan', title: 'WAREHOUSE(VLAN 20) 120대, 블록 안', points: 2, type: 'subnet', ...sviA(20), hosts: 120, block: BLOCK },
  { id: 'd-99', part: 'plan', title: 'MGMT(VLAN 99) 25개, 블록 안', points: 2, type: 'subnet', ...sviA(99), hosts: 25, block: BLOCK },
  { id: 'd-100', part: 'plan', title: 'SERVER(VLAN 100) 20개, 블록 안', points: 2, type: 'subnet', ...sviA(100), hosts: 20, block: BLOCK },
  { id: 'd-link-a', part: 'plan', title: 'CORE-A–EDGE 링크 /30, 블록 안', points: 1, type: 'subnet', device: 'CORE-A', port: 'GigabitEthernet0/1', hosts: 2, block: BLOCK },
  { id: 'd-link-b', part: 'plan', title: 'CORE-B–EDGE 링크 /30, 블록 안', points: 1, type: 'subnet', device: 'CORE-B', port: 'GigabitEthernet0/1', hosts: 2, block: BLOCK },
  { id: 'd-overlap', part: 'plan', title: '네 VLAN과 두 링크가 겹치지 않음', points: 3, type: 'noOverlap', ifaces: [sviA(10), sviA(20), sviA(99), sviA(100), { device: 'CORE-A', port: 'GigabitEthernet0/1' }, { device: 'CORE-B', port: 'GigabitEthernet0/1' }] },
  // 2. L2
  { id: 'v-of1', part: 'l2', title: 'OF-A1 VLAN 10 OFFICE, PC-OF1 포트', points: 1, type: 'vlan', device: 'OF-A1', vlan: 10, name: 'OFFICE', ports: ['Fa0/1'] },
  { id: 'v-wh1', part: 'l2', title: 'WH-A1 VLAN 20 WAREHOUSE, PC-WH1 포트', points: 1, type: 'vlan', device: 'WH-A1', vlan: 20, name: 'WAREHOUSE', ports: ['Fa0/1'] },
  { id: 'v-srv', part: 'l2', title: 'OF-A2 VLAN 100 SERVER, SRV·WEB 포트', points: 1, type: 'vlan', device: 'OF-A2', vlan: 100, name: 'SERVER', ports: ['Fa0/20', 'Fa0/21'] },
  { id: 'v-mgmt', part: 'l2', title: 'OF-A2 VLAN 99 MGMT, ADMIN 포트', points: 1, type: 'vlan', device: 'OF-A2', vlan: 99, name: 'MGMT', ports: ['Fa0/24'] },
  { id: 'v-native', part: 'l2', title: 'CORE-B VLAN 999 NATIVE', points: 1, type: 'vlan', device: 'CORE-B', vlan: 999, name: 'NATIVE' },
  { id: 'trunk-of1', part: 'l2', title: 'OF-A1 Gi0/1 트렁크', points: 1, type: 'trunk', device: 'OF-A1', port: 'Gi0/1' },
  { id: 'trunk-wh2', part: 'l2', title: 'WH-A2 Gi0/2 트렁크', points: 1, type: 'trunk', device: 'WH-A2', port: 'Gi0/2' },
  { id: 'native', part: 'l2', title: 'WH-A1 업링크 native VLAN 999', points: 1, type: 'show', device: 'WH-A1', command: 'show interfaces trunk', match: '(?=[\\s\\S]*^Gi0/1\\s+\\S+\\s+802\\.1q\\s+trunking\\s+999$)(?=[\\s\\S]*^Gi0/2\\s+\\S+\\s+802\\.1q\\s+trunking\\s+999$)' },
  { id: 'lacp', part: 'l2', title: '코어 간 LACP Po1(두 멤버)', points: 2, type: 'show', device: 'CORE-A', command: 'show etherchannel summary', match: 'Po1\\(SU\\)\\s+LACP\\s+Fa0/23\\(P\\) Fa0/24\\(P\\)' },
  { id: 'root-a10', part: 'l2', title: 'VLAN 10 STP 루트 CORE-A', points: 1, type: 'stpRoot', device: 'CORE-A', vlan: 10 },
  { id: 'root-a99', part: 'l2', title: 'VLAN 99 STP 루트 CORE-A', points: 1, type: 'stpRoot', device: 'CORE-A', vlan: 99 },
  { id: 'root-b20', part: 'l2', title: 'VLAN 20 STP 루트 CORE-B', points: 1, type: 'stpRoot', device: 'CORE-B', vlan: 20 },
  { id: 'root-b100', part: 'l2', title: 'VLAN 100 STP 루트 CORE-B', points: 1, type: 'stpRoot', device: 'CORE-B', vlan: 100 },
  // 3. L3
  { id: 'h-a10', part: 'l3', title: 'CORE-A VLAN 10 HSRP Active', points: 2, type: 'show', device: 'CORE-A', command: 'show standby brief', match: stb(10, 'Active') },
  { id: 'h-a99', part: 'l3', title: 'CORE-A VLAN 99 HSRP Active', points: 1, type: 'show', device: 'CORE-A', command: 'show standby brief', match: stb(99, 'Active') },
  { id: 'h-b20', part: 'l3', title: 'CORE-B VLAN 20 HSRP Active', points: 2, type: 'show', device: 'CORE-B', command: 'show standby brief', match: stb(20, 'Active') },
  { id: 'h-b100', part: 'l3', title: 'CORE-B VLAN 100 HSRP Active', points: 1, type: 'show', device: 'CORE-B', command: 'show standby brief', match: stb(100, 'Active') },
  { id: 'h-b10', part: 'l3', title: 'CORE-B VLAN 10 HSRP Standby', points: 1, type: 'show', device: 'CORE-B', command: 'show standby brief', match: stb(10, 'Standby') },
  { id: 'ospf-edge', part: 'l3', title: 'EDGE OSPF 이웃 2개(두 코어)', points: 2, type: 'ospfNeighbors', device: 'EDGE', count: 2 },
  { id: 'passive', part: 'l3', title: 'CORE-A Vlan10 OSPF passive', points: 1, type: 'show', device: 'CORE-A', command: 'show ip ospf interface Vlan10', match: 'No Hellos \\(Passive interface\\)' },
  { id: 'edge-rt', part: 'l3', title: 'EDGE → PC-WH2 (사용자 VLAN 경로)', points: 2, type: 'ping', from: 'EDGE', toHost: 'PC-WH2' },
  { id: 'fo-core', part: 'l3', title: 'CORE-A 전체 고립 → 사무 PC가 가상 게이트웨이로 서버·인터넷 통신', points: 4, type: 'failover', fault: coreDown,
    checks: [
      { id: 'of-srv', type: 'ping', from: 'PC-OF1', toHost: 'SRV' },
      { id: 'of-inet', type: 'ping', from: 'PC-OF1', to: '203.0.113.200' },
      { id: 'admin-wh', type: 'ping', from: 'ADMIN', toHost: 'WEB' },
    ] },
  // 4. 서비스
  { id: 'dhcp-of1', part: 'svc', title: 'PC-OF1 DHCP 임대', points: 1, type: 'hostIp', device: 'PC-OF1', dhcp: true },
  { id: 'dhcp-of2', part: 'svc', title: 'PC-OF2 DHCP 임대', points: 1, type: 'hostIp', device: 'PC-OF2', dhcp: true },
  { id: 'dhcp-wh1', part: 'svc', title: 'PC-WH1 DHCP 임대', points: 1, type: 'hostIp', device: 'PC-WH1', dhcp: true },
  { id: 'dhcp-wh2', part: 'svc', title: 'PC-WH2 DHCP 임대', points: 1, type: 'hostIp', device: 'PC-WH2', dhcp: true },
  { id: 'dns', part: 'svc', title: 'PC-OF2 → www.wh.nurimarket.example (이름 해석)', points: 2, type: 'show', device: 'PC-OF2', command: 'ping www.wh.nurimarket.example', match: `Pinging www\\.wh\\.nurimarket\\.example \\[${IN_BLOCK}\\][\\s\\S]*Reply from` },
  { id: 'pat', part: 'svc', title: 'PC-WH2 → INET (PAT)', points: 2, type: 'ping', from: 'PC-WH2', to: '203.0.113.200' },
  { id: 'pf', part: 'svc', title: 'INET → 203.0.113.2:80 (웹 포트 포워딩)', points: 2, type: 'tcp', from: 'INET', to: '203.0.113.2', port: 80 },
  { id: 'log-edge', part: 'svc', title: 'EDGE 로그 → SRV', points: 1, type: 'syslog', device: 'EDGE', server: 'SRV' },
  { id: 'log-core', part: 'svc', title: 'CORE-B 로그 → SRV', points: 1, type: 'syslog', device: 'CORE-B', server: 'SRV' },
  { id: 'log-acc', part: 'svc', title: 'WH-A2 로그 → SRV', points: 1, type: 'syslog', device: 'WH-A2', server: 'SRV' },
  { id: 'ntp-edge', part: 'svc', title: 'EDGE NTP 동기(SRV)', points: 1, type: 'show', device: 'EDGE', command: 'show ntp status', match: ntpOk },
  { id: 'ntp-core', part: 'svc', title: 'CORE-A NTP 동기(SRV)', points: 1, type: 'show', device: 'CORE-A', command: 'show ntp status', match: ntpOk },
  { id: 'ntp-acc', part: 'svc', title: 'OF-A1 NTP 동기(SRV)', points: 1, type: 'show', device: 'OF-A1', command: 'show ntp status', match: ntpOk },
  // 5. 보안
  { id: 'psec-of1', part: 'sec', title: 'OF-A1 사용자 포트 포트 보안', points: 1, type: 'show', device: 'OF-A1', command: 'show port-security interface fa0/1', match: 'Port Security\\s+: Enabled' },
  { id: 'psec-wh1', part: 'sec', title: 'WH-A1 사용자 포트 포트 보안', points: 1, type: 'show', device: 'WH-A1', command: 'show port-security interface fa0/1', match: 'Port Security\\s+: Enabled' },
  { id: 'snoop-wh1', part: 'sec', title: 'WH-A1 DHCP 스누핑 바인딩(PC-WH1)', points: 2, type: 'show', device: 'WH-A1', command: 'show ip dhcp snooping binding', match: 'dhcp-snooping\\s+20\\s+FastEthernet0/1$' },
  { id: 'snoop-of1', part: 'sec', title: 'OF-A1 DHCP 스누핑 바인딩(PC-OF1)', points: 1, type: 'show', device: 'OF-A1', command: 'show ip dhcp snooping binding', match: 'dhcp-snooping\\s+10\\s+FastEthernet0/1$' },
  { id: 'ssh-admin', part: 'sec', title: 'ADMIN → EDGE SSH 허용', points: 2, type: 'remote', from: 'ADMIN', to: '203.0.113.2', proto: 'ssh' },
  { id: 'telnet-admin', part: 'sec', title: 'ADMIN → EDGE 텔넷 거부', points: 1, type: 'remote', from: 'ADMIN', to: '203.0.113.2', proto: 'telnet', expect: false },
  { id: 'ssh-user', part: 'sec', title: 'PC-OF1 → EDGE SSH 거부(관리 VLAN 밖)', points: 2, type: 'remote', from: 'PC-OF1', to: '203.0.113.2', proto: 'ssh', expect: false },
  { id: 'vty-core', part: 'sec', title: 'CORE-B vty SSH만', points: 1, type: 'config', device: 'CORE-B', match: lineBlock('vty 0 (?:4|15)', 'transport input ssh') },
  { id: 'vty-acc', part: 'sec', title: 'WH-A2 vty SSH만', points: 1, type: 'config', device: 'WH-A2', match: lineBlock('vty 0 (?:4|15)', 'transport input ssh') },
  { id: 'pol-wh-of', part: 'sec', title: 'PC-WH1 → PC-OF2 차단', points: 2, type: 'ping', from: 'PC-WH1', toHost: 'PC-OF2', expect: false },
  { id: 'pol-wh-mgmt', part: 'sec', title: 'PC-WH2 → ADMIN 차단', points: 1, type: 'ping', from: 'PC-WH2', toHost: 'ADMIN', expect: false },
  { id: 'pol-wh-web', part: 'sec', title: 'PC-WH1 → WEB 허용', points: 1, type: 'ping', from: 'PC-WH1', toHost: 'WEB' },
  // 6. 저장
  ...NETDEV.map((d) => ({ id: `saved-${d.toLowerCase()}`, part: 'save', title: `${d} 설정 저장`, points: 1, type: 'saved', device: d })),
];

// ---------------------------------------------------------------- reference answer
// 큰 서브넷부터: OFFICE 10.80.128.0/23, WAREHOUSE 10.80.130.0/25, MGMT 10.80.130.128/27,
// SERVER 10.80.130.160/27, 링크 10.80.131.0/30·10.80.131.4/30. 가상 게이트웨이는 첫 주소, 코어는 다음 두 주소.
const VL = { 10: ['10.80.128', 0, '255.255.254.0'], 20: ['10.80.130', 0, '255.255.255.128'], 99: ['10.80.130', 128, '255.255.255.224'], 100: ['10.80.130', 160, '255.255.255.224'] };
const ip = (v, n) => `${VL[v][0]}.${VL[v][1] + n}`;
const VLANS = `vlan 10
  name OFFICE
  vlan 20
  name WAREHOUSE
  vlan 99
  name MGMT
  vlan 100
  name SERVER
  vlan 999
  name NATIVE`;
const TRUNK = `switchport mode trunk
  switchport trunk native vlan 999
  switchport trunk allowed vlan 10,20,99,100,999`;
const MGMT = `ip domain-name wh.nurimarket.example
  username netadmin secret Wh#Admin26
  crypto key generate rsa modulus 1024
  ip ssh version 2
  ip access-list standard MGMT-ONLY
  permit 10.80.130.128 0.0.0.31
  line vty 0 15
  login local
  transport input ssh
  access-class MGMT-ONLY in
  exit
  ntp server 10.80.130.170
  logging host 10.80.130.170`;
const core = (me, mine) => `vtp mode transparent
  spanning-tree mode rapid-pvst
  ${VLANS}
  interface range fa0/23 - 24
  channel-group 1 mode active
  interface port-channel 1
  switchport trunk encapsulation dot1q
  ${TRUNK}
  interface range fa0/1 - 4
  switchport trunk encapsulation dot1q
  ${TRUNK}
  spanning-tree vlan ${mine.join(',')} root primary
  spanning-tree vlan ${[10, 20, 99, 100].filter((v) => !mine.includes(v)).join(',')} root secondary
  ip routing
  ${[10, 20, 99, 100].map((v) => `interface vlan ${v}
  ip address ${ip(v, me)} ${VL[v][2]}
  standby ${v} ip ${ip(v, 1)}
  ${mine.includes(v) ? `standby ${v} priority 110\n  ` : ''}standby ${v} preempt
  ${v === 10 || v === 20 ? 'ip helper-address 10.80.130.170\n  ' : ''}no shutdown`).join('\n  ')}
  ip dhcp relay information trust-all
  ip access-list extended WH-POLICY
  deny ip 10.80.130.0 0.0.0.127 10.80.128.0 0.0.1.255
  deny ip 10.80.130.0 0.0.0.127 10.80.130.128 0.0.0.31
  permit ip any any
  interface vlan 20
  ip access-group WH-POLICY in
  interface gi0/1
  no switchport
  ip address 10.80.131.${me === 2 ? 2 : 6} 255.255.255.252
  no shutdown
  router ospf 1
  router-id 10.0.80.${me === 2 ? 11 : 12}
  network 10.80.128.0 0.0.3.255 area 0
  passive-interface vlan 10
  passive-interface vlan 20
  passive-interface vlan 99
  passive-interface vlan 100
  ${MGMT}`;
const access = (mgmt, ports) => `vtp mode transparent
  spanning-tree mode rapid-pvst
  ${VLANS}
  interface range gi0/1 - 2
  ${TRUNK}
  ip dhcp snooping trust
  ${ports}
  interface vlan 99
  ip address ${ip(99, mgmt)} 255.255.255.224
  no shutdown
  ip default-gateway ${ip(99, 1)}
  ip dhcp snooping
  ip dhcp snooping vlan 10,20
  ${MGMT}`;
const userPorts = (v) => `interface range fa0/1 - 19
  switchport mode access
  switchport access vlan ${v}
  spanning-tree portfast
  switchport port-security
  switchport port-security maximum 2
  switchport port-security mac-address sticky`;

const SOLUTION = {
  config: {
    'CORE-A': core(2, [10, 99]),
    'CORE-B': core(3, [20, 100]),
    'OF-A1': access(4, userPorts(10)),
    'OF-A2': access(5, `${userPorts(10)}
      interface range fa0/20 - 21
      switchport mode access
      switchport access vlan 100
      spanning-tree portfast
      interface fa0/24
      switchport mode access
      switchport access vlan 99
      spanning-tree portfast`),
    'WH-A1': access(6, userPorts(20)),
    'WH-A2': access(7, userPorts(20)),
    EDGE: `interface gi0/0
      ip address 10.80.131.1 255.255.255.252
      ip nat inside
      no shutdown
      interface gi0/1
      ip address 10.80.131.5 255.255.255.252
      ip nat inside
      no shutdown
      interface gi0/2
      ip address 203.0.113.2 255.255.255.252
      ip nat outside
      no shutdown
      ip route 0.0.0.0 0.0.0.0 203.0.113.1
      router ospf 1
      router-id 10.0.80.1
      network 10.80.131.0 0.0.0.7 area 0
      default-information originate
      ip access-list standard NAT-INSIDE
      permit 10.80.128.0 0.0.3.255
      ip nat inside source list NAT-INSIDE interface gi0/2 overload
      ip nat inside source static tcp 10.80.130.171 80 interface gi0/2 80
      ${MGMT}`,
  },
  hosts: {
    SRV: { ip: '10.80.130.170/27', gw: '10.80.130.161' },
    WEB: { ip: '10.80.130.171/27', gw: '10.80.130.161' },
    ADMIN: { ip: '10.80.130.150/27', gw: '10.80.130.129' },
    'PC-OF1': { dhcp: true }, 'PC-OF2': { dhcp: true }, 'PC-WH1': { dhcp: true }, 'PC-WH2': { dhcp: true },
  },
  servers: {
    SRV: {
      dhcp: [
        { name: 'OFFICE', gateway: '10.80.128.1', dns: '10.80.130.170', start: '10.80.128.101', mask: '255.255.254.0', max: 300 },
        { name: 'WAREHOUSE', gateway: '10.80.130.1', dns: '10.80.130.170', start: '10.80.130.11', mask: '255.255.255.128', max: 100 },
      ],
      dns: [{ name: 'www.wh.nurimarket.example', value: '10.80.130.171' }],
      ntp: true,
      syslog: true,
    },
  },
  // 모든 설정 뒤 저장
  steps: NETDEV.map((d) => ({ device: d, exec: ['copy running-config startup-config', ''] })),
};

export default {
  id: 'nd-05b-final',
  title: 'ND 5-2 — 팩 종합 평가: 사무동·창고동 캠퍼스망 구축',
  track: 'ND 캠퍼스망',
  level: 3,
  minutes: 150,
  topics: ['요구사항 문서', 'VLSM', 'VLAN·트렁크', 'LACP', 'Rapid PVST+', 'HSRP', 'OSPF', 'DHCP 릴레이', 'DNS', 'PAT·포트 포워딩', 'NTP·Syslog', '포트 보안', 'DHCP 스누핑', 'SSH·관리 ACL', 'VLAN 간 정책 ACL'],
  task: `[상황] 누리마켓 물류센터 2단계 공사가 끝나 사무동과 창고동 두 건물을 잇는 새 캠퍼스망을 개통한다. 장비는 랙에 올라가 케이블까지 연결되었고 장비 이름만 설정되어 있다. ISP 장비와 인터넷 웹 서버 INET은 통신사가 관리하며 이미 동작한다. 아래 요구사항 문서만 보고 주소 계획표와 포트 배정표를 쓴 다음, L2 → L3 → 서비스 → 보안 순서로 구축하고 인수 시험표로 확인한다. 계획표와 시험표는 제출물이고, 자동 채점은 장비 상태로만 한다.

[토폴로지]
- 코어: CORE-A, CORE-B (L3 스위치). CORE-A Fa0/23-24 ↔ CORE-B Fa0/23-24
- 사무동 접근: OF-A1, OF-A2 / 창고동 접근: WH-A1, WH-A2 (L2 스위치). 각 접근 스위치의 Gi0/1은 CORE-A, Gi0/2는 CORE-B로 올라간다.
  - OF-A1 ↔ 코어 Fa0/1, OF-A2 ↔ 코어 Fa0/2, WH-A1 ↔ 코어 Fa0/3, WH-A2 ↔ 코어 Fa0/4 (두 코어 모두 같은 번호)
- 경계: CORE-A Gi0/1 ↔ EDGE Gi0/0, CORE-B Gi0/1 ↔ EDGE Gi0/1, EDGE Gi0/2 ↔ ISP Gi0/0
- 단말: PC-OF1(OF-A1 Fa0/1), PC-OF2(OF-A2 Fa0/1), PC-WH1(WH-A1 Fa0/1), PC-WH2(WH-A2 Fa0/1)
- 사무동 전산실(OF-A2): SRV(Fa0/20), WEB(Fa0/21), ADMIN(Fa0/24)

[요구사항 문서]
1. 사용자 집단과 주소
   | VLAN | 이름 | 사용자 | 필요 주소 수(여유·게이트웨이 포함) | 위치 |
   |---|---|---|---|---|
   | 10 | OFFICE | 사무동 PC | 300 | OF-A1·OF-A2 Fa0/1-19 |
   | 20 | WAREHOUSE | 창고동 단말 | 120 | WH-A1·WH-A2 Fa0/1-19 |
   | 99 | MGMT | 스위치 6대 관리 주소, 관리자 PC ADMIN | 25 | OF-A2 Fa0/24 |
   | 100 | SERVER | SRV, WEB | 20 | OF-A2 Fa0/20-21 |
   | 999 | NATIVE | 트렁크 native 전용, 사용자 없음 | — | |
   - 배정 블록은 ${BLOCK}이다. VLAN 서브넷과 코어–EDGE 링크(/30)는 모두 이 블록 안에서 서로 겹치지 않게, 필요 주소 수를 담는 가장 작은 크기로 자른다.
   - EDGE의 ISP 쪽 주소는 203.0.113.2/30, ISP는 203.0.113.1이다.
2. 2계층
   - 다섯 VLAN을 모든 스위치에 이름과 함께 만든다. 스위치 간 링크는 802.1Q 트렁크(native VLAN 999, 허용은 위 다섯 VLAN), 코어 간 두 링크는 LACP로 묶는다.
   - STP는 Rapid PVST+이다. 사무 계열(VLAN 10·99)은 CORE-A, 창고·서버 계열(VLAN 20·100)은 CORE-B가 루트이고, 다른 코어가 예비 루트다.
3. 3계층과 이중화
   - 두 코어가 모든 VLAN의 게이트웨이를 HSRP로 함께 맡는다. Active는 그 VLAN의 STP 루트와 같은 코어이고, 장애 뒤 복구되면 Active를 되찾는다.
   - 단말이 쓰는 게이트웨이는 코어 한 대가 통째로 멈춰도 바뀌지 않아야 한다.
   - 코어와 EDGE는 OSPF 영역 0으로 경로를 주고받는다. 사용자·관리·서버 VLAN에서는 OSPF 이웃을 맺지 않는다. EDGE는 ISP로 가는 기본 경로를 코어에 알린다.
4. 서비스
   - PC는 SRV에서 DHCP로 주소·게이트웨이·DNS를 받는다. 서버와 ADMIN은 고정 주소다.
   - SRV는 DNS 서버이며 www.wh.nurimarket.example은 WEB을 가리킨다. SRV는 NTP 서버와 Syslog 서버도 맡는다.
   - 망 장비 7대(EDGE, 코어 2, 접근 4)는 SRV에서 시각을 받고 SRV로 로그를 보낸다. 접근 스위치는 관리 VLAN 주소로 통신한다.
   - 배정 블록 전체는 EDGE의 ISP 쪽 주소 하나로 인터넷에 나간다(PAT). 인터넷에서 203.0.113.2의 TCP 80으로 들어오는 요청은 WEB의 80으로 보낸다.
5. 보안
   - 사용자 포트(Fa0/1-19)는 포트 보안을 켜고 MAC 주소를 2개까지만 배운다.
   - 접근 스위치는 VLAN 10·20에서 DHCP 스누핑을 하며, DHCP 서버로 가는 업링크만 믿는다. PC는 스누핑을 켠 뒤 주소를 받는다.
   - 망 장비 7대는 SSH(로컬 계정 netadmin, 암호 Wh#Admin26)로만 관리하고, MGMT VLAN에서 오는 접속만 받는다.
   - 창고 단말(VLAN 20)은 사무 VLAN(10)과 관리 VLAN(99)에 닿을 수 없다. 서버와 인터넷에는 닿는다.
6. 마감: 망 장비 7대의 설정을 모두 저장한다.

[확인]
- 인수 시험표를 요구사항 문서의 문장마다 한 줄씩 만들고, 각 줄에 확인 명령(show, ping, tracert, ssh 등)과 결과를 적는다.
- 코어 한 대가 멈추는 경우는 CORE-A의 포트를 모두 내려 시험하고, 시험이 끝나면 원상복구한다.

[배점]
${scoreTable(PARTS, checks)}`,
  build(L) {
    L.dev('server', 'INET', 1060, 40);
    L.dev('router', 'ISP', 860, 40);
    L.dev('router', 'EDGE', 560, 60);
    L.dev('l3switch', 'CORE-A', 340, 210);
    L.dev('l3switch', 'CORE-B', 780, 210);
    L.dev('switch', 'OF-A1', 120, 400);
    L.dev('switch', 'OF-A2', 420, 400);
    L.dev('switch', 'WH-A1', 700, 400);
    L.dev('switch', 'WH-A2', 1000, 400);
    L.dev('pc', 'PC-OF1', 80, 580);
    L.dev('pc', 'PC-OF2', 260, 580);
    L.dev('server', 'SRV', 400, 600);
    L.dev('server', 'WEB', 520, 600);
    L.dev('pc', 'ADMIN', 640, 580);
    L.dev('pc', 'PC-WH1', 760, 580);
    L.dev('pc', 'PC-WH2', 1000, 580);
    L.link('INET', 'Fa0', 'ISP', 'Gi0/1');
    L.link('ISP', 'Gi0/0', 'EDGE', 'Gi0/2');
    L.link('CORE-A', 'Gi0/1', 'EDGE', 'Gi0/0');
    L.link('CORE-B', 'Gi0/1', 'EDGE', 'Gi0/1');
    L.link('CORE-A', 'Fa0/23', 'CORE-B', 'Fa0/23');
    L.link('CORE-A', 'Fa0/24', 'CORE-B', 'Fa0/24');
    ['OF-A1', 'OF-A2', 'WH-A1', 'WH-A2'].forEach((a, k) => {
      L.link(a, 'Gi0/1', 'CORE-A', `Fa0/${k + 1}`);
      L.link(a, 'Gi0/2', 'CORE-B', `Fa0/${k + 1}`);
    });
    L.link('PC-OF1', 'Fa0', 'OF-A1', 'Fa0/1');
    L.link('PC-OF2', 'Fa0', 'OF-A2', 'Fa0/1');
    L.link('SRV', 'Fa0', 'OF-A2', 'Fa0/20');
    L.link('WEB', 'Fa0', 'OF-A2', 'Fa0/21');
    L.link('ADMIN', 'Fa0', 'OF-A2', 'Fa0/24');
    L.link('PC-WH1', 'Fa0', 'WH-A1', 'Fa0/1');
    L.link('PC-WH2', 'Fa0', 'WH-A2', 'Fa0/1');
    L.cfg('ISP', `hostname ISP
      interface GigabitEthernet0/0
      ip address 203.0.113.1 255.255.255.252
      no shutdown
      interface GigabitEthernet0/1
      ip address 203.0.113.129 255.255.255.128
      no shutdown`);
    for (const id of NETDEV) L.cfg(id, `hostname ${id}`);
    L.host('INET', { ip: '203.0.113.200/25', gw: '203.0.113.129' });
    L.server('INET', { http: true });
    L.server('WEB', { http: true });
  },
  checks,
  solution: SOLUTION,
};
