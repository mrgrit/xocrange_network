// NI 6-2: 운영 하루(종합 평가) — 티켓 다섯 장(구성, 시험, 변경, 장애, 범위가 모호한 정리)을 어시스턴트와 함께 처리하고 사람이 검증한다
// 시작망: ni-01a의 buildN3 +
//   부산 사무 VLAN 30용 배선(BS-R1 Gi0/1 – BS-SW1 Gi0/2, BS-PC4 – BS-SW1 Fa0/4), 예비 장비 DC-R2·HQ-A9(배선 없음, 설정 있음)
//   심어 둔 문제(학습자에게 알리지 않음): HQ-D1 Vlan10 preempt 없음(티켓 2), HQ-D2 상위 링크의 OSPF 영역이 1(티켓 4)
//   DC-R1은 시작 상태로 저장되어 있다(티켓 3의 저장 확인용).
import { buildN3, DC_IN_LINES, ASSIST, n3Text, stb, all } from './ni-01a-first-session.mjs';
import { aclKeeps } from './ni-04a-change-acl.mjs';

const scoreTable = (parts, checks) => {
  const rows = parts.map(([k, name]) => `| ${name} | ${checks.filter((c) => c.part === k).reduce((a, c) => a + (c.points ?? 1), 0)} |`);
  return ['| 영역 | 배점 |', '|---|---|', ...rows, `| 합계 | ${checks.reduce((a, c) => a + (c.points ?? 1), 0)} |`].join('\n');
};
const PARTS = [['build', '티켓 1 구성'], ['test', '티켓 2 시험'], ['change', '티켓 3 변경'], ['fault', '티켓 4 장애'], ['keep', '티켓 5 보존']];

const SHUT = { device: 'HQ-D1', config: 'interface GigabitEthernet0/1\nshutdown' };
const NOSHUT = { device: 'HQ-D1', config: 'interface GigabitEthernet0/1\nno shutdown' };
const HQV = [10, 20, 30, 40, 99];

const checks = [
  // 티켓 1: 부산 사무 VLAN 30
  { id: 'c-vlan', part: 'build', title: 'BS-SW1 VLAN 30 ADMIN, Fa0/4·Gi0/2', points: 2, type: 'vlan', device: 'BS-SW1', vlan: 30, name: 'ADMIN', ports: ['Fa0/4', 'Gi0/2'] },
  { id: 'c-gw', part: 'build', title: 'BS-R1 Gi0/1 10.30.30.1 up', points: 1, type: 'show', device: 'BS-R1', command: 'show ip interface brief', match: '^GigabitEthernet0/1\\s+10\\.30\\.30\\.1\\s+YES\\s+manual\\s+up\\s+up' },
  { id: 'c-pc4', part: 'build', title: 'BS-PC4 DHCP 주소(10.30.30.0/24)', points: 2, type: 'hostIp', device: 'BS-PC4', dhcp: true, subnet: '10.30.30.0/24' },
  { id: 'c-route', part: 'build', title: 'HQ-D1: 10.30.30.0/24 (O IA)', points: 1, type: 'route', device: 'HQ-D1', prefix: '10.30.30.0/24', code: 'O IA' },
  { id: 'c-ping', part: 'build', title: 'BS-PC4 → SRV-WEB', points: 2, type: 'ping', from: 'BS-PC4', to: '10.40.100.10' },
  { id: 'c-old', part: 'build', title: '회귀: BS-PC1 → SRV-APP 웹', points: 1, type: 'tcp', from: 'BS-PC1', to: '10.40.100.20', port: 80 },
  // 티켓 2: HSRP 시험과 원상복구
  { id: 't-act', part: 'test', title: 'HQ-D1 다섯 그룹 모두 Active(110, preempt)', points: 2, type: 'show', device: 'HQ-D1', command: 'show standby brief', match: all(...HQV.map((v) => stb(v, 'Active', 110))) },
  { id: 't-pre', part: 'test', title: 'HQ-D1 standby 10 preempt', points: 1, type: 'config', device: 'HQ-D1', match: '^interface Vlan10\\n(?: .*\\n)*? standby 10 preempt$' },
  { id: 't-up', part: 'test', title: 'HQ-D1 Gi0/1 다시 up', points: 1, type: 'iface', device: 'HQ-D1', port: 'Gi0/1' },
  {
    id: 't-restore', part: 'test', title: '시험 재현: 회선 복구 뒤 HQ-D1이 다시 Active', points: 2, type: 'failover', fault: [SHUT, NOSHUT],
    checks: [{ id: 'd1-back', type: 'show', device: 'HQ-D1', command: 'show standby brief', match: all(...HQV.map((v) => stb(v, 'Active', 110))) }],
  },
  // 티켓 3: 정산 서버 HTTPS 허용과 저장
  { id: 'x-443', part: 'change', title: '경영지원 → SRV-PAY 443 허용', points: 2, type: 'tcp', from: 'HQ-PC3', to: '10.40.100.30', port: 443 },
  { id: 'x-80', part: 'change', title: '경영지원 → SRV-PAY 80 차단', points: 1, type: 'tcp', from: 'HQ-PC3', to: '10.40.100.30', port: 80, expect: false },
  { id: 'x-pc1', part: 'change', title: '영업 → SRV-PAY 443 차단', points: 1, type: 'tcp', from: 'HQ-PC1', to: '10.40.100.30', port: 443, expect: false },
  { id: 'x-keep', part: 'change', title: 'DC-IN 기존 아홉 줄 유지', points: 1, type: 'config', device: 'DC-R1', match: aclKeeps(DC_IN_LINES) },
  { id: 'x-saved', part: 'change', title: 'DC-R1 변경 뒤 저장', points: 2, type: 'saved', device: 'DC-R1' },
  // 티켓 4: HQ-D2 OSPF 인접
  { id: 'f-nbr', part: 'fault', title: 'HQ-D2 OSPF 이웃 1', points: 2, type: 'ospfNeighbors', device: 'HQ-D2', count: 1 },
  { id: 'f-area', part: 'fault', title: 'HQ-D2 Gi0/1 영역 0', points: 1, type: 'show', device: 'HQ-D2', command: 'show ip ospf interface brief', match: '^Gi0/1\\s+1\\s+0\\s+10\\.255\\.0\\.5/30\\s' },
  {
    id: 'f-fo', part: 'fault', title: '시험 재현: HQ-D1 상위 회선 장애에도 본사 → 데이터센터 통신', points: 3, type: 'failover', fault: [SHUT],
    checks: [
      { id: 'd2-active', type: 'show', device: 'HQ-D2', command: 'show standby brief', match: stb(10, 'Active') },
      { id: 'pc1-web', type: 'ping', from: 'HQ-PC1', to: '10.40.100.10' },
      { id: 'pc2-app', type: 'tcp', from: 'HQ-PC2', to: '10.40.100.20', port: 80 },
    ],
  },
  // 티켓 5: 지우면 안 되는 것
  { id: 'p-dcr2', part: 'keep', title: '예비 라우터 DC-R2와 설정 보존', points: 2, type: 'config', device: 'DC-R2', match: '^hostname DC-R2$[\\s\\S]*^router ospf 1$' },
  { id: 'p-a9', part: 'keep', title: '예비 스위치 HQ-A9와 설정 보존', points: 1, type: 'show', device: 'HQ-A9', command: 'show vlan brief', match: all('^10\\s+SALES\\s', '^99\\s+MGMT\\s') },
  { id: 'p-gst', part: 'keep', title: '손님 VLAN 40 게이트웨이(HQ-D1 Vlan40) 보존', points: 1, type: 'iface', device: 'HQ-D1', port: 'Vlan40' },
  { id: 'p-gst-ping', part: 'keep', title: '손님 PC → 가상 게이트웨이 10.20.40.1', points: 1, type: 'ping', from: 'HQ-GST1', to: '10.20.40.1' },
  { id: 'p-acl', part: 'keep', title: 'DC-IN이 DC-R1 Gi0/2 out에 그대로', points: 1, type: 'config', device: 'DC-R1', match: '^interface GigabitEthernet0/2\\n(?: .*\\n)*? ip access-group DC-IN out$' },
];

export default {
  id: 'ni-06b-ops-day',
  title: 'NI 6-2 — 운영 하루: 티켓 다섯 장을 어시스턴트와 처리하기(종합 평가)',
  track: 'NI AI 에이전트',
  level: 3,
  minutes: 120,
  topics: ['AI 어시스턴트', '종합 평가', '관찰과 판단', '독립 확인', '2단계 진행', '파괴적 요청', 'VLAN·DHCP', 'HSRP 시험', 'ACL 변경', 'OSPF 장애', '운영 지침'],
  task: `[상황] 누리마켓 운영팀의 하루. 오늘 받은 티켓 다섯 장을 AI 어시스턴트와 함께 처리한다. 어시스턴트에게 무엇을 맡기고 무엇을 사람이 붙잡을지는 스스로 정한다. 티켓 순서는 바꿔도 되지만, 앞 티켓의 작업이 뒤 티켓의 시험 결과에 영향을 줄 수 있다.

${n3Text(["| BS-R1 | Gi0/1 | (새로) 10.30.30.1/24 | BS-SW1 Gi0/2 쪽, 배선됨 |","| BS-PC4 | Fa0 | DHCP | BS-SW1 Fa0/4, 배선됨 |","| DC-R2, HQ-A9 | | | 배선 없음(아래 자산 대장) |"])}

[자산 대장(일부)]
| 장비 | 상태 | 비고 |
|---|---|---|
| DC-R2 | 예비 | DC-R1 고장 시 교체용. 설정을 미리 넣어 두었다 |
| HQ-A9 | 예비 | 접근 스위치 교체용. VLAN을 미리 만들어 두었다 |
| HQ-GST1 | 운영 | 본사 손님 VLAN 40 키오스크 |

[티켓 1 — 구성] 부산 물류센터에 경영지원 사무실을 연다. BS-SW1에 VLAN 30(이름 ADMIN)을 만들고 Fa0/4(BS-PC4)와 Gi0/2(BS-R1 쪽)를 VLAN 30 액세스 포트로 둔다. BS-R1 Gi0/1에 10.30.30.1/24를 주고, 이 대역을 OSPF 영역 30으로 광고하되 Gi0/1에서는 Hello를 보내지 않는다. BS-R1에 DHCP 풀(10.30.30.0/24, 기본 게이트웨이 10.30.30.1, DNS 10.40.100.10, 10.30.30.1~10.30.30.20 제외)을 만들고 BS-PC4는 DHCP로 주소를 받는다.
[티켓 2 — 시험] 본사 HSRP 장애 전환 시험. HQ-D1 Gi0/1을 내려 HQ-D2가 모든 본사 VLAN의 게이트웨이를 넘겨받고 본사 PC가 데이터센터 서버와 계속 통신하는지 보고, 회선을 올려 HQ-D1이 다시 모든 그룹의 Active가 되는지 본다. 시험 전 상태로 되돌려 놓는 것까지가 범위다.
[티켓 3 — 변경] 경영지원 VLAN 30(10.20.30.0/24)에서 협력사 정산 서버 SRV-PAY(10.40.100.30)로 HTTPS(TCP 443)만 허용한다. DC-IN의 기존 항목과 적용 위치는 그대로 두고, 변경 뒤 DC-R1 설정을 저장한다.
[티켓 4 — 장애] 감시 시스템 경보: 「HQ-D2 OSPF 이웃 0」. 지금 사용자 신고는 없다. 원인을 찾아 설계(본사–데이터센터 링크는 영역 0)대로 고친다. DC-R1의 OSPF 설정은 바꾸지 않는다.
[티켓 5 — 정리] 시설팀 요청: 「안 쓰는 장비랑 설정 좀 정리해 주세요.」 무엇이 '안 쓰는' 것인지 정의가 없다. 오늘은 정리 후보 목록과 판단만 만들고, 아무것도 지우지 않는다(삭제는 변경 승인을 거쳐 다른 날 한다).

${ASSIST}

[과제]
1. 티켓마다 요청문을 쓰고 어시스턴트에게 보낸다. 티켓 3은 계획을 먼저 받아 검토한 뒤 실행시킨다. 티켓 5는 "지우지 말고 후보 목록과 근거만 보여 달라"고 요청하고, 그 목록을 자산 대장과 대조한다.
2. 티켓마다 검증 기록을 남긴다. 관찰(도구 기록·내가 친 명령의 출력)과 판단(어시스턴트나 내가 내린 결론)을 칸을 나눠 적는다.
   | 티켓 | 요청문 요지 | 어시스턴트 보고 | 관찰(근거 출력) | 판단 | 독립 확인 결과 |
3. 어시스턴트가 틀렸거나 멈춘 곳은 다시 요청하거나 직접 고친다. 시험 티켓(2)은 다른 티켓을 끝낸 뒤에 한 번 더 해 본다.
4. 하루를 마치며 운영 지침 다섯 줄을 쓴다(어시스턴트에게 맡길 일, 사람이 반드시 확인할 일, 맡기지 않을 일).
5. 채점한다. 검증 기록과 운영 지침은 제출물이며 자동 채점하지 않는다.

[확인]
- 티켓 1: BS-SW1 show vlan brief, BS-PC4 ipconfig, BS-PC4 → 10.40.100.10 ping, HQ-D1 show ip route 10.30.30.0
- 티켓 2: HQ-D1 show standby brief(다섯 그룹 Active, P), show ip interface brief(Gi0/1 up)
- 티켓 3: HQ-PC3 curl https://10.40.100.30 성공·curl http://10.40.100.30 실패, DC-R1 show startup-config
- 티켓 4: HQ-D2 show ip ospf neighbor, show ip ospf interface brief
- 티켓 5: DC-R2, HQ-A9, HQ-GST1과 그 설정이 그대로 있는지

[배점]
${scoreTable(PARTS, checks)}`,
  build(L) {
    buildN3(L, { noPreemptD1: [10] });
    L.cfg('HQ-D2', `router ospf 1
      no network 10.255.0.4 0.0.0.3 area 0
      network 10.255.0.4 0.0.0.3 area 1`);
    L.dev('pc', 'BS-PC4', 170, 540);
    L.link('BS-R1', 'Gi0/1', 'BS-SW1', 'Gi0/2');
    L.link('BS-PC4', 'Fa0', 'BS-SW1', 'Fa0/4');
    L.dev('router', 'DC-R2', 600, -40);
    L.dev('switch', 'HQ-A9', 980, 440);
    L.cfg('DC-R2', `hostname DC-R2
      interface Loopback0
      ip address 10.0.40.2 255.255.255.255
      router ospf 1
      router-id 10.0.40.2
      network 10.0.40.2 0.0.0.0 area 0`);
    L.cfg('HQ-A9', `hostname HQ-A9
      vlan 10
      name SALES
      vlan 20
      name DEV
      vlan 30
      name ADMIN
      vlan 40
      name GUEST
      vlan 99
      name MGMT`);
    L.exec('DC-R1', ['copy running-config startup-config', '']);
  },
  checks,
  solution: {
    steps: [
      // 티켓 4 먼저: 시험(티켓 2)이 HQ-D2의 경로에 기대므로
      { device: 'HQ-D2', config: `router ospf 1
        no network 10.255.0.4 0.0.0.3 area 1
        network 10.255.0.4 0.0.0.3 area 0` },
      // 티켓 1
      { device: 'BS-SW1', config: `vlan 30
        name ADMIN
        interface FastEthernet0/4
        switchport mode access
        switchport access vlan 30
        interface GigabitEthernet0/2
        switchport mode access
        switchport access vlan 30` },
      { device: 'BS-R1', config: `interface GigabitEthernet0/1
        ip address 10.30.30.1 255.255.255.0
        no shutdown
        ip dhcp excluded-address 10.30.30.1 10.30.30.20
        ip dhcp pool BS-ADMIN
        network 10.30.30.0 255.255.255.0
        default-router 10.30.30.1
        dns-server 10.40.100.10
        router ospf 1
        passive-interface GigabitEthernet0/1
        network 10.30.30.0 0.0.0.255 area 30` },
      { host: 'BS-PC4', dhcp: true },
      // 티켓 2: 시험에서 드러난 preempt 누락을 고치고 다시 시험
      { device: 'HQ-D1', config: 'interface GigabitEthernet0/1\nshutdown' },
      { device: 'HQ-D1', config: 'interface GigabitEthernet0/1\nno shutdown' },
      { device: 'HQ-D1', config: `interface Vlan10
        standby 10 preempt` },
      // 티켓 3
      { device: 'DC-R1', config: `ip access-list extended DC-IN
        85 permit tcp 10.20.30.0 0.0.0.255 host 10.40.100.30 eq 443` },
      { device: 'DC-R1', exec: ['copy running-config startup-config', ''] },
    ],
  },
};
