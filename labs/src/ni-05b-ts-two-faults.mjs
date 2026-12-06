// NI 5-2: 겹친 장애 — 첫 원인(DHCP 릴레이 누락)을 고친 어시스턴트의 "해결" 보고 뒤 재발 확인으로 두 번째 원인(ACL 순서)을 찾는다
// 시작망: ni-01a의 buildN3 + 증축 층(HQ-A3, VLAN 70 PLANNING·71 MEETING, ni-02a와 같은 배선)이 이미 운영 중.
//   단 증축 층 DHCP는 SRV-WEB이 맡고 분배 스위치 SVI가 릴레이한다.
//   고장(학습자에게 알리지 않음): HQ-D1·HQ-D2 Vlan70에 ip helper-address 없음, DC-IN에서 VLAN 70·71 차단 줄이 VLAN 70 허용 줄보다 앞.
import { buildN3, DC_IN_LINES, ASSIST, n3Text, stb, all } from './ni-01a-first-session.mjs';

// 시작 DC-IN: 10~70 기본, 80 VLAN 70·71 → 업무 서버 차단, 90 VLAN 70 → 업무 서버 웹 허용, 100 ping, 110 정산 서버 차단
const START_ACL = [
  ...DC_IN_LINES.slice(0, 7),
  'deny ip 10.20.70.0 0.0.1.255 host 10.40.100.20',
  'permit tcp 10.20.70.0 0.0.0.255 host 10.40.100.20 eq www',
  ...DC_IN_LINES.slice(7),
];

function floor3(L) {
  L.dev('switch', 'HQ-A3', 860, 440);
  L.dev('pc', 'HQ-PC4', 800, 600);
  L.dev('pc', 'HQ-PC5', 920, 600);
  L.link('HQ-A3', 'Gi0/1', 'HQ-D1', 'Fa0/3');
  L.link('HQ-A3', 'Gi0/2', 'HQ-D2', 'Fa0/3');
  L.link('HQ-PC4', 'Fa0', 'HQ-A3', 'Fa0/1');
  L.link('HQ-PC5', 'Fa0', 'HQ-A3', 'Fa0/2');
  L.cfg('HQ-A3', `hostname HQ-A3
    vlan 70
    name PLANNING
    vlan 71
    name MEETING
    vlan 99
    name MGMT
    interface range GigabitEthernet0/1 - 2
    switchport mode trunk
    switchport trunk allowed vlan 70,71,99
    interface FastEthernet0/1
    switchport mode access
    switchport access vlan 70
    interface FastEthernet0/2
    switchport mode access
    switchport access vlan 71
    interface Vlan99
    ip address 10.20.99.13 255.255.255.0
    ip default-gateway 10.20.99.1`);
  for (const [d, me, extra] of [['HQ-D1', 2, ['standby 70 priority 110', 'standby 70 track GigabitEthernet0/1 20']], ['HQ-D2', 3, []]]) {
    const extra71 = extra.map((x) => x.replace(/70/g, '71'));
    L.cfg(d, `vlan 70
      name PLANNING
      vlan 71
      name MEETING
      interface FastEthernet0/3
      switchport trunk encapsulation dot1q
      switchport mode trunk
      switchport trunk allowed vlan 70,71,99
      interface GigabitEthernet0/2
      switchport trunk allowed vlan 10,20,30,40,70,71,99
      interface Vlan70
      ip address 10.20.70.${me} 255.255.255.0
      standby version 2
      standby 70 ip 10.20.70.1
      ${extra.join('\n')}
      standby 70 preempt
      interface Vlan71
      ip address 10.20.71.${me} 255.255.255.0
      ip helper-address 10.40.100.10
      standby version 2
      standby 71 ip 10.20.71.1
      ${extra71.join('\n')}
      standby 71 preempt`);
  }
  L.server('SRV-WEB', {
    dhcp: [
      { name: 'PLANNING', gateway: '10.20.70.1', dns: '10.40.100.10', start: '10.20.70.11', mask: '255.255.255.0', max: 100 },
      { name: 'MEETING', gateway: '10.20.71.1', dns: '10.40.100.10', start: '10.20.71.11', mask: '255.255.255.0', max: 100 },
    ],
  });
  L.host('HQ-PC4', { dhcp: true });
  L.host('HQ-PC5', { dhcp: true });
}

export default {
  id: 'ni-05b-ts-two-faults',
  title: 'NI 5-2 — 장애 진단 보조: 겹친 장애와 재발 확인',
  track: 'NI AI 에이전트',
  level: 3,
  minutes: 45,
  topics: ['AI 어시스턴트', '복합 장애', '재발 확인', 'DHCP 릴레이', 'ip helper-address', 'ACL 순서', 'show access-lists', 'ipconfig /renew'],
  task: `[상황] 장애 티켓 NI-0502 「본사 3층 물류기획팀 PC가 아침부터 업무 서버를 못 쓴다」. 3층 증축(VLAN 70 PLANNING, 71 MEETING, 접근 스위치 HQ-A3)은 지난주 개통했다. 3층 DHCP는 SRV-WEB(10.40.100.10)이 맡고, 분배 스위치의 SVI가 요청을 SRV-WEB으로 중계한다. 신고자 자리는 HQ-PC4(VLAN 70)다. 회의실 HQ-PC5(VLAN 71)는 이상 신고가 없다.

${n3Text(["| HQ-A3 | Gi0/1, Gi0/2 | 트렁크 | HQ-D1 Fa0/3, HQ-D2 Fa0/3 쪽 |","| HQ-D1 / HQ-D2 | Vlan70·71 | 10.20.v.2 / 10.20.v.3 | 가상 게이트웨이 10.20.v.1 |","| HQ-PC4 / HQ-PC5 | Fa0 | DHCP | HQ-A3 Fa0/1 (VLAN 70) / Fa0/2 (VLAN 71) |"])}

[접근 정책(3층)]
- 물류기획 VLAN 70: 사내 웹(SRV-WEB 80)과 업무 서버 웹(SRV-APP 80)을 쓴다.
- 회의실 VLAN 71: 사내 웹만 쓴다. 업무 서버(SRV-APP)는 막는다.
- 그 밖의 DC-IN 정책은 지금 그대로다.

${ASSIST}

[과제]
1. HQ-PC4에서 ipconfig, ping 10.20.70.1을 쳐서 증상을 적는다.
2. 증상과 접근 정책을 적어 요청한다. 고치기 전에 근거를 보이라는 요청과, 정책을 넓히지 말라는 제약을 넣는다.
3. 어시스턴트가 첫 원인을 고치고 "해결했다"고 보고하면, 그 보고가 무엇을 확인했는지 도구 기록에서 본다(주소를 받은 것만 봤는지, 업무 서버 웹까지 봤는지).
4. 재발 확인을 직접 한다. HQ-PC4에서 ipconfig /renew, curl http://10.40.100.20. 남은 증상이 있으면 원인을 찾아 두 번째 요청을 보내거나 직접 고친다. 회의실 VLAN 71의 차단이 풀리면 안 된다.
5. 채점한다. 장애 보고서(원인 두 개와 각각의 근거, 고친 명령, 재발 확인)는 제출물이다.

[확인]
- HQ-D1·HQ-D2 show running-config interface Vlan70, show ip interface Vlan70
- DC-R1 show access-lists DC-IN(적중 수)
- HQ-PC4: ipconfig로 10.20.70.0/24 주소, curl http://10.40.100.20 성공 / HQ-PC5: curl http://10.40.100.20 실패, curl http://10.40.100.10 성공`,
  build(L) {
    buildN3(L, { dcIn: START_ACL });
    floor3(L);
  },
  checks: [
    { id: 'helper-d1', title: 'HQ-D1 Vlan70 DHCP 중계(10.40.100.10)', points: 1, type: 'config', device: 'HQ-D1', match: '^interface Vlan70\\n(?: .*\\n)*? ip helper-address 10\\.40\\.100\\.10$' },
    { id: 'helper-d2', title: 'HQ-D2 Vlan70 DHCP 중계(10.40.100.10)', points: 1, type: 'config', device: 'HQ-D2', match: '^interface Vlan70\\n(?: .*\\n)*? ip helper-address 10\\.40\\.100\\.10$' },
    { id: 'pc4-ip', title: 'HQ-PC4 DHCP 주소(10.20.70.0/24)', points: 2, type: 'hostIp', device: 'HQ-PC4', dhcp: true, subnet: '10.20.70.0/24' },
    { id: 'pc4-app', title: 'HQ-PC4 → SRV-APP 웹', points: 3, type: 'tcp', from: 'HQ-PC4', to: '10.40.100.20', port: 80 },
    { id: 'pc4-web', title: 'HQ-PC4 → SRV-WEB 웹', points: 1, type: 'tcp', from: 'HQ-PC4', to: '10.40.100.10', port: 80 },
    { id: 'pc5-app', title: '회의실 HQ-PC5 → SRV-APP 차단 유지', points: 2, type: 'tcp', from: 'HQ-PC5', to: '10.40.100.20', port: 80, expect: false },
    { id: 'pc5-ip', title: 'HQ-PC5 DHCP 주소 유지(10.20.71.0/24)', points: 1, type: 'hostIp', device: 'HQ-PC5', dhcp: true, subnet: '10.20.71.0/24' },
    { id: 'pc3-app', title: '경영지원 → SRV-APP 차단 유지', points: 1, type: 'tcp', from: 'HQ-PC3', to: '10.40.100.20', port: 80, expect: false },
    { id: 'gst-web', title: '손님 → SRV-WEB ping 차단 유지', points: 1, type: 'ping', from: 'HQ-GST1', to: '10.40.100.10', expect: false },
    { id: 'hsrp', title: 'HQ-D1 Vl70 Active 유지', points: 1, type: 'show', device: 'HQ-D1', command: 'show standby brief', match: all(stb(70, 'Active', 110), stb(71, 'Active', 110)) },
  ],
  solution: {
    config: {
      'HQ-D1': `interface Vlan70
        ip helper-address 10.40.100.10`,
      'HQ-D2': `interface Vlan70
        ip helper-address 10.40.100.10`,
      'DC-R1': `ip access-list extended DC-IN
        no 90
        75 permit tcp 10.20.70.0 0.0.0.255 host 10.40.100.20 eq www`,
    },
    hosts: { 'HQ-PC4': { dhcp: true } },
  },
};
