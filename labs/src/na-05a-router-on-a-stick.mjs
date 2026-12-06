// NA 5-1: 라우터 한 대로 VLAN 간 라우팅 (router-on-a-stick)
export default {
  id: 'na-05a-router-on-a-stick',
  title: 'NA 5-1 — Router-on-a-stick VLAN 간 라우팅',
  track: 'NA 기초·스위칭',
  level: 2,
  minutes: 40,
  topics: ['서브인터페이스', 'encapsulation dot1Q', 'native VLAN 서브인터페이스', '트렁크', 'VLAN 간 라우팅', '기본 게이트웨이'],
  task: `[상황] 누리마켓 본사는 경영지원(OFFICE), 개발(DEV), 손님(GUEST) 망을 VLAN으로 나눴지만 아직 VLAN끼리 통신이 안 된다. L3 스위치를 살 예산이 없어 라우터 GW1 한 대와 트렁크 하나로 VLAN 간 라우팅을 하기로 했다. PC 주소와 게이트웨이는 이미 설정되어 있다.

[주소 계획]
| VLAN | 이름 | 서브넷 | GW1 주소 |
|---|---|---|---|
| 30 | OFFICE | 10.20.30.0/24 | 10.20.30.1 |
| 20 | DEV | 10.20.20.0/24 | 10.20.20.1 |
| 40 | GUEST | 10.20.40.0/24 | 10.20.40.1 |
| 99 | MGMT (트렁크 native) | 10.20.99.0/24 | 10.20.99.1 |

| 장비 | 포트 | 연결·용도 | 주소 |
|---|---|---|---|
| GW1 | Gi0/1 | SW-A Gi0/1 (트렁크) | 서브인터페이스 사용 |
| SW-A | Gi0/2 | SW-B Gi0/2 (트렁크) | - |
| SW-A | Fa0/3 | PC-STAFF1, VLAN 30 | 10.20.30.31 |
| SW-A | Fa0/7 | PC-LAB1, VLAN 20 | 10.20.20.31 |
| SW-B | Fa0/3 | PC-STAFF2, VLAN 30 | 10.20.30.32 |
| SW-B | Fa0/9 | PC-GUEST1, VLAN 40 | 10.20.40.31 |
| SW-A | Vlan99 | 관리 | 10.20.99.11, 게이트웨이 10.20.99.1 |
| SW-B | Vlan99 | 관리 | 10.20.99.12, 게이트웨이 10.20.99.1 |

[과제]
1. SW-A, SW-B에 VLAN 30, 20, 40, 99을 만들고 이름을 붙인다.
2. PC 포트를 access 모드로 표의 VLAN에 넣는다.
3. GW1–SW-A, SW-A–SW-B 링크를 트렁크로 만들고 native VLAN을 99로 맞춘다.
4. GW1 Gi0/1을 켜고 VLAN 30·20·40용 서브인터페이스(Gi0/1.30 등)를 만든다.
5. VLAN 99은 native VLAN이므로 서브인터페이스 Gi0/1.99에 "native" 키워드를 붙여 태그 없는 프레임을 받게 한다.
6. 두 스위치의 Vlan99 관리 주소와 기본 게이트웨이를 설정한다.

[확인]
- PC-STAFF1 → PC-LAB1, PC-GUEST1 ping 성공 (서로 다른 VLAN)
- PC-STAFF1 ↔ PC-STAFF2 ping 성공 (같은 VLAN, 스위치 두 대 경유)
- PC-LAB1 → SW-B 관리 주소(10.20.99.12) ping 성공
- GW1에서 show ip interface brief, show interfaces trunk(스위치) 확인`,
  build(L) {
    L.dev('router', 'GW1', 480, 100);
    L.dev('switch', 'SW-A', 300, 300);
    L.dev('switch', 'SW-B', 680, 300);
    L.dev('pc', 'PC-STAFF1', 160, 540);
    L.dev('pc', 'PC-LAB1', 380, 540);
    L.dev('pc', 'PC-STAFF2', 600, 540);
    L.dev('pc', 'PC-GUEST1', 820, 540);
    L.link('GW1', 'Gi0/1', 'SW-A', 'Gi0/1');
    L.link('SW-A', 'Gi0/2', 'SW-B', 'Gi0/2');
    L.link('PC-STAFF1', 'Fa0', 'SW-A', 'Fa0/3');
    L.link('PC-LAB1', 'Fa0', 'SW-A', 'Fa0/7');
    L.link('PC-STAFF2', 'Fa0', 'SW-B', 'Fa0/3');
    L.link('PC-GUEST1', 'Fa0', 'SW-B', 'Fa0/9');
    L.cfg('GW1', 'hostname GW1');
    L.cfg('SW-A', 'hostname SW-A');
    L.cfg('SW-B', 'hostname SW-B');
    L.host('PC-STAFF1', { ip: '10.20.30.31/24', gw: '10.20.30.1' });
    L.host('PC-LAB1', { ip: '10.20.20.31/24', gw: '10.20.20.1' });
    L.host('PC-STAFF2', { ip: '10.20.30.32/24', gw: '10.20.30.1' });
    L.host('PC-GUEST1', { ip: '10.20.40.31/24', gw: '10.20.40.1' });
  },
  checks: [
    { id: 'vlan-a', title: 'SW-A VLAN 20 DEV, Fa0/7', points: 1, type: 'vlan', device: 'SW-A', vlan: 20, name: 'DEV', ports: ['Fa0/7'] },
    { id: 'vlan-b', title: 'SW-B VLAN 40 GUEST, Fa0/9', points: 1, type: 'vlan', device: 'SW-B', vlan: 40, name: 'GUEST', ports: ['Fa0/9'] },
    { id: 'trunk-a', title: 'SW-A Gi0/1 트렁크', points: 2, type: 'trunk', device: 'SW-A', port: 'Gi0/1' },
    { id: 'trunk-b', title: 'SW-B Gi0/2 트렁크', points: 1, type: 'trunk', device: 'SW-B', port: 'Gi0/2' },
    { id: 'native-sw', title: 'SW-A 트렁크 native VLAN 99', points: 1, type: 'show', device: 'SW-A', command: 'show interfaces trunk', match: 'Gi0/1\\s+on\\s+802\\.1q\\s+trunking\\s+99\\n' },
    { id: 'sub30', title: 'GW1 Gi0/1.30 dot1Q 30', points: 2, type: 'config', device: 'GW1', match: '^interface GigabitEthernet0/1\\.30\\n(?: .*\\n)*? encapsulation dot1Q 30\\n(?: .*\\n)*? ip address 10\\.20\\.30\\.1 255\\.255\\.255\\.0' },
    { id: 'sub99', title: 'GW1 native 서브인터페이스', points: 2, type: 'config', device: 'GW1', match: '^interface GigabitEthernet0/1\\.99\\n(?: .*\\n)*? encapsulation dot1Q 99 native\\n' },
    { id: 'conn', title: 'GW1 VLAN 40 연결 경로', points: 2, type: 'route', device: 'GW1', prefix: '10.20.40.0/24', code: 'C' },
    { id: 'p-lab', title: 'PC-STAFF1 → PC-LAB1', points: 3, type: 'ping', from: 'PC-STAFF1', to: '10.20.20.31' },
    { id: 'p-guest', title: 'PC-STAFF1 → PC-GUEST1', points: 3, type: 'ping', from: 'PC-STAFF1', to: '10.20.40.31' },
    { id: 'p-same', title: 'PC-STAFF1 → PC-STAFF2', points: 2, type: 'ping', from: 'PC-STAFF1', to: '10.20.30.32' },
    { id: 'p-guest-lab', title: 'PC-GUEST1 → PC-LAB1', points: 2, type: 'ping', from: 'PC-GUEST1', to: '10.20.20.31' },
    { id: 'p-mgmt', title: 'PC-LAB1 → SW-B 관리 주소', points: 2, type: 'ping', from: 'PC-LAB1', to: '10.20.99.12' },
  ],
  solution: {
    config: {
      'SW-A': `vlan 30
        name OFFICE
        vlan 20
        name DEV
        vlan 40
        name GUEST
        vlan 99
        name MGMT
        interface fa0/3
        switchport mode access
        switchport access vlan 30
        interface fa0/7
        switchport mode access
        switchport access vlan 20
        interface range g0/1 - 2
        switchport mode trunk
        switchport trunk native vlan 99
        interface vlan 99
        ip address 10.20.99.11 255.255.255.0
        no shutdown
        exit
        ip default-gateway 10.20.99.1`,
      'SW-B': `vlan 30
        name OFFICE
        vlan 20
        name DEV
        vlan 40
        name GUEST
        vlan 99
        name MGMT
        interface fa0/3
        switchport mode access
        switchport access vlan 30
        interface fa0/9
        switchport mode access
        switchport access vlan 40
        interface g0/2
        switchport mode trunk
        switchport trunk native vlan 99
        interface vlan 99
        ip address 10.20.99.12 255.255.255.0
        no shutdown
        exit
        ip default-gateway 10.20.99.1`,
      GW1: `interface g0/1
        no shutdown
        interface g0/1.30
        encapsulation dot1Q 30
        ip address 10.20.30.1 255.255.255.0
        interface g0/1.20
        encapsulation dot1Q 20
        ip address 10.20.20.1 255.255.255.0
        interface g0/1.40
        encapsulation dot1Q 40
        ip address 10.20.40.1 255.255.255.0
        interface g0/1.99
        encapsulation dot1Q 99 native
        ip address 10.20.99.1 255.255.255.0`,
    },
  },
};
