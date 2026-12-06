// 기능경기형 종합 과제: 사내 네트워크 구축
export default {
  id: 'ne-e01-campus',
  title: 'NE E-01 — 지방기능경기 모의과제 — 사내 네트워크 구축',
  track: 'NE 기능경기',
  level: 3,
  minutes: 120,
  topics: ['VLAN', 'VTP', 'EtherChannel', 'STP', 'L3 스위치', 'DHCP 릴레이', 'OSPF', 'NAT/PAT', 'SSH', '포트 보안', 'DNS'],
  task: `[과제] 사내 네트워크 구축 (ISP 라우터와 WEB 서버는 이미 구성되어 있으므로 수정하지 마시오)

1. VLAN (SW1, SW2)
   - VLAN 10 SALES, VLAN 20 ENG, VLAN 99 MGMT
   - VTP 도메인 SKILLS, 암호 skills. SW1은 서버, SW2는 클라이언트 (VLAN은 SW1에서만 생성)
   - Fa0/1-10 → VLAN 10, Fa0/11-19 → VLAN 20, Fa0/20 → VLAN 99 (access)
2. 트렁크와 이더채널
   - SW1·SW2의 Gi0/1 ↔ MLS1 Fa0/1, Fa0/2 : 802.1Q 트렁크
   - SW1–SW2 Fa0/23-24 : LACP 이더채널 Port-channel 1, 트렁크
   - MLS1이 VLAN 1,10,20,99의 STP 루트 브리지가 되게 할 것
3. MLS1 (L3 스위치)
   - ip routing, SVI: VLAN10 192.168.10.1/24, VLAN20 192.168.20.1/24, VLAN99 192.168.99.1/24
   - Gi0/1 라우티드 포트 10.0.1.2/30 (R1 쪽)
   - VLAN10·20 SVI에 DHCP 릴레이(R1 10.0.1.1)
4. R1
   - Gi0/1 10.0.1.1/30, Gi0/0 10.0.12.1/30
   - DHCP 풀 V10(192.168.10.0/24, GW .1, DNS 192.168.99.100), V20(192.168.20.0/24, GW .1, DNS 192.168.99.100), 각 풀의 .1~.9 제외
   - SSH v2만 허용: 도메인 skills.kr, 사용자 admin / 비밀번호 Skills2026!, VLAN 99에서만 접속 허용(access-class)
5. OSPF 프로세스 1, 영역 0 : R1, R2, MLS1 (사용자 VLAN 인터페이스는 passive)
6. R2
   - Gi0/0 10.0.12.2/30, Se0/1/0 203.0.113.1/30
   - 기본 경로를 ISP(203.0.113.2)로 두고 OSPF로 기본 경로 전파
   - 192.168.0.0/16 내부 대역 PAT(Se0/1/0 주소 사용)
7. SRV1 : 192.168.99.100/24, GW 192.168.99.1, DNS 서비스에 www.skills.kr → 8.8.8.8
8. SW1 Fa0/1-19 포트 보안: 최대 2개, sticky, 위반 시 shutdown
9. 모든 PC는 DHCP로 주소를 받고, www.skills.kr로 ping이 되어야 함`,
  build(L) {
    L.dev('router', 'ISP', 520, 40);
    L.dev('router', 'R2', 520, 150);
    L.dev('router', 'R1', 520, 260);
    L.dev('l3switch', 'MLS1', 520, 370);
    L.dev('switch', 'SW1', 330, 480);
    L.dev('switch', 'SW2', 710, 480);
    L.dev('pc', 'PC1', 230, 600); L.dev('pc', 'PC2', 430, 600);
    L.dev('pc', 'PC3', 610, 600); L.dev('pc', 'PC4', 810, 600);
    L.dev('server', 'SRV1', 330, 700);
    L.dev('server', 'WEB', 760, 40);
    L.link('ISP', 'Se0/1/0', 'R2', 'Se0/1/0');
    L.link('ISP', 'Gi0/0', 'WEB', 'Fa0');
    L.link('R2', 'Gi0/0', 'R1', 'Gi0/0');
    L.link('R1', 'Gi0/1', 'MLS1', 'Gi0/1');
    L.link('MLS1', 'Fa0/1', 'SW1', 'Gi0/1');
    L.link('MLS1', 'Fa0/2', 'SW2', 'Gi0/1');
    L.link('SW1', 'Fa0/23', 'SW2', 'Fa0/23');
    L.link('SW1', 'Fa0/24', 'SW2', 'Fa0/24');
    L.link('PC1', 'Fa0', 'SW1', 'Fa0/1');
    L.link('PC2', 'Fa0', 'SW1', 'Fa0/11');
    L.link('PC3', 'Fa0', 'SW2', 'Fa0/1');
    L.link('PC4', 'Fa0', 'SW2', 'Fa0/11');
    L.link('SRV1', 'Fa0', 'SW1', 'Fa0/20');
    L.cfg('ISP', `hostname ISP
      interface Serial0/1/0
      ip address 203.0.113.2 255.255.255.252
      clock rate 2000000
      no shutdown
      interface GigabitEthernet0/0
      ip address 8.8.8.1 255.255.255.0
      no shutdown`);
    L.host('WEB', { ip: '8.8.8.8/24', gw: '8.8.8.1' });
    for (const p of ['PC1', 'PC2', 'PC3', 'PC4']) L.host(p, { dhcp: true });
  },
  checks: [
  { id: 'vlan-sw1', title: 'SW1 VLAN 10/20/99', points: 3, type: 'show', device: 'SW1', command: 'show vlan brief', match: '10\\s+SALES[\\s\\S]*20\\s+ENG[\\s\\S]*99\\s+MGMT' },
  { id: 'vtp-sw2', title: 'SW2가 VTP로 VLAN을 받음', points: 3, type: 'vlan', device: 'SW2', vlan: 20, name: 'ENG' },
  { id: 'access', title: 'SW1 access 포트 할당', points: 2, type: 'vlan', device: 'SW1', vlan: 10, ports: ['Fa0/1'] },
  { id: 'trunk-sw1', title: 'SW1 Gi0/1 트렁크', points: 2, type: 'trunk', device: 'SW1', port: 'Gi0/1' },
  { id: 'po1', title: 'SW1-SW2 LACP Po1', points: 4, type: 'show', device: 'SW1', command: 'show etherchannel summary', match: 'Po1\\(SU\\)\\s+LACP\\s+Fa0/23\\(P\\) Fa0/24\\(P\\)' },
  { id: 'stp-root', title: 'MLS1 VLAN10 루트 브리지', points: 3, type: 'stpRoot', device: 'MLS1', vlan: 10 },
  { id: 'ospf-r1', title: 'R1 OSPF 이웃 2개', points: 4, type: 'ospfNeighbors', device: 'R1', count: 2 },
  { id: 'default', title: 'MLS1 기본 경로(O*E2)', points: 3, type: 'route', device: 'MLS1', prefix: '0.0.0.0/0', code: 'O*E2' },
  { id: 'dhcp-pc1', title: 'PC1 DHCP 주소', points: 3, type: 'hostIp', device: 'PC1', dhcp: true, subnet: '192.168.10.0/24' },
  { id: 'dhcp-pc4', title: 'PC4 DHCP 주소', points: 3, type: 'hostIp', device: 'PC4', dhcp: true, subnet: '192.168.20.0/24' },
  { id: 'intervlan', title: 'PC1 → PC4 통신', points: 3, type: 'show', device: 'PC1', command: 'ping 192.168.20.11', match: 'Received = [1-4]' },
  { id: 'internet', title: 'PC2 → www.skills.kr', points: 5, type: 'show', device: 'PC2', command: 'ping www.skills.kr', match: 'Reply from 8\\.8\\.8\\.8' },
  { id: 'nat', title: 'R2 PAT 변환', points: 3, type: 'show', device: 'R2', command: 'show ip nat translations', match: '203\\.0\\.113\\.1:\\d+\\s+192\\.168\\.' },
  { id: 'ssh-ok', title: 'SRV1에서 R1 SSH 가능', points: 3, type: 'remote', from: 'SRV1', to: '10.0.1.1', proto: 'ssh' },
  { id: 'ssh-deny', title: 'PC1에서 R1 SSH 차단', points: 3, type: 'remote', from: 'PC1', to: '10.0.1.1', proto: 'ssh', expect: false },
  { id: 'telnet-off', title: 'R1 텔넷 차단', points: 2, type: 'remote', from: 'SRV1', to: '10.0.1.1', proto: 'telnet', expect: false },
  { id: 'psec', title: 'SW1 포트 보안', points: 3, type: 'config', device: 'SW1', match: 'interface FastEthernet0/1\\n(?: .*\\n)*? switchport port-security maximum 2' },
],
  solution: {
    config: {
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
},
    hosts: { SRV1: { ip: '192.168.99.100/24', gw: '192.168.99.1' } },
    servers: { SRV1: { dns: [{ name: 'www.skills.kr', value: '8.8.8.8' }] } },
  },
};
