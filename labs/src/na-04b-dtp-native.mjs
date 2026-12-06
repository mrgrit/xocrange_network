// NA 4-2: DTP 협상(dynamic auto끼리는 트렁크가 안 됨)과 native VLAN 불일치 고치기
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

export default {
  id: 'na-04b-dtp-native',
  title: 'NA 4-2 — DTP 협상과 native VLAN 불일치 고치기',
  track: 'NA 기초·스위칭',
  level: 2,
  minutes: 30,
  topics: ['DTP', 'dynamic auto/desirable', 'switchport nonegotiate', 'native VLAN', '허용 VLAN 목록', 'show interfaces switchport', 'show interfaces trunk', '관리 SVI'],
  task: `[상황] 누리마켓 본사 2층 공사가 끝났지만 분배 스위치가 아직 오지 않아, 1층 HQ-A1과 2층 HQ-A2를 Gi0/1끼리 임시로 직접 이었다. 티켓이 들어왔다.
"같은 영업팀인데 1층과 2층 PC끼리 통신이 안 됩니다. 개발팀도 마찬가지입니다."
두 스위치의 VLAN과 PC 포트 배정은 끝나 있다. 설치 업체는 연결 포트를 따로 설정하지 않았다고 했다. 원인을 찾고, 앞으로 협상에 기대지 않는 트렁크로 정리한다.

[VLAN]
| VLAN | 이름 | 서브넷 |
|---|---|---|
| 10 | SALES | 10.20.10.0/24 |
| 20 | DEV | 10.20.20.0/24 |
| 30 | ADMIN | 10.20.30.0/24 |
| 40 | GUEST | 10.20.40.0/24 (8장에서 무선 AP를 붙인다) |
| 99 | MGMT | 10.20.99.0/24 |
| 999 | NATIVE | 사용자 없음, 트렁크 native 전용 |

[주소]
| 장비 | 포트 | VLAN | 주소 |
|---|---|---|---|
| HQ-A1 | Vlan99 | 99 | 10.20.99.11/24 |
| HQ-A2 | Vlan99 | 99 | 10.20.99.12/24 |
| PC10-1 | HQ-A1 Fa0/1 | 10 | 10.20.10.21/24 |
| PC20-1 | HQ-A1 Fa0/7 | 20 | 10.20.20.21/24 |
| PC10-2 | HQ-A2 Fa0/1 | 10 | 10.20.10.22/24 |
| PC20-2 | HQ-A2 Fa0/7 | 20 | 10.20.20.22/24 |

[과제]
1. PC10-1 → PC10-2 ping이 실패하는 것을 확인한다.
2. 두 스위치에서 show interfaces gi0/1 switchport로 Administrative Mode와 Operational Mode를 읽고 트렁크가 되지 않은 원인을 설명한다.
3. HQ-A1 쪽만 trunk로 바꿔 보고, 아무것도 바꾸지 않은 HQ-A2 쪽 Operational Mode가 어떻게 바뀌는지 본다. 이때 show logging에 나오는 native VLAN 메시지를 읽고, 두 끝의 native VLAN이 서로 다른 이유를 찾는다.
4. 연결 링크 양 끝을 다음 기준으로 정리한다.
   - 협상하지 않는 트렁크로 고정한다(DTP 프레임을 보내지 않는다).
   - native VLAN은 999.
   - 허용 VLAN은 10, 20, 30, 40, 99만.
5. 두 스위치에 주소표의 관리 주소를 넣는다.
6. 층 사이 ping으로 재발이 없는지 확인한다. 영업과 개발은 서로 다른 VLAN이라 아직 통신되지 않는 것이 정상이다(5장에서 잇는다).

[확인]
- show interfaces gi0/1 switchport, show interfaces trunk, show logging
- PC10-1 → PC10-2, PC20-2 → PC20-1, HQ-A1 → 10.20.99.12 ping`,
  build(L) {
    L.dev('switch', 'HQ-A1', 280, 200);
    L.dev('switch', 'HQ-A2', 700, 200);
    L.dev('pc', 'PC10-1', 160, 420);
    L.dev('pc', 'PC20-1', 360, 440);
    L.dev('pc', 'PC10-2', 620, 440);
    L.dev('pc', 'PC20-2', 820, 420);
    L.link('HQ-A1', 'Gi0/1', 'HQ-A2', 'Gi0/1');
    L.link('PC10-1', 'Fa0', 'HQ-A1', 'Fa0/1');
    L.link('PC20-1', 'Fa0', 'HQ-A1', 'Fa0/7');
    L.link('PC10-2', 'Fa0', 'HQ-A2', 'Fa0/1');
    L.link('PC20-2', 'Fa0', 'HQ-A2', 'Fa0/7');
    L.cfg('HQ-A1', `hostname HQ-A1
      ${VLANS}
      ${PORTS}`);
    // 이전 작업자가 HQ-A2 쪽에만 native VLAN을 바꿔 두었다. 양 끝 모두 기본값 dynamic auto.
    L.cfg('HQ-A2', `hostname HQ-A2
      ${VLANS}
      ${PORTS}
      interface GigabitEthernet0/1
      switchport trunk native vlan 999`);
    L.host('PC10-1', { ip: '10.20.10.21/24' });
    L.host('PC20-1', { ip: '10.20.20.21/24' });
    L.host('PC10-2', { ip: '10.20.10.22/24' });
    L.host('PC20-2', { ip: '10.20.20.22/24' });
  },
  checks: [
    { id: 'trunk-a1', title: 'HQ-A1 Gi0/1 트렁크 동작', points: 1, type: 'trunk', device: 'HQ-A1', port: 'Gi0/1' },
    { id: 'trunk-a2', title: 'HQ-A2 Gi0/1 트렁크 동작', points: 1, type: 'trunk', device: 'HQ-A2', port: 'Gi0/1' },
    { id: 'nonego-a1', title: 'HQ-A1 Gi0/1: trunk 고정, 협상 끔', points: 2, type: 'show', device: 'HQ-A1', command: 'show interfaces gi0/1 switchport', match: '^Administrative Mode: trunk\\n[\\s\\S]*^Negotiation of Trunking: Off$' },
    { id: 'nonego-a2', title: 'HQ-A2 Gi0/1: trunk 고정, 협상 끔', points: 2, type: 'show', device: 'HQ-A2', command: 'show interfaces gi0/1 switchport', match: '^Administrative Mode: trunk\\n[\\s\\S]*^Negotiation of Trunking: Off$' },
    { id: 'native-a1', title: 'HQ-A1 Gi0/1 native VLAN 999', points: 1, type: 'show', device: 'HQ-A1', command: 'show interfaces trunk', match: '^Gi0/1\\s+\\S+\\s+802\\.1q\\s+trunking\\s+999$' },
    { id: 'native-a2', title: 'HQ-A2 Gi0/1 native VLAN 999', points: 1, type: 'show', device: 'HQ-A2', command: 'show interfaces trunk', match: '^Gi0/1\\s+\\S+\\s+802\\.1q\\s+trunking\\s+999$' },
    { id: 'allowed-a1', title: 'HQ-A1 허용 VLAN 10,20,30,40,99', points: 1, type: 'show', device: 'HQ-A1', command: 'show interfaces trunk', match: 'Vlans allowed on trunk\\nGi0/1\\s+10,20,30,40,99$' },
    { id: 'allowed-a2', title: 'HQ-A2 허용 VLAN 10,20,30,40,99', points: 1, type: 'show', device: 'HQ-A2', command: 'show interfaces trunk', match: 'Vlans allowed on trunk\\nGi0/1\\s+10,20,30,40,99$' },
    { id: 'mgmt-a1', title: 'HQ-A1 Vlan99 10.20.99.11 up/up', points: 1, type: 'show', device: 'HQ-A1', command: 'show ip interface brief', match: '^Vlan99\\s+10\\.20\\.99\\.11\\s+YES\\s+\\S+\\s+up\\s+up' },
    { id: 'p-10', title: 'PC10-1 → PC10-2 (VLAN 10, 층 사이)', points: 2, type: 'ping', from: 'PC10-1', to: '10.20.10.22' },
    { id: 'p-20', title: 'PC20-2 → PC20-1 (VLAN 20, 층 사이)', points: 2, type: 'ping', from: 'PC20-2', to: '10.20.20.21' },
    { id: 'p-mgmt', title: 'HQ-A1 → HQ-A2 관리 주소', points: 2, type: 'ping', from: 'HQ-A1', to: '10.20.99.12' },
    { id: 'p-split', title: 'PC10-1 → PC20-2는 실패(다른 VLAN)', points: 1, type: 'ping', from: 'PC10-1', to: '10.20.20.22', expect: false },
  ],
  solution: {
    config: {
      'HQ-A1': `interface GigabitEthernet0/1
        switchport mode trunk
        switchport nonegotiate
        switchport trunk native vlan 999
        switchport trunk allowed vlan 10,20,30,40,99
        interface Vlan99
        ip address 10.20.99.11 255.255.255.0
        no shutdown`,
      'HQ-A2': `interface GigabitEthernet0/1
        switchport mode trunk
        switchport nonegotiate
        switchport trunk allowed vlan 10,20,30,40,99
        interface Vlan99
        ip address 10.20.99.12 255.255.255.0
        no shutdown`,
    },
  },
};
