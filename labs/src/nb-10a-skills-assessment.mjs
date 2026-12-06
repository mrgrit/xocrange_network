// NB 10-1: 종합 실기 평가
export default {
  id: 'nb-10a-skills-assessment',
  title: 'NB 10-1 — 종합 실기 평가(지점 네트워크 구축)',
  track: 'NB 라우팅·서비스',
  level: 3,
  minutes: 90,
  topics: ['VLAN', '트렁크', 'Router-on-a-stick', 'DHCP', 'OSPF', 'NAT/PAT', '확장 ACL', 'SSH', 'access-class', '스위치 관리 SVI'],
  task: `[상황] 새로 문을 여는 누리마켓 부산 물류센터 지사의 네트워크를 처음부터 구축한다. 장비는 케이블만 연결되어 있고 설정은 비어 있다. ISP 라우터와 INET 서버는 통신사 장비이므로 수정하지 않는다(ISP는 지점의 사설 대역 경로를 갖고 있지 않다).

[VLAN]
| VLAN | 이름 | 서브넷 | 게이트웨이(DIST) | 포트 |
|---|---|---|---|---|
| 10 | STAFF | 10.30.10.0/24 | 10.30.10.1 | SW1·SW2 Fa0/1-10 |
| 20 | LAB | 10.30.20.0/24 | 10.30.20.1 | SW1·SW2 Fa0/11-20 |
| 99 | MGMT | 10.30.99.0/24 | 10.30.99.1 | SW2 Fa0/24 |

[주소]
| 장비 | 인터페이스 | 주소 |
|---|---|---|
| DIST | Gi0/0.10 / .20 / .99 | 위 VLAN 게이트웨이 |
| DIST | Gi0/1 | 10.255.0.2/30 (EDGE 쪽) |
| EDGE | Gi0/0 | 10.255.0.1/30 (DIST 쪽) |
| EDGE | Gi0/1 | 203.0.113.2/30 (ISP 쪽) |
| ISP | Gi0/1 | 203.0.113.1/30 |
| INET | | 198.51.100.200/25 (인터넷 서버) |
| SW1 | Vlan99 | 10.30.99.11/24, GW 10.30.99.1 |
| SW2 | Vlan99 | 10.30.99.12/24, GW 10.30.99.1 |
| PRN | | 10.30.10.5/24, GW 10.30.10.1 (VLAN 10 프린터, 설정됨) |
| ADMIN | | 10.30.99.50/24, GW 10.30.99.1 (VLAN 99, 설정됨) |
| PC-S1, PC-S2, PC-L1, PC-L2 | | DHCP |

[과제]
1. 스위치: 호스트 이름 SW1, SW2. VLAN 10·20·99를 이름과 함께 두 스위치에 만들고 표대로 access 포트를 할당한다.
2. 트렁크: SW1 Gi0/1 ↔ SW2 Gi0/1, SW1 Gi0/2 ↔ DIST Gi0/0을 802.1Q 트렁크로 만든다.
3. 스위치 관리: 두 스위치에 VLAN 99 관리 주소와 기본 게이트웨이를 넣는다.
4. DIST: Gi0/0 서브인터페이스로 VLAN 간 라우팅을 한다. Gi0/1 주소를 넣는다.
5. DHCP(DIST): 풀 STAFF(10.30.10.0/24)와 LAB(10.30.20.0/24)를 만든다. 게이트웨이는 각 VLAN 게이트웨이, DNS는 198.51.100.200. 각 대역의 .1 ~ .10은 제외한다.
6. OSPF: DIST와 EDGE를 프로세스 19, 영역 0으로 묶는다. DIST는 사용자 VLAN 서브인터페이스를 passive로 둔다. EDGE는 ISP(203.0.113.1)로 정적 기본 경로를 두고 OSPF로 광고한다.
7. NAT: EDGE에서 부산 사이트 대역 10.30.0.0/16을 Gi0/1 주소로 PAT 한다(표준 ACL 1 사용).
8. ACL: LAB VLAN에서 STAFF VLAN으로 가는 모든 IP를 막고 나머지는 허용하는 이름 확장 ACL LAB-FILTER를 DIST의 알맞은 서브인터페이스에 건다(출발지 가까이).
9. SSH(DIST): 도메인 bs.nurimarket.example, 사용자 netadmin / secret Br4nch!, RSA 1024비트, SSH 버전 2. vty 0 15는 로컬 로그인, SSH만 허용, 표준 ACL 10으로 MGMT VLAN 에서만 접속을 허용한다.
10. 설정이 끝나면 PC-S1·PC-S2·PC-L1·PC-L2를 DHCP로 바꾼다.

[확인]
- 모든 PC가 DHCP 주소를 받고 INET(198.51.100.200)에 ping이 된다.
- LAB VLAN의 PC는 PRN(10.30.10.5)에 닿지 않지만, ADMIN은 PRN에 닿는다.
- ADMIN에서 DIST(10.30.99.1)로 SSH가 되고, 다른 VLAN에서는 안 된다.
- EDGE에서 show ip nat translations로 PAT를 확인한다.`,
  build(L) {
    L.dev('server', 'INET', 120, 70);
    L.dev('router', 'ISP', 320, 70);
    L.dev('router', 'EDGE', 540, 70);
    L.dev('router', 'DIST', 540, 220);
    L.dev('switch', 'SW1', 340, 370);
    L.dev('switch', 'SW2', 740, 370);
    L.dev('pc', 'PC-S1', 140, 560);
    L.dev('pc', 'PC-L1', 300, 600);
    L.dev('server', 'PRN', 440, 560);
    L.dev('pc', 'PC-S2', 620, 600);
    L.dev('pc', 'PC-L2', 780, 600);
    L.dev('pc', 'ADMIN', 900, 520);
    L.link('INET', 'Fa0', 'ISP', 'Gi0/0');
    L.link('ISP', 'Gi0/1', 'EDGE', 'Gi0/1');
    L.link('EDGE', 'Gi0/0', 'DIST', 'Gi0/1');
    L.link('DIST', 'Gi0/0', 'SW1', 'Gi0/2');
    L.link('SW1', 'Gi0/1', 'SW2', 'Gi0/1');
    L.link('PC-S1', 'Fa0', 'SW1', 'Fa0/1');
    L.link('PC-L1', 'Fa0', 'SW1', 'Fa0/11');
    L.link('PRN', 'Fa0', 'SW1', 'Fa0/5');
    L.link('PC-S2', 'Fa0', 'SW2', 'Fa0/2');
    L.link('PC-L2', 'Fa0', 'SW2', 'Fa0/12');
    L.link('ADMIN', 'Fa0', 'SW2', 'Fa0/24');
    L.cfg('ISP', `hostname ISP
      interface GigabitEthernet0/0
      ip address 198.51.100.129 255.255.255.128
      no shutdown
      interface GigabitEthernet0/1
      ip address 203.0.113.1 255.255.255.252
      no shutdown`);
    L.host('INET', { ip: '198.51.100.200/25', gw: '198.51.100.129' });
    L.server('INET', { http: true, dns: [{ name: 'www.nurimarket.example', value: '198.51.100.200' }] });
    L.host('PRN', { ip: '10.30.10.5/24', gw: '10.30.10.1' });
    L.host('ADMIN', { ip: '10.30.99.50/24', gw: '10.30.99.1' });
  },
  checks: [
    { id: 'vlan-sw1', title: 'SW1 VLAN 10 STAFF(Fa0/1)', points: 2, type: 'vlan', device: 'SW1', vlan: 10, name: 'STAFF', ports: ['Fa0/1', 'Fa0/5'] },
    { id: 'vlan-sw2-lab', title: 'SW2 VLAN 20 LAB(Fa0/12)', points: 2, type: 'vlan', device: 'SW2', vlan: 20, name: 'LAB', ports: ['Fa0/12'] },
    { id: 'vlan-sw2-mgmt', title: 'SW2 VLAN 99 MGMT(Fa0/24)', points: 1, type: 'vlan', device: 'SW2', vlan: 99, name: 'MGMT', ports: ['Fa0/24'] },
    { id: 'trunk-sw', title: 'SW1–SW2 트렁크', points: 2, type: 'trunk', device: 'SW1', port: 'Gi0/1' },
    { id: 'trunk-r', title: 'SW1–DIST 트렁크', points: 1, type: 'trunk', device: 'SW1', port: 'Gi0/2' },
    { id: 'mgmt-sw1', title: 'ADMIN → SW1 관리 주소', points: 2, type: 'ping', from: 'ADMIN', to: '10.30.99.11' },
    { id: 'sw2-gw', title: 'SW2 기본 게이트웨이(→ PRN)', points: 1, type: 'ping', from: 'SW2', to: '10.30.10.5' },
    { id: 'intervlan', title: 'ADMIN → PRN (VLAN 간 라우팅)', points: 2, type: 'ping', from: 'ADMIN', to: '10.30.10.5' },
    { id: 'dhcp-s1', title: 'PC-S1 DHCP(STAFF)', points: 2, type: 'hostIp', device: 'PC-S1', dhcp: true, subnet: '10.30.10.0/24' },
    { id: 'dhcp-l2', title: 'PC-L2 DHCP(LAB, SW2 경유)', points: 2, type: 'hostIp', device: 'PC-L2', dhcp: true, subnet: '10.30.20.0/24' },
    { id: 'dhcp-excl', title: 'DHCP 제외 범위(첫 임대 .11)', points: 1, type: 'show', device: 'DIST', command: 'show ip dhcp binding', match: '^10\\.30\\.(10|20)\\.11\\s' },
    { id: 'ospf', title: 'DIST–EDGE OSPF 이웃', points: 2, type: 'ospfNeighbors', device: 'DIST', count: 1 },
    { id: 'default', title: 'DIST 기본 경로 O*E2', points: 2, type: 'route', device: 'DIST', prefix: '0.0.0.0/0', code: 'O*E2' },
    { id: 'inet-s2', title: 'PC-S2 → INET', points: 2, type: 'ping', from: 'PC-S2', to: '198.51.100.200' },
    { id: 'inet-l1', title: 'PC-L1 → INET', points: 2, type: 'ping', from: 'PC-L1', to: '198.51.100.200' },
    { id: 'nat', title: 'EDGE PAT 변환', points: 2, type: 'show', device: 'EDGE', command: 'show ip nat translations', match: '203\\.0\\.113\\.2:\\d+\\s+10\\.30\\.' },
    { id: 'acl-deny', title: 'PC-L1 → PRN 차단', points: 2, type: 'ping', from: 'PC-L1', to: '10.30.10.5', expect: false },
    { id: 'acl-deny2', title: 'PC-L2 → STAFF 게이트웨이 차단', points: 1, type: 'ping', from: 'PC-L2', to: '10.30.10.1', expect: false },
    { id: 'acl-cfg', title: 'LAB-FILTER를 Gi0/0.20 in에 적용', points: 1, type: 'config', device: 'DIST', match: '^interface GigabitEthernet0/0\\.20\\n(?: .*\\n)*? ip access-group LAB-FILTER in$' },
    { id: 'ssh-admin', title: 'ADMIN → DIST SSH', points: 3, type: 'remote', from: 'ADMIN', to: '10.30.99.1', proto: 'ssh' },
    { id: 'ssh-staff', title: 'PC-S1 → DIST SSH 거부', points: 1, type: 'remote', from: 'PC-S1', to: '10.30.10.1', proto: 'ssh', expect: false },
    { id: 'telnet-off', title: 'DIST 텔넷 차단', points: 1, type: 'remote', from: 'ADMIN', to: '10.30.99.1', proto: 'telnet', expect: false },
  ],
  solution: {
    config: {
      SW1: `hostname SW1
        vlan 10
        name STAFF
        vlan 20
        name LAB
        vlan 99
        name MGMT
        interface range fa0/1 - 10
        switchport mode access
        switchport access vlan 10
        interface range fa0/11 - 20
        switchport mode access
        switchport access vlan 20
        interface range g0/1 - 2
        switchport mode trunk
        interface vlan 99
        ip address 10.30.99.11 255.255.255.0
        no shutdown
        ip default-gateway 10.30.99.1`,
      SW2: `hostname SW2
        vlan 10
        name STAFF
        vlan 20
        name LAB
        vlan 99
        name MGMT
        interface range fa0/1 - 10
        switchport mode access
        switchport access vlan 10
        interface range fa0/11 - 20
        switchport mode access
        switchport access vlan 20
        interface fa0/24
        switchport mode access
        switchport access vlan 99
        interface g0/1
        switchport mode trunk
        interface vlan 99
        ip address 10.30.99.12 255.255.255.0
        no shutdown
        ip default-gateway 10.30.99.1`,
      DIST: `hostname DIST
        ip dhcp excluded-address 10.30.10.1 10.30.10.10
        ip dhcp excluded-address 10.30.20.1 10.30.20.10
        ip dhcp pool STAFF
        network 10.30.10.0 255.255.255.0
        default-router 10.30.10.1
        dns-server 198.51.100.200
        ip dhcp pool LAB
        network 10.30.20.0 255.255.255.0
        default-router 10.30.20.1
        dns-server 198.51.100.200
        interface g0/0
        no shutdown
        interface g0/0.10
        encapsulation dot1Q 10
        ip address 10.30.10.1 255.255.255.0
        interface g0/0.20
        encapsulation dot1Q 20
        ip address 10.30.20.1 255.255.255.0
        ip access-group LAB-FILTER in
        interface g0/0.99
        encapsulation dot1Q 99
        ip address 10.30.99.1 255.255.255.0
        interface g0/1
        ip address 10.255.0.2 255.255.255.252
        no shutdown
        ip access-list extended LAB-FILTER
        deny ip 10.30.20.0 0.0.0.255 10.30.10.0 0.0.0.255
        permit ip any any
        router ospf 19
        network 10.255.0.0 0.0.0.3 area 0
        network 10.30.10.0 0.0.0.255 area 0
        network 10.30.20.0 0.0.0.255 area 0
        network 10.30.99.0 0.0.0.255 area 0
        passive-interface g0/0.10
        passive-interface g0/0.20
        passive-interface g0/0.99
        ip domain-name bs.nurimarket.example
        username netadmin secret Br4nch!
        crypto key generate rsa modulus 1024
        ip ssh version 2
        access-list 10 permit 10.30.99.0 0.0.0.255
        line vty 0 15
        login local
        transport input ssh
        access-class 10 in`,
      EDGE: `hostname EDGE
        interface g0/0
        ip address 10.255.0.1 255.255.255.252
        ip nat inside
        no shutdown
        interface g0/1
        ip address 203.0.113.2 255.255.255.252
        ip nat outside
        no shutdown
        ip route 0.0.0.0 0.0.0.0 203.0.113.1
        access-list 1 permit 10.30.0.0 0.0.255.255
        ip nat inside source list 1 interface g0/1 overload
        router ospf 19
        network 10.255.0.0 0.0.0.3 area 0
        default-information originate`,
    },
    hosts: { 'PC-S1': { dhcp: true }, 'PC-S2': { dhcp: true }, 'PC-L1': { dhcp: true }, 'PC-L2': { dhcp: true } },
  },
};
