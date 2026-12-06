// CCNA 4: L3 스위치 SVI로 VLAN 간 라우팅, 라우티드 업링크와 기본 경로
export default {
  id: 'ccna-04-l3-switch-intervlan',
  title: 'CCNA 04 — L3 스위치 VLAN 간 라우팅과 라우티드 업링크',
  track: 'CCNA',
  level: 2,
  minutes: 45,
  topics: ['ip routing', 'SVI', '라우티드 포트(no switchport)', 'trunk encapsulation dot1q', '기본 경로', 'VLAN 간 라우팅'],
  task: `[상황] 물류회사 "바람길로지스" 본사는 router-on-a-stick 구성이 느려서 L3 스위치 CORE1로 VLAN 간 라우팅을 옮긴다. 외부망 라우터 EDGE는 통신사 담당이라 이미 설정되어 있다(10.70.0.0/16을 CORE1 쪽으로 보내는 정적 경로 포함). 외부 시험 주소는 EDGE의 Loopback0 198.18.0.1이다. PC·서버 주소는 이미 들어가 있다.

[주소 계획]
| VLAN | 이름 | 서브넷 | CORE1 SVI |
|---|---|---|---|
| 110 | ENG | 10.70.110.0/24 | 10.70.110.1 |
| 120 | SALES | 10.70.120.0/24 | 10.70.120.1 |
| 130 | PRINT | 10.70.130.0/24 | 10.70.130.1 |

| 장비 | 포트 | 연결·용도 | 주소 |
|---|---|---|---|
| CORE1 | Gi0/1 | EDGE Gi0/0 (라우티드 포트) | 10.70.255.2/30 |
| EDGE | Gi0/0 | CORE1 Gi0/1 | 10.70.255.1/30 (설정됨) |
| CORE1 | Gi0/2 | FLOOR1 Gi0/1 (트렁크) | - |
| CORE1 | Fa0/10 | PRN1, VLAN 130 | 10.70.130.50 |
| FLOOR1 | Fa0/4 | PC-ENG, VLAN 110 | 10.70.110.20 |
| FLOOR1 | Fa0/6 | PC-SALES, VLAN 120 | 10.70.120.20 |

[과제]
1. CORE1과 FLOOR1에 VLAN 110, 120, 130을 만들고 이름을 붙인다.
2. FLOOR1의 PC 포트와 CORE1 Fa0/10을 access 포트로 표의 VLAN에 넣는다.
3. CORE1 Gi0/2 ↔ FLOOR1 Gi0/1을 802.1Q 트렁크로 만든다. CORE1 쪽은 트렁크 캡슐화를 먼저 지정해야 한다.
4. CORE1에서 IP 라우팅을 켜고 VLAN 110·120·130 SVI에 게이트웨이 주소를 준다.
5. CORE1 Gi0/1을 스위치 포트가 아닌 라우티드 포트로 바꾸고 10.70.255.2/30을 준다.
6. CORE1에 EDGE(10.70.255.1)를 향하는 기본 경로를 넣는다.

[확인]
- PC-ENG → PC-SALES, PRN1 ping 성공
- PC-SALES → 198.18.0.1 ping 성공
- CORE1 show ip route에 C(연결) 경로 4개와 S* 기본 경로`,
  build(L) {
    L.dev('router', 'EDGE', 500, 80);
    L.dev('l3switch', 'CORE1', 500, 260);
    L.dev('switch', 'FLOOR1', 320, 430);
    L.dev('server', 'PRN1', 720, 430);
    L.dev('pc', 'PC-ENG', 200, 600);
    L.dev('pc', 'PC-SALES', 440, 600);
    L.link('EDGE', 'Gi0/0', 'CORE1', 'Gi0/1');
    L.link('CORE1', 'Gi0/2', 'FLOOR1', 'Gi0/1');
    L.link('PRN1', 'Fa0', 'CORE1', 'Fa0/10');
    L.link('PC-ENG', 'Fa0', 'FLOOR1', 'Fa0/4');
    L.link('PC-SALES', 'Fa0', 'FLOOR1', 'Fa0/6');
    L.cfg('EDGE', `hostname EDGE
      interface GigabitEthernet0/0
      ip address 10.70.255.1 255.255.255.252
      no shutdown
      interface Loopback0
      ip address 198.18.0.1 255.255.255.255
      ip route 10.70.0.0 255.255.0.0 10.70.255.2`);
    L.cfg('CORE1', 'hostname CORE1');
    L.cfg('FLOOR1', 'hostname FLOOR1');
    L.host('PC-ENG', { ip: '10.70.110.20/24', gw: '10.70.110.1' });
    L.host('PC-SALES', { ip: '10.70.120.20/24', gw: '10.70.120.1' });
    L.host('PRN1', { ip: '10.70.130.50/24', gw: '10.70.130.1' });
  },
  checks: [
    { id: 'routing', title: 'CORE1 ip routing', points: 1, type: 'config', device: 'CORE1', match: '^ip routing$' },
    { id: 'vlan-floor', title: 'FLOOR1 VLAN 120 SALES, Fa0/6', points: 1, type: 'vlan', device: 'FLOOR1', vlan: 120, name: 'SALES', ports: ['Fa0/6'] },
    { id: 'vlan-core', title: 'CORE1 VLAN 130 PRINT, Fa0/10', points: 1, type: 'vlan', device: 'CORE1', vlan: 130, name: 'PRINT', ports: ['Fa0/10'] },
    { id: 'trunk', title: 'CORE1 Gi0/2 트렁크', points: 2, type: 'trunk', device: 'CORE1', port: 'Gi0/2' },
    { id: 'svi', title: 'CORE1 Vlan110 SVI up', points: 2, type: 'show', device: 'CORE1', command: 'show ip interface brief', match: '^Vlan110\\s+10\\.70\\.110\\.1\\s+YES manual up\\s+up' },
    { id: 'routed', title: 'CORE1 Gi0/1 라우티드 포트', points: 2, type: 'config', device: 'CORE1', match: '^interface GigabitEthernet0/1\\n(?: .*\\n)*? no switchport\\n(?: .*\\n)*? ip address 10\\.70\\.255\\.2 255\\.255\\.255\\.252\\n' },
    { id: 'c-uplink', title: 'CORE1 연결 경로 10.70.255.0/30', points: 1, type: 'route', device: 'CORE1', prefix: '10.70.255.0/30', code: 'C' },
    { id: 'c-print', title: 'CORE1 연결 경로 10.70.130.0/24', points: 1, type: 'route', device: 'CORE1', prefix: '10.70.130.0/24', code: 'C' },
    { id: 'default', title: 'CORE1 기본 경로', points: 2, type: 'route', device: 'CORE1', prefix: '0.0.0.0/0', code: 'S' },
    { id: 'p-inter', title: 'PC-ENG → PC-SALES', points: 3, type: 'ping', from: 'PC-ENG', to: '10.70.120.20' },
    { id: 'p-prn', title: 'PC-ENG → PRN1', points: 2, type: 'ping', from: 'PC-ENG', to: '10.70.130.50' },
    { id: 'p-out', title: 'PC-SALES → 198.18.0.1', points: 3, type: 'ping', from: 'PC-SALES', to: '198.18.0.1' },
    { id: 'p-out2', title: 'PRN1 → 198.18.0.1', points: 1, type: 'ping', from: 'PRN1', to: '198.18.0.1' },
  ],
  solution: {
    config: {
      CORE1: `ip routing
        vlan 110
        name ENG
        vlan 120
        name SALES
        vlan 130
        name PRINT
        interface fa0/10
        switchport mode access
        switchport access vlan 130
        interface g0/2
        switchport trunk encapsulation dot1q
        switchport mode trunk
        interface g0/1
        no switchport
        ip address 10.70.255.2 255.255.255.252
        no shutdown
        interface vlan 110
        ip address 10.70.110.1 255.255.255.0
        no shutdown
        interface vlan 120
        ip address 10.70.120.1 255.255.255.0
        no shutdown
        interface vlan 130
        ip address 10.70.130.1 255.255.255.0
        no shutdown
        exit
        ip route 0.0.0.0 0.0.0.0 10.70.255.1`,
      FLOOR1: `vlan 110
        name ENG
        vlan 120
        name SALES
        vlan 130
        name PRINT
        interface fa0/4
        switchport mode access
        switchport access vlan 110
        interface fa0/6
        switchport mode access
        switchport access vlan 120
        interface g0/1
        switchport mode trunk`,
    },
  },
};
