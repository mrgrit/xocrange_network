// CCNA 30: STP·EtherChannel·트렁크 장애 처리 (증상만 주어짐)
const VLANS = `vlan 10
      name ENG
      vlan 20
      name SALES
      vlan 99
      name MGMT`;

export default {
  id: 'ccna-30-ts-stp-etherchannel',
  title: 'CCNA 30 — STP·EtherChannel 장애 처리',
  track: 'CCNA',
  level: 3,
  minutes: 50,
  topics: ['장애 처리', 'STP 루트 브리지', 'spanning-tree priority', 'LACP·PAgP 모드 불일치', 'DTP 협상', '허용 VLAN', 'show spanning-tree', 'show etherchannel summary'],
  task: `[상황] 설계사무소 "다온건축"의 스위치망을 협력 업체가 다시 구성했다. 아래 설계와 다른 곳이 여러 군데 있고, 직원들이 증상을 신고했다. 원인을 찾아 설계대로 고친다. PC 주소와 VLAN 데이터베이스(10 ENG, 20 SALES, 99 MGMT, 네 스위치 모두 있음)는 올바르다.

[설계]
| 링크 | 설계 |
|---|---|
| DS1 Fa0/23·Fa0/24 ↔ DS2 Fa0/23·Fa0/24 | EtherChannel Po1, LACP, 802.1Q 트렁크 |
| AS1 Gi0/1 ↔ DS1 Gi0/1 | 802.1Q 트렁크(switchport mode trunk) |
| AS1 Gi0/2 ↔ DS2 Gi0/1 | 802.1Q 트렁크(switchport mode trunk) |
| AS2 Gi0/1 ↔ DS1 Gi0/2 | 802.1Q 트렁크(switchport mode trunk) |
| AS2 Gi0/2 ↔ DS2 Gi0/2 | 802.1Q 트렁크(switchport mode trunk) |
- 모든 트렁크(Po1 포함)의 허용 VLAN 은 10,20,99, native VLAN 은 기본값(1).
- STP 모드 rapid-pvst. VLAN 10·20·99 의 루트 브리지는 DS1(우선순위 24576), 예비 루트는 DS2(28672). AS1·AS2 는 우선순위를 바꾸지 않는다(기본값 32768).

| 장치 | 포트 | VLAN | 주소 |
|---|---|---|---|
| PC-E1 | AS1 Fa0/1 | 10 | 10.30.10.11/24 |
| PC-S1 | AS1 Fa0/2 | 20 | 10.30.20.11/24 |
| PC-E2 | AS2 Fa0/1 | 10 | 10.30.10.12/24 |
| PC-S2 | AS2 Fa0/2 | 20 | 10.30.20.12/24 |
| DS1·DS2·AS1·AS2 | Vlan99 | 99 | 10.30.99.1 / .2 / .11 / .12 (/24) |

[신고된 증상]
1. PC-S2 는 다른 어떤 PC 와도 통신되지 않는다. 같은 스위치(AS2)의 PC-E2 는 PC-E1 과 정상 통신한다.
2. 망 관리자가 show spanning-tree vlan 10 을 보니 DS1 의 루트 포트가 Gi0/1(AS1 쪽)이었고, DS2 에서는 DS1 과 직접 연결된 포트가 차단(BLK)되어 DS2 의 트래픽이 AS2 를 거쳐 DS1 으로 가고 있었다.
3. DS1 과 DS2 사이 두 링크가 하나의 논리 링크로 동작하지 않는다. show etherchannel summary 에서 Po1 이 사용 중(U) 상태가 아니다.
4. 점검 중 AS1 의 Gi0/1 을 잠시 내려 보았더니 AS1 의 PC 가 모두 끊겼다(지금은 다시 올려 두었다). AS1 의 다른 업링크가 예비 경로 역할을 하지 못하고 있다.

[과제]
- 원인을 모두 찾아 설계대로 고친다. 증상 하나에 원인이 둘 이상일 수 있다.
- PC 주소, VLAN 번호, STP 우선순위 설계값을 바꿔서 우회하지 않는다.
- 고친 내용(장비, 원인, 조치 명령)을 정리해 둔다.

[확인]
- 모든 PC 가 같은 VLAN 의 PC 와 통신되고, 네 스위치의 관리 주소끼리 ping 된다.
- show spanning-tree vlan 10, 20 에서 DS1 이 루트이고 AS1 의 루트 포트가 Gi0/1 이다.
- show etherchannel summary 에서 Po1(SU), 두 멤버가 (P).
- show interfaces trunk 에서 다섯 트렁크 모두 trunking, 허용 VLAN 10,20,99.`,
  build(L) {
    L.dev('switch', 'DS1', 300, 120);
    L.dev('switch', 'DS2', 700, 120);
    L.dev('switch', 'AS1', 300, 380);
    L.dev('switch', 'AS2', 700, 380);
    L.dev('pc', 'PC-E1', 200, 580);
    L.dev('pc', 'PC-S1', 400, 580);
    L.dev('pc', 'PC-E2', 600, 580);
    L.dev('pc', 'PC-S2', 800, 580);
    L.link('DS1', 'Fa0/23', 'DS2', 'Fa0/23');
    L.link('DS1', 'Fa0/24', 'DS2', 'Fa0/24');
    L.link('AS1', 'Gi0/1', 'DS1', 'Gi0/1');
    L.link('AS1', 'Gi0/2', 'DS2', 'Gi0/1');
    L.link('AS2', 'Gi0/1', 'DS1', 'Gi0/2');
    L.link('AS2', 'Gi0/2', 'DS2', 'Gi0/2');
    L.link('PC-E1', 'Fa0', 'AS1', 'Fa0/1');
    L.link('PC-S1', 'Fa0', 'AS1', 'Fa0/2');
    L.link('PC-E2', 'Fa0', 'AS2', 'Fa0/1');
    L.link('PC-S2', 'Fa0', 'AS2', 'Fa0/2');
    const mgmt = (a) => `interface vlan 99
      ip address 10.30.99.${a} 255.255.255.0
      no shutdown`;
    const access = `interface fa0/1
      switchport mode access
      switchport access vlan 10
      interface fa0/2
      switchport mode access
      switchport access vlan 20`;
    L.cfg('DS1', `hostname DS1
      ${VLANS}
      spanning-tree mode rapid-pvst
      spanning-tree vlan 10,20,99 priority 24576
      interface range fa0/23 - 24
      switchport mode trunk
      switchport trunk allowed vlan 10,20,99
      channel-group 1 mode active
      interface port-channel 1
      switchport mode trunk
      switchport trunk allowed vlan 10,20,99
      interface range g0/1 - 2
      switchport mode trunk
      switchport trunk allowed vlan 10,20,99
      ${mgmt(1)}`);
    // 장애: Po1 멤버를 PAgP(desirable)로 묶음 — DS1 은 LACP
    // 장애: AS1 쪽 포트가 dynamic auto
    L.cfg('DS2', `hostname DS2
      ${VLANS}
      spanning-tree mode rapid-pvst
      spanning-tree vlan 10,20,99 priority 28672
      interface range fa0/23 - 24
      switchport mode trunk
      switchport trunk allowed vlan 10,20,99
      channel-group 1 mode desirable
      interface port-channel 1
      switchport mode trunk
      switchport trunk allowed vlan 10,20,99
      interface g0/1
      switchport mode dynamic auto
      switchport trunk allowed vlan 10,20,99
      interface g0/2
      switchport mode trunk
      switchport trunk allowed vlan 10,20,99
      ${mgmt(2)}`);
    // 장애: AS1 이 우선순위 4096 으로 루트가 됨
    // 장애: DS2 쪽 업링크가 dynamic auto (양쪽 auto 라 트렁크가 안 됨)
    L.cfg('AS1', `hostname AS1
      ${VLANS}
      spanning-tree mode rapid-pvst
      spanning-tree vlan 10,20,99 priority 4096
      interface g0/1
      switchport mode trunk
      switchport trunk allowed vlan 10,20,99
      interface g0/2
      switchport mode dynamic auto
      switchport trunk allowed vlan 10,20,99
      ${access}
      ${mgmt(11)}`);
    // 장애: 두 업링크 허용 VLAN 에서 20 이 빠짐
    L.cfg('AS2', `hostname AS2
      ${VLANS}
      spanning-tree mode rapid-pvst
      interface range g0/1 - 2
      switchport mode trunk
      switchport trunk allowed vlan 10,99
      ${access}
      ${mgmt(12)}`);
    L.host('PC-E1', { ip: '10.30.10.11/24' });
    L.host('PC-S1', { ip: '10.30.20.11/24' });
    L.host('PC-E2', { ip: '10.30.10.12/24' });
    L.host('PC-S2', { ip: '10.30.20.12/24' });
  },
  checks: [
    { id: 'root-10', title: 'VLAN 10 루트 = DS1', points: 2, type: 'stpRoot', device: 'DS1', vlan: 10 },
    { id: 'root-20', title: 'VLAN 20 루트 = DS1', points: 1, type: 'stpRoot', device: 'DS1', vlan: 20 },
    { id: 'root-99', title: 'VLAN 99 루트 = DS1', points: 1, type: 'stpRoot', device: 'DS1', vlan: 99 },
    { id: 'as1-prio', title: 'AS1 우선순위 기본값(설계값 유지)', points: 1, type: 'show', device: 'AS1', command: 'show spanning-tree vlan 10', match: 'Bridge ID\\s+Priority\\s+32778' },
    { id: 'ds1-prio', title: 'DS1 우선순위 24576 유지', points: 1, type: 'show', device: 'DS1', command: 'show spanning-tree vlan 10', match: 'Bridge ID\\s+Priority\\s+24586' },
    { id: 'as1-rootport', title: 'AS1 VLAN 10 루트 포트 Gi0/1', points: 1, type: 'show', device: 'AS1', command: 'show spanning-tree vlan 10', match: '^Gi0/1\\s+Root FWD' },
    { id: 'po1', title: 'DS1 Po1(SU) LACP, 멤버 2개 (P)', points: 3, type: 'show', device: 'DS1', command: 'show etherchannel summary', match: 'Po1\\(SU\\)\\s+LACP\\s+Fa0/23\\(P\\)\\s+Fa0/24\\(P\\)' },
    { id: 'po1-ds2', title: 'DS2 Po1(SU) LACP', points: 1, type: 'show', device: 'DS2', command: 'show etherchannel summary', match: 'Po1\\(SU\\)\\s+LACP\\s+Fa0/23\\(P\\)\\s+Fa0/24\\(P\\)' },
    { id: 'trunk-as1-ds2', title: 'AS1 Gi0/2 ↔ DS2 Gi0/1 트렁크', points: 2, type: 'trunk', device: 'DS2', port: 'Gi0/1' },
    { id: 'mode-as1', title: 'AS1 Gi0/2 switchport mode trunk(설계)', points: 1, type: 'config', device: 'AS1', match: '^interface GigabitEthernet0/2\\n(?: .*\\n)*? switchport mode trunk\\n' },
    { id: 'mode-ds2', title: 'DS2 Gi0/1 switchport mode trunk(설계)', points: 1, type: 'config', device: 'DS2', match: '^interface GigabitEthernet0/1\\n(?: .*\\n)*? switchport mode trunk\\n' },
    { id: 'allowed-as2', title: 'AS2 두 업링크 허용 VLAN 10,20,99', points: 2, type: 'show', device: 'AS2', command: 'show interfaces trunk', match: 'Vlans allowed on trunk\\n\\s*Gi0/1\\s+10,20,99\\s*\\n\\s*Gi0/2\\s+10,20,99\\s*\\n' },
    { id: 'p-sales', title: 'PC-S2 → PC-S1', points: 2, type: 'ping', from: 'PC-S2', to: '10.30.20.11' },
    { id: 'p-eng', title: 'PC-E1 → PC-E2', points: 1, type: 'ping', from: 'PC-E1', to: '10.30.10.12' },
    { id: 'p-mgmt', title: 'AS1 → AS2 관리 주소', points: 1, type: 'ping', from: 'AS1', to: '10.30.99.12' },
  ],
  solution: {
    config: {
      AS1: `no spanning-tree vlan 10,20,99 priority
        interface g0/2
        switchport mode trunk`,
      DS2: `interface range fa0/23 - 24
        channel-group 1 mode active
        interface g0/1
        switchport mode trunk`,
      AS2: `interface range g0/1 - 2
        switchport trunk allowed vlan 10,20,99`,
    },
  },
};
