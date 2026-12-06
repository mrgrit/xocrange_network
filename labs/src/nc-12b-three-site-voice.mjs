// NC 12-2: 누리마켓 세 사이트 내선 통화 장애(고장 진단 랩)
// 본사 HQ-V1(1xxx), 부산 BS-R1(2xxx), 대전 DJ-R1(3xxx) CUCME가 WAN 라우터 HQ-R1을 사이에 두고 OSPF 영역 0으로 연결.
// 주입한 고장(지문에는 쓰지 않음): HQ-V1의 3... dial-peer shutdown, BS-R1의 1... dial-peer 코덱 없음(기본 g729r8),
// DJ-R1의 음성 대역 10.60.50.0/24가 OSPF에 광고되지 않음(Lo0은 광고됨).
const cme = (name, s, lo, wan, wanNet, base, peers, ospfVoice) => `hostname ${name}
  interface Loopback0
  ip address ${lo} 255.255.255.255
  interface GigabitEthernet0/0
  no shutdown
  interface GigabitEthernet0/0.10
  encapsulation dot1Q 10
  ip address 10.${s}.10.1 255.255.255.0
  interface GigabitEthernet0/0.50
  encapsulation dot1Q 50
  ip address 10.${s}.50.1 255.255.255.0
  interface GigabitEthernet0/1
  ip address ${wan} 255.255.255.252
  no shutdown
  ip dhcp excluded-address 10.${s}.50.1 10.${s}.50.9
  ip dhcp pool VOICE
  network 10.${s}.50.0 255.255.255.0
  default-router 10.${s}.50.1
  option 150 ip 10.${s}.50.1
  telephony-service
  max-ephones 5
  max-dn 5
  ip source-address 10.${s}.50.1 port 2000
  auto assign 1 to 5
  create cnf-files
  ephone-dn 1
  number ${base}001
  ephone-dn 2
  number ${base}002
  router ospf 1
  router-id ${lo}
  network ${lo} 0.0.0.0 area 0
  network ${wanNet} 0.0.0.3 area 0
  network 10.${s}.10.0 0.0.0.255 area 0
  ${ospfVoice ? `network 10.${s}.50.0 0.0.0.255 area 0` : ''}
  passive-interface GigabitEthernet0/0.10
  passive-interface GigabitEthernet0/0.50
  ${peers}`;
const dp = (tag, pat, ip, codec = 'g711ulaw', shut = false) => `dial-peer voice ${tag} voip
  destination-pattern ${pat}
  session target ipv4:${ip}
  ${codec ? `codec ${codec}` : ''}
  ${shut ? 'shutdown' : ''}`;
const sw = (name) => `hostname ${name}
  vlan 10
  name SALES
  vlan 50
  name VOICE
  interface GigabitEthernet0/1
  switchport mode trunk
  interface range FastEthernet0/1 - 2
  switchport mode access
  switchport access vlan 10
  switchport voice vlan 50`;

export default {
  id: 'nc-12b-three-site-voice',
  title: 'NC 12-2 — 누리마켓 세 사이트 내선 통화 장애',
  track: 'NC 엔터프라이즈 라우팅',
  level: 3,
  minutes: 45,
  topics: ['VoIP dial-peer', 'show dial-peer voice summary', '들어오는 dial-peer', '코덱 협상', 'RTP 경로', '다중 사이트 번호 계획', '장애 기록'],
  task: `[티켓] "대전 지사 개통 후 내선 통화 점검 결과 — 본사에서 대전(3xxx)으로 걸면 '없는 번호', 본사와 부산 사이는 양쪽 다 '상대 도달 불가', 대전에서 본사·부산으로 걸 때와 부산에서 대전으로 걸 때도 '상대 도달 불가'. 각 사이트 안의 내선 통화는 정상."

[상황] 세 사이트 CUCME가 WAN 라우터 HQ-R1을 사이에 두고 OSPF 영역 0으로 연결되어 있다. 번호 계획은 본사 1xxx, 부산 2xxx, 대전 3xxx이고, 사이트 사이 호 신호는 각 CUCME의 Lo0으로 보낸다. 회사 기준 코덱은 g711ulaw다. 전화기 등록, 내선 번호, DHCP는 정상이다. HQ-R1과 스위치는 수정하지 않는다.

[주소]
| 장비 | 신호 주소(Lo0) | 음성 VLAN 50 | WAN 링크 |
|---|---|---|---|
| HQ-V1 (본사, 1xxx) | 10.0.20.10 | 10.20.50.0/24 | 10.255.0.2/30 (HQ-R1 .1) |
| BS-R1 (부산, 2xxx) | 10.0.30.1 | 10.30.50.0/24 | 10.255.0.6/30 (HQ-R1 .5) |
| DJ-R1 (대전, 3xxx) | 10.0.60.1 | 10.60.50.0/24 | 10.255.0.10/30 (HQ-R1 .9) |

전화기: 본사 Phone-H1·H2, 부산 Phone-B1·B2, 대전 Phone-D1·D2 (사이트마다 s001·s002)

[과제]
1. 통화 결과 메시지('없는 번호', '상대 도달 불가')와 상세 내용으로 고장을 종류별로 나눈다.
2. 각 CUCME의 show dial-peer voice summary로 dial-peer 상태를 확인한다.
3. 호를 받는 쪽에서 어떤 dial-peer가 들어오는 dial-peer로 잡히는지(발신 번호로 고름) 생각하고, 두 쪽 dial-peer의 코덱을 비교한다.
4. 음성 대역 사이 경로를 show ip route로 확인한다.
5. 고장을 하나씩 고치고 통화를 다시 걸어 확인한 뒤 장애 기록(증상, 확인 결과, 원인, 조치)을 작성한다.

[확인]
- show dial-peer voice summary, show dial-peer voice <태그>
- show ip route (세 CUCME)
- 전화기 창에서 사이트 사이 통화(1001↔2001, 1001↔3001, 2002↔3002)와 없는 번호 1999`,
  build(L) {
    L.dev('router', 'HQ-R1', 450, 80);
    L.dev('router', 'HQ-V1', 150, 230);
    L.dev('router', 'BS-R1', 450, 230);
    L.dev('router', 'DJ-R1', 750, 230);
    L.dev('switch', 'SW-HQ', 150, 380);
    L.dev('switch', 'SW-BS', 450, 380);
    L.dev('switch', 'SW-DJ', 750, 380);
    L.dev('phone', 'Phone-H1', 80, 540);
    L.dev('phone', 'Phone-H2', 220, 540);
    L.dev('phone', 'Phone-B1', 380, 540);
    L.dev('phone', 'Phone-B2', 520, 540);
    L.dev('phone', 'Phone-D1', 680, 540);
    L.dev('phone', 'Phone-D2', 820, 540);
    L.link('HQ-R1', 'Gi0/0', 'HQ-V1', 'Gi0/1');
    L.link('HQ-R1', 'Gi0/1', 'BS-R1', 'Gi0/1');
    L.link('HQ-R1', 'Gi0/2', 'DJ-R1', 'Gi0/1');
    L.link('HQ-V1', 'Gi0/0', 'SW-HQ', 'Gi0/1');
    L.link('BS-R1', 'Gi0/0', 'SW-BS', 'Gi0/1');
    L.link('DJ-R1', 'Gi0/0', 'SW-DJ', 'Gi0/1');
    for (const [p, s, port] of [['Phone-H1', 'SW-HQ', 'Fa0/1'], ['Phone-H2', 'SW-HQ', 'Fa0/2'], ['Phone-B1', 'SW-BS', 'Fa0/1'], ['Phone-B2', 'SW-BS', 'Fa0/2'], ['Phone-D1', 'SW-DJ', 'Fa0/1'], ['Phone-D2', 'SW-DJ', 'Fa0/2']]) L.link(p, 'Switch', s, port);
    L.cfg('HQ-R1', `hostname HQ-R1
      interface g0/0
      ip address 10.255.0.1 255.255.255.252
      no shutdown
      interface g0/1
      ip address 10.255.0.5 255.255.255.252
      no shutdown
      interface g0/2
      ip address 10.255.0.9 255.255.255.252
      no shutdown
      router ospf 1
      router-id 10.0.20.1
      network 10.255.0.0 0.0.0.15 area 0`);
    L.cfg('HQ-V1', cme('HQ-V1', 20, '10.0.20.10', '10.255.0.2', '10.255.0.0', 1, dp(20, '2...', '10.0.30.1') + '\n' + dp(30, '3...', '10.0.60.1', 'g711ulaw', true), true));
    L.cfg('BS-R1', cme('BS-R1', 30, '10.0.30.1', '10.255.0.6', '10.255.0.4', 2, dp(10, '1...', '10.0.20.10', null) + '\n' + dp(30, '3...', '10.0.60.1'), true));
    L.cfg('DJ-R1', cme('DJ-R1', 60, '10.0.60.1', '10.255.0.10', '10.255.0.8', 3, dp(10, '1...', '10.0.20.10') + '\n' + dp(20, '2...', '10.0.30.1'), false));
    for (const s of ['SW-HQ', 'SW-BS', 'SW-DJ']) L.cfg(s, sw(s));
  },
  checks: [
    { id: 'reg-h', title: '본사 전화기 등록(HQ-V1, 1001/1002)', points: 1, type: 'phone', device: 'Phone-H1', cme: 'HQ-V1', number: ['1001', '1002'] },
    { id: 'reg-b', title: '부산 전화기 등록(BS-R1, 2001/2002)', points: 1, type: 'phone', device: 'Phone-B2', cme: 'BS-R1', number: ['2001', '2002'] },
    { id: 'reg-d', title: '대전 전화기 등록(DJ-R1, 3001/3002)', points: 1, type: 'phone', device: 'Phone-D2', cme: 'DJ-R1', number: ['3001', '3002'] },
    { id: 'dp-up', title: 'HQ-V1의 3... dial-peer가 동작 중(up)', points: 1, type: 'show', device: 'HQ-V1', command: 'show dial-peer voice summary', match: String.raw`^30\s+voip\s+up\s+up\s+3\.\.\.` },
    { id: 'bs-codec', title: 'BS-R1의 1... dial-peer 코덱 g711ulaw', points: 1, type: 'config', device: 'BS-R1', match: String.raw`^dial-peer voice 10 voip\n(?: .*\n)*? codec g711ulaw` },
    { id: 'route-dj', title: 'HQ-V1에 대전 음성 대역 경로(O 10.60.50.0/24)', points: 2, type: 'route', device: 'HQ-V1', prefix: '10.60.50.0/24', code: 'O' },
    { id: 'h-b', title: 'Phone-H1 → Phone-B1 연결됨', points: 2, type: 'call', from: 'Phone-H1', to: 'Phone-B1' },
    { id: 'b-h', title: 'Phone-B1 → Phone-H1 연결됨', points: 2, type: 'call', from: 'Phone-B1', to: 'Phone-H1' },
    { id: 'h-d', title: 'Phone-H1 → Phone-D1 연결됨', points: 2, type: 'call', from: 'Phone-H1', to: 'Phone-D1' },
    { id: 'd-h', title: 'Phone-D1 → Phone-H1 연결됨', points: 2, type: 'call', from: 'Phone-D1', to: 'Phone-H1' },
    { id: 'b-d', title: 'Phone-B2 → Phone-D2 연결됨', points: 2, type: 'call', from: 'Phone-B2', to: 'Phone-D2' },
    { id: 'd-b', title: 'Phone-D2 → Phone-B2 연결됨', points: 2, type: 'call', from: 'Phone-D2', to: 'Phone-B2' },
    { id: 'notfound', title: '없는 번호 1999는 "없는 번호"', points: 1, type: 'call', from: 'Phone-B1', number: '1999', expect: 'notfound' },
    { id: 'local', title: '사이트 안 통화 유지(Phone-D1 → Phone-D2)', points: 1, type: 'call', from: 'Phone-D1', to: 'Phone-D2' },
  ],
  solution: {
    config: {
      'HQ-V1': `dial-peer voice 30 voip
        no shutdown`,
      'BS-R1': `dial-peer voice 10 voip
        codec g711ulaw`,
      'DJ-R1': `router ospf 1
        network 10.60.50.0 0.0.0.255 area 0`,
    },
  },
};
