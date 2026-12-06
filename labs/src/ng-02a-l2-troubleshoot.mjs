// NG 2-1: 스위치망 장애 처리 (증상만 주어짐)
export default {
  id: 'ng-02a-l2-troubleshoot',
  title: 'NG 2-1 — 스위치망 장애 처리',
  track: 'NG 장애 처리',
  level: 3,
  minutes: 50,
  topics: ['장애 처리', 'access VLAN', 'native VLAN 불일치', '트렁크 모드', 'shutdown 포트', 'VLAN 데이터베이스', 'show interfaces trunk', 'show vlan brief'],
  task: `[상황] 누리마켓 본사에서 주말에 외주 업체가 스위치 작업을 했다. 월요일 아침부터 장애 신고가 들어온다. 설계 문서는 아래와 같고, 게이트웨이 라우터 GW는 설계대로 정상 구성되어 있다(수정하지 말 것). PC 주소도 설계대로 들어가 있다.

[설계 문서]
| VLAN | 이름 | 서브넷 | 게이트웨이(GW 서브인터페이스) |
|---|---|---|---|
| 20 | DEV(개발) | 10.20.20.0/24 | 10.20.20.1 |
| 30 | OPS(경영지원) | 10.20.30.0/24 | 10.20.30.1 |
| 999 | NATIVE | 사용 안 함. 모든 트렁크의 native VLAN | - |

| 링크·포트 | 설계 |
|---|---|
| GW Gi0/0 ↔ TOP-SW Fa0/24 | 트렁크 (native 999) |
| TOP-SW Gi0/1 ↔ FL2-SW Gi0/1 | 트렁크 (native 999) |
| TOP-SW Gi0/2 ↔ FL3-SW Gi0/1 | 트렁크 (native 999) |
| FL2-SW Fa0/1 OPS-21 10.20.30.21 | access VLAN 30 |
| FL2-SW Fa0/2 DEV-21 10.20.20.21 | access VLAN 20 |
| FL3-SW Fa0/1 OPS-31 10.20.30.31 | access VLAN 30 |
| FL3-SW Fa0/2 DEV-31 10.20.20.31 | access VLAN 20 |
| 세 스위치 | VLAN 20 DEV, 30 OPS, 999 NATIVE 모두 존재 |

[신고된 증상]
- 2층: OPS-21, DEV-21 모두 게이트웨이 ping이 안 된다. 2층 스위치 자체는 켜져 있고 PC 링크 표시등도 켜져 있다.
- 3층: OPS-31은 링크 표시등이 켜져 있는데 게이트웨이로 ping이 안 된다. FL3-SW에서 show interfaces status를 보면 포트는 connected 다.
- 3층: DEV-31은 링크 표시등이 꺼져 있다. 케이블은 새것으로 바꿔 봤다.
- 1층 TOP-SW에서 show vlan brief를 본 직원이 "뭔가 하나 빠진 것 같다"고 했다.

[과제]
장애를 모두 찾아 설계 문서대로 고친다. 증상 하나에 원인이 둘 이상 겹쳐 있을 수 있다.
PC 주소나 GW 설정을 바꿔서 우회하지 말고, 스위치 설정을 설계에 맞춘다.
고친 내용(장비, 원인, 조치 명령)을 정리해 둔다.

[확인]
- 네 PC 모두 자기 게이트웨이로 ping 성공
- 다른 층·다른 VLAN 사이(예: DEV-21 → OPS-31) ping 성공
- show interfaces trunk에서 모든 트렁크의 native VLAN이 999`,
  build(L) {
    L.dev('router', 'GW', 500, 70);
    L.dev('switch', 'TOP-SW', 500, 220);
    L.dev('switch', 'FL2-SW', 280, 400);
    L.dev('switch', 'FL3-SW', 720, 400);
    L.dev('pc', 'OPS-21', 170, 600);
    L.dev('pc', 'DEV-21', 390, 600);
    L.dev('pc', 'OPS-31', 610, 600);
    L.dev('pc', 'DEV-31', 830, 600);
    L.link('GW', 'Gi0/0', 'TOP-SW', 'Fa0/24');
    L.link('TOP-SW', 'Gi0/1', 'FL2-SW', 'Gi0/1');
    L.link('TOP-SW', 'Gi0/2', 'FL3-SW', 'Gi0/1');
    L.link('OPS-21', 'Fa0', 'FL2-SW', 'Fa0/1');
    L.link('DEV-21', 'Fa0', 'FL2-SW', 'Fa0/2');
    L.link('OPS-31', 'Fa0', 'FL3-SW', 'Fa0/1');
    L.link('DEV-31', 'Fa0', 'FL3-SW', 'Fa0/2');
    L.cfg('GW', `hostname GW
      interface GigabitEthernet0/0
      no shutdown
      interface GigabitEthernet0/0.30
      encapsulation dot1Q 30
      ip address 10.20.30.1 255.255.255.0
      interface GigabitEthernet0/0.20
      encapsulation dot1Q 20
      ip address 10.20.20.1 255.255.255.0`);
    // 장애 1: VLAN 20이 TOP-SW에 없음
    // 장애 2: TOP-SW Gi0/1이 access 모드로 남음
    L.cfg('TOP-SW', `hostname TOP-SW
      vlan 30
      name OPS
      vlan 999
      name NATIVE
      interface fa0/24
      switchport mode trunk
      switchport trunk native vlan 999
      interface g0/1
      switchport mode access
      interface g0/2
      switchport mode trunk
      switchport trunk native vlan 999`);
    // 장애 3: DEV-21 포트가 VLAN 30에 들어감
    L.cfg('FL2-SW', `hostname FL2-SW
      vlan 30
      name OPS
      vlan 20
      name DEV
      vlan 999
      name NATIVE
      interface fa0/1
      switchport mode access
      switchport access vlan 30
      interface fa0/2
      switchport mode access
      switchport access vlan 30
      interface g0/1
      switchport mode trunk
      switchport trunk native vlan 999`);
    // 장애 4: 트렁크 native VLAN이 30으로 잘못 들어감(TOP-SW 쪽은 999)
    // 장애 5: DEV-31 포트 shutdown
    L.cfg('FL3-SW', `hostname FL3-SW
      vlan 30
      name OPS
      vlan 20
      name DEV
      vlan 999
      name NATIVE
      interface fa0/1
      switchport mode access
      switchport access vlan 30
      interface fa0/2
      switchport mode access
      switchport access vlan 20
      shutdown
      interface g0/1
      switchport mode trunk
      switchport trunk native vlan 30`);
    L.host('OPS-21', { ip: '10.20.30.21/24', gw: '10.20.30.1' });
    L.host('DEV-21', { ip: '10.20.20.21/24', gw: '10.20.20.1' });
    L.host('OPS-31', { ip: '10.20.30.31/24', gw: '10.20.30.1' });
    L.host('DEV-31', { ip: '10.20.20.31/24', gw: '10.20.20.1' });
  },
  checks: [
    { id: 'p-ops21', title: 'OPS-21 → 게이트웨이', points: 2, type: 'ping', from: 'OPS-21', to: '10.20.30.1' },
    { id: 'p-dev21', title: 'DEV-21 → 게이트웨이', points: 2, type: 'ping', from: 'DEV-21', to: '10.20.20.1' },
    { id: 'p-ops31', title: 'OPS-31 → 게이트웨이', points: 2, type: 'ping', from: 'OPS-31', to: '10.20.30.1' },
    { id: 'p-dev31', title: 'DEV-31 → 게이트웨이', points: 2, type: 'ping', from: 'DEV-31', to: '10.20.20.1' },
    { id: 'p-cross', title: 'DEV-21 → OPS-31 (층·VLAN 간)', points: 2, type: 'ping', from: 'DEV-21', to: '10.20.30.31' },
    { id: 'p-cross2', title: 'OPS-21 → DEV-31 (층·VLAN 간)', points: 2, type: 'ping', from: 'OPS-21', to: '10.20.20.31' },
    { id: 'trunk-top', title: 'TOP-SW Gi0/1 트렁크', points: 2, type: 'trunk', device: 'TOP-SW', port: 'Gi0/1' },
    { id: 'native-top', title: 'TOP-SW 트렁크 native 999 유지', points: 1, type: 'show', device: 'TOP-SW', command: 'show interfaces trunk', match: '^Gi0/1\\s+on\\s+802\\.1q\\s+trunking\\s+999\\n[\\s\\S]*^Gi0/2\\s+on\\s+802\\.1q\\s+trunking\\s+999\\n' },
    { id: 'native-fl3', title: 'FL3-SW 트렁크 native 999', points: 2, type: 'show', device: 'FL3-SW', command: 'show interfaces trunk', match: '^Gi0/1\\s+on\\s+802\\.1q\\s+trunking\\s+999\\n' },
    { id: 'vlan-top', title: 'TOP-SW VLAN 20 DEV', points: 1, type: 'vlan', device: 'TOP-SW', vlan: 20, name: 'DEV' },
    { id: 'vlan-fl2', title: 'FL2-SW Fa0/2 → VLAN 20', points: 1, type: 'vlan', device: 'FL2-SW', vlan: 20, ports: ['Fa0/2'] },
    { id: 'up-fl3', title: 'FL3-SW Fa0/2 up', points: 1, type: 'iface', device: 'FL3-SW', port: 'FastEthernet0/2', status: 'up' },
    { id: 'host-ip', title: 'PC 주소는 설계 그대로', points: 1, type: 'hostIp', device: 'DEV-21', subnet: '10.20.20.0/24' },
  ],
  solution: {
    config: {
      'TOP-SW': `vlan 20
        name DEV
        interface g0/1
        switchport mode trunk
        switchport trunk native vlan 999`,
      'FL2-SW': `interface fa0/2
        switchport access vlan 20`,
      'FL3-SW': `interface fa0/2
        no shutdown
        interface g0/1
        switchport trunk native vlan 999`,
    },
  },
};
