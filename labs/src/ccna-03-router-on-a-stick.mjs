// CCNA 3: 라우터 한 대로 VLAN 간 라우팅 (router-on-a-stick)
export default {
  id: 'ccna-03-router-on-a-stick',
  title: 'CCNA 03 — Router-on-a-stick VLAN 간 라우팅',
  track: 'CCNA',
  level: 2,
  minutes: 40,
  topics: ['서브인터페이스', 'encapsulation dot1Q', 'native VLAN 서브인터페이스', '트렁크', 'VLAN 간 라우팅', '기본 게이트웨이'],
  task: `[상황] 직업훈련원 "새솔캠퍼스"는 교직원(STAFF), 실습실(LAB), 방문자(GUEST) 망을 VLAN으로 나눴지만 아직 VLAN끼리 통신이 안 된다. L3 스위치를 살 예산이 없어 라우터 GW1 한 대와 트렁크 하나로 VLAN 간 라우팅을 하기로 했다. PC 주소와 게이트웨이는 이미 설정되어 있다.

[주소 계획]
| VLAN | 이름 | 서브넷 | GW1 주소 |
|---|---|---|---|
| 11 | STAFF | 10.50.11.0/24 | 10.50.11.254 |
| 22 | LAB | 10.50.22.0/24 | 10.50.22.254 |
| 33 | GUEST | 10.50.33.0/24 | 10.50.33.254 |
| 88 | MGMT (트렁크 native) | 10.50.88.0/24 | 10.50.88.254 |

| 장비 | 포트 | 연결·용도 | 주소 |
|---|---|---|---|
| GW1 | Gi0/1 | SW-A Gi0/1 (트렁크) | 서브인터페이스 사용 |
| SW-A | Gi0/2 | SW-B Gi0/2 (트렁크) | - |
| SW-A | Fa0/3 | PC-STAFF1, VLAN 11 | 10.50.11.31 |
| SW-A | Fa0/7 | PC-LAB1, VLAN 22 | 10.50.22.31 |
| SW-B | Fa0/3 | PC-STAFF2, VLAN 11 | 10.50.11.32 |
| SW-B | Fa0/9 | PC-GUEST1, VLAN 33 | 10.50.33.31 |
| SW-A | Vlan88 | 관리 | 10.50.88.2, 게이트웨이 10.50.88.254 |
| SW-B | Vlan88 | 관리 | 10.50.88.3, 게이트웨이 10.50.88.254 |

[과제]
1. SW-A, SW-B에 VLAN 11, 22, 33, 88을 만들고 이름을 붙인다.
2. PC 포트를 access 모드로 표의 VLAN에 넣는다.
3. GW1–SW-A, SW-A–SW-B 링크를 트렁크로 만들고 native VLAN을 88로 맞춘다.
4. GW1 Gi0/1을 켜고 VLAN 11·22·33용 서브인터페이스(Gi0/1.11 등)를 만든다.
5. VLAN 88은 native VLAN이므로 서브인터페이스 Gi0/1.88에 "native" 키워드를 붙여 태그 없는 프레임을 받게 한다.
6. 두 스위치의 Vlan88 관리 주소와 기본 게이트웨이를 설정한다.

[확인]
- PC-STAFF1 → PC-LAB1, PC-GUEST1 ping 성공 (서로 다른 VLAN)
- PC-STAFF1 ↔ PC-STAFF2 ping 성공 (같은 VLAN, 스위치 두 대 경유)
- PC-LAB1 → SW-B 관리 주소(10.50.88.3) ping 성공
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
    L.host('PC-STAFF1', { ip: '10.50.11.31/24', gw: '10.50.11.254' });
    L.host('PC-LAB1', { ip: '10.50.22.31/24', gw: '10.50.22.254' });
    L.host('PC-STAFF2', { ip: '10.50.11.32/24', gw: '10.50.11.254' });
    L.host('PC-GUEST1', { ip: '10.50.33.31/24', gw: '10.50.33.254' });
  },
  checks: [
    { id: 'vlan-a', title: 'SW-A VLAN 22 LAB, Fa0/7', points: 1, type: 'vlan', device: 'SW-A', vlan: 22, name: 'LAB', ports: ['Fa0/7'] },
    { id: 'vlan-b', title: 'SW-B VLAN 33 GUEST, Fa0/9', points: 1, type: 'vlan', device: 'SW-B', vlan: 33, name: 'GUEST', ports: ['Fa0/9'] },
    { id: 'trunk-a', title: 'SW-A Gi0/1 트렁크', points: 2, type: 'trunk', device: 'SW-A', port: 'Gi0/1' },
    { id: 'trunk-b', title: 'SW-B Gi0/2 트렁크', points: 1, type: 'trunk', device: 'SW-B', port: 'Gi0/2' },
    { id: 'native-sw', title: 'SW-A 트렁크 native VLAN 88', points: 1, type: 'show', device: 'SW-A', command: 'show interfaces trunk', match: 'Gi0/1\\s+on\\s+802\\.1q\\s+trunking\\s+88\\n' },
    { id: 'sub11', title: 'GW1 Gi0/1.11 dot1Q 11', points: 2, type: 'config', device: 'GW1', match: '^interface GigabitEthernet0/1\\.11\\n(?: .*\\n)*? encapsulation dot1Q 11\\n(?: .*\\n)*? ip address 10\\.50\\.11\\.254 255\\.255\\.255\\.0' },
    { id: 'sub88', title: 'GW1 native 서브인터페이스', points: 2, type: 'config', device: 'GW1', match: '^interface GigabitEthernet0/1\\.88\\n(?: .*\\n)*? encapsulation dot1Q 88 native\\n' },
    { id: 'conn', title: 'GW1 VLAN 33 연결 경로', points: 2, type: 'route', device: 'GW1', prefix: '10.50.33.0/24', code: 'C' },
    { id: 'p-lab', title: 'PC-STAFF1 → PC-LAB1', points: 3, type: 'ping', from: 'PC-STAFF1', to: '10.50.22.31' },
    { id: 'p-guest', title: 'PC-STAFF1 → PC-GUEST1', points: 3, type: 'ping', from: 'PC-STAFF1', to: '10.50.33.31' },
    { id: 'p-same', title: 'PC-STAFF1 → PC-STAFF2', points: 2, type: 'ping', from: 'PC-STAFF1', to: '10.50.11.32' },
    { id: 'p-guest-lab', title: 'PC-GUEST1 → PC-LAB1', points: 2, type: 'ping', from: 'PC-GUEST1', to: '10.50.22.31' },
    { id: 'p-mgmt', title: 'PC-LAB1 → SW-B 관리 주소', points: 2, type: 'ping', from: 'PC-LAB1', to: '10.50.88.3' },
  ],
  solution: {
    config: {
      'SW-A': `vlan 11
        name STAFF
        vlan 22
        name LAB
        vlan 33
        name GUEST
        vlan 88
        name MGMT
        interface fa0/3
        switchport mode access
        switchport access vlan 11
        interface fa0/7
        switchport mode access
        switchport access vlan 22
        interface range g0/1 - 2
        switchport mode trunk
        switchport trunk native vlan 88
        interface vlan 88
        ip address 10.50.88.2 255.255.255.0
        no shutdown
        exit
        ip default-gateway 10.50.88.254`,
      'SW-B': `vlan 11
        name STAFF
        vlan 22
        name LAB
        vlan 33
        name GUEST
        vlan 88
        name MGMT
        interface fa0/3
        switchport mode access
        switchport access vlan 11
        interface fa0/9
        switchport mode access
        switchport access vlan 33
        interface g0/2
        switchport mode trunk
        switchport trunk native vlan 88
        interface vlan 88
        ip address 10.50.88.3 255.255.255.0
        no shutdown
        exit
        ip default-gateway 10.50.88.254`,
      GW1: `interface g0/1
        no shutdown
        interface g0/1.11
        encapsulation dot1Q 11
        ip address 10.50.11.254 255.255.255.0
        interface g0/1.22
        encapsulation dot1Q 22
        ip address 10.50.22.254 255.255.255.0
        interface g0/1.33
        encapsulation dot1Q 33
        ip address 10.50.33.254 255.255.255.0
        interface g0/1.88
        encapsulation dot1Q 88 native
        ip address 10.50.88.254 255.255.255.0`,
    },
  },
};
