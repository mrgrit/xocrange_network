// NA 5-3: 누리마켓 본사 분배 L3 스위치 HQ-D1의 SVI 게이트웨이
// 이어지는 랩: na-06b-root-cost, na-09a-slaac-linklocal가 이 랩의 정답 상태에서 시작한다(정답을 바꾸면 두 랩도 확인).
// 층 스위치 포트 배정(4~10장 새 랩 공통): Fa0/1-6 VLAN 10, Fa0/7-12 VLAN 20, Fa0/13-18 VLAN 30.
const VLANS = `vlan 10
      name SALES
      vlan 20
      name DEV
      vlan 30
      name ADMIN
      vlan 40
      name GUEST
      vlan 99
      name MGMT
      vlan 999
      name NATIVE`;
const PORTS = `interface range FastEthernet0/1 - 6
      switchport mode access
      switchport access vlan 10
      interface range FastEthernet0/7 - 12
      switchport mode access
      switchport access vlan 20
      interface range FastEthernet0/13 - 18
      switchport mode access
      switchport access vlan 30`;
// [층, 스위치, PC 접미사, x]
const FLOORS = [[1, 'HQ-A1', 260], [2, 'HQ-A2', 700]];
const PCS = [[10, 'Fa0/1'], [20, 'Fa0/7'], [30, 'Fa0/13']];
const TRUNK = (port) => `^${port}\\s+\\S+\\s+802\\.1q\\s+trunking\\s+999$`;
const SVI = (v) => `^Vlan${v}\\s+10\\.20\\.${v}\\.1\\s+YES\\s+\\S+\\s+up\\s+up`;

export default {
  id: 'na-05c-hq-svi',
  title: 'NA 5-3 — 누리마켓 본사 게이트웨이를 SVI로',
  track: 'NA 기초·스위칭',
  level: 2,
  minutes: 35,
  topics: ['L3 스위치', 'SVI', 'ip routing', '트렁크 캡슐화', 'native VLAN', '허용 VLAN 목록', '관리 SVI', 'ip default-gateway'],
  task: `[상황] 누리마켓 본사에 분배 스위치 HQ-D1(L3 스위치)이 도착했다. 4장의 층 사이 임시 직결을 걷고, 층 스위치 HQ-A1·HQ-A2를 HQ-D1에 트렁크로 이었다. 이제 HQ-D1이 부서 VLAN 사이를 라우팅하고, 층 스위치에도 관리 주소로 접속할 수 있게 한다.
HQ-A1·HQ-A2에는 VLAN과 PC 포트 배정이 되어 있고 업링크(Gi0/1)는 기본값이다. HQ-D1에는 호스트 이름만 있다. PC에는 주소만 있고 기본 게이트웨이가 없다. 손님 무선 VLAN 40은 8장에서 AP를 붙이지만 게이트웨이는 지금 만든다.

[연결]
| 링크 | 비고 |
|---|---|
| HQ-D1 Gi0/1 ↔ HQ-A1 Gi0/1 | 1층 업링크 |
| HQ-D1 Gi0/2 ↔ HQ-A2 Gi0/1 | 2층 업링크 |

[VLAN과 주소]
| VLAN | 이름 | 서브넷 | 게이트웨이(HQ-D1) |
|---|---|---|---|
| 10 | SALES | 10.20.10.0/24 | 10.20.10.1 |
| 20 | DEV | 10.20.20.0/24 | 10.20.20.1 |
| 30 | ADMIN | 10.20.30.0/24 | 10.20.30.1 |
| 40 | GUEST | 10.20.40.0/24 | 10.20.40.1 |
| 99 | MGMT | 10.20.99.0/24 | 10.20.99.1 |
| 999 | NATIVE | 사용자 없음, native 전용 | 없음 |

| 장비 | 포트 | 주소 |
|---|---|---|
| HQ-A1 | Vlan99 | 10.20.99.11/24 |
| HQ-A2 | Vlan99 | 10.20.99.12/24 |
| PC10-1, PC20-1, PC30-1 | HQ-A1 Fa0/1, Fa0/7, Fa0/13 | 10.20.10.21, 10.20.20.21, 10.20.30.21 (/24) |
| PC10-2, PC20-2, PC30-2 | HQ-A2 Fa0/1, Fa0/7, Fa0/13 | 10.20.10.22, 10.20.20.22, 10.20.30.22 (/24) |

[과제]
1. HQ-D1에 위 표의 VLAN 여섯 개를 이름과 함께 만든다.
2. HQ-D1의 두 다운링크와 층 스위치의 업링크를 트렁크로 만든다. 4장의 기준(trunk 고정, 협상 끔, native VLAN 999, 허용 VLAN 10, 20, 30, 40, 99)을 그대로 따른다. L3 스위치 포트는 트렁크 캡슐화를 먼저 정해야 trunk 모드를 받아들인다.
3. HQ-D1이 VLAN 사이 패킷을 라우팅하게 하고, VLAN 10, 20, 30, 40, 99에 게이트웨이 주소를 가진 SVI를 만든다.
4. 층 스위치에 관리 주소를 넣고, 다른 VLAN에서도 접속할 수 있게 기본 게이트웨이를 10.20.99.1로 정한다.
5. 모든 PC에 자기 VLAN의 게이트웨이를 넣는다.

[확인]
- HQ-D1: show ip interface brief, show interfaces trunk, show ip route
- 층과 VLAN을 가로지르는 ping(PC10-1 → PC20-2, PC20-1 → PC30-2, PC30-1 → PC10-2)
- PC10-2 → 10.20.99.11, PC20-1 → 10.20.99.12 ping`,
  build(L) {
    L.dev('l3switch', 'HQ-D1', 480, 90);
    for (const [f, sw, x] of FLOORS) {
      L.dev('switch', sw, x, 270);
      L.link('HQ-D1', `Gi0/${f}`, sw, 'Gi0/1');
      L.cfg(sw, `hostname ${sw}
        ${VLANS}
        ${PORTS}`);
      PCS.forEach(([v, port], k) => {
        const pc = `PC${v}-${f}`;
        L.dev('pc', pc, x - 140 + k * 140, 460);
        L.link(pc, 'Fa0', sw, port);
        L.host(pc, { ip: `10.20.${v}.2${f}/24` });
      });
    }
    L.cfg('HQ-D1', 'hostname HQ-D1');
  },
  checks: [
    { id: 'vlan-d1', title: 'HQ-D1 VLAN 10 SALES', points: 1, type: 'vlan', device: 'HQ-D1', vlan: 10, name: 'SALES' },
    { id: 'vlan-d1-999', title: 'HQ-D1 VLAN 999 NATIVE', points: 1, type: 'vlan', device: 'HQ-D1', vlan: 999, name: 'NATIVE' },
    { id: 'trunk-d1', title: 'HQ-D1 Gi0/1·Gi0/2 트렁크, native 999', points: 2, type: 'show', device: 'HQ-D1', command: 'show interfaces trunk', match: `${TRUNK('Gi0/1')}\\n${TRUNK('Gi0/2').slice(1)}` },
    { id: 'allowed-d1', title: 'HQ-D1 허용 VLAN 10,20,30,40,99', points: 1, type: 'show', device: 'HQ-D1', command: 'show interfaces trunk', match: 'Vlans allowed on trunk\\nGi0/1\\s+10,20,30,40,99\\nGi0/2\\s+10,20,30,40,99$' },
    { id: 'nonego-d1', title: 'HQ-D1 다운링크 협상 끔', points: 1, type: 'show', device: 'HQ-D1', command: 'show interfaces gi0/2 switchport', match: '^Administrative Mode: trunk\\n[\\s\\S]*^Negotiation of Trunking: Off$' },
    { id: 'trunk-a1', title: 'HQ-A1 Gi0/1 트렁크, native 999', points: 1, type: 'show', device: 'HQ-A1', command: 'show interfaces trunk', match: TRUNK('Gi0/1') },
    { id: 'trunk-a2', title: 'HQ-A2 Gi0/1 트렁크, native 999', points: 1, type: 'show', device: 'HQ-A2', command: 'show interfaces trunk', match: TRUNK('Gi0/1') },
    { id: 'routing', title: 'HQ-D1 ip routing', points: 1, type: 'config', device: 'HQ-D1', match: '^ip routing$' },
    ...[10, 20, 30, 40, 99].map((v) => ({ id: `svi${v}`, title: `HQ-D1 Vlan${v} 10.20.${v}.1 up/up`, points: 1, type: 'show', device: 'HQ-D1', command: 'show ip interface brief', match: SVI(v) })),
    { id: 'mgmt-a1', title: 'HQ-A1 관리 주소와 기본 게이트웨이', points: 1, type: 'config', device: 'HQ-A1', match: '^interface Vlan99\\n ip address 10\\.20\\.99\\.11 255\\.255\\.255\\.0\\n[\\s\\S]*^ip default-gateway 10\\.20\\.99\\.1$' },
    { id: 'mgmt-a2', title: 'HQ-A2 관리 주소와 기본 게이트웨이', points: 1, type: 'config', device: 'HQ-A2', match: '^interface Vlan99\\n ip address 10\\.20\\.99\\.12 255\\.255\\.255\\.0\\n[\\s\\S]*^ip default-gateway 10\\.20\\.99\\.1$' },
    { id: 'p-10-20', title: 'PC10-1 → PC20-2 (VLAN·층 가로지름)', points: 2, type: 'ping', from: 'PC10-1', to: '10.20.20.22' },
    { id: 'p-20-30', title: 'PC20-1 → PC30-2', points: 2, type: 'ping', from: 'PC20-1', to: '10.20.30.22' },
    { id: 'p-30-10', title: 'PC30-1 → PC10-2', points: 2, type: 'ping', from: 'PC30-1', to: '10.20.10.22' },
    { id: 'p-a1', title: 'PC10-2 → HQ-A1 관리 주소', points: 1, type: 'ping', from: 'PC10-2', to: '10.20.99.11' },
    { id: 'p-a2', title: 'PC20-1 → HQ-A2 관리 주소', points: 1, type: 'ping', from: 'PC20-1', to: '10.20.99.12' },
  ],
  solution: {
    config: {
      'HQ-D1': `${VLANS}
        interface range GigabitEthernet0/1 - 2
        switchport trunk encapsulation dot1q
        switchport mode trunk
        switchport nonegotiate
        switchport trunk native vlan 999
        switchport trunk allowed vlan 10,20,30,40,99
        exit
        ip routing
        interface Vlan10
        ip address 10.20.10.1 255.255.255.0
        no shutdown
        interface Vlan20
        ip address 10.20.20.1 255.255.255.0
        no shutdown
        interface Vlan30
        ip address 10.20.30.1 255.255.255.0
        no shutdown
        interface Vlan40
        ip address 10.20.40.1 255.255.255.0
        no shutdown
        interface Vlan99
        ip address 10.20.99.1 255.255.255.0
        no shutdown`,
      'HQ-A1': `interface GigabitEthernet0/1
        switchport mode trunk
        switchport nonegotiate
        switchport trunk native vlan 999
        switchport trunk allowed vlan 10,20,30,40,99
        interface Vlan99
        ip address 10.20.99.11 255.255.255.0
        no shutdown
        exit
        ip default-gateway 10.20.99.1`,
      'HQ-A2': `interface GigabitEthernet0/1
        switchport mode trunk
        switchport nonegotiate
        switchport trunk native vlan 999
        switchport trunk allowed vlan 10,20,30,40,99
        interface Vlan99
        ip address 10.20.99.12 255.255.255.0
        no shutdown
        exit
        ip default-gateway 10.20.99.1`,
    },
    hosts: Object.fromEntries(FLOORS.flatMap(([f]) => PCS.map(([v]) => [`PC${v}-${f}`, { ip: `10.20.${v}.2${f}/24`, gw: `10.20.${v}.1` }]))),
  },
};
