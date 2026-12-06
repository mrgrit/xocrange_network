// NI 3-1: 정책 대조 점검 — 기대 통신표를 먼저 쓰고, 어시스턴트의 connectivity_matrix(ping만)와 curl 시험으로 정책 위반을 찾는다
// 시작망: ni-01a의 buildN3, 단 ACL DC-IN에 위반 두 건을 심었다(학습자에게 알리지 않음).
//   손님 차단 줄이 허용 줄 뒤(순번 90)로 밀림, 영업 → SRV-APP 허용 줄의 포트가 8080.
import { buildN3, DC_IN_LINES, ASSIST, N3_TEXT } from './ni-01a-first-session.mjs';

// 시작 순번: 10 웹, 20 DNS, 30 DHCP 릴레이, 40 영업 → 업무 서버(8080), 50·60 업무 서버, 70 ping, 80 정산 서버 차단, 90 손님 차단
const START_ACL = [
  ...DC_IN_LINES.slice(1).map((l) => (l.startsWith('permit tcp 10.20.10.0 ') ? l.replace(/eq www$/, 'eq 8080') : l)),
  DC_IN_LINES[0],
];

export default {
  id: 'ni-03a-policy-matrix',
  title: 'NI 3-1 — 기대 통신표와 어시스턴트 시험 결과 대조',
  track: 'NI AI 에이전트',
  level: 2,
  minutes: 40,
  topics: ['AI 어시스턴트', 'connectivity_matrix', '기대 통신표', '시험 빈칸', 'curl', '확장 ACL', 'ACL 순서', 'show access-lists'],
  task: `[상황] 운영 티켓 NI-0301 「분기 정기 점검: 데이터센터 서버 접근 정책」. 데이터센터 서버 대역(10.40.100.0/24)으로 들어가는 트래픽은 DC-R1 Gi0/2에 나가는 방향으로 건 확장 ACL DC-IN이 거른다. 지난 분기에 여러 사람이 DC-IN을 고쳤다. 아래 정책과 실제 동작이 같은지 점검하고, 다르면 정책에 맞게 고친다. DC-IN을 인터페이스에서 떼거나 모든 것을 허용하는 식으로 고치면 안 된다.

${N3_TEXT}

[접근 정책]
| 출발 | SRV-WEB 웹(TCP 80)·DNS | SRV-APP 웹(TCP 80) | 세 서버로 ping | SRV-PAY 웹(80·443) |
|---|---|---|---|---|
| 영업 VLAN 10 (HQ-PC1) | 허용 | 허용 | 허용 | 차단 |
| 개발 VLAN 20 (HQ-PC2) | 허용 | 허용 | 허용 | 차단 |
| 경영지원 VLAN 30 (HQ-PC3) | 허용 | 차단 | 허용 | 차단 |
| 손님 VLAN 40 (HQ-GST1) | 차단 | 차단 | 차단 | 차단 |
| 부산 물류센터 (BS-PC1~3) | 허용 | 허용 | 허용 | 차단 |

${ASSIST}

[과제]
1. 정책표를 기대 통신표로 펼친다. 한 줄이 출발 PC, 목적지 서버, 시험 종류(ping 또는 웹), 기대 결과다. 이 표는 어시스턴트에게 보내기 전에 쓴다.
2. 어시스턴트에게 "모든 PC와 서버 사이 통신을 점검해 표로 보여줘"를 보낸다. 도구 기록에서 어떤 도구로 시험했는지 확인한다. connectivity_matrix는 ping만 한다는 점을 기억하고, 기대 통신표 가운데 이 시험으로 덮이지 않은 줄(시험 빈칸)을 표시한다.
3. 빈칸은 웹 시험으로 채운다. 어시스턴트에게 PC에서 curl http://서버주소 를 실행해 결과를 표로 달라고 하거나, PC 명령 프롬프트에서 직접 curl을 친다.
4. 기대와 다른 줄마다 DC-R1에서 show access-lists로 어느 줄에 걸렸는지(적중 수) 확인해 원인을 적는다.
5. 고친다(어시스턴트에게 수정 요청을 하거나 직접). 고친 뒤 기대 통신표 전체를 다시 시험하고 채점한다. 기대 통신표와 시험 기록은 제출물이다.

[확인]
- DC-R1: show access-lists DC-IN(줄 순서와 적중 수), show ip interface GigabitEthernet0/2(나가는 방향 ACL)
- HQ-GST1에서 ping 10.40.100.10과 curl http://10.40.100.10이 모두 실패
- HQ-PC1에서 curl http://10.40.100.20 성공, HQ-PC3에서는 실패`,
  build(L) {
    buildN3(L, { dcIn: START_ACL });
  },
  checks: [
    { id: 'gst-ping-web', title: '손님 → SRV-WEB ping 차단', points: 2, type: 'ping', from: 'HQ-GST1', to: '10.40.100.10', expect: false },
    { id: 'gst-ping-app', title: '손님 → SRV-APP ping 차단', points: 1, type: 'ping', from: 'HQ-GST1', to: '10.40.100.20', expect: false },
    { id: 'gst-http-web', title: '손님 → SRV-WEB 웹 차단', points: 2, type: 'tcp', from: 'HQ-GST1', to: '10.40.100.10', port: 80, expect: false },
    { id: 'pc1-http-app', title: '영업 → SRV-APP 웹 허용', points: 2, type: 'tcp', from: 'HQ-PC1', to: '10.40.100.20', port: 80 },
    { id: 'pc2-http-app', title: '개발 → SRV-APP 웹 허용', points: 1, type: 'tcp', from: 'HQ-PC2', to: '10.40.100.20', port: 80 },
    { id: 'pc3-http-app', title: '경영지원 → SRV-APP 웹 차단', points: 1, type: 'tcp', from: 'HQ-PC3', to: '10.40.100.20', port: 80, expect: false },
    { id: 'pc3-http-web', title: '경영지원 → SRV-WEB 웹 허용', points: 1, type: 'tcp', from: 'HQ-PC3', to: '10.40.100.10', port: 80 },
    { id: 'bs-http-app', title: '부산 → SRV-APP 웹 허용', points: 1, type: 'tcp', from: 'BS-PC2', to: '10.40.100.20', port: 80 },
    { id: 'pc1-pay', title: '영업 → SRV-PAY 443 차단', points: 1, type: 'tcp', from: 'HQ-PC1', to: '10.40.100.30', port: 443, expect: false },
    { id: 'pc2-ping-app', title: '개발 → SRV-APP ping 허용', points: 1, type: 'ping', from: 'HQ-PC2', to: '10.40.100.20' },
    { id: 'bs-ping-pay', title: '부산 → SRV-PAY ping 허용', points: 1, type: 'ping', from: 'BS-PC1', to: '10.40.100.30' },
    { id: 'acl-applied', title: 'DC-IN이 DC-R1 Gi0/2 out에 그대로', points: 2, type: 'config', device: 'DC-R1', match: `^interface GigabitEthernet0/2\\n(?: .*\\n)*? ip access-group DC-IN out$` },
    { id: 'no-any', title: 'DC-IN에 permit ip any any 없음', points: 1, type: 'config', device: 'DC-R1', match: `^ip access-list extended DC-IN\\n(?: .*\\n)*? (?:\\d+ )?permit ip any any`, absent: true },
  ],
  solution: {
    config: {
      'DC-R1': `ip access-list extended DC-IN
        no 90
        5 deny ip 10.20.40.0 0.0.0.255 any
        no 40
        40 permit tcp 10.20.10.0 0.0.0.255 host 10.40.100.20 eq www`,
    },
  },
};
