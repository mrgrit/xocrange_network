// CCNA 2: VLAN과 802.1Q 트렁크 (액세스 스위치 2대 + 분배 스위치 1대)
export default {
  id: 'ccna-02-vlan-trunk',
  title: 'CCNA 02 — VLAN과 802.1Q 트렁크',
  track: 'CCNA',
  level: 1,
  minutes: 40,
  topics: ['VLAN 생성·이름', 'access 포트', '802.1Q 트렁크', 'native VLAN', 'allowed VLAN', 'voice VLAN', '관리 SVI'],
  task: `[상황] 디자인 스튜디오 "모래섬"이 3층으로 이사했다. 분배 스위치 DS1 아래에 층 스위치 AS1(서쪽 구역), AS2(동쪽 구역)를 두고, 디자인팀과 회계팀을 VLAN으로 나눈다. PC 주소는 이미 들어가 있다. 라우터는 아직 없으므로 같은 VLAN끼리만 통신하면 된다.

[VLAN 계획] (세 스위치 모두 같은 번호·이름)
- VLAN 30 DESIGN   : 172.20.30.0/24
- VLAN 40 ACCOUNT  : 172.20.40.0/24
- VLAN 50 VOICE    : 내선 전화용
- VLAN 99 MGMT     : 172.20.99.0/24 (스위치 관리)
- VLAN 777 NATIVE_DUMMY : 트렁크 native 전용, 어떤 포트에도 할당하지 않음

[연결과 주소]
| 장비 | 포트 | 용도 | 주소 |
|---|---|---|---|
| AS1 | Gi0/1 ↔ DS1 Gi0/1 | 트렁크 | - |
| AS2 | Gi0/1 ↔ DS1 Gi0/2 | 트렁크 | - |
| AS1 | Fa0/5 | PC-W1 (DESIGN) | 172.20.30.21/24 |
| AS1 | Fa0/12 | PC-W2 (ACCOUNT) | 172.20.40.21/24 |
| AS1 | Fa0/18 | 회의실 전화 겸용 포트 | 데이터 ACCOUNT, 음성 VOICE |
| AS2 | Fa0/5 | PC-E1 (DESIGN) | 172.20.30.31/24 |
| AS2 | Fa0/12 | PC-E2 (ACCOUNT) | 172.20.40.31/24 |
| DS1 | Vlan99 | 관리 | 172.20.99.2/24 |
| AS1 | Vlan99 | 관리 | 172.20.99.11/24 |
| AS2 | Vlan99 | 관리 | 172.20.99.12/24 |

[과제]
1. 세 스위치에 위 VLAN 다섯 개를 만들고 이름을 붙인다.
2. AS1, AS2의 PC 포트를 access 모드로 바꾸고 표에 맞는 VLAN에 넣는다.
3. AS1 Fa0/18은 데이터 VLAN 40, voice VLAN 50으로 설정한다(전화기는 나중에 연결).
4. 스위치 사이 링크 네 끝을 모두 802.1Q 트렁크로 고정(switchport mode trunk)한다.
5. 모든 트렁크의 native VLAN을 777로 바꾼다. 양쪽 끝이 같아야 한다.
6. 트렁크에는 VLAN 30,40,50,99만 허용한다.
7. 세 스위치의 Vlan99 SVI에 관리 주소를 준다.

[확인]
- PC-W1 ↔ PC-E1, PC-W2 ↔ PC-E2 ping 성공
- PC-W1 → PC-E2는 실패(다른 VLAN)
- AS1에서 AS2 관리 주소(172.20.99.12)로 ping 성공
- show interfaces trunk에서 native VLAN과 허용 VLAN 확인`,
  build(L) {
    L.dev('switch', 'DS1', 500, 140);
    L.dev('switch', 'AS1', 280, 340);
    L.dev('switch', 'AS2', 720, 340);
    L.dev('pc', 'PC-W1', 160, 560);
    L.dev('pc', 'PC-W2', 380, 560);
    L.dev('pc', 'PC-E1', 620, 560);
    L.dev('pc', 'PC-E2', 840, 560);
    L.link('AS1', 'Gi0/1', 'DS1', 'Gi0/1');
    L.link('AS2', 'Gi0/1', 'DS1', 'Gi0/2');
    L.link('PC-W1', 'Fa0', 'AS1', 'Fa0/5');
    L.link('PC-W2', 'Fa0', 'AS1', 'Fa0/12');
    L.link('PC-E1', 'Fa0', 'AS2', 'Fa0/5');
    L.link('PC-E2', 'Fa0', 'AS2', 'Fa0/12');
    for (const s of ['DS1', 'AS1', 'AS2']) L.cfg(s, `hostname ${s}`);
    L.host('PC-W1', { ip: '172.20.30.21/24' });
    L.host('PC-W2', { ip: '172.20.40.21/24' });
    L.host('PC-E1', { ip: '172.20.30.31/24' });
    L.host('PC-E2', { ip: '172.20.40.31/24' });
  },
  checks: [
    { id: 'vlan-ds1', title: 'DS1 VLAN 30 DESIGN', points: 1, type: 'vlan', device: 'DS1', vlan: 30, name: 'DESIGN' },
    { id: 'vlan-native', title: 'DS1 VLAN 777 NATIVE_DUMMY', points: 1, type: 'vlan', device: 'DS1', vlan: 777, name: 'NATIVE_DUMMY' },
    { id: 'vlan-as1', title: 'AS1 Fa0/5 → VLAN 30', points: 2, type: 'vlan', device: 'AS1', vlan: 30, name: 'DESIGN', ports: ['Fa0/5'] },
    { id: 'vlan-as2', title: 'AS2 Fa0/12 → VLAN 40', points: 2, type: 'vlan', device: 'AS2', vlan: 40, name: 'ACCOUNT', ports: ['Fa0/12'] },
    { id: 'voice', title: 'AS1 Fa0/18 데이터 40 + voice 50', points: 2, type: 'config', device: 'AS1', match: 'interface FastEthernet0/18\\n(?: .*\\n)*? switchport access vlan 40\\n(?: .*\\n)*? switchport voice vlan 50\\n' },
    { id: 'trunk-ds1', title: 'DS1 Gi0/1 트렁크', points: 2, type: 'trunk', device: 'DS1', port: 'Gi0/1' },
    { id: 'trunk-as2', title: 'AS2 Gi0/1 트렁크', points: 2, type: 'trunk', device: 'AS2', port: 'Gi0/1' },
    { id: 'native', title: 'DS1 트렁크 native VLAN 777', points: 2, type: 'show', device: 'DS1', command: 'show interfaces trunk', match: 'Gi0/1\\s+on\\s+802\\.1q\\s+trunking\\s+777\\n[\\s\\S]*Gi0/2\\s+on\\s+802\\.1q\\s+trunking\\s+777\\n' },
    { id: 'allowed', title: 'AS1 트렁크 허용 VLAN 30,40,50,99', points: 2, type: 'show', device: 'AS1', command: 'show interfaces trunk', match: 'Vlans allowed on trunk\\n\\s*Gi0/1\\s+30,40,50,99\\s*\\n' },
    { id: 'ping-design', title: 'PC-W1 → PC-E1 (DESIGN)', points: 3, type: 'ping', from: 'PC-W1', to: '172.20.30.31' },
    { id: 'ping-account', title: 'PC-W2 → PC-E2 (ACCOUNT)', points: 3, type: 'ping', from: 'PC-W2', to: '172.20.40.31' },
    { id: 'isolated', title: 'PC-W1 → PC-E2 차단(다른 VLAN)', points: 1, type: 'ping', from: 'PC-W1', to: '172.20.40.31', expect: false },
    { id: 'mgmt', title: 'AS1 → AS2 관리 SVI', points: 2, type: 'ping', from: 'AS1', to: '172.20.99.12' },
  ],
  solution: {
    config: {
      DS1: `vlan 30
        name DESIGN
        vlan 40
        name ACCOUNT
        vlan 50
        name VOICE
        vlan 99
        name MGMT
        vlan 777
        name NATIVE_DUMMY
        interface range g0/1 - 2
        switchport mode trunk
        switchport trunk native vlan 777
        switchport trunk allowed vlan 30,40,50,99
        interface vlan 99
        ip address 172.20.99.2 255.255.255.0
        no shutdown`,
      AS1: `vlan 30
        name DESIGN
        vlan 40
        name ACCOUNT
        vlan 50
        name VOICE
        vlan 99
        name MGMT
        vlan 777
        name NATIVE_DUMMY
        interface fa0/5
        switchport mode access
        switchport access vlan 30
        interface fa0/12
        switchport mode access
        switchport access vlan 40
        interface fa0/18
        switchport mode access
        switchport access vlan 40
        switchport voice vlan 50
        interface g0/1
        switchport mode trunk
        switchport trunk native vlan 777
        switchport trunk allowed vlan 30,40,50,99
        interface vlan 99
        ip address 172.20.99.11 255.255.255.0
        no shutdown`,
      AS2: `vlan 30
        name DESIGN
        vlan 40
        name ACCOUNT
        vlan 50
        name VOICE
        vlan 99
        name MGMT
        vlan 777
        name NATIVE_DUMMY
        interface fa0/5
        switchport mode access
        switchport access vlan 30
        interface fa0/12
        switchport mode access
        switchport access vlan 40
        interface g0/1
        switchport mode trunk
        switchport trunk native vlan 777
        switchport trunk allowed vlan 30,40,50,99
        interface vlan 99
        ip address 172.20.99.12 255.255.255.0
        no shutdown`,
    },
  },
};
