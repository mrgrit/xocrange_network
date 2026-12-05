// CCNA 6: LACP·PAgP 이더채널과 이더채널 위의 트렁크
export default {
  id: 'ccna-06-etherchannel',
  title: 'CCNA 06 — LACP·PAgP 이더채널',
  track: 'CCNA',
  level: 2,
  minutes: 40,
  topics: ['EtherChannel', 'LACP active/passive', 'PAgP desirable/auto', 'Port-channel 트렁크', 'show etherchannel summary'],
  task: `[상황] "한결고등학교" 본관 스위치 HUB와 도서관(LIB-SW), 체육관(GYM-SW) 스위치는 건물마다 케이블 두 가닥으로 연결되어 있다. 지금은 STP가 한 가닥씩 막고 있어 대역폭이 절반만 쓰인다. 두 가닥을 이더채널로 묶어 하나의 논리 링크로 쓰게 하고, 그 위로 교사·학생 VLAN을 트렁크로 넘긴다. VLAN과 PC 포트는 이미 구성되어 있다.

[연결]
| 묶음 | 포트 | 프로토콜과 모드 |
|---|---|---|
| Port-channel 1 | HUB Fa0/21-22 ↔ LIB-SW Fa0/21-22 | LACP. HUB active, LIB-SW passive |
| Port-channel 2 | HUB Fa0/23-24 ↔ GYM-SW Fa0/23-24 | PAgP. HUB desirable, GYM-SW auto |

[VLAN과 주소]
| VLAN | 이름 | 서브넷 | PC |
|---|---|---|---|
| 15 | TEACHER | 10.15.0.0/24 | LIB-T 10.15.0.11, GYM-T 10.15.0.12 |
| 25 | STUDENT | 10.25.0.0/24 | LIB-S 10.25.0.11, GYM-S 10.25.0.12 |

[과제]
1. HUB–LIB-SW 두 링크를 LACP 채널 그룹 1로 묶는다. 모드는 위 표대로 정한다.
2. HUB–GYM-SW 두 링크를 PAgP 채널 그룹 2로 묶는다. 모드는 위 표대로 정한다.
3. 네 스위치 쪽 Port-channel 인터페이스(HUB의 Po1·Po2, LIB-SW Po1, GYM-SW Po2)를 802.1Q 트렁크로 고정하고 VLAN 15, 25만 허용한다.
   멤버 포트를 따로 설정하지 말고 Port-channel 인터페이스에서 설정한다.
4. 두 채널 모두 멤버 두 개가 (P) 상태로 묶였는지 확인한다.

[확인]
- HUB에서 show etherchannel summary: Po1(SU) LACP, Po2(SU) PAgP, 멤버 (P)
- show interfaces trunk 에 Po1, Po2 가 trunking
- LIB-T ↔ GYM-T, LIB-S ↔ GYM-S ping 성공`,
  build(L) {
    L.dev('switch', 'HUB', 500, 140);
    L.dev('switch', 'LIB-SW', 260, 360);
    L.dev('switch', 'GYM-SW', 740, 360);
    L.dev('pc', 'LIB-T', 150, 580);
    L.dev('pc', 'LIB-S', 370, 580);
    L.dev('pc', 'GYM-T', 630, 580);
    L.dev('pc', 'GYM-S', 850, 580);
    L.link('HUB', 'Fa0/21', 'LIB-SW', 'Fa0/21');
    L.link('HUB', 'Fa0/22', 'LIB-SW', 'Fa0/22');
    L.link('HUB', 'Fa0/23', 'GYM-SW', 'Fa0/23');
    L.link('HUB', 'Fa0/24', 'GYM-SW', 'Fa0/24');
    L.link('LIB-T', 'Fa0', 'LIB-SW', 'Fa0/1');
    L.link('LIB-S', 'Fa0', 'LIB-SW', 'Fa0/2');
    L.link('GYM-T', 'Fa0', 'GYM-SW', 'Fa0/1');
    L.link('GYM-S', 'Fa0', 'GYM-SW', 'Fa0/2');
    const vlans = `vlan 15
      name TEACHER
      vlan 25
      name STUDENT`;
    const access = `interface fa0/1
      switchport mode access
      switchport access vlan 15
      interface fa0/2
      switchport mode access
      switchport access vlan 25`;
    L.cfg('HUB', `hostname HUB\n${vlans}`);
    L.cfg('LIB-SW', `hostname LIB-SW\n${vlans}\n${access}`);
    L.cfg('GYM-SW', `hostname GYM-SW\n${vlans}\n${access}`);
    L.host('LIB-T', { ip: '10.15.0.11/24' });
    L.host('LIB-S', { ip: '10.25.0.11/24' });
    L.host('GYM-T', { ip: '10.15.0.12/24' });
    L.host('GYM-S', { ip: '10.25.0.12/24' });
  },
  checks: [
    { id: 'po1-hub', title: 'HUB Po1 LACP 묶임', points: 3, type: 'show', device: 'HUB', command: 'show etherchannel summary', match: 'Po1\\(SU\\)\\s+LACP\\s+Fa0/21\\(P\\) Fa0/22\\(P\\)' },
    { id: 'po2-hub', title: 'HUB Po2 PAgP 묶임', points: 3, type: 'show', device: 'HUB', command: 'show etherchannel summary', match: 'Po2\\(SU\\)\\s+PAgP\\s+Fa0/23\\(P\\) Fa0/24\\(P\\)' },
    { id: 'po1-lib', title: 'LIB-SW Po1 LACP 묶임', points: 1, type: 'show', device: 'LIB-SW', command: 'show etherchannel summary', match: 'Po1\\(SU\\)\\s+LACP\\s+Fa0/21\\(P\\) Fa0/22\\(P\\)' },
    { id: 'po2-gym', title: 'GYM-SW Po2 PAgP 묶임', points: 1, type: 'show', device: 'GYM-SW', command: 'show etherchannel summary', match: 'Po2\\(SU\\)\\s+PAgP\\s+Fa0/23\\(P\\) Fa0/24\\(P\\)' },
    { id: 'mode-lacp', title: 'HUB active / LIB-SW passive', points: 1, type: 'config', device: 'LIB-SW', match: 'interface FastEthernet0/21\\n(?: .*\\n)*? channel-group 1 mode passive\\n' },
    { id: 'mode-pagp', title: 'HUB desirable / GYM-SW auto', points: 1, type: 'config', device: 'GYM-SW', match: 'interface FastEthernet0/24\\n(?: .*\\n)*? channel-group 2 mode auto\\n' },
    { id: 'trunk-po1', title: 'HUB Po1 트렁크', points: 2, type: 'trunk', device: 'HUB', port: 'Fa0/21' },
    { id: 'trunk-po2', title: 'GYM-SW Po2 트렁크', points: 2, type: 'trunk', device: 'GYM-SW', port: 'Fa0/23' },
    { id: 'allowed', title: 'HUB Po2 허용 VLAN 15,25', points: 1, type: 'show', device: 'HUB', command: 'show interfaces trunk', match: 'Vlans allowed on trunk\\n(?:.*\\n)*?Po2\\s+15,25\\s*\\n' },
    { id: 'p-t', title: 'LIB-T → GYM-T', points: 3, type: 'ping', from: 'LIB-T', to: '10.15.0.12' },
    { id: 'p-s', title: 'LIB-S → GYM-S', points: 3, type: 'ping', from: 'LIB-S', to: '10.25.0.12' },
    { id: 'p-x', title: 'LIB-T → GYM-S 차단(다른 VLAN)', points: 1, type: 'ping', from: 'LIB-T', to: '10.25.0.12', expect: false },
  ],
  solution: {
    config: {
      HUB: `interface range fa0/21 - 22
        channel-group 1 mode active
        interface range fa0/23 - 24
        channel-group 2 mode desirable
        interface port-channel 1
        switchport mode trunk
        switchport trunk allowed vlan 15,25
        interface port-channel 2
        switchport mode trunk
        switchport trunk allowed vlan 15,25`,
      'LIB-SW': `interface range fa0/21 - 22
        channel-group 1 mode passive
        interface port-channel 1
        switchport mode trunk
        switchport trunk allowed vlan 15,25`,
      'GYM-SW': `interface range fa0/23 - 24
        channel-group 2 mode auto
        interface port-channel 2
        switchport mode trunk
        switchport trunk allowed vlan 15,25`,
    },
  },
};
